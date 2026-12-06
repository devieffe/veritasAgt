from app.core.models import AnalysisReport
from app.evaluation.evaluator import CaseEvaluation, EvaluationCase, EvaluationCategory
from app.evaluation.while_report import _difficulty_report


def test_difficulty_report_counts_failure_capable_asks():
    cases = [
        EvaluationCase(id="easy", conversation="Neutral."),
        EvaluationCase(
            id="hard", conversation="Conflict.",
            expected_categories=[EvaluationCategory.CONTRADICTION_DETECTION],
        ),
    ]
    evaluated = [
        CaseEvaluation(
            case_id="easy", expected_categories=[], predicted_categories=[],
            report=AnalysisReport(original_conversation_reference="easy", overall_summary=""),
        ),
        CaseEvaluation(
            case_id="hard", expected_categories=[EvaluationCategory.CONTRADICTION_DETECTION],
            predicted_categories=[],
            report=AnalysisReport(original_conversation_reference="hard", overall_summary=""),
        ),
    ]

    report = _difficulty_report(cases, evaluated)

    assert report["failure_capable"] == 1
    assert report["failure_share"] == 0.5
