# Replay Intake Probe v3.0 — SAMPLE-001/002 (2026-11-27)

Read-only probe under WS18 (T-851 intake report, T-854 decompression probe, T-855 string census).
Originals untouched; decoded output quarantined to this folder; nothing executed (RL-20).

## SAMPLE-001: [11.01] WesternAirTemple (3).replay
- size: 6,575 B  sha256: `b484e783e133520a…`
- head magic: `78da2d98`
- classification: DECODABLE (zlib) — payload extracted for string census; format spec still v0 pending schema mapping (T-202/T-203)
- decoder zlib: ok=True (decoded 6,849 B)
- decoded census: 21 ASCII strings; version-like tokens: none found
- frequent strings (sample): W]%6cbQK, x;SjOt>8, kon<Dt;V

## SAMPLE-002: [11.00] SmallWasteland (7).replay
- size: 810 B  sha256: `b5e684823ab3d3da…`
- head magic: `78da1d92`
- classification: DECODABLE (zlib) — payload extracted for string census; format spec still v0 pending schema mapping (T-202/T-203)
- decoder zlib: ok=True (decoded 803 B)
- decoded census: 3 ASCII strings; version-like tokens: none found

## Layer-2 structural probe (same session)

- **SAMPLE-001**: layer-1 payload 6,849 B, entropy 7.671 bits/byte (~8.0 = encrypted/compressed-equivalent), nested-container magics found: ['zlib-low'], layer-2 decode attempts: 2 (0 succeeded)
- **SAMPLE-002**: layer-1 payload 803 B, entropy 7.288 bits/byte (~8.0 = encrypted/compressed-equivalent), nested-container magics found: none, layer-2 decode attempts: 0 (0 succeeded)

**Verdict (honest):** the .replay container is *decodable* at layer 1 for both patches; the inner payload is a binary/serialized format without plaintext tables. This advances T-851/T-854 to Done, keeps the format spec (T-852) and byte-census (T-855) In Progress, and leaves schema mapping to T-202/T-203 exactly as the registry plans it.
