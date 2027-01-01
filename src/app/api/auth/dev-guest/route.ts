import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionForUser, getProfileByUserId, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isLocalDevelopmentRequest } from "@/lib/dev-auth";

export async function POST(req: Request) {
  if (!isLocalDevelopmentRequest(req)) {
    return NextResponse.json(
      { error: "Development guest access is available only on localhost in development." },
      { status: 403 }
    );
  }

  try {
    const db = getDb();
    const userId = crypto.randomUUID();
    const email = `dev-guest-${userId}@localhost`;

    db.prepare(
      "INSERT INTO users (id, email, full_name, email_verified) VALUES (?, ?, 'Dev Guest', 1)"
    ).run(userId, email);
    db.prepare(
      `INSERT INTO student_profiles (
        user_id, full_name, email, stream, school_board, school_class, inter_board, inter_year, inter_group,
        eng_regulation, eng_year, eng_semester, eng_branch, competitive_track,
        preferred_language, daily_study_hours, onboarding_completed, xp, streak_days
      ) VALUES (?, 'Dev Guest', ?, 'engineering', 'TS', '10', 'TGBIE', '1', 'MPC',
        'JNTUH-R25', '1', '1', 'CSE', 'none', 'en', 4, 1, 0, 1)`
    ).run(userId, email);

    const sessionToken = createSessionForUser(userId, req.headers.get("user-agent") || "");
    const profile = getProfileByUserId(userId);
    if (!profile) throw new Error("Failed to create the development guest profile.");

    const response = NextResponse.json({ ok: true, profile });
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (err) {
    console.error("dev-guest error:", err);
    return NextResponse.json({ error: "Could not start a development guest session." }, { status: 500 });
  }
}
