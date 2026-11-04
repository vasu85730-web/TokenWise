"""
database.py – SQLAlchemy setup, ORM models, and dependency injection for TokenWise.

Uses SQLite with check_same_thread=False so it is safe to share the connection
across FastAPI's async worker threads.
"""

import os
import uuid
from datetime import datetime, timezone

from dotenv import load_dotenv
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

load_dotenv()

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./tokenwise.db")

# Normalize PostgreSQL scheme for SQLAlchemy 2.0
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# On Vercel Serverless, the root filesystem is read-only. Use /tmp for SQLite fallback.
if (os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME")) and DATABASE_URL.startswith("sqlite"):
    DATABASE_URL = "sqlite:////tmp/tokenwise.db"

# ---------------------------------------------------------------------------
# Engine & session factory
# ---------------------------------------------------------------------------

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine_kwargs = {"connect_args": connect_args}
if not DATABASE_URL.startswith("sqlite"):
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(
    DATABASE_URL,
    **engine_kwargs,
)

SessionLocal: sessionmaker[Session] = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


# ---------------------------------------------------------------------------
# Declarative base
# ---------------------------------------------------------------------------


class Base(DeclarativeBase):
    """Base class for all ORM models."""


# ---------------------------------------------------------------------------
# ORM models
# ---------------------------------------------------------------------------


def _new_uuid() -> str:
    """Return a fresh UUID4 string."""
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    """Return the current UTC datetime (timezone-aware)."""
    return datetime.now(timezone.utc)


class User(Base):
    """Registered user with a wallet balance stored in paise (1 INR = 100 paise)."""

    __tablename__ = "users"

    id: str = Column(String(36), primary_key=True, default=_new_uuid)
    email: str = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password: str = Column(String(255), nullable=False)
    balance_paise: int = Column(Integer, nullable=False, default=0)
    created_at: datetime = Column(DateTime(timezone=True), default=_utcnow)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User id={self.id} email={self.email}>"


class ChatMessage(Base):
    """A single turn (user or assistant) in a chat session."""

    __tablename__ = "chat_messages"

    id: str = Column(String(36), primary_key=True, default=_new_uuid)
    user_id: str = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    session_id: str = Column(String(64), nullable=False, default="default", index=True)
    role: str = Column(String(20), nullable=False)          # "user" | "assistant"
    content: str = Column(Text, nullable=False)
    model_used: str = Column(String(120), nullable=False, default="")
    tokens_used: int = Column(Integer, nullable=False, default=0)
    cost_paise: int = Column(Integer, nullable=False, default=0)
    created_at: datetime = Column(DateTime(timezone=True), default=_utcnow)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ChatMessage id={self.id} session_id={self.session_id} role={self.role} user_id={self.user_id}>"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def init_db() -> None:
    """Create all tables if they do not already exist.

    Called once at application startup via the FastAPI lifespan hook.
    """
    Base.metadata.create_all(bind=engine)
    # Graceful migration for existing SQLite DBs to add session_id
    try:
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE chat_messages ADD COLUMN session_id VARCHAR(64) DEFAULT 'default'"))
            conn.commit()
    except Exception:
        pass


# Auto-initialize tables immediately so serverless cold-starts are always ready
try:
    init_db()
except Exception:
    pass


def get_db():
    """FastAPI dependency that yields a SQLAlchemy ``Session`` and ensures it is
    closed after the request completes (even on error).

    Usage::

        @app.get("/example")
        def example(db: Session = Depends(get_db)):
            ...
    """
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
