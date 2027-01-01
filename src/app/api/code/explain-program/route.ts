import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  CODING_LANGUAGES,
  ensureExtension,
  LANGUAGE_EXTENSIONS,
  type CodingLanguageId,
} from "@/lib/coding";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getRedisClient } from "@/lib/redis";
import { getGeminiClient, safeParseJsonObject } from "@/lib/vision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_QUERY_CHARS = 200;
const MAX_CODE_OVERRIDE_BYTES = 32 * 1024;
const CACHE_TTL_SEC = 24 * 60 * 60; // 24 hours
const LRU_MAX = 150;
const REDIS_TIMEOUT_MS = 400;

export type ExplanationLanguage =
  | "english"
  | "telugu"
  | "tenglish"
  | "hindi"
  | "hinglish"
  | "tamil"
  | "kannada"
  | "malayalam";

const EXPLANATION_LANGUAGE_INSTRUCTIONS: Record<ExplanationLanguage, string> = {
  english: "Simple, clear, beginner-friendly Indian English.",
  telugu:
    "Clear contemporary Telugu script (తెలుగు). Keep programming keywords, code identifiers, and standard technical terms in English where clearer.",
  tenglish:
    "Natural, student-friendly Tenglish (Telugu grammar written in English/Latin letters, e.g., 'Ee loop 1 nundi n varaku run avutundi'). Keep programming keywords and technical terms in English.",
  hindi:
    "Clear contemporary Hindi script (हिन्दी). Keep programming keywords, code identifiers, and standard technical terms in English where clearer.",
  hinglish:
    "Natural, student-friendly Hinglish (Hindi grammar written in English/Latin letters, e.g., 'Ye loop 1 se n tak chalta hai'). Keep programming keywords and technical terms in English.",
  tamil:
    "Clear contemporary Tamil script (தமிழ்). Keep programming keywords and standard technical terms in English where clearer.",
  kannada:
    "Clear contemporary Kannada script (ಕನ್ನಡ). Keep programming keywords and standard technical terms in English where clearer.",
  malayalam:
    "Clear contemporary Malayalam script (മലയാളം). Keep programming keywords and standard technical terms in English where clearer.",
};

const VALID_EXPLANATION_LANGS = new Set<string>(Object.keys(EXPLANATION_LANGUAGE_INSTRUCTIONS));
const VALID_PROG_LANGS = new Set<string>(CODING_LANGUAGES.map((l) => l.id));

export interface ExplainProgramPayload {
  title: string;
  filename: string;
  summary: string;
  code: string;
  sample_stdin: string;
  expected_output: string;
  step_by_step: { part: string; explanation: string }[];
  time_complexity: string;
  key_points: string[];
  quiz_questions?: {
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
  }[];
  code_puzzles?: {
    prompt: string;
    code_with_blank: string;
    answer: string;
    hint: string;
    explanation: string;
  }[];
}

interface CacheEntry {
  value: { program: ExplainProgramPayload; provider: string; model: string };
  expiresAt: number;
}

declare global {
  var __vidyaExplainProgramLru: Map<string, CacheEntry> | undefined;
}

const lruCache = (globalThis.__vidyaExplainProgramLru ??= new Map<string, CacheEntry>());

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(t);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(t);
        resolve(fallback);
      });
  });
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "local";
}

function lruGet(key: string): CacheEntry["value"] | null {
  const entry = lruCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    lruCache.delete(key);
    return null;
  }
  lruCache.delete(key);
  lruCache.set(key, entry);
  return entry.value;
}

function lruSet(key: string, value: CacheEntry["value"]): void {
  if (lruCache.has(key)) lruCache.delete(key);
  if (lruCache.size >= LRU_MAX) {
    const oldest = lruCache.keys().next().value;
    if (oldest !== undefined) lruCache.delete(oldest);
  }
  lruCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_SEC * 1000 });
}

interface ProviderConfig {
  provider: "gemini" | "groq";
  model: string;
}

function getAvailableProviders(): ProviderConfig[] {
  const list: ProviderConfig[] = [];
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());

  const gemini: ProviderConfig | null = hasGemini
    ? { provider: "gemini", model: process.env.CHAT_MODEL?.trim() || "gemini-3.5-flash-lite" }
    : null;
  const groq: ProviderConfig | null = hasGroq
    ? { provider: "groq", model: process.env.GROQ_CHAT_MODEL?.trim() || "openai/gpt-oss-20b" }
    : null;

  const preferGroq = process.env.CHAT_PRIMARY_PROVIDER?.trim().toLowerCase() === "groq";
  if (preferGroq) {
    if (groq) list.push(groq);
    if (gemini) list.push(gemini);
  } else {
    if (gemini) list.push(gemini);
    if (groq) list.push(groq);
  }
  return list;
}

