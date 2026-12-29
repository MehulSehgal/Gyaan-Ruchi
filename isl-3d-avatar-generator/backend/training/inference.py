from __future__ import annotations

from pathlib import Path

import torch

from app.schemas.motion_schema import JOINT_NAMES, MotionClip
from training.model import GlossToMotionTransformer


class LocalGlossMotionGenerator:
    """Optional checkpoint adapter. Outputs remain technical/unverified until signer review."""

    def __init__(self, checkpoint_path: Path) -> None:
        if not checkpoint_path.is_file():
            raise FileNotFoundError(
                f"No trained gloss-to-motion checkpoint exists at {checkpoint_path}."
            )
        self.checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
        self.model = GlossToMotionTransformer(
            vocabulary_size=len(self.checkpoint["vocabulary"]),
            joint_count=len(JOINT_NAMES),
            **self.checkpoint["model_config"],
        )
        self.model.load_state_dict(self.checkpoint["state_dict"])
        self.model.eval()

    def generate(self, glosses: list[str], fps: int = 30) -> MotionClip:
        if not glosses or not all(token.strip() for token in glosses):
            raise ValueError("At least one non-empty gloss is required.")
        if type(fps) is not int or not 1 <= fps <= 120:
            raise ValueError("fps must be an integer between 1 and 120.")
        model_config = self.checkpoint["model_config"]
        if len(glosses) > model_config["max_gloss_tokens"]:
            raise ValueError("Gloss sequence exceeds the checkpoint's token limit.")
        vocabulary = self.checkpoint["vocabulary"]
        ids = torch.tensor(
            [[vocabulary.get(token.upper(), vocabulary["<unk>"]) for token in glosses]],
            dtype=torch.long,
        )
        frame_count = min(
            1800,
            model_config["max_frames"],
            60 * fps,
            max(2, len(glosses) * fps),
        )
        with torch.inference_mode():
            rotations = self.model(ids, frame_count)[0].cpu().tolist()
        duration = (frame_count - 1) / fps
        joint_names = sorted(JOINT_NAMES)
        frames = [
            {
                "time": index / fps,
                "joints": {
                    name: rotation
                    for name, rotation in zip(joint_names, frame)
                },
            }
            for index, frame in enumerate(rotations)
        ]
        return MotionClip.model_validate(
            {
                "schema_version": 1,
                "gloss": " ".join(glosses),
                "classification": "technical-demo",
                "fps": fps,
                "duration": duration,
                "frames": frames,
                "reviewed_by": None,
            }
        )
