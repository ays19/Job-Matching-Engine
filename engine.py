import asyncio
import json
import os
from pathlib import Path
from typing import List, Dict, Tuple
from pydantic import BaseModel, Field
from openai import AsyncOpenAI
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import logging

from parser import extract_all_resumes

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------
# Pydantic Schemas for Structured Output
# ---------------------------------------------------------
class EvaluationResult(BaseModel):
    technical_score: int = Field(..., ge=0, le=100, description="Technical Skill Alignment Score (0-100)")
    experience_score: int = Field(..., ge=0, le=100, description="Experience/Seniority Alignment Score (0-100)")
    core_tech_gaps: List[str] = Field(..., description="List of missing core tech stack skills")
    reasoning: str = Field(..., description="Structured reasoning: why they fit, why they don't, and if this specific role is their best fit.")

# ---------------------------------------------------------
# Engine Configuration & Initialization
# ---------------------------------------------------------
# Assuming OPENAI_API_KEY is set in environment or using a mock endpoint
client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY", "mock-key"))

# Load local embedding model
logger.info("Loading SentenceTransformer model...")
embedder = SentenceTransformer("all-MiniLM-L6-v2")

async def evaluate_candidate_llm(candidate_name: str, resume_text: str, jd: dict) -> Tuple[str, str, EvaluationResult]:
    """Passes candidate and JD to LLM for detailed structural analysis."""
    logger.info(f"LLM evaluating {candidate_name} for role {jd['title']}...")
    
    prompt = f"""
    You are an expert technical recruiter and engineering manager. Evaluate the candidate against the Job Description.
    
    Job Title: {jd['title']}
    Job Requirements: {', '.join(jd['requirements'])}
    Job Description: {jd['description']}
    
    Candidate Resume:
    {resume_text}
    """
    
    try:
        response = await client.beta.chat.completions.parse(
            model="gpt-4o", # Replace with appropriate model 
            messages=[
                {"role": "system", "content": "You are a precise technical hiring evaluator. Output strictly in the requested JSON schema."},
                {"role": "user", "content": prompt}
            ],
            response_format=EvaluationResult,
        )
        return candidate_name, jd['title'], response.choices[0].message.parsed
    except Exception as e:
        logger.error(f"LLM evaluation failed for {candidate_name} on {jd['title']}: {e}")
        # Return a fallback or raise
        return candidate_name, jd['title'], EvaluationResult(
            technical_score=0,
            experience_score=0,
            core_tech_gaps=["Error evaluating candidate"],
            reasoning="An error occurred during LLM evaluation."
        )

def load_jds(filepath: str | Path) -> List[dict]:
    with open(filepath, 'r') as f:
        return json.load(f)

async def main():
    base_dir = Path(__file__).parent
    resumes_dir = base_dir / "data" / "resumes"
    jd_path = base_dir / "data" / "jds.json"
    
    # 1. Load Data
    jds = load_jds(jd_path)
    resumes = await extract_all_resumes(resumes_dir)
    
    candidate_names = list(resumes.keys())
    candidate_texts = list(resumes.values())
    jd_titles = [jd["title"] for jd in jds]
    jd_texts = [f"{jd['title']}: {jd['description']} {' '.join(jd['requirements'])}" for jd in jds]
    
    if not resumes:
        logger.warning("No resumes found to process.")
        return

    # 2. Compute Baseline Similarity Matrix (Embeddings)
    logger.info("Computing embeddings for resumes and JDs...")
    resume_embeddings = embedder.encode(candidate_texts)
    jd_embeddings = embedder.encode(jd_texts)
    
    # Similarity matrix: shape (num_resumes, num_jds)
    similarity_matrix = cosine_similarity(resume_embeddings, jd_embeddings)
    
    # 3. Filter top-scoring pairs
    # For demonstration, we'll pick the top 2 JDs for each candidate based on cosine similarity
    top_pairs = []
    TOP_K = 2
    for i, candidate in enumerate(candidate_names):
        candidate_scores = similarity_matrix[i]
        top_jd_indices = np.argsort(candidate_scores)[-TOP_K:][::-1]
        
        for jd_idx in top_jd_indices:
            score = candidate_scores[jd_idx]
            top_pairs.append({
                "candidate_name": candidate,
                "resume_text": candidate_texts[i],
                "jd": jds[jd_idx],
                "baseline_score": score
            })
            
    logger.info(f"Selected {len(top_pairs)} top candidate-job pairs for LLM refinement.")

    # 4. Asynchronous LLM Refinement using asyncio.gather
    # We strictly use asyncio.gather as requested to batch process them concurrently.
    tasks = [
        evaluate_candidate_llm(pair["candidate_name"], pair["resume_text"], pair["jd"])
        for pair in top_pairs
    ]
    
    results = await asyncio.gather(*tasks)
    
    # 5. Output Results
    print("\n" + "="*50)
    print("MATCHING ENGINE RESULTS")
    print("="*50)
    for candidate, role, evaluation in results:
        print(f"\nCandidate: {candidate}")
        print(f"Role:      {role}")
        print(f"Tech Score: {evaluation.technical_score} | Exp Score: {evaluation.experience_score}")
        print(f"Gaps:       {', '.join(evaluation.core_tech_gaps)}")
        print(f"Reasoning:  {evaluation.reasoning}")
        print("-" * 50)

if __name__ == "__main__":
    # Workaround for some event loops
    import platform
    if platform.system() == 'Windows':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
        
    asyncio.run(main())
