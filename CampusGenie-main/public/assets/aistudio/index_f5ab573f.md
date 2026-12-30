# CampusGenie: Planning Docs

An AI campus assistant for KLE Society's College of BCA, Gokak (name to be confirmed, see 07).

| File | What it answers |
|---|---|
| 01-product-requirements.md | What we build, for whom, what is cut |
| 02-technical-requirements.md | Stack, limits, security |
| 03-workflow-diagrams.md | How things flow |
| 04-frontend-documentation.md | Screens and design |
| 05-database-documentation.md | What is stored |
| 06-system-architecture.md | How the parts connect |
| 07-open-questions.md | What must be decided |
| 08-ai-studio-and-motionsites-guide.md | How to use both tools |

## Status
- Done: idea, GitHub repo, first Vercel deployment
- Now: planning (these docs)
- Next: answer the "blockers" in 07

## Build order
1. UI with sample data
2. Gemini chat
3. MongoDB (chat history)
4. FAQ and PDF retrieval with citations
5. Testing
6. Final check of the live site

Deploy after every step. The database comes before retrieval, because retrieval needs somewhere to search.
