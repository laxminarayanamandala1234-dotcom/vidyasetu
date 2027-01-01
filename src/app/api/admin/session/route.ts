import { NextResponse } from "next/server";
import { authorizeSupabaseAdmin } from "@/lib/supabase-admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authorization = await authorizeSupabaseAdmin(request);
  if (!authorization.allowed) {
    return NextResponse.json({ authorized: false, error: authorization.error }, { status: authorization.status });
  }
  return NextResponse.json({ authorized: true }, { headers: { "Cache-Control": "private, no-store" } });
}
