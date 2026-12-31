#!/usr/bin/env python3
"""Build one locally retargeted, unverified motion clip for each word-named video."""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path
from typing import Any

BACKEND = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND))

from app.schemas.motion_schema import MotionClip  # noqa: E402
from app.services.motion_processor import (  # noqa: E402
    Calibration,
    retarget_face,
    retarget_observation,
)

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))

from extract_landmarks import _landmark_dict  # noqa: E402

VIDEO_SUFFIXES = frozenset({".avi", ".m4v", ".mov", ".mp4", ".webm"})
DEFAULT_VIDEO_DIR = Path("/sign_videos")
DEFAULT_OUTPUT_DIR = (
    Path(__file__).resolve().parents[1]
    / "frontend"
    / "public"
    / "lesson-motions"
)


def normalize_word(video_path: Path) -> str:
    word = video_path.stem.strip().upper()
    if not re.fullmatch(r"[A-Z0-9]+(?:[-_][A-Z0-9]+)*", word):
        raise ValueError(
            f"Video name must be one word using letters, numbers, '-' or '_': {video_path.name}"
        )
    return word


def smooth_landmarks(
    observations: list[dict[str, Any]],
    alpha: float = 0.65,
) -> list[dict[str, Any]]:
    if not 0 < alpha <= 1:
        raise ValueError("Smoothing alpha must be greater than 0 and at most 1.")

    previous: dict[tuple[str, int, str, int, str], float] = {}
    smoothed: list[dict[str, Any]] = []
    for observation in observations:
        frame = json.loads(json.dumps(observation))
        collections: list[tuple[str, list[dict[str, Any]]]] = []
        for name in ("pose_landmarks", "face_landmarks"):
            landmarks = frame.get(name)
            if isinstance(landmarks, list):
                collections.append((name, landmarks))
        hands = frame.get("hands")
        if isinstance(hands, list):
            for hand_index, hand in enumerate(hands):
                if isinstance(hand, dict) and isinstance(hand.get("landmarks"), list):
                    collections.append((f"hand:{hand.get('handedness', hand_index)}", hand["landmarks"]))

        for collection, landmarks in collections:
            for index, landmark in enumerate(landmarks):
                if not isinstance(landmark, dict):
                    continue
                for coordinate in ("x", "y", "z"):
                    value = landmark.get(coordinate)
                    if not isinstance(value, (int, float)) or not math.isfinite(value):
                        continue
                    key = (collection, len(landmarks), "", index, coordinate)
                    last = previous.get(key)
                    filtered = float(value) if last is None else alpha * float(value) + (1 - alpha) * last
                    landmark[coordinate] = filtered
                    previous[key] = filtered
        smoothed.append(frame)
    return smoothed


