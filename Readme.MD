# TalkDoc

**TalkDoc** is a full-stack document Q&A application that lets users upload PDF files, preview them, and ask questions grounded in their contents. It combines a **React + Vite** workspace UI (with Light/Dark themes and local Login/Signup) with a **Node.js + Express 5** RAG backend powered by **Groq**, in-memory/local vector retrieval, PII redaction, and per-workspace isolation.

---

## Features

- **PDF upload & text extraction** – Upload up to 5 PDFs per workspace (10 MB max per file) with `%PDF-` magic-byte validation and page-by-page text extraction.
- **Grounded RAG chat** – Answers questions strictly from retrieved PDF chunks via Groq (`ChatGroq`) with clickable page-number source citations.
- **Semantic search with zero-key fallback** – Uses `LocalEmbeddings` (unigram/bigram hashed vectors) out of the box when no `OPENAI_API_KEY` is configured, or `OpenAIEmbeddings` when provided.
- **Workspace isolation** – Each guest session receives a unique `workspaceId` and SHA-256-hashed token (`x-workspace-id` / `x-workspace-token`), isolating documents and vectors per user.
- **PII redaction & prompt-injection guard** – Automatically masks sensitive patterns (OTPs, secrets, emails, phone numbers, Aadhaar, card numbers via Luhn check) before indexing and screens retrieved chunks against prompt-injection attacks.
- **Secure memory & rate limiting** – Uploaded PDF buffers are zeroed from memory immediately after ingestion; `helmet`, `cors`, `express-rate-limit`, and `trust proxy` protect `/api` endpoints.
- **Frontend workspace UI** – Three-pane TalkDoc interface (sidebar document list & search history, live PDF preview / metadata card, chat panel) with Warm Paper Light & Warm Obsidian Dark themes, plus frontend-only Login/Signup and Guest mode.
- **Docker & Nginx ready** – Multi-container setup with Nginx serving the React build and proxying `/api/` to the hardened, read-only backend alongside MongoDB.

---

## Technologies Used

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite 8, CSS Custom Properties (Light/Dark themes) |
| Runtime & Backend | Node.js (v22+, ES Modules), Express 5 |
| LLM & RAG | `@langchain/groq`, `@langchain/core`, `@langchain/classic`, `@langchain/textsplitters`, `@langchain/openai` |
| PDF Processing | `pdf-parse` (v2), `pdfkit` (tests) |
| Security | `helmet`, `cors`, `express-rate-limit`, `multer` (memory storage) |
| Database / Containers | MongoDB 7 (`mongoose` installed), Docker, Docker Compose, Nginx |
| Testing | Node.js built-in `node:test`, `node:assert/strict`, `supertest` |

---

## Project Directory Structure

```text
TalkDoc/
├── backend/
│   ├── src/
│   │   ├── app.js                         # Express app: trust proxy, helmet, CORS, rate limit, routes, error handler
│   │   ├── server.js                      # Server startup, env assertion, and idle workspace sweeper
│   │   ├── config/
│   │   │   ├── env.js                     # Root .env loader and validated configuration
│   │   │   ├── database.js                # MongoDB connection placeholder
│   │   │   └── chroma.js                  # Chroma configuration placeholder
│   │   ├── controllers/
│   │   │   ├── chat.controller.js         # Handles POST /api/chat
│   │   │   ├── document.controller.js     # Handles PDF upload, listing, and deletion
│   │   │   ├── session.controller.js      # Session controller placeholder
│   │   │   └── workspace.controller.js    # Handles DELETE /api/workspace
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js         # requireWorkspace and optionalWorkspace header auth
│   │   │   └── upload.middleware.js       # Upload limiter, concurrency cap, Multer memory storage, %PDF- check
│   │   ├── models/
│   │   │   └── Document.js                # Document model placeholder
│   │   ├── routes/
│   │   │   ├── chat.routes.js             # Chat route + chat rate limiter
│   │   │   ├── document.routes.js         # Document upload, list, and delete routes
│   │   │   └── workspace.route.js         # Workspace deletion route
│   │   ├── services/
│   │   │   ├── chat.service.js            # RAG pipeline with ChatGroq, promptGuard, and piiRedactor
│   │   │   ├── ingest.service.js          # Extract -> redact -> split -> embed -> store -> wipe buffer
│   │   │   ├── pdf.service.js             # In-memory PDF text extraction and page limits
│   │   │   ├── vectorStore.service.js     # InMemoryVectorRepo + LocalEmbeddings / OpenAIEmbeddings
│   │   │   └── workSpace.service.js       # In-memory workspace registry, token auth, and idle cleanup
│   │   └── utils/
│   │       ├── AppError.js                # Operational error class with HTTP status and code
│   │       ├── piiRedactor.js             # Regex + Luhn-based PII and secret redaction
│   │       └── promptGuard.js             # Injection scanning, context boundary wrapping, output cleanup
│   ├── tests/                             # Unit & API integration tests (node:test + supertest)
│   ├── uploads/                           # Local uploads folder (unused; uploads stay in memory)
│   ├── Dockerfile
│   ├── .dockerignore
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx                        # Main workspace state, auth/guest routing, theme persistence
│   │   ├── main.jsx                       # React entry point
│   │   ├── index.css                      # Warm Paper (Light) & Warm Obsidian (Dark) layout styles
│   │   ├── components/
│   │   │   ├── AuthPage.jsx               # Frontend-only Login / Signup page with guest access
│   │   │   ├── ChatPanel.jsx              # Chat message list, source citations, regenerate, composer
│   │   │   ├── DocumentViewer.jsx         # Drag-and-drop PDF upload, live preview iframe, metadata view
│   │   │   ├── Icons.jsx                  # Reusable inline SVG icon components
│   │   │   ├── Sidebar.jsx                # Collapsible sidebar, document list, search, query history
│   │   │   └── TopBar.jsx                 # Active file indicator, API status, Clear Workspace, theme toggle
│   │   └── services/
│   │       └── api.js                     # Fetch client with workspace headers and ApiError normalization
│   ├── index.html
│   ├── vite.config.js                     # Vite config with /api -> http://localhost:5000 dev proxy
│   ├── nginx.conf                         # Nginx SPA routing and /api/ reverse proxy
│   ├── Dockerfile
│   ├── .dockerignore
│   └── package.json
├── docs/
│   └── code0_log.md                       # AI-assisted security review log
├── docker-compose.yml                     # MongoDB 7, hardened backend, and Nginx frontend stack
├── .env                                   # Root environment variables (not committed)
└── Readme.MD
```

