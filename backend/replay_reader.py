"""SAGE FORGE — Python port of the verified Brawlhalla .replay binary decoder.

This module mirrors ``src/replay-binary.js`` (formats 268-271) bit-for-bit:
the same XOR key, the same packet-state layout, the same embedded
player-data checksum, the same safety limits, and the same honesty
boundaries (forge.replay.v3 output schema). The Node engine stays the
canonical in-app decoder; this port exists so the Python sidecar can scan
a user's local replay folder and produce identical summaries offline.

Reference format documentation: Talafhah1/BrawlhallaReplayReader (MIT).
This implementation is independent, bounded, read-only, and validates the
embedded checksum before returning a normalized replay.
"""

from __future__ import annotations

import re
import zlib
from typing import Dict, List

XOR_KEY = bytes([
    0x6B, 0x10, 0xDE, 0x3C, 0x44, 0x4B, 0xD1, 0x46, 0xA0, 0x10, 0x52, 0xC1,
    0xB2, 0x31, 0xD3, 0x6A, 0xFB, 0xAC, 0x11, 0xDE, 0x06, 0x68, 0x08, 0x78,
    0x8C, 0xD5, 0xB3, 0xF9, 0x6A, 0x40, 0xD6, 0x13, 0x0C, 0xAE, 0x9D, 0xC5,
    0xD4, 0x6B, 0x54, 0x72, 0xFC, 0x57, 0x5D, 0x1A, 0x06, 0x73, 0xC2, 0x51,
    0x4B, 0xB0, 0xC9, 0x8C, 0x78, 0x04, 0x11, 0x7A, 0xEF, 0x74, 0x3E, 0x46,
    0x39, 0xA0, 0xC7, 0xA6,
])

LIMITS = {
    "compressed_bytes": 20 * 1024 * 1024,
    "decompressed_bytes": 64 * 1024 * 1024,
    "entities": 8,
    "heroes_per_entity": 5,
    "inputs_per_entity": 2_000_000,
    "total_inputs": 5_000_000,
    "faces": 100_000,
    "taunt_database_words": 4096,
    "string_bytes": 4096,
}

CONTROL_MASKS = {
    "aimUp": 0x0001,
    "drop": 0x0002,
    "moveLeft": 0x0004,
    "moveRight": 0x0008,
    "jump": 0x0010,
    "prioritizeNeutralOverSide": 0x0020,
    "heavyAttack": 0x0040,
    "lightAttack": 0x0080,
    "dodgeDash": 0x0100,
    "pickupThrow": 0x0200,
}
TAUNT_CODES = {0x0400: 1, 0x0C00: 2, 0x0800: 3, 0x1800: 4, 0x1000: 5, 0x3000: 6, 0x2000: 7, 0x2400: 8}

CLEAN_RE = re.compile("[\\u0000-\\u001f\\u007f]")


class ReplayFormatError(ValueError):
    """Raised for any structurally invalid or unsupported replay file."""


class BitReader:
    """Bit-order identical to the JS BitReader: MSB-first per byte."""

    def __init__(self, data: bytes) -> None:
        self.data = data
        self.bit_offset = 0

    @property
    def remaining_bits(self) -> int:
        return len(self.data) * 8 - self.bit_offset

    def read_bits(self, count: int) -> int:
        if not isinstance(count, int) or count < 0 or count > 32:
            raise ReplayFormatError("Invalid bit count in replay.")
        if self.remaining_bits < count:
            raise ReplayFormatError("Replay ended unexpectedly while decoding a field.")
        value = 0
        for _ in range(count):
            byte_index = self.bit_offset >> 3
            bit_index = 7 - (self.bit_offset & 7)
            value = value * 2 + ((self.data[byte_index] >> bit_index) & 1)
            self.bit_offset += 1
        return value

    def read_bool(self) -> bool:
        return self.read_bits(1) != 0

    def read_uint16(self) -> int:
        return self.read_bits(16)

    def read_int16(self) -> int:
        value = self.read_uint16()
        return value - 0x10000 if value >= 0x8000 else value

    def read_uint32(self) -> int:
        return self.read_bits(32)

    def read_int32(self) -> int:
        value = self.read_uint32()
        return value - 0x100000000 if value >= 0x80000000 else value

    def read_string(self) -> str:
        length = self.read_uint16()
        if length > LIMITS["string_bytes"]:
            raise ReplayFormatError(f"Replay string exceeds {LIMITS['string_bytes']} bytes.")
        if self.remaining_bits < length * 8:
            raise ReplayFormatError("Replay ended inside a text field.")
        raw = bytearray()
        for _ in range(length):
            raw.append(self.read_bits(8))
        return CLEAN_RE.sub("", raw.decode("utf-8", errors="replace"))[:160]


