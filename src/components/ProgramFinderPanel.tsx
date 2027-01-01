"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Lightbulb,
  Loader2,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  ALL_PRACTICE_PROGRAMS,
  getFileBadge,
  getLanguageMeta,
  getProgramFilename,
  type CodeRunResponse,
  type CodingLanguageId,
  type PracticeProgram,
} from "@/lib/coding";

export type ExplanationLanguage =
  | "english"
  | "telugu"
  | "tenglish"
  | "hindi"
  | "hinglish"
  | "tamil"
  | "kannada"
  | "malayalam";

const EXPLANATION_LANGUAGES: { id: ExplanationLanguage; label: string }[] = [
  { id: "english", label: "English" },
  { id: "tenglish", label: "Tenglish" },
  { id: "telugu", label: "తెలుగు (Telugu)" },
  { id: "hinglish", label: "Hinglish" },
  { id: "hindi", label: "हिन्दी (Hindi)" },
  { id: "tamil", label: "தமிழ் (Tamil)" },
  { id: "kannada", label: "ಕನ್ನಡ (Kannada)" },
  { id: "malayalam", label: "മലയാളം (Malayalam)" },
];

function createFallbackGame(code: string, stdout: string): ProgramGame {
  const sourceLines = Array.from(
    new Set(
      code
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !/^(\/\/|#|\/\*|\*|<!--)/.test(line) && !/^[{}()[\];,]+$/.test(line))
    )
  );
  const tokens = Array.from(
    new Set((code.match(/[A-Za-z_][A-Za-z0-9_]*|\d+/g) || []).filter((token) => token.length > 1))
  );
  const optionSet = (items: string[], correct: string, fillers: string[]) => {
    const options = Array.from(new Set([correct, ...items, ...fillers])).filter(Boolean).slice(0, 4);
    while (options.length < 4) options.push(`Choice ${options.length + 1}`);
    return { options, correct_index: options.indexOf(correct) };
  };

  const outputAnswer = stdout.trim() || "No standard output was produced.";
  const outputChoice = optionSet(
    [outputAnswer, "The program failed to compile.", "Execution timed out."],
    outputAnswer,
    ["The program printed a runtime error."]
  );
  const sourceAnswer = sourceLines[0] || code.trim().slice(0, 100) || "The source code is empty.";
  const sourceChoice = optionSet(
    sourceLines.slice(1, 4),
    sourceAnswer,
    ["This line does not appear in the source.", "No source line matches."]
  );
  const tokenAnswer = tokens[0] || sourceAnswer;
  const tokenChoice = optionSet(
    tokens.slice(1, 4),
    tokenAnswer,
    ["not_in_this_program", "missing_identifier"]
  );

  const questions: QuizQuestion[] = [
    {
      question: "What did this program produce when it ran?",
      ...outputChoice,
      explanation: stdout.trim()
        ? "This is the standard output captured from the run you just completed."
        : "The run completed without producing standard output.",
    },
    {
      question: "Which line appears in the source code you just ran?",
      ...sourceChoice,
      explanation: "This line is taken directly from the source snapshot used for that run.",
    },
    {
      question: "Which identifier or value occurs in this program?",
      ...tokenChoice,
      explanation: "This token is present in the exact source code snapshot used for the run.",
    },
  ];

  const puzzles: CodePuzzle[] = [];
  for (const line of sourceLines) {
    const lineTokens = (line.match(/[A-Za-z_][A-Za-z0-9_]*|\d+/g) || []).filter(
      (token) => token.length > 1
    );
    for (const token of lineTokens) {
      if (puzzles.some((puzzle) => puzzle.code_with_blank === line.replace(token, "_____"))) continue;
      puzzles.push({
        prompt: "Fill in the missing token from the program you just ran.",
        code_with_blank: line.replace(token, "_____"),
        answer: token,
        hint: "Look at the corresponding line in the source code.",
        explanation: "The missing token is copied from the exact source used for the run.",
      });
      if (puzzles.length === 2) break;
    }
    if (puzzles.length === 2) break;
  }
  if (puzzles.length === 0) {
    puzzles.push({
      prompt: "Type the first non-empty line of the program you just ran.",
      code_with_blank: "_____",
      answer: sourceAnswer,
      hint: "Use the first non-empty source line.",
      explanation: "This puzzle checks your recall of the source code you just ran.",
    });
  }

  return { questions, puzzles };
}

function createLocalErrorGuide(diagnostic: string, code: string, title: string): AiProgramResult {
  const lineMatch = diagnostic.match(/\bline\s+(\d+)\b|:(\d+)(?::\d+)?/i);
  const lineNumber = Number(lineMatch?.[1] || lineMatch?.[2] || 0);
  const sourceLine = lineNumber > 0 ? code.split(/\r?\n/)[lineNumber - 1]?.trim() : "";
  let fix =
    "Use the runner's diagnostic and source location to check the nearest syntax, identifier, and type requirements before rerunning.";

  if (/expected.*semicolon|missing.*semicolon|expected ';'|missing ';'/i.test(diagnostic)) {
    fix = `Add the missing semicolon at line ${lineNumber || "reported by the compiler"} and check the statement terminator.`;
  } else if (/indentation/i.test(diagnostic)) {
    fix = `Align the block at line ${lineNumber || "reported by the interpreter"} with its surrounding block and use consistent indentation.`;
  } else if (/undefined|undeclared|not defined|cannot find symbol/i.test(diagnostic)) {
    fix = `At line ${lineNumber || "reported by the runner"}, declare the identifier before use or correct its spelling and capitalization.`;
  } else if (/type mismatch|incompatible types|cannot convert/i.test(diagnostic)) {
    fix = `At line ${lineNumber || "reported by the compiler"}, make the value and target types compatible or convert the value explicitly.`;
  } else if (/syntaxerror|invalid syntax|unexpected token|parse error/i.test(diagnostic)) {
    fix = `Correct the syntax at line ${lineNumber || "reported by the runner"}; check the exact token, quotes, and matching delimiters shown in the diagnostic.`;
  }

  return {
    title,
    filename: "",
    summary: `The runner reported: ${diagnostic}`,
    code,
    sample_stdin: "",
    expected_output: "",
    time_complexity: "N/A",
    key_points: [],
    step_by_step: [
      {
        part: lineNumber ? `Line ${lineNumber}${sourceLine ? `: ${sourceLine}` : ""}` : "Reported location",
        explanation: sourceLine
          ? `The compiler/runtime points to this exact source line: ${sourceLine}`
          : "The diagnostic does not include a source line number that can be matched to the editor.",
      },
      { part: "Suggested fix", explanation: fix },
    ],
  };
}

interface AiProgramResult {
  title: string;
  filename: string;
  summary: string;
  code: string;
  sample_stdin: string;
  expected_output: string;
  step_by_step: { part: string; explanation: string }[];
  time_complexity: string;
  key_points: string[];
  quiz_questions?: QuizQuestion[];
  code_puzzles?: CodePuzzle[];
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

interface CodePuzzle {
  prompt: string;
  code_with_blank: string;
  answer: string;
  hint: string;
  explanation: string;
}

interface ProgramGame {
  questions: QuizQuestion[];
  puzzles: CodePuzzle[];
  notice?: string;
}

interface CodeRunSnapshot {
  runId: number;
  tabId: string;
  language: CodingLanguageId;
  filename: string;
  title: string;
  code: string;
  stdin: string;
}

interface ProgramFinderPanelProps {
  language: CodingLanguageId;
  activeProgramId?: string;
  activeTabId: string;
  hasCurrentRun: boolean;
  runResult: CodeRunResponse | null;
  runSnapshot: CodeRunSnapshot | null;
  onOpenProgram: (program: PracticeProgram) => void;
  onOpenGenerated: (payload: {
    filename: string;
    language: CodingLanguageId;
    code: string;
    stdin: string;
    expectedOutput: string;
  }) => void;
  onLoadSampleStdin: (stdin: string) => void;
}

export const ProgramFinderPanel = React.memo(function ProgramFinderPanel({
  language,
  activeProgramId,
  activeTabId,
  hasCurrentRun,
  runResult,
  runSnapshot,
  onOpenProgram,
  onOpenGenerated,
  onLoadSampleStdin,
}: ProgramFinderPanelProps) {
  const langMeta = useMemo(() => getLanguageMeta(language), [language]);
  const [query, setQuery] = useState("");
  const [explanationLang, setExplanationLang] = useState<ExplanationLanguage>("english");
  const [expandedHintId, setExpandedHintId] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiProgramResult | null>(null);
  const [aiMeta, setAiMeta] = useState<{ cache_hit?: boolean; codeOverride?: string; queryUsed: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const autoExplainKeyRef = useRef("");
  const errorGuideAbortRef = useRef<AbortController | null>(null);
  const gameAbortRef = useRef<AbortController | null>(null);
  const [errorGuide, setErrorGuide] = useState<{
    runId: number;
    diagnostic: string;
    loading: boolean;
    program: AiProgramResult | null;
    error: string | null;
  } | null>(null);
  const [game, setGame] = useState<ProgramGame | null>(null);
  const [gameLoading, setGameLoading] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);
  const [gameAnswers, setGameAnswers] = useState<Record<string, number | string>>({});

  const currentRun = hasCurrentRun && runSnapshot?.tabId === activeTabId ? runSnapshot : null;
  const runDiagnostic = runResult
    ? [runResult.compile_output, runResult.stderr].filter(Boolean).join("\n").trim() ||
      (runResult.status !== "success" ? runResult.status_label : "")
    : "";
  const runHasError = Boolean(runResult && (runResult.status !== "success" || runDiagnostic));
  const currentRunKey = currentRun && runResult ? String(currentRun.runId) : "";
  const gameScore = game
    ? game.questions.reduce(
        (score, question, index) =>
          score + (gameAnswers[`mcq-${index}`] === question.correct_index ? 1 : 0),
        0
      ) +
      game.puzzles.reduce(
        (score, puzzle, index) =>
          score + (gameAnswers[`puzzle-${index}`] === puzzle.answer ? 1 : 0),
        0
      )
    : 0;

  const matchingPrograms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_PRACTICE_PROGRAMS.filter((p) => {
      if (p.language !== language) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        getProgramFilename(p).toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [language, query]);

  const runId = currentRun?.runId;
  const runCode = currentRun?.code;
  const runLanguage = currentRun?.language;
  const runTitle = currentRun?.title;
  const runStdin = currentRun?.stdin;

  useEffect(() => {
    if (!activeProgramId) return;
    const program = ALL_PRACTICE_PROGRAMS.find(
      (item) => item.id === activeProgramId && item.language === language
    );
    if (!program) return;
    const key = `${language}:${explanationLang}:${program.id}`;
    if (autoExplainKeyRef.current === key) return;
    autoExplainKeyRef.current = key;
    void requestExplain({
      q: program.title,
      explLang: explanationLang,
      codeOverride: program.code,
    });
  }, [activeProgramId, explanationLang, language]);

  useEffect(() => {
    errorGuideAbortRef.current?.abort();
    if (!currentRun || !runResult || !runHasError) {
      setErrorGuide(null);
      return;
    }

    const controller = new AbortController();
    errorGuideAbortRef.current = controller;
    const diagnostic = runDiagnostic || runResult.status_label || "The run failed without diagnostic text.";
    setErrorGuide({ runId: currentRun.runId, diagnostic, loading: true, program: null, error: null });

    void (async () => {
      try {
        const response = await fetch("/api/code/explain-program", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: `Explain and fix the error in ${currentRun.title}`,
            programmingLanguage: currentRun.language,
            explanationLanguage: "english",
            codeOverride: currentRun.code,
            errorOverride: diagnostic.slice(0, 4000),
          }),
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => ({}))) as {
          message?: string;
          program?: AiProgramResult;
        };
        if (!response.ok || !data.program) {
          throw new Error(data.message || `Could not generate the error guide (HTTP ${response.status}).`);
        }
        setErrorGuide({
          runId: currentRun.runId,
          diagnostic,
          loading: false,
          program: data.program,
          error: null,
        });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setErrorGuide({
          runId: currentRun.runId,
          diagnostic,
          loading: false,
          program: createLocalErrorGuide(diagnostic, currentRun.code, currentRun.title),
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        if (errorGuideAbortRef.current === controller) errorGuideAbortRef.current = null;
      }
    })();

    return () => controller.abort();
  }, [runId, runCode, runLanguage, runTitle, runStdin, runDiagnostic, runHasError]);

  useEffect(() => {
    gameAbortRef.current?.abort();
    setGame(null);
    setGameError(null);
    setGameAnswers({});
    setGameLoading(false);
  }, [currentRunKey]);

  async function handleStartGame() {
    if (!currentRun || !runResult || runHasError) return;
    gameAbortRef.current?.abort();
    const controller = new AbortController();
    gameAbortRef.current = controller;
    setGame(null);
    setGameError(null);
    setGameAnswers({});
    setGameLoading(true);

    try {
      const response = await fetch("/api/code/explain-program", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `Create a code quiz and puzzles for ${currentRun.title}`,
          programmingLanguage: currentRun.language,
          explanationLanguage: explanationLang,
          codeOverride: currentRun.code,
          includeQuiz: true,
          runOutput: runResult.stdout,
        }),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        program?: AiProgramResult;
      };
      const questions = data.program?.quiz_questions || [];
      const puzzles = data.program?.code_puzzles || [];
      if (!response.ok) {
        throw new Error(data.message || `Could not generate the game (HTTP ${response.status}).`);
      }
      if (questions.length < 2 || puzzles.length < 2) {
        setGame({
          ...createFallbackGame(currentRun.code, runResult.stdout),
          notice: "Showing source-based questions because the AI response did not include a complete quiz.",
        });
        return;
      }
      setGame({ questions, puzzles });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      const message = err instanceof Error ? err.message : String(err);
      setGameError(message);
      setGame({
        ...createFallbackGame(currentRun.code, runResult.stdout),
        notice: "AI quiz generation was unavailable, so these questions were built from your source and run output.",
      });
    } finally {
      if (gameAbortRef.current === controller) {
        gameAbortRef.current = null;
        setGameLoading(false);
      }
    }
  }

  async function requestExplain(params: {
    q: string;
    explLang: ExplanationLanguage;
    codeOverride?: string;
  }) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    setAiMeta(null);

    try {
      const res = await fetch("/api/code/explain-program", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: params.q,
          programmingLanguage: language,
          explanationLanguage: params.explLang,
          codeOverride: params.codeOverride,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        message?: string;
        cache_hit?: boolean;
        program?: AiProgramResult;
      };

      if (!res.ok || !data.program) {
        setAiError(
          data.message ||
            (res.status === 503
              ? "Add GEMINI_API_KEY or GROQ_API_KEY to .env.local to generate programs and multi-language explanations."
              : `Could not explain program (HTTP ${res.status}).`)
        );
        return;
      }

      setAiResult(data.program);
      setAiMeta({
        cache_hit: data.cache_hit,
        codeOverride: params.codeOverride,
        queryUsed: params.q,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setAiError("Network error contacting /api/code/explain-program.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setAiLoading(false);
      }
    }
  }

  function explainSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    const matchedProgram = matchingPrograms[0];
    void requestExplain(
      matchedProgram
        ? { q: matchedProgram.title, explLang: explanationLang, codeOverride: matchedProgram.code }
        : { q: trimmed, explLang: explanationLang }
    );
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    explainSearch();
  }

  function handleLanguageChange(nextLang: ExplanationLanguage) {
    setExplanationLang(nextLang);
    if (!activeProgramId && aiResult && aiMeta) {
      // Re-explain the exact displayed code in the newly chosen human language
      void requestExplain({
        q: aiMeta.queryUsed || aiResult.title,
        explLang: nextLang,
        codeOverride: aiMeta.codeOverride || aiResult.code,
      });
    }
  }

  return (
    <div className="space-y-3">
      {/* ONLY a single clean Search Bar at the top — zero category/difficulty chips */}
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search or type any program (e.g. Fibonacci)..."
          className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pr-16 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="submit"
            disabled={!query.trim() || aiLoading}
            title="Find / Generate & Explain with AI (Enter)"
            className="inline-flex items-center justify-center rounded-md bg-indigo-600 p-1 text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            {aiLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
          </button>
        </div>
      </form>

      {/* AI Program & Step-by-Step Explanation Trigger when searching */}
      {query.trim() && (
        <button
          type="button"
          onClick={explainSearch}
          disabled={aiLoading}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
        >
          {aiLoading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating {langMeta.shortLabel} program &amp; explanation...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Generate &amp; Explain &quot;{query.trim().slice(0, 26)}&quot; in {langMeta.shortLabel}
            </>
          )}
        </button>
      )}

      {/* AI Error Banner */}
      {aiError && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
          <span>{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            className="shrink-0 text-amber-300 hover:text-white"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Inline AI Program Result Card */}
      {aiResult && (
        <div className="rounded-xl border border-indigo-500/50 bg-slate-950 p-3 shadow-lg">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {(() => {
                  const badge = getFileBadge(aiResult.filename, language);
                  return (
                    <span className={`rounded px-1 py-0.5 font-mono text-[8px] font-extrabold ${badge.bgClass} ${badge.textClass}`}>
                      {badge.label}
                    </span>
                  );
                })()}
                <span className="truncate font-mono text-[10px] text-indigo-300">{aiResult.filename}</span>
                {aiMeta?.cache_hit && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
                    <Zap className="h-2.5 w-2.5" />
                    Cached
                  </span>
                )}
              </div>
              <h3 className="mt-0.5 text-xs font-bold text-white">{aiResult.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setAiResult(null);
                setAiMeta(null);
              }}
              aria-label="Close AI result"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Explanation Human Language Switcher */}
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-300">
              <BookOpenCheck className="h-3 w-3 text-emerald-400" />
              Explain in:
            </span>
            <select
              aria-label="Choose explanation language"
              value={explanationLang}
              onChange={(e) => handleLanguageChange(e.target.value as ExplanationLanguage)}
              disabled={aiLoading}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-bold text-white focus:border-indigo-500 focus:outline-none"
            >
              {EXPLANATION_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-2 space-y-2">
            <section className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-2">
              <h4 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                1) Algorithm
              </h4>
              {aiResult.step_by_step.length ? (
                <ol className="space-y-1.5">
                  {aiResult.step_by_step.map((step, i) => (
                    <li key={i} className="rounded-md bg-slate-900/80 p-1.5">
                      <div className="font-mono text-[9px] font-bold text-amber-300">
                        {i + 1}. {step.part}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-200">{step.explanation}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[11px] text-slate-300">Algorithm steps are not available for this program.</p>
              )}
            </section>
            <section className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-2">
              <h4 className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                2) Code Explanation
              </h4>
              <p className="text-[11px] leading-relaxed text-slate-200">
                {aiResult.summary || "This explanation describes the program shown below."}
              </p>
              {aiResult.key_points.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                  {aiResult.key_points.map((point, i) => <li key={i}>{point}</li>)}
                </ul>
              )}
            </section>
          </div>

          {/* Code Preview */}
          <div className="mb-2 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-2 py-1">
              <span className="font-mono text-[9px] font-bold text-slate-400">{aiResult.filename}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(aiResult.code);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1400);
                  }}
                  className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:bg-slate-700"
                >
                  {copied ? <Check className="h-2.5 w-2.5 text-emerald-400" /> : <Copy className="h-2.5 w-2.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <pre className="max-h-52 overflow-auto p-2 font-mono text-[10px] leading-relaxed text-emerald-200">
              <code>{aiResult.code}</code>
            </pre>
          </div>

          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onOpenGenerated({
                  filename: aiResult.filename,
                  language,
                  code: aiResult.code,
                  stdin: aiResult.sample_stdin,
                  expectedOutput: aiResult.expected_output,
                })
              }
              className="rounded-md bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-500"
            >
              Open in Editor Tab
            </button>
            {aiResult.sample_stdin && (
              <button
                type="button"
                onClick={() => onLoadSampleStdin(aiResult.sample_stdin)}
                className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
              >
                Sample Input
              </button>
            )}
            {aiResult.time_complexity && aiResult.time_complexity !== "N/A" && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                Time: {aiResult.time_complexity}
              </span>
            )}
          </div>

        </div>
      )}

      {aiLoading && !aiResult && (
        <div className="flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-2.5 text-[11px] text-indigo-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Preparing the Algorithm and Code Explanation cards...
        </div>
      )}

      {currentRun && runResult && runHasError && errorGuide?.runId === currentRun.runId && (
        <section className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-rose-300">
            3) Error Fix Guide
          </h3>
          <p className="mb-1 text-[10px] font-semibold text-rose-200">Runner diagnostic</p>
          <pre className="mb-2 max-h-28 overflow-auto whitespace-pre-wrap rounded-md bg-slate-950/80 p-2 font-mono text-[10px] text-rose-100">
            {errorGuide.diagnostic}
          </pre>
          {errorGuide.loading ? (
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Finding the cause and exact line fix...
            </div>
          ) : errorGuide.program ? (
            <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-200">
              {errorGuide.error && (
                <p className="text-[10px] text-amber-200">
                  AI fix details are unavailable; showing a runner-based guide: {errorGuide.error}
                </p>
              )}
              <p>{errorGuide.program.summary}</p>
              {errorGuide.program.step_by_step.map((step, index) => (
                <div key={index} className="rounded-md border border-rose-500/15 bg-slate-950/60 p-2">
                  <div className="font-mono text-[9px] font-bold text-amber-300">{step.part}</div>
                  <p>{step.explanation}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-amber-200">
              Could not generate the exact fix guide: {errorGuide.error || "No explanation was returned."}
            </p>
          )}
        </section>
      )}

      {currentRun && runResult?.status === "success" && !runDiagnostic && (
        <section className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Program Quiz &amp; Puzzles
          </h3>
          <p className="mb-2 text-[11px] leading-relaxed text-slate-200">
            Do you want to solve the puzzles of our code and want to play a game on your code to check how much you have understood your program?
          </p>
          {!game && (
            <button
              type="button"
              onClick={() => void handleStartGame()}
              disabled={gameLoading}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {gameLoading && <Loader2 className="h-3 w-3 animate-spin" />}
              {gameLoading ? "Creating your game..." : "Start Game / Solve Puzzles"}
            </button>
          )}
          {gameError && <p className="mt-2 text-[10px] text-amber-200">{gameError}</p>}
          {game?.notice && <p className="mt-2 text-[10px] text-amber-200">{game.notice}</p>}
          {game && (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between text-[10px] font-bold text-emerald-200">
                <span>Score: {gameScore} / {game.questions.length + game.puzzles.length}</span>
                <button
                  type="button"
                  onClick={() => void handleStartGame()}
                  disabled={gameLoading}
                  className="rounded border border-emerald-500/30 px-2 py-1 hover:bg-emerald-500/10 disabled:opacity-50"
                >
                  Play Again
                </button>
              </div>
              {game.questions.map((question, questionIndex) => {
                const key = `mcq-${questionIndex}`;
                const selected = gameAnswers[key];
                return (
                  <div key={key} className="rounded-lg border border-slate-700 bg-slate-950/80 p-2">
                    <p className="mb-1.5 text-[11px] font-semibold text-white">
                      {questionIndex + 1}. {question.question}
                    </p>
                    <div className="space-y-1">
                      {question.options.map((option, optionIndex) => {
                        const isSelected = selected === optionIndex;
                        const isCorrect = optionIndex === question.correct_index;
                        return (
                          <button
                            key={`${key}-${optionIndex}`}
                            type="button"
                            onClick={() => setGameAnswers((previous) => ({ ...previous, [key]: optionIndex }))}
                            className={`w-full rounded-md border px-2 py-1 text-left text-[10px] ${
                              isSelected
                                ? isCorrect
                                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-100"
                                  : "border-rose-500 bg-rose-500/15 text-rose-100"
                                : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    {typeof selected === "number" && (
                      <p className={`mt-1.5 text-[10px] ${selected === question.correct_index ? "text-emerald-300" : "text-rose-300"}`}>
                        {selected === question.correct_index ? "Correct! " : "Not quite. "}
                        {question.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
              {game.puzzles.map((puzzle, puzzleIndex) => {
                const key = `puzzle-${puzzleIndex}`;
                const answer = typeof gameAnswers[key] === "string" ? gameAnswers[key] as string : "";
                const isCorrect = answer.trim() === puzzle.answer.trim();
                return (
                  <div key={key} className="rounded-lg border border-violet-500/25 bg-violet-950/20 p-2">
                    <p className="mb-1.5 text-[11px] font-semibold text-white">
                      Puzzle {puzzleIndex + 1}: {puzzle.prompt}
                    </p>
                    <pre className="mb-1.5 overflow-x-auto rounded-md bg-slate-950 p-2 font-mono text-[10px] text-violet-100">
                      {puzzle.code_with_blank}
                    </pre>
                    <input
                      value={answer}
                      onChange={(event) => setGameAnswers((previous) => ({ ...previous, [key]: event.target.value }))}
                      aria-label={`Answer for code puzzle ${puzzleIndex + 1}`}
                      placeholder="Type the missing code token..."
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <p className={`mt-1.5 text-[10px] ${isCorrect ? "text-emerald-300" : answer ? "text-rose-300" : "text-slate-400"}`}>
                      {isCorrect ? `Correct! ${puzzle.explanation}` : answer ? "Not quite—check the missing token." : `Hint: ${puzzle.hint}`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Ready-Made Programs List */}
      {matchingPrograms.length === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-center text-[11px] text-slate-400">
          No built-in {langMeta.shortLabel} file matched. Click <strong>Generate &amp; Explain</strong> above to create it with AI!
        </p>
      ) : (
        matchingPrograms.map((p) => {
          const fname = getProgramFilename(p);
          const badge = getFileBadge(fname, p.language);
          const isSelected = activeProgramId === p.id;
          const hintOpen = expandedHintId === p.id;
          return (
            <div
              key={p.id}
              className={`rounded-xl border p-2.5 transition ${
                isSelected
                  ? "border-indigo-500/70 bg-indigo-500/10"
                  : "border-slate-800 bg-slate-950/85 hover:border-slate-700"
              }`}
            >
              <div className="mb-1 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-flex shrink-0 items-center rounded px-1 py-0.5 font-mono text-[8px] font-extrabold ${badge.bgClass} ${badge.textClass}`}>
                      {badge.label}
                    </span>
                    <span className="truncate font-mono text-[10px] text-slate-400">{fname}</span>
                  </div>
                  <h3 className="mt-0.5 text-xs font-bold text-white">{p.title}</h3>
                </div>
              </div>
              <p className="mb-2 text-[11px] leading-relaxed text-slate-400">{p.description}</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenProgram(p)}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-500"
                >
                  Open in Tab
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void requestExplain({
                      q: p.title,
                      explLang: explanationLang,
                      codeOverride: p.code,
                    })
                  }
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-200 hover:bg-violet-500/25 disabled:opacity-50"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  Explain
                </button>
                {p.sampleStdin && (
                  <button
                    type="button"
                    onClick={() => onLoadSampleStdin(p.sampleStdin || "")}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    Sample Input
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExpandedHintId(hintOpen ? null : p.id)}
                  className="inline-flex items-center gap-0.5 rounded-md border border-slate-800 px-2 py-1 text-[10px] text-amber-300 hover:bg-slate-800"
                >
                  <Lightbulb className="h-3 w-3" />
                  Hint
                  {hintOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>
              </div>
              {hintOpen && (
                <div className="mt-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                  {p.hint}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
});
