"""Minimal stdlib HTTP API server for local live analysis with the web explorer."""

from __future__ import annotations

import json
import re
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Mapping

from app.core.orchestrator import AnalysisOrchestrator
from app.evaluation.evaluator import Evaluator
from app.providers.base import ProviderError

MAX_BODY_BYTES = 65_536
MAX_CONVERSATION_CHARS = 30_000
_LOCAL_ORIGIN = re.compile(r"^https?://(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$")
_PAGES_ORIGIN = "https://devieffe.github.io"


def _allowed_origin(origin: str | None) -> str | None:
    if not origin:
        return None
    cleaned = origin.strip().rstrip("/")
    if _LOCAL_ORIGIN.match(cleaned) or cleaned == _PAGES_ORIGIN:
        return cleaned
    return None


def _cors_headers(origin: str | None) -> dict[str, str]:
    allowed = _allowed_origin(origin)
    if not allowed:
        return {}
    return {"Access-Control-Allow-Origin": allowed, "Vary": "Origin"}


def _json_response(
    status: int,
    payload: dict[str, Any],
    *,
    origin: str | None = None,
) -> tuple[int, dict[str, str], bytes]:
    encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": str(len(encoded)),
        **_cors_headers(origin),
    }
    return status, headers, encoded


def dispatch_request(
    method: str,
    path: str,
    headers: Mapping[str, str],
    raw_body: bytes,
    orchestrator: AnalysisOrchestrator,
) -> tuple[int, dict[str, str], bytes]:
    """Handle one HTTP request deterministically without requiring live sockets in tests."""
    origin = headers.get("Origin")
    provider_name = type(orchestrator.provider).__name__ if orchestrator.provider else "none"

    if method == "OPTIONS":
        cors = {
            **_cors_headers(origin),
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        }
        return int(HTTPStatus.NO_CONTENT), cors, b""

    if method == "GET":
        if path == "/api/health":
            return _json_response(
                int(HTTPStatus.OK),
                {"status": "ok", "provider": provider_name, "version": "0.1.0"},
                origin=origin,
            )
        return _json_response(int(HTTPStatus.NOT_FOUND), {"error": "Not found"}, origin=origin)

    if method != "POST" or path != "/api/analyze":
        return _json_response(int(HTTPStatus.NOT_FOUND), {"error": "Not found"}, origin=origin)

    if not raw_body:
        return _json_response(int(HTTPStatus.BAD_REQUEST), {"error": "Request body is required"}, origin=origin)
    if len(raw_body) > MAX_BODY_BYTES:
        return _json_response(
            int(HTTPStatus.REQUEST_ENTITY_TOO_LARGE),
            {"error": f"Request body exceeds {MAX_BODY_BYTES} bytes"},
            origin=origin,
        )

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return _json_response(
            int(HTTPStatus.BAD_REQUEST),
            {"error": "Request body must be valid UTF-8 JSON"},
            origin=origin,
        )
    if not isinstance(payload, dict):
        return _json_response(
            int(HTTPStatus.BAD_REQUEST),
            {"error": "JSON payload must be an object"},
            origin=origin,
        )

    conversation = payload.get("conversation")
    if not isinstance(conversation, str) or not conversation.strip():
        return _json_response(
            int(HTTPStatus.BAD_REQUEST),
            {"error": "'conversation' must be a non-empty string"},
            origin=origin,
        )
    if len(conversation) > MAX_CONVERSATION_CHARS:
        return _json_response(
            int(HTTPStatus.BAD_REQUEST),
            {"error": f"'conversation' exceeds {MAX_CONVERSATION_CHARS} characters"},
            origin=origin,
        )

    try:
        report = orchestrator.analyze_conversation(conversation)
    except ProviderError as error:
        return _json_response(int(HTTPStatus.BAD_GATEWAY), {"error": str(error)}, origin=origin)

    predicted = [item.value for item in Evaluator._predictions(report)]
    return _json_response(
        int(HTTPStatus.OK),
        {
            "report": report.model_dump(mode="json"),
            "predicted_categories": predicted,
        },
        origin=origin,
    )


def make_server(
    host: str = "127.0.0.1",
    port: int = 8787,
    orchestrator: AnalysisOrchestrator | None = None,
) -> ThreadingHTTPServer:
    """Create a configured local analysis server without binding external network deps."""
    engine = orchestrator or AnalysisOrchestrator()

    class VeritasRequestHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _send(self, status: int, resp_headers: dict[str, str], body: bytes) -> None:
            self.send_response(status)
            for key, value in resp_headers.items():
                self.send_header(key, value)
            self.end_headers()
            if body:
                self.wfile.write(body)

        def do_OPTIONS(self) -> None:  # noqa: N802
            status, headers, body = dispatch_request("OPTIONS", self.path, self.headers, b"", engine)
            self._send(status, headers, body)

        def do_GET(self) -> None:  # noqa: N802
            status, headers, body = dispatch_request("GET", self.path, self.headers, b"", engine)
            self._send(status, headers, body)

        def do_POST(self) -> None:  # noqa: N802
            try:
                content_length = int(self.headers.get("Content-Length") or "0")
            except ValueError:
                status, headers, body = _json_response(
                    int(HTTPStatus.BAD_REQUEST),
                    {"error": "Invalid Content-Length header"},
                    origin=self.headers.get("Origin"),
                )
                self._send(status, headers, body)
                return
            if content_length > MAX_BODY_BYTES:
                status, headers, body = _json_response(
                    int(HTTPStatus.REQUEST_ENTITY_TOO_LARGE),
                    {"error": f"Request body exceeds {MAX_BODY_BYTES} bytes"},
                    origin=self.headers.get("Origin"),
                )
                self._send(status, headers, body)
                return
            raw_body = self.rfile.read(max(0, content_length))
            status, headers, body = dispatch_request("POST", self.path, self.headers, raw_body, engine)
            self._send(status, headers, body)

    return ThreadingHTTPServer((host, port), VeritasRequestHandler)


def serve(
    host: str = "127.0.0.1",
    port: int = 8787,
    orchestrator: AnalysisOrchestrator | None = None,
) -> None:
    """Start blocking local HTTP server until interrupted."""
    server = make_server(host=host, port=port, orchestrator=orchestrator)
    actual_host, actual_port = server.server_address[:2]
    print(f"VeritasAgent listening on http://{actual_host}:{actual_port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
