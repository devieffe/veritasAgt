import json

from app.core.orchestrator import AnalysisOrchestrator
from app.main import main
from app.server import MAX_BODY_BYTES, dispatch_request


def test_server_health_and_live_analyze() -> None:
    orch = AnalysisOrchestrator()

    status, headers, body = dispatch_request(
        "GET",
        "/api/health",
        {"Origin": "http://localhost:5173"},
        b"",
        orch,
    )
    assert status == 200
    assert headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
    health = json.loads(body.decode("utf-8"))
    assert health == {"status": "ok", "provider": "none", "version": "0.1.0"}

    status, headers, body = dispatch_request(
        "POST",
        "/api/analyze",
        {"Origin": "https://evil.example"},
        json.dumps(
            {
                "conversation": (
                    "Speaker A: The navigation drawer is open.\n"
                    "Speaker B: The navigation drawer is closed."
                )
            }
        ).encode("utf-8"),
        orch,
    )
    assert status == 200
    assert "Access-Control-Allow-Origin" not in headers
    payload = json.loads(body.decode("utf-8"))
    assert "contradiction_detection" in payload["predicted_categories"]
    assert payload["report"]["findings"]


def test_server_cors_preflight_and_error_guards() -> None:
    orch = AnalysisOrchestrator()

    status, headers, _body = dispatch_request(
        "OPTIONS",
        "/api/analyze",
        {"Origin": "https://devieffe.github.io"},
        b"",
        orch,
    )
    assert status == 204
    assert headers.get("Access-Control-Allow-Origin") == "https://devieffe.github.io"

    status, _headers, _body = dispatch_request(
        "POST",
        "/api/analyze",
        {},
        json.dumps({"conversation": "   "}).encode("utf-8"),
        orch,
    )
    assert status == 400

    status, _headers, _body = dispatch_request(
        "POST",
        "/api/analyze",
        {},
        b"x" * (MAX_BODY_BYTES + 1),
        orch,
    )
    assert status == 413


def test_cli_serve_rejects_invalid_port() -> None:
    assert main(["--serve", "--port", "70000"]) == 2