function buildPrompt(params: {
  query: string;
  programmingLanguage: CodingLanguageId;
  explanationLanguage: ExplanationLanguage;
  codeOverride?: string;
  errorOverride?: string;
  includeQuiz?: boolean;
  runOutput?: string;
}): string {
  const ext = LANGUAGE_EXTENSIONS[params.programmingLanguage];
  const langLabel =
    CODING_LANGUAGES.find((l) => l.id === params.programmingLanguage)?.label ||
    params.programmingLanguage;
  const explanationGuide = EXPLANATION_LANGUAGE_INSTRUCTIONS[params.explanationLanguage];

  const modeInstructions = params.errorOverride
    ? [
        "MODE: DEBUG EXISTING CODE.",
        "Explain the exact compiler/runtime error and give a precise, actionable fix for the provided code.",
        "In summary, state the root cause. In step_by_step, identify the exact line or location and show the smallest correction.",
        "Do not rewrite the full program. Put the exact original source unchanged in the code field.",
        `Observed Error:\n${params.errorOverride}`,
        "",
        "Provided Code:",
        "```",
        params.codeOverride || "",
        "```",
      ]
    : params.codeOverride
    ? [
        "MODE: EXPLAIN EXISTING CODE.",
        "Explain the EXACT code provided below without altering, removing, or rewriting it.",
        'Put that exact original code unchanged in the "code" field.',
        "",
        "Provided Code:",
        "```",
        params.codeOverride,
        "```",
      ]
    : [
        "MODE: SEARCH / GENERATE PROGRAM.",
        `Write a clean, accurate, beginner-friendly, complete runnable ${langLabel} program (extension ${ext}) solving: "${params.query}".`,
        "Make sure the code compiles/runs cleanly without external dependencies.",
        params.programmingLanguage === "java"
          ? "For Java, use `public class Main` and filename `Main.java`."
          : `Use a descriptive snake_case filename ending with "${ext}".`,
      ];

  const quizInstructions = params.includeQuiz
    ? [
          "",
          "Generate exactly 3 multiple-choice questions and exactly 2 code puzzles specifically about the exact provided code and its observed output.",
          "Each MCQ must have 4 options, a zero-based correct_index, and a brief explanation.",
          "Each code puzzle must remove one meaningful token from a real source line using the literal placeholder _____; include the exact token as answer, plus a hint and explanation.",
          `Observed program output:\n${params.runOutput || "(no standard output)"}`,
      ]
    : [];

  return [
    "You are VidyaSetu Coding Tutor helping Indian students understand programs clearly.",
    `Programming Language: ${langLabel} (${ext})`,
    `Explanation Language: ${params.explanationLanguage.toUpperCase()} — ${explanationGuide}`,
    "",
    ...modeInstructions,
    "",
    "Respond with ONLY a single valid JSON object (no markdown fences, no extra prose outside JSON) using these exact keys:",
    "{",
    '  "title": "Short program title",',
    `  "filename": "descriptive_name${ext}",`,
    '  "summary": "1-2 line overview strictly in the requested Explanation Language",',
    '  "code": "complete runnable source code",',
    '  "sample_stdin": "optional sample stdin input or empty string",',
    '  "expected_output": "optional deterministic sample output or empty string",',
    '  "step_by_step": [',
    '    { "part": "line range or snippet label (e.g. Lines 1-4)", "explanation": "clear step explanation strictly in Explanation Language" }',
    "  ],",
    '  "time_complexity": "e.g. O(n) or N/A",',
    `  "key_points": ["3-4 short takeaway bullets strictly in Explanation Language"]${params.includeQuiz ? "," : ""}`,
    ...(params.includeQuiz
      ? [
          '  "quiz_questions": [{ "question": "...", "options": ["...", "...", "...", "..."], "correct_index": 0, "explanation": "..." }],',
          '  "code_puzzles": [{ "prompt": "...", "code_with_blank": "... _____ ...", "answer": "...", "hint": "...", "explanation": "..." }]',
        ]
      : []),
    "}",
    ...quizInstructions,
    "",
    "Rules:",
    "- Write summary, step_by_step[].explanation, and key_points STRICTLY in the requested Explanation Language.",
    "- Escape newlines as \\n and quotes properly inside JSON strings.",
    "- Keep step_by_step concise and accurate (4 to 8 logical steps).",
  ].join("\n");
}

async function callGemini(model: string, prompt: string): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) throw new Error("GEMINI_API_KEY missing");
  const resp = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      temperature: 0.35,
      responseMimeType: "application/json",
    },
  });
  return resp.text || "";
}

