from app.core.parser import ConversationParser
from app.engines.misrepresentation import MisrepresentationDetectionEngine


def test_flags_unsupported_absolute_scope_without_claiming_intent() -> None:
    conversation = ConversationParser().parse("Speaker A: Everyone always agrees with this conclusion.")

    findings = MisrepresentationDetectionEngine().detect(conversation)

    assert len(findings) == 1
    assert "unsupported_generalization" in findings[0].explanation
    assert "intent" in findings[0].explanation
    assert findings[0].speaker == "Speaker A"


def test_flags_selective_omission_and_skips_quoted_universals() -> None:
    selective = ConversationParser().parse(
        "Speaker A: I will present the positive results and leave out the negative results."
    )
    quoted = ConversationParser().parse(
        "Speaker A: The report says, ‘Every unit passed.’ I am quoting it, not endorsing the statement."
    )

    selective_findings = MisrepresentationDetectionEngine().detect(selective)
    quoted_findings = MisrepresentationDetectionEngine().detect(quoted)

    assert len(selective_findings) == 1
    assert "selective_presentation" in selective_findings[0].explanation
    assert quoted_findings == []
