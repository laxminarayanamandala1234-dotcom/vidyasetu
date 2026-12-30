import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { StudentProfile } from "@/lib/types";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = getProfileByUserId(userId);
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  return NextResponse.json({ profile }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as Partial<StudentProfile>;
    const existing = getProfileByUserId(userId);
    if (!existing) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

    const nextProfile: StudentProfile = {
      ...existing,
      fullName: (body.fullName ?? existing.fullName).trim() || existing.fullName,
      email: (body.email ?? existing.email).trim(),
      mobile: (body.mobile ?? existing.mobile).trim(),
      stream: body.stream || existing.stream,
      schoolBoard: body.schoolBoard || existing.schoolBoard,
      schoolClass: body.schoolClass || existing.schoolClass,
      interBoard: body.interBoard || existing.interBoard,
      interYear: body.interYear || existing.interYear,
      interGroup: body.interGroup || existing.interGroup,
      engRegulation: body.engRegulation || "JNTUH-R25",
      engYear: body.engYear || existing.engYear,
      engSemester: body.engSemester || existing.engSemester,
      engBranch: body.engBranch || existing.engBranch,
      competitiveTrack: body.competitiveTrack ?? existing.competitiveTrack,
      preferredLanguage: body.preferredLanguage || existing.preferredLanguage,
      dailyStudyHours: Math.min(16, Math.max(1, Number(body.dailyStudyHours ?? existing.dailyStudyHours))),
      onboardingCompleted: body.onboardingCompleted ?? true,
    };

    const db = getDb();
    db.prepare(
      `UPDATE student_profiles SET
        full_name = ?, email = ?, mobile = ?, stream = ?, school_board = ?, school_class = ?,
        inter_board = ?, inter_year = ?, inter_group = ?, eng_regulation = ?, eng_year = ?,
        eng_semester = ?, eng_branch = ?, competitive_track = ?,
        preferred_language = ?, daily_study_hours = ?, onboarding_completed = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      nextProfile.fullName,
      nextProfile.email,
      nextProfile.mobile,
      nextProfile.stream,
      nextProfile.schoolBoard,
      nextProfile.schoolClass,
      nextProfile.interBoard,
      nextProfile.interYear,
      nextProfile.interGroup,
      nextProfile.engRegulation,
      nextProfile.engYear,
      nextProfile.engSemester,
      nextProfile.engBranch,
      nextProfile.competitiveTrack,
      nextProfile.preferredLanguage,
      nextProfile.dailyStudyHours,
      nextProfile.onboardingCompleted ? 1 : 0,
      userId
    );

    db.prepare("UPDATE users SET full_name = ? WHERE id = ?").run(nextProfile.fullName, userId);

    return NextResponse.json(
      { ok: true, profile: getProfileByUserId(userId) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
