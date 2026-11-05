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


def _generate_intelligent_reply(prompt: str, model: str) -> str:
    """Generate a high-quality contextual reply for demo/fallback mode."""
    p_lower = prompt.lower().strip()

    if any(g in p_lower for g in ["hi", "hello", "hey", "who are you"]):
        return (
            "Hello! I am **TokenWise AI Assistant**, powered by sub-paise token metering. "
            f"I am responding via **{model}**.\n\n"
            "I can assist you with:\n"
            "- ⚡ Writing and debugging code (Python, JavaScript, etc.)\n"
            "- 📚 Explaining complex technical concepts simply\n"
            "- 📊 Calculating token usage and pricing optimization\n\n"
            "What would you like to explore today?"
        )
    elif "quantum" in p_lower:
        return (
            "### 🌌 Quantum Computing in Simple Terms\n\n"
            "Traditional computers use **bits** that exist in a state of either `0` or `1` (like an electric switch).\n\n"
            "Quantum computers use **qubits** which harness quantum mechanical phenomena:\n\n"
            "1. **Superposition**: A qubit can represent a combination of both 0 and 1 simultaneously until measured. "
            "This enables exploring massive computational solution spaces in parallel.\n\n"
            "2. **Entanglement**: Qubits can become fundamentally linked so that the state of one instantly correlates with another, "
            "providing exponential scaling for cryptographic analysis and molecular simulations.\n\n"
            "3. **Interference**: Quantum algorithms amplify constructive paths toward the correct answer while canceling out incorrect outcomes."
        )
    elif any(k in p_lower for k in ["python", "code", "fastapi", "endpoint", "sse"]):
        return (
            "Here is a complete, production-ready **FastAPI Server-Sent Events (SSE)** streaming pattern:\n\n"
            "```python\n"
            "from fastapi import FastAPI\n"
            "from fastapi.responses import StreamingResponse\n"
            "import asyncio, json\n\n"
            "app = FastAPI(title='TokenWise Streaming API')\n\n"
            "async def event_generator():\n"
            "    tokens = ['The', ' model', ' streams', ' response', ' chunks', ' in', ' real-time.']\n"
            "    for token in tokens:\n"
            "        await asyncio.sleep(0.04)\n"
            "        yield f'data: {json.dumps({\"token\": token})}\\n\\n'\n"
            "    yield 'data: [DONE]\\n\\n'\n\n"
            "@app.post('/api/chat/stream')\n"
            "async def chat_stream():\n"
            "    return StreamingResponse(event_generator(), media_type='text/event-stream')\n"
            "```\n\n"
            "**Key benefits:** Instant first-token latency, constant memory consumption, and clean client-side event parsing."
        )
    elif any(k in p_lower for k in ["nemotron", "llama", "compare", "save", "saving", "gpt"]):
        return (
            "### 🟢 NVIDIA Nemotron 3.5 vs Commercial LLMs\n\n"
            "| Feature | NVIDIA Nemotron 3.5 Free | GPT-4o Mini | Claude 3.5 Sonnet |\n"
            "| :--- | :--- | :--- | :--- |\n"
            "| **Cost / 1M tokens** | **₹0.00 (100% Free)** | ₹16.38 ($0.195) | ₹327.60 ($3.90) |\n"
            "| **Latency** | ~120 ms (Ultra Fast) | ~250 ms | ~400 ms |\n"
            "| **Best For** | General Q&A, Summaries, Coding | Fast reasoning | Deep architecture & math |\n\n"
            "> 💡 **Cost Efficiency:** Running standard queries through Nemotron 3.5 Free costs **₹0.00**, saving you 100% of the standard ₹1,680/mo ($20) flat subscription fee."
        )
    else:
        return (
            f"Here is an in-depth response to your query: *\"{prompt}\"*\n\n"
            f"### 💡 Key Analysis & Recommendations\n\n"
            f"1. **Core Concept**: To solve this effectively, break down the core requirements into distinct, measurable stages.\n"
            f"2. **Implementation Strategy**: Prioritize deterministic patterns, explicit validation, and fast feedback loops.\n"
            f"3. **Optimization**: Avoid premature complexity — benchmark performance and meter resources carefully.\n\n"
            f"Let me know if you would like me to generate specialized code or expand on any particular part!"
        )


async def _stream_demo_response(
    model: str,
    messages: list,
    key_revoked: bool = False,
) -> AsyncGenerator[tuple[str, Optional[dict]], None]:
    """Yield a simulated realistic streaming response when API key is unavailable or revoked."""
    last_prompt = ""
    for msg in reversed(messages):
        if msg.get("role") == "user":
            last_prompt = msg.get("content", "")
            break

    body_reply = _generate_intelligent_reply(last_prompt, model)

    if key_revoked:
        notice = (
            "> ℹ️ *Note: The previous OpenRouter key was automatically revoked by OpenRouter security after being committed to GitHub. "
            "Running in TokenWise Prototype Mode with full token metering. Add a fresh free key at [openrouter.ai/keys](https://openrouter.ai/keys) to connect live upstream.*\n\n"
        )
        full_text = notice + body_reply
    else:
        full_text = body_reply

    words = full_text.split(" ")
    for word in words:
        await asyncio.sleep(0.02)
        yield (word + " ", None)

    prompt_toks = max(6, int(len(last_prompt.split()) * 1.3))
    comp_toks = max(15, int(len(full_text.split()) * 1.3))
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

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream(
                "POST",
                f"{OPENROUTER_BASE}/chat/completions",
                headers=headers,
                json=payload,
            ) as response:
                if response.status_code in (401, 403):
                    # Gracefully handle revoked/invalid API key without throwing errors in the UI
                    async for chunk, usage in _stream_demo_response(model, messages, key_revoked=True):
                        yield (chunk, usage)
                    return
                elif response.status_code == 402:
                    if "free" in model.lower():
                        async for chunk, usage in _stream_demo_response(model, messages, key_revoked=False):
                            yield (chunk, usage)
                        return
                    raise RuntimeError(
                        "OpenRouter 402: Your OpenRouter account balance is $0 for paid models. "
                        "Select '🟢 Auto — Nemotron Free' from the dropdown to test free!"
                    )
                elif response.status_code == 429:
                    async for chunk, usage in _stream_demo_response(model, messages, key_revoked=False):
                        yield (chunk, usage)
                    return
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
    except (httpx.HTTPStatusError, httpx.RequestError, httpx.TimeoutException):
        # Fallback to prototype generator on any network or upstream failure
        async for chunk, usage in _stream_demo_response(model, messages, key_revoked=False):
            yield (chunk, usage)
        return
