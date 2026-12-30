# VidyaSetu — Multi-User System Architecture, Database Schema & Folder Structure

## 1. Multi-User System Architecture

VidyaSetu is architected as a **stateless Next.js App Router + TypeScript** platform backed by a **user-isolated persistence layer** so thousands of students can register, verify via OTP, study, generate notes, plan schedules, chat in English/Telugu/Hindi, and compete in MCQ/Coding games simultaneously with zero cross-user data leakage.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         Client Browsers (Mobile / Desktop)                   │
│  Student A Session          Student B Session          Public Viewer (/share) │
└────────────┬───────────────────────┬──────────────────────────┬──────────────┘
             │ HTTP-only Cookie      │ HTTP-only Cookie         │ Read-Only Token
             ▼                       ▼                          ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Next.js App Router API & Middleware Layer                    │
│  • Stateless Auth Guard (HMAC-SHA256 Session Token + DB Session Verification)│
│  • Sliding-Window Rate Limiter (per IP + per User ID on OTP/Chat/API)        │
│  • Strict Tenant/User Isolation (all mutations & private reads scoped by     │
│    authenticated session.userId — never trusting client-supplied userId)       │
│  • Shared Curriculum Cache (immutable syllabus/R25/JEE/NEET/School index)    │
└────────────┬───────────────────────────────────────┬─────────────────────────┘
             │                                       │
             ▼                                       ▼
