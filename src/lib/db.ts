import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", ".vidyasetu-data")
  : path.join(process.cwd(), ".vidyasetu-data");
const DB_PATH = path.join(DATA_DIR, "vidyasetu.db");

declare global {
  var __vidyaSetuDb: DatabaseSync | undefined;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      mobile TEXT UNIQUE,
      full_name TEXT NOT NULL DEFAULT '',
      username TEXT,
      password_hash TEXT,
      terms_accepted_at TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      mobile_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      identifier TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('email', 'mobile')),
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'auth',
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      user_agent TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      mobile TEXT NOT NULL DEFAULT '',
      date_of_birth TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '',
      guardian_name TEXT NOT NULL DEFAULT '',
      guardian_contact TEXT NOT NULL DEFAULT '',
      roll_number TEXT NOT NULL DEFAULT '',
      institution_name TEXT NOT NULL DEFAULT '',
      course_branch TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      stream TEXT NOT NULL CHECK (stream IN ('school', 'inter', 'engineering')) DEFAULT 'engineering',
      school_board TEXT NOT NULL DEFAULT 'TS',
      school_class TEXT NOT NULL DEFAULT '10',
      inter_board TEXT NOT NULL DEFAULT 'TGBIE',
      inter_year TEXT NOT NULL DEFAULT '1',
      inter_group TEXT NOT NULL DEFAULT 'MPC',
      eng_regulation TEXT NOT NULL DEFAULT 'JNTUH-R25',
      eng_year TEXT NOT NULL DEFAULT '1',
      eng_semester TEXT NOT NULL DEFAULT '1',
      eng_branch TEXT NOT NULL DEFAULT 'CSE',
      competitive_track TEXT NOT NULL DEFAULT 'none',
      education_level TEXT NOT NULL DEFAULT 'btech',
      tenth_percentage TEXT NOT NULL DEFAULT '',
      tenth_board TEXT NOT NULL DEFAULT '',
      tenth_hall_ticket TEXT NOT NULL DEFAULT '',
      inter_percentage TEXT NOT NULL DEFAULT '',
      wrote_competitive_exam INTEGER NOT NULL DEFAULT 0,
      competitive_exam_name TEXT NOT NULL DEFAULT '',
      competitive_exam_score TEXT NOT NULL DEFAULT '',
      registration_complete INTEGER NOT NULL DEFAULT 0,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      daily_study_hours REAL NOT NULL DEFAULT 4,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      xp INTEGER NOT NULL DEFAULT 0,
      streak_days INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS study_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_key TEXT NOT NULL DEFAULT 'general',
      day_label TEXT NOT NULL,
      start_time TEXT NOT NULL,
      duration_mins INTEGER NOT NULL,
      exam_track TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      topic_title TEXT NOT NULL,
      block_type TEXT NOT NULL DEFAULT 'study',
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_key TEXT NOT NULL DEFAULT 'general',
      subject_id TEXT NOT NULL,
      topic_title TEXT NOT NULL,
      planned_mins INTEGER NOT NULL,
      completed_mins INTEGER NOT NULL,
      mode TEXT NOT NULL DEFAULT 'pomodoro',
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      topic_title TEXT NOT NULL,
      answer_depth TEXT NOT NULL CHECK (answer_depth IN ('5mark', '10mark')) DEFAULT '5mark',
      custom_notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, topic_id)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_key TEXT NOT NULL DEFAULT 'general',
      language TEXT NOT NULL DEFAULT 'en',
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      suggested_topic_id TEXT,
      suggested_subject_id TEXT,
      suggested_topic_title TEXT,
      detected_domain TEXT,
      web_sources_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK (mode IN ('mcq', 'coding')),
      stream_key TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      score INTEGER NOT NULL,
      total INTEGER NOT NULL,
      xp_earned INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      streak_best INTEGER NOT NULL DEFAULT 0,
      score_points INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      wrong_count INTEGER NOT NULL DEFAULT 0,
      skipped_count INTEGER NOT NULL DEFAULT 0,
      stars INTEGER NOT NULL DEFAULT 0,
      game_level INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_level_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      track_key TEXT NOT NULL,
      game_level INTEGER NOT NULL CHECK (game_level BETWEEN 1 AND 10),
      best_stars INTEGER NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 5),
      best_score INTEGER NOT NULL DEFAULT 0,
      unlocked INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, track_key, game_level)
    );

    CREATE TABLE IF NOT EXISTS daily_exams (
      id TEXT PRIMARY KEY,
      exam_date TEXT NOT NULL,
      stream_key TEXT NOT NULL,
      stream_label TEXT NOT NULL,
      title TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      total_marks INTEGER NOT NULL,
      questions_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (exam_date, stream_key)
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      daily_exam_id TEXT NOT NULL REFERENCES daily_exams(id) ON DELETE CASCADE,
      exam_date TEXT NOT NULL,
      stream_key TEXT NOT NULL,
      is_official INTEGER NOT NULL DEFAULT 1 CHECK (is_official IN (0, 1)),
      answers_json TEXT NOT NULL,
      marks_obtained INTEGER NOT NULL,
      total_marks INTEGER NOT NULL,
      written_marks INTEGER,
      written_total_marks INTEGER,
      oral_marks INTEGER NOT NULL DEFAULT 0,
      oral_total_marks INTEGER NOT NULL DEFAULT 0,
      oral_review_json TEXT NOT NULL DEFAULT '[]',
      percentage REAL NOT NULL,
      grade TEXT NOT NULL,
      grade_point INTEGER NOT NULL,
      passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      unanswered_count INTEGER NOT NULL,
      time_taken_sec INTEGER NOT NULL DEFAULT 0,
      tab_switch_count INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shared_snapshots (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('note', 'plan', 'program', 'challenge')),
      title TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS custom_syllabi (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_key TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      source_filename TEXT NOT NULL DEFAULT '',
      subject_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, stream_key, subject_id)
    );

    CREATE TABLE IF NOT EXISTS custom_topic_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_key TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      note_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, stream_key, topic_id)
    );

    CREATE INDEX IF NOT EXISTS idx_study_plans_user ON study_plans(user_id);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_game_attempts_user ON game_attempts(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_game_level_progress_user_track ON game_level_progress(user_id, track_key);
    CREATE INDEX IF NOT EXISTS idx_daily_exams_date_stream ON daily_exams(exam_date, stream_key);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_exam_attempts_official_daily
      ON exam_attempts(user_id, exam_date, stream_key) WHERE is_official = 1;
    CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_official
      ON exam_attempts(user_id, is_official, submitted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_custom_syllabi_user_stream ON custom_syllabi(user_id, stream_key);
    CREATE INDEX IF NOT EXISTS idx_custom_notes_user_topic ON custom_topic_notes(user_id, topic_id);
  `);

  // Safe migrations for existing databases
  const userCols = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!userCols.some((c) => c.name === "username")) {
    db.exec("ALTER TABLE users ADD COLUMN username TEXT;");
  }
  if (!userCols.some((c) => c.name === "password_hash")) {
    db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT;");
  }
  if (!userCols.some((c) => c.name === "terms_accepted_at")) {
    db.exec("ALTER TABLE users ADD COLUMN terms_accepted_at TEXT;");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE) WHERE username IS NOT NULL AND username <> '';"
  );

  const cols = db.prepare("PRAGMA table_info(student_profiles)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "date_of_birth")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN date_of_birth TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "gender")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN gender TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "guardian_name")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN guardian_name TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "guardian_contact")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN guardian_contact TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "inter_board")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN inter_board TEXT NOT NULL DEFAULT 'TGBIE';");
  }
  if (!cols.some((c) => c.name === "school_board")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN school_board TEXT NOT NULL DEFAULT 'TS';");
  }
  if (!cols.some((c) => c.name === "roll_number")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN roll_number TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "institution_name")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN institution_name TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "course_branch")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN course_branch TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "bio")) {
    db.exec("ALTER TABLE student_profiles ADD COLUMN bio TEXT NOT NULL DEFAULT '';");
  }
  for (const [name, declaration] of [
    ["education_level", "TEXT NOT NULL DEFAULT 'btech'"],
    ["tenth_percentage", "TEXT NOT NULL DEFAULT ''"],
    ["tenth_board", "TEXT NOT NULL DEFAULT ''"],
    ["tenth_hall_ticket", "TEXT NOT NULL DEFAULT ''"],
    ["inter_percentage", "TEXT NOT NULL DEFAULT ''"],
    ["wrote_competitive_exam", "INTEGER NOT NULL DEFAULT 0"],
    ["competitive_exam_name", "TEXT NOT NULL DEFAULT ''"],
    ["competitive_exam_score", "TEXT NOT NULL DEFAULT ''"],
    ["registration_complete", "INTEGER NOT NULL DEFAULT 0"],
  ]) {
    if (!cols.some((c) => c.name === name)) {
      db.exec(`ALTER TABLE student_profiles ADD COLUMN ${name} ${declaration};`);
    }
  }
  const chatCols = db.prepare("PRAGMA table_info(chat_messages)").all() as { name: string }[];
  if (!chatCols.some((c) => c.name === "detected_domain")) {
    db.exec("ALTER TABLE chat_messages ADD COLUMN detected_domain TEXT;");
  }
  if (!chatCols.some((c) => c.name === "web_sources_json")) {
    db.exec("ALTER TABLE chat_messages ADD COLUMN web_sources_json TEXT;");
  }
  if (!chatCols.some((c) => c.name === "stream_key")) {
    db.exec("ALTER TABLE chat_messages ADD COLUMN stream_key TEXT NOT NULL DEFAULT 'general';");
  }
  const chatTableSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'chat_messages'")
    .get() as { sql?: string } | undefined;
  if (chatTableSql?.sql && /CHECK\s*\(\s*language\s+IN/i.test(chatTableSql.sql)) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE chat_messages_new (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        stream_key TEXT NOT NULL DEFAULT 'general',
        language TEXT NOT NULL DEFAULT 'en',
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        suggested_topic_id TEXT,
        suggested_subject_id TEXT,
        suggested_topic_title TEXT,
        detected_domain TEXT,
        web_sources_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO chat_messages_new (id, user_id, stream_key, language, role, content, suggested_topic_id, suggested_subject_id, suggested_topic_title, detected_domain, web_sources_json, created_at)
      SELECT id, user_id, stream_key, language, role, content, suggested_topic_id, suggested_subject_id, suggested_topic_title, detected_domain, web_sources_json, created_at
      FROM chat_messages;
      DROP TABLE chat_messages;
      ALTER TABLE chat_messages_new RENAME TO chat_messages;
      CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id, created_at);
      PRAGMA foreign_keys = ON;
    `);
  }
  const profileTableSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'student_profiles'")
    .get() as { sql?: string } | undefined;
  if (profileTableSql?.sql && /CHECK\s*\(\s*preferred_language\s+IN/i.test(profileTableSql.sql)) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE student_profiles_new (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        mobile TEXT NOT NULL DEFAULT '',
        date_of_birth TEXT NOT NULL DEFAULT '',
        gender TEXT NOT NULL DEFAULT '',
        guardian_name TEXT NOT NULL DEFAULT '',
        guardian_contact TEXT NOT NULL DEFAULT '',
        roll_number TEXT NOT NULL DEFAULT '',
        institution_name TEXT NOT NULL DEFAULT '',
        course_branch TEXT NOT NULL DEFAULT '',
        bio TEXT NOT NULL DEFAULT '',
        stream TEXT NOT NULL CHECK (stream IN ('school', 'inter', 'engineering')) DEFAULT 'engineering',
        school_board TEXT NOT NULL DEFAULT 'TS',
        school_class TEXT NOT NULL DEFAULT '10',
        inter_board TEXT NOT NULL DEFAULT 'TGBIE',
        inter_year TEXT NOT NULL DEFAULT '1',
        inter_group TEXT NOT NULL DEFAULT 'MPC',
        eng_regulation TEXT NOT NULL DEFAULT 'JNTUH-R25',
        eng_year TEXT NOT NULL DEFAULT '1',
        eng_semester TEXT NOT NULL DEFAULT '1',
        eng_branch TEXT NOT NULL DEFAULT 'CSE',
        competitive_track TEXT NOT NULL DEFAULT 'none',
        education_level TEXT NOT NULL DEFAULT 'btech',
        tenth_percentage TEXT NOT NULL DEFAULT '',
        tenth_board TEXT NOT NULL DEFAULT '',
        tenth_hall_ticket TEXT NOT NULL DEFAULT '',
        inter_percentage TEXT NOT NULL DEFAULT '',
        wrote_competitive_exam INTEGER NOT NULL DEFAULT 0,
        competitive_exam_name TEXT NOT NULL DEFAULT '',
        competitive_exam_score TEXT NOT NULL DEFAULT '',
        registration_complete INTEGER NOT NULL DEFAULT 0,
        preferred_language TEXT NOT NULL DEFAULT 'en',
        daily_study_hours REAL NOT NULL DEFAULT 4,
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        xp INTEGER NOT NULL DEFAULT 0,
        streak_days INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO student_profiles_new (
        user_id, full_name, email, mobile, date_of_birth, gender, guardian_name, guardian_contact,
        roll_number, institution_name, course_branch, bio, stream, school_board, school_class,
        inter_board, inter_year, inter_group, eng_regulation, eng_year, eng_semester, eng_branch,
        competitive_track, education_level, tenth_percentage, tenth_board, tenth_hall_ticket,
        inter_percentage, wrote_competitive_exam, competitive_exam_name, competitive_exam_score,
        registration_complete, preferred_language, daily_study_hours, onboarding_completed, xp, streak_days, updated_at
      )
      SELECT
        user_id, full_name, email, mobile, date_of_birth, gender, guardian_name, guardian_contact,
        roll_number, institution_name, course_branch, bio, stream, school_board, school_class,
        inter_board, inter_year, inter_group, eng_regulation, eng_year, eng_semester, eng_branch,
        competitive_track, education_level, tenth_percentage, tenth_board, tenth_hall_ticket,
        inter_percentage, wrote_competitive_exam, competitive_exam_name, competitive_exam_score,
        registration_complete, preferred_language, daily_study_hours, onboarding_completed, xp, streak_days, updated_at
      FROM student_profiles;
      DROP TABLE student_profiles;
      ALTER TABLE student_profiles_new RENAME TO student_profiles;
      PRAGMA foreign_keys = ON;
    `);
  }
  const gameAttemptCols = db.prepare("PRAGMA table_info(game_attempts)").all() as { name: string }[];
  for (const [name, declaration] of [
    ["score_points", "INTEGER NOT NULL DEFAULT 0"],
    ["correct_count", "INTEGER NOT NULL DEFAULT 0"],
    ["wrong_count", "INTEGER NOT NULL DEFAULT 0"],
    ["skipped_count", "INTEGER NOT NULL DEFAULT 0"],
    ["stars", "INTEGER NOT NULL DEFAULT 0"],
    ["game_level", "INTEGER"],
  ]) {
    if (!gameAttemptCols.some((column) => column.name === name)) {
      db.exec(`ALTER TABLE game_attempts ADD COLUMN ${name} ${declaration};`);
    }
  }
  const planCols = db.prepare("PRAGMA table_info(study_plans)").all() as { name: string }[];
  if (!planCols.some((c) => c.name === "stream_key")) {
    db.exec("ALTER TABLE study_plans ADD COLUMN stream_key TEXT NOT NULL DEFAULT 'general';");
  }
  const focusCols = db.prepare("PRAGMA table_info(focus_sessions)").all() as { name: string }[];
  if (!focusCols.some((c) => c.name === "stream_key")) {
    db.exec("ALTER TABLE focus_sessions ADD COLUMN stream_key TEXT NOT NULL DEFAULT 'general';");
  }
  const examAttemptCols = db.prepare("PRAGMA table_info(exam_attempts)").all() as { name: string }[];
  for (const [name, declaration] of [
    ["written_marks", "INTEGER"],
    ["written_total_marks", "INTEGER"],
    ["oral_marks", "INTEGER NOT NULL DEFAULT 0"],
    ["oral_total_marks", "INTEGER NOT NULL DEFAULT 0"],
    ["oral_review_json", "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    if (!examAttemptCols.some((c) => c.name === name)) {
      db.exec(`ALTER TABLE exam_attempts ADD COLUMN ${name} ${declaration};`);
    }
  }

  seedLeaderboardPeers(db);
}

function seedLeaderboardPeers(db: DatabaseSync) {
  const existing = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE id LIKE 'seed-peer-%'")
    .get() as { cnt: number };

  if (existing.cnt > 0) return;

  const peers = [
    {
      id: "seed-peer-1",
      email: "ananya.sharma@vidyasetu.demo",
      mobile: "9000000101",
      name: "Ananya S.",
      stream: "engineering",
      schoolClass: "10",
      interYear: "1",
      interGroup: "MPC",
      engYear: "1",
      engSemester: "2",
      comp: "gate",
      xp: 640,
      acc: 92,
    },
    {
      id: "seed-peer-2",
      email: "karthik.reddy@vidyasetu.demo",
      mobile: "9000000102",
      name: "Karthik R.",
      stream: "inter",
      schoolClass: "10",
      interYear: "2",
      interGroup: "MPC",
      engYear: "1",
      engSemester: "1",
      comp: "eamcet",
      xp: 520,
      acc: 88,
    },
    {
      id: "seed-peer-3",
      email: "meghna.patel@vidyasetu.demo",
      mobile: "9000000103",
      name: "Meghna P.",
      stream: "school",
      schoolClass: "10",
      interYear: "1",
      interGroup: "BiPC",
      engYear: "1",
      engSemester: "1",
      comp: "neet",
      xp: 470,
      acc: 85,
    },
  ];

  const insertUser = db.prepare(
    "INSERT OR IGNORE INTO users (id, email, mobile, full_name, email_verified, mobile_verified) VALUES (?, ?, ?, ?, 1, 1)"
  );
  const insertProfile = db.prepare(`
    INSERT OR IGNORE INTO student_profiles (
      user_id, full_name, email, mobile, stream, school_class, inter_year, inter_group,
      eng_regulation, eng_year, eng_semester, eng_branch, competitive_track,
      preferred_language, daily_study_hours, onboarding_completed, xp, streak_days
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'JNTUH-R25', ?, ?, 'CSE', ?, 'en', 4, 1, ?, 5)
  `);
  const insertGame = db.prepare(`
    INSERT OR IGNORE INTO game_attempts (id, user_id, mode, stream_key, subject_id, topic_id, score, total, xp_earned, accuracy, streak_best)
    VALUES (?, ?, 'mcq', ?, 'seed', 'seed-topic', 9, 10, ?, ?, 6)
  `);

  for (const p of peers) {
    insertUser.run(p.id, p.email, p.mobile, p.name);
    insertProfile.run(
      p.id,
      p.name,
      p.email,
      p.mobile,
      p.stream,
      p.schoolClass,
      p.interYear,
      p.interGroup,
      p.engYear,
      p.engSemester,
      p.comp,
      p.xp
    );
    insertGame.run(`seed-game-${p.id}`, p.id, p.stream, p.xp, p.acc);
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__vidyaSetuDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initializeSchema(db);
    globalThis.__vidyaSetuDb = db;
  }
  return globalThis.__vidyaSetuDb;
}
