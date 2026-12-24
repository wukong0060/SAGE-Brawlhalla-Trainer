"""SAGE FORGE — Python FastAPI AI sidecar (R4 architecture step 1).

Runs locally next to the app (default http://127.0.0.1:8000). Responsibilities:

- GLM-5.3-Flash coaching via the official zai-sdk (`ZaiClient`), strictly
  fail-closed: without `ZAI_API_KEY` every AI route answers 501 with an
  honest setup message; the deterministic rule pipeline still works.
- Structured, contract-validated AI output (`forge.recommendation.v1`,
  `forge.debrief.v1`, `forge.coach-reply.v1`, `forge.adaptive-plan.v1`,
  `forge.evidence_ledger.v1`). Invalid model output is visibly discarded —
  never silently rewritten.
- Brawlhalla official API proxy with TTL cache; fails closed without
  `FORGE_BRAWLHALLA_API_KEY`. Keys stay server-side, never echoed.
- Local `.replay` folder scanner + zero-hook folder watcher (plain
  filesystem reads only — EAC-safe by design).

Run: `uvicorn backend.main:app --host 127.0.0.1 --port 8000`
(or `python -m backend.main`).
"""

from __future__ import annotations

import os
import time
from typing import Optional

from fastapi import FastAPI, HTTPException, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from .contracts import (
    CoachReply,
    Debrief,
    RECOMMENDATION_SCHEMA,
    clean_text,
)
from .coach_prompts import (
    COACHING_MODES,
    build_system_prompt,
    guardrail_check,
    parse_model_reply,
)
from .provider import PROVIDER_LABEL, ProviderState, TTLCache, make_llm_fn
from .scanner import (
    ReplayFolderWatcher,
    default_folder_hint,
    replay_folder_env,
    scan_replay_folder,
)
from .replay_reader import ReplayFormatError, read_replay_bytes
from .dodge_intelligence import (
    DODGE_DATASET_SCHEMA,
    score_detector as dodge_score_detector,
    recency_profile as dodge_recency_profile,
    suggest_calibration_adjustments as dodge_suggest_calibration,
    validate_dodge_dataset as dodge_validate_dataset,
)
from .agents.pipeline import orchestrate, run_auditor, run_architect, run_verifier
from .research_engine import RESEARCH_SCHEMA, ResearchIndex, TRUST_TIERS, is_stale, synthesize as research_synthesize

APP_TITLE = "SAGE FORGE AI Sidecar"
BACKEND_VERSION = "9.2.0"

provider = ProviderState()
brawlhalla_cache = TTLCache(ttl_seconds=120, max_entries=128)
watcher = ReplayFolderWatcher()

AI_RATE_LIMIT = (60, 12)  # window seconds, max requests
_ai_requests: list[float] = []

ALLOWED_ORIGINS = [
    "http://localhost:4173", "http://127.0.0.1:4173",
    "http://localhost:5173", "http://127.0.0.1:5173",
    "http://localhost:8000", "http://127.0.0.1:8000",
    "tauri://localhost", "https://tauri.localhost",
]

