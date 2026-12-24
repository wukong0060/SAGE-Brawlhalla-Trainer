"""FastAPI endpoint tests: fail-closed AI gates, scan/watch endpoints, proxy."""
from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.tests.fixtures import build_synthetic_replay

client = TestClient(app)


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch):
    monkeypatch.delenv("ZAI_API_KEY", raising=False)
    monkeypatch.delenv("FORGE_AI_API_KEY", raising=False)
    monkeypatch.delenv("FORGE_BRAWLHALLA_API_KEY", raising=False)


class TestHealth:
    def test_health_reports_honest_state(self):
        response = client.get("/api/system/health")
        assert response.status_code == 200
        body = response.json()
        assert body["aiProvider"]["configured"] is False
        assert body["aiProvider"]["label"] == "OFFLINE DETERMINISTIC COACH"

    def test_ai_status_unconfigured(self):
        response = client.get("/api/ai/status")
        assert response.status_code == 200
        assert response.json()["status"] == "unconfigured"


class TestFailClosedAI:
    def test_chat_fails_closed_without_key(self):
        response = client.post("/api/ai/chat", json={"mode": "analyst", "message": "hello"})
        assert response.status_code == 501
        assert "ZAI_API_KEY" in response.json()["detail"]["message"]

    def test_analyst_fails_closed_without_key(self):
        response = client.post("/api/ai/analyst", json={"recommendation": {}, "evidenceRegistry": []})
        assert response.status_code == 501

    def test_chat_rejects_unknown_mode(self):
        response = client.post("/api/ai/chat", json={"mode": "hacker", "message": "hi"})
        assert response.status_code == 422


class TestPipelineEndpoints:
    def test_debrief_offline_deterministic(self):
        replay = {
            "schemaVersion": "forge.replay.v3",
            "source": {"filename": "synthetic.replay"},
            "metadata": {"lengthMs": 65000},
            "deaths": [],
            "inputs": {},
        }
        response = client.post("/api/ai/debrief", json={"replay": replay, "entityId": 0})
        assert response.status_code == 200
        body = response.json()
        assert body["debrief"]["schema"] == "forge.debrief.v1"
        assert body["debrief"]["providerLabel"] == "Offline deterministic pipeline"

    def test_orchestrate_end_to_end(self):
        replay = {
            "schemaVersion": "forge.replay.v3",
            "source": {"filename": "synthetic.replay"},
            "metadata": {"lengthMs": 65000},
            "deaths": [],
            "inputs": {},
        }
        response = client.post("/api/ai/orchestrate", json={"replay": replay, "entityId": 0, "atlasContext": {}, "playerModel": {}})
        assert response.status_code == 200
        body = response.json()
        assert body["verifier"]["status"] == "accepted"
        assert body["plan"]["recommendation"]["schema"] == "forge.recommendation.v1"

    def test_debrief_rejects_wrong_schema(self):
        response = client.post("/api/ai/debrief", json={"replay": {"schemaVersion": "wrong"}, "entityId": 0})
        assert response.status_code == 422


class TestScanAndDecode:
    def test_scan_missing_folder_404(self):
        response = client.post("/api/replays/scan", json={"path": "/nonexistent-folder-xyz"})
        assert response.status_code == 404

    def test_decode_synthetic_upload(self):
        response = client.post(
            "/api/replays/decode",
            files={"file": ("synthetic.replay", build_synthetic_replay(), "application/octet-stream")},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["integrity"]["checksumValid"] is True
        assert body["summary"]["inputCount"] == 2

    def test_decode_rejects_garbage(self):
        response = client.post(
            "/api/replays/decode",
            files={"file": ("bad.replay", b"not a replay at all......", "application/octet-stream")},
        )
        assert response.status_code == 422


class TestBrawlhallaProxy:
    def test_proxy_fails_closed_without_key(self):
        response = client.get("/api/brawlhalla/rankings/1v1")
        assert response.status_code == 503
        assert "FORGE_BRAWLHALLA_API_KEY" in response.json()["error"]

    def test_proxy_rejects_unknown_endpoint(self, monkeypatch):
        monkeypatch.setenv("FORGE_BRAWLHALLA_API_KEY", "test-key")
        response = client.get("/api/brawlhalla/nowhere")
        assert response.status_code == 400
