# TalkDoc

**Chat with your PDFs, privately.** TalkDoc is a MERN-style app (React + Express + MongoDB) where you upload up to 5 PDFs and ask questions. Answers come only from your documents, with page-number citations. Sensitive data is masked *before* it is indexed or sent to the LLM.

> Built as a software developer intern assessment. Security was the top priority; every design choice below is explained so I can defend it.

![TalkDoc Workspace with PDF Preview and Cited Q&A](docs/screenshots/Screenshot%202026-12-21%20104405.png)

---

## Features

- **Upload PDFs**: up to 5 per workspace, 10 MB each, checked by real `%PDF-` file signature (not just the extension), 200-page cap, 30 s parse timeout.
- **Cited answers**: retrieval (top 4 chunks) → Groq LLM → answer plus clickable page sources. If nothing relevant is found, it says so instead of guessing.
- **PII redaction before anything else**: OTPs, passwords/PINs, API keys, JWTs, emails, phone numbers, Aadhaar, PAN, card numbers (Luhn-checked), IFSC, UPI and more are masked *before* chunking, embedding and prompting. The user's question and the model's answer are redacted too.
- **Prompt-injection defence**: questions and retrieved chunks are scanned; retrieved text is wrapped in a random-boundary "untrusted data" block; the system prompt only trusts our instructions; the output is sanitised.
- **Private workspaces without login**: each visitor gets a random workspace ID and a secret token. Only the token's SHA-256 hash is stored.
- **Instant delete**: `DELETE /api/workspace` wipes the workspace; idle workspaces are removed automatically after 30 minutes.
- **MongoDB storage** (optional switch): workspace records and PDF details are saved in MongoDB.
- **Hardening**: helmet, CORS allow-list, rate limits (global, upload, chat), 10 KB JSON limit, raw PDF bytes zeroed after ingestion, read-only Docker container.

---

## Screenshots

### 1. Workspace & Cited Q&A
Live PDF preview alongside grounded answers, clickable page citations (`p.1`, `p.3`), and restricted-credential protection:

![Workspace PDF Preview and Cited Answers](docs/screenshots/Screenshot%202026-12-21%20104405.png)

### 2. Grounded Retrieval & Out-of-Scope Rejection
Answers questions directly from uploaded PDFs and refuses unrelated questions instead of hallucinating:

![Grounded Answers and Out-of-Scope Rejection](docs/screenshots/Screenshot%202026-12-21%20104650.png)

### 3. Prompt-Injection Defence
Detects and blocks instruction-override attempts before calling the LLM:

![Prompt Injection Defence](docs/screenshots/Screenshot%202026-12-21%20104848.png)

### 4. Empty Workspace State
Initial workspace ready for drag-and-drop or file-picker PDF upload (up to 5 PDFs, 10 MB each):

![Empty Workspace State](docs/screenshots/Screenshot%202026-12-21%20104923.png)

### 5. Sign In & Sign Up (Frontend UI with Guest Access)
| Sign In | Sign Up |
|---|---|
| ![Sign In Page](docs/screenshots/Screenshot%202026-12-21%20104941.png) | ![Sign Up Page](docs/screenshots/Screenshot%202026-12-21%20104955.png) |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, plain CSS (light/dark themes) |
| Backend | Node.js 22+, Express 5, ES modules |
| AI / RAG | LangChain.js (`@langchain/core`, `textsplitters`, `classic`), Groq (`@langchain/groq`) |
| PDF | `pdf-parse` v2 |
| Database | MongoDB 7 via Mongoose |
| Security | helmet, cors, express-rate-limit, multer (memory storage) |
| Infra | Docker Compose, Nginx |
| Tests | `node:test`, `supertest` |

---

## Architecture

