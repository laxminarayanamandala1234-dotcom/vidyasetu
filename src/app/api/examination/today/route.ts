import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getTodayExamination } from "@/lib/examination-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to access today's examination." }, { status: 401 });
  const limit = await checkRateLimit(`examination-today:${userId}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: `Please wait ${limit.retryAfterSeconds}s before refreshing the examination.` }, { status: 429 });
  }

  try {
    const profile = ensureUserProfile({ userId });
    const { paper } = await getTodayExamination(profile, userId);
    return NextResponse.json({
      ...paper,
      syncWarning: paper.syncPending
        ? "DB sync pending: today's paper and results are using local fallback storage until the examination migration is applied."
        : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "EXAMINATION_UNAVAILABLE";
    console.error("[VidyaSetu] Could not load today's examination.", code);
    return NextResponse.json({ error: "Today's examination is temporarily unavailable. Please retry." }, { status: 503 });
  }
}
