#!/usr/bin/env python3
"""SAGE FORGE measurement extractor — prototype skeleton (ADR 0009).

This is an offline, standard-library-only prototype for the measurement half of the
Forge pipeline: given synthetic or user-exported frames in binary PPM (P6) format it
finds coloured boxes (players, hitbox highlights) by colour-mask segmentation,
fits rectangles to each component, tracks their centroids from frame to frame and
runs the frame-N-box / frame-N+1-damage-change self-check.

It is never started by the app, makes no network requests, opens no game files and
reads no video container. The app does not depend on Python for any product logic.
The digit readout ("damage OCR") is deliberately left as a stub: reading digits
needs either a labelled clip set or a vision dependency, and both need the owner's
approval first (see docs/decisions/0009 and docs/plans/client-plan.md).

Usage:
    python3 extractor.py --selftest          run the built-in synthetic checks
    python3 extractor.py --frame FILE.ppm    print boxes and centroids as JSON
    python3 extractor.py --manifest          print the capability manifest
"""

from __future__ import annotations

import json
import sys
from dataclasses import asdict, dataclass

EXTRACTOR_VERSION = "0.1.0-prototype"
EXTRACTOR_FORMAT = "sage-forge-extractor"
EXTRACTOR_FORMAT_VERSION = 1
MAX_FRAME_BYTES = 8 * 1024 * 1024

MANIFEST = {
    "name": "sage-forge-extractor",
    "status": "prototype",
    "version": EXTRACTOR_VERSION,
    "format": EXTRACTOR_FORMAT,
    "formatVersion": EXTRACTOR_FORMAT_VERSION,
    "startedByApp": False,
    "language": "python3",
    "dependencies": [],
    "network": "none",
    "opensFiles": "only a .ppm path passed on the command line",
    "capabilities": [
        "ppm-p6-decode",
        "colour-mask-segmentation",
        "rectangle-fitting",
        "centroid-tracking",
        "self-check-box-then-damage-change",
    ],
    "notImplemented": ["damage-readout-ocr"],
    "notAllowed": [
        "Decoding .bhreplay or .replay game replays (ADR 0004)",
        "Reading video containers or decoding frames from video (ADR 0009: header read stays in the app)",
        "Any network request, telemetry or background sync (ADR 0003)",
        "Being launched by the app or running in the background (ADR 0006)",
        "Product logic owned by the TypeScript core (ADR 0002)",
    ],
}


@dataclass
class Box:
    colour: str
    x: int
    y: int
    w: int
    h: int
    pixels: int
    cx: float
    cy: float


def parse_ppm(data: bytes) -> tuple[int, int, bytes]:
    """Decode a binary PPM (P6) image with max value 255. Raises ValueError otherwise."""
    if len(data) > MAX_FRAME_BYTES:
        raise ValueError(f"frame is larger than {MAX_FRAME_BYTES} bytes")
    if not data.startswith(b"P6"):
        raise ValueError("not a binary PPM (P6) image")
    fields: list[int] = []
    i = 2
    while len(fields) < 3:
        while i < len(data) and data[i : i + 1].isspace():
            i += 1
        if i < len(data) and data[i : i + 1] == b"#":
            while i < len(data) and data[i : i + 1] != b"\n":
                i += 1
            continue
        start = i
        while i < len(data) and data[i : i + 1].isdigit():
            i += 1
        if start == i:
            raise ValueError("malformed PPM header")
        fields.append(int(data[start:i]))
    if i >= len(data) or not data[i : i + 1].isspace():
        raise ValueError("PPM header is not followed by pixel data")
    i += 1
    width, height, maxval = fields
    if width <= 0 or height <= 0 or width > 4096 or height > 4096:
        raise ValueError("PPM dimensions out of range (1–4096)")
    if maxval != 255:
        raise ValueError("only max value 255 is supported")
    need = width * height * 3
    pixels = data[i : i + need]
    if len(pixels) != need:
        raise ValueError("PPM pixel data is truncated")
    return width, height, pixels


def colour_mask(width: int, height: int, pixels: bytes, colour: tuple[int, int, int], tolerance: int = 24) -> list[bool]:
    """Boolean mask of pixels within `tolerance` (per channel) of `colour`."""
    r0, g0, b0 = colour
    mask = [False] * (width * height)
    for idx in range(width * height):
        r = pixels[idx * 3]
        g = pixels[idx * 3 + 1]
        b = pixels[idx * 3 + 2]
        mask[idx] = abs(r - r0) <= tolerance and abs(g - g0) <= tolerance and abs(b - b0) <= tolerance
    return mask


def fit_boxes(mask: list[bool], width: int, height: int, min_pixels: int = 12) -> list[dict]:
    """Connected-component labelling (4-neighbour) and bounding-box fitting."""
    seen = [False] * (width * height)
    boxes: list[dict] = []
    for start in range(width * height):
        if not mask[start] or seen[start]:
            continue
        stack = [start]
        seen[start] = True
        min_x = max_x = start % width
        min_y = max_y = start // width
        count = 0
        while stack:
            cur = stack.pop()
            count += 1
            x = cur % width
            y = cur // width
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if 0 <= nx < width and 0 <= ny < height:
                    n = ny * width + nx
                    if mask[n] and not seen[n]:
                        seen[n] = True
                        stack.append(n)
        if count >= min_pixels:
            w = max_x - min_x + 1
            h = max_y - min_y + 1
            boxes.append({"x": min_x, "y": min_y, "w": w, "h": h, "pixels": count})
    boxes.sort(key=lambda b: (b["y"], b["x"]))
    return boxes


