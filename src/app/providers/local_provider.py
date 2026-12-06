"""Adapter for a local OpenAI-compatible chat-completions endpoint."""

from __future__ import annotations

import json
from urllib.request import Request

from app.providers._http import request_json, validate_http_url
from app.providers.base import LLMProvider, ProviderError


class LocalProvider(LLMProvider):
    def __init__(
        self,
        *,
        model: str,
        base_url: str,
        timeout: float = 30.0,
        max_retries: int = 2,
        api_key: str | None = None,
    ) -> None:
        cleaned_url = validate_http_url(base_url, label="local model endpoint").rstrip("/")
        self.model = model
        self.base_url = cleaned_url
        self.timeout = timeout
        self.max_retries = max_retries
        self.api_key = api_key

    def generate_response(
        self,
        prompt: str,
        *,
        system_prompt: str | None = None,
        temperature: float = 0.0,
    ) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})
        payload = json.dumps(
            {"model": self.model, "messages": messages, "temperature": temperature, "stream": False}
        ).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        request = Request(f"{self.base_url}/chat/completions", data=payload, headers=headers)

        result = request_json(
            request,
            timeout=self.timeout,
            max_retries=self.max_retries,
            error_message="Local model request failed; check the endpoint and model server",
        )
        try:
            content = result["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as error:
            raise ProviderError("The local provider returned an unexpected response shape") from error
        if isinstance(content, str) and content:
            return content
        raise ProviderError("The local provider returned an empty response")
