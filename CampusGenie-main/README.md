# CampusGenie

An AI campus assistant for KLE Society's College of BCA, Gokak. It answers questions from college documents and FAQs, shows its sources, and says when it doesn't know.

## Features
- Streaming chat with history and Student/Faculty tone
- PDF and FAQ answers with citations
- English, Hindi and Kannada
- Personalised study planner and syllabus quiz
- Live campus events using Gemini function calling
- Anonymous unanswered-questions board
- Admin page for PDFs, FAQs and events
- Demo sign-in

## Tech Stack
Next.js, TypeScript, Tailwind CSS, Gemini API, Pinecone, MongoDB Atlas, Vercel

## How It Works
Question → Gemini embedding → Pinecone search → Gemini answer with sources → history saved in MongoDB

## Setup
1. Clone the repository and run `npm install`.
2. Create `.env.local` with: `GEMINI_API_KEY`, `MONGODB_URI`, `PINECONE_API_KEY`, `PINECONE_INDEX`, `ADMIN_PASSWORD`, `DEMO_EMAIL`, `DEMO_PASSWORD`, `SESSION_SECRET`
3. Create a Pinecone index (768 dimensions, cosine).
4. Run `npm run dev`.
5. Open `/admin` to load FAQs and upload documents.

## Note
This is a student project. Some content is SAMPLE data, so verify admissions, fees and dates with the college.

Login email: demo@email.com
Login password: password