def extract(width: int, height: int, pixels: bytes, colours: dict[str, tuple[int, int, int]]) -> dict[str, list[dict]]:
    """Fit one or more boxes per named colour in a frame."""
    out: dict[str, list[dict]] = {}
    for name, colour in colours.items():
        mask = colour_mask(width, height, pixels, colour)
        out[name] = fit_boxes(mask, width, height)
    return out


def track(prev_boxes: list[dict], next_boxes: list[dict]) -> dict | None:
    """Nearest-centroid link between the largest box in two consecutive frames."""
    if not prev_boxes or not next_boxes:
        return None
    a = max(prev_boxes, key=lambda b: b["pixels"])
    b = max(next_boxes, key=lambda b: b["pixels"])
    ax, ay = a["x"] + a["w"] / 2, a["y"] + a["h"] / 2
    bx, by = b["x"] + b["w"] / 2, b["y"] + b["h"] / 2
    return {"dx": bx - ax, "dy": by - ay, "from": (ax, ay), "to": (bx, by)}


def read_damage_stub() -> None:
    """Digit readout is not implemented on purpose (needs a labelled clip set or an approved OCR dependency)."""
    return None


def self_check(frame_n_boxes: list[dict], frame_n1_boxes: list[dict], damage_change: int | None) -> dict:
    """Check that a box seen at frame N lines up with a damage change at frame N+1."""
    if not frame_n_boxes:
        return {"status": "no-box-at-frame-n", "linked": False}
    if damage_change is None:
        return {"status": "no-damage-readout", "linked": False}
    if damage_change == 0:
        return {"status": "no-damage-change", "linked": False}
    if not frame_n1_boxes:
        return {"status": "box-lost-after-hit", "linked": False}
    return {"status": "linked", "linked": True, "damageChange": damage_change}


def make_ppm(width: int, height: int, rects: list[tuple[int, int, int, int, tuple[int, int, int]]]) -> bytes:
    """Synthetic PPM frame builder used by the self-test."""
    pixels = bytearray(bytes([16, 20, 26]) * (width * height))
    for x0, y0, w, h, colour in rects:
        for y in range(max(0, y0), min(height, y0 + h)):
            for x in range(max(0, x0), min(width, x0 + w)):
                idx = (y * width + x) * 3
                pixels[idx : idx + 3] = bytes(colour)
    header = f"P6\n{width} {height}\n255\n".encode("ascii")
    return bytes(header) + bytes(pixels)


RED = (220, 60, 60)
BLUE = (60, 140, 220)
COLOURS = {"hitbox": RED, "player": BLUE}


def selftest() -> int:
    checks: list[tuple[str, bool]] = []
    width, height = 64, 48
    frame1 = make_ppm(width, height, [(10, 10, 8, 6, RED), (40, 30, 10, 12, BLUE)])
    frame2 = make_ppm(width, height, [(14, 10, 8, 6, RED), (40, 30, 10, 12, BLUE)])
    w1, h1, p1 = parse_ppm(frame1)
    w2, h2, p2 = parse_ppm(frame2)
    checks.append(("ppm-header", (w1, h1) == (width, height) and (w2, h2) == (width, height)))

    boxes1 = extract(w1, h1, p1, COLOURS)
    boxes2 = extract(w2, h2, p2, COLOURS)
    checks.append(("red-box-fitted", len(boxes1["hitbox"]) == 1 and boxes1["hitbox"][0]["x"] == 10 and boxes1["hitbox"][0]["w"] == 8 and boxes1["hitbox"][0]["h"] == 6))
    checks.append(("blue-box-fitted", len(boxes1["player"]) == 1 and boxes1["player"][0]["pixels"] == 120))
    motion = track(boxes1["hitbox"], boxes2["hitbox"])
    checks.append(("centroid-tracks-right", motion is not None and motion["dx"] == 4 and motion["dy"] == 0))
    checks.append(("self-check-linked", self_check(boxes1["hitbox"], boxes2["hitbox"], 6)["status"] == "linked"))
    checks.append(("self-check-no-change", self_check(boxes1["hitbox"], boxes2["hitbox"], 0)["status"] == "no-damage-change"))
    checks.append(("self-check-no-box", self_check([], boxes2["hitbox"], 6)["status"] == "no-box-at-frame-n"))
    checks.append(("ocr-is-stub", read_damage_stub() is None))

    bad = 0
    for name, ok in checks:
        print(f"{'ok  ' if ok else 'FAIL'} {name}")
        if not ok:
            bad += 1
    if bad == 0:
        print(f"selftest passed: {len(checks)} checks, synthetic 64x48 PPM frames only")
    return 1 if bad else 0


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[1] == "--selftest":
        return selftest()
    if len(argv) == 2 and argv[1] == "--manifest":
        json.dump(MANIFEST, sys.stdout, indent=2)
        sys.stdout.write("\n")
        return 0
    if len(argv) == 3 and argv[1] == "--frame":
        try:
            with open(argv[2], "rb") as handle:
                data = handle.read(MAX_FRAME_BYTES + 1)
            width, height, pixels = parse_ppm(data)
        except (OSError, ValueError) as exc:
            sys.stderr.write(f"extractor: {exc}\n")
            return 2
        result = {
            "format": EXTRACTOR_FORMAT,
            "version": EXTRACTOR_FORMAT_VERSION,
            "width": width,
            "height": height,
            "boxes": extract(width, height, pixels, COLOURS),
            "damageReadout": None,
        }
        json.dump(result, sys.stdout, indent=2)
        sys.stdout.write("\n")
        return 0
    sys.stderr.write("usage: extractor.py --selftest | --manifest | --frame FILE.ppm\n")
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