async function callGroq(model: string, prompt: string): Promise<string> {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) throw new Error("GROQ_API_KEY missing");
  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You output strictly valid JSON objects with no prose outside JSON.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.35,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!resp.ok) {
    const errTxt = await resp.text().catch(() => "");
    throw new Error(`Groq HTTP ${resp.status}: ${errTxt.slice(0, 160)}`);
  }
  const data = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content || "";
}

function normalizePayload(
  raw: Partial<ExplainProgramPayload> | null,
  programmingLanguage: CodingLanguageId,
  query: string,
  codeOverride?: string,
  includeQuiz = false
): ExplainProgramPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const code = codeOverride ? codeOverride : typeof raw.code === "string" ? raw.code : "";
  if (!code.trim()) return null;

  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 120)
      : query.trim().slice(0, 80) || "Program Explanation";

  const filename = ensureExtension(
    typeof raw.filename === "string" && raw.filename.trim()
      ? raw.filename.trim()
      : title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32),
    programmingLanguage
  );

  const steps = Array.isArray(raw.step_by_step)
    ? raw.step_by_step
        .filter((s) => s && typeof s === "object" && typeof s.explanation === "string")
        .slice(0, 12)
        .map((s) => ({
          part: typeof s.part === "string" && s.part.trim() ? s.part.trim().slice(0, 60) : "Step",
          explanation: s.explanation.trim().slice(0, 600),
        }))
    : [];

  const keyPoints = Array.isArray(raw.key_points)
    ? raw.key_points
        .filter((k): k is string => typeof k === "string" && k.trim().length > 0)
        .slice(0, 8)
        .map((k) => k.trim().slice(0, 260))
    : [];

  const quizQuestions = includeQuiz && Array.isArray(raw.quiz_questions)
    ? raw.quiz_questions
        .filter(
          (question) =>
            question &&
            typeof question.question === "string" &&
            Array.isArray(question.options) &&
            question.options.length >= 2 &&
            question.options.every((option) => typeof option === "string" && option.trim().length > 0) &&
            Number.isInteger(question.correct_index) &&
            question.correct_index >= 0 &&
            question.correct_index < question.options.length
        )
        .slice(0, 5)
        .map((question) => ({
          question: question.question.trim().slice(0, 400),
          options: question.options
            .filter((option): option is string => typeof option === "string" && option.trim().length > 0)
            .slice(0, 6)
            .map((option) => option.trim().slice(0, 240)),
          correct_index: question.correct_index,
          explanation: typeof question.explanation === "string" ? question.explanation.trim().slice(0, 600) : "",
        }))
    : [];

  const codePuzzles = includeQuiz && Array.isArray(raw.code_puzzles)
    ? raw.code_puzzles
        .filter(
          (puzzle) =>
            puzzle &&
            typeof puzzle.prompt === "string" &&
            typeof puzzle.code_with_blank === "string" &&
            typeof puzzle.answer === "string" &&
            puzzle.answer.trim().length > 0
        )
        .slice(0, 4)
        .map((puzzle) => ({
          prompt: puzzle.prompt.trim().slice(0, 300),
          code_with_blank: puzzle.code_with_blank.slice(0, 1200),
          answer: puzzle.answer.trim().slice(0, 120),
          hint: typeof puzzle.hint === "string" ? puzzle.hint.trim().slice(0, 300) : "",
          explanation: typeof puzzle.explanation === "string" ? puzzle.explanation.trim().slice(0, 600) : "",
        }))
    : [];

  return {
    title,
    filename,
    summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, 500) : "",
    code,
    sample_stdin: typeof raw.sample_stdin === "string" ? raw.sample_stdin : "",
    expected_output: typeof raw.expected_output === "string" ? raw.expected_output : "",
    step_by_step: steps,
    time_complexity:
      typeof raw.time_complexity === "string" && raw.time_complexity.trim()
        ? raw.time_complexity.trim().slice(0, 60)
        : "N/A",
    key_points: keyPoints,
    ...(includeQuiz ? { quiz_questions: quizQuestions, code_puzzles: codePuzzles } : {}),
  };
}

