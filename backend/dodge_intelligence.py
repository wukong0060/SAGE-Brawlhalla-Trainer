"""SAGE FORGE v15.0.0 — Dodge Intelligence server-side tooling.

Node-twin contract (mirrors src/dodge-intelligence.js semantics — the metric
definitions, decay model and honesty boundaries agree between the app engine
and this Python sidecar, the same twin pattern as analytics/fingerprint.py):

- ``validate_dodge_dataset`` — labelled gameplay datasets for the Dodge
  Recognition Engine: vocabulary, timestamps, duplicates, ordering, and an
  honest coverage report (what the dataset does NOT cover).
- ``score_detector`` — measured precision/recall of recognition output vs
  labels (greedy nearest-timestamp matching, same as evaluateAgainstLabels).
- ``recency_profile`` — recency-weighted direction shares (exponential
  half-life decay; history is never discarded).
- ``suggest_calibration_adjustments`` — the Training Room calibration tuner:
  compares OBSERVED medians from recorded sessions against the Forge
  calibration gates (DIFFICULTY_PROFILES reactionDelay ranges, aggression,
  spot-dodge frames) and names the exact gate + parameter that feels off,
  with a proposed value. Proposals only — nothing auto-applies.

Honesty boundaries (identical to the app layer):
- small samples are labelled, never promoted;
- no fabricated statistics — every number is computed from the supplied
  rows and carries its sample count;
- calibration proposals are clearly proposals, tied to measured data.
"""

from __future__ import annotations

import math
from typing import Any, Optional

DODGE_INTELLIGENCE_SCHEMA = "forge.dodge-intelligence.v1"
DODGE_DATASET_SCHEMA = "forge.dodge-dataset.v1"

DODGE_CLASSIFICATIONS = frozenset({
    "spot-dodge",
    "directional-air-dodge",
    "grounded-directional-dodge",
    "dodge-toward-opponent",
    "dodge-away-from-opponent",
    "dodge-up",
    "dodge-down",
    "dodge-diagonal",
    "chase-dodge",
    "none",
    "unknown",
})

# The six Training Room calibration gates (src/training-room.js
# DIFFICULTY_PROFILES — Forge calibrations, never extracted game data).
CALIBRATION_GATES = frozenset({"pushover", "easy", "medium", "hard", "extreme", "chosen"})

DEFAULT_HALF_LIFE_MS = 180_000
DEFAULT_MIN_SAMPLES = 5
DEFAULT_TOLERANCE_MS = 150

# Calibration bands the tuner compares observed data against (mirrors
# TRAINING_ROOM_TUNING + DIFFICULTY_PROFILES; keep in sync with the app).
DEFAULT_TUNING = {
    "gates": {
        "pushover": {"reactionDelay": [26, 40], "aggression": 0.10},
        "easy": {"reactionDelay": [20, 32], "aggression": 0.25},
        "medium": {"reactionDelay": [15, 26], "aggression": 0.45},
        "hard": {"reactionDelay": [11, 20], "aggression": 0.65},
        "extreme": {"reactionDelay": [8, 15], "aggression": 0.82},
        "chosen": {"reactionDelay": [6, 12], "aggression": 0.95},
    },
    "spotDodgeFrames": 13,
    "note": "Forge simulator calibrations — not extracted game data.",
}


def _finite_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def validate_dodge_dataset(dataset: dict) -> dict:
    """Validate a labelled dodge dataset and report its honest coverage."""
    if not isinstance(dataset, dict):
        return {"ok": False, "errors": ["dataset must be an object"], "labels": 0}
    errors: list[str] = []
    labels = dataset.get("labels")
    if not isinstance(labels, list) or not labels:
        return {"ok": False, "errors": ["labels must be a non-empty array"], "labels": 0}
    seen_ids: set[str] = set()
    previous_ts: Optional[int] = None
    counts: dict[str, int] = {}
    for index, label in enumerate(labels):
        if not isinstance(label, dict):
            errors.append(f"label[{index}] must be an object")
            continue
        timestamp = label.get("timestampMs")
        if not _finite_int(timestamp):
            errors.append(f"label[{index}].timestampMs must be a non-negative integer")
            continue
        classification = label.get("classification")
        if classification not in DODGE_CLASSIFICATIONS:
            errors.append(f"label[{index}].classification '{classification}' is outside the recognition vocabulary")
            continue
        event_id = label.get("eventId")
        if isinstance(event_id, str) and event_id:
            if event_id in seen_ids:
                errors.append(f"label[{index}] duplicates eventId '{event_id}'")
            seen_ids.add(event_id)
        if previous_ts is not None and timestamp < previous_ts:
            errors.append(f"label[{index}] goes back in time (labels must be ordered)")
        previous_ts = timestamp
        counts[classification] = counts.get(classification, 0) + 1
    missing = sorted(DODGE_CLASSIFICATIONS - set(counts) - {"none", "unknown"})
    ambiguous = counts.get("unknown", 0) + counts.get("none", 0)
    return {
        "ok": len(errors) == 0,
        "errors": errors[:40],
        "labels": len(labels),
        "counts": counts,
        "coverage": {
            "classificationsMissing": missing,
            "ambiguousOrNoneRows": ambiguous,
            "note": "A dataset without ambiguous rows cannot measure unknown-event handling; without 'none' rows it cannot measure false-positive rate on quiet footage.",
        },
    }


