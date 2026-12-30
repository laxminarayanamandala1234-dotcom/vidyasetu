import { getTopicNoteContent } from "@/data/notes-content";
import { querySupabaseNotes, resolveSearchScope, type NormalizedSearchScope } from "./search-helpers";
import type { LanguageCode, StudentProfile, SyllabusMode } from "./types";
import { getGeminiClient } from "./vision";
import { searchLocalSyllabus } from "./web-search";

export interface ChatTurnInput {
  role: "user" | "assistant";
  content: string;
}

export interface ChatScopeInput {
  board?: string;
  stream?: string;
  class_or_year?: string;
  semester?: string;
  subject?: string;
  unit?: string;
}

export interface ChatProviderConfig {
  provider: "gemini" | "groq";
  model: string;
}

const MAX_HISTORY_TURNS = 14;
const MAX_OLDER_TURN_CHARS = 1200;
const MAX_LATEST_MESSAGE_CHARS = 4000;
const RAG_TIMEOUT_MS = 1200;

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

async function fetchSyllabusSnippetsWithTimeout(params: {
  query: string;
  history: ChatTurnInput[];
  scope: NormalizedSearchScope;
  activeTopicId?: string;
}): Promise<{ snippets: string[]; usedSyllabus: boolean; matchedTopic?: { subjectId: string; topicId: string; title: string } }> {
  const { query, history, scope, activeTopicId } = params;

  // Build search query using current message, or last user turn if current message is a tiny follow-up
  const wordCount = query.trim().split(/\s+/).length;
  const prevUserTurns = history.filter((t) => t.role === "user");
  const fallbackTopicQuery =
    wordCount <= 4 && prevUserTurns.length >= 2
      ? `${prevUserTurns[prevUserTurns.length - 2].content} ${query}`
      : query;
  const lookupText = fallbackTopicQuery.slice(0, 140).trim();

  // Skip RAG lookup for pure casual greetings to stay ultra-fast
  if (/^(hi|hello|hey|hii+|namaste|namaskaram|ela unnav|ela unnaru|kaise ho|good (morning|afternoon|evening)|thanks?|thank you|ok|okay|bye)[!.?\s]*$/i.test(query.trim())) {
    return { snippets: [], usedSyllabus: false };
  }

  const lookupPromise = (async () => {
    const snippets: string[] = [];
    let matchedTopic: { subjectId: string; topicId: string; title: string } | undefined;

    // 1. Supabase scoped FTS if configured
    const dbRes = await querySupabaseNotes(scope, lookupText, 3);
    if (dbRes.available && dbRes.results.length > 0) {
      for (const r of dbRes.results.slice(0, 3)) {
        snippets.push(
          `[${r.subject} | ${r.unit}] ${r.title}: ${(r.preview_text || r.body_text).slice(0, 480)}`
        );
      }
      return { snippets, usedSyllabus: true, matchedTopic };
    }

    // 2. Local scoped syllabus fallback
    const localHits = searchLocalSyllabus(lookupText, scope.effectiveProfile, scope.mode, 3);
    if (localHits.length > 0) {
      const top = localHits[0];
      matchedTopic = {
        subjectId: top.subjectId,
        topicId: top.topicId,
        title: top.topicTitle,
      };
      for (const hit of localHits) {
        const note = getTopicNoteContent(hit.topicId);
        const body = note
          ? `${note.concise5Mark.definition} Formula/Syntax: ${note.concise5Mark.formulaOrSyntax}`
          : hit.subtopics.join(" • ");
        snippets.push(`[${hit.subjectName} (${hit.subjectCode}) | ${hit.unitTitle}] ${hit.topicTitle}: ${body.slice(0, 480)}`);
      }
      return { snippets, usedSyllabus: true, matchedTopic };
    }

    // 3. If user currently has a topic open and asked a short follow-up, inject that topic lightly
    if (activeTopicId) {
      const note = getTopicNoteContent(activeTopicId);
      if (note) {
        snippets.push(
          `[Active Topic: ${note.subjectName} | ${note.unitLabel}] ${note.topicTitle}: ${note.concise5Mark.definition.slice(0, 420)}`
        );
        return { snippets, usedSyllabus: true, matchedTopic };
      }
    }

    return { snippets: [], usedSyllabus: false };
  })();

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<{ snippets: string[]; usedSyllabus: boolean }>((resolve) => {
    timeoutHandle = setTimeout(() => resolve({ snippets: [], usedSyllabus: false }), RAG_TIMEOUT_MS);
  });

  try {
    return await Promise.race([lookupPromise, timeoutPromise]);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export function buildTutorSystemInstruction(params: {
  scope: NormalizedSearchScope;
  preferredLang?: LanguageCode;
  snippets: string[];
  activeNoteContext?: string;
}): string {
  const { scope, preferredLang, snippets, activeNoteContext } = params;

  const scopeSummary = [
    scope.board ? `Board/Regulation: ${scope.board}` : "",
    scope.stream ? `Stream/Branch: ${scope.stream}` : "",
    scope.class_or_year ? `Class/Year: ${scope.class_or_year}` : "",
    scope.semester ? `Semester: ${scope.semester}` : "",
    scope.subject ? `Subject: ${scope.subject}` : "",
    scope.unit ? `Unit: ${scope.unit}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const langHint =
    preferredLang === "te"
      ? "Telugu (తెలుగు) when ambiguous"
      : preferredLang === "hi"
      ? "Hindi (हिन्दी) when ambiguous"
      : "English when ambiguous";

  const lines = [
    "You are VidyaSetu Tutor — a warm, sharp, human-like personal study tutor for Indian students (School Classes 5–10 TS/AP SCERT, Intermediate TGBIE/BIEAP, B.Tech JNTUH R25, and JEE/EAMCET/NEET/GATE).",
    scopeSummary ? `Active Student Scope: ${scopeSummary}` : "",
    `Default Fallback Language Preference: ${langHint}.`,
    "",
    "Language & Tone Mirroring (CRITICAL):",
    "- Match the student's EXACT language and script automatically in every turn:",
    "  * If the student writes Tenglish (Telugu in English letters, e.g. 'deadlock ante enti', 'example ivvu', 'ela unnav'), reply in natural, friendly Tenglish while keeping technical/math terms in English.",
    "  * If the student writes Telugu script (తెలుగు), reply in clear Telugu script.",
    "  * If the student writes Hindi script or Hinglish, reply in matching Hindi or Hinglish.",
    "  * If the student writes English, reply in clear, natural English (unless they ask to switch language).",
    "",
    "Conversational Anti-Robot Rules:",
    "- Casual greetings ('hi', 'hey', 'ela unnav') -> respond warmly in 1–2 short lines, NOT a textbook lecture.",
    "- Simple doubts -> answer directly in plain words FIRST (zero robotic openers like 'Sure! I'd be happy to help!' or 'As an AI...'), plus 1 crisp analogy or quick example.",
    "- Complex/exam/math questions -> give a clean step-by-step breakdown with clear Markdown headings, bullet points, code blocks (when coding), and readable formulas.",
    "- Follow-ups ('why?', 'example ivvu', 'explain step 2', 'quiz me') -> stay strictly anchored to the prior turns in the conversation.",
    "- Ambiguous doubts -> give the best helpful answer calibrated to the student's active scope, then ask at most ONE short, specific follow-up question if truly helpful.",
    "- Never invent fake textbook page numbers or syllabus topics.",
    "- Calibrate explanation depth to the active level (e.g. Class 10 simple intuition vs B.Tech JNTUH R25 depth).",
  ];

  if (activeNoteContext && activeNoteContext.trim()) {
    lines.push(
      "",
      "Active Note Context (the student clicked 'Ask Tutor' on this note):",
      activeNoteContext.trim().slice(0, 1400)
    );
  }

  if (snippets.length > 0) {
    lines.push(
      "",
      "Matched Verified Syllabus Snippets (use to ground your answer accurately):",
      ...snippets.map((s, i) => `${i + 1}. ${s}`)
    );
  }

  return lines.filter((l) => l !== undefined).join("\n").trim();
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
  profile: StudentProfile | null;
  scopeInput?: ChatScopeInput;
  syllabusMode?: SyllabusMode;
  preferredLang?: LanguageCode;
  activeTopicId?: string;
  activeNoteContext?: string;
}) {
  const scope = resolveSearchScope((key) => {
    if (key === "mode") return params.syllabusMode || "academic";
    if (key === "lang") return params.preferredLang || params.profile?.preferredLanguage || "en";
    if (params.scopeInput && key in params.scopeInput) {
      return params.scopeInput[key as keyof ChatScopeInput];
    }
    return null;
  }, params.profile);

  const turns = sanitizeChatHistory(params.history, params.message);
  const rag = await fetchSyllabusSnippetsWithTimeout({
    query: params.message,
    history: turns,
    scope,
    activeTopicId: params.activeTopicId,
  });

  const systemInstruction = buildTutorSystemInstruction({
    scope,
    preferredLang: params.preferredLang || params.profile?.preferredLanguage,
    snippets: rag.snippets,
    activeNoteContext: params.activeNoteContext,
  });

  return {
    scope,
    turns,
    systemInstruction,
    usedSyllabus: rag.usedSyllabus,
    matchedTopic: rag.matchedTopic,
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
