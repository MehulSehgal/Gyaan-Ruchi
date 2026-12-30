#!/usr/bin/env python3
"""Extract pose, hand, and face landmarks from a user-provided video using MediaPipe Tasks."""

from __future__ import annotations

import argparse
import json
import math
import sys
from contextlib import ExitStack
from pathlib import Path
from typing import Any


def _landmark_dict(landmark: Any, aspect_ratio: float) -> dict[str, float]:
    result = {
        "x": float(landmark.x) * aspect_ratio,
        "y": float(landmark.y),
        "z": float(landmark.z) * aspect_ratio,
    }
    visibility = getattr(landmark, "visibility", None)
    if visibility is not None:
        result["visibility"] = float(visibility)
    return result


def _face_blendshapes(result: Any) -> list[dict[str, float | str]]:
    if not result.face_blendshapes:
        return []
    return [
        {
            "category": category.category_name,
            "score": float(category.score),
        }
        for category in result.face_blendshapes[0]
    ]


def extract_landmarks(
    video_path: Path,
    output_path: Path,
    pose_model: Path,
    hand_model: Path,
    face_model: Path | None = None,
    max_seconds: float = 60,
    overwrite: bool = False,
) -> Path:
    for label, path in (
        ("input video", video_path),
        ("Pose Landmarker model", pose_model),
        ("Hand Landmarker model", hand_model),
    ):
        if not path.is_file():
            raise FileNotFoundError(f"{label} not found: {path}")
    if face_model is not None and not face_model.is_file():
        raise FileNotFoundError(f"Face Landmarker model not found: {face_model}")
    if output_path.exists() and not overwrite:
        raise FileExistsError(f"Refusing to overwrite output: {output_path} (pass --overwrite)")
    if video_path.resolve() == output_path.resolve():
        raise ValueError("Output path must not replace the source video.")
    if not 0 < max_seconds <= 60:
        raise ValueError("Maximum extraction duration must be between 0 and 60 seconds.")

    try:
        import cv2
        import mediapipe as mp
        from mediapipe.tasks import python
        from mediapipe.tasks.python import vision
    except ImportError as error:
        raise RuntimeError(
            "Install backend/requirements-vision.txt to use MediaPipe Tasks extraction."
        ) from error

    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise RuntimeError(f"Could not open input video: {video_path}")
    fps = float(capture.get(cv2.CAP_PROP_FPS))
    if not math.isfinite(fps) or not 1 <= fps <= 240:
        capture.release()
        raise RuntimeError("The input video did not report a supported frame rate (1-240 fps).")
    width = float(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = float(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if not math.isfinite(width) or not math.isfinite(height) or width <= 0 or height <= 0:
        capture.release()
        raise RuntimeError("The input video did not report valid frame dimensions.")
    aspect_ratio = width / height
    output_fps = min(fps, 30.0)
    sample_interval_ms = 1000 / output_fps

    pose_options = vision.PoseLandmarkerOptions(
        base_options=python.BaseOptions(model_asset_path=str(pose_model)),
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
    )
    hand_options = vision.HandLandmarkerOptions(
        base_options=python.BaseOptions(model_asset_path=str(hand_model)),
        running_mode=vision.RunningMode.VIDEO,
        num_hands=2,
    )
    face_options = (
        vision.FaceLandmarkerOptions(
            base_options=python.BaseOptions(model_asset_path=str(face_model)),
            running_mode=vision.RunningMode.VIDEO,
            num_faces=1,
            output_face_blendshapes=True,
        )
        if face_model is not None
        else None
    )

    frames: list[dict[str, Any]] = []
    previous_timestamp = -1
    next_sample_timestamp = 0.0
    frame_index = 0
    try:
        with ExitStack() as stack:
            pose_detector = stack.enter_context(
                vision.PoseLandmarker.create_from_options(pose_options)
            )
            hand_detector = stack.enter_context(
                vision.HandLandmarker.create_from_options(hand_options)
            )
            face_detector = (
                stack.enter_context(vision.FaceLandmarker.create_from_options(face_options))
                if face_options is not None
                else None
            )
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
                pose_result = pose_detector.detect_for_video(image, timestamp_ms)
                hand_result = hand_detector.detect_for_video(image, timestamp_ms)
                face_result = (
                    face_detector.detect_for_video(image, timestamp_ms)
                    if face_detector is not None
                    else None
                )

                pose_landmarks = (
                    [_landmark_dict(point, aspect_ratio) for point in pose_result.pose_landmarks[0]]
                    if pose_result.pose_landmarks
                    else None
                )
                hands = []
                for index, points in enumerate(hand_result.hand_landmarks):
                    handedness = "Unknown"
                    if index < len(hand_result.handedness) and hand_result.handedness[index]:
                        handedness = hand_result.handedness[index][0].category_name
                    hands.append(
                        {
                            "handedness": handedness,
                            "landmarks": [_landmark_dict(point, aspect_ratio) for point in points],
                        }
                    )
                face_landmarks = (
                    [_landmark_dict(point, aspect_ratio) for point in face_result.face_landmarks[0]]
                    if face_result is not None and face_result.face_landmarks
                    else None
                )
                frames.append(
                    {
                        "time": timestamp_ms / 1000,
                        "pose_landmarks": pose_landmarks,
                        "hands": hands,
                        "face_landmarks": face_landmarks,
                        "face_blendshapes": (
                            _face_blendshapes(face_result) if face_result is not None else []
                        ),
                    }
                )
                frame_index += 1
    finally:
        capture.release()

    if not frames:
        raise RuntimeError("The input video contained no readable frames.")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "schema_version": 1,
        "fps": round(output_fps),
        "duration": len(frames) / round(output_fps),
        "frames": frames,
    }
    output_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    return output_path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", type=Path, required=True)
    parser.add_argument("--pose-model", type=Path, required=True)
    parser.add_argument("--hand-model", type=Path, required=True)
    parser.add_argument(
        "--face-model",
        type=Path,
        help="Optional; omit to avoid extracting facial landmarks and blendshapes.",
    )
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--max-seconds", type=float, default=60)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    try:
        output = extract_landmarks(
            args.video,
            args.output,
            args.pose_model,
            args.hand_model,
            args.face_model,
            max_seconds=args.max_seconds,
            overwrite=args.overwrite,
        )
    except (FileNotFoundError, FileExistsError, RuntimeError, ValueError) as error:
        print(f"Landmark extraction failed: {error}", file=sys.stderr)
        return 1
    print(f"Saved local landmark data to {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
