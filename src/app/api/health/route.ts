import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ai_gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    ai_groq: Boolean(process.env.GROQ_API_KEY?.trim()),
    supabase: Boolean(
      process.env.SUPABASE_URL?.trim() &&
      (process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
    ),
    redis: Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim() && process.env.UPSTASH_REDIS_REST_TOKEN?.trim()),
    code_runner: Boolean(process.env.CODE_RUNNER_URL?.trim() || process.env.CODE_RUNNER_API_KEY?.trim()),
    youtube: Boolean(process.env.YOUTUBE_API_KEY?.trim() || process.env.YOUTUBE_CHANNEL_IDS?.trim()),
    telegram: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
    cron: Boolean(process.env.CRON_SECRET?.trim()),
    ok: true,
  });
}
