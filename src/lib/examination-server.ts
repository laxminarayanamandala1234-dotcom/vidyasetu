import crypto from "node:crypto";
import { computeActiveStreamKey } from "@/lib/auth";
import { getScopedMcqs } from "@/data/games-bank";
import { getDb } from "@/lib/db";
import { calculateGrade, type GradeCode } from "@/lib/grade-system";
import type {
  ExaminationAnswerReview,
  ExaminationPaper,
  ExaminationResult,
  ExaminationSummary,
  OralVivaQuestion,
  OralVivaReviewItem,
} from "@/lib/examination-data";
import { questionContentHash } from "@/lib/question-hash";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { McqQuestion, StudentProfile, SyllabusMode } from "@/lib/types";

export const DAILY_EXAM_QUESTION_COUNT = 20;
export const DAILY_EXAM_DURATION_MINUTES = 35;
export const DAILY_EXAM_WRITTEN_MARKS = 30;
export const DAILY_EXAM_ORAL_MARKS = 10;
export const DAILY_EXAM_TOTAL_MARKS = DAILY_EXAM_WRITTEN_MARKS + DAILY_EXAM_ORAL_MARKS;

export interface StoredOralQuestion extends OralVivaQuestion {
  expectedConcepts: string[];
  sampleAnswer: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has",
  "had", "will", "would", "could", "should", "into", "over", "under", "about", "which", "when",
  "where", "what", "why", "how", "because", "while", "their", "there", "these", "those", "only",
  "also", "than", "then", "used", "using", "each", "both", "very", "such", "more", "most", "some",
  "does", "done", "been", "being", "they", "them", "your", "ours", "make", "makes", "made",
]);

function extractKeyConcepts(text: string, fallbackOption: string): string[] {
  const combined = `${fallbackOption} ${text}`;
  const rawTokens = combined
    .toLowerCase()
    .replace(/[^a-z0-9+\-*/= ]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
  const unique: string[] = [];
  for (const token of rawTokens) {
    if (!unique.includes(token)) unique.push(token);
    if (unique.length >= 6) break;
  }
  return unique.length > 0 ? unique : fallbackOption.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 3);
}

export function deriveOralQuestions(paper: Pick<StoredDailyExam, "examDate" | "streamKey" | "questions">): StoredOralQuestion[] {
  const pickIndices = [1, 10, 18].filter((idx) => idx < paper.questions.length);
  const marksList = [3, 3, 4];
  return pickIndices.map((qIdx, order) => {
    const q = paper.questions[qIdx];
    const correctOption = q.options[q.correctIndex] || "";
    const id = `oral-${questionContentHash(`${paper.examDate}:${paper.streamKey}:${order}:${q.topicTitle}`)}`;
    const expectedConcepts = extractKeyConcepts(q.explanation, correctOption);
    return {
      id,
      topicTitle: q.topicTitle,
      prompt: `In your own words, briefly explain the core concept behind "${q.topicTitle}": ${q.question.replace(/\?$/, "")}? Give the key reasoning or example.`,
      marks: marksList[order] ?? 3,
      expectedConcepts,
      sampleAnswer: `${correctOption}. ${q.explanation}`.slice(0, 300),
    };
  });
}

