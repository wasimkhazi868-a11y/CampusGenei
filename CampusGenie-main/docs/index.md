# CampusGenie: Planning Docs

An AI campus assistant for KLE Society's College of BCA, Gokak.

| File | What it answers | Location |
|---|---|---|
| `01-product-requirements.md` | Original MVP scope, users, and content rules | Uploaded reference (`public/assets/aistudio/`) |
| `02-technical-requirements.md` | Stack, limits, and security rules | Uploaded reference (`public/assets/aistudio/`) |
| `03-workflow-diagrams.md` | How flows connect | Uploaded reference (`public/assets/aistudio/`) |
| `04-frontend-documentation.md` | Actual implemented screens, dark UI, and planned Planner/Events UI | `docs/04-frontend-documentation.md` |
| `05-database-documentation.md` | Collections (`chunks`, `messages`; `events` planned) and vector index | Uploaded reference (`public/assets/aistudio/`) |
| `06-system-architecture.md` | Actual route handlers, security controls, and planned architecture | `docs/06-system-architecture.md` |
| `07-open-questions.md` | Open decisions & college info to confirm | Uploaded reference (`public/assets/aistudio/`) |
| `08-ai-studio-and-motionsites-guide.md` | Workflow guide | Uploaded reference (`public/assets/aistudio/`) |
| `09-user-stories.md` | User stories, acceptance criteria, and current status | `docs/09-user-stories.md` |

## Current Honest Status
- **Implemented in code (not yet verified live with keys):** Chat UI (`/`), FAQ page (`/faq` reading `data/faqs.json` SAMPLE data), Admin page (`/admin` with password-protected upload, FAQ loader, and document list), RAG pipeline (`unpdf` + `gemini-embedding-001` 768d + Atlas `$vectorSearch`), per-session MongoDB chat history, persona tone selector, honest refusal, prompt-injection tag sanitization, and in-memory rate limiting.
- **Not configured in this preview yet:** `GEMINI_API_KEY`, `MONGODB_URI`, and `ADMIN_PASSWORD` are unset (so live chat currently returns `"CampusGenie is not configured yet."`).
- **Missing / Planned next:**
  1. Multi-turn conversation history passed into Gemini + streaming chat responses.
  2. Official college PDFs (handbook, syllabus, events) replacing `SAMPLE` FAQs, plus live Atlas vector score calibration.
  3. Study Planner screen (`/planner`) + `POST /api/planner` structured JSON weekly timetable.
  4. MongoDB `events` collection + Gemini function calling (`getUpcomingEvents`) for live events.

## Recommended Next Order
1. Set `GEMINI_API_KEY`, `MONGODB_URI`, and `ADMIN_PASSWORD` in **Settings > Secrets** (and Vercel) and create the `campusgenie_chunks_vector` Atlas index (768 dims, cosine).
2. Add multi-turn history and streaming to `POST /api/chat`.
3. Upload official college PDFs (handbook, syllabus, events) and calibrate the vector threshold.
4. Build Study Planner (`/planner` + structured JSON endpoint).
5. Build `events` collection + function calling for live events lookup.

*(Note: `01-product-requirements.md` still lists study planner and live event lookup under "Not in this version" from the original MVP plan. They are now marked as **Planned** in `04`, `06`, and `09`.)*
