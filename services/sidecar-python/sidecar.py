#!/usr/bin/env python3
"""SAGE FORGE sidecar — design stub.

This file is a contract placeholder, not a working helper. It has no third-party
dependencies, starts no server, opens no files and makes no network requests.
The SAGE FORGE app never launches it. Its only job is to print, as JSON, what a
future local helper would be allowed to do (see docs/decisions/0006 and 0004).

Usage:
    python3 sidecar.py --manifest     print the capability manifest as JSON
    python3 sidecar.py --version      print the stub version

Anything else is refused with exit code 2: the stub deliberately accepts no
file paths, no replay files and no commands.
"""

from __future__ import annotations

import json
import sys

STUB_VERSION = "0.1.0-stub"
SIDECAR_FORMAT = "sage-forge-replay-sidecar"
SIDECAR_VERSION = 1

MANIFEST = {
    "name": "sage-forge-sidecar",
    "status": "stub",
    "stubVersion": STUB_VERSION,
    "startedByApp": False,
    "language": "python3",
    "dependencies": [],
    "network": "none",
    "opensFiles": False,
    "contract": {
        "sidecarFormat": SIDECAR_FORMAT,
        "sidecarVersion": SIDECAR_VERSION,
        "description": (
            "Reserved name for the versioned JSON (.forge.json) that carries one "
            "Forge replay note. The format and its parser live in the TypeScript "
            "core (packages/core/src/replays.ts); this stub does not read or write it."
        ),
    },
    "capabilities": [],
    "plannedCapabilities": [],
    "prototypes": [
        {
            "file": "extractor.py",
            "name": "sage-forge-extractor",
            "version": "0.1.0-prototype",
            "status": "prototype",
            "decision": "docs/decisions/0009-user-provided-file-contracts.md",
            "launchedBySidecar": False,
            "launchedByApp": False,
            "opensFiles": "only a .ppm path passed on the command line",
            "notImplemented": ["damage-readout-ocr"],
        }
    ],
    "notAllowed": [
        "Decoding .bhreplay or .replay game replays (docs/decisions/0004)",
        "Reading video containers or decoding frames from video (docs/decisions/0009: the header probe lives in the TypeScript core)",
        "Opening, parsing or running catalogued or blocked file types (docs/decisions/0005)",
        "Any network request, telemetry or background sync (docs/decisions/0003)",
        "Owning product logic that the TypeScript core should own (docs/decisions/0002)",
        "Being started by the app or running in the background (docs/decisions/0006)",
    ],
    "notes": (
        "sidecar.py itself implements nothing and stays a stub. The one runnable "
        "prototype is extractor.py (ADR 0009): offline, standard-library only, "
        "run by hand on synthetic PPM frames. Adding any further capability or "
        "dependency still needs a written proposal and an ADR that names which "
        "existing decision it amends."
    ),
}


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[1] == "--manifest":
        json.dump(MANIFEST, sys.stdout, indent=2)
        sys.stdout.write("\n")
        return 0
    if len(argv) == 2 and argv[1] == "--version":
        print(STUB_VERSION)
        return 0
    sys.stderr.write(
        "sage-forge-sidecar is a design stub. Use --manifest or --version; "
        "it accepts no other arguments and opens no files.\n"
    )
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