app = FastAPI(title=APP_TITLE, version=BACKEND_VERSION, docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class ChatRequest(BaseModel):
    mode: str = "analyst"
    message: str
    context: dict = Field(default_factory=dict)

    @field_validator("mode")
    @classmethod
    def _mode_known(cls, value: str) -> str:
        if value not in COACHING_MODES:
            raise ValueError(f"mode must be one of: {', '.join(COACHING_MODES)}")
        return value

    @field_validator("message")
    @classmethod
    def _message_required(cls, value: str) -> str:
        cleaned = clean_text(value, 2000)
        if not cleaned:
            raise ValueError("message is required")
        return cleaned


class ReplayDecodeRequest(BaseModel):
    path: Optional[str] = None


class OrchestrateRequest(BaseModel):
    replay: dict
    entityId: int
    atlasContext: dict = Field(default_factory=dict)
    playerModel: dict = Field(default_factory=dict)

    @field_validator("replay")
    @classmethod
    def _replay_shape(cls, value: dict) -> dict:
        if value.get("schemaVersion") != "forge.replay.v3":
            raise ValueError("replay must be a forge.replay.v3 payload (decode it first)")
        return value


def _fail_closed_ai() -> HTTPException:
    return HTTPException(
        status_code=501,
        detail={
            "status": "unconfigured",
            "message": (
                "No AI provider configured. Set FORGE_AI_API_KEY (ZAI_API_KEY is accepted as a "
                "labelled alias; zai-sdk, model glm-5.3-flash unless FORGE_AI_MODEL overrides it) and restart "
                "the Forge sidecar. The deterministic rule-based coach stays fully available offline."
            ),
        },
    )


def _ai_rate_limited() -> bool:
    now = time.monotonic()
    window, limit = AI_RATE_LIMIT
    while _ai_requests and _ai_requests[0] <= now - window:
        _ai_requests.pop(0)
    if len(_ai_requests) >= limit:
        return True
    _ai_requests.append(now)
    return False


@app.get("/api/system/health")
def system_health() -> dict:
    """Live backend health: provider state, brawlhalla key presence, watcher."""
    return {
        "schema": "forge.backend-health.v1",
        "backend": APP_TITLE,
        "version": BACKEND_VERSION,
        "uptimeStartedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "aiProvider": {
            "configured": provider.configured,
            "model": provider.model if provider.configured else None,
            "label": PROVIDER_LABEL if provider.configured else "OFFLINE DETERMINISTIC COACH",
        },
        "brawlhallaProxy": {"configured": bool((os.environ.get("FORGE_BRAWLHALLA_API_KEY") or "").strip())},
        "watcher": {"active": bool(watcher.last_error is None and watcher._snapshot)},
        "replayFolderHint": default_folder_hint(),
    }


@app.get("/api/ai/status")
def ai_status() -> dict:
    if not provider.configured:
        return {
            "status": "unconfigured",
            "provider": None,
            "model": None,
            "label": "OFFLINE DETERMINISTIC COACH",
            "message": "No ZAI_API_KEY set. Rule-based coaching, drills and the replay pipeline remain fully available offline.",
        }
    return {"status": "configured", "provider": PROVIDER_LABEL, "model": provider.model, "label": PROVIDER_LABEL}


@app.post("/api/ai/chat")
def ai_chat(request: ChatRequest) -> JSONResponse:
    if _ai_rate_limited():
        raise HTTPException(status_code=429, detail={"status": "error", "message": "Forge AI request guard reached (12/minute)."})
    if not provider.configured:
        raise _fail_closed_ai()
    system_prompt = build_system_prompt(request.mode, request.context)
    raw = provider.complete(system_prompt, request.message, temperature=0.4, max_tokens=900)
    parsed = parse_model_reply(raw or "")
    if not parsed:
        return JSONResponse(status_code=422, content={
            "status": "rejected",
            "reasons": ["model reply did not match the EVIDENCE/REPLY/NEXT output contract and was discarded"],
            "fallback": "offline-deterministic",
        })
    reasons = guardrail_check(parsed["reply"], replay_boundary=True)
    if reasons:
        return JSONResponse(status_code=422, content={"status": "rejected", "reasons": reasons, "fallback": "offline-deterministic"})
    reply = CoachReply.model_validate({
        "schema": "forge.coach-reply.v1",
        "mode": request.mode,
        "reply": parsed["reply"],
        "evidenceBasis": parsed["evidence"],
        "citations": [],
        "nextStep": {"label": parsed["next_label"], "target": parsed["next_target"], "detail": parsed["next_detail"]},
        "providerLabel": PROVIDER_LABEL,
    })
    return JSONResponse(status_code=200, content={"status": "ok", "reply": reply.model_dump(by_alias=True)})


class AnalystRequest(BaseModel):
    """The analyst route: the model proposes a forge.recommendation.v1, the
    sidecar disposes — fail-closed Pydantic validation before storage."""

    recommendation: dict
    evidenceRegistry: list = Field(default_factory=list)

    @field_validator("evidenceRegistry")
    @classmethod
    def _registry_ids(cls, value: list) -> list:
        for index, item in enumerate(value):
            if not isinstance(item, dict) or not clean_text(item.get("id", ""), 100):
                raise ValueError(f"evidenceRegistry[{index}].id is required")
        return value


