"""SAGE FORGE — habit fingerprinting from recorded input-state timelines.

Input-only honesty: every metric here is computed from timestamped input
flags (dodge, jump, attack, movement, neutral) and recorded KO timestamps.
Nothing in this module infers positions, hitboxes, damage, confirmed hits,
accuracy or reaction times. Each metric carries its calculation method so
the UI can print exactly where a number came from.

This is the Python twin of `src/input-fingerprint.js` (Node) — the two must
agree on metric definitions; the JS engine stays canonical for the app UI,
this module powers the sidecar auditor agent.
"""

from __future__ import annotations

import math
from collections import Counter
from typing import Dict, List, Optional

from ..replay_reader import decode_input_state

DODGE_WINDOWS_MS = 2_000  # a dodge "habit window" for succession grouping
POST_KO_WINDOW_MS = 4_000  # post-KO panic-input window


def _entropy(counts: Counter) -> Optional[float]:
    total = sum(counts.values())
    if total <= 0:
        return None
    entropy = 0.0
    for count in counts.values():
        p = count / total
        entropy -= p * math.log2(p)
    return round(entropy, 4)


def _dodge_burst_groups(records: List[dict], window_ms: int = DODGE_WINDOWS_MS) -> List[List[dict]]:
    """Group dodge activations into time-window bursts (successive dodges)."""
    groups: List[List[dict]] = []
    current: List[dict] = []
    for record in records:  # expects timestamp-sorted records
        if not record["decoded"]["dodgeDash"]:
            continue
        if current and record["timestampMs"] - current[-1]["timestampMs"] <= window_ms:
            current.append(record)
        else:
            if current:
                groups.append(current)
            current = [record]
    if current:
        groups.append(current)
    return groups


def _movement_balance(records: List[dict]) -> Dict[str, int]:
    left = sum(1 for r in records if r["decoded"]["moveLeft"] and not r["decoded"]["moveRight"])
    right = sum(1 for r in records if r["decoded"]["moveRight"] and not r["decoded"]["moveLeft"])
    return {"moveLeft": left, "moveRight": right}


def _panic_score(post_ko_records: List[dict]) -> Optional[float]:
    """Inputs-per-second in the POST_KO_WINDOW_MS window after a recorded KO.
    A high burst of inputs right after death is a recorded-input observation,
    not a claim about what happened in the game."""
    if not post_ko_records:
        return None
    span = max(r["timestampMs"] for r in post_ko_records) - min(r["timestampMs"] for r in post_ko_records)
    seconds = max(span / 1000, 0.25)
    return round(len(post_ko_records) / seconds, 3)


