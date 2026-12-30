import type { CodingLanguageId, PracticeProgram } from "./types";

export interface FileBadgeStyle {
  label: string;
  bgClass: string;
  textClass: string;
}

export const LANGUAGE_EXTENSIONS: Record<CodingLanguageId, string> = {
  html: ".html",
  javascript: ".js",
  xml: ".xml",
  json: ".json",
  c: ".c",
  cpp: ".cpp",
  python: ".py",
  java: ".java",
  sql: ".sql",
  typescript: ".ts",
  php: ".php",
  bash: ".sh",
  csharp: ".cs",
  go: ".go",
  kotlin: ".kt",
  r: ".r",
};

export const EXTENSION_BADGE_MAP: Record<string, FileBadgeStyle> = {
  ".c": { label: "C", bgClass: "bg-sky-500/20", textClass: "text-sky-300" },
  ".cpp": { label: "C++", bgClass: "bg-blue-500/20", textClass: "text-blue-300" },
  ".cc": { label: "C++", bgClass: "bg-blue-500/20", textClass: "text-blue-300" },
  ".py": { label: "PY", bgClass: "bg-amber-500/20", textClass: "text-amber-300" },
  ".java": { label: "JAVA", bgClass: "bg-orange-500/20", textClass: "text-orange-300" },
  ".js": { label: "JS", bgClass: "bg-yellow-500/20", textClass: "text-yellow-300" },
  ".mjs": { label: "JS", bgClass: "bg-yellow-500/20", textClass: "text-yellow-300" },
  ".html": { label: "HTML", bgClass: "bg-rose-500/20", textClass: "text-rose-300" },
  ".htm": { label: "HTML", bgClass: "bg-rose-500/20", textClass: "text-rose-300" },
  ".css": { label: "CSS", bgClass: "bg-cyan-500/20", textClass: "text-cyan-300" },
  ".xml": { label: "XML", bgClass: "bg-indigo-500/20", textClass: "text-indigo-300" },
  ".json": { label: "JSON", bgClass: "bg-emerald-500/20", textClass: "text-emerald-300" },
  ".sql": { label: "SQL", bgClass: "bg-teal-500/20", textClass: "text-teal-300" },
  ".ts": { label: "TS", bgClass: "bg-blue-600/25", textClass: "text-sky-200" },
  ".php": { label: "PHP", bgClass: "bg-violet-500/20", textClass: "text-violet-300" },
  ".sh": { label: "SH", bgClass: "bg-lime-500/20", textClass: "text-lime-300" },
  ".cs": { label: "CS", bgClass: "bg-purple-500/20", textClass: "text-purple-300" },
  ".go": { label: "GO", bgClass: "bg-cyan-500/20", textClass: "text-cyan-200" },
  ".kt": { label: "KT", bgClass: "bg-fuchsia-500/20", textClass: "text-fuchsia-300" },
  ".r": { label: "R", bgClass: "bg-indigo-500/20", textClass: "text-indigo-200" },
};

export const ALLOWED_UPLOAD_EXTENSIONS = new Set<string>(Object.keys(EXTENSION_BADGE_MAP));
export const MAX_UPLOAD_BYTES = 256 * 1024; // 256 KB

const EXT_TO_LANG: Record<string, CodingLanguageId> = {
  ".html": "html",
  ".htm": "html",
  ".css": "html",
  ".js": "javascript",
  ".mjs": "javascript",
  ".xml": "xml",
  ".json": "json",
  ".c": "c",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".py": "python",
  ".java": "java",
  ".sql": "sql",
  ".ts": "typescript",
  ".php": "php",
  ".sh": "bash",
  ".cs": "csharp",
  ".go": "go",
  ".kt": "kotlin",
  ".r": "r",
};

export function getExtensionFromFilename(filename: string): string {
  const idx = filename.lastIndexOf(".");
  if (idx === -1) return "";
  return filename.slice(idx).toLowerCase();
}

export function getFileBadge(filename: string, fallbackLang?: CodingLanguageId): FileBadgeStyle {
  const ext = getExtensionFromFilename(filename) || (fallbackLang ? LANGUAGE_EXTENSIONS[fallbackLang] : "");
  return (
    EXTENSION_BADGE_MAP[ext] || {
      label: ext ? ext.slice(1).toUpperCase().slice(0, 4) : "FILE",
      bgClass: "bg-slate-700",
      textClass: "text-slate-200",
    }
  );
}

export function detectLanguageFromFilename(filename: string): CodingLanguageId | null {
  const ext = getExtensionFromFilename(filename);
  return EXT_TO_LANG[ext] || null;
}