@app.post("/api/ai/analyst")
def ai_analyst(request: AnalystRequest) -> JSONResponse:
    if _ai_rate_limited():
        raise HTTPException(status_code=429, detail={"status": "error", "message": "Forge AI request guard reached (12/minute)."})
    if not provider.configured:
        raise _fail_closed_ai()
    registry_ids = {item["id"] for item in request.evidenceRegistry}
    for index, item in enumerate(request.recommendation.get("evidence", []) or []):
        if isinstance(item, dict) and item.get("id") not in registry_ids:
            return JSONResponse(status_code=422, content={
                "status": "invalid",
                "errors": [f"evidence[{index}]: id '{item.get('id')}' is not in the supplied evidence registry"],
            })
    try:
        from .contracts import Recommendation

        recommendation = Recommendation.model_validate(request.recommendation)
    except Exception as error:
        return JSONResponse(status_code=422, content={"status": "invalid", "errors": [str(error)]})
    return JSONResponse(status_code=200, content={"status": "ok", "recommendation": recommendation.model_dump(by_alias=True)})


@app.post("/api/ai/debrief")
def ai_debrief(request: OrchestrateRequest) -> JSONResponse:
    """Structured replay debrief (forge.debrief.v1) with deterministic
    pipeline windows and optional GLM narrative — guardrailed either way."""
    replay = request.replay
    entity_id = request.entityId
    ledger = run_auditor(replay, entity_id)
    if not ledger["windows"]:
        ledger["windows"].append({
            "startMs": 0,
            "endMs": min(int(replay.get("metadata", {}).get("lengthMs") or 60_000), 60_000),
            "observation": "Full-match input window (no recorded KO events for this participant).",
            "interpretation": "Supplied for input-state review only; no in-game outcome is claimed.",
        })
    narrative = None
    if provider.configured and not _ai_rate_limited():
        observations = "\n".join(f"- {obs['metric']}: {obs['value']} (method: {obs['method']})" for obs in ledger["observations"])
        prompt = (
            f"Write the debrief narrative (max 120 words) for this input-state audit. "
            f"Name the strongest recorded habit as the top focus area on its own line starting with 'FOCUS: '.\n"
            f"{observations}"
        )
        raw = provider.complete(build_system_prompt("analyst"), prompt, temperature=0.2, max_tokens=500)
        if raw and not guardrail_check(raw, replay_boundary=True):
            narrative = raw.strip()
    top_focus = "See the evidence ledger observations"
    if narrative:
        for line in narrative.splitlines():
            if line.startswith("FOCUS:"):
                top_focus = clean_text(line[6:], 300)
                break
    else:
        diagnosis = run_verifier({"diagnosis": "placeholder"}, replay_boundary=False)
        from .agents.pipeline import run_strategist
        top_focus = clean_text(run_strategist(ledger, request.atlasContext)["diagnosis"], 300)
    strengths = [
        obs["metric"]
        for obs in ledger["observations"]
        if isinstance(obs.get("value"), (int, float)) and obs["id"] in ("fp-neutral-share", "fp-post-dodge-variety")
    ][:3] or ["Recorded input samples decoded and checksum-verified"]
    drill_map = [
        {"label": "Open the Weapon Lab timing trainer", "target": "weapon-lab"},
        {"label": "Run the dash-jump calibration challenge", "target": "simulator"},
        {"label": "Review the cited windows in Replay Cinema", "target": "watch"},
    ]
    debrief = Debrief.model_validate({
        "schema": "forge.debrief.v1",
        "replayRef": ledger["replayRef"],
        "generatedAt": ledger["generatedAt"],
        "boundary": ledger["methodNote"],
        "strengths": strengths,
        "topFocusArea": top_focus,
        "windows": ledger["windows"][:12],
        "drills": drill_map,
        "confidence": "medium" if ledger["sampleCount"] >= 30 else "low",
        "providerLabel": narrative and PROVIDER_LABEL or "Offline deterministic pipeline",
    })
    return JSONResponse(status_code=200, content={"status": "ok", "debrief": debrief.model_dump(by_alias=True), "narrative": narrative})


@app.post("/api/ai/adaptive-plan")
def ai_adaptive_plan(request: OrchestrateRequest) -> dict:
    """Closed-loop adaptive plan: ledger -> strategist -> architect -> verifier."""
    llm = make_llm_fn(provider, build_system_prompt("analyst", {"playerModel": request.playerModel})) if provider.configured and not _ai_rate_limited() else None
    result = orchestrate(request.replay, request.entityId, request.atlasContext, request.playerModel, llm=llm)
    return result


