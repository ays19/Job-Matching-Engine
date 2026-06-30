const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";


export interface JobDescription {
  id: string;
  title: string;
  department: string;
  description: string;
  requirements: string[];
}

export interface EvaluationResult {
  technical_score: number;
  experience_score: number;
  core_tech_gaps: string[];
  reasoning: string;
}

export interface MatchResultResponse {
  candidate_name: string;
  job_title: string;
  baseline_score: number;
  evaluation: EvaluationResult;
}


const fetchWrapper = async (url: string, options?: RequestInit) => {
  try {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch (err: any) {
    if (err.name === 'AbortError') throw err;
    throw new Error("Cannot connect to backend at localhost:8000. Make sure uvicorn is running.");
  }
};

export const api = {
  getResumes: async (): Promise<{name: string, status: "ok" | "error"}[]> => {
    const res = await fetchWrapper(`${API_BASE}/resumes`);
    const data = await res.json();
    return data.map((d: any) => ({
      name: d.filename,
      status: d.success ? "ok" : "error"
    }));
  },

  uploadResumes: async (files: File[]): Promise<{name: string, status: "ok" | "error"}[]> => {
    const formData = new FormData();
    files.forEach(f => formData.append("files", f));
    
    const res = await fetchWrapper(`${API_BASE}/upload-resumes`, {
      method: "POST",
      body: formData,
    });
    
    const data = await res.json(); // Array<{filename: string, success: boolean, error?: string}>
    
    return data.map((item: any) => ({
      name: item.filename,
      status: item.success ? "ok" : "error"
    }));
  },

  deleteResume: async (filename: string): Promise<void> => {
    await fetchWrapper(`${API_BASE}/resumes/${filename}`, { method: "DELETE" });
  },

  getJobs: async (): Promise<JobDescription[]> => {
    const res = await fetchWrapper(`${API_BASE}/jobs`);
    return res.json();
  },

  addJob: async (job: Omit<JobDescription, 'id'>): Promise<JobDescription> => {
    const newJob = { ...job, id: `jd-${Date.now()}` };
    const res = await fetchWrapper(`${API_BASE}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newJob)
    });
    return res.json();
  },

  deleteJob: async (id: string): Promise<void> => {
    await fetchWrapper(`${API_BASE}/jobs/${id}`, { method: "DELETE" });
  },

  getHealth: async () => {
    const res = await fetchWrapper(`${API_BASE}/health`);
    return res.json();
  },

  runMatchingStream: (
    onProgress: (data: any) => void,
    onComplete: (results: MatchResultResponse[]) => void,
    onError: (err: Error) => void
  ): () => void => {
    const controller = new AbortController();
    
    const start = async () => {
      try {
        const response = await fetchWrapper(`${API_BASE}/run-matching-stream`, {
          method: "POST",
          signal: controller.signal
        });

        if (!response.body) throw new Error("No readable stream in response");

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const dataStr = line.substring(6);
              try {
                const data = JSON.parse(dataStr);
                if (data.type === "progress") {
                  onProgress(data);
                } else if (data.type === "complete") {
                  onComplete(data.results);
                } else if (data.type === "error") {
                  console.error("SSE Error event:", data.message);
                }
              } catch (e) {
                console.error("Failed to parse SSE data:", dataStr, e);
              }
            }
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          console.log("Stream aborted by client");
        } else {
          onError(err);
        }
      }
    };

    start();
    
    return () => {
      controller.abort();
    };
  }
};
