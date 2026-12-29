from __future__ import annotations

import numpy as np


def normalize_quaternions(values: np.ndarray) -> np.ndarray:
    quaternions = np.asarray(values, dtype=np.float32)
    if quaternions.ndim < 1 or quaternions.shape[-1] != 4:
        raise ValueError("Quaternion array must have a final dimension of four.")
    if not np.isfinite(quaternions).all():
        raise ValueError("Quaternion data must be finite.")
    norms = np.linalg.norm(quaternions, axis=-1, keepdims=True)
    if np.any(norms < 1e-8):
        raise ValueError("Quaternion data contains a zero-length rotation.")
    return quaternions / norms