export function gradeOralAnswers(
  oralQuestions: StoredOralQuestion[],
  oralAnswers: Record<string, string>
): { oralReview: OralVivaReviewItem[]; oralMarks: number; oralTotalMarks: number } {
  let oralMarks = 0;
  let oralTotalMarks = 0;
  const oralReview: OralVivaReviewItem[] = oralQuestions.map((oq) => {
    oralTotalMarks += oq.marks;
    const transcript = (oralAnswers[oq.id] || "").trim().slice(0, 1200);
    if (!transcript) {
      return {
        questionId: oq.id,
        topicTitle: oq.topicTitle,
        prompt: oq.prompt,
        studentTranscript: "",
        matchedConcepts: [],
        expectedConceptsCount: oq.expectedConcepts.length,
        marks: oq.marks,
        marksAwarded: 0,
        feedback: `No oral response recorded. Key idea: ${oq.sampleAnswer}`,
      };
    }
    const normalized = transcript.toLowerCase();
    const matchedConcepts = oq.expectedConcepts.filter((concept) => normalized.includes(concept));
    const conceptRatio = oq.expectedConcepts.length > 0 ? matchedConcepts.length / oq.expectedConcepts.length : 0;
    const wordCount = transcript.split(/\s+/).filter(Boolean).length;
    const effortBonus = wordCount >= 10 ? 0.25 : wordCount >= 5 ? 0.12 : 0;
    const rawScore = Math.min(1, conceptRatio * 1.15 + effortBonus);
    const marksAwarded = rawScore >= 0.72
      ? oq.marks
      : rawScore >= 0.45
        ? Math.max(1, Math.round(oq.marks * 0.65))
        : rawScore >= 0.22
          ? 1
          : 0;
    oralMarks += marksAwarded;
    const feedback = marksAwarded === oq.marks
      ? "Clear oral explanation covering the key concepts!"
      : marksAwarded > 0
        ? `Good attempt (${matchedConcepts.length}/${oq.expectedConcepts.length} key concepts mentioned). Ideal summary: ${oq.sampleAnswer}`
        : `Needs more detail on key concepts (${oq.expectedConcepts.slice(0, 4).join(", ")}). Reference: ${oq.sampleAnswer}`;
    return {
      questionId: oq.id,
      topicTitle: oq.topicTitle,
      prompt: oq.prompt,
      studentTranscript: transcript,
      matchedConcepts,
      expectedConceptsCount: oq.expectedConcepts.length,
      marks: oq.marks,
      marksAwarded,
      feedback,
    };
  });
  return { oralReview, oralMarks, oralTotalMarks };
}

export interface StoredExamQuestion extends McqQuestion {
  marks: 1 | 2;
}

export interface StoredDailyExam {
  id: string;
  examDate: string;
  streamKey: string;
  streamLabel: string;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  questions: StoredExamQuestion[];
  createdAt: string;
}

export interface StoredExamAttempt {
  id: string;
  userId: string;
  dailyExamId: string;
  examDate: string;
  streamKey: string;
  isOfficial: boolean;
  answers: Record<string, number | null>;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  grade: GradeCode;
  gradePoint: number;
  passed: boolean;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  timeTakenSec: number;
  tabSwitchCount: number;
  submittedAt: string;
  streamLabel?: string;
}

