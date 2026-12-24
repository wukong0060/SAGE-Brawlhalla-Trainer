/**
 * SAGE FORGE — server port resolution (v11.1.0).
 *
 * The dossier's launch-culture requirement: a second Forge server must select
 * the next free port with a clear printed reason (the recovered v1.3 fallback
 * set this precedent — "second server selected 4174 after 4173 was occupied").
 *
 * Rules:
 *  - explicit PORT env var is honoured strictly (no scan): the E2E harness,
 *    Tauri shell and any scripted integration depend on deterministic ports,
 *    and a busy explicit port is a hard, clearly-reported error;
 *  - without PORT, the default 4173 is probed first, then 4174..4189;
 *  - probing uses a real bind test (net.createServer), not a guess.
 */
import net from "node:net";

export const DEFAULT_PORT = 4173;
export const PORT_SCAN_END = 4189;

export function isPortFree(port, host = "127.0.0.1", timeoutMs = 250) {
  return new Promise((resolve) => {
    const server = net.createServer();
    let settled = false;
    const timer = setTimeout(() => finish(false), timeoutMs);
    const finish = (free) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { server.close(); } catch { /* already closed */ }
      resolve(free);
    };
    server.once("error", () => finish(false));
    server.listen(port, host, () => finish(true));
  });
}

/**
 * Resolve the port to listen on. Returns { port, attempted, scanned } where
 * `attempted` lists every port probed (for the console message) and `scanned`
 * says whether a fallback scan happened.
 */
export async function resolveServerPort(explicitPort = null) {
  if (Number.isInteger(explicitPort) && explicitPort > 0) {
    if (await isPortFree(explicitPort)) return { port: explicitPort, attempted: [explicitPort], scanned: false };
    throw new Error(
      `Port ${explicitPort} is already in use (PORT was set explicitly, so Forge will not scan for another port). ` +
      `Stop the other process or choose a different PORT value.`
    );
  }
  const attempted = [];
  for (let port = DEFAULT_PORT; port <= PORT_SCAN_END; port += 1) {
    attempted.push(port);
    if (await isPortFree(port)) return { port, attempted, scanned: attempted.length > 1 };
  }
  throw new Error(
    `No free port in the ${DEFAULT_PORT}–${PORT_SCAN_END} range. Free one of them or start Forge with an explicit PORT value.`
  );
}
