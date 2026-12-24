// SAGE FORGE — ForgeCore engine layer (v10.0.0), milestone 1 of the
// FORGE 4.0 consolidation objective (AUDIT/PROMPT_COMPLIANCE_REVIEW.md §4.3):
// a single, honest inventory of the platform's engines plus the first shared
// runtime services — one registry, one event bus, one health snapshot.
//
// What this IS:
//  - A fail-closed registry of the engines that actually ship in this repo,
//    each mapped to its module file, purpose, introduction version and status.
//  - An in-process event bus with capped payloads, a bounded history ring and
//    handler-error isolation (one broken subscriber never breaks the emitter).
//  - A health snapshot the Settings hub renders.
//
// What this is NOT (printed in FORGE_CORE_BOUNDARIES, enforced by absence):
//  - No plugin execution, no dynamic code loading, no Lua/ForgeScript runtime,
//    no out-of-process orchestration. REC-068 (Plugin capability interface)
//    stays SPECIFIED_ONLY by design.

export const FORGE_CORE_SCHEMA = "forge.core-registry.v1";
export const FORGE_CORE_VERSION = "1.0.0";
export const ENGINE_STATUSES = Object.freeze(["active", "optional", "honest-boundary"]);
export const BUS_HISTORY_CAP = 120;
export const BUS_PAYLOAD_MAX_CHARS = 4000;
export const BUS_TOPIC_MAX_CHARS = 80;

