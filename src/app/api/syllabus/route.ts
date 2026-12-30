import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getOrSetCache } from "@/lib/cache";
import { getDb } from "@/lib/db";
import { getSubjectNotes, getTopicNoteContent } from "@/data/notes-content";
import { getScopedSubjects } from "@/data/syllabus-catalog";
import type {
  CompetitiveTrack,
  InterBoard,
  InterGroup,
  SchoolBoard,
  StreamType,
  SyllabusMode,
  SyllabusSubject,
  TopicNoteContent,
} from "@/lib/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const topicId = url.searchParams.get("topicId");
  const subjectId = url.searchParams.get("subjectId");

  const userId = await getAuthenticatedUserId();
  const profile = userId ? getProfileByUserId(userId) : null;

  if (topicId) {
    // Check user's persisted custom PDF notes first (isolated per user)
    if (userId && topicId.startsWith("custom-")) {
      const db = getDb();
      const row = db
        .prepare("SELECT note_json FROM custom_topic_notes WHERE user_id = ? AND topic_id = ? LIMIT 1")
        .get(userId, topicId) as { note_json: string } | undefined;
      if (row) {
        try {
          const customNote = JSON.parse(row.note_json) as TopicNoteContent;
          return NextResponse.json(
            { note: customNote },
            { headers: { "Cache-Control": "private, no-store" } }
          );
        } catch {
          // Fall through
        }
      }
    }

    const note = getOrSetCache(`note:v5:${topicId}`, 5 * 60 * 1000, () => getTopicNoteContent(topicId));
    if (!note) {
      return NextResponse.json({ error: "Requested topic not found." }, { status: 404 });
    }
    return NextResponse.json(
      { note },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } }
    );
  }

  if (subjectId) {
    if (userId && subjectId.startsWith("custom-")) {
      const db = getDb();
      const rows = db
        .prepare("SELECT note_json FROM custom_topic_notes WHERE user_id = ? AND subject_id = ?")
        .all(userId, subjectId) as { note_json: string }[];
      const customNotes = rows.flatMap((r) => {
        try {
          return [JSON.parse(r.note_json) as TopicNoteContent];
        } catch {
          return [];
        }
      });
      return NextResponse.json(
        { notes: customNotes },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const notes = getOrSetCache(`subject-notes:v5:${subjectId}`, 5 * 60 * 1000, () =>
      getSubjectNotes(subjectId)
    );
    return NextResponse.json(
      { notes },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } }
    );
  }

  const mode = (url.searchParams.get("mode") as SyllabusMode) || "academic";
  const stream = (url.searchParams.get("stream") as StreamType) || profile?.stream || "engineering";
  const schoolBoard = (url.searchParams.get("schoolBoard") as SchoolBoard) || profile?.schoolBoard || "TS";
  const schoolClass = url.searchParams.get("schoolClass") || profile?.schoolClass || "10";
  const interBoard = (url.searchParams.get("interBoard") as InterBoard) || profile?.interBoard || "TGBIE";
  const interYear = url.searchParams.get("interYear") || profile?.interYear || "1";
  const interGroup = (url.searchParams.get("interGroup") as InterGroup) || profile?.interGroup || "MPC";
  const engRegulation = url.searchParams.get("engRegulation") || profile?.engRegulation || "JNTUH-R25";
  const engYear = url.searchParams.get("engYear") || profile?.engYear || "1";
  const engSemester = url.searchParams.get("engSemester") || profile?.engSemester || "1";
  const engBranch = url.searchParams.get("engBranch") || profile?.engBranch || "CSE";
  const competitiveTrack =
    (url.searchParams.get("competitiveTrack") as CompetitiveTrack) || profile?.competitiveTrack || "none";

  const cacheKey = `syllabus:v5:${mode}:${stream}:${schoolBoard}:${schoolClass}:${interBoard}:${interYear}:${interGroup}:${engRegulation}:${engYear}:${engSemester}:${engBranch}:${competitiveTrack}`;
  const baseSubjects = getOrSetCache(cacheKey, 5 * 60 * 1000, () =>
    getScopedSubjects(
      {
        stream,
        schoolBoard,
        schoolClass,
        interBoard,
        interYear,
        interGroup,
        engRegulation,
        engYear,
        engSemester,
        engBranch,
        competitiveTrack,
      },
      mode
    )
  );

  // Merge authenticated user's persisted PDF-imported syllabi strictly for this stream_key
  let subjects: SyllabusSubject[] = baseSubjects;
  if (userId) {
    const streamKey = computeActiveStreamKey(
      {
        stream,
        schoolBoard,
        schoolClass,
        interBoard,
        interYear,
        interGroup,
        engRegulation,
        engYear,
        engSemester,
        competitiveTrack,
      },
      mode
    );
    const db = getDb();
    const customRows = db
      .prepare("SELECT subject_json FROM custom_syllabi WHERE user_id = ? AND stream_key = ? ORDER BY updated_at DESC")
      .all(userId, streamKey) as { subject_json: string }[];
    if (customRows.length > 0) {
      const customSubjects = customRows.flatMap((r) => {
        try {
          return [JSON.parse(r.subject_json) as SyllabusSubject];
        } catch {
          return [];
        }
      });
      subjects = [...baseSubjects, ...customSubjects];
    }
  }

  return NextResponse.json(
    { subjects, mode },
    { headers: { "Cache-Control": userId ? "private, no-store" : "public, max-age=120, stale-while-revalidate=300" } }
  );
}
