"""Dataset runner and version-verified integration with While's local metrics."""

from __future__ import annotations

from enum import StrEnum
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from app.core.models import AnalysisReport, EvaluationResult, FindingType
from app.core.orchestrator import AnalysisOrchestrator
from app.evaluation.metrics import binary_metrics


class EvaluationCategory(StrEnum):
    CLAIM_EXTRACTION = "claim_extraction"
    CONTRADICTION_DETECTION = "contradiction_detection"
    FACTUAL_VERIFICATION = "factual_verification"
    MISREPRESENTATION_DETECTION = "misrepresentation_detection"
    NONSENSE_DETECTION = "nonsense_detection"
    LOGICAL_COHERENCE = "logical_coherence"
    SEMANTIC_COHERENCE = "semantic_coherence"
    CONTEXT_AWARENESS = "context_awareness"
    EVIDENCE_GROUNDING = "evidence_grounding"
    UNCERTAINTY_CALIBRATION = "uncertainty_calibration"


class EvaluationCase(BaseModel):
    id: str
    conversation: str
    expected_categories: list[EvaluationCategory] = Field(default_factory=list)
    notes: str = ""
    # Optional span-level gold labels. Offsets refer to the raw conversation.
    expected_claims: list[tuple[int, int]] = Field(default_factory=list)
    expected_findings: list["ExpectedFinding"] = Field(default_factory=list)


class ExpectedFinding(BaseModel):
    category: EvaluationCategory
    text: str
    evidence: list[str] = Field(default_factory=list)
    status: str | None = None


class SpanMetrics(BaseModel):
    precision: float
    recall: float
    f1: float
    true_positive: int
    false_positive: int
    false_negative: int
    support: int


class CaseEvaluation(BaseModel):
    case_id: str
    expected_categories: list[EvaluationCategory]
    predicted_categories: list[EvaluationCategory]
    report: AnalysisReport
    claim_metrics: SpanMetrics | None = None
    finding_metrics: SpanMetrics | None = None
    evidence_metrics: SpanMetrics | None = None


_FINDING_TO_CATEGORY: dict[str, EvaluationCategory] = {
    FindingType.CONTRADICTION.value: EvaluationCategory.CONTRADICTION_DETECTION,
    FindingType.FACTUAL_VERIFICATION.value: EvaluationCategory.FACTUAL_VERIFICATION,
    FindingType.MISREPRESENTATION.value: EvaluationCategory.MISREPRESENTATION_DETECTION,
    FindingType.NONSENSE.value: EvaluationCategory.NONSENSE_DETECTION,
    FindingType.LOGICAL_FALLACY.value: EvaluationCategory.LOGICAL_COHERENCE,
    FindingType.CONTEXT.value: EvaluationCategory.CONTEXT_AWARENESS,
}


