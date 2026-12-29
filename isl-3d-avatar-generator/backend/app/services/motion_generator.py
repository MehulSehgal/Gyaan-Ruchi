from __future__ import annotations

import json
from pathlib import Path

from app.schemas.motion_schema import MotionClip
from app.services.translation import DATA_DIR, VerifiedExample


VERIFIED_MOTION_DIR = DATA_DIR / "verified_motions"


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
