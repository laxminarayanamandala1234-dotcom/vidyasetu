"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  BookOpenCheck,
  CalendarClock,
  ClipboardList,
  Code2,
  Gamepad2,
  GraduationCap,
  Home,
  LogOut,
  MessageSquareText,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserRound,
} from "lucide-react";
import { AuthOnboarding } from "@/components/AuthOnboarding";
import { GameArena } from "@/components/GameArena";
import { HomeworkSolver } from "@/components/HomeworkSolver";
import { StudyChatBox, type ActiveNoteContextPayload } from "@/components/StudyChatBox";
import { StudyPlannerTimer } from "@/components/StudyPlannerTimer";
import { SyllabusWorkspace } from "@/components/SyllabusWorkspace";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { StudentProfile, StudyPlanBlock, SyllabusMode, SyllabusSubject } from "@/lib/types";
import { hasActiveBackOverlay, isOverlayPopActive, useBackOverlay } from "@/lib/useBackOverlay";
import { AUTH_LOGOUT_STORAGE_KEY } from "@/lib/auth-events";
import { cacheProfile, clearCachedProfile, readCachedProfile } from "@/lib/profile-cache";
import { VIDYASETU_LOGO_PATH } from "@/lib/subject-teachers";

type TabId = "syllabus" | "planner" | "chat" | "games" | "homework";

