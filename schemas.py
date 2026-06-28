from typing import List
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    """
    Manages securely ingested environment variables.
    """
    openai_api_key: str = Field(..., description="OpenAI API Key for LLM refinement")
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

class JobDescription(BaseModel):
    id: str
    title: str
    department: str
    description: str
    requirements: List[str]

class EvaluationResult(BaseModel):
    technical_score: int = Field(..., ge=0, le=100, description="Technical Skill Alignment Score (0-100)")
    experience_score: int = Field(..., ge=0, le=100, description="Experience/Seniority Alignment Score (0-100)")
    core_tech_gaps: List[str] = Field(..., description="List of missing core tech stack skills")
    reasoning: str = Field(..., description="Structured reasoning: why they fit, why they don't, and if this specific role is their best fit.")

class MatchResultResponse(BaseModel):
    candidate_name: str
    job_title: str
    baseline_score: float
    evaluation: EvaluationResult