export function getIstDate(now = Date.now()): string {
  const ist = new Date(now + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, "0")}-${String(ist.getUTCDate()).padStart(2, "0")}`;
}

export function getNextIstMidnight(now = Date.now()): string {
  const ist = new Date(now + 330 * 60 * 1000);
  const nextUtcMidnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1);
  return new Date(nextUtcMidnight - 330 * 60 * 1000).toISOString();
}

export function getProfileExamScope(profile: StudentProfile): { mode: SyllabusMode; streamKey: string; streamLabel: string } {
  const mode: SyllabusMode = profile.competitiveTrack !== "none" ? "competitive" : "academic";
  const streamKey = computeActiveStreamKey(profile, mode);
  const streamLabel = mode === "competitive"
    ? profile.competitiveTrack.toUpperCase().replace(/-/g, " ")
    : profile.stream === "school"
      ? `${profile.schoolBoard} • Class ${profile.schoolClass}`
      : profile.stream === "inter"
        ? `${profile.interBoard} • Year ${profile.interYear} ${profile.interGroup}`
        : `${profile.engRegulation} • Year ${profile.engYear}, Semester ${profile.engSemester} • ${profile.engBranch}`;
  return { mode, streamKey, streamLabel };
}

function questionForPaper(question: McqQuestion, index: number, examDate: string, streamKey: string): StoredExamQuestion {
  return {
    ...question,
    id: `exam-${questionContentHash(`${examDate}:${streamKey}:${index}:${question.question}`)}`,
    marks: index < 10 ? 1 : 2,
  };
}

function createDailyExam(profile: StudentProfile, examDate: string, streamKey: string, streamLabel: string): StoredDailyExam {
  const { mode } = getProfileExamScope(profile);
  const generated = getScopedMcqs({
    profile,
    mode,
    streamKey,
    count: 25,
    seed: `vidyasetu-daily-exam:${examDate}`,
  });
  const questions = generated
    .filter((question, index, all) => all.findIndex((candidate) =>
      questionContentHash(candidate.question) === questionContentHash(question.question)
    ) === index)
    .slice(0, DAILY_EXAM_QUESTION_COUNT)
    .map((question, index) => questionForPaper(question, index, examDate, streamKey));

  if (questions.length !== DAILY_EXAM_QUESTION_COUNT) {
    throw new Error("The selected stream does not have enough unique questions for today's examination.");
  }

  return {
    id: crypto.randomUUID(),
    examDate,
    streamKey,
    streamLabel,
    title: `Daily ${streamLabel} Examination`,
    durationMinutes: DAILY_EXAM_DURATION_MINUTES,
    totalMarks: DAILY_EXAM_TOTAL_MARKS,
    questions,
    createdAt: new Date().toISOString(),
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parseStoredQuestions(value: unknown): StoredExamQuestion[] | null {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed)) return null;
  const questions: StoredExamQuestion[] = [];
  for (const item of parsed) {
    const row = asRecord(item);
    if (
      !row ||
      typeof row.id !== "string" ||
      typeof row.subjectId !== "string" ||
      typeof row.topicTitle !== "string" ||
      typeof row.question !== "string" ||
      !Array.isArray(row.options) ||
      row.options.length !== 4 ||
      !row.options.every((option) => typeof option === "string") ||
      !Number.isInteger(row.correctIndex) ||
      Number(row.correctIndex) < 0 ||
      Number(row.correctIndex) > 3 ||
      typeof row.explanation !== "string" ||
      (row.difficulty !== "Easy" && row.difficulty !== "Medium" && row.difficulty !== "Hard") ||
      (row.marks !== 1 && row.marks !== 2)
    ) return null;
    questions.push({
      id: row.id,
      streamKey: typeof row.streamKey === "string" ? row.streamKey : "",
      subjectId: row.subjectId,
      topicId: typeof row.topicId === "string" ? row.topicId : "",
      topicTitle: row.topicTitle,
      difficulty: row.difficulty,
      examTag: typeof row.examTag === "string" ? row.examTag : "",
      question: row.question,
      options: row.options as StoredExamQuestion["options"],
      correctIndex: Number(row.correctIndex),
      explanation: row.explanation,
      marks: row.marks,
    });
  }
  return questions.length === DAILY_EXAM_QUESTION_COUNT ? questions : null;
}

function mapDailyExam(row: Record<string, unknown>): StoredDailyExam | null {
  const questions = parseStoredQuestions(row.questions_json);
  if (
    !questions ||
    typeof row.id !== "string" ||
    typeof row.exam_date !== "string" ||
    typeof row.stream_key !== "string" ||
    typeof row.stream_label !== "string" ||
    typeof row.title !== "string"
  ) return null;
  return {
    id: row.id,
    examDate: row.exam_date.slice(0, 10),
    streamKey: row.stream_key,
    streamLabel: row.stream_label,
    title: row.title,
    durationMinutes: Number(row.duration_minutes),
    totalMarks: Number(row.total_marks),
    questions,
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
  };
}

function dailyExamRow(paper: StoredDailyExam) {
  return {
    id: paper.id,
    exam_date: paper.examDate,
    stream_key: paper.streamKey,
    stream_label: paper.streamLabel,
    title: paper.title,
    duration_minutes: paper.durationMinutes,
    total_marks: paper.totalMarks,
    questions_json: paper.questions,
  };
}

function readLocalPaper(examDate: string, streamKey: string): StoredDailyExam | null {
  const row = getDb().prepare(
    "SELECT * FROM daily_exams WHERE exam_date = ? AND stream_key = ?"
  ).get(examDate, streamKey);
  return row ? mapDailyExam(row as Record<string, unknown>) : null;
}

function writeLocalPaper(paper: StoredDailyExam): StoredDailyExam {
  const db = getDb();
  db.prepare(
    `INSERT OR IGNORE INTO daily_exams
      (id, exam_date, stream_key, stream_label, title, duration_minutes, total_marks, questions_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    paper.id,
    paper.examDate,
    paper.streamKey,
    paper.streamLabel,
    paper.title,
    paper.durationMinutes,
    paper.totalMarks,
    JSON.stringify(paper.questions)
  );
  const saved = readLocalPaper(paper.examDate, paper.streamKey);
  if (!saved) throw new Error("Could not persist today's local examination paper.");
  return saved;
}

