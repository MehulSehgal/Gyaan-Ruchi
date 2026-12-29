from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.middleware import RequestBodyLimitMiddleware
from app.routes.generation import router as generation_router
from app.routes.motion import router as motion_router
from app.services.translation import load_verified_examples

MAX_REQUEST_BYTES = 1_000_000

app = FastAPI(
    title="ISL 3D Avatar Generator",
    version="0.1.0",
    description="Local-first API for validated motion playback; no automatic ISL model is bundled.",
)
app.add_middleware(
    RequestBodyLimitMiddleware,
    max_request_bytes=MAX_REQUEST_BYTES,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(generation_router, prefix="/api")
app.include_router(motion_router, prefix="/api")


@app.get("/api/health")
def health() -> dict[str, object]:
    examples = load_verified_examples()
    return {
        "ok": True,
        "verified_examples": len(examples),
        "translation_ready": bool(examples),
        "motion_model_ready": False,
        "message": "No trained gloss-to-motion model is installed.",
    }
