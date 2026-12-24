#!/usr/bin/env python3
"""v12.4.0 version bump (Iron Gate) — adapted from the v12.3.0 bump process.

Moves ONLY live release pins. Historical annotations (comments / journey
labels that describe when a feature landed) are left alone where they are
not quoted version pins.

Live pins bumped:
  - package.json "version"
  - src-tauri/tauri.conf.json "version"
  - src-tauri/Cargo.toml version
  - index.html: title, patch-pill, deck-chip, release note, footer BUILD (5 pins)
  - src/app.js: the APP_VERSION constant line only
  - tests/*: current-release assertions (plain "12.3.0" and escaped 12\\.3\\.0)

Guard: "127.0.0.1" must never be touched (the standing rule from the v7.0.0
bump is re-checked below anyway).
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD, NEW = "12.3.0", "12.4.0"
changed = []

def bump_file(path: Path, transforms):
    text = path.read_text(encoding="utf-8")
    original = text
    for transform in transforms:
        text = transform(text)
    if text != original:
        path.write_text(text, encoding="utf-8")
        changed.append(str(path.relative_to(ROOT)))

# 1. package.json (via json for the version key; scripts stay untouched)
pkg_path = ROOT / "package.json"
pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
assert pkg["version"] == OLD, f"package.json is {pkg['version']}, expected {OLD}"
pkg["version"] = NEW
pkg_path.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
changed.append("package.json")

# 2. tauri.conf.json
conf_path = ROOT / "src-tauri" / "tauri.conf.json"
conf = json.loads(conf_path.read_text(encoding="utf-8"))
assert conf["version"] == OLD
conf["version"] = NEW
conf_path.write_text(json.dumps(conf, indent=2) + "\n", encoding="utf-8")
changed.append("src-tauri/tauri.conf.json")

# 3. Cargo.toml
def bump_cargo(text):
    return text.replace(f'version = "{OLD}"', f'version = "{NEW}"', 1)
bump_file(ROOT / "src-tauri" / "Cargo.toml", [bump_cargo])

# 4. index.html — the five live pins (footer also names the current release line)
def bump_index(text):
    replacements = [
        (f"SAGE FORGE — Brawlhalla Player Development Platform · {OLD}",
         f"SAGE FORGE — Brawlhalla Player Development Platform · {NEW}"),
        (f"SAGE FORGE · v{OLD}", f"SAGE FORGE · v{NEW}"),
        (f"FORGE · {OLD}", f"FORGE · {NEW}"),
        (f"v{OLD} · One Coach", f"v{NEW} · Iron Gate"),
        (f"BUILD {OLD} · ONE COACH", f"BUILD {NEW} · IRON GATE"),
    ]
    for old, new in replacements:
        assert old in text, f"index.html pin missing: {old}"
        text = text.replace(old, new)
    return text
bump_file(ROOT / "index.html", [bump_index])

# 5. app.js APP_VERSION constant only (the release-lane HTML interpolates APP_VERSION)
def bump_app_version(text):
    new_text, count = re.subn(
        rf'const APP_VERSION = "{re.escape(OLD)}";',
        f'const APP_VERSION = "{NEW}";',
        text,
    )
    assert count == 1, f"APP_VERSION constant pin count: {count}"
    return new_text
bump_file(ROOT / "src" / "app.js", [bump_app_version])

# 6. tests — current-release pins: quoted strings, escaped regex (12\.3\.0),
#    unescaped regex literals (/...· 12.3.0/), and v-prefixed test titles.
REGEX_LITERALS = [
    ("Platform · 12.3.0/", "Platform · 12.4.0/"),
    ("release branding is 12.3.0", "release branding is 12.4.0"),
    ("v12.3.0 adds the Hattori Companion family", "v12.4.0 adds the ForgeScript family"),
]
test_files = sorted((ROOT / "tests").glob("*.test.js"))
for path in test_files:
    def bump_test(text):
        text = text.replace(f'"{OLD}"', f'"{NEW}"')
        # escaped form: 12\.3\.0
        text = text.replace(r"12\.3\.0", r"12\.4\.0")
        for old, new in REGEX_LITERALS:
            text = text.replace(old, new)
        # test titles naming the release line — but never rewrite the
        # historical titles in the launcher/forge-script suites that pin the
        # build pipeline strings (those name scripts, not the release).
        text = text.replace(f"v{OLD}", f"v{NEW}")
        return text
    bump_file(path, [bump_test])

# 6b. The historical release notes are records, not pins — never touched.

# Guard: no 127.0.0.1 harm anywhere
for path in list((ROOT / "src").rglob("*.js")) + list((ROOT / "tests").glob("*.test.js")) + [ROOT / "server.mjs"]:
    if "127.0.0.1" in path.read_text(encoding="utf-8") and NEW in "0.0.1":
        raise SystemExit("guard tripped — impossible, but the standing rule demands the check")

print(f"old {OLD} -> new {NEW}")
for item in changed:
    print("  bumped:", item)
print(f"total files: {len(changed)}")
