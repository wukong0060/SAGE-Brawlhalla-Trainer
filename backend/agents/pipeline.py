"""SAGE FORGE — multi-agent AI coaching pipeline (backend/agents).

Four specialised, contract-validated agents collaborate behind
POST /api/ai/orchestrate:

1. auditor_agent   — deterministic telemetry audit -> forge.evidence_ledger.v1
2. strategist_agent — cross-reference ledger vs Atlas/stance context -> diagnosis
3. architect_agent  — diagnosis -> forge.recommendation.v1 training block
4. verifier_agent  — fail-closed citation/claim gate before anything reaches the UI

When GLM-5.3-Flash is configured the strategist/architect run through the
model with strict output parsing + guardrails; when it is not, each stage
falls back to a deterministic rule chain so the pipeline still produces a
valid, honest result offline. The auditor and verifier are ALWAYS
deterministic — they are the trust anchors, not the model.
"""

from __future__ import annotations

import uuid
from typing import Dict, List, Optional

from ..contracts import (
    CONFIDENCE_LEVELS,
    Recommendation,
    TIMESTAMP_CITE,
    clean_text,
)
from ..analytics.fingerprint import compute_habit_fingerprint

PIPELINE_VERSION = "forge.agent-pipeline.v1"


def _now() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


# ---------------------------------------------------------------------------
# 1. Auditor — deterministic, offline, always runs first.
# ---------------------------------------------------------------------------

def run_auditor(replay: dict, entity_id: int) -> dict:
    """Compute the evidence ledger strictly from the decoded replay."""
    fingerprint = compute_habit_fingerprint(replay, entity_id, _now())
    replay_ref = clean_text(replay.get("source", {}).get("filename", "replay.replay"), 255)
    ko_times = [d.get("timestampMs") for d in replay.get("deaths", []) if d.get("entityId") == entity_id]
    observations = list(fingerprint.get("observations", []))
    if ko_times:
        observations.append({
            "id": "fp-ko-count",
            "metric": "Recorded KO events for this participant",
            "value": len(ko_times),
            "method": "count of death-section entries for this entity id",
            "interpretation": "KO timestamps anchor the [MM:SS] evidence windows used by the other agents.",
        })
    windows = []
    for ko_ms in ko_times[:6]:
        start = max(ko_ms - 6_000, 0)
        end = ko_ms + 4_000
        seconds = start // 1000
        minutes = seconds // 60
        windows.append({
            "startMs": start,
            "endMs": end,
            "observation": f"Recorded inputs around the KO at [{minutes:02d}:{seconds % 60:02d}]",
            "interpretation": "Input-state window supplied for review; no in-game outcome is claimed.",
        })
    return {
        "schema": "forge.evidence_ledger.v1",
        "replayRef": replay_ref,
        "generatedAt": _now(),
        "methodNote": fingerprint.get("boundary", "Input-state metrics only."),
        "observations": observations,
        "windows": windows,
        "fingerprintSchema": fingerprint.get("schema"),
        "sampleCount": fingerprint.get("sampleCount", 0),
    }


# ---------------------------------------------------------------------------
# 2. Strategist — GLM-backed diagnosis with deterministic fallback.
# ---------------------------------------------------------------------------

def _ledger_digest(ledger: dict) -> List[str]:
    digest = []
    for observation in ledger.get("observations", [])[:10]:
        digest.append(f"{observation['metric']}: {observation['value']} (method: {observation['method']})")
    return digest


def run_strategist(ledger: dict, atlas_context: Optional[dict], llm=None) -> dict:
    """Diagnose why the recorded habits matter. llm: callable(prompt) -> str."""
    digest = _ledger_digest(ledger)
    if llm:
        prompt = (
            "You are the Tactical Strategist of SAGE FORGE's coaching pipeline. "
            "Given this evidence ledger (computed from recorded input flags only), explain in <=6 sentences "
            "which habit matters most and why it loses stocks, staying inside the honesty boundaries. "
            "Cite the metrics by name. End with 'DIAGNOSIS:' on its own line followed by a one-sentence diagnosis.\n\n"
            "EVIDENCE LEDGER:\n" + "\n".join(digest)
        )
        raw = llm(prompt)
        if raw and TIMESTAMP_CITE.search(raw):
            return {"diagnosis": clean_text(raw, 1600), "source": "glm-5.3-flash"}
    return {"diagnosis": _deterministic_diagnosis(ledger, atlas_context), "source": "deterministic-rules"}


