"""Agent pipeline + guardrail tests (deterministic paths, no network)."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest

from backend.agents.pipeline import (
    orchestrate,
    run_auditor,
    run_architect,
    run_strategist,
    run_verifier,
)
from backend.coach_prompts import build_system_prompt, guardrail_check, parse_model_reply
from backend.tests.fixtures import build_synthetic_replay
from backend.replay_reader import read_replay_bytes


@pytest.fixture()
def synthetic_replay():
    return read_replay_bytes(build_synthetic_replay(), "synthetic.replay")


class TestAuditor:
    def test_ledger_shape(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        assert ledger["schema"] == "forge.evidence_ledger.v1"
        assert len(ledger["observations"]) >= 5
        for observation in ledger["observations"]:
            assert observation["method"], "every observation must print its calculation method"

    def test_zero_sample_participant(self, synthetic_replay):
        ledger = run_auditor({"inputs": {}}, 7)
        assert ledger["schema"] == "forge.evidence_ledger.v1"
        assert ledger["sampleCount"] == 0


class TestStrategist:
    def test_deterministic_fallback_cites_ledger(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        result = run_strategist(ledger, {"legend": "Mordex"}, llm=None)
        assert result["source"] == "deterministic-rules"
        assert "[Ledger" in result["diagnosis"]

    def test_llm_output_used_only_with_citation(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        cited = "The recorded dodge rhythm is metronomic [Ledger fp-dodge-tempo]. DIAGNOSIS: vary dodge timing."
        result = run_strategist(ledger, {}, llm=lambda prompt: cited)
        assert result["source"] == "glm-5.3-flash"
        result = run_strategist(ledger, {}, llm=lambda prompt: "no citation here at all")
        assert result["source"] == "deterministic-rules"


class TestArchitect:
    def test_plan_validates_and_scales_intensity(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        plan = run_architect(ledger, "diagnosis [Ledger x]", {"habitTrends": [{"drillRef": ledger and "", "consistency": 0.9}]}, llm=None)
        assert plan["schema"] == "forge.adaptive-plan.v1"
        assert plan["intensity"] in ("low", "moderate", "high")
        assert plan["recommendation"]["schema"] == "forge.recommendation.v1"

    def test_high_consistency_raises_intensity(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        drill_ref = run_architect(ledger, "d [Ledger x]", None)["recommendation"]["focus"]["drillRef"]
        plan = run_architect(ledger, "d [Ledger x]", {"habitTrends": [{"drillRef": drill_ref, "consistency": 0.9}]}, llm=None)
        assert plan["intensity"] == "high"

    def test_zero_sample_general_lesson(self):
        ledger = {"schema": "forge.evidence_ledger.v1", "replayRef": "x", "generatedAt": "t",
                  "methodNote": "m", "observations": [], "windows": [], "sampleCount": 0}
        plan = run_architect(ledger, "d", None, llm=None)
        assert plan["recommendation"]["generalLesson"] is True
        assert plan["recommendation"]["confidence"] == "insufficient"


class TestVerifier:
    def test_accepts_cited_plan(self, synthetic_replay):
        ledger = run_auditor(synthetic_replay, 0)
        plan = run_architect(ledger, "diagnosis [Ledger fp-dodge-tempo]", None, llm=None)
        verdict = run_verifier(plan)
        assert verdict["status"] == "accepted"

    def test_rejects_uncited_diagnosis(self):
        verdict = run_verifier({"diagnosis": "Your attacks confirmed hits on him."})
        assert verdict["status"] == "rejected"
        assert any("cannot provide" in reason for reason in verdict["reasons"])

    def test_rejects_unverified_frame_numbers(self):
        verdict = run_verifier({"reply": "Use startup 7 frames move."})
        assert verdict["status"] == "rejected"
        assert any("unverified numeric" in reason for reason in verdict["reasons"])


class TestOrchestration:
    def test_full_pipeline_offline(self, synthetic_replay):
        result = orchestrate(synthetic_replay, 0, {"legend": "Mordex"}, {"habitTrends": []}, llm=None)
        assert result["providerLabel"] == "Offline deterministic pipeline"
        assert result["verifier"]["status"] == "accepted"
        assert result["plan"]["recommendation"]["evidence"], "evidence-backed recommendation expected"


class TestGuardrail:
    def test_parse_model_reply(self):
        raw = "EVIDENCE: Grounded in Replay\nREPLY: Slow the rhythm [00:12].\nNEXT: Open Weapon Lab | weapon-lab | detail here"
        parsed = parse_model_reply(raw)
        assert parsed["evidence"] == "Grounded in Replay"
        assert parsed["next_target"] == "weapon-lab"

    def test_parse_rejects_malformed(self):
        assert parse_model_reply("just some text") is None

    def test_guardrail_citation_required(self):
        assert guardrail_check("No citations in this text at all.")
        assert not guardrail_check("Cited text [Atlas Mordex].")

    def test_system_prompt_embeds_boundaries(self):
        prompt = build_system_prompt("analyst", {"replaySummary": "72 input samples"})
        assert "HONESTY BOUNDARIES" in prompt
        assert "72 input samples" in prompt
        assert "Replay & Habit Analyst" in prompt
