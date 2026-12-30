import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import {
  getAvailableChatProviders,
  prepareChatContext,
  runStreamingChatWithFallback,
  type ChatScopeInput,
} from "@/lib/chat-stream";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ChatMessageItem, LanguageCode, SyllabusMode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  const profile = getProfileByUserId(userId);
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const streamKey = computeActiveStreamKey(profile, mode);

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

  const rate = checkRateLimit(`chat:${userId}`, 40, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { status: "error", error: `Rate limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: {
    message?: string;
    history?: { role: "user" | "assistant"; content: string }[];
    scope?: ChatScopeInput;
    preferredLang?: LanguageCode;
    language?: LanguageCode;
    activeTopicId?: string;
    activeNoteContext?: string;
    syllabusMode?: SyllabusMode;
    stream?: boolean;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ status: "error", error: "Invalid JSON body." }, { status: 400 });
  }

  const message = (body.message || "").trim();
  if (!message) {
    return NextResponse.json({ status: "error", error: "Message is required." }, { status: 400 });
  }

  const profile = getProfileByUserId(userId);
  if (!profile) {
    return NextResponse.json({ status: "error", error: "Profile not found." }, { status: 404 });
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
  const preferredLang: LanguageCode = body.preferredLang || body.language || profile.preferredLanguage || "en";
  const streamKey = computeActiveStreamKey(profile, syllabusMode);
  const db = getDb();

  // Save user turn cleanly
  const userMsgId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO chat_messages (id, user_id, stream_key, language, role, content)
     VALUES (?, ?, ?, ?, 'user', ?)`
  ).run(userMsgId, userId, streamKey, preferredLang, message);

  // Use client-sent history when provided, else load recent turns from SQLite (isolated per user + stream)
  let historySource: unknown = body.history;
  if (!Array.isArray(historySource) || historySource.length === 0) {
    const dbHistory = db
      .prepare(
        `SELECT role, content FROM chat_messages
         WHERE user_id = ? AND stream_key = ? AND id != ?
         ORDER BY created_at DESC LIMIT 14`
      )
      .all(userId, streamKey, userMsgId) as { role: string; content: string }[];
    historySource = dbHistory.reverse();
  }

  const prepared = await prepareChatContext({
    message,
    history: historySource,
    profile,
    scopeInput: body.scope,
    syllabusMode,
    preferredLang,
    activeTopicId: body.activeTopicId,
    activeNoteContext: body.activeNoteContext,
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
        prepared.matchedTopic?.topicId || null,
        prepared.matchedTopic?.subjectId || null,
        prepared.matchedTopic?.title || null,
        prepared.scope.subject || prepared.scope.board || null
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
            prepared.matchedTopic?.topicId || null,
            prepared.matchedTopic?.subjectId || null,
            prepared.matchedTopic?.title || null,
            prepared.scope.subject || prepared.scope.board || null
          );
        }

        sendEvent({
          type: "done",
          provider: outcome.provider,
          model: outcome.model,
          usedSyllabus: prepared.usedSyllabus,
          messageId: assistantMsgId,
          suggestedTopicId: prepared.matchedTopic?.topicId || null,
          suggestedSubjectId: prepared.matchedTopic?.subjectId || null,
          suggestedTopicTitle: prepared.matchedTopic?.title || null,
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

  const profile = getProfileByUserId(userId);
  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const db = getDb();

  if (profile) {
    const streamKey = computeActiveStreamKey(profile, mode);
    db.prepare("DELETE FROM chat_messages WHERE user_id = ? AND stream_key = ?").run(userId, streamKey);
  } else {
    db.prepare("DELETE FROM chat_messages WHERE user_id = ?").run(userId);
  }
  return NextResponse.json({ ok: true });
}
