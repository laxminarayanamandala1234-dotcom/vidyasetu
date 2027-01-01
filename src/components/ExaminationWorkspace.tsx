"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Circle, Clock3, Loader2, RotateCcw, Send, XCircle } from "lucide-react";
import { ExamInvigilator, INVIGILATOR_COPY, type InvigilatorState } from "@/components/ExamInvigilator";
import { VideoExplanationButton } from "@/components/VideoExplanationButton";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { useSafeBack } from "@/lib/useSafeBack";
import { useSelectedSpeechLanguage } from "@/lib/speech";
import type { ExaminationPaper, ExaminationResult } from "@/lib/examination-data";
import type { StudentProfile } from "@/lib/types";

type ExamMode = "official" | "practice";

interface ExamSessionDraft {
  mode: ExamMode;
  startedAt: number;
  answers: Record<string, number | null>;
  visited: number[];
  marked: number[];
  tabSwitchCount: number;
}

function readDraft(key: string): ExamSessionDraft | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || "null");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const draft = parsed as Partial<ExamSessionDraft>;
    if (
      (draft.mode !== "official" && draft.mode !== "practice") ||
      !Number.isFinite(draft.startedAt) ||
      !draft.answers || typeof draft.answers !== "object" ||
      !Array.isArray(draft.visited) ||
      !Array.isArray(draft.marked) ||
      !Number.isInteger(draft.tabSwitchCount)
    ) return null;
    return draft as ExamSessionDraft;
  } catch {
    return null;
  }
}

