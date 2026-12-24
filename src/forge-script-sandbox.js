// SAGE FORGE — ForgeScript sandbox transport (v12.4.0).
//
// The Forge page enforces a strict CSP (`script-src 'self'`, no
// 'unsafe-eval') and that is correct — the fengari bundle needs runtime code
// generation at init, so it cannot execute inside the hardened page. Instead
// of weakening the page CSP, the Lua VM runs inside a hidden iframe pointing
// at /sandbox/forge-lua.html:
//   - that document is served by the local Forge server with a SCOPED policy
//     (`script-src 'self' 'unsafe-eval'`) — the allowance exists only inside
//     the sandbox frame's document, never in the app pages;
//   - the iframe carries sandbox="allow-scripts" — an opaque origin with no
//     access to the app's DOM, localStorage, cookies or same-origin network;
//   - all communication happens over a strict postMessage RPC (one reply per
//     id, a watchdog timeout recycles the frame).
//
// The runtime rules (sandbox/forge-lua-runtime.js) mirror src/forge-script.js
// exactly: tests pin the critical literals on both sides so drift fails.

const SANDBOX_URL = "/sandbox/forge-lua.html";
const RUN_TIMEOUT_MS = 20_000;

let framePromise = null;
let frameEl = null;
let pending = new Map();
let nextId = 1;

function disposeFrame(reason) {
  if (frameEl) { frameEl.remove(); frameEl = null; }
  framePromise = null;
  for (const [, entry] of pending) entry.reject(new Error(`ForgeScript sandbox unavailable (${reason})`));
  pending = new Map();
}

async function ensureSandbox() {
  if (framePromise) return framePromise;
  framePromise = (async () => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("title", "ForgeScript sandbox (isolated)");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.display = "none";
    const ready = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("ForgeScript sandbox did not signal readiness in time (is dist/sandbox/ deployed?).")), RUN_TIMEOUT_MS);
      const onMessage = (event) => {
        if (event.data?.forgeSandboxRpc && event.data.kind === "ready") {
          clearTimeout(timeout);
          window.removeEventListener("message", onMessage);
          resolve(iframe);
        } else if (event.data?.forgeSandboxRpc && event.data.kind === "error") {
          clearTimeout(timeout);
          window.removeEventListener("message", onMessage);
          reject(new Error(event.data.error ?? "sandbox boot error"));
        }
      };
      window.addEventListener("message", onMessage);
    });
    iframe.src = SANDBOX_URL;
    document.body.appendChild(iframe);
    frameEl = iframe;
    await ready;
    window.addEventListener("message", (event) => {
      if (event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!data?.forgeSandboxRpc || !data.id) return;
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      clearTimeout(entry.timer);
      entry.resolve(data);
    });
    return iframe;
  })();
  framePromise.catch(() => disposeFrame("initialisation failed"));
  return framePromise;
}

function rpc(payload) {
  return ensureSandbox().then((iframe) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      disposeFrame("rpc timeout");
      reject(new Error("ForgeScript sandbox did not answer in time (run stopped, frame recycled)."));
    }, RUN_TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    iframe.contentWindow.postMessage({ forgeSandboxRequest: true, id, ...payload }, "*");
  }));
}

/** Compile-only syntax check through the sandbox. Same shape as lintScript. */
export async function lintInSandbox(code) {
  const reply = await rpc({ kind: "lint", code: String(code ?? "") });
  return { ok: reply.ok === true, error: reply.error ?? null };
}

/** Run a script through the sandbox. Same shape as runScript. */
export async function runInSandbox(code, { capabilities = [], workspace = null, instructionBudget } = {}) {
  const reply = await rpc({ kind: "run", code: String(code ?? ""), capabilities, workspace, instructionBudget });
  return {
    ok: reply.ok === true,
    logs: Array.isArray(reply.logs) ? reply.logs : [],
    messages: Array.isArray(reply.messages) ? reply.messages : [],
    error: reply.error ?? null,
    durationMs: typeof reply.durationMs === "number" ? reply.durationMs : 0
  };
}

/** Recycle the sandbox frame (used on errors and by tests). */
export function resetSandbox() {
  disposeFrame("reset");
}