class Evaluator:
    """Run labeled conversation cases through the complete analysis pipeline."""

    def evaluate(
        self,
        dataset: list[EvaluationCase],
        orchestrator: AnalysisOrchestrator,
        *,
        dataset_name: str = "in-memory",
        include_whileai: bool = True,
    ) -> tuple[EvaluationResult, list[CaseEvaluation]]:
        cases = []
        for case in dataset:
            report = orchestrator.analyze_conversation(case.conversation)
            claims = [
                (case.conversation.find(claim.original_statement), case.conversation.find(claim.original_statement) + len(claim.original_statement))
                for claim in report.extracted_claims
                if claim.original_statement in case.conversation
            ]
            findings = [
                (
                    _FINDING_TO_CATEGORY.get(str(finding.type), EvaluationCategory.CONTEXT_AWARENESS).value
                    if str(finding.type) in _FINDING_TO_CATEGORY
                    else str(finding.type),
                    finding.original_statement.casefold().strip(),
                )
                for finding in report.findings
            ]
            expected_findings = [(item.category.value, item.text.casefold().strip()) for item in case.expected_findings]
            evidence_text = {
                evidence.relevant_content.casefold().strip()
                for finding in report.findings for evidence in finding.evidence
            }
            expected_evidence = {
                text.casefold().strip()
                for finding in case.expected_findings for text in finding.evidence
            }
            cases.append(
                CaseEvaluation(
                    case_id=case.id,
                    expected_categories=case.expected_categories,
                    predicted_categories=self._predictions(report),
                    report=report,
                    claim_metrics=self._set_metrics(case.expected_claims, claims) if case.expected_claims else None,
                    finding_metrics=self._set_metrics(expected_findings, findings) if case.expected_findings else None,
                    evidence_metrics=self._set_metrics(expected_evidence, evidence_text) if expected_evidence else None,
                )
            )
        all_categories = list(EvaluationCategory)
        category_metrics = {
            category.value: binary_metrics(
                [category in case.expected_categories for case in cases],
                [category in case.predicted_categories for case in cases],
            )
            for category in all_categories
        }
        correctness = [
            set(case.expected_categories) == set(case.predicted_categories)
            for case in cases
        ]
        overall = binary_metrics([True] * len(correctness), correctness)
        limitations: list[str] = []
        while_metrics: dict[str, Any] = {}
        if include_whileai:
            try:
                while_metrics = self._whileai_metrics(cases, all_categories)
            except ImportError:
                limitations.append("While SDK is unavailable; local classification metrics were still computed.")
        return (
            EvaluationResult(
                dataset_name=dataset_name,
                sample_count=len(cases),
                category_metrics=category_metrics,
                overall_metrics=overall,
                whileai_metrics=while_metrics,
                limitations=limitations,
            ),
            cases,
        )

    @staticmethod
    def load_jsonl(path: str | Path) -> list[EvaluationCase]:
        cases = []
        for line_number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), start=1):
            if not line.strip():
                continue
            try:
                cases.append(EvaluationCase.model_validate_json(line))
            except ValueError as error:
                raise ValueError(f"Invalid evaluation case on line {line_number} of {path}") from error
        return cases

    @staticmethod
    def _set_metrics(expected: Any, predicted: Any) -> SpanMetrics:
        gold, guesses = set(expected), set(predicted)
        tp, fp, fn = len(gold & guesses), len(guesses - gold), len(gold - guesses)
        precision = tp / (tp + fp) if tp + fp else (1.0 if not gold else 0.0)
        recall = tp / (tp + fn) if tp + fn else 1.0
        return SpanMetrics(
            precision=precision,
            recall=recall,
            f1=2 * precision * recall / (precision + recall) if precision + recall else 0.0,
            true_positive=tp,
            false_positive=fp,
            false_negative=fn,
            support=len(gold),
        )

    @staticmethod
    def _predictions(report: AnalysisReport) -> list[EvaluationCategory]:
        findings = {finding.type for finding in report.findings}
        predicted: set[EvaluationCategory] = set()
        if report.extracted_claims:
            predicted.add(EvaluationCategory.CLAIM_EXTRACTION)
        if FindingType.CONTRADICTION in findings:
            predicted.add(EvaluationCategory.CONTRADICTION_DETECTION)
        if FindingType.FACTUAL_VERIFICATION in findings:
            predicted.add(EvaluationCategory.FACTUAL_VERIFICATION)
        if FindingType.MISREPRESENTATION in findings:
            predicted.add(EvaluationCategory.MISREPRESENTATION_DETECTION)
        if FindingType.NONSENSE in findings:
            predicted.update({EvaluationCategory.NONSENSE_DETECTION, EvaluationCategory.SEMANTIC_COHERENCE})
        if FindingType.LOGICAL_FALLACY in findings:
            predicted.add(EvaluationCategory.LOGICAL_COHERENCE)
        if any(
            "correction or clarification" in text
            or "correction or time change" in text
            or "different explicit time periods" in text
            or "unresolved pronoun across turns" in text
            for text in report.analysis_limitations
        ):
            predicted.add(EvaluationCategory.CONTEXT_AWARENESS)
        if report.findings and all(finding.evidence for finding in report.findings):
            predicted.add(EvaluationCategory.EVIDENCE_GROUNDING)
        if any(
            finding.status == "UNVERIFIED" and finding.confidence <= 50
            for finding in report.findings
        ):
            predicted.add(EvaluationCategory.UNCERTAINTY_CALIBRATION)
        return sorted(predicted, key=lambda category: category.value)

    @staticmethod
    def _whileai_metrics(cases: list[CaseEvaluation], categories: list[EvaluationCategory]) -> dict[str, Any]:
        """Use documented ``whileai.pass_at(rows)`` on local binary eval rows.

        While's SDK documents ``pass_at`` as accepting graded row dictionaries,
        and documents ``task_id`` plus binary ``reward`` as its grouping and
        scoring fields. No conversation text is sent to While by this method.
        """
        try:
            import whileai as wai
        except ImportError as error:
            raise ImportError("Install whileai to use the While evaluation adapter") from error

        output: dict[str, Any] = {}
        for category in categories:
            rows = [
                {
                    "task_id": f"{case.case_id}:{category.value}",
                    "reward": int((category in case.expected_categories) == (category in case.predicted_categories)),
                }
                for case in cases
            ]
            result = wai.pass_at(rows, min_k=1)
            output[category.value] = result.to_dict()
        return output


def default_dataset_path() -> Path:
    return Path(__file__).parent / "datasets" / "work_logs.jsonl"
