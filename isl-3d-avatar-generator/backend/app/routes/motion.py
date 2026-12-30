from __future__ import annotations

import json
import uuid
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.schemas.motion_schema import MotionClip, MotionUploadResponse
from app.services.translation import DATA_DIR

router = APIRouter(tags=["motion"])
SAMPLE_MOTION_DIR = DATA_DIR / "sample_motions"
VERIFIED_MOTION_DIR = DATA_DIR / "verified_motions"
RESEARCH_MOTION_DIR = DATA_DIR / "research_motions"
USER_MOTION_DIR = DATA_DIR / "user_motions"


class MotionPreviewResponse(BaseModel):
    valid: bool
    classification: str
    frame_count: int
    duration: float
    message: str


@router.post("/motion/preview", response_model=MotionPreviewResponse)
def preview_motion(motion: MotionClip) -> MotionPreviewResponse:
    return MotionPreviewResponse(
        valid=True,
        classification=motion.classification,
        frame_count=len(motion.frames),
        duration=motion.duration,
        message="Motion passed schema checks. Preview does not verify ISL accuracy.",
    )


@router.post("/motion/upload", response_model=MotionUploadResponse, status_code=201)
def upload_motion(motion: MotionClip) -> MotionUploadResponse:
    USER_MOTION_DIR.mkdir(parents=True, exist_ok=True)
    motion_id = uuid.uuid4().hex
    destination = (USER_MOTION_DIR / f"{motion_id}.json").resolve()
    if destination.parent != USER_MOTION_DIR.resolve():
        raise HTTPException(status_code=500, detail="Could not create a safe motion path.")
    temporary = destination.with_suffix(".tmp")
    try:
        temporary.write_text(
            json.dumps(motion.model_dump(), separators=(",", ":")),
            encoding="utf-8",
        )
        temporary.replace(destination)
    except OSError as error:
        temporary.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Could not store the motion JSON locally.") from error
    return MotionUploadResponse(
        motion_id=motion_id,
        classification=motion.classification,
        message="Validated motion saved locally. Review status is user-provided, not independently verified.",
    )


@router.get("/motions")
def list_motions() -> list[dict[str, str]]:
    motions: list[dict[str, str]] = []
    for folder, category in (
        (SAMPLE_MOTION_DIR, "technical-demo"),
        (VERIFIED_MOTION_DIR, "verified-isl"),
        (RESEARCH_MOTION_DIR, "source-derived-unverified"),
        (USER_MOTION_DIR, "user-upload"),
    ):
        if not folder.is_dir():
            continue
        for path in sorted(folder.glob("*.json")):
            try:
                motion = MotionClip.model_validate_json(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            motions.append(
                {
                    "id": path.stem,
                    "gloss": motion.gloss,
                    "classification": motion.classification,
                    "category": category,
                }
            )
    return motions
