from __future__ import annotations

import argparse
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from backend.gloss_generator import (
    ADAPTER_ID,
    GlossFormatError,
    generate_gloss,
)


ROOT = Path(__file__).resolve().parent
MAX_BODY_SIZE = 16_384
MAX_TEXT_LENGTH = 500


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _send_json(self, status: int, body: dict) -> None:
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_POST(self) -> None:
        if self.path != "/api/generate-gloss":
            self._send_json(404, {"error": "Not found."})
            return
        if self.headers.get_content_type() != "application/json":
            self._send_json(415, {"error": "Send a JSON request."})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"error": "Invalid Content-Length."})
            return
        if content_length <= 0 or content_length > MAX_BODY_SIZE:
            self._send_json(413, {"error": "Request body is empty or too large."})
            return
        try:
            payload = json.loads(self.rfile.read(content_length))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(400, {"error": "Request body must be valid JSON."})
            return
        if not isinstance(payload, dict) or not isinstance(payload.get("text"), str):
            self._send_json(400, {"error": "Include sentence text in the 'text' field."})
            return
        text = payload["text"].strip()
        if not text or len(text) > MAX_TEXT_LENGTH:
            self._send_json(
                400,
                {"error": f"Sentence text must be between 1 and {MAX_TEXT_LENGTH} characters."},
            )
            return

        try:
            gloss = generate_gloss(text)
        except ImportError:
            self.log_error("Install requirements-model.txt to enable gloss generation.")
            self._send_json(
                503,
                {"error": "Model dependencies are missing. Install requirements-model.txt."},
            )
            return
        except GlossFormatError as error:
            self.log_error("Gloss generation returned invalid output: %s", error)
            self._send_json(502, {"error": str(error)})
            return
        except (OSError, RuntimeError) as error:
            self.log_error("Gloss model is unavailable: %s", error)
            self._send_json(
                503,
                {"error": "The local gloss model could not run.", "detail": str(error)},
            )
            return

        self._send_json(
            200,
            {"gloss": gloss, "draft": True, "model": ADAPTER_ID},
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Gyaan Ruchi with local gloss generation.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), AppHandler)
    print(f"Gyaan Ruchi: http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