function examDuration(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function nextMidnightCountdown(iso: string, now: number): string {
  const remaining = Math.max(0, Math.ceil((Date.parse(iso) - now) / 1000));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function ExaminationWorkspace() {
  const safeBack = useSafeBack();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [authState, setAuthState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [paper, setPaper] = useState<ExaminationPaper | null>(null);
  const [result, setResult] = useState<ExaminationResult | null>(null);
  const [resultMode, setResultMode] = useState<ExamMode>("official");
  const [mode, setMode] = useState<ExamMode | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [visited, setVisited] = useState<number[]>([]);
  const [marked, setMarked] = useState<number[]>([]);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabWarning, setTabWarning] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState<{ id: number; text: string } | null>(null);
  const [syncPending, setSyncPending] = useState(false);
  const [syncWarning, setSyncWarning] = useState("");
  const submitInFlightRef = useRef(false);
  const timedOutSubmitRef = useRef(false);
  const lastTabWarningAtRef = useRef(0);
  const hydratedDraftRef = useRef("");
  const [language, setLanguage] = useSelectedSpeechLanguage(profile?.preferredLanguage || "en", profile?.userId || "guest");

  useBackOverlay(confirmSubmit, () => setConfirmSubmit(false));

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/examination/today", { credentials: "include", cache: "no-store" });
      const data = await response.json() as ExaminationPaper & { error?: string; syncWarning?: string | null };
      if (!response.ok || !data.id) throw new Error(data.error || "Could not load today's examination.");
      setPaper(data);
      setSyncPending(Boolean(data.syncPending));
      setSyncWarning(data.syncWarning || "");
      if (data.officialResult) {
        setResult(data.officialResult);
        setResultMode("official");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load today's examination.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/auth/session", { credentials: "include", cache: "no-store" });
        const data = await response.json() as { authenticated?: boolean; profile?: StudentProfile | null };
        if (!active) return;
        if (!response.ok) throw new Error("Your session could not be verified.");
        if (!data.authenticated || !data.profile) {
          setAuthState("signed-out");
          setLoading(false);
          return;
        }
        setProfile(data.profile);
        setAuthState("ready");
      } catch {
        if (active) {
          setAuthState("error");
          setError("Your session could not be verified. Please retry.");
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (authState === "ready" && profile) void loadToday();
  }, [authState, profile, loadToday]);

  useEffect(() => {
    if (profile?.preferredLanguage) setLanguage(profile.preferredLanguage);
  }, [profile?.preferredLanguage, setLanguage]);

  const draftKey = useMemo(
    () => profile && paper
      ? `vidyasetu:exam-session:${encodeURIComponent(profile.userId)}:${paper.id}`
      : "",
    [profile, paper]
  );

  useEffect(() => {
    if (!profile || !paper || hydratedDraftRef.current === paper.id) return;
    hydratedDraftRef.current = paper.id;
    const draft = readDraft(draftKey);
    if (!draft) return;
    if (draft.mode === "official" && paper.hasOfficialAttempt) return;
    setMode(draft.mode);
    setStartedAt(draft.startedAt);
    setAnswers(draft.answers);
    setVisited(draft.visited.filter((index) => Number.isInteger(index) && index >= 0 && index < paper.questions.length));
    setMarked(draft.marked.filter((index) => Number.isInteger(index) && index >= 0 && index < paper.questions.length));
    setTabSwitchCount(Math.max(0, Math.min(1000, draft.tabSwitchCount)));
  }, [draftKey, paper, profile]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const durationSec = (paper?.durationMinutes || 30) * 60;
  const remainingSec = startedAt === null ? durationSec : Math.max(0, Math.ceil((startedAt + durationSec * 1000 - now) / 1000));
  const elapsedSec = startedAt === null ? 0 : Math.min(durationSec, durationSec - remainingSec);
  const midnightCountdown = paper ? nextMidnightCountdown(paper.nextExamAt, now) : "00:00:00";
  const currentQuestion = paper?.questions[questionIndex] || null;
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] ?? null : null;
  const unansweredCount = paper
    ? paper.questions.filter((question) => answers[question.id] === undefined || answers[question.id] === null).length
    : 0;
  const officialActive = mode === "official" && startedAt !== null && !result;
  const lowTime = officialActive && remainingSec <= Math.ceil(durationSec * 0.2);
  const currentCopy = INVIGILATOR_COPY[language];

  useEffect(() => {
    if (!officialActive) return;
    const warn = () => {
      const timestamp = Date.now();
      if (timestamp - lastTabWarningAtRef.current < 1200) return;
      lastTabWarningAtRef.current = timestamp;
      setTabSwitchCount((count) => Math.min(1000, count + 1));
      setTabWarning(true);
      setAnnouncement((current) => ({ id: (current?.id || 0) + 1, text: currentCopy.tab_warning }));
      window.setTimeout(() => setTabWarning(false), 3000);
    };
    const onVisibilityChange = () => { if (document.visibilityState === "hidden") warn(); };
    const onBlur = () => { if (document.visibilityState !== "hidden") warn(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
    };
  }, [officialActive, currentCopy.tab_warning]);

  const saveDraft = useCallback((nextMode: ExamMode, nextStartedAt: number) => {
    if (!draftKey) return;
    const draft: ExamSessionDraft = {
      mode: nextMode,
      startedAt: nextStartedAt,
      answers,
      visited,
      marked,
      tabSwitchCount,
    };
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      setError("Your answers are active, but this browser could not save an offline draft.");
    }
  }, [answers, draftKey, marked, tabSwitchCount, visited]);

  useEffect(() => {
    if (!mode || startedAt === null || result || submitting) return;
    saveDraft(mode, startedAt);
  }, [answers, marked, mode, result, saveDraft, startedAt, submitting, tabSwitchCount, visited]);

  const submitExam = useCallback(async (timedOut = false) => {
    if (!paper || !mode || submitInFlightRef.current || result) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    setConfirmSubmit(false);
    setError("");
    try {
      const response = await fetch("/api/examination/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: paper.id,
          mode,
          answers: Object.fromEntries(paper.questions.map((question) => [question.id, answers[question.id] ?? null])),
          timeTakenSec: Math.min(durationSec, startedAt === null ? 0 : Math.floor((Date.now() - startedAt) / 1000)),
          tabSwitchCount,
        }),
      });
      const data = await response.json() as { result?: ExaminationResult; error?: string; syncPending?: boolean; syncWarning?: string | null };
      if (!response.ok || !data.result) throw new Error(data.error || "The examination could not be submitted.");
      setResult(data.result);
      setResultMode(mode);
      setSyncPending(Boolean(data.syncPending));
      setSyncWarning(data.syncWarning || "");
      if (draftKey) {
        try { localStorage.removeItem(draftKey); } catch { setError("The exam was submitted, but its local draft could not be cleared."); }
      }
      if (mode === "official") {
        setPaper((current) => current ? { ...current, hasOfficialAttempt: true, officialResult: data.result || null } : current);
        setAnnouncement((current) => ({ id: (current?.id || 0) + 1, text: currentCopy.reviewing }));
      }
      setQuestionIndex(0);
      if (timedOut) setError("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The examination could not be submitted.");
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  }, [answers, currentCopy.reviewing, draftKey, durationSec, mode, paper, result, startedAt, tabSwitchCount]);

  useEffect(() => {
    if (!officialActive || remainingSec > 0 || timedOutSubmitRef.current) return;
    timedOutSubmitRef.current = true;
    void submitExam(true);
  }, [officialActive, remainingSec, submitExam]);

  useEffect(() => {
    if (!officialActive) return;
    const wasLow = remainingSec + 1 <= Math.ceil(durationSec * 0.2);
    const isLow = remainingSec <= Math.ceil(durationSec * 0.2);
    if (!wasLow && isLow) {
      setAnnouncement((current) => ({ id: (current?.id || 0) + 1, text: currentCopy.time_low }));
    }
  }, [currentCopy.time_low, durationSec, officialActive, remainingSec]);

  const startExam = (nextMode: ExamMode) => {
    if (!paper) return;
    const existing = nextMode === "official" ? null : paper.officialResult;
    if (nextMode === "practice" && !paper.hasOfficialAttempt && !existing) return;
    const timestamp = Date.now();
    setMode(nextMode);
    setStartedAt(timestamp);
    setAnswers({});
    setVisited([0]);
    setMarked([]);
    setQuestionIndex(0);
    setTabSwitchCount(0);
    setResult(null);
    setError("");
    timedOutSubmitRef.current = false;
    saveDraft(nextMode, timestamp);
    if (nextMode === "official") {
      setAnnouncement((current) => ({ id: (current?.id || 0) + 1, text: currentCopy.watching }));
    }
  };

  const goToQuestion = (nextIndex: number) => {
    if (!paper || nextIndex < 0 || nextIndex >= paper.questions.length) return;
    setQuestionIndex(nextIndex);
    setVisited((current) => current.includes(nextIndex) ? current : [...current, nextIndex]);
  };

  const setCurrentAnswer = (optionIndex: number) => {
    if (!currentQuestion || result) return;
    setAnswers((current) => ({ ...current, [currentQuestion.id]: optionIndex }));
  };

  const clearResponse = () => {
    if (!currentQuestion) return;
    setAnswers((current) => ({ ...current, [currentQuestion.id]: null }));
  };

  const toggleReview = () => {
    setMarked((current) => current.includes(questionIndex)
      ? current.filter((item) => item !== questionIndex)
      : [...current, questionIndex]);
  };

  const invigilatorState: InvigilatorState = result
    ? result.grade === "O" || result.grade === "A+"
      ? "result_high"
      : result.passed ? "result_pass" : "result_retry"
    : confirmSubmit ? "reviewing"
      : tabWarning ? "tab_warning"
        : lowTime ? "time_low"
          : "watching";

  if (authState === "loading" || loading) {
    return <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading today's examination…</div>;
  }
  if (authState === "signed-out") {
    return <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center"><p className="font-semibold">Sign in to take today's examination.</p><Link href="/login?next=/examination" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-indigo-700">Sign in</Link></div>;
  }
  if (authState === "error") {
    return <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center"><p role="alert" className="text-sm font-semibold text-rose-800">{error}</p><button type="button" onClick={() => window.location.reload()} className="mt-3 min-h-11 rounded-lg bg-indigo-600 px-4 text-sm font-bold text-white">Retry</button></div>;
  }

  return (
    <main className="min-h-dvh min-w-0 overflow-x-hidden bg-slate-50 px-3 py-4 text-slate-900 sm:px-6 sm:py-6">
      <div className="mx-auto min-w-0 max-w-7xl">
        <header className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={safeBack} aria-label="Back to VidyaSetu" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700"><ArrowLeft className="h-4 w-4" /></button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-600">VidyaSetu</p>
              <h1 className="truncate text-xl font-extrabold sm:text-2xl">Daily Examination</h1>
            </div>
          </div>
          {paper && (
            <div className="rounded-xl border border-indigo-100 bg-white px-3 py-2 text-right">
              <p className="text-[10px] font-semibold text-slate-500">Next daily exam in</p>
              <p className="font-mono text-sm font-extrabold text-indigo-700">{midnightCountdown}</p>
            </div>
          )}
        </header>

        {error && <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}<button type="button" onClick={() => void loadToday()} className="ml-auto shrink-0 font-bold underline">Retry</button></div>}
        {syncPending && syncWarning && <p role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{syncWarning}</p>}
        {!paper ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">Today's paper is not available yet.</div>
        ) : result ? (
          <div className="grid min-w-0 gap-4 lg:grid-cols-12">
            <section className="min-w-0 space-y-4 lg:col-span-8">
              <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">{resultMode === "official" ? "Official Daily Exam Result" : "Practice Retake Result"}</p>
                    <h2 className="mt-1 text-xl font-extrabold">{result.streamLabel} · {result.examDate}</h2>
                    <p className="mt-1 text-xs text-slate-500">{resultMode === "official" ? "Counts toward your official Grade System." : "Practice only — your official grade is unchanged."}</p>
                  </div>
                  <div className={`rounded-2xl px-4 py-3 text-center ${result.passed ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
                    <div className="text-3xl font-black">{result.grade}</div>
                    <div className="text-[10px] font-bold">{result.passed ? "PASS" : "NEEDS IMPROVEMENT"}</div>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ResultMetric label="Marks Obtained" value={`${result.marksObtained} / ${result.totalMarks}`} />
                  <ResultMetric label="Percentage" value={`${result.percentage.toFixed(2)}%`} />
                  <ResultMetric label="Grade Point" value={`${result.gradePoint} / 10`} />
                  <ResultMetric label="Time Taken" value={examDuration(result.timeTakenSec)} />
                  <ResultMetric label="Correct" value={String(result.correctCount)} />
                  <ResultMetric label="Wrong" value={String(result.wrongCount)} />
                  <ResultMetric label="Unanswered" value={String(result.unansweredCount)} />
                  <ResultMetric label="Tab switches" value={String(result.tabSwitchCount)} />
                </div>
                {resultMode === "official" && result.tabSwitchCount > 0 && <p className="mt-3 text-xs text-amber-800">Tab change count recorded: {result.tabSwitchCount}. It does not automatically lock or reduce your marks.</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/profile" className="inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white">My Grade Card in Profile</Link>
                  {resultMode === "official" && <button type="button" onClick={() => startExam("practice")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 px-3 text-xs font-bold text-indigo-800"><RotateCcw className="h-3.5 w-3.5" />Practice Retake</button>}
                  {resultMode === "practice" && paper.officialResult && <button type="button" onClick={() => { setResult(paper.officialResult); setResultMode("official"); }} className="min-h-11 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700">View Official Result</button>}
                </div>
              </div>
              <section className="space-y-3" aria-label="Answer-by-answer review">
                <h3 className="text-sm font-extrabold text-slate-900">Answer-by-answer review</h3>
                {result.review.map((item, index) => (
                  <article key={item.questionId} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-bold">Q{index + 1}. {item.question}</p>
                      <span className="shrink-0 rounded-lg bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-800">{item.marks} {item.marks === 1 ? "Mark" : "Marks"}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">Your answer: {item.selectedIndex === null ? "Unanswered" : item.options[item.selectedIndex]} · {item.marksAwarded ? `+${item.marksAwarded}` : "0"} marks</p>
                    <p className="mt-1 text-xs font-semibold text-emerald-800">Correct answer: {item.options[item.correctIndex]}</p>
                    <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">{item.explanation}</p>
                    <div className="mt-2"><VideoExplanationButton userId={profile?.userId || "guest"} query={item.question} subject={item.topicTitle} scope={result.streamLabel} sourceText={`${item.question}\n${item.explanation}\nCorrect answer: ${item.options[item.correctIndex]}`} language={language} /></div>
                  </article>
                ))}
              </section>
            </section>
            <aside className="lg:col-span-4">
              <ExamInvigilator language={language} state={invigilatorState} officialExam={resultMode === "official"} />
            </aside>
          </div>
        ) : mode === null ? (
          <div className="grid min-w-0 gap-4 lg:grid-cols-12">
            <section className="min-w-0 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-indigo-700">Official Daily Exam</span>
                  <h2 className="mt-3 text-2xl font-extrabold">Today's {paper.streamLabel} paper</h2>
                  <p className="mt-1 text-sm text-slate-600">One official submission per day and stream. Results become part of your Profile Grade System.</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-right">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Total</p>
                  <p className="text-lg font-black text-indigo-700">{paper.totalMarks} Marks</p>
                </div>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <ResultMetric label="Questions" value={String(paper.questions.length)} />
                <ResultMetric label="Duration" value={`${paper.durationMinutes} minutes`} />
                <ResultMetric label="Exam Date (IST)" value={paper.examDate} />
              </div>
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <p><strong>Marks:</strong> 10 questions × 1 mark and 10 questions × 2 marks.</p>
                <p className="mt-1">Answers are graded on the server. Correct answers are not sent to your browser before submission.</p>
              </div>
              <button type="button" onClick={() => startExam("official")} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-extrabold text-white hover:bg-indigo-700">
                <Send className="h-4 w-4" />Begin Official Exam
              </button>
            </section>
            <aside className="lg:col-span-4"><ExamInvigilator language={language} state="watching" /></aside>
          </div>
        ) : (
          <div className="grid min-w-0 gap-4 lg:grid-cols-12">
            <section className="min-w-0 space-y-4 lg:col-span-8">
              <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900">{mode === "official" ? "Official Daily Exam" : "Practice / Retake"} · {paper.streamLabel}</p>
                  <p className="text-[10px] text-slate-500">{paper.examDate} · Total: {paper.totalMarks} Marks</p>
                </div>
                <div className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-mono text-sm font-black ${remainingSec <= 300 ? "bg-amber-100 text-amber-900" : "bg-indigo-50 text-indigo-800"}`}>
                  <Clock3 className="h-4 w-4" />{examDuration(remainingSec)}
                </div>
              </header>
              <div className="sm:hidden">
                <ExamInvigilator language={language} state={invigilatorState} officialExam={mode === "official"} announcement={announcement} />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold">Question {questionIndex + 1} of {paper.questions.length}</h2>
                  {currentQuestion && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-900">[{currentQuestion.marks} {currentQuestion.marks === 1 ? "Mark" : "Marks"}]</span>}
                </div>
                {currentQuestion && (
                  <>
                    <p className="break-words text-base font-bold leading-relaxed text-slate-900">{currentQuestion.question}</p>
                    <p className="mt-1 text-[10px] font-semibold text-slate-500">{currentQuestion.topicTitle} · {currentQuestion.difficulty}</p>
                    <div className="mt-4 grid min-w-0 gap-2">
                      {currentQuestion.options.map((option, optionIndex) => {
                        const picked = currentAnswer === optionIndex;
                        return (
                          <button
                            key={`${currentQuestion.id}-${optionIndex}`}
                            type="button"
                            aria-pressed={picked}
                            onClick={() => setCurrentAnswer(optionIndex)}
                            className={`min-h-12 min-w-0 break-words rounded-xl border p-3 text-left text-sm font-semibold transition ${picked ? "border-indigo-600 bg-indigo-50 text-indigo-900" : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50"}`}
                          >
                            <span className="mr-2 font-mono text-xs text-slate-500">{String.fromCharCode(65 + optionIndex)}.</span>{option}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" disabled={questionIndex === 0} onClick={() => goToQuestion(questionIndex - 1)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 disabled:opacity-40">Previous</button>
                  <button type="button" onClick={toggleReview} className={`min-h-11 rounded-lg border px-3 text-xs font-bold ${marked.includes(questionIndex) ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-300 text-slate-700"}`}>{marked.includes(questionIndex) ? "Unmark Review" : "Mark for Review"}</button>
                  <button type="button" disabled={currentAnswer === null} onClick={clearResponse} className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 disabled:opacity-40">Clear Response</button>
                  <button type="button" disabled={questionIndex >= paper.questions.length - 1} onClick={() => goToQuestion(questionIndex + 1)} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white disabled:opacity-40">Save &amp; Next</button>
                  <button type="button" onClick={() => setConfirmSubmit(true)} disabled={submitting} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-bold text-white disabled:opacity-50">
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Submit Exam
                  </button>
                </div>
              </div>
            </section>
            <aside className="min-w-0 space-y-4 lg:col-span-4">
              <div className="hidden sm:block"><ExamInvigilator language={language} state={invigilatorState} officialExam={mode === "official"} announcement={announcement} /></div>
              <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4" aria-label="Question palette">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold">Question Palette</h2>
                  <span className="text-[10px] font-semibold text-slate-500">{paper.totalMarks} total marks</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {paper.questions.map((question, index) => {
                    const answered = answers[question.id] !== undefined && answers[question.id] !== null;
                    const status = marked.includes(index)
                      ? "border-amber-300 bg-amber-100 text-amber-950"
                      : answered
                        ? "border-emerald-300 bg-emerald-100 text-emerald-950"
                        : visited.includes(index)
                          ? "border-rose-300 bg-rose-50 text-rose-900"
                          : "border-slate-200 bg-slate-50 text-slate-600";
                    return (
                      <button key={question.id} type="button" onClick={() => goToQuestion(index)} aria-current={index === questionIndex ? "step" : undefined} aria-label={`Question ${index + 1}${answered ? ", answered" : visited.includes(index) ? ", unanswered" : ", not visited"}${marked.includes(index) ? ", marked for review" : ""}`} className={`min-h-11 rounded-lg border text-xs font-extrabold ${status} ${index === questionIndex ? "ring-2 ring-indigo-500 ring-offset-1" : ""}`}>
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] font-semibold text-slate-600">
                  <PaletteLegend color="bg-emerald-100 border-emerald-300" label="Answered" />
                  <PaletteLegend color="bg-amber-100 border-amber-300" label="Marked for Review" />
                  <PaletteLegend color="bg-rose-50 border-rose-300" label="Unanswered" />
                  <PaletteLegend color="bg-slate-50 border-slate-200" label="Not Visited" />
                </div>
                <p className="mt-3 text-xs text-slate-600">Answered <strong>{paper.questions.length - unansweredCount}</strong> / {paper.questions.length}</p>
              </section>
            </aside>
          </div>
        )}
      </div>

      {confirmSubmit && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-3 sm:items-center" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmSubmit(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="exam-submit-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h2 id="exam-submit-title" className="text-lg font-extrabold text-slate-900">Submit this examination?</h2>
            <p className="mt-2 text-sm text-slate-600">You have {unansweredCount} unanswered question{unansweredCount === 1 ? "" : "s"}. Your answers will be graded on the server and cannot be changed afterward.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmSubmit(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700">Continue Exam</button>
              <button type="button" onClick={() => void submitExam()} disabled={submitting} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-50">{submitting ? "Submitting…" : "Submit Now"}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function ResultMetric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"><p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-0.5 break-words text-sm font-extrabold text-slate-900">{value}</p></div>;
}

function PaletteLegend({ color, label }: { color: string; label: string }) {
  const Icon = label === "Answered" ? CheckCircle2 : label === "Marked for Review" ? AlertTriangle : label === "Unanswered" ? XCircle : Circle;
  return <span className="inline-flex min-w-0 items-center gap-1.5"><Icon className={`h-3.5 w-3.5 shrink-0 rounded border ${color}`} /><span className="truncate">{label}</span></span>;
}