---

## Request Flow (Document Ingest & Chat)

1. **Upload (`POST /api/documents/upload`)**: Multer buffers up to 5 PDFs (`<= 10 MB` each) in RAM and verifies `%PDF-` magic bytes.
2. **Ingest (`ingest.service.js`)**: `pdf.service.js` extracts per-page text → `piiRedactor.js` masks sensitive data → `RecursiveCharacterTextSplitter` splits text into chunks → `vectorStore.service.js` embeds and indexes chunks under the workspace ID → `file.buffer.fill(0)` wipes raw PDF bytes from memory.
3. **Chat (`POST /api/chat`)**: `promptGuard.js` validates the question → `vectorStore.service.js` retrieves matching chunks → `screenChunks` drops injection attempts → `ChatGroq` generates a grounded answer → `piiRedactor` + `sanitizeOutput` sanitize the final reply and return `{ answer, sources }`.

---

## API Endpoints

| Method | Endpoint | Auth Headers | Description |
|---|---|---|---|
| `GET` | `/api/health` | None | Health check (`{ "status": "ok" }`) |
| `POST` | `/api/documents/upload` | Optional (`x-workspace-id`, `x-workspace-token`) | Upload 1–5 PDFs; creates a new workspace on first upload |
| `GET` | `/api/documents` | Required | List documents in the current workspace |
| `DELETE` | `/api/documents/:docId` | Required | Delete a document and its vector chunks |
| `POST` | `/api/chat` | Required | Ask a question grounded in uploaded workspace PDFs |
| `DELETE` | `/api/workspace` | Required | Wipe all vectors and session data for the workspace |

---

## Setup and Installation

### Prerequisites
- **Node.js v22+** and **npm** (or **Docker Desktop** for containerized run)
- A **Groq API key** (`GROQ_API_KEY`)

### 1. Clone and Install Dependencies

```powershell
git clone https://github.com/sonam-yadav04/TalkDoc.git
cd TalkDoc

cd backend
npm install

cd ..\frontend
npm install
```

### 2. Environment Variables

Create a `.env` file in the **project root** (`TalkDoc/.env`):

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
GROQ_API_KEY=gsk_your_groq_api_key
GROQ_LLM_MODEL=llama-3.3-70b-versatile
WORKSPACE_IDLE_MINUTES=30

# Used by Docker Compose for MongoDB 7
MONGO_USER=talkdoc
MONGO_PASS=your_alphanumeric_password
```

> **Important:** Never commit `.env` or API keys to version control.

---

## Running the Application

### Option A: Local Development (Vite + Node)

Run backend and frontend in separate terminals:

```powershell
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://localhost:5000`.

### Option B: Docker Compose (MongoDB + Backend + Nginx Frontend)

```powershell
docker compose up -d --build
docker compose ps
```

Open `http://localhost:8080` in your browser.

---

## Running Tests & Verification

```powershell
# Backend tests
cd backend
node --test tests/api.test.js tests/chat.test.js tests/pdf.service.test.js tests/promptGuard.test.js tests/vectorStore.test.js tests/piiRedactore.js tests/trustProxy.test.js

# Frontend lint & production build
cd ..\frontend
npm run lint
npm run build
```

Quick health check:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

Expected response: `status : ok`

---

## AI Development Experience — Using Code0

During the development of TalkDoc, **Code0** (the VS Code AI coding agent) was used to assist with security reviews and testing:

1. **Security review of `src/app.js`** – Analyzed CORS configuration, rate-limit scoping, body-size limits, `trust proxy`, and global error handling.
2. **Writing tests for `pdf.service.js`** – Defined test scenarios covering valid PDFs, page limits, empty/unreadable PDFs, and cleanup verification.
3. **Diagnosing module resolution issues** – Identified missing `@langchain/classic` dependency and import paths in `vectorStore.test.js`.
4. **Analyzing upload error handling** – Reviewed `AppError(502, ...)` paths in `ingest.service.js` and failure causes.

---

**Author:** `sonam-yadav04`
