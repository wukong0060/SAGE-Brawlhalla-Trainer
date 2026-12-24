# SAGE FORGE — Python AI Sidecar (`backend/`)

Local FastAPI service providing GLM-5.3-Flash coaching, the Brawlhalla API
proxy and the local replay folder scanner. **Optional at runtime:** every
core tool works 100% offline without it, and every AI surface fails closed
to an honest disabled state without keys.

## Run

```bash
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
# or: python -m backend.main
```

Configure by copying `backend/.env.example` and setting:

| Variable | Purpose | Without it |
|---|---|---|
| `ZAI_API_KEY` | GLM-5.3-Flash via the official zai-sdk (`ZaiClient`) | every AI route answers 501 with setup instructions; the deterministic rule coach stays available |
| `FORGE_AI_MODEL` | model override (default `glm-5.3-flash`) | default model |
| `FORGE_BRAWLHALLA_API_KEY` | official API proxy (dev.brawlhalla.com) | ranked proxy answers 503 honestly |
| `FORGE_REPLAY_FOLDER` | scanner folder override | `~/Documents/Brawlhalla/Replays` |

The browser UI probes the sidecar automatically (System Hub → capability
health; floating coach badge). Keys are read once per boot, stay server-side
and are never echoed.

## Endpoints

| Route | Method | Notes |
|---|---|---|
| `/api/system/health` | GET | provider/proxy/watcher state + replay folder hint |
| `/api/ai/status` | GET | honest configured/unconfigured state |
| `/api/ai/chat` | POST | persona modes (analyst/matchup/drill/tutor); EVIDENCE/REPLY/NEXT contract; guardrailed |
| `/api/ai/analyst` | POST | validates a proposed `forge.recommendation.v1` against the evidence registry |
| `/api/ai/debrief` | POST | `forge.debrief.v1` with deterministic windows + optional GLM narrative |
| `/api/ai/adaptive-plan` | POST | closed-loop plan from replay + player model |
| `/api/ai/orchestrate` | POST | full four-agent pipeline (auditor → strategist → architect → verifier) |
| `/api/brawlhalla/{endpoint}` | GET | TTL-cached proxy; fail-closed 503 without a key |
| `/api/replays/scan` | POST | scan a local folder; per-file checksum badges |
| `/api/replays/decode` | POST | multipart decode of one `.replay` |
| `/api/replays/watch` | GET | polling watcher: new/changed `.replay` files (zero game hooks) |

## Honesty rules enforced in code

- `contracts.py` mirrors `src/contracts.js` — single-focus recommendations,
  evidence rules, bounded windows, citation-shaped coach replies.
- `coach_prompts.py` guardrails reject uncited frame/damage/force numbers and
  positional/hitbox/confirmed-hit claims from input-only replays; rejected
  output is returned with reasons, never silently rewritten.
- `replay_reader.py` is a bit-exact port of `src/replay-binary.js`
  (formats 268–271, checksum mod-173, same limits); parity is tested against
  a synthetic format-270 fixture and the real consented sample.

## Tests

```bash
python -m pytest backend/tests -q   # 50 tests
```
