# 🤖 BotForage — AI Chatbot SaaS Platform

> Build, train, and deploy intelligent AI chatbots powered by your own private knowledge base — in minutes.

![BotForage Banner](https://img.shields.io/badge/BotForage-AI%20Chatbot%20Platform-6366f1?style=for-the-badge&logo=robot&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-7.0-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Qdrant](https://img.shields.io/badge/Qdrant-Vector%20DB-DC143C?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

---

## 📖 What is BotForage?

**BotForage** is a full-stack, multi-tenant SaaS platform that lets you create custom AI chatbots trained on your own private documents. Instead of relying on a generic AI that knows nothing about your business, BotForage lets you upload your PDFs, Word documents, and web pages — and instantly creates a smart assistant that answers questions using only your content.

Whether you're building a customer support bot, an internal knowledge assistant, a product FAQ agent, or a research tool — BotForage handles the hard parts: document parsing, vector embedding, semantic search, and LLM orchestration. You just upload your files and start chatting.

---

## 🌟 Why BotForage?

Most AI chatbots give generic answers because they don't know anything about your specific domain. BotForage solves this using **Retrieval-Augmented Generation (RAG)** — a technique that:

1. **Ingests** your documents (PDFs, DOCX, TXT, URLs)
2. **Chunks and embeds** the content into high-dimensional vectors using `sentence-transformers`
3. **Stores** those vectors in a Qdrant vector database
4. When a user asks a question, **semantically searches** for the most relevant chunks
5. **Injects** that context into the LLM prompt so the AI answers based on YOUR data

The result? A chatbot that actually knows your business, gives accurate answers with source citations, and never hallucinates about things outside your documents.

---

## ✨ Features

### 🔐 Authentication & Multi-Tenancy
- Secure user registration and login with **JWT tokens**
- Password hashing with **bcrypt**
- Each user has their own isolated workspace — bots, documents, and conversations are private
- Protected routes on both frontend and backend

### 🤖 Chatbot Management
- Create unlimited custom chatbots with names, descriptions, and system prompts
- Configure each bot independently with its own LLM provider
- Update, enable/disable, or delete bots at any time
- Shareable public embed links with optional password protection

### 📚 Knowledge Base Ingestion
- **PDF files** — parsed with PyMuPDF, supports multi-page documents
- **DOCX files** — parsed with python-docx
- **Plain text files** — direct ingestion
- **Web URLs** — scraped with BeautifulSoup, cleans HTML automatically
- Intelligent **recursive text chunking** (512 tokens, 50-token overlap)
- Background processing with real-time **status tracking** (pending → processing → ready → error)
- Delete individual data sources with automatic vector cleanup from Qdrant

### 🧠 RAG Chat Engine
- **Semantic search** using cosine similarity in Qdrant (top-5 most relevant chunks)
- Automatic **context window management** — injects only the most relevant content
- Full **conversation history** stored in MongoDB
- Source citations in every AI response — users know exactly which document was used

### ⚡ Multi-LLM Support
- **OpenAI** (GPT-4o, GPT-3.5-turbo, etc.)
- **Groq** (Llama-3, Mixtral — ultra-fast inference)
- **Ollama** (local models — fully private, no API costs)
- Per-bot LLM configuration: provider, model, API key, and temperature

### 📡 Real-Time Streaming
- **Server-Sent Events (SSE)** for streaming chat responses token by token
- Typing cursor animation in the UI for a ChatGPT-like experience
- Non-blocking async architecture throughout the backend

### 🌐 Bot Deployment & Embedding
- One-click **JavaScript embed snippet** for any website
- Public chat endpoint (no authentication required)
- Optional **password protection** for public bots
- CORS whitelist per bot (restrict to allowed domains)

### 🎨 Premium UI / UX
- Stunning **dark glassmorphism** design system
- Animated landing page with gradient headlines and product mockup
- Responsive design — works on desktop and mobile
- Smooth **page transitions** with Framer Motion
- Real-time toast notifications
- Drag-and-drop file upload with progress indicators

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Zustand, Framer Motion |
| **Backend** | Python 3.11+, FastAPI (async), Uvicorn |
| **Authentication** | JWT (python-jose), bcrypt password hashing |
| **Database** | MongoDB 7.0 (Motor async driver) |
| **Vector Database** | Qdrant (Cloud or in-memory) |
| **Embeddings** | sentence-transformers `all-MiniLM-L6-v2` (384-dim) |
| **LLM Providers** | OpenAI, Groq, Ollama |
| **Streaming** | Server-Sent Events (SSE) via FastAPI StreamingResponse |
| **File Parsing** | PyMuPDF, python-docx, BeautifulSoup4 |
| **Text Splitting** | LangChain text splitters (recursive character splitting) |
| **Production** | Docker, Docker Compose, Nginx reverse proxy |

---

## 📁 Project Structure

```
botforage/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── auth.py          # Register, login, /me
│   │   │       ├── bots.py          # Chatbot CRUD + embed script
│   │   │       ├── datasources.py   # File upload, URL ingestion
│   │   │       ├── chat.py          # Chat + SSE streaming
│   │   │       └── public.py        # Public embed endpoint
│   │   ├── core/
│   │   │   ├── config.py            # Pydantic settings (env vars)
│   │   │   ├── database.py          # MongoDB Motor client
│   │   │   ├── qdrant.py            # Qdrant vector DB client
│   │   │   ├── embeddings.py        # sentence-transformers loader
│   │   │   └── security.py          # JWT + bcrypt utilities
│   │   ├── models/
│   │   │   ├── user.py              # User schemas
│   │   │   ├── chatbot.py           # Bot + LLM config schemas
│   │   │   ├── datasource.py        # Data source schemas
│   │   │   └── conversation.py      # Chat message schemas
│   │   ├── services/
│   │   │   ├── ingestion.py         # Document parsing + chunking + embedding
│   │   │   ├── rag.py               # Semantic search + context builder
│   │   │   └── llm_router.py        # OpenAI / Groq / Ollama router
│   │   └── main.py                  # FastAPI app entry point
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/index.js             # Axios client + SSE stream helper
│   │   ├── components/
│   │   │   ├── layout/DashboardLayout.jsx
│   │   │   ├── chat/CreateBotModal.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx      # Public marketing page
│   │   │   ├── auth/LoginPage.jsx
│   │   │   ├── auth/RegisterPage.jsx
│   │   │   └── dashboard/
│   │   │       ├── DashboardHome.jsx
│   │   │       ├── BotsListPage.jsx
│   │   │       └── BotDetailPage.jsx  # Chat, sources, embed, settings
│   │   ├── store/authStore.js        # Zustand auth state
│   │   └── index.css                # Global glassmorphism design tokens
│   ├── package.json
│   └── vite.config.js
├── nginx/nginx.conf                  # Production reverse proxy
├── docker-compose.yml                # Development (MongoDB)
├── docker-compose.prod.yml           # Production stack
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.11+**
- **Node.js 18+** and npm
- **MongoDB** (local or Atlas)
- **Qdrant** (local Docker, Qdrant Cloud, or in-memory for dev)

### 1. Clone the Repository

```bash
git clone https://github.com/Munishwarreddy/Ragsaas.git
cd Ragsaas
```

### 2. Backend Setup

```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\activate       # Windows
# source .venv/bin/activate    # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your MongoDB URI, API keys, etc.
```

**Minimum `.env` configuration for local dev:**
```env
MONGO_URI=mongodb://localhost:27017/rag_saas
QDRANT_URL=:memory:            # Uses in-memory Qdrant (no setup needed)
JWT_SECRET_KEY=your-secret-key-min-32-chars
```

```bash
# Start the backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

API docs available at: **http://localhost:8000/docs**

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Frontend available at: **http://localhost:3000**

### 4. Production with Docker

```bash
# Start MongoDB + Mongo Express
docker compose up -d

# Build and run full production stack
docker compose -f docker-compose.prod.yml up -d
```

---

## 🔑 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/rag_saas` |
| `MONGO_DB_NAME` | Database name | `rag_saas` |
| `QDRANT_URL` | Qdrant server URL or `:memory:` | `:memory:` |
| `QDRANT_API_KEY` | Qdrant Cloud API key | *(empty for local)* |
| `JWT_SECRET_KEY` | JWT signing secret (min 32 chars) | *(required)* |
| `EMBEDDING_MODEL` | HuggingFace model name | `all-MiniLM-L6-v2` |
| `OPENAI_API_KEY` | OpenAI API key | *(optional)* |
| `GROQ_API_KEY` | Groq API key | *(optional)* |
| `OLLAMA_BASE_URL` | Ollama local server URL | `http://localhost:11434` |
| `ALLOWED_ORIGINS` | CORS allowed origins (comma-separated) | `http://localhost:3000` |

---

## 📡 API Reference

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `POST` | `/api/v1/auth/register` | ❌ | Register new user |
| `POST` | `/api/v1/auth/login` | ❌ | Login, get JWT token |
| `GET` | `/api/v1/auth/me` | ✅ | Get current user profile |
| `POST` | `/api/v1/bots` | ✅ | Create a new chatbot |
| `GET` | `/api/v1/bots` | ✅ | List all your bots |
| `GET` | `/api/v1/bots/{id}` | ✅ | Get bot details |
| `PUT` | `/api/v1/bots/{id}` | ✅ | Update bot config |
| `DELETE` | `/api/v1/bots/{id}` | ✅ | Delete bot + vectors |
| `POST` | `/api/v1/bots/{id}/datasources` | ✅ | Upload file (PDF/DOCX/TXT) |
| `POST` | `/api/v1/bots/{id}/datasources/url` | ✅ | Ingest a URL |
| `GET` | `/api/v1/bots/{id}/datasources` | ✅ | List data sources |
| `DELETE` | `/api/v1/bots/{id}/datasources/{ds_id}` | ✅ | Delete data source |
| `POST` | `/api/v1/bots/{id}/chat` | ✅ | Chat (standard response) |
| `GET` | `/api/v1/bots/{id}/chat/stream` | ✅ | Chat (SSE stream) |
| `GET` | `/api/v1/bots/{id}/embed-script` | ✅ | Get JS embed snippet |
| `GET` | `/api/v1/public/{id}/chat/stream` | ❌ | Public SSE chat endpoint |

---

## 🗺️ Roadmap

- [ ] Analytics dashboard (message counts, active sessions, API usage)
- [ ] Bot themes and custom branding per bot
- [ ] Team / organization accounts with role-based access
- [ ] Webhook integrations (Slack, Discord, WhatsApp)
- [ ] Fine-tuning support for custom base models
- [ ] Chat history export (CSV / JSON)
- [ ] Rate limiting and usage quotas per plan

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Built By

**Munishwar Reddy** — [GitHub](https://github.com/Munishwarreddy)

> *BotForage — Because your knowledge deserves a smarter voice.*
