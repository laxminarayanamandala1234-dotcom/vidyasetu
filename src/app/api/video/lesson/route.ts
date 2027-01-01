import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { generateBoardSlides, LESSON_LANGUAGES, validateCodingLessonContext, type LessonMode } from "@/lib/ai-lesson";
import { checkRateLimitStrict } from "@/lib/rate-limit";
import type { LanguageCode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LANGUAGES = new Set<LanguageCode>(Object.keys(LESSON_LANGUAGES) as LanguageCode[]);

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = ensureUserProfile({ userId });
  const rate = await checkRateLimitStrict(`video-lesson:${userId}`, 12, 60_000);
  if (!rate.available) {
    return NextResponse.json({ error: "Lesson generation is temporarily unavailable because its rate limit cannot be enforced." }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Lesson generation limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const topic = typeof input.topic === "string" ? input.topic.trim().slice(0, 500) : "";
  const sourceText = typeof input.sourceText === "string" ? input.sourceText.trim().slice(0, 9000) : topic;
  const subject = typeof input.subject === "string" ? input.subject.trim().slice(0, 140) : "Academic study";
  const scope = typeof input.scope === "string" ? input.scope.trim().slice(0, 180) : "General curriculum";
  const language = input.language === undefined
    ? profile.preferredLanguage
    : typeof input.language === "string" ? input.language as LanguageCode : null;
  const mode: LessonMode = input.mode === undefined ? "academic" : input.mode === "coding" ? "coding" : "academic";
  const coding = mode === "coding" ? validateCodingLessonContext(input.coding) || undefined : undefined;
  if (input.mode !== undefined && input.mode !== "academic" && input.mode !== "coding") {
    return NextResponse.json({ error: "Unsupported lesson mode." }, { status: 400 });
  }
  if (!topic) return NextResponse.json({ error: "Enter a topic or question for the lesson." }, { status: 400 });
  if (!language || !LANGUAGES.has(language)) return NextResponse.json({ error: "Unsupported lesson language." }, { status: 400 });
  if (mode === "coding" && !coding) {
    return NextResponse.json({ error: "Coding lessons need a supported language, filename, and source code up to 30,000 characters." }, { status: 400 });
  }

  try {
    const slides = await generateBoardSlides({
      topic,
      sourceText: sourceText || topic,
      subject,
      scope,
      language,
      mode,
      coding,
      signal: request.signal,
    });
    return NextResponse.json(
      { slides, language, youtubeConfigured: Boolean(process.env.YOUTUBE_API_KEY?.trim()) },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    if (request.signal.aborted) return NextResponse.json({ error: "Lesson request was cancelled." }, { status: 499 });
    console.error("[VidyaSetu] Lesson generation failed.", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Could not create this lesson. Please try again." }, { status: 503 });
  }
}
