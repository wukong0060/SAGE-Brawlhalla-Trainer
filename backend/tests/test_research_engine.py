"""Tests for the Python research engine (Blueprint D, v9.2.0).

Mirrors the JS contract tests in `tests/research-hub.test.js`: tier
hierarchy, staleness flags, tier-tagged deterministic synthesis and the
"never invents" rules.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest

from backend.research_engine import (
    RESEARCH_SCHEMA,
    ResearchIndex,
    ResearchRecord,
    SEED_RECORDS,
    TRUST_TIERS,
    is_stale,
    synthesize,
)


def test_trust_hierarchy_is_the_documented_five_tiers():
    assert len(TRUST_TIERS) == 5
    assert [entry["tier"] for entry in TRUST_TIERS] == [1, 2, 3, 4, 5]
    assert "balance truth" in TRUST_TIERS[0]["description"]
    assert "AI interpretation" in TRUST_TIERS[4]["label"]


def test_seed_records_build_a_validated_index():
    index = ResearchIndex()
    assert len(index.records) == len(SEED_RECORDS)
    for record in index.records:
        assert record.id.startswith("T")
        assert record.sourceUrl is None or record.sourceUrl.startswith("https://")
    assert index.backend in ("sqlite-fts5", "token-scoring")


def test_invalid_records_fail_closed():
    with pytest.raises(Exception):
        ResearchRecord(id="x", tier=9, title="t", claim="c", checkedDate="2026-11-01")
    with pytest.raises(Exception):
        ResearchRecord(id="x", tier=1, title="t", claim="c", checkedDate="2026-13-01")
    with pytest.raises(Exception):
        ResearchRecord(
            id="x", tier=1, title="t", claim="c", checkedDate="2026-11-01",
            sourceUrl="http://insecure.example",
        )
    with pytest.raises(Exception):
        ResearchRecord(id="", tier=1, title="t", claim="c", checkedDate="2026-11-01")


def test_search_scores_and_filters_by_tier():
    index = ResearchIndex()
    hits = index.search("weapon-throw modifiers")
    assert hits and hits[0]["record"].id == "T3-throw-modifiers"
    official = index.search("patch balance", tier=1)
    assert official and all(match["record"].tier == 1 for match in official)
    assert index.search("zzzz-not-a-real-term") == []


def test_staleness_flags_fire_on_horizon_lapse():
    index = ResearchIndex()
    record = next(item for item in index.records if item.id == "T3-dash-jump-window")
    assert is_stale(record, "2026-11-13") is False
    assert is_stale(record, "2027-06-01") is True
    tier5_record = ResearchRecord(
        id="T5-x", tier=5, title="User note", claim="observed",
        checkedDate="2026-11-10", reviewHorizonDays=0,
    )
    assert is_stale(tier5_record, "2030-01-01") is False


def test_deterministic_synthesis_cites_tier_tags_and_names_gaps():
    index = ResearchIndex()
    result = synthesize(index, "how do weapon throws compare in speed?")
    assert result["schema"] == RESEARCH_SCHEMA
    assert result["citations"]
    for citation in result["citations"]:
        assert citation["tierTag"].startswith("[Tier ")
        assert citation["sourceTitle"]
    assert all(citation["tier"] != 5 for citation in result["citations"])
    gap_tiers = {gap["tier"] for gap in result["gaps"]}
    assert 2 in gap_tiers and 5 in gap_tiers
    assert "provider is configured" in next(gap["gap"] for gap in result["gaps"] if gap["tier"] == 5)
    assert result["drillPreset"] and "Training Mode" in result["drillPreset"]["suggestion"]
    assert "tiers are never merged" in result["answer"]["method"]
    again = synthesize(index, "how do weapon throws compare in speed?")
    assert result == again


def test_empty_matches_answer_without_inventing():
    index = ResearchIndex()
    result = synthesize(index, "zzzz-not-a-real-question-at-all")
    assert result["citations"] == []
    assert "nothing is invented" in result["answer"]["headline"]
    assert result["drillPreset"] is None
    with pytest.raises(ValueError):
        synthesize(index, "hi")
    with pytest.raises(ValueError):
        synthesize(index, "")


def test_stale_synthesis_flags_the_row():
    index = ResearchIndex()
    result = synthesize(index, "dash-jump window", today="2027-06-01")
    dash = next(citation for citation in result["citations"] if citation["title"] == "Dash-jump input window")
    assert dash["stale"] is True