function codeOf(error: unknown): string {
  return error && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : "UNKNOWN";
}

async function readRemotePaper(examDate: string, streamKey: string): Promise<{ paper: StoredDailyExam | null; available: boolean }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { paper: null, available: false };
  try {
    const { data, error } = await supabase
      .from("daily_exams")
      .select("id,exam_date,stream_key,stream_label,title,duration_minutes,total_marks,questions_json,created_at")
      .eq("exam_date", examDate)
      .eq("stream_key", streamKey)
      .maybeSingle();
    if (error) {
      console.warn("[VidyaSetu] Daily examination store unavailable.", error.code || "UNKNOWN");
      return { paper: null, available: false };
    }
    return { paper: data ? mapDailyExam(data as Record<string, unknown>) : null, available: true };
  } catch (error) {
    console.warn("[VidyaSetu] Daily examination store unavailable.", codeOf(error));
    return { paper: null, available: false };
  }
}

async function writeRemotePaper(paper: StoredDailyExam): Promise<StoredDailyExam | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;
  try {
    const { error } = await supabase
      .from("daily_exams")
      .upsert(dailyExamRow(paper), { onConflict: "exam_date,stream_key", ignoreDuplicates: true });
    if (error) {
      console.warn("[VidyaSetu] Daily examination sync pending.", error.code || "UNKNOWN");
      return null;
    }
    return (await readRemotePaper(paper.examDate, paper.streamKey)).paper;
  } catch (error) {
    console.warn("[VidyaSetu] Daily examination sync pending.", codeOf(error));
    return null;
  }
}

export function toPublicExamPaper(paper: StoredDailyExam): Omit<ExaminationPaper, "nextExamAt" | "hasOfficialAttempt" | "officialResult" | "storageMode" | "syncPending"> {
  const oralQuestions = deriveOralQuestions(paper);
  const oralTotalMarks = oralQuestions.reduce((sum, q) => sum + q.marks, 0);
  const writtenTotalMarks = paper.questions.reduce((sum, q) => sum + q.marks, 0);
  return {
    id: paper.id,
    examDate: paper.examDate,
    streamKey: paper.streamKey,
    streamLabel: paper.streamLabel,
    title: paper.title,
    durationMinutes: paper.durationMinutes,
    totalMarks: writtenTotalMarks + oralTotalMarks,
    writtenTotalMarks,
    oralTotalMarks,
    questions: paper.questions.map(({ id, subjectId, topicTitle, difficulty, question, options, marks }) => ({
      id,
      subjectId,
      topicTitle,
      difficulty,
      question,
      options,
      marks,
    })),
    // Never send expectedConcepts or sampleAnswer before submission!
    oralQuestions: oralQuestions.map(({ id, topicTitle, prompt, marks }) => ({
      id,
      topicTitle,
      prompt,
      marks,
    })),
  };
}

