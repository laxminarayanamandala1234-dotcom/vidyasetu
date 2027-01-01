import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import {
  buildTutorSystemInstruction,
  getAvailableChatProviders,
  runStreamingChatWithFallback,
} from "@/lib/chat-stream";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isLikelyMathQuestion } from "@/lib/math-question";
import { resolveSearchScope } from "@/lib/search-helpers";
import type { LanguageCode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LANGUAGE_CODES = new Set<LanguageCode>([
  "en", "te", "hi", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "ur",
]);

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  const rate = await checkRateLimit(`math-solve:${userId || getClientIp(req)}`, 8, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Math solution limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: { question?: unknown; language?: unknown; scope?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  const language = typeof body.language === "string" ? body.language : "";
  if (!question || question.length > 4000 || !isLikelyMathQuestion(question)) {
    return NextResponse.json({ error: "A math or numerical question is required." }, { status: 400 });
  }
  if (!LANGUAGE_CODES.has(language as LanguageCode)) {
    return NextResponse.json({ error: "Unsupported response language." }, { status: 400 });
  }

  const providers = getAvailableChatProviders();
  if (providers.length === 0) {
    return NextResponse.json({ error: "AI Tutor is not configured." }, { status: 503 });
  }

  const profile = userId ? ensureUserProfile({ userId }) : null;
  const suppliedScope =
    body.scope && typeof body.scope === "object" && !Array.isArray(body.scope)
      ? (body.scope as Record<string, unknown>)
      : {};
  const scope = resolveSearchScope(
    (key) => (typeof suppliedScope[key] === "string" ? suppliedScope[key] as string : null),
    profile
  );

  const systemInstruction = [
    buildTutorSystemInstruction({ scope, preferredLang: language as LanguageCode, snippets: [] }),
    "",
    "MANDATORY MATH / NUMERICAL SOLUTION FORMAT:",
    "- Solve the student's math or numerical problem completely and accurately in the selected language and its native script. For math solutions, this language rule takes precedence over any exam-answer language exception.",
    "- Identify all known values and units under a heading equivalent to “Given”. State the exact formula or principle under “Formula”.",
    "- Show every calculation and algebraic transformation in clear, ordered steps; do not skip arithmetic.",
    "- Independently recompute the result or substitute it back into the original conditions. Correct any mismatch before responding, and mention the check.",
    "- End with a visually distinct summary box using a blockquote and a heading equivalent to “Final Answer”; include units and sensible rounding.",
    "- Typeset equations with LaTeX using $...$ for inline math and $$...$$ for display math. Do not put math formulas in code fences.",
    "- If required information is missing or the problem is ambiguous, identify what is missing rather than inventing values.",
  ].join("\n");

  let answer = "";
  try {
    const outcome = await runStreamingChatWithFallback({
      providers,
      systemInstruction,
      turns: [{ role: "user", content: question }],
      signal: req.signal,
      onDelta: (delta) => {
        answer += delta;
      },
    });
    const solution = outcome.text || answer;
    if (!solution.trim()) throw new Error("The math solver returned an empty solution.");
    return NextResponse.json({ solution, provider: outcome.provider, model: outcome.model });
  } catch (error) {
    if (req.signal.aborted) {
      return NextResponse.json({ error: "Math solution request was cancelled." }, { status: 499 });
    }
    const message = error instanceof Error ? error.message : "Could not solve this math question.";
    console.error("[VidyaSetu] Math solution generation failed:", message);
    return NextResponse.json({ error: "Could not generate a math solution right now. Please retry." }, { status: 502 });
  }
}
