// SAGE FORGE — ForgeScript Studio UI (v12.4.0).
//
// Renders into #forgescript-panel (Settings hub, next to the Universal File
// Hub). Everything shown comes from src/forge-script.js: the fail-closed
// capability catalog, the sandboxed Lua 5.3 engine (fengari lazy-loaded only
// when this panel is opened) and the local script registry. Python is honest
// by design: it cannot run in the browser, so the panel reports the optional
// sidecar worker's real status instead of pretending.

import {
  SCRIPT_CAPABILITIES, SCRIPTS_STORAGE_KEY, FORGE_SCRIPT_NOTE, FORGE_SCRIPT_BOUNDARIES,
  loadScripts, upsertScript, deleteScript
} from "./forge-script.js";
import { FORGE_SCRIPT_SDK_VERSION, SDK_API_REFERENCE, SDK_EXAMPLES, describeSdk, sdkExampleToDraft } from "./forge-script-sdk.js";
import { lintInSandbox, runInSandbox } from "./forge-script-sandbox.js";

let deps = {
  storage: null,
  escapeHtml: (value) => String(value),
  onChanged: () => {}
};

export function initForgeScriptUi(customDeps = {}) {
  deps = { ...deps, ...customDeps };
}

function esc(value) {
  return deps.escapeHtml(value);
}

let uiState = {
  selectedId: null,
  draft: null,          // { name, code, capabilities, note, id? }
  sandboxReady: false,
  sandboxLoading: false,
  sandboxError: null,
  lastRun: null,        // { ok, logs, messages, error, durationMs }
  lintResult: null,
  pyStatus: null,       // { ok, enabled, message }
  pyChecking: false,
  pyRunning: false,
  pyResult: null        // { ok, exitCode, stdout, stderr, error }
};

const EXAMPLE_LUA = `-- ForgeScript example: summarize the workspace context.
-- Pure computation needs no capabilities; forge.log is always available.
local name = (forge.workspace and forge.workspace.appVersion) or "Forge"
forge.log("hello from " .. name)
print("this line went to the log too")
return nil
`;

const EXAMPLE_MESSAGE_LUA = `-- Needs the "Show messages" capability (forge.message).
-- Without the grant, forge.message is nil and this would error — by design.
local focus = (forge.workspace and forge.workspace.trainingFocus) or "(no focus recorded)"
forge.message("Training focus: " .. focus)
`;

function draftFromRecord(record) {
  return {
    id: record.id,
    name: record.name,
    code: record.code,
    capabilities: [...record.capabilities],
    note: record.note ?? ""
  };
}

function newDraft() {
  return { id: null, name: "", code: "", capabilities: [], note: "" };
}

function capabilityBadge(id) {
  return SCRIPT_CAPABILITIES[id]?.label ?? id;
}

function renderScriptList() {
  const { scripts } = loadScripts(deps.storage);
  if (!scripts.length) return `<p class="builder-note">No scripts saved yet. Load an example or write one below.</p>`;
  return `<ul class="builder-list">${scripts.map((entry) => `
    <li>
      <div class="builder-note-row" style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;">
        <strong>${esc(entry.name)}</strong>
        ${entry.capabilities.map((id) => `<span class="label label-muted">${esc(capabilityBadge(id))}</span>`).join("")}
        <small>updated ${esc(entry.updatedAt.slice(0, 10))}</small>
        <button class="button button-quiet" type="button" data-fs-edit="${esc(entry.id)}">Open</button>
        <button class="button button-quiet" type="button" data-fs-delete="${esc(entry.id)}">Delete</button>
      </div>
      ${entry.note ? `<small>${esc(entry.note)}</small>` : ""}
    </li>`).join("")}</ul>`;
}

