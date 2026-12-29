from __future__ import annotations

import json
from pathlib import Path
from typing import TypedDict


DATA_DIR = Path(__file__).resolve().parents[1] / "data"


class VerifiedExample(TypedDict):
    sentence: str
    gloss: list[str]
    motion_file: str
    reviewed_by: str


def normalize_sentence(sentence: str) -> str:
    return " ".join(sentence.casefold().split())


def load_verified_examples(path: Path | None = None) -> list[VerifiedExample]:
    examples_path = path or DATA_DIR / "verified_examples.json"
    try:
        raw_examples = json.loads(examples_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError("Verified translation data could not be read.") from error

    if not isinstance(raw_examples, list):
        raise ValueError("Verified translation data must be a JSON list.")

    examples: list[VerifiedExample] = []
    seen: set[str] = set()
    for item in raw_examples:
        if not isinstance(item, dict):
            raise ValueError("Each verified example must be an object.")
        sentence = item.get("sentence")
        gloss = item.get("gloss")
        motion_file = item.get("motion_file")
        reviewed_by = item.get("reviewed_by")
        if (
            not isinstance(sentence, str)
            or not sentence.strip()
            or not isinstance(gloss, list)
            or not gloss
            or not all(isinstance(token, str) and token.strip() for token in gloss)
            or not isinstance(motion_file, str)
            or not motion_file.endswith(".json")
            or Path(motion_file).name != motion_file
            or not isinstance(reviewed_by, str)
            or not reviewed_by.strip()
        ):
            raise ValueError("A verified example is missing required review or motion metadata.")
        normalized = normalize_sentence(sentence)
        if normalized in seen:
            raise ValueError("Verified translation sentences must be unique.")
        seen.add(normalized)
        examples.append(
            {
                "sentence": sentence.strip(),
                "gloss": [token.strip() for token in gloss],
                "motion_file": motion_file,
                "reviewed_by": reviewed_by.strip(),
            }
        )
    return examples


def translate_verified_text(
    sentence: str, examples: list[VerifiedExample] | None = None
) -> VerifiedExample | None:
    normalized = normalize_sentence(sentence)
    if not normalized:
        return None
    for example in examples if examples is not None else load_verified_examples():
        if normalize_sentence(example["sentence"]) == normalized:
            return example
    return None
