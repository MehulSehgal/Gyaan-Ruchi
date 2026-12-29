from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.middleware import RequestBodyLimitMiddleware
from app.main import app
from app.routes import motion as motion_routes


TECHNICAL_MOTION = {
    "schema_version": 1,
    "gloss": "TECHNICAL_TEST",
    "classification": "technical-demo",
    "fps": 30,
    "duration": 0.5,
    "frames": [
        {"time": 0, "joints": {}},
        {"time": 0.5, "joints": {"rightWrist": [0, 0, 0, 1]}},
    ],
}


class ApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health_reports_missing_models_without_claiming_readiness(self) -> None:
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["translation_ready"])
        self.assertFalse(response.json()["motion_model_ready"])

    def test_unsupported_sentence_returns_no_fabricated_gloss_or_motion(self) -> None:
        response = self.client.post("/api/generate", json={"text": "Hello"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "unsupported")
        self.assertIsNone(response.json()["gloss"])
        self.assertIsNone(response.json()["motion"])

    def test_blank_and_overlong_text_are_rejected(self) -> None:
        for text in ("   ", "x" * 301):
            with self.subTest(length=len(text)):
                response = self.client.post("/api/generate", json={"text": text})
                self.assertEqual(response.status_code, 422)

    def test_request_limit_rejects_chunked_body_without_content_length(self) -> None:
        import asyncio

        messages = [
            {"type": "http.request", "body": b"123", "more_body": True},
            {"type": "http.request", "body": b"45", "more_body": False},
        ]
        sent = []

        async def receive():
            return messages.pop(0)

        async def send(message):
            sent.append(message)

        async def downstream(scope, request_receive, response_send):
            self.fail("Oversized request reached the application.")

        middleware = RequestBodyLimitMiddleware(downstream, max_request_bytes=4)
        asyncio.run(
            middleware(
                {"type": "http", "method": "POST", "path": "/", "headers": []},
                receive,
                send,
            )
        )
        response_start = next(message for message in sent if message["type"] == "http.response.start")
        self.assertEqual(response_start["status"], 413)

    def test_motion_preview_validates_and_describes_the_clip(self) -> None:
        response = self.client.post("/api/motion/preview", json=TECHNICAL_MOTION)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["valid"])
        self.assertIn("does not verify ISL accuracy", response.json()["message"])

    def test_unknown_joint_is_rejected(self) -> None:
        motion = {
            **TECHNICAL_MOTION,
            "frames": [{"time": 0, "joints": {"unknownBone": [0, 0, 0, 1]}}],
        }
        response = self.client.post("/api/motion/preview", json=motion)
        self.assertEqual(response.status_code, 422)

    def test_upload_uses_generated_filename_and_stays_in_configured_directory(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(motion_routes, "USER_MOTION_DIR", Path(directory)):
                response = self.client.post("/api/motion/upload", json=TECHNICAL_MOTION)
                self.assertEqual(response.status_code, 201)
                motion_id = response.json()["motion_id"]
                self.assertRegex(motion_id, r"^[0-9a-f]{32}$")
                self.assertTrue((Path(directory) / f"{motion_id}.json").is_file())
                self.assertEqual(list(Path(directory).glob("*.json")).__len__(), 1)


if __name__ == "__main__":
    unittest.main()
