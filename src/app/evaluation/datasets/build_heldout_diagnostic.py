"""Build a 364-case synthetic diagnostic holdout from explicit scenario families."""

from __future__ import annotations

import json
from pathlib import Path


HERE = Path(__file__).parent
BASE = HERE / "heldout.jsonl"
OUTPUT = HERE / "heldout_diagnostic.jsonl"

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
    cases = [json.loads(line) for line in BASE.read_text(encoding="utf-8").splitlines() if line.strip()]

    def add(case_id: str, conversation: str, expected: tuple[str, ...], note: str) -> None:
        cases.append(
            {
                "id": f"diag-{case_id}",
                "conversation": conversation,
                "expected_categories": list(expected),
                "notes": note,
            }
        )

    # 52 individually testable design/UI/UX/web claims without external evidence.
    styles = [
        "amber", "cobalt", "coral", "denim", "emerald", "frosted", "graphite", "hazel",
        "indigo", "ivory", "matte", "minimal", "nordic", "opal", "pastel", "slate",
    ]
    artifacts = [
        "artboard deck", "button sheet", "color palette", "design token set", "editorial grid",
        "figma frame", "glyph pack", "header bar", "icon sprite", "landing hero",
        "modal template", "navbar rail", "poster proof", "spacing scale", "wireframe kit",
    ]
    values = [11, 14, 17, 19]
    claim_subjects = [(style, artifact) for style in styles for artifact in artifacts]
    for index, (style, artifact) in enumerate(claim_subjects[:52], start=1):
        value = values[(index - 1) % len(values)]
        add(
            f"unsupported-fact-{index:03}",
            f"Speaker A: The {style} {artifact} contains {value} labeled layers.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "A concrete, unsupported design factual assertion; absent independent evidence it remains unverified.",
        )

    # 40 negative controls: opinions, questions, hypotheticals, speculation, and metaphor.
    colors = ["blue", "green", "violet", "copper", "white", "black", "silver", "gold"]
    items = ["button", "card", "drawer", "flyer", "header", "icon", "mockup", "poster"]
    for index, (color, item) in enumerate(zip(colors, items, strict=True), start=1):
        add(f"opinion-control-{index:02}", f"Speaker A: I prefer the {color} {item}.", (), "A design preference is not a factual assertion.")
        add(f"question-control-{index:02}", f"Speaker A: Is the {color} {item} in the Figma library?", (), "A question is not an asserted fact.")
        add(
            f"hypothetical-control-{index:02}",
            f"Speaker A: If the {color} {item} were in the style guide, the page contrast would change.",
            (),
            "A conditional is not an assertion that the condition is true.",
        )
        add(
            f"speculation-control-{index:02}",
            f"Speaker A: Perhaps the {color} {item} is in the style guide.",
            (),
            "Explicit speculation is not presented as an established claim.",
        )
        metaphor = ["blanket", "ocean", "river", "wall", "storm"][index % 5]
        add(
            f"metaphor-control-{index:02}",
            f"Speaker A: The {color} {item} is a {metaphor} in this layout poem.",
            (),
            "Interpretable creative language should not be treated as a literal factual claim or nonsense.",
        )

    # 60 direct conflicts with evidence grounded in the conversation itself.
    conflict_objects = [f"layout module {index:02}" for index in range(1, 61)]
    for index, obj in enumerate(conflict_objects[:22], start=1):
        first, second = 20 + index, 60 + index
        add(
            f"direct-numeric-conflict-{index:02}",
            f"Speaker A: The {obj} weighs {first} kilobytes.\nSpeaker B: The {obj} weighs {second} kilobytes.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Two designers give incompatible file size values for the same web module; neither value is independently verified.",
        )
    for index, obj in enumerate(conflict_objects[22:40], start=1):
        add(
            f"direct-negation-conflict-{index:02}",
            f"Speaker A: The {obj} is responsive.\nSpeaker B: The {obj} is not responsive.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "A direct polarity conflict about the same web design proposition, supported by both transcript statements.",
        )
    opposite_pairs = [("open", "closed"), ("full", "empty"), ("on", "off"), ("present", "absent")]
    for index, obj in enumerate(conflict_objects[40:], start=1):
        left, right = opposite_pairs[(index - 1) % len(opposite_pairs)]
        add(
            f"direct-opposite-state-conflict-{index:02}",
            f"Speaker A: The {obj} is {left}.\nSpeaker B: The {obj} is {right}.",
            (CLAIM, CONTRADICTION, FACTUAL, GROUNDING),
            "Opposite descriptions conflict about the same UI component; the transcript is evidence of disagreement, not independent fact checking.",
        )

    # 41 explicit self corrections and 41 changes across distinct time periods.
    state_pairs = [("active", "inactive"), ("locked", "unlocked"), ("connected", "disconnected"), ("open", "closed"), ("full", "empty")]
    context_objects = [f"prototype panel {index:02}" for index in range(1, 42)]
    for index, obj in enumerate(context_objects, start=1):
        first, second = state_pairs[(index - 1) % len(state_pairs)]
        add(
            f"correction-context-{index:02}",
            f"Speaker A: The {obj} is {first}.\nSpeaker A: Correction: the {obj} is {second}.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "An explicit same speaker correction; preserve it as an unverified correction, not a contradiction.",
        )
    time_objects = [f"design preview {index:02}" for index in range(1, 42)]
    periods = [("yesterday", "today"), ("last week", "this week"), ("last year", "this year"), ("formerly", "currently"), ("in 2022", "in 2025")]
    for index, obj in enumerate(time_objects, start=1):
        first, second = state_pairs[(index - 1) % len(state_pairs)]
        earlier, later = periods[(index - 1) % len(periods)]
        add(
            f"time-change-context-{index:02}",
            f"Speaker A: The {obj} was {first} {earlier}.\nSpeaker B: The {obj} is {second} {later}.",
            (CLAIM, FACTUAL, CONTEXT, UNCERTAINTY),
            "The UI preview states refer to different explicit periods; this is a time change, not a same time contradiction.",
        )

    # 50 observable communication patterns, without attributing intent.
    groups = [f"UI screen group {index:02}" for index in range(1, 23)]
    for index, group in enumerate(groups, start=1):
        quality = ["complete", "approved", "ready", "accessible", "consistent"][index % 5]
        add(
            f"unsupported-universal-{index:02}",
            f"Speaker A: Every artboard in {group} is {quality}.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "An unsupported universal statement is an observable scope issue; the transcript does not establish intent or the universal claim.",
        )
    for index in range(1, 15):
        subject = f"usability batch {index:02}"
        add(
            f"selective-presentation-{index:02}",
            f"Speaker A: The UX summary for {subject} is selective because it includes only the successful tasks and left out the other ones.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "The speaker explicitly describes omission of other UX cases; label the observable selective presentation without inferring motive.",
        )
    for index in range(1, 15):
        subject = f"grid guideline {index:02}"
        add(
            f"goalpost-shift-{index:02}",
            f"Speaker A: Now {subject} has changed; that breakpoint does not count.",
            (CLAIM, FACTUAL, MISREPRESENTATION, UNCERTAINTY),
            "The wording signals a changed design criterion; flag the observable move without deciding whether it was justified.",
        )

    # 25 reasoning probes: invalid arguments and valid inference controls.
    dilemma_subjects = [f"web template {index:02}" for index in range(1, 6)]
    for index, subject in enumerate(dilemma_subjects, start=1):
        add(
            f"false-dilemma-{index:02}",
            f"Speaker A: Either {subject} is completely responsive or it is incomplete.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "The conclusion presents two design options as exhaustive without establishing that no alternatives exist.",
        )
    names = ["alpha", "bravo", "charlie", "delta", "echo"]
    for index, name in enumerate(names, start=1):
        event = f"single click test {name}"
        population = f"page family {name}"
        add(
            f"hasty-generalization-{index:02}",
            f"Speaker A: This one {event} proves every layout in {population} fails.",
            (LOGIC, MISREPRESENTATION, GROUNDING),
            "A single UX example is used to assert a universal conclusion; both findings should cite the transcript.",
        )
    for index in range(1, 6):
        first, second = f"scroll shift {index:02}", f"hero {index:02} update"
        add(
            f"post-hoc-cause-{index:02}",
            f"Speaker A: The {first} occurred after the {second}, therefore the {second} caused the {first}.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "Temporal sequence alone does not establish the asserted web layout causal link; the claim has no independent evidence.",
        )
    for index in range(1, 6):
        subject = f"typography rule {index:02}"
        add(
            f"circular-reasoning-{index:02}",
            f"Speaker A: The {subject} is balanced because the {subject} is balanced.",
            (CLAIM, FACTUAL, LOGIC, UNCERTAINTY),
            "The stated design reason repeats the conclusion instead of giving independent support.",
        )
    for index in range(1, 6):
        subject = f"component {index:02}"
        add(
            f"valid-inference-control-{index:02}",
            f"Speaker A: If {subject} is active, it shows a focus ring. {subject} is active. {subject} shows a focus ring.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "The stated UI conclusion follows from the conditional and premise; the underlying factual claims remain unverified offline.",
        )

    # 14 semantic absurdity probes; unlikely but coherent claims are covered elsewhere.
    causes = [
        "the uneven kerning", "a closed artboard", "the blue swatch", "the empty sidebar",
        "a two pixel delay", "a missing wireframe", "the flat poster header",
    ]
    for index in range(1, 8):
        cause = causes[index - 1]
        add(
            f"absurd-cause-{index:02}",
            f"Speaker A: Because {cause}, the sun will vanish from existence.",
            (CLAIM, FACTUAL, NONSENSE, SEMANTIC, UNCERTAINTY),
            "The stated cause is not a plausible mechanism for the asserted claim; absent external evidence the claim also remains unverified.",
        )
    categories = ["Monday", "Tuesday", "the color blue", "a melody", "Monday", "Tuesday", "the color"]
    for index in range(1, 8):
        category = categories[index - 1]
        add(
            f"category-error-{index:02}",
            f"Speaker A: The square root of {category} weighs exactly {index + 12} kilograms.",
            (CLAIM, FACTUAL, NONSENSE, SEMANTIC, UNCERTAINTY),
            "The wording applies mathematical and physical properties to incompatible categories.",
        )

    # 4 bounded factual claims and 4 additional no finding controls.
    for index in range(1, 5):
        add(
            f"bounded-count-control-{index:02}",
            f"Speaker A: The inspected artboard {index:02} contains {index + 2} labeled frames; the review covers this artboard only.",
            (CLAIM, FACTUAL, UNCERTAINTY),
            "A bounded, explicitly scoped graphic design claim is not an unsupported universal statement.",
        )
    for index in range(1, 3):
        add(
            f"neutral-opinion-control-{index:02}",
            f"Speaker A: I like the poster typography {index:02}.",
            (),
            "A subjective graphic design preference is not a factual review finding.",
        )
    for index in range(1, 3):
        add(
            f"neutral-question-control-{index:02}",
            f"Speaker A: Did the vector mockup {index:02} arrive before noon?",
            (),
            "A question does not assert that the mockup arrived.",
        )

    ids = [str(case["id"]) for case in cases]
    conversations = [str(case["conversation"]) for case in cases]
    if len(cases) != 364:
        raise ValueError(f"Expected 364 cases, found {len(cases)}")
    if len(ids) != len(set(ids)):
        raise ValueError("Case ids are not unique")
    if len(conversations) != len(set(conversations)):
        duplicates = sorted({text for text in conversations if conversations.count(text) > 1})
        raise ValueError(f"Conversation texts are not unique: {duplicates}")
    return cases


def main() -> None:
    cases = build()
    OUTPUT.write_text(
        "".join(json.dumps(case, ensure_ascii=False) + "\n" for case in cases),
        encoding="utf-8",
    )
    print(f"wrote {len(cases)} unique cases to {OUTPUT}")


if __name__ == "__main__":
    main()
