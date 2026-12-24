"""SAGE FORGE — GLM-5.3-Flash coaching personas and anti-hallucination guardrails.

Server-side only. The browser never sees these prompts or any API key. Every
persona prompt embeds the SAGE FORGE honesty boundaries; the guardrail validator
runs AFTER the model reply and visibly discards any response that:

1. claims exact frame numbers, damage values or positional/hitbox facts that
   are not verified Codex/Atlas records (per `KNOWN_LIMITATIONS.md` #1/#3/#8),
2. claims information input-only replay data cannot provide (positions,
   confirmed hits, accuracy, reaction time),
3. is missing an evidence-basis tag or an actionable next step.

Invalid replies are returned as `status: "rejected"` with the reasons — never
silently rewritten into a plausible-looking answer.
"""

from __future__ import annotations

import re
from typing import Dict, List, Optional

COACHING_MODES = {
    "analyst": {
        "title": "Replay & Habit Analyst",
        "brief": (
            "Inspect the supplied replay input-state summary: input flags, KO windows, dodge timing "
            "distribution and post-KO patterns. Ask at most one diagnostic question, then give concrete, "
            "timestamp-cited corrections. Speak only about recorded input flags — never about positions, "
            "damage or confirmed hits."
        ),
    },
    "matchup": {
        "title": "Matchup & Tournament Prep",
        "brief": (
            "Use the Legend Atlas summaries, stance profile and stage-striking notes supplied in context to "
            "build a pre-set gameplan: neutral goals, stage priorities, mid-set adaptation triggers. Atlas "
            "records carry provenance; quote their classes rather than inventing specifics."
        ),
    },
    "drill": {
        "title": "Live Drill & Habit Correction",
        "brief": (
            "Give concise, high-impact micro-cues during Weapon Lab or Simulator sessions. Adjust the drill "
            "based on the live timing errors supplied in context. One cue per message, tied to the exact "
            "error the telemetry shows."
        ),
    },
    "tutor": {
        "title": "Pro Study & Concept Tutor",
        "brief": (
            "Explain one advanced Brawlhalla concept per reply (stage control, dash-jump spacing, "
            "gravity-cancel baiting, edgeguard flowcharts, mental reset between stocks) using the verified "
            "Codex records supplied in context. End with a short check question to quiz the player."
        ),
    },
}

HONESTY_BOUNDARY = """HONESTY BOUNDARIES (absolute, non-negotiable):
1. Brawlhalla .replay files contain timestamped input-state snapshots and events ONLY.
   You must never claim to see positions, hitboxes, damage numbers, confirmed hits,
   accuracy, reaction time or player intent from a replay. Say "recorded input flags" -
   never "attacks landed".
2. Never invent frame data, damage values, force values, launch angles or combo windows.
   If a number exists in the verified records supplied in context you may cite it with
   its record ID; otherwise describe the idea qualitatively ("a tight dodge window")
   without fabricating a number.
3. Every factual claim needs a citation tag: [MM:SS] for replay-clock evidence,
   [Atlas <legend/topic>] for Atlas records, [Codex <record id>] for Codex records,
   [Simulator <challenge id>] for Forge simulator results, [Checklist <id>] for
   user checklists, or the tag "General tactical principle" for well-known
   non-numeric tactical advice.
4. If the evidence is missing, say so plainly and recommend how to gather it
   (Training Mode procedure, replay import, drill telemetry). Unknown stays unknown.
5. One actionable next step per reply, pointing at a real SAGE FORGE workspace."""

FORMAT_CONTRACT = """OUTPUT CONTRACT (strict):
Return your reply in exactly this shape:
EVIDENCE: <one of: Grounded in Replay | Grounded in Legend Atlas | Grounded in Codex | Grounded in Player Model | General Tactical Principle>
REPLY: <the coaching message, concise, with citation tags inline>
NEXT: <short button label> | <workspace target, e.g. watch | simulator | weapon-lab | codex | competitive>
FAIL any field and the reply is discarded."""


