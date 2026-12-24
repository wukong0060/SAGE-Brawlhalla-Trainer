/**
 * SAGE FORGE v12.3.0 — Unified AI Coach workspace ("One Coach" redesign).
 *
 * Implements the AI Coach Screenshot Design Specification:
 *  - ONE conversation interface (spec §3C): the old Forge AI dock and the
 *    Hattori companion chat merge here — a single log, a single composer,
 *    clear speaker identity, expandable evidence, an honest empty state.
 *  - Three coaching routes (spec §3B): Adaptive AI (the configured provider
 *    through the local Forge server), Offline Mentor (the deterministic
 *    companion engine), Auto (offline-first with an honest escalation to the
 *    provider when the library cannot answer).
 *  - Four quick actions (spec §3D), each wired to a real workflow over the
 *    workspace stores — never decorative.
 *  - Right information rail (spec §3E): Player Snapshot, Recent Activity,
 *    Current Training Focus. Every value comes from a real store or prints
 *    an honest "not available" state — no invented ranks, win rates or
 *    percentages (spec §8).
 *  - A Training Focus section (spec §3F) connecting the conversation to the
 *    Training Dojo programme.
 *
 * Honesty contract: AI replies are labelled interpretations with the model
 * named only from the status payload; the offline mentor is never disabled
 * because a provider is missing; workspace actions (reminders, timers,
 * memory) stay on-device in every route; chat history lives in memory only.
 */

import {
  fetchAiStatus,
  postCoachChat,
  postAnalystRequest,
  postDebriefRequest,
  SERVER_UNREACHABLE_LABEL,
  NOT_CONFIGURED_LABEL,
  INTERPRETATION_NOTE,
  MEMORY_ONLY_NOTE,
  FAIL_CLOSED_NOTE
} from "./ai-ui.js";
import { routeIntent } from "./companion/engine.js";
import { COMPANION_KNOWLEDGE_ENTRIES, KNOWLEDGE_TIERS } from "./companion/knowledge.js";

export const COACH_ROUTES = Object.freeze(["adaptive", "offline", "auto"]);
export const DEFAULT_COACH_ROUTE = "auto";

/** Intents the deterministic engine fully owns — local workspace actions. */
const DETERMINISTIC_INTENTS = Object.freeze(new Set([
  "greet", "help", "reminder", "timer", "reminder-list", "reminder-cancel",
  "memory-store", "memory-recall", "tip", "focus",
  // v14.0.0 workflow pointers — absorbed from the retired floating-chat brain
  "workflow-warmup", "workflow-tilt", "workflow-combos", "workflow-competitive",
  "workflow-dodge", "workflow-journey"
]));

const QUICK_ACTIONS = Object.freeze([
  { id: "review-match", icon: "▶", label: "Analyze My Last Match" },
  { id: "find-weaknesses", icon: "⌕", label: "Find My Weaknesses" },
  { id: "build-session", icon: "◎", label: "Create a Training Plan" },
  { id: "explain-concept", icon: "✦", label: "Ask Hattori" }
]);

/** Minimal markdown: escape first, then **bold** + paragraphs. */
function renderRich(escapeHtml, text) {
  const escaped = escapeHtml(String(text ?? ""));
  const withBold = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return withBold.split(/\n{2,}/).map((part) => `<p>${part.replace(/\n/g, "<br>")}</p>`).join("");
}

function conceptTopics() {
  const topics = [];
  const seen = new Set();
  for (const entry of COMPANION_KNOWLEDGE_ENTRIES) {
    if (topics.length >= 8) break;
    if (seen.has(entry.topic)) continue;
    if (!["brawlhalla-systems", "gaming-fundamentals", "training-science"].includes(entry.domain)) continue;
    seen.add(entry.topic);
    topics.push({ topic: entry.topic, id: entry.id });
  }
  return topics;
}

