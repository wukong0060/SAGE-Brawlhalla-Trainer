"""SAGE FORGE — local replay folder scanner and zero-hook folder watcher.

The scanner reads only .replay files from the folder the user names
(default: ~/Documents/Brawlhalla/Replays). It never touches the game
process, memory or inputs — a plain filesystem reader, EAC-safe by design.
"""

from __future__ import annotations

import hashlib
import os
import time
from pathlib import Path
from typing import Dict, List, Optional

from .replay_reader import ReplayFormatError, read_replay_bytes

DEFAULT_REPLAY_DIRS = [
    Path.home() / "Documents" / "Brawlhalla" / "Replays",
    Path.home() / "Documents" / "BrawlhallaReplays",
    Path.home() / "Documents" / "Brawlhalla" / "replays",
]
MAX_SCAN_FILES = 400
SCAN_FILE_LIMIT_BYTES = 20 * 1024 * 1024


def resolve_replay_folder(custom_path: Optional[str] = None) -> Path:
    """Resolve the folder to scan. A custom path must exist and be a folder."""
    if custom_path:
        candidate = Path(custom_path).expanduser()
        if not candidate.is_dir():
            raise FileNotFoundError(f"Replay folder does not exist: {candidate}")
        return candidate
    for candidate in DEFAULT_REPLAY_DIRS:
        if candidate.is_dir():
            return candidate
    raise FileNotFoundError(
        "No Brawlhalla replay folder found. Pass an explicit path (e.g. "
        "C:/Program Files (x86)/Steam/steamapps/common/Brawlhalla/replays) or set one in Settings."
    )


def _sha256_prefix(path: Path, limit_bytes: int = 1_048_576) -> str:
    digest = hashlib.sha256()
    read = 0
    with path.open("rb") as handle:
        while read < limit_bytes:
            chunk = handle.read(65536)
            if not chunk:
                break
            read += len(chunk)
            digest.update(chunk)
    return digest.hexdigest()


def scan_replay_folder(custom_path: Optional[str] = None, include_inputs: bool = False) -> dict:
    """Decode every .replay in the folder (bounded) into library entries.

    Full input timelines are omitted unless `include_inputs` is requested —
    library listings stay small; the app fetches inputs on demand."""
    folder = resolve_replay_folder(custom_path)
    entries: List[dict] = []
    errors: List[dict] = []
    scanned = 0
    for path in sorted(folder.glob("*.replay")):
        if scanned >= MAX_SCAN_FILES:
            errors.append({"file": path.name, "error": "Scan stopped at the 400-file safety limit."})
            break
        scanned += 1
        try:
            size = path.stat().st_size
            if size > SCAN_FILE_LIMIT_BYTES:
                raise ReplayFormatError("Replay file is larger than the 20 MB safety limit.")
            compressed = path.read_bytes()
            replay = read_replay_bytes(compressed, path.name)
            entry = {
                "file": path.name,
                "path": str(path),
                "sizeBytes": size,
                "sha256Prefix": _sha256_prefix(path),
                "modifiedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(path.stat().st_mtime)),
                "schemaVersion": replay["schemaVersion"],
                "formatVersion": replay["source"]["rawFormatVersion"],
                "checksumValid": replay["integrity"]["checksumValid"],
                "lengthMs": replay["metadata"]["lengthMs"],
                "playlistName": replay["metadata"]["playlistName"],
                "levelId": replay["metadata"]["levelId"],
                "players": [
                    {"entityId": p["entityId"], "name": p["name"], "bot": p["bot"],
                     "heroIds": p["heroIds"], "inputCount": p["inputCount"], "result": p["result"]}
                    for p in replay["players"]
                ],
                "deathCount": replay["summary"]["deathCount"],
                "inputCount": replay["summary"]["inputCount"],
                "warnings": replay["warnings"],
                "verificationBadge": "BINARY CHECKSUM VERIFIED" if replay["integrity"]["checksumValid"] else "PARSER WARNING",
            }
            if include_inputs:
                entry["inputs"] = replay["inputs"]
            entries.append(entry)
        except (ReplayFormatError, OSError) as error:
            errors.append({"file": path.name, "error": str(error)})
    return {
        "schema": "forge.replay-scan.v1",
        "folder": str(folder),
        "scannedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "fileCount": len(entries),
        "errorCount": len(errors),
        "entries": entries,
        "errors": errors,
    }


class ReplayFolderWatcher:
    """Polling mtime watcher — zero hooks into the game. Detects new or
    changed .replay files so the app can offer a post-match debrief."""

    def __init__(self, folder: Optional[str] = None) -> None:
        self._folder: Optional[Path] = None
        self._snapshot: Dict[str, float] = {}
        self._last_error: Optional[str] = None
        if folder:
            self.set_folder(folder)

    def set_folder(self, folder: str) -> None:
        self._folder = Path(folder).expanduser()
        if not self._folder.is_dir():
            raise FileNotFoundError(f"Replay folder does not exist: {self._folder}")
        self._snapshot = self._take_snapshot()

    def _take_snapshot(self) -> Dict[str, float]:
        if not self._folder or not self._folder.is_dir():
            return {}
        snapshot: Dict[str, float] = {}
        for path in self._folder.glob("*.replay"):
            try:
                snapshot[path.name] = path.stat().st_mtime
            except OSError:
                continue
        return snapshot

    def poll(self) -> dict:
        """One poll: returns added/changed file names since the last poll."""
        if not self._folder or not self._folder.is_dir():
            self._last_error = "no folder configured"
            return {"schema": "forge.replay-watch.v1", "active": False, "added": [], "changed": []}
        current = self._take_snapshot()
        added = sorted(name for name in current if name not in self._snapshot)
        changed = sorted(
            name for name, mtime in current.items()
            if name in self._snapshot and current[name] != self._snapshot[name]
        )
        self._snapshot = current
        self._last_error = None
        return {
            "schema": "forge.replay-watch.v1",
            "active": True,
            "folder": str(self._folder),
            "added": added,
            "changed": changed,
        }

    @property
    def last_error(self) -> Optional[str]:
        return self._last_error


def default_folder_hint() -> str:
    for candidate in DEFAULT_REPLAY_DIRS:
        if candidate.is_dir():
            return str(candidate)
    return str(DEFAULT_REPLAY_DIRS[0])


def replay_folder_env() -> Optional[str]:
    value = os.environ.get("FORGE_REPLAY_FOLDER")
    return value.strip() if value and value.strip() else None
