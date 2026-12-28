import unittest

from backend.gloss_generator import GlossFormatError, parse_gloss


class ParseGlossTests(unittest.TestCase):
    def test_accepts_gloss_tokens_and_normalizes_case(self):
        self.assertEqual(
            parse_gloss("tomorrow 10 THANK-YOU"),
            ["TOMORROW", "10", "THANK-YOU"],
        )

    def test_rejects_empty_or_malformed_model_output(self):
        for output in ("", "The gloss is TOMORROW.", "TOMORROW, PLEASE"):
            with self.subTest(output=output):
                with self.assertRaises(GlossFormatError):
                    parse_gloss(output)


if __name__ == "__main__":
    unittest.main()