def holistically_extract_video(
    video_path: Path,
    model_path: Path,
    max_seconds: float = 60,
) -> tuple[int, list[dict[str, Any]]]:
    if not video_path.is_file():
        raise FileNotFoundError(f"Input video not found: {video_path}")
    if not model_path.is_file():
        raise FileNotFoundError(f"MediaPipe Holistic Landmarker model not found: {model_path}")
    if not 0 < max_seconds <= 60:
        raise ValueError("Maximum extraction duration must be between 0 and 60 seconds.")

    try:
        import cv2
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions
        from mediapipe.tasks.python import vision
    except ImportError as error:
        raise RuntimeError(
            "Install backend/requirements-vision.txt to use MediaPipe Holistic extraction."
        ) from error

    holistic_type = getattr(vision, "HolisticLandmarker", None)
    holistic_options = getattr(vision, "HolisticLandmarkerOptions", None)
    if holistic_type is None or holistic_options is None:
        raise RuntimeError(
            "MediaPipe HolisticLandmarker is unavailable; install mediapipe 0.10.35 or newer."
        )

    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise RuntimeError(f"Could not open input video: {video_path}")
    fps = float(capture.get(cv2.CAP_PROP_FPS))
    width = float(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = float(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if not math.isfinite(fps) or not 1 <= fps <= 240:
        capture.release()
        raise RuntimeError("The input video did not report a supported frame rate (1-240 fps).")
    if not math.isfinite(width) or not math.isfinite(height) or width <= 0 or height <= 0:
        capture.release()
        raise RuntimeError("The input video did not report valid frame dimensions.")

    output_fps = min(fps, 30.0)
    sample_interval_ms = 1000 / output_fps
    aspect_ratio = width / height
    options = holistic_options(
        base_options=BaseOptions(model_asset_path=str(model_path)),
        running_mode=vision.RunningMode.VIDEO,
        output_face_blendshapes=True,
    )
    observations: list[dict[str, Any]] = []
    previous_timestamp = -1
    next_sample_timestamp = 0.0
    frame_index = 0
    try:
        with holistic_type.create_from_options(options) as detector:
            while True:
                ok, bgr = capture.read()
                if not ok:
                    break
                timestamp_ms = max(previous_timestamp + 1, round(frame_index * 1000 / fps))
                previous_timestamp = timestamp_ms
                if timestamp_ms >= max_seconds * 1000:
                    raise ValueError(
                        f"Video exceeds the {max_seconds:g}-second limit; shorten it before processing."
                    )
                if timestamp_ms < next_sample_timestamp:
                    frame_index += 1
                    continue
                next_sample_timestamp = timestamp_ms + sample_interval_ms
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                result = detector.detect_for_video(image, timestamp_ms)
                pose = (
                    [_landmark_dict(point, aspect_ratio) for point in result.pose_landmarks]
                    if result.pose_landmarks
                    else None
                )
                hands = []
                for side in ("left", "right"):
                    points = getattr(result, f"{side}_hand_landmarks")
                    if points:
                        hands.append(
                            {
                                "handedness": side.title(),
                                "landmarks": [_landmark_dict(point, aspect_ratio) for point in points],
                            }
                        )
                face = (
                    [_landmark_dict(point, aspect_ratio) for point in result.face_landmarks]
                    if result.face_landmarks
                    else None
                )
                blendshapes = [
                    {"category": item.category_name, "score": float(item.score)}
                    for item in (result.face_blendshapes or [])
                ]
                observations.append(
                    {
                        "time": timestamp_ms / 1000,
                        "pose_landmarks": pose,
                        "hands": hands,
                        "face_landmarks": face,
                        "face_blendshapes": blendshapes,
                    }
                )
                frame_index += 1
    finally:
        capture.release()

    if not observations:
        raise RuntimeError("The input video contained no readable frames.")
    return round(output_fps), smooth_landmarks(observations)


def retarget_observations(
    observations: list[dict[str, Any]],
    fps: int,
    gloss: str,
) -> MotionClip:
    if not observations:
        raise ValueError("At least one landmark frame is required.")
    first_pose = next(
        (
            item.get("pose_landmarks")
            for item in observations
            if isinstance(item, dict)
            and isinstance(item.get("pose_landmarks"), list)
            and len(item["pose_landmarks"]) >= 33
        ),
        None,
    )
    if first_pose is None:
        raise ValueError("No complete body pose was found for calibration.")

    calibration = Calibration.from_pose(first_pose)
    frames = []
    for observation in observations:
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
        frame: dict[str, Any] = {"time": timestamp, "joints": joints}
        face = retarget_face(observation, calibration)
        if face is not None:
            frame["face"] = face[1]
        frames.append(frame)
    if not frames:
        raise ValueError("No frames could be retargeted.")
    if len(frames) > 1800:
        raise ValueError("Retargeted motion exceeds 1800 frames; shorten the capture.")

    duration = max(float(observations[-1]["time"]), frames[-1]["time"], 1 / fps)
    return MotionClip.model_validate(
        {
            "schema_version": 1,
            "gloss": gloss,
            "classification": "source-derived-unverified",
            "fps": fps,
            "duration": min(60.0, duration),
            "frames": frames,
            "reviewed_by": None,
        }
    )


def build_word_motions(
    input_dir: Path,
    model_path: Path,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
    overwrite: bool = False,
    max_seconds: float = 60,
) -> list[Path]:
    if not input_dir.is_dir():
        raise FileNotFoundError(f"Video directory not found: {input_dir}")
    videos = sorted(
        (path for path in input_dir.iterdir() if path.is_file() and path.suffix.lower() in VIDEO_SUFFIXES),
        key=lambda path: path.name.casefold(),
    )
    if not videos:
        raise FileNotFoundError(f"No supported videos found in: {input_dir}")
    if not model_path.is_file():
        raise FileNotFoundError(f"MediaPipe Holistic Landmarker model not found: {model_path}")

    names: dict[str, Path] = {}
    for video in videos:
        word = normalize_word(video)
        if word in names:
            raise ValueError(f"Video names collide after word normalization: {names[word].name}, {video.name}")
        names[word] = video

    output_dir.mkdir(parents=True, exist_ok=True)
    outputs = []
    failures = []
    for word, video in names.items():
        output_path = output_dir / f"{word}.json"
        if output_path.exists() and not overwrite:
            failures.append(f"{video.name}: refusing to overwrite {output_path} (pass --overwrite)")
            continue
        try:
            fps, observations = holistically_extract_video(video, model_path, max_seconds)
            motion = retarget_observations(observations, fps, word)
            output_path.write_text(motion.model_dump_json(indent=2), encoding="utf-8")
            outputs.append(output_path)
        except (OSError, RuntimeError, ValueError) as error:
            failures.append(f"{video.name}: {error}")
    manifest = {
        "words": sorted(
            path.stem
            for path in output_dir.glob("*.json")
            if path.name != "manifest.json"
            and re.fullmatch(r"[A-Z0-9]+(?:[-_][A-Z0-9]+)*", path.stem)
        )
    }
    (output_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n",
        encoding="utf-8",
    )
    if failures:
        raise RuntimeError(
            "Some word videos could not be converted:\n" + "\n".join(failures)
        )
    return outputs


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, default=DEFAULT_VIDEO_DIR)
    parser.add_argument("--model", type=Path, required=True, help="Local Holistic Landmarker .task model.")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--max-seconds", type=float, default=60)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    try:
        outputs = build_word_motions(
            args.input_dir,
            args.model,
            args.output_dir,
            args.overwrite,
            args.max_seconds,
        )
    except (FileNotFoundError, OSError, RuntimeError, ValueError) as error:
        print(f"Word-motion build failed: {error}", file=sys.stderr)
        return 1
    print(f"Built {len(outputs)} source-derived, unverified word motion(s):")
    for output in outputs:
        print(f"  {output}")
    print("Signer review is required before any motion is presented as verified ISL.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
