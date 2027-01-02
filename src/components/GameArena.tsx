"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Award, CheckCircle2, Code2, Flame, HelpCircle, LockKeyhole, RotateCcw, Star, Timer, Trophy, XCircle, Sparkles } from "lucide-react";
import {
  getCurriculumScopeOptions,
  getCurriculumSubjects,
  getCurriculumTrackOptions,
  getProfileCurriculumSelection,
  sameCurriculumSelection,
} from "@/data/academic-catalog";
import { getScopedSubjects } from "@/data/syllabus-catalog";
import type {
  CodingChallenge,
  LanguageCode,
  LeaderboardEntry,
  McqQuestion,
  StudentProfile,
  SyllabusMode,
  SyllabusSubject,
} from "@/lib/types";
import { formatChallengeForWhatsApp } from "@/lib/whatsapp";
import { WhatsAppShareButton } from "./WhatsAppShareButton";
import { NoteCardRenderer } from "./NoteCardRenderer";
import { VideoExplanationButton } from "./VideoExplanationButton";
import { questionContentHash } from "@/lib/question-hash";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { ExamInvigilator, type InvigilatorState } from "./ExamInvigilator";

interface GameLevelProgress {
  game_level: number;
  best_stars: number;
  best_score: number;
  unlocked: boolean;
  attempts: number;
}

interface GameArenaProps {
  profile: StudentProfile;
  syllabusMode?: SyllabusMode;
  activeSubject: SyllabusSubject | null;
  activeTopicId: string;
  onScoreRecorded: () => Promise<void>;
  onAskTutor?: (prompt: string) => void;
}

