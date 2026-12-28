from __future__ import annotations

import os
import re
from functools import lru_cache
from typing import Any


ADAPTER_ID = os.environ.get(
    "ISL_GLOSS_ADAPTER",
    "PlaneJane1996/abhi-ai-isl-gloss-gemma3-4b",
)
BASE_MODEL_ID = os.environ.get("ISL_GLOSS_BASE", "unsloth/gemma-3-4b-pt")
GLOSS_TOKEN = re.compile(r"^[A-Z0-9]+(?:-[A-Z0-9]+)*$")


class GlossFormatError(ValueError):
    pass


def parse_gloss(output: str) -> list[str]:
    tokens = output.strip().upper().split()
    if not tokens or any(not GLOSS_TOKEN.fullmatch(token) for token in tokens):
        raise GlossFormatError("The model did not return gloss-only output.")
    return tokens


@lru_cache(maxsize=1)
def load_model() -> tuple[Any, Any, Any]:
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        device = torch.device("mps")
        dtype = torch.float16
    else:
        device = torch.device("cpu")
        dtype = torch.bfloat16

    tokenizer = AutoTokenizer.from_pretrained(ADAPTER_ID)
    base = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL_ID,
        torch_dtype=dtype,
        low_cpu_mem_usage=True,
    )
    model = PeftModel.from_pretrained(base, ADAPTER_ID).to(device)
    model.eval()
    return tokenizer, model, device


def generate_gloss(text: str) -> list[str]:
    import torch

    tokenizer, model, device = load_model()
    encoded = tokenizer.apply_chat_template(
        [{"role": "user", "content": text}],
        add_generation_prompt=True,
        return_tensors="pt",
        return_dict=True,
    )
    encoded = {key: value.to(device) for key, value in encoded.items()}
    with torch.inference_mode():
        output = model.generate(**encoded, max_new_tokens=64, do_sample=False)
    prompt_length = encoded["input_ids"].shape[1]
    decoded = tokenizer.decode(
        output[0][prompt_length:],
        skip_special_tokens=True,
    )
    return parse_gloss(decoded)
