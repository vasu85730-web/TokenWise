"""
main.py – FastAPI application entry-point for TokenWise.

Defines all HTTP routes:

* ``POST /auth/register``   – create a new account and receive a JWT
* ``POST /auth/login``      – authenticate and receive a JWT
* ``GET  /wallet/balance``  – fetch the current user's wallet balance
* ``POST /wallet/topup``    – credit INR to the wallet (simulated)
* ``GET  /models``          – list all available LLMs with pricing
* ``GET  /chat/history``    – last 50 messages for the current user
* ``POST /chat/stream``     – stream an LLM response (SSE)
"""

from __future__ import annotations

import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator, List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import (
    ChatMessage,
    SessionLocal,
    User,
    get_db,
    init_db,
)
from models import (
    AnalyticsSummaryOut,
    ChatMessageOut,
    ChatRequest,
    ChatSessionOut,
    LoginRequest,
    ModelInfo,
    ModelsResponse,
    RegisterRequest,
    TokenResponse,
    TopUpRequest,
    WalletResponse,
)
from openrouter import stream_chat
from router import FAST_MODEL, PREMIUM_MODEL, classify_prompt, get_tier
from wallet import (
    MODEL_PRICING,
    calculate_actual_cost_paise,
    check_balance,
    estimate_max_cost_paise,
)

load_dotenv()

# ---------------------------------------------------------------------------
# Lifespan – initialise DB on startup
# ---------------------------------------------------------------------------


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create database tables on startup; nothing to clean up on shutdown."""
    init_db()
    yield


# ---------------------------------------------------------------------------
# App factory
# ---------------------------------------------------------------------------

app = FastAPI(
    title="TokenWise API",
    description="LLM aggregator with auto-routing, wallet billing, and SSE streaming.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS – allow all origins in production for Vercel preview / custom domains
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter()

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

SYSTEM_PROMPT: str = (
    "You are TokenWise Assistant, a helpful and knowledgeable AI. "
    "Provide clear, accurate, and concise responses. "
    "When writing code, always include comments and follow best practices."
)


def _build_messages(chat_history: List[dict], new_prompt: str) -> list:
    """Construct the full message list to send to the LLM.

    Args:
        chat_history: Prior turns as ``[{"role": ..., "content": ...}, ...]``.
        new_prompt:   The latest user message.

    Returns:
        A list starting with the system prompt, followed by history, then the
        new user message.
    """
    messages: list = [{"role": "system", "content": SYSTEM_PROMPT}]
    for turn in chat_history:
        role = turn.get("role", "user")
        content = turn.get("content", "")
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": new_prompt})
    return messages


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------


@api_router.post(
    "/auth/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Auth"],
    summary="Register a new user account",
)
def register(body: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Create a new user with a hashed password and return a JWT access token.

    Args:
        body: ``RegisterRequest`` containing *email* and *password*.
        db:   Injected database session.

    Raises:
        HTTPException(409): If *email* is already registered.
    """
    existing = db.query(User).filter(User.email == body.email).first()
    if existing:
        if verify_password(body.password, existing.hashed_password):
            token = create_access_token(
                data={"sub": existing.email},
                expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
            )
            return TokenResponse(access_token=token, token_type="bearer")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered with a different password.",
        )

    user = User(
        id=str(uuid.uuid4()),
        email=body.email,
        hashed_password=hash_password(body.password),
        balance_paise=1000,  # ₹10.00 starter credits for demo testing
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, token_type="bearer")