export function createReview(
  paper: StoredDailyExam,
  answers: Record<string, number | null>
): { review: ExaminationAnswerReview[]; marksObtained: number; correctCount: number; wrongCount: number; unansweredCount: number } {
  let marksObtained = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const review = paper.questions.map((question) => {
    const selectedIndex = answers[question.id] ?? null;
    const correct = selectedIndex === question.correctIndex;
    if (selectedIndex === null) unansweredCount++;
    else if (correct) {
      correctCount++;
      marksObtained += question.marks;
    } else wrongCount++;
    return {
      questionId: question.id,
      question: question.question,
      options: question.options,
      selectedIndex,
      correctIndex: question.correctIndex,
      marks: question.marks,
      marksAwarded: correct ? question.marks : 0,
      explanation: question.explanation,
      subjectId: question.subjectId,
      topicTitle: question.topicTitle,
    };
  });
  return { review, marksObtained, correctCount, wrongCount, unansweredCount };
}

function parseAnswers(value: unknown): Record<string, number | null> {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return {};
    }
  }
  const record = asRecord(parsed);
  if (!record) return {};
  const answers: Record<string, number | null> = {};
  for (const [key, answer] of Object.entries(record)) {
    if (answer === null || (Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) <= 3)) {
      answers[key] = answer as number | null;
    }
  }
  return answers;
}

function parseOralReview(value: unknown): OralVivaReviewItem[] {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed) ? (parsed as OralVivaReviewItem[]) : [];
}

export function mapAttemptResult(row: Record<string, unknown>, paper?: StoredDailyExam): ExaminationResult {
  const isOfficial = row.is_official === true || row.is_official === 1;
  const totalMarks = Number(row.total_marks || paper?.totalMarks || 0);
  const marksObtained = Number(row.marks_obtained || 0);
  const oralTotalMarks = row.oral_total_marks !== undefined && row.oral_total_marks !== null
    ? Number(row.oral_total_marks)
    : undefined;
  const oralMarks = row.oral_marks !== undefined && row.oral_marks !== null
    ? Number(row.oral_marks)
    : undefined;
  const writtenTotalMarks = row.written_total_marks !== undefined && row.written_total_marks !== null
    ? Number(row.written_total_marks)
    : undefined;
  const writtenMarks = row.written_marks !== undefined && row.written_marks !== null
    ? Number(row.written_marks)
    : undefined;
  return {
    id: String(row.id || ""),
    examDate: String(row.exam_date || "").slice(0, 10),
    streamKey: String(row.stream_key || ""),
    streamLabel: String(row.stream_label || paper?.streamLabel || row.stream_key || ""),
    marksObtained,
    totalMarks,
    writtenMarks,
    writtenTotalMarks,
    oralMarks,
    oralTotalMarks,
    percentage: Number(row.percentage || 0),
    grade: String(row.grade || "F") as GradeCode,
    gradePoint: Number(row.grade_point || 0),
    passed: row.passed === true || row.passed === 1,
    correctCount: Number(row.correct_count || 0),
    wrongCount: Number(row.wrong_count || 0),
    unansweredCount: Number(row.unanswered_count || 0),
    timeTakenSec: Number(row.time_taken_sec || 0),
    tabSwitchCount: Number(row.tab_switch_count || 0),
    submittedAt: String(row.submitted_at || ""),
    isOfficial,
    review: paper ? createReview(paper, parseAnswers(row.answers_json)).review : [],
    oralReview: parseOralReview(row.oral_review_json),
    storageMode: typeof row.storage_mode === "string" ? row.storage_mode as "supabase" | "local" : undefined,
    syncPending: row.sync_pending === true,
  };
}

export async function getTodayExamination(profile: StudentProfile, userId: string): Promise<{
  paper: ExaminationPaper;
  storedPaper: StoredDailyExam;
}> {
  const examDate = getIstDate();
  const { streamKey, streamLabel } = getProfileExamScope(profile);
  const remote = await readRemotePaper(examDate, streamKey);
  if (remote.paper) {
    return { paper: await attachOfficialStatus(remote.paper, userId, false), storedPaper: remote.paper };
  }

  const local = readLocalPaper(examDate, streamKey);
  if (local) {
    const uploaded = remote.available ? await writeRemotePaper(local) : null;
    const paper = uploaded || local;
    return { paper: await attachOfficialStatus(paper, userId, !uploaded), storedPaper: paper };
  }

  const created = createDailyExam(profile, examDate, streamKey, streamLabel);
  const uploaded = remote.available ? await writeRemotePaper(created) : null;
  const saved = uploaded || writeLocalPaper(created);
  return { paper: await attachOfficialStatus(saved, userId, !uploaded), storedPaper: saved };
}

