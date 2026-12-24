import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filterApiPayload, validateApiRequest, buildUpstreamUrl, endpointRequiresKey } from "./src/competitive-data.js";
import { requestAnalystRecommendation, resolveAnalystEnv } from "./src/analyst-bridge.js";
import { resolveAiProvider } from "./src/ai-provider.js";
import { handleAiStatus, handleAiAnalyst, handleAiChat, handleAiDebrief, aiStatusPayload } from "./src/ai-server-routes.js";
import { resolveServerPort, DEFAULT_PORT } from "./src/server-port.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "dist");
// The Brawlhalla API key is read once per boot and stays server-side. It is
// never echoed in errors, logs or responses; without it the bridge fail-closes
// with an honest setup message instead of returning upstream 401 noise.
const BRAWLHALLA_API_KEY = (process.env.FORGE_BRAWLHALLA_API_KEY ?? "").trim();
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".mjs": "text/javascript; charset=utf-8" };
const API_WINDOW_MS = 5 * 60 * 1000;
const API_MAX_REQUESTS = 100;
const AI_WINDOW_MS = 60 * 1000;
const AI_MAX_REQUESTS = 12;
const apiRequestTimes = [];
const aiRequestTimes = [];

// The provider is resolved once per server lifetime: the z-ai SDK module is
// cached, the key-based endpoint is re-read from the environment each boot.
let providerPromise = null;
function getProvider() {
  if (!providerPromise) providerPromise = resolveAiProvider(process.env);
  return providerPromise;
}

function aiRateLimited() {
  const now = Date.now();
  while (aiRequestTimes.length && aiRequestTimes[0] <= now - AI_WINDOW_MS) aiRequestTimes.shift();
  if (aiRequestTimes.length >= AI_MAX_REQUESTS) return true;
  aiRequestTimes.push(now);
  return false;
}

async function readJsonBody(req, res, limitBytes = 200_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) {
      sendJson(res, 413, { status: "error", message: "Request body exceeds the local 200 KB limit." });
      return null;
    }
    chunks.push(chunk);
  }
  try {
    const text = Buffer.concat(chunks).toString("utf8");
    return text ? JSON.parse(text) : {};
  } catch {
    sendJson(res, 400, { status: "error", message: "Request body must be valid JSON." });
    return null;
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"
  });
  res.end(JSON.stringify(payload));
}

async function proxyBrawlhallaApi(url, res) {
  const endpoint = decodeURIComponent(url.pathname.slice("/api/brawlhalla/".length));
  const query = Object.fromEntries(url.searchParams.entries());
  // Per-endpoint key policy (v12.4.0, live-verified 2026-11-24): ranked
  // leaderboards and the legend catalog are served keyless by the upstream
  // API; player stats, search and clan 403 without a key, so only those
  // fail-close here. The old behaviour blocked ALL of them behind the key.
  if (endpointRequiresKey(endpoint) && !BRAWLHALLA_API_KEY) {
    return sendJson(res, 503, { error: "This Brawlhalla API endpoint needs a key: restart the Forge server with FORGE_BRAWLHALLA_API_KEY=<your key from dev.brawlhalla.com>. Ranked leaderboards and the legend catalog work without a key (live-verified 2026-11-24); player stats, player search and clan lookup stay offline until the key is set." });
  }
  let cleanQuery;
  try { cleanQuery = validateApiRequest(endpoint, query); }
  catch (error) { return sendJson(res, 400, { error: error.message }); }

  const now = Date.now();
  while (apiRequestTimes.length && apiRequestTimes[0] <= now - API_WINDOW_MS) apiRequestTimes.shift();
  if (apiRequestTimes.length >= API_MAX_REQUESTS) {
    return sendJson(res, 429, { error: "Forge local API request guard reached. Wait before trying again." });
  }
  apiRequestTimes.push(now);

  let target;
  try { target = buildUpstreamUrl(endpoint, cleanQuery, BRAWLHALLA_API_KEY); }
  catch (error) { return sendJson(res, 500, { error: error.message }); }
  try {
    const upstream = await fetch(target, {
      method: "GET",
      headers: { Accept: "application/json", "User-Agent": "Forge-Brawlhalla-Coach/1.5" },
      signal: AbortSignal.timeout(12000)
    });
    const text = await upstream.text();
    let payload;
    try { payload = text ? JSON.parse(text) : {}; }
    catch { return sendJson(res, 502, { error: "Brawlhalla API returned an invalid response." }); }
    if (!upstream.ok) {
      if (upstream.status === 401 || upstream.status === 403) {
        return sendJson(res, upstream.status, { error: "The Brawlhalla API rejected this request as forbidden (live-verified keyless behaviour for player stats, search and clan). Set a valid FORGE_BRAWLHALLA_API_KEY on the Forge server to use this endpoint." });
      }
      const message = typeof payload?.message === "string" ? payload.message.slice(0, 180) : `Brawlhalla API returned HTTP ${upstream.status}.`;
      return sendJson(res, upstream.status, { error: message, retryAfter: upstream.headers.get("retry-after") || null });
    }
    try { return sendJson(res, 200, filterApiPayload(endpoint, payload)); }
    catch (error) { return sendJson(res, 502, { error: `Brawlhalla API response did not match the expected schema: ${error.message}` }); }
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return sendJson(res, 502, { error: timeout ? "Brawlhalla API request timed out. Try again later." : "Could not reach the Brawlhalla API. Check your connection and try again." });
  }
}

