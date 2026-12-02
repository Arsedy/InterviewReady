from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_cors_origins, get_data_dir
from .routers import ai, dsa, settings, system_design

app = FastAPI(
    title="InterviewReady Local API",
    version="0.1.0",
    description="100% local-first backend for DSA & System Design practice backed by JSON/Markdown files and local Ollama.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dsa.router)
app.include_router(system_design.router)
app.include_router(ai.router)
app.include_router(settings.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "data_dir": str(get_data_dir())}
