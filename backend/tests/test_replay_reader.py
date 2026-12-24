"""Decoder parity + integrity tests for the Python replay reader."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import pytest

from backend.replay_reader import BitReader, ReplayFormatError, decode_input_sample, parse_replay_payload, read_replay_bytes
from backend.tests.fixtures import build_synthetic_replay, real_sample_path


class TestBitReader:
    def test_reads_msb_first(self):
        reader = BitReader(bytes([0b10110000, 0b01111111]))
        assert reader.read_bits(3) == 0b101
        assert reader.read_bits(5) == 0b10000  # bits 3-7 of byte 0: 1,0,0,0,0
        assert reader.read_bits(8) == 0b1111111

    def test_overrun_raises(self):
        reader = BitReader(bytes([0xFF]))
        reader.read_bits(8)
        with pytest.raises(ReplayFormatError):
            reader.read_bits(1)

    def test_int16_sign_extension(self):
        reader = BitReader(bytes([0x80, 0x00]))
        assert reader.read_int16() == -0x8000


class TestInputDecode:
    def test_known_flags(self):
        # 0b0101001001 = 0x149: dodgeDash(0x100) + heavyAttack(0x40) + moveRight(0x8) + aimUp(0x1)
        sample = decode_input_sample(0b0101001001)
        assert sample["heavyAttack"] is True
        assert sample["dodgeDash"] is True
        assert sample["moveRight"] is True
        assert sample["aimUp"] is True
        assert sample["lightAttack"] is False
        assert sample["jump"] is False

    def test_taunt_code(self):
        assert decode_input_sample(0x0400)["taunt"] == 1
        assert decode_input_sample(0x2400)["taunt"] == 8

    def test_rejects_out_of_range(self):
        with pytest.raises(ReplayFormatError):
            decode_input_sample(0x4000)
        with pytest.raises(ReplayFormatError):
            decode_input_sample(-1)


class TestSyntheticReplay:
    def test_synthetic_round_trip(self):
        replay = read_replay_bytes(build_synthetic_replay(), "synthetic.replay")
        assert replay["schemaVersion"] == "forge.replay.v3"
        assert replay["source"]["rawFormatVersion"] == 270
        assert replay["integrity"]["checksumValid"] is True
        assert replay["metadata"]["levelId"] == 37
        assert replay["metadata"]["playlistName"] == "Test Playlist"
        assert replay["players"][0]["name"] == "TestBot"
        assert replay["players"][0]["heroIds"] == [9]
        assert replay["summary"]["inputCount"] == 2
        assert replay["metadata"]["lengthMs"] == 65_000
        assert replay["players"][0]["result"] == 1
        inputs = replay["inputs"]["0"]
        assert inputs[0]["inputState"] == 0
        assert inputs[1]["inputState"] == 0b0000100010000  # 0x110 = jump + dodgeDash
        decoded = decode_input_sample(inputs[1]["inputState"])
        assert decoded["jump"] is True and decoded["dodgeDash"] is True

    def test_format_272_forward_compat(self):
        """The community-replay case (e.g. '[11.01] MishimaDojo'): format 272
        parses under the documented 271 layout, verified by the embedded
        checksum, and carries the honest forward-compat warning."""
        replay = read_replay_bytes(build_synthetic_replay(version=272), "mishimadojo.replay")
        assert replay["source"]["rawFormatVersion"] == 272
        assert replay["integrity"]["checksumValid"] is True
        assert replay["source"]["layoutAssumption"] is not None
        assert "assumed identical to documented layout 271" in replay["source"]["layoutAssumption"]
        assert any("never guessed" in warning for warning in replay["warnings"])
        assert replay["summary"]["playerCount"] == 1

    def test_rejects_version_273(self):
        from backend.tests.fixtures import _BitWriter, XOR_KEY

        writer = _BitWriter()
        writer.u32(273)
        writer.write_bits(2, 4)
        inflated = bytes(b ^ XOR_KEY[i % len(XOR_KEY)] for i, b in enumerate(writer.to_bytes()))
        with pytest.raises(ReplayFormatError, match="Unsupported replay format version 273"):
            parse_replay_payload(inflated)

    def test_rejects_unsupported_version(self):
        from backend.tests.fixtures import _BitWriter, XOR_KEY

        writer = _BitWriter()
        writer.u32(999)
        writer.write_bits(2, 4)  # stop packet so the payload is > 4 bytes
        inflated = bytes(b ^ XOR_KEY[i % len(XOR_KEY)] for i, b in enumerate(writer.to_bytes()))
        with pytest.raises(ReplayFormatError, match="Unsupported replay format version"):
            parse_replay_payload(inflated)


class TestRealSampleParity:
    """The real consented sample must decode to the same facts the Node
    engine publishes (format 271, checksum 93/93 valid, 2 participants,
    72 input samples, 542132 ms). Skipped when the sample is absent."""

    def test_real_sample_facts(self):
        sample = real_sample_path()
        if sample is None:
            pytest.skip("FORGE_REPLAY_SAMPLE / upload sample not present")
        compressed = sample.read_bytes()
        replay = read_replay_bytes(compressed, sample.name)
        assert replay["source"]["rawFormatVersion"] == 271
        assert replay["integrity"]["checksumValid"] is True
        assert replay["summary"]["playerCount"] == 2
        assert replay["summary"]["inputCount"] == 72
        assert replay["metadata"]["lengthMs"] == 542132
        names = {player["name"] for player in replay["players"]}
        assert "G1izzy" in names
        assert "nerfed wukong" in names
