export type CodingLanguageId =
  | "html"
  | "javascript"
  | "xml"
  | "json"
  | "c"
  | "cpp"
  | "python"
  | "java"
  | "sql"
  | "typescript"
  | "php"
  | "bash"
  | "csharp"
  | "go"
  | "kotlin"
  | "r";

export type ExecutionMode = "browser" | "server";

export type ProgramCategory =
  | "Lab Basics"
  | "DSA & Algorithms"
  | "OOP"
  | "DBMS / SQL"
  | "OS & Shell"
  | "Web & API"
  | "Stats / ML"
  | "Placement Prep";

export type ProgramDifficulty = "Easy" | "Medium";

export interface CodingLesson {
  id: string;
  title: string;
  summary: string;
  points: string[];
  snippet: string;
}

export interface PracticeProgram {
  id: string;
  language: CodingLanguageId;
  title: string;
  category: ProgramCategory;
  difficulty: ProgramDifficulty;
  description: string;
  code: string;
  sampleStdin?: string;
  expectedOutput?: string;
  hint: string;
  // For multi-tab HTML/CSS/JS playground
  css?: string;
  js?: string;
}

export interface CodingLanguageMeta {
  id: CodingLanguageId;
  label: string;
  shortLabel: string;
  extension: string;
  filename: string;
  monacoId: string;
  mode: ExecutionMode;
  badge: string;
  description: string;
  stdinPlaceholder: string;
  defaultStdin: string;
  starterCode: string;
  starterCss?: string;
  starterJs?: string;
  lessons: CodingLesson[];
  pistonName?: string;
  judge0MatchHints?: string[];
  judge0EnvOverride?: string;
}

export interface CodeRunResponse {
  status: "success" | "compile_error" | "runtime_error" | "timeout";
  stdout: string;
  stderr: string;
  compile_output: string;
  exit_code: number | null;
  execution_time_ms: number | null;
  memory_kb: number | null;
  status_label: string;
  runner?: string;
  total_ms?: number | null;
  compile_ms?: number | null;
  cache_hit?: boolean;
}

export interface OpenEditorTab {
  id: string;
  filename: string;
  language: CodingLanguageId;
  code: string;
  savedCode: string;
  css?: string;
  savedCss?: string;
  js?: string;
  savedJs?: string;
  stdin?: string;
  programId?: string;
  expectedOutput?: string;
  dirty: boolean;
}

export interface SavedSnippet {
  id: string;
  language: CodingLanguageId;
  title: string;
  filename?: string;
  code: string;
  css?: string;
  js?: string;
  stdin?: string;
  savedAt: string;
}

export const ALL_CATEGORIES: ProgramCategory[] = [
  "Lab Basics",
  "DSA & Algorithms",
  "OOP",
  "DBMS / SQL",
  "OS & Shell",
  "Web & API",
  "Stats / ML",
  "Placement Prep",
];

export const SERVER_LANGUAGE_ALLOWLIST = new Set<string>([
  "c",
  "cpp",
  "python",
  "java",
  "javascript",
  "sql",
  "typescript",
  "php",
  "bash",
  "csharp",
  "go",
  "kotlin",
  "r",
]);
