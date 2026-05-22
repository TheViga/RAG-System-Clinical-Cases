# Clinical Document Analyzer

A full-stack RAG (Retrieval-Augmented Generation) application for clinical PDFs. Upload a lab result, clinical history, or pathology report and ask natural-language questions about it. Every answer is grounded in the document and cites the exact section and page.

Built as a portfolio piece — architecture, type safety, and documentation are first-class concerns alongside functionality.

---

## Stack

| Layer | Technology |
|---|---|
| **Backend** | NestJS · TypeScript (strict) · TypeORM · Passport JWT |
| **Database** | PostgreSQL + pgvector |
| **File storage** | MinIO (S3-compatible) |
| **Queue** | Redis + Bull |
| **PDF parsing** | pdf-parse + Tesseract.js hook (scanned PDFs) |
| **AI runtime** | Qwen via Ollama (fully local — no API keys) |
| **Frontend** | Next.js 14 (App Router) · TypeScript · Tailwind · React Query |
| **Infrastructure** | Docker Compose |

**Models used:**
- Generation — `qwen3:8b`
- Embeddings — `qwen3-embedding:0.6b` → `vector(1024)` in pgvector

---

## Architecture

```
                         ┌─────────────────────┐
                         │   Next.js Frontend  │
                         │  (App Router · 3001)│
                         └──────────┬──────────┘
                                    │ REST (JWT)
                                    ▼
   ┌──────────┐    ┌───────────────────────────────────────┐
   │  MinIO   │◀───┤            NestJS Backend (3000)      │
   │ (PDFs)   │    │                                       │
   └──────────┘    │  ┌──────────┐  ┌──────────────────┐  │
                   │  │  Auth    │  │ Documents/Upload │  │
                   │  └──────────┘  └────────┬─────────┘  │
                   │                         │            │
                   │                         ▼            │
                   │            ┌───────────────────────┐ │
   ┌──────────┐    │            │  Bull Queue (Redis)   │ │
   │  Redis   │◀───┤            │  → Ingestion worker   │ │
   └──────────┘    │            └──────────┬────────────┘ │
                   │                       ▼              │
                   │   ┌───────────────────────────────┐  │
                   │   │ pdf-parse → Chunking →        │  │
                   │   │ Qwen embeddings (Ollama)      │──┼──▶ Ollama
                   │   │ → store vector(1024)          │  │   (Qwen)
                   │   └───────────────┬───────────────┘  │
                   │                   ▼                  │
                   │            ┌───────────────┐         │
   ┌──────────┐    │            │  Postgres +   │         │
   │ Postgres │◀───┤            │   pgvector    │         │
   │ pgvector │    │            └───────┬───────┘         │
   └──────────┘    │                    │                 │
                   │                    ▼                 │
                   │   ┌───────────────────────────────┐  │
                   │   │ Chat / RAG: embed Q → cosine  │  │
                   │   │ similarity search → context → │  │
                   │   │ Qwen generation → cited JSON  │  │
                   │   └───────────────────────────────┘  │
                   └───────────────────────────────────────┘
```

### Request flow

1. User uploads a PDF → stored in MinIO, job enqueued in Redis.
2. Ingestion worker: `pdf-parse` extracts text → clinical-aware chunker splits on section headers (Spanish + English) with token-window fallback → Ollama generates `vector(1024)` embeddings → stored in pgvector.
3. User sends a question → question embedded → cosine similarity search retrieves top-K chunks → chunks + question sent to Qwen for grounded generation → response returns `{ answer, sources[] }`.

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| **pgvector over a dedicated vector DB** | Single Postgres instance handles relational data and vectors — one backup, one connection pool, ACID across both. Appropriate footprint for a portfolio app. |
| **Clinical-aware chunking** | Clinical PDFs have explicit section boundaries ("Motivo de consulta", "Plan", "Resultados"). Splitting on these preserves semantics and yields better retrieval than naive fixed-size chunks. Token windows are the fallback when no sections are detected. |
| **Qwen via Ollama** | Fully self-contained demo — no third-party API keys, no per-call cost, runs offline. Qwen3 is strong on multilingual clinical text (ES + EN). Generation and embeddings share the same local runtime. |
| **Bull + Redis queue for ingestion** | PDF parsing + N embedding calls is too slow for a request/response cycle. Async queue lets uploads return immediately while the document processes in the background. |
| **MinIO instead of local disk** | S3-compatible API means a production deploy can swap MinIO for AWS S3 with zero code changes (`MINIO_ENDPOINT` → `s3.amazonaws.com`). |
| **Soft column promotion for `vector(N)`** | TypeORM doesn't know pgvector types natively. The entity declares `text`; `VectorBootstrapService` runs idempotent `ALTER COLUMN … TYPE vector(N)` + `CREATE INDEX … ivfflat` on startup — keeps TypeORM's `synchronize` flow usable in dev without a custom migration. |
| **JSON-mode constrained generation** | Both the RAG answer and alert detection instruct Ollama with `format: 'json'` so responses are machine-parseable. Callers still defensively parse — model output is never fully trusted. |

