"""Build 379 clean work log conversations about graphic design, ui, ux, and web design."""

from __future__ import annotations

import json
import random
from pathlib import Path


HERE = Path(__file__).parent
OUTPUT = HERE / "work_logs.jsonl"

COUNT = 379

TOPICS = {
    "graphic design": [
        "poster hierarchy",
        "vector emblem",
        "print bleed margins",
        "editorial spread",
        "packaging dieline",
        "swatch palette",
        "svg icon set",
        "display typography",
    ],
    "ui": [
        "button radius",
        "icon alignment",
        "color palette",
        "modal header",
        "card spacing",
        "tooltip style",
        "sidebar states",
        "typography scale",
    ],
    "ux": [
        "onboarding flow",
        "filter discovery",
        "empty state copy",
        "keyboard shortcuts",
        "error recovery",
        "search feedback",
        "tab switching",
        "navigation hierarchy",
    ],
    "web design": [
        "hero layout",
        "landing grid",
        "responsive breakpoints",
        "footer structure",
        "page transitions",
        "visual rhythm",
        "sticky topbar",
        "typeface pairing",
    ],
}

DAYS = ["today", "tomorrow", "Monday", "Wednesday", "Friday", "next sprint"]
TIMES = ["9:30", "10:30", "11:15", "2pm", "3:30pm", "5pm"]
ROLES = ["designer", "strategist", "reviewer", "lead"]

OPENERS = [
    "hi, about the {item} update {day} at {time}, are we ready to review?",
    "quick check, are we still reviewing {item} {day} at {time}?",
    "checking in, just noting {item} changes for {day} at {time}.",
    "hey, wanted to confirm the {item} handoff {day} around {time}.",
    "morning, is {item} on track for the walkthrough {day} at {time}?",
    "sorry to ping, does {item} review {day} at {time} still work?",
]

FOLLOW_UPS = [
    "yes, the updated layout draft looks solid.",
    "sounds good, I will pull the latest revision before the call.",
    "could we push the design walkthrough by 15 minutes?",
    "let me check the staging preview and confirm shortly.",
    "I updated the spacing tokens and checked desktop contrast.",
    "I inspected the mobile header alignment across narrow viewports.",
    "the screenshot is attached in the thread for side comparison.",
    "see attached Figma frame for the updated web design layout.",
    "also, did you see the link to the UX flow notes?",
    "I sent the graphic design export specs yesterday afternoon.",
    "maybe we should increase line height slightly in card descriptions.",
    "probably ready by noon once the hero visual export finishes.",
    "I think the interactive prototype link is open right now.",
    "actually, I meant 3pm rather than 2pm for the graphic design review.",
    "sorry, I misread the grid column width from the earlier note.",
    "Correction: the tablet breakpoint starts at 640px rather than 768px.",
    "the component library link is on and serving the newest icons.",
    "wait, the Figma review link is open right now.",
    "actually the staging preview link is closed until 4pm updates finish.",
    "let us check if the soft violet backdrop feels balanced on white.",
    "the display headline and UI icon weight look cohesive across mobile.",
    "no worries if not, we can move the review to tomorrow morning.",
    "got it, thanks for confirming the visual direction.",
    "works for me, see you in the design sync.",
    "perfect, thank you for updating the layout brief.",
]


def build_conversation(rng: random.Random, topic: str) -> tuple[str, str]:
    item = rng.choice(TOPICS[topic])
    day = rng.choice(DAYS)
    time = rng.choice(TIMES)
    role = rng.choice(ROLES)

    speaker_count = rng.choice([2, 2, 3, 3, 4])
    reply_count = rng.randint(3, 9)

    lines = [f"user1: {rng.choice(OPENERS).format(item=item, day=day, time=time)}"]
    used_replies: set[str] = set()
    for idx in range(1, reply_count):
        speaker = f"user{(idx % speaker_count) + 1}"
        choices = [text for text in FOLLOW_UPS if text not in used_replies]
        if not choices:
            choices = FOLLOW_UPS
        reply = rng.choice(choices)
        used_replies.add(reply)
        lines.append(f"{speaker}: {reply}")

    return "\n".join(lines), role


def main() -> None:
    rng = random.Random(20260379)
    topic_names = list(TOPICS)
    seen: set[str] = set()
    rows: list[dict[str, object]] = []

    while len(rows) < COUNT:
        topic = topic_names[len(rows) % len(topic_names)]
        conversation, role = build_conversation(rng, topic)
        if conversation in seen:
            continue
        seen.add(conversation)
        idx = len(rows) + 1
        rows.append(
            {
                "id": f"worklog-{idx:04}",
                "conversation": conversation,
                "expected_categories": [],
                "notes": f"Work log example (unlabeled). focus={role}; topic={topic}.",
            }
        )

    for row in rows:
        text = f"{row['conversation']}\n{row['notes']}"
        for ch in ("-", "—", "–"):
            if ch in text:
                raise ValueError(f"Unexpected dash {ch!r} in {row['id']}")
        if "human" in text.lower() or "human" in str(row["id"]).lower():
            raise ValueError(f"Unexpected word 'human' in {row['id']}")

    OUTPUT.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")
    print(f"wrote {len(rows)} clean unique work log conversations to {OUTPUT}")


if __name__ == "__main__":
    main()
