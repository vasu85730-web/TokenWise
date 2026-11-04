# ⚡ TokenWise — LLM Aggregator

> **Pay per token, not per month.** Access GPT-4o, Claude 3.5, Gemini, and Nemotron from one unified interface using prepaid wallet credits.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel%20Deployed-brightgreen?style=for-the-badge&logo=vercel)](https://frontend-taupe-sigma-50.vercel.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## 🚀 Live Working Prototype

Try the live application without setting up anything locally:

👉 **[https://frontend-taupe-sigma-50.vercel.app/](https://frontend-taupe-sigma-50.vercel.app/)**

### Quick Demo Walkthrough:
1. Open the [Live Prototype](https://frontend-taupe-sigma-50.vercel.app/).
2. Click **Create account** or **Sign In** (new accounts come with **₹10.00 / 1000 paise free welcome credits**).
3. Enter the chat workspace.
4. Select **🟢 Auto — Nemotron Free** or **Nemotron 3.5 Lightning (Free)** from the model selector.
5. Send any message to experience real-time token streaming, live per-message cost deduction, and persistent per-account chat history in the side drawer.
6. Click **Top Up** in the wallet bar whenever you want to simulate adding credits (₹50, ₹100, ₹200).

---

## ✨ Features

- **Multi-Model Access**: Toggle between free live models (NVIDIA Nemotron 3.5) and commercial models (GPT-4o, Claude 3.5 Sonnet, Llama 3.1).
- **Sub-paise Metering**: Track tokens in real-time with automatic cost conversion based on standard token pricing + configurable markup.
- **Per-Account Chat History**: Full drawer history tracking every prompt, response, model used, tokens consumed, and timestamp.
- **Smart Free-Tier Routing**: Automatic routing selects the fastest free models without requiring an upfront paid balance.
- **Editorial Design System**: Custom typography (Geist, Instrument Serif) and warm color tokens designed for readable long-form conversations.

---

## 🛠 Local Development Setup (Optional)

If you prefer to clone and run the application locally on your machine:

### Prerequisites
- Python 3.11+
- Node.js 18+
- An [OpenRouter](https://openrouter.ai) API key

---

### 1. Backend Setup

```bash
cd backend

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
# Start the backend server
uvicorn main:app --reload --port 8000
```

- Local API runs at `http://localhost:8000`
- Swagger docs at `http://localhost:8000/docs`

---

### 2. Frontend Setup

```bash
cd frontend

npm install
npm run dev
```

- Local dev frontend runs at `http://localhost:5173`

---

## 🏗 Architecture

```
React (SSE Stream) ←────────────────── FastAPI (Serverless / Uvicorn)
                                            │
                               ┌────────────┴────────────┐
                         SQLite / DB                   OpenRouter
                   (Users, Wallet, History)     (Nemotron, GPT-4o, Claude)
```

### Request Flow
1. **Auth** — JWT verified on each request with localStorage cold-start resilience for demo environments.
2. **Pre-flight Wallet Check** — Verifies account balance before initiating the LLM stream.
3. **Prompt Routing** — Smart classifier routes queries to optimal models (defaults to live free tier).
4. **SSE Streaming** — Tokens stream back via Server-Sent Events with instantaneous UI rendering.
5. **Deduction & History** — Actual tokens and cost recorded to account ledger and history database upon stream completion.

---

## 💰 Pricing & Model Matrix

| Model | OpenRouter Cost | TokenWise Price (30% markup) | Tier |
|---|---|---|---|
| **Nemotron 3.5 Lightning** | **Free ($0.00)** | **₹0.00 (Free)** | 🟢 Live Free |
| **Nemotron 3.5 Super VL** | **Free ($0.00)** | **₹0.00 (Free)** | 🟢 Live Free |
| Llama 3.1 8B | \$0.06 / 1M tokens | \$0.078 / 1M | Standard |
| GPT-4o Mini | \$0.15 / 1M tokens | \$0.195 / 1M | Standard |
| GPT-4o | \$2.50 / 1M tokens | \$3.25 / 1M | Premium |
| Claude 3.5 Sonnet | \$3.00 / 1M tokens | \$3.90 / 1M | Premium |
| Gemini 1.5 Pro | \$1.25 / 1M tokens | \$1.625 / 1M | Premium |

---

## 📡 API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | — | Create an account with 1000 paise welcome bonus |
| `POST` | `/auth/login` | — | Authenticate and return JWT token |
| `GET` | `/wallet/balance` | Bearer | Get current wallet balance in paise + INR |
| `POST` | `/wallet/topup` | Bearer | Add simulated wallet credits |
| `GET` | `/models` | — | List available models & pricing metadata |
| `POST` | `/chat/stream` | Bearer | Server-Sent Events (SSE) chat stream |
| `GET` | `/chat/history` | Bearer | Fetch account chat history |
| `DELETE` | `/chat/history` | Bearer | Clear history for authenticated user |
| `GET` | `/health` | — | Service health probe |

---

## 📂 Project Structure

```
llm-aggregator/
├── backend/
│   ├── main.py          # FastAPI application & API endpoints
│   ├── auth.py          # JWT authentication & password hashing
│   ├── database.py      # SQLAlchemy DB schema & connection management
│   ├── models.py        # Pydantic request & response models
│   ├── router.py        # Intelligent prompt router
│   ├── wallet.py        # Token metering, pricing, & balance logic
│   ├── openrouter.py    # OpenRouter SSE streaming client
│   ├── requirements.txt
│   └── .env.example
│
└── frontend/
    ├── api/             # Vercel serverless Python backend functions
    ├── src/
    │   ├── pages/       # Landing, Login, Register, Chat
    │   ├── components/  # ChatWindow, MessageBubble, HistoryDrawer, TopUpModal, ModelSelector
    │   ├── context/     # AuthContext (JWT & per-account state)
    │   └── api/         # Axios client with interceptor
    ├── package.json
    └── vite.config.js
```
