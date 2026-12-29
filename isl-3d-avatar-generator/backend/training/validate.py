from __future__ import annotations

import argparse
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from app.schemas.motion_schema import JOINT_NAMES
from training.dataset import LicensedMotionDataset, collate_motion_batch
from training.model import GlossToMotionTransformer, quaternion_loss


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate a checkpoint on a held-out reviewed split.")
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--split", default="validation")
    args = parser.parse_args()
    if not args.checkpoint.is_file():
        raise SystemExit(f"Checkpoint not found: {args.checkpoint}")
    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
    dataset = LicensedMotionDataset(
        args.manifest,
        split=args.split,
        vocabulary=checkpoint["vocabulary"],
    )
    if not dataset:
        raise SystemExit(f"No reviewed examples are available in the {args.split!r} split.")
    model = GlossToMotionTransformer(
        vocabulary_size=len(checkpoint["vocabulary"]),
        joint_count=len(JOINT_NAMES),
        **checkpoint["model_config"],
    )
    model.load_state_dict(checkpoint["state_dict"])
    model.eval()
    loader = DataLoader(dataset, batch_size=1, collate_fn=collate_motion_batch)
    total = 0.0
    with torch.inference_mode():
        for batch in loader:
            predicted = model(batch["tokens"], batch["motion"].shape[1])
            total += float(quaternion_loss(predicted, batch["motion"], batch["frame_mask"]))
    print(f"Mean quaternion loss on {len(dataset)} {args.split} examples: {total / len(dataset):.6f}")
    print("This metric does not establish linguistic or signer-perceived ISL quality.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
