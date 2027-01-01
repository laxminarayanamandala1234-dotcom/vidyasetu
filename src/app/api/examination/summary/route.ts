import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { GRADE_SCALE } from "@/lib/grade-system";
import { getExaminationSummary } from "@/lib/examination-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to view your examination grades." }, { status: 401 });
  const limit = await checkRateLimit(`examination-summary:${userId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: `Please wait ${limit.retryAfterSeconds}s before refreshing grades.` }, { status: 429 });
  }

  try {
    const summary = await getExaminationSummary(userId);
    return NextResponse.json({ ...summary, gradeScale: GRADE_SCALE }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "EXAM_SUMMARY_UNAVAILABLE";
    console.error("[VidyaSetu] Could not load examination summary.", code);
    return NextResponse.json({ error: "Your examination grade card is temporarily unavailable." }, { status: 503 });
  }
}
