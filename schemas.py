from typing import Any

from pydantic import BaseModel, Field


class ToolTraceStep(BaseModel):
    tool_name: str
    arguments: dict[str, Any] = Field(default_factory=dict)
    result_preview: str
    duration_ms: float


class Citation(BaseModel):
    file_path: str
    line_number: int


class AgentResponse(BaseModel):
    answer: str
    citations: list[Citation] = Field(default_factory=list)
    steps: list[ToolTraceStep] = Field(default_factory=list)
    total_latency_ms: float
    total_tokens: int
    model: str
    steps_limit_reached: bool = False


class ConfigResponse(BaseModel):
    model: str
    tools: list[str]


class InspectRequest(BaseModel):
    repo_path: str = Field(min_length=1, max_length=500)


class InspectResponse(BaseModel):
    repo_path: str
    file_count: int
    is_git_repo: bool


class AskRequest(BaseModel):
    repo_path: str = Field(min_length=1, max_length=500)
    query: str = Field(min_length=1, max_length=2000)
    max_steps: int = Field(default=6, ge=1, le=10)
