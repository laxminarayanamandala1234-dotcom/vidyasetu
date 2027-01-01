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
import { getEmailOtpProvider, verifySupabaseEmailOtp } from "@/lib/email-otp";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLocalDevelopmentRequest } from "@/lib/dev-auth";

const SUPABASE_ACCESS_TOKEN_COOKIE = "sb-access-token";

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

    if (channel === "mobile") {
      return NextResponse.json(
        { error: "Phone OTP is coming soon. Configure an SMS provider to enable it." },
        { status: 501 }
      );
    }

    if (!isValidIdentifier(identifier, channel) || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Enter a valid email address and 6-digit code." }, { status: 400 });
    }

    const devMode = isLocalDevelopmentRequest(req);
    const provider = devMode ? null : getEmailOtpProvider();
    if (!devMode && !provider) {
      return NextResponse.json(
        { error: "Email login is not configured. Set up Supabase Auth or configure Resend email." },
        { status: 503 }
      );
    }

    const rate = await checkRateLimit(`verify:email:${identifier}`, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const db = getDb();
    let supabaseAccessToken: { value: string; maxAge: number } | null = null;
    if (provider?.kind === "supabase") {
      const verifiedSession = await verifySupabaseEmailOtp(provider, identifier, otp);
      if (verifiedSession?.email !== identifier) {
        return NextResponse.json(
          { error: "That code is invalid or expired. Request a new code and try again." },
          { status: 400 }
        );
      }
      if (verifiedSession.accessToken) {
        supabaseAccessToken = {
          value: verifiedSession.accessToken,
          maxAge: verifiedSession.expiresInSeconds,
        };
      }
    } else {
      const otpRow = db
        .prepare(
          `SELECT * FROM otp_codes
           WHERE identifier = ? AND channel = 'email' AND consumed = 0
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(identifier) as
        | { id: string; code_hash: string; attempts: number; expires_at: string }
        | undefined;

      if (!otpRow) {
        return NextResponse.json({ error: "No active code found. Please request a new code." }, { status: 400 });
      }

      if (new Date(otpRow.expires_at).getTime() <= Date.now()) {
        db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpRow.id);
        return NextResponse.json({ error: "Code expired. Please request a fresh code." }, { status: 400 });
      }

      if (otpRow.attempts >= 5) {
        return NextResponse.json({ error: "Maximum code attempts reached. Request a new code." }, { status: 429 });
      }

      const expectedHash = hashValue(`email:${identifier}:${otp}`);
      if (otpRow.code_hash !== expectedHash) {
        db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otpRow.id);
        return NextResponse.json({ error: "Incorrect code. Double-check the 6-digit code and try again." }, { status: 400 });
      }

      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpRow.id);
    }

    const existingUser = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(identifier) as { id: string; email: string | null; mobile: string | null; full_name: string } | undefined;

    let userId: string;
    let isNewUser = false;

    if (existingUser) {
      userId = existingUser.id;
      db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(userId);
    } else {
      isNewUser = true;
      userId = crypto.randomUUID();
      const autoName = deriveNameFromEmail(identifier);
      const secondary = (body.secondaryContact || "").trim();
      const emailVal = identifier;
      const normalizedMobile = normalizeIdentifier(secondary, "mobile");
      const mobileVal = isValidIdentifier(normalizedMobile, "mobile") ? normalizedMobile : null;

      db.prepare(
        `INSERT INTO users (id, email, mobile, full_name, email_verified, mobile_verified)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(userId, emailVal, mobileVal, autoName, 1, 0);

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
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === "production",
    });
    if (supabaseAccessToken) {
      response.cookies.set(SUPABASE_ACCESS_TOKEN_COOKIE, supabaseAccessToken.value, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: supabaseAccessToken.maxAge,
        secure: process.env.NODE_ENV === "production",
      });
    }

    return response;
  } catch (err) {
    console.error("verify-otp error:", err);
    return NextResponse.json({ error: "We couldn't verify your code. Please try again." }, { status: 500 });
  }
}
