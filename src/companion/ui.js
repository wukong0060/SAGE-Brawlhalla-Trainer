/**
 * Hattori Companion — coach-tools panel UI (v12.3.0 "One Coach").
 *
 * v12.0.0 shipped this as a second, parallel chat product. The One Coach
 * redesign merges the conversation into the unified coach workspace
 * (src/coach-view.js); this module now owns everything EXCEPT the composer:
 * the Hattori identity strip and mascot, the trust meter, the persona voice
 * selector, the reminder board, the local memory board and the honest
 * boundary line. Every line the companion "speaks" (reminders firing, missed
 * sweeps, check-ins, memory notices, matchup doctrine) is posted into the ONE
 * conversation through the injected postCoachMessage dependency.
 *
 * The deterministic engines are unchanged and still do all the work; this
 * module only renders, persists to the three companion stores and schedules
 * the check-in sweep. It never calls a model, never fetches, never uploads.
 */

import {
  PERSONALITY_MODES,
  resolveMode,
  trustBand,
  checkInDue,
  personaSystemPromptExtension,
  COMPANION_IDENTITY
} from "./personality.js";
import {
  loadMemoryState,
  saveMemoryState,
  forgetMemoryNote,
  wipeMemoryState,
  playerNotesDocument,
  MEMORY_LIMITS,
  COMPANION_MEMORY_STORAGE_KEY
} from "./memory.js";
import {
  loadReminderStore,
  saveReminderStore,
  cancelReminderItem,
  completeReminderItem,
  markReminderFired,
  dueReminderItems,
  formatReminderTime,
  collectMissedReminders,
  REMINDER_LIMITS,
  REMINDER_BOUNDARY,
  COMPANION_REMINDERS_STORAGE_KEY
} from "./reminders.js";
import {
  loadCompanionState,
  saveCompanionState,
  touchCompanionActivity,
  nextMascotState,
  MASCOT_STATES,
  napDue,
  COMPANION_MASCOT_STORAGE_KEY
} from "./mascot.js";
import {
  handleCompanionMessage,
  composeCheckIn
} from "./engine.js";
import { knowledgeStats, searchCompanionKnowledge } from "./knowledge.js";

export const COMPANION_STORAGE_KEYS = Object.freeze({
  memory: COMPANION_MEMORY_STORAGE_KEY,
  reminders: COMPANION_REMINDERS_STORAGE_KEY,
  state: COMPANION_MASCOT_STORAGE_KEY
});

