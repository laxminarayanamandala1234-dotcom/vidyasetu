import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getScopedCodingChallenges, getScopedMcqs } from "@/data/games-bank";
import { getCurriculumScopeOptions, getCurriculumTrackOptions } from "@/data/academic-catalog";
import type { LeaderboardEntry, SyllabusMode } from "@/lib/types";

export async function GET(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = getProfileByUserId(userId);
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") || undefined;
  const topicId = url.searchParams.get("topicId") || undefined;
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const count = Math.max(5, Math.min(25, Number(url.searchParams.get("count") || 15)));
  const seed = url.searchParams.get("seed") || "1";
  const streamKey = computeActiveStreamKey(profile, mode);

  const mcqs = getScopedMcqs({
    profile,
    mode,
    subjectId,
    topicId,
    streamKey,
    count,
    seed,
  });
  const codingChallenges = getScopedCodingChallenges({
    profile,
    mode,
    subjectId,
    topicId,
    streamKey,
    count,
    seed,
  });

  const db = getDb();
  const attempts = db
    .prepare("SELECT * FROM game_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10")
    .all(userId);

  const leaderRows = db
    .prepare(
      `SELECT sp.user_id, sp.full_name, sp.stream, sp.school_class, sp.inter_year, sp.eng_regulation, sp.eng_year, sp.eng_semester, sp.xp,
              COALESCE(MAX(ga.accuracy), 0) as best_acc
       FROM student_profiles sp
       LEFT JOIN game_attempts ga ON ga.user_id = sp.user_id
       GROUP BY sp.user_id
       ORDER BY sp.xp DESC
       LIMIT 10`
    )
    .all() as Record<string, unknown>[];

  const leaderboard: LeaderboardEntry[] = leaderRows.map((r, idx) => {
    const st = String(r.stream);
    const streamLabel =
      st === "school"
        ? `Class ${r.school_class}`
        : st === "inter"
        ? `Inter Y${r.inter_year}`
        : `${r.eng_regulation} ${r.eng_year}-${r.eng_semester}`;
    return {
      rank: idx + 1,
      displayName: String(r.full_name),
      streamLabel,
      xp: Number(r.xp),
      bestAccuracy: Number(r.best_acc),
      isCurrentUser: String(r.user_id) === userId,
    };
  });

  return NextResponse.json(
    { mcqs, codingChallenges, attempts, leaderboard, streamKey },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as {
      mode: "mcq" | "coding";
      subjectId: string;
      subjectName: string;
      topicId: string;
      topicTitle: string;
      score: number;
      total: number;
      streakBest: number;
      syllabusMode?: SyllabusMode;
      curriculumTrackId?: string;
      curriculumLevel?: string;
      missedTopics?: { subjectId: string; subjectName: string; topicId: string; topicTitle: string }[];
    };

    const profile = getProfileByUserId(userId);
    if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

    const total = Math.max(1, Number(body.total || 1));
    const score = Math.max(0, Math.min(total, Number(body.score || 0)));
    const accuracy = Math.round((score / total) * 100);
    const xpEarned = score * 20 + (body.streakBest || 0) * 5;
    const selectedTrack = getCurriculumTrackOptions().find((track) => track.value === body.curriculumTrackId);
    const validLevel = selectedTrack && getCurriculumScopeOptions(selectedTrack.value)
      .some((option) => option.value === body.curriculumLevel);
    const streamKey = selectedTrack && validLevel
      ? `${selectedTrack.value}:${body.curriculumLevel}`
      : computeActiveStreamKey(profile, body.syllabusMode || "academic");

    const db = getDb();
    db.prepare(
      `INSERT INTO game_attempts (id, user_id, mode, stream_key, subject_id, topic_id, score, total, xp_earned, accuracy, streak_best)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      userId,
      body.mode === "coding" ? "coding" : "mcq",
      streamKey,
      body.subjectId || "general",
      body.topicId || "general",
      score,
      total,
      xpEarned,
      accuracy,
      Number(body.streakBest || 0)
    );

    db.prepare("UPDATE student_profiles SET xp = xp + ? WHERE user_id = ?").run(xpEarned, userId);

    // Automatically flag missed topics in weak_topics
    if (body.missedTopics && body.missedTopics.length > 0) {
      for (const missed of body.missedTopics) {
        const existing = db
          .prepare("SELECT id FROM weak_topics WHERE user_id = ? AND topic_id = ?")
          .get(userId, missed.topicId) as { id: string } | undefined;

        if (existing) {
          db.prepare(
            `UPDATE weak_topics SET miss_count = miss_count + 1, status = 'needs_revision', reason = 'Missed in Game Arena', last_flagged_at = datetime('now')
             WHERE id = ? AND user_id = ?`
          ).run(existing.id, userId);
        } else {
          db.prepare(
            `INSERT INTO weak_topics (id, user_id, stream_key, subject_id, subject_name, topic_id, topic_title, reason)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Missed in Game Arena')`
          ).run(
            crypto.randomUUID(),
            userId,
            streamKey,
            missed.subjectId || body.subjectId || "general",
            missed.subjectName || body.subjectName || "Selected Subject",
            missed.topicId,
            missed.topicTitle
          );
        }
      }
    }

    return NextResponse.json({ ok: true, xpEarned, accuracy });
  } catch {
    return NextResponse.json({ error: "Failed to record game attempt." }, { status: 500 });
  }
}
