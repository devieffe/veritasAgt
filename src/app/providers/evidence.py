"""Interfaces for caller-supplied and configured evidence sources."""

from __future__ import annotations

from abc import ABC, abstractmethod
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from urllib.request import Request

from app.core.models import Evidence, EvidenceSourceType
from app.providers._http import request_json, validate_http_url
from app.providers.base import ProviderError


class EvidenceProvider(ABC):
    @abstractmethod
    def search(self, query: str) -> list[Evidence]:
        """Return source-grounded evidence for a claim query."""


class ConfiguredJsonEvidenceProvider(EvidenceProvider):
    """Call a configured JSON search endpoint with a documented response contract."""

    def __init__(
        self,
        *,
        endpoint: str,
        api_key: str | None = None,
        timeout: float = 30,
        max_retries: int = 2,
    ) -> None:
        self.endpoint = validate_http_url(endpoint, label="external evidence endpoint")
        self.api_key = api_key
        self.timeout = timeout
        self.max_retries = max_retries

    def search(self, query: str) -> list[Evidence]:
        parts = urlsplit(self.endpoint)
        query_values = dict(parse_qsl(parts.query, keep_blank_values=True))
        query_values["q"] = query
        target = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query_values), parts.fragment))
        headers = {"Accept": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        request = Request(target, headers=headers)

        payload = request_json(
            request,
            timeout=self.timeout,
            max_retries=self.max_retries,
            error_message="The configured external evidence request failed",
        )
        results = payload.get("results")
        if not isinstance(results, list):
            raise ProviderError("External evidence API must return a JSON 'results' array")
        return [
            Evidence(
                source_type=EvidenceSourceType.CONFIGURED_API,
                source_reference=item.get("source_reference"),
                relevant_content=item["relevant_content"],
                reliability_assessment=item.get("reliability_assessment", "Not assessed by VeritasAgent."),
                retrieval_information=item.get("retrieval_information", {}),
            )
            for item in results
            if isinstance(item, dict) and isinstance(item.get("relevant_content"), str)
        ]
