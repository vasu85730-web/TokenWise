"""
router.py – Keyword-based prompt classifier that maps a user's message to an
appropriate LLM tier / model on OpenRouter.

The classifier is intentionally simple (O(n) keyword scan) and prioritises
determinism over ML-based intent detection so it runs with zero latency and
no additional API calls.
"""

from __future__ import annotations

# ---------------------------------------------------------------------------
# Model constants
# ---------------------------------------------------------------------------

FAST_MODEL: str = "nvidia/nemotron-3.5-lightning:free"
PREMIUM_MODEL: str = "nvidia/nemotron-3.5-super-vl:free"   # free tier for "premium" prompts
DEFAULT_MODEL: str = "nvidia/nemotron-3.5-lightning:free"

# ---------------------------------------------------------------------------
# Keyword lists (all lowercase for case-insensitive matching)
# ---------------------------------------------------------------------------

_FAST_KEYWORDS: tuple[str, ...] = (
    "fix grammar",
    "correct this",
    "summarize",
    "what is",
    "explain briefly",
    "translate",
    "define",
    "hello",
    "hi ",
    "spell check",
    "proofread",
    "reword",
)

_PREMIUM_KEYWORDS: tuple[str, ...] = (
    "write code",
    "debug",
    "fix bug",
    "implement",
    "architecture",
    "system design",
    "algorithm",
    "analyze",
    "complex",
    "reasoning",
    "create a",
    "build a",
    "design a",
    "refactor",
    "optimize code",
    "function that",
    "class that",
    "write a program",
)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def classify_prompt(prompt: str, model: str | None = None) -> str:
    """Return the OpenRouter model ID best suited to *prompt*.

    If the caller already specified an explicit *model* override that value is
    returned unchanged – the classifier is bypassed entirely.

    Classification logic (evaluated in order):

    1. Premium keywords → :data:`PREMIUM_MODEL`
    2. Fast keywords    → :data:`FAST_MODEL`
    3. Fallback         → :data:`DEFAULT_MODEL`

    Args:
        prompt: The raw user message.
        model:  Optional caller-supplied model override.

    Returns:
        An OpenRouter model identifier string.
    """
    if model:
        return model

    lowered: str = prompt.lower()

    # Premium check first so that e.g. "debug this to fix grammar" → premium
    for kw in _PREMIUM_KEYWORDS:
        if kw in lowered:
            return PREMIUM_MODEL

    for kw in _FAST_KEYWORDS:
        if kw in lowered:
            return FAST_MODEL

    return DEFAULT_MODEL


def get_tier(model_id: str) -> str:
    """Return the display tier string for *model_id*.

    Args:
        model_id: An OpenRouter model identifier.

    Returns:
        ``"fast"``, ``"premium"``, or ``"standard"`` for any unrecognised model.
    """
    if model_id == FAST_MODEL:
        return "fast"
    if model_id == PREMIUM_MODEL:
        return "premium"
    return "standard"
