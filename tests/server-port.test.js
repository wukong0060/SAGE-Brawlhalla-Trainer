// Server port resolution (v12.0.0) — explicit PORT is strict, the default
// scans forward with a real bind probe. The E2E harness and the Tauri shell
// depend on the strict explicit behaviour staying deterministic.
import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { isPortFree, resolveServerPort, DEFAULT_PORT, PORT_SCAN_END } from "../src/server-port.js";

async function occupy(port, host = "127.0.0.1") {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return server;
}

test("constants: the documented default and scan ceiling", () => {
  assert.equal(DEFAULT_PORT, 4173);
  assert.equal(PORT_SCAN_END, 4189);
});

test("isPortFree reports a genuinely free port and a genuinely occupied one", async () => {
  assert.equal(await isPortFree(4173), true, "sandbox probe port should be free (test occupiers release their ports immediately)");
  const server = await occupy(4173);
  try {
    assert.equal(await isPortFree(4173), false, "an actually-listening port must report busy");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("explicit PORT picks that port when free and refuses to scan", async () => {
  const result = await resolveServerPort(4173);
  assert.deepEqual(result, { port: 4173, attempted: [4173], scanned: false });
  const server = await occupy(4277);
  try {
    await assert.rejects(
      () => resolveServerPort(4277),
      /Port 4277 is already in use.*will not scan/s,
      "explicit ports fail loudly instead of silently moving"
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("without an explicit port, an occupied default scans forward and reports the move", async () => {
  const server = await occupy(4173);
  try {
    const result = await resolveServerPort(null);
    assert.equal(result.port, 4174);
    assert.equal(result.scanned, true);
    assert.deepEqual(result.attempted, [4173, 4174]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("when every scan port is busy the error names the whole range and the escape hatch", async () => {
  const occupiers = [];
  try {
    for (let port = DEFAULT_PORT; port <= PORT_SCAN_END; port += 1) {
      occupiers.push(await occupy(port));
    }
    await assert.rejects(
      () => resolveServerPort(null),
      /No free port in the 4173–4189 range.*explicit PORT/s,
      "an exhausted scan must fail loudly with the escape hatch"
    );
  } finally {
    for (const server of occupiers) await new Promise((resolve) => server.close(resolve));
  }
});
