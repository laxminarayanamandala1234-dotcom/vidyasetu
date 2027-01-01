import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { checkRateLimitStrict } from "@/lib/rate-limit";
import { detectImageIntent, isSafeImagePrompt } from "@/lib/image-intent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

interface GeneratedImage {
  base64: string;
  mimeType: string;
}

function imageFromBase64(base64: unknown, mimeType: unknown): GeneratedImage | null {
  if (typeof base64 !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  if (typeof mimeType !== "string" || !IMAGE_MIME_TYPES.has(mimeType)) return null;
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) return null;
  const validSignature = mimeType === "image/png"
    ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mimeType === "image/jpeg"
      ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
      : buffer[0] === 0x52 && buffer[1] === 0x49 && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return validSignature ? { base64, mimeType } : null;
}

async function generateWithOpenAI(prompt: string, userId: string): Promise<GeneratedImage> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw Object.assign(new Error("Provider unavailable"), { status: 503 });
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-2.5-flare",
      prompt,
      n: 1,
      size: "1024x1024",
      output_format: "png",
      safety_identifier: crypto.createHash("sha256").update(userId).digest("hex"),
    }),
    cache: "no-store",
  });
  if (!response.ok) throw Object.assign(new Error("Image provider request failed"), { status: response.status });
  const payload = await response.json() as {
    data?: Array<{ b64_json?: unknown; revised_prompt?: unknown }>;
  };
  const image = imageFromBase64(payload.data?.[0]?.b64_json, "image/png");
  if (!image) throw Object.assign(new Error("Image provider returned no valid PNG"), { status: 502 });
  return image;
}

async function generateWithGemini(prompt: string): Promise<GeneratedImage> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw Object.assign(new Error("Provider unavailable"), { status: 503 });
  const client = new GoogleGenAI({ apiKey });
  const response = await client.interactions.create({
    model: process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-nano-banana-3",
    input: prompt,
  });
  const outputImage = response.output_image;
  const image = imageFromBase64(outputImage?.data, outputImage?.mime_type || "image/png");
  if (image) return image;
  throw Object.assign(new Error("Image provider returned no valid image"), { status: 502 });
}

function statusFromError(error: unknown): number {
  if (!error || typeof error !== "object" || !("status" in error)) return 503;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" && status >= 400 && status < 600 ? status : 503;
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to create an image." }, { status: 401 });
  ensureUserProfile({ userId });

  const rate = await checkRateLimitStrict(`image-generate:${userId}`, 8, 60_000);
  if (!rate.available) {
    return NextResponse.json({ error: "Image generation is temporarily unavailable because its rate limit cannot be enforced." }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Image generation limit reached. Try again in ${rate.retryAfterSeconds} seconds.` },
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
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  const requestText = typeof input.requestText === "string" ? input.requestText.trim() : "";
  const explicitMode = input.explicitMode === true;
  if (!prompt || prompt.length > 1200 || (!explicitMode && !detectImageIntent(requestText))) {
    return NextResponse.json({ error: "Please explicitly ask to create an image or turn on Create Image mode." }, { status: 400 });
  }
  if (!isSafeImagePrompt(prompt) || !isSafeImagePrompt(requestText || prompt)) {
    return NextResponse.json({ error: "That image request is empty or not allowed. Try a safe, non-abusive topic." }, { status: 400 });
  }

  const providers = [
    process.env.OPENAI_API_KEY?.trim() ? "openai" : "",
    process.env.GEMINI_API_KEY?.trim() ? "gemini" : "",
  ].filter(Boolean);
  if (providers.length === 0) {
    return NextResponse.json(
      { error: "Image generation is not configured. Add OPENAI_API_KEY or GEMINI_API_KEY to the server environment." },
      { status: 503 }
    );
  }

  let lastStatus = 503;
  for (const provider of providers) {
    try {
      const image = provider === "openai"
        ? await generateWithOpenAI(prompt, userId)
        : await generateWithGemini(prompt);
      return NextResponse.json(image, {
        headers: { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" },
      });
    } catch (error) {
      lastStatus = statusFromError(error);
      console.warn(`[VidyaSetu] ${provider} image generation failed (HTTP ${lastStatus}).`);
    }
  }

  const rateLimited = lastStatus === 429;
  return NextResponse.json(
    {
      error: rateLimited
        ? "The image provider is temporarily at capacity. Try again later."
        : "Image generation is temporarily unavailable. Check the image provider configuration and try again.",
    },
    { status: rateLimited ? 429 : 503, headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}
