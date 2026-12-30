# 05. Database Documentation

## chunks (all searchable knowledge)
| Field | Meaning |
|---|---|
| text | The passage |
| source | Document name or "FAQ" |
| page | Page number (empty for FAQ) |
| category | Admissions, Fees and so on |
| embedding | Numbers used for meaning search (768 values) |
| isSample | True for made-up data |
| addedAt | Date added |

## messages (chat history)
| Field | Meaning |
|---|---|
| sessionId | Random ID kept in the visitor's browser |
| role | user or assistant |
| text | Message |
| sources | Citations shown with the answer |
| timestamp | Time sent |

## Search index
One vector index on chunks.embedding, using cosine similarity. Its size must match the embedding size (768).

## Rules
- Uploading a document with the same name replaces its old chunks.
- Changing the embedding model means re-creating every embedding.
- No names, roll numbers or other personal details.
- The FAQ page reads from a FAQ file in the project. The same file is loaded into chunks, so there is one place to edit.