function renderDraftEditor() {
  const draft = uiState.draft ?? newDraft();
  return `
    <div class="builder-field-grid" style="display:grid;gap:8px;">
      <label class="builder-field">Script name <input id="fs-name" type="text" maxlength="${FORGE_SCRIPT_BOUNDARIES.maxNameChars}" value="${esc(draft.name)}" placeholder="e.g. focus summary"></label>
      <label class="builder-field">Note (optional) <input id="fs-note" type="text" maxlength="${FORGE_SCRIPT_BOUNDARIES.maxNoteChars}" value="${esc(draft.note)}" placeholder="what this script is for"></label>
      <label class="builder-field">Lua source <textarea id="fs-code" rows="10" spellcheck="false" style="font-family:var(--font-mono, monospace);">${esc(draft.code)}</textarea></label>
    </div>
    <fieldset class="builder-fieldset"><legend>Capabilities (fail-closed — nothing else exists inside the sandbox)</legend>
      ${Object.entries(SCRIPT_CAPABILITIES).map(([id, cap]) => `
        <label class="builder-check" style="display:block;margin:4px 0;">
          <input type="checkbox" data-fs-cap="${esc(id)}" ${draft.capabilities.includes(id) ? "checked" : ""}>
          <strong>${esc(cap.label)}</strong> <small>${esc(cap.description)}</small>
        </label>`).join("")}
    </fieldset>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
      <button class="button button-quiet" type="button" id="fs-lint">Check syntax</button>
      <button class="button button-primary" type="button" id="fs-run">Run in sandbox</button>
      <button class="button button-quiet" type="button" id="fs-save">Save script</button>
      <button class="button button-quiet" type="button" id="fs-new">New draft</button>
      <button class="button button-quiet" type="button" id="fs-example">Load pure-compute example</button>
      <button class="button button-quiet" type="button" id="fs-example-msg">Load message example</button>
    </div>
    <p id="fs-status" class="builder-agg" role="status">${uiState.lintResult
      ? (uiState.lintResult.ok ? "Syntax OK." : `Syntax error: ${esc(uiState.lintResult.error)}`)
      : ""}</p>
    <div id="fs-output">${renderRunOutput()}</div>`;
}

function renderRunOutput() {
  const run = uiState.lastRun;
  if (!run) return `<p class="builder-note">Run output appears here — logs, granted messages, errors and wall time. Nothing is uploaded.</p>`;
  if (run.pending) return `<p class="builder-agg">Running…</p>`;
  const lines = [
    `<p class="builder-agg"><strong>${run.ok ? "Finished" : "Failed"}</strong> in ${run.durationMs} ms · ${run.logs.length} log line(s) · ${run.messages.length} message(s)</p>`
  ];
  if (run.error) lines.push(`<p class="builder-note" style="color:var(--accent-crimson, #ff3b5c);">Error: ${esc(run.error)}</p>`);
  if (run.logs.length) lines.push(`<pre class="builder-toc">${esc(run.logs.join("\n"))}</pre>`);
  if (run.messages.length) lines.push(`<ul class="builder-list">${run.messages.map((message) => `<li><strong>message:</strong> ${esc(message)}</li>`).join("")}</ul>`);
  return lines.join("");
}

function renderSdkSection() {
  const sdk = describeSdk();
  return `
    <div class="builder-fieldset" style="margin-top:14px;">
      <legend>Extension SDK v${esc(FORGE_SCRIPT_SDK_VERSION)} — the documented surface over this sandbox</legend>
      <p class="builder-note">The SDK is the supported way to write ForgeScript extensions: the runtime contract, the complete forge.* API reference and a starter pack of validated examples. It grants nothing new — the sandbox above is still the whole world.</p>
      <div style="display:grid;gap:4px;margin:8px 0;">
        ${SDK_API_REFERENCE.map((entry) => `
          <div class="builder-note-row" style="display:grid;grid-template-columns:230px 150px minmax(0,1fr);gap:8px;align-items:baseline;">
            <code>${esc(entry.api)}</code>
            <span class="label label-muted">${entry.capability ? esc(`needs ${entry.capability}`) : "no capability"}</span>
            <small>${esc(entry.summary)}</small>
          </div>`).join("")}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;">
        ${SDK_EXAMPLES.map((example) => `<button class="button button-quiet" type="button" data-fs-sdk="${esc(example.id)}">Load: ${esc(example.title)}</button>`).join("")}
      </div>
      <small class="builder-note">${esc(sdk.scopeNote)} Runtime: ${esc(sdk.contract.language)} · opened libraries ${esc(sdk.contract.openedLibraries.join(", "))} · instruction budget ${Number(sdk.contract.instructionBudget).toLocaleString()}.</small>
    </div>`;
}

