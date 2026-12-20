# TalkDoc

**TalkDoc** is a document Q&A application that lets users upload PDF files and ask questions about their content using AI. The backend is built with Express and Node.js, featuring PDF text extraction, PII redaction, vector-based semantic search, and per-workspace document isolation.

---

## Features and Functionality

- **PDF upload & text extraction** – Upload PDFs (up to 5 files per request, 10 MB each) and extract readable text page by page.
- **Semantic search** – Vector-based similarity search over document chunks using OpenAI embeddings.
- **Workspace isolation** – Documents and searches are scoped per workspace so users only see their own content.
- **PII redaction** – Automatically scans extracted text and redacts personally identifiable information before embedding and storage.
- **Rate limiting** – Request throttling per IP on `/api` endpoints.
- **Input validation** – Enforces page limits, question length limits, and file type/size constraints.
- **Secure memory handling** – Uploaded PDF buffers are wiped from memory after processing.

---

## Technologies Used

| Layer | Technology |
|-------|------------|
| Runtime | Node.js (ESM) |
| Framework | Express.js |
| PDF parsing | `pdf-parse`, `pdfkit` |
| Vector store / embeddings | `@langchain/classic`, `@langchain/openai`, `@langchain/core` |
| Text splitting | `@langchain/textsplitters` |
| Security | `helmet`, `cors`, `express-rate-limit`, `multer` |
| Environment config | `dotenv` |
| Testing | Node.js built-in `node:test` |

---

## Application Architecture

```
backend/
├── src/
│   ├── app.js                  # Express app setup: helmet, CORS, rate limit, body parsing, error handler
│   ├── server.js               # HTTP server entry point
│   ├── config/env.js           # Environment variables and validation
│   ├── controllers/            # Request handlers (document, chat, session)
│   ├── routes/                 # Route definitions (documents, chat, sessions)
│   ├── middleware/             # Upload validation, rate limiting, error handling
│   ├── services/
│   │   ├── pdf.service.js      # PDF extraction, page splitting, timeout guards
│   │   ├── ingest.service.js   # Orchestrates extract → redact → split → embed → store
│   │   ├── vectorStore.service.js # In-memory vector repository per workspace
│   │   ├── workSpace.service.js   # Workspace quota and document registry
│   │   └── pii.service.js    # PII detection and redaction utilities
│   └── utils/
│       ├── AppError.js         # Custom error class with status codes
│       ├── piiRedactor.js      # PII counting and redaction logic
│       └── promptGaurd.js      # Prompt-injection detection for user questions
├── tests/                      # Node.js test suite
└── package.json
```

**Request flow (document ingest):**
1. Client uploads PDF via `POST /api/documents/upload`.
2. Multer middleware validates size, count, and `%PDF-` signature.
3. `ingestOne` extracts text page-by-page (with a 30 s timeout guard).
4. Each page is PII-scanned and redacted.
5. Chunks are created using `RecursiveCharacterTextSplitter`.
6. Chunks are embedded and stored in a workspace-scoped vector repository.
7. A document record (metadata + redaction counts) is saved; the raw buffer is zeroed out.

---

## Setup and Installation

### Prerequisites
- Node.js v18 or later
- npm (comes with Node.js)
- An OpenAI API key

### Clone and Install

```bash
git clone https://github.com/<your-username>/talkdoc.git
cd talkdoc/backend
npm install
```

### Environment Variables

Create a `.env` file in the project root (or backend folder) with the following:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
OPENAI_API_KEY=sk-your-openai-key
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
WORKSPACE_IDLE_MINUTES=30
```

> **Important:** Never commit `.env` or your OpenAI API key to version control.

---

## Instructions to Run the Application

### Start the development server

```bash
cd backend
npm run dev
```

The server will start on `http://localhost:5000`.

### Run the test suite

```bash
cd backend
npm test
```

*(Note: update the `"test"` script in `package.json` to point to `node --test tests/**/*.test.js` before running.)*

### Example API call

```bash
curl http://localhost:5000/api/health
```

Expected response:
```json
{ "status": "ok" }
```

---

## Screenshots / Demonstration

> Replace the placeholders below with actual screenshots or a link to a short demo video.

| Feature | Screenshot |
|---------|------------|
| PDF upload UI | ![PDF upload](docs/screenshots/upload.png) |
| Question & answer | ![Q&A](docs/screenshots/qa.png) |
| Workspace isolation | ![Isolation](docs/screenshots/isolation.png) |
| Demo video | [Watch demo](#) |

---

## AI Development Experience — Using Code0

During the development of TalkDoc, I used **Code0** (the AI coding agent inside VS Code / CodeZero) to assist with several tasks. Code0 acted as a pair programmer and domain expert, helping me reason about security, write tests, debug runtime errors, and scaffold documentation.

**Specific tasks where Code0 was used:**

1. **Security review of `src/app.js`** – Code0 analyzed the CORS configuration, rate-limit scoping, body-size limits, and the global error handler. It identified risks such as raw error messages being written to console logs, memory-exhaustion via multer uploads within the rate-limit window, and unthrottled non-`/api` paths.

2. **Writing tests for `pdf.service.js`** – Code0 defined the scenario matrix (valid PDF, page-limit exceeded, no readable text, password-protected, corrupt file, parsing timeout, cleanup verification) so the test file could cover every error branch in the service.

3. **Diagnosing `vectorStore.test.js` module resolution failure** – Code0 traced the failure to a missing `@langchain/classic` dependency in `package.json` and pinpointed that the test import path did not match the installed package name.

4. **Explaining HTTP 502 errors from the document upload endpoint** – Code0 interpreted the custom `AppError(502, ...)` thrown by `ingest.service.js` when vector embedding fails, and listed likely root causes (PDF timeout, malformed PDF, password protection, rate limits).

5. **Drafting the README structure** – Code0 helped organize this document, including the architecture diagram, environment setup, and the list of Code0-assisted development tasks.

---



**Author:** sonam-yadav04  
**Repository:** https://github.com/<your-username>/talkdoc