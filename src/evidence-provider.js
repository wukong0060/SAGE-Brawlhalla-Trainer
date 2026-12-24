/**
 * SAGE FORGE v15.0.0 — Evidence provider interface + clean-win evidence
 * statuses (customer directive "Native Chosen Bot Integration" §5, §7 and
 * the "Chosen AI Capability Correction" §3–§6).
 *
 * Supports exactly these evidence kinds, each with honest provenance:
 *  - user-selected video imports
 *  - user-authorised screen-recording sessions
 *  - supported replay-file imports
 *  - timestamped manual observations
 *
 * Honesty envelope (test-enforced):
 *  - Provenance is immutable: corrections APPEND amendments, never rewrite.
 *  - Replay parsing never claims fields the format does not expose (no
 *    positions, hits, damage or match results from unsupported data).
 *  - Opponent profiles come only from user-supplied evidence; FORGE never
 *    invents or "downloads" opponents, never injects a learned profile into
 *    Chosen, and describes Mimic/Mirror as native Training Mode controls.
 *  - An empty/unknown hit count can never become zero.
 */

export const EVIDENCE_PROVIDER_SCHEMA = "forge.evidence-provider.v1";
export const EVIDENCE_STORAGE_KEY = "forge.evidence-provider.v1";

export const EVIDENCE_KINDS = Object.freeze([
  "video-import",
  "screen-recording",
  "replay-import",
  "manual-observation"
]);

export const CLEAN_WIN_EVIDENCE_STATUSES = Object.freeze([
  "verified",
  "manually_confirmed",
  "provisional",
  "unverified",
  "incomplete"
]);

