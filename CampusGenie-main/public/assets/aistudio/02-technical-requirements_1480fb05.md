# 02. Technical Requirements

## Stack
| Part | Choice |
|---|---|
| App | Next.js App Router, TypeScript (frontend and backend in one project) |
| Styling | Tailwind CSS |
| Chat model | Gemini 3.8 Flash (free tier) |
| Embeddings | gemini-embedding-001 (free tier) |
| Database and search | MongoDB Atlas free cluster with Vector Search |
| PDF text | unpdf |
| Hosting | Vercel |

No separate Express server. No extra AI framework.

## Limits to design around
| Limit | Decision |
|---|---|
| Vercel accepts 4.5 MB per request by default | Cap PDF uploads at 4 MB |
| Atlas free cluster: 0.5 GB storage, 3 search indexes | One vector index, shared by FAQ and PDFs |
| Gemini free tier has per-project rate limits | Check yours in AI Studio. Show a friendly "try again" message |
| Free-tier prompts may be used to improve Google products | No private or student data |
| Scanned PDFs contain no selectable text | Use text PDFs only. Reject a file if no text is found |

## Security
- GEMINI_API_KEY, MONGODB_URI and ADMIN_PASSWORD stay on the server.
- Locally they live in .env.local, which is never committed. On Vercel they go in Environment Variables.
- The server checks the admin password on every upload. Hiding the button is not security.
- The persona selector is not access control. Never put faculty-only information in the knowledge base.
- If a key is ever pushed to GitHub, replace it. Deleting the line is not enough.

## Quality
- Works on phone and desktop.
- Every factual answer shows a source.
- Every failure shows a readable message.
