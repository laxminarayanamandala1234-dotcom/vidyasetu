import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { StudentProfile } from "./types";

export const SESSION_COOKIE_NAME = "vs_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const SESSION_REFRESH_THRESHOLD_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production.");
  }
  return "vidyasetu-dev-hmac-secret-change-in-prod";
}

export function hashValue(value: string): string {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("hex");
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Student";
  const cleaned = local
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, "")
    .trim();
  if (!cleaned) return "VidyaSetu Student";
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function normalizeIdentifier(identifier: string, channel: "email" | "mobile"): string {
  const trimmed = identifier.trim();
  if (channel === "email") {
    return trimmed.toLowerCase();
  }
  const digits = trimmed.replace(/\D/g, "");
  return digits.length > 10 && digits.startsWith("91") ? digits.slice(-10) : digits;
}

export function isValidIdentifier(identifier: string, channel: "email" | "mobile"): boolean {
  if (channel === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  }
  return /^[6-9]\d{9}$/.test(identifier) || /^\d{10}$/.test(identifier);
}

export function createSessionForUser(userId: string, userAgent = ""): string {
  const expiresAtMs = Date.now() + SESSION_TTL_SECONDS * 1000;
  const expiresAt = new Date(expiresAtMs).toISOString();
  const payload = `${userId}.${expiresAtMs}`;
  const sig = hashValue(payload);
  const rawToken = `${payload}.${sig}`;

  // Local SQLite / dev backup (fails safely on ephemeral serverless /tmp)
  try {
    const db = getDb();
    const tokenHash = hashValue(rawToken);
    const id = crypto.randomUUID();
    db.prepare(
      "INSERT INTO sessions (id, user_id, token_hash, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)"
    ).run(id, userId, tokenHash, userAgent.slice(0, 200), expiresAt);
  } catch (err) {
    console.warn("SQLite session backup skipped:", err);
  }

  return rawToken;
}

export function revokeSessionToken(rawToken: string): void {
  try {
    const db = getDb();
    const tokenHash = hashValue(rawToken);
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
  } catch {
    // Ignore on ephemeral serverless /tmp
  }
}

export async function getAuthenticatedUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  // 1. Fast, permanent stateless verification (never fails on Vercel /tmp reset)
  const parts = rawToken.split(".");
  if (parts.length === 3) {
    const [userId, expiresAtStr, sig] = parts;
    const expiresAtMs = Number(expiresAtStr);
    const expectedSig = hashValue(`${userId}.${expiresAtStr}`);
    if (
      userId &&
      Number.isFinite(expiresAtMs) &&
      expiresAtMs > Date.now() &&
      sig.length === expectedSig.length &&
      crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      if (expiresAtMs - Date.now() < SESSION_REFRESH_THRESHOLD_SECONDS * 1000) {
        const refreshedToken = createSessionForUser(userId);
        cookieStore.set(SESSION_COOKIE_NAME, refreshedToken, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: SESSION_TTL_SECONDS,
          secure: process.env.NODE_ENV === "production",
        });
        revokeSessionToken(rawToken);
      }
      return userId;
    }
    return null;
  }

  // 2. Fallback for any old SQLite tokens
  try {
    const db = getDb();
    const tokenHash = hashValue(rawToken);
    const row = db
      .prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?")
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
      return null;
    }

    return row.user_id;
  } catch {
    return null;
  }
}

export function getProfileByUserId(userId: string): StudentProfile | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT student_profiles.*, users.username, users.email AS verified_email
       FROM student_profiles
       LEFT JOIN users ON users.id = student_profiles.user_id
       WHERE student_profiles.user_id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    userId: String(row.user_id),
    fullName: String(row.full_name),
    email: String(row.verified_email || row.email || ""),
    mobile: String(row.mobile || ""),
    dateOfBirth: String(row.date_of_birth || ""),
    gender: String(row.gender || ""),
    guardianName: String(row.guardian_name || ""),
    guardianContact: String(row.guardian_contact || ""),
    username: String(row.username || ""),
    rollNumber: String(row.roll_number || ""),
    institutionName: String(row.institution_name || ""),
    courseBranch: String(row.course_branch || ""),
    bio: String(row.bio || ""),
    stream: (row.stream as StudentProfile["stream"]) || "engineering",
    schoolBoard: (row.school_board as StudentProfile["schoolBoard"]) || "TS",
    schoolClass: String(row.school_class || "10"),
    interBoard: (row.inter_board as StudentProfile["interBoard"]) || "TGBIE",
    interYear: String(row.inter_year || "1"),
    interGroup: (row.inter_group as StudentProfile["interGroup"]) || "MPC",
    engRegulation: String(row.eng_regulation || "JNTUH-R25"),
    engYear: String(row.eng_year || "1"),
    engSemester: String(row.eng_semester || "1"),
    engBranch: String(row.eng_branch || "CSE"),
    competitiveTrack: (row.competitive_track as StudentProfile["competitiveTrack"]) || "none",
    educationLevel: (row.education_level as StudentProfile["educationLevel"]) || (
      row.stream === "school" ? "school" : row.stream === "inter" ? "inter" : "btech"
    ),
    tenthPercentage: String(row.tenth_percentage || ""),
    tenthBoard: String(row.tenth_board || ""),
    tenthHallTicket: String(row.tenth_hall_ticket || ""),
    interPercentage: String(row.inter_percentage || ""),
    wroteCompetitiveExam: Boolean(row.wrote_competitive_exam),
    competitiveExamName: String(row.competitive_exam_name || ""),
    competitiveExamScore: String(row.competitive_exam_score || ""),
    registrationComplete: Boolean(row.registration_complete || row.onboarding_completed),
    preferredLanguage: (row.preferred_language as StudentProfile["preferredLanguage"]) || "en",
    dailyStudyHours: Number(row.daily_study_hours ?? 4),
    onboardingCompleted: Boolean(row.onboarding_completed),
    xp: Number(row.xp ?? 0),
    streakDays: Number(row.streak_days ?? 1),
  };
}

