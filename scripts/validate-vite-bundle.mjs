#!/usr/bin/env node
/**
 * Validate SAGE FORGE's Vite library-mode output.
 * A tiny entrypoint is valid when it loads the real app from hashed code-split chunks.
 */
import fs from 'node:fs';
import path from 'node:path';

const distRoot = path.resolve(process.argv[2] || 'dist');
const uiRoot = path.join(distRoot, 'ui');
const htmlPath = path.join(distRoot, 'index.html');
const entryPath = path.join(uiRoot, 'forge-ui.js');
const MIN_TOTAL_JS_BYTES = 50 * 1024;
const MIN_LARGEST_CHUNK_BYTES = 10 * 1024;

function fail(message) {
  console.error('SAGE FORGE bundle validation failed: ' + message);
  process.exit(1);
}

function statFile(filePath, label) {
  let info;
  try { info = fs.statSync(filePath); }
  catch { fail(label + ' is missing: ' + path.relative(distRoot, filePath)); }
  if (!info.isFile() || info.size <= 0) fail(label + ' is empty or is not a regular file: ' + path.relative(distRoot, filePath));
  return info;
}

function collectJavaScript(directory) {
  const results = [];
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) results.push(...collectJavaScript(fullPath));
    else if (item.isFile() && item.name.endsWith('.js')) results.push(fullPath);
  }
  return results;
}

if (!fs.existsSync(distRoot) || !fs.statSync(distRoot).isDirectory()) fail('distribution directory does not exist: ' + distRoot);
statFile(htmlPath, 'Production HTML');
statFile(entryPath, 'React/Vite entrypoint');

const html = fs.readFileSync(htmlPath, 'utf8');
if (!/\bsrc=["']\/ui\/forge-ui\.js(?:\?[^"']*)?["']/.test(html)) fail('dist/index.html does not load /ui/forge-ui.js.');

const jsFiles = collectJavaScript(uiRoot);
const chunks = jsFiles.filter((filePath) => path.resolve(filePath) !== path.resolve(entryPath));
if (chunks.length === 0) fail('no code-split JavaScript chunks were found under dist/ui/.');

let totalBytes = 0;
let largestChunkBytes = 0;
for (const filePath of jsFiles) {
  const info = statFile(filePath, 'JavaScript bundle file');
  totalBytes += info.size;
  if (path.resolve(filePath) !== path.resolve(entryPath)) largestChunkBytes = Math.max(largestChunkBytes, info.size);
}
if (totalBytes < MIN_TOTAL_JS_BYTES) fail('the combined JavaScript payload is too small (' + totalBytes + ' bytes; expected at least ' + MIN_TOTAL_JS_BYTES + ').');
if (largestChunkBytes < MIN_LARGEST_CHUNK_BYTES) fail('the largest application chunk is too small (' + largestChunkBytes + ' bytes; expected at least ' + MIN_LARGEST_CHUNK_BYTES + ').');

const importPattern = /\b(?:from\s*|import\s*(?:\(\s*)?)["']([^"']+\.js(?:\?[^"']*)?)["']/g;
let resolvedImports = 0;
let entryImports = 0;
for (const sourcePath of jsFiles) {
  const source = fs.readFileSync(sourcePath, 'utf8');
  importPattern.lastIndex = 0;
  let match;
  while ((match = importPattern.exec(source)) !== null) {
    const specifier = match[1].split('?')[0];
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) continue;
    const resolvedPath = path.resolve(path.dirname(sourcePath), decodeURIComponent(specifier));
    const relativeToUi = path.relative(uiRoot, resolvedPath);
    if (relativeToUi.startsWith('..') || path.isAbsolute(relativeToUi)) fail('local import escapes dist/ui/: ' + specifier + ' in ' + path.relative(distRoot, sourcePath));
    statFile(resolvedPath, 'Imported chunk (' + specifier + ')');
    resolvedImports += 1;
    if (path.resolve(sourcePath) === path.resolve(entryPath)) entryImports += 1;
  }
}
if (entryImports === 0) fail('forge-ui.js does not reference any generated application chunks.');

console.log('SAGE FORGE bundle validation passed.');
console.log('  HTML entry: ' + path.relative(distRoot, htmlPath));
console.log('  React entrypoint: ' + path.relative(distRoot, entryPath) + ' (' + statFile(entryPath, 'React/Vite entrypoint').size + ' bytes)');
console.log('  Application chunks: ' + chunks.length);
console.log('  Resolved local ESM imports: ' + resolvedImports);
console.log('  Combined JavaScript payload: ' + (totalBytes / 1024).toFixed(1) + ' KiB');
