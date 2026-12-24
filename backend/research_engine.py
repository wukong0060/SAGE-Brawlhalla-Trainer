"""SAGE FORGE — Multi-Source Research & Patch Intelligence engine
(Blueprint D, Module 3, Python side).

Mirrors `src/research-hub.js`: the 5-tier trust hierarchy from
RESEARCH_SOURCES.md, a fail-closed record store with review-horizon
staleness flags, and a deterministic cross-source synthesizer that cites
its tier tags and never merges tiers. When the GLM provider is configured
the FastAPI layer may add a clearly-labelled Tier 5 interpretation on top;
without one every surface here still answers deterministically from the
local index — nothing is invented, nothing is auto-written back.

The index uses SQLite FTS5 (in-memory) when available and falls back to
plain token scoring, so the module works on any Python build.
"""

from __future__ import annotations

import re
import sqlite3
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

RESEARCH_SCHEMA = "forge.research-hub.v1"
RESEARCH_VERSION = "1.0.0"

TRUST_TIERS: List[Dict] = [
    {"tier": 1, "label": "Official Brawlhalla", "horizonDays": 30,
     "description": "Official patch notes and the developer API. The only source for balance truth."},
    {"tier": 2, "label": "In-game Training Mode verified", "horizonDays": 90,
     "description": "Facts the user recorded through the documented Training Mode procedure."},
    {"tier": 3, "label": "Community wiki reference", "horizonDays": 90,
     "description": "brawlhalla.wiki.gg — qualitative claims only, labelled community-referenced."},
    {"tier": 4, "label": "Reputable engineering reference", "horizonDays": 180,
     "description": "Format/tooling documentation. Engineering truth, not game truth."},
    {"tier": 5, "label": "User-submitted / AI interpretation", "horizonDays": 0,
     "description": "Always labelled, never auto-trusted; AI output additionally contract-validated."},
]

# Common English stopwords excluded from search terms so natural-language
# questions cannot fabricate matches ("not" must not hit "are not published").
STOPWORDS = frozenset({
    "not", "and", "the", "for", "with", "from", "that", "this", "are", "was",
    "were", "has", "have", "had", "into", "than", "then", "when", "what",
    "which", "their", "there", "they", "you", "your", "can", "may", "will",
    "only", "also", "but", "its", "who", "how", "why", "does", "did", "out",
})


def content_terms(text: str) -> List[str]:
    return [
        term for term in re.split(r"[^a-z0-9]+", (text or "").lower())
        if len(term) >= 3 and term not in STOPWORDS
    ]


