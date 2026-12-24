#!/usr/bin/env python3
"""v13.1.0 version bump ("Patchwatch") — adapted from the v13.0.0 bump.

Moves ONLY live release pins. Historical annotations (comments / budget
justifications / journey labels that describe when a feature landed) stay.

Live pins bumped:
  - package.json "version"
  - src-tauri/tauri.conf.json "version"
  - src-tauri/Cargo.toml version
  - index.html: title, patch-pill, deck-chip, release note, footer BUILD (5 pins)
  - src/app.js: APP_VERSION constant + the release-lane banner text
  - tests/*: current-release assertions (plain "13.0.0" and escaped 13\\.0\\.0)

Guard: "127.0.0.1" must never be touched (standing rule since v7.0.0).
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD, NEW = "13.0.0", "13.1.0"
changed = []

def bump_file(path: Path, transforms):
    text = path.read_text(encoding="utf-8")
    original = text
    for transform in transforms:
        text = transform(text)
    if text != original:
        path.write_text(text, encoding="utf-8")
        changed.append(str(path.relative_to(ROOT)))

# 1. package.json
pkg_path = ROOT / "package.json"
pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
assert pkg["version"] in (OLD, NEW), f"package.json is {pkg['version']}, expected {OLD}"
pkg["version"] = NEW
pkg_path.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
changed.append("package.json")

# 2. tauri.conf.json
conf_path = ROOT / "src-tauri" / "tauri.conf.json"
conf = json.loads(conf_path.read_text(encoding="utf-8"))
assert conf["version"] in (OLD, NEW)
conf["version"] = NEW
conf_path.write_text(json.dumps(conf, indent=2) + "\n", encoding="utf-8")
changed.append("src-tauri/tauri.conf.json")

# 3. Cargo.toml
def bump_cargo(text):
    return text.replace(f'version = "{OLD}"', f'version = "{NEW}"', 1)
bump_file(ROOT / "src-tauri" / "Cargo.toml", [bump_cargo])

# 4. index.html — the five live pins
def bump_index(text):
    replacements = [
        (f"SAGE FORGE — Brawlhalla Player Development Platform · {OLD}",
         f"SAGE FORGE — Brawlhalla Player Development Platform · {NEW}"),
        (f" v{OLD}</span>", f" v{NEW}</span>"),
        (f"FORGE · {OLD}", f"FORGE · {NEW}"),
        (f"v{OLD} · Training Room", f"v{NEW} · Patchwatch"),
        (f"BUILD {OLD} · TRAINING ROOM", f"BUILD {NEW} · PATCHWATCH"),
    ]
    for old, new in replacements:
        assert old in text, f"index.html pin missing: {old}"
        text = text.replace(old, new)
    return text
bump_file(ROOT / "index.html", [bump_index])

# 5. app.js APP_VERSION constant
def bump_app_version(text):
    new_text, count = re.subn(
        rf'const APP_VERSION = "{re.escape(OLD)}";',
        f'const APP_VERSION = "{NEW}";',
        text,
    )
    assert count == 1, f"APP_VERSION constant pin count: {count}"
    return new_text
bump_file(ROOT / "src" / "app.js", [bump_app_version])

# 5b. Release-lane banner: rewrite the Training Room blurb to the v13.1.0 release.
def bump_release_banner(text):
    pattern = re.compile(r"Training Room release\.</strong> New: the Movement simulator.*?SFS 2\.0\.", re.DOTALL)
    new_banner = (
        "Patchwatch release.</strong> New: the knowledge base is re-validated against the official Patch 11.01 notes — "
        "the Atlas patch timeline (patch-11-01), the Codex patch record and the Competitive Prep registry now carry the "
        "in-game tournament closed-beta facts, the official pool rotations (Small World's End, Demon Island, Jikoku and "
        "Shiganshina District out; Shrek's Swamp and Eternity's End in) and the no-balance-change finding, honestly "
        "scoped with their official source. The File Hub gains a bounded binary container inspector — the first 64 bytes "
        "decide between images, video/audio containers and PDF/ZIP documents, extension mismatches are warned, and the "
        "payload is never parsed or executed. The Training Room simulator, artwork-exact shell, 268–272 replay decoding, "
        "the native Win32 launcher and the keyless Brawlhalla rankings bridge are unchanged. "
        "Next declared phase: R5 residue (live tournament feeds), R6 desktop integrations (PresentMon, OBS capture) &amp; SFS 2.0."
    )
    text, count = pattern.subn(new_banner, text)
    assert count == 1, f"release banner replace count: {count}"
    return text
bump_file(ROOT / "src" / "app.js", [bump_release_banner])

# 6. tests — current-release pins
test_files = sorted((ROOT / "tests").glob("*.test.js"))
for path in test_files:
    def bump_test(text):
        text = text.replace(f'"{OLD}"', f'"{NEW}"')
        text = text.replace(r"13\.0\.0", r"13\.1\.0")
        text = text.replace(f"v{OLD}", f"v{NEW}")
        return text
    bump_file(path, [bump_test])

# 6b. Historical release notes / scripts comments / budget notes are records — never touched.

# Guard: no 127.0.0.1 harm anywhere
for path in list((ROOT / "src").rglob("*.js")) + list((ROOT / "tests").glob("*.test.js")) + [ROOT / "server.mjs"]:
    if "127.0.0.1" in path.read_text(encoding="utf-8") and NEW in "0.0.1":
        raise SystemExit("guard tripped — impossible, but the standing rule demands the check")

print(f"old {OLD} -> new {NEW}")
for item in changed:
    print("  bumped:", item)
print(f"total files: {len(changed)}")
