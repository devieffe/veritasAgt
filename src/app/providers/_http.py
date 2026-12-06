"""Shared HTTP validation, size-bounded JSON fetching, and retry logic for providers."""

from __future__ import annotations

import json
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from app.providers.base import ProviderError

MAX_RESPONSE_BYTES = 2 * 1024 * 1024


def validate_http_url(url: str, *, label: str = "endpoint") -> str:
    """Validate that an endpoint URL uses HTTP/HTTPS cleanly with a host and no embedded credentials."""
    parts = urlsplit(url.strip())
    if parts.scheme not in {"http", "https"} or not parts.netloc or not parts.hostname:
        raise ValueError(f"The {label} must use HTTP or HTTPS with a valid host")
    if parts.username is not None or parts.password is not None:
        raise ValueError(f"The {label} must not embed credentials in the URL")
    return url.strip()


def request_json(
    request: Request,
    *,
    timeout: float,
    max_retries: int,
    error_message: str,
    max_bytes: int = MAX_RESPONSE_BYTES,
) -> dict[str, Any]:
    """Send an HTTP request expecting a bounded JSON object response, retrying transient failures."""
    for attempt in range(max_retries + 1):
        try:
            with urlopen(request, timeout=timeout) as response:
                raw = response.read(max_bytes + 1)
            if len(raw) > max_bytes:
                raise ProviderError(f"{error_message}: response exceeded {max_bytes} bytes")
            payload = json.loads(raw.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ProviderError(f"{error_message}: expected a JSON object")
            return payload
        except HTTPError as error:
            retryable = error.code in {408, 429} or 500 <= error.code < 600
            if not retryable or attempt >= max_retries:
                raise ProviderError(error_message) from error
        except (URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError) as error:
            if attempt >= max_retries:
                raise ProviderError(error_message) from error
        time.sleep(min(0.25 * (2**attempt), 2.0))
    raise ProviderError(error_message)
