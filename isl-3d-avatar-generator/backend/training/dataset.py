from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import torch
from torch.nn.utils.rnn import pad_sequence
from torch.utils.data import Dataset

from app.schemas.motion_schema import JOINT_NAMES, MotionClip
from training.normalization import normalize_quaternions


class LicensedMotionDataset(Dataset[dict[str, Any]]):
    """Loads only reviewed motion records with an explicit dataset license."""

    def __init__(
        self,
        manifest_path: Path,
        split: str,
        vocabulary: dict[str, int] | None = None,
    ) -> None:
        self.manifest_path = manifest_path.resolve()
        self.root = self.manifest_path.parent
        try:
            records = json.loads(self.manifest_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise ValueError(f"Could not read dataset manifest: {self.manifest_path}") from error
        if not isinstance(records, list):
            raise ValueError("Dataset manifest must be a JSON list.")

        self.records: list[dict[str, Any]] = []
        for record in records:
            if not isinstance(record, dict):
                raise ValueError("Each dataset row must be an object.")
            if record.get("split") != split:
                continue
            gloss = record.get("gloss")
            license_name = record.get("license")
            reviewer = record.get("reviewed_by")
            relative_file = record.get("motion_file")
            if (
                not isinstance(gloss, list)
                or not gloss
                or not all(isinstance(token, str) and token.strip() for token in gloss)
                or not isinstance(license_name, str)
                or not license_name.strip()
                or not isinstance(reviewer, str)
                or not reviewer.strip()
                or not isinstance(relative_file, str)
                or not relative_file.endswith(".json")
            ):
                raise ValueError(
                    "Training rows require gloss, motion_file, split, license, and reviewer attribution."
                )
            motion_path = (self.root / relative_file).resolve()
            if not motion_path.is_relative_to(self.root):
                raise ValueError("Motion file path escapes the dataset directory.")
            motion = MotionClip.model_validate_json(motion_path.read_text(encoding="utf-8"))
            if motion.classification != "verified-isl" or motion.reviewed_by != reviewer:
                raise ValueError("Training motion must be verified-isl and match its reviewer attribution.")
            self.records.append(
                {
                    "gloss": [token.strip().upper() for token in gloss],
                    "motion": motion,
                    "license": license_name.strip(),
                    "reviewed_by": reviewer.strip(),
                }
            )

        self.vocabulary = vocabulary or self.build_vocabulary(self.records)

    @staticmethod
    def build_vocabulary(records: list[dict[str, Any]]) -> dict[str, int]:
        tokens = sorted({token for record in records for token in record["gloss"]})
        return {"<pad>": 0, "<unk>": 1, **{token: index + 2 for index, token in enumerate(tokens)}}

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, index: int) -> dict[str, Any]:
        record = self.records[index]
        motion: MotionClip = record["motion"]
        token_ids = [self.vocabulary.get(token, self.vocabulary["<unk>"]) for token in record["gloss"]]
        rotations = np.zeros((len(motion.frames), len(JOINT_NAMES), 4), dtype=np.float32)
        rotations[:, :, 3] = 1.0
        joint_indices = {name: position for position, name in enumerate(sorted(JOINT_NAMES))}
        for frame_index, frame in enumerate(motion.frames):
            for name, quaternion in frame.joints.items():
                rotations[frame_index, joint_indices[name]] = quaternion
        return {
            "tokens": torch.tensor(token_ids, dtype=torch.long),
            "motion": torch.from_numpy(normalize_quaternions(rotations)),
            "gloss": record["gloss"],
            "reviewed_by": record["reviewed_by"],
        }


def collate_motion_batch(batch: list[dict[str, Any]]) -> dict[str, torch.Tensor]:
    tokens = pad_sequence(
        [item["tokens"] for item in batch],
        batch_first=True,
        padding_value=0,
    )
    max_frames = max(item["motion"].shape[0] for item in batch)
    joint_count = batch[0]["motion"].shape[1]
    motions = torch.zeros((len(batch), max_frames, joint_count, 4), dtype=torch.float32)
    motions[:, :, :, 3] = 1.0
    frame_mask = torch.zeros((len(batch), max_frames), dtype=torch.bool)
    for index, item in enumerate(batch):
        frame_count = item["motion"].shape[0]
        motions[index, :frame_count] = item["motion"]
        frame_mask[index, :frame_count] = True
    return {
        "tokens": tokens,
        "motion": motions,
        "frame_mask": frame_mask,
    }