def score_detector(events: list, labels: list, tolerance_ms: int = DEFAULT_TOLERANCE_MS) -> dict:
    """Measured detector performance vs labels (Node-twin of evaluateAgainstLabels)."""
    if not isinstance(events, list) or not isinstance(labels, list):
        return {"error": "events and labels must be arrays"}
    if not _finite_int(tolerance_ms) or tolerance_ms <= 0 or tolerance_ms > 2000:
        return {"error": "tolerance_ms must be 1-2000"}
    matched = set()
    true_positives = 0
    false_positives = 0
    direction_agree = 0
    direction_scored = 0
    for event in events:
        if not isinstance(event, dict):
            false_positives += 1
            continue
        if event.get("classification") == "none":
            continue
        best: Optional[tuple[int, dict]] = None
        for index, label in enumerate(labels):
            if index in matched or not isinstance(label, dict):
                continue
            delta = abs(label.get("timestampMs", -10**9) - event.get("timestampMs", 10**9))
            if delta <= tolerance_ms and (best is None or delta < best[0]):
                best = (delta, label)
                best_index = index
        if best is None:
            false_positives += 1
            continue
        matched.add(best_index)
        true_positives += 1
        expected = best[1].get("classification")
        if expected:
            direction_scored += 1
            if expected == event.get("classification"):
                direction_agree += 1
    false_negatives = len(labels) - len(matched)
    precision = true_positives / (true_positives + false_positives) if (true_positives + false_positives) else None
    recall = true_positives / len(labels) if labels else None
    return {
        "truePositives": true_positives,
        "falsePositives": false_positives,
        "falseNegatives": false_negatives,
        "precision": round(precision, 4) if precision is not None else None,
        "recall": round(recall, 4) if recall is not None else None,
        "directionAccuracy": round(direction_agree / direction_scored, 4) if direction_scored else None,
        "directionScored": direction_scored,
        "toleranceMs": tolerance_ms,
        "basisNote": "Measured on the supplied labelled set only; never generalised into a full-recognition claim.",
    }


def recency_weight(event: dict, now_ms: int, half_life_ms: int) -> float:
    age = max(0, now_ms - int(event.get("timestampMs", 0)))
    return math.pow(0.5, age / max(1, half_life_ms))


def recency_profile(events: list, now_ms: int, half_life_ms: int = DEFAULT_HALF_LIFE_MS, min_samples: int = DEFAULT_MIN_SAMPLES) -> dict:
    """Recency-weighted dodge shares (Node-twin of the profile service)."""
    if not _finite_int(now_ms):
        return {"error": "now_ms must be a non-negative integer"}
    if not _finite_int(half_life_ms) or half_life_ms < 1000:
        return {"error": "half_life_ms must be >= 1000"}
    rows = [event for event in events if isinstance(event, dict) and _finite_int(event.get("timestampMs")) and event.get("classification") not in (None, "none")]
    rejected = [event for event in rows if event.get("verificationState") == "rejected"]
    active = [event for event in rows if event.get("verificationState") != "rejected"]
    shares: dict[str, dict[str, float]] = {}
    weight_sum = 0.0
    for event in active:
        weight = recency_weight(event, now_ms, half_life_ms)
        weight_sum += weight
        key = str(event.get("classification"))
        entry = shares.setdefault(key, {"weight": 0.0, "rawCount": 0})
        entry["weight"] += weight
        entry["rawCount"] += 1
    for entry in shares.values():
        entry["share"] = round(entry["weight"] / weight_sum, 3) if weight_sum > 0 else 0
        entry["weighted"] = round(entry["weight"], 3)
        del entry["weight"]
    top = max(shares.items(), key=lambda pair: pair[1]["weighted"]) if shares else None
    reliable = len(active) >= min_samples
    return {
        "schema": "forge.opponent-profile-summary.v1",
        "sampleCount": len(active),
        "correctionsExcluded": len(rejected),
        "effectiveSampleSize": round(weight_sum, 2),
        "reliability": "evidence-backed" if reliable else "small-sample",
        "directionShares": shares,
        "topDirection": top[0] if top else None,
        "confidence": "moderate" if reliable and top and top[1]["share"] >= 0.5 else "low",
        "halfLifeMs": half_life_ms,
        "methodNote": "recency-weighted shares (exponential decay, no history discarded); rejected corrections excluded; small samples are labelled, never promoted",
    }


