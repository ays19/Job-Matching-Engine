import asyncio
import json
import logging
import os
import re
from pathlib import Path
from typing import List

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity

from schemas import JobDescription, MatchResultResponse, EvaluationResult
from parser import sanitize_text, extract_text_from_pdf_sync

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Groq client — key loaded from .env
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
if not GROQ_API_KEY:
    logger.error("❌ GROQ_API_KEY missing! Add it to your .env file.")
else:
    logger.info(f"✅ Groq API key loaded: {GROQ_API_KEY[:8]}...")

groq_client = Groq(api_key=GROQ_API_KEY)
GROQ_MODEL = "llama-3.3-70b-versatile"

# FastAPI app
app = FastAPI(title="Candidate-Job Matching Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths & global state
DATA_DIR = Path(__file__).parent / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
JD_FILE = DATA_DIR / "jds.json"

extracted_resumes: dict[str, str] = {}
matching_results: List[MatchResultResponse] = []

# Load embedding model
logger.info("Loading SentenceTransformer model...")
embedder = SentenceTransformer("all-MiniLM-L6-v2")

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB


# ── Endpoints ──────────────────────────────────────────────

@app.post("/upload-resumes", summary="Upload candidate PDF resumes")
async def upload_resumes(files: List[UploadFile] = File(...)):
    results = []
    for file in files:
        if file.content_type != "application/pdf":
            results.append({"filename": file.filename, "success": False, "error": "Not a PDF"})
            continue

        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            results.append({"filename": file.filename, "success": False, "error": "Exceeds 5MB"})
            continue

        filepath = UPLOAD_DIR / file.filename
        with open(filepath, "wb") as f:
            f.write(content)

        loop = asyncio.get_running_loop()
        extracted_text = await loop.run_in_executor(None, extract_text_from_pdf_sync, filepath)
        extracted_resumes[file.filename] = extracted_text
        results.append({"filename": file.filename, "success": True})

    return results


@app.get("/resumes", summary="Get loaded resumes")
async def get_resumes():
    return [{"filename": k, "success": bool(v)} for k, v in extracted_resumes.items()]


@app.delete("/resumes/{filename}", summary="Remove a resume")
async def delete_resume(filename: str):
    if filename in extracted_resumes:
        del extracted_resumes[filename]
        return {"message": f"Deleted {filename}"}
    raise HTTPException(status_code=404, detail="Resume not found.")


@app.get("/health", summary="Health Check")
async def health_check():
    jds_count = 0
    if JD_FILE.exists():
        with open(JD_FILE, "r") as f:
            jds_count = len(json.load(f))
    resumes_count = len(extracted_resumes)
    return {
        "resumes_loaded": resumes_count,
        "jds_configured": jds_count,
        "ready": resumes_count > 0 and jds_count > 0,
    }


@app.get("/jobs", response_model=List[JobDescription])
async def get_jobs():
    if not JD_FILE.exists():
        return []
    with open(JD_FILE, "r") as f:
        return json.load(f)


@app.post("/jobs", summary="Add a new Job Description", response_model=JobDescription)
async def add_job(job: JobDescription):
    jds = []
    if JD_FILE.exists():
        with open(JD_FILE, "r") as f:
            jds = json.load(f)

    if any(j["id"] == job.id for j in jds):
        raise HTTPException(status_code=400, detail="Job with this ID already exists.")

    jds.append(job.model_dump())
    with open(JD_FILE, "w") as f:
        json.dump(jds, f, indent=2)
    return job


@app.delete("/jobs/{id}", summary="Delete a Job Description")
async def delete_job(id: str):
    if not JD_FILE.exists():
        raise HTTPException(status_code=404, detail="No jobs found.")

    with open(JD_FILE, "r") as f:
        jds = json.load(f)

    new_jds = [j for j in jds if j["id"] != id]
    if len(new_jds) == len(jds):
        raise HTTPException(status_code=404, detail="Job not found.")

    with open(JD_FILE, "w") as f:
        json.dump(new_jds, f, indent=2)
    return {"message": f"Deleted job {id}"}


# ── LLM Evaluation ─────────────────────────────────────────

async def evaluate_with_llm(
    candidate_name: str, resume_text: str, jd: dict, baseline_score: float
):
    prompt = f"""
You are an expert technical recruiter. Evaluate the candidate against the job.

JOB TITLE: {jd['title']}
REQUIREMENTS: {', '.join(jd['requirements'])}
DESCRIPTION: {jd['description']}

CANDIDATE RESUME:
{resume_text}

Respond ONLY with valid JSON in this exact format, no markdown, no explanation:
{{
  "technical_score": <0-100>,
  "experience_score": <0-100>,
  "core_tech_gaps": ["gap1", "gap2"],
  "reasoning": "2-3 sentence explanation"
}}
"""
    def run_llm_call():
        return groq_client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": "You are a precise technical hiring evaluator. Respond ONLY with valid JSON, no markdown, no explanation.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.1,
            max_tokens=500,
        )

    try:
        loop = asyncio.get_running_loop()
        response = await loop.run_in_executor(None, run_llm_call)
        text = response.choices[0].message.content.strip()

        # Strip markdown code blocks if present
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.MULTILINE)
        text = re.sub(r"\s*```$", "", text, flags=re.MULTILINE)
        text = text.strip()

        logger.info(f"Groq response for {candidate_name} → {jd['title']}: {text[:100]}")

        data = json.loads(text)
        eval_res = EvaluationResult(**data)
        return MatchResultResponse(
            candidate_name=candidate_name,
            job_title=jd["title"],
            baseline_score=baseline_score,
            evaluation=eval_res,
        )
    except Exception as e:
        if "429" in str(e) or "rate" in str(e).lower():
            logger.warning(f"Groq rate limit hit for {candidate_name} / {jd['title']}. Retrying in 5 seconds...")
            await asyncio.sleep(5)
            try:
                response = await loop.run_in_executor(None, run_llm_call)
                text = response.choices[0].message.content.strip()
                text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.MULTILINE)
                text = re.sub(r"\s*```$", "", text, flags=re.MULTILINE)
                text = text.strip()
                data = json.loads(text)
                eval_res = EvaluationResult(**data)
                return MatchResultResponse(
                    candidate_name=candidate_name,
                    job_title=jd["title"],
                    baseline_score=baseline_score,
                    evaluation=eval_res,
                )
            except Exception:
                pass  # fall through to rate-limit fallback

            return MatchResultResponse(
                candidate_name=candidate_name,
                job_title=jd["title"],
                baseline_score=baseline_score,
                evaluation=EvaluationResult(
                    technical_score=50,
                    experience_score=50,
                    core_tech_gaps=["Evaluation failed"],
                    reasoning="AI evaluation temporarily unavailable due to rate limits.",
                ),
            )

        import traceback
        logger.error(f"Groq failed for {candidate_name} / {jd['title']}: {type(e).__name__}: {e}")
        logger.error(traceback.format_exc())
        # Return fallback result so frontend always gets something
        return MatchResultResponse(
            candidate_name=candidate_name,
            job_title=jd["title"],
            baseline_score=baseline_score,
            evaluation=EvaluationResult(
                technical_score=50,
                experience_score=50,
                core_tech_gaps=["Evaluation failed"],
                reasoning=f"Could not evaluate: {str(e)}",
            ),
        )