function routeResult(res, result) {
  return sendJson(res, result.httpStatus, result.payload);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/ai/status") {
      if (req.method !== "GET") return sendJson(res, 405, { status: "error", message: "Only GET is supported for AI status." });
      const provider = await getProvider();
      return sendJson(res, 200, aiStatusPayload(provider));
    }
    if (url.pathname === "/api/ai/analyst" || url.pathname === "/api/analyst" || url.pathname === "/api/ai/chat" || url.pathname === "/api/ai/debrief") {
      if (req.method !== "POST") return sendJson(res, 405, { status: "error", message: "AI endpoints accept POST only." });
      if (aiRateLimited()) return sendJson(res, 429, { status: "error", message: "Forge AI request guard reached (12/minute). Wait before trying again." });
      const body = await readJsonBody(req, res);
      if (body === null) return;
      const provider = await getProvider();
      if (url.pathname === "/api/ai/analyst" || url.pathname === "/api/analyst") {
        if (!provider.configured && !resolveAnalystEnv(process.env).configured) {
          return sendJson(res, 501, { status: "unconfigured", message: "No AI provider configured (install z-ai-web-dev-sdk or set FORGE_AI_API_KEY). The rule-based focus stays active." });
        }
        if (provider.configured) return routeResult(res, await handleAiAnalyst(body, { provider }));
        const config = resolveAnalystEnv(process.env);
        const result = await requestAnalystRecommendation(body, { config });
        if (result.status === "ok") return sendJson(res, 200, result);
        if (result.status === "invalid") return sendJson(res, 422, result);
        if (result.status === "unconfigured") return sendJson(res, 501, result);
        return sendJson(res, 502, result);
      }
      if (url.pathname === "/api/ai/chat") return routeResult(res, await handleAiChat(body, { provider }));
      return routeResult(res, await handleAiDebrief(body, { provider }));
    }
    if (url.pathname.startsWith("/api/brawlhalla/")) {
      if (req.method !== "GET") return sendJson(res, 405, { error: "Only GET is supported for this API bridge." });
      return await proxyBrawlhallaApi(url, res);
    }
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    // The ForgeScript sandbox document (v12.4.0) is the ONE path with a scoped
    // policy that allows runtime code generation: the fengari Lua VM needs it
    // at init. It is always embedded as sandbox="allow-scripts" (opaque
    // origin) — the app pages keep the strict script-src 'self' policy below.
    if (pathname.startsWith("/sandbox/") && pathname.endsWith(".js")) {
      const sandboxJs = path.resolve(root, `.${pathname}`);
      if (!sandboxJs.startsWith(root + path.sep)) throw new Error("Invalid path");
      const body = await readFile(sandboxJs);
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-eval'; frame-ancestors 'self'" });
      res.end(body);
      return;
    }
    if (pathname === "/sandbox/forge-lua.html") {
      const body = await readFile(path.resolve(root, pathname.slice(1)));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-eval'; frame-ancestors 'self'" });
      res.end(body);
      return;
    }
    const full = path.resolve(root, `.${pathname}`);
    if (!full.startsWith(root + path.sep) && full !== root) throw new Error("Invalid path");
    const body = await readFile(full);
    res.writeHead(200, { "Content-Type": mime[path.extname(full)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self' http://127.0.0.1:* http://localhost:*; media-src 'self' blob:; frame-src 'self' https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end("Not found");
  }
});
// Port resolution (v11.1.0): an explicit PORT is honoured strictly; without
// one, Forge probes 4173 and scans forward to 4189, printing the reason when
// it moves. A listen race on a busy port still fails with the clear message
// below instead of an unhandled EADDRINUSE stack.
const explicitPort = process.env.PORT ? Number(process.env.PORT) : null;
const resolved = await resolveServerPort(explicitPort && Number.isInteger(explicitPort) && explicitPort > 0 ? explicitPort : null);
server.on("error", (error) => {
  if (error?.code === "EADDRINUSE") {
    console.error(`[FORGE] Port ${resolved.port} was taken between the probe and the listen. Re-run Forge (without PORT set) to pick the next free port.`);
    process.exit(1);
  }
  throw error;
});
server.listen(resolved.port, "127.0.0.1", () => {
  const moved = resolved.scanned ? ` (ports ${resolved.attempted.slice(0, -1).join(", ")} occupied — selected ${resolved.port})` : (explicitPort ? " (explicit PORT)" : "");
  console.log(`Forge local workspace: http://127.0.0.1:${resolved.port}${moved}`);
  if (!explicitPort && !resolved.scanned) console.log(`Forge tip: the default port is ${DEFAULT_PORT}; set PORT=<n> to pin one.`);
});