class ResearchRecord(BaseModel):
    """One provenance-gated knowledge row (mirrors the JS normalizeRecord)."""

    id: str = Field(min_length=1)
    tier: int = Field(ge=1, le=5)
    title: str = Field(min_length=1)
    claim: str = Field(min_length=1)
    detail: str = ""
    sourceKind: Optional[str] = None
    sourceTitle: Optional[str] = None
    sourceUrl: Optional[str] = None
    checkedDate: str
    reviewHorizonDays: Optional[int] = None
    patchScope: Optional[str] = None
    tags: List[str] = Field(default_factory=list)

    @field_validator("sourceUrl")
    @classmethod
    def _https_only(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and not value.startswith("https://"):
            raise ValueError("sourceUrl must be HTTPS")
        return value

    @field_validator("checkedDate")
    @classmethod
    def _date_shape(cls, value: str) -> str:
        datetime.strptime(value, "%Y-%m-%d")
        return value

    def resolved_horizon(self) -> int:
        if self.reviewHorizonDays is not None:
            return self.reviewHorizonDays
        return next(entry["horizonDays"] for entry in TRUST_TIERS if entry["tier"] == self.tier)


# Seed records: sourced from RESEARCH_SOURCES.md and the repo's official
# Patch 11.00/11.02 records. Nothing invented.
SEED_RECORDS: List[Dict] = [
    {
        "id": "T3-dash-jump-window", "tier": 3, "title": "Dash-jump input window",
        "claim": "Dash into a jump inside the community-documented nine-frame input window.",
        "sourceTitle": "Brawlhalla Wiki — Movement", "sourceUrl": "https://brawlhalla.wiki.gg/wiki/Movement",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["movement", "dash-jump", "wiki"],
    },
    {
        "id": "T3-gravity-cancel", "tier": 3, "title": "Gravity cancel (GC)",
        "claim": "Dodge straight up, then attack immediately on landing to turn a dodge into an aerial option from the ground.",
        "sourceTitle": "Brawlhalla Wiki — Movement", "sourceUrl": "https://brawlhalla.wiki.gg/wiki/Movement",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["movement", "gravity-cancel", "wiki"],
    },
    {
        "id": "T3-throw-modifiers", "tier": 3, "title": "Weapon-throw speed modifiers",
        "claim": "Community wiki documents standard throws at 1.0x, hammer throws slower at 0.85x, and spear throws faster at 1.10x.",
        "sourceTitle": "Brawlhalla Wiki — Weapons", "sourceUrl": "https://brawlhalla.wiki.gg/wiki/Weapons",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["weapon-throw", "wiki"],
    },
    {
        "id": "T1-patch-1102-record", "tier": 1, "title": "Patch 11.02 official balance record",
        "claim": "Official patch notes for Patch 11.02 (2026-12-08) record qualitative balance adjustments for twelve weapon/unarmed entries, the weapon-spawn update graduating into all queues with a Training Mode and replay spawn viewer, and In-Game Tournaments moving to Open Beta.",
        "detail": "Official notes list Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed changes (no Sword, Orb, Chakram or Greatsword lines). Numeric values stay in the official notes and await in-game Training Mode validation; no map-pool rotation is listed.",
        "sourceTitle": "Official Brawlhalla patch notes — Patch 11.02",
        "sourceUrl": "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/",
        "checkedDate": "2026-12-24", "patchScope": "11.02",
        "tags": ["patch", "official", "balance", "weapon-spawn", "tournaments"],
    },
    {
        "id": "T1-patch-1100-record", "tier": 1, "title": "Patch 11.00 official balance record",
        "claim": "Official patch notes for Patch 11.00 (2026-10-13) are recorded as the prior balance reference, superseded as the balance baseline by Patch 11.02; balance specifics await in-game validation.",
        "sourceTitle": "Official Brawlhalla patch feed", "sourceUrl": "https://www.brawlhalla.com/news/",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["patch", "official", "balance"],
    },
    {
        "id": "T4-replay-format", "tier": 4, "title": "Replay binary format (>=268)",
        "claim": "BrawlhallaReplayReader format documentation covers the timestamped input-state layout the workspace decodes (formats 268-271 bounded).",
        "sourceTitle": "BrawlhallaReplayReader (MIT)", "sourceUrl": "https://github.com/brawlhalla-replay-reader",
        "checkedDate": "2026-11-04", "tags": ["replay", "format", "engineering"],
    },
    {
        "id": "T3-dodge-frames", "tier": 3, "title": "Dodge i-frame windows (community)",
        "claim": "Community wiki describes dodge invulnerability windows as shorter in the air than on the ground; exact frames are not published and are not claimed.",
        "sourceTitle": "Brawlhalla Wiki — Dodge", "sourceUrl": "https://brawlhalla.wiki.gg/wiki/Dodge",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["dodge", "movement", "wiki"],
    },
    {
        "id": "T3-wall-slip", "tier": 3, "title": "Wall-slip warning sequence",
        "claim": "Repeated wall touches advance an exclamation-mark warning sequence before jump and dodge privileges are revoked; the wiki describes the stages qualitatively.",
        "sourceTitle": "Brawlhalla Wiki — Movement", "sourceUrl": "https://brawlhalla.wiki.gg/wiki/Movement",
        "checkedDate": "2026-11-07", "patchScope": "11.00", "tags": ["edgeguard", "wall-slip", "wiki"],
    },
]


class ResearchIndex:
    """Fail-closed local index: SQLite FTS5 when available, token scoring fallback."""

    def __init__(self, records: Optional[List[Dict]] = None) -> None:
        validated = [ResearchRecord(**record) for record in (records if records is not None else SEED_RECORDS)]
        self.records: List[ResearchRecord] = validated
        self._fts = False
        self._conn: Optional[sqlite3.Connection] = None
        self._tokens: Dict[str, set] = {}
        try:
            self._conn = sqlite3.connect(":memory:")
            self._conn.execute(
                "CREATE VIRTUAL TABLE IF NOT EXISTS docs USING fts5(id, title, claim, detail, tags)"
            )
            for record in validated:
                self._conn.execute(
                    "INSERT INTO docs (id, title, claim, detail, tags) VALUES (?, ?, ?, ?, ?)",
                    (
                        record.id, record.title, record.claim, record.detail,
                        " ".join(tag.lower() for tag in record.tags),
                    ),
                )
            self._conn.commit()
            self._fts = True
        except sqlite3.Error:
            self._fts = False
            self._conn = None
        for record in validated:
            bag = set(
                token for token in re.split(r"[^a-z0-9]+", " ".join(
                    [record.id, record.title, record.claim, record.detail] + record.tags
                ).lower()) if len(token) >= 2
            )
            self._tokens[record.id] = bag

    @property
    def backend(self) -> str:
        return "sqlite-fts5" if self._fts else "token-scoring"

    def search(self, query: str, tier: Optional[int] = None, limit: int = 20) -> List[Dict]:
        terms = content_terms(query)
        rows: List[Dict] = []
        fts_scores: Optional[Dict[str, int]] = None
        if self._fts and self._conn is not None and terms:
            match_expr = " OR ".join(f'"{term}"' for term in terms)
            try:
                cursor = self._conn.execute(
                    "SELECT id FROM docs WHERE docs MATCH ? ORDER BY rank LIMIT ?",
                    (match_expr, limit * 3),
                )
                fts_ids = [row[0] for row in cursor.fetchall()]
                # FTS rank order is the relevance signal — keep it instead of a
                # boolean hit, so the best textual match outranks a tier tie.
                fts_scores = {doc_id: len(fts_ids) - position for position, doc_id in enumerate(fts_ids)}
            except sqlite3.Error:
                fts_scores = None
        for record in self.records:
            if tier is not None and record.tier != tier:
                continue
            if fts_scores is not None:
                score = fts_scores.get(record.id, 0)
                if terms and score == 0:
                    continue
            else:
                bag = self._tokens[record.id]
                score = 0
                for term in terms:
                    # Whole-token matching only — substring hits ("all" inside
                    # "wall") fabricate matches; the honest-answer rule forbids it.
                    word = re.compile(rf"\\b{re.escape(term)}\\b")
                    if term in bag:
                        score += 3
                    elif word.search(record.title.lower()):
                        score += 2
                    elif word.search(record.claim.lower()):
                        score += 1
                if terms and score == 0:
                    continue
            rows.append({"record": record, "score": score})
        rows.sort(key=lambda row: (-row["score"], row["record"].tier))
        return rows[:limit]


def is_stale(record: ResearchRecord, today: Optional[str] = None) -> bool:
    horizon = record.resolved_horizon()
    if horizon <= 0:
        return False
    checked = date.fromisoformat(record.checkedDate)
    reference = date.fromisoformat(today) if today else date.today()
    return reference > checked + timedelta(days=horizon)


def synthesize(index: ResearchIndex, question: str, today: Optional[str] = None, limit: int = 6) -> Dict:
    if not isinstance(question, str) or len(question.strip()) < 3:
        raise ValueError("question must be at least 3 characters")
    matches = index.search(question, limit=limit)
    by_tier: Dict[int, List[Dict]] = {}
    for match in matches:
        by_tier.setdefault(match["record"].tier, []).append(match)
    citations = []
    for tier in sorted(by_tier):
        tier_label = next(entry["label"] for entry in TRUST_TIERS if entry["tier"] == tier)
        for match in by_tier[tier]:
            record = match["record"]
            citations.append({
                "tierTag": f"[Tier {tier} {tier_label}]",
                "tier": tier,
                "title": record.title,
                "claim": record.claim,
                "sourceTitle": record.sourceTitle,
                "sourceUrl": record.sourceUrl,
                "stale": is_stale(record, today) if today else None,
            })
    covered = {citation["tier"] for citation in citations}
    gaps = []
    if 2 not in covered:
        gaps.append({
            "tier": 2,
            "label": next(entry["label"] for entry in TRUST_TIERS if entry["tier"] == 2),
            "gap": "No user-verified Training Mode record matches this question — verify the top wiki candidates in-game before relying on them.",
        })
    if 5 not in covered:
        gaps.append({
            "tier": 5,
            "label": next(entry["label"] for entry in TRUST_TIERS if entry["tier"] == 5),
            "gap": "The deterministic synthesizer never generates AI interpretation; the API layer adds a labelled Tier 5 reading only when a provider is configured.",
        })
    stale_count = sum(1 for citation in citations if citation["stale"] is True)
    return {
        "schema": RESEARCH_SCHEMA,
        "question": question.strip(),
        "answer": {
            "headline": (
                f"{len(matches)} source record(s) matched across {len(covered)} tier(s); {stale_count} stale."
                if matches else
                "No source record matched. The engine answers only from the indexed records — nothing is invented."
            ),
            "method": "Deterministic tier-grouped synthesis. Every line cites its tier; tiers are never merged; stale rows are flagged, not trusted.",
            "indexBackend": index.backend,
        },
        "citations": citations,
        "gaps": gaps,
        "drillPreset": (
            {
                "destination": "Training Lab",
                "suggestion": f"Build one focus rep around \"{matches[0]['record'].title}\" and verify the claim in Training Mode before adding it to your notes.",
            } if matches else None
        ),
    }