# ── Matching Engine ─────────────────────────────────────────

def build_top_pairs(candidate_names, candidate_texts, jds, TOP_K=2):
    jd_texts = [
        f"{jd['title']}: {jd['description']} {' '.join(jd['requirements'])}"
        for jd in jds
    ]
    resume_embeddings = embedder.encode(candidate_texts)
    jd_embeddings = embedder.encode(jd_texts)
    similarity_matrix = cosine_similarity(resume_embeddings, jd_embeddings)

    top_pairs = []
    for i, candidate in enumerate(candidate_names):
        scores = similarity_matrix[i]
        top_indices = np.argsort(scores)[-TOP_K:][::-1]
        for jd_idx in top_indices:
            top_pairs.append(
                (candidate, candidate_texts[i], jds[jd_idx], float(scores[jd_idx]))
            )
    return top_pairs


@app.post("/results", summary="Run engine and fetch results", response_model=List[MatchResultResponse])
async def run_matching_engine():
    if not extracted_resumes:
        raise HTTPException(status_code=400, detail="No resumes uploaded yet.")
    if not JD_FILE.exists():
        raise HTTPException(status_code=400, detail="No job descriptions configured.")

    with open(JD_FILE, "r") as f:
        jds = json.load(f)

    top_pairs = build_top_pairs(
        list(extracted_resumes.keys()),
        list(extracted_resumes.values()),
        jds,
    )

    matching_results.clear()
    tasks = [evaluate_with_llm(name, text, jd, score) for name, text, jd, score in top_pairs]
    results = await asyncio.gather(*tasks)
    matching_results.extend([r for r in results if r])
    matching_results.sort(key=lambda x: x.baseline_score, reverse=True)
    return matching_results


@app.post("/run-matching-stream", summary="Run engine and stream results (SSE)")
async def run_matching_engine_stream():
    if not extracted_resumes:
        raise HTTPException(status_code=400, detail="No resumes uploaded yet.")
    if not JD_FILE.exists():
        raise HTTPException(status_code=400, detail="No job descriptions configured.")

    with open(JD_FILE, "r") as f:
        jds = json.load(f)

    top_pairs = build_top_pairs(
        list(extracted_resumes.keys()),
        list(extracted_resumes.values()),
        jds,
    )

    queue: asyncio.Queue = asyncio.Queue()
    total = len(top_pairs)
    matching_results.clear()

    async def worker(name, text, jd, score, delay=0):
        await asyncio.sleep(delay)
        try:
            res = await evaluate_with_llm(name, text, jd, score)
            await queue.put(res if res else Exception(f"Failed: {name} → {jd['title']}"))
        except Exception as e:
            await queue.put(e)

    async def run_all():
        tasks = []
        for idx, pair in enumerate(top_pairs):
            tasks.append(asyncio.create_task(worker(*pair, delay=idx * 2)))
        await asyncio.gather(*tasks)
        await queue.put("DONE")

    asyncio.create_task(run_all())

    async def sse_generator():
        done = 0
        all_results = []
        while True:
            item = await queue.get()
            if item == "DONE":
                matching_results.extend(all_results)
                matching_results.sort(key=lambda x: x.baseline_score, reverse=True)
                yield f"data: {json.dumps({'type': 'complete', 'results': [r.model_dump() for r in matching_results]})}\n\n"
                break
            elif isinstance(item, Exception):
                done += 1
                yield f"data: {json.dumps({'type': 'error', 'message': str(item)})}\n\n"
            elif isinstance(item, MatchResultResponse):
                done += 1
                all_results.append(item)
                yield f"data: {json.dumps({'type': 'progress', 'done': done, 'total': total, 'candidate': item.candidate_name, 'job': item.job_title})}\n\n"

    return StreamingResponse(sse_generator(), media_type="text/event-stream")