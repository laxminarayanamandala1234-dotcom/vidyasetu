import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getOrCreateProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  BTECH_BRANCHES,
  COMPETITIVE_EXAM_DEFINITIONS,
  ENGINEERING_REGULATION_OPTIONS,
} from "@/data/academic-catalog";
import type { StudentProfile } from "@/lib/types";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const profile = getOrCreateProfileByUserId(userId);
    const db = getDb();
    const chatCount = db
      .prepare(
        `SELECT COUNT(DISTINCT CASE
          WHEN instr(stream_key, ':chat:') > 0
            THEN substr(stream_key, instr(stream_key, ':chat:') + 6)
          ELSE stream_key
         END) AS total
         FROM chat_messages
         WHERE user_id = ?`
      )
      .get(userId) as { total: number };
    const savedNoteCount = db
      .prepare("SELECT COUNT(*) AS total FROM saved_notes WHERE user_id = ?")
      .get(userId) as { total: number };

    return NextResponse.json(
      {
        profile,
        activity: {
          totalChats: Number(chatCount.total),
          savedNotes: Number(savedNoteCount.total),
        },
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[VidyaSetu] Failed to load profile:", error);
    return NextResponse.json({ error: "Your profile could not be loaded. Please retry." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Profile data must be an object." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let existing: StudentProfile;
  try {
    existing = getOrCreateProfileByUserId(userId);
  } catch (error) {
    console.error("[VidyaSetu] Failed to initialize profile for update:", error);
    return NextResponse.json({ error: "Your profile could not be loaded. Please retry." }, { status: 500 });
  }

  const readText = (key: string, current: string, limit: number): string => {
    const value = body[key];
    if (value === undefined) return current;
    if (typeof value !== "string") throw new TypeError(`${key} must be text.`);
    return value.trim().slice(0, limit);
  };

  let fullName: string;
  let email: string;
  let mobile: string;
  let rollNumber: string;
  let institutionName: string;
  let courseBranch: string;
  let bio: string;
  let engRegulation: string;
  try {
    fullName = readText("fullName", existing.fullName, 120);
    email = readText("email", existing.email, 254);
    mobile = readText("mobile", existing.mobile, 32);
    rollNumber = readText("rollNumber", existing.rollNumber, 80);
    institutionName = readText("institutionName", existing.institutionName, 180);
    courseBranch = readText("courseBranch", existing.courseBranch, 120);
    bio = readText("bio", existing.bio, 500);
    engRegulation = readText("engRegulation", existing.engRegulation, 80);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid profile field." },
      { status: 400 }
    );
  }
  if (!ENGINEERING_REGULATION_OPTIONS.some((option) => option.value === engRegulation)) {
    engRegulation = existing.engRegulation;
  }

  if (!fullName) return NextResponse.json({ error: "Full name is required." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const preferredLanguage = body.preferredLanguage ?? existing.preferredLanguage;
  if (preferredLanguage !== "en" && preferredLanguage !== "te" && preferredLanguage !== "hi") {
    return NextResponse.json({ error: "Unsupported preferred study language." }, { status: 400 });
  }

  const schoolBoard = ["TS", "AP", "CBSE", "ICSE"].includes(String(body.schoolBoard))
    ? body.schoolBoard as StudentProfile["schoolBoard"]
    : existing.schoolBoard;
  const interBoard = body.interBoard === "BIEAP" || body.interBoard === "TGBIE"
    ? body.interBoard
    : existing.interBoard;
  const interGroup = ["MPC", "BiPC", "MEC", "CEC", "HEC", "ACE"].includes(String(body.interGroup))
    ? body.interGroup as StudentProfile["interGroup"]
    : existing.interGroup;
  const competitiveTrack = ["none", ...COMPETITIVE_EXAM_DEFINITIONS.map((exam) => exam.track)].includes(String(body.competitiveTrack))
    ? body.competitiveTrack as StudentProfile["competitiveTrack"]
    : existing.competitiveTrack;

  const requestedSchoolClass = typeof body.schoolClass === "string" && ["5", "6", "7", "8", "9", "10"].includes(body.schoolClass)
    ? body.schoolClass
    : existing.schoolClass;
  const schoolClass = (schoolBoard === "CBSE" || schoolBoard === "ICSE") && requestedSchoolClass === "5"
    ? "6"
    : requestedSchoolClass;
  const nextProfile: StudentProfile = {
    ...existing,
    fullName,
    email,
    mobile,
    rollNumber,
    institutionName,
    courseBranch,
    bio,
    stream: body.stream === "school" || body.stream === "inter" || body.stream === "engineering"
      ? body.stream
      : existing.stream,
    schoolBoard,
    schoolClass,
    interBoard,
    interYear: typeof body.interYear === "string" ? body.interYear : existing.interYear,
    interGroup,
    engRegulation,
    engYear: ["1", "2", "3", "4"].includes(String(body.engYear)) ? String(body.engYear) : existing.engYear,
    engSemester: ["1", "2"].includes(String(body.engSemester)) ? String(body.engSemester) : existing.engSemester,
    engBranch: BTECH_BRANCHES.includes(String(body.engBranch) as typeof BTECH_BRANCHES[number])
      ? String(body.engBranch)
      : existing.engBranch,
    competitiveTrack,
    preferredLanguage,
    dailyStudyHours: Math.min(16, Math.max(1, Number(body.dailyStudyHours ?? existing.dailyStudyHours))),
    onboardingCompleted: body.onboardingCompleted === false ? false : true,
  };

  const db = getDb();
  try {
    db.prepare(
      `UPDATE student_profiles SET
        full_name = ?, email = ?, mobile = ?, roll_number = ?, institution_name = ?,
        course_branch = ?, bio = ?, stream = ?, school_board = ?, school_class = ?,
        inter_board = ?, inter_year = ?, inter_group = ?, eng_regulation = ?, eng_year = ?,
        eng_semester = ?, eng_branch = ?, competitive_track = ?,
        preferred_language = ?, daily_study_hours = ?, onboarding_completed = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      nextProfile.fullName,
      nextProfile.email,
      nextProfile.mobile,
      nextProfile.rollNumber,
      nextProfile.institutionName,
      nextProfile.courseBranch,
      nextProfile.bio,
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
      { ok: true, profile: getOrCreateProfileByUserId(userId) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[VidyaSetu] Failed to update profile:", error);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
