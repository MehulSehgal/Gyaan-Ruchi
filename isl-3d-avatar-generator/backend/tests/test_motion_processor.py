from __future__ import annotations

import unittest

import numpy as np

from app.services.motion_processor import (
    Calibration,
    quaternion_between,
    retarget_face,
    retarget_observation,
)


class MotionProcessorTests(unittest.TestCase):
    def test_calibration_centers_at_hips_and_scales_shoulder_width(self) -> None:
        pose = [{"x": 0.5, "y": 0.5, "z": 0.0} for _ in range(29)]
        pose[11] = {"x": 0.3, "y": 0.3, "z": 0.0}
        pose[12] = {"x": 0.7, "y": 0.3, "z": 0.0}
        pose[23] = {"x": 0.4, "y": 0.7, "z": 0.0}
        pose[24] = {"x": 0.6, "y": 0.7, "z": 0.0}

        calibration = Calibration.from_pose(pose)
        self.assertAlmostEqual(calibration.units_per_image_unit, 1.8)
        np.testing.assert_allclose(calibration.point_to_avatar(pose[23]), [-0.18, 0, 0])

    def test_quaternion_maps_source_axis_to_target_axis(self) -> None:
        quaternion = quaternion_between(np.array([0, -1, 0]), np.array([1, 0, 0]))
        x, y, z, w = quaternion
        source = np.array([0.0, -1.0, 0.0])
        rotated = np.array(
            [
                (1 - 2 * (y * y + z * z)) * source[0] + 2 * (x * y - z * w) * source[1] + 2 * (x * z + y * w) * source[2],
                2 * (x * y + z * w) * source[0] + (1 - 2 * (x * x + z * z)) * source[1] + 2 * (y * z - x * w) * source[2],
                2 * (x * z - y * w) * source[0] + 2 * (y * z + x * w) * source[1] + (1 - 2 * (x * x + y * y)) * source[2],
            ]
        )
        np.testing.assert_allclose(rotated, [1, 0, 0], atol=1e-7)

    def test_retarget_maps_pose_and_individual_finger_joints(self) -> None:
        pose = [{"x": 0.5, "y": 0.5, "z": 0.0} for _ in range(33)]
        pose[11] = {"x": 0.4, "y": 0.3, "z": 0.0}
        pose[12] = {"x": 0.6, "y": 0.3, "z": 0.0}
        pose[13] = {"x": 0.35, "y": 0.4, "z": 0.0}
        pose[14] = {"x": 0.65, "y": 0.4, "z": 0.0}
        pose[15] = {"x": 0.3, "y": 0.5, "z": 0.0}
        pose[16] = {"x": 0.7, "y": 0.5, "z": 0.0}
        pose[23] = {"x": 0.45, "y": 0.6, "z": 0.0}
        pose[24] = {"x": 0.55, "y": 0.6, "z": 0.0}
        pose[25] = {"x": 0.45, "y": 0.8, "z": 0.0}
        pose[26] = {"x": 0.55, "y": 0.8, "z": 0.0}
        pose[27] = {"x": 0.45, "y": 0.95, "z": 0.0}
        pose[28] = {"x": 0.55, "y": 0.95, "z": 0.0}
        pose[31] = {"x": 0.5, "y": 0.95, "z": 0.0}
        pose[32] = {"x": 0.6, "y": 0.95, "z": 0.0}
        hand_coordinates = [
            (0.30, 0.50),
            (0.27, 0.49), (0.26, 0.47), (0.25, 0.45), (0.24, 0.43),
            (0.28, 0.46), (0.28, 0.43), (0.28, 0.40), (0.28, 0.37),
            (0.30, 0.46), (0.30, 0.42), (0.30, 0.39), (0.30, 0.36),
            (0.32, 0.46), (0.32, 0.43), (0.32, 0.40), (0.32, 0.37),
            (0.34, 0.47), (0.34, 0.44), (0.34, 0.41), (0.34, 0.38),
        ]
        hand = [
            {"x": x, "y": y, "z": 0.0}
            for x, y in hand_coordinates
        ]

        calibration = Calibration.from_pose(pose)
        rotations = retarget_observation(
            {
                "pose_landmarks": pose,
                "hands": [{"handedness": "Left", "landmarks": hand}],
            },
            calibration,
        )

        self.assertIn("leftShoulder", rotations)
        self.assertIn("rightAnkle", rotations)
        self.assertIn("leftIndex1", rotations)
        self.assertIn("leftIndex3", rotations)
        self.assertTrue(all(np.isfinite(rotation).all() for rotation in rotations.values()))

    def test_face_landmarks_retarget_head_and_expression_features(self) -> None:
        pose = [{"x": 0.5, "y": 0.5, "z": 0.0} for _ in range(33)]
        pose[11] = {"x": 0.4, "y": 0.3, "z": 0.0}
        pose[12] = {"x": 0.6, "y": 0.3, "z": 0.0}
        pose[13] = {"x": 0.35, "y": 0.4, "z": 0.0}
        pose[14] = {"x": 0.65, "y": 0.4, "z": 0.0}
        pose[15] = {"x": 0.3, "y": 0.5, "z": 0.0}
        pose[16] = {"x": 0.7, "y": 0.5, "z": 0.0}
        pose[23] = {"x": 0.45, "y": 0.6, "z": 0.0}
        pose[24] = {"x": 0.55, "y": 0.6, "z": 0.0}
        pose[25] = {"x": 0.45, "y": 0.8, "z": 0.0}
        pose[26] = {"x": 0.55, "y": 0.8, "z": 0.0}
        pose[27] = {"x": 0.45, "y": 0.95, "z": 0.0}
        pose[28] = {"x": 0.55, "y": 0.95, "z": 0.0}
        pose[31] = {"x": 0.5, "y": 0.95, "z": 0.0}
        pose[32] = {"x": 0.6, "y": 0.95, "z": 0.0}
        face = [{"x": 0.5, "y": 0.45, "z": 0.0} for _ in range(468)]
        face[10] = {"x": 0.5, "y": 0.3, "z": 0.0}
        face[152] = {"x": 0.5, "y": 0.6, "z": 0.0}
        face[13] = {"x": 0.49, "y": 0.48, "z": 0.0}
        face[14] = {"x": 0.51, "y": 0.52, "z": 0.0}
        face[159] = {"x": 0.45, "y": 0.42, "z": 0.0}
        face[145] = {"x": 0.45, "y": 0.44, "z": 0.0}
        face[105] = {"x": 0.45, "y": 0.38, "z": 0.0}
        face[386] = {"x": 0.55, "y": 0.42, "z": 0.0}
        face[374] = {"x": 0.55, "y": 0.44, "z": 0.0}
        face[334] = {"x": 0.55, "y": 0.38, "z": 0.0}

        calibration = Calibration.from_pose(pose)
        observation = {"pose_landmarks": pose, "hands": [], "face_landmarks": face}
        facial = retarget_face(observation, calibration)
        rotations = retarget_observation(observation, calibration)

        self.assertIsNotNone(facial)
        assert facial is not None
        self.assertIn("head", rotations)
        self.assertGreater(facial[1]["mouth_open"], 0)
        self.assertEqual(set(facial[1]), {"mouth_open", "left_brow_raise", "right_brow_raise"})


if __name__ == "__main__":
    unittest.main()