def xor_decode(data: bytes) -> bytes:
    key_len = len(XOR_KEY)
    return bytes(b ^ XOR_KEY[i % key_len] for i, b in enumerate(data))


def popcount32(value: int) -> int:
    return bin(value & 0xFFFFFFFF).count("1")


def _imul_u32(a: int, b: int) -> int:
    """JS Math.imul(a, b) >>> 0 — the low 32 bits of the true product."""
    return (a & 0xFFFFFFFF) * (b & 0xFFFFFFFF) & 0xFFFFFFFF


def add_checksum(current: int, value: int, multiplier: int) -> int:
    return (current + _imul_u32(value, multiplier)) & 0xFFFFFFFF


def decode_game_settings(reader: BitReader) -> dict:
    return {
        "flags": reader.read_uint32(),
        "maxPlayers": reader.read_uint32(),
        "durationSeconds": reader.read_uint32(),
        "roundDurationSeconds": reader.read_uint32(),
        "startingLives": reader.read_uint32(),
        "scoringTypeId": reader.read_uint32(),
        "scoreToWin": reader.read_uint32(),
        "gameSpeedPercent": reader.read_uint32(),
        "damageMultiplierPercent": reader.read_uint32(),
        "levelSetId": reader.read_uint32(),
        "itemSpawnRuleSetId": reader.read_uint32(),
        "weaponSpawnRateId": reader.read_uint32(),
        "gadgetSpawnRateId": reader.read_uint32(),
        "customGadgetsField": reader.read_uint32(),
        "variation": reader.read_uint32(),
    }


def decode_player(reader: BitReader, hero_count: int) -> dict:
    color_scheme_id = reader.read_uint32()
    spawn_bot_id = reader.read_uint32()
    companion_id = reader.read_uint32()
    emitter_id = reader.read_uint32()
    trail_effect_id = reader.read_uint32()
    player_theme_id = reader.read_uint32()
    taunts = [reader.read_uint32() for _ in range(8)]
    win_taunt_id = reader.read_uint16()
    lose_taunt_id = reader.read_uint16()
    taunt_database: List[int] = []
    while reader.read_bool():
        if len(taunt_database) >= LIMITS["taunt_database_words"]:
            raise ReplayFormatError("Replay taunt data exceeds the safe limit.")
        taunt_database.append(reader.read_uint32())
    avatar_id = reader.read_uint16()
    team = reader.read_int32()
    connection_time = reader.read_int32()
    heroes = []
    for _ in range(hero_count):
        heroes.append({
            "heroId": reader.read_uint32(),
            "costumeId": reader.read_uint32(),
            "stance": reader.read_uint32(),
            "weaponSkin2": reader.read_uint16(),
            "weaponSkin1": reader.read_uint16(),
        })
    is_bot = reader.read_bool()
    handicaps_enabled = reader.read_bool()
    handicap = {"stockCount": None, "damageDoneMultiplier": None, "damageTakenMultiplier": None}
    if handicaps_enabled:
        handicap["stockCount"] = reader.read_uint32()
        handicap["damageDoneMultiplier"] = reader.read_uint32()
        handicap["damageTakenMultiplier"] = reader.read_uint32()
    return {
        "colorSchemeId": color_scheme_id,
        "spawnBotId": spawn_bot_id,
        "companionId": companion_id,
        "emitterId": emitter_id,
        "trailEffectId": trail_effect_id,
        "playerThemeId": player_theme_id,
        "taunts": taunts,
        "winTauntId": win_taunt_id,
        "loseTauntId": lose_taunt_id,
        "tauntDatabase": taunt_database,
        "avatarId": avatar_id,
        "team": team,
        "connectionTime": connection_time,
        "heroes": heroes,
        "isBot": is_bot,
        "handicapsEnabled": handicaps_enabled,
        "handicap": handicap,
    }


