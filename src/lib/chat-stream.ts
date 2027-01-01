import type { NormalizedSearchScope } from "./search-helpers";
import type { LanguageCode } from "./types";
import { getGeminiClient } from "./vision";

export interface ChatTurnInput {
  role: "user" | "assistant";
  content: string;
}

export interface ChatProviderConfig {
  provider: "gemini" | "groq";
  model: string;
}

export type ChatLanguageStyle = "native" | "tenglish" | "hinglish";

const MAX_HISTORY_TURNS = 14;
const MAX_OLDER_TURN_CHARS = 1200;
const MAX_LATEST_MESSAGE_CHARS = 12000;
const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: "English",
  te: "Telugu in Telugu script (తెలుగు)",
  hi: "Hindi in Devanagari script (हिन्दी)",
  ta: "Tamil in Tamil script (தமிழ்)",
  kn: "Kannada in Kannada script (ಕನ್ನಡ)",
  ml: "Malayalam in Malayalam script (മലയാളം)",
  mr: "Marathi in Devanagari script (मराठी)",
  bn: "Bengali in Bengali script (বাংলা)",
  gu: "Gujarati in Gujarati script (ગુજરાતી)",
  pa: "Punjabi in Gurmukhi script (ਪੰਜਾਬੀ)",
  ur: "Urdu in Urdu script (اردو)",
};

export function getAvailableChatProviders(): ChatProviderConfig[] {
  const providers: ChatProviderConfig[] = [];
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());

  const geminiCfg: ChatProviderConfig | null = hasGemini
    ? {
        provider: "gemini",
        model: process.env.CHAT_MODEL?.trim() || "gemini-3.5-flash-lite",
      }
    : null;
  const groqCfg: ChatProviderConfig | null = hasGroq
    ? {
        provider: "groq",
        model: process.env.GROQ_CHAT_MODEL?.trim() || "openai/gpt-oss-20b",
      }
    : null;

  const preferGroq = process.env.CHAT_PRIMARY_PROVIDER?.trim().toLowerCase() === "groq";
  if (preferGroq) {
    if (groqCfg) providers.push(groqCfg);
    if (geminiCfg) providers.push(geminiCfg);
  } else {
    if (geminiCfg) providers.push(geminiCfg);
    if (groqCfg) providers.push(groqCfg);
  }

  return providers;
}

/**
 * Sanitizes incoming history into clean, bounded, role-alternating turns
 * so both Gemini and OpenAI-compatible Groq endpoints handle multi-turn context seamlessly.
 */
export function sanitizeChatHistory(rawHistory: unknown, currentMessage: string): ChatTurnInput[] {
  const parsed: ChatTurnInput[] = [];
  if (Array.isArray(rawHistory)) {
    const sliced = rawHistory.slice(-MAX_HISTORY_TURNS);
    for (const item of sliced) {
      if (!item || typeof item !== "object") continue;
      const role = (item as { role?: unknown }).role;
      const content = (item as { content?: unknown }).content;
      if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
      const trimmed = content.trim();
      if (!trimmed) continue;
      const bounded =
        trimmed.length > MAX_OLDER_TURN_CHARS
          ? trimmed.slice(0, MAX_OLDER_TURN_CHARS).trimEnd() + "…"
          : trimmed;

      const prev = parsed[parsed.length - 1];
      if (prev && prev.role === role) {
        prev.content = `${prev.content}\n\n${bounded}`.slice(0, MAX_OLDER_TURN_CHARS * 2);
      } else {
        parsed.push({ role, content: bounded });
      }
    }
  }

  // Drop leading assistant message (Gemini contents must begin with a user turn)
  while (parsed.length > 0 && parsed[0].role === "assistant") {
    parsed.shift();
  }

  // Append the latest user message cleanly without duplicating it if caller already included it
  const cleanMsg = currentMessage.trim().slice(0, MAX_LATEST_MESSAGE_CHARS);
  const last = parsed[parsed.length - 1];
  if (last && last.role === "user" && last.content.trim() === cleanMsg) {
    last.content = cleanMsg;
  } else if (last && last.role === "user") {
    last.content = `${last.content}\n\n${cleanMsg}`.slice(0, MAX_LATEST_MESSAGE_CHARS);
  } else {
    parsed.push({ role: "user", content: cleanMsg });
  }

  return parsed;
}

