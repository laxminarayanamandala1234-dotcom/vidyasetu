import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hashAccountPassword } from "@/lib/password";
import {
  BTECH_BRANCHES,
  COMPETITIVE_EXAM_DEFINITIONS,
  ENGINEERING_REGULATION_OPTIONS,
} from "@/data/academic-catalog";
import type { EducationLevel, LanguageCode, StudentProfile } from "@/lib/types";

const SUPPORTED_LANGUAGES: readonly LanguageCode[] = [
  "en", "te", "hi", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "ur",
];

function isValidPercentage(value: string): boolean {
  if (!value.trim()) return false;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 && num <= 100;
}

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const profile = ensureUserProfile({ userId });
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
    existing = ensureUserProfile({ userId });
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
  let dateOfBirth: string;
  let gender: string;
  let guardianName: string;
  let guardianContact: string;
  let username: string;
  let tenthPercentage: string;
  let tenthBoard: string;
  let tenthHallTicket: string;
  let interPercentage: string;
  let competitiveExamName: string;
  let competitiveExamScore: string;
  try {
    fullName = readText("fullName", existing.fullName, 120);
    email = readText("email", existing.email, 254);
    mobile = readText("mobile", existing.mobile, 32);
    rollNumber = readText("rollNumber", existing.rollNumber, 80);
    institutionName = readText("institutionName", existing.institutionName, 180);
    courseBranch = readText("courseBranch", existing.courseBranch, 120);
    bio = readText("bio", existing.bio, 500);
    engRegulation = readText("engRegulation", existing.engRegulation, 80);
    dateOfBirth = readText("dateOfBirth", existing.dateOfBirth, 10);
    gender = readText("gender", existing.gender, 40);
    guardianName = readText("guardianName", existing.guardianName, 120);
    guardianContact = readText("guardianContact", existing.guardianContact, 32);
    username = readText("username", existing.username, 32);
    tenthPercentage = readText("tenthPercentage", existing.tenthPercentage || "", 12);
    tenthBoard = readText("tenthBoard", existing.tenthBoard || "", 80);
    tenthHallTicket = readText("tenthHallTicket", existing.tenthHallTicket || "", 40);
    interPercentage = readText("interPercentage", existing.interPercentage || "", 12);
    competitiveExamName = readText("competitiveExamName", existing.competitiveExamName || "", 80);
    competitiveExamScore = readText("competitiveExamScore", existing.competitiveExamScore || "", 80);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid profile field." },
      { status: 400 }
    );
  }

  if (!ENGINEERING_REGULATION_OPTIONS.some((option) => option.value === engRegulation)) {
    engRegulation = existing.engRegulation;
  }

  if (!fullName) return NextResponse.json({ error: "Student name is required." }, { status: 400 });
  if (email.toLowerCase() !== existing.email.toLowerCase()) {
    return NextResponse.json({ error: "The verified account email cannot be changed here." }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const rawLevel = typeof body.educationLevel === "string" ? body.educationLevel : undefined;
  const educationLevel: EducationLevel =
    rawLevel === "school" || rawLevel === "inter" || rawLevel === "btech" || rawLevel === "degree_other"
      ? rawLevel
      : body.stream === "school"
        ? "school"
        : body.stream === "inter"
          ? "inter"
          : existing.educationLevel || (existing.stream === "school" ? "school" : existing.stream === "inter" ? "inter" : "btech");

  const mappedStream: StudentProfile["stream"] =
    educationLevel === "school" ? "school" : educationLevel === "inter" ? "inter" : "engineering";

  const wroteCompetitiveExam =
    typeof body.wroteCompetitiveExam === "boolean"
      ? body.wroteCompetitiveExam
      : Boolean(existing.wroteCompetitiveExam);

  const registrationCompletion =
    (body.onboardingCompleted === true || body.registrationComplete === true) &&
    !existing.onboardingCompleted;

  const password = typeof body.password === "string" ? body.password : "";
  const termsAccepted = body.termsAccepted === true;
  if (password && (password.length < 8 || password.length > 128)) {
    return NextResponse.json({ error: "Password must be between 8 and 128 characters." }, { status: 400 });
  }

  if (registrationCompletion) {
    if (!institutionName) {
      return NextResponse.json(
        { error: educationLevel === "school" ? "Please enter your school name." : "Please enter your college or university name." },
        { status: 400 }
      );
    }
    if (educationLevel === "inter") {
      if (!isValidPercentage(tenthPercentage)) {
        return NextResponse.json({ error: "Enter a valid 10th pass percentage (0–100)." }, { status: 400 });
      }
      if (!tenthBoard) {
        return NextResponse.json({ error: "Please select or enter your 10th board." }, { status: 400 });
      }
      if (!tenthHallTicket) {
        return NextResponse.json({ error: "Please enter your 10th hall ticket number." }, { status: 400 });
      }
    }
    if (educationLevel === "btech") {
      if (!isValidPercentage(tenthPercentage)) {
        return NextResponse.json({ error: "Enter a valid 10th pass percentage (0–100)." }, { status: 400 });
      }
      if (!tenthBoard) {
        return NextResponse.json({ error: "Please select or enter your 10th board." }, { status: 400 });
      }
      if (!tenthHallTicket) {
        return NextResponse.json({ error: "Please enter your 10th hall ticket number." }, { status: 400 });
      }
      if (!isValidPercentage(interPercentage)) {
        return NextResponse.json({ error: "Enter a valid Intermediate percentage (0–100)." }, { status: 400 });
      }
      if (wroteCompetitiveExam && (!competitiveExamName || !competitiveExamScore)) {
        return NextResponse.json(
          { error: "Please enter your competitive exam name and score/rank." },
          { status: 400 }
        );
      }
    }
    if (educationLevel === "degree_other" && !courseBranch) {
      return NextResponse.json({ error: "Please enter your degree or course name." }, { status: 400 });
    }
  } else if (username && !/^[a-zA-Z0-9_.]{3,32}$/.test(username)) {
    return NextResponse.json({ error: "Username must be 3–32 characters using letters, numbers, dots, or underscores." }, { status: 400 });
  }

  const requestedLanguage = (body.preferredLanguage ?? existing.preferredLanguage) as LanguageCode;
  if (!SUPPORTED_LANGUAGES.includes(requestedLanguage)) {
    return NextResponse.json({ error: "Unsupported preferred study language." }, { status: 400 });
  }

  const schoolBoard = ["TS", "AP", "CBSE", "ICSE"].includes(String(body.schoolBoard))
    ? (body.schoolBoard as StudentProfile["schoolBoard"])
    : existing.schoolBoard;
  const interBoard = body.interBoard === "BIEAP" || body.interBoard === "TGBIE"
    ? body.interBoard
    : existing.interBoard;
  const interGroup = ["MPC", "BiPC", "MEC", "CEC", "HEC", "ACE"].includes(String(body.interGroup))
    ? (body.interGroup as StudentProfile["interGroup"])
    : existing.interGroup;
  const competitiveTrack = ["none", ...COMPETITIVE_EXAM_DEFINITIONS.map((exam) => exam.track)].includes(String(body.competitiveTrack))
    ? (body.competitiveTrack as StudentProfile["competitiveTrack"])
    : existing.competitiveTrack;

  const requestedSchoolClass = typeof body.schoolClass === "string" && ["5", "6", "7", "8", "9", "10"].includes(body.schoolClass)
    ? body.schoolClass
    : existing.schoolClass;
  const schoolClass = (schoolBoard === "CBSE" || schoolBoard === "ICSE") && requestedSchoolClass === "5"
    ? "6"
    : requestedSchoolClass;

  const finalCourseBranch =
    courseBranch ||
    (educationLevel === "school"
      ? `Class ${schoolClass}`
      : educationLevel === "inter"
        ? `${interGroup} Group`
        : `B.Tech ${BTECH_BRANCHES.includes(String(body.engBranch) as typeof BTECH_BRANCHES[number]) ? String(body.engBranch) : existing.engBranch}`);

  const completed = body.onboardingCompleted === false || body.registrationComplete === false ? false : true;

  const nextProfile: StudentProfile = {
    ...existing,
    fullName,
    email,
    mobile,
    dateOfBirth,
    gender,
    guardianName,
    guardianContact,
    username,
    rollNumber,
    institutionName,
    courseBranch: finalCourseBranch,
    bio,
    stream: mappedStream,
    schoolBoard,
    schoolClass,
    interBoard,
    interYear: ["1", "2"].includes(String(body.interYear)) ? String(body.interYear) : existing.interYear,
    interGroup,
    engRegulation,
    engYear: ["1", "2", "3", "4"].includes(String(body.engYear)) ? String(body.engYear) : existing.engYear,
    engSemester: ["1", "2"].includes(String(body.engSemester)) ? String(body.engSemester) : existing.engSemester,
    engBranch: BTECH_BRANCHES.includes(String(body.engBranch) as typeof BTECH_BRANCHES[number])
      ? String(body.engBranch)
      : existing.engBranch,
    competitiveTrack,
    educationLevel,
    tenthPercentage: educationLevel === "inter" || educationLevel === "btech" ? tenthPercentage : existing.tenthPercentage || "",
    tenthBoard: educationLevel === "inter" || educationLevel === "btech" ? tenthBoard : existing.tenthBoard || "",
    tenthHallTicket: educationLevel === "inter" || educationLevel === "btech" ? tenthHallTicket : existing.tenthHallTicket || "",
    interPercentage: educationLevel === "btech" ? interPercentage : existing.interPercentage || "",
    wroteCompetitiveExam: educationLevel === "btech" ? wroteCompetitiveExam : Boolean(existing.wroteCompetitiveExam),
    competitiveExamName: educationLevel === "btech" && wroteCompetitiveExam ? competitiveExamName : "",
    competitiveExamScore: educationLevel === "btech" && wroteCompetitiveExam ? competitiveExamScore : "",
    registrationComplete: completed,
    preferredLanguage: requestedLanguage,
    dailyStudyHours: Math.min(16, Math.max(1, Number(body.dailyStudyHours ?? existing.dailyStudyHours))),
    onboardingCompleted: completed,
  };

  const db = getDb();
  const passwordHash = password ? hashAccountPassword(password) : null;
  try {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `UPDATE student_profiles SET
          full_name = ?, email = ?, mobile = ?, roll_number = ?, institution_name = ?,
          date_of_birth = ?, gender = ?, guardian_name = ?, guardian_contact = ?,
          course_branch = ?, bio = ?, stream = ?, school_board = ?, school_class = ?,
          inter_board = ?, inter_year = ?, inter_group = ?, eng_regulation = ?, eng_year = ?,
          eng_semester = ?, eng_branch = ?, competitive_track = ?,
          education_level = ?, tenth_percentage = ?, tenth_board = ?, tenth_hall_ticket = ?,
          inter_percentage = ?, wrote_competitive_exam = ?, competitive_exam_name = ?,
          competitive_exam_score = ?, registration_complete = ?,
          preferred_language = ?, daily_study_hours = ?, onboarding_completed = ?,
          updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(
        nextProfile.fullName,
        nextProfile.email,
        nextProfile.mobile,
        nextProfile.rollNumber,
        nextProfile.institutionName,
        nextProfile.dateOfBirth,
        nextProfile.gender,
        nextProfile.guardianName,
        nextProfile.guardianContact,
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
        nextProfile.educationLevel || "btech",
        nextProfile.tenthPercentage || "",
        nextProfile.tenthBoard || "",
        nextProfile.tenthHallTicket || "",
        nextProfile.interPercentage || "",
        nextProfile.wroteCompetitiveExam ? 1 : 0,
        nextProfile.competitiveExamName || "",
        nextProfile.competitiveExamScore || "",
        nextProfile.registrationComplete ? 1 : 0,
        nextProfile.preferredLanguage,
        nextProfile.dailyStudyHours,
        nextProfile.onboardingCompleted ? 1 : 0,
        userId
      );

      db.prepare(
        `UPDATE users SET
           full_name = ?,
           username = ?,
           password_hash = COALESCE(?, password_hash),
           terms_accepted_at = CASE WHEN ? THEN COALESCE(terms_accepted_at, datetime('now')) ELSE terms_accepted_at END
         WHERE id = ?`
      ).run(nextProfile.fullName, nextProfile.username || null, passwordHash, termsAccepted ? 1 : 0, userId);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    return NextResponse.json(
      { ok: true, profile: ensureUserProfile({ userId }) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: (users\.username|index ['"]idx_users_username['"])/i.test(error.message)) {
      return NextResponse.json({ error: "That username is already in use. Choose another." }, { status: 409 });
    }
    console.error("[VidyaSetu] Failed to update profile:", error);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
