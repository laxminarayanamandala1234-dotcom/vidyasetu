import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import {
  buildAudioExplanationInstruction,
  getAvailableChatProviders,
  prepareChatContext,
  runStreamingChatWithFallback,
} from "@/lib/chat-stream";
import type { ChatLanguageStyle, CodingProfessorContext } from "@/lib/chat-stream";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { resolveSearchScope } from "@/lib/search-helpers";
import type { ChatMessageItem, LanguageCode, SyllabusMode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPPORTED_LANGUAGE_CODES: readonly string[] = [
  "en",
  "te",
  "hi",
  "ta",
  "kn",
  "ml",
  "mr",
  "bn",
  "gu",
  "pa",
  "ur",
];

function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && SUPPORTED_LANGUAGE_CODES.includes(value);
}

function mapChat(row: Record<string, unknown>): ChatMessageItem {
  let webSources: { title: string; url: string }[] = [];
  if (row.web_sources_json) {
    try {
      webSources = JSON.parse(String(row.web_sources_json)) as { title: string; url: string }[];
    } catch {
      webSources = [];
    }
  }
  return {
    id: String(row.id),
    userId: String(row.user_id),
    streamKey: String(row.stream_key || "general"),
    language: (row.language as LanguageCode) || "en",
    role: (row.role as "user" | "assistant") || "user",
    content: String(row.content),
    suggestedTopicId: row.suggested_topic_id ? String(row.suggested_topic_id) : null,
    suggestedSubjectId: row.suggested_subject_id ? String(row.suggested_subject_id) : null,
    suggestedTopicTitle: row.suggested_topic_title ? String(row.suggested_topic_title) : null,
    detectedDomain: row.detected_domain ? String(row.detected_domain) : null,
    webSources,
    createdAt: String(row.created_at),
  };
}

