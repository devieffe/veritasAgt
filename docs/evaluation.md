# Evaluation

## Dataset

`src/app/evaluation/datasets/representative.jsonl` includes direct contradictions, unsupported claims, corrections, metaphors, subjective disagreement, and a neutral case. The representative conversation contains no personal, company, brand, or place names. Extend the JSONL with positive examples, negative examples, ambiguous cases, and cases whose correct outcome is no finding.

`src/app/evaluation/datasets/heldout.jsonl` is a separate, content-hashed holdout with positive and negative probes for the same boundaries, including direct conflicts, corrections, time changes, selective presentation, reasoning errors, metaphor, questions, and unsupported claims. Keep its conversations and labels fixed for any later comparison; changing an ask changes the `t-<sha256>` test version.

`src/app/evaluation/datasets/heldout_500.jsonl` is a larger diagnostic holdout generated reproducibly by `python src/app/evaluation/datasets/build_heldout_500.py`. It contains the original 33 cases plus 467 synthetic cases across claim, contradiction, context, misrepresentation, reasoning, semantic, uncertainty, and negative-control families. Several cases share templates, so 500 rows must not be interpreted as 500 independent real-world conversations. The current offline system is deterministic; a baseline with fewer than 50 failure-capable asks is not suitable for a version comparison or training decision, even if the row count is 500.

`src/app/evaluation/datasets/reviewed_boundary.jsonl` is a small, independently authored set of paired boundary probes. It covers correction versus conflict, time change versus same-time conflict, quotation versus direct assertion, metaphor versus category error, valid inference versus post-hoc causation, plus question and opinion controls. Rows include `expected_claims` as `[start, end]` offsets into the raw conversation. Regenerate it with `python src/app/evaluation/datasets/build_reviewed_boundary.py`; offsets are recalculated from the source strings.

The report now prints a failure-capable ask count and share: the number of cases this current version misses under the existing deterministic rubric. This is a difficulty diagnostic, not a metric to maximize across releases. A useful version-comparison set needs some failures and some passes, with labels checked independently; if every ask passes, improve discrimination before comparing changes. Keep the reviewed holdout fixed between versions.

Each row has an `id`, a raw `conversation`, `expected_categories`, and an optional note. Categories cover claim extraction, contradiction detection, factual verification, misrepresentation detection, nonsense detection, logical coherence, semantic coherence, context awareness, evidence grounding, and uncertainty calibration.

## Metrics

`app.evaluation.metrics.binary_metrics()` reports accuracy, precision, recall, F1, false-positive rate, and false-negative rate, with the confusion counts and support. Undefined denominators produce zero rather than an exception; inspect support when comparing categories.

For rows with span-level annotations, `Evaluator` also reports micro precision/recall/F1 for extracted claim spans. These scores are opt-in per annotated row; unannotated data is not silently treated as a gold span set. Finding and evidence-level targets remain represented by the structured report and category checks until their source attribution and matching rubric are manually adjudicated.

The `Evaluator` runs each case through the full orchestrator. When `whileai` is installed, it also sends local binary result rows to the documented `whileai.pass_at()` API. The While SDK score is an additional pass-rate view; the project metrics remain the source for category-level precision and recall. No While account, API key, or network call is needed for this local scoring path.

`python -m app.evaluation.while_report` runs the deterministic offline pipeline three times and reports exact category-set accuracy plus one program-graded behavior for each category. It uses ask-level pass@1 intervals, reports failed cases, measures the repeated-run noise floor, and estimates the holdout size for a five-point effect. The 33-case holdout is diagnostic and intentionally does not claim release-level power or independent human agreement. The While coverage-gap probe compares the old representative suite with the analysis rules documented by this repository; it is a design aid because the offline agent has no tool schemas or single system prompt.

While's `simulate(hard_share=..., dimensions=...)` generates interactive tool/world scenarios for a model-backed agent with a policy and tool schemas. It does not directly run this repository's deterministic `AnalysisOrchestrator` on frozen conversation strings, so its generated scores must not be presented as scores for the current offline pipeline. Use the reviewed conversation suite for that exact implementation. If the project later exposes the analyzer as a callable While agent, add simulation as a separate integration evaluation and report its model, policy, tools, simulator, and rubric.

After signing in with `wai login`, `python -m app.evaluation.while_report --track` posts one `eval` baseline to While. Pass `--dataset src/app/evaluation/datasets/heldout_500.jsonl` to post the larger diagnostic set. The question is recorded before the run, all categories are graded by a deterministic program, scores use points, failed rows and one interval chart are attached, and the runner reads the result back with `readback(tracked)`. It sends the synthetic held-out conversations and labels as eval rows; do not put private conversations in this dataset.

## Testing and reproducibility

Run the test suite with `uv run --extra dev pytest`. Run the While eval locally with `uv run python -m app.evaluation.while_report --dataset src/app/evaluation/datasets/reviewed_boundary.jsonl`; add `--track` only when signed in and ready to post a run. While's adapter still grades binary category agreement; the local output separately reports claim-span precision/recall/F1 for annotated rows. For a version comparison, freeze reviewed prompts and labels and record model/provider, prompt, evidence sources, and tool configuration alongside results. The same fixture conversation is used by the orchestrator integration test. Tests cover exact wording, message references, contradictory and corrected statements, unavailable evidence, misleading scope, nonsense versus metaphor, fallacies, and neutral cases.

The default checks are heuristic and deterministic, not a benchmark of language-model truthfulness. Results can change when provider/model versions or prompts change. Report the provider and dataset version with any external comparison. A result from a small dataset is not a general reliability guarantee.