def _median(values: list[float]) -> Optional[float]:
    if not values:
        return None
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def suggest_calibration_adjustments(observed: dict, tuning: Optional[dict] = None) -> dict:
    """Name the exact calibration gate + parameter that feels off, with a proposal.

    ``observed`` shape (all optional per gate, measured from recorded sessions):
    ``{"medium": {"medianReactionDelayMs": 29, "sampleCount": 18,
                  "aggressionObserved": 0.5, "sampleCountAggression": 12}, ...}``
    Only gates WITH observed data produce rows — absence is reported, never filled.
    """
    tuning_map = tuning if isinstance(tuning, dict) and tuning.get("gates") else DEFAULT_TUNING
    if not isinstance(observed, dict):
        return {"error": "observed must be an object keyed by gate id"}
    rows: list[dict] = []
    for gate in sorted(CALIBRATION_GATES):
        data = observed.get(gate)
        reference = tuning_map["gates"].get(gate, {})
        if not isinstance(data, dict) or not data:
            rows.append({"gate": gate, "status": "no-data", "note": "no observed data supplied — nothing tuned by guesswork"})
            continue
        median_delay = data.get("medianReactionDelayMs")
        sample_count = data.get("sampleCount", 0)
        if _finite_int(median_delay) and isinstance(sample_count, int) and sample_count > 0:
            band = reference.get("reactionDelay", [0, 0])
            low, high = float(band[0]), float(band[1])
            if median_delay < low or median_delay > high:
                spread = max(2.0, (high - low) / 2)
                proposal_low = max(1, round(median_delay - spread))
                proposal_high = max(proposal_low + 2, round(median_delay + spread))
                rows.append({
                    "gate": gate,
                    "parameter": "reactionDelay",
                    "status": "off-band",
                    "current": band,
                    "observedMedianMs": median_delay,
                    "sampleCount": sample_count,
                    "proposal": [proposal_low, proposal_high],
                    "reason": f"observed median {median_delay} ms sits outside the calibrated band {low:g}-{high:g} ms across {sample_count} sample(s) — this is the gate that feels off",
                })
            else:
                rows.append({
                    "gate": gate,
                    "parameter": "reactionDelay",
                    "status": "in-band",
                    "current": band,
                    "observedMedianMs": median_delay,
                    "sampleCount": sample_count,
                    "note": f"observed median sits inside the calibrated band — no change proposed from {sample_count} sample(s)",
                })
        else:
            rows.append({"gate": gate, "status": "partial-data", "note": "medianReactionDelayMs or sampleCount missing — supply both measured values"})
        aggression_observed = data.get("aggressionObserved")
        aggression_samples = data.get("sampleCountAggression", 0)
        if isinstance(aggression_observed, (int, float)) and isinstance(aggression_samples, int) and aggression_samples > 0 and isinstance(reference.get("aggression"), (int, float)):
            current = float(reference["aggression"])
            delta = float(aggression_observed) - current
            if abs(delta) > 0.1:
                rows.append({
                    "gate": gate,
                    "parameter": "aggression",
                    "status": "off-band",
                    "current": current,
                    "observed": round(float(aggression_observed), 3),
                    "sampleCount": aggression_samples,
                    "proposal": round(min(1.0, max(0.0, float(aggression_observed))), 3),
                    "reason": f"observed aggression {float(aggression_observed):.2f} diverges from the calibrated {current:.2f} by {delta:+.2f} across {aggression_samples} sample(s)",
                })
    off_band = [row["gate"] for row in rows if row.get("status") == "off-band"]
    return {
        "schema": "forge.calibration-proposal.v1",
        "rows": rows,
        "gatesNeedingTuning": sorted(set(off_band)),
        "proposalNote": "Proposals only — the owner applies changes by hand in src/training-room.js. Nothing here auto-applies, and 'no-data' gates stay untouched by design.",
        "tuningNote": tuning_map.get("note", DEFAULT_TUNING["note"]),
    }