---

## Local Setup

### Prerequisites

- Docker Desktop (or Docker Engine + Compose)
- ~12 GB free disk space for the Qwen models

### 1 — Clone and configure

```bash
git clone <repo-url>
cd clinical-document-analyzer
copy .env.example .env   # Windows
# cp .env.example .env   # macOS / Linux
```

`.env.example` documents every variable. The defaults work out of the box for local Docker.

### 2 — Start the full stack

```bash
docker-compose up -d --build
```

This starts: PostgreSQL, MinIO, Redis, Ollama, the NestJS backend, and the Next.js frontend.

### 3 — Pull the Qwen models (first run only)

```bash
docker exec -it cda-ollama ollama pull qwen3:8b
docker exec -it cda-ollama ollama pull qwen3-embedding:0.6b
```

This is a one-time step. Models are persisted in a named Docker volume (`ollama_data`).

### 4 — Open the app

| URL | What |
|---|---|
| http://localhost:3001 | Frontend |
| http://localhost:3000 | Backend API |
| http://localhost:9001 | MinIO console (`minioadmin` / `minioadmin`) |

---

## Running in Dev Mode (without Docker for the app)

Useful when you want hot-reload on both backend and frontend while keeping the infrastructure in Docker.

```bash
# Start only the infrastructure services
docker-compose up -d postgres minio redis ollama

# Backend
cd backend
npm install
npm run start:dev      # http://localhost:3000

# Frontend (separate terminal)
cd frontend
npm install
npm run dev            # http://localhost:3001
```

---

## API Reference

All endpoints require a `Bearer` JWT except `/api/auth/register` and `/api/auth/login`.

All errors return a uniform shape:
```json
{ "success": false, "error": { "code": "BAD_REQUEST", "message": "...", "details": null } }
```

### Auth

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create account — returns JWT pair |
| `POST` | `/api/auth/login` | Sign in — returns JWT pair |
| `GET` | `/api/auth/me` | Echo authenticated user |

### Documents

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/documents/upload` | `multipart/form-data` — PDF up to 10 MB. Returns document record; processing is async. |
| `GET` | `/api/documents` | Paginated list of the user's documents |
| `GET` | `/api/documents/:id` | Single document with processing status |
| `DELETE` | `/api/documents/:id` | Delete document and remove file from MinIO |

### Chat

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/chat/sessions` | Create a chat session bound to a document |
| `GET` | `/api/chat/sessions/:id/messages` | Message history |
| `POST` | `/api/chat/sessions/:id/messages` | Ask a question — returns `{ answer, sources[] }` with cited chunks |

---

## Project Structure

```
.
├── backend/
│   └── src/
│       ├── modules/
│       │   ├── auth/          # JWT auth, Passport strategy
│       │   ├── documents/     # Upload, storage, status tracking
│       │   ├── ingestion/     # PDF parser, chunker, ingestion queue worker
│       │   ├── embeddings/    # pgvector bootstrap, cosine similarity search
│       │   ├── ai/            # Qwen/Ollama client (generation + embeddings)
│       │   ├── chat/          # RAG pipeline, session & message management
│       │   └── alerts/        # Structured finding detection from lab PDFs
│       ├── common/            # Guards, interceptors, decorators, filters
│       └── config/            # Joi-validated environment schema
├── frontend/
│   └── app/
│       ├── (auth)/            # Login and register pages
│       └── (dashboard)/       # Document list and chat interface
├── docker-compose.yml
└── .env.example
```

---

## Known Gaps / Intentional Follow-ups

This implementation prioritizes the core RAG path (auth → upload → chunk → embed → retrieve → cited answer). The following are wired in structure but left as explicit follow-ups:

- **OCR fallback** — Tesseract.js is in `package.json`; the parser flags `needsOcr` but the rasterize-and-OCR loop is a hook to keep scope focused.
- **SSE streaming** — the chat route returns the full message; `ChatController.sendMessage` can be converted to `@Sse` backed by `Qwen.generate({ stream: true })`.
- **In-browser PDF preview** — the chat layout references PDF.js as a placeholder; drop in `react-pdf` or wire `pdfjs-dist` directly.
- **Seed script** — Jest is configured; a `npm run seed` command for pre-processed demo documents is scaffolded but not yet implemented.
- **Unit and e2e tests** — Jest is configured; no specs are written yet.

---

## License

MIT
