"""
models.py – Pydantic request / response schemas for TokenWise.

All schemas use Pydantic v2 syntax (model_config, computed_field, etc.).
"""

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field


# ---------------------------------------------------------------------------
# Auth schemas
# ---------------------------------------------------------------------------


class RegisterRequest(BaseModel):
    """Payload for ``POST /auth/register``."""

    email: EmailStr = Field(..., description="User's email address (must be unique).")
    password: str = Field(..., min_length=8, description="Plain-text password (≥ 8 chars).")


class LoginRequest(BaseModel):
    """Payload for ``POST /auth/login``."""

    email: EmailStr = Field(..., description="Registered email address.")
    password: str = Field(..., description="Plain-text password.")


class TokenResponse(BaseModel):
    """Returned by both ``/auth/register`` and ``/auth/login``."""

    access_token: str = Field(..., description="Signed JWT bearer token.")
    token_type: str = Field(default="bearer", description="Always 'bearer'.")


# ---------------------------------------------------------------------------
# Wallet schemas
# ---------------------------------------------------------------------------


class TopUpRequest(BaseModel):
    """Payload for ``POST /wallet/topup``."""

    amount_inr: int = Field(..., ge=1, description="Amount to credit in whole INR (minimum ₹1).")


class WalletResponse(BaseModel):
    """Balance information returned by ``GET /wallet/balance`` and ``POST /wallet/topup``."""

    balance_paise: int = Field(..., description="Raw balance in paise.")

    @computed_field  # type: ignore[misc]
    @property
    def balance_inr(self) -> float:
        """Human-readable balance in INR (balance_paise / 100)."""
        return round(self.balance_paise / 100, 2)


# ---------------------------------------------------------------------------
# Chat schemas
# ---------------------------------------------------------------------------


class ChatRequest(BaseModel):
    """Payload for ``POST /chat/stream``."""

    prompt: str = Field(..., min_length=1, description="The new user message / question.")
    session_id: Optional[str] = Field(
        default="default",
        description="Conversation thread identifier.",
    )
    model: Optional[str] = Field(
        default=None,
        description="Explicit model override (e.g. 'openai/gpt-4o').  "
                    "When provided, auto-routing is skipped.",
    )
    chat_history: List[dict] = Field(
        default_factory=list,
        description="Previous turns as a list of {'role': ..., 'content': ...} dicts.",
    )


# ---------------------------------------------------------------------------
# Model catalogue schemas
# ---------------------------------------------------------------------------


class ModelInfo(BaseModel):
    """Metadata for a single LLM available on TokenWise."""

    model_config = ConfigDict(protected_namespaces=())

    model_id: str = Field(..., description="OpenRouter model identifier.")
    display_name: str = Field(..., description="Human-friendly name shown in the UI.")
    tier: str = Field(..., description="Routing tier: 'fast' or 'premium'.")
    price_per_1m_tokens_usd: float = Field(
        ..., description="Blended (input+output averaged) price in USD per 1 million tokens."
    )


class ModelsResponse(BaseModel):
    """Returned by ``GET /models``."""

    models: List[ModelInfo]


# ---------------------------------------------------------------------------
# Chat history & session schemas
# ---------------------------------------------------------------------------


class ChatMessageOut(BaseModel):
    """A single stored chat turn returned by ``GET /chat/history``."""

    id: str
    session_id: str = "default"
    role: str
    content: str
    model_used: str
    tokens_used: int
    cost_paise: int
    created_at: str  # ISO-8601 string for JSON serialisation simplicity

    model_config = ConfigDict(from_attributes=True, protected_namespaces=())


class ChatSessionOut(BaseModel):
    """Metadata for a conversation thread returned by ``GET /chat/sessions``."""

    session_id: str
    title: str
    created_at: str
    message_count: int
    last_model: str


# ---------------------------------------------------------------------------
# Analytics & Savings schemas
# ---------------------------------------------------------------------------


class AnalyticsSummaryOut(BaseModel):
    """Aggregated usage and financial savings returned by ``GET /analytics/usage``."""

    total_tokens: int
    total_cost_paise: int
    total_cost_inr: float
    total_queries: int
    savings_inr: float
    subscription_cost_inr: float = 1680.0
    free_tier_queries: int = 0
    model_breakdown: List[dict]
    recent_activity: List[dict]
