"""
openrouter.py – Async streaming client for the OpenRouter chat-completions API.

Yields ``(token_text, usage_dict | None)`` tuples so that callers can:

* Forward raw token text to the client in real time.
* React to the final ``usage`` payload to deduct wallet balance.
"""

from __future__ import annotations

import asyncio
import json
import os
from typing import AsyncGenerator, Optional

import httpx
from dotenv import load_dotenv

load_dotenv()

OPENROUTER_BASE: str = "https://openrouter.ai/api/v1"

# Connection / read timeouts (seconds).  The read timeout is generous because
# some premium models can take several seconds between tokens.
_CONNECT_TIMEOUT: float = 10.0
_READ_TIMEOUT: float = 120.0


async def _stream_demo_response(
    model: str,
    messages: list,
) -> AsyncGenerator[tuple[str, Optional[dict]], None]:
    """Yield a simulated realistic streaming response when no API key is provided."""
    last_prompt = ""
    for msg in reversed(messages):
        if msg.get("role") == "user":
            last_prompt = msg.get("content", "")
            break

    demo_text = (
        f"⚡ **TokenWise Prototype Response**\n\n"
        f"• **Active Model:** `{model}`\n"
        f"• **Your Prompt:** *\"{last_prompt}\"*\n\n"
        f"### 🚀 End-to-End Micro-SaaS Flow Verified:\n"
        f"1. **Pre-flight Check**: Verified wallet balance to protect developer API keys.\n"
        f"2. **Smart Model Routing**: Auto-classified prompt complexity and routed to `{model}`.\n"
        f"3. **SSE Streaming**: Piped token-by-token directly to React frontend.\n"
        f"4. **Ledger Billing**: Actual tokens + 30% platform margin will now be deducted from your wallet.\n\n"
        f"> 💡 **To connect live frontier models (Claude 3.5 Sonnet, GPT-4o, Llama 3):**\n"
        f"> Add your free or paid OpenRouter API key to [`backend/.env`](file:///C:/Users/rashmi/.gemini/antigravity/scratch/llm-aggregator/backend/.env):\n"
        f"> ```env\n> OPENROUTER_API_KEY=sk-or-v1-...\n> ```"
    )

    words = demo_text.split(" ")
    for word in words:
        await asyncio.sleep(0.025)
        yield (word + " ", None)

    prompt_toks = max(8, int(len(last_prompt.split()) * 1.3))
    comp_toks = max(20, int(len(demo_text.split()) * 1.3))
    yield ("", {"prompt_tokens": prompt_toks, "completion_tokens": comp_toks})


async def stream_chat(
    model: str,
    messages: list,
    api_key: Optional[str] = None,
) -> AsyncGenerator[tuple[str, Optional[dict]], None]:
    """Stream a chat completion from OpenRouter, yielding token-by-token.

    Each ``yield`` is a tuple of::

        (delta_content: str, usage: dict | None)

    * For normal in-progress chunks, ``usage`` is ``None`` and ``delta_content``
      contains the incremental text produced by the model.
    * For the **final** chunk that carries the usage summary, ``delta_content``
      is an empty string and ``usage`` is a dict with keys
      ``"prompt_tokens"`` and ``"completion_tokens"``.

    Args:
        model:    The OpenRouter model identifier (e.g. ``"openai/gpt-4o-mini"``).
        messages: A list of ``{"role": ..., "content": ...}`` dicts representing
                  the full conversation context.
        api_key:  OpenRouter API key.  Falls back to the ``OPENROUTER_API_KEY``
                  environment variable when ``None``.

    Yields:
        ``(delta_content, usage_or_None)`` tuples (see above).

    Raises:
        httpx.HTTPStatusError: On non-2xx responses from OpenRouter.
        httpx.TimeoutException: If the connection or read times out.
    """
    resolved_key: str = api_key or os.getenv("OPENROUTER_API_KEY", "")

    # If no real OpenRouter key has been configured yet, use demo mode streamer
    is_demo_key = (
        not resolved_key
        or "your-key-here" in resolved_key
        or resolved_key.startswith("sk-or-v1-your")
        or resolved_key == "change-me"
    )

    if is_demo_key:
        async for chunk, usage in _stream_demo_response(model, messages):
            yield (chunk, usage)
        return

    headers: dict[str, str] = {
        "Authorization": f"Bearer {resolved_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "TokenWise",
    }

    payload: dict = {
        "model": model,
        "messages": messages,
        "stream": True,
        "stream_options": {"include_usage": True},
    }

    timeout = httpx.Timeout(connect=_CONNECT_TIMEOUT, read=_READ_TIMEOUT, write=30.0, pool=5.0)

    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream(
            "POST",
            f"{OPENROUTER_BASE}/chat/completions",
            headers=headers,
            json=payload,
        ) as response:
            if response.status_code == 402:
                raise RuntimeError(
                    "OpenRouter 402: Your OpenRouter account balance is $0 for paid models. "
                    "Add credits at openrouter.ai/credits, or select '🟢 Nemotron 3.5 (Free Live Model)' from the dropdown to test free!"
                )
            elif response.status_code == 401:
                raise RuntimeError(
                    "OpenRouter 401: Invalid API key. Please check your key at openrouter.ai/keys."
                )
            elif response.status_code == 429:
                raise RuntimeError(
                    "OpenRouter 429: Rate limit reached. Please wait a moment and try again."
                )
            response.raise_for_status()

            async for raw_line in response.aiter_lines():
                line: str = raw_line.strip()

                # SSE lines that carry data start with "data: "
                if not line.startswith("data: "):
                    continue

                data_str: str = line[len("data: "):]

                # The stream terminator – stop iteration
                if data_str == "[DONE]":
                    return

                try:
                    chunk: dict = json.loads(data_str)
                except json.JSONDecodeError:
                    # Malformed line – skip silently
                    continue

                # ----------------------------------------------------------------
                # Usage-only chunk (final synthetic chunk from stream_options)
                # ----------------------------------------------------------------
                usage_raw: Optional[dict] = chunk.get("usage")
                if usage_raw:
                    usage_dict: dict = {
                        "prompt_tokens": usage_raw.get("prompt_tokens", 0),
                        "completion_tokens": usage_raw.get("completion_tokens", 0),
                    }
                    yield ("", usage_dict)
                    continue

                # ----------------------------------------------------------------
                # Normal delta chunk
                # ----------------------------------------------------------------
                choices: list = chunk.get("choices", [])
                if not choices:
                    continue

                delta: dict = choices[0].get("delta", {})
                content: str = delta.get("content") or ""

                if content:
                    yield (content, None)
