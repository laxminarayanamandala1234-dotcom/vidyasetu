import { NextResponse } from "next/server";
import { syncOfficialUpdates } from "@/lib/content-updates";
import { authorizeSupabaseAdmin } from "@/lib/supabase-admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authorization = await authorizeSupabaseAdmin(request);
  if (!authorization.allowed) {
    return NextResponse.json({ error: authorization.error }, { status: authorization.status });
  }
  const result = await syncOfficialUpdates();
  return NextResponse.json(result.body, { status: result.status });
}
