from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np


HAND_LANDMARKS = {
    "Thumb": (1, 2, 3, 4),
    "Index": (5, 6, 7, 8),
    "Middle": (9, 10, 11, 12),
    "Ring": (13, 14, 15, 16),
    "Little": (17, 18, 19, 20),
}


@dataclass(frozen=True)
class Calibration:
    origin: tuple[float, float, float]
    units_per_image_unit: float

    @classmethod
    def from_pose(cls, pose_landmarks: list[dict[str, float]]) -> Calibration:
        if len(pose_landmarks) <= 24:
            raise ValueError("Pose needs shoulder and hip landmarks for calibration.")
        left_shoulder = np.array(_point(pose_landmarks[11]))
        right_shoulder = np.array(_point(pose_landmarks[12]))
        left_hip = np.array(_point(pose_landmarks[23]))
        right_hip = np.array(_point(pose_landmarks[24]))
        shoulder_width = float(np.linalg.norm(left_shoulder - right_shoulder))
        if shoulder_width < 1e-4:
            raise ValueError("Shoulder landmarks are too close to calibrate scale.")
        hip_center = (left_hip + right_hip) / 2
        return cls(
            origin=tuple(float(value) for value in hip_center),
            units_per_image_unit=0.72 / shoulder_width,
        )

    def point_to_avatar(self, point: dict[str, float]) -> np.ndarray:
        source = np.asarray(_point(point), dtype=np.float64)
        origin = np.asarray(self.origin, dtype=np.float64)
        delta = (source - origin) * self.units_per_image_unit
        return np.array([delta[0], -delta[1], -delta[2]], dtype=np.float64)


def _point(landmark: dict[str, float]) -> tuple[float, float, float]:
    try:
        return float(landmark["x"]), float(landmark["y"]), float(landmark["z"])
    except (KeyError, TypeError, ValueError) as error:
        raise ValueError("Landmark must contain numeric x, y, and z coordinates.") from error


def quaternion_between(source: np.ndarray, target: np.ndarray) -> tuple[float, float, float, float]:
    """Return an xyzw unit quaternion rotating source onto target."""
    source_norm = float(np.linalg.norm(source))
    target_norm = float(np.linalg.norm(target))
    if source_norm < 1e-8 or target_norm < 1e-8:
        raise ValueError("Cannot retarget a zero-length limb vector.")
    a = source / source_norm
    b = target / target_norm
    dot = float(np.clip(np.dot(a, b), -1.0, 1.0))
    if dot < -0.999999:
        axis = np.cross(a, np.array([1.0, 0.0, 0.0]))
        if np.linalg.norm(axis) < 1e-8:
            axis = np.cross(a, np.array([0.0, 0.0, 1.0]))
        axis /= np.linalg.norm(axis)
        return float(axis[0]), float(axis[1]), float(axis[2]), 0.0
    cross = np.cross(a, b)
    quaternion = np.array([cross[0], cross[1], cross[2], 1.0 + dot])
    quaternion /= np.linalg.norm(quaternion)
    return tuple(float(value) for value in quaternion)


def quaternion_multiply(
    left: tuple[float, float, float, float],
    right: tuple[float, float, float, float],
) -> tuple[float, float, float, float]:
    lx, ly, lz, lw = left
    rx, ry, rz, rw = right
    return (
        lw * rx + lx * rw + ly * rz - lz * ry,
        lw * ry - lx * rz + ly * rw + lz * rx,
        lw * rz + lx * ry - ly * rx + lz * rw,
        lw * rw - lx * rx - ly * ry - lz * rz,
    )


def quaternion_inverse(
    quaternion: tuple[float, float, float, float],
) -> tuple[float, float, float, float]:
    x, y, z, w = quaternion
    magnitude = x * x + y * y + z * z + w * w
    if magnitude < 1e-12:
        raise ValueError("Cannot invert a zero quaternion.")
    return -x / magnitude, -y / magnitude, -z / magnitude, w / magnitude


def rotate_vector(
    quaternion: tuple[float, float, float, float], vector: np.ndarray
) -> np.ndarray:
    x, y, z, w = quaternion
    rotation = np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ],
        dtype=np.float64,
    )
    return rotation @ vector