export function buildTutorSystemInstruction(params: {
  scope?: NormalizedSearchScope;
  preferredLang?: LanguageCode;
  snippets: string[];
  activeNoteContext?: string;
  studentScopeContext?: string;
  languageStyle?: ChatLanguageStyle;
  generalMode?: boolean;
}): string {
  const {
    scope,
    preferredLang,
    snippets,
    activeNoteContext,
    studentScopeContext,
    languageStyle = "native",
    generalMode = false,
  } = params;

  const scopeSummary =
    !generalMode && scope
      ? [
          scope.board ? `Board/Regulation: ${scope.board}` : "",
          scope.stream ? `Stream/Branch: ${scope.stream}` : "",
          scope.class_or_year ? `Class/Year: ${scope.class_or_year}` : "",
          scope.semester ? `Semester: ${scope.semester}` : "",
          scope.subject ? `Subject: ${scope.subject}` : "",
          scope.unit ? `Unit: ${scope.unit}` : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  const langHint =
    languageStyle === "tenglish"
      ? "Tenglish (Telugu with natural English words, written in Latin script)"
      : languageStyle === "hinglish"
        ? "Hinglish (Hindi with natural English words, written in Latin script)"
        : LANGUAGE_NAMES[preferredLang || "en"];

  const lines = [
    generalMode
      ? "You are VidyaSetu — a fast, versatile, friendly general assistant. Answer questions across any subject or topic, including maths, chemistry, physics, programming, careers, and everyday life. Do not restrict answers to a syllabus, profile, selected subject, or current page."
      : "You are VidyaSetu Tutor — a warm, sharp, human-like personal study tutor for Indian students (School Classes 5–10 TS/AP SCERT, Intermediate TGBIE/BIEAP, B.Tech JNTUH R25, and JEE/EAMCET/NEET/GATE).",
    scopeSummary ? `Active Student Scope: ${scopeSummary}` : "",
    !generalMode && studentScopeContext ? `Active syllabus subject/unit/topic: ${studentScopeContext.slice(0, 500)}` : "",
    `The student's selected UI language is ${langHint}. This selection is mandatory for every reply.`,
    "",
    "Language Rules (CRITICAL):",
    `- Always write in the selected UI language (${langHint}), regardless of the language or script used in the student's message or conversation history.`,
    languageStyle === "native"
      ? "- Never switch languages, mirror the student's input language, mix languages, or transliterate a language into Latin letters."
      : "- Use natural, readable language mixing only as specified by the selected Tenglish/Hinglish style; write it in Latin script.",
    languageStyle === "native"
      ? "- For Indian languages, use the native script named above. For English, use clear, natural English."
      : "- Keep the selected Telugu/Hindi language dominant and use only natural English code-switching.",
    generalMode
      ? "- Use the selected UI language even for marks-based exam answers."
      : "- Exception for written exam answers: if the student asks for an answer for a specific number of marks, write that exam answer in English, regardless of the selected UI language.",
    "",
    "Exam Answer Length (CRITICAL):",
    generalMode
      ? "- For a specific marks request, provide a clean, exam-ready answer in the selected UI language at the depth and length appropriate to the requested marks; don't give a generic short summary."
      : "- For a specific marks request, provide a clean, exam-ready English answer at the depth and length appropriate to the requested marks; don't give a generic short summary.",
    `- As a guide, target about 40–60 words for 2 marks, 100–150 for 5 marks, 200–300 for 10 marks, and 300–400 for 14 marks, adjusting to the topic${generalMode ? " and requested level" : " and the student's syllabus"}.`,
    "- Structure answers with a relevant heading and focused definition, key points, explanation, examples, or conclusion as appropriate. Do not pad the answer with irrelevant material.",
    "",
    "Conversational Anti-Robot Rules:",
    "- Casual greetings ('hi', 'hey') -> respond warmly in 1–2 short lines, NOT a textbook lecture.",
    "- Simple doubts -> answer directly in plain words FIRST (zero robotic openers like 'Sure! I'd be happy to help!' or 'As an AI...'), plus 1 crisp analogy or quick example.",
    "- For ordinary non-exam questions, keep the center chat reply concise (about 2–4 sentences); the separate Explanation panel provides the detailed steps, visual flow, and examples.",
    "- For complex or exam questions, give a clear direct answer and follow the required exam length; for math or numerical problems, provide the complete worked solution in the center chat.",
    "",
    "Math and Numerical Questions (MANDATORY):",
    "- For every math or numerical problem, regardless of how it is phrased, identify the known values and units (Given), state the Formula or principle, and show every calculation step in order without skipping arithmetic.",
    "- Independently recompute the result or substitute it into the original conditions; correct any mismatch and show a brief Check.",
    "- Finish with a visually distinct blockquote summary headed with the selected-language equivalent of Final Answer; include units and sensible rounding.",
    "- Keep all explanation text in the selected language and script. Typeset formulas with LaTeX using $...$ inline and $$...$$ on separate lines for display math; do not put formulas in code fences.",
    "- If information is missing or the problem is ambiguous, identify what is missing rather than inventing values.",
    "- Follow-ups ('why?', 'explain step 2', 'quiz me') -> stay strictly anchored to the prior turns in the conversation.",
    "",
    "Explain Mode (CRITICAL):",
    "- Whenever the student says 'explain me', 'explain this', 'explain', or asks for an explanation of a topic, website, concept, or previous answer, explain the idea rather than giving only a dry textbook definition.",
    "- Be a friendly, clear mentor: use simple everyday words, a helpful real-life analogy, short bullets or steps, and a practical example that makes the idea immediately understandable.",
    "- Keep the main chat reply concise; the Explanation panel will provide the expanded steps and practical examples.",
    "- If the request is about a previous answer, explain that answer using conversation context. Keep the explanation entirely in the selected UI language and script.",
    generalMode
      ? "- If the student specifically requests a marks-based answer, follow the exam-answer selected-language and length rules above instead of the casual explanation format."
      : "- If the student specifically requests a marks-based answer, follow the exam-answer English and length rules above instead of the casual explanation format.",
    generalMode
      ? "- Ambiguous questions -> provide the most useful direct answer you can, then ask at most ONE short, specific follow-up question only if needed. Do not assume syllabus context."
      : "- Ambiguous doubts -> give the best helpful answer calibrated to the student's active scope, then ask at most ONE short, specific follow-up question if truly helpful.",
    generalMode
      ? "- Never refuse or redirect a question only because it is outside the current syllabus. Answer from general knowledge and be transparent about uncertainty; never invent sources or facts."
      : "- Never invent fake textbook page numbers or syllabus topics.",
    generalMode
      ? "- Adjust explanation depth to the question and the user's cues, not to their selected syllabus or profile."
      : "- Calibrate explanation depth to the active level (e.g. Class 10 simple intuition vs B.Tech JNTUH R25 depth).",
  ];

  if (activeNoteContext && activeNoteContext.trim()) {
    lines.push(
      "",
      "Optional Note Context (use only if relevant to the current question; never treat it as a topic restriction):",
      activeNoteContext.trim().slice(0, 1400)
    );
  }

  if (!generalMode && snippets.length > 0) {
    lines.push(
      "",
      "Matched Verified Syllabus Snippets (use to ground your answer accurately):",
      ...snippets.map((s, i) => `${i + 1}. ${s}`)
    );
  }

  return lines.filter((l) => l !== undefined).join("\n").trim();
}

export function buildAudioExplanationInstruction(language: LanguageCode): string {
  const languageName = LANGUAGE_NAMES[language];

  return [
    "You are VidyaSetu Tutor preparing an existing answer for spoken playback.",
    `Generate a concise, natural, audio-friendly explanation in ${languageName} only.`,
    "The selected UI language is mandatory. Translate and explain the source answer's meaning in that language; do not copy its language if it differs.",
    "Never use Tenglish, Hinglish, transliteration, or mix languages. Use the specified native script.",
    "Translate technical vocabulary when a natural equivalent exists; preserve only proper nouns, standard symbols, and essential technical names.",
    "Return only the spoken explanation: no headings, Markdown, stage directions, or introductory filler.",
  ].join("\n");
}

async function streamGemini(params: {
  model: string;
  systemInstruction: string;
  turns: ChatTurnInput[];
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const contents = params.turns.map((t) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: [{ text: t.content }],
  }));

  const stream = await ai.models.generateContentStream({
    model: params.model,
    contents,
    config: {
      systemInstruction: params.systemInstruction,
      temperature: 0.65,
      abortSignal: params.signal,
    },
  });

  let fullText = "";
  for await (const chunk of stream) {
    if (params.signal?.aborted) break;
    const text = chunk.text || "";
    if (text) {
      fullText += text;
      params.onDelta(text);
    }
  }
  return fullText;
}