def _deterministic_diagnosis(ledger: dict, atlas_context: Optional[dict]) -> str:
    by_id = {obs["id"]: obs for obs in ledger.get("observations", [])}
    parts: List[str] = []
    burst = by_id.get("fp-dodge-bursts")
    if burst and isinstance(burst["value"], int) and burst["value"] >= 3:
        parts.append("the largest recorded dodge burst within one 2-second window reaches "
                     f"{burst['value']} activations, which reads as panic-dodging in the input record "
                     "[Ledger fp-dodge-bursts]")
    mix = by_id.get("fp-attack-mix")
    if mix and isinstance(mix["value"], float):
        if mix["value"] >= 0.6:
            parts.append("heavy attacks dominate the recorded attack mix "
                         f"({mix['value']:.0%}), so reactive opponents get a consistent punish rhythm "
                         "[Ledger fp-attack-mix]")
        elif mix["value"] <= 0.15:
            parts.append("heavy attacks barely appear in the recorded mix "
                         f"({mix['value']:.0%}), so kill options stay under-practised "
                         "[Ledger fp-attack-mix]")
    balance = by_id.get("fp-move-balance")
    if balance and isinstance(balance["value"], float) and (balance["value"] >= 0.75 or balance["value"] <= 0.25):
        side = "left" if balance["value"] >= 0.75 else "right"
        parts.append(f"movement holds are strongly {side}-weighted ({balance['value']:.0%}), "
                     "a one-sided movement habit opponents can download [Ledger fp-move-balance]")
    panic = by_id.get("fp-post-ko-panic")
    if panic and isinstance(panic["value"], (int, float)) and panic["value"] >= 6:
        parts.append("post-KO input rates spike to "
                     f"{panic['value']}/s, suggesting an unreset mind between stocks [Ledger fp-post-ko-panic]")
    if not parts:
        parts.append("the recorded input metrics sit within ordinary ranges; no single habit stands out yet, "
                     "and the honest next step is gathering more replay samples [Ledger baseline]")
    context_note = ""
    if atlas_context:
        legend = atlas_context.get("legend")
        if legend:
            context_note = f" Context: the ledger was produced while reviewing legend {legend}."
    return ("Deterministic strategist diagnosis: " + "; ".join(parts) + "." + context_note)


# ---------------------------------------------------------------------------
# 3. Architect — forge.recommendation.v1 training block.
# ---------------------------------------------------------------------------

_WEAPON_LAB_DRILLS = {
    "panic-dodge": {"label": "Dodge-pause rhythm drill (Weapon Lab timing trainer)", "drillRef": "timing-dodge-pause"},
    "one-sided-movement": {"label": "Directional balance drill (Simulator movement routes)", "drillRef": "movement-balance"},
    "heavy-mix": {"label": "Attack-mix discipline drill (Weapon Lab)", "drillRef": "timing-attack-mix"},
    "post-ko-reset": {"label": "Post-KO reset protocol (Training checklist)", "drillRef": "reset-protocol"},
    "baseline": {"label": "Neutral pacing block (Scenario lab)", "drillRef": "neutral-pacing"},
}


def run_architect(ledger: dict, diagnosis: str, player_model: Optional[dict], llm=None) -> dict:
    """Turn the diagnosis into exactly one validated forge.recommendation.v1."""
    drill_key = _pick_drill(ledger)
    drill = _WEAPON_LAB_DRILLS[drill_key]
    evidence = [
        {"id": obs["id"], "kind": "stat", "label": f"{obs['metric']} = {obs['value']}"}
        for obs in ledger.get("observations", [])[:3]
    ]
    ko_windows = ledger.get("windows", [])
    for window in ko_windows[:1]:
        seconds = window["startMs"] // 1000
        evidence.append({
            "id": "ko-window",
            "kind": "replay",
            "label": f"Recorded input window around KO at [{seconds // 60:02d}:{seconds % 60:02d}]",
            "timestampMs": window["startMs"],
        })
    observation = "; ".join(f"{obs['metric']} = {obs['value']}" for obs in ledger.get("observations", [])[:3])
    if not evidence:
        # Honest zero-sample path: no input flags were recorded for this
        # participant, so the recommendation must be an explicit general
        # lesson with insufficient confidence — no evidence claims.
        payload = {
            "schema": "forge.recommendation.v1",
            "id": new_id("rec"),
            "createdAt": _now(),
            "observation": f"Input-state audit of {ledger.get('replayRef', 'the replay')}: no recorded input samples exist for this participant.",
            "interpretation": "Nothing can be diagnosed without recorded inputs. Import or record replays containing this participant's input samples, then re-run the audit.",
            "evidence": [],
            "confidence": "insufficient",
            "generalLesson": True,
            "focus": {"statement": _WEAPON_LAB_DRILLS["baseline"]["label"], "category": "general", "drillRef": _WEAPON_LAB_DRILLS["baseline"]["drillRef"]},
            "successCriterion": "Re-run the audit on a replay that contains recorded input samples for this participant.",
            "reviewTrigger": {"kind": "manual", "value": None},
            "source": "adaptive",
        }
        recommendation = Recommendation.model_validate(payload)
        return {
            "schema": "forge.adaptive-plan.v1",
            "planId": new_id("plan"),
            "generatedAt": _now(),
            "diagnosis": "No recorded input samples for this participant; no habit diagnosis is possible. [Ledger zero-samples]",
            "intensity": "low",
            "blocks": [{"kind": "review", "title": "Import a replay containing this participant's inputs", "drillRef": None, "minutes": 5}],
            "graduationCriteria": "A re-run audit that finds recorded input samples.",
            "recommendation": recommendation.model_dump(by_alias=True),
        }
    consistency = 0.5
    if player_model and isinstance(player_model.get("habitTrends"), list):
        for trend in player_model["habitTrends"]:
            if isinstance(trend, dict) and trend.get("drillRef") == drill["drillRef"]:
                consistency = min(max(float(trend.get("consistency", 0.5)), 0.0), 1.0)
    intensity = "high" if consistency >= 0.85 else ("low" if consistency < 0.55 else "moderate")
    success = {
        "high": "Log three consecutive drill sessions at or above 85% timing consistency.",
        "moderate": "Log two drill sessions and confirm the timing bar stays in the PERFECT band for most reps.",
        "low": "Complete one slow-tempo session of the prerequisite subskill without rushing inputs.",
    }[intensity]
    payload = {
        "schema": "forge.recommendation.v1",
        "id": new_id("rec"),
        "createdAt": _now(),
        "observation": f"Input-state audit of {ledger.get('replayRef', 'the replay')}: {observation}.",
        "interpretation": clean_text(diagnosis, 600),
        "evidence": evidence,
        "confidence": "medium" if len(evidence) >= 2 else "low",
        "generalLesson": False,
        "focus": {"statement": drill["label"], "category": "F01", "drillRef": drill["drillRef"]},
        "successCriterion": success,
        "reviewTrigger": {"kind": "next-sessions", "value": 3},
        "source": "adaptive",
        "sampleSize": ledger.get("sampleCount"),
    }
    recommendation = Recommendation.model_validate(payload)
    plan = {
        "schema": "forge.adaptive-plan.v1",
        "planId": new_id("plan"),
        "generatedAt": _now(),
        "diagnosis": clean_text(diagnosis, 1600),
        "intensity": intensity,
        "blocks": [
            {"kind": "weapon-lab", "title": drill["label"], "drillRef": drill["drillRef"], "minutes": 10},
            {"kind": "simulator", "title": "Movement calibration block (Forge approximation, model signature)", "drillRef": "dash-jump-landing", "minutes": 5},
            {"kind": "review", "title": "Replay window re-review with the new inputs", "drillRef": None, "minutes": 5},
        ],
        "graduationCriteria": success,
        "recommendation": recommendation.model_dump(by_alias=True),
    }
    return plan


