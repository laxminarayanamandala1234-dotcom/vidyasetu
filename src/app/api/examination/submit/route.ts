import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getTodayExamination, findOfficialAttempt, persistExamAttempt } from "@/lib/examination-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in before submitting an examination." }, { status: 401 });
  const limit = await checkRateLimit(`examination-submit:${userId}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: `Submission limit reached. Retry in ${limit.retryAfterSeconds}s.` }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Submission must be an object." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON submission." }, { status: 400 });
  }

  if (
    typeof body.examId !== "string" ||
    (body.mode !== "official" && body.mode !== "practice") ||
    !body.answers ||
    typeof body.answers !== "object" ||
    Array.isArray(body.answers)
  ) {
    return NextResponse.json({ error: "The examination submission is incomplete." }, { status: 400 });
  }

  try {
    const profile = ensureUserProfile({ userId });
    const { paper, storedPaper } = await getTodayExamination(profile, userId);
    if (body.examId !== storedPaper.id) {
      return NextResponse.json({ error: "This examination paper is no longer active. Reload today's paper." }, { status: 409 });
    }

    const isOfficial = body.mode === "official";
    const currentAttempt = await findOfficialAttempt(userId, storedPaper);
    if (isOfficial && currentAttempt.result) {
      return NextResponse.json({
        result: currentAttempt.result,
        duplicate: true,
        syncPending: currentAttempt.pending,
      }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (!isOfficial && !currentAttempt.result) {
      return NextResponse.json({ error: "Complete today's official examination before starting a practice retake." }, { status: 403 });
    }

    const inputAnswers = body.answers as Record<string, unknown>;
    const questionIds = new Set(storedPaper.questions.map((question) => question.id));
    if (Object.keys(inputAnswers).some((questionId) => !questionIds.has(questionId))) {
      return NextResponse.json({ error: "The answer sheet contains an unknown question." }, { status: 400 });
    }

    const answers: Record<string, number | null> = {};
    for (const question of storedPaper.questions) {
      const selection = inputAnswers[question.id];
      if (selection === undefined || selection === null) {
        answers[question.id] = null;
      } else if (Number.isInteger(selection) && Number(selection) >= 0 && Number(selection) < question.options.length) {
        answers[question.id] = Number(selection);
      } else {
        return NextResponse.json({ error: "An answer selection is invalid." }, { status: 400 });
      }
    }

    const timeTakenSec = Number(body.timeTakenSec ?? 0);
    const tabSwitchCount = Number(body.tabSwitchCount ?? 0);
    const maxTime = storedPaper.durationMinutes * 60;
    if (
      !Number.isInteger(timeTakenSec) || timeTakenSec < 0 || timeTakenSec > maxTime ||
      !Number.isInteger(tabSwitchCount) || tabSwitchCount < 0 || tabSwitchCount > 1000
    ) {
      return NextResponse.json({ error: "The submitted exam timing data is invalid." }, { status: 400 });
    }

    const oralAnswers: Record<string, string> = {};
    if (body.oralAnswers && typeof body.oralAnswers === "object" && !Array.isArray(body.oralAnswers)) {
      for (const [key, value] of Object.entries(body.oralAnswers as Record<string, unknown>)) {
        if (typeof value === "string") oralAnswers[key] = value.trim().slice(0, 1200);
      }
    }

    const saved = await persistExamAttempt({
      userId,
      paper: storedPaper,
      answers,
      oralAnswers,
      isOfficial,
      timeTakenSec,
      tabSwitchCount: isOfficial ? tabSwitchCount : 0,
    });
    return NextResponse.json({
      result: saved.result,
      duplicate: saved.duplicate,
      syncPending: saved.syncPending,
      syncWarning: saved.syncPending
        ? "DB sync pending: this result is stored in local fallback storage and may not survive a server restart."
        : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "EXAM_SUBMISSION_FAILED";
    console.error("[VidyaSetu] Examination submission failed.", code);
    return NextResponse.json({ error: "The examination could not be graded or saved. Please retry." }, { status: 500 });
  }
}
