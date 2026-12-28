import json
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from server import AppHandler


class GenerationApiTests(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), AppHandler)
        self.thread = threading.Thread(target=self.server.serve_forever)
        self.thread.start()
        self.url = f"http://127.0.0.1:{self.server.server_port}/api/generate-gloss"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def request(self, payload):
        request = Request(
            self.url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request) as response:
                return response.status, json.loads(response.read())
        except HTTPError as error:
            return error.code, json.loads(error.read())

    def test_valid_request_returns_explicit_draft_gloss(self):
        with patch("server.generate_gloss", return_value=["TOMORROW", "10"]):
            status, response = self.request({"text": "Tomorrow at ten."})

        self.assertEqual(status, 200)
        self.assertEqual(response["gloss"], ["TOMORROW", "10"])
        self.assertTrue(response["draft"])

    def test_blank_sentence_is_rejected_before_model_call(self):
        with patch("server.generate_gloss") as generate:
            status, response = self.request({"text": "  "})

        self.assertEqual(status, 400)
        self.assertIn("between 1 and 500", response["error"])
        generate.assert_not_called()


if __name__ == "__main__":
    unittest.main()
