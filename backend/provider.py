"""SAGE FORGE — provider bridge to GLM-5.3-Flash via zai-sdk + TTL cache.

The client is built lazily from the environment; without a key every AI
surface fail-closes (HTTP 501 with an honest setup message). The key never
appears in errors, logs or responses.

Canonical provider contract (v12.2.0, docs/AI_PROVIDER_CONTRACT.md):
- ONE model default across Node and Python. AI_MODEL_DEFAULT here mirrors
  AI_PROVIDER_DEFAULTS.model in src/ai-provider.js — keep them in sync.
  FORGE_AI_MODEL is the owner override on both engines.
- ONE key-resolution order: FORGE_AI_API_KEY first (canonical), ZAI_API_KEY
  accepted as a labelled alias (sidecar heritage). Mirrors
  resolveApiKey() in src/ai-provider.js.
"""

from __future__ import annotations

import os
import threading
import time
from typing import Callable, Optional

AI_MODEL_DEFAULT = "glm-5.3-flash"
PROVIDER_LABEL = "GLM-5.3-Flash (zai-sdk)"


class ProviderState:
    def __init__(self) -> None:
        self._client = None
        self._checked_at = 0.0
        self._lock = threading.Lock()

    @property
    def api_key(self) -> str:
        # Canonical order (v12.2.0): FORGE_AI_API_KEY first, ZAI_API_KEY as a
        # labelled alias — mirrors resolveApiKey() in src/ai-provider.js.
        return (os.environ.get("FORGE_AI_API_KEY") or os.environ.get("ZAI_API_KEY") or "").strip()

    @property
    def model(self) -> str:
        return (os.environ.get("FORGE_AI_MODEL") or AI_MODEL_DEFAULT).strip() or AI_MODEL_DEFAULT

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    def client(self):
        """Build (and cache) the ZaiClient, or None when unconfigured.
        Import errors are swallowed into None so offline boots stay clean."""
        with self._lock:
            if not self.configured:
                return None
            if self._client is not None:
                return self._client
            try:
                from zai import ZaiClient
            except Exception:
                return None
            self._client = ZaiClient(api_key=self.api_key)
            return self._client

    def complete(self, system_prompt: str, user_prompt: str, *, temperature: float = 0.3,
                 max_tokens: int = 900) -> Optional[str]:
        """One chat completion, or None on any failure (fail-closed)."""
        client = self.client()
        if client is None:
            return None
        try:
            response = client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=temperature,
                max_tokens=max_tokens,
            )
            return response.choices[0].message.content
        except Exception:
            return None


class TTLCache:
    """Small thread-safe TTL cache for the Brawlhalla API proxy."""

    def __init__(self, ttl_seconds: int = 120, max_entries: int = 128) -> None:
        self.ttl_seconds = ttl_seconds
        self.max_entries = max_entries
        self._store: dict = {}
        self._lock = threading.Lock()

    def get(self, key: str):
        with self._lock:
            entry = self._store.get(key)
            if not entry:
                return None
            value, expires_at = entry
            if expires_at < time.monotonic():
                del self._store[key]
                return None
            return value

    def set(self, key: str, value) -> None:
        with self._lock:
            if len(self._store) >= self.max_entries:
                oldest = min(self._store.items(), key=lambda item: item[1][1])
                del self._store[oldest[0]]
            self._store[key] = (value, time.monotonic() + self.ttl_seconds)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()


def make_llm_fn(provider: ProviderState, system_prompt: str) -> Optional[Callable[[str], str]]:
    """Wrap ProviderState.complete into the plain callable the agents expect."""
    if not provider.configured:
        return None

    def call(prompt: str) -> Optional[str]:
        return provider.complete(system_prompt, prompt, temperature=0.2, max_tokens=700)

    return call if provider.configured else None
