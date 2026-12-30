from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[2] / "tools"
sys.path.insert(0, str(TOOLS))

from extract_landmarks import extract_landmarks  # noqa: E402
from retarget_landmarks import convert_landmarks  # noqa: E402


def sample_pose() -> list[dict[str, float]]:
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
    return pose


class MotionToolTests(unittest.TestCase):
    def test_retarget_writes_a_technical_clip_without_overwriting(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "landmarks.json"
            output = Path(directory) / "motion.json"
            source.write_text(
                json.dumps(
                    {
                        "fps": 30,
                        "duration": 1 / 30,
                        "frames": [{"time": 0, "pose_landmarks": sample_pose(), "hands": []}],
                    }
                ),
                encoding="utf-8",
            )
            convert_landmarks(source, output, "TEST")
            motion = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(motion["classification"], "technical-demo")
            self.assertEqual(len(motion["frames"]), 1)
            with self.assertRaises(FileExistsError):
                convert_landmarks(source, output, "TEST")

    def test_retarget_can_mark_source_derived_motion_unverified(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "landmarks.json"
            output = Path(directory) / "motion.json"
            source.write_text(
                json.dumps(
                    {
                        "fps": 30,
                        "duration": 1 / 30,
                        "frames": [{"time": 0, "pose_landmarks": sample_pose(), "hands": []}],
                    }
                ),
                encoding="utf-8",
            )
            convert_landmarks(
                source,
                output,
                "HELLO YOU HOW",
                classification="source-derived-unverified",
            )
            motion = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(motion["classification"], "source-derived-unverified")
            self.assertIsNone(motion["reviewed_by"])

    def test_retarget_rejects_wrong_top_level_shape_and_bad_timestamps(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "landmarks.json"
            output = Path(directory) / "motion.json"
            source.write_text("[]", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "JSON object"):
                convert_landmarks(source, output, "TEST")
            source.write_text(
                json.dumps(
                    {
                        "fps": 30,
                        "duration": 1,
                        "frames": [{"pose_landmarks": sample_pose(), "time": "invalid"}],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "numeric timestamp"):
                convert_landmarks(source, output, "TEST")

    def test_extraction_reports_missing_user_video_before_loading_optional_models(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaisesRegex(FileNotFoundError, "input video"):
                extract_landmarks(
                    root / "missing.mp4",
                    root / "landmarks.json",
                    root / "pose.task",
                    root / "hand.task",
                    root / "face.task",
                )

    def test_extraction_reports_missing_model_asset(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            video = root / "signer.mp4"
            video.write_bytes(b"user video placeholder")
            with self.assertRaisesRegex(FileNotFoundError, "Pose Landmarker model"):
                extract_landmarks(
                    video,
                    root / "landmarks.json",
                    root / "pose.task",
                    root / "hand.task",
                    root / "face.task",
                )


if __name__ == "__main__":
    unittest.main()
