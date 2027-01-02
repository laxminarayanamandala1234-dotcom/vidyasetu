// Server-side educational image generation endpoint for Chat with VidyaSetu.
// Reuses the existing authenticated, rate-limited, safety-checked handler.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export { POST } from "@/app/api/image/generate/route";