def calculate_player_checksum(entities: List[dict], level_id: int) -> int:
    checksum = 0
    for entity in entities:
        player = entity["data"]
        checksum = add_checksum(checksum, player["colorSchemeId"], 5)
        checksum = add_checksum(checksum, player["spawnBotId"], 93)
        checksum = add_checksum(checksum, player["emitterId"], 97)
        checksum = add_checksum(checksum, player["playerThemeId"], 53)
        for i, taunt in enumerate(player["taunts"]):
            checksum = add_checksum(checksum, taunt, 13 + i)
        checksum = add_checksum(checksum, player["winTauntId"], 37)
        checksum = add_checksum(checksum, player["loseTauntId"], 41)
        for i, word in enumerate(player["tauntDatabase"]):
            checksum = (checksum + _imul_u32(popcount32(word), 11 + i)) & 0xFFFFFFFF
        checksum = add_checksum(checksum, player["team"] & 0xFFFFFFFF, 43)
        for i, hero in enumerate(player["heroes"]):
            checksum = add_checksum(checksum, hero["heroId"], 17 + i)
            checksum = add_checksum(checksum, hero["costumeId"], 7 + i)
            checksum = add_checksum(checksum, hero["stance"], 3 + i)
            weapon_skins = ((hero["weaponSkin2"] << 16) | hero["weaponSkin1"]) & 0xFFFFFFFF
            checksum = add_checksum(checksum, weapon_skins, 2 + i)
        if not player["handicapsEnabled"]:
            checksum = (checksum + 29) & 0xFFFFFFFF
        else:
            checksum = add_checksum(checksum, player["handicap"]["stockCount"], 31)
            checksum = add_checksum(checksum, round(player["handicap"]["damageDoneMultiplier"] / 10), 3)
            checksum = add_checksum(checksum, round(player["handicap"]["damageTakenMultiplier"] / 10), 23)
    checksum = add_checksum(checksum, level_id, 47)
    return checksum % 173


def decode_input_state(state: int) -> dict:
    return {
        "raw": state,
        **{name: (state & mask) != 0 for name, mask in CONTROL_MASKS.items()},
        "taunt": TAUNT_CODES.get(state & 0x3C00, 0),
    }


def decode_input_sample(state: int) -> dict:
    if not isinstance(state, int) or state < 0 or state > 0x3FFF:
        raise ReplayFormatError("Input state must be a 14-bit unsigned integer.")
    return decode_input_state(state)


def summarize_inputs(inputs: Dict[int, List[dict]]) -> dict:
    counts = {key: 0 for key in ["aimUp", "drop", "moveLeft", "moveRight", "jump", "heavyAttack",
                                 "lightAttack", "dodgeDash", "pickupThrow", "taunt", "neutral"]}
    total = 0
    for records in inputs.values():
        for record in records:
            total += 1
            state = record["inputState"]
            decoded = decode_input_state(state)
            for key in counts:
                if key == "neutral":
                    if state == 0:
                        counts[key] += 1
                elif key == "taunt":
                    if decoded["taunt"] > 0:
                        counts[key] += 1
                elif decoded[key]:
                    counts[key] += 1
    return {"totalSamples": total, "activeSampleCounts": counts}


