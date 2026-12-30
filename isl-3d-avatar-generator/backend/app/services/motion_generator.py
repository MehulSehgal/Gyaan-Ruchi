from __future__ import annotations

import json
from pathlib import Path

from app.schemas.motion_schema import MotionClip
from app.services.translation import DATA_DIR, ResearchExample, VerifiedExample


VERIFIED_MOTION_DIR = DATA_DIR / "verified_motions"
RESEARCH_MOTION_DIR = DATA_DIR / "research_motions"


def load_verified_motion(example: VerifiedExample) -> MotionClip:
    motion_path = (VERIFIED_MOTION_DIR / example["motion_file"]).resolve()
    if motion_path.parent != VERIFIED_MOTION_DIR.resolve():
        raise ValueError("Verified motion path is outside the approved motion directory.")
    try:
        motion = MotionClip.model_validate_json(motion_path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise FileNotFoundError("The verified sign motion file is missing.") from error
    except (OSError, ValueError, json.JSONDecodeError) as error:
        raise ValueError("The verified sign motion file is invalid.") from error
    if motion.classification != "verified-isl":
        raise ValueError("A verified translation must point to signer-reviewed motion.")
    if motion.reviewed_by != example["reviewed_by"]:
        raise ValueError("Translation and motion reviewer attribution do not match.")
    return motion


def load_research_motion(example: ResearchExample) -> MotionClip:
    motion_path = (RESEARCH_MOTION_DIR / example["motion_file"]).resolve()
    if motion_path.parent != RESEARCH_MOTION_DIR.resolve():
        raise ValueError("Research motion path is outside the local research directory.")
    try:
        motion = MotionClip.model_validate_json(motion_path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise FileNotFoundError("The local ISLVT research motion file is missing.") from error
    except (OSError, ValueError, json.JSONDecodeError) as error:
        raise ValueError("The local ISLVT research motion file is invalid.") from error
    if motion.classification != "source-derived-unverified":
        raise ValueError("A research example must point to source-derived unverified motion.")
    return motion