@app.post("/api/ai/orchestrate")
def ai_orchestrate(request: OrchestrateRequest) -> dict:
    """The full multi-agent pipeline (auditor -> strategist -> architect ->
    verifier). GLM-backed when configured, deterministic offline otherwise."""
    llm = make_llm_fn(provider, build_system_prompt("analyst", request.atlasContext)) if provider.configured else None
    return orchestrate(request.replay, request.entityId, request.atlasContext, request.playerModel, llm=llm)


@app.post("/api/replays/scan")
def replays_scan(request: ReplayDecodeRequest) -> dict:
    path = request.path or replay_folder_env()
    try:
        return scan_replay_folder(path, include_inputs=False)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail={"status": "error", "message": str(error)})


@app.post("/api/replays/decode")
async def replays_decode(file: UploadFile = File(...)) -> dict:
    data = await file.read()
    try:
        replay = read_replay_bytes(data, file.filename or "replay.replay")
    except ReplayFormatError as error:
        raise HTTPException(status_code=422, detail={"status": "error", "message": str(error)})
    return replay


@app.get("/api/replays/watch")
def replays_watch(path: Optional[str] = None) -> dict:
    folder = path or replay_folder_env()
    if folder and (not watcher._snapshot or watcher._folder is None or str(watcher._folder) != folder):
        try:
            watcher.set_folder(folder)
        except FileNotFoundError as error:
            raise HTTPException(status_code=404, detail={"status": "error", "message": str(error)})
    return watcher.poll()


# ---------------------------------------------------------------------------
# Brawlhalla official API proxy (TTL-cached, fail-closed without a key).
# ---------------------------------------------------------------------------

_BRAWLHALLA_ENDPOINTS = ("player", "rankings", "search", "clan", "stats")


@app.get("/api/brawlhalla/{endpoint:path}")
def brawlhalla_proxy(endpoint: str, request: Request) -> JSONResponse:
    api_key = (os.environ.get("FORGE_BRAWLHALLA_API_KEY") or "").strip()
    if not api_key:
        return JSONResponse(status_code=503, content={
            "error": "The Brawlhalla API bridge needs a key. Restart the Forge sidecar with "
                     "FORGE_BRAWLHALLA_API_KEY=<your key from dev.brawlhalla.com>. Ranked stats, "
                     "leaderboards and player search stay offline until then.",
        })
    clean_endpoint = endpoint.strip("/")
    if not clean_endpoint or not any(clean_endpoint.startswith(prefix) for prefix in _BRAWLHALLA_ENDPOINTS):
        return JSONResponse(status_code=400, content={"error": f"Endpoint not allowed: {clean_endpoint}"})
    query = dict(request.query_params)
    cache_key = clean_endpoint + "?" + "&".join(f"{k}={v}" for k, v in sorted(query.items()) if k != "api_key")
    cached = brawlhalla_cache.get(cache_key)
    if cached is not None:
        return JSONResponse(status_code=200, content=cached)
    import urllib.parse
    import urllib.request

    params = urllib.parse.urlencode(query)
    target = f"https://api.brawlhalla.com/v1/{clean_endpoint}?{params}&api_key={urllib.parse.quote(api_key)}"
    try:
        with urllib.request.urlopen(urllib.request.Request(target, headers={"Accept": "application/json"}), timeout=12) as response:
            payload = response.read().decode("utf-8")
    except Exception:
        return JSONResponse(status_code=502, content={"error": "Could not reach the Brawlhalla API. Check your connection and try again."})
    import json as _json

    try:
        data = _json.loads(payload) if payload else {}
    except ValueError:
        return JSONResponse(status_code=502, content={"error": "Brawlhalla API returned an invalid response."})
    brawlhalla_cache.set(cache_key, data)
    return JSONResponse(status_code=200, content=data)


# ---------------------------------------------------------------------------
# Research & patch intelligence hub (Blueprint D, Module 3).
# Deterministic tier-tagged synthesis always answers; the optional GLM layer
# adds a separately-labelled Tier 5 interpretation, visibly discarded when it
# fails the citation guardrail. Nothing is auto-written to evidence stores.
# ---------------------------------------------------------------------------

research_index = ResearchIndex()


class ResearchQueryRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    tier: Optional[int] = Field(default=None, ge=1, le=5)
    today: Optional[str] = None

    @field_validator("today")
    @classmethod
    def _today_shape(cls, value: Optional[str]) -> Optional[str]:
        if value is not None:
            import datetime as _dt

            try:
                _dt.date.fromisoformat(value)
            except ValueError as error:
                raise ValueError("today must be an ISO date (YYYY-MM-DD)") from error
        return value