@api_router.post(
    "/auth/login",
    response_model=TokenResponse,
    tags=["Auth"],
    summary="Authenticate and receive a JWT",
)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Verify credentials and return a fresh JWT access token.

    Args:
        body: ``LoginRequest`` containing *email* and *password*.
        db:   Injected database session.

    Raises:
        HTTPException(401): If *email* is not found or *password* is wrong.
    """
    user: User | None = db.query(User).filter(User.email == body.email).first()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, token_type="bearer")


# ---------------------------------------------------------------------------
# Wallet routes
# ---------------------------------------------------------------------------


@api_router.get(
    "/wallet/balance",
    response_model=WalletResponse,
    tags=["Wallet"],
    summary="Get current wallet balance",
)
def get_balance(current_user: User = Depends(get_current_user)) -> WalletResponse:
    """Return the authenticated user's wallet balance.

    Args:
        current_user: Injected authenticated user.

    Returns:
        ``WalletResponse`` with ``balance_paise`` and computed ``balance_inr``.
    """
    return WalletResponse(balance_paise=current_user.balance_paise)


@api_router.post(
    "/wallet/topup",
    response_model=WalletResponse,
    tags=["Wallet"],
    summary="Top up wallet balance (simulated)",
)
def topup(
    body: TopUpRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WalletResponse:
    """Credit *amount_inr* × 100 paise to the user's wallet.

    This endpoint simulates a payment gateway; no real money is moved.

    Args:
        body:         ``TopUpRequest`` with ``amount_inr`` (integer, ≥ 1).
        current_user: Injected authenticated user.
        db:           Injected database session.

    Returns:
        Updated ``WalletResponse``.
    """
    db_user: User = db.query(User).filter(User.id == current_user.id).first()
    db_user.balance_paise = int(db_user.balance_paise) + (body.amount_inr * 100)
    db.commit()
    db.refresh(db_user)
    return WalletResponse(balance_paise=db_user.balance_paise)


# ---------------------------------------------------------------------------
# Models catalogue route
# ---------------------------------------------------------------------------

_MODEL_CATALOGUE: List[ModelInfo] = [
    ModelInfo(
        model_id="nvidia/nemotron-3.5-lightning:free",
        display_name="Nemotron 3.5 (Free Live)",
        tier="fast",
        price_per_1m_tokens_usd=0.0,
    ),
    ModelInfo(
        model_id="meta-llama/llama-3.1-8b-instruct",
        display_name="Llama 3.1 8B (Fast)",
        tier="fast",
        price_per_1m_tokens_usd=MODEL_PRICING["meta-llama/llama-3.1-8b-instruct"],
    ),
    ModelInfo(
        model_id="openai/gpt-4o-mini",
        display_name="GPT-4o Mini (Standard)",
        tier="standard",
        price_per_1m_tokens_usd=MODEL_PRICING["openai/gpt-4o-mini"],
    ),
    ModelInfo(
        model_id="openai/gpt-4o",
        display_name="GPT-4o (Advanced)",
        tier="premium",
        price_per_1m_tokens_usd=MODEL_PRICING["openai/gpt-4o"],
    ),
    ModelInfo(
        model_id="anthropic/claude-3.5-sonnet",
        display_name="Claude 3.5 Sonnet (Premium)",
        tier="premium",
        price_per_1m_tokens_usd=MODEL_PRICING["anthropic/claude-3.5-sonnet"],
    ),
    ModelInfo(
        model_id="google/gemini-pro-1.5",
        display_name="Gemini Pro 1.5 (Google)",
        tier="premium",
        price_per_1m_tokens_usd=MODEL_PRICING["google/gemini-pro-1.5"],
    ),
    ModelInfo(
        model_id="anthropic/claude-3-haiku",
        display_name="Claude 3 Haiku (Fast)",
        tier="fast",
        price_per_1m_tokens_usd=MODEL_PRICING["anthropic/claude-3-haiku"],
    ),
]


@api_router.get(
    "/models",
    response_model=ModelsResponse,
    tags=["Models"],
    summary="List available LLMs with pricing",
)
def list_models() -> ModelsResponse:
    """Return the full catalogue of LLMs available on TokenWise.

    No authentication required – the catalogue is public.
    """
    return ModelsResponse(models=_MODEL_CATALOGUE)


# ---------------------------------------------------------------------------
# Chat history route
# ---------------------------------------------------------------------------


def _to_iso(dt) -> str:
    """Safely convert a datetime or string to ISO-8601 string."""
    if not dt:
        return ""
    if hasattr(dt, "isoformat"):
        return dt.isoformat()
    return str(dt)


@api_router.get(
    "/chat/history",
    response_model=List[ChatMessageOut],
    tags=["Chat"],
    summary="Retrieve chat messages for the current user or session",
)
def chat_history(
    session_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ChatMessageOut]:
    """Return chat turns for the authenticated user, optionally scoped to a session_id."""
    query = db.query(ChatMessage).filter(ChatMessage.user_id == current_user.id)
    if session_id:
        query = query.filter(ChatMessage.session_id == session_id)
    rows = query.order_by(ChatMessage.created_at.desc()).limit(150).all()
    rows = list(reversed(rows))
    return [
        ChatMessageOut(
            id=row.id,
            session_id=getattr(row, "session_id", "default") or "default",
            role=row.role,
            content=row.content,
            model_used=row.model_used,
            tokens_used=row.tokens_used,
            cost_paise=row.cost_paise,
            created_at=_to_iso(row.created_at),
        )
        for row in rows
    ]


@api_router.get(
    "/chat/sessions",
    response_model=List[ChatSessionOut],
    tags=["Chat"],
    summary="List all distinct conversation threads for the user",
)
def list_chat_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ChatSessionOut]:
    """Return distinct chat sessions with auto-generated title and stats."""
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    sessions_map: dict[str, dict] = {}
    for m in messages:
        sid = getattr(m, "session_id", "default") or "default"
        if sid not in sessions_map:
            sessions_map[sid] = {
                "session_id": sid,
                "title": "",
                "created_at": _to_iso(m.created_at),
                "message_count": 0,
                "last_model": m.model_used or "auto",
                "last_updated": _to_iso(m.created_at),
            }
        sessions_map[sid]["message_count"] += 1
        if m.model_used:
            sessions_map[sid]["last_model"] = m.model_used
        if not sessions_map[sid]["title"] and m.role == "user":
            preview = m.content.strip().split("\n")[0]
            sessions_map[sid]["title"] = preview[:45] + ("..." if len(preview) > 45 else "")
        if m.created_at:
            sessions_map[sid]["last_updated"] = _to_iso(m.created_at)

    sorted_sessions = sorted(
        sessions_map.values(),
        key=lambda s: s.get("last_updated") or "",
        reverse=True,
    )
    return [
        ChatSessionOut(
            session_id=s["session_id"],
            title=s["title"] or f"Chat {s['session_id'][:8]}",
            created_at=s["created_at"],
            message_count=s["message_count"],
            last_model=s["last_model"],
        )
        for s in sorted_sessions
    ]


@api_router.delete(
    "/chat/history",
    tags=["Chat"],
    summary="Clear all chat history or a specific session for the authenticated user",
)
def clear_chat_history(
    session_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete stored messages for the current user or a specific session."""
    query = db.query(ChatMessage).filter(ChatMessage.user_id == current_user.id)
    if session_id:
        query = query.filter(ChatMessage.session_id == session_id)
        query.delete()
        db.commit()
        return {"status": "ok", "message": f"Session '{session_id}' cleared successfully."}
    query.delete()
    db.commit()
    return {"status": "ok", "message": "All chat history cleared successfully."}


