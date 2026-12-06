# veritasAgt Eval Explorer

Casual dataset browser for looking through evaluation conversations, expected check tags, and behavior test groupings.

- Built with Preact, Vite, and Tailwind CSS.
- Preloads lightweight `?meta` counts and small reference sets (`adversarial_heldout.jsonl`, `heldout.jsonl`, `reviewed_boundary.jsonl`, `representative.jsonl`), while lazy-loading large datasets cleanly on demand.
- Lets you filter rows by behavior, inspect turns or raw text, toggle heuristic keyword cues, load custom `.jsonl` sets in browser storage, and run live checks against a local `veritasagent --serve` process via **Live mode**.
- Offline ML script dependencies (`@huggingface/transformers`) live separately in `web/scripts/package.json`.
