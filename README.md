# VidyaSetu — Multi-User Student Learning Platform

**VidyaSetu** is a scalable, multi-user web learning workspace built with **Next.js (App Router), React, TypeScript, Tailwind CSS, and SQLite (WAL mode)** — with a drop-in **PostgreSQL / Supabase schema** ([`db/postgres-schema.sql`](db/postgres-schema.sql)) ready for cloud deployment.

> **Vercel storage limitation:** The current runtime uses a local SQLite database under `/tmp/.vidyasetu-data` on Vercel. That filesystem is ephemeral and isolated per function instance; the PostgreSQL schema files are not a runtime adapter. Profile and learning data are therefore not durable or consistently shared across Vercel instances until the APIs are migrated to a shared database.

## Features Implemented
- **Multi-User Isolation & Concurrent Access:**
  - Email OTP registration/login with Supabase Auth (or Resend email fallback), a 30-second resend cooldown, and HMAC-SHA256 HTTP-only session cookies (`vs_session`).
  - Phone OTP remains marked as coming soon until an SMS provider is configured.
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
- **Official Updates & Admin Review:**
  - Syllabus and exam updates are collected only from configured HTTPS RSS/Atom feeds, public YouTube channel feeds, and the protected Telegram webhook.
  - Every imported item stays pending until an authorized administrator reviews, edits, approves, or rejects it.
  - Apply [`supabase/updates_schema.sql`](supabase/updates_schema.sql) in the Supabase SQL Editor before enabling update sync.

## Local Setup & Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Environment Variables (`.env.local`)
- `SESSION_SECRET`: Secret key for HMAC session & OTP hashing.
- Email OTP uses `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) when available. In Supabase Auth, configure the email OTP template to include `{{ .Token }}` so users receive the six-digit code.
- If Supabase Auth is not configured, set `RESEND_API_KEY` and `EMAIL_FROM` to deliver codes through Resend.
- On localhost in development, Email OTP is generated locally and shown in the login screen (also logged as `[DEV OTP]`); use **Continue as Guest / Skip Login (Dev)** to enter without signing in.
- Phone OTP can use `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`, or `FAST2SMS_API_KEY`; outside localhost development, Supabase Auth SMS is used when configured and neither SMS provider is set. On localhost in development with no SMS provider, a test code is logged as `[DEV PHONE OTP]` and shown in the login screen.
- `GEMINI_API_KEY`: Optional Google Gemini API key to enrich multilingual chat answers (works offline/zero-key out of the box using the grounded curriculum engine).
- `OFFICIAL_RSS_FEEDS`: Optional JSON array of trusted HTTPS feed objects (`url`, `label`, and optional `exam_tag`, `board`, `subject`).
- `YOUTUBE_CHANNEL_IDS`: Optional comma-separated official YouTube channel IDs; their public Atom feeds can sync without `YOUTUBE_API_KEY`.
- `CRON_SECRET`: Required to authorize the daily `/api/cron/sync-updates` schedule in `vercel.json`.
- `TELEGRAM_WEBHOOK_SECRET`: Required Telegram webhook secret-token header; optionally restrict accepted channels with `TELEGRAM_CHANNEL_IDS`.
- `ADMIN_EMAILS`: Comma-separated admin email allowlist. Admin endpoints require a verified Supabase Auth access token/session and do not trust the app's local profile cookie.
- `VIDYASETU_YOUTUBE_URL`, `VIDYASETU_TELEGRAM_URL`, `VIDYASETU_INSTAGRAM_URL`, `VIDYASETU_X_URL`, `VIDYASETU_LINKEDIN_URL`: Optional official public links shown only when they are valid HTTPS URLs on the matching social domain.
- Coding Lab server-language execution uses the configured `CODE_RUNNER_URL`/`CODE_RUNNER_PROVIDER`, then remote Judge0 CE, Piston, and Wandbox fallbacks. These remote services are required for server languages; HTML/CSS/JavaScript/XML/JSON continue to run in the browser. There is no local process or Docker runner.

## Maintaining & Extending Curriculum
1. Add new subjects or JNTUH R25 semesters in `src/data/syllabus-catalog.ts`.
2. Add rich curated 5/10-mark notes, diagrams, and step-by-step programs in `src/data/notes-content.ts`.
3. Add stream/topic-tagged MCQs and coding challenges in `src/data/games-bank.ts`.