function renderPythonSection() {
  const status = uiState.pyStatus;
  const stateText = !status
    ? "Not checked. Python cannot run in the browser — the optional worker lives in the Python sidecar."
    : (status.enabled
      ? "ENABLED on the sidecar: snippets run as local Python on this machine when you send them (local-first; nothing is uploaded)."
      : `Disabled: ${status.message}`);
  const canRun = status?.enabled === true && !uiState.pyRunning;
  const result = uiState.pyResult;
  return `
    <p class="builder-note"><strong>Python research workers (optional, off by default).</strong> Python does not run in the browser. The sidecar route answers 403 unless the sidecar was started with FORGE_ENABLE_PY_WORKERS=1 — an explicit, machine-local choice documented in KNOWN_LIMITATIONS.</p>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button class="button button-quiet" type="button" id="fs-py-check" ${uiState.pyChecking ? "disabled" : ""}>${uiState.pyChecking ? "Checking…" : "Check sidecar worker"}</button>
      <span class="builder-agg">${esc(stateText)}</span>
    </div>
    <label class="builder-field" style="display:block;margin-top:8px;">Python snippet ${status?.enabled ? "" : "<small>(run is enabled only when the sidecar worker reports on)</small>"}
      <textarea id="fs-py-code" rows="4" spellcheck="false" style="font-family:var(--font-mono, monospace);" ${canRun ? "" : "disabled"}>${esc(result?.code ?? "print(sum(range(10)))")}</textarea>
    </label>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button class="button button-quiet" type="button" id="fs-py-run" ${canRun ? "" : "disabled"}>${uiState.pyRunning ? "Running…" : "Run Python locally"}</button>
      ${status?.enabled !== true && status ? `<small>${esc("The run button stays disabled until the sidecar worker reports on — no decorative dead button.")}</small>` : ""}
    </div>
    ${result ? `<pre class="builder-toc" id="fs-py-out">${esc(
      result.ok
        ? `exit ${result.exitCode ?? "(timeout)"}${result.stdout ? `\n${result.stdout}` : ""}${result.stderr ? `\n[stderr] ${result.stderr}` : ""}${result.error ? `\n[error] ${result.error}` : ""}`
        : `error: ${result.error}`
    )}</pre>` : ""}`;
}

export function renderForgeScriptPanel() {
  const root = document.querySelector("#forgescript-panel");
  if (!root) return;
  const engineNote = uiState.sandboxError
    ? `<p class="builder-note" style="color:var(--accent-crimson, #ff3b5c);">${esc(uiState.sandboxError)}</p>`
    : (uiState.sandboxLoading
      ? `<p class="builder-agg">Booting the isolated Lua sandbox (opaque-origin frame, once)…</p>`
      : (uiState.sandboxReady ? `<p class="builder-agg">Lua 5.3 sandbox ready — isolated opaque-origin frame, no page access.</p>` : ""));
  root.innerHTML = `
    <div class="builder-note-row" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline;">
      <div>
        <div class="eyebrow">EXTENSION WORKSHOP</div>
        <h3>ForgeScript Studio</h3>
        <p>${esc(FORGE_SCRIPT_NOTE)}</p>
      </div>
      <span class="label label-muted">${esc(loadScripts(deps.storage).scripts.length)}/${FORGE_SCRIPT_BOUNDARIES.maxScripts} scripts</span>
    </div>
    ${engineNote}
    ${renderScriptList()}
    ${renderDraftEditor()}
    ${renderSdkSection()}
    ${renderPythonSection()}
  `;
  wire(root);
}

function readDraftFromDom(root) {
  const draft = uiState.draft ?? newDraft();
  const name = root.querySelector("#fs-name")?.value ?? draft.name;
  const note = root.querySelector("#fs-note")?.value ?? draft.note;
  const code = root.querySelector("#fs-code")?.value ?? draft.code;
  const capabilities = Array.from(root.querySelectorAll("[data-fs-cap]")).filter((box) => box.checked).map((box) => box.dataset.fsCap);
  return { ...draft, name, note, code, capabilities };
}