def retarget_observation(
    observation: dict[str, Any], calibration: Calibration
) -> dict[str, tuple[float, float, float, float]]:
    """Convert image-space bone vectors to local joint rotations using a neutral-axis calibration."""
    pose = observation.get("pose_landmarks")
    if not isinstance(pose, list) or len(pose) < 33:
        raise ValueError("Observation is missing full body pose landmarks.")

    points = [calibration.point_to_avatar(point) for point in pose]
    rotations: dict[str, tuple[float, float, float, float]] = {}
    down = np.array([0.0, -1.0, 0.0])
    world_rotations: dict[str, tuple[float, float, float, float]] = {}
    for side, shoulder_index, elbow_index, wrist_index, hip_index, knee_index, ankle_index, foot_index in (
        ("left", 11, 13, 15, 23, 25, 27, 31),
        ("right", 12, 14, 16, 24, 26, 28, 32),
    ):
        shoulder_rotation = quaternion_between(down, points[elbow_index] - points[shoulder_index])
        elbow_rotation = quaternion_between(down, points[wrist_index] - points[elbow_index])
        rotations[f"{side}Shoulder"] = shoulder_rotation
        rotations[f"{side}Elbow"] = quaternion_multiply(
            quaternion_inverse(shoulder_rotation), elbow_rotation
        )
        world_rotations[f"{side}Elbow"] = elbow_rotation

        hip_rotation = quaternion_between(down, points[knee_index] - points[hip_index])
        knee_rotation = quaternion_between(down, points[ankle_index] - points[knee_index])
        rotations[f"{side}Hip"] = hip_rotation
        rotations[f"{side}Knee"] = quaternion_multiply(
            quaternion_inverse(hip_rotation), knee_rotation
        )
        ankle_rotation = quaternion_between(down, points[foot_index] - points[ankle_index])
        rotations[f"{side}Ankle"] = quaternion_multiply(
            quaternion_inverse(knee_rotation), ankle_rotation
        )

    hands = observation.get("hands", [])
    if isinstance(hands, list):
        for hand in hands:
            if not isinstance(hand, dict):
                continue
            handedness = hand.get("handedness")
            landmarks = hand.get("landmarks")
            if handedness not in ("Left", "Right") or not isinstance(landmarks, list) or len(landmarks) != 21:
                continue
            side = handedness.lower()
            hand_points = [calibration.point_to_avatar(point) for point in landmarks]
            palm_direction = hand_points[9] - hand_points[0]
            palm_rotation = quaternion_between(down, palm_direction)
            wrist_parent = world_rotations.get(f"{side}Elbow", (0.0, 0.0, 0.0, 1.0))
            rotations[f"{side}Wrist"] = quaternion_multiply(
                quaternion_inverse(wrist_parent), palm_rotation
            )
            for finger, indices in HAND_LANDMARKS.items():
                previous_world_rotation = None
                for segment, (start, end) in enumerate(zip(indices, indices[1:]), start=1):
                    direction = hand_points[end] - hand_points[start]
                    local_direction = rotate_vector(quaternion_inverse(palm_rotation), direction)
                    world_rotation = quaternion_between(down, local_direction)
                    rotations[f"{side}{finger}{segment}"] = (
                        world_rotation
                        if previous_world_rotation is None
                        else quaternion_multiply(
                            quaternion_inverse(previous_world_rotation),
                            world_rotation,
                        )
                    )
                    previous_world_rotation = world_rotation
    facial_motion = retarget_face(observation, calibration)
    if facial_motion is not None:
        rotations["head"] = facial_motion[0]
    return rotations


def retarget_face(
    observation: dict[str, Any], calibration: Calibration
) -> tuple[tuple[float, float, float, float], dict[str, float]] | None:
    landmarks = observation.get("face_landmarks")
    if not isinstance(landmarks, list) or len(landmarks) < 468:
        return None

    points = [calibration.point_to_avatar(point) for point in landmarks]
    forehead = points[10]
    chin = points[152]
    face_height = float(np.linalg.norm(chin - forehead))
    if face_height < 1e-5:
        return None

    mouth_gap = float(np.linalg.norm(points[13] - points[14])) / face_height
    mouth_open = float(np.clip((mouth_gap - 0.015) / 0.16, 0.0, 1.0))

    def brow_raise(eye_indices: tuple[int, int], brow_index: int) -> float:
        eye_center = (points[eye_indices[0]] + points[eye_indices[1]]) / 2
        lift = float((points[brow_index][1] - eye_center[1]) / face_height)
        return float(np.clip((lift - 0.035) * 8.0, 0.0, 1.0))

    head_rotation = quaternion_between(
        np.array([0.0, -1.0, 0.0]),
        chin - forehead,
    )
    return head_rotation, {
        "mouth_open": mouth_open,
        "left_brow_raise": brow_raise((159, 145), 105),
        "right_brow_raise": brow_raise((386, 374), 334),
    }