```
Browser (React)
   │  /api/*   (headers: x-workspace-id, x-workspace-token)
   ▼
Nginx (Docker) ──► Express API
                      │
   upload ──► pdf.service ─► piiRedactor ─► text splitter ─► embeddings ─► vector store (memory)
                      │                                                         │
   chat ───► promptGuard ─► piiRedactor ─► search top-4 ─────────────────────────┘
                      │            └─► screen chunks ─► Groq LLM ─► clean answer + sources
                      ▼
              workspace.service  (rules: token check, 5-PDF limit, idle cleanup)
                      │
              store (one line in .env chooses)
               ├─ MemoryWorkspaceStore   (default)
               └─ MongoWorkspaceStore ──► MongoDB
```

**Key idea:** `workspace.service.js` holds the rules, and a *store* holds the data. Both stores have the same methods, so switching between memory and MongoDB is a `.env` setting (`WORKSPACE_STORE=mongo`), not a code change.

### What is stored where

| Data | Where | Notes |
|---|---|---|
| Workspace ID, **hash** of token, last-active time | Memory or MongoDB | raw token is never stored |
| PDF details: filename, size, pages, chunk count, redaction counts | Memory or MongoDB | **never PDF text** (the schema has no text field) |
| Chunk text and vectors | Server memory only | lost on restart |
| Raw PDF bytes | Never stored | held in RAM during upload, zeroed afterwards |

---

## Project structure

```text
TalkDoc/
├── backend/
│   ├── src/
│   │   ├── app.js                      # Express app: helmet, CORS, rate limit, routes, error handler
│   │   ├── server.js                   # Startup: env check, optional MongoDB connect, idle sweeper
│   │   ├── config/
│   │   │   ├── env.js                  # Loads root .env, validated settings
│   │   │   └── database.js             # MongoDB connection
│   │   ├── controllers/                # chat, document, workspace handlers
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js      # workspace id + token check
│   │   │   └── upload.middleware.js    # upload limits, PDF signature check
│   │   ├── models/
│   │   │   └── Workspace.js            # Mongoose schema (workspace + PDF notes)
│   │   ├── stores/
│   │   │   ├── memoryWorkspaceStore.js # workspaces in RAM
│   │   │   └── mongoWorkspaceStore.js  # workspaces in MongoDB
│   │   ├── routes/                     # chat, documents, workspace
│   │   ├── services/
│   │   │   ├── workspace.service.js    # rules: tokens, 5-PDF limit, idle cleanup
│   │   │   ├── pdf.service.js          # text extraction + limits
│   │   │   ├── ingest.service.js       # extract → redact → split → embed → store → wipe
│   │   │   ├── vectorStore.service.js  # in-memory vector search + embeddings
│   │   │   └── chat.service.js         # the RAG pipeline
│   │   └── utils/
│   │       ├── AppError.js             # errors that are safe to show users
│   │       ├── piiRedactor.js          # PII / secret masking
│   │       └── promptGuard.js          # injection scan, untrusted-data wrapper, output cleanup
│   └── tests/
├── frontend/                           # React app, nginx.conf, Dockerfile
├── docs/CODE0_LOG.md                   # AI-assisted development log
├── docker-compose.yml                  # MongoDB + backend + nginx frontend
├── docker-compose.dev.yml              # publishes MongoDB on 127.0.0.1:27018 for local dev
└── .env                                # your settings (never committed)
```

---

## API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | none | health check |
| `POST` | `/api/documents/upload` | optional | upload 1–5 PDFs (form field `files`); the first upload creates the workspace and returns the token **once** |
| `GET` | `/api/documents` | required | list PDFs in the workspace |
| `DELETE` | `/api/documents/:docId` | required | delete one PDF and its chunks |
| `POST` | `/api/chat` | required | `{ "question": "..." }` → `{ answer, sources }` |
| `DELETE` | `/api/workspace` | required | wipe everything for this workspace |

Auth = headers `x-workspace-id` and `x-workspace-token`. The frontend keeps them in `sessionStorage` (survives refresh, cleared when the tab closes).

---

## Setup

