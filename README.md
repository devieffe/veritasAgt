# veritasAgt

The program reviews text and points out where claims or reasoning look false. 

## What it checks

- **Factual claims**: picks out testable statements while skipping questions, opinions, and metaphors.
- **Contradictions**: spots statements that conflict with each other, while leaving room for explicit corrections and different times.
- **Evidence & support**: flags claims without backing as **unverified** rather than assuming they are false.
- **Misrepresentation & framing**: highlights selective summaries and unsupported "everyone / always / never" claims.
- **Coherence & reasoning**: catches category errors and weak "because / therefore" jumps.

## What is in the explorer

The web explorer lets you browse the conversation datasets and test categories side by side:

- **Overview**: collection totals, dataset size bars, and behavior coverage breakdowns.
- **Data explorer**: searchable conversation lists, lazy-loaded large collections, speaker turns or raw view, inline heuristic cues, and pop-out detail drawers.
- **Tests**: breakdown of all 10 evaluation checks and links to matching conversations.
- **Add dataset**: drop or paste `.jsonl` files locally in the browser to preview them right away.
- **Live mode**: send graphic design, UI, UX, or web design transcripts directly to a local `veritasagent --serve` endpoint to view live claims, findings, severity/confidence scores, and limitations.
