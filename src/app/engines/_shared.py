"""Helpers shared by independent analysis engines."""

from __future__ import annotations

import re

from app.core.models import (
    Claim,
    Conversation,
    Evidence,
    EvidenceSourceType,
    Message,
)
from app.utils.text_processing import tokenize


_QUOTED_SPAN = re.compile(
    r"(?:(?<=^)|(?<=[\s,:(]))(?:‘[^’]*’|“[^”]*”|'[^']*'(?!\w)|\"[^\"]*\"(?!\w))"
)
_OPPOSITE_TERM_PAIRS: tuple[tuple[str, str], ...] = (
    ("full", "empty"),
    ("open", "closed"),
    ("on", "off"),
    ("present", "absent"),
    ("alive", "dead"),
    ("active", "inactive"),
    ("locked", "unlocked"),
    ("enabled", "disabled"),
    ("connected", "disconnected"),
    ("online", "offline"),
    ("valid", "invalid"),
    ("complete", "incomplete"),
    ("approved", "rejected"),
    ("operational", "nonfunctional"),
)
_NEG_PREFIXES = ("in", "un", "dis", "non")
_STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being", "to", "of",
    "and", "or", "but", "in", "on", "at", "by", "for", "from", "with", "it", "this",
    "that", "there", "i", "we", "they", "you", "he", "she", "not", "no", "never",
}


def content_tokens(text: str, *, drop_digits: bool = True) -> list[str]:
    """Return meaningful lowercase tokens excluding common stopwords."""
    return [
        token
        for token in tokenize(text)
        if token not in _STOPWORDS and (not drop_digits or not token.isdigit())
    ]


def has_subject_overlap(first: str, second: str, *, min_ratio: float = 0.45) -> bool:
    """Determine whether two statements share enough content terms to compare propositions."""
    first_tokens = set(content_tokens(first))
    second_tokens = set(content_tokens(second))
    if not first_tokens or not second_tokens:
        return False
    common = first_tokens & second_tokens
    return (len(common) / max(1, min(len(first_tokens), len(second_tokens)))) >= min_ratio


_SENTENCE_SPLIT = re.compile(r"(?:(?<=[.!?。？！])|(?<=[.!?。？！][’”\"']))\s+")


def split_verbatim_sentences(text: str) -> list[str]:
    """Split sentences while keeping closing quotes attached and interior wording intact."""
    return [sentence.strip() for sentence in _SENTENCE_SPLIT.split(text.strip()) if sentence.strip()]


def strip_quoted_spans(text: str) -> str:
    """Remove quoted spans without stripping contractions or apostrophes inside words."""
    stripped = _QUOTED_SPAN.sub(" ", text)
    return re.sub(r"\s+", " ", stripped).strip()


def has_opposing_terms(first: str, second: str) -> bool:
    """Check token-level antonym pairs and common morphological negations."""
    first_words = set(tokenize(first))
    second_words = set(tokenize(second))
    if any(
        (left in first_words and right in second_words)
        or (right in first_words and left in second_words)
        for left, right in _OPPOSITE_TERM_PAIRS
    ):
        return True
    for word in first_words:
        if len(word) >= 4 and any(f"{prefix}{word}" in second_words for prefix in _NEG_PREFIXES):
            return True
    for word in second_words:
        if len(word) >= 4 and any(f"{prefix}{word}" in first_words for prefix in _NEG_PREFIXES):
            return True
    return False


def wrap_untrusted(tag: str, content: str) -> str:
    """Isolate conversation or claim text in an XML boundary inside prompts."""
    safe = content.replace(f"</{tag}>", f"<\\/{tag}>")
    return f"<{tag}>\n{safe}\n</{tag}>"


def contexts_by_message(conversation: Conversation, radius: int = 1) -> dict[str, str]:
    contexts: dict[str, str] = {}
    for index, message in enumerate(conversation.messages):
        start = max(0, index - radius)
        end = min(len(conversation.messages), index + radius + 1)
        contexts[message.id] = "\n".join(
            f"{item.speaker_id}: {item.text}" if item.speaker_id else item.text
            for item in conversation.messages[start:end]
        )
    return contexts


def evidence_for_claim(claim: Claim, *, content: str | None = None) -> Evidence:
    return Evidence(
        source_type=EvidenceSourceType.CONVERSATION,
        source_reference=claim.message_id,
        relevant_content=content or claim.original_statement,
        reliability_assessment=(
            "This records what a participant said; it is not independent proof of the claim."
        ),
    )


def message_for_claim(conversation: Conversation, claim: Claim) -> Message | None:
    return next((message for message in conversation.messages if message.id == claim.message_id), None)


def normalized_statement(text: str) -> str:
    return re.sub(r"[^\w]+", " ", text.casefold()).strip()


def has_correction_cue(text: str) -> bool:
    return bool(
        re.search(
            r"\b(?:correction|i meant|to clarify|let me clarify|i was wrong|actually|i misspoke|"
            r"i changed my mind|my view changed|rather)\b",
            text,
            re.IGNORECASE,
        )
    )


def explicit_time_markers(text: str) -> set[str]:
    markers = {
        "yesterday", "today", "tomorrow", "now", "currently", "formerly",
        "last week", "this week", "next week", "last year", "this year", "next year",
        "in the past", "in the future",
    }
    lowered = text.casefold()
    found = {marker for marker in markers if re.search(rf"\b{re.escape(marker)}\b", lowered)}
    found.update(re.findall(r"\b(?:19|20)\d{2}\b", lowered))
    return found
