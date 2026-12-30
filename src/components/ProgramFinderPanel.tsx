"use client";

import React, { useMemo, useRef, useState } from "react";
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
}

interface ProgramFinderPanelProps {
  language: CodingLanguageId;
  activeProgramId?: string;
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

export function ProgramFinderPanel({
  language,
  activeProgramId,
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
      if (abortRef.current === controller) abortRef.current = null;
      setAiLoading(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    void requestExplain({ q: trimmed, explLang: explanationLang });
  }

  function handleLanguageChange(nextLang: ExplanationLanguage) {
    setExplanationLang(nextLang);
    if (aiResult && aiMeta) {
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
          onClick={() => void requestExplain({ q: query.trim(), explLang: explanationLang })}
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

          {aiResult.summary && (
            <p className="mb-2 text-[11px] leading-relaxed text-slate-300">{aiResult.summary}</p>
          )}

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

          {/* Step-by-Step Explanation */}
          {aiResult.step_by_step.length > 0 && (
            <div className="mb-2 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                Step-by-Step Explanation
              </div>
              {aiResult.step_by_step.map((step, i) => (
                <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/90 p-2">
                  <div className="font-mono text-[9px] font-bold text-amber-300">{step.part}</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-200">{step.explanation}</p>
                </div>
              ))}
            </div>
          )}

          {/* Key Takeaways */}
          {aiResult.key_points.length > 0 && (
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Key Points
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                {aiResult.key_points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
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
}
