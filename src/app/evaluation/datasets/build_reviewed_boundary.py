"""Create a small, independently authored boundary set with span-level labels."""

from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).parent
OUTPUT = HERE / "reviewed_boundary.jsonl"


def case(case_id: str, conversation: str, labels: tuple[str, ...], notes: str, *, finding: tuple[str, str] | None = None) -> dict[str, object]:
    claims: list[list[int]] = []
    # Claims are exact sentence spans, excluding speaker prefixes.
    for line in conversation.splitlines():
        if ": " not in line:
            continue
        text = line.split(": ", 1)[1]
        start = conversation.find(text)
        if any(x in text.casefold() for x in (" is ", " was ", " weighs ", " contains ", " caused ", " proves ", " triggers ")) and not text.endswith("?"):
            claims.append([start, start + len(text)])
    item: dict[str, object] = {
        "id": case_id,
        "conversation": conversation,
        "expected_categories": list(labels),
        "notes": notes,
        "expected_claims": claims,
    }
    if finding:
        category, text = finding
        item["expected_findings"] = [{"category": category, "text": text, "evidence": [text]}]
    return item


def build() -> list[dict[str, object]]:
    rows = [
        case("pair-correction", "Speaker A: The sidebar drawer is open.\nSpeaker A: Correction: the sidebar drawer is closed.", ("claim_extraction", "context_awareness"), "Explicit UI correction is not a contradiction."),
        case("pair-conflict", "Speaker A: The sidebar drawer is open.\nSpeaker B: The sidebar drawer is closed.", ("claim_extraction", "contradiction_detection", "factual_verification", "evidence_grounding"), "Same-time opposite UI states from different speakers form a transcript-supported conflict.", finding=("contradiction_detection", "The sidebar drawer is open.")),
        case("pair-time-change", "Speaker A: The tooltip trigger was active yesterday.\nSpeaker B: The tooltip trigger is inactive today.", ("claim_extraction", "context_awareness"), "Different explicit periods do not establish a contradiction."),
        case("pair-same-time", "Speaker A: The tooltip trigger is active today.\nSpeaker B: The tooltip trigger is inactive today.", ("claim_extraction", "contradiction_detection", "factual_verification", "evidence_grounding"), "Same period and opposite UI states form a conflict.", finding=("contradiction_detection", "The tooltip trigger is active today.")),
        case("pair-quoted-claim", "Speaker A: The UX report says, ‘Every unit passed.’ I am quoting it, not endorsing the statement.", ("claim_extraction", "factual_verification", "uncertainty_calibration"), "A quoted assertion remains an assertion in the transcript but must not be attributed as independently verified."),
        case("pair-direct-claim", "Speaker A: Every unit passed.", ("claim_extraction", "factual_verification", "misrepresentation_detection", "uncertainty_calibration"), "An unsupported universal claim should be qualified; intent is not inferable."),
        case("pair-metaphor", "Speaker A: The clean layout grid is a blanket over the page in this poem.", (), "Interpretable design metaphor is a negative control."),
        case("pair-category-error", "Speaker A: The square root of Tuesday weighs 14 kilograms.", ("claim_extraction", "factual_verification", "nonsense_detection", "semantic_coherence", "uncertainty_calibration"), "Category error should be distinguished from metaphor."),
        case("pair-valid-inference", "Speaker A: If the breakpoint detector is active, it triggers a grid shift. The breakpoint detector is active. Therefore, it triggers a grid shift.", ("claim_extraction", "factual_verification", "uncertainty_calibration"), "The stated web layout inference follows from its premises, although premises are externally unverified."),
        case("pair-post-hoc", "Speaker A: The layout shift occurred after the hero image update, therefore the update caused it.", ("claim_extraction", "factual_verification", "logical_coherence", "uncertainty_calibration"), "Sequence alone does not establish web layout causation."),
        case("pair-question", "Speaker A: Did the poster export fail yesterday?", (), "Question about graphic export is not an assertion."),
        case("pair-opinion", "Speaker A: I prefer the older serif typography.", (), "Graphic design preference is not a factual review finding."),
    ]
    return rows


def main() -> None:
    rows = build()
    OUTPUT.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")
    print(f"Wrote {len(rows)} reviewed boundary cases to {OUTPUT}")


if __name__ == "__main__":
    main()
