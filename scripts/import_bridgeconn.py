#!/usr/bin/env python3
"""Copy selected gloss clips from local BridgeConn WebDataset tar shards."""

from __future__ import annotations

import argparse
import json
import re
import sys
import tarfile
from pathlib import Path


DATASET_URL = "https://huggingface.co/datasets/bridgeconn/sign-dictionary-isl"
LICENSE = "CC BY-SA 4.0"


def canonical_gloss(value: str) -> str:
    return re.sub(r"[^A-Z0-9]+", "_", value.strip().upper()).strip("_")


def output_name(value: str) -> str:
    name = re.sub(r"[^A-Z0-9-]", "", value.strip().upper())
    if not name:
        raise ValueError(f"Invalid gloss name: {value!r}")
    return name


def metadata_glosses(metadata: object) -> set[str]:
    if not isinstance(metadata, dict):
        return set()
    value = metadata.get("glosses")
    if isinstance(value, str):
        values = [value]
    elif isinstance(value, list):
        values = [item for item in value if isinstance(item, str)]
    else:
        return set()
    return {key for item in values if (key := canonical_gloss(item))}


def import_clips(
    shards: list[Path],
    glosses: list[str],
    output_dir: Path,
    overwrite: bool = False,
) -> tuple[list[str], list[str]]:
    requested = {canonical_gloss(gloss): output_name(gloss) for gloss in glosses}
    if not requested:
        raise ValueError("Provide at least one gloss to import.")

    output_dir.mkdir(parents=True, exist_ok=True)
    found: set[str] = set()
    for shard_path in shards:
        with tarfile.open(shard_path, mode="r:*") as archive:
            members = {
                member.name: member
                for member in archive.getmembers()
                if member.isfile()
            }
            for member in members.values():
                if not member.name.lower().endswith(".json"):
                    continue
                metadata_file = archive.extractfile(member)
                if metadata_file is None:
                    continue
                metadata = json.load(metadata_file)
                matches = metadata_glosses(metadata) & requested.keys()
                if not matches:
                    continue

                video_name = member.name[:-5] + ".mp4"
                video_member = members.get(video_name)
                if video_member is None:
                    continue
                for key in matches:
                    found.add(key)
                    target = output_dir / f"{requested[key]}.mp4"
                    if target.exists() and not overwrite:
                        continue
                    video_file = archive.extractfile(video_member)
                    if video_file is None:
                        continue
                    target.write_bytes(video_file.read())

    if found:
        attribution = output_dir / "BRIDGECONN_ATTRIBUTION.txt"
        if not attribution.exists():
            attribution.write_text(
                "Sign clips imported from the BridgeConn Sign Dictionary ISL dataset.\n"
                f"Source: {DATASET_URL}\n"
                f"License: {LICENSE}\n"
                "Dataset attribution and share-alike terms apply to these clips.\n",
                encoding="utf-8",
            )

    imported = [requested[key] for key in requested if key in found]
    missing = [requested[key] for key in requested if key not in found]
    return imported, missing


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--glosses",
        required=True,
        help="Comma-separated glosses to import, for example: MILK,CURD,THANK-YOU",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("clips"),
        help="Directory for extracted MP4 clips (default: clips)",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace existing clips with dataset copies",
    )
    parser.add_argument("shards", nargs="+", type=Path, help="Local WebDataset tar shards")
    args = parser.parse_args()

    glosses = [item.strip() for item in args.glosses.split(",") if item.strip()]
    try:
        imported, missing = import_clips(
            shards=args.shards,
            glosses=glosses,
            output_dir=args.output,
            overwrite=args.overwrite,
        )
    except (OSError, tarfile.TarError, json.JSONDecodeError, ValueError) as error:
        parser.error(str(error))

    print(f"Imported or already present: {', '.join(imported) or 'none'}")
    if missing:
        print(f"Not found in the supplied shards: {', '.join(missing)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
