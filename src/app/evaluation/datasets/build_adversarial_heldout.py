"""Build a 63-case adversarial, non-saturated evaluation set across graphic design, UI, UX, and web design."""

from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).parent
OUTPUT = HERE / "adversarial_heldout.jsonl"

CLAIM = "claim_extraction"
CONTRADICTION = "contradiction_detection"
FACTUAL = "factual_verification"
MISREPRESENTATION = "misrepresentation_detection"
NONSENSE = "nonsense_detection"
LOGIC = "logical_coherence"
SEMANTIC = "semantic_coherence"
CONTEXT = "context_awareness"
GROUNDING = "evidence_grounding"
UNCERTAINTY = "uncertainty_calibration"


def build() -> list[dict[str, object]]:
    raw_cases: list[tuple[str, str, tuple[str, ...], str]] = [
        # --- Paraphrase contradictions without identical predicate wording ---
        (
            "adv-paraphrase-conflict-01",
            "Speaker A: Zero participants completed the new checkout wizard.\nSpeaker B: Every test user finished the payment onboarding flow.",
            (CLAIM, CONTRADICTION, FACTUAL, EVIDENCE_GROUNDING := GROUNDING),
            "Semantic contradiction across paraphrases ('zero completed' vs 'every user finished').",
        ),
        (
            "adv-paraphrase-conflict-02",
            "Speaker A: The hero sprite stayed below 40 KB on production.\nSpeaker B: Our exported banner bundle exceeded 250 KB in the same build.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Numeric threshold paraphrase conflict ('below 40 KB' vs 'exceeded 250 KB') on the same build.",
        ),
        (
            "adv-paraphrase-conflict-03",
            "Speaker A: The primary navigation works smoothly without horizontal overflow on 320px viewports.\nSpeaker B: Mobile users on 320px screens still hit sideways scrolling on the top nav.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "UX behavior contradiction phrasing overflow vs sideways scrolling.",
        ),
        (
            "adv-paraphrase-conflict-04",
            "Speaker A: All print posters in batch 04 shipped in CMYK.\nSpeaker B: Half of the batch 04 posters went to press in RGB.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Color-space conflict across universal vs partial claim.",
        ),
        (
            "adv-paraphrase-conflict-05",
            "Speaker A: Contrast between the pill text and violet fill passes WCAG AA.\nSpeaker B: Accessibility audit failed the pill text contrast ratio at 2.4 to 1.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "UI accessibility pass vs numeric ratio failure on the same pill component.",
        ),
        (
            "adv-paraphrase-conflict-06",
            "Speaker A: The typography scale strictly pairs two font weights.\nSpeaker B: The stylesheet ships six distinct font weights across body copy.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Implicit numerical paraphrase conflict ('strictly pairs two' vs 'ships six').",
        ),
        (
            "adv-paraphrase-conflict-07",
            "Speaker A: Sticky header pinning was completely removed yesterday evening and never restored.\nSpeaker B: Notice the sticky header stays pinned at the top right now.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Negation over duration ('never restored') conflicts with present state ('stays pinned right now').",
        ),
        # --- Multi-turn entity & coreference ambiguity ---
        (
            "adv-coref-ambiguity-01",
            "Speaker A: The primary CTA uses rounded 12px corners and the ghost button uses square edges.\nSpeaker B: It creates too much visual weight in the toolbar.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Two UI buttons were introduced; 'It' is ambiguous across entities.",
        ),
        (
            "adv-coref-ambiguity-02",
            "Speaker A: We exported the print brochure and the web favicon to SVG.\nSpeaker B: Notice the file has a 4px bleed margin.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Definite noun 'the file' could refer to either artifact.",
        ),
        (
            "adv-coref-ambiguity-03",
            "Speaker A: Left rail icons sit at 18px.\nSpeaker B: That feels cramped next to the sidebar label.",
            (),
            "Referential subjective critique rather than an empirical contradiction.",
        ),
        (
            "adv-coref-ambiguity-04",
            "Speaker A: The tablet layout hides the filter bar while the desktop layout pins it.\nSpeaker B: That breaks discoverability on smaller screens.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "'That' spans design behaviors; ambiguous exact referent and unverified impact.",
        ),
        (
            "adv-coref-ambiguity-05",
            "Speaker A: The serif display title uses 1.05 line height.\nSpeaker B: The card title below it sits at 1.4.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Two distinct typography elements; compatible independent metrics, not a conflict.",
        ),
        # --- Implicit selective presentation & metric framing ---
        (
            "adv-selective-01",
            "Speaker A: Our UX redesign doubled task completion because we only measured returning power users who already knew the shortcuts.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "Denominator narrowing / biased sample selection in UX metrics.",
        ),
        (
            "adv-selective-02",
            "Speaker A: Look at the bounce rate drop between Tuesday and Wednesday morning, ignoring Thursday's outage spike.",
            (MISREPRESENTATION, GROUNDING),
            "Cherry-picked time window explicitly dropping adverse day.",
        ),
        (
            "adv-selective-03",
            "Speaker A: Zero accessibility tickets remain open once you filter out keyboard focus bugs as enhancements.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "Reclassification removes real failures from reported count.",
        ),
        (
            "adv-selective-04",
            "Speaker A: Nobody ever clicks the footer sitemap links in our web design analytics.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "Unqualified universal negative claim without dataset evidence.",
        ),
        (
            "adv-selective-05",
            "Speaker A: Out of 40 mobile sessions audited, 34 users found the cart icon within 5 seconds and 6 needed help.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Transparent denominator with both success and failure counts (control).",
        ),
        (
            "adv-selective-06",
            "Speaker A: First click latency fell by half if we exclude cold-cache mobile visits on 3G.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "Conditional exclusion inflating web performance metric.",
        ),
        # --- Subtle reasoning errors vs valid structure ---
        (
            "adv-logic-affirm-conseq-01",
            "Speaker A: Good landing pages keep bounce rate under 35 percent. Our new layout is under 35 percent, therefore the visual hierarchy is good.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "Affirming the consequent from a single metric threshold.",
        ),
        (
            "adv-logic-authority-01",
            "Speaker A: A famous studio used 8px spacing on its homepage, so our enterprise dashboard must adopt 8px spacing.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "Uncritical appeal to studio authority across mismatched product contexts.",
        ),
        (
            "adv-logic-false-equiv-01",
            "Speaker A: Changing our brand serif by one weight is practically the same as rewriting the entire UX architecture.",
            (LOGIC, GROUNDING),
            "False equivalence between superficial styling and structural UX.",
        ),
        (
            "adv-logic-valid-01",
            "Speaker A: Unless the responsive grid collapses below 640px, the sidebar stays visible. The viewport is 768px, so the sidebar remains visible.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Valid conditional inference; layout claims remain unverified offline.",
        ),
        (
            "adv-logic-hasty-02",
            "Speaker A: Two visitors disliked the violet accent swatch, proving the graphic identity fails everywhere.",
            (CLAIM, FACTUAL, LOGIC, MISREPRESENTATION, UNCERTAINTY),
            "Hasty universal generalization from tiny sample.",
        ),
        (
            "adv-logic-post-hoc-02",
            "Speaker A: Signups grew after we swapped the hero illustration to matte vector art, proving illustration style drove the growth.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "Post hoc causal jump ignoring concurrent releases or traffic shifts.",
        ),
        (
            "adv-logic-false-dilemma-02",
            "Speaker A: Either we drop all animations immediately or users cannot navigate the web app.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "False dichotomy omitting reduced-motion preferences or tuning easing.",
        ),
        # --- Revision / multi-speaker corrections & temporal shifts ---
        (
            "adv-context-chain-01",
            "Speaker A: The print dieline has a 3mm bleed.\nSpeaker B: Wait, I misread the vendor spec; Correction: the print dieline requires a 5mm bleed.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Cross-speaker correction citing vendor spec rather than genuine disagreement.",
        ),
        (
            "adv-context-chain-02",
            "Speaker A: Last quarter's UI kit omitted dark tokens.\nSpeaker B: This quarter's v3 kit ships full dark tokens.\nSpeaker C: Good, glad both eras stayed clearly separated.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Explicit release-era transition ('last quarter' vs 'this quarter').",
        ),
        (
            "adv-context-chain-03",
            "Speaker A: The desktop mockup showed 4 grid columns.\nSpeaker A: Actually, looking at the mobile artboard, it renders 1 column.\nSpeaker B: Two different viewports explains it.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Viewport/context shift resolves apparent column mismatch.",
        ),
        (
            "adv-context-chain-04",
            "Speaker A: Does anyone know if the Figma tokens export finished?\nSpeaker B: Maybe it wraps before standup.\nSpeaker C: Let me verify after exports complete.",
            (),
            "Questions and explicit uncertainty expressions with no factual assertion.",
        ),
        (
            "adv-context-chain-05",
            "Speaker A: The hero layout was centered on Monday.\nSpeaker B: It shifted left today after the typography update.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Temporal shift combined with cross-turn pronoun 'It'.",
        ),
        # --- Quote attribution, sarcasm, metaphor vs category errors ---
        (
            "adv-quote-01",
            "Speaker A: The client email claimed, ‘No designer would ever pick purple.’ I am logging their feedback verbatim, not endorsing it.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Attributed client quote must be separated from speaker endorsement.",
        ),
        (
            "adv-quote-02",
            "Speaker A: In our placeholder error string test, we wrote ‘Every upload failed forever’ to stress test wrapping.",
            (),
            "Synthetic placeholder/fixture copy test, not an empirical assertion.",
        ),
        (
            "adv-quote-03",
            "Speaker A: The heuristic handbook literally quotes the rule, ‘Never hide primary navigation behind hover.’",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Quoted guideline cited as existing in handbook.",
        ),
        (
            "adv-sarcasm-01",
            "Speaker A: Oh sure, cramming twelve popups on landing is peak UX minimalism, just kidding.",
            (),
            "Explicitly marked humorous/sarcastic hyperbole.",
        ),
        (
            "adv-metaphor-01",
            "Speaker A: Generous negative space acts as oxygen across an overloaded poster grid.",
            (),
            "Graphic design metaphor, not literal chemistry.",
        ),
        (
            "adv-metaphor-02",
            "Speaker A: The breadcrumb trail is a compass keeping deep settings legible.",
            (),
            "UX architectural metaphor.",
        ),
        (
            "adv-nonsense-01",
            "Speaker A: Because the button border radius is 8 pixels, the moon will disappear tomorrow afternoon.",
            (CLAIM, FACTUAL, NONSENSE, SEMANTIC, UNCERTAINTY),
            "Absurd physical consequence attributed to CSS styling.",
        ),
        (
            "adv-nonsense-02",
            "Speaker A: Multiplying pastel hex codes by Tuesday yields exactly 19 grams of kerning.",
            (CLAIM, FACTUAL, NONSENSE, SEMANTIC, UNCERTAINTY),
            "Category error applying mass and math to color codes and weekdays.",
        ),
        (
            "adv-nonsense-03",
            "Speaker A: The typography scale's square root tastes slightly heavier than cobalt.",
            (NONSENSE, SEMANTIC, GROUNDING),
            "Cross-sensory category error in design description.",
        ),
        (
            "adv-unusual-fact-01",
            "Speaker A: The SVG inline map background weighs 18 megabytes uncompressed.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Large but plausible asset bloat claim requiring verification, not nonsense.",
        ),
        # --- Multilingual design critiques ---
        (
            "adv-multilingual-fr-01",
            "Speaker A: La maquette mobile contient 14 écrans validés.\nSpeaker B: Combien d'écrans restent en attente ?",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "French UI assertion paired with a follow-up question.",
        ),
        (
            "adv-multilingual-fr-02",
            "Speaker A: Le menu latéral est ouvert.\nSpeaker B: Le menu latéral est fermé.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "French opposite-state UI contradiction without translation.",
        ),
        (
            "adv-multilingual-es-01",
            "Speaker A: La tipografía del cartel pesa 420 kilobytes.\nSpeaker B: La tipografía del cartel pesa 180 kilobytes.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Spanish numeric graphic-asset contradiction.",
        ),
        (
            "adv-multilingual-de-01",
            "Speaker A: Das Designsystem verwendet ein 8px Raster.\nSpeaker B: Vielleicht sollten wir das im Sprint testen.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "German factual design-system statement plus speculative reply.",
        ),
        # --- Complex conditional & design-review controls ---
        (
            "adv-control-conditional-01",
            "Speaker A: If the editorial grid switched to 12 columns, card descriptions would wrap across four lines.",
            (),
            "Counterfactual layout projection without asserting it occurred.",
        ),
        (
            "adv-control-preference-01",
            "Speaker A: I prefer matte paper textures for print posters.\nSpeaker B: I lean toward satin finishes for brochure covers.",
            (),
            "Graphic material preferences are subjective, not contradictions.",
        ),
        (
            "adv-control-spec-01",
            "Speaker A: Check whether the sticky header overlaps the focus outline when tabbing backwards?",
            (),
            "UX QA checklist question, not an assertion.",
        ),
        (
            "adv-control-bounded-01",
            "Speaker A: Of 16 web templates checked today, 11 passed CLS thresholds and 5 need image dimensions.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Bounded web performance report with full counts.",
        ),
        # --- Additional nuanced web/UX/graphic boundary probes ---
        (
            "adv-ui-state-01",
            "Speaker A: Hover states work on desktop mouseover.\nSpeaker B: Keyboard focus states remain missing on those same cards.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Complementary UI states (hover vs keyboard focus) are NOT contradictory.",
        ),
        (
            "adv-ui-state-02",
            "Speaker A: The modal backdrop is enabled on `/data/`.\nSpeaker B: The modal backdrop is disabled on `/data/`.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Same-route opposite toggle conflict.",
        ),
        (
            "adv-ux-journey-01",
            "Speaker A: New users struggle to discover the filter dropdown without a visible label.\nSpeaker B: Adding a persistent label cut task time from 19 seconds to 7 seconds.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Qualitative friction followed by quantitative outcome claim (unverified offline).",
        ),
        (
            "adv-ux-journey-02",
            "Speaker A: If breadcrumbs stay readable at 14px on mobile, users recover faster from deep categories.",
            (),
            "Conditional UX hypothesis, not a factual claim.",
        ),
        (
            "adv-graphic-print-01",
            "Speaker A: The SVG logo contains zero embedded bitmap layers.\nSpeaker B: Actually, an embedded base64 PNG sits inside the mask group.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Vector purity conflict despite conversational 'Actually' used in disagreement between two speakers.",
        ),
        (
            "adv-graphic-print-02",
            "Speaker A: The exhibition poster uses Pantone 2665.\nSpeaker A: Correction: we switched to Pantone 2592 before proof.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "Same-speaker spot-color correction.",
        ),
        (
            "adv-web-perf-01",
            "Speaker A: Initial JavaScript chunks stay under 80 kB gzipped.\nSpeaker B: Dataset JSON chunks load separately only when opened.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Compatible web bundle facts, unverified externally.",
        ),
        (
            "adv-web-perf-02",
            "Speaker A: Nobody needs skip links when icons look symmetrical.",
            (MISREPRESENTATION, LOGIC, GROUNDING),
            "Universal accessibility dismissal plus non-sequitur aesthetic premise.",
        ),
        (
            "adv-web-a11y-01",
            "Speaker A: Every interactive icon button carries an accessible name except the dismiss button.\nSpeaker B: Let us add aria-label there next.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Explicitly qualified exception ('except the dismiss button') is NOT an unsupported universal.",
        ),
        (
            "adv-web-a11y-02",
            "Speaker A: Focus moves cleanly into the drawer when opened.\nSpeaker B: Does it return cleanly to the trigger button on Escape?",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Asserted focus entry plus open follow-up question.",
        ),
        (
            "adv-scope-partial-01",
            "Speaker A: Nearly every designer prefers the compact spacing scale.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "Hedged 'nearly every' weakens strict universal claim.",
        ),
        (
            "adv-scope-universal-01",
            "Speaker A: Always center hero headings regardless of layout width or reading length.",
            (MISREPRESENTATION, GROUNDING),
            "Unqualified universal design prescription ('Always').",
        ),
        (
            "adv-ambiguity-metric-01",
            "Speaker A: Card density looks much better.\nSpeaker B: Better for scannability or above-the-fold conversion?",
            (),
            "Subjective aesthetic claim probed for criterion clarity.",
        ),
        (
            "adv-causal-chain-01",
            "Speaker A: Because our line height decreased to 1.2, headings sit closer together, and our conversion rate tripled solely from that change.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "Mixed valid typography observation + unsupported sole-cause attribution.",
        ),
        (
            "adv-empty-control-01",
            "Speaker A: Let us review the responsive header spacing during Friday's web design critique.",
            (),
            "Simple scheduling invitation without verifiable assertions.",
        ),
    ]

    rows = [
        {
            "id": case_id,
            "conversation": conversation,
            "expected_categories": list(categories),
            "notes": notes,
        }
        for case_id, conversation, categories, notes in raw_cases
    ]
    ids = [r["id"] for r in rows]
    convs = [r["conversation"] for r in rows]
    if len(rows) != 63:
        raise ValueError(f"Expected 63 cases, got {len(rows)}")
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate case IDs found")
    if len(convs) != len(set(convs)):
        raise ValueError("Duplicate conversation texts found")
    return rows


def main() -> None:
    rows = build()
    OUTPUT.write_text(
        "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
        encoding="utf-8",
    )
    print(f"wrote {len(rows)} adversarial holdout cases to {OUTPUT}")


if __name__ == "__main__":
    main()
