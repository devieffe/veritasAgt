"""Build a heuristic-labeled variant of the work_logs dataset."""

from __future__ import annotations

import json
from pathlib import Path

from app.evaluation.evaluator import EvaluationCase
from app.evaluation.heuristic_labeler import label_conversation


HERE = Path(__file__).resolve().parent
SOURCE = HERE / "work_logs.jsonl"
TARGET = HERE / "work_logs_heuristic.jsonl"
DEFAULT_LIMIT = 284


def main() -> None:
    cases = []
    for line_number, line in enumerate(SOURCE.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            cases.append(EvaluationCase.model_validate_json(line))
        except ValueError as error:
            raise ValueError(f"Invalid evaluation case on line {line_number} of {SOURCE}") from error

    subset = cases[:DEFAULT_LIMIT]
    with TARGET.open("w", encoding="utf-8") as handle:
        for case in subset:
            expected = label_conversation(case.conversation)
            notes = (case.notes or "").replace("(unlabeled)", "(heuristic labeled)")
            payload = {
                "id": case.id,
                "conversation": case.conversation,
                "expected_categories": [item.value for item in expected],
                "notes": notes,
            }
            handle.write(json.dumps(payload, ensure_ascii=False) + "\n")
    print(f"wrote {len(subset)} heuristic-labeled rows to {TARGET}")


if __name__ == "__main__":
    main()