export const FORGE_CORE_BOUNDARIES = Object.freeze({
  registry: "The registry inventories engines that already ship and are already tested elsewhere; it adds no behaviour of its own.",
  bus: "The event bus is in-process, in-memory and capped. Events are never persisted, never sent over the network and never replayed after a reload.",
  plugins: "ForgeCore itself still loads no third-party code: REC-068 (Plugin capability interface) stays SPECIFIED_ONLY. Since v12.4.0 the one scripted extension surface is ForgeScript Studio — sandboxed Lua 5.3 in an opaque-origin frame with fail-closed capabilities (see src/forge-script.js); the sandboxed Python research worker exists only behind the sidecar opt-in.",
  scope: "Engines keep owning their own stores and validators; ForgeCore observes and routes, it does not take ownership of any store."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function boundedText(value, max, label) {
  if (typeof value !== "string" || value.length < 3 || value.length > max) {
    throw new Error(`${label} must be a string of 3-${max} characters`);
  }
  return value;
}

/**
 * The engine inventory of the shipped platform. Every entry points at a real
 * module in src/ (the registry contract test walks the files), states what the
 * engine does, when it arrived and its operating status:
 *  - active          always on, deterministic, local
 *  - optional        needs an explicit provider/flag/environment, degrades honestly
 *  - honest-boundary deterministic, but its claims are bounded by a printed
 *                    honesty envelope (approximation/study-model/labels)
 */
export const FORGE_ENGINES = Object.freeze([
  { id: "core.registry", name: "ForgeCore registry", module: "src/forge-core.js", purpose: "Engine inventory, in-process event bus and health snapshot for the whole workspace.", since: "10.0.0", status: "active" },
  { id: "contracts", name: "Evidence contracts", module: "src/contracts.js", purpose: "Canonical record schemas and the one-focus rule every coaching artefact validates against.", since: "3.0.0", status: "active" },
  { id: "player.model", name: "Player model", module: "src/player-model.js", purpose: "Rolling player trends, readiness and tilt signals from self-reported session data.", since: "9.0.0", status: "honest-boundary" },
  { id: "player.development", name: "Player development", module: "src/player-development.js", purpose: "Development goals, milestones and progress history with printed calculation methods.", since: "2.0.0", status: "active" },
  { id: "curriculum", name: "Curriculum engine", module: "src/curriculum.js", purpose: "12 authored domains / 46 subskills with fail-closed pack validation, bands and the recommendation bridge.", since: "7.1.0", status: "active" },
  { id: "coach.engine", name: "Coach engine", module: "src/coach-engine.js", purpose: "Structured recommendation -> drill -> measure loop over validated evidence.", since: "2.0.0", status: "active" },
  { id: "adaptive.coach", name: "Adaptive coach", module: "src/adaptive-coach.js", purpose: "Adaptive plan selection from recorded practice history and focus outcomes.", since: "2.0.0", status: "active" },
  { id: "training.director", name: "Training director", module: "src/training-director.js", purpose: "Focus ledger that links observations to drills to retests (the Coach Bridge chain).", since: "2.0.0", status: "active" },
  { id: "practice.cycles", name: "Practice cycles", module: "src/practice-cycles.js", purpose: "Deliberate-practice cycle scheduling and session orchestration.", since: "2.0.0", status: "active" },
  { id: "workout.builder", name: "Workout builder", module: "src/workout-builder.js", purpose: "Drillpack authoring (forge.drillpack.v1) with validation and programme assembly.", since: "9.0.0", status: "active" },
  { id: "technique.library", name: "Technique library", module: "src/technique-library.js", purpose: "Sourced technique records with a validator that rejects frame-data and damage claims.", since: "5.0.0", status: "honest-boundary" },
  { id: "weapons.catalog", name: "Weapons catalog", module: "src/weapons-catalog.js", purpose: "15-weapon community-referenced catalog: true combos, strings, dodge reads, kill confirms, provenance per entry.", since: "6.0.0", status: "honest-boundary" },
  { id: "combo.router", name: "Combo Route Builder", module: "src/combo-router.js", purpose: "Composes named routes from catalogued entries only; invents no combos and no frame data.", since: "10.0.0", status: "honest-boundary" },
  { id: "weapon.matrix", name: "Weapon Interaction Matrix", module: "src/weapon-matrix.js", purpose: "Self-reported weapon-vs-weapon encounter notes aggregated with a printed method; seeded empty.", since: "10.0.0", status: "honest-boundary" },
  { id: "legend.atlas", name: "Legend Atlas", module: "src/legend-atlas.js", purpose: "615 provenance-gated legend/stage/stance records grounded in the official wiki snapshot (71 legends — Morgwyn synced 2026-11-24; patch timeline extended to 11.02 on 2026-12-24).", since: "8.0.0", status: "honest-boundary" },
  { id: "game.codex", name: "Game Codex", module: "src/game-codex.js", purpose: "Sourced mechanics records with patch timeline, staleness flags and the no-frame-data regression boundary.", since: "3.0.0", status: "honest-boundary" },
  { id: "knowledge.graph", name: "Knowledge graph", module: "src/knowledge-graph.js", purpose: "Graph store over existing relation fields (codex, glossary, weapons, curriculum) with capped traversal.", since: "10.0.0", status: "active" },
  { id: "knowledge.intelligence", name: "Knowledge intelligence", module: "src/knowledge-intelligence.js", purpose: "Knowledge-gap review queue and learning workflow linking.", since: "5.0.0", status: "active" },
  { id: "research.hub", name: "Research Hub", module: "src/research-hub.js", purpose: "Five-tier trust index with staleness flags and deterministic, cited synthesis over indexed records.", since: "9.2.0", status: "honest-boundary" },
  { id: "replay.binary", name: "Replay binary decoder", module: "src/replay-binary.js", purpose: "Format 268-271 .replay decoding with checksum verification; input-state data only.", since: "2.0.0", status: "active" },
  { id: "replay.stage", name: "Replay Stage", module: "src/replay-stage.js", purpose: "Input-lane visualisation and playback over decoded input-state samples.", since: "4.0.0", status: "honest-boundary" },
  { id: "replay.intelligence", name: "Replay intelligence", module: "src/replay-intelligence.js", purpose: "Cross-match input-state trends, KO-context windows and pattern studies (no positions, no hits).", since: "3.0.0", status: "honest-boundary" },
  { id: "replay.renderer", name: "Replay Cinema renderer", module: "src/replay-renderer.js", purpose: "Canvas render of the input-state timeline captured to WebM with the honesty watermark burned in.", since: "8.0.0", status: "honest-boundary" },
  { id: "replay.mentor", name: "Replay Mentor", module: "src/mentor-engine.js", purpose: "Evidence-cited debriefs built from import facts, annotations and clips.", since: "8.0.0", status: "honest-boundary" },
  { id: "replay.export", name: "Replay export", module: "src/replay-export.js", purpose: "Markdown/CSV/HTML report exports with boundaries embedded.", since: "6.0.0", status: "active" },
  { id: "match.intelligence", name: "Match Intelligence", module: "src/match-intelligence.js", purpose: "Opponent profiles, tendency records and adaptation lifecycle over self-reported evidence.", since: "3.0.0", status: "honest-boundary" },
  { id: "match.notebook", name: "Match notebook", module: "src/match-notebook.js", purpose: "Match vault reports, comparisons and portable notebook backups.", since: "2.0.0", status: "active" },
  { id: "input.fingerprint", name: "Input fingerprint", module: "src/input-fingerprint.js", purpose: "Habit fingerprints from recorded input-state samples (shares, not positions).", since: "3.0.0", status: "honest-boundary" },
  { id: "movement.simulator", name: "Movement simulator", module: "src/movement-simulator.js", purpose: "Deterministic movement sandbox with a published fidelity manifest and stance-derived study mapping.", since: "2.0.0", status: "honest-boundary" },
  { id: "movement.programmes", name: "Movement programmes", module: "src/movement-programmes.js", purpose: "Enrolment-gated movement programmes with honest self-check completion.", since: "2.9.0", status: "active" },
  { id: "movement.calibration", name: "Movement calibration", module: "src/movement-calibration.js", purpose: "Calibration profiles and benchmark sessions for the sandbox (E2 fidelity rung).", since: "2.7.0", status: "active" },
  { id: "edgeguard.engine", name: "Edgeguard engine", module: "src/edgeguard-engine.js", purpose: "Ledge-state study models, weapon gameplans and a seeded offstage gauntlet (wiki-referenced approximation).", since: "9.2.0", status: "honest-boundary" },
  { id: "weapon.throw", name: "Weapon-throw lab", module: "src/weapon-throw.js", purpose: "Documented throw windows (1.0x/0.85x/1.10x, 2-bounce, 11f pickup, 10f fadeout) as labelled study models.", since: "9.2.0", status: "honest-boundary" },
  { id: "scenario.recording", name: "Scenario lab", module: "src/scenario-recording.js", purpose: "Decision scenarios, attempt recording and step-through replays.", since: "2.0.0", status: "active" },
  { id: "stage.striking", name: "Stage striking", module: "src/stage-striking.js", purpose: "Striking study over the documented Ranked 1v1 map set with local stage notes.", since: "8.0.0", status: "honest-boundary" },
  { id: "team.synergy", name: "2v2 synergy", module: "src/team-synergy.js", purpose: "Self-reported duo session aggregation with printed method and S/A/B/C bands.", since: "8.0.0", status: "honest-boundary" },
  { id: "tournament.director", name: "Tournament director", module: "src/tournament-director.js", purpose: "Eight documented bracket formats, seeding, match-conservation and fail-closed result reporting.", since: "9.3.0", status: "active" },
  { id: "practice.league", name: "Practice league", module: "src/practice-league.js", purpose: "Glicko-2 practice ladder verified against Glickman's worked example, with placement gating.", since: "9.3.0", status: "active" },
  { id: "ghost.study", name: "Ghost Studio", module: "src/ghost-study.js", purpose: "Five ghost types over recordings and self-reported habits; experimental anchor overlay.", since: "9.3.0", status: "honest-boundary" },
  { id: "frame.academy", name: "Frame Academy", module: "src/frame-academy.js", purpose: "26-term sourced glossary, frame-time lab and provenance-gated frame-advantage calculator.", since: "9.3.0", status: "active" },
  { id: "device.intelligence", name: "Device intelligence", module: "src/device-intelligence.js", purpose: "Provenance-tagged device/performance reporting; missing sensors UNAVAILABLE, never zero.", since: "9.3.0", status: "honest-boundary" },
  { id: "vod.study", name: "VOD study", module: "src/vod-study.js", purpose: "Curated/public VOD references with nocookie embeds, bookmarks, A-B loops and drill synthesis.", since: "9.0.0", status: "active" },
  { id: "file.hub", name: "Universal File Hub", module: "src/file-hub.js", purpose: "Fail-closed CSV/SRT/VTT/Markdown importers with content sniffing; stores metadata, never executes content.", since: "10.0.0", status: "honest-boundary" },
  { id: "forge.formats", name: "SFS 1.0 format layer", module: "src/forge-formats.js", purpose: "Nine-format registry plus the .forgepack container with real SHA-256 integrity and safe import.", since: "9.3.0", status: "active" },
  { id: "forge.hash", name: "Forge hash", module: "src/forge-hash.js", purpose: "Dependency-free SHA-256 verified byte-for-byte against node:crypto.", since: "9.3.0", status: "active" },
  { id: "global.search", name: "Global search", module: "src/global-search.js", purpose: "Scored content search across knowledge stores for the command palette.", since: "6.0.0", status: "active" },
  { id: "preferences", name: "Preferences", module: "src/preferences.js", purpose: "Accessibility presets (reduced motion, high contrast, density) persisted locally.", since: "6.0.0", status: "active" },
  { id: "notifications", name: "Notifications", module: "src/notifications.js", purpose: "Local-only notification centre; no push, scheduler or telemetry.", since: "5.0.0", status: "active" },
  { id: "feature.flags", name: "Feature flags", module: "src/feature-flags.js", purpose: "Optional surface toggles; honesty boundaries are never flag-gated.", since: "5.0.0", status: "active" },
  { id: "perf.instrumentation", name: "Performance instrumentation", module: "src/perf-instrumentation.js", purpose: "forge.perf.v1 boot/render spans with declared budgets; client-side only.", since: "9.1.0", status: "active" },
  { id: "learning.workflow", name: "Learning workflow", module: "src/learning-workflow.js", purpose: "Study rooms, organisation and review queues for the education layer.", since: "5.0.0", status: "active" },
  { id: "ai.provider", name: "AI provider", module: "src/ai-provider.js", purpose: "Optional provider resolution (z-ai SDK preferred, key endpoint fallback); browser never holds credentials.", since: "6.0.0", status: "optional" },
  { id: "ai.coach", name: "AI coach", module: "src/ai-coach.js", purpose: "Grounded chat context, evidence-validated analyst and structured debrief; fails closed without a provider.", since: "6.0.0", status: "optional" },
  { id: "ai.server.routes", name: "AI server routes", module: "src/ai-server-routes.js", purpose: "Local-server AI endpoints with rate limiting and body caps; output validated before display.", since: "6.0.0", status: "optional" }
]);

/** Validate one engine entry (fail-closed; used by the default registry too). */
export function validateEngineEntry(input) {
  if (!isRecord(input)) throw new Error("engine entry must be an object");
  const entry = {};
  entry.id = boundedText(input.id, 60, "engine id");
  if (!/^[a-z0-9]+([.-][a-z0-9-]+)*$/.test(entry.id)) throw new Error(`engine id "${entry.id}" must be lowercase dotted or simple (e.g. "coach.engine")`);
  entry.name = boundedText(input.name, 80, "engine name");
  entry.module = boundedText(input.module, 120, "engine module");
  if (!/^src\/[a-z0-9./-]+\.js$/.test(entry.module)) throw new Error(`engine module "${entry.module}" must be a src/ relative path ending in .js`);
  entry.purpose = boundedText(input.purpose, 220, "engine purpose");
  entry.since = boundedText(input.since, 12, "engine since");
  if (!/^\d+\.\d+\.\d+$/.test(entry.since)) throw new Error(`engine since "${entry.since}" must be a semver-like version`);
  if (!ENGINE_STATUSES.includes(input.status)) throw new Error(`engine status must be one of ${ENGINE_STATUSES.join(", ")}`);
  entry.status = input.status;
  return Object.freeze(entry);
}

function validateRegistryEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0) throw new Error("a registry without engines is not a registry");
  const seen = new Set();
  const validated = entries.map((entry) => {
    const value = validateEngineEntry(entry);
    if (seen.has(value.id)) throw new Error(`duplicate engine id: "${value.id}"`);
    seen.add(value.id);
    return value;
  });
  return validated;
}

