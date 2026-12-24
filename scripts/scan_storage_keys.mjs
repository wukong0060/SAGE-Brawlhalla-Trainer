// Authoritative localStorage write-set scanner (v11.1.0).
// Two passes over src/: (1) collect every `const NAME = "forge.*"` constant
// globally; (2) collect every setItem call site, resolving identifier
// arguments through the global constant map. The result is the definitive
// list of stores the platform writes; tests/workspace-backup.test.js runs
// the same algorithm and requires the backup registry to cover it exactly.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SRC_ROOT = process.argv[2] ?? "/home/z/my-project/forge-extract/src";

function listFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) listFiles(full, acc);
    else if (full.endsWith(".js") || full.endsWith(".jsx")) acc.push(full);
  }
  return acc;
}

const files = listFiles(SRC_ROOT);
const constants = new Map(); // name -> value (global across files)
for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/const\s+([A-Za-z0-9_]*(?:KEY|STORE|Storage)[A-Za-z0-9_]*)\s*=\s*"(forge\.[A-Za-z0-9.-]+)"/g)) {
    constants.set(match[1], match[2]);
  }
}

const written = new Set();
for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const call of source.matchAll(/setItem(?:\?\.|\?\?)?\s*\(\s*([A-Za-z0-9_"'.`]+)/g)) {
    const argument = call[1];
    const literal = /^["'`]/.test(argument)
      ? argument.slice(1, argument.lastIndexOf(argument[0]))
      : constants.get(argument);
    if (literal && /^forge\.[a-z0-9][A-Za-z0-9.-]*$/.test(literal)) written.add(literal);
  }
}

console.log(JSON.stringify([...written].sort(), null, 2));
console.error(`write-set: ${written.size} keys`);
