// SAGE FORGE — ForgeScript sidecar probe (v12.4.0).
//
// The ONE network touchpoint of the ForgeScript feature: explicit,
// user-triggered calls to the optional Python sidecar (127.0.0.1:8000).
// No knowledge data, no sync, no automatic fetching — the panel only calls
// these when the user clicks "Check sidecar worker" or "Run Python".
// Everything fails honest: an unreachable sidecar is reported as offline,
// never retried in the background.

export const SIDECAR_BASE_DEFAULT = "http://127.0.0.1:8000";

export async function probeScriptWorker({ baseUrl = SIDECAR_BASE_DEFAULT, timeoutMs = 4000 } = {}) {
  try {
    const response = await fetch(`${baseUrl}/api/script/status`, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return { enabled: false, message: `sidecar answered HTTP ${response.status}` };
    const body = await response.json();
    return body?.enabled === true
      ? { enabled: true, message: body.message ?? "worker enabled" }
      : { enabled: false, message: body?.message ?? "worker disabled" };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return { enabled: false, message: `sidecar not reachable (${timedOut ? "timed out" : "offline"})` };
  }
}

export async function runPythonSnippet(code, { baseUrl = SIDECAR_BASE_DEFAULT, timeoutMs = 12000 } = {}) {
  if (typeof code !== "string" || !code.trim()) return { ok: false, error: "Snippet is empty." };
  try {
    const response = await fetch(`${baseUrl}/api/script/py`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.slice(0, 40_000), timeoutMs: 8000 }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (response.status === 403) {
      const detail = await response.json().catch(() => ({}));
      return { ok: false, error: detail?.detail ?? "Python workers are off on the sidecar." };
    }
    if (!response.ok) return { ok: false, error: `sidecar answered HTTP ${response.status}` };
    const body = await response.json();
    return { ok: true, exitCode: body.exitCode, stdout: body.stdout ?? "", stderr: body.stderr ?? "", error: body.error ?? null };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return { ok: false, error: timedOut ? "sidecar request timed out" : "sidecar not reachable" };
  }
}
