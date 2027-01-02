import type { GradeCode } from "@/lib/grade-system";

export interface ExaminationQuestion {
  id: string;
  subjectId: string;
  topicTitle: string;
  difficulty: "Easy" | "Medium" | "Hard";
  question: string;
  options: [string, string, string, string];
  marks: 1 | 2;
}

export interface OralVivaQuestion {
  id: string;
  topicTitle: string;
  prompt: string;
  marks: number;
}

export interface OralVivaReviewItem {
  questionId: string;
  topicTitle: string;
  prompt: string;
  studentTranscript: string;
  matchedConcepts: string[];
  expectedConceptsCount: number;
  marks: number;
  marksAwarded: number;
  feedback: string;
}

export interface ExaminationPaper {
  id: string;
  examDate: string;
  streamKey: string;
  streamLabel: string;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  writtenTotalMarks: number;
  oralTotalMarks: number;
  questions: ExaminationQuestion[];
  oralQuestions: OralVivaQuestion[];
  nextExamAt: string;
  hasOfficialAttempt: boolean;
  officialResult: ExaminationResult | null;
  storageMode: "supabase" | "local";
  syncPending: boolean;
}

export interface ExaminationAnswerReview {
  questionId: string;
  question: string;
  options: [string, string, string, string];
  selectedIndex: number | null;
  correctIndex: number;
  marks: number;
  marksAwarded: number;
  explanation: string;
  subjectId: string;
  topicTitle: string;
}

export interface ExaminationResult {
  id: string;
  examDate: string;
  streamKey: string;
  streamLabel: string;
  marksObtained: number;
  totalMarks: number;
  writtenMarks?: number;
  writtenTotalMarks?: number;
  oralMarks?: number;
  oralTotalMarks?: number;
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
  isOfficial: boolean;
  review: ExaminationAnswerReview[];
  oralReview?: OralVivaReviewItem[];
  storageMode?: "supabase" | "local";
  syncPending?: boolean;
}

export interface ExaminationSummary {
  examsTaken: number;
  totalMarksScored: number;
  totalPossibleMarks: number;
  averagePercentage: number;
  overallGrade: GradeCode | null;
  averageGradePoint: number;
  highestGrade: GradeCode | null;
  latestExam: ExaminationResult | null;
  history: ExaminationResult[];
  syncPending: boolean;
}
