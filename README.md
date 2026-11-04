# ⚡ TokenWise — LLM Aggregator

> **Pay per token, not per month.** Access GPT-4o, Claude 3.5, Gemini, and Llama from one unified interface using prepaid wallet credits.

---

## Getting Started

### Prerequisites
- Python 3.11+
- Node.js 18+
- An [OpenRouter](https://openrouter.ai) API key (free to sign up)

---

## 1. Backend Setup

```bash
cd llm-aggregator/backend

# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
copy .env.example .env
```

Edit `.env` and fill in your values:
```env
SECRET_KEY=any-long-random-string-here
OPENROUTER_API_KEY=sk-or-v1-your-openrouter-key
DATABASE_URL=sqlite:///./tokenwise.db
MARKUP_PERCENT=30
USD_TO_INR=84
```

```bash
# Start the backend
uvicorn main:app --reload --port 8000
```

✅ Backend runs at **http://localhost:8000**
📖 Swagger docs at **http://localhost:8000/docs**

---

## 2. Frontend Setup

```bash
cd llm-aggregator/frontend

npm install
npm run dev
```

✅ Frontend runs at **http://localhost:5173**

---

## How to Test

1. Open **http://localhost:5173**
2. Click **Register** → create an account
3. Click **💰 ₹0.00** in the header → **Top Up Wallet** → add ₹200
4. Select a model from the dropdown (or leave on ⚡ Auto)
5. Type a prompt and hit **Send**
6. Watch tokens stream in real-time and your balance deduct live

---

## Architecture

```
React (SSE) ←──────────────────── FastAPI
                                     │
                              ┌──────┴──────┐
                           SQLite        OpenRouter
                         (wallet,          (GPT-4o,
                          users,           Claude,
                          history)         Llama...)
```

### Request Flow
1. **Auth** — JWT verified on every request
2. **Wallet check** — balance must cover worst-case cost (402 if not)
3. **Prompt routing** — keyword classifier picks fast vs premium model
4. **Stream** — tokens piped from OpenRouter → FastAPI → React via SSE
5. **Deduction** — actual tokens × price × 1.30 markup deducted post-stream

---

## Pricing & Markup

| Model | OpenRouter Cost | Your Price (30% markup) |
|---|---|---|
| Llama 3.1 8B | \$0.06 / 1M tokens | \$0.078 / 1M |
| GPT-4o Mini | \$0.15 / 1M tokens | \$0.195 / 1M |
| GPT-4o | \$2.50 / 1M tokens | \$3.25 / 1M |
| Claude 3.5 Sonnet | \$3.00 / 1M tokens | \$3.90 / 1M |
| Gemini 1.5 Pro | \$1.25 / 1M tokens | \$1.625 / 1M |

Configured via `MARKUP_PERCENT` and `USD_TO_INR` in `.env`.

---

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Create account, returns JWT |
| POST | `/auth/login` | — | Login, returns JWT |
| GET | `/wallet/balance` | Bearer | Get balance in paise + INR |
| POST | `/wallet/topup` | Bearer | Add credits (simulated) |
| GET | `/models` | — | List models with pricing |
| POST | `/chat/stream` | Bearer | SSE chat stream |
| GET | `/chat/history` | Bearer | Last 50 messages |
| GET | `/health` | — | Liveness probe |

---

## Production Roadmap

- [ ] Replace SQLite with PostgreSQL (Supabase)
- [ ] Integrate Razorpay webhook for real payments
- [ ] Add per-user rate limiting
- [ ] Usage analytics dashboard
- [ ] Swap keyword router with embedding-based classifier
- [ ] Deploy backend on Railway/Render, frontend on Vercel

---

## Project Structure

```
llm-aggregator/
├── backend/
│   ├── main.py          # All routes + CORS + startup
│   ├── auth.py          # bcrypt + JWT
│   ├── database.py      # SQLAlchemy ORM models
│   ├── models.py        # Pydantic schemas
│   ├── router.py        # Prompt classifier
│   ├── wallet.py        # Cost engine + markup
│   ├── openrouter.py    # Async SSE streaming client
│   ├── requirements.txt
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── pages/        # Login, Register, Chat
    │   ├── components/   # ChatWindow, MessageBubble, WalletBadge, TopUpModal, ModelSelector
    │   ├── context/      # AuthContext (JWT + localStorage)
    │   └── api/          # Axios client with interceptor
    ├── package.json
    └── vite.config.js    # /api proxy → localhost:8000
```