export async function GET(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = ensureUserProfile({ userId });

  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const generalMode = url.searchParams.get("general") === "true";
  const chatId = url.searchParams.get("chatId")?.trim();
  if (chatId && !/^[a-zA-Z0-9_-]{1,80}$/.test(chatId)) {
    return NextResponse.json({ error: "Invalid chat ID." }, { status: 400 });
  }
  const baseStreamKey = `${computeActiveStreamKey(profile, mode)}${generalMode ? ":general" : ""}`;
  const streamKey = chatId ? `${baseStreamKey}:chat:${chatId}` : baseStreamKey;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM chat_messages WHERE user_id = ? AND stream_key = ? ORDER BY created_at ASC LIMIT 60")
    .all(userId, streamKey) as Record<string, unknown>[];

  return NextResponse.json(
    { messages: rows.map(mapChat), streamKey },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ status: "error", error: "Unauthorized" }, { status: 401 });
  }

  const rate = await checkRateLimit(`chat:${userId}`, 40, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { status: "error", error: `Rate limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: {
    message?: string;
    history?: { role: "user" | "assistant"; content: string }[];
    preferredLang?: LanguageCode;
    language?: LanguageCode;
    listenText?: string;
    activeNoteContext?: string;
    studentScopeContext?: string;
    languageStyle?: ChatLanguageStyle;
    syllabusMode?: SyllabusMode;
    chatId?: string;
    stream?: boolean;
    generalMode?: boolean;
    codingProfessorContext?: CodingProfessorContext;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ status: "error", error: "Invalid JSON body." }, { status: 400 });
  }

  const message = (body.message || "").trim();
  const isListenRequest = body.listenText !== undefined;
  const listenText = typeof body.listenText === "string" ? body.listenText.trim() : "";
  if (isListenRequest && (!listenText || listenText.length > 4000)) {
    return NextResponse.json(
      { status: "error", error: "Listen text must contain between 1 and 4000 characters." },
      { status: 400 }
    );
  }
  if (!isListenRequest && !message) {
    return NextResponse.json({ status: "error", error: "Message is required." }, { status: 400 });
  }

  const profile = ensureUserProfile({ userId });

  const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
  if (body.chatId !== undefined && !/^[a-zA-Z0-9_-]{1,80}$/.test(chatId)) {
    return NextResponse.json({ status: "error", error: "Invalid chat ID." }, { status: 400 });
  }

  const requestedLanguage = body.preferredLang ?? body.language ?? profile.preferredLanguage;
  if (!isLanguageCode(requestedLanguage)) {
    return NextResponse.json({ status: "error", error: "Unsupported chat language." }, { status: 400 });
  }
  const preferredLang = requestedLanguage;
  const languageStyle = body.languageStyle || "native";
  if (
    !["native", "tenglish", "hinglish"].includes(languageStyle) ||
    (languageStyle === "tenglish" && preferredLang !== "te") ||
    (languageStyle === "hinglish" && preferredLang !== "hi")
  ) {
    return NextResponse.json({ status: "error", error: "Unsupported chat language style." }, { status: 400 });
  }

  const providers = getAvailableChatProviders();
  if (providers.length === 0) {
    return NextResponse.json(
      {
        status: "error",
        error:
          "AI Tutor is not configured yet. Add GEMINI_API_KEY (or GROQ_API_KEY) to your server .env.local file.",
      },
      { status: 503 }
    );
  }

  const syllabusMode: SyllabusMode = body.syllabusMode || "academic";
  const generalMode = body.generalMode === true;
  if (isListenRequest) {
    try {
      const outcome = await runStreamingChatWithFallback({
        providers,
        systemInstruction: buildAudioExplanationInstruction(preferredLang),
        turns: [{ role: "user", content: `Explain this answer:\n\n${listenText}` }],
        signal: req.signal,
        onDelta: () => {},
      });
      return NextResponse.json({ ok: true, text: outcome.text.trim() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate audio explanation.";
      return NextResponse.json({ status: "error", error: msg }, { status: 502 });
    }
  }

  const baseStreamKey = `${computeActiveStreamKey(profile, syllabusMode)}${generalMode ? ":general" : ""}`;
  const streamKey = chatId ? `${baseStreamKey}:chat:${chatId}` : baseStreamKey;
  const db = getDb();

  // Save user turn cleanly
  const userMsgId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO chat_messages (id, user_id, stream_key, language, role, content)
     VALUES (?, ?, ?, ?, 'user', ?)`
  ).run(userMsgId, userId, streamKey, preferredLang, message);

  // Use client-sent history when provided, else load recent turns from SQLite (isolated per user + stream)
  let historySource: unknown = body.history;
  if (!Array.isArray(historySource)) {
    const dbHistory = db
      .prepare(
        `SELECT role, content FROM chat_messages
         WHERE user_id = ? AND stream_key = ? AND id != ?
         ORDER BY created_at DESC LIMIT 14`
      )
      .all(userId, streamKey, userMsgId) as { role: string; content: string }[];
    historySource = dbHistory.reverse();
  }

  const codingProfessorContext =
    body.codingProfessorContext &&
    typeof body.codingProfessorContext === "object" &&
    typeof body.codingProfessorContext.programmingLanguage === "string" &&
    typeof body.codingProfessorContext.filename === "string"
      ? {
          programmingLanguage: body.codingProfessorContext.programmingLanguage.slice(0, 60),
          filename: body.codingProfessorContext.filename.slice(0, 120),
          code: typeof body.codingProfessorContext.code === "string" ? body.codingProfessorContext.code.slice(0, 12000) : "",
          lastError: typeof body.codingProfessorContext.lastError === "string" ? body.codingProfessorContext.lastError.slice(0, 2000) : undefined,
          lastOutput: typeof body.codingProfessorContext.lastOutput === "string" ? body.codingProfessorContext.lastOutput.slice(0, 2000) : undefined,
        }
      : undefined;

  const prepared = await prepareChatContext({
    message,
    history: historySource,
    scope: resolveSearchScope((key) => (key === "mode" ? syllabusMode : null), profile),
    preferredLang,
    activeNoteContext: body.activeNoteContext,
    studentScopeContext: body.studentScopeContext,
    languageStyle,
    generalMode,
    codingProfessorContext,
  });

  const wantsStream = body.stream !== false;

  // Optional non-streaming JSON mode (backward compatibility)
  if (!wantsStream) {
    try {
      let fullText = "";
      const outcome = await runStreamingChatWithFallback({
        providers,
        systemInstruction: prepared.systemInstruction,
        turns: prepared.turns,
        signal: req.signal,
        onDelta: (chunk) => {
          fullText += chunk;
        },
      });
      const finalText = outcome.text || fullText;
      const assistantMsgId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO chat_messages (id, user_id, stream_key, language, role, content, suggested_topic_id, suggested_subject_id, suggested_topic_title, detected_domain, web_sources_json)
         VALUES (?, ?, ?, ?, 'assistant', ?, ?, ?, ?, ?, '[]')`
      ).run(
        assistantMsgId,
        userId,
        streamKey,
        preferredLang,
        finalText,
        null,
        null,
        null,
        null
      );

      const rows = db
        .prepare("SELECT * FROM chat_messages WHERE user_id = ? AND stream_key = ? ORDER BY created_at ASC LIMIT 60")
        .all(userId, streamKey) as Record<string, unknown>[];

      return NextResponse.json({
        ok: true,
        provider: outcome.provider,
        model: outcome.model,
        usedSyllabus: prepared.usedSyllabus,
        messages: rows.map(mapChat),
        streamKey,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate reply.";
      return NextResponse.json({ status: "error", error: msg }, { status: 502 });
    }
  }

  // Real-time Server-Sent Events (SSE) Streaming Response
  const encoder = new TextEncoder();
  const assistantMsgId = crypto.randomUUID();

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream closed by client
        }
      };

      try {
        const outcome = await runStreamingChatWithFallback({
          providers,
          systemInstruction: prepared.systemInstruction,
          turns: prepared.turns,
          signal: req.signal,
          onDelta: (text) => {
            sendEvent({ type: "delta", text });
          },
        });

        const finalContent = outcome.text.trim();
        if (finalContent) {
          db.prepare(
            `INSERT INTO chat_messages (id, user_id, stream_key, language, role, content, suggested_topic_id, suggested_subject_id, suggested_topic_title, detected_domain, web_sources_json)
             VALUES (?, ?, ?, ?, 'assistant', ?, ?, ?, ?, ?, '[]')`
          ).run(
            assistantMsgId,
            userId,
            streamKey,
            preferredLang,
            finalContent,
            null,
            null,
            null,
            null
          );
        }

        sendEvent({
          type: "done",
          provider: outcome.provider,
          model: outcome.model,
          usedSyllabus: prepared.usedSyllabus,
          messageId: assistantMsgId,
          suggestedTopicId: null,
          suggestedSubjectId: null,
          suggestedTopicTitle: null,
        });
      } catch (err) {
        if (!req.signal.aborted) {
          const msg = err instanceof Error ? err.message : "Streaming error occurred.";
          sendEvent({ type: "error", message: msg });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function DELETE(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = ensureUserProfile({ userId });
  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const generalMode = url.searchParams.get("general") === "true";
  const chatId = url.searchParams.get("chatId")?.trim();
  if (chatId && !/^[a-zA-Z0-9_-]{1,80}$/.test(chatId)) {
    return NextResponse.json({ error: "Invalid chat ID." }, { status: 400 });
  }
  const db = getDb();

  const baseStreamKey = `${computeActiveStreamKey(profile, mode)}${generalMode ? ":general" : ""}`;
  const streamKey = chatId ? `${baseStreamKey}:chat:${chatId}` : baseStreamKey;
  db.prepare("DELETE FROM chat_messages WHERE user_id = ? AND stream_key = ?").run(userId, streamKey);
  return NextResponse.json({ ok: true });
}