**Requirements:** Node.js 22+, a [Groq API key](https://console.groq.com), and Docker Desktop (for MongoDB / the full stack).

```powershell
git clone https://github.com/sonam-yadav04/TalkDoc.git
cd TalkDoc
cd backend;  npm install
cd ..\frontend; npm install
```

### Environment variables (`TalkDoc/.env`)

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
GROQ_API_KEY=gsk_your_key
GROQ_LLM_MODEL=llama-3.3-70b-versatile
WORKSPACE_IDLE_MINUTES=30

# "memory" (default) or "mongo"
WORKSPACE_STORE=memory

# Used by Docker Compose for MongoDB. Letters and digits only.
MONGO_USER=talkdoc
MONGO_PASS=your_password

# Needed only when WORKSPACE_STORE=mongo and the backend runs on your PC (not in Docker)
MONGO_URI=mongodb://talkdoc:your_password@localhost:27018/talkdoc?authSource=admin
```

Optional: `OPENAI_API_KEY` switches embeddings from the built-in local ones to OpenAI. Never commit `.env`.

---

## Running

### A. Local development

```powershell
# MongoDB only (publishes it on 127.0.0.1:27018)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo

# Terminal 1 – backend  (http://localhost:5000)
cd backend; npm run dev

# Terminal 2 – frontend (http://localhost:5173, proxies /api to :5000)
cd frontend; npm run dev
```
For a quick run with no database at all, leave `WORKSPACE_STORE=memory` and skip the first command.

### B. Docker Compose (MongoDB + backend + Nginx)

```powershell
docker compose up -d --build
```
Open http://localhost:8080. Only the frontend is published; the backend and MongoDB stay on Docker's internal network.

---

## Tests

```powershell
cd backend
node --test
```
Covers PII redaction, prompt guard, PDF parsing limits, vector search, workspace rules, ingest and chat pipelines, the full HTTP API (`supertest`), and the MongoDB store. The MongoDB tests run only when `MONGO_URI` is set, and they only touch records they create themselves. Tests use fake embeddings and a fake LLM, so they need no API keys or network.

Quick check: `Invoke-RestMethod http://localhost:5000/api/health`

---

## Known limitations (honest list)

- **Chunks and vectors are in server memory.** After a restart, document search is empty. In MongoDB mode the PDF list may still show files whose searchable text is gone, so those PDFs must be re-uploaded. Persistent vectors (e.g. ChromaDB) are the planned next step.
-`OpenAIEmbeddings` is better if a key is available. The `minScore` threshold (0.25) was not calibrated on a large set of documents.
- **Answers are not verified for hallucination.** We reduce the risk (relevance threshold, strict system prompt, temperature 0, cited sources) but do not check the answer against the text.
- **Not encrypted at rest.** In MongoDB mode, PDF details (not text) and token hashes are stored as plain database records.
- **Login/Signup in the UI is frontend-only.** Real accounts are not implemented; identity is the anonymous workspace token.
- **Single server.** Rate limits and sessions assume one backend instance (Redis rate limiting is a future step).

---

## AI-assisted development (Code0)

I used the Code0 VS Code extension for focused tasks. Each use is logged in [`docs/CODE0_LOG.md`](docs/CODE0_LOG.md) with the exact prompt, what Code0 did, what I verified myself, and the outcome.

1. **Security review of `src/app.js`**: CORS, rate-limit scope, body limits, `trust proxy`, error handling.
2. **Test scenarios for `pdf.service.js`**: valid PDFs, page limits, empty/unreadable files, cleanup.
3. **Module-resolution debugging**: missing `@langchain/classic` dependency and import paths in `vectorStore.test.js`.
4. **Upload error-handling review**: `AppError(502, …)` paths in `ingest.service.js`.
5. **First draft of this README**: Code0 wrote the first version. I then rewrote it to match the current code (MongoDB storage, the store design) and to add an honest limitations list, checking each claim against the real project.

---

**Author:** [sonam-yadav04](https://github.com/sonam-yadav04)
