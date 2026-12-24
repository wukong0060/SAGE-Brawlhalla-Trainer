"""Backend test fixtures: locate the real replay sample + build synthetic ones."""
from __future__ import annotations

import os
import struct
import zlib
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SAMPLE = REPO_ROOT.parent / "upload" / "[11.00] SmallWasteland (7).replay"

XOR_KEY = bytes([
    0x6B, 0x10, 0xDE, 0x3C, 0x44, 0x4B, 0xD1, 0x46, 0xA0, 0x10, 0x52, 0xC1,
    0xB2, 0x31, 0xD3, 0x6A, 0xFB, 0xAC, 0x11, 0xDE, 0x06, 0x68, 0x08, 0x78,
    0x8C, 0xD5, 0xB3, 0xF9, 0x6A, 0x40, 0xD6, 0x13, 0x0C, 0xAE, 0x9D, 0xC5,
    0xD4, 0x6B, 0x54, 0x72, 0xFC, 0x57, 0x5D, 0x1A, 0x06, 0x73, 0xC2, 0x51,
    0x4B, 0xB0, 0xC9, 0x8C, 0x78, 0x04, 0x11, 0x7A, 0xEF, 0x74, 0x3E, 0x46,
    0x39, 0xA0, 0xC7, 0xA6,
])


def real_sample_path() -> Path | None:
    env = os.environ.get("FORGE_REPLAY_SAMPLE")
    if env and Path(env).is_file():
        return Path(env)
    if DEFAULT_SAMPLE.is_file():
        return DEFAULT_SAMPLE
    return None


class _BitWriter:
    def __init__(self) -> None:
        self.bits: list[int] = []

    def write_bits(self, value: int, count: int) -> None:
        for i in range(count - 1, -1, -1):
            self.bits.append((value >> i) & 1)

    def u32(self, value: int) -> None:
        self.write_bits(value & 0xFFFFFFFF, 32)

    def i32(self, value: int) -> None:
        self.u32(value)

    def u16(self, value: int) -> None:
        self.write_bits(value & 0xFFFF, 16)

    def boolean(self, value: bool) -> None:
        self.write_bits(1 if value else 0, 1)

    def string(self, text: str) -> None:
        raw = text.encode("utf-8")
        self.u16(len(raw))
        for byte in raw:
            self.write_bits(byte, 8)

    def to_bytes(self) -> bytes:
        out = bytearray()
        for index, bit in enumerate(self.bits):
            if index % 8 == 0:
                out.append(0)
            out[-1] |= bit << (7 - (index % 8))
        return bytes(out)


def build_synthetic_replay(version: int = 270) -> bytes:
    """Minimal synthetic replay with a checksum-consistent player section.

    Mirrors the layout the JS BitReader expects so the parity of the two
    decoders can be tested without the real sample. Version 272 exercises
    the checksum-verified forward-compatibility path."""
    writer = _BitWriter()
    writer.u32(version)
    # packet 3: match info
    writer.write_bits(3, 4)
    writer.i32(12345)          # random seed
    writer.u32(1)              # playlist id (non-zero → name follows immediately)
    writer.string("Test Playlist")
    writer.boolean(False)      # not online
    # packet 4: player data
    writer.write_bits(4, 4)
    for _ in range(15):        # game settings: 15 u32 fields
        writer.u32(0)
    writer.u32(37)             # levelId (goes into the checksum)
    writer.u16(1)              # heroCount
    writer.boolean(True)       # one entity follows
    writer.i32(0)              # entity id
    writer.i32(98765)          # player id
    writer.string("TestBot")
    # decodePlayer(heroCount=1):
    writer.u32(0)              # colorSchemeId
    writer.u32(0)              # spawnBotId
    writer.u32(0)              # companionId
    writer.u32(0)              # emitterId
    writer.u32(0)              # trailEffectId
    writer.u32(0)              # playerThemeId
    for _ in range(8):         # taunts
        writer.u32(0)
    writer.u16(0)              # winTauntId
    writer.u16(0)              # loseTauntId
    writer.boolean(False)      # taunt database terminator
    writer.u16(0)              # avatarId
    writer.i32(0)              # team
    writer.i32(0)              # connectionTime
    # hero 1
    writer.u32(9)              # heroId
    writer.u32(0)              # costumeId
    writer.u32(0)              # stance
    writer.u16(0)              # weaponSkin2
    writer.u16(0)              # weaponSkin1
    writer.boolean(False)      # isBot
    writer.boolean(False)      # handicaps disabled
    writer.boolean(False)      # entity-loop terminator (while readBool())
    # checksum: mirrors calculate_player_checksum
    checksum = 0

    def add(current, value, multiplier):
        return (current + ((value & 0xFFFFFFFF) * (multiplier & 0xFFFFFFFF) & 0xFFFFFFFF)) & 0xFFFFFFFF

    checksum = add(checksum, 0, 5)      # colorScheme
    checksum = add(checksum, 0, 93)     # spawnBot
    checksum = add(checksum, 0, 97)     # emitter
    checksum = add(checksum, 0, 53)     # playerTheme
    checksum = add(checksum, 0, 37)     # winTaunt
    checksum = add(checksum, 0, 41)     # loseTaunt
    checksum = add(checksum, 0, 43)     # team
    checksum = add(checksum, 9, 17)     # heroId
    checksum = add(checksum, 0, 7)      # costumeId
    checksum = add(checksum, 0, 3)      # stance
    checksum = add(checksum, 0, 2)      # weaponSkins
    checksum = (checksum + 29) & 0xFFFFFFFF   # handicaps disabled
    checksum = add(checksum, 37, 47)    # levelId
    checksum %= 173
    writer.u32(checksum)
    # packet 6: length + results
    writer.write_bits(6, 4)
    writer.u32(65_000)                  # lengthMs
    writer.boolean(True)
    writer.boolean(True)                # one result entry
    writer.write_bits(0, 5)             # entity 0
    writer.write_bits(1, 16)            # result (int16 = 1)
    writer.boolean(False)               # results terminator
    writer.u32(0)                       # fanfare
    # packet 1: inputs for entity 0 — two samples (one neutral, one dodge+jump)
    writer.write_bits(1, 4)
    writer.boolean(True)
    writer.write_bits(0, 5)
    writer.i32(2)
    writer.i32(100)
    writer.boolean(False)          # no input state byte (state = 0)
    writer.i32(200)
    writer.boolean(True)
    writer.write_bits(0b0000100010000, 14)  # jump(0x10)|dodgeDash(0x100) = 0x110
    writer.boolean(False)
    # packet 2: stop — then make sure fewer than 4 padding bits remain so the
    # decoder's `remaining_bits >= 4` loop exits cleanly on the stop packet.
    writer.write_bits(2, 4)
    if (8 - len(writer.bits) % 8) % 8 >= 4:
        writer.write_bits(2, 4)
    payload = writer.to_bytes()
    xor = bytes(b ^ XOR_KEY[i % len(XOR_KEY)] for i, b in enumerate(payload))
    return zlib.compress(xor)
