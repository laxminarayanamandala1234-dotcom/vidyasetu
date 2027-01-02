import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getScopedCodingChallenges, getScopedMcqs } from "@/data/games-bank";
import { getCurriculumScopeOptions, getCurriculumTrackOptions } from "@/data/academic-catalog";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { LeaderboardEntry, SyllabusMode } from "@/lib/types";

interface LevelProgress {
  game_level: number;
  best_stars: number;
  best_score: number;
  unlocked: boolean;
  attempts: number;
}

function starsForAccuracy(accuracy: number): number {
  if (accuracy >= 90) return 5;
  if (accuracy >= 75) return 4;
  if (accuracy >= 55) return 3;
  if (accuracy >= 35) return 2;
  if (accuracy > 0) return 1;
  return 0;
}

function mapLevelProgress(row: Record<string, unknown>): LevelProgress {
  return {
    game_level: Number(row.game_level),
    best_stars: Number(row.best_stars || 0),
    best_score: Number(row.best_score || 0),
    unlocked: Boolean(row.unlocked),
    attempts: Number(row.attempts || 0),
  };
}

async function readSupabaseProgress(userId: string, trackKey: string): Promise<LevelProgress[]> {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("game_level_progress")
      .select("game_level,best_stars,best_score,unlocked,attempts")
      .eq("user_id", userId)
      .eq("track_key", trackKey);
    if (error) {
      console.warn("[VidyaSetu] Could not read Supabase game progress.", error.code || "UNKNOWN");
      return [];
    }
    return (data || []).map((row) => mapLevelProgress(row as Record<string, unknown>));
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "UNKNOWN";
    console.warn("[VidyaSetu] Could not read Supabase game progress.", code);
    return [];
  }
}

async function mirrorSupabaseProgress(userId: string, trackKey: string, progress: LevelProgress): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) return;
    const { error } = await supabase.from("game_level_progress").upsert(
      {
        user_id: userId,
        track_key: trackKey,
        game_level: progress.game_level,
        best_stars: progress.best_stars,
        best_score: progress.best_score,
        unlocked: progress.unlocked,
        attempts: progress.attempts,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,track_key,game_level" }
    );
    if (error) {
      console.warn("[VidyaSetu] Could not sync Supabase game progress.", error.code || "UNKNOWN");
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code
      : "UNKNOWN";
    console.warn("[VidyaSetu] Could not sync Supabase game progress.", code);
  }
}