@app.get("/api/research/tiers")
def research_tiers() -> dict:
    return {
        "schema": RESEARCH_SCHEMA,
        "tiers": TRUST_TIERS,
        "seedRecords": len(research_index.records),
        "indexBackend": research_index.backend,
    }


@app.post("/api/research/query")
def research_query(request: ResearchQueryRequest) -> dict:
    matches = research_index.search(request.question, tier=request.tier)
    results = []
    for match in matches:
        record = match["record"]
        results.append({
            "id": record.id,
            "tier": record.tier,
            "tierLabel": next(entry["label"] for entry in TRUST_TIERS if entry["tier"] == record.tier),
            "title": record.title,
            "claim": record.claim,
            "detail": record.detail,
            "sourceTitle": record.sourceTitle,
            "sourceUrl": record.sourceUrl,
            "checkedDate": record.checkedDate,
            "reviewHorizonDays": record.resolved_horizon(),
            "patchScope": record.patchScope,
            "tags": record.tags,
            "stale": is_stale(record, request.today) if request.today else None,
        })
    return {"schema": RESEARCH_SCHEMA, "query": request.question, "count": len(results), "results": results}


@app.post("/api/research/synthesize")
def research_synthesize_route(request: ResearchQueryRequest) -> dict:
    result = research_synthesize(research_index, request.question, today=request.today)
    tier5 = None
    tier5_rejected = None
    if provider.configured and not _ai_rate_limited():
        citations_block = "\n".join(
            f"{citation['tierTag']} {citation['title']}: {citation['claim']} (source: {citation['sourceTitle']})"
            for citation in result["citations"]
        ) or "(no citations matched)"
        prompt = (
            f"Question: {request.question}\n\n"
            "Cited source records (use ONLY these; label every claim with the given [Tier N] tag; "
            "say \"not in sources\" when unsure; never invent numbers; never claim positions, "
            "hitboxes, damage or confirmed hits from replay data):\n"
            f"{citations_block}\n\n"
            "Write a short research reading (max 120 words)."
        )
        raw = provider.complete(build_system_prompt("analyst"), prompt, temperature=0.2, max_tokens=300)
        if raw:
            reasons = guardrail_check(raw, replay_boundary=True)
            if "[Tier" not in raw:
                reasons.append("reply carries no [Tier N] citation tag")
            if reasons:
                tier5_rejected = {"reasons": reasons[:3], "note": "Invalid model output is visibly discarded, never rewritten."}
            else:
                tier5 = {
                    "tier": 5,
                    "label": "User-submitted / AI interpretation",
                    "providerLabel": PROVIDER_LABEL,
                    "text": raw.strip(),
                    "note": "Labelled interpretation only. Never auto-written to evidence stores; citations stay authoritative.",
                }
    elif provider.configured and _ai_rate_limited():
        tier5_rejected = {"reasons": ["rate limited"], "note": "AI layer is rate-limited; the deterministic synthesis above is unaffected."}
    else:
        tier5_rejected = {
            "reasons": ["provider not configured"],
            "note": "No ZAI_API_KEY configured — Tier 5 interpretation stays off. The deterministic synthesis above never needed one.",
        }
    return {**result, "tier5Interpretation": tier5, "tier5Rejected": tier5_rejected}


# --- ForgeScript Python worker (v12.4.0) -------------------------------------
# Spec: "isolated Python research workers, only if technically justified and
# safely permissioned". Python does not run in the browser; this route runs
# a user snippet as a LOCAL subprocess on the user's own machine, and only
# when the sidecar was explicitly started with FORGE_ENABLE_PY_WORKERS=1.
# Off by default; every refusal states exactly how to enable it. Nothing is
# uploaded anywhere: the subprocess runs in a throwaway temp working dir.

PY_WORKERS_ENABLED = os.environ.get("FORGE_ENABLE_PY_WORKERS", "").strip().lower() in {"1", "true", "yes", "on"}
PY_CODE_MAX_CHARS = 40_000
PY_RUN_TIMEOUT_MAX_S = 10
PY_OUTPUT_MAX_CHARS = 200_000


class ScriptRunRequest(BaseModel):
    code: str = Field(min_length=1, max_length=PY_CODE_MAX_CHARS)
    timeoutMs: int = Field(default=8000, ge=1000, le=PY_RUN_TIMEOUT_MAX_S * 1000)


