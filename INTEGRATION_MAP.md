# INTEGRATION_MAP — SAGE FORGE (audit result)

**Audited:** 2026-11-24. Every external touch-point of the running app, with its trust boundary.

## Outbound (all user- or operator-triggered, none ambient)

| Surface | Direction | Boundary | Status |
|---|---|---|---|
| AI provider (z-ai-web-dev-sdk or OpenAI-compatible endpoint) | server → provider, POST chat completions | Credentials live only in the server env (`FORGE_AI_API_KEY`) or local SDK; the browser only sees `/api/ai/*` JSON; invalid/unsupported model output is discarded fail-closed; provider-off degrades honestly | VERIFIED (unit-tested with fake providers; live call not exercised in the audit sandbox — no credentials there) |
| Brawlhalla API bridge (`/api/brawlhalla/*`) | server → api.de.brawlhalla.com | Requires `FORGE_BRAWLHALLA_API_KEY`; without it → fail-closed 503 with the setup message; payload schema-filtered; 100 req/5 min local guard | VERIFIED (fail-closed path tested); upstream path needs a real key (operator input) |
| Companion panel + library | none — fully offline | Never calls a model, never fetches, never uploads; works with the server unreachable | VERIFIED (test-pinned) |
| Replay import | local file read only | `.replay` parsed read-only; checksums verified; no game injection, no memory access, no anti-cheat interaction | VERIFIED |
| Video companion | local file / user-provided URL | Synchronisation is replay-time ↔ user video; no capture automation | VERIFIED (unit) |
| Telemetry / analytics | none | No hidden upload anywhere; notifications, reminders and memory are local stores | VERIFIED (boundary pinned in E2E + tests) |

## Deliberately NOT integrations (audit verdicts)

- **Capri Desktop (github.com/lachydotmcg/capri-desktop)** — architecture *inspiration* only for the companion (personality file, states, memory, reminders, trust meter, check-ins). Capri's OS-automation/capture features are intentionally not ported (no-automation + privacy boundaries). No code dependency.
- **Arise: Workout & Fitness RPG** — product-design reference in the SAGE pack only. No official API is assumed; any connector is NOT_VERIFIED until an official interface is documented. Nothing in this repo touches Arise.
- **SAGE Workout / SAGE Engine** — no sibling repositories exist in this workspace (`PROJECT_LINEAGE.md`). The pack's cross-product bridge (consent + versioned events + minimal summary fields) has no second product to bridge to yet; the consent/event pattern is specified-only. When a workout product exists, the bridge design must add: duplicate-delivery handling, permission checks, audit logs, revoke, and the "no fitness data to an external AI without scoped consent" rule.

## Inbound surfaces (the app's own API)

| Route | Contract | Notes |
|---|---|---|
| `GET /api/ai/status` | provider state, honest `configured`/`unconfigured` + boundary text | never echoes credentials |
| `POST /api/ai/chat` | `{ messages, bundle?, personaMode? }` → validated reply + `persona {id, mode}` + disclaimer | personaMode fail-closed (422 unknown / non-string; default `balanced` when absent); 12 req/min local guard; 200 KB body cap |
| `POST /api/ai/analyst`, `/api/ai/debrief` | evidence-registry-bound structured output | invented evidence IDs → 422 discard, shown as rejections in UI |
| `GET /api/brawlhalla/:endpoint` | schema-filtered proxy | key-gated |
| Static `/` | `dist/` only, path-traversal-guarded, strict CSP | no directory listing |
