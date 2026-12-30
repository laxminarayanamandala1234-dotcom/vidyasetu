"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Code2, Flame, HelpCircle, RotateCcw, Timer, Trophy, XCircle } from "lucide-react";
import type {
  CodingChallenge,
  LeaderboardEntry,
  McqQuestion,
  StudentProfile,
  SyllabusMode,
  SyllabusSubject,
} from "@/lib/types";
import { formatChallengeForWhatsApp } from "@/lib/whatsapp";
import { WhatsAppShareButton } from "./WhatsAppShareButton";

interface GameArenaProps {
  profile: StudentProfile;
  syllabusMode?: SyllabusMode;
  activeSubject: SyllabusSubject | null;
  activeTopicId: string;
  onScoreRecorded: () => Promise<void>;
}

export function GameArena({
  profile,
  syllabusMode = "academic",
  activeSubject,
  activeTopicId,
  onScoreRecorded,
}: GameArenaProps) {
  const [mode, setMode] = useState<"mcq" | "coding">("mcq");
  const [scopeFilter, setScopeFilter] = useState<"topic" | "subject" | "stream">("subject");
  const [sessionLength, setSessionLength] = useState<5 | 10 | 15>(15);
  const [roundSeed, setRoundSeed] = useState(1);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [mcqs, setMcqs] = useState<McqQuestion[]>([]);
  const [codingList, setCodingList] = useState<CodingChallenge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [missedTopics, setMissedTopics] = useState<
    { subjectId: string; subjectName: string; topicId: string; topicTitle: string }[]
  >([]);
  const [finished, setFinished] = useState(false);
  const [lastXp, setLastXp] = useState<number | null>(null);

  async function loadArenaData(nextSeed = roundSeed) {
    setLoadingQuestions(true);
    try {
      const params = new URLSearchParams({
        mode: syllabusMode,
        count: String(sessionLength),
        seed: String(nextSeed),
      });
      if (scopeFilter === "topic" && activeTopicId) params.set("topicId", activeTopicId);
      if ((scopeFilter === "topic" || scopeFilter === "subject") && activeSubject?.id) {
        params.set("subjectId", activeSubject.id);
      }

      const res = await fetch(`/api/games?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        mcqs: McqQuestion[];
        codingChallenges: CodingChallenge[];
        leaderboard: LeaderboardEntry[];
      };
      setMcqs(data.mcqs || []);
      setCodingList(data.codingChallenges || []);
      setLeaderboard(data.leaderboard || []);
      resetRound();
    } finally {
      setLoadingQuestions(false);
    }
  }

  useEffect(() => {
    loadArenaData(roundSeed);
  }, [scopeFilter, sessionLength, syllabusMode, activeSubject?.id, activeTopicId, roundSeed]);

  const activeItems = mode === "mcq" ? mcqs : codingList;
  const currentItem = activeItems[index];

  useEffect(() => {
    if (finished || selectedOption !== null || !currentItem) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [finished, selectedOption, currentItem]);

  function resetRound() {
    setIndex(0);
    setSelectedOption(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setTimeLeft(30);
    setMissedTopics([]);
    setFinished(false);
    setLastXp(null);
  }

  function handleAnswer(optIndex: number) {
    if (selectedOption !== null || !currentItem) return;
    setSelectedOption(optIndex);

    const isCorrect = optIndex === currentItem.correctIndex;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setScore((s) => s + 1);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
    } else {
      setStreak(0);
      setMissedTopics((prev) => [
        ...prev,
        {
          subjectId: currentItem.subjectId,
          subjectName: activeSubject?.name || currentItem.subjectId,
          topicId: currentItem.topicId,
          topicTitle: currentItem.topicTitle,
        },
      ]);
    }
  }

  async function handleNextOrFinish() {
    if (index + 1 < activeItems.length) {
      setIndex((i) => i + 1);
      setSelectedOption(null);
      setTimeLeft(30);
      return;
    }

    setFinished(true);
    const total = Math.max(1, activeItems.length);
    const res = await fetch("/api/games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        subjectId: activeSubject?.id || currentItem?.subjectId || "general",
        subjectName: activeSubject?.name || "Selected Subject",
        topicId: activeTopicId || currentItem?.topicId || "general",
        topicTitle: currentItem?.topicTitle || "Practice Drill",
        score,
        total,
        streakBest: bestStreak,
        syllabusMode,
        missedTopics,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { xpEarned?: number };
      setLastXp(data.xpEarned ?? 0);
      await onScoreRecorded();
      // Refresh leaderboard
      const refreshed = await fetch("/api/games");
      if (refreshed.ok) {
        const d = (await refreshed.json()) as { leaderboard: LeaderboardEntry[] };
        setLeaderboard(d.leaderboard || []);
      }
    }
  }

  const accuracy = activeItems.length > 0 ? Math.round((score / activeItems.length) * 100) : 0;

  const activeScopeLabel =
    syllabusMode === "competitive"
      ? `Competitive (${
          profile.competitiveTrack === "none" ? "All Tracks" : profile.competitiveTrack.toUpperCase()
        })`
      : profile.stream === "school"
      ? `${profile.schoolBoard || "TS"} SCERT • Class ${profile.schoolClass}th`
      : profile.stream === "inter"
      ? `${profile.interBoard} • Inter Y${profile.interYear} ${profile.interGroup}`
      : `${profile.engRegulation} • Y${profile.engYear} S${profile.engSemester}`;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Interactive Game Arena */}
      <div className="space-y-4 lg:col-span-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="text-xs font-semibold text-slate-600">
              Scoped Arena:{" "}
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700 ring-1 ring-indigo-200">
                {activeScopeLabel}
              </span>
              {scopeFilter !== "stream" && activeSubject && (
                <span className="ml-1.5 font-bold text-slate-800">• {activeSubject.name}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-500">Questions:</span>
              {([5, 10, 15] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setSessionLength(len)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    sessionLength === len
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {len} Qs
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("mcq");
                  resetRound();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  mode === "mcq" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" /> Timed MCQ Arena ({mcqs.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("coding");
                  resetRound();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  mode === "coding" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" /> Coding Challenge ({codingList.length})
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-500">Filter:</span>
              {(["topic", "subject", "stream"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setScopeFilter(f)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize ${
                    scopeFilter === f
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loadingQuestions ? (
            <div className="mt-6 rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Generating {sessionLength} strictly scoped practice questions...
            </div>
          ) : !currentItem ? (
            <div className="mt-6 space-y-3 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              <p>
                {mode === "coding"
                  ? "No coding challenges apply to this non-programming topic/subject. Switch to Timed MCQ Arena or widen Filter to Stream."
                  : "No challenges found for this filter — switch Filter to Subject or Stream above."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {mode === "coding" && (
                  <button
                    type="button"
                    onClick={() => setMode("mcq")}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Switch to Timed MCQ Arena ({mcqs.length} Qs)
                  </button>
                )}
                {scopeFilter !== "stream" && (
                  <button
                    type="button"
                    onClick={() => setScopeFilter("stream")}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Try Stream Filter
                  </button>
                )}
              </div>
            </div>
          ) : finished ? (
            <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-6 text-center">
              <Award className="mx-auto h-10 w-10 text-amber-500" />
              <h3 className="mt-2 text-xl font-extrabold text-slate-900">
                Round Complete! {score}/{activeItems.length} ({accuracy}%)
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Best Streak: <strong>{bestStreak}</strong> • XP Earned:{" "}
                <strong className="text-indigo-700">+{lastXp ?? score * 20} XP</strong>
                {missedTopics.length > 0 && (
                  <span> • {missedTopics.length} missed topic(s) auto-flagged for revision!</span>
                )}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <WhatsAppShareButton
                  label="Challenge a Friend on WhatsApp"
                  kind="challenge"
                  title={`${profile.fullName}'s VidyaSetu Challenge`}
                  payload={{
                    studentName: profile.fullName,
                    subjectName: activeSubject?.name || "Selected Subject",
                    topicTitle: currentItem.topicTitle,
                    score,
                    total: activeItems.length,
                    accuracy,
                    mode,
                  }}
                  buildMessage={(url) =>
                    formatChallengeForWhatsApp({
                      studentName: profile.fullName,
                      subjectName: activeSubject?.name || "Selected Subject",
                      topicTitle: currentItem.topicTitle,
                      score,
                      total: activeItems.length,
                      accuracy,
                      mode,
                      shareUrl: url,
                    })
                  }
                />

                <button
                  type="button"
                  onClick={() => setRoundSeed((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Play Again (New {sessionLength}-Q Set)
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {/* Status bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
                    Q {index + 1} / {activeItems.length}
                  </span>
                  <span className="font-semibold text-slate-600">{currentItem.topicTitle}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Flame className="h-4 w-4" /> Streak: {streak}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-bold ${
                      timeLeft <= 8 ? "text-rose-600" : "text-slate-700"
                    }`}
                  >
                    <Timer className="h-4 w-4" /> {timeLeft}s
                  </span>
                </div>
              </div>

              {/* Question / Coding Prompt */}
              {mode === "mcq" ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-1 text-[11px] font-bold uppercase text-indigo-600">
                    {(currentItem as McqQuestion).examTag} • {(currentItem as McqQuestion).difficulty}
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {(currentItem as McqQuestion).question}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {(currentItem as CodingChallenge).title}
                    </span>
                    <span className="rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      {(currentItem as CodingChallenge).language} •{" "}
                      {(currentItem as CodingChallenge).challengeType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{(currentItem as CodingChallenge).prompt}</p>
                  <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3.5 text-xs text-emerald-300">
                    <code>{(currentItem as CodingChallenge).codeSnippet}</code>
                  </pre>
                </div>
              )}

              {/* Options */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentItem.options.map((opt, optIdx) => {
                  const isPicked = selectedOption === optIdx;
                  const isCorrect = optIdx === currentItem.correctIndex;
                  let cls = "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40";
                  if (selectedOption !== null) {
                    if (isCorrect) cls = "border-emerald-500 bg-emerald-50 text-emerald-950";
                    else if (isPicked) cls = "border-rose-400 bg-rose-50 text-rose-900";
                    else cls = "border-slate-200 bg-slate-50 text-slate-500";
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleAnswer(optIdx)}
                      className={`flex items-center justify-between gap-2 rounded-xl border-2 p-3 text-left text-xs font-semibold transition sm:text-sm ${cls}`}
                    >
                      <span>
                        <span className="mr-2 font-mono font-bold text-slate-500">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </span>
                      {selectedOption !== null && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                      {selectedOption !== null && isPicked && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-xs text-slate-800">
                  <div className="font-bold text-indigo-900">Instant Explanation:</div>
                  <p className="mt-1">{currentItem.explanation}</p>
                  <button
                    type="button"
                    onClick={handleNextOrFinish}
                    className="mt-3 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    {index + 1 < activeItems.length ? "Next Question →" : "Finish & Save Score"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Multi-User Leaderboard */}
      <div className="lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Trophy className="h-4 w-4 text-amber-500" />
            Live Multi-User Leaderboard
          </div>
          <p className="mb-3 text-xs text-slate-500">
            Concurrent students earn XP from MCQ streaks, coding drills, and focus sessions.
          </p>
          <div className="space-y-2">
            {leaderboard.map((entry) => (
              <div
                key={`${entry.rank}-${entry.displayName}`}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs ${
                  entry.isCurrentUser
                    ? "border-indigo-400 bg-indigo-50/70 font-bold"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      entry.rank === 1
                        ? "bg-amber-400 text-slate-950"
                        : entry.rank === 2
                        ? "bg-slate-300 text-slate-900"
                        : entry.rank === 3
                        ? "bg-amber-700 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {entry.rank}
                  </span>
                  <div>
                    <div className="text-slate-900">
                      {entry.displayName} {entry.isCurrentUser && "(You)"}
                    </div>
                    <div className="text-[10px] font-medium text-slate-500">{entry.streamLabel}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-indigo-700">{entry.xp} XP</div>
                  <div className="text-[10px] text-slate-500">{entry.bestAccuracy}% acc</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
