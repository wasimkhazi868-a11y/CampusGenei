# 08. Using Google AI Studio and MotionSites

## Google AI Studio
It has two uses that matter here.

### A. Testing and API key (recommended)
1. Open aistudio.google.com and sign in.
2. Open the chat playground and choose Gemini 3.8 Flash.
3. Paste the assistant instructions from 06 into System instructions.
4. Paste a short SAMPLE campus text, then ask questions it can and cannot answer.
5. Adjust the instructions until it refuses unknown questions.
6. Use "Get API key" to create a key. Store it in .env.local and Vercel only.

### B. Build mode (only if your instructions require it)
It can import your GitHub repo: Build mode, the + button, Import from GitHub.

**Warning:** Google's guide says the sync then needs a force push, which overwrites the repo with AI Studio's version. Vercel may then deploy that version. So:
1. Make a full copy of the repo first (a separate repository is safest).
2. Import the copy, not the live one.
3. Give it documents 01 to 06 and ask for one feature at a time.
4. Review the changes before moving any of them into your real project.

## MotionSites (motionsites.ai)
It is a library of design prompts. You do not install it into your project.
1. Pick one design whose colours and layout are close to 04.
2. Copy its prompt.
3. Give it to your AI coding tool and add:
   - This is an existing Next.js App Router project using TypeScript and Tailwind.
   - Do not create a new project.
   - Use only the visual style for the chat screen. Keep the layout in 04.
   - Ask before adding any library.
4. Check it on a phone-sized screen, then commit.

Many of its prompts are for landing pages, so borrow the style and skip the large video hero sections. Lookalike sites with similar names exist, so check the address.
