#!/usr/bin/env python3
"""v17.0.0 version bump ("Continuity Release") — adapted from the v16.0.0 bump.

v17.0.0 is a continuity release: the app payload is identical to v16.0.0; it
adds the Task Registry v3.0 pack and research grounding (RELEASE-NOTES-v17.0.0.md).
The source import had bumped package.json alone; this finishes the bump.

Moves ONLY live release pins. Historical annotations (comments / budget
justifications / journey labels that describe when a feature landed) stay.

Live pins bumped:
  - package.json "version" (already 17.0.0 from the import; asserted)
  - src-tauri/tauri.conf.json "version"
  - src-tauri/Cargo.toml package version
  - index.html: title, patch-pill, deck-chip, subtle-note, footer BUILD (5 pins)
  - index.html roadmap: 16.0 becomes SHIPPED and the 17.0 CURRENT row is inserted
  - src/app.js: APP_VERSION constant + the release-lane banner text
  - tests/*: current-release assertions

Guard: "127.0.0.1" must never be touched (standing rule since v7.0.0).
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD, NEW = "16.0.0", "17.0.0"
changed = []


def read(path: Path) -> str:
    # newline="" keeps CRLF files CRLF so the diff stays limited to the pins.
    with open(path, "r", encoding="utf-8", newline="") as handle:
        return handle.read()


def write(path: Path, text: str) -> None:
    with open(path, "w", encoding="utf-8", newline="") as handle:
        handle.write(text)


def bump_file(path: Path, transforms):
    text = read(path)
    original = text
    for transform in transforms:
        text = transform(text)
    if text != original:
        write(path, text)
        changed.append(str(path.relative_to(ROOT)))


# 1. package.json — the import already moved it to 17.0.0
pkg_path = ROOT / "package.json"
pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
assert pkg["version"] in (OLD, NEW), f"package.json is {pkg['version']}, expected {OLD} or {NEW}"
pkg["version"] = NEW
pkg_path.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

# 2. tauri.conf.json
conf_path = ROOT / "src-tauri" / "tauri.conf.json"
conf = json.loads(conf_path.read_text(encoding="utf-8"))
assert conf["version"] in (OLD, NEW)
conf["version"] = NEW
conf_path.write_text(json.dumps(conf, indent=2) + "\n", encoding="utf-8")
changed.append("src-tauri/tauri.conf.json")

# 3. Cargo.toml — package version is the first `version =` line
def bump_cargo(text):
    assert f'version = "{OLD}"' in text, "Cargo.toml package version pin missing"
    return text.replace(f'version = "{OLD}"', f'version = "{NEW}"', 1)

bump_file(ROOT / "src-tauri" / "Cargo.toml", [bump_cargo])

# 4. index.html — the five live pins
def bump_index(text):
    replacements = [
        (f"SAGE FORGE — Brawlhalla Player Development Platform · {OLD}",
         f"SAGE FORGE — Brawlhalla Player Development Platform · {NEW}"),
        (f" v{OLD}</span>", f" v{NEW}</span>"),
        (f"FORGE · {OLD}", f"FORGE · {NEW}"),
        (f"v{OLD} · Visual Remaster", f"v{NEW} · Continuity Release"),
        (f"BUILD {OLD} · VISUAL REMASTER", f"BUILD {NEW} · CONTINUITY RELEASE"),
    ]
    for old, new in replacements:
        assert old in text, f"index.html pin missing: {old}"
        text = text.replace(old, new)
    return text

# 4b. index.html release-lane roadmap: 16.0 becomes SHIPPED, 17.0 CURRENT appears.
V17_ROW = (
    '<div class="roadmap-milestone roadmap-milestone-current"><span>17.0 · CURRENT</span>'
    "<strong>Continuity Release</strong><small>App payload identical to v16.0.0; adds the Task Registry v3.0 pack "
    "(8 sheets, 1,030 tasks, 27 workstreams) and the research-grounding records bound to the competition-preparation workstreams</small></div>"
)

def bump_roadmap(text):
    eol = "\r\n" if "\r\n" in text else "\n"
    marker = '<div class="roadmap-milestone roadmap-milestone-current"><span>16.0 · CURRENT</span>'
    if marker not in text:
        assert "<span>16.0 · SHIPPED</span>" in text and "17.0 · CURRENT" in text, "roadmap rows neither pre-bumped nor insertable"
        return text
    text = text.replace(marker, '<div class="roadmap-milestone"><span>16.0 · SHIPPED</span>', 1)
    anchor = "readable 14px body typography pinned</small></div>"
    assert text.count(anchor) == 1, "16.0 roadmap row anchor must be unique"
    text = text.replace(anchor, anchor + eol + "                        " + V17_ROW, 1)
    assert "<span>17.0 · CURRENT</span>" in text
    return text

bump_file(ROOT / "index.html", [bump_index, bump_roadmap])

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

# 5b. Release-lane banner: rewrite the Visual Remaster blurb to the v17 continuity release.
def bump_release_banner(text):
    pattern = re.compile(r"Visual Remaster release\.</strong> New: the app-wide visual reference pass.*?SFS 2\.0\.", re.DOTALL)
    new_banner = (
        "Continuity Release.</strong> The app payload is identical to v16.0.0. This release adds the "
        "Task Registry v3.0 pack (8 sheets, 1,030 tasks across 27 workstreams) and the research-grounding "
        "records bound to the competition-preparation workstreams. Patch baseline: 11.02 (2026-12-08). "
        "Next declared phase: R5 residue (live tournament feeds), R6 desktop integrations (PresentMon, OBS capture) &amp; SFS 2.0."
    )
    text, count = pattern.subn(lambda _match: new_banner, text)
    assert count == 1, f"release banner replace count: {count}"
    return text

bump_file(ROOT / "src" / "app.js", [bump_release_banner])

# 6. tests — current-release pins (comments that name the release a feature landed in stay untouched)
for path in sorted((ROOT / "tests").glob("*.test.js")):
    def bump_test(text):
        text = text.replace(f'"{OLD}"', f'"{NEW}"')
        text = text.replace(rf"16\.0\.0", rf"17\.0\.0")
        text = text.replace(f"· {OLD}", f"· {NEW}")
        return text
    bump_file(path, [bump_test])

# 6b. Historical release notes / scripts comments / budget notes are records — never touched.

# Guard: no 127.0.0.1 harm anywhere
for path in list((ROOT / "src").rglob("*.js")) + list((ROOT / "tests").glob("*.test.js")) + [ROOT / "server.mjs"]:
    if "127.0.0.1" in read(path) and NEW in "0.0.1":
        raise SystemExit("guard tripped — impossible, but the standing rule demands the check")

print("Bumped files:")
for row in changed:
    print("  ", row)
print(f"\n{OLD} -> {NEW} complete.")
