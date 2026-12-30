import logging
import threading
import time
from collections import defaultdict, deque

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse

from agent import get_model_name, run_agent
from schemas import (
    AgentResponse,
    AskRequest,
    ConfigResponse,
    InspectRequest,
    InspectResponse,
)
from tools import TOOL_NAMES, count_repo_files, is_git_repository, resolve_repo_root

logger = logging.getLogger("codebase_agent.api")

app = FastAPI(title="Codebase Agent API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def _check_rate_limit(client_key: str, max_requests: int, window_seconds: int = 60) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _RATE_LOCK:
        bucket = _RATE_BUCKETS[client_key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded. Please wait before trying again.",
            )
        bucket.append(now)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )


@app.get("/api/config", response_model=ConfigResponse)
def get_config() -> ConfigResponse:
    return ConfigResponse(model=get_model_name(), tools=TOOL_NAMES)


@app.post("/api/inspect", response_model=InspectResponse)
def inspect_repo(payload: InspectRequest, request: Request) -> InspectResponse:
    client_host = request.client.host if request.client else "unknown"
    _check_rate_limit(f"inspect:{client_host}", max_requests=20)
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
def ask_agent(payload: AskRequest, request: Request) -> AgentResponse:
    client_host = request.client.host if request.client else "unknown"
    _check_rate_limit(f"ask:{client_host}", max_requests=10)
    try:
        return run_agent(
            repo_path=payload.repo_path,
            query=payload.query,
            max_steps=payload.max_steps,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        logger.warning("Agent configuration/runtime error: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Agent service is unavailable or not configured properly.",
        ) from exc
    except Exception:
        logger.exception("Agent execution failed")
        raise HTTPException(
            status_code=500,
            detail="Failed to process repository analysis request.",
        )
