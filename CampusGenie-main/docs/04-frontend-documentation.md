# 04. Frontend Documentation

Updated to match the **actual** CampusGenie frontend, plus clearly marked **planned** additions.

## Current Screens (Implemented)

| Screen | Route | What it actually contains |
|---|---|---|
| Chat (home) | `/` | `AppShell` + `Sidebar` (with **New chat**, links to Chat, FAQ, Admin), `PersonaSelector` (Student / Faculty), welcome empty state with 4 persona-specific suggested questions, scrollable message list with `SourceList` citations, non-blocking history status banner, and `ChatInput` (500-char limit, Enter to send, disabled helper hint, 45s timeout). *Stage 1 Preview state bar has been removed.* |
| FAQ | `/faq` | Reads directly from `data/faqs.json` (13 `SAMPLE` entries), category filter tabs (`Admissions`, `Fees`, `Departments`, `Academics`, `Facilities`, `Events`), expandable `FaqAccordion` rows with `SAMPLE` badges. |
| Admin | `/admin` | `ADMIN_PASSWORD` input (show/hide, never stored in browser), PDF upload form with category picker, native `<label>` **Choose PDF** button + drag-and-drop dropzone (4 MB max, `.pdf` only, 0-byte rejection, indeterminate progress bar, 90s timeout), **Load FAQ entries into Atlas** button (`data/faqs.json`), and password-protected **Documents in MongoDB Atlas** table/list loaded on demand. |

## Planned Screens & UI Additions *(Not Built Yet)*

| Screen / Feature | Route | Planned contents |
|---|---|---|
| Study Planner *(Planned)* | `/planner` | Form for subjects (name, optional priority), exam dates, and daily free hours; **Generate timetable** action; structured weekly timetable grid (Monday–Sunday) responsive on desktop and phone; loading, validation, and retryable error states. Sidebar link to **Study Planner** will be added when built. |
| Streaming & Follow-up Chat UI *(Planned)* | `/` | Incremental token streaming into the assistant bubble as Gemini responds, plus visual support for multi-turn follow-up context within the active browser session. |
| Live Event Cards in Chat *(Planned)* | `/` | When Gemini uses the upcoming-events tool, display structured event details (title, date, time, venue) clearly tagged with `Live Events Database` (and `SAMPLE` if test data). |

## Current Reusable Components (`components/`)
- `AppShell.tsx` — responsive layout shell with mobile drawer header
- `Sidebar.tsx` — navigation links, brand header, **New chat** button
- `PersonaSelector.tsx` — Student / Faculty tone switcher (not access control)
- `ChatWindow.tsx` — chat state, session history loading/reset, `POST /api/chat` with 45s timeout
- `ChatMessage.tsx` — user, assistant, unknown-answer, and error-with-Retry bubbles
- `ChatInput.tsx` — auto-limited 500-char composer with disabled-reason hint
- `SourceList.tsx` — source & page citation chips under grounded answers
- `FaqView.tsx` & `FaqAccordion.tsx` — category tabs and expandable FAQ items
- `AdminView.tsx` — password input, drag-and-drop PDF upload, FAQ loader, protected document table

*Planned components (not created yet):* `PlannerForm.tsx`, `WeeklyTimetable.tsx`.

## Actual Visual Style
- Dark obsidian theme (`#000000` background, `#0b0b0e` cards/bubbles, subtle radial ambient backdrop and film grain overlay)
- High-contrast metallic white primary buttons (`.btn-solid`) and frosted dark secondary buttons (`.btn-ghost`)
- Fonts: **Inter** (UI and body) + **Instrument Serif** italic (editorial accents)
- Responsive layout: persistent left sidebar on desktop, collapsible slide-out menu on phones
- Reduced-motion respected via `prefers-reduced-motion`
- *Note: Earlier drafts described a dark-navy sidebar with a light workspace and blue accent; the app was restyled to the dark monochrome aesthetic above.*

## States Handled Today
- **Empty:** welcome heading and 4 suggested questions based on persona
- **Waiting:** animated typing indicator, composer & Send button disabled (45s timeout)
- **Error:** readable message (no secrets or stack traces) with **Retry** button
- **Unknown:** exact `"I don't know based on the available campus information."` reply with no source chips
- **History notice:** non-blocking amber banner if saved chat history cannot load/save
- **Upload:** idle, indeterminate progress bar, success summary (pages/chunks/replaced), rejected/error message