function wire(root) {
  const setStatus = (text) => {
    const statusEl = root.querySelector("#fs-status");
    if (statusEl) statusEl.textContent = text;
  };

  root.querySelectorAll("[data-fs-edit]").forEach((button) => button.addEventListener("click", () => {
    const { scripts } = loadScripts(deps.storage);
    const record = scripts.find((entry) => entry.id === button.dataset.fsEdit);
    if (!record) return;
    uiState.draft = draftFromRecord(record);
    uiState.selectedId = record.id;
    uiState.lastRun = null;
    uiState.lintResult = null;
    renderForgeScriptPanel();
  }));
  root.querySelectorAll("[data-fs-delete]").forEach((button) => button.addEventListener("click", () => {
    deleteScript(deps.storage, button.dataset.fsDelete);
    if (uiState.draft?.id === button.dataset.fsDelete) uiState.draft = newDraft();
    deps.onChanged();
    renderForgeScriptPanel();
  }));

  root.querySelector("#fs-new")?.addEventListener("click", () => {
    uiState.draft = newDraft();
    uiState.lastRun = null;
    uiState.lintResult = null;
    renderForgeScriptPanel();
  });
  root.querySelector("#fs-example")?.addEventListener("click", () => {
    uiState.draft = { ...newDraft(), name: "workspace hello", code: EXAMPLE_LUA, capabilities: [] };
    uiState.lastRun = null;
    uiState.lintResult = null;
    renderForgeScriptPanel();
  });
  root.querySelector("#fs-example-msg")?.addEventListener("click", () => {
    uiState.draft = {
      ...newDraft(), name: "focus message", code: EXAMPLE_MESSAGE_LUA,
      capabilities: ["workspace.read", "ui.message"], note: "reads the focus, raises one message"
    };
    uiState.lastRun = null;
    uiState.lintResult = null;
    renderForgeScriptPanel();
  });
  // v14.0.0 Extension SDK starter pack: the supported path from an SDK
  // example to a validated registry draft (sdkExampleToDraft runs the
  // engine's own validation — no hand-rolled records).
  root.querySelectorAll("[data-fs-sdk]").forEach((button) => button.addEventListener("click", () => {
    const example = SDK_EXAMPLES.find((entry) => entry.id === button.dataset.fsSdk);
    if (!example) return;
    uiState.draft = { ...newDraft(), ...sdkExampleToDraft(example) };
    uiState.lastRun = null;
    uiState.lintResult = null;
    renderForgeScriptPanel();
  }));

  root.querySelector("#fs-lint")?.addEventListener("click", async () => {
    const ready = await ensureSandbox(setStatus);
    if (!ready) return;
    const draft = readDraftFromDom(root);
    uiState.lintResult = await lintInSandbox(draft.code);
    renderForgeScriptPanel();
  });

  root.querySelector("#fs-run")?.addEventListener("click", async () => {
    const ready = await ensureSandbox(setStatus);
    if (!ready) return;
    const draft = readDraftFromDom(root);
    uiState.lastRun = { pending: true };
    renderForgeScriptPanel();
    const workspace = draft.capabilities.includes("workspace.read")
      ? (typeof deps.workspaceContext === "function" ? deps.workspaceContext() : {})
      : null;
    try {
      uiState.lastRun = await runInSandbox(draft.code, { capabilities: draft.capabilities, workspace });
    } catch (error) {
      uiState.lastRun = { ok: false, logs: [], messages: [], error: error.message, durationMs: 0 };
      uiState.sandboxReady = false;
      uiState.sandboxError = error.message;
    }
    renderForgeScriptPanel();
  });

  root.querySelector("#fs-save")?.addEventListener("click", () => {
    const draft = readDraftFromDom(root);
    try {
      const { record } = upsertScript(deps.storage, draft);
      uiState.draft = draftFromRecord(record);
      setStatus(`Saved "${record.name}".`);
      deps.onChanged();
    } catch (error) {
      setStatus(error.message);
      return;
    }
    renderForgeScriptPanel();
  });

  root.querySelector("#fs-py-check")?.addEventListener("click", async () => {
    uiState.pyChecking = true;
    renderForgeScriptPanel();
    uiState.pyStatus = await (typeof deps.checkPythonWorker === "function" ? deps.checkPythonWorker() : Promise.resolve({ enabled: false, message: "worker check not wired in this build" }));
    uiState.pyChecking = false;
    renderForgeScriptPanel();
  });

  root.querySelector("#fs-py-run")?.addEventListener("click", async () => {
    if (uiState.pyStatus?.enabled !== true || typeof deps.runPythonWorker !== "function") return;
    const code = root.querySelector("#fs-py-code")?.value ?? "";
    uiState.pyRunning = true;
    renderForgeScriptPanel();
    const result = await deps.runPythonWorker(code);
    uiState.pyResult = { ...result, code };
    uiState.pyRunning = false;
    renderForgeScriptPanel();
  });
}

async function ensureSandbox(setStatus) {
  if (uiState.sandboxReady) return true;
  uiState.sandboxLoading = true;
  renderForgeScriptPanel();
  try {
    // Warm the frame with a trivial lint RPC — readiness includes the
    // sandbox answering, not just the iframe existing.
    await lintInSandbox("return 1");
    uiState.sandboxReady = true;
    uiState.sandboxLoading = false;
    return true;
  } catch (error) {
    uiState.sandboxLoading = false;
    uiState.sandboxError = error.message;
    setStatus(error.message);
    renderForgeScriptPanel();
    return false;
  }
}
