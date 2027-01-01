import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionForUser, getProfileByUserId, hashValue, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isLocalDevelopmentRequest } from "@/lib/dev-auth";
import { getPhoneOtpProvider, verifySupabasePhoneOtp } from "@/lib/phone-otp";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { phone?: string; otp?: string };
    const mobile = String(body.phone || "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const otp = String(body.otp || "").trim();
    if (!/^[6-9]\d{9}$/.test(mobile) || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number and 6-digit code." },
        { status: 400 }
      );
    }

    const devMode = isLocalDevelopmentRequest(req);
    const provider = getPhoneOtpProvider(!devMode);
    if (!provider && !devMode) {
      return NextResponse.json(
        { error: "Phone login is not configured. Set up Twilio, Fast2SMS, or Supabase Auth." },
        { status: 503 }
      );
    }

    const rate = await checkRateLimit(`verify:mobile:${mobile}`, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const db = getDb();
    if (provider?.kind === "supabase") {
      if (!(await verifySupabasePhoneOtp(provider, `+91${mobile}`, otp))) {
        return NextResponse.json(
          { error: "That code is invalid or expired. Request a new code and try again." },
          { status: 400 }
        );
      }
    } else {
      const otpRow = db
        .prepare(
          `SELECT * FROM otp_codes
           WHERE identifier = ? AND channel = 'mobile' AND consumed = 0
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(mobile) as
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
      if (otpRow.code_hash !== hashValue(`mobile:${mobile}:${otp}`)) {
        db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(otpRow.id);
        return NextResponse.json({ error: "Incorrect code. Double-check the code and try again." }, { status: 400 });
      }
      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpRow.id);
    }

    let user = db
      .prepare("SELECT id FROM users WHERE mobile = ?")
      .get(mobile) as { id: string } | undefined;
    let isNewUser = false;
    if (user) {
      db.prepare("UPDATE users SET mobile_verified = 1 WHERE id = ?").run(user.id);
      db.prepare("UPDATE student_profiles SET mobile = ? WHERE user_id = ?").run(mobile, user.id);
    } else {
      isNewUser = true;
      const userId = crypto.randomUUID();
      db.prepare(
        "INSERT INTO users (id, mobile, full_name, mobile_verified) VALUES (?, ?, 'Student', 1)"
      ).run(userId, mobile);
      db.prepare(
        `INSERT INTO student_profiles (
          user_id, full_name, email, mobile, stream, school_board, school_class, inter_board, inter_year, inter_group,
          eng_regulation, eng_year, eng_semester, eng_branch, competitive_track,
          preferred_language, daily_study_hours, onboarding_completed, xp, streak_days
        ) VALUES (?, 'Student', '', ?, 'engineering', 'TS', '10', 'TGBIE', '1', 'MPC',
          'JNTUH-R25', '1', '1', 'CSE', 'none', 'en', 4, 0, 50, 1)`
      ).run(userId, mobile);
      user = { id: userId };
    }

    const sessionToken = createSessionForUser(user.id, req.headers.get("user-agent") || "");
    const profile = getProfileByUserId(user.id);
    const response = NextResponse.json({ ok: true, isNewUser, autoFilled: true, profile });
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    console.error("verify-phone-otp error:", error);
    return NextResponse.json({ error: "We couldn't verify your code. Please try again." }, { status: 500 });
  }
}
