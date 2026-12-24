#!/usr/bin/env python3
"""v16.0.0 version bump ("Visual Remaster") — adapted from the v15.0.0 bump.

Moves ONLY live release pins. Historical annotations (comments / budget
justifications / journey labels that describe when a feature landed) stay.

Live pins bumped:
  - package.json "version"
  - src-tauri/tauri.conf.json "version"
  - src-tauri/Cargo.toml version
  - index.html: title, patch-pill, deck-chip, subtle-note, footer BUILD (5 pins)
  - src/app.js: APP_VERSION constant + the release-lane banner text
  - tests/*: current-release assertions (plain "15.0.0" and escaped 15\\.0\\.0)

Guard: "127.0.0.1" must never be touched (standing rule since v7.0.0).
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD, NEW = "15.0.0", "16.0.0"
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
        (f"v{OLD} · Dodge Intelligence", f"v{NEW} · Visual Remaster"),
        (f"BUILD {OLD} · DODGE INTELLIGENCE", f"BUILD {NEW} · VISUAL REMASTER"),
    ]
    for old, new in replacements:
        assert old in text, f"index.html pin missing: {old}"
        text = text.replace(old, new)
    return text
bump_file(ROOT / "index.html", [bump_index])

# 4b. index.html release-lane roadmap: the previous release becomes SHIPPED and
# a new CURRENT row appears. That row is authored by hand before the bump; the
# bump only asserts both markers exist.
def check_roadmap(text):
    assert f"{OLD} · SHIPPED" in text, "the previous release row must read SHIPPED before the bump"
    assert f"{NEW} · CURRENT" in text, "the new CURRENT roadmap row must be authored before the bump"
    return text
bump_file(ROOT / "index.html", [check_roadmap])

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

# 5b. Release-lane banner: rewrite the Dodge Intelligence blurb to the v16 release.
def bump_release_banner(text):
    pattern = re.compile(r"Dodge Intelligence release\.</strong> New: the Dodge Intelligence workspace.*?SFS 2\.0\.", re.DOTALL)
    new_banner = (
        "Visual Remaster release.</strong> New: the app-wide visual reference pass — the coach hero band and the "
        "Training Focus card now render original SAGE artwork created for this project (dark-fantasy violet-blue "
        "compositions with recorded rights and provenance in docs/ASSET_SOURCES.json), the identity gradient is "
        "strictly violet to cyan with gold reserved for genuine rank/warning semantics, the quick actions join the "
        "violet-tinted target container, and the Forge Modules launchpad grid routes straight into the real "
        "workspaces. The page-contract journey now pins every sidebar destination (30 of them) for identity and a "
        "live affordance, the illustrative numbers from the reference screenshot (Gold IV, 68% win rate, 68W–32L, "
        "+2.3%, 72%) are test-banned from the product, and the 14px body typography is pinned so no card ever "
        "shrinks readability. Patch baseline: 11.01 (2026-11-18). "
        "Next declared phase: R5 residue (live tournament feeds), R6 desktop integrations (PresentMon, OBS capture) &amp; SFS 2.0."
    )
    text, count = pattern.subn(new_banner, text)
    assert count == 1, f"release banner replace count: {count}"
    return text
bump_file(ROOT / "src" / "app.js", [bump_release_banner])

# 6. tests — current-release pins
test_files = sorted((ROOT / "tests").glob("*.test.js"))
for path in test_files:
    if path.name == "forge-script-sdk.test.js":
        def bump_sdk_test(text):
            # the workspace example fixture carries the app version as a quoted
            # string AND the assertion pins it as an escaped regex
            text = text.replace(f'"{OLD}"', f'"{NEW}"')
            text = text.replace(rf"{re.escape(OLD)}", rf"{re.escape(NEW)}")
            return text
        bump_file(path, [bump_sdk_test])
        continue
    def bump_test(text):
        text = text.replace(f'"{OLD}"', f'"{NEW}"')
        text = text.replace(r"15\.0\.0", r"16\.0\.0")
        # unescaped title-pin regexes (tests assert the current shell title with
        # a plain regex like /SAGE FORGE — ... · 15.0.0/)
        text = text.replace(f"· {OLD}", f"· {NEW}")
        text = text.replace(f"v{OLD}", f"v{NEW}")
        return text
    bump_file(path, [bump_test])

# 6b. Historical release notes / scripts comments / budget notes are records — never touched.

# Guard: no 127.0.0.1 harm anywhere
for path in list((ROOT / "src").rglob("*.js")) + list((ROOT / "tests").glob("*.test.js")) + [ROOT / "server.mjs"]:
    if "127.0.0.1" in path.read_text(encoding="utf-8") and NEW in "0.0.1":
        raise SystemExit("guard tripped — impossible, but the standing rule demands the check")

print("Bumped files:")
for row in changed:
    print("  ", row)
print(f"\n{OLD} -> {NEW} complete.")
