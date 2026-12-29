from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader

from app.schemas.motion_schema import JOINT_NAMES
from training.dataset import LicensedMotionDataset, collate_motion_batch
from training.model import GlossToMotionTransformer, quaternion_loss


def main() -> int:
    parser = argparse.ArgumentParser(description="Train a research-only gloss-to-motion model.")
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("training_config.json"))
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()

    if args.output.exists() and not args.overwrite:
        raise SystemExit(f"Refusing to overwrite checkpoint: {args.output} (pass --overwrite)")

    config = json.loads(args.config.read_text(encoding="utf-8"))
    random.seed(config["seed"])
    np.random.seed(config["seed"])
    torch.manual_seed(config["seed"])
    dataset = LicensedMotionDataset(args.manifest, split="train")
    if not dataset:
        raise SystemExit("No licensed, signer-reviewed training examples are available.")
    loader = DataLoader(
        dataset,
        batch_size=config["batch_size"],
        shuffle=True,
        collate_fn=collate_motion_batch,
    )
    model_config = {
        key: config[key]
        for key in (
            "model_width",
            "attention_heads",
            "encoder_layers",
            "decoder_layers",
            "max_gloss_tokens",
            "max_frames",
        )
    }
    model = GlossToMotionTransformer(
        vocabulary_size=len(dataset.vocabulary),
        joint_count=len(JOINT_NAMES),
        **model_config,
    )
    optimizer = torch.optim.AdamW(model.parameters(), lr=config["learning_rate"])
    model.train()
    for epoch in range(config["epochs"]):
        total = 0.0
        batches = 0
        for batch in loader:
            prediction = model(batch["tokens"], batch["motion"].shape[1])
            loss = quaternion_loss(prediction, batch["motion"], batch["frame_mask"])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            total += float(loss.detach())
            batches += 1
        print(f"epoch {epoch + 1}: mean training loss {total / batches:.6f}")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    checkpoint = {
        "state_dict": model.state_dict(),
        "vocabulary": dataset.vocabulary,
        "joint_names": sorted(JOINT_NAMES),
        "model_config": model_config,
        "training_config": config,
        "training_manifest": str(args.manifest.resolve()),
    }
    temporary = args.output.with_suffix(args.output.suffix + ".tmp")
    torch.save(checkpoint, temporary)
    temporary.replace(args.output)
    print(f"Saved checkpoint to {args.output}; it is not an ISL-validated generator.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
