"""SAGE FORGE — Pydantic contracts for the AI sidecar (fail-closed).

These mirror the in-app JS contracts (`src/contracts.js`) and the evidence
boundaries in `KNOWN_LIMITATIONS.md`:

- `forge.recommendation.v1` — Observation → Interpretation → Evidence →
  Confidence → exactly ONE focus → Success criterion → Review trigger.
- `forge.debrief.v1` — structured replay debrief with timestamp-cited
  evidence windows and drill deep links.
- `forge.evidence_ledger.v1` — the auditor agent's output: statistical
  observations computed strictly from recorded input flags.
- `forge.player_model.v1` — longitudinal player model snapshot.
- `forge.adaptive-plan.v1` — the adaptive coach's next training block.

Validation fails closed: an invalid record never reaches the UI. Input-only
replay truth is enforced in prose AND by the hallucination guardrail in
`coach_prompts.py` — no record may claim positions, hitboxes, damage,
confirmed hits, accuracy or reaction times from a `.replay` file.
"""

from __future__ import annotations

import re
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

CONTRACTS_VERSION = "forge.contracts.v1"

RECOMMENDATION_SCHEMA = "forge.recommendation.v1"
DEBRIEF_SCHEMA = "forge.debrief.v1"
EVIDENCE_LEDGER_SCHEMA = "forge.evidence_ledger.v1"
PLAYER_MODEL_SCHEMA = "forge.player_model.v1"
ADAPTIVE_PLAN_SCHEMA = "forge.adaptive-plan.v1"
COACH_REPLY_SCHEMA = "forge.coach-reply.v1"

FOUNDATION_IDS = [f"F{n:02d}" for n in range(1, 13)]
RECOMMENDATION_CATEGORIES = FOUNDATION_IDS + ["general"]
CONFIDENCE_LEVELS = ["high", "medium", "low", "insufficient"]
EVIDENCE_KINDS = ["replay", "note", "stat", "simulator", "checklist", "observation", "hypothesis"]
RECOMMENDATION_SOURCES = ["rule", "analyst", "user", "adaptive"]
REVIEW_TRIGGER_KINDS = ["next-sessions", "date", "manual"]
FOCUS_STATUSES = ["proposed", "active", "worked", "avoided", "resolved", "dropped"]
COACHING_MODES = ["analyst", "matchup", "drill", "tutor"]

ID_PATTERN = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$")
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_ISO_TS = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}")
TIMESTAMP_CITE = re.compile(r"\[(\d{1,2}):(\d{2})\]|\[Atlas [^\]]+\]|\[Codex [^\]]+\]|\[Simulator [^\]]+\]|\[Checklist [^\]]+\]|\[Ledger [^\]]+\]")

# Claims input-only replay data can never support. Rejected wherever the
# replay boundary applies.
REPLAY_OVERCLAIM = re.compile(
    r"\b(attack\s+hits?|confirmed?\s+(?:hits?|damage)|hit\s*confirms?|"
    r"player\s+positions?\s+(?:at|during)|opponent\s+positions?\s+(?:at|during)|"
    r"positioned\s+(?:at|on|near)|hitbox|hurtbox|stock\s+advantage\s+at\s+position)\b",
    re.IGNORECASE,
)


def clean_text(value: object, max_length: int = 600) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", value).strip()[:max_length]


def _require_iso_date(value: object, field: str, errors: List[str]) -> Optional[str]:
    text = clean_text(value, 40)
    if not _ISO.match(text):
        errors.append(f"{field} must be an YYYY-MM-DD date")
        return None
    return text


class EvidenceRef(BaseModel):
    """One piece of cited evidence. IDs must exist in a workspace store; the
    caller bridging AI output is responsible for the registry check."""

    id: str
    kind: Literal[*EVIDENCE_KINDS]
    label: str = ""
    timestampMs: Optional[int] = None

    @field_validator("id")
    @classmethod
    def _id_valid(cls, value: str) -> str:
        cleaned = clean_text(value, 100)
        if not cleaned or not ID_PATTERN.match(cleaned):
            raise ValueError("evidence.id must be a non-empty short identifier")
        return cleaned

    @field_validator("timestampMs")
    @classmethod
    def _timestamp_valid(cls, value: Optional[int]) -> Optional[int]:
        if value is None:
            return None
        if not 0 <= value <= 14_400_000:
            raise ValueError("evidence.timestampMs must be a match-time in milliseconds (0-14,400,000)")
        return int(value)

    @field_validator("label")
    @classmethod
    def _label_clean(cls, value: str) -> str:
        return clean_text(value, 200)