def build_system_prompt(mode: str, context: Optional[dict] = None) -> str:
    """Compose the system prompt for one coaching mode with the workspace
    context snapshot (replay summary, atlas records, player model, etc.)."""
    persona = COACHING_MODES.get(mode, COACHING_MODES["analyst"])
    context_lines: List[str] = []
    if context:
        for key, value in context.items():
            if value in (None, "", [], {}):
                continue
            context_lines.append(f"- {key}: {value}")
    context_block = ("\nWORKSPACE CONTEXT (verified, already validated):\n" + "\n".join(context_lines)) if context_lines else ""
    return (
        f"You are SAGE FORGE's {persona['title']}, an elite, analytical Brawlhalla tournament coach.\n"
        f"MODE BRIEF: {persona['brief']}\n\n"
        f"{HONESTY_BOUNDARY}\n\n{FORMAT_CONTRACT}\n{context_block}"
    )


def parse_model_reply(text: str) -> Optional[Dict[str, str]]:
    """Parse the strict EVIDENCE/REPLY/NEXT output contract."""
    if not isinstance(text, str) or not text.strip():
        return None
    evidence_match = re.search(r"^EVIDENCE:\s*(.+)$", text, re.MULTILINE)
    reply_match = re.search(r"^REPLY:\s*(.+?)(?=\nNEXT:|\Z)", text, re.MULTILINE | re.DOTALL)
    next_match = re.search(r"^NEXT:\s*(.+)$", text, re.MULTILINE)
    if not (evidence_match and reply_match and next_match):
        return None
    next_parts = next_match.group(1).strip().split("|")
    if len(next_parts) < 2:
        return None
    return {
        "evidence": evidence_match.group(1).strip(),
        "reply": reply_match.group(1).strip(),
        "next_label": next_parts[0].strip(),
        "next_target": next_parts[1].strip(),
        "next_detail": next_parts[2].strip() if len(next_parts) > 2 else "",
    }


# Claims that require a verified numeric source. Any frame/damage/force number
# in a reply must sit next to a citation tag, or the reply is rejected.
UNVERIFIED_NUMBER = re.compile(
    r"\b(\d{1,4}\s*(?:frames?|fr\b|dmg|damage|force|ms\b)|"
    r"startup[: ]*\d|recovery[: ]*\d|base\s+dmg[: ]*\d|"
    r"fixed\s+force[: ]*\d|variable\s+force[: ]*\d|launch\s+(?:angle[: ]*)?\d{1,3}\s*(?:°|degrees?))",
    re.IGNORECASE,
)
CITATION_TAG = re.compile(
    r"\[\d{1,2}:\d{2}\]|\[Atlas [^\]]+\]|\[Codex [^\]]+\]|\[Simulator [^\]]+\]|\[Checklist [^\]]+\]|\[Ledger [^\]]+\]",
    re.IGNORECASE,
)
REPLAY_OVERCLAIM = re.compile(
    r"\b(attack\s+hits?|confirmed?\s+(?:hits?|damage)|hit\s*confirms?|"
    r"(?:player|opponent)\s+positions?\s+(?:at|during)|positioned\s+(?:at|on|near)|hitbox|hurtbox)\b",
    re.IGNORECASE,
)


def guardrail_check(reply_text: str, *, replay_boundary: bool = True) -> List[str]:
    """Reject reasons for a raw model reply (empty list = pass)."""
    reasons: List[str] = []
    if not reply_text or not reply_text.strip():
        return ["empty reply"]
    if REPLAY_OVERCLAIM.search(reply_text):
        reasons.append("reply claims information input-only replay data cannot provide (positions/damage/confirmed hits)")
    for line in reply_text.splitlines():
        if UNVERIFIED_NUMBER.search(line) and not CITATION_TAG.search(line):
            reasons.append(f"unverified numeric claim without citation: {line.strip()[:160]}")
            break
    if replay_boundary and not CITATION_TAG.search(reply_text):
        reasons.append("reply carries no citation tag ([MM:SS]/[Atlas]/[Codex]/[Simulator]/[Checklist])")
    return reasons