/**
 * Create the ForgeCore runtime: registry + event bus + health snapshot.
 * All state is in-memory; nothing is persisted or networked.
 */
export function createForgeCore({ engines = FORGE_ENGINES, now = new Date() } = {}) {
  const registry = validateRegistryEntries(engines);
  const bootedAt = now instanceof Date ? now : new Date();
  let emitCount = 0;
  let droppedCount = 0;
  const handlerErrorCount = new Map();
  const topicCounts = new Map();
  const history = [];
  const subscriptions = new Map();

  function subscribe(topic, handler) {
    const clean = boundedText(topic, BUS_TOPIC_MAX_CHARS, "bus topic");
    if (typeof handler !== "function") throw new Error("bus handler must be a function");
    if (!subscriptions.has(clean)) subscriptions.set(clean, new Set());
    subscriptions.get(clean).add(handler);
    return function unsubscribe() {
      subscriptions.get(clean)?.delete(handler);
    };
  }

  function emit(topic, payload = {}) {
    const clean = boundedText(topic, BUS_TOPIC_MAX_CHARS, "bus topic");
    if (!isRecord(payload)) throw new Error("bus payload must be an object");
    const serialised = JSON.stringify(payload);
    if (serialised.length > BUS_PAYLOAD_MAX_CHARS) {
      droppedCount += 1;
      throw new Error(`bus payload exceeds the ${BUS_PAYLOAD_MAX_CHARS} character cap (${serialised.length}) — shrink the payload instead of streaming it`);
    }
    emitCount += 1;
    topicCounts.set(clean, (topicCounts.get(clean) ?? 0) + 1);
    const stamp = { seq: emitCount, topic: clean, at: new Date().toISOString(), payload };
    history.push(stamp);
    if (history.length > BUS_HISTORY_CAP) history.shift();
    const handlers = subscriptions.get(clean) ?? new Set();
    for (const handler of handlers) {
      try {
        handler(payload, stamp);
      } catch (error) {
        handlerErrorCount.set(clean, (handlerErrorCount.get(clean) ?? 0) + 1);
        // Handler errors are isolated by contract: captured, counted, never thrown.
      }
    }
    return stamp;
  }

  function snapshot() {
    const byStatus = { active: 0, optional: 0, "honest-boundary": 0 };
    for (const engine of registry) byStatus[engine.status] += 1;
    const topics = [...topicCounts.entries()]
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
    return {
      schema: FORGE_CORE_SCHEMA,
      version: FORGE_CORE_VERSION,
      bootedAt: bootedAt.toISOString(),
      capturedAt: new Date().toISOString(),
      engines: { total: registry.length, byStatus, topics },
      bus: {
        emitted: emitCount,
        dropped: droppedCount,
        subscriptions: [...subscriptions.values()].reduce((sum, set) => sum + set.size, 0),
        handlerErrors: [...handlerErrorCount.entries()].map(([topic, count]) => ({ topic, count })),
        historySize: history.length,
        historyCap: BUS_HISTORY_CAP
      },
      boundaries: FORGE_CORE_BOUNDARIES,
      note: "ForgeCore inventories and routes; it does not own any store. No plugin execution exists in this build."
    };
  }

  return {
    listEngines: () => [...registry],
    getEngine: (id) => registry.find((engine) => engine.id === id) ?? null,
    enginesById: () => registry,
    subscribe,
    emit,
    history: () => [...history],
    snapshot
  };
}

/** The workspace's default ForgeCore instance (created lazily by the shell). */
let defaultCore = null;
export function getForgeCore() {
  if (!defaultCore) defaultCore = createForgeCore({});
  return defaultCore;
}
export function resetForgeCoreForTests() {
  defaultCore = null;
}
