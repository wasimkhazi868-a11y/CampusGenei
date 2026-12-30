# 09. User Stories & Acceptance Criteria

CampusGenie — KLE Society's College of BCA, Gokak.

Status labels reflect the current codebase (not deployed secrets or live Atlas testing):
- **Implemented (needs env keys / live test)** — code exists, not yet verified with live Gemini + Atlas keys.
- **Partial** — part of the story works in code; key parts are still missing.
- **Planned** — not built yet.

---

## Story 1: Ask a campus question with source citations
**As a student, I ask a campus question and get an answer with its source.**
- **Status:** Partial (RAG + citation code exists; only `SAMPLE` FAQs are present and live Gemini/Atlas keys are not configured yet).

**Acceptance criteria**
- [ ] Given I am on the chat screen (`/`), when I type a question (1–500 characters) and press **Send** or `Enter`, the app sends the question to `POST /api/chat` and disables the composer while waiting.
- [ ] Given the vector search finds one or more relevant chunks (score ≥ `0.72`), Gemini answers strictly using those passages and keeps the answer short and clear.
- [ ] Under the assistant reply, the app displays the matching source citation(s) (document name and page number for PDFs, or `FAQ` for FAQ entries).
- [ ] Content drawn from made-up starter data is clearly labelled `SAMPLE`.
- [ ] If the request fails or hits a rate limit, the UI shows a readable error message with a **Retry** button and never shows a stack trace or secret name.

---

## Story 2: Follow-up questions with conversation memory
**As a student, I ask a follow-up and the assistant remembers the context.**
- **Status:** Partial (chat history is saved per browser session and restored on refresh, **but** prior messages are not yet sent to Gemini as conversation context).

**Acceptance criteria**
- [ ] Given I send a question and receive a reply, both messages are saved to MongoDB `messages` under my browser's random `sessionId`.
- [ ] When I refresh the page, my previous messages appear again in chronological order, and other visitors cannot read my session.
- [ ] *(Planned)* When I ask a follow-up (for example, "What about its timings?" or "And the fee for that?"), `POST /api/chat` includes the recent turns from my session so Gemini understands what "it" or "that" refers to.
- [ ] *(Planned)* If I click **New chat**, a new `sessionId` is created and prior turns are no longer sent as context.
- [ ] *(Planned)* Assistant answers stream incrementally as tokens arrive instead of waiting for the entire reply before showing text.

---

## Story 3: Weekly study timetable generator
**As a student, I get a weekly study timetable from my subjects, exam dates and free hours.**
- **Status:** Planned.

**Acceptance criteria**
- [ ] Given I open the **Study Planner** screen (`/planner`), I can enter:
  - My subjects (with optional difficulty or priority),
  - Upcoming exam dates for each subject, and
  - My available free hours per day of the week.
- [ ] Input validation catches missing subjects, invalid/past exam dates, or zero free hours with readable inline messages before calling the server.
- [ ] When I click **Generate timetable**, the server calls Gemini with structured JSON output (no brittle free-text parsing) and validates the returned JSON against the expected schema before returning it.
- [ ] The UI renders the returned schedule as a clean weekly timetable (Monday–Sunday) on both desktop and phone screens.
- [ ] If Gemini returns invalid JSON, hits a rate limit, or fails, the UI shows a readable error message and a **Retry** button.
- [ ] Personal student details (names, roll numbers, emails) are not required and are not stored in the shared knowledge base.

---

## Story 4: Live upcoming campus events lookup
**As a student, I ask about upcoming events and get the current list.**
- **Status:** Planned.

**Acceptance criteria**
- [ ] Given campus events are stored in a dedicated MongoDB `events` collection (title, date, time, venue, category, description, optional `isSample` flag), the chat API exposes a function-calling tool (for example, `getUpcomingEvents`) to Gemini.
- [ ] When I ask about upcoming events (e.g., "What events are happening this week?" or "Any tech events coming up?"), Gemini invokes the tool instead of guessing or relying on outdated static PDFs.
- [ ] The server queries MongoDB for current/future events (filtered by date and optional category) and returns the structured list to Gemini to summarize accurately.
- [ ] The answer lists each matching event's name, date, time, and venue with a `Live Events Database` source label (and `SAMPLE` tag if test data).
- [ ] If no upcoming events match, the assistant clearly states there are no scheduled events matching the query instead of inventing any.

---

## Story 5: Formal tone for faculty
**As a faculty member, I get the same facts in a more formal tone.**
- **Status:** Implemented in code (needs live Gemini test).

**Acceptance criteria**
- [ ] Switching the persona selector on `/` between **Student** and **Faculty** updates the suggested questions and changes only the response tone in the server system instruction.
- [ ] Asking the same campus question under **Faculty** returns the same factual content and source citations as **Student**, phrased more formally.
- [ ] The persona selector never grants extra access to hidden documents or admin actions (all searchable knowledge is shared and non-sensitive).

---

## Story 6: Password-protected PDF upload for admins
**As an admin, I upload a college PDF with a password so it can be searched.**
- **Status:** Implemented in code (needs `ADMIN_PASSWORD`, `GEMINI_API_KEY`, `MONGODB_URI`, and live Atlas vector index test).

**Acceptance criteria**
- [ ] Every admin endpoint (`POST /api/admin/upload`, `POST /api/admin/load-faqs`, `GET /api/admin/documents`) checks `ADMIN_PASSWORD` on the server using constant-time comparison and rejects missing or wrong passwords with `401`.
- [ ] The admin password is never saved in `localStorage`, cookies, or client bundles, and is unrelated to the MongoDB Atlas database password.
- [ ] On `/admin`, I can select a `.pdf` via the **Choose PDF** label button or by dragging and dropping onto the upload zone.
- [ ] Non-PDF files, empty files, files larger than 4 MB, corrupted/encrypted PDFs, and scanned image PDFs with no selectable text are rejected with a readable message.
- [ ] Valid PDFs are extracted page by page with `unpdf`, split into chunks preserving page numbers, embedded at 768 dimensions with `gemini-embedding-001`, and upserted into MongoDB `chunks`.
- [ ] Re-uploading a file with the same filename updates/replaces its chunks cleanly without temporarily leaving zero chunks for that document.
- [ ] Rate limiting prevents rapid brute-force password guesses or repeated upload spam.

---

## Story 7: Honest refusal when information is unavailable
**As any user, I am told when the information is not available.**
- **Status:** Implemented in code (needs live vector score calibration against real Atlas data).

**Acceptance criteria**
- [ ] When MongoDB vector search finds no chunk with similarity score ≥ `0.72` (configurable threshold), the server skips calling Gemini and returns the exact reply: `"I don't know based on the available campus information."`
- [ ] When Gemini itself decides the provided passages do not answer the question and responds with that refusal phrase, the server returns the exact refusal phrase and removes all source citations (`sources: []`).
- [ ] No fake or unrelated source chips are ever displayed under an unknown reply.
- [ ] The assistant never invents fees, dates, policies, phone numbers, or emails not present in the retrieved passages or *(planned)* live events tool result.
