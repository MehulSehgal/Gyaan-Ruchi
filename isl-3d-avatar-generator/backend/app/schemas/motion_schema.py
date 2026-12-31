from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_MOTION_SECONDS = 60
MAX_MOTION_FRAMES = 1800

JOINT_NAMES = frozenset(
    {
        "neck",
        "head",
        "leftShoulder",
        "leftElbow",
        "leftWrist",
        "rightShoulder",
        "rightElbow",
        "rightWrist",
        "leftHip",
        "leftKnee",
        "leftAnkle",
        "rightHip",
        "rightKnee",
        "rightAnkle",
        *(
            f"{side}{finger}{segment}"
            for side in ("left", "right")
            for finger in ("Thumb", "Index", "Middle", "Ring", "Little")
            for segment in (1, 2, 3)
        ),
    }
)


class FacialMotion(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    mouth_open: float = Field(ge=0, le=1)
    left_brow_raise: float = Field(ge=0, le=1)
    right_brow_raise: float = Field(ge=0, le=1)


class MotionFrame(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    time: float = Field(ge=0, le=MAX_MOTION_SECONDS)
    joints: dict[str, tuple[float, float, float, float]] = Field(max_length=80)
    face: FacialMotion | None = None

    @field_validator("joints")
    @classmethod
    def validate_joint_rotations(
        cls, joints: dict[str, tuple[float, float, float, float]]
    ) -> dict[str, tuple[float, float, float, float]]:
        for name, quaternion in joints.items():
            if name not in JOINT_NAMES:
                raise ValueError(f"Unknown rig joint: {name}")
            magnitude = sum(component * component for component in quaternion) ** 0.5
            if not 0.5 < magnitude < 1.5:
                raise ValueError(f"Joint {name} must have a non-zero unit quaternion")
        return joints


class MotionClip(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    schema_version: Literal[1]
    gloss: str = Field(min_length=1, max_length=120)
    classification: Literal["technical-demo", "source-derived-unverified", "verified-isl"]
    fps: int = Field(ge=1, le=120)
    duration: float = Field(gt=0, le=MAX_MOTION_SECONDS)
    frames: list[MotionFrame] = Field(min_length=1, max_length=MAX_MOTION_FRAMES)
    reviewed_by: str | None = Field(default=None, max_length=120)

    @field_validator("gloss")
    @classmethod
    def strip_gloss(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Gloss must not be blank")
        return cleaned

    @model_validator(mode="after")
    def validate_timeline_and_review(self) -> MotionClip:
        previous = -1.0
        for frame in self.frames:
            if frame.time < previous:
                raise ValueError("Frame timestamps must be nondecreasing")
            if frame.time > self.duration:
                raise ValueError("Frame timestamp exceeds clip duration")
            previous = frame.time
        if self.classification == "verified-isl" and not (self.reviewed_by or "").strip():
            raise ValueError("Verified ISL motion requires reviewer attribution")
        return self


class MotionUploadResponse(BaseModel):
    motion_id: str
    classification: Literal["technical-demo", "source-derived-unverified", "verified-isl"]
    message: str
