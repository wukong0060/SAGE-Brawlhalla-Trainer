"""ForgeScript Python worker (v12.4.0): permissioned, off by default.

The route must answer honestly in both states:
  - default (no FORGE_ENABLE_PY_WORKERS): /api/script/status -> enabled False,
    POST /api/script/py -> 403 with the enable instructions;
  - opted in: status True, a snippet actually runs locally, oversized code is
    rejected by the payload contract, and timeouts are contained.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest
from fastapi.testclient import TestClient

import backend.main as main_module
from backend.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _reset_worker_flag(monkeypatch):
    monkeypatch.setattr(main_module, "PY_WORKERS_ENABLED", False)


class TestDisabledByDefault:
    def test_status_reports_disabled_with_instructions(self):
        response = client.get("/api/script/status")
        assert response.status_code == 200
        body = response.json()
        assert body["enabled"] is False
        assert "FORGE_ENABLE_PY_WORKERS=1" in body["message"]

    def test_run_refuses_with_the_enable_instructions(self):
        response = client.post("/api/script/py", json={"code": "print(1)"})
        assert response.status_code == 403
        assert "FORGE_ENABLE_PY_WORKERS=1" in response.json()["detail"]


class TestEnabledByOptIn:
    @pytest.fixture()
    def _enable(self, monkeypatch):
        monkeypatch.setattr(main_module, "PY_WORKERS_ENABLED", True)

    def test_status_reports_enabled(self, _enable):
        body = client.get("/api/script/status").json()
        assert body["enabled"] is True

    def test_snippet_runs_and_returns_output(self, _enable):
        response = client.post("/api/script/py", json={"code": "print(2 + 2)"})
        assert response.status_code == 200
        body = response.json()
        assert body["exitCode"] == 0
        assert body["stdout"].strip() == "4"
        assert body["error"] is None

    def test_failing_snippet_reports_stderr_not_500(self, _enable):
        response = client.post("/api/script/py", json={"code": "raise SystemExit(3)"})
        assert response.status_code == 200
        body = response.json()
        assert body["exitCode"] == 3

    def test_oversized_code_hits_the_payload_contract(self, _enable):
        response = client.post("/api/script/py", json={"code": "x" * 41_000})
        assert response.status_code == 422

    def test_timeout_is_contained(self, _enable):
        response = client.post(
            "/api/script/py",
            json={"code": "while True:\n    pass", "timeoutMs": 1000},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["exitCode"] is None
        assert "timed out" in body["error"]
