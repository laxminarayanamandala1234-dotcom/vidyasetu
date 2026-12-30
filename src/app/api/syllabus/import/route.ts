import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeActiveStreamKey, getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  buildCustomSyllabusSubject,
  extractTextFromPdfBuffer,
  parseSyllabusText,
} from "@/lib/pdf-parser";
import { generateNoteForCustomTopic } from "@/data/notes-content";
import type { SyllabusMode, SyllabusSubject } from "@/lib/types";

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = getProfileByUserId(userId);
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let sourceFilename = "pasted-syllabus.txt";
    let subjectCode = "";
    let subjectName = "";
    let syllabusMode: SyllabusMode = "academic";
    let usedToUnicodeCMap = false;
    let pageCount = 1;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      const pasted = String(form.get("rawText") || "").trim();
      subjectCode = String(form.get("subjectCode") || "").trim();
      subjectName = String(form.get("subjectName") || "").trim();
      syllabusMode = (String(form.get("mode") || "academic") as SyllabusMode) || "academic";

      if (file && file instanceof File && file.size > 0) {
        if (file.size > 12 * 1024 * 1024) {
          return NextResponse.json({ error: "PDF file must be smaller than 12 MB." }, { status: 400 });
        }
        sourceFilename = file.name || "uploaded-syllabus.pdf";
        const buf = Buffer.from(await file.arrayBuffer());
        if (sourceFilename.toLowerCase().endsWith(".pdf")) {
          const extracted = extractTextFromPdfBuffer(buf);
          rawText = extracted.text;
          usedToUnicodeCMap = extracted.usedToUnicodeCMap;
          pageCount = extracted.pageCount;
        } else {
          rawText = buf.toString("utf8");
        }
      } else if (pasted) {
        rawText = pasted;
      }
    } else {
      const body = (await req.json()) as {
        rawText?: string;
        subjectCode?: string;
        subjectName?: string;
        sourceFilename?: string;
        mode?: SyllabusMode;
      };
      rawText = (body.rawText || "").trim();
      subjectCode = (body.subjectCode || "").trim();
      subjectName = (body.subjectName || "").trim();
      sourceFilename = (body.sourceFilename || "pasted-syllabus.txt").trim();
      syllabusMode = body.mode || "academic";
    }

    if (!rawText || rawText.trim().length < 15) {
      return NextResponse.json(
        { error: "Please upload a readable .pdf syllabus or paste at least a few lines of syllabus text." },
        { status: 400 }
      );
    }

    const parsedSubjects = parseSyllabusText(rawText, {
      fallbackSubjectCode: subjectCode || undefined,
      fallbackSubjectName: subjectName || undefined,
    });

    if (parsedSubjects.length === 0) {
      return NextResponse.json(
        {
          error:
            "No subjects, units, or topics could be detected. Try including UNIT 1 / Chapter 1 headers or paste cleaner text.",
        },
        { status: 422 }
      );
    }

    const streamKey = computeActiveStreamKey(profile, syllabusMode);
    const db = getDb();

    const upsertSubject = db.prepare(`
      INSERT INTO custom_syllabi (id, user_id, stream_key, subject_id, code, name, source_filename, subject_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, stream_key, subject_id) DO UPDATE SET
        code = excluded.code,
        name = excluded.name,
        source_filename = excluded.source_filename,
        subject_json = excluded.subject_json,
        updated_at = datetime('now')
    `);

    const upsertNote = db.prepare(`
      INSERT INTO custom_topic_notes (id, user_id, stream_key, subject_id, topic_id, note_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, stream_key, topic_id) DO UPDATE SET
        note_json = excluded.note_json,
        updated_at = datetime('now')
    `);

    const importedSubjects: SyllabusSubject[] = [];
    let totalUnits = 0;
    let totalNotesGenerated = 0;

    for (const parsed of parsedSubjects) {
      const subject = buildCustomSyllabusSubject({
        parsed,
        streamKey,
        stream: profile.stream,
        sourceFilename,
        schoolBoard: profile.stream === "school" ? profile.schoolBoard : undefined,
        schoolClass: profile.stream === "school" ? profile.schoolClass : undefined,
        interBoard: profile.stream === "inter" ? profile.interBoard : undefined,
        interYear: profile.stream === "inter" ? profile.interYear : undefined,
        interGroup: profile.stream === "inter" ? profile.interGroup : undefined,
        engRegulation: profile.stream === "engineering" ? profile.engRegulation : undefined,
        engYear: profile.stream === "engineering" ? profile.engYear : undefined,
        engSemester: profile.stream === "engineering" ? profile.engSemester : undefined,
        engBranch: profile.stream === "engineering" ? profile.engBranch : undefined,
      });

      upsertSubject.run(
        crypto.randomUUID(),
        userId,
        streamKey,
        subject.id,
        subject.code,
        subject.name,
        sourceFilename,
        JSON.stringify(subject)
      );

      for (const topic of subject.topics) {
        const note = generateNoteForCustomTopic({
          subjectId: subject.id,
          subjectCode: subject.code,
          subjectName: subject.name,
          topicId: topic.id,
          unitTitle: topic.unitTitle,
          topicTitle: topic.title,
          subtopics: topic.subtopics,
          examWeightage: topic.examWeightage,
          hasProgram: topic.hasProgram,
        });

        upsertNote.run(
          crypto.randomUUID(),
          userId,
          streamKey,
          subject.id,
          topic.id,
          JSON.stringify(note)
        );
        totalNotesGenerated++;
      }

      totalUnits += subject.topics.length;
      importedSubjects.push(subject);
    }

    return NextResponse.json({
      ok: true,
      streamKey,
      sourceFilename,
      pageCount,
      usedToUnicodeCMap,
      subjectsImported: importedSubjects.length,
      unitsImported: totalUnits,
      notesGenerated: totalNotesGenerated,
      subjects: importedSubjects,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to import syllabus PDF.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId");
  if (!subjectId) {
    return NextResponse.json({ error: "subjectId is required." }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM custom_topic_notes WHERE user_id = ? AND subject_id = ?").run(userId, subjectId);
  db.prepare("DELETE FROM custom_syllabi WHERE user_id = ? AND subject_id = ?").run(userId, subjectId);
  return NextResponse.json({ ok: true });
}
