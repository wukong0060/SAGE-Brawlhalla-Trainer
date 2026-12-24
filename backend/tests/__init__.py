"""SAGE FORGE backend tests — decoder parity, contracts, agents, API gates.

The parity test decodes the real consented replay sample (when
FORGE_REPLAY_SAMPLE is set) and asserts the Python decoder matches the
Node engine's published facts (format 271, checksum valid, participants,
KO count, input sample count)."""
