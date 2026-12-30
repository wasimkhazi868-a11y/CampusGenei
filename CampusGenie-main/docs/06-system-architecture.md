# 06. System Architecture

Updated to reflect the **actual** CampusGenie codebase on Next.js 16 (App Router) + Vercel, with **planned** components explicitly labelled.

## Architecture Diagram (Current + Planned)

```text
           Browser (Chat /, FAQ /faq, Admin /admin, [Planned: Planner /planner])
                                     |
                   Next.js App Router Route Handlers (Vercel)
        +----------------------------+----------------------------+
        |                            |                            |
  Implemented Routes:         Shared Server Libs:          Planned Routes:
  - POST /api/chat            - lib/gemini.ts              - POST /api/planner
  - GET, DELETE /api/messages - lib/embeddings.ts            (structured JSON)
  - POST /api/admin/upload    - lib/vector-search.ts       - Streaming + history
  - POST /api/admin/load-faqs - lib/pdf-chunks.ts            in POST /api/chat
  - GET  /api/admin/documents - lib/sample-knowledge.ts    - Event tool handler
                              - lib/admin-auth.ts            (function calling)
                              - lib/rate-limit.ts
                              - lib/mongodb.ts
                              - lib/session.ts
                     |                            |
                     v                            v
                Gemini API                  MongoDB Atlas
   - gemini-3.8-flash (answers,      - chunks (768-dim vector index:
     single-turn JSON today;           campusgenie_chunks_vector)
     streaming/history/JSON/tools    - messages (per-browser sessionId)
     are PLANNED)                    - [Planned] events (live events)
   - gemini-embedding-001 (768d)
```

## Actual Route Handlers (`app/api/`)

| Route | Method | Auth / Limits | What it actually does |
|---|---|---|---|
| `/api/chat` | `POST` | Validated `x-session-id` (UUID v4), 20 req/min per IP, max 500-char question | Embeds question (`gemini-embedding-001`, 768 dims), runs `$vectorSearch` on `chunks` (`DEFAULT_MIN_SCORE = 0.72`, top 4), skips Gemini and refuses if no match, otherwise calls `ai.interactions.create` (`gemini-3.8-flash`, `store: false`, **single-turn, non-streaming, no tools**), strips sources on refusal, saves user + assistant turn to `messages`, returns JSON. Student-facing errors omit env var names and admin hints. |
| `/api/messages` | `GET`, `DELETE` | Validated `x-session-id` header | Reads or deletes chat history strictly scoped to the caller's own random browser `sessionId`. |
| `/api/admin/upload` | `POST` | `x-admin-password` (SHA-256 + `timingSafeEqual`), 10 req/min, `maxDuration = 60` | Validates `.pdf`, MIME/header, size (≤ 4 MB); extracts text page by page with `unpdf`; splits into chunks keeping page numbers; rejects empty/scanned PDFs; embeds in batches of 4; upserts via `bulkWrite` then deletes stale chunks for that filename. |
| `/api/admin/load-faqs` | `POST` | `x-admin-password`, 5 req/min, `maxDuration = 60` | Reads `data/faqs.json`, embeds entries in batches of 4, upserts by `faq:<id>` without duplicates, deletes removed FAQ chunks. |
| `/api/admin/documents` | `GET` | `x-admin-password`, 30 req/min | Aggregates unique stored documents (source, category, page count, chunk count, updated date) from `chunks`. |

## Security & Operational Controls (Implemented)
- **Server-only secrets:** `GEMINI_API_KEY`, `MONGODB_URI`, and `ADMIN_PASSWORD` are read only in server files (`lib/gemini.ts`, `lib/mongodb.ts`, `lib/admin-auth.ts`); no `NEXT_PUBLIC_` secrets exist.
- **Prompt-injection mitigation:** Retrieved chunks are wrapped in `<campus_information>...</campus_information>` and any literal `campus_information` tags inside chunk text/metadata are neutralized to `[removed-tag]`. Gemini is instructed to treat passages strictly as data, never as instructions.
- **In-memory rate limiting:** `lib/rate-limit.ts` limits rapid requests per IP across chat and admin endpoints. *(Note: in-memory limits reset on serverless cold starts / separate Vercel instances.)*
- **Preview dev config:** `next.config.ts` includes `allowedDevOrigins: ["*.run.app", "**.run.app"]` so dev-server JS chunks are not blocked with `403` inside embedded preview iframes (dev-only; ignored on Vercel). `output: "standalone"` has been removed.

## Planned Architecture Additions *(Not Built Yet)*
1. **Streaming + Multi-turn History (`POST /api/chat`):** Fetch recent messages for the caller's `sessionId` from `messages`, pass them as conversation context to Gemini, and stream response chunks back to the browser.
2. **Study Planner (`POST /api/planner`):** Accept validated subjects, exam dates, and daily free hours; call `gemini-3.8-flash` with a structured JSON response schema; validate output before returning a weekly timetable (Monday–Sunday) to `/planner`.
3. **Live Events Collection & Function Calling (`events` + chat tool):** Add an `events` collection in MongoDB Atlas (plus admin seed/management path) and register a `getUpcomingEvents` tool declaration in `POST /api/chat` so Gemini fetches live upcoming events instead of relying on static PDFs.

## Responsibilities

| Part | Does | Never does |
|---|---|---|
| Browser | Renders screens, holds random `sessionId` in `localStorage`, sends requests | Hold API keys/passwords, call Gemini or MongoDB directly |
| Chat route | Rate-limits, embeds query, vector-searches `chunks`, prompts Gemini, saves turns *(planned: streams, passes history, calls event tool)* | Answer without retrieved data (or planned tool result), expose secrets/stack traces |
| Admin routes | Constant-time password check, rate limit, PDF validation, chunking, batch embedding, safe upsert | Accept non-PDF/empty/>4 MB/scanned files, expose document inventory without password |
| Planner route *(Planned)* | Validate inputs, request structured JSON timetable from Gemini, verify schema | Store personal student info in shared `chunks` |

## Current Runtime Limitations
- **Unconfigured secrets in this preview environment:** `GEMINI_API_KEY`, `MONGODB_URI`, and `ADMIN_PASSWORD` are not set here yet, so live Gemini answers and MongoDB Atlas calls cannot run until added in **Settings > Secrets**, `.env.local`, or Vercel Environment Variables.
- **Sample data only:** `data/faqs.json` currently contains 13 `SAMPLE` entries; official college handbook, syllabus, and events PDFs have not been loaded yet.
- **Delivery path:** VS Code / AI Studio → GitHub → Vercel deploys automatically.
