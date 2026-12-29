from __future__ import annotations

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class RequestBodyLimitMiddleware:
    def __init__(self, app: ASGIApp, max_request_bytes: int) -> None:
        if max_request_bytes < 1:
            raise ValueError("Request body limit must be at least one byte.")
        self.app = app
        self.max_request_bytes = max_request_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {key.lower(): value for key, value in scope.get("headers", [])}
        content_length = headers.get(b"content-length")
        if content_length is not None:
            try:
                expected_length = int(content_length)
            except ValueError:
                await JSONResponse(
                    {"detail": "Invalid Content-Length."},
                    status_code=400,
                )(scope, receive, send)
                return
            if expected_length < 0:
                await JSONResponse(
                    {"detail": "Invalid Content-Length."},
                    status_code=400,
                )(scope, receive, send)
                return
            if expected_length > self.max_request_bytes:
                await self._too_large(scope, receive, send)
                return

        messages: list[Message] = []
        total_bytes = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            if message["type"] != "http.request":
                continue
            total_bytes += len(message.get("body", b""))
            if total_bytes > self.max_request_bytes:
                await self._too_large(scope, receive, send)
                return
            messages.append(message)
            if not message.get("more_body", False):
                break

        next_message = 0

        async def replay_receive() -> Message:
            nonlocal next_message
            if next_message < len(messages):
                message = messages[next_message]
                next_message += 1
                return message
            return {"type": "http.disconnect"}

        await self.app(scope, replay_receive, send)

    async def _too_large(self, scope: Scope, receive: Receive, send: Send) -> None:
        limit = (
            "1 MB"
            if self.max_request_bytes == 1_000_000
            else f"{self.max_request_bytes} bytes"
        )
        await JSONResponse(
            {"detail": f"Request body exceeds the {limit} limit."},
            status_code=413,
        )(scope, receive, send)