export const CLEAN_WIN_STATUS_LABELS = Object.freeze({
  verified: "Verified — an authoritative source establishes the zero-hit win",
  manually_confirmed: "Manually confirmed — you reviewed the match and confirmed it",
  provisional: "Provisional — supporting evidence exists but review is pending",
  unverified: "Unverified — the evidence source does not establish the hit count",
  incomplete: "Incomplete — a win was recorded but the hit count is missing"
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cleanId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** What each replay format version actually exposes (honesty boundary). */
export const REPLAY_FORMAT_CAPABILITIES = Object.freeze({
  supportedRange: Object.freeze([268, 269, 270, 271, 272]),
  exposes: Object.freeze(["inputs (timestamped input-state flags)", "match metadata", "checksum"]),
  doesNotExpose: Object.freeze(["positions", "hit counts", "damage values", "confirmed match results"]),
  note: "Replay imports prove inputs happened — nothing else. Hit counts still come from the player or a genuinely authoritative source."
});

function validateEvidenceInput(kind, ref, { consent = false, provenance = {}, confidence = null } = {}) {
  assert(EVIDENCE_KINDS.includes(kind), `kind must be one of: ${EVIDENCE_KINDS.join(", ")}`);
  assert(ref && typeof ref === "object", "ref is required per kind");
  const cleanProvenance = {
    sourceType: String(provenance.sourceType ?? kind).slice(0, 40),
    fileName: String(provenance.fileName ?? ref.fileName ?? "").slice(0, 120),
    recordedAt: typeof provenance.recordedAt === "string" ? provenance.recordedAt : null,
    tool: String(provenance.tool ?? "user-supplied").slice(0, 60)
  };
  const base = {
    kind,
    ref: {},
    provenance: cleanProvenance,
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? Number(confidence.toFixed(2)) : null,
    consent: consent === true
  };
  switch (kind) {
    case "video-import":
      assert(typeof ref.fileName === "string" && ref.fileName.length > 0, "video imports need a fileName");
      base.ref = { fileName: String(ref.fileName).slice(0, 120), sizeBytes: Number.isFinite(ref.sizeBytes) ? Math.round(ref.sizeBytes) : null, durationMs: Number.isFinite(ref.durationMs) ? Math.round(ref.durationMs) : null };
      assert(base.consent, "video analysis needs explicit consent — imports are not analysed silently");
      break;
    case "screen-recording":
      assert(typeof ref.sessionId === "string" && ref.sessionId.length > 0, "screen recordings need the capture sessionId");
      base.ref = { sessionId: String(ref.sessionId).slice(0, 64), startedAt: typeof ref.startedAt === "string" ? ref.startedAt : null, endedAt: typeof ref.endedAt === "string" ? ref.endedAt : null };
      break;
    case "replay-import":
      assert(typeof ref.fileName === "string" && ref.fileName.endsWith(".replay"), "replay imports need a .replay fileName");
      base.ref = { fileName: String(ref.fileName).slice(0, 120), formatVersion: Number.isInteger(ref.formatVersion) ? ref.formatVersion : null };
      if (base.ref.formatVersion !== null) {
        assert(REPLAY_FORMAT_CAPABILITIES.supportedRange.includes(base.ref.formatVersion), `replay format ${base.ref.formatVersion} is outside the decoder's supported range (${REPLAY_FORMAT_CAPABILITIES.supportedRange.join(", ")})`);
      }
      break;
    case "manual-observation":
      assert(Number.isFinite(ref.timestampMs), "manual observations need a timestampMs");
      assert(typeof ref.note === "string" && ref.note.trim().length >= 4, "manual observations need a note of at least 4 characters");
      base.ref = { timestampMs: Math.round(ref.timestampMs), note: String(ref.note).slice(0, 400) };
      break;
    default:
      throw new Error("unreachable");
  }
  return base;
}

export function createEvidenceProvider({ storage = globalThis.localStorage } = {}) {
  const records = [];
  const amendments = new Map(); // evidenceId -> [amendments]
  const attemptLinks = [];     // { evidenceId, attemptId, linkedAt }

  // Restore persisted evidence (bounded).
  try {
    const raw = storage?.getItem(EVIDENCE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.records)) records.push(...parsed.records.slice(-60));
    if (parsed && Array.isArray(parsed.attemptLinks)) attemptLinks.push(...parsed.attemptLinks.slice(-120));
    for (const record of records) amendments.set(record.evidenceId, []);
  } catch { /* fresh provider */ }

  function persist() {
    try {
      storage?.setItem(EVIDENCE_STORAGE_KEY, JSON.stringify({
        schema: EVIDENCE_PROVIDER_SCHEMA,
        records: records.slice(-60),
        attemptLinks: attemptLinks.slice(-120)
      }));
    } catch { /* storage unavailable — session-only */ }
  }

  return {
    /** Register one evidence item; provenance is frozen at registration. */
    register(input) {
      const validated = validateEvidenceInput(input.kind, input.ref, input);
      const record = Object.freeze({
        schema: EVIDENCE_PROVIDER_SCHEMA,
        evidenceId: cleanId("ev"),
        createdAt: new Date().toISOString(),
        ...validated
      });
      records.push(record);
      amendments.set(record.evidenceId, []);
      persist();
      return record;
    },

    /**
     * Amend one record (append-only). The original stays untouched; the
     * amendment carries the reason and the corrected fields.
     */
    amendEvidence(evidenceId, { reason, patch = {} } = {}) {
      const record = records.find((row) => row.evidenceId === evidenceId);
      assert(record, `unknown evidence id "${evidenceId}"`);
      assert(typeof reason === "string" && reason.trim().length >= 4, "amendments need a reason of at least 4 characters");
      const amendment = {
        amendmentId: cleanId("amd"),
        evidenceId,
        reason: String(reason).slice(0, 300),
        patch: Object.fromEntries(Object.entries(patch).slice(0, 6).map(([key, value]) => [String(key).slice(0, 30), typeof value === "string" ? value.slice(0, 200) : value])),
        amendedAt: new Date().toISOString()
      };
      amendments.get(evidenceId).push(amendment);
      return { original: record, amendment };
    },

    /** Link evidence to a Chosen Path attempt (the Attempt Desk ref shape). */
    attachToAttempt(evidenceId, attemptId) {
      const record = records.find((row) => row.evidenceId === evidenceId);
      assert(record, `unknown evidence id "${evidenceId}"`);
      assert(typeof attemptId === "string" && attemptId.length > 0, "attemptId is required");
      const link = {
        evidenceId,
        attemptId: attemptId.slice(0, 64),
        linkedAt: new Date().toISOString(),
        /** The shape chosen-journey's evidenceRefs accepts. */
        ref: { sourceType: record.provenance.sourceType, refId: record.evidenceId, note: record.provenance.fileName || record.ref.note || record.kind, consent: record.consent }
      };
      attemptLinks.push(link);
      persist();
      return link;
    },

    linksForAttempt(attemptId) {
      return attemptLinks.filter((link) => link.attemptId === attemptId).map((link) => ({ ...link }));
    },

    query({ kind = null, limit = 50 } = {}) {
      return records
        .filter((record) => (kind === null ? true : record.kind === kind))
        .slice(-limit)
        .map((record) => ({ ...record, amendments: amendments.get(record.evidenceId) ?? [] }));
    },

    /**
     * The clean-win evidence status (directive §7). Five honest states; a
     * win with an empty/unknown hit count is NEVER zero and therefore never
     * "verified".
     */
    cleanWinEvidenceStatus({ result, hitCount, hitCountSource, verificationState = null }) {
      if (result !== "win") return { status: null, reason: "not a win — the clean-win statuses only describe wins" };
      if (hitCount === null || hitCount === undefined) {
        return { status: "incomplete", reason: CLEAN_WIN_STATUS_LABELS.incomplete };
      }
      if (hitCountSource === "supported_telemetry") {
        return { status: "verified", reason: CLEAN_WIN_STATUS_LABELS.verified };
      }
      if (hitCountSource === "video_reviewed_player_confirmed") {
        return verificationState === "needs_review"
          ? { status: "provisional", reason: "video-reviewed, but the record is flagged needs_review — provisional until the review lands" }
          : { status: "manually_confirmed", reason: CLEAN_WIN_STATUS_LABELS.manually_confirmed };
      }
      if (hitCountSource === "player_confirmed") {
        return { status: "manually_confirmed", reason: CLEAN_WIN_STATUS_LABELS.manually_confirmed };
      }
      return { status: "unverified", reason: CLEAN_WIN_STATUS_LABELS.unverified };
    },

    snapshot() {
      return {
        schema: EVIDENCE_PROVIDER_SCHEMA,
        records: records.length,
        links: attemptLinks.length,
        kinds: EVIDENCE_KINDS,
        replayBoundary: REPLAY_FORMAT_CAPABILITIES,
        opponentIntelligenceBoundary: "Opponent profiles are built ONLY from user-supplied evidence here. FORGE never downloads, invents, or injects opponents into the native Chosen AI; Mimic and Mirror are native Training Mode behaviours, not imports."
      };
    }
  };
}
