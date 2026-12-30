from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.motion_schema import MotionClip
from app.services.motion_generator import load_research_motion, load_verified_motion
from app.services.translation import (
    load_research_examples,
    load_verified_examples,
    translate_research_text,
    translate_verified_text,
)

router = APIRouter(tags=["generation"])


class GenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=300)

    @field_validator("text")
    @classmethod
    def strip_text(cls, text: str) -> str:
        cleaned = text.strip()
        if not cleaned:
            raise ValueError("Text must not be blank.")
        return cleaned


class ResearchSourceResponse(BaseModel):
    dataset: str
    attribution: str
    doi: str
    license: str
    url: str


class GenerationResponse(BaseModel):
    status: Literal["generated", "research-demo", "unsupported"]
    message: str
    gloss: list[str] | None
    motion: MotionClip | None
    source: ResearchSourceResponse | None = None


@router.post("/generate", response_model=GenerationResponse)
def generate(request: GenerationRequest) -> GenerationResponse:
    try:
        examples = load_verified_examples()
        translation = translate_verified_text(request.text, examples)
        research = None
        if translation is None:
            research_examples = load_research_examples()
            research = translate_research_text(request.text, research_examples)
    except ValueError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error

    if translation is None and research is None:
        return GenerationResponse(
            status="unsupported",
            message="No signer-verified translation and motion are available for this exact sentence.",
            gloss=None,
            motion=None,
        )

    if translation is not None:
        try:
            motion = load_verified_motion(translation)
        except FileNotFoundError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=500, detail=str(error)) from error
        return GenerationResponse(
            status="generated",
            message=f"Loaded signer-reviewed ISL motion reviewed by {translation['reviewed_by']}.",
            gloss=translation["gloss"],
            motion=motion,
        )

    assert research is not None
    try:
        motion = load_research_motion(research)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    return GenerationResponse(
        status="research-demo",
        message=(
            f"Research preview from {research['source']['dataset']}. The motion was retargeted "
            "from a source video and has not been checked by a Deaf ISL educator; it may be inaccurate."
        ),
        gloss=research["gloss"],
        motion=motion,
        source=ResearchSourceResponse(**research["source"]),
    )
