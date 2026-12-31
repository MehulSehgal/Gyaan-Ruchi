#!/usr/bin/env python3
"""Calibrate and retarget extracted MediaPipe landmarks to the prototype avatar rig."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Literal

BACKEND = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND))

from app.schemas.motion_schema import MotionClip  # noqa: E402
from app.services.motion_processor import (  # noqa: E402
    Calibration,
    retarget_face,
    retarget_observation,
)


def convert_landmarks(
    input_path: Path,
    output_path: Path,
    label: str,
    overwrite: bool = False,
    classification: Literal["technical-demo", "source-derived-unverified"] = "technical-demo",
) -> Path:
    if not input_path.is_file():
        raise FileNotFoundError(f"Landmark file not found: {input_path}")
    if output_path.exists() and not overwrite:
        raise FileExistsError(f"Refusing to overwrite output: {output_path} (pass --overwrite)")
    if input_path.resolve() == output_path.resolve():
        raise ValueError("Output path must not replace the source landmark file.")
    payload = json.loads(input_path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("Landmark input must be a JSON object.")
    observations = payload.get("frames")
    if not isinstance(observations, list) or not observations:
        raise ValueError("Landmark input must contain a non-empty frames list.")
    first_pose = next(
        (
            frame.get("pose_landmarks")
            for frame in observations
            if isinstance(frame, dict)
            and isinstance(frame.get("pose_landmarks"), list)
            and len(frame["pose_landmarks"]) >= 33
        ),
        None,
    )
    if first_pose is None:
        raise ValueError("No complete body pose was found for calibration.")

    calibration = Calibration.from_pose(first_pose)
    frames = []
    for observation in observations:
        if not isinstance(observation, dict):
            raise ValueError("Each landmark frame must be a JSON object.")
        try:
            timestamp = float(observation["time"])
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError("Every landmark frame must include a numeric timestamp.") from error
        if not math.isfinite(timestamp) or not 0 <= timestamp <= 60:
            raise ValueError("Landmark timestamps must be finite and within 0-60 seconds.")
        try:
            joints = retarget_observation(observation, calibration)
        except ValueError:
            continue
        frame = {"time": timestamp, "joints": joints}
        face = retarget_face(observation, calibration)
        if face is not None:
            frame["face"] = face[1]
        frames.append(frame)
    if not frames:
        raise ValueError("No frames could be retargeted.")
    if len(frames) > 1800:
        raise ValueError("Retargeted motion exceeds 1800 frames; shorten or downsample the capture.")

    try:
        source_fps = float(payload.get("fps", 30))
        source_duration = float(payload.get("duration", frames[-1]["time"]))
    except (TypeError, ValueError) as error:
        raise ValueError("Landmark fps and duration must be numeric.") from error
    if not math.isfinite(source_fps) or not 1 <= source_fps <= 240:
        raise ValueError("Landmark fps must be finite and within 1-240.")
    if not math.isfinite(source_duration) or not 0 <= source_duration <= 60:
        raise ValueError("Landmark duration must be finite and within 0-60 seconds.")
    fps = max(1, min(120, round(source_fps)))
    duration = min(
        60.0,
        max(source_duration, frames[-1]["time"], 1 / fps),
    )
    motion = MotionClip.model_validate(
        {
            "schema_version": 1,
            "gloss": label,
            "classification": classification,
            "fps": fps,
            "duration": duration,
            "frames": frames,
            "reviewed_by": None,
        }
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(motion.model_dump_json(indent=2), encoding="utf-8")
    return output_path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--label", default="UNVERIFIED_CAPTURE")
    parser.add_argument(
        "--classification",
        choices=("technical-demo", "source-derived-unverified"),
        default="technical-demo",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    try:
        output = convert_landmarks(
            args.input,
            args.output,
            args.label,
            args.overwrite,
            args.classification,
        )
    except (FileNotFoundError, FileExistsError, OSError, ValueError, json.JSONDecodeError) as error:
        print(f"Retargeting failed: {error}", file=sys.stderr)
        return 1
    if args.classification == "source-derived-unverified":
        print(f"Saved source-derived research motion to {output}; Deaf ISL review is still required.")
    else:
        print(f"Saved unverified technical motion to {output}; signer review is still required.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
