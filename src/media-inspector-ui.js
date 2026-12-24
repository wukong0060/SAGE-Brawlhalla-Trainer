// SAGE FORGE — Media Inspector panel (v13.1.0).
// UI for the File Hub's binary container-signature validator: pick a file,
// the browser reads at most the first 64 bytes plus the reported size, and
// the inspector prints the detected container, the extension match and the
// honesty boundary. The file never leaves the browser tab and no byte is
// persisted — the panel stores nothing.

import { inspectBinaryFile, MEDIA_SNIFF_BYTES, FILE_HUB_NOTE } from "./file-hub.js";

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export function renderMediaInspectorPanel() {
  const root = document.querySelector("#media-inspector-panel");
  if (!root) return;
  root.innerHTML = `
    <div class="settings-heading"><span class="settings-icon">◉</span><div><h3>Media &amp; document inspector (v13.1.0)</h3><p>Container-signature check for binary files — reads the first ${MEDIA_SNIFF_BYTES} bytes, nothing more</p></div></div>
    <label class="builder-field">File <input type="file" id="media-inspect-input"></label>
    <div id="media-inspect-result" aria-live="polite"><p class="builder-note">Images, video/audio containers, PDF/ZIP documents and Forge packs are detected by signature; the filename extension is checked against it and never trusted alone. No payload is parsed, uploaded or stored.</p></div>
    <p class="builder-note">${esc(FILE_HUB_NOTE)}</p>`;
  const input = root.querySelector("#media-inspect-input");
  input?.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    const box = root.querySelector("#media-inspect-result");
    try {
      const head = new Uint8Array(await file.slice(0, MEDIA_SNIFF_BYTES).arrayBuffer());
      const result = inspectBinaryFile({ filename: file.name, size: file.size, head });
      const rows = [
        `<strong>${esc(result.filename)}</strong> · ${result.reportedSize.toLocaleString()} bytes`,
        `Detected: <strong>${esc(result.detected ?? "no known container signature")}</strong>${result.family ? ` (${esc(result.family)})` : ""} · container ${esc(result.container ?? "unknown")}`,
        `Extension ${esc(result.extension ?? "(none)")} · match ${esc(String(result.extensionMatch))}`,
        `Signature head: <code>${esc(result.signature ?? "n/a")}</code>`
      ];
      box.innerHTML = `
        <p class="builder-agg">${rows.join("<br>")}</p>
        ${result.warnings.length ? `<p class="builder-note">Warnings: ${esc(result.warnings.join(" · "))}</p>` : ""}
        <p class="builder-note">${esc(result.boundaries)}</p>`;
    } catch (error) {
      box.innerHTML = `<p class="builder-note builder-note-error">Inspection rejected: ${esc(error.message)}</p>`;
    }
  });
}
