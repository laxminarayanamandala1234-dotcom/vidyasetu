import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSessionForUser,
  deriveNameFromEmail,
  getProfileByUserId,
  hashValue,
  isValidIdentifier,
  normalizeIdentifier,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      channel?: "email" | "mobile";
      identifier?: string;
      otp?: string;
      secondaryContact?: string;
    };

    const channel = body.channel === "mobile" ? "mobile" : "email";
    const identifier = normalizeIdentifier(String(body.identifier || ""), channel);
    const otp = String(body.otp || "").trim();

    if (!isValidIdentifier(identifier, channel) || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Valid contact and 6-digit OTP are required." }, { status: 400 });
    }

    const rate = checkRateLimit(`verify:${channel}:${identifier}`, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const db = getDb();
    const otpRow = db
      .prepare(
        `SELECT * FROM otp_codes
         WHERE identifier = ? AND channel = ? AND consumed = 0
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(identifier, channel) as
      | { id: string; code_hash: string; attempts: number; expires_at: string }
      | undefined;

    if (!otpRow) {
      return NextResponse.json({ error: "No active OTP found. Please request a new OTP." }, { status: 400 });
    }

    if (new Date(otpRow.expires_at).getTime() <= Date.now()) {
      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpRow.id);
      return NextResponse.json({ error: "OTP expired. Please request a fresh OTP." }, { status: 400 });
    }

    if (otpRow.attempts >= 5) {
      return NextResponse.json({ error: "Maximum OTP attempts reached. Request a new OTP." }, { status: 429 });
    }

    const expectedHash = hashValue(`${channel}:${identifier}:${otp}`);
    if (otpRow.code_hash !== expectedHash) {
      db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otpRow.id);
      return NextResponse.json({ error: "Incorrect OTP. Please double check the 6-digit code." }, { status: 400 });
    }

    db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpRow.id);

    const existingUser = db
      .prepare(channel === "email" ? "SELECT * FROM users WHERE email = ?" : "SELECT * FROM users WHERE mobile = ?")
      .get(identifier) as { id: string; email: string | null; mobile: string | null; full_name: string } | undefined;

    let userId: string;
    let isNewUser = false;

    if (existingUser) {
      userId = existingUser.id;
      if (channel === "email") {
        db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(userId);
      } else {
        db.prepare("UPDATE users SET mobile_verified = 1 WHERE id = ?").run(userId);
      }
    } else {
      isNewUser = true;
      userId = crypto.randomUUID();
      const autoName = channel === "email" ? deriveNameFromEmail(identifier) : `Student ${identifier.slice(-4)}`;
      const secondary = (body.secondaryContact || "").trim();
      const emailVal =
        channel === "email" ? identifier : isValidIdentifier(secondary.toLowerCase(), "email") ? secondary.toLowerCase() : null;
      const mobileVal =
        channel === "mobile"
          ? identifier
          : isValidIdentifier(normalizeIdentifier(secondary, "mobile"), "mobile")
          ? normalizeIdentifier(secondary, "mobile")
          : null;

      db.prepare(
        `INSERT INTO users (id, email, mobile, full_name, email_verified, mobile_verified)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(userId, emailVal, mobileVal, autoName, channel === "email" ? 1 : 0, channel === "mobile" ? 1 : 0);

      // Auto-fill student profile immediately upon registration
      db.prepare(
        `INSERT INTO student_profiles (
          user_id, full_name, email, mobile, stream, school_board, school_class, inter_board, inter_year, inter_group,
          eng_regulation, eng_year, eng_semester, eng_branch, competitive_track,
          preferred_language, daily_study_hours, onboarding_completed, xp, streak_days
        ) VALUES (?, ?, ?, ?, 'engineering', 'TS', '10', 'TGBIE', '1', 'MPC', 'JNTUH-R25', '1', '1', 'CSE', 'none', 'en', 4, 0, 50, 1)`
      ).run(userId, autoName, emailVal || "", mobileVal || "");
    }

    const userAgent = req.headers.get("user-agent") || "";
    const sessionToken = createSessionForUser(userId, userAgent);
    const profile = getProfileByUserId(userId);

    const response = NextResponse.json({
      ok: true,
      isNewUser,
      autoFilled: channel === "email",
      profile,
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 14 * 86400,
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (err) {
    console.error("verify-otp error:", err);
    return NextResponse.json({ error: "OTP verification failed." }, { status: 500 });
  }
}
