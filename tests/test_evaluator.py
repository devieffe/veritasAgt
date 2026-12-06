from app.evaluation.evaluator import EvaluationCase, EvaluationCategory, Evaluator, ExpectedFinding
from app.evaluation.metrics import binary_metrics
from app.core.orchestrator import AnalysisOrchestrator


def test_binary_metrics_include_false_positive_and_false_negative_rates() -> None:
    metrics = binary_metrics([True, True, False, False], [True, False, True, False])

    assert metrics["accuracy"] == 0.5
    assert metrics["precision"] == 0.5
    assert metrics["recall"] == 0.5
    assert metrics["f1"] == 0.5
    assert metrics["false_positive_rate"] == 0.5
    assert metrics["false_negative_rate"] == 0.5


def test_span_set_metrics_count_missed_and_extra_claims():
    metrics = Evaluator._set_metrics([(0, 3), (8, 12)], [(0, 3), (20, 24)])

    assert metrics.true_positive == 1
    assert metrics.false_positive == 1
    assert metrics.false_negative == 1
    assert metrics.f1 == 0.5


def test_evaluator_scores_optional_claim_annotations():
    conversation = "Speaker A: The jar is full."
    case = EvaluationCase(
        id="annotated-claim",
        conversation=conversation,
        expected_claims=[(14, 30)],
    )

    _result, evaluated = Evaluator().evaluate(
        [case], AnalysisOrchestrator(), include_whileai=False
    )

    assert evaluated[0].claim_metrics is not None
    assert evaluated[0].claim_metrics.support == 1


def test_evaluator_uses_local_results_and_documented_while_pass_at_api() -> None:
    dataset = [
        EvaluationCase(
            id="neutral",
            conversation="Speaker A: I prefer tea.",
            expected_categories=[],
        ),
        EvaluationCase(
            id="conflict",
            conversation="Speaker A: The jar is full right now.\nSpeaker B: The jar is empty right now.",
            expected_categories=[
                "claim_extraction",
                "contradiction_detection",
                "factual_verification",
                "evidence_grounding",
            ],
        ),
    ]

    result, cases = Evaluator().evaluate(dataset, AnalysisOrchestrator(), dataset_name="smoke")

    assert result.sample_count == 2
    assert len(cases) == 2
    assert "accuracy" in result.category_metrics["contradiction_detection"]
    assert "pass_at_1" in result.whileai_metrics["contradiction_detection"]


def test_evaluator_maps_finding_types_in_span_metrics() -> None:
    case = EvaluationCase(
        id="span-map",
        conversation="Speaker A: The relay is active today.\nSpeaker B: The relay is inactive today.",
        expected_categories=[
            EvaluationCategory.CLAIM_EXTRACTION,
            EvaluationCategory.CONTRADICTION_DETECTION,
            EvaluationCategory.FACTUAL_VERIFICATION,
            EvaluationCategory.EVIDENCE_GROUNDING,
        ],
        expected_findings=[
            ExpectedFinding(
                category=EvaluationCategory.CONTRADICTION_DETECTION,
                text="The relay is active today.",
                evidence=["The relay is active today."],
            )
        ],
    )

    _result, cases = Evaluator().evaluate([case], AnalysisOrchestrator(), include_whileai=False)

    assert cases[0].finding_metrics is not None
    assert cases[0].finding_metrics.true_positive == 1
    assert cases[0].evidence_metrics is not None
    assert cases[0].evidence_metrics.true_positive == 1