def compute_habit_fingerprint(replay: dict, entity_id: int, now_iso: str) -> dict:
    """Build forge.habit-fingerprint.v1 metrics for one participant.

    `replay` must be a forge.replay.v3 dict as produced by replay_reader /
    src/replay-binary.js. All outputs are labelled with their method.
    """
    inputs = replay.get("inputs") or {}
    key = str(entity_id)
    records_raw = inputs.get(key) or []
    records = [
        {"timestampMs": r["timestampMs"], "inputState": r["inputState"], "decoded": decode_input_state(r["inputState"])}
        for r in records_raw
    ]
    total = len(records)
    metrics: List[dict] = []

    def add(metric_id: str, metric: str, value, method: str, interpret: str) -> None:
        metrics.append({
            "id": metric_id,
            "metric": metric,
            "value": value,
            "method": method,
            "interpretation": interpret,
        })

    if total == 0:
        return {
            "schema": "forge.habit-fingerprint.v1",
            "entityId": entity_id,
            "generatedAt": now_iso,
            "sampleCount": 0,
            "observations": [],
            "boundary": "No recorded input samples exist for this participant; nothing is inferred.",
        }

    dodges = [r for r in records if r["decoded"]["dodgeDash"]]
    jumps = [r for r in records if r["decoded"]["jump"]]
    lights = [r for r in records if r["decoded"]["lightAttack"]]
    heavies = [r for r in records if r["decoded"]["heavyAttack"]]
    neutrals = [r for r in records if r["inputState"] == 0]

    duration_ms = replay.get("metadata", {}).get("lengthMs")
    minutes = (duration_ms / 60_000) if duration_ms else max((records[-1]["timestampMs"] - records[0]["timestampMs"]) / 60_000, 0.01)

    # 1. Dodge tempo + dodge burst distribution.
    bursts = _dodge_burst_groups(records)
    burst_sizes = Counter(len(group) for group in bursts)
    dodge_per_min = round(len(dodges) / minutes, 3) if minutes > 0 else None
    add(
        "fp-dodge-tempo",
        "Dodge activations per minute",
        dodge_per_min,
        f"count of dodgeDash flag activations / match minutes ({len(dodges)} activations)",
        "Dodge tempo describes how often the dodge input fires; it says nothing about whether dodges succeeded.",
    )
    if burst_sizes:
        largest = max(burst_sizes)
        add(
            "fp-dodge-bursts",
            "Largest dodge burst within a 2.0 s window",
            largest,
            "grouping consecutive dodge activations within 2000 ms and taking the maximum group size",
            "Successive dodges inside one short window read as panic-dodge habits in the recorded inputs.",
        )

    # 2. Movement balance (left vs right hold ratio).
    balance = _movement_balance(records)
    moves = balance["moveLeft"] + balance["moveRight"]
    left_share = round(balance["moveLeft"] / moves, 4) if moves else None
    add(
        "fp-move-balance",
        "Left-movement share of directional holds",
        left_share,
        f"moveLeft holds / (moveLeft + moveRight holds) = {balance['moveLeft']}/{moves}",
        "A strong left/right imbalance is a recorded directional habit; it is not a positional statement.",
    )

    # 3. Attack-type distribution (light vs heavy presses).
    attacks = len(lights) + len(heavies)
    heavy_share = round(len(heavies) / attacks, 4) if attacks else None
    add(
        "fp-attack-mix",
        "Heavy-attack share of attack inputs",
        heavy_share,
        f"heavyAttack presses / (lightAttack + heavyAttack presses) = {len(heavies)}/{attacks}",
        "Attack mix is a recorded input habit; nothing here claims any attack connected.",
    )

    # 4. Jump tempo.
    add(
        "fp-jump-tempo",
        "Jump activations per minute",
        round(len(jumps) / minutes, 3) if minutes > 0 else None,
        f"count of jump flag activations / match minutes ({len(jumps)} activations)",
        "Jump tempo supports aerial-habit discussions; position (on/off stage) is not in the data.",
    )

    # 5. Neutral share.
    add(
        "fp-neutral-share",
        "Neutral (no-input) sample share",
        round(len(neutrals) / total, 4),
        f"samples with inputState == 0 / total samples = {len(neutrals)}/{total}",
        "Neutral share is a pacing observation about the recorded input stream.",
    )

    # 6. Dodge direction variety: the 14-bit state cannot encode dodge
    # direction, so the honest substitute is dodge succession structure,
    # reported above, plus dodge pause variance between activations.
    pauses = [
        (records[i]["timestampMs"] - records[i - 1]["timestampMs"])
        for i in range(1, len(records))
        if records[i]["decoded"]["dodgeDash"] and records[i - 1]["decoded"]["dodgeDash"]
    ]
    if pauses:
        mean_pause = sum(pauses) / len(pauses)
        variance = sum((p - mean_pause) ** 2 for p in pauses) / len(pauses)
        add(
            "fp-dodge-pause-variance",
            "Variance of gaps between consecutive dodge activations (ms^2)",
            round(variance, 1),
            "population variance of inter-dodge gaps across consecutive dodge activations",
            "Low gap variance suggests metronomic dodge timing; high variance suggests varied timing. Timing only — never outcomes.",
        )

    # 7. Post-KO input spikes (per recorded KO of this entity).
    own_deaths = [d["timestampMs"] for d in replay.get("deaths", []) if d.get("entityId") == entity_id]
    panic_scores = []
    for ko_ms in own_deaths:
        window = [r for r in records if ko_ms < r["timestampMs"] <= ko_ms + POST_KO_WINDOW_MS]
        score = _panic_score(window)
        if score is not None:
            panic_scores.append({"koMs": ko_ms, "inputsPerSecond": score, "samples": len(window)})
    if panic_scores:
        worst = max(panic_scores, key=lambda item: item["inputsPerSecond"])
        add(
            "fp-post-ko-panic",
            "Highest post-KO input rate within 4 s of a recorded KO",
            worst["inputsPerSecond"],
            f"inputs/second across the 4000 ms window after the KO at {worst['koMs']} ms ({worst['samples']} samples)",
            "Post-KO input bursts describe button behaviour after death, not anything that happened in-game.",
        )

    # 8. Dodge-direction entropy substitute: dodge→first-following-input variety.
    follow_ups = Counter()
    for index, record in enumerate(records):
        if not record["decoded"]["dodgeDash"]:
            continue
        for follower in records[index + 1:]:
            if follower["timestampMs"] - record["timestampMs"] > 1_500:
                follow_ups["none"] += 1
                break
            for flag in ("lightAttack", "heavyAttack", "jump", "dodgeDash"):
                if follower["decoded"][flag]:
                    follow_ups[flag] += 1
                    break
            else:
                continue
            break
    entropy = _entropy(follow_ups)
    if entropy is not None:
        add(
            "fp-post-dodge-variety",
            "Shannon entropy of the first follow-up input after a dodge",
            entropy,
            "entropy over the next distinct input flag within 1500 ms after each dodge activation",
            "Variety of what follows a dodge is a recorded-input habit; it is not a dodge-direction claim (direction is not in the data).",
        )

    return {
        "schema": "forge.habit-fingerprint.v1",
        "entityId": entity_id,
        "generatedAt": now_iso,
        "sampleCount": total,
        "observations": metrics,
        "boundary": (
            "Every metric above is computed from recorded input-state flags and KO timestamps only. "
            "The replay contains no positions, hitboxes, damage or confirmed hits; none is inferred here."
        ),
    }