export function initCoachView(deps = {}) {
  const root = deps.conversationRoot ?? document.querySelector("#forge-ai-dock");
  if (!root) return null;
  const escapeHtml = deps.escapeHtml ?? ((value) => String(value));
  const navigate = typeof deps.navigate === "function" ? deps.navigate : () => {};
  const client = deps.client ?? {};
  const companion = deps.companion ?? null;
  const getData = typeof deps.getCoachData === "function" ? deps.getCoachData : () => null;

  let route = DEFAULT_COACH_ROUTE;
  let status = null;
  let busy = false;
  let aiHistory = [];
  let courseContext = null;

  /* ---------------- skeleton (v14.0.0 — the artwork's workspace now has
     three REAL sub-pages: Conversation, Analysis, Progress. The conversation
     keeps the v12.5 artboard (welcome card, quick actions, one composer,
     powered-by footer); the two new panels render only real store data with
     honest empty states; the route pills dock into the page tab bar when
     that host exists) ---------------- */
  root.innerHTML = `
    <nav class="coach-subtabs" id="coach-subtabs" aria-label="AI Coach sub-pages">
      <button type="button" class="coach-subtab is-active" data-coach-sub="conversation" aria-selected="true">Conversation</button>
      <button type="button" class="coach-subtab" data-coach-sub="analysis" aria-selected="false">Analysis</button>
      <button type="button" class="coach-subtab" data-coach-sub="progress" aria-selected="false">Progress</button>
    </nav>
    <div class="coach-subview is-active" id="coach-sub-conversation">
    <div class="coach-welcome" id="coach-welcome">
      <img class="coach-welcome-avatar" src="assets/img/atlas/hattori.webp" alt="Hattori — official Brawlhalla legend portrait (© Blue Mammoth Games / Ubisoft), used as the coach avatar in this local training tool" loading="lazy">
      <div class="coach-welcome-copy">
        <h2 id="coach-welcome-line">Welcome back.</h2>
        <p>Let's analyze your gameplay, identify key weaknesses, and build a training plan — from your own local evidence. Nothing is invented, nothing leaves this device.</p>
        <small class="coach-welcome-provenance">Coach avatar: official Brawlhalla Hattori portrait (© Blue Mammoth Games / Ubisoft) — local training use, not an official Brawlhalla product.</small>
      </div>
    </div>
    <div class="coach-route-bar" id="coach-route-bar">
      <div class="coach-modes" role="group" aria-label="Coaching route">
        <button type="button" class="coach-mode-btn" data-route="adaptive" title="Your configured provider through the local Forge server"><span class="coach-mode-icon">✦</span>Adaptive AI</button>
        <button type="button" class="coach-mode-btn" data-route="offline" title="Deterministic offline mentor — no provider needed"><span class="coach-mode-icon">☰</span>Offline Mentor</button>
        <button type="button" class="coach-mode-btn" data-route="auto" title="Offline first; escalates to the provider when the library cannot answer"><span class="coach-mode-icon">⚡</span>Auto</button>
      </div>
      <span class="ai-status-chip" id="ai-status-chip">CHECKING…</span>
    </div>
    <p class="coach-route-note" id="coach-route-note" role="status">Checking the local Forge server…</p>
    <div class="ai-chat-log coach-msg-log" id="coach-msg-log" aria-live="polite"></div>
    <div class="coach-quick-shell" aria-label="Quick actions">
      <div class="coach-quick-head"><strong>Quick Actions</strong><small>Each one runs a real workspace workflow</small></div>
      <div class="coach-quick-row" id="coach-quick-row">
        ${QUICK_ACTIONS.map((action, index) => `<button type="button" class="coach-quick-btn${index === 0 ? " is-featured" : ""}" data-quick-action="${action.id}"><span class="coach-quick-icon">${action.icon}</span><span class="coach-quick-label">${escapeHtml(action.label)}</span></button>`).join("")}
      </div>
    </div>
    <div class="coach-concept-row" id="coach-concept-row" hidden aria-label="Concept suggestions"></div>
    <div class="ai-dock-result" id="ai-dock-result" hidden></div>
    <form class="ai-chat-form coach-composer" id="coach-composer-form">
      <label class="sr-only" for="coach-input">Ask your coach</label>
      <input id="coach-input" type="text" maxlength="2000" autocomplete="off" placeholder="Ask me anything about Brawlhalla…">
      <div class="coach-composer-bar">
        <div class="coach-composer-tools" aria-label="Coach shortcuts">
          <button type="button" class="coach-tool-btn" data-view="replays" title="Import a replay — opens the Replay Studio">⧉</button>
          <button type="button" class="coach-tool-btn" data-view="watch" title="Open the replay data player">▤</button>
          <button type="button" class="coach-tool-btn" data-view="intelligence" title="Open pattern analysis">▥</button>
        </div>
        <button class="coach-send-btn" type="submit" id="coach-send" aria-label="Send">➤</button>
      </div>
    </form>
    <p class="coach-power-line"><span aria-hidden="true">✦</span> FORGE AI is powered by advanced analysis and real coaching logic.</p>
    <div class="coach-context-row" id="coach-context-row"></div>
    <div class="coach-composer-foot">
      <button class="button button-quiet button-small" id="ai-analyst-run" type="button">One-focus analyst ↗</button>
      <button class="button button-quiet button-small" id="ai-debrief-run" type="button">Replay debrief</button>
      <button class="button button-quiet button-small" id="coach-chat-clear" type="button" title="Clear the in-memory chat">Clear</button>
      <small class="coach-boundary">${escapeHtml("Workspace actions (reminders, timers, memory) stay on this device in every route. ")}${escapeHtml(MEMORY_ONLY_NOTE)}</small>
    </div>
    </div><!-- /coach-sub-conversation -->
    <div class="coach-subview" id="coach-sub-analysis" hidden></div>
    <div class="coach-subview" id="coach-sub-progress" hidden></div>
  `;

  /* v12.5.0: the route pills dock into the page-level tab bar (host may be
     absent in embedded harnesses — then the bar stays inside the dock). */
  const routeBarHost = document.querySelector("#coach-mode-dock");
  const routeBarNode = root.querySelector("#coach-route-bar");
  if (routeBarHost && routeBarNode) routeBarHost.append(routeBarNode);

  /* Elements inside the (possibly moved) route bar are resolved through it,
     not through the dock root. */
  const modeScope = routeBarNode ?? root;
  const chip = modeScope.querySelector("#ai-status-chip");
  const routeNote = root.querySelector("#coach-route-note");
  const contextRow = root.querySelector("#coach-context-row");
  const log = root.querySelector("#coach-msg-log");
  const quickRow = root.querySelector("#coach-quick-row");
  const conceptRow = root.querySelector("#coach-concept-row");
  const result = root.querySelector("#ai-dock-result");
  const form = root.querySelector("#coach-composer-form");
  const input = root.querySelector("#coach-input");
  const send = root.querySelector("#coach-send");
  const analystButton = root.querySelector("#ai-analyst-run");
  const debriefButton = root.querySelector("#ai-debrief-run");
  const clearButton = root.querySelector("#coach-chat-clear");

  /* ---------------- message rendering ---------------- */

  /** The at-rest conversation is one honest line — the artwork shows the
      welcome card, quick actions and composer, not a pre-seeded chat. */
  function routeLabel(kind) {
    if (kind === "user") return "You";
    if (kind === "error") return "Forge server";
    if (kind === "ai") return "Hattori · AI";
    if (kind === "system") return "Coach";
    return "Hattori · Offline Mentor";
  }

  function pushMessage(kind, content, { note = "", citations = null } = {}) {
    const empty = log.querySelector(".coach-empty-state");
    if (empty) empty.remove();
    const bubble = document.createElement("div");
    bubble.className = `ai-chat-message ai-chat-${kind === "system" ? "assistant" : kind}`;
    if (kind === "system") bubble.classList.add("coach-system");
    const who = routeLabel(kind);
    bubble.innerHTML = `<span class="ai-chat-who">${escapeHtml(who)}</span><div class="coach-msg-body"></div>`;
    bubble.querySelector(".coach-msg-body").innerHTML = renderRich(escapeHtml, content);
    if (Array.isArray(citations) && citations.length) {
      const rows = citations.map((citation) => `<li><span class="coach-cite-id">${escapeHtml(citation.id)}</span> ${escapeHtml(citation.topic ?? "")} — ${escapeHtml(KNOWLEDGE_TIERS[citation.tier]?.label ?? citation.tier ?? "")}</li>`).join("");
      bubble.insertAdjacentHTML("beforeend", `<details class="coach-evidence"><summary>Cited sources (${citations.length})</summary><ul>${rows}</ul></details>`);
    }
    if (note) bubble.insertAdjacentHTML("beforeend", `<small class="coach-msg-note">${escapeHtml(note)}</small>`);
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
  }

  function renderEmptyState() {
    log.innerHTML = `
      <div class="coach-empty-state coach-empty-compact">
        <span>Ask about a match, a decision, a weapon concept, or your next session — the Offline Mentor answers from the provenance-tagged local library, Adaptive AI adds labelled interpretation, and "help" lists everything the offline coach can do.</span>
      </div>`;
  }

  /* ---------------- route state ---------------- */

  function providerReady() {
    return Boolean(status?.reachable && status?.configured);
  }

  function renderRouteState() {
    modeScope.querySelectorAll(".coach-mode-btn").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.route === route);
      button.setAttribute("aria-pressed", String(button.dataset.route === route));
    });
    if (!status) {
      chip.textContent = SERVER_UNREACHABLE_LABEL;
      chip.classList.remove("ai-status-on");
      chip.classList.add("ai-status-off");
    } else if (status.configured) {
      chip.textContent = `ONLINE · ${status.model ?? "model"}`;
      chip.classList.add("ai-status-on");
      chip.classList.remove("ai-status-off");
    } else {
      chip.textContent = NOT_CONFIGURED_LABEL;
      chip.classList.remove("ai-status-on");
      chip.classList.add("ai-status-off");
    }
    // keep the dashboard deck chip and the sidebar nav badge honest (the
    // contract the old dock owned — never claim ON without a real provider)
    const deckChip = document.querySelector("#deck-chip-ai");
    if (deckChip) {
      deckChip.textContent = !status ? "⌁ AI OFFLINE" : status.configured ? `⌁ AI ONLINE · ${status.model ?? ""}` : "⌁ AI OFF";
      deckChip.classList.toggle("deck-chip-off", !(status?.configured));
    }
    const navChip = document.querySelector("#nav-ai-state");
    if (navChip) {
      navChip.textContent = status?.configured ? "ON" : "⌁";
      navChip.classList.toggle("nav-state-active", status?.configured === true);
      navChip.classList.toggle("nav-state-limited", status?.configured !== true);
    }
    const notes = {
      adaptive: providerReady()
        ? "Route: Adaptive AI — your configured provider answers through the local Forge server. Replies are AI interpretation grounded in the workspace bundle."
        : "Adaptive AI needs a provider configured on the local Forge server (Settings → AI provider). The Offline Mentor and Auto routes keep working — workspace actions stay local in every route.",
      offline: "Route: Offline Mentor — the deterministic coach answers from the provenance-tagged library, your reminders and your local memory. No provider needed, nothing leaves this device.",
      auto: providerReady()
        ? "Route: Auto — coaching intents and workspace actions answer offline; open questions the library cannot answer go to your configured provider, labelled as interpretation."
        : "Route: Auto — the Offline Mentor answers everything until a provider is configured. Nothing is pretended."
    };
    routeNote.textContent = notes[route] ?? notes.auto;
    routeNote.classList.toggle("coach-route-warn", route === "adaptive" && !providerReady());
    const composerDisabled = route === "adaptive" && !providerReady();
    input.disabled = composerDisabled;
    send.disabled = composerDisabled;
    // the artwork's composer line is part of the exact-match contract
    input.placeholder = composerDisabled
      ? "Adaptive AI is unconfigured — switch to Offline Mentor or Auto to keep talking…"
      : "Ask me anything about Brawlhalla…";
    analystButton.disabled = !providerReady();
    analystButton.title = providerReady() ? "" : "The one-focus analyst needs a configured provider.";
    const replayReady = Boolean(deps.hasReplay?.());
    debriefButton.disabled = !providerReady() || !replayReady;
    debriefButton.title = replayReady ? "" : "Import a replay first — a debrief needs verified import facts.";
  }

  function renderContextRow() {
    const data = getData();
    const chips = [];
    const replay = data?.context?.replay;
    chips.push(replay
      ? `<button type="button" class="coach-context-chip is-live" data-view="watch" title="Open the Replay Studio">▤ ${escapeHtml(replay.label)}</button>`
      : `<span class="coach-context-chip is-empty">No replay loaded this session</span>`);
    const report = data?.context?.latestReport;
    chips.push(report
      ? `<button type="button" class="coach-context-chip is-live" data-view="notebook" title="Open the Match Vault">▣ ${escapeHtml(report.label)}</button>`
      : `<span class="coach-context-chip is-empty">No saved match report</span>`);
    const focus = data?.context?.focus;
    chips.push(focus
      ? `<button type="button" class="coach-context-chip is-live" data-view="progress" title="Open the focus ledger">◎ Focus set: ${escapeHtml(focus.label)}</button>`
      : `<span class="coach-context-chip is-empty">No active focus</span>`);
    contextRow.innerHTML = chips.join("");
  }

  /* ---------------- send pipeline ---------------- */

  async function askProvider(questionText) {
    const personaMode = companion?.getStates?.().companionState?.personalityMode ?? null;
    const outcome = await postCoachChat({
      messages: [...aiHistory, { role: "user", content: questionText }],
      bundle: deps.buildChatBundle?.() ?? {},
      personaMode: typeof personaMode === "string" ? personaMode : undefined
    });
    if (outcome.kind === "ok") {
      aiHistory.push({ role: "user", content: questionText });
      aiHistory.push({ role: "assistant", content: outcome.reply });
      const modeNote = outcome.persona?.mode ? ` · ${outcome.persona.mode} mode` : "";
      pushMessage("ai", outcome.reply, { note: `${INTERPRETATION_NOTE}${modeNote}` });
    } else if (outcome.kind === "unconfigured") {
      pushMessage("error", outcome.message, "The Offline Mentor and Auto routes keep working without a provider.");
    } else if (outcome.kind === "invalid") {
      pushMessage("error", `${outcome.message || "The reply failed validation."} The reply was discarded by ${FAIL_CLOSED_NOTE} and is not shown.`, "The rule-based coach stays active.");
    } else {
      pushMessage("error", outcome.message);
    }
    return outcome.kind === "ok";
  }

  async function submit(text) {
    const question = String(text ?? "").trim();
    if (!question || busy) return;
    pushMessage("user", question);
    busy = true;
    send.disabled = true;
    try {
      const intent = routeIntent(question);
      const wantsProvider = route === "adaptive" || (route === "auto" && !DETERMINISTIC_INTENTS.has(intent));
      if (wantsProvider && providerReady()) {
        await askProvider(question);
      } else if (wantsProvider && route === "adaptive") {
        pushMessage("error", "Adaptive AI is unconfigured on this Forge server. Switch to Offline Mentor or Auto — both keep working without a provider.", "");
      } else {
        const offline = companion?.submitOffline?.(question);
        if (!offline) {
          pushMessage("offline", "Nothing came back from the offline engine for that. Try \"help\" to see what I answer.", "");
        } else if (route === "auto" && !DETERMINISTIC_INTENTS.has(intent) && !offline.citations?.length && providerReady()) {
          // Auto escalation: the library could not answer an open question —
          // say so, then let the configured provider try, labelled as AI.
          pushMessage("offline", offline.reply, { note: "Auto: the offline library had no cited answer for that — asking your configured provider next." });
          await askProvider(question);
        } else {
          pushMessage("offline", offline.reply, { citations: offline.citations?.length ? offline.citations : null });
        }
      }
    } finally {
      busy = false;
      renderRouteState();
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (input.disabled) return;
    const value = input.value;
    input.value = "";
    setCourseContext(null);
    submit(value);
  });

  /* ---------------- The Chosen Path context (ARC-009): the chapter's
     "Ask Hattori" action opens THIS conversation — never a second surface —
     pre-fills the composer with the chapter's question, and shows an honest
     removable context chip above the composer. The pre-filled question
     itself carries the course context into the one transcript. */
  const contextChip = document.createElement("div");
  contextChip.className = "coach-course-context";
  contextChip.id = "coach-course-context";
  contextChip.hidden = true;
  contextChip.setAttribute("role", "status");
  form.parentNode.insertBefore(contextChip, form);

  function setCourseContext(context) {
    courseContext = context;
    if (!context) {
      contextChip.hidden = true;
      contextChip.innerHTML = "";
      return;
    }
    contextChip.hidden = false;
    contextChip.innerHTML = `
      <span class="coach-course-context-label">THE CHOSEN PATH · CHAPTER CONTEXT</span>
      <strong>${escapeHtml(context.title)}</strong>
      <span>${escapeHtml(context.summary)}</span>
      <button type="button" class="coach-course-context-clear" title="Clear the chapter context" aria-label="Clear the chapter context">✕</button>`;
    contextChip.querySelector(".coach-course-context-clear")?.addEventListener("click", () => setCourseContext(null));
  }

  window.addEventListener("forge:coach-course-context", (event) => {
    const detail = event.detail ?? {};
    if (!detail.title || !detail.question) return;
    setCourseContext(detail);
    if (route === "adaptive") route = "auto"; // the course guidance must work offline-first
    renderRouteState();
    input.value = String(detail.question).slice(0, 2000);
    setCoachSubView("conversation");
    input.focus();
  });

  window.addEventListener("forge:coach-focus-composer", () => {
    setCoachSubView("conversation");
    input.focus();
  });

  modeScope.querySelectorAll(".coach-mode-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.dataset.route;
      if (!COACH_ROUTES.includes(next) || next === route) return;
      route = next;
      renderRouteState();
      pushMessage("system", `Route switched to ${modeScope.querySelector(`.coach-mode-btn[data-route="${next}"]`).textContent.trim()}.`, "");
    });
  });

  clearButton.addEventListener("click", () => {
    aiHistory = [];
    result.hidden = true;
    result.innerHTML = "";
    renderEmptyState();
    pushMessage("system", "Chat cleared. History is memory-only; nothing was saved.", "");
  });

  /* delegated navigation for chips, links and workflow buttons; the
     "More" module tile opens the global command palette. */
  for (const host of [root, deps.railRoot, deps.focusRoot]) {
    if (!host) continue;
    host.addEventListener("click", (event) => {
      const more = event.target.closest("[data-module-more]");
      if (more) {
        document.querySelector("#command-open")?.click();
        return;
      }
      const target = event.target.closest("[data-view]");
      if (target) navigate(target.dataset.view);
    });
  }

  /* ---------------- quick actions (real workflows, spec §3D) ---------------- */

  function composeLatestReview() {
    const data = getData();
    const lines = [];
    const report = data?.context?.latestReport?.raw;
    const replay = data?.context?.replay;
    if (!report && !replay) {
      pushMessage("offline", [
        "Nothing to review yet — no saved match report and no replay loaded in this session.",
        "→ One next action: import a replay in Replay Studio (destination 04), save a Match Vault report, then run this again."
      ].join("\n\n"), "");
      return;
    }
    if (report) {
      lines.push(`**Latest stored report:** ${report.title} (${String(report.createdAt ?? "").slice(0, 10) || "date unavailable"}).`);
      const findings = Array.isArray(report.findings) ? report.findings.filter((item) => item.heading && item.body).slice(0, 3) : [];
      if (findings.length) {
        lines.push("Its recorded findings:\n" + findings.map((item) => `· [${item.tag}] ${item.heading}`).join("\n"));
      } else {
        lines.push("The report holds no written findings yet.");
      }
      const annotationCount = Array.isArray(report.annotations) ? report.annotations.length : 0;
      if (annotationCount) lines.push(`Annotation lines on the report: ${annotationCount}.`);
    } else {
      lines.push("**Loaded replay:** " + replay.label + ".");
      if (replay.detail) lines.push(replay.detail);
    }
    lines.push("→ One next action: pick the one finding that repeats across matches and turn it into this week's focus.");
    pushMessage("offline", lines.join("\n\n"), { note: "Composed locally from your stored records — no interpretation added." });
    if (providerReady() && route !== "offline") {
      pushMessage("system", "Provider configured — requesting an AI interpretation of the same records (labelled, not stored).", "");
      askProvider("Review my latest stored match evidence and name one recurring issue with its evidence. Keep to what the bundle records; no invented events.");
    }
  }

  function composeWeaknesses() {
    const data = getData();
    const rows = Array.isArray(data?.weaknesses) ? data.weaknesses : [];
    if (!rows.length) {
      pushMessage("offline", [
        "No recorded tendency observations or written hypotheses yet — I will not invent weaknesses.",
        "→ One next action: save a tendency observation in Match Intelligence (Pattern analysis) against a Match Vault report, or tag a report finding as HYPOTHESIS."
      ].join("\n\n"), "");
      return;
    }
    const listed = rows.slice(0, 5).map((row) => `· **${row.statement}** — ${row.meta}`);
    pushMessage("offline", [
      "Recorded patterns from your own observations (user-authored; Forge does not auto-detect intent):",
      ...listed,
      "→ One next action: choose the pattern with the most evidence attached and drill it this session."
    ].join("\n\n"), "");
  }

  function composeSession() {
    const data = getData();
    const focus = data?.focusSection;
    if (!focus?.hasFocus) {
      pushMessage("offline", [
        "No active focus is set, so a session plan would be invention — the Training Director builds one from your evidence instead.",
        "→ One next action: open the Training Lab (destination 03) and accept the proposed focus."
      ].join("\n\n"), "");
      return;
    }
    const lines = [
      `**Session objective:** ${focus.statement}${focus.category ? ` (${focus.category})` : ""}.`,
      `**Why this:** ${focus.rationale}`,
      `**Primary drill:** ${focus.drill}`,
      focus.criterion ? `**Success criterion:** ${focus.criterion}` : null,
      focus.reviewDue ? "**Review state:** the previous focus is still awaiting its review line — the Director paused new advice until you log it." : null,
      "→ One next action: run the drill, then write the one-line review in the focus ledger."
    ].filter(Boolean);
    pushMessage("offline", lines.join("\n\n"), { note: "Built from the Training Director's stored focus — no invented percentages." });
  }

  function toggleConceptRow() {
    if (!conceptRow.hidden) {
      conceptRow.hidden = true;
      conceptRow.innerHTML = "";
      return;
    }
    const topics = conceptTopics();
    conceptRow.innerHTML = topics.length
      ? `${topics.map((item) => `<button type="button" class="ai-quick-chip" data-concept="${escapeHtml(item.topic)}">${escapeHtml(item.topic)}</button>`).join("")}`
      : `<span class="coach-context-chip is-empty">The library index is empty — nothing to explain yet.</span>`;
    conceptRow.hidden = false;
  }

  quickRow.addEventListener("click", (event) => {
    const button = event.target.closest("[data-quick-action]");
    if (!button) return;
    const id = button.dataset.quickAction;
    if (id === "review-match") composeLatestReview();
    else if (id === "find-weaknesses") composeWeaknesses();
    else if (id === "build-session") composeSession();
    else if (id === "explain-concept") {
      toggleConceptRow();
      input.focus({ preventScroll: true });
    }
  });

  conceptRow.addEventListener("click", (event) => {
    const button = event.target.closest("[data-concept]");
    if (!button) return;
    conceptRow.hidden = true;
    conceptRow.innerHTML = "";
    submit(`What is ${button.dataset.concept}?`);
  });

  /* ---------------- analyst + debrief (kept features, spec §7) ---------------- */

  function evidenceLabel(id) {
    const entry = deps.findEvidence?.(id);
    return entry ? entry.label : id;
  }

  function renderRecommendation(recommendation) {
    const focus = recommendation?.focus ?? {};
    const evidence = Array.isArray(recommendation?.evidence) ? recommendation.evidence : [];
    result.hidden = false;
    result.innerHTML = `
      <article class="ai-rec-card">
        <div class="ai-rec-top"><span class="eyebrow">AI RECOMMENDATION · ${escapeHtml(String(recommendation.confidence ?? "?").toUpperCase())} CONFIDENCE</span><span class="label label-muted">${escapeHtml(String(focus.category ?? "general"))}</span></div>
        <strong>${escapeHtml(String(focus.statement ?? "—"))}</strong>
        <p class="ai-rec-obs">${escapeHtml(String(recommendation.observation ?? ""))}</p>
        <p class="ai-rec-int">${escapeHtml(String(recommendation.interpretation ?? ""))}</p>
        <div class="ai-rec-evidence">${evidence.length ? evidence.map((item) => `<span class="ai-evidence-chip" title="${escapeHtml(item.id)}">${escapeHtml(item.kind)}: ${escapeHtml(evidenceLabel(item.id))}</span>`).join("") : `<span class="ai-evidence-chip ai-evidence-none">no registered evidence cited</span>`}</div>
        <div class="ai-rec-foot">
          <button class="button button-primary" id="ai-rec-apply" type="button">Use as the one focus</button>
          <small>Success check: ${escapeHtml(String(recommendation.successCriterion ?? "—"))}</small>
        </div>
      </article>`;
    result.querySelector("#ai-rec-apply")?.addEventListener("click", () => {
      deps.onAnalystFocus?.(recommendation);
      result.querySelector(".ai-rec-foot")?.insertAdjacentHTML("beforeend", `<p class="ai-rec-applied">Applied locally — review it any time from the focus panel.</p>`);
    });
    result.scrollIntoView?.({ block: "nearest" });
  }

  analystButton.addEventListener("click", async () => {
    if (busy || !providerReady()) return;
    busy = true;
    analystButton.disabled = true;
    result.hidden = false;
    result.innerHTML = `<p class="ai-dock-pending">Reading the workspace bundle and asking for exactly one focus…</p>`;
    try {
      const outcome = await postAnalystRequest(deps.buildAnalystBundle?.() ?? {});
      if (outcome.kind === "ok") renderRecommendation(outcome.recommendation);
      else if (outcome.kind === "invalid") result.innerHTML = `<div class="ai-reject-card"><strong>Discarded by fail-closed validation.</strong><p>The model reply broke the evidence contract (${(outcome.errors ?? []).length} issue${(outcome.errors ?? []).length === 1 ? "" : "s"}) and was not shown. The rule-based focus stays active.</p></div>`;
      else result.innerHTML = `<div class="ai-reject-card"><strong>Analyst unavailable.</strong><p>${escapeHtml(outcome.message)}</p></div>`;
    } finally {
      busy = false;
      renderRouteState();
    }
  });

  function renderDebrief(debrief) {
    const observations = Array.isArray(debrief.observations) ? debrief.observations : [];
    const hypotheses = Array.isArray(debrief.hypotheses) ? debrief.hypotheses : [];
    result.hidden = false;
    result.innerHTML = `
      <article class="ai-debrief-card">
        <div class="ai-rec-top"><span class="eyebrow">AI REPLAY DEBRIEF · ${escapeHtml(String(debrief.confidence ?? "?").toUpperCase())} CONFIDENCE</span><span class="label label-muted">${escapeHtml(String(debrief.schema ?? "forge.debrief.v1"))}</span></div>
        <strong>${escapeHtml(String(debrief.headline ?? ""))}</strong>
        <div class="ai-debrief-section"><h4>Observations</h4>
          ${observations.map((item) => `<div class="ai-debrief-row"><span class="label ${item.kind === "recorded" ? "label-green" : "label-orange"}">${escapeHtml(item.kind)}</span><p>${escapeHtml(item.statement)}</p>${(item.evidenceIds ?? []).length ? `<small>evidence: ${item.evidenceIds.map((id) => escapeHtml(id)).join(", ")}</small>` : ""}</div>`).join("")}
        </div>
        <div class="ai-debrief-section"><h4>Hypotheses to test</h4>
          ${hypotheses.map((item) => `<div class="ai-debrief-row"><p>${escapeHtml(item.statement)}</p><small>Test: ${escapeHtml(item.test)}</small></div>`).join("")}
        </div>
        <div class="ai-debrief-next"><strong>Next check:</strong> ${escapeHtml(String(debrief.nextCheck ?? ""))}</div>
        <small class="ai-debrief-disclaimer">${escapeHtml("Hypotheses are AI interpretations. Recorded facts come only from the replay's verified import diagnostics.")}</small>
      </article>`;
  }

  debriefButton.addEventListener("click", async () => {
    const request = deps.buildDebriefRequest?.();
    if (busy || !request || !providerReady()) return;
    busy = true;
    debriefButton.disabled = true;
    result.hidden = false;
    result.innerHTML = `<p class="ai-dock-pending">Building the debrief from verified import facts, your annotations and clips…</p>`;
    try {
      const outcome = await postDebriefRequest(request);
      if (outcome.kind === "ok") renderDebrief(outcome.debrief);
      else if (outcome.kind === "invalid") result.innerHTML = `<div class="ai-reject-card"><strong>Debrief discarded by fail-closed validation.</strong><p>${(outcome.errors ?? []).map((error) => escapeHtml(error)).join("<br>")}</p></div>`;
      else result.innerHTML = `<div class="ai-reject-card"><strong>Debrief unavailable.</strong><p>${escapeHtml(outcome.message)}</p></div>`;
    } finally {
      busy = false;
      renderRouteState();
    }
  });

  /* ---------------- right rail + training focus (spec §3E, §3F;
     v12.5.0 artboard: Your Stats / Recent Activity / Forge Modules) ------ */

  /** Win-rate ring geometry: r=30, C=2πr ≈ 188.5. */
  const RING_CIRCUMFERENCE = 188.5;

  /** Shared SVG ring (r=30) used by the stats card, the focus card and the
      v14 sub-pages. `percent` must already be a defined measurement. */
  function ring(percent, ariaLabel, subLabel) {
    const offset = RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, percent)) / 100);
    return `
      <div class="coach-stat-ring coach-sub-ring" role="img" aria-label="${escapeHtml(ariaLabel)} ${percent} percent">
        <svg viewBox="0 0 72 72" aria-hidden="true">
          <circle class="ring-track" cx="36" cy="36" r="30"></circle>
          <circle class="ring-bar" cx="36" cy="36" r="30" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="coach-stat-ring-label"><strong>${percent}%</strong><small>${escapeHtml(subLabel)}</small></div>
      </div>`;
  }

  function renderStatsCard(snapshot) {
    const stats = snapshot.stats ?? {};
    const hasRing = Number.isFinite(stats.winRate);
    const ringOffset = hasRing ? RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, stats.winRate)) / 100) : RING_CIRCUMFERENCE;
    const tier = stats.tier || (Number.isFinite(stats.rating) ? `${stats.rating} rating` : null);
    const wl = Number.isFinite(stats.wins) && Number.isFinite(stats.losses)
      ? `<span>W/L <strong>${escapeHtml(String(stats.wins))}W - ${escapeHtml(String(stats.losses))}L</strong></span>`
      : `<span class="coach-rail-none">No W/L recorded yet.</span>`;
    const delta = Number.isFinite(stats.deltaRating)
      ? `<span class="coach-stat-delta ${stats.deltaRating >= 0 ? "is-up" : "is-down"}">${stats.deltaRating >= 0 ? "↑" : "↓"} ${stats.deltaRating >= 0 ? "+" : ""}${escapeHtml(String(stats.deltaRating))} since previous snapshot</span>`
      : "";
    return `
      <article class="panel coach-rail-card coach-stats-card">
        <div class="panel-heading"><div><div class="eyebrow">YOUR STATS</div><h3>Ranked snapshot</h3></div><button class="text-link" data-view="competitive" type="button">View Details →</button></div>
        <div class="coach-stats-grid">
          <div class="coach-stat-rank">
            <span class="coach-stat-crown" aria-hidden="true">♛</span>
            <strong>${tier ? escapeHtml(String(tier)) : "—"}</strong>
            <small>${snapshot.connected ? `Ranked 1v1${stats.region ? ` · ${escapeHtml(String(stats.region))}` : ""}` : "Not connected"}</small>
          </div>
          <div class="coach-stat-ring" role="img" aria-label="${hasRing ? `Win rate ${stats.winRate} percent from your latest ranked snapshot` : "No ranked snapshot stored yet"}">
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <circle class="ring-track" cx="36" cy="36" r="30"></circle>
              <circle class="ring-bar" cx="36" cy="36" r="30" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${ringOffset}"></circle>
            </svg>
            <div class="coach-stat-ring-label"><strong>${hasRing ? `${escapeHtml(String(stats.winRate))}%` : "—"}</strong><small>Win Rate</small></div>
          </div>
        </div>
        <div class="coach-stat-wl">${wl}${delta}</div>
        ${snapshot.connected ? "" : `<small class="coach-rail-none">Connect your Brawlhalla ID and run a sync in the Competitive Hub — Forge shows only data your own sync returned.</small>`}
      </article>`;
  }

  function renderModulesCard() {
    const modules = [
      { icon: "▥", label: "Analysis", view: "intelligence" },
      { icon: "✳", label: "Training", view: "pro" },
      { icon: "❖", label: "Research", view: "codex" },
      { icon: "▶", label: "Replay", view: "replays" },
      { icon: "◫", label: "Device", view: "device" },
      { icon: "⋯", label: "More", view: null }
    ];
    return `
      <article class="panel coach-rail-card coach-modules-card">
        <div class="panel-heading"><div><div class="eyebrow">FORGE MODULES</div><h3>Jump back in</h3></div></div>
        <div class="coach-modules-grid">
          ${modules.map((item) => item.view
            ? `<button type="button" class="coach-module-tile" data-view="${item.view}"><span>${item.icon}</span>${escapeHtml(item.label)}</button>`
            : `<button type="button" class="coach-module-tile" data-module-more><span>${item.icon}</span>${escapeHtml(item.label)}</button>`).join("")}
        </div>
      </article>`;
  }

  function renderRail() {
    const railRoot = deps.railRoot;
    if (!railRoot) return;
    const data = getData() ?? {};
    const snapshot = data.snapshot ?? {};
    const activity = Array.isArray(data.activity) ? data.activity : [];
    const priorities = Array.isArray(data.priorities) ? data.priorities : [];

    const snapshotRows = [];
    snapshotRows.push(snapshot.connected
      ? `<li><span class="coach-rail-key">Profile</span><span>${escapeHtml(snapshot.profileLine)}</span></li>`
      : `<li><span class="coach-rail-key">Profile</span><span class="coach-rail-none">Not connected — add your Brawlhalla ID in the Competitive Hub.</span></li>`);
    snapshotRows.push(snapshot.ratingLine
      ? `<li><span class="coach-rail-key">Latest 1v1</span><span>${escapeHtml(snapshot.ratingLine)}</span></li>`
      : `<li><span class="coach-rail-key">Latest 1v1</span><span class="coach-rail-none">No ranked snapshot stored${snapshot.connected ? " — run a sync in the Competitive Hub" : ""}.</span></li>`);
    snapshotRows.push(snapshot.legendLine
      ? `<li><span class="coach-rail-key">Focus legend</span><span>${escapeHtml(snapshot.legendLine)}</span></li>`
      : `<li><span class="coach-rail-key">Focus legend</span><span class="coach-rail-none">None recorded — tell the coach "remember that my main is …".</span></li>`);
    snapshotRows.push(snapshot.replayLine
      ? `<li><span class="coach-rail-key">Replay</span><span>${escapeHtml(snapshot.replayLine)}</span></li>`
      : `<li><span class="coach-rail-key">Replay</span><span class="coach-rail-none">No replay loaded this session.</span></li>`);

    railRoot.innerHTML = `
      ${renderStatsCard(snapshot)}
      <article class="panel coach-rail-card">
        <div class="panel-heading"><div><div class="eyebrow">RECENT ACTIVITY</div><h3>Latest records</h3></div><button class="text-link" data-view="progress" type="button">Full history →</button></div>
        ${activity.length
          ? `<ul class="coach-activity-list">${activity.map((item) => `<li><span class="activity-kind">${escapeHtml(item.kind)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(item.when)}</time></li>`).join("")}</ul>`
          : `<div class="coach-rail-empty">No sessions, drills or reviews recorded yet. Log practice or finish a drill and this feed fills from your own records.</div>`}
      </article>
      ${renderModulesCard()}
      <article class="panel coach-rail-card">
        <div class="panel-heading"><div><div class="eyebrow">CURRENT TRAINING FOCUS</div><h3>Priorities</h3></div></div>
        ${priorities.length
          ? `<ol class="coach-priority-list">${priorities.map((item) => `<li><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small>${item.view ? `<button class="text-link" data-view="${escapeHtml(item.view)}" type="button">Open →</button>` : ""}</li>`).join("")}</ol>`
          : `<div class="coach-rail-empty">No active priorities. Accept a Training Director focus and it appears here — never as an invented percentage, always with its source.</div>`}
      </article>
      <details class="panel coach-rail-card coach-snapshot-details">
        <summary>Snapshot details</summary>
        <ul class="coach-rail-list">${snapshotRows.join("")}</ul>
      </details>`;
  }

  function renderTrainingFocus() {
    const focusRoot = deps.focusRoot;
    if (!focusRoot) return;
    const data = getData() ?? {};
    const focus = data.focusSection ?? {};
    /** Contract completeness: the share of the five real focus-contract rows
        that currently hold content. A real measure of the record, never a
        made-up "improvement" percentage. */
    const rows = [
      { label: "Objective", done: Boolean(focus.statement), detail: focus.statement || "Accept a Training Director focus to fill this row." },
      { label: "Rationale", done: Boolean(focus.rationale), detail: focus.rationale || "Why this focus — provided by the Director." },
      { label: "One drill", done: Boolean(focus.hasFocus), detail: focus.drill || "The Director picks the drill from your evidence." },
      { label: "Success criterion", done: Boolean(focus.criterion), detail: focus.criterion || "No criterion recorded yet." },
      { label: "Review", done: Boolean(focus.hasFocus) && !focus.reviewDue, detail: focus.reviewDue ? "Previous focus awaits its review line." : "Log the one-line review after the drill." }
    ];
    const doneCount = rows.filter((row) => row.done).length;
    const percent = Math.round((doneCount / rows.length) * 100);
    const ringOffset = RING_CIRCUMFERENCE * (1 - percent / 100);
    const checklist = rows.map((row) => `<li class="${row.done ? "is-done" : "is-open"}"><i aria-hidden="true">${row.done ? "✓" : "○"}</i><div><strong>${escapeHtml(row.label)}:</strong> <span>${escapeHtml(row.detail)}</span></div></li>`).join("");
    focusRoot.innerHTML = `
      <div class="coach-focus-inner coach-focus-grid">
        <article class="coach-focus-art">
          <img src="assets/img/hero/sage-focus-drill.webp" alt="" aria-hidden="true" loading="lazy">
          <div class="coach-focus-art-copy">
            <div class="eyebrow">TRAINING FOCUS${focus.rule ? ` · ${escapeHtml(String(focus.rule).toUpperCase())}` : ""}${focus.category ? ` · ${escapeHtml(focus.category.toUpperCase())}` : ""}</div>
            <h3>${focus.statement ? escapeHtml(focus.statement) : "Improve your one focus"}</h3>
            <p>${focus.rationale ? escapeHtml(focus.rationale) : "The Training Director proposes one focus from your stored evidence — it never guesses."}</p>
            <div class="coach-focus-art-actions">
              <button class="button button-primary" data-view="pro" type="button">${focus.hasFocus ? "Start Drill" : "Open the Training Dojo"} <span>→</span></button>
              <button class="button button-quiet" data-view="journey" type="button" title="The bot-ladder training journey">Road to Chosen</button>
            </div>
            <small class="coach-focus-art-provenance">Original SAGE artwork · rights &amp; provenance: docs/ASSET_SOURCES.json</small>
          </div>
        </article>
        <div class="coach-focus-progress">
          <div class="coach-focus-progress-head"><div class="eyebrow">YOUR PROGRESS</div></div>
          <div class="coach-focus-progress-body">
            <div class="coach-focus-ring" role="img" aria-label="Focus contract completeness ${percent} percent">
              <svg viewBox="0 0 72 72" aria-hidden="true">
                <circle class="ring-track" cx="36" cy="36" r="30"></circle>
                <circle class="ring-bar" cx="36" cy="36" r="30" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${ringOffset}"></circle>
              </svg>
              <div class="coach-stat-ring-label"><strong>${percent}%</strong><small>Contract<br>complete</small></div>
            </div>
            <ul class="coach-focus-checklist">${checklist}</ul>
          </div>
          ${focus.reviewDue ? `<p class="coach-focus-review">The previous focus still awaits its review line — the Director paused new advice until you log it.</p>` : ""}
        </div>
      </div>`;
  }

  /* ---------------- v14.0.0 coach sub-pages: Analysis + Progress.
     Real sub-pages inside the AI Coach workspace — every row comes from a
     store the workspace already owns, every empty state says so honestly. */

  function renderAnalysisPanel() {
    const panel = root.querySelector("#coach-sub-analysis");
    if (!panel) return;
    const data = getData() ?? {};
    const rows = Array.isArray(data.weaknesses) ? data.weaknesses : [];
    const replay = data.context?.replay;
    const report = data.context?.latestReport;
    panel.innerHTML = `
      <div class="coach-sub-hero coach-sub-hero-analysis">
        <div>
          <div class="eyebrow">ANALYSIS · PATTERNS &amp; EVIDENCE</div>
          <h3>What your own records say</h3>
          <p>Patterns are your recorded observations and tagged hypotheses — Forge never auto-detects intent from inputs, and nothing here invents a weakness.</p>
        </div>
        <img src="assets/img/hero/roster-group.webp" alt="" aria-hidden="true" loading="lazy">
      </div>
      <div class="coach-sub-grid">
        <article class="panel coach-sub-card">
          <div class="panel-heading"><div><div class="eyebrow">RECORDED PATTERNS</div><h3>Tendencies you saved</h3></div><button class="text-link" data-view="intelligence" type="button">Open Pattern analysis →</button></div>
          ${rows.length
            ? `<ul class="coach-pattern-list">${rows.slice(0, 6).map((row) => `<li><strong>${escapeHtml(row.statement)}</strong><small>${escapeHtml(row.meta)}</small></li>`).join("")}</ul>`
            : `<div class="coach-sub-empty">No tendency observations recorded yet. Save one against a Match Vault report in Pattern analysis — this panel fills from your own records, never from guesses.</div>`}
        </article>
        <article class="panel coach-sub-card">
          <div class="panel-heading"><div><div class="eyebrow">EVIDENCE IN SESSION</div><h3>What the coach can see</h3></div></div>
          <ul class="coach-evidence-list">
            <li><span class="coach-rail-key">Replay</span><span>${replay ? escapeHtml(replay.label) : "No replay loaded this session"}</span></li>
            <li><span class="coach-rail-key">Latest report</span><span>${report ? escapeHtml(report.label) : "No saved match report"}</span></li>
          </ul>
          <p class="coach-sub-note">Replay facts stay input-level: timestamped flags, KO markers, sample counts — positions, damage and confirmed hits are never established from a .replay.</p>
          <button class="button button-quiet button-small" data-view="replays" type="button">Import a replay</button>
        </article>
      </div>`;
  }

  function renderProgressPanel() {
    const panel = root.querySelector("#coach-sub-progress");
    if (!panel) return;
    const data = getData() ?? {};
    const journey = data.journey ?? null;
    const activity = Array.isArray(data.activity) ? data.activity : [];
    const focus = data.focusSection ?? {};
    const focusRows = [
      ["Objective", focus.statement || "Not set — accept a Training Director focus."],
      ["Success criterion", focus.criterion || "No criterion recorded yet."],
      ["Review", focus.hasFocus ? (focus.reviewDue ? "Previous focus awaits its review line." : "Reviewed — log the next line after the next drill.") : "No focus to review."]
    ];
    panel.innerHTML = `
      <div class="coach-sub-hero coach-sub-hero-progress">
        <div>
          <div class="eyebrow">PROGRESS · LEDGER &amp; JOURNEY</div>
          <h3>Where the evidence says you are</h3>
          <p>The ledger shows only what you recorded — sessions, drills, reviews and journey gates. Percentages appear only where a measurement is defined.</p>
        </div>
        <img src="assets/img/hero/roster-group.webp" alt="" aria-hidden="true" loading="lazy">
      </div>
      <div class="coach-sub-grid">
        <article class="panel coach-sub-card">
          <div class="panel-heading"><div><div class="eyebrow">ROAD TO CHOSEN</div><h3>Bot-ladder journey</h3></div><button class="text-link" data-view="journey" type="button">Open the journey →</button></div>
          ${journey
            ? `<div class="coach-journey-strip">
                ${ring(journey.percent, "Journey ladder exited", "exited")}
                <div>
                  <strong>${journey.complete ? "Journey complete — all six gates exited" : journey.started && journey.activeGate ? `Current gate: ${escapeHtml(journey.activeGate.theme)}` : "Not started yet"}</strong>
                  <small>${journey.started ? `${journey.exitedCount} of ${journey.total} gates carry your recorded evidence.` : "Six gates from Pushover to Chosen — each exit is your own dated note."}</small>
                </div>
              </div>`
            : `<div class="coach-sub-empty">The journey has not started. Training Lab → Road to Chosen begins the six-gate ladder.</div>`}
          <div class="panel-heading" style="margin-top:14px"><div><div class="eyebrow">FOCUS CONTRACT</div><h3>One-focus ledger</h3></div><button class="text-link" data-view="progress" type="button">Full ledger →</button></div>
          <ul class="coach-focus-ledger">${focusRows.map(([label, value]) => `<li><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></li>`).join("")}</ul>
        </article>
        <article class="panel coach-sub-card">
          <div class="panel-heading"><div><div class="eyebrow">RECENT RECORDS</div><h3>Latest entries</h3></div><button class="text-link" data-view="progress" type="button">Full history →</button></div>
          ${activity.length
            ? `<ul class="coach-activity-list coach-activity-sub">${activity.map((item) => `<li><span class="activity-kind">${escapeHtml(item.kind)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(item.when)}</time></li>`).join("")}</ul>`
            : `<div class="coach-sub-empty">No sessions, drills or reviews recorded yet. Finish a drill or log practice and this feed fills from your own records.</div>`}
        </article>
      </div>`;
  }

  let coachSubView = "conversation";

  function setCoachSubView(next) {
    if (!["conversation", "analysis", "progress"].includes(next)) return;
    coachSubView = next;
    root.querySelectorAll(".coach-subtab").forEach((button) => {
      const active = button.dataset.coachSub === next;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    root.querySelector("#coach-sub-conversation")?.toggleAttribute("hidden", next !== "conversation");
    root.querySelector("#coach-sub-analysis")?.toggleAttribute("hidden", next !== "analysis");
    root.querySelector("#coach-sub-progress")?.toggleAttribute("hidden", next !== "progress");
    // the two page sections below the dock belong to the conversation page;
    // the sub-pages render as full workspace pages of their own
    const conversationPage = next === "conversation";
    const focusNode = document.querySelector("#coach-training-focus");
    const companionNode = document.querySelector("#forge-companion");
    if (focusNode) focusNode.hidden = !conversationPage;
    if (companionNode) companionNode.hidden = !conversationPage;
    if (next === "analysis") renderAnalysisPanel();
    if (next === "progress") renderProgressPanel();
  }

  root.querySelector("#coach-subtabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-coach-sub]");
    if (button) setCoachSubView(button.dataset.coachSub);
  });

  function renderIdentity() {
    const data = getData() ?? {};
    const snapshot = data.snapshot ?? {};
    const name = snapshot.playerName || "Local profile";
    const welcomeLine = document.querySelector("#coach-welcome-line");
    if (welcomeLine) welcomeLine.innerHTML = `Welcome back, <em>${escapeHtml(name)}</em>.`;
    const playerName = document.querySelector("#coach-player-name");
    if (playerName) playerName.textContent = name;
    const playerRank = document.querySelector("#coach-player-rank");
    if (playerRank) {
      const tier = snapshot.stats?.tier;
      playerRank.textContent = tier
        ? `${tier} · ranked 1v1`
        : snapshot.connected
          ? "Ranked 1v1 · no snapshot yet"
          : "Connect a Brawlhalla ID in the Competitive Hub";
    }
  }

  /* ---------------- status + boot ---------------- */

  async function refreshStatus() {
    chip.textContent = "CHECKING…";
    status = await fetchAiStatus();
    renderRouteState();
    deps.onStatus?.(status);
  }

  function render() {
    renderIdentity();
    renderRouteState();
    renderContextRow();
    renderRail();
    renderTrainingFocus();
    if (coachSubView === "analysis") renderAnalysisPanel();
    if (coachSubView === "progress") renderProgressPanel();
  }

  renderEmptyState();
  render();
  refreshStatus();

  return {
    submit,
    render,
    refreshStatus,
    getRoute: () => route,
    setRoute: (next) => {
      if (!COACH_ROUTES.includes(next)) return;
      route = next;
      renderRouteState();
    },
    /** Entry point for the companion boards + dashboard analyst button. */
    runAnalyst: () => analystButton.click(),
    /** The ONE conversation sink for companion speech (reminders, sweep, notices). */
    postCompanionMessage: (role, content, note = "") => {
      pushMessage(role === "user" ? "user" : role === "error" ? "error" : "offline", content, { note });
    },
    getStates: () => ({ route, status, historyLength: aiHistory.length, subView: coachSubView })
  };
}
