from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from agent import get_model_name, run_agent
from schemas import (
    AgentResponse,
    AskRequest,
    ConfigResponse,
    InspectRequest,
    InspectResponse,
)
from tools import TOOL_NAMES, count_repo_files, is_git_repository, resolve_repo_root

app = FastAPI(title="Codebase Agent API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/config", response_model=ConfigResponse)
def get_config() -> ConfigResponse:
    return ConfigResponse(model=get_model_name(), tools=TOOL_NAMES)


@app.post("/api/inspect", response_model=InspectResponse)
def inspect_repo(payload: InspectRequest) -> InspectResponse:
    try:
        root = resolve_repo_root(payload.repo_path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return InspectResponse(
        repo_path=str(root),
        file_count=count_repo_files(root),
        is_git_repo=is_git_repository(root),
    )


@app.post("/api/ask", response_model=AgentResponse)
def ask_agent(payload: AskRequest) -> AgentResponse:
    try:
        return run_agent(
            repo_path=payload.repo_path,
            query=payload.query,
            max_steps=payload.max_steps,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
