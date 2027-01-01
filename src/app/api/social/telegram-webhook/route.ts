import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { insertPendingContentUpdate, makeExternalId } from "@/lib/content-updates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TelegramMessage {
  message_id?: number;
  date?: number;
  text?: string;
  caption?: string;
  chat?: {
    id?: number | string;
    type?: string;
    username?: string;
  };
}

function matchesWebhookSecret(request: Request, secret: string): boolean {
  const provided = request.headers.get("x-telegram-bot-api-secret-token") || "";
  const providedBytes = Buffer.from(provided);
  const secretBytes = Buffer.from(secret);
  return providedBytes.length === secretBytes.length && timingSafeEqual(providedBytes, secretBytes);
}

function isTelegramMessage(value: unknown): value is TelegramMessage {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Telegram webhook is not configured." }, { status: 503 });
  }
  if (!matchesWebhookSecret(request, secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > 256 * 1024) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }
  let update: Record<string, unknown>;
  try {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 256 * 1024) {
      return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
    }
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
    }
    update = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const messageValue = update.channel_post ?? update.edited_channel_post;
  if (!isTelegramMessage(messageValue)) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  const message = messageValue;
  const chatId = String(message.chat?.id ?? "");
  const messageId = Number(message.message_id);
  const body = (message.text || message.caption || "").trim();
  if (message.chat?.type !== "channel" || !chatId || !Number.isInteger(messageId) || !body) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const allowedChannels = (process.env.TELEGRAM_CHANNEL_IDS || "")
    .split(",")
    .map((channel) => channel.trim())
    .filter(Boolean);
  if (allowedChannels.length && !allowedChannels.includes(chatId)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const title = body.split(/\r?\n/).map((line) => line.trim()).find(Boolean)?.slice(0, 300);
  if (!title) return NextResponse.json({ ok: true, ignored: true });
  const username = message.chat?.username;
  let url: string | null = null;
  if (username && /^[A-Za-z0-9_]{5,32}$/.test(username)) {
    url = `https://t.me/${username}/${messageId}`;
  } else if (/^-100\d+$/.test(chatId)) {
    url = `https://t.me/c/${chatId.slice(4)}/${messageId}`;
  }
  const hashtags = body.match(/#[\p{L}\p{N}_-]{2,60}/gu) || [];
  const result = await insertPendingContentUpdate({
    source_type: "telegram",
    external_id: makeExternalId("telegram", `${chatId}:${messageId}`),
    title,
    summary: body.slice(0, 2_000),
    url,
    exam_tag: hashtags[0]?.slice(1) || null,
    board: null,
    subject: null,
    published_at: Number.isFinite(message.date) ? new Date(Number(message.date) * 1000).toISOString() : null,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error || "Could not store the update." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, duplicate: result.duplicate || false });
}
