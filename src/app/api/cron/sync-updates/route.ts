import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { syncOfficialUpdates } from "@/lib/content-updates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasValidCronAuthorization(request: Request): boolean | null {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return null;
  const provided = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return providedBytes.length === expectedBytes.length && timingSafeEqual(providedBytes, expectedBytes);
}

async function handleSync(request: Request) {
  const authorized = hasValidCronAuthorization(request);
  if (authorized === null) {
    return NextResponse.json({ error: "Cron sync is not configured." }, { status: 503 });
  }
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const result = await syncOfficialUpdates();
  return NextResponse.json(result.body, { status: result.status });
}

export const GET = handleSync;
export const POST = handleSync;