export function getOrCreateProfileByUserId(userId: string): StudentProfile {
  const existingProfile = getProfileByUserId(userId);
  if (existingProfile) return existingProfile;

  const db = getDb();
  db.prepare("INSERT OR IGNORE INTO users (id, full_name) VALUES (?, 'Student')").run(userId);
  const user = db
    .prepare("SELECT email, mobile, full_name FROM users WHERE id = ?")
    .get(userId) as { email: string | null; mobile: string | null; full_name: string } | undefined;
  const email = user?.email || "";
  const mobile = user?.mobile || "";
  const fullName = user?.full_name?.trim() || (email ? deriveNameFromEmail(email) : "Student");

  db.prepare(
    `INSERT OR IGNORE INTO student_profiles (user_id, full_name, email, mobile)
     VALUES (?, ?, ?, ?)`
  ).run(userId, fullName, email, mobile);

  const profile = getProfileByUserId(userId);
  if (!profile) throw new Error("Could not create the authenticated user's profile.");
  return profile;
}

export interface VerifiedSessionUser {
  userId: string;
  email?: string | null;
  phone?: string | null;
  fullName?: string | null;
}

export function ensureUserProfile(sessionUser: VerifiedSessionUser): StudentProfile {
  const userId = sessionUser.userId.trim();
  if (!userId) throw new Error("A verified user ID is required to resolve a profile.");

  try {
    return getOrCreateProfileByUserId(userId);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : "PROFILE_STORE_UNAVAILABLE";
    console.warn("[VidyaSetu] Profile store unavailable; using verified session claims.", code);
  }

  const email = sessionUser.email?.trim() || "";
  const fullName = sessionUser.fullName?.trim() || (email ? deriveNameFromEmail(email) : "Student");
  return {
    userId,
    fullName,
    email,
    mobile: sessionUser.phone?.trim() || "",
    dateOfBirth: "",
    gender: "",
    guardianName: "",
    guardianContact: "",
    username: "",
    rollNumber: "",
    institutionName: "",
    courseBranch: "",
    bio: "",
    stream: "engineering",
    schoolBoard: "TS",
    schoolClass: "10",
    interBoard: "TGBIE",
    interYear: "1",
    interGroup: "MPC",
    engRegulation: "JNTUH-R25",
    engYear: "1",
    engSemester: "1",
    engBranch: "CSE",
    competitiveTrack: "none",
    educationLevel: "btech",
    tenthPercentage: "",
    tenthBoard: "",
    tenthHallTicket: "",
    interPercentage: "",
    wroteCompetitiveExam: false,
    competitiveExamName: "",
    competitiveExamScore: "",
    registrationComplete: false,
    preferredLanguage: "en",
    dailyStudyHours: 4,
    onboardingCompleted: false,
    xp: 0,
    streakDays: 1,
  };
}

export function computeStreamKey(profile: Pick<
  StudentProfile,
  "stream" | "schoolBoard" | "schoolClass" | "interBoard" | "interYear" | "interGroup" | "engRegulation" | "engYear" | "engSemester" | "competitiveTrack"
>): string {
  if (profile.stream === "school") {
    return `school-${(profile.schoolBoard || "TS").toLowerCase()}-class-${profile.schoolClass}`;
  }
  if (profile.stream === "inter") {
    return `inter-${profile.interBoard.toLowerCase()}-y${profile.interYear}-${profile.interGroup.toLowerCase()}`;
  }
  return `${profile.engRegulation.toLowerCase()}-y${profile.engYear}-s${profile.engSemester}`;
}

export function computeActiveStreamKey(
  profile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "competitiveTrack"
  >,
  mode: "academic" | "competitive" = "academic"
): string {
  if (mode === "competitive") {
    return `competitive-${(profile.competitiveTrack || "none").toLowerCase()}`;
  }
  return computeStreamKey(profile);
}