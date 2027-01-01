import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { generateBoardSlides, LESSON_LANGUAGES, validateCodingLessonContext, type LessonMode } from "@/lib/ai-lesson";
import { checkRateLimitStrict } from "@/lib/rate-limit";
import type { LanguageCode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LANGUAGES = new Set<LanguageCode>(Object.keys(LESSON_LANGUAGES) as LanguageCode[]);

function cleanDoubtHistory(value: unknown): Array<{ role: "user" | "assistant"; content: string }> | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const history: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if ((record.role !== "user" && record.role !== "assistant") || typeof record.content !== "string") continue;
    const content = record.content.trim().slice(0, 1000);
    if (content) history.push({ role: record.role, content });
  }
  return history;
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = ensureUserProfile({ userId });
  const rate = await checkRateLimitStrict(`video-doubt:${userId}`, 30, 60_000);
  if (!rate.available) {
    return NextResponse.json({ error: "Doubt help is temporarily unavailable because its rate limit cannot be enforced." }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Doubt limit reached. Retry in ${rate.retryAfterSeconds}s.` },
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
  const lessonSummary = typeof input.lessonSummary === "string" ? input.lessonSummary.trim().slice(0, 9000) : "";
  const doubtText = typeof input.doubtText === "string" ? input.doubtText.trim().slice(0, 1200) : "";
  const language = input.language === undefined
    ? profile.preferredLanguage
    : typeof input.language === "string" ? input.language as LanguageCode : null;
  const mode: LessonMode = input.mode === undefined ? "academic" : input.mode === "coding" ? "coding" : "academic";
  const coding = mode === "coding" ? validateCodingLessonContext(input.coding) || undefined : undefined;
  const doubtHistory = cleanDoubtHistory(input.doubtHistory);
  if (input.mode !== undefined && input.mode !== "academic" && input.mode !== "coding") {
    return NextResponse.json({ error: "Unsupported lesson mode." }, { status: 400 });
  }
  if (!topic || !doubtText) return NextResponse.json({ error: "Topic and doubt text are required." }, { status: 400 });
  if (!language || !LANGUAGES.has(language)) return NextResponse.json({ error: "Unsupported lesson language." }, { status: 400 });
  if (mode === "coding" && !coding) {
    return NextResponse.json({ error: "Coding doubts need the active source code and programming language." }, { status: 400 });
  }
  if (!doubtHistory) return NextResponse.json({ error: "Doubt history must be a list of turns." }, { status: 400 });
  const context = doubtHistory.map((turn) => `${turn.role}: ${turn.content}`).join("\n");
  if (context.length > 120000) {
    return NextResponse.json({ error: "This doubt session is too long to send safely. Please start a new lesson." }, { status: 413 });
  }

  try {
    const sectionTitle = `Doubt #${doubtHistory.filter((turn) => turn.role === "user").length + 1}`;
    const slides = await generateBoardSlides({
      topic,
      sourceText: [
        `Student's exact question: ${doubtText}`,
        lessonSummary ? `Lesson summary: ${lessonSummary}` : "",
        "Give a focused explanation of the specific point the student did not understand, then include a concrete example.",
      ].filter(Boolean).join("\n\n"),
      subject: "Interactive doubt clarification",
      scope: "Current whiteboard lesson",
      language,
      mode,
      coding,
      sectionTitle,
      context,
      signal: request.signal,
    });
    return NextResponse.json(
      { slides, sectionTitle, language },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    if (request.signal.aborted) return NextResponse.json({ error: "Doubt request was cancelled." }, { status: 499 });
    console.error("[VidyaSetu] Doubt explanation failed.", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Could not explain this doubt. Please try again." }, { status: 503 });
  }
}