def parse_replay_payload(inflated: bytes, filename: str = "replay.replay") -> dict:
    if not isinstance(inflated, (bytes, bytearray)):
        raise ReplayFormatError("Replay payload must be a byte array.")
    inflated = bytes(inflated)
    if not (4 < len(inflated) <= LIMITS["decompressed_bytes"]):
        raise ReplayFormatError("Replay payload has an invalid size.")

    reader = BitReader(xor_decode(inflated))
    version = reader.read_uint32()
    forward_compat = 268 <= version <= 272
    if not forward_compat:
        if version > 272:
            raise ReplayFormatError(
                f"Unsupported replay format version {version}. This decoder accepts formats 268-272 "
                "(272 is parsed under the documented 268-271 layout and self-verified by the game's "
                "embedded checksum); newer versions need a real sample and fresh compatibility tests."
            )
        raise ReplayFormatError(
            f"Unsupported replay format version {version}. This decoder covers the documented "
            "268-272 range; older formats use a different binary layout."
        )

    replay: dict = {
        "version": version,
        "lengthMs": None,
        "endOfMatchFanfareId": None,
        "results": {},
        "deaths": [],
        "victoryFaces": [],
        "randomSeed": None,
        "playlistId": None,
        "playlistName": None,
        "onlineGame": None,
        "gameSettings": None,
        "levelId": None,
        "heroCount": None,
        "checksum": None,
        "calculatedChecksum": None,
        "checksumValid": None,
        "entities": [],
        "inputs": {},
        "packetStates": [],
    }

    saw_player_data = False
    stopped = False
    total_inputs = 0
    while reader.remaining_bits >= 4 and not stopped:
        packet_state = reader.read_bits(4)
        replay["packetStates"].append(packet_state)
        if packet_state == 1:
            while reader.read_bool():
                entity_id = reader.read_bits(5)
                input_count = reader.read_int32()
                if input_count < 0 or input_count > LIMITS["inputs_per_entity"]:
                    raise ReplayFormatError(f"Invalid input count for entity {entity_id}.")
                total_inputs += input_count
                if total_inputs > LIMITS["total_inputs"]:
                    raise ReplayFormatError("Replay exceeds the safe total input-event limit.")
                records = replay["inputs"].setdefault(entity_id, [])
                if len(records) + input_count > LIMITS["inputs_per_entity"]:
                    raise ReplayFormatError(f"Input stream for entity {entity_id} exceeds the safe limit.")
                for _ in range(input_count):
                    timestamp = reader.read_int32()
                    input_state = reader.read_bits(14) if reader.read_bool() else 0
                    records.append({"timestampMs": timestamp, "inputState": input_state})
        elif packet_state == 2:
            stopped = True
        elif packet_state == 3:
            replay["randomSeed"] = reader.read_int32()
            replay["playlistId"] = reader.read_uint32()
            if replay["playlistId"] != 0:
                replay["playlistName"] = reader.read_string()
            replay["onlineGame"] = reader.read_bool()
        elif packet_state == 4:
            if saw_player_data:
                raise ReplayFormatError("Replay contains duplicate player-data sections.")
            saw_player_data = True
            replay["gameSettings"] = decode_game_settings(reader)
            replay["levelId"] = reader.read_uint32()
            replay["heroCount"] = reader.read_uint16()
            if not (1 <= replay["heroCount"] <= LIMITS["heroes_per_entity"]):
                raise ReplayFormatError("Replay contains an unsupported legend count.")
            while reader.read_bool():
                if len(replay["entities"]) >= LIMITS["entities"]:
                    raise ReplayFormatError("Replay contains too many entities.")
                entity = {
                    "id": reader.read_int32(),
                    "playerId": reader.read_int32(),
                    "name": reader.read_string(),
                    "data": decode_player(reader, replay["heroCount"]),
                }
                replay["entities"].append(entity)
            if not replay["entities"]:
                raise ReplayFormatError("Replay player-data section contains no entities.")
            replay["checksum"] = reader.read_uint32()
            replay["calculatedChecksum"] = calculate_player_checksum(replay["entities"], replay["levelId"] or 0)
            replay["checksumValid"] = replay["checksum"] == replay["calculatedChecksum"]
            if not replay["checksumValid"]:
                if forward_compat and version > 271:
                    raise ReplayFormatError(
                        f"Replay checksum mismatch (stored {replay['checksum']}, calculated "
                        f"{replay['calculatedChecksum']}) on format version {version}. Format {version} is "
                        "newer than the last documented layout (271); the embedded checksum shows this "
                        "file uses a changed layout, so it is rejected instead of decoded with guessed fields."
                    )
                raise ReplayFormatError(
                    f"Replay checksum mismatch (stored {replay['checksum']}, calculated {replay['calculatedChecksum']})."
                )
        elif packet_state in (5, 7):
            target = replay["deaths"] if packet_state == 5 else replay["victoryFaces"]
            while reader.read_bool():
                if len(target) >= LIMITS["faces"]:
                    raise ReplayFormatError("Replay contains too many face/death events.")
                target.append({"entityId": reader.read_bits(5), "timestampMs": reader.read_int32()})
            target.sort(key=lambda item: item["timestampMs"])
        elif packet_state == 6:
            replay["lengthMs"] = reader.read_uint32()
            if reader.read_bool():
                while reader.read_bool():
                    entity_id = reader.read_bits(5)
                    replay["results"][entity_id] = reader.read_int16()
            replay["endOfMatchFanfareId"] = reader.read_uint32()
        elif packet_state == 8:
            raise ReplayFormatError("Replay contains invalid packet state 8; the game marks this replay as invalid.")
        else:
            raise ReplayFormatError(f"Unknown replay packet state {packet_state} for format version {version}.")

    if not saw_player_data:
        raise ReplayFormatError("Replay did not contain a player-data section.")

    for records in replay["inputs"].values():
        records.sort(key=lambda record: record["timestampMs"])

    entity_ids = {entity["id"] for entity in replay["entities"]}
    unknown_input_entity_ids = [eid for eid in replay["inputs"].keys() if eid not in entity_ids]
    unknown_death_entity_ids = sorted({item["entityId"] for item in replay["deaths"] if item["entityId"] not in entity_ids})
    input_summary = summarize_inputs(replay["inputs"])
    result_entries = len(replay["results"])

    warnings: List[str] = []
    if version > 271:
        warnings.append(
            f"Format {version} is newer than the last documented binary layout (271). Forge parsed this "
            "file under the 271 layout and the game's embedded player-data checksum verified the result; "
            f"fields added in {version} (if any) are ignored, never guessed."
        )
    if unknown_input_entity_ids:
        warnings.append("Some input streams refer to entity IDs missing from the player list.")
    if unknown_death_entity_ids:
        warnings.append("Some death events refer to entity IDs missing from the player list.")
    if replay["lengthMs"] is None:
        warnings.append("Match length/results packet is missing.")
    if result_entries == 0:
        warnings.append("The replay does not contain result entries; winner cannot be determined from this file.")
    if not replay["deaths"]:
        warnings.append("No KO events were recorded in the replay's death section.")

    return {
        "schemaVersion": "forge.replay.v3",
        "source": {
            "parser": "Forge native replay decoder (Python sidecar port)",
            "parserFormat": (
                f"Brawlhalla replay binary 268-272 (format {version} parsed under the documented 271 layout, "
                "checksum-verified)"
                if version > 271
                else "Brawlhalla replay binary 268-272"
            ),
            "layoutAssumption": (
                f"Format {version} assumed identical to documented layout 271; verified by the game's "
                "embedded player-data checksum on this file."
                if version > 271
                else None
            ),
            "filename": CLEAN_RE.sub("", filename)[:255],
            "rawFormatVersion": version,
            "binaryParsedByForge": True,
            "decompressedBytes": len(inflated),
        },
        "metadata": {
            "lengthMs": replay["lengthMs"],
            "playlistId": replay["playlistId"],
            "playlistName": replay["playlistName"],
            "onlineGame": replay["onlineGame"],
            "levelId": replay["levelId"],
            "heroCount": replay["heroCount"],
            "gameSettings": replay["gameSettings"],
            "randomSeed": replay["randomSeed"],
            "endOfMatchFanfareId": replay["endOfMatchFanfareId"],
            "resultEntryCount": result_entries,
            "elapsedDurationSeconds": None if replay["lengthMs"] is None else replay["lengthMs"] / 1000,
        },
        "integrity": {
            "checksumStored": replay["checksum"],
            "checksumCalculated": replay["calculatedChecksum"],
            "checksumValid": replay["checksumValid"],
            "packetStates": replay["packetStates"],
        },
        "players": [
            {
                "entityId": entity["id"],
                "name": entity["name"] or f"Player {entity['id']}",
                "team": entity["data"]["team"],
                "bot": entity["data"]["isBot"],
                "heroIds": [hero["heroId"] for hero in entity["data"]["heroes"]],
                "heroes": entity["data"]["heroes"],
                "stanceIds": [hero["stance"] for hero in entity["data"]["heroes"]],
                "inputCount": len(replay["inputs"].get(entity["id"], [])),
                "result": replay["results"].get(entity["id"]),
            }
            for entity in replay["entities"]
        ],
        "deaths": replay["deaths"],
        "victoryFaces": replay["victoryFaces"],
        "inputSummary": input_summary,
        "summary": {
            "playerCount": len(replay["entities"]),
            "deathCount": len(replay["deaths"]),
            "inputCount": input_summary["totalSamples"],
            "resultEntryCount": result_entries,
            "unknownInputEntityIds": unknown_input_entity_ids,
            "unknownDeathEntityIds": unknown_death_entity_ids,
        },
        "inputs": {str(entity_id): records for entity_id, records in replay["inputs"].items()},
        "warnings": warnings,
        "limitations": [
            "The binary structure, participant metadata, input samples and embedded checksum were decoded by Forge.",
            "Inputs are timestamped button-state snapshots; they do not contain world positions, hitboxes, damage events, attack hit-confirmation, or opponent intent.",
            "Replay input, KO and match-length timestamps are stored in milliseconds; duration is derived by dividing by 1,000, not by assuming 60 FPS.",
            "No winner is inferred when the replay omits result entries.",
        ],
    }


def read_replay_bytes(compressed: bytes, filename: str = "replay.replay") -> dict:
    """zlib-inflate a .replay container within the same safety limits as the
    browser engine, then decode the payload."""
    if len(compressed) > LIMITS["compressed_bytes"]:
        raise ReplayFormatError("Replay file is larger than the 20 MB safety limit.")
    if len(compressed) < 8:
        raise ReplayFormatError("Replay file is too small to be valid.")
    try:
        inflated = zlib.decompress(compressed)
    except zlib.error as error:
        raise ReplayFormatError(
            "Replay decompression failed. The file may be damaged or use an unsupported container format."
        ) from error
    if len(inflated) > LIMITS["decompressed_bytes"]:
        raise ReplayFormatError("Decompressed replay exceeds the 64 MB safety limit.")
    return parse_replay_payload(inflated, filename)