export default function HomePage() {
  const router = useRouter();
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [editingStream, setEditingStream] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("syllabus");
  const [mobileSearchActive, setMobileSearchActive] = useState(false);
  const [syllabusMode, setSyllabusMode] = useState<SyllabusMode>("academic");
  const [subjects, setSubjects] = useState<SyllabusSubject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [activeNoteContext, setActiveNoteContext] = useState<ActiveNoteContextPayload | null>(null);
  const [queuedChatPrompt, setQueuedChatPrompt] = useState<string | null>(null);
  const [backGuardToast, setBackGuardToast] = useState("");
  const authGenerationRef = useRef(0);
  const loggingOutRef = useRef(false);
  const backGuardToastTimerRef = useRef<number | null>(null);
  useBackOverlay(editingStream, () => setEditingStream(false));

  const [blocks, setBlocks] = useState<StudyPlanBlock[]>([]);
  useBackOverlay(activeTab === "homework", () => setActiveTab("syllabus"));
  useBackOverlay(mobileSearchActive, () => setMobileSearchActive(false));

  async function loadSession(preserveCachedProfile = false) {
    const generation = ++authGenerationRef.current;
    if (!preserveCachedProfile) setBooting(true);
    setBootError("");
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
      if (!res.ok) throw new Error("Could not verify your session. Please retry.");
      const data = (await res.json()) as { authenticated: boolean; profile: StudentProfile | null };
      if (generation !== authGenerationRef.current) return;
      if (data.authenticated && data.profile) {
        setProfile(data.profile);
        cacheProfile(data.profile);
      } else {
        clearCachedProfile();
        setProfile(null);
      }
    } catch (error) {
      if (generation === authGenerationRef.current) {
        if (!preserveCachedProfile) {
          setBootError(error instanceof Error ? error.message : "Could not verify your session. Please retry.");
        }
      }
    } finally {
      if (generation === authGenerationRef.current) setBooting(false);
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

    const [sylRes, planRes] = await Promise.all([
      fetch(`/api/syllabus?${params.toString()}`),
      fetch(`/api/planner?mode=${encodeURIComponent(mode)}`),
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

  }

  useEffect(() => {
    const cachedProfile = readCachedProfile();
    if (cachedProfile) {
      setProfile(cachedProfile);
      setBooting(false);
    }
    void loadSession(Boolean(cachedProfile));

    // Re-verify session when mobile browsers restore a page from bfcache.
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void loadSession(true);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    if (profile?.onboardingCompleted) cacheProfile(profile);
  }, [profile]);

  // Authenticated home Back guard: keeps logged-in users inside the app instead of stepping back to /login.
  const isAuthHome = Boolean(profile?.onboardingCompleted) && !editingStream;
  useEffect(() => {
    if (!isAuthHome || loggingOutRef.current) return;

    const existingState = (window.history.state && typeof window.history.state === "object")
      ? (window.history.state as Record<string, unknown>)
      : {};
    if (!existingState.__vidyasetuBackOverlay) {
      window.history.replaceState({ ...existingState, vidyasetuAuthHome: true }, "", window.location.href);
      if (!existingState.__vidyasetuGuard) {
        window.history.pushState(
          { ...existingState, vidyasetuAuthHome: true, __vidyasetuGuard: true },
          "",
          window.location.href
        );
      }
    }

    const handleAuthHomePopState = (event: PopStateEvent) => {
      if (loggingOutRef.current) return;
      const state = (event.state && typeof event.state === "object")
        ? (event.state as Record<string, unknown>)
        : {};
      // Allow overlays and the guard entry itself to settle without looping pushState.
      if (state.__vidyasetuGuard === true || state.__vidyasetuBackOverlay) return;
      if (hasActiveBackOverlay() || isOverlayPopActive()) return;

      window.history.pushState(
        { vidyasetuAuthHome: true, __vidyasetuGuard: true },
        "",
        window.location.href
      );
      setBackGuardToast("Logged in — use Logout in Profile to switch account");
      if (backGuardToastTimerRef.current !== null) window.clearTimeout(backGuardToastTimerRef.current);
      backGuardToastTimerRef.current = window.setTimeout(() => {
        backGuardToastTimerRef.current = null;
        setBackGuardToast("");
      }, 2800);
    };

    window.addEventListener("popstate", handleAuthHomePopState);
    return () => {
      window.removeEventListener("popstate", handleAuthHomePopState);
      if (backGuardToastTimerRef.current !== null) {
        window.clearTimeout(backGuardToastTimerRef.current);
        backGuardToastTimerRef.current = null;
      }
    };
  }, [isAuthHome]);

  useEffect(() => {
    const handleProfileUpdate = (event: Event) => {
      const updatedProfile = (event as CustomEvent<StudentProfile>).detail;
      if (updatedProfile?.userId) setProfile(updatedProfile);
    };
    const handleCrossTabLogout = (event: StorageEvent) => {
      if (event.key !== AUTH_LOGOUT_STORAGE_KEY) return;
      authGenerationRef.current += 1;
      clearCachedProfile();
      setBooting(false);
      setBootError("");
      window.dispatchEvent(new Event("vidyasetu:profile-logged-out"));
      setProfile(null);
      setSubjects([]);
      setBlocks([]);
      setSelectedSubjectId("");
      setSelectedTopicId("");
      setActiveNoteContext(null);
      setQueuedChatPrompt(null);
      setActiveTab("syllabus");
      setEditingStream(false);
      setMobileSearchActive(false);
    };
    window.addEventListener("vidyasetu:profile-updated", handleProfileUpdate);
    window.addEventListener("storage", handleCrossTabLogout);
    return () => {
      window.removeEventListener("vidyasetu:profile-updated", handleProfileUpdate);
      window.removeEventListener("storage", handleCrossTabLogout);
    };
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
      credentials: "include",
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

  async function refreshPlannerAndProfile(mode: SyllabusMode = syllabusMode) {
    const [planRes, profRes] = await Promise.all([
      fetch(`/api/planner?mode=${encodeURIComponent(mode)}`),
      fetch("/api/profile", { credentials: "include" }),
    ]);
    if (planRes.ok) {
      const d = (await planRes.json()) as { blocks: StudyPlanBlock[] };
      setBlocks(d.blocks || []);
    }
    if (profRes.ok) {
      const d = (await profRes.json()) as { profile: StudentProfile };
      if (d.profile) setProfile(d.profile);
    }
  }

  async function handleLogout() {
    const generation = ++authGenerationRef.current;
    loggingOutRef.current = true;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("Logout could not be confirmed. Please try again.");
      clearCachedProfile();
      try {
        localStorage.setItem(AUTH_LOGOUT_STORAGE_KEY, String(Date.now()));
      } catch (storageError) {
        console.error("Could not notify other tabs about logout.", storageError);
      }
      if (generation !== authGenerationRef.current) return;
      window.dispatchEvent(new Event("vidyasetu:profile-logged-out"));
      setProfile(null);
      setSubjects([]);
      setBlocks([]);
      setSelectedSubjectId("");
      setSelectedTopicId("");
      setActiveNoteContext(null);
      setQueuedChatPrompt(null);
      setActiveTab("syllabus");
      setMobileSearchActive(false);
      setEditingStream(false);
      setBackGuardToast("");
      router.replace("/login");
    } catch (error) {
      loggingOutRef.current = false;
      if (generation === authGenerationRef.current) {
        setBootError(error instanceof Error ? error.message : "Logout could not be confirmed. Please try again.");
      }
    }
  }

  if (booting) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <Image src={VIDYASETU_LOGO_PATH} alt="VidyaSetu" width={64} height={64} unoptimized className="h-16 w-16 rounded-2xl object-contain shadow-sm" />
        <div>
          <p className="text-lg font-extrabold tracking-tight text-slate-900">VidyaSetu</p>
          <p className="mt-1 text-xs font-medium text-slate-500">Loading your study workspace…</p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p role="alert" className="text-sm font-medium text-rose-700">{bootError}</p>
        <button type="button" onClick={() => void loadSession()} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white">
          Retry
        </button>
      </div>
    );
  }

  if (!profile || !profile.onboardingCompleted || editingStream) {
    return (
      <AuthOnboarding
        existingProfile={profile}
        onComplete={(updated) => {
          loggingOutRef.current = false;
          cacheProfile(updated);
          setSelectedSubjectId("");
          setSelectedTopicId("");
          setProfile(updated);
          window.dispatchEvent(new CustomEvent("vidyasetu:profile-updated", { detail: updated }));
          window.history.replaceState({ vidyasetuAuthHome: true }, "", "/");
          setEditingStream(false);
        }}
      />
    );
  }

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null;
  const activeTopic = activeSubject?.topics.find((topic) => topic.id === selectedTopicId) || activeSubject?.topics[0] || null;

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
    { id: "homework", label: "Homework Solver", icon: BookOpenCheck },
    { id: "planner", label: "Planner & Focus", icon: CalendarClock, badge: blocks.filter((b) => !b.completed).length },
    { id: "chat", label: "Chat with VidyaSetu", icon: MessageSquareText },
    { id: "games", label: "Game Arena", icon: Gamepad2 },
  ];

  return (
    <div
      className={
        activeTab === "chat"
          ? "flex h-dvh min-h-0 min-w-0 flex-col overflow-hidden bg-slate-50 pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pb-0"
          : "min-h-dvh min-w-0 overflow-x-hidden bg-slate-50"
      }
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs sm:h-9 sm:w-9">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-base font-extrabold tracking-tight text-slate-900">VidyaSetu</span>
                <span className="hidden max-w-[42vw] truncate rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200 sm:inline-flex">
                  {streamDisplay}
                </span>
                {profile.competitiveTrack !== "none" && (
                  <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 sm:inline">
                    {profile.competitiveTrack.toUpperCase()}
                  </span>
                )}
              </div>
              <div className="hidden text-[11px] text-slate-500 sm:block">
                Welcome, <strong>{profile.fullName}</strong> • {profile.xp} XP • {profile.streakDays}d Streak
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setEditingStream(true)}
              aria-label="Switch Study Stream"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:h-auto sm:px-3 sm:py-1.5"
            >
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Switch Study Stream</span>
            </button>
            <Link
              href="/profile"
              aria-label="Profile"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 sm:h-auto sm:px-3 sm:py-1.5"
            >
              <UserRound className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Profile</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 sm:h-auto sm:px-3 sm:py-1.5"
            >
              <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Hidden on mobile when inside Chat for full-screen chat feel) */}
        <div
          className={`mx-auto max-w-7xl min-w-0 gap-1 overflow-x-auto overscroll-x-contain px-3 pb-2 sm:flex sm:px-4 ${
            activeTab === "chat" ? "hidden" : "flex"
          }`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileSearchActive(false);
                }}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:px-3.5 ${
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
            href="/examination"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Daily Exam</span>
          </Link>
          <Link
            href="/coding"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <Code2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>Coding Lab</span>
          </Link>
          <Link
            href="/updates"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Updates</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={
          activeTab === "chat"
            ? "min-h-0 min-w-0 flex-1 overflow-hidden"
            : "mx-auto min-w-0 max-w-7xl px-3 pt-5 pb-20 sm:px-4 sm:py-6"
        }
      >
        {activeTab === "syllabus" && (
          <>
            <Link href="/updates" className="mb-4 flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-indigo-900 hover:bg-indigo-100">
              <span className="flex min-w-0 items-center gap-3">
                <Bell className="h-5 w-5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold">Official exam &amp; syllabus updates</span>
                  <span className="block text-xs text-indigo-800">Browse reviewed notices and newly approved notes</span>
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold">Open hub →</span>
            </Link>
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
              onRefreshSyllabus={() => loadWorkspaceData(profile, syllabusMode)}
              onAskTutorAboutNote={(noteCtx) => {
                setActiveNoteContext(noteCtx);
                setActiveTab("chat");
              }}
              onJumpToGame={() => setActiveTab("games")}
              onOpenHomework={() => setActiveTab("homework")}
            />
          </>
        )}

        {activeTab === "homework" && (
          <HomeworkSolver
            profile={profile}
            syllabusMode={syllabusMode}
            onFollowUpInChat={(prompt) => {
              setQueuedChatPrompt(prompt);
              setActiveTab("chat");
            }}
          />
        )}

        {activeTab === "planner" && (
          <StudyPlannerTimer
            profile={profile}
            syllabusMode={syllabusMode}
            scopeLabel={streamDisplay}
            subjects={subjects}
            blocks={blocks}
            onRefresh={() => refreshPlannerAndProfile(syllabusMode)}
          />
        )}

        {activeTab === "chat" && (
          <StudyChatBox
            userId={profile.userId}
            userName={profile.fullName}
            preferredLanguage={profile.preferredLanguage}
            activeNoteContext={activeNoteContext}
            onClearActiveNoteContext={() => setActiveNoteContext(null)}
            syllabusMode={syllabusMode}
            studentScopeContext={[
              streamDisplay,
              activeSubject?.name,
              activeTopic ? `${activeTopic.unitTitle}: ${activeTopic.title}` : "",
            ].filter(Boolean).join(" • ")}
            initialPrompt={queuedChatPrompt}
            onInitialPromptConsumed={() => setQueuedChatPrompt(null)}
            onOpenHomework={() => setActiveTab("homework")}
            scopeKey={activeScopeKey}
            onRefreshSyllabus={() => loadWorkspaceData(profile, syllabusMode)}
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
            onScoreRecorded={() => refreshPlannerAndProfile(syllabusMode)}
            onAskTutor={(prompt) => {
              setQueuedChatPrompt(prompt);
              setActiveTab("chat");
            }}
          />
        )}
      </main>

      <footer className={`border-t border-slate-200 bg-white py-4 text-center text-[11px] text-slate-500 ${
        activeTab === "chat" ? "hidden" : ""
      }`}>
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-indigo-600" />
          VidyaSetu Multi-User Learning Platform • School (5–10), TGBIE &amp; BIEAP Inter, JEE/EAMCET/NEET &amp; JNTUH R25
        </span>
      </footer>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white/95 px-1 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur sm:hidden"
      >
        {[
          { label: "Home", icon: Home, action: () => { setActiveTab("syllabus"); setMobileSearchActive(false); }, active: activeTab === "syllabus" && !mobileSearchActive },
          { label: "Search", icon: Search, action: () => { setActiveTab("syllabus"); setMobileSearchActive(true); window.setTimeout(() => document.getElementById("search-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }, active: activeTab === "syllabus" && mobileSearchActive },
          { label: "Chat", icon: MessageSquareText, action: () => { setActiveTab("chat"); setMobileSearchActive(false); }, active: activeTab === "chat" },
          { label: "Exam", icon: ClipboardList, action: () => router.push("/examination"), active: false },
          { label: "Coding", icon: Code2, action: () => { setMobileSearchActive(false); router.push("/coding"); }, active: false },
          { label: "Games", icon: Gamepad2, action: () => { setActiveTab("games"); setMobileSearchActive(false); }, active: activeTab === "games" },
        ].map(({ label, icon: Icon, action, active }) => (
          <button
            key={label}
            type="button"
            onClick={action}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold ${
              active ? "text-indigo-700" : "text-slate-600"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {backGuardToast && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-semibold text-white shadow-xl sm:bottom-5"
        >
          {backGuardToast}
        </div>
      )}
    </div>
  );
}