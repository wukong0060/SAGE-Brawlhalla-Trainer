// Visual debug overlay (SIM-006) — a Forge-simulator-only readout.
// Lines describe the deterministic Forge approximation frame by frame. They
// are NOT game telemetry: no claim is made about Brawlhalla's engine, and the
// overlay must stay opt-in via the `sim.debugOverlay` feature flag.

export const DEBUG_OVERLAY_LINE_LIMIT = 8;

function clamp(value) {
  return Number.isFinite(value) ? value : 0;
}

/** Pure formatter: returns the overlay text lines for one simulator state. */
export function formatDebugLines(state, physics, context = {}) {
  if (!state || typeof state !== "object") return [];
  const frame = Number.isFinite(state.frame) ? state.frame : 0;
  const metrics = state.metrics && typeof state.metrics === "object" ? state.metrics : {};
  const grounded = state.grounded === true ? "grounded" : "airborne";
  const lines = [
    `frame ${frame} · ${grounded}`,
    `x ${clamp(state.x).toFixed(1)}  y ${clamp(state.y).toFixed(1)}`,
    `vx ${clamp(state.vx).toFixed(2)}  vy ${clamp(state.vy).toFixed(2)}`,
    `jumps ${metrics.jumps ?? 0} (air ${metrics.airJumpsRemaining ?? 0})  dashes ${metrics.dashes ?? 0}`,
    `dashJumps ${metrics.dashJumps ?? 0}  wallJumps ${metrics.wallJumps ?? 0}  landings ${metrics.landings ?? 0}`,
  ];
  if (context.modelSignature) lines.push(context.modelSignature);
  lines.push("Forge approximation — not game telemetry");
  return lines.slice(0, DEBUG_OVERLAY_LINE_LIMIT);
}

/** Canvas painter: opt-in, draws a compact panel in the stage's top-right. */
export function drawDebugOverlay(ctx, lines, world = { width: 1120 }) {
  if (!ctx || !Array.isArray(lines) || !lines.length) return;
  const boxWidth = 232;
  const lineHeight = 15;
  const boxHeight = lines.length * lineHeight + 14;
  const x = clamp(world.width) - boxWidth - 14;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = "rgba(7,10,16,.82)";
  ctx.strokeStyle = "rgba(120,225,255,.4)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, 14, boxWidth, boxHeight, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9fe8ff";
  ctx.font = "600 10px ui-monospace, monospace";
  lines.forEach((line, index) => {
    ctx.fillText(String(line).slice(0, 46), x + 10, 32 + index * lineHeight);
  });
  ctx.restore();
}