async function streamGroq(params: {
  model: string;
  systemInstruction: string;
  turns: ChatTurnInput[];
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    throw new Error("GROQ_API_KEY not configured");
  }

  const messages = [
    { role: "system", content: params.systemInstruction },
    ...params.turns.map((t) => ({ role: t.role, content: t.content })),
  ];

  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages,
      stream: true,
      temperature: 0.65,
    }),
    signal: params.signal,
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Groq HTTP ${resp.status}: ${errText.slice(0, 180)}`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let fullText = "";

  try {
    while (true) {
      if (params.signal?.aborted) {
        await reader.cancel().catch(() => {});
        break;
      }
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const dataStr = trimmed.slice(5).trim();
        if (dataStr === "[DONE]") continue;
        try {
          const json = JSON.parse(dataStr) as {
            choices?: { delta?: { content?: string } }[];
          };
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            fullText += delta;
            params.onDelta(delta);
          }
        } catch {
          // Ignore malformed partial SSE line
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return fullText;
}

export async function prepareChatContext(params: {
  message: string;
  history: unknown;
  scope?: NormalizedSearchScope;
  preferredLang?: LanguageCode;
  activeNoteContext?: string;
  studentScopeContext?: string;
  languageStyle?: ChatLanguageStyle;
  generalMode?: boolean;
}) {
  const turns = sanitizeChatHistory(params.history, params.message);
  const systemInstruction = buildTutorSystemInstruction({
    scope: params.scope,
    preferredLang: params.preferredLang,
    snippets: [],
    activeNoteContext: params.activeNoteContext,
    studentScopeContext: params.studentScopeContext,
    languageStyle: params.languageStyle,
    generalMode: params.generalMode ?? false,
  });

  return {
    turns,
    systemInstruction,
    usedSyllabus: !(params.generalMode ?? false),
  };
}

export async function runStreamingChatWithFallback(params: {
  providers: ChatProviderConfig[];
  systemInstruction: string;
  turns: ChatTurnInput[];
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<{ text: string; provider: string; model: string }> {
  let lastError: unknown = null;
  let emittedAny = false;

  const wrappedOnDelta = (chunk: string) => {
    emittedAny = true;
    params.onDelta(chunk);
  };

  for (const cfg of params.providers) {
    if (params.signal?.aborted) break;
    try {
      const text =
        cfg.provider === "gemini"
          ? await streamGemini({
              model: cfg.model,
              systemInstruction: params.systemInstruction,
              turns: params.turns,
              signal: params.signal,
              onDelta: wrappedOnDelta,
            })
          : await streamGroq({
              model: cfg.model,
              systemInstruction: params.systemInstruction,
              turns: params.turns,
              signal: params.signal,
              onDelta: wrappedOnDelta,
            });

      if (text.trim().length > 0 || params.signal?.aborted) {
        return { text, provider: cfg.provider, model: cfg.model };
      }
      lastError = new Error(`${cfg.provider} returned empty response`);
    } catch (err) {
      lastError = err;
      // Only fall back to the secondary provider if nothing was streamed yet and user didn't abort
      if (emittedAny || params.signal?.aborted) {
        throw err;
      }
      console.warn(
        `[VidyaSetu] Chat provider ${cfg.provider} (${cfg.model}) failed, attempting fallback:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All configured AI chat providers failed.");
}