@api_router.get(
    "/analytics/usage",
    response_model=AnalyticsSummaryOut,
    tags=["Analytics"],
    summary="Get aggregated usage, cost, and savings comparison",
)
def get_usage_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsSummaryOut:
    """Calculate total token consumption, money spent, and savings vs $20/mo subscription."""
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.desc())
        .all()
    )

    total_tokens = 0
    total_cost_paise = 0
    total_queries = 0
    free_tier_queries = 0
    model_stats: dict[str, dict] = {}
    recent_activity: list[dict] = []

    for m in messages:
        if m.role == "assistant":
            total_tokens += m.tokens_used
            total_cost_paise += m.cost_paise
            model = m.model_used or "auto"
            if "free" in model.lower() or m.cost_paise == 0:
                free_tier_queries += 1

            if model not in model_stats:
                model_stats[model] = {
                    "model": model,
                    "count": 0,
                    "tokens": 0,
                    "cost_paise": 0,
                    "cost_inr": 0.0,
                }
            model_stats[model]["count"] += 1
            model_stats[model]["tokens"] += m.tokens_used
            model_stats[model]["cost_paise"] += m.cost_paise
            model_stats[model]["cost_inr"] = round(model_stats[model]["cost_paise"] / 100.0, 2)
        elif m.role == "user":
            total_queries += 1

    for m in messages[:25]:
        if m.role == "assistant":
            recent_activity.append({
                "id": m.id,
                "model": m.model_used or "auto",
                "tokens": m.tokens_used,
                "cost_inr": round(m.cost_paise / 100.0, 2),
                "created_at": _to_iso(m.created_at),
            })

    total_cost_inr = round(total_cost_paise / 100.0, 2)
    subscription_cost = 1680.0
    savings = round(max(0.0, subscription_cost - total_cost_inr), 2)

    return AnalyticsSummaryOut(
        total_tokens=total_tokens,
        total_cost_paise=total_cost_paise,
        total_cost_inr=total_cost_inr,
        total_queries=total_queries,
        savings_inr=savings,
        subscription_cost_inr=subscription_cost,
        free_tier_queries=free_tier_queries,
        model_breakdown=list(model_stats.values()),
        recent_activity=recent_activity,
    )


