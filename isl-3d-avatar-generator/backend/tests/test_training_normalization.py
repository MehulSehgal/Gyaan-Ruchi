from __future__ import annotations

import unittest

import numpy as np

from training.normalization import normalize_quaternions


class TrainingNormalizationTests(unittest.TestCase):
    def test_normalizes_quaternion_magnitudes(self) -> None:
        result = normalize_quaternions(np.array([[0.0, 0.0, 0.0, 2.0]]))
        np.testing.assert_allclose(result, [[0.0, 0.0, 0.0, 1.0]])

    def test_rejects_zero_and_non_finite_quaternions(self) -> None:
        for invalid in (
            np.zeros((1, 4), dtype=np.float32),
            np.array([[0.0, 0.0, np.nan, 1.0]]),
        ):
            with self.subTest(value=invalid):
                with self.assertRaises(ValueError):
                    normalize_quaternions(invalid)


if __name__ == "__main__":
    unittest.main()
