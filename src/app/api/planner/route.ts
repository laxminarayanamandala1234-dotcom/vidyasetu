import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getScopedSubjects } from "@/data/syllabus-catalog";
import type { StudyPlanBlock, SyllabusMode, SyllabusSubject } from "@/lib/types";

function mapBlock(row: Record<string, unknown>): StudyPlanBlock {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    streamKey: String(row.stream_key || "general"),
    dayLabel: String(row.day_label),
    startTime: String(row.start_time),
    durationMins: Number(row.duration_mins),
    examTrack: String(row.exam_track),
    subjectId: String(row.subject_id),
    subjectName: String(row.subject_name),
    topicTitle: String(row.topic_title),
    blockType: (row.block_type as StudyPlanBlock["blockType"]) || "study",
    completed: Boolean(row.completed),
    createdAt: String(row.created_at),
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
    .prepare("SELECT * FROM study_plans WHERE user_id = ? AND stream_key = ? ORDER BY created_at ASC")
    .all(userId, streamKey) as Record<string, unknown>[];

  const focusRows = db
    .prepare("SELECT * FROM focus_sessions WHERE user_id = ? AND stream_key = ? ORDER BY completed_at DESC LIMIT 10")
    .all(userId, streamKey) as Record<string, unknown>[];

  return NextResponse.json(
    { blocks: rows.map(mapBlock), focusSessions: focusRows, streamKey },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as {
      action?: "add" | "auto_generate" | "log_focus";
      dayLabel?: string;
      startTime?: string;
      durationMins?: number;
      examTrack?: string;
      subjectId?: string;
      subjectName?: string;
      topicTitle?: string;
      blockType?: StudyPlanBlock["blockType"];
      availableHours?: number;
      plannedMins?: number;
      completedMins?: number;
      mode?: string;
      syllabusMode?: SyllabusMode;
    };

    const profile = getProfileByUserId(userId);
    if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    const syllabusMode: SyllabusMode = body.syllabusMode || "academic";
    const streamKey = computeActiveStreamKey(profile, syllabusMode);

    const db = getDb();

    if (body.action === "log_focus") {
      const id = crypto.randomUUID();
      const mins = Math.max(1, Number(body.completedMins ?? body.plannedMins ?? 25));
      db.prepare(
        `INSERT INTO focus_sessions (id, user_id, stream_key, subject_id, topic_title, planned_mins, completed_mins, mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        userId,
        streamKey,
        body.subjectId || "general",
        body.topicTitle || "Focused Study Session",
        Number(body.plannedMins ?? mins),
        mins,
        body.mode || "pomodoro"
      );
      db.prepare("UPDATE student_profiles SET xp = xp + 20 WHERE user_id = ?").run(userId);
      return NextResponse.json({ ok: true, xpAdded: 20 });
    }

    if (body.action === "auto_generate") {
      const baseSubjects = getScopedSubjects(profile, syllabusMode);
      const customRows = db
        .prepare("SELECT subject_json FROM custom_syllabi WHERE user_id = ? AND stream_key = ?")
        .all(userId, streamKey) as { subject_json: string }[];
      const customSubjects: SyllabusSubject[] = customRows.flatMap((r) => {
        try {
          return [JSON.parse(r.subject_json) as SyllabusSubject];
        } catch {
          return [];
        }
      });
      const subjects = [...baseSubjects, ...customSubjects];
      const hours = Math.min(10, Math.max(1, Number(body.availableHours ?? profile.dailyStudyHours ?? 4)));
      const totalBlocks = Math.max(2, Math.min(6, Math.round(hours * 1.2)));
      const days = ["Today", "Tomorrow", "Day 3"];
      const times = ["07:00 AM", "09:30 AM", "04:00 PM", "06:30 PM", "08:30 PM", "09:45 PM"];

      db.prepare("DELETE FROM study_plans WHERE user_id = ? AND stream_key = ? AND completed = 0").run(
        userId,
        streamKey
      );

      const insert = db.prepare(
        `INSERT INTO study_plans (id, user_id, stream_key, day_label, start_time, duration_mins, exam_track, subject_id, subject_name, topic_title, block_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (let i = 0; i < totalBlocks; i++) {
        const sub = subjects[i % Math.max(1, subjects.length)];
        const topic = sub?.topics[i % Math.max(1, sub.topics.length)];
        if (!sub || !topic) continue;

        insert.run(
          crypto.randomUUID(),
          userId,
          streamKey,
          days[Math.floor(i / 2) % days.length],
          times[i % times.length],
          i % 3 === 2 ? 30 : 50,
          body.examTrack ||
            (syllabusMode === "competitive"
              ? (profile.competitiveTrack || "COMPETITIVE").toUpperCase()
              : profile.stream === "engineering"
              ? `${profile.engRegulation} ${profile.engYear}-${profile.engSemester}`
              : profile.stream === "inter"
              ? `${profile.interBoard} Y${profile.interYear} ${profile.interGroup}`
              : `${profile.schoolBoard} Class ${profile.schoolClass}`),
          sub.id,
          sub.name,
          topic.title,
          i % 3 === 2 ? "practice" : "study"
        );
      }

      const rows = db
        .prepare("SELECT * FROM study_plans WHERE user_id = ? AND stream_key = ? ORDER BY created_at ASC")
        .all(userId, streamKey) as Record<string, unknown>[];

      return NextResponse.json({ ok: true, blocks: rows.map(mapBlock), streamKey });
    }

    // Default: add a single block
    if (!body.topicTitle || !body.subjectName) {
      return NextResponse.json({ error: "Subject and topic are required." }, { status: 400 });
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO study_plans (id, user_id, stream_key, day_label, start_time, duration_mins, exam_track, subject_id, subject_name, topic_title, block_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      streamKey,
      body.dayLabel || "Today",
      body.startTime || "06:00 PM",
      Math.max(10, Math.min(240, Number(body.durationMins ?? 45))),
      body.examTrack || "Exam Prep",
      body.subjectId || "custom",
      body.subjectName,
      body.topicTitle,
      body.blockType || "study"
    );

    const row = db.prepare("SELECT * FROM study_plans WHERE id = ? AND user_id = ?").get(id, userId) as Record<string, unknown>;
    return NextResponse.json({ ok: true, block: mapBlock(row) });
  } catch {
    return NextResponse.json({ error: "Failed to save study plan." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { id?: string; completed?: boolean };
  if (!body.id) return NextResponse.json({ error: "Block ID required" }, { status: 400 });

  const db = getDb();
  const res = db
    .prepare("UPDATE study_plans SET completed = ? WHERE id = ? AND user_id = ?")
    .run(body.completed ? 1 : 0, body.id, userId);

  if (res.changes === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.completed) {
    db.prepare("UPDATE student_profiles SET xp = xp + 15 WHERE user_id = ?").run(userId);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Block ID required" }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM study_plans WHERE id = ? AND user_id = ?").run(id, userId);
  return NextResponse.json({ ok: true });
}