export async function POST(req: Request) {
  let body: {
    query?: unknown;
    programmingLanguage?: unknown;
    explanationLanguage?: unknown;
    codeOverride?: unknown;
    errorOverride?: unknown;
    includeQuiz?: unknown;
    runOutput?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ status: "error", message: "Invalid JSON body." }, { status: 400 });
  }

  const query = typeof body.query === "string" ? body.query.trim() : "";
  const codeOverride = typeof body.codeOverride === "string" ? body.codeOverride : undefined;
  const errorOverride = typeof body.errorOverride === "string" ? body.errorOverride.trim() : undefined;
  const includeQuiz = body.includeQuiz === true;
  const runOutput = typeof body.runOutput === "string" ? body.runOutput.slice(0, 4000) : "";
  const hasCodeOverride = Boolean(codeOverride && codeOverride.trim().length > 0);

  if (!query && !hasCodeOverride) {
    return NextResponse.json(
      { status: "error", message: "Please provide a program query or code to explain." },
      { status: 400 }
    );
  }
  if (query.length > MAX_QUERY_CHARS) {
    return NextResponse.json(
      { status: "error", message: `Query must be ${MAX_QUERY_CHARS} characters or fewer.` },
      { status: 400 }
    );
  }
  if (codeOverride && Buffer.byteLength(codeOverride, "utf8") > MAX_CODE_OVERRIDE_BYTES) {
    return NextResponse.json(
      { status: "error", message: "Code snippet exceeds the 32 KB limit." },
      { status: 413 }
    );
  }
  if (errorOverride && errorOverride.length > 4000) {
    return NextResponse.json({ status: "error", message: "Error details exceed the 4 KB limit." }, { status: 413 });
  }

  const rawProgLang =
    typeof body.programmingLanguage === "string"
      ? body.programmingLanguage.trim().toLowerCase()
      : "python";
  const programmingLanguage = (
    VALID_PROG_LANGS.has(rawProgLang) ? rawProgLang : "python"
  ) as CodingLanguageId;

  const rawExplLang =
    typeof body.explanationLanguage === "string"
      ? body.explanationLanguage.trim().toLowerCase()
      : "english";
  const explanationLanguage = (
    VALID_EXPLANATION_LANGS.has(rawExplLang) ? rawExplLang : "english"
  ) as ExplanationLanguage;

  // Lightweight per-IP rate limit
  const userId = await getAuthenticatedUserId();
  if (userId) ensureUserProfile({ userId });
  const rate = await checkRateLimit(`explain:${userId || getClientIp(req)}`, 25, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        status: "error",
        message: `Rate limit reached. Please retry in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  // Check cache first (so repeated lookups and language switches return instantly)
  const cacheDigest = crypto
    .createHash("sha256")
    .update(
      `${programmingLanguage}\0${explanationLanguage}\0${query.toLowerCase()}\0${
        hasCodeOverride ? codeOverride : ""
      }\0${errorOverride || ""}\0${includeQuiz ? "quiz" : ""}\0${runOutput}`
    )
    .digest("hex");
  const cacheKey = `explainprog:v1:${cacheDigest}`;

  const localHit = lruGet(cacheKey);
  if (localHit) {
    return NextResponse.json({
      status: "success",
      cache_hit: true,
      ...localHit,
    });
  }

  const redis = getRedisClient();
  if (redis) {
    const remoteHit = await withTimeout(
      redis.get<CacheEntry["value"]>(cacheKey),
      REDIS_TIMEOUT_MS,
      null
    );
    if (remoteHit?.program) {
      lruSet(cacheKey, remoteHit);
      return NextResponse.json({
        status: "success",
        cache_hit: true,
        ...remoteHit,
      });
    }
  }

  const providers = getAvailableProviders();
  if (providers.length === 0) {
    return NextResponse.json(
      {
        status: "error",
        message:
          "Add GEMINI_API_KEY or GROQ_API_KEY to .env.local to generate programs and multi-language explanations.",
      },
      { status: 503 }
    );
  }

  const prompt = buildPrompt({
    query,
    programmingLanguage,
    explanationLanguage,
    codeOverride: hasCodeOverride ? codeOverride : undefined,
    errorOverride,
    includeQuiz,
    runOutput,
  });

  let lastErr = "";
  for (const cfg of providers) {
    try {
      const rawText =
        cfg.provider === "gemini"
          ? await callGemini(cfg.model, prompt)
          : await callGroq(cfg.model, prompt);
      const parsed = safeParseJsonObject<Partial<ExplainProgramPayload>>(rawText);
      const normalized = normalizePayload(
        parsed,
        programmingLanguage,
        query,
        hasCodeOverride ? codeOverride : undefined,
        includeQuiz
      );
      if (normalized) {
        const entryValue = { program: normalized, provider: cfg.provider, model: cfg.model };
        lruSet(cacheKey, entryValue);
        if (redis) {
          void withTimeout(
            redis.set(cacheKey, entryValue, { ex: CACHE_TTL_SEC }),
            REDIS_TIMEOUT_MS,
            null
          );
        }
        return NextResponse.json({
          status: "success",
          cache_hit: false,
          ...entryValue,
        });
      }
      lastErr = `${cfg.provider} returned invalid JSON structure.`;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }

  return NextResponse.json(
    {
      status: "error",
      message: `Could not generate program explanation (${lastErr.slice(0, 120) || "AI provider error"}).`,
    },
    { status: 502 }
  );
}
