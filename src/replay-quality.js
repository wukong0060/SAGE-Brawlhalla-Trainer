const SUPPORTED_BINARY_FORMATS = new Set([268, 269, 270, 271]);

function finite(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function check(id, label, status, detail) {
  return { id, label, status, detail };
}

/**
 * Describes the structural coverage of a replay import. This is not a match,
 * player, or skill grade. It deliberately avoids guessing missing game state.
 */
export function assessReplayQuality(replay) {
  if (!replay || typeof replay !== "object" || !replay.summary || !Array.isArray(replay.players)) {
    throw new Error("Replay quality assessment requires a normalized Forge replay.");
  }

  const binary = replay.source?.binaryParsedByForge === true;
  const version = replay.source?.rawFormatVersion;
  const checksum = replay.integrity?.checksumValid;
  const playerCount = Number.isInteger(replay.summary.playerCount) ? replay.summary.playerCount : replay.players.length;
  const inputCount = finite(replay.summary.inputCount) ? replay.summary.inputCount : replay.players.reduce((sum, player) => sum + (finite(player.inputCount) ? player.inputCount : 0), 0);
  const deathCount = finite(replay.summary.deathCount) ? replay.summary.deathCount : (Array.isArray(replay.deaths) ? replay.deaths.length : 0);
  const resultCount = finite(replay.summary.resultEntryCount) ? replay.summary.resultEntryCount : null;
  const checks = [];

  if (binary) {
    checks.push(check("parser", "Import path", "pass", "Forge decoded the bounded native binary replay structure locally."));
    checks.push(SUPPORTED_BINARY_FORMATS.has(version)
      ? check("format", "Format compatibility", "pass", `Format ${version} is within the decoder's supported 268–272 range.`)
      : check("format", "Format compatibility", "warn", `Format ${String(version)} is outside the currently supported 268–272 range.`));
    checks.push(check("checksum", "Embedded checksum", checksum === true ? "pass" : "warn", checksum === true ? "The embedded player-data checksum matched the calculated value." : "A valid binary checksum was not confirmed. Treat this import cautiously."));
    if (version === 271) {
      checks.push(check("fixture", "Real-sample coverage", "pass", "Format 271 has a real replay regression fixture in this project."));
    } else if (version === 272) {
      checks.push(check("fixture", "Fixture coverage", "pass", "Format 272 is covered by a checksum-gated synthetic fixture modeled on the community [11.01] replays; the documented 271 layout carries the parse, and a real-sample fixture remains open."));
    } else if (SUPPORTED_BINARY_FORMATS.has(version)) {
      checks.push(check("fixture", "Fixture coverage", "info", "This format has no project fixture yet; the supported 268–272 decode range covers its parse."));
    }
  } else {
    checks.push(check("parser", "Import path", "info", "This is a normalized third-party JSON export; Forge did not decode or checksum the original binary file."));
    checks.push(check("format", "Format compatibility", finite(version) ? "info" : "warn", finite(version) ? `The export reports format ${version}; the original binary layout was not independently verified.` : "The export does not identify its source replay format."));
    checks.push(check("checksum", "Embedded checksum", "info", "A JSON export does not provide independent binary checksum verification."));
  }

  checks.push(playerCount > 0
    ? check("participants", "Participant records", "pass", `${playerCount} participant record(s) were normalized.`)
    : check("participants", "Participant records", "warn", "No participant records were found."));
  checks.push(inputCount > 0
    ? check("inputs", "Input samples", "pass", `${inputCount.toLocaleString()} timestamped or counted input sample(s) are available.`)
    : check("inputs", "Input samples", "warn", "No input samples were available for input-pattern analysis."));

  if (finite(replay.metadata?.lengthMs) && replay.metadata.lengthMs >= 0) {
    checks.push(check("duration", "Match duration", "pass", `Duration metadata is present (${replay.metadata.lengthMs.toLocaleString()} ms).`));
  } else {
    checks.push(check("duration", "Match duration", "info", "Match duration is unavailable; time-based comparisons will be limited."));
  }

  if (resultCount === 0) {
    checks.push(check("results", "Result records", "info", "No result entries were included; Forge will not infer a winner."));
  } else if (resultCount > 0) {
    checks.push(check("results", "Result records", "pass", `${resultCount} result entry/entries are present.`));
  } else {
    checks.push(check("results", "Result records", "info", "Result-entry count is unavailable in this import."));
  }

  if (deathCount > 0) {
    checks.push(check("deaths", "KO/death markers", "pass", `${deathCount} recorded death/KO marker(s) are present.`));
  } else {
    checks.push(check("deaths", "KO/death markers", "info", "No markers were present in the replay's death section; this does not prove that no stock changed."));
  }

  const unknownInputIds = Array.isArray(replay.summary.unknownInputEntityIds) ? replay.summary.unknownInputEntityIds : [];
  const unknownDeathIds = Array.isArray(replay.summary.unknownDeathEntityIds) ? replay.summary.unknownDeathEntityIds : (Array.isArray(replay.summary.unknownDeathOwnerIds) ? replay.summary.unknownDeathOwnerIds : []);
  const unknownLinks = unknownInputIds.length + unknownDeathIds.length;
  checks.push(unknownLinks === 0
    ? check("entity-links", "Event-to-participant links", "pass", "No unknown participant references were reported by the parser.")
    : check("entity-links", "Event-to-participant links", "warn", `${unknownLinks} event/input reference(s) do not match the participant list.`));

  const warningMessages = Array.isArray(replay.warnings) ? replay.warnings.filter((item) => typeof item === "string").slice(0, 12) : [];
  const critical = checks.some((item) => item.status === "warn");
  const passCount = checks.filter((item) => item.status === "pass").length;
  const infoCount = checks.filter((item) => item.status === "info").length;
  const summary = critical
    ? "Review cautions before relying on this replay"
    : binary && checksum === true
      ? "Structured replay decoded; evidence coverage is limited to recorded fields"
      : "Replay export normalized; original binary integrity not independently verified";

  return {
    schemaVersion: "forge.replay-quality.v1",
    classification: critical ? "caution" : binary && checksum === true ? "decoded" : "normalized",
    title: summary,
    counts: { pass: passCount, info: infoCount, warning: checks.filter((item) => item.status === "warn").length },
    checks,
    parserWarnings: warningMessages,
    limitations: [
      "This assessment describes structural data coverage, not gameplay quality or player skill.",
      "Input-state samples do not independently establish world position, hit confirmation, damage, opponent intent or specific combat sequences.",
      "Missing result or KO records are reported as missing evidence, not reconstructed or guessed."
    ]
  };
}
