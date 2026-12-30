import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { SyllabusMode, WeakTopicItem } from "@/lib/types";

function mapWeak(row: Record<string, unknown>): WeakTopicItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    streamKey: String(row.stream_key),
    subjectId: String(row.subject_id),
    subjectName: String(row.subject_name),
    topicId: String(row.topic_id),
    topicTitle: String(row.topic_title),
    reason: String(row.reason),
    missCount: Number(row.miss_count),
    status: (row.status as WeakTopicItem["status"]) || "needs_revision",
    lastFlaggedAt: String(row.last_flagged_at),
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
    .prepare("SELECT * FROM weak_topics WHERE user_id = ? AND stream_key = ? ORDER BY last_flagged_at DESC")
    .all(userId, streamKey) as Record<string, unknown>[];

  return NextResponse.json(
    { items: rows.map(mapWeak), streamKey },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as {
      subjectId: string;
      subjectName: string;
      topicId: string;
      topicTitle: string;
      reason?: string;
      scheduleRefresher?: boolean;
      syllabusMode?: SyllabusMode;
    };

    if (!body.topicId || !body.topicTitle) {
      return NextResponse.json({ error: "Topic info required" }, { status: 400 });
    }

    const db = getDb();
    const profile = getProfileByUserId(userId);
    const streamKey = profile ? computeActiveStreamKey(profile, body.syllabusMode || "academic") : "general";

    const existing = db
      .prepare("SELECT id FROM weak_topics WHERE user_id = ? AND topic_id = ?")
      .get(userId, body.topicId) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE weak_topics
         SET stream_key = ?, miss_count = miss_count + 1, status = 'needs_revision', reason = ?, last_flagged_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(streamKey, body.reason || "Marked Needs Revision", existing.id, userId);
    } else {
      db.prepare(
        `INSERT INTO weak_topics (id, user_id, stream_key, subject_id, subject_name, topic_id, topic_title, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        userId,
        streamKey,
        body.subjectId || "general",
        body.subjectName || "Selected Subject",
        body.topicId,
        body.topicTitle,
        body.reason || "Marked Needs Revision"
      );
    }

    if (body.scheduleRefresher) {
      db.prepare(
        `INSERT INTO study_plans (id, user_id, stream_key, day_label, start_time, duration_mins, exam_track, subject_id, subject_name, topic_title, block_type)
         VALUES (?, ?, ?, 'Today', '09:00 PM', 30, 'Refresher', ?, ?, ?, 'revision')`
      ).run(
        crypto.randomUUID(),
        userId,
        streamKey,
        body.subjectId || "general",
        body.subjectName || "Revision",
        `Revise: ${body.topicTitle}`
      );
    }

    const rows = db
      .prepare("SELECT * FROM weak_topics WHERE user_id = ? AND stream_key = ? ORDER BY last_flagged_at DESC")
      .all(userId, streamKey) as Record<string, unknown>[];

    return NextResponse.json({ ok: true, items: rows.map(mapWeak) });
  } catch {
    return NextResponse.json({ error: "Failed to flag weak topic." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { id?: string; status?: "needs_revision" | "resolved"; scheduleRefresher?: boolean };
  if (!body.id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const db = getDb();
  const item = db
    .prepare("SELECT * FROM weak_topics WHERE id = ? AND user_id = ?")
    .get(body.id, userId) as Record<string, unknown> | undefined;

  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.scheduleRefresher) {
    db.prepare(
      `INSERT INTO study_plans (id, user_id, stream_key, day_label, start_time, duration_mins, exam_track, subject_id, subject_name, topic_title, block_type)
       VALUES (?, ?, ?, 'Today', '09:00 PM', 30, 'Weak-Topic Refresher', ?, ?, ?, 'revision')`
    ).run(
      crypto.randomUUID(),
      userId,
      String(item.stream_key || "general"),
      String(item.subject_id),
      String(item.subject_name),
      `Refresher: ${String(item.topic_title)}`
    );
    return NextResponse.json({ ok: true, scheduled: true });
  }

  db.prepare("UPDATE weak_topics SET status = ? WHERE id = ? AND user_id = ?").run(
    body.status || "resolved",
    body.id,
    userId
  );

  return NextResponse.json({ ok: true });
}
