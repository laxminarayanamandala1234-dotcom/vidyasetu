"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import type { StudentProfile, StudyPlanBlock, SyllabusMode, SyllabusSubject } from "@/lib/types";
import { formatStudyPlanForWhatsApp } from "@/lib/whatsapp";
import { WhatsAppShareButton } from "./WhatsAppShareButton";

interface StudyPlannerTimerProps {
  profile: StudentProfile;
  syllabusMode: SyllabusMode;
  scopeLabel: string;
  subjects: SyllabusSubject[];
  blocks: StudyPlanBlock[];
  onRefresh: () => Promise<void>;
}

export function StudyPlannerTimer({
  profile,
  syllabusMode,
  scopeLabel,
  subjects,
  blocks,
  onRefresh,
}: StudyPlannerTimerProps) {
  const [hours, setHours] = useState(profile.dailyStudyHours || 4);
  const [examTrack, setExamTrack] = useState(scopeLabel);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || "");
  const [topicTitle, setTopicTitle] = useState("");
  const [dayLabel, setDayLabel] = useState("Today");
  const [startTime, setStartTime] = useState("06:00 PM");
  const [durationMins, setDurationMins] = useState(45);
  const [busy, setBusy] = useState(false);

  // Focus Timer State
  const [presetMins, setPresetMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusTopic, setFocusTopic] = useState(subjects[0]?.topics[0]?.title || "Focused Revision");
  const [timerMsg, setTimerMsg] = useState<string | null>(null);

  // Reset active subject, focus target, and exam track strictly whenever scope/subjects change
  useEffect(() => {
    setExamTrack(scopeLabel);
    const nextSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
    setSubjectId(nextSubject?.id || "");
    setFocusTopic(nextSubject?.topics[0]?.title || `${scopeLabel} Revision`);
    setRunning(false);
  }, [scopeLabel, subjects]);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          logFocusSession(presetMins);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, presetMins]);

  async function logFocusSession(mins: number) {
    await fetch("/api/planner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "log_focus",
        syllabusMode,
        subjectId: subjectId || "general",
        topicTitle: focusTopic,
        plannedMins: presetMins,
        completedMins: mins,
        mode: presetMins === 25 ? "pomodoro" : "custom",
      }),
    });
    setTimerMsg(`Logged ${mins}m focus session (+20 XP)!`);
    setTimeout(() => setTimerMsg(null), 4000);
  }

  function applyPreset(mins: number) {
    setRunning(false);
    setPresetMins(mins);
    setSecondsLeft(mins * 60);
  }

  async function handleAutoGenerate() {
    setBusy(true);
    try {
      await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auto_generate",
          syllabusMode,
          availableHours: hours,
          examTrack,
        }),
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === subjectId);
    if (!topicTitle.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          syllabusMode,
          dayLabel,
          startTime,
          durationMins,
          examTrack,
          subjectId: sub?.id || "custom",
          subjectName: sub?.name || "General Study",
          topicTitle: topicTitle.trim(),
          blockType: "study",
        }),
      });
      setTopicTitle("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleComplete(block: StudyPlanBlock) {
    await fetch("/api/planner", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: block.id, completed: !block.completed }),
    });
    await onRefresh();
  }

  async function deleteBlock(id: string) {
    await fetch(`/api/planner?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await onRefresh();
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const completedCount = blocks.filter((b) => b.completed).length;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Pomodoro / Custom Focus Timer */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Timer className="h-4 w-4 text-indigo-600" />
              Focus Timer (Pomodoro & Custom)
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              +20 XP / session
            </span>
          </div>

          <div className="my-5 rounded-2xl bg-slate-950 p-6 text-center text-white">
            <div className="text-xs font-medium text-indigo-300">Active Focus Target</div>
            <div className="mt-1 truncate text-sm font-semibold">{focusTopic}</div>
            <div className="mt-3 font-mono text-5xl font-extrabold tracking-wider">
              {mm}:{ss}
            </div>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Pause" : "Start Focus"}
              </button>
              <button
                type="button"
                onClick={() => applyPreset(presetMins)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Focus Topic</label>
              <input
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "Pomodoro 25m", mins: 25 },
                { label: "Deep Work 50m", mins: 50 },
                { label: "Quick Sprint 15m", mins: 15 },
              ].map((p) => (
                <button
                  key={p.mins}
                  type="button"
                  onClick={() => applyPreset(p.mins)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    presetMins === p.mins
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => logFocusSession(presetMins)}
                className="ml-auto rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                Complete & Log
              </button>
            </div>

            {timerMsg && (
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {timerMsg}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Smart Study Planner */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarClock className="h-4 w-4 text-indigo-600" />
                Smart Study Timetable ({completedCount}/{blocks.length} Done)
              </h3>
              <p className="text-xs text-slate-500">
                Strictly scoped to <strong>{scopeLabel}</strong>. Auto-allocate blocks across your active syllabus or customize manually.
              </p>
            </div>

            {blocks.length > 0 && (
              <WhatsAppShareButton
                compact
                label="Share Plan"
                kind="plan"
                title={`${profile.fullName}'s Study Plan`}
                payload={{ studentName: profile.fullName, blocks }}
                buildMessage={(url) => formatStudyPlanForWhatsApp(profile.fullName, blocks, url)}
              />
            )}
          </div>

          {/* Auto-Scheduler Bar */}
          <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Daily Hours</label>
              <input
                type="number"
                min={1}
                max={12}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Target Exam Track</label>
              <input
                value={examTrack}
                onChange={(e) => setExamTrack(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleAutoGenerate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Generate Timetable
            </button>
          </div>

          {/* Manual Block Form */}
          <form onSubmit={handleAddBlock} className="mt-4 grid gap-2 sm:grid-cols-12">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-4"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <input
              required
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="Topic to study..."
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-3"
            />
            <input
              value={dayLabel}
              onChange={(e) => setDayLabel(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-2 text-xs sm:col-span-2"
            />
            <input
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-2 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 sm:col-span-1"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {/* Timetable List */}
          <div className="mt-4 space-y-2">
            {blocks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                No study blocks yet. Click <strong>Auto-Generate Timetable</strong> or add your first block above.
              </div>
            ) : (
              blocks.map((block) => (
                <div
                  key={block.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                    block.completed
                      ? "border-emerald-200 bg-emerald-50/50 opacity-80"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleComplete(block)}
                    className="flex items-start gap-3 text-left"
                  >
                    {block.completed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <div className={`text-sm font-bold ${block.completed ? "line-through text-slate-500" : "text-slate-900"}`}>
                        {block.topicTitle}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold text-indigo-700">{block.subjectName}</span>
                        <span>• {block.dayLabel} at {block.startTime}</span>
                        <span>• {block.durationMins} mins</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.2 font-medium text-slate-600">
                          {block.examTrack}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFocusTopic(block.topicTitle);
                        applyPreset(block.durationMins);
                      }}
                      title="Load into Focus Timer"
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      Focus
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
