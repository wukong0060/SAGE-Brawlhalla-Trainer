# AI PROVIDER CONTRACT — SAGE FORGE (canonical)

**Added:** 2026-11-24 (v12.2.0) · **Mirrors:** `src/ai-provider.js` (Node) + `backend/provider.py` (Python)

There is exactly ONE provider contract across both engines. Where the two files could drift, this document is the tie-breaker, and a sync check lives in `tests/provider-contract.test.js`.

## 1. Model

- **Canonical default:** `glm-5.3-flash` — one default, defined twice (once per engine) and pinned by tests on both sides to be identical.
- **Owner override:** `FORGE_AI_MODEL` on both engines. The override always wins over the default.
- **Reported truth:** every status route (`/api/ai/status` on Node and Python) reports the *actual* configured model in its `model` field, and every UI surface that names a model derives the name from that field. No UI source file may contain a hardcoded model-name literal (test-enforced).

## 2. Key resolution (one order, both engines)

1. `FORGE_AI_API_KEY` — canonical Forge variable.
2. `ZAI_API_KEY` — accepted, labelled alias (sidecar heritage). When the alias supplied the key, the provider `detail` string says so.

Never both required; never any other variable; the raw key never appears in logs, errors, payloads or the browser.

## 3. Provider selection (Node, "auto" priority)

1. `zsdk` — local `z-ai-web-dev-sdk` when installed next to the server (no key egress).
2. `openai` — any OpenAI-compatible endpoint via `FORGE_AI_API_KEY` (+ optional `FORGE_AI_BASE_URL`).
3. `none` — honest fail-close. `FORGE_AI_PROVIDER` forces a choice (`auto` default).

Python sidecar: zai-sdk client when a key is present; otherwise HTTP 501 with the setup message. No engine fakes an AI answer.

## 4. Status payloads

Node `aiStatusPayload()` returns `{ status, configured, provider, model, detail, boundary }`; `model` is `null` when unconfigured. Python `/api/ai/status` returns `model: provider.model` when configured, `null` otherwise. Consumers must treat `model: null` as "no model" and never substitute a name.

## 5. Chat protocols (unchanged by this contract)

- Sidecar `/api/ai/chat`: `{mode, message, context}` → `{status:"ok", reply:{reply, evidenceBasis, nextStep}}` (guardrail rejections: `{status:"rejected", reasons}`).
- Node `/api/ai/chat`: `{messages[], bundle?, personaMode?}` → `{status:"ok", reply, model, persona, protocol:"forge.coach-chat.v1"}`; 422 invalid / 502 error / 501 unconfigured.

The floating chat routes by the same source its badge used and labels replies with the model the route actually reported (see `src/ui/bridge.js aiChatSend`).