export function GameArena({
  profile,
  syllabusMode = "academic",
  activeSubject,
  activeTopicId,
  onScoreRecorded,
  onAskTutor,
}: GameArenaProps) {
  const [mode, setMode] = useState<"mcq" | "coding">("mcq");
  const [scopeFilter, setScopeFilter] = useState<"topic" | "subject" | "stream">("subject");
  const [sessionLength, setSessionLength] = useState<10 | 15 | 20 | 25>(15);
  const initialSelection = getProfileCurriculumSelection(profile, syllabusMode);
  const initialLevel = getCurriculumScopeOptions(initialSelection.trackId)
    .find((option) => sameCurriculumSelection(option.selection, initialSelection))?.value || "";
  const [trackId, setTrackId] = useState(initialSelection.trackId);
  const [level, setLevel] = useState(initialLevel);
  const [subjectId, setSubjectId] = useState("all");
  const [topicId, setTopicId] = useState("all");
  const [gameLevel, setGameLevel] = useState(1);
  const [levelProgress, setLevelProgress] = useState<GameLevelProgress[]>(
    Array.from({ length: 10 }, (_, index) => ({
      game_level: index + 1,
      best_stars: 0,
      best_score: 0,
      unlocked: index === 0,
      attempts: 0,
    }))
  );
  const [progressTrackKey, setProgressTrackKey] = useState("");
  const difficulty = gameLevel === 1 ? "Easy" : gameLevel <= 3 ? "Medium" : "Hard";
  const [language, setLanguage] = useState<LanguageCode>(profile.preferredLanguage);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [roundSeed, setRoundSeed] = useState(1);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionError, setQuestionError] = useState("");
  const [mcqs, setMcqs] = useState<McqQuestion[]>([]);
  const [codingList, setCodingList] = useState<CodingChallenge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [scorePoints, setScorePoints] = useState(0);
  const [answerReview, setAnswerReview] = useState<
    { question: McqQuestion; selectedIndex: number; correct: boolean; points: number }[]
  >([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [missedQuestions, setMissedQuestions] = useState<McqQuestion[]>([]);
  const [finished, setFinished] = useState(false);
  const [lastXp, setLastXp] = useState<number | null>(null);
  const [saveError, setSaveError] = useState("");
  const [bestScore, setBestScore] = useState<{ score: number; total: number } | null>(null);
  const [scoreHistory, setScoreHistory] = useState<{ score: number; total: number; date: string; scope: string }[]>([]);
  const requestController = useRef<AbortController | null>(null);
  const saveInFlightRef = useRef(false);
  const answeredRef = useRef(false);
  const handleAnswerRef = useRef<(optionIndex: number) => void>(() => {});
  const freshSetRef = useRef(false);
  useBackOverlay(finished && mode === "mcq", () => setFinished(false));

  const selectedScope = useMemo(
    () => getCurriculumScopeOptions(trackId).find((option) => option.value === level)?.selection,
    [trackId, level]
  );
  const profileSelection = useMemo(
    () => getProfileCurriculumSelection(profile, trackId.startsWith("exam-") ? "competitive" : "academic"),
    [profile, trackId]
  );
  const usesProfileScope = Boolean(
    selectedScope &&
    !(trackId.startsWith("exam-") && profile.competitiveTrack === "none") &&
    sameCurriculumSelection(profileSelection, selectedScope)
  );
  const availableSubjects = useMemo(
    () => selectedScope
      ? usesProfileScope
        ? getScopedSubjects(profile, trackId.startsWith("exam-") ? "competitive" : "academic")
        : getCurriculumSubjects(selectedScope)
      : [],
    [profile, selectedScope, trackId, usesProfileScope]
  );
  const selectedSubjects = useMemo(
    () => subjectId === "all" ? availableSubjects : availableSubjects.filter((subject) => subject.id === subjectId),
    [availableSubjects, subjectId]
  );
  const availableTopics = useMemo(
    () => selectedSubjects.flatMap((subject) =>
      subject.topics.map((topic) => ({ subject, topic }))
    ),
    [selectedSubjects]
  );

  useEffect(() => {
    setSubjectId("all");
    setTopicId("all");
  }, [trackId]);

  useEffect(() => {
    if (subjectId !== "all" && !availableSubjects.some((subject) => subject.id === subjectId)) {
      setSubjectId("all");
    }
    if (topicId !== "all" && !availableTopics.some(({ topic }) => topic.id === topicId)) {
      setTopicId("all");
    }
  }, [availableSubjects, availableTopics, subjectId, topicId]);

  useEffect(() => {
    const key = `vidyasetu:game-history:${profile.userId}`;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]") as typeof scoreHistory;
      const safeHistory = Array.isArray(saved)
        ? saved.filter((item) => item && Number.isFinite(item.score) && Number.isFinite(item.total)).slice(0, 10)
        : [];
      setScoreHistory(safeHistory);
      const best = safeHistory.reduce<{ score: number; total: number } | null>((current, item) =>
        !current || item.score / Math.max(1, item.total) > current.score / Math.max(1, current.total)
          ? { score: item.score, total: item.total }
          : current, null);
      setBestScore(best);
    } catch {
      setScoreHistory([]);
      setBestScore(null);
    }
  }, [profile.userId]);

  const loadArenaData = useCallback(async (nextSeed = roundSeed, signal?: AbortSignal) => {
    setLoadingQuestions(true);
    setQuestionError("");
    try {
      const progressSubject = selectedSubjects.length === availableSubjects.length ? "all" : subjectId;
      const fallbackProgressKey = `${trackId}:${level}:${progressSubject}`;
      const fallbackStorageKey = `vidyasetu:game-level-progress:${profile.userId}:${fallbackProgressKey}`;
      setProgressTrackKey(fallbackProgressKey);
      try {
        const saved = JSON.parse(localStorage.getItem(fallbackStorageKey) || "[]") as unknown;
        if (Array.isArray(saved)) {
          setLevelProgress(Array.from({ length: 10 }, (_, index) => {
            const gameLevel = index + 1;
            const item = saved.find((entry) =>
              entry && typeof entry === "object" &&
              (entry as GameLevelProgress).game_level === gameLevel
            ) as GameLevelProgress | undefined;
            return item || {
              game_level: gameLevel,
              best_stars: 0,
              best_score: 0,
              unlocked: gameLevel === 1,
              attempts: 0,
            };
          }));
        }
      } catch {
        // The server remains the source of truth when browser storage is unavailable.
      }
      const params = new URLSearchParams({
        mode: syllabusMode,
        count: String(sessionLength),
        seed: String(nextSeed),
        trackId,
        curriculumLevel: level,
        progressSubjectId: selectedSubjects.length === availableSubjects.length ? "all" : subjectId,
      });
      if (scopeFilter === "topic" && activeTopicId) params.set("topicId", activeTopicId);
      if ((scopeFilter === "topic" || scopeFilter === "subject") && activeSubject?.id) {
        params.set("subjectId", activeSubject.id);
      }

      const res = await fetch(`/api/games?${params.toString()}`, { signal, credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as {
          codingChallenges: CodingChallenge[];
          leaderboard: LeaderboardEntry[];
          progressTrackKey?: string;
          levelProgress?: GameLevelProgress[];
        };
        if (signal?.aborted) return;
        setCodingList(data.codingChallenges || []);
        setLeaderboard(data.leaderboard || []);
        const key = data.progressTrackKey || `${trackId}:${level}:all`;
        setProgressTrackKey(key);
        const storageKey = `vidyasetu:game-level-progress:${profile.userId}:${key}`;
        let localProgress: GameLevelProgress[] = [];
        try {
          const saved = JSON.parse(localStorage.getItem(storageKey) || "[]") as unknown;
          if (Array.isArray(saved)) {
            localProgress = saved.filter((item): item is GameLevelProgress =>
              Boolean(item) &&
              typeof item === "object" &&
              Number.isInteger((item as GameLevelProgress).game_level) &&
              (item as GameLevelProgress).game_level >= 1 &&
              (item as GameLevelProgress).game_level <= 10
            );
          }
        } catch {
          localProgress = [];
        }
        const merged = Array.from({ length: 10 }, (_, index) => {
          const gameLevel = index + 1;
          const serverItem = data.levelProgress?.find((item) => item.game_level === gameLevel);
          const localItem = localProgress.find((item) => item.game_level === gameLevel);
          return {
            game_level: gameLevel,
            best_stars: Math.max(serverItem?.best_stars || 0, localItem?.best_stars || 0),
            best_score: Math.max(serverItem?.best_score || 0, localItem?.best_score || 0),
            unlocked: gameLevel === 1 || Boolean(serverItem?.unlocked || localItem?.unlocked),
            attempts: Math.max(serverItem?.attempts || 0, localItem?.attempts || 0),
          };
        });
        setLevelProgress(merged);
        try {
          localStorage.setItem(storageKey, JSON.stringify(merged));
        } catch {
          setSaveError("Level progress loaded, but this browser could not save its offline copy.");
        }
      }

      if (mode === "mcq") {
        const seenKey = `vidyasetu:game-seen:${profile.userId}`;
        let recentHashes: string[] = [];
        try {
          const stored = JSON.parse(localStorage.getItem(seenKey) || "[]") as unknown;
          if (Array.isArray(stored)) recentHashes = stored.filter((hash): hash is string => typeof hash === "string").slice(-500);
        } catch {
          recentHashes = [];
        }
        const questionResponse = await fetch("/api/games/questions", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trackId,
            level,
            subjectId: selectedSubjects.length === availableSubjects.length ? "all" : subjectId,
            topicId,
            difficulty,
            count: sessionLength,
            language,
            fresh: freshSetRef.current,
            recentHashes,
            gameLevel,
          }),
          signal,
        });
        freshSetRef.current = false;
        const questionData = await questionResponse.json() as { questions?: McqQuestion[]; error?: string };
        if (!questionResponse.ok || !questionData.questions) {
          if (!signal?.aborted) {
            setMcqs([]);
            setQuestionError(questionData.error || "Could not load questions. Please retry.");
          }
          return;
        }
        if (signal?.aborted) return;
        setMcqs(questionData.questions);
        const updatedHashes = [...new Set([
          ...recentHashes,
          ...questionData.questions.map((question) => questionContentHash(question.question)),
        ])].slice(-500);
        try {
          localStorage.setItem(seenKey, JSON.stringify(updatedHashes));
        } catch {
          setSaveError("Questions loaded, but this browser could not save recent-question history.");
        }
      } else {
        setMcqs([]);
      }
      if (!signal?.aborted) {
        setIndex(0);
        setSelectedOption(null);
        answeredRef.current = false;
        setScore(0);
        setScorePoints(0);
        setAnswerReview([]);
        setStreak(0);
        setBestStreak(0);
        setTimeLeft(30);
        setMissedQuestions([]);
        setFinished(false);
        setLastXp(null);
      }
    } catch (error) {
      if (!signal?.aborted) {
        setQuestionError(error instanceof Error ? error.message : "Could not load questions. Please retry.");
      }
    } finally {
      if (!signal?.aborted) setLoadingQuestions(false);
    }
  }, [
    activeSubject,
    activeTopicId,
    availableSubjects,
    difficulty,
    gameLevel,
    language,
    level,
    mode,
    profile.userId,
    roundSeed,
    scopeFilter,
    selectedSubjects,
    sessionLength,
    subjectId,
    syllabusMode,
    topicId,
    trackId,
  ]);

  useEffect(() => {
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    void loadArenaData(roundSeed, controller.signal);
    return () => controller.abort();
  }, [loadArenaData, roundSeed]);

  const activeItems = mode === "mcq" ? mcqs : codingList;
  const currentItem = activeItems[index];

  useEffect(() => {
    if (!timerEnabled || finished || selectedOption !== null || !currentItem) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [timerEnabled, finished, selectedOption, currentItem]);

  useEffect(() => {
    if (timerEnabled && !finished && selectedOption === null && timeLeft === 0 && currentItem) {
      handleAnswerRef.current(-1);
    }
  }, [timerEnabled, finished, selectedOption, timeLeft, currentItem]);

  function resetRound() {
    setIndex(0);
    setSelectedOption(null);
    answeredRef.current = false;
    setScore(0);
    setScorePoints(0);
    setAnswerReview([]);
    setStreak(0);
    setBestStreak(0);
    setTimeLeft(30);
    setMissedQuestions([]);
    setFinished(false);
    setLastXp(null);
    setSaveError("");
  }

  function handleAnswer(optIndex: number) {
    if (answeredRef.current || selectedOption !== null || !currentItem) return;
    answeredRef.current = true;
    setSelectedOption(optIndex);

    const isCorrect = optIndex === currentItem.correctIndex;
    const question = mode === "mcq" ? currentItem as McqQuestion : null;
    let earnedPoints = 0;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setScore((s) => s + 1);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      const difficultyBase = question?.difficulty === "Hard" ? 30 : question?.difficulty === "Medium" ? 20 : 10;
      const speedBonus = timerEnabled ? Math.max(0, Math.floor(timeLeft / 5)) : 0;
      earnedPoints = difficultyBase + speedBonus + Math.min(nextStreak, 5) * 2;
      setScorePoints((points) => points + earnedPoints);
    } else {
      setStreak(0);
      if (mode === "mcq") {
        setMissedQuestions((previous) => [...previous, currentItem as McqQuestion]);
      }
    }
    if (question) {
      setAnswerReview((previous) => [
        ...previous,
        { question, selectedIndex: optIndex, correct: isCorrect, points: earnedPoints },
      ]);
    }
  }
  handleAnswerRef.current = handleAnswer;

  async function handleNextOrFinish() {
    if (saveInFlightRef.current) return;
    if (index + 1 < activeItems.length) {
      setIndex((i) => i + 1);
      setSelectedOption(null);
      answeredRef.current = false;
      setTimeLeft(30);
      return;
    }

    const total = Math.max(1, activeItems.length);
    const wrongCount = answerReview.filter((item) => item.selectedIndex >= 0 && !item.correct).length;
    const skippedCount = answerReview.filter((item) => item.selectedIndex < 0).length;
    saveInFlightRef.current = true;
    setSaveError("");
    try {
      const res = await fetch("/api/games", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          subjectId: currentItem?.subjectId || activeSubject?.id || "general",
          subjectName: currentItem?.subjectId
            ? availableSubjects.find((subject) => subject.id === currentItem.subjectId)?.name || "Selected Subject"
            : activeSubject?.name || "Selected Subject",
          topicId: currentItem?.topicId || activeTopicId || "general",
          topicTitle: currentItem?.topicTitle || "Practice Drill",
          score,
          total,
          scorePoints,
          correctCount: score,
          wrongCount,
          skippedCount,
          gameLevel: mode === "mcq" ? gameLevel : undefined,
          levelSubjectId: selectedSubjects.length === availableSubjects.length ? "all" : subjectId,
          streakBest: bestStreak,
          syllabusMode: trackId.startsWith("exam-") ? "competitive" : "academic",
          curriculumTrackId: trackId,
          curriculumLevel: level,
        }),
      });
      const result = await res.json() as { error?: string; xpEarned?: number; stars?: number; passedLevel?: boolean; nextLevelUnlocked?: boolean };
      if (!res.ok) throw new Error(result.error || "Failed to save your game result.");
      setFinished(true);
      setLastXp(result.xpEarned ?? 0);
      if (mode === "mcq") {
        const unlockedNext = result.passedLevel !== undefined ? Boolean(result.nextLevelUnlocked) : (score / total) * 100 >= 50;
        const nextProgress = levelProgress.map((item) => ({
          ...item,
          ...(item.game_level === gameLevel
            ? {
                best_stars: Math.max(item.best_stars, result.stars ?? 0),
                best_score: Math.max(item.best_score, scorePoints),
                attempts: item.attempts + 1,
              }
            : {}),
          ...(unlockedNext && item.game_level === gameLevel + 1 ? { unlocked: true } : {}),
        }));
        setLevelProgress(nextProgress);
        const storageKey = `vidyasetu:game-level-progress:${profile.userId}:${progressTrackKey}`;
        try {
          localStorage.setItem(storageKey, JSON.stringify(nextProgress));
        } catch {
          setQuestionError("Your score was saved to your account, but its offline copy could not be updated.");
        }
      }
      const historyKey = `vidyasetu:game-history:${profile.userId}`;
      const historyEntry = {
        score,
        total,
        date: new Date().toISOString(),
        scope: [trackId, level].filter(Boolean).join(" • "),
      };
      const nextHistory = [historyEntry, ...scoreHistory].slice(0, 10);
      setScoreHistory(nextHistory);
      try {
        localStorage.setItem(historyKey, JSON.stringify(nextHistory));
      } catch {
        setQuestionError("Score saved to your account, but local score history could not be updated.");
      }
      setBestScore((current) =>
        !current || score / total > current.score / Math.max(1, current.total)
          ? { score, total }
          : current
      );
      try {
        await onScoreRecorded();
        const refreshed = await fetch("/api/games", { credentials: "include" });
        if (refreshed.ok) {
          const d = (await refreshed.json()) as { leaderboard: LeaderboardEntry[] };
          setLeaderboard(d.leaderboard || []);
        }
      } catch {
        setSaveError("Your score was saved, but the leaderboard could not be refreshed.");
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save the game result. Please retry.");
    } finally {
      saveInFlightRef.current = false;
    }
  }

  const accuracy = activeItems.length > 0 ? Math.round((score / activeItems.length) * 100) : 0;
  const stars = accuracy >= 90 ? 5 : accuracy >= 75 ? 4 : accuracy >= 55 ? 3 : accuracy >= 35 ? 2 : accuracy > 0 ? 1 : 0;

  const activeTrack = getCurriculumTrackOptions().find((track) => track.value === trackId);
  const activeLevel = getCurriculumScopeOptions(trackId).find((option) => option.value === level);
  const activeScopeLabel = [activeTrack?.label, activeLevel?.label].filter(Boolean).join(" • ");
  const questionCountOptions: readonly (10 | 15 | 20 | 25)[] =
    mode === "mcq" ? [10, 15] : [10, 15, 20, 25];
  const displayWrongCount = answerReview.filter((item) => item.selectedIndex >= 0 && !item.correct).length;
  const displaySkippedCount = answerReview.filter((item) => item.selectedIndex < 0).length;
  const invigilatorState: InvigilatorState = finished
    ? "reviewing"
    : selectedOption !== null
      ? selectedOption === currentItem?.correctIndex ? "encouraging" : "reassuring"
      : "watching";

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Interactive Game Arena */}
      <div className="space-y-4 lg:col-span-8">
        <div className="lg:hidden">
          <ExamInvigilator language={language} state={invigilatorState} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="text-xs font-semibold text-slate-600">
              Scoped Arena:{" "}
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700 ring-1 ring-indigo-200">
                {activeScopeLabel}
              </span>
              {subjectId !== "all" && selectedSubjects[0] && (
                <span className="ml-1.5 font-bold text-slate-800">• {selectedSubjects[0].name}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-500">Questions:</span>
              {questionCountOptions.map((len) => (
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

          {mode === "mcq" && (
            <section className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3" aria-label="Level progression">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Level {gameLevel} of 10</h3>
                  <p className="text-xs text-slate-600">
                    {gameLevel === 1
                      ? "Level 1: Easy Fundamentals"
                      : gameLevel === 2
                        ? "Level 2: Application"
                        : gameLevel === 3
                          ? "Level 3: Analytical"
                          : gameLevel <= 6
                            ? `Level ${gameLevel}: Applied Intermediate`
                            : gameLevel <= 9
                              ? `Level ${gameLevel}: Hard / Exam-level`
                              : "Level 10: Master Challenge"}
                    {" • "}Score ≥50% to unlock next level • {difficulty} scoring
                  </p>
                </div>
                <span className="text-xs font-bold text-indigo-700">
                  Best: {levelProgress.find((item) => item.game_level === gameLevel)?.best_stars || 0}/5 ★
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {levelProgress.map((item) => (
                  <button
                    key={item.game_level}
                    type="button"
                    disabled={!item.unlocked}
                    onClick={() => {
                      if (item.unlocked) {
                        setGameLevel(item.game_level);
                        resetRound();
                      }
                    }}
                    aria-label={`Level ${item.game_level}${item.unlocked ? "" : " locked"}, best ${item.best_stars} of 5 stars`}
                    className={`min-h-11 rounded-lg border text-xs font-extrabold ${
                      item.game_level === gameLevel
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : item.unlocked
                          ? "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-100"
                          : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    }`}
                  >
                    {item.unlocked ? item.game_level : <LockKeyhole className="mx-auto h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            </section>
          )}

          {mode === "mcq" && (
            <div className="mb-4 grid gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700">
                Stream / Exam
                <select
                  value={trackId}
                  onChange={(event) => {
                    const nextTrack = event.target.value;
                    const nextLevel = getCurriculumScopeOptions(nextTrack)[0]?.value || "";
                    setTrackId(nextTrack);
                    setLevel(nextLevel);
                    setSubjectId("all");
                    setTopicId("all");
                  }}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {["school", "inter", "engineering", "competitive"].map((family) => (
                    <optgroup key={family} label={family === "school" ? "School Boards" : family === "inter" ? "Intermediate" : family === "engineering" ? "B.Tech" : "Competitive Exams"}>
                      {getCurriculumTrackOptions().filter((track) => track.family === family).map((track) => (
                        <option key={track.value} value={track.value}>{track.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Board / Branch / Class
                <select value={level} onChange={(event) => { setLevel(event.target.value); setSubjectId("all"); setTopicId("all"); }} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                  {getCurriculumScopeOptions(trackId).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Subject
                <select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setTopicId("all"); }} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                  <option value="all">All subjects</option>
                  {availableSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Topic / Unit (optional)
                <select value={topicId} onChange={(event) => setTopicId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                  <option value="all">All topics</option>
                  {availableTopics.map(({ topic }) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
                </select>
              </label>
              <div className="text-xs font-semibold text-slate-700">
                Level difficulty
                <div className="mt-1 flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-indigo-700">
                  {difficulty} · Level {gameLevel}
                </div>
              </div>
              <label className="text-xs font-semibold text-slate-700">
                Language
                <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                  {[["en", "English"], ["te", "Telugu"], ["hi", "Hindi"], ["ta", "Tamil"], ["kn", "Kannada"], ["ml", "Malayalam"]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          )}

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

            <div className="flex flex-wrap items-center gap-2">
              {mode === "coding" && (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-500">Coding filter:</span>
                  {(["topic", "subject", "stream"] as const).map((f) => (
                    <button key={f} type="button" onClick={() => setScopeFilter(f)} className={`min-h-11 rounded-lg border px-3 text-xs font-semibold capitalize ${scopeFilter === f ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{f}</button>
                  ))}
                </div>
              )}
              {mode === "mcq" && (
                <>
                  <button type="button" onClick={() => setTimerEnabled((enabled) => !enabled)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700">
                    {timerEnabled ? "Timer: On" : "Timer: Off"}
                  </button>
                  <button type="button" onClick={() => { freshSetRef.current = true; setRoundSeed((seed) => seed + 1); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" /> Fresh AI Set
                  </button>
                </>
              )}
            </div>
          </div>

          {loadingQuestions ? (
            <div className="mt-6 rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Generating {sessionLength} strictly scoped practice questions...
            </div>
          ) : questionError && mode === "mcq" ? (
            <div role="alert" className="mt-6 space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-center text-sm text-rose-900">
              <p>{questionError}</p>
              <button type="button" onClick={() => setRoundSeed((seed) => seed + 1)} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white">Retry Question Set</button>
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
              {mode === "mcq" && (
                <>
                  <div className="mt-3 flex justify-center gap-1" aria-label={`${stars} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        className={`h-7 w-7 transition-all duration-500 ${
                          index < stars
                            ? "animate-bounce fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        }`}
                        style={{ animationDelay: `${index * 100}ms` }}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-sm font-extrabold text-amber-700">
                    Level {gameLevel}: {stars}/5 stars{" "}
                    {accuracy >= 50
                      ? gameLevel < 10 ? "— Next Level Unlocked!" : "— Master Completed!"
                      : "— Score ≥50% to unlock the next level"}
                  </p>
                </>
              )}
              <p className="mt-1 text-xs text-slate-600">
                Score: <strong>{scorePoints} points</strong> • Correct: <strong>{score}</strong> • Wrong:{" "}
                <strong>{displayWrongCount}</strong> • Skipped: <strong>{displaySkippedCount}</strong> • Accuracy:{" "}
                <strong>{accuracy}%</strong> • Best Streak: <strong>{bestStreak}</strong> • XP Earned:{" "}
                <strong className="text-indigo-700">+{lastXp ?? score * 20} XP</strong>
              </p>
              {saveError && <p role="status" className="mt-2 text-xs font-semibold text-amber-800">{saveError}</p>}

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
                  onClick={() => resetRound()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry Level
                </button>
                {mode === "mcq" && gameLevel < 10 && levelProgress.find((item) => item.game_level === gameLevel + 1)?.unlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setGameLevel((current) => Math.min(10, current + 1));
                      resetRound();
                    }}
                    className="min-h-11 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Next Level
                  </button>
                )}
                <NoteCardRenderer
                  title="Game Arena Score Card"
                  badge={`${activeScopeLabel} • ${difficulty}`}
                  buttonLabel="Download Score Card PNG"
                  sections={[
                    { title: "Result", text: `${score} / ${activeItems.length} correct • ${accuracy}% accuracy • Best streak ${bestStreak}` },
                    { title: "Review", bullets: missedQuestions.map((question) => `${question.question} — ${question.options[question.correctIndex]}`) },
                    { title: "Practice scope", text: activeScopeLabel },
                  ]}
                />
              </div>
              {bestScore && <p className="mt-3 text-xs font-semibold text-indigo-800">Your best score: {bestScore.score}/{bestScore.total}</p>}
              {mode === "mcq" && answerReview.length > 0 && (
                <section className="mt-5 space-y-3 text-left" aria-label="Answer-by-answer review">
                  <h4 className="text-sm font-bold text-slate-900">Answer-by-answer review</h4>
                  {answerReview.map(({ question, selectedIndex, correct, points }, index) => (
                    <article key={`${question.id}-${index}`} className={`space-y-2 rounded-xl border bg-white p-3 ${correct ? "border-emerald-200" : "border-amber-200"}`}>
                      <p className="text-sm font-semibold text-slate-900">{question.question}</p>
                      <p className="text-xs text-slate-700">
                        Your answer: {selectedIndex < 0 ? "Skipped" : question.options[selectedIndex]} · {correct ? `+${points} points` : "0 points"}
                      </p>
                      <p className="text-xs text-emerald-800">Answer: {question.options[question.correctIndex]}</p>
                      <p className="text-xs text-slate-700">{question.explanation}</p>
                      <div className="flex flex-wrap gap-2">
                        <VideoExplanationButton
                          userId={profile.userId}
                          query={question.question}
                          subject={availableSubjects.find((subject) => subject.id === question.subjectId)?.name || "Academic study"}
                          scope={activeScopeLabel}
                          sourceText={`${question.question}\n${question.explanation}\nCorrect answer: ${question.options[question.correctIndex]}`}
                          language={language}
                        />
                        <button type="button" onClick={() => onAskTutor?.(`Explain this missed ${question.examTag} question and why the correct answer is ${question.options[question.correctIndex]}: ${question.question}\n${question.explanation}`)} className="min-h-11 rounded-lg border border-indigo-200 px-3 text-xs font-bold text-indigo-700">Ask Tutor</button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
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
                  {mode === "mcq" && <span className="font-bold text-indigo-700">{scorePoints} pts</span>}
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Flame className="h-4 w-4" /> Streak: {streak} • ×{Math.min(5, 1 + Math.floor(streak / 3))}
                  </span>
                  {timerEnabled && <span
                    className={`inline-flex items-center gap-1 font-mono font-bold ${
                      timeLeft <= 8 ? "text-rose-600" : "text-slate-700"
                    }`}
                  >
                    <Timer className="h-4 w-4" /> {timeLeft}s
                  </span>}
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
                  <div className="mt-3">
                    <VideoExplanationButton
                      userId={profile.userId}
                      query={(currentItem as McqQuestion).question}
                      subject={availableSubjects.find((subject) => subject.id === currentItem.subjectId)?.name || "Academic study"}
                      scope={activeScopeLabel}
                      sourceText={`${(currentItem as McqQuestion).question}\n${(currentItem as McqQuestion).explanation}`}
                      language={language}
                    />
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
                      className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border-2 p-3 text-left text-xs font-semibold transition sm:text-sm ${cls}`}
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
                  {saveError && <p role="alert" className="mb-2 font-semibold text-rose-700">{saveError}</p>}
                  <div className="font-bold text-indigo-900">Instant Explanation:</div>
                  <p className="mt-1">{currentItem.explanation}</p>
                  {mode === "mcq" && (
                    <p className="mt-1 font-semibold text-indigo-900">
                      {selectedOption === currentItem.correctIndex ? "Correct!" : "Not quite — review the explanation above."}
                    </p>
                  )}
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
        <div className="mb-4 hidden lg:block">
          <ExamInvigilator language={language} state={invigilatorState} />
        </div>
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
