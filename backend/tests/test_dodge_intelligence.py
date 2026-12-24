"""Dodge Intelligence server tooling: dataset validation, detector scoring,
recency profiles, calibration tuning + the four /dodge/* routes."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest
from fastapi.testclient import TestClient

from backend.dodge_intelligence import (
    DEFAULT_TUNING,
    recency_profile,
    score_detector,
    suggest_calibration_adjustments,
    validate_dodge_dataset,
)
from backend.main import app

client = TestClient(app)


def label(timestamp_ms: int, classification: str) -> dict:
    return {"timestampMs": timestamp_ms, "classification": classification}


def event(timestamp_ms: int, classification: str) -> dict:
    return {"timestampMs": timestamp_ms, "classification": classification}


def base_dataset() -> dict:
    return {
        "schema": "forge.dodge-dataset.v1",
        "labels": [
            label(1000, "spot-dodge"),
            label(5000, "grounded-directional-dodge"),
            label(9000, "dodge-up"),
            label(13000, "chase-dodge"),
            label(17000, "unknown"),
            label(21000, "none"),
        ],
    }


def test_dataset_validation_passes_a_mixed_labelled_set_and_reports_coverage():
    result = validate_dodge_dataset(base_dataset())
    assert result["ok"] is True
    assert result["errors"] == []
    assert result["labels"] == 6
    assert result["counts"]["spot-dodge"] == 1
    assert result["counts"]["unknown"] == 1
    assert "directional-air-dodge" in result["coverage"]["classificationsMissing"]
    assert "cannot measure false-positive rate" in result["coverage"]["note"]


def test_dataset_validation_fails_closed_on_bad_vocabulary_and_duplicates():
    dataset = base_dataset()
    dataset["labels"][0]["classification"] = "teleport-dodge"
    dataset["labels"].append({"eventId": "dup", "timestampMs": 25000, "classification": "dodge-up"})
    dataset["labels"].append({"eventId": "dup", "timestampMs": 26000, "classification": "dodge-up"})
    result = validate_dodge_dataset(dataset)
    assert result["ok"] is False
    assert any("outside the recognition vocabulary" in error for error in result["errors"])
    assert any("duplicates eventId" in error for error in result["errors"])


def test_dataset_validation_rejects_empty_and_unordered_sets():
    assert validate_dodge_dataset({"labels": []})["ok"] is False
    unordered = {"labels": [label(5000, "spot-dodge"), label(1000, "spot-dodge")]}
    result = validate_dodge_dataset(unordered)
    assert result["ok"] is False
    assert any("back in time" in error for error in result["errors"])


def test_detector_scoring_matches_the_node_twin_contract():
    labels = [label(1000, "spot-dodge"), label(5000, "dodge-up")]
    events = [event(1010, "spot-dodge"), event(8000, "dodge-up")]
    score = score_detector(events, labels, 150)
    assert score["truePositives"] == 1
    assert score["falsePositives"] == 1
    assert score["falseNegatives"] == 1
    assert score["precision"] == 0.5
    assert score["recall"] == 0.5
    assert score["directionScored"] == 1
    assert "never generalised" in score["basisNote"]
    assert "error" in score_detector(events, labels, 5000)


def test_recency_profile_decays_history_and_labels_small_samples():
    rows = [
        {"timestampMs": 1000, "classification": "spot-dodge"},
        {"timestampMs": 90000, "classification": "grounded-directional-dodge"},
        {"timestampMs": 95000, "classification": "grounded-directional-dodge"},
        {"timestampMs": 100000, "classification": "grounded-directional-dodge"},
    ]
    profile = recency_profile(rows, 100000)
    assert profile["sampleCount"] == 4
    assert profile["reliability"] == "small-sample"
    assert profile["confidence"] == "low"
    assert profile["directionShares"]["grounded-directional-dodge"]["share"] > profile["directionShares"]["spot-dodge"]["share"]
    big = rows + [
        {"timestampMs": 98000, "classification": "grounded-directional-dodge"},
        {"timestampMs": 99000, "classification": "grounded-directional-dodge"},
    ]
    strong = recency_profile(big, 100000)
    assert strong["reliability"] == "evidence-backed"
    assert strong["confidence"] == "moderate"
    rejected = big + [{"timestampMs": 97000, "classification": "spot-dodge", "verificationState": "rejected"}]
    corrected = recency_profile(rejected, 100000)
    assert corrected["sampleCount"] == 6, "big holds 6 active rows; the rejected one is excluded and counted"
    assert corrected["correctionsExcluded"] == 1
    assert "error" in recency_profile(rows, "now")
    assert "error" in recency_profile(rows, 1000, 10)


def test_calibration_tuner_names_the_off_band_gate_and_parameter():
    observed = {
        "medium": {"medianReactionDelayMs": 31, "sampleCount": 24},
        "hard": {"medianReactionDelayMs": 15, "sampleCount": 18},
        "chosen": {"note": "not measured yet"},
    }
    result = suggest_calibration_adjustments(observed)
    assert result["gatesNeedingTuning"] == ["medium"]
    medium_row = next(row for row in result["rows"] if row["gate"] == "medium")
    assert medium_row["status"] == "off-band"
    assert medium_row["parameter"] == "reactionDelay"
    assert medium_row["current"] == [15, 26]
    assert medium_row["observedMedianMs"] == 31
    assert medium_row["proposal"][0] < medium_row["proposal"][1]
    assert "this is the gate that feels off" in medium_row["reason"]
    hard_row = next(row for row in result["rows"] if row["gate"] == "hard")
    assert hard_row["status"] == "in-band"
    chosen_row = next(row for row in result["rows"] if row["gate"] == "chosen")
    assert chosen_row["status"] == "partial-data"
    pushover_row = next(row for row in result["rows"] if row["gate"] == "pushover")
    assert pushover_row["status"] == "no-data"
    assert result["proposalNote"].startswith("Proposals only")
    assert result["tuningNote"] == DEFAULT_TUNING["note"]


def test_calibration_tuner_flags_aggression_divergence():
    observed = {"extreme": {"aggressionObserved": 0.55, "sampleCountAggression": 30}}
    rows = suggest_calibration_adjustments(observed)["rows"]
    aggression = [row for row in rows if row.get("parameter") == "aggression"]
    assert len(aggression) == 1
    assert aggression[0]["status"] == "off-band"
    assert aggression[0]["proposal"] == 0.55
    assert "+0." in aggression[0]["reason"] or "-0." in aggression[0]["reason"]


def test_calibration_routes_fail_closed_on_non_objects():
    response = client.post("/dodge/calibration/suggest", json={"observed": "quick"})
    assert response.status_code == 422


def test_dodge_routes_answer_with_honest_payloads():
    validate = client.post("/dodge/dataset/validate", json={"dataset": base_dataset()})
    assert validate.status_code == 200
    assert validate.json()["ok"] is True
    bad = client.post("/dodge/dataset/validate", json={"dataset": {"labels": []}})
    assert bad.status_code == 422
    score = client.post("/dodge/detector/score", json={"events": [event(1000, "spot-dodge")], "labels": [label(1000, "spot-dodge")]})
    assert score.status_code == 200
    assert score.json()["precision"] == 1.0
    profile = client.post("/dodge/profile/summary", json={"events": [event(10, "spot-dodge")], "nowMs": 50})
    assert profile.status_code == 200
    assert profile.json()["sampleCount"] == 1
    calibration = client.post("/dodge/calibration/suggest", json={"observed": {"hard": {"medianReactionDelayMs": 40, "sampleCount": 9}}})
    assert calibration.status_code == 200
    assert "hard" in calibration.json()["gatesNeedingTuning"]
    bad_score = client.post("/dodge/detector/score", json={"events": [], "labels": [], "toleranceMs": 99999})
    assert bad_score.status_code == 422
    bad_profile = client.post("/dodge/profile/summary", json={"events": [], "nowMs": "now"})
    assert bad_profile.status_code == 422
