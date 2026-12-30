import { createClient } from "@supabase/supabase-js";
import { getTopicNoteContent } from "../src/data/notes-content";
import { SYLLABUS_CATALOG } from "../src/data/syllabus-catalog";
import type { SyllabusSubject } from "../src/lib/types";

interface NoteUpsertRow {
  title: string;
  board: string;
  stream: string;
  class_or_year: string;
  semester: string;
  subject: string;
  unit: string;
  topic: string;
  body_text: string;
  key_points: string[];
  file_url: string | null;
  source_type: "verified_syllabus";
  tags: string[];
  approved: boolean;
}

function normalizeBoard(subject: SyllabusSubject): string {
  if (subject.competitiveExam && subject.competitiveExam !== "none") {
    return "COMPETITIVE";
  }
  if (subject.stream === "school") {
    return subject.schoolBoard === "AP" ? "AP_SCERT" : "TG_SCERT";
  }
  if (subject.stream === "inter") {
    return subject.interBoard === "BIEAP" ? "BIEAP" : "TGBIE";
  }
  return (subject.engRegulation || "JNTUH-R25").replace(/-/g, "_").toUpperCase();
}

function normalizeClassOrYear(subject: SyllabusSubject): string {
  if (subject.competitiveExam && subject.competitiveExam !== "none") {
    return subject.competitiveExam.toUpperCase();
  }
  if (subject.stream === "school") {
    return String(subject.schoolClass || "");
  }
  if (subject.stream === "inter") {
    return String(subject.interYear || "");
  }
  return String(subject.engYear || "");
}

function normalizeSemester(subject: SyllabusSubject): string {
  if (subject.stream === "engineering") {
    return String(subject.engSemester || "");
  }
  return "";
}

function normalizeStream(subject: SyllabusSubject): string {
  if (subject.competitiveExam && subject.competitiveExam !== "none") {
    return "competitive";
  }
  if (subject.stream === "inter" && subject.interGroups?.[0]) {
    return subject.interGroups.join(",");
  }
  if (subject.stream === "engineering") {
    return subject.engBranch || "CSE";
  }
  return subject.stream;
}

async function runSeed() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error(
      "Missing SUPABASE_URL or SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY). Load .env.local before seeding."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const rows: NoteUpsertRow[] = [];
  const seenKeys = new Set<string>();

  for (const subject of SYLLABUS_CATALOG) {
    const board = normalizeBoard(subject);
    const classOrYear = normalizeClassOrYear(subject);
    const semester = normalizeSemester(subject);
    const stream = normalizeStream(subject);

    for (const topic of subject.topics) {
      const note = getTopicNoteContent(topic.id);
      if (!note) continue;

      const dedupKey = [
        board,
        classOrYear,
        semester,
        subject.name,
        topic.unitTitle,
        topic.title,
      ]
        .map((v) => v.toLowerCase().trim())
        .join("||");

      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const bodyParts = [
        note.highYieldSummary,
        `Definition: ${note.concise5Mark.definition}`,
        note.concise5Mark.formulaOrSyntax ? `Formula / Syntax: ${note.concise5Mark.formulaOrSyntax}` : "",
        note.detailed10Mark.introduction,
        note.detailed10Mark.workedExample ? `Worked Example: ${note.detailed10Mark.workedExample}` : "",
        topic.subtopics.length > 0 ? `Subtopics: ${topic.subtopics.join("; ")}` : "",
      ].filter(Boolean);

      rows.push({
        title: topic.title.trim(),
        board,
        stream,
        class_or_year: classOrYear,
        semester,
        subject: subject.name.trim(),
        unit: topic.unitTitle.trim(),
        topic: topic.subtopics.join(" • ").slice(0, 300),
        body_text: bodyParts.join("\n\n"),
        key_points: note.concise5Mark.keyPoints.slice(0, 8),
        file_url: null,
        source_type: "verified_syllabus",
        tags: Array.from(
          new Set([
            ...topic.tags,
            subject.code.toLowerCase(),
            board.toLowerCase(),
            subject.stream,
          ])
        ),
        approved: true,
      });
    }
  }

  console.log(`Prepared ${rows.length} verified syllabus notes for Supabase upsert...`);

  const batchSize = 50;
  let upserted = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from("notes").upsert(batch, {
      onConflict: "board,class_or_year,semester,subject,unit,title",
      ignoreDuplicates: false,
    });
    if (error) {
      console.error(`Batch ${i / batchSize + 1} failed:`, error.message);
      process.exit(1);
    }
    upserted += batch.length;
    console.log(`Upserted ${upserted}/${rows.length} notes`);
  }

  console.log(`Done! Successfully seeded ${upserted} verified syllabus notes into Supabase.`);
}

runSeed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
