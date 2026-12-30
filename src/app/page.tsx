"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Code2,
  Gamepad2,
  GraduationCap,
  LogOut,
  MessageSquareText,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { AuthOnboarding } from "@/components/AuthOnboarding";
import { GameArena } from "@/components/GameArena";
import { StudyChatBox, type ActiveNoteContextPayload } from "@/components/StudyChatBox";
import { StudyPlannerTimer } from "@/components/StudyPlannerTimer";
import { SyllabusWorkspace } from "@/components/SyllabusWorkspace";
import { WeakTopicsPanel } from "@/components/WeakTopicsPanel";
import type { StudentProfile, StudyPlanBlock, SyllabusMode, SyllabusSubject, WeakTopicItem } from "@/lib/types";

type TabId = "syllabus" | "planner" | "weak" | "chat" | "games";

export default function HomePage() {
  const [booting, setBooting] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [editingStream, setEditingStream] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("syllabus");
  const [syllabusMode, setSyllabusMode] = useState<SyllabusMode>("academic");
  const [subjects, setSubjects] = useState<SyllabusSubject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [activeNoteContext, setActiveNoteContext] = useState<ActiveNoteContextPayload | null>(null);

  const [blocks, setBlocks] = useState<StudyPlanBlock[]>([]);
  const [weakItems, setWeakItems] = useState<WeakTopicItem[]>([]);

  async function loadSession() {
    setBooting(true);
    try {
      const res = await fetch("/api/auth/session");
      const data = (await res.json()) as { authenticated: boolean; profile: StudentProfile | null };
      if (data.authenticated && data.profile) {
        setProfile(data.profile);
      } else {
        setProfile(null);
      }
    } finally {
      setBooting(false);
    }
  }

  async function loadWorkspaceData(activeProfile: StudentProfile, mode: SyllabusMode) {
    const params = new URLSearchParams({
      mode,
      stream: activeProfile.stream,
      schoolBoard: activeProfile.schoolBoard || "TS",
      schoolClass: activeProfile.schoolClass,
      interBoard: activeProfile.interBoard,
      interYear: activeProfile.interYear,
      interGroup: activeProfile.interGroup,
      engRegulation: activeProfile.engRegulation,
      engYear: activeProfile.engYear,
      engSemester: activeProfile.engSemester,
      engBranch: activeProfile.engBranch,
      competitiveTrack: activeProfile.competitiveTrack,
    });

    const [sylRes, planRes, weakRes] = await Promise.all([
      fetch(`/api/syllabus?${params.toString()}`),
      fetch(`/api/planner?mode=${encodeURIComponent(mode)}`),
      fetch(`/api/weak-topics?mode=${encodeURIComponent(mode)}`),
    ]);

    if (sylRes.ok) {
      const sylData = (await sylRes.json()) as { subjects: SyllabusSubject[] };
      const list = sylData.subjects || [];
      setSubjects(list);
      if (list[0]) {
        setSelectedSubjectId((prevSubId) => {
          const nextSub = list.find((s) => s.id === prevSubId) || list[0];
          setSelectedTopicId((prevTopId) => {
            const nextTop = nextSub.topics.find((t) => t.id === prevTopId) || nextSub.topics[0];
            return nextTop ? nextTop.id : "";
          });
          return nextSub.id;
        });
      } else {
        setSelectedSubjectId("");
        setSelectedTopicId("");
      }
    }

    if (planRes.ok) {
      const planData = (await planRes.json()) as { blocks: StudyPlanBlock[] };
      setBlocks(planData.blocks || []);
    }

    if (weakRes.ok) {
      const weakData = (await weakRes.json()) as { items: WeakTopicItem[] };
      setWeakItems(weakData.items || []);
    }
  }

  useEffect(() => {
    loadSession();
  }, []);

  useEffect(() => {
    if (profile && profile.onboardingCompleted) {
      loadWorkspaceData(profile, syllabusMode);
    }
  }, [profile, syllabusMode]);

  async function handleUpdateScope(patch: Partial<StudentProfile>) {
    if (!profile) return;
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = (await res.json()) as { profile?: StudentProfile };
      if (data.profile) {
        setSelectedSubjectId("");
        setSelectedTopicId("");
        setProfile(data.profile);
      }
    }
  }

  async function refreshPlannerAndWeak(mode: SyllabusMode = syllabusMode) {
    const [planRes, weakRes, profRes] = await Promise.all([
      fetch(`/api/planner?mode=${encodeURIComponent(mode)}`),
      fetch(`/api/weak-topics?mode=${encodeURIComponent(mode)}`),
      fetch("/api/profile"),
    ]);
    if (planRes.ok) {
      const d = (await planRes.json()) as { blocks: StudyPlanBlock[] };
      setBlocks(d.blocks || []);
    }
    if (weakRes.ok) {
      const d = (await weakRes.json()) as { items: WeakTopicItem[] };
      setWeakItems(d.items || []);
    }
    if (profRes.ok) {
      const d = (await profRes.json()) as { profile: StudentProfile };
      if (d.profile) setProfile(d.profile);
    }
  }

  async function handleFlagWeakTopic(payload: {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicTitle: string;
    reason: string;
    scheduleRefresher?: boolean;
  }) {
    await fetch("/api/weak-topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, syllabusMode }),
    });
    await refreshPlannerAndWeak(syllabusMode);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setProfile(null);
    setSubjects([]);
    setBlocks([]);
    setWeakItems([]);
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-slate-500">
        Loading VidyaSetu workspace...
      </div>
    );
  }

  if (!profile || !profile.onboardingCompleted || editingStream) {
    return (
      <AuthOnboarding
        existingProfile={profile}
        onComplete={(updated) => {
          setSelectedSubjectId("");
          setSelectedTopicId("");
          setProfile(updated);
          setEditingStream(false);
        }}
      />
    );
  }

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null;
  const activeWeakCount = weakItems.filter((i) => i.status === "needs_revision").length;

  const streamDisplay =
    syllabusMode === "competitive"
      ? `Competitive • ${
          profile.competitiveTrack === "none" ? "All Tracks" : profile.competitiveTrack.toUpperCase()
        }`
      : profile.stream === "school"
      ? `${profile.schoolBoard || "TS"} • Class ${profile.schoolClass}th`
      : profile.stream === "inter"
      ? `${profile.interBoard} • Inter Y${profile.interYear} ${profile.interGroup}`
      : `${profile.engRegulation} • ${profile.engYear}-${profile.engSemester} ${profile.engBranch}`;

  const activeScopeKey = `${syllabusMode}:${profile.stream}:${profile.schoolBoard}:${profile.schoolClass}:${profile.interBoard}:${profile.interYear}:${profile.interGroup}:${profile.engRegulation}:${profile.engYear}:${profile.engSemester}:${profile.competitiveTrack}`;

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: "syllabus", label: "Syllabus & Notes", icon: BookOpen },
    { id: "planner", label: "Planner & Focus", icon: CalendarClock, badge: blocks.filter((b) => !b.completed).length },
    { id: "weak", label: "Weak Topics", icon: AlertTriangle, badge: activeWeakCount },
    { id: "chat", label: "Multilingual Chat", icon: MessageSquareText },
    { id: "games", label: "Game Arena", icon: Gamepad2 },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-slate-900">VidyaSetu</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                  {streamDisplay}
                </span>
                {profile.competitiveTrack !== "none" && (
                  <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 sm:inline">
                    {profile.competitiveTrack.toUpperCase()}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                Welcome, <strong>{profile.fullName}</strong> • {profile.xp} XP • {profile.streakDays}d Streak
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingStream(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
              Switch Stream / Profile
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                      active ? "bg-white text-indigo-700" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
          <Link
            href="/coding"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <Code2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>Coding Lab</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {activeTab === "syllabus" && (
          <SyllabusWorkspace
            profile={profile}
            syllabusMode={syllabusMode}
            onChangeSyllabusMode={(m) => {
              setSelectedSubjectId("");
              setSelectedTopicId("");
              setSyllabusMode(m);
            }}
            onUpdateScope={handleUpdateScope}
            subjects={subjects}
            selectedSubjectId={selectedSubjectId}
            selectedTopicId={selectedTopicId}
            onSelectSubject={setSelectedSubjectId}
            onSelectTopic={setSelectedTopicId}
            onFlagWeakTopic={handleFlagWeakTopic}
            onRefreshSyllabus={() => loadWorkspaceData(profile, syllabusMode)}
            onAskTutorAboutNote={(noteCtx) => {
              setActiveNoteContext(noteCtx);
              setActiveTab("chat");
            }}
            onJumpToGame={() => setActiveTab("games")}
          />
        )}

        {activeTab === "planner" && (
          <StudyPlannerTimer
            profile={profile}
            syllabusMode={syllabusMode}
            scopeLabel={streamDisplay}
            subjects={subjects}
            blocks={blocks}
            onRefresh={() => refreshPlannerAndWeak(syllabusMode)}
          />
        )}

        {activeTab === "weak" && (
          <WeakTopicsPanel
            scopeLabel={streamDisplay}
            items={weakItems}
            onRefresh={() => refreshPlannerAndWeak(syllabusMode)}
            onOpenTopic={(subId, topId) => {
              setSelectedSubjectId(subId);
              setSelectedTopicId(topId);
              setActiveTab("syllabus");
            }}
          />
        )}

        {activeTab === "chat" && (
          <StudyChatBox
            userId={profile.userId}
            profile={profile}
            preferredLanguage={profile.preferredLanguage}
            activeTopicId={selectedTopicId}
            activeSubject={activeSubject}
            activeTopic={activeSubject?.topics.find((t) => t.id === selectedTopicId) || null}
            activeNoteContext={activeNoteContext}
            onClearActiveNoteContext={() => setActiveNoteContext(null)}
            syllabusMode={syllabusMode}
            scopeKey={activeScopeKey}
            scopeLabel={streamDisplay}
            onOpenSuggestedTopic={(subId, topId) => {
              setSelectedSubjectId(subId);
              setSelectedTopicId(topId);
              setActiveTab("syllabus");
            }}
          />
        )}

        {activeTab === "games" && (
          <GameArena
            profile={profile}
            syllabusMode={syllabusMode}
            activeSubject={activeSubject}
            activeTopicId={selectedTopicId}
            onScoreRecorded={() => refreshPlannerAndWeak(syllabusMode)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-indigo-600" />
          VidyaSetu Multi-User Learning Platform • School (5–10), TGBIE &amp; BIEAP Inter, JEE/EAMCET/NEET &amp; JNTUH R25
        </span>
      </footer>
    </div>
  );
}
