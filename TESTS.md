# Tests Overview

This repo has tests for both the Python analysis/evaluation backend and the Preact web explorer frontend.

## Frontend Tests (`web/tests/`)

Run with Node's built-in test runner from `web/`:

```bash
npm test
```

What they cover:

- [helpers.test.mjs](file:///Users/dave/Documents/@/@tests/while/0/web/tests/helpers.test.mjs)
  - `parseJsonlContents`: valid multi-line parsing, blank line skipping, invalid JSON error reporting, and blocking prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
  - `validateDatasetRows` & `sanitizeDatasetRow`: row count limits, character caps, duplicate ID detection, invalid check ID rejection, and stripping unexpected fields before storing in `localStorage`.
  - `parseConversationTurns`, `previewConversation`, `collectHighlightMatches`: speaker parsing, non-speaker cue handling (`Correction:`, `Note:`), word truncation previews, and merged highlight spans.
- [datasets.test.mjs](file:///Users/dave/Documents/@/@tests/while/0/web/tests/datasets.test.mjs)
  - Verifies initial lazy-loading state (`work_logs*.jsonl`, `heldout_diagnostic.jsonl` deferred until requested; small reference sets loaded eagerly) and checks all 8 collections (`work_logs.jsonl` 379, `heldout_diagnostic.jsonl` 364, `work_logs_heuristic.jsonl` 284, `work_logs_ai.jsonl` 247, `adversarial_heldout.jsonl` 63, `heldout.jsonl` 33, `reviewed_boundary.jsonl` 12, `representative.jsonl` 5).
  - Asserts unique row IDs, valid category IDs, zero `human` occurrences, and dash-free work log conversations covering `graphic design`, `ui`, `ux`, and `web design`.
- [app.test.mjs](file:///Users/dave/Documents/@/@tests/while/0/web/tests/app.test.mjs)
  - Mounts the Preact `<App />` across `/`, `/data/`, `/data/?set=work-logs`, `/tests/`, `/add/`, `/analyze/`, and `/about/` via Vite's SSR loader (`noExternal: true`).
  - Checks landmark accessibility (`Skip to content`, `<main id="main-content">`, `aria-label` sidebars, `aria-current`, `aria-expanded`), `<Select>` width sizer rendering, Overview metadata totals (`8 sets · 1,387 rows`), Live mode controls, `About` modal dialog (`role="dialog"`, `rel="noopener noreferrer"` repo link), and zero mount/unmount errors.

## Backend Python Tests (`tests/`)

Run the full test suite from the repository root:

```bash
.venv/bin/pytest -q
```

Or run only the evaluation-harness tests:

```bash
.venv/bin/pytest tests/test_while_report.py tests/test_evaluator.py tests/test_difficulty_report.py -q
```

- `tests/test_parser.py`, `tests/test_claim_extraction.py`, `tests/test_contradictions.py`, `tests/test_misrepresentation.py`, `tests/test_nonsense.py`, `tests/test_logic.py`, `tests/test_context.py`, `tests/test_verification.py`, `tests/test_orchestrator.py`, `tests/test_cli.py`: verify conversation parsing (canonical speaker IDs), claim filtering, antonym/morphological contradictions, selective presentation and quote attribution, abstract category errors, cross-turn pronoun/fictional context handling, and end-to-end CLI/pipeline execution.
- `tests/test_providers.py`: validates HTTP(S) URL & embedded-credential checks, `AnthropicProvider` config checks, `OpenAIProvider` empty-choices protection, retry/fail-fast HTTP handling on `LocalProvider` & `ConfiguredJsonEvidenceProvider`, size-capped JSON reading, prompt delimiter escaping, and order-preserving parallel verification.
- `tests/test_server.py`: validates `dispatch_request` (`/api/health`, `/api/analyze`, CORS origin allowlisting, empty/oversized request rejection) and `--serve --port` argument validation.
- `tests/test_while_report.py`: validates the frozen 33-case `heldout.jsonl`, content-based `test_version` hashing, binary task rows, and interval bounds.
- `tests/test_evaluator.py`: validates binary classification metrics, claim/finding/evidence span matching, and `Evaluator` local scoring.
- `tests/test_difficulty_report.py`: validates difficulty reporting utilities.
