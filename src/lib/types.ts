export type StreamType = "school" | "inter" | "engineering";
export type EducationLevel = "school" | "inter" | "btech" | "degree_other";
export type SchoolBoard = "TS" | "AP" | "CBSE" | "ICSE";
export type InterBoard = "TGBIE" | "BIEAP";
export type InterGroup = "MPC" | "BiPC" | "MEC" | "CEC" | "HEC" | "ACE";
export type CompetitiveTrack =
  | "none"
  | "jee"
  | "jee-advanced"
  | "eamcet"
  | "tg-eapcet"
  | "ap-eapcet"
  | "neet"
  | "bitsat"
  | "cuet-ug"
  | "polycet"
  | "ecet"
  | "icet"
  | "gate"
  | "upsc-csat"
  | "ssc-cgl-chsl"
  | "rrb-ntpc-group-d"
  | "tgpsc"
  | "appsc"
  | "ibps-sbi"
  | "cat"
  | "clat"
  | "nda";
export type SyllabusMode = "academic" | "competitive";
export type LanguageCode =
  | "en"
  | "te"
  | "hi"
  | "ta"
  | "kn"
  | "ml"
  | "mr"
  | "bn"
  | "gu"
  | "pa"
  | "ur";
export type AnswerDepth = "5mark" | "10mark";

export interface StudentProfile {
  userId: string;
  fullName: string;
  email: string;
  mobile: string;
  dateOfBirth: string;
  gender: string;
  guardianName: string;
  guardianContact: string;
  username: string;
  rollNumber: string;
  institutionName: string;
  courseBranch: string;
  bio: string;
  stream: StreamType;
  schoolBoard: SchoolBoard; // "TS" | "AP"
  schoolClass: string; // "5" .. "10"
  interBoard: InterBoard; // "TGBIE" | "BIEAP"
  interYear: string; // "1" | "2"
  interGroup: InterGroup; // "MPC" | "BiPC" | "MEC" | "CEC" | "HEC" | "ACE"
  engRegulation: string; // "JNTUH-R25"
  engYear: string; // "1" | "2" | "3" | "4"
  engSemester: string; // "1" | "2"
  engBranch: string; // "CSE" | "ECE" | "IT"
  competitiveTrack: CompetitiveTrack;
  educationLevel?: EducationLevel;
  tenthPercentage?: string;
  tenthBoard?: string;
  tenthHallTicket?: string;
  interPercentage?: string;
  wroteCompetitiveExam?: boolean;
  competitiveExamName?: string;
  competitiveExamScore?: string;
  registrationComplete?: boolean;
  preferredLanguage: LanguageCode;
  dailyStudyHours: number;
  onboardingCompleted: boolean;
  xp: number;
  streakDays: number;
}

export interface SyllabusTopic {
  id: string;
  unitNumber: number;
  unitTitle: string;
  title: string;
  subtopics: string[];
  examWeightage: string;
  tags: string[];
  hasProgram?: boolean;
  diagramType?: string;
}

export interface SyllabusSubject {
  id: string;
  code: string;
  name: string;
  stream: StreamType;
  subjectType?: "Theory" | "Lab" | "Skill" | "Elective" | "Mandatory" | "Competitive";
  schoolBoard?: SchoolBoard;
  schoolClass?: string;
  interBoard?: InterBoard;
  interYear?: string;
  interGroups?: InterGroup[];
  engRegulation?: string;
  engYear?: string;
  engSemester?: string;
  engBranch?: string;
  competitiveExam?: CompetitiveTrack;
  creditsOrWeightage: string;
  description: string;
  topics: SyllabusTopic[];
  isCustom?: boolean;
  sourceFilename?: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  tone?: "primary" | "accent" | "success" | "warn";
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface TopicDiagram {
  title: string;
  caption: string;
  layout: "horizontal" | "vertical" | "hub";
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  mermaidSource: string;
}

export interface ProgramStepTrace {
  step: number;
  lineRef: string;
  action: string;
  variables: string;
  memoryOrState: string;
}

export interface TopicProgram {
  language: "C" | "C++" | "Java" | "Python";
  title: string;
  filename: string;
  code: string;
  sampleInput: string;
  sampleOutput: string;
  timeComplexity: string;
  spaceComplexity: string;
  steps: ProgramStepTrace[];
}

export interface ExamQuestionItem {
  question: string;
  answer: string;
}

export interface TopicYouTubeResource {
  title: string;
  url: string;
  channel?: string;
  kind: "video" | "search";
}

export interface TopicPdfResource {
  title: string;
  url?: string;
  description: string;
  kind: "print" | "syllabus" | "reference";
}

export interface TopicNoteContent {
  topicId: string;
  subjectId: string;
  subjectName: string;
  topicTitle: string;
  unitLabel: string;
  highYieldSummary: string;
  concise5Mark: {
    definition: string;
    keyPoints: string[];
    formulaOrSyntax: string;
    examTip: string;
  };
  detailed10Mark: {
    introduction: string;
    sections: { heading: string; points: string[] }[];
    workedExample: string;
    commonMistakes: string[];
  };
  examQuestions?: {
    twoMark: ExamQuestionItem[];
    fiveMark: ExamQuestionItem[];
    tenMark: ExamQuestionItem[];
  };
  resources?: {
    youtubeLinks: TopicYouTubeResource[];
    pdfLinks: TopicPdfResource[];
  };
  competitiveTips?: {
    track: string;
    shortcutFormula: string;
    pyqPattern: string;
  }[];
  diagram: TopicDiagram;
  program?: TopicProgram;
  isCustom?: boolean;
  multilingual: {
    en: { summary: string; keyTakeaway: string };
    te: { summary: string; keyTakeaway: string };
    hi: { summary: string; keyTakeaway: string };
  };
}

export interface StudyPlanBlock {
  id: string;
  userId: string;
  streamKey?: string;
  dayLabel: string;
  startTime: string;
  durationMins: number;
  examTrack: string;
  subjectId: string;
  subjectName: string;
  topicTitle: string;
  blockType: "study" | "revision" | "practice" | "break";
  completed: boolean;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  userId: string;
  streamKey?: string;
  language: LanguageCode;
  role: "user" | "assistant";
  content: string;
  suggestedTopicId?: string | null;
  suggestedSubjectId?: string | null;
  suggestedTopicTitle?: string | null;
  detectedDomain?: string | null;
  webSources?: { title: string; url: string }[];
  createdAt: string;
}

export interface McqQuestion {
  id: string;
  streamKey: string;
  subjectId: string;
  topicId: string;
  topicTitle: string;
  difficulty: "Easy" | "Medium" | "Hard";
  examTag: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface CodingChallenge {
  id: string;
  streamKey: string;
  subjectId: string;
  topicId: string;
  topicTitle: string;
  language: "C" | "C++" | "Java" | "Python";
  challengeType: "output-prediction" | "bug-fix" | "code-completion";
  title: string;
  prompt: string;
  codeSnippet: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  streamLabel: string;
  xp: number;
  bestAccuracy: number;
  isCurrentUser: boolean;
}

export interface SharedSnapshot {
  token: string;
  authorName: string;
  kind: "note" | "plan" | "program" | "challenge";
  title: string;
  payload: Record<string, unknown>;
  views: number;
  createdAt: string;
}