async function attachOfficialStatus(
  paper: StoredDailyExam,
  userId: string,
  syncPending: boolean
): Promise<ExaminationPaper> {
  const { result, pending } = await findOfficialAttempt(userId, paper);
  return {
    ...toPublicExamPaper(paper),
    nextExamAt: getNextIstMidnight(),
    hasOfficialAttempt: Boolean(result),
    officialResult: result || null,
    storageMode: syncPending ? "local" : "supabase",
    syncPending: syncPending || pending,
  };
}

function localAttemptRow(userId: string, paper: StoredDailyExam): Record<string, unknown> | null {
  const row = getDb().prepare(
    `SELECT ea.*, de.stream_label
     FROM exam_attempts ea JOIN daily_exams de ON de.id = ea.daily_exam_id
     WHERE ea.user_id = ? AND ea.daily_exam_id = ? AND ea.is_official = 1
     LIMIT 1`
  ).get(userId, paper.id);
  return row as Record<string, unknown> | null;
}

async function remoteAttemptRow(userId: string, paper: StoredDailyExam): Promise<{ row: Record<string, unknown> | null; available: boolean }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { row: null, available: false };
  try {
    const { data, error } = await supabase
      .from("exam_attempts")
      .select("*")
      .eq("user_id", userId)
      .eq("daily_exam_id", paper.id)
      .eq("is_official", true)
      .maybeSingle();
    if (error) {
      console.warn("[VidyaSetu] Examination attempt store unavailable.", error.code || "UNKNOWN");
      return { row: null, available: false };
    }
    return { row: data as Record<string, unknown> | null, available: true };
  } catch (error) {
    console.warn("[VidyaSetu] Examination attempt store unavailable.", codeOf(error));
    return { row: null, available: false };
  }
}

export async function findOfficialAttempt(userId: string, paper: StoredDailyExam): Promise<{
  result: ExaminationResult | null;
  pending: boolean;
}> {
  const remote = await remoteAttemptRow(userId, paper);
  if (remote.row) return { result: mapAttemptResult(remote.row, paper), pending: false };
  const local = localAttemptRow(userId, paper);
  return {
    result: local ? mapAttemptResult(local, paper) : null,
    pending: !remote.available || Boolean(local),
  };
}

