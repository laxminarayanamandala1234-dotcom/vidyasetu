# VidyaSetu — Multi-User Student Learning Platform

**VidyaSetu** is a scalable, multi-user web learning workspace built with **Next.js (App Router), React, TypeScript, Tailwind CSS, and SQLite (WAL mode)** — with a drop-in **PostgreSQL / Supabase schema** ([`db/postgres-schema.sql`](db/postgres-schema.sql)) ready for cloud deployment.

## Features Implemented
- **Multi-User Isolation & Concurrent Access:**
  - Email & Mobile OTP registration/login (`POST /api/auth/request-otp`, `POST /api/auth/verify-otp`) with resend cooldown and HMAC-SHA256 HTTP-only session cookies (`vs_session`).
  - Auto-fills student profile details (name derived from email, email, default study preferences) after registration.
  - Every student's profile, study plan, focus logs, weak topics, chat messages, and game attempts are strictly isolated by `user_id`.
- **Stream & JNTUH R25 Regulation Scoping:**
  - **School (Classes 5th–10th):** Shows only the selected class's syllabus and notes.
  - **Intermediate (1st & 2nd Year — MPC / BiPC):** Shows year/group-scoped subjects plus JEE/EAMCET/NEET cross-links.
  - **Engineering (B.Tech — JNTUH R25):** Shows Year, Semester, and Regulation-scoped subjects (e.g., Matrices & Calculus, PPS in C, Data Structures, Python, DLCO, Java, OS, DBMS, DAA, CN, ML).
- **Exact-Topic Notes, 5/10-Mark Toggles, Diagrams & Programs:**
  - Strictly loads notes for the selected subject and topic.
  - **5-Mark Concise** vs **10-Mark Detailed** answer-depth toggle.
  - Interactive visual diagrams + Mermaid source view.
  - Full C / Python programs with sample I/O, time/space complexity, and interactive step-by-step execution & memory trace.
- **Smart Study Planner, Pomodoro Focus Timer & Weak-Topic Queue:**
  - Auto-generate timetable from daily hours or add custom blocks, mark complete, and run Pomodoro/custom focus sessions.
  - Wrong quiz answers or manual "Needs Revision" flags populate the Weak-Topic Queue with one-click refresher scheduling and `.md` export.
- **Multilingual AI Study Chat (Text + Voice):**
  - Switch between **English**, **తెలుగు (Telugu)**, and **हिन्दी (Hindi)**.
  - Voice input (`SpeechRecognition`) and read-aloud (`SpeechSynthesis`) with graceful browser fallbacks and clickable topic discovery links.
- **Stream-Filtered Game Arena & WhatsApp Sharing:**
  - Timed MCQ Arena & Coding Challenges (output prediction, bug-fix, code completion) + Live Multi-User Leaderboard.
  - One-tap **Share on WhatsApp** (`https://wa.me/?text=...` + Web Share API fallback) and public read-only snapshot links (`/share/[token]`).

## Local Setup & Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Environment Variables (`.env.local`)
- `SESSION_SECRET`: Secret key for HMAC session & OTP hashing.
- `GEMINI_API_KEY`: Optional Google Gemini API key to enrich multilingual chat answers (works offline/zero-key out of the box using the grounded curriculum engine).
- `LIVE_OTP_DELIVERY`: Set to `true` in production when wiring SMTP/SMS providers so `demoOtpPreview` is omitted from API responses.

## Maintaining & Extending Curriculum
1. Add new subjects or JNTUH R25 semesters in `src/data/syllabus-catalog.ts`.
2. Add rich curated 5/10-mark notes, diagrams, and step-by-step programs in `src/data/notes-content.ts`.
3. Add stream/topic-tagged MCQs and coding challenges in `src/data/games-bank.ts`.