export async function GET(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = ensureUserProfile({ userId });

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") || undefined;
  const topicId = url.searchParams.get("topicId") || undefined;
  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const count = Math.max(5, Math.min(25, Number(url.searchParams.get("count") || 15)));
  const seed = url.searchParams.get("seed") || "1";
  const streamKey = computeActiveStreamKey(profile, mode);
  const requestedTrackId = url.searchParams.get("trackId") || "";
  const requestedCurriculumLevel = url.searchParams.get("curriculumLevel") || "";
  const validTrack = getCurriculumTrackOptions().find((track) => track.value === requestedTrackId);
  const validCurriculumLevel = validTrack && getCurriculumScopeOptions(validTrack.value)
    .some((option) => option.value === requestedCurriculumLevel);
  const progressSubject = (url.searchParams.get("progressSubjectId") || "all").slice(0, 120);
  const progressTrackKey = validTrack && validCurriculumLevel
    ? `${validTrack.value}:${requestedCurriculumLevel}:${progressSubject}`
    : `${streamKey}:all`;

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

  db.prepare(
    `INSERT OR IGNORE INTO game_level_progress (user_id, track_key, game_level, unlocked)
     VALUES (?, ?, 1, 1)`
  ).run(userId, progressTrackKey);
  const localProgress = db
    .prepare("SELECT game_level, best_stars, best_score, unlocked, attempts FROM game_level_progress WHERE user_id = ? AND track_key = ?")
    .all(userId, progressTrackKey) as Record<string, unknown>[];
  const mergedProgress = new Map(localProgress.map((row) => {
    const progress = mapLevelProgress(row);
    return [progress.game_level, progress] as const;
  }));
  const remoteProgress = await readSupabaseProgress(userId, progressTrackKey);
  for (const remote of remoteProgress) {
    const local = mergedProgress.get(remote.game_level);
    const merged: LevelProgress = {
      game_level: remote.game_level,
      best_stars: Math.max(local?.best_stars || 0, remote.best_stars),
      best_score: Math.max(local?.best_score || 0, remote.best_score),
      unlocked: Boolean(local?.unlocked || remote.unlocked),
      attempts: Math.max(local?.attempts || 0, remote.attempts),
    };
    mergedProgress.set(remote.game_level, merged);
    db.prepare(
      `INSERT INTO game_level_progress (user_id, track_key, game_level, best_stars, best_score, unlocked, attempts)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, track_key, game_level) DO UPDATE SET
         best_stars = MAX(best_stars, excluded.best_stars),
         best_score = MAX(best_score, excluded.best_score),
         unlocked = MAX(unlocked, excluded.unlocked),
         attempts = MAX(attempts, excluded.attempts),
         updated_at = datetime('now')`
    ).run(userId, progressTrackKey, merged.game_level, merged.best_stars, merged.best_score, merged.unlocked ? 1 : 0, merged.attempts);
  }
  if (!mergedProgress.has(1)) mergedProgress.set(1, { game_level: 1, best_stars: 0, best_score: 0, unlocked: true, attempts: 0 });
  const levelProgress = Array.from({ length: 10 }, (_, index) =>
    mergedProgress.get(index + 1) || {
      game_level: index + 1,
      best_stars: 0,
      best_score: 0,
      unlocked: index === 0,
      attempts: 0,
    }
  );
  const remoteByLevel = new Map(remoteProgress.map((item) => [item.game_level, item]));
  await Promise.all(levelProgress.filter((progress) => {
    if (!progress.unlocked) return false;
    const remote = remoteByLevel.get(progress.game_level);
    return !remote ||
      remote.best_stars !== progress.best_stars ||
      remote.best_score !== progress.best_score ||
      remote.unlocked !== progress.unlocked ||
      remote.attempts !== progress.attempts;
  }).map((progress) => mirrorSupabaseProgress(userId, progressTrackKey, progress)));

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
    { mcqs, codingChallenges, attempts, leaderboard, streamKey, progressTrackKey, levelProgress },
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
      gameLevel?: number;
      levelSubjectId?: string;
      scorePoints?: number;
      correctCount?: number;
      wrongCount?: number;
      skippedCount?: number;
    };

    if (body.mode !== "mcq" && body.mode !== "coding") {
      return NextResponse.json({ error: "Choose a valid game mode." }, { status: 400 });
    }
    const total = Number(body.total);
    const score = Number(body.score);
    if (!Number.isInteger(total) || total < 1 || total > 25 || !Number.isInteger(score) || score < 0 || score > total) {
      return NextResponse.json({ error: "Game score totals are invalid." }, { status: 400 });
    }

    const profile = ensureUserProfile({ userId });

    const accuracy = Math.round((score / total) * 100);
    const gameLevel = Number(body.gameLevel);
    const isLevelAttempt = Number.isInteger(gameLevel) && gameLevel >= 1 && gameLevel <= 10 && body.mode === "mcq";
    const scorePoints = Number(body.scorePoints ?? 0);
    const correctCount = Number(body.correctCount ?? score);
    const wrongCount = Number(body.wrongCount ?? 0);
    const skippedCount = Number(body.skippedCount ?? 0);
    const streakBest = Number(body.streakBest ?? 0);
    if (
      !Number.isInteger(correctCount) || correctCount < 0 || correctCount > total ||
      !Number.isInteger(wrongCount) || wrongCount < 0 || wrongCount > total ||
      !Number.isInteger(skippedCount) || skippedCount < 0 || skippedCount > total ||
      !Number.isInteger(scorePoints) || scorePoints < 0 ||
      !Number.isInteger(streakBest) || streakBest < 0 || streakBest > total ||
      (isLevelAttempt && (total < 10 || total > 15 || correctCount !== score || correctCount + wrongCount + skippedCount !== total)) ||
      scorePoints > total * 46
    ) {
      return NextResponse.json({ error: "Answer counts or points are invalid." }, { status: 400 });
    }
    const stars = starsForAccuracy(accuracy);
    const xpEarned = score * 20 + streakBest * 5;
    const selectedTrack = getCurriculumTrackOptions().find((track) => track.value === body.curriculumTrackId);
    const validLevel = selectedTrack && getCurriculumScopeOptions(selectedTrack.value)
      .some((option) => option.value === body.curriculumLevel);
    const streamKey = selectedTrack && validLevel
      ? `${selectedTrack.value}:${body.curriculumLevel}`
      : computeActiveStreamKey(profile, body.syllabusMode || "academic");
    const levelTrackKey = selectedTrack && validLevel
      ? `${selectedTrack.value}:${body.curriculumLevel}:${String(body.levelSubjectId || body.subjectId || "all").slice(0, 120)}`
      : `${streamKey}:all`;

    const db = getDb();
    if (isLevelAttempt && gameLevel > 1) {
      const unlocked = db.prepare(
        "SELECT unlocked FROM game_level_progress WHERE user_id = ? AND track_key = ? AND game_level = ?"
      ).get(userId, levelTrackKey, gameLevel) as { unlocked: number } | undefined;
      if (!unlocked?.unlocked) {
        return NextResponse.json({ error: "Complete the previous level before starting this one." }, { status: 403 });
      }
    }
    db.prepare(
      `INSERT INTO game_attempts (id, user_id, mode, stream_key, subject_id, topic_id, score, total, xp_earned, accuracy, streak_best,
         score_points, correct_count, wrong_count, skipped_count, stars, game_level)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      streakBest,
      scorePoints,
      correctCount,
      wrongCount,
      skippedCount,
      isLevelAttempt ? stars : 0,
      isLevelAttempt ? gameLevel : null
    );

    db.prepare("UPDATE student_profiles SET xp = xp + ? WHERE user_id = ?").run(xpEarned, userId);

    if (isLevelAttempt) {
      const previous = db.prepare(
        "SELECT best_stars, best_score, attempts FROM game_level_progress WHERE user_id = ? AND track_key = ? AND game_level = ?"
      ).get(userId, levelTrackKey, gameLevel) as { best_stars: number; best_score: number; attempts: number } | undefined;
      const updated: LevelProgress = {
        game_level: gameLevel,
        best_stars: Math.max(previous?.best_stars || 0, stars),
        best_score: Math.max(previous?.best_score || 0, scorePoints),
        unlocked: true,
        attempts: (previous?.attempts || 0) + 1,
      };
      db.prepare(
        `INSERT INTO game_level_progress (user_id, track_key, game_level, best_stars, best_score, unlocked, attempts)
         VALUES (?, ?, ?, ?, ?, 1, 1)
         ON CONFLICT(user_id, track_key, game_level) DO UPDATE SET
           best_stars = MAX(best_stars, excluded.best_stars),
           best_score = MAX(best_score, excluded.best_score),
           unlocked = 1,
           attempts = attempts + 1,
           updated_at = datetime('now')`
      ).run(userId, levelTrackKey, gameLevel, updated.best_stars, updated.best_score);
      await mirrorSupabaseProgress(userId, levelTrackKey, updated);
      const passedLevel = accuracy >= 50;
      if (passedLevel && gameLevel < 10) {
        const nextLevel: LevelProgress = {
          game_level: gameLevel + 1,
          best_stars: 0,
          best_score: 0,
          unlocked: true,
          attempts: 0,
        };
        db.prepare(
          `INSERT INTO game_level_progress (user_id, track_key, game_level, unlocked)
           VALUES (?, ?, ?, 1)
           ON CONFLICT(user_id, track_key, game_level) DO UPDATE SET unlocked = 1, updated_at = datetime('now')`
        ).run(userId, levelTrackKey, nextLevel.game_level);
        const savedNext = db.prepare(
          "SELECT game_level, best_stars, best_score, unlocked, attempts FROM game_level_progress WHERE user_id = ? AND track_key = ? AND game_level = ?"
        ).get(userId, levelTrackKey, nextLevel.game_level) as Record<string, unknown>;
        await mirrorSupabaseProgress(userId, levelTrackKey, mapLevelProgress(savedNext));
      }
      return NextResponse.json({ ok: true, xpEarned, accuracy, stars: isLevelAttempt ? stars : null, scorePoints, passedLevel, nextLevelUnlocked: passedLevel && gameLevel < 10 });
    }

    return NextResponse.json({ ok: true, xpEarned, accuracy, stars: isLevelAttempt ? stars : null, scorePoints });
  } catch {
    return NextResponse.json({ error: "Failed to record game attempt." }, { status: 500 });
  }
}