export async function persistExamAttempt(input: {
  userId: string;
  paper: StoredDailyExam;
  answers: Record<string, number | null>;
  oralAnswers?: Record<string, string>;
  isOfficial: boolean;
  timeTakenSec: number;
  tabSwitchCount: number;
}): Promise<{ result: ExaminationResult; syncPending: boolean; duplicate: boolean }> {
  const score = createReview(input.paper, input.answers);
  const writtenTotalMarks = input.paper.questions.reduce((sum, q) => sum + q.marks, 0);
  const oralQuestions = deriveOralQuestions(input.paper);
  const oral = gradeOralAnswers(oralQuestions, input.oralAnswers || {});
  const totalMarks = writtenTotalMarks + oral.oralTotalMarks;
  const combinedMarks = score.marksObtained + oral.oralMarks;
  const grade = calculateGrade(combinedMarks, totalMarks);
  const id = crypto.randomUUID();
  const submittedAt = new Date().toISOString();
  const baseRow = {
    id,
    user_id: input.userId,
    daily_exam_id: input.paper.id,
    exam_date: input.paper.examDate,
    stream_key: input.paper.streamKey,
    is_official: input.isOfficial,
    answers_json: input.answers,
    marks_obtained: combinedMarks,
    total_marks: totalMarks,
    percentage: grade.percentage,
    grade: grade.grade,
    grade_point: grade.gradePoint,
    passed: grade.passed,
    correct_count: score.correctCount,
    wrong_count: score.wrongCount,
    unanswered_count: score.unansweredCount,
    time_taken_sec: input.timeTakenSec,
    tab_switch_count: input.tabSwitchCount,
    submitted_at: submittedAt,
  };
  const extendedRow = {
    ...baseRow,
    written_marks: score.marksObtained,
    written_total_marks: writtenTotalMarks,
    oral_marks: oral.oralMarks,
    oral_total_marks: oral.oralTotalMarks,
    oral_review_json: oral.oralReview,
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      let insertRes = await supabase.from("exam_attempts").insert(extendedRow).select("*").maybeSingle();
      // Fallback if optional oral migration hasn't been executed on Supabase yet.
      if (insertRes.error && /column .* does not exist/i.test(insertRes.error.message || "")) {
        insertRes = await supabase.from("exam_attempts").insert(baseRow).select("*").maybeSingle();
      }
      const { data, error } = insertRes;
      if (!error && data) {
        return {
          result: {
            ...mapAttemptResult(data as Record<string, unknown>, input.paper),
            writtenMarks: score.marksObtained,
            writtenTotalMarks,
            oralMarks: oral.oralMarks,
            oralTotalMarks: oral.oralTotalMarks,
            review: score.review,
            oralReview: oral.oralReview,
            storageMode: "supabase",
          },
          syncPending: false,
          duplicate: false,
        };
      }
      if (error?.code === "23505" && input.isOfficial) {
        const existing = await remoteAttemptRow(input.userId, input.paper);
        if (existing.row) {
          return {
            result: { ...mapAttemptResult(existing.row, input.paper), review: createReview(input.paper, parseAnswers(existing.row.answers_json)).review, storageMode: "supabase" },
            syncPending: false,
            duplicate: true,
          };
        }
      }
      console.warn("[VidyaSetu] Examination attempt sync pending.", error?.code || "EMPTY_RESPONSE");
    } catch (error) {
      console.warn("[VidyaSetu] Examination attempt sync pending.", codeOf(error));
    }
  }

  const db = getDb();
  try {
    db.prepare(
      `INSERT INTO exam_attempts
        (id, user_id, daily_exam_id, exam_date, stream_key, is_official, answers_json, marks_obtained, total_marks,
         written_marks, written_total_marks, oral_marks, oral_total_marks, oral_review_json,
         percentage, grade, grade_point, passed, correct_count, wrong_count, unanswered_count, time_taken_sec, tab_switch_count, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.userId,
      input.paper.id,
      input.paper.examDate,
      input.paper.streamKey,
      input.isOfficial ? 1 : 0,
      JSON.stringify(input.answers),
      combinedMarks,
      totalMarks,
      score.marksObtained,
      writtenTotalMarks,
      oral.oralMarks,
      oral.oralTotalMarks,
      JSON.stringify(oral.oralReview),
      grade.percentage,
      grade.grade,
      grade.gradePoint,
      grade.passed ? 1 : 0,
      score.correctCount,
      score.wrongCount,
      score.unansweredCount,
      input.timeTakenSec,
      input.tabSwitchCount,
      submittedAt
    );
  } catch (error) {
    if (input.isOfficial && error instanceof Error && error.message.includes("exam_attempts.user_id")) {
      const existing = localAttemptRow(input.userId, input.paper);
      if (existing) {
        return {
          result: { ...mapAttemptResult(existing, input.paper), review: createReview(input.paper, parseAnswers(existing.answers_json)).review, storageMode: "local", syncPending: true },
          syncPending: true,
          duplicate: true,
        };
      }
    }
    throw error;
  }

  return {
    result: {
      id,
      examDate: input.paper.examDate,
      streamKey: input.paper.streamKey,
      streamLabel: input.paper.streamLabel,
      marksObtained: combinedMarks,
      totalMarks,
      writtenMarks: score.marksObtained,
      writtenTotalMarks,
      oralMarks: oral.oralMarks,
      oralTotalMarks: oral.oralTotalMarks,
      percentage: grade.percentage,
      grade: grade.grade,
      gradePoint: grade.gradePoint,
      passed: grade.passed,
      correctCount: score.correctCount,
      wrongCount: score.wrongCount,
      unansweredCount: score.unansweredCount,
      timeTakenSec: input.timeTakenSec,
      tabSwitchCount: input.tabSwitchCount,
      submittedAt,
      isOfficial: input.isOfficial,
      review: score.review,
      oralReview: oral.oralReview,
      storageMode: "local",
      syncPending: true,
    },
    syncPending: true,
    duplicate: false,
  };
}

function localOfficialRows(userId: string): Record<string, unknown>[] {
  return getDb().prepare(
    `SELECT ea.*, de.stream_label
     FROM exam_attempts ea JOIN daily_exams de ON de.id = ea.daily_exam_id
     WHERE ea.user_id = ? AND ea.is_official = 1
     ORDER BY ea.submitted_at DESC LIMIT 100`
  ).all(userId) as Record<string, unknown>[];
}

async function remoteOfficialRows(userId: string): Promise<{ rows: Record<string, unknown>[]; available: boolean }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { rows: [], available: false };
  try {
    const { data, error } = await supabase
      .from("exam_attempts")
      .select("*")
      .eq("user_id", userId)
      .eq("is_official", true)
      .order("submitted_at", { ascending: false })
      .limit(100);
    if (error) {
      console.warn("[VidyaSetu] Examination summary store unavailable.", error.code || "UNKNOWN");
      return { rows: [], available: false };
    }

    const rows = (data || []) as Record<string, unknown>[];
    const dailyExamIds = [...new Set(rows.map((row) => String(row.daily_exam_id || "")).filter(Boolean))];
    if (!dailyExamIds.length) return { rows, available: true };
    const { data: examData, error: examError } = await supabase
      .from("daily_exams")
      .select("id,stream_label")
      .in("id", dailyExamIds);
    if (examError) {
      console.warn("[VidyaSetu] Examination labels unavailable.", examError.code || "UNKNOWN");
      return { rows, available: false };
    }
    const labels = new Map((examData || []).map((item) => [String(item.id), String(item.stream_label)]));
    return {
      rows: rows.map((row) => ({ ...row, stream_label: labels.get(String(row.daily_exam_id)) || row.stream_key })),
      available: true,
    };
  } catch (error) {
    console.warn("[VidyaSetu] Examination summary store unavailable.", codeOf(error));
    return { rows: [], available: false };
  }
}

export async function getExaminationSummary(userId: string): Promise<ExaminationSummary> {
  const remote = await remoteOfficialRows(userId);
  const local = localOfficialRows(userId);
  const unique = new Map<string, Record<string, unknown>>();
  [...remote.rows, ...local].forEach((row) => unique.set(String(row.id), row));
  const history = [...unique.values()]
    .sort((a, b) => Date.parse(String(b.submitted_at)) - Date.parse(String(a.submitted_at)))
    .slice(0, 100)
    .map((row) => mapAttemptResult(row));
  const totalMarksScored = history.reduce((total, result) => total + result.marksObtained, 0);
  const totalPossibleMarks = history.reduce((total, result) => total + result.totalMarks, 0);
  const averagePercentage = totalPossibleMarks
    ? Math.round((totalMarksScored / totalPossibleMarks) * 10000) / 100
    : 0;
  const averageGradePoint = history.length
    ? Math.round(history.reduce((total, result) => total + result.gradePoint, 0) / history.length * 100) / 100
    : 0;
  const highestGrade = history.length
    ? [...history].sort((a, b) => b.gradePoint - a.gradePoint || b.percentage - a.percentage)[0].grade
    : null;
  return {
    examsTaken: history.length,
    totalMarksScored,
    totalPossibleMarks,
    averagePercentage,
    overallGrade: history.length ? calculateGrade(totalMarksScored, totalPossibleMarks).grade : null,
    averageGradePoint,
    highestGrade,
    latestExam: history[0] || null,
    history,
    syncPending: !remote.available || local.length > 0,
  };
}