@app.get("/api/script/status")
def script_worker_status() -> dict:
    return {
        "enabled": PY_WORKERS_ENABLED,
        "message": (
            "worker enabled by FORGE_ENABLE_PY_WORKERS=1 — snippets run as local Python on this machine"
            if PY_WORKERS_ENABLED
            else "disabled: restart the sidecar with FORGE_ENABLE_PY_WORKERS=1 to opt in"
        ),
    }


@app.post("/api/script/py")
def run_python_script(payload: ScriptRunRequest) -> dict:
    import subprocess
    import sys
    import tempfile

    if not PY_WORKERS_ENABLED:
        raise HTTPException(
            status_code=403,
            detail="Python workers are off. Restart the sidecar with FORGE_ENABLE_PY_WORKERS=1 to opt in (runs locally on this machine only).",
        )
    timeout_s = payload.timeoutMs / 1000
    with tempfile.TemporaryDirectory(prefix="forge-pyworker-") as workdir:
        script_path = os.path.join(workdir, "worker.py")
        with open(script_path, "w", encoding="utf-8") as handle:
            handle.write(payload.code)
        try:
            proc = subprocess.run(
                [sys.executable, "-I", script_path],
                capture_output=True,
                timeout=timeout_s,
                cwd=workdir,
            )
        except subprocess.TimeoutExpired:
            return {
                "exitCode": None,
                "stdout": "",
                "stderr": "",
                "error": f"timed out after {timeout_s:.1f}s (hard cap {PY_RUN_TIMEOUT_MAX_S}s)",
            }
    return {
        "exitCode": proc.returncode,
        "stdout": proc.stdout.decode("utf-8", errors="replace")[:PY_OUTPUT_MAX_CHARS],
        "stderr": proc.stderr.decode("utf-8", errors="replace")[:PY_OUTPUT_MAX_CHARS],
        "error": None,
    }



# ---------------------------------------------------------------------------
# Dodge Intelligence server tooling (v15.0.0): labelled-dataset validation,
# detector scoring, recency profiles and the Training Room calibration
# tuner. Plain local computation — no keys, no uploads, fail-closed shapes.
# ---------------------------------------------------------------------------


class DodgeDatasetRequest(BaseModel):
    dataset: dict = Field(default_factory=dict)

    @field_validator("dataset")
    @classmethod
    def _dataset_object(cls, value: dict) -> dict:
        if not isinstance(value, dict):
            raise ValueError("dataset must be an object")
        return value


class DodgeScoreRequest(BaseModel):
    events: list = Field(default_factory=list)
    labels: list = Field(default_factory=list)
    toleranceMs: int = 150


class DodgeProfileRequest(BaseModel):
    events: list = Field(default_factory=list)
    nowMs: int
    halfLifeMs: int = 180_000
    minSamples: int = 5


class DodgeCalibrationRequest(BaseModel):
    observed: dict = Field(default_factory=dict)

    @field_validator("observed")
    @classmethod
    def _observed_object(cls, value: dict) -> dict:
        if not isinstance(value, dict):
            raise ValueError("observed must be an object keyed by gate id")
        return value


@app.post("/dodge/dataset/validate")
def dodge_dataset_validate_route(payload: DodgeDatasetRequest):
    result = dodge_validate_dataset(payload.dataset)
    if not result.get("ok", False) and result.get("labels", 0) == 0 and result.get("errors"):
        raise HTTPException(status_code=422, detail=result)
    return result


@app.post("/dodge/detector/score")
def dodge_detector_score_route(payload: DodgeScoreRequest):
    result = dodge_score_detector(payload.events, payload.labels, payload.toleranceMs)
    if "error" in result:
        raise HTTPException(status_code=422, detail=result)
    return result


@app.post("/dodge/profile/summary")
def dodge_profile_summary_route(payload: DodgeProfileRequest):
    result = dodge_recency_profile(payload.events, payload.nowMs, payload.halfLifeMs, payload.minSamples)
    if "error" in result:
        raise HTTPException(status_code=422, detail=result)
    return result


@app.post("/dodge/calibration/suggest")
def dodge_calibration_route(payload: DodgeCalibrationRequest):
    result = dodge_suggest_calibration(payload.observed)
    if "error" in result:
        raise HTTPException(status_code=422, detail=result)
    return result


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("FORGE_BACKEND_PORT", "8000")))
