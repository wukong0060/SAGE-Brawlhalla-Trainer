import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const out = path.join(root, "dist");
const TEXT_FILE = /\.(js|mjs|html|css|json|svg|md|lua)$/i;

// Windows checkouts carry CRLF; normalising the copied text keeps dist
// byte-identical across platforms so the performance budgets measure content,
// not line endings.
async function normalizeText(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await normalizeText(full);
      continue;
    }
    if (!TEXT_FILE.test(entry.name)) continue;
    const text = await readFile(full, "utf8");
    if (!text.includes("\r\n")) continue;
    await writeFile(full, text.replace(/\r\n/g, "\n"));
  }
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(root, "index.html"), path.join(out, "index.html"));
await cp(path.join(root, "src"), path.join(out, "src"), { recursive: true });
await cp(path.join(root, "assets"), path.join(out, "assets"), { recursive: true });
await cp(path.join(root, "sandbox"), path.join(out, "sandbox"), { recursive: true });
await normalizeText(out);
console.log("Static app built to dist/. Use the Tauri CLI and native toolchain for desktop bundles.");