export function initCompanion(deps = {}) {
  const root = deps.root ?? document.querySelector("#forge-companion");
  if (!root) return null;
  const escapeHtml = deps.escapeHtml ?? ((value) => String(value));
  const storage = deps.storage ?? globalThis.localStorage;
  const getFocus = typeof deps.getFocus === "function" ? deps.getFocus : () => null;
  /** The ONE conversation sink — provided by the unified coach view. */
  const postCoachMessage = typeof deps.postCoachMessage === "function"
    ? deps.postCoachMessage
    : () => {};

  let memoryState = loadMemoryState(storage);
  let reminderStore = loadReminderStore(storage);
  let companionState = loadCompanionState(storage);

  /* ---------------- skeleton (boards only — no composer) ---------------- */
  root.innerHTML = `
    <div class="companion-head">
      <div class="companion-identity">
        <img class="companion-portrait" src="assets/img/atlas/hattori.webp" alt="Hattori official portrait (recorded provenance)" title="Official portrait — provenance recorded in docs/ASSET_SOURCES.json">
        <div class="companion-who">
          <div class="eyebrow">HATTORI · COACH TOOLS</div>
          <h3>${escapeHtml(COMPANION_IDENTITY.name)} <span class="companion-epithet">${escapeHtml(COMPANION_IDENTITY.epithet)}</span></h3>
          <p class="companion-who-note">The offline coach lives in the conversation above. These boards are her tools: reminders, timers and local memory.</p>
        </div>
      </div>
      <div class="companion-status">
        <div class="companion-mascot" id="companion-mascot">
          <img id="companion-mascot-art" src="${escapeHtml(MASCOT_STATES[companionState.mascotState]?.art ?? MASCOT_STATES.idle.art)}" alt="">
          <span class="companion-mascot-label" id="companion-mascot-label">${escapeHtml(MASCOT_STATES[companionState.mascotState]?.label ?? "Standing by")}</span>
        </div>
        <div class="companion-trust">
          <div class="eyebrow">TRUST</div>
          <div class="companion-trust-bar" title="Grows as you train with the companion. Local only."><span id="companion-trust-fill"></span></div>
          <span class="companion-trust-band" id="companion-trust-band"></span>
        </div>
      </div>
    </div>

    <div class="companion-toolbar">
      <label class="companion-mode-label">Voice
        <select id="companion-mode">
          ${Object.values(PERSONALITY_MODES).map((mode) => `<option value="${mode.id}">${escapeHtml(mode.label)} — ${escapeHtml(mode.blurb)}</option>`).join("")}
        </select>
      </label>
      <span class="companion-lib-chip" id="companion-lib-chip"></span>
    </div>

    <div class="companion-banner" id="companion-banner" hidden></div>

    <div class="companion-boards">
      <article class="companion-board" id="companion-reminders-board">
        <div class="companion-board-head"><div class="eyebrow">REMINDERS &amp; TIMERS</div><span class="companion-board-count" id="companion-reminder-count"></span></div>
        <ul class="companion-reminder-list" id="companion-reminder-list"></ul>
      </article>
      <article class="companion-board" id="companion-memory-board">
        <div class="companion-board-head"><div class="eyebrow">MEMORY (LOCAL)</div>
          <button class="button button-quiet button-small" id="companion-memory-copy" type="button">Copy notes</button>
          <button class="button button-quiet button-small companion-danger" id="companion-memory-wipe" type="button">Wipe</button>
        </div>
        <ul class="companion-memory-list" id="companion-memory-list"></ul>
        <label class="companion-retention">Retention
          <select id="companion-retention">
            ${MEMORY_LIMITS.retentionChoices.map((days) => `<option value="${days}">${days} days</option>`).join("")}
          </select>
        </label>
      </article>
    </div>

    <p class="companion-boundary">${escapeHtml(REMINDER_BOUNDARY)} ${escapeHtml(COMPANION_IDENTITY.artNote)} ${escapeHtml(COMPANION_IDENTITY.personaNote)}</p>
  `;

  const mascotArt = root.querySelector("#companion-mascot-art");
  const mascotLabel = root.querySelector("#companion-mascot-label");
  const mascotBox = root.querySelector("#companion-mascot");
  const trustFill = root.querySelector("#companion-trust-fill");
  const trustBandNode = root.querySelector("#companion-trust-band");
  const modeSelect = root.querySelector("#companion-mode");
  const libChip = root.querySelector("#companion-lib-chip");
  const banner = root.querySelector("#companion-banner");
  const reminderList = root.querySelector("#companion-reminder-list");
  const reminderCount = root.querySelector("#companion-reminder-count");
  const memoryList = root.querySelector("#companion-memory-list");
  const retentionSelect = root.querySelector("#companion-retention");

  /* ---------------- rendering ---------------- */

  function setMascot(state) {
    const resolved = MASCOT_STATES[state] ?? MASCOT_STATES.idle;
    companionState = { ...companionState, mascotState: resolved.id };
    mascotArt.src = resolved.art;
    mascotArt.alt = `Hattori mascot — ${resolved.label}`;
    mascotLabel.textContent = resolved.label;
    mascotLabel.dataset.state = resolved.id;
    // v12.4.0: the container carries the state so the motion layer
    // (companion.css) can animate the artwork per state, reduced-motion aware.
    if (mascotBox) mascotBox.dataset.state = resolved.id;
  }

  function renderTrust() {
    const band = trustBand(memoryState.trust);
    trustFill.style.width = `${memoryState.trust}%`;
    trustBandNode.textContent = `${memoryState.trust}/100 · ${band.label}`;
    trustBandNode.title = band.blurb;
  }

  function renderMode() {
    modeSelect.value = resolveMode(companionState.personalityMode).id;
  }

  function renderLibChip() {
    const stats = knowledgeStats();
    libChip.textContent = `${stats.total} entries · ${stats.domains} domains · ${stats.byTier["forge-doctrine"] ?? 0} doctrine / ${stats.byTier["public-science"] ?? 0} science / ${stats.byTier["community-referenced"] ?? 0} community / ${stats.byTier["official-notes"] ?? 0} official`;
    libChip.title = `${stats.version} — every answer cites its entries`;
  }

  function renderReminders() {
    const active = reminderStore.items.filter((item) => !item.done);
    reminderCount.textContent = `${active.length}/${REMINDER_LIMITS.maxActive}`;
    reminderList.innerHTML = active.length
      ? active.slice(0, 12).map((item) => `
        <li class="companion-reminder-row" data-id="${escapeHtml(item.id)}">
          <span class="companion-reminder-kind kind-${escapeHtml(item.kind)}">${escapeHtml(item.kind === "timer" ? "timer" : item.recurrence === "daily" ? "daily" : "once")}</span>
          <span class="companion-reminder-label">${escapeHtml(item.label)}</span>
          <span class="companion-reminder-when">${escapeHtml(formatReminderTime(item.dueAt))}</span>
          <button class="companion-reminder-act" data-act="done" type="button" title="Mark done">✓</button>
          <button class="companion-reminder-act" data-act="cancel" type="button" title="Cancel">✕</button>
        </li>`).join("")
      : `<li class="companion-empty">None active. Ask in the conversation: "remind me at 7pm to drill throws".</li>`;
  }

  function renderMemory() {
    memoryList.innerHTML = memoryState.notes.length
      ? memoryState.notes.slice().reverse().slice(0, 10).map((note) => `
        <li class="companion-memory-row" data-id="${escapeHtml(note.id)}">
          <span class="companion-memory-kind">${escapeHtml(note.kind)}</span>
          <span class="companion-memory-content" title="${escapeHtml(note.createdAt)}">${escapeHtml(note.content)}</span>
          <button class="companion-reminder-act" data-act="forget" type="button" title="Forget this">✕</button>
        </li>`).join("")
      : `<li class="companion-empty">Empty. Say "remember that my main is Hattori" in the conversation.</li>`;
    retentionSelect.value = String(memoryState.retentionDays);
  }

  function persistAll() {
    memoryState = saveMemoryState(memoryState, storage);
    reminderStore = saveReminderStore(reminderStore, storage);
    companionState = saveCompanionState(companionState, storage);
  }

  function renderAll() {
    setMascot(companionState.mascotState);
    renderTrust();
    renderMode();
    renderLibChip();
    renderReminders();
    renderMemory();
  }

  /* ---------------- offline message handling (called by the coach view) ---------------- */

  /**
   * Run the deterministic engine on one player message, persist the state
   * updates and refresh the boards. The reply itself is rendered by the
   * unified coach view from the returned result — this module never renders
   * chat bubbles of its own.
   */
  function submitOffline(text) {
    const question = String(text ?? "").trim();
    if (!question) return null;
    companionState = touchCompanionActivity(companionState, "attentive");
    setMascot("attentive");
    const result = handleCompanionMessage(question, {
      memoryState,
      companionState,
      reminderStore,
      mode: companionState.personalityMode,
      getFocus,
      now: new Date()
    });
    if (result.nextStateUpdates?.memory) memoryState = result.nextStateUpdates.memory;
    if (result.nextStateUpdates?.reminders) reminderStore = result.nextStateUpdates.reminders;
    companionState = touchCompanionActivity(companionState, result.mascotState);
    setMascot(result.mascotState);
    persistAll();
    renderTrust();
    renderReminders();
    renderMemory();
    return result;
  }

  /* ---------------- board interactions ---------------- */

  modeSelect.addEventListener("change", () => {
    const next = modeSelect.value;
    if (!Object.hasOwn(PERSONALITY_MODES, next)) return;
    companionState = { ...companionState, personalityMode: next, updatedAt: new Date().toISOString() };
    postCoachMessage("assistant", `Voice set to ${PERSONALITY_MODES[next].label}. ${PERSONALITY_MODES[next].greeting}`, "");
    persistAll();
  });

  retentionSelect.addEventListener("change", () => {
    const days = Number(retentionSelect.value);
    if (!MEMORY_LIMITS.retentionChoices.includes(days)) return;
    memoryState = { ...memoryState, retentionDays: days };
    memoryState = saveMemoryState(memoryState, storage);
    postCoachMessage("assistant", `Memory retention set to ${days} days — older chat turns are honestly forgotten past it. Notes stay until you wipe them.`, "");
  });

  reminderList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-act]");
    if (!button) return;
    const row = button.closest("[data-id]");
    if (!row) return;
    const id = row.dataset.id;
    if (button.dataset.act === "cancel") {
      const cancelled = cancelReminderItem(reminderStore, id);
      if (cancelled.ok) reminderStore = cancelled.state;
    } else if (button.dataset.act === "done") {
      const completed = completeReminderItem(reminderStore, id);
      if (completed.ok) {
        reminderStore = completed.state;
        memoryState = saveMemoryState({ ...memoryState, trust: Math.min(100, memoryState.trust + 3) }, storage);
      }
    }
    persistAll();
    renderTrust();
    renderReminders();
  });

  memoryList.addEventListener("click", (event) => {
    const button = event.target.closest('[data-act="forget"]');
    if (!button) return;
    const row = button.closest("[data-id]");
    if (!row) return;
    const forgotten = forgetMemoryNote(memoryState, row.dataset.id);
    if (forgotten.ok) memoryState = forgotten.state;
    persistAll();
    renderMemory();
    renderTrust();
  });

  root.querySelector("#companion-memory-wipe").addEventListener("click", () => {
    memoryState = wipeMemoryState(storage);
    companionState = { ...companionState, mascotState: "idle" };
    persistAll();
    renderAll();
    postCoachMessage("assistant", "Memory wiped. Every note and chat-turn diary entry is gone from this device; the trust meter reset with it. Nothing was ever uploaded.", "");
    setMascot("idle");
  });

  root.querySelector("#companion-memory-copy").addEventListener("click", async () => {
    const doc = playerNotesDocument(memoryState);
    try {
      await navigator.clipboard.writeText(doc);
      postCoachMessage("assistant", "Notes document copied to the clipboard — that is your local \"me.md\".", "");
    } catch {
      postCoachMessage("assistant", "The clipboard refused the copy (browser permission). The notes document stays visible in the memory panel.", "");
    }
  });

  /* ---------------- check-in + reminder sweep ---------------- */

  function showBanner(html) {
    banner.hidden = false;
    banner.innerHTML = html;
  }

  function acknowledgeBanner() {
    banner.hidden = true;
    banner.innerHTML = "";
    companionState = touchCompanionActivity(companionState, nextMascotState(companionState.mascotState, "acknowledged"));
    setMascot(companionState.mascotState);
    persistAll();
  }

  banner.addEventListener("click", (event) => {
    if (event.target.closest("[data-banner-ack]")) acknowledgeBanner();
  });

  function sweep(now = new Date()) {
    // 1. reminders due while the app is open
    const due = dueReminderItems(reminderStore, now);
    for (const item of due) {
      const fired = markReminderFired(reminderStore, item.id, now);
      if (fired.state) reminderStore = fired.state;
      setMascot("alarmed");
      showBanner(`<strong>${escapeHtml(item.kind === "timer" ? "Timer finished" : "Reminder")}: ${escapeHtml(item.label)}</strong>
        <button class="button button-primary button-small" data-banner-ack type="button">Done</button>`);
      postCoachMessage("assistant", `**${item.kind === "timer" ? "Timer finished" : "Reminder"}:** ${item.label} (${escapeHtml(formatReminderTime(item.dueAt, now))}). ${item.recurrence === "daily" ? "It will fire again tomorrow." : "Mark it done from the reminder board."}`, "");
    }
    // 2. missed-while-closed report
    const missed = collectMissedReminders(reminderStore, now);
    if (missed.missed.length) {
      reminderStore = missed.state;
      for (const item of missed.missed.slice(0, 5)) {
        postCoachMessage("assistant", `Missed while Forge was closed: **${item.label}** (due ${escapeHtml(formatReminderTime(item.dueAt, now))}). No background service ran — the reminder waited here and reports itself now.`, "");
      }
    }
    // 3. nap transition
    if (napDue(new Date(companionState.lastActivityAt), now) && companionState.mascotState !== "napping") {
      setMascot("napping");
    }
    // 4. check-in
    const lastCheckIn = new Date(companionState.lastCheckInAt);
    if (checkInDue(lastCheckIn, now, companionState.checkInMinutes)) {
      const seed = Math.trunc(now.getTime() / 600_000);
      const check = composeCheckIn({ mode: companionState.personalityMode, seed });
      companionState = { ...companionState, lastCheckInAt: now.toISOString() };
      postCoachMessage("assistant", check.reply, check.citations.length ? `Cited: ${check.citations.map((c) => c.id).join(", ")}` : "");
      if (companionState.mascotState === "idle" || companionState.mascotState === "napping") setMascot("coaching");
    }
    if (due.length || missed.missed.length) persistAll();
  }

  if (deps.sweepIntervalMs !== 0) {
    const interval = Number.isFinite(deps.sweepIntervalMs) ? deps.sweepIntervalMs : 60_000;
    const timer = setInterval(() => sweep(new Date()), interval);
    if (typeof timer === "object" && timer && typeof timer.unref === "function") timer.unref();
  }

  /* ---------------- boot ---------------- */

  const missedBoot = collectMissedReminders(reminderStore);
  if (missedBoot.missed.length) {
    reminderStore = missedBoot.state;
    for (const item of missedBoot.missed.slice(0, 5)) {
      postCoachMessage("assistant", `While Forge was closed, this reminder passed its time and reports itself now (no background service ran): **${item.label}**.`, "");
    }
  }
  renderAll();
  persistAll();
  sweep(new Date());

  return {
    submitOffline,
    /** Post a composed coach message (mascot announcements, doctrine lookups). */
    say: (content, note = "") => postCoachMessage("assistant", content, note),
    refresh: () => { renderAll(); },
    getStates: () => ({ memoryState, reminderStore, companionState }),
    personaPrompt: () => personaSystemPromptExtension(companionState.personalityMode),
    /**
     * M-A (v12.2.0): open the matchup-theory doctrine for a weapon pair —
     * deterministic keyword search over the tagged library only, with an
     * honest answer when nothing matches. Never invents a matchup claim.
     */
    openMatchupDoctrine: (weaponA, weaponB) => {
      const nameA = String(weaponA ?? "").trim();
      const nameB = String(weaponB ?? "").trim();
      if (!nameA || !nameB) return;
      const query = `${nameA} vs ${nameB} matchup`;
      let hits = searchCompanionKnowledge(query, { domain: "matchup-theory", limit: 3 });
      let scope = "matchup-theory domain";
      if (hits.length < 2) {
        const broader = searchCompanionKnowledge(query, { limit: 4 });
        if (broader.length > hits.length) { hits = broader; scope = "whole library"; }
      }
      if (!hits.length) {
        postCoachMessage("assistant", `No tagged library entry matches "${nameA} vs ${nameB}" yet. The matchup-theory domain holds archetype doctrine (MU-001+), and your Weapon Interaction Matrix pair notes stay the only pair-specific record — I will not invent a matchup verdict.`, "");
        return;
      }
      const listed = hits.map((hit) => `**${hit.id} — ${hit.topic}**: ${hit.summary}`).join("\n\n");
      postCoachMessage("assistant", `Closest doctrine for ${nameA} vs ${nameB} (searched the ${scope}; deterministic keyword match, no invented pair data):\n\n${listed}\n\nThe matrix cell for this pair holds only your own dated notes — aggregate, not truth.`, "");
    }
  };
}
