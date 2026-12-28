import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from scripts.import_bridgeconn import canonical_gloss, import_clips


class ImportBridgeConnTests(unittest.TestCase):
    def test_canonical_gloss_matches_hyphen_and_space_variants(self):
        self.assertEqual(canonical_gloss("THANK-YOU"), "THANK_YOU")
        self.assertEqual(canonical_gloss("thank you"), "THANK_YOU")

    def test_imports_only_requested_video_and_writes_attribution(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            shard = root / "sample.tar"
            with tarfile.open(shard, "w") as archive:
                for suffix, content in (
                    (".json", json.dumps({"glosses": ["THANK YOU"]}).encode()),
                    (".mp4", b"video-data"),
                    (".other.json", json.dumps({"glosses": ["HELLO"]}).encode()),
                ):
                    info = tarfile.TarInfo(f"sample{suffix}")
                    info.size = len(content)
                    archive.addfile(info, io.BytesIO(content))

            output = root / "clips"
            imported, missing = import_clips(
                [shard], ["THANK-YOU", "HELLO"], output
            )

            self.assertEqual(imported, ["THANK-YOU"])
            self.assertEqual(missing, ["HELLO"])
            self.assertEqual((output / "THANK-YOU.mp4").read_bytes(), b"video-data")
            self.assertTrue((output / "BRIDGECONN_ATTRIBUTION.txt").exists())

    def test_does_not_replace_existing_video_by_default(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            shard = root / "sample.tar"
            with tarfile.open(shard, "w") as archive:
                for suffix, content in (
                    (".json", json.dumps({"glosses": ["MILK"]}).encode()),
                    (".mp4", b"dataset-video"),
                ):
                    info = tarfile.TarInfo(f"sample{suffix}")
                    info.size = len(content)
                    archive.addfile(info, io.BytesIO(content))

            output = root / "clips"
            output.mkdir()
            (output / "MILK.mp4").write_bytes(b"recorded-video")
            imported, missing = import_clips([shard], ["MILK"], output)

            self.assertEqual(imported, ["MILK"])
            self.assertEqual(missing, [])
            self.assertEqual((output / "MILK.mp4").read_bytes(), b"recorded-video")


if __name__ == "__main__":
    unittest.main()
