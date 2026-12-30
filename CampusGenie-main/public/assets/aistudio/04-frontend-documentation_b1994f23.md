# 04. Frontend Documentation

## Screens
| Screen | Contains |
|---|---|
| Chat (home) | Sidebar, persona selector, welcome text, suggested questions, messages with sources, input |
| FAQ | Category tabs: Admissions, Fees, Departments, Academics, Facilities, Events |
| Admin | Password, file picker, upload status, list of documents |

## Reusable parts
Sidebar, ChatWindow, ChatMessage, ChatInput, SourceList, PersonaSelector, FaqAccordion

## Look
- Dark navy sidebar, light workspace, blue accent
- One clean sans-serif font
- Rounded cards and message bubbles
- Subtle motion only. It is a tool, not a landing page
- On phones the sidebar becomes a menu

## States to design
- Empty: welcome and 4 suggested questions
- Waiting: typing indicator, send button disabled
- Error: what went wrong and a retry button
- Unknown: the "I don't know" reply, with no fake source
- Upload: progress, success, rejected file

## Order
Build all screens with SAMPLE data first. Connect the backend afterwards.