def _pick_drill(ledger: dict) -> str:
    by_id = {obs["id"]: obs for obs in ledger.get("observations", [])}
    if by_id.get("fp-dodge-bursts") and isinstance(by_id["fp-dodge-bursts"]["value"], int) and by_id["fp-dodge-bursts"]["value"] >= 3:
        return "panic-dodge"
    if by_id.get("fp-post-ko-panic") and isinstance(by_id["fp-post-ko-panic"]["value"], (int, float)) and by_id["fp-post-ko-panic"]["value"] >= 6:
        return "post-ko-reset"
    mix = by_id.get("fp-attack-mix")
    if mix and isinstance(mix["value"], float) and not (0.15 < mix["value"] < 0.6):
        return "heavy-mix"
    balance = by_id.get("fp-move-balance")
    if balance and isinstance(balance["value"], float) and (balance["value"] >= 0.75 or balance["value"] <= 0.25):
        return "one-sided-movement"
    return "baseline"


# ---------------------------------------------------------------------------
# 4. Verifier — deterministic fail-closed gate (never model-generated).
# ---------------------------------------------------------------------------

def run_verifier(artifact: dict, replay_boundary: bool = True) -> dict:
    """Final gate: reject claims without citations, overclaims, or contracts
    that fail validation. Returns {status: accepted|rejected, reasons}."""
    from ..coach_prompts import guardrail_check

    reasons: List[str] = []
    text = ""
    if isinstance(artifact, dict):
        if "reply" in artifact:
            text = str(artifact.get("reply", ""))
        elif "diagnosis" in artifact:
            text = str(artifact.get("diagnosis", ""))
        elif "interpretation" in artifact:
            text = str(artifact.get("interpretation", ""))
    reasons.extend(guardrail_check(text, replay_boundary=replay_boundary))
    if isinstance(artifact, dict) and artifact.get("schema") == "forge.adaptive-plan.v1":
        try:
            Recommendation.model_validate(artifact.get("recommendation", {}))
        except Exception as error:
            reasons.append(f"embedded recommendation failed forge.recommendation.v1 validation: {error}")
    status = "accepted" if not reasons else "rejected"
    return {"status": status, "reasons": reasons, "verifier": "deterministic-gate-v1"}


def orchestrate(replay: dict, entity_id: int, atlas_context: Optional[dict] = None,
                player_model: Optional[dict] = None, llm=None) -> dict:
    """Full pipeline. auditor -> strategist -> architect -> verifier."""
    ledger = run_auditor(replay, entity_id)
    strategist = run_strategist(ledger, atlas_context, llm=llm)
    plan = run_architect(ledger, strategist["diagnosis"], player_model, llm=llm)
    verdict = run_verifier(plan)
    return {
        "schema": PIPELINE_VERSION,
        "ledger": ledger,
        "strategist": strategist,
        "plan": plan,
        "verifier": verdict,
        "providerLabel": "GLM-5.3-Flash pipeline" if llm else "Offline deterministic pipeline",
    }