class Focus(BaseModel):
    """Exactly one focus — structural, not conventional."""

    statement: str
    category: Literal[*RECOMMENDATION_CATEGORIES]
    drillRef: Optional[str] = None

    @field_validator("statement")
    @classmethod
    def _statement_required(cls, value: str) -> str:
        cleaned = clean_text(value, 400)
        if not cleaned:
            raise ValueError("focus.statement is required")
        return cleaned

    @field_validator("drillRef")
    @classmethod
    def _drill_ref(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = clean_text(value, 100)
        return cleaned or None


class Recommendation(BaseModel):
    schema_name: Literal["forge.recommendation.v1"] = Field(default=RECOMMENDATION_SCHEMA, alias="schema")
    id: str
    createdAt: str
    observation: str
    interpretation: str
    evidence: List[EvidenceRef] = []
    confidence: Literal[*CONFIDENCE_LEVELS]
    generalLesson: bool
    focus: Focus
    successCriterion: str
    reviewTrigger: dict
    source: Literal[*RECOMMENDATION_SOURCES]
    sampleSize: Optional[int] = None

    model_config = {"populate_by_name": True}

    @field_validator("id")
    @classmethod
    def _id_valid(cls, value: str) -> str:
        cleaned = clean_text(value, 100)
        if not cleaned or not ID_PATTERN.match(cleaned):
            raise ValueError("recommendation.id must be a non-empty short identifier")
        return cleaned

    @field_validator("createdAt")
    @classmethod
    def _created_valid(cls, value: str) -> str:
        if not _ISO_TS.match(clean_text(value, 40)):
            raise ValueError("recommendation.createdAt must be an ISO-8601 date")
        return value

    @field_validator("observation", "interpretation", "successCriterion")
    @classmethod
    def _text_required(cls, value: str, info) -> str:
        cleaned = clean_text(value, 600)
        if not cleaned:
            raise ValueError(f"recommendation.{info.field_name} is required")
        return cleaned

    @field_validator("sampleSize")
    @classmethod
    def _sample_valid(cls, value: Optional[int]) -> Optional[int]:
        if value is None:
            return None
        if value < 0:
            raise ValueError("recommendation.sampleSize must be a non-negative integer")
        return value

    @model_validator(mode="after")
    def _evidence_rules(self) -> "Recommendation":
        if len(self.evidence) == 0 and self.generalLesson is not True:
            raise ValueError("a recommendation without evidence must set generalLesson to true (explicit general lesson)")
        if len(self.evidence) > 0 and self.generalLesson:
            raise ValueError("generalLesson recommendations must not cite evidence")
        if self.confidence == "insufficient" and len(self.evidence) > 0:
            raise ValueError('confidence "insufficient" requires empty evidence')
        trigger = self.reviewTrigger or {}
        kind = trigger.get("kind")
        if kind not in REVIEW_TRIGGER_KINDS:
            raise ValueError(f"reviewTrigger.kind must be one of: {', '.join(REVIEW_TRIGGER_KINDS)}")
        if kind == "next-sessions":
            sessions = trigger.get("value")
            if not isinstance(sessions, int) or not 1 <= sessions <= 30:
                raise ValueError("reviewTrigger.value must be a session count between 1 and 30")
        elif kind == "date":
            if not _ISO.match(clean_text(trigger.get("value"), 40)):
                raise ValueError('reviewTrigger.value must be an YYYY-MM-DD date for kind "date"')
        return self


class DebriefWindow(BaseModel):
    """A timestamp-cited evidence window: [MM:SS] into the replay clock."""

    startMs: int
    endMs: int
    observation: str
    interpretation: str

    @field_validator("startMs", "endMs")
    @classmethod
    def _bounded(cls, value: int) -> int:
        if not 0 <= value <= 14_400_000:
            raise ValueError("debrief window times must be within 0-14,400,000 ms")
        return value

    @field_validator("observation", "interpretation")
    @classmethod
    def _no_overclaim(cls, value: str, info) -> str:
        cleaned = clean_text(value, 600)
        if not cleaned:
            raise ValueError(f"debrief window {info.field_name} is required")
        if REPLAY_OVERCLAIM.search(cleaned):
            raise ValueError(f"debrief window {info.field_name} claims information input-only replay data cannot provide")
        return cleaned

    @model_validator(mode="after")
    def _order(self) -> "DebriefWindow":
        if self.endMs < self.startMs:
            raise ValueError("debrief window endMs must be >= startMs")
        return self


class Debrief(BaseModel):
    """forge.debrief.v1 — verified strengths, one top focus area, cited
    windows, and drill deep links that open the exact workspace preset."""

    schema_name: Literal["forge.debrief.v1"] = Field(default=DEBRIEF_SCHEMA, alias="schema")
    replayRef: str
    generatedAt: str
    boundary: str
    strengths: List[str] = Field(min_length=0, max_length=6)
    topFocusArea: str
    windows: List[DebriefWindow] = Field(min_length=1, max_length=12)
    drills: List[dict] = Field(min_length=1, max_length=6)
    confidence: Literal[*CONFIDENCE_LEVELS]
    providerLabel: str

    model_config = {"populate_by_name": True}

    @field_validator("replayRef", "topFocusArea")
    @classmethod
    def _required(cls, value: str, info) -> str:
        cleaned = clean_text(value, 300 if info.field_name == "replayRef" else 400)
        if not cleaned:
            raise ValueError(f"debrief.{info.field_name} is required")
        return cleaned

    @field_validator("generatedAt")
    @classmethod
    def _date_valid(cls, value: str) -> str:
        if not _ISO_TS.match(clean_text(value, 40)):
            raise ValueError("debrief.generatedAt must be an ISO-8601 timestamp")
        return value


class EvidenceLedger(BaseModel):
    """forge.evidence_ledger.v1 — the auditor agent's deterministic output.

    Every metric is computed from recorded input-state flags only; each
    observation carries its calculation method so the strategist and the
    UI can show exactly where a number came from."""

    schema_name: Literal["forge.evidence_ledger.v1"] = Field(default=EVIDENCE_LEDGER_SCHEMA, alias="schema")
    replayRef: str
    generatedAt: str
    methodNote: str
    observations: List[dict] = Field(min_length=1, max_length=24)

    model_config = {"populate_by_name": True}

    @field_validator("observations")
    @classmethod
    def _observation_shape(cls, value: List[dict]) -> List[dict]:
        for index, observation in enumerate(value):
            for key in ("id", "metric", "value", "method"):
                if not clean_text(observation.get(key, ""), 300):
                    raise ValueError(f"observations[{index}].{key} is required")
            if REPLAY_OVERCLAIM.search(clean_text(observation.get("metric", ""), 300)):
                raise ValueError(f"observations[{index}].metric overclaims input-only replay capabilities")
        return value


class PlayerModel(BaseModel):
    """forge.player_model.v1 — longitudinal habit profile. Persisted locally
    by the app and passed to /api/ai/adaptive-plan."""

    schema_name: Literal["forge.player_model.v1"] = Field(default=PLAYER_MODEL_SCHEMA, alias="schema")
    updatedAt: str
    sampleCount: int = Field(ge=0, le=10_000)
    habitTrends: List[dict] = Field(default_factory=list, max_length=48)
    skillDecay: List[dict] = Field(default_factory=list, max_length=48)
    readiness: dict = Field(default_factory=dict)
    tiltFlags: List[str] = Field(default_factory=list, max_length=12)

    model_config = {"populate_by_name": True}

    @field_validator("updatedAt")
    @classmethod
    def _date_valid(cls, value: str) -> str:
        if not _ISO_TS.match(clean_text(value, 40)):
            raise ValueError("player_model.updatedAt must be an ISO-8601 timestamp")
        return value


class AdaptivePlan(BaseModel):
    """forge.adaptive-plan.v1 — the closed-loop next training block."""

    schema_name: Literal["forge.adaptive-plan.v1"] = Field(default=ADAPTIVE_PLAN_SCHEMA, alias="schema")
    planId: str
    generatedAt: str
    diagnosis: str
    intensity: Literal["low", "moderate", "high"]
    blocks: List[dict] = Field(min_length=1, max_length=8)
    graduationCriteria: str
    recommendation: Recommendation

    model_config = {"populate_by_name": True}


class CoachReply(BaseModel):
    """Every AI coaching reply must carry an evidence-basis tag and exactly
    one actionable next step. Invalid output is visibly discarded."""

    schema_name: Literal["forge.coach-reply.v1"] = Field(default=COACH_REPLY_SCHEMA, alias="schema")
    mode: Literal[*COACHING_MODES]
    reply: str
    evidenceBasis: Literal[
        "Grounded in Replay",
        "Grounded in Legend Atlas",
        "Grounded in Codex",
        "Grounded in Player Model",
        "General Tactical Principle",
    ]
    citations: List[str] = Field(default_factory=list, max_length=12)
    nextStep: dict
    providerLabel: str

    model_config = {"populate_by_name": True}

    @field_validator("reply")
    @classmethod
    def _reply_required(cls, value: str) -> str:
        cleaned = clean_text(value, 4000)
        if not cleaned:
            raise ValueError("coach reply is required")
        return cleaned

    @field_validator("citations")
    @classmethod
    def _citation_shape(cls, value: List[str]) -> List[str]:
        cleaned = [clean_text(item, 120) for item in value]
        filtered = [item for item in cleaned if item]
        for item in filtered:
            if not TIMESTAMP_CITE.search(item):
                raise ValueError(f'citation "{item}" must cite [MM:SS], [Atlas ...], [Codex ...], [Simulator ...] or [Checklist ...]')
        return filtered

    @field_validator("nextStep")
    @classmethod
    def _next_step_shape(cls, value: dict) -> dict:
        if not isinstance(value, dict) or not clean_text(value.get("label", ""), 200):
            raise ValueError("nextStep.label is required")
        if not clean_text(value.get("target", ""), 100):
            raise ValueError("nextStep.target is required (a workspace view or drill id)")
        return {"label": clean_text(value["label"], 200), "target": clean_text(value["target"], 100),
                "detail": clean_text(value.get("detail", ""), 400)}


def recommendation_from_payload(payload: dict) -> Recommendation:
    """Validate a raw dict against forge.recommendation.v1; raises ValueError
    with a readable message list on failure (fail-closed)."""
    return Recommendation.model_validate(payload)


def is_replay_safe_text(text: str) -> bool:
    """True when free text makes no input-only-overclaim statements."""
    return REPLAY_OVERCLAIM.search(text or "") is None