┌─────────────────────────────────┐    ┌───────────────────────────────────────┐
│  Repository Abstraction Layer   │    │  Curriculum & Multilingual Engine     │
│  • SQLite WAL Mode (built-in    │    │  • Scoped Syllabus Resolver           │
│    node:sqlite, zero setup)     │    │  • 5-Mark / 10-Mark Note Formatter    │
│  • Drop-in PostgreSQL/Supabase  │    │  • Diagram & Code Trace Synthesizer   │
│    adapter (db/postgres.sql)    │    │  • EN / TE / HI Study Chat & Voice    │
└─────────────────────────────────┘    └───────────────────────────────────────┘
```

### Concurrency, Isolation & Security Guarantees
1. **User Isolation:** Every private table (`study_profiles`, `study_plans`, `focus_sessions`, `saved_notes`, `weak_topics`, `chat_messages`, `game_attempts`) carries a `user_id` foreign key. Every API handler extracts `userId` exclusively from the verified server session cookie (`vs_session`), returning `401` if absent or expired.
2. **Concurrent DB Access:** SQLite runs in **WAL (Write-Ahead Logging)** mode with `busy_timeout = 5000` so concurrent reads and writes from simultaneous student sessions proceed cleanly without locking errors; the repository interface maps 1:1 to PostgreSQL/Supabase (`db/postgres-schema.sql`) for horizontal cloud scaling.
3. **Public & Shareable Links:** Students can generate immutable read-only snapshot links (`/share/[token]`) stored in `shared_snapshots` without exposing their private workspace or session.
4. **Caching & Rate Limits:** Shared syllabus/notes catalog endpoints return cacheable responses (`stale-while-revalidate`), while user-specific workspace endpoints enforce `Cache-Control: private, no-store`. Auth/OTP and chat routes enforce per-identifier rate limiting.

---

## 2. Database Schema (Relational — SQLite & PostgreSQL Ready)

| Table | Purpose | Key Columns & Isolation |
|---|---|---|
| `users` | Registered student accounts (Email & Mobile) | `id (PK)`, `email (UNIQUE)`, `mobile (UNIQUE)`, `full_name`, `email_verified`, `mobile_verified`, `created_at` |
| `otp_codes` | Email/Mobile OTP verification tokens | `id (PK)`, `identifier`, `channel (email/mobile)`, `code_hash`, `purpose`, `attempts`, `expires_at`, `consumed` |
| `sessions` | Multi-device concurrent session tracking | `id (PK)`, `user_id (FK)`, `token_hash (UNIQUE)`, `user_agent`, `expires_at`, `created_at` |
| `student_profiles` | Stream, class/year/sem, JNTUH R25 regulation, auto-filled metadata | `user_id (PK/FK)`, `full_name`, `email`, `mobile`, `stream (school/inter/engineering)`, `school_class`, `inter_year`, `inter_group`, `eng_regulation`, `eng_year`, `eng_semester`, `eng_branch`, `competitive_track`, `preferred_language`, `daily_study_hours`, `onboarding_completed`, `xp`, `streak_days` |
| `study_plans` | Daily/weekly time-allocated study blocks | `id (PK)`, `user_id (FK)`, `day_label`, `start_time`, `duration_mins`, `exam_track`, `subject_id`, `topic_title`, `block_type`, `completed`, `created_at` |
| `focus_sessions` | Pomodoro / custom timer execution logs | `id (PK)`, `user_id (FK)`, `subject_id`, `topic_title`, `planned_mins`, `completed_mins`, `mode`, `completed_at` |
| `saved_notes` | Student-generated/bookmarked topic notes & exports | `id (PK)`, `user_id (FK)`, `subject_id`, `topic_id`, `topic_title`, `answer_depth (5mark/10mark)`, `custom_notes`, `updated_at` |
| `weak_topics` | Auto-flagged (wrong MCQs) & manually marked revision topics | `id (PK)`, `user_id (FK)`, `stream_key`, `subject_id`, `topic_id`, `topic_title`, `reason`, `miss_count`, `status (needs_revision/resolved)`, `last_flagged_at` |
| `chat_messages` | Multilingual (EN/TE/HI) AI study chat history per user | `id (PK)`, `user_id (FK)`, `language`, `role (user/assistant)`, `content`, `suggested_topic_id`, `created_at` |
| `game_attempts` | Stream-filtered MCQ & coding challenge scores | `id (PK)`, `user_id (FK)`, `mode (mcq/coding)`, `stream_key`, `subject_id`, `topic_id`, `score`, `total`, `xp_earned`, `accuracy`, `streak_best`, `created_at` |
| `shared_snapshots` | Public read-only share links for notes, plans, programs, & challenges | `token (PK)`, `user_id (FK)`, `author_name`, `kind`, `title`, `payload_json`, `views`, `created_at` |

---

## 3. Folder Structure

```text
VidyaSetu/
├── ARCHITECTURE.md                  # Architecture, DB schema & folder layout
├── README.md                        # Setup, deployment & extension guide
├── package.json                     # Next.js 16, React 19, TypeScript, Tailwind, Lucide
├── next.config.ts                   # Next.js configuration
├── db/
│   └── postgres-schema.sql          # Production PostgreSQL / Supabase DDL
├── src/
│   ├── app/
│   │   ├── layout.tsx               # Root layout, crisp typography & theme metadata
│   │   ├── globals.css              # Tailwind v4 design tokens & custom animations
│   │   ├── page.tsx                 # Main VidyaSetu multi-user learning workspace
│   │   ├── share/[token]/page.tsx   # Public read-only shared notes/plan/challenge page
│   │   └── api/
│   │       ├── health/route.ts      # Health check & concurrency readiness
│   │       ├── auth/
│   │       │   ├── request-otp/route.ts
│   │       │   ├── verify-otp/route.ts
│   │       │   ├── session/route.ts
│   │       │   └── logout/route.ts
│   │       ├── profile/route.ts     # Auto-filled profile & stream/regulation setup
│   │       ├── syllabus/route.ts    # Scoped syllabus + exact topic notes/diagrams/programs
│   │       ├── planner/route.ts     # Study timetable CRUD + auto-scheduler + focus logs
│   │       ├── weak-topics/route.ts # Weak-topic tracking & refresher scheduling
│   │       ├── chat/route.ts        # Multilingual (EN/TE/HI) topic discovery & tutor
│   │       ├── games/route.ts       # Stream-filtered MCQ/coding drills + leaderboard
│   │       └── share/route.ts       # Public read-only snapshot creation
│   ├── lib/
│   │   ├── db.ts                    # SQLite WAL database initialization & schema migration
│   │   ├── auth.ts                  # HMAC session tokens, OTP hashing, user isolation guards
│   │   ├── rate-limit.ts            # Sliding-window rate limiter
│   │   ├── cache.ts                 # Shared curriculum LRU/TTL cache
│   │   ├── whatsapp.ts              # WhatsApp (wa.me + Web Share API) message builders
│   │   ├── ai-tutor.ts              # Multilingual EN/TE/HI study chat & topic resolver
│   │   └── types.ts                 # Shared TypeScript interfaces
│   ├── data/
│   │   ├── syllabus-catalog.ts      # Scoped streams: School (5-10), Inter (1-2), Competitive, JNTUH R25
│   │   ├── notes-content.ts         # 5-mark/10-mark notes, diagrams, programs & execution traces
│   │   └── games-bank.ts            # Stream/subject-filtered MCQ & Coding challenges
│   └── components/
│       ├── AuthOnboarding.tsx       # Email/Mobile OTP auth, auto-fill review & stream wizard
│       ├── SyllabusWorkspace.tsx    # Strict scoped syllabus, subject switcher, notes & programs
│       ├── DiagramRenderer.tsx      # Clean interactive SVG flow & architecture diagrams
│       ├── ProgramExplainer.tsx     # Code viewer + step-by-step trace & complexity table
│       ├── StudyPlannerTimer.tsx    # Smart planner + Pomodoro/custom focus timer
│       ├── WeakTopicsPanel.tsx      # Revision queue, refresher scheduler & exportable sheets
│       ├── StudyChatBox.tsx         # Multilingual (EN/TE/HI) text + voice study chat
│       ├── GameArena.tsx            # Scoped MCQ & Coding game modes + live leaderboard
│       ├── WhatsAppShareButton.tsx  # One-tap WhatsApp & public link sharing
│       └── Navbar.tsx               # Responsive navigation & user switcher/status bar
```
