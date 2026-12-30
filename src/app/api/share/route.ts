import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as {
      kind: "note" | "plan" | "program" | "challenge";
      title: string;
      payload: Record<string, unknown>;
    };

    if (!body.kind || !body.title || !body.payload) {
      return NextResponse.json({ error: "Invalid share payload" }, { status: 400 });
    }

    const profile = getProfileByUserId(userId);
    const token = crypto.randomBytes(8).toString("hex");
    const db = getDb();

    db.prepare(
      `INSERT INTO shared_snapshots (token, user_id, author_name, kind, title, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(token, userId, profile?.fullName || "VidyaSetu Student", body.kind, body.title, JSON.stringify(body.payload));

    return NextResponse.json({ ok: true, token, sharePath: `/share/${token}` });
  } catch {
    return NextResponse.json({ error: "Failed to create share link." }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  if (!token) return NextResponse.json({ error: "Token required" }, { status: 400 });

  const db = getDb();
  const row = db
    .prepare("SELECT token, author_name, kind, title, payload_json, views, created_at FROM shared_snapshots WHERE token = ?")
    .get(token) as Record<string, unknown> | undefined;

  if (!row) return NextResponse.json({ error: "Shared item not found" }, { status: 404 });

  db.prepare("UPDATE shared_snapshots SET views = views + 1 WHERE token = ?").run(token);

  return NextResponse.json({
    snapshot: {
      token: String(row.token),
      authorName: String(row.author_name),
      kind: String(row.kind),
      title: String(row.title),
      payload: JSON.parse(String(row.payload_json)),
      views: Number(row.views) + 1,
      createdAt: String(row.created_at),
    },
  });
}