# ---------------------------------------------------------------------------
# Streaming chat route
# ---------------------------------------------------------------------------


@api_router.post(
    "/chat/stream",
    tags=["Chat"],
    summary="Stream an LLM response (SSE)",
    response_description="Server-Sent Events stream",
)
async def chat_stream(
    body: ChatRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    """Auto-route the prompt, check wallet balance, then stream the LLM reply.

    The response is a Server-Sent Events (SSE) stream.  Clients should handle
    three event types:

    * ``model_info`` – emitted first; contains the selected model and tier.
    * ``token``      – one per streamed text chunk from the LLM.
    * ``done``       – final event with usage stats, cost, and new balance.

    Args:
        body:         ``ChatRequest`` with prompt, optional model, and history.
        current_user: Injected authenticated user.

    Raises:
        HTTPException(402): If the user's balance is insufficient.
        HTTPException(503): If the OpenRouter API call fails.
    """
    # ------------------------------------------------------------------
    # 1. Classify / select model
    # ------------------------------------------------------------------
    model_id: str = classify_prompt(body.prompt, body.model)
    tier: str = get_tier(model_id)

    # ------------------------------------------------------------------
    # 2. Pre-flight balance check
    # Free tier models (like Nemotron 3.5 Free) require zero balance.
    # ------------------------------------------------------------------
    is_free_model: bool = (
        "free" in model_id.lower()
        or MODEL_PRICING.get(model_id, 1.0) == 0.0
    )

    if not is_free_model:
        estimated_prompt_tokens: int = int(len(body.prompt.split()) * 1.3)
        estimated_cost: int = estimate_max_cost_paise(model_id, estimated_prompt_tokens)

        if not check_balance(current_user, estimated_cost):
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=(
                    f"Insufficient balance for paid model {model_id}. "
                    f"Select '🟢 Auto — Nemotron Free' or 'Nemotron 3.5 Lightning (Free)' to chat with ₹0 balance, or top up your wallet."
                ),
            )
    else:
        estimated_cost = 0

    # ------------------------------------------------------------------
    # 3. Build message context
    # ------------------------------------------------------------------
    messages = _build_messages(body.chat_history, body.prompt)
    custom_header_key: str = request.headers.get("x-openrouter-key", "").strip()
    api_key: str = custom_header_key or os.getenv("OPENROUTER_API_KEY", "")
    user_id: str = current_user.id
    user_prompt: str = body.prompt
    session_id: str = body.session_id or "default"

    # ------------------------------------------------------------------
    # 4. Define the async SSE generator
    # NOTE: We deliberately do NOT reuse the request's DB session here.
    # The Depends(get_db) session is closed when the route function returns
    # (before the generator is exhausted).  All post-stream DB writes use a
    # fresh SessionLocal() opened inside the generator.
    # ------------------------------------------------------------------

    async def _event_generator() -> AsyncGenerator[str, None]:
        """Yield SSE-formatted strings for the client."""
        full_response: list[str] = []
        usage_info: dict | None = None

        # ---- model info event ----------------------------------------
        yield f"data: {json.dumps({'type': 'model_info', 'model': model_id, 'tier': tier, 'session_id': session_id})}\n\n"

        # ---- stream tokens -------------------------------------------
        try:
            async for chunk_text, usage in stream_chat(model_id, messages, api_key):
                if usage is not None:
                    usage_info = usage
                else:
                    full_response.append(chunk_text)
                    yield f"data: {json.dumps({'type': 'token', 'content': chunk_text})}\n\n"
        except Exception as exc:  # noqa: BLE001
            error_payload = json.dumps({"type": "error", "detail": str(exc)})
            yield f"data: {error_payload}\n\n"
            yield "data: [DONE]\n\n"
            return

        # ---- post-stream: deduct wallet & persist to DB --------------
        prompt_tokens: int = usage_info.get("prompt_tokens", estimated_prompt_tokens) if usage_info else estimated_prompt_tokens
        completion_tokens: int = usage_info.get("completion_tokens", 0) if usage_info else 0
        actual_cost: int = 0 if is_free_model else calculate_actual_cost_paise(model_id, prompt_tokens, completion_tokens)
        total_tokens: int = prompt_tokens + completion_tokens
        assistant_content: str = "".join(full_response)

        db: Session = SessionLocal()
        new_balance: int = 0
        try:
            db_user: User = db.query(User).filter(User.id == user_id).first()
            if db_user:
                db_user.balance_paise = max(0, int(db_user.balance_paise) - actual_cost)
                new_balance = int(db_user.balance_paise)

                # Persist user turn
                db.add(
                    ChatMessage(
                        id=str(uuid.uuid4()),
                        user_id=user_id,
                        session_id=session_id,
                        role="user",
                        content=user_prompt,
                        model_used=model_id,
                        tokens_used=prompt_tokens,
                        cost_paise=0,  # cost attributed to assistant turn
                    )
                )

                # Persist assistant turn
                db.add(
                    ChatMessage(
                        id=str(uuid.uuid4()),
                        user_id=user_id,
                        session_id=session_id,
                        role="assistant",
                        content=assistant_content,
                        model_used=model_id,
                        tokens_used=total_tokens,
                        cost_paise=actual_cost,
                    )
                )
                db.commit()
        except Exception:  # noqa: BLE001
            db.rollback()
        finally:
            db.close()

        # ---- done event ----------------------------------------------
        done_payload = {
            "type": "done",
            "usage": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": total_tokens,
            },
            "cost_paise": actual_cost,
            "new_balance_paise": new_balance,
        }
        yield f"data: {json.dumps(done_payload)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        _event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------


@api_router.get("/health", tags=["System"], summary="Health check")
def health() -> dict:
    """Return a simple liveness probe response."""
    return {"status": "ok", "service": "tokenwise-api"}


# Include routes under both / and /api for seamless local and Vercel routing
app.include_router(api_router)
app.include_router(api_router, prefix="/api")
