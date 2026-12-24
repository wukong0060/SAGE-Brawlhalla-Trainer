"""Contract validator tests (Pydantic mirror of src/contracts.js rules)."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest

from backend.contracts import (
    AdaptivePlan,
    CoachReply,
    Debrief,
    Recommendation,
    is_replay_safe_text,
)


def valid_recommendation(**overrides) -> dict:
    payload = {
        "schema": "forge.recommendation.v1",
        "id": "rec-test-1",
        "createdAt": "2026-11-13T10:00:00Z",
        "observation": "Dodge bursts reach 5 activations inside one 2 s window.",
        "interpretation": "The recorded dodge rhythm reads as panic-dodging.",
        "evidence": [{"id": "fp-dodge-bursts", "kind": "stat", "label": "burst=5"}],
        "confidence": "medium",
        "generalLesson": False,
        "focus": {"statement": "Slow the dodge rhythm", "category": "F01", "drillRef": "timing-dodge-pause"},
        "successCriterion": "Two sessions at or above 85% consistency.",
        "reviewTrigger": {"kind": "next-sessions", "value": 3},
        "source": "adaptive",
    }
    payload.update(overrides)
    return payload


class TestRecommendation:
    def test_valid_payload_passes(self):
        model = Recommendation.model_validate(valid_recommendation())
        assert model.focus.category == "F01"
        assert model.evidence[0].id == "fp-dodge-bursts"

    def test_evidence_without_general_lesson_fails(self):
        payload = valid_recommendation(evidence=[])
        with pytest.raises(Exception, match="generalLesson"):
            Recommendation.model_validate(payload)

    def test_general_lesson_with_evidence_fails(self):
        payload = valid_recommendation(generalLesson=True)
        with pytest.raises(Exception, match="must not cite evidence"):
            Recommendation.model_validate(payload)

    def test_two_focuses_impossible(self):
        # The contract has a single focus object — a list cannot validate.
        payload = valid_recommendation(focus=[{"statement": "a", "category": "general"}])
        with pytest.raises(Exception):
            Recommendation.model_validate(payload)

    def test_insufficient_confidence_rejects_evidence(self):
        payload = valid_recommendation(confidence="insufficient")
        with pytest.raises(Exception, match="insufficient"):
            Recommendation.model_validate(payload)

    def test_bad_review_trigger_fails(self):
        payload = valid_recommendation(reviewTrigger={"kind": "next-sessions", "value": 99})
        with pytest.raises(Exception, match="session count"):
            Recommendation.model_validate(payload)

    def test_invalid_evidence_id_fails(self):
        payload = valid_recommendation(evidence=[{"id": "!!", "kind": "stat"}])
        with pytest.raises(Exception):
            Recommendation.model_validate(payload)


class TestDebrief:
    def test_valid_debrief(self):
        debrief = Debrief.model_validate({
            "schema": "forge.debrief.v1",
            "replayRef": "sample.replay",
            "generatedAt": "2026-11-13T10:00:00Z",
            "boundary": "Input-state metrics only.",
            "strengths": ["Neutral share recorded"],
            "topFocusArea": "Dodge rhythm [Ledger fp-dodge-bursts]",
            "windows": [{"startMs": 0, "endMs": 5000, "observation": "Inputs around the KO at [00:05]",
                         "interpretation": "Recorded flags only."}],
            "drills": [{"label": "Open Weapon Lab", "target": "weapon-lab"}],
            "confidence": "medium",
            "providerLabel": "Offline deterministic pipeline",
        })
        assert debrief.windows[0].startMs == 0

    def test_window_overclaim_rejected(self):
        with pytest.raises(Exception, match="cannot provide"):
            Debrief.model_validate({
                "schema": "forge.debrief.v1",
                "replayRef": "sample.replay",
                "generatedAt": "2026-11-13T10:00:00Z",
                "boundary": "b",
                "strengths": [],
                "topFocusArea": "x",
                "windows": [{"startMs": 0, "endMs": 5000, "observation": "attack hits confirmed at [00:05]",
                             "interpretation": "x"}],
                "drills": [{"label": "a", "target": "b"}],
                "confidence": "low",
                "providerLabel": "p",
            })


class TestCoachReply:
    def test_reply_requires_next_step(self):
        with pytest.raises(Exception):
            CoachReply.model_validate({
                "schema": "forge.coach-reply.v1", "mode": "analyst", "reply": "text",
                "evidenceBasis": "Grounded in Replay", "citations": [], "nextStep": {},
                "providerLabel": "x",
            })

    def test_citation_format_enforced(self):
        with pytest.raises(Exception, match="citation"):
            CoachReply.model_validate({
                "schema": "forge.coach-reply.v1", "mode": "tutor", "reply": "text",
                "evidenceBasis": "General Tactical Principle", "citations": ["no citation here"],
                "nextStep": {"label": "a", "target": "b"}, "providerLabel": "x",
            })


class TestAdaptivePlan:
    def test_plan_embeds_validated_recommendation(self):
        plan = AdaptivePlan.model_validate({
            "schema": "forge.adaptive-plan.v1",
            "planId": "plan-1",
            "generatedAt": "2026-11-13T10:00:00Z",
            "diagnosis": "Panic-dodging [Ledger fp-dodge-bursts]",
            "intensity": "moderate",
            "blocks": [{"kind": "weapon-lab", "title": "Drill", "drillRef": "timing-dodge-pause", "minutes": 10}],
            "graduationCriteria": "85% consistency",
            "recommendation": valid_recommendation(),
        })
        assert plan.intensity == "moderate"


class TestOverclaim:
    def test_is_replay_safe_text(self):
        assert is_replay_safe_text("The recorded dodge flags fire 4 times in this window.")
        assert not is_replay_safe_text("Your attack hits confirmed at this timestamp.")
        assert not is_replay_safe_text("You were positioned at the wall.")