export function ensureExtension(rawName: string, lang: CodingLanguageId): string {
  const trimmed = rawName.trim().replace(/[\\/:*?"<>|]+/g, "_");
  const expectedExt = LANGUAGE_EXTENSIONS[lang];
  if (!trimmed) {
    return lang === "java" ? "Main.java" : `untitled${expectedExt}`;
  }
  const currentExt = getExtensionFromFilename(trimmed);
  if (currentExt === expectedExt) return trimmed;
  if (currentExt && EXT_TO_LANG[currentExt] === lang) return trimmed;
  // Append expected language extension if missing or mismatched
  return `${trimmed}${expectedExt}`;
}

export function getProgramFilename(program: Pick<PracticeProgram, "language" | "title" | "code">): string {
  const ext = LANGUAGE_EXTENSIONS[program.language];
  if (program.language === "java") {
    const pubMatch = program.code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (pubMatch) return `${pubMatch[1]}.java`;
    return "Main.java";
  }
  if (program.language === "html") return "index.html";

  const slug = program.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);

  return `${slug || "program"}${ext}`;
}

export function checkJavaClassMismatch(filename: string, code: string): string | null {
  if (!filename.toLowerCase().endsWith(".java")) return null;
  const match = code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
  if (!match) return null;
  const className = match[1];
  const baseName = filename.replace(/\.java$/i, "");
  if (className !== baseName) {
    return `Java warning: public class "${className}" does not match filename "${filename}". Rename the file to "${className}.java" or update the class name before compiling.`;
  }
  return null;
}

// ================= Built-in Language Support Packs & Settings =================

export type LanguagePackId =
  | "ccpp"
  | "python"
  | "java"
  | "web"
  | "data"
  | "shellCloud";

export interface BuiltInLanguagePack {
  id: LanguagePackId;
  name: string;
  publisher: string;
  version: string;
  description: string;
  languages: CodingLanguageId[];
  features: string[];
}

export const BUILT_IN_LANGUAGE_PACKS: BuiltInLanguagePack[] = [
  {
    id: "ccpp",
    name: "C / C++ Essentials",
    publisher: "VidyaSetu Built-in",
    version: "1.4.0",
    description: "Boilerplate snippets (#include, struct, STL vector, fast I/O) and GCC/G++ error squiggles.",
    languages: ["c", "cpp"],
    features: ["Snippets", "Error Markers", "Bracket Colorization"],
  },
  {
    id: "python",
    name: "Python Snippets Pack",
    publisher: "VidyaSetu Built-in",
    version: "1.3.0",
    description: "Function, class, comprehension, and main-guard snippets plus traceback line markers.",
    languages: ["python"],
    features: ["Snippets", "Traceback Markers", "4-Space Indent"],
  },
  {
    id: "java",
    name: "Java Core Helpers",
    publisher: "VidyaSetu Built-in",
    version: "1.2.0",
    description: "psvm, sout, Scanner, and class templates with javac line markers and filename check.",
    languages: ["java"],
    features: ["Snippets", "javac Markers", "Public Class Check"],
  },
  {
    id: "web",
    name: "Web HTML / CSS / JS / TS Kit",
    publisher: "VidyaSetu Built-in",
    version: "2.0.0",
    description: "HTML5 boilerplate, Flexbox card, arrow function, fetch async/await, and TS interface snippets.",
    languages: ["html", "javascript", "typescript"],
    features: ["Snippets", "Auto-Closing Tags", "Live Console Bridge"],
  },
  {
    id: "data",
    name: "SQL / XML / JSON Tools",
    publisher: "VidyaSetu Built-in",
    version: "1.5.0",
    description: "SELECT/JOIN/GROUP BY templates plus native XML DOMParser and JSON syntax validation markers.",
    languages: ["sql", "xml", "json"],
    features: ["Snippets", "Pretty-Print / Minify", "Tree Diagnostics"],
  },
  {
    id: "shellCloud",
    name: "Shell, PHP, C#, Go, Kotlin & R Pack",
    publisher: "VidyaSetu Built-in",
    version: "1.1.0",
    description: "Shebang/case/loop snippets, Go goroutines, Kotlin data classes, C# LINQ, PHP & R lm() helpers.",
    languages: ["bash", "php", "csharp", "go", "kotlin", "r"],
    features: ["Snippets", "Syntax Highlighting", "Error Markers"],
  },
];

export interface CodingEditorSettings {
  bracketColorization: boolean;
  autoClosingBrackets: boolean;
  formatOnSave: boolean;
  inlineDiagnostics: boolean;
  wordWrap: boolean;
  minimap: boolean;
  consoleWordWrap: boolean;
  autoSave: boolean;
  autoRunHtml: boolean;
  tabSize: 2 | 4;
  theme: "vs-dark" | "light";
  enabledPacks: Record<LanguagePackId, boolean>;
}

export const DEFAULT_EDITOR_SETTINGS: CodingEditorSettings = {
  bracketColorization: true,
  autoClosingBrackets: true,
  formatOnSave: false,
  inlineDiagnostics: true,
  wordWrap: true,
  minimap: false,
  consoleWordWrap: true,
  autoSave: true,
  autoRunHtml: false,
  tabSize: 2,
  theme: "vs-dark",
  enabledPacks: {
    ccpp: true,
    python: true,
    java: true,
    web: true,
    data: true,
    shellCloud: true,
  },
};
