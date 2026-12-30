import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as userCount FROM users").get() as { userCount: number };
  return NextResponse.json({
    status: "ok",
    service: "VidyaSetu Multi-User Platform",
    activeRegisteredUsers: row.userCount,
    timestamp: new Date().toISOString(),
  });
}
