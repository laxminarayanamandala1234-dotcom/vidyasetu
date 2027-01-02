"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import NextImage from "next/image";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Code2,
  GraduationCap,
  Loader2,
  Save,
  UserRound,
} from "lucide-react";
import type { LanguageCode, StudentProfile } from "@/lib/types";
import type { ExaminationSummary } from "@/lib/examination-data";
import { persistSelectedSpeechLanguage } from "@/lib/speech";
import { useSafeBack } from "@/lib/useSafeBack";

interface ProfileForm {
  fullName: string;
  email: string;
  rollNumber: string;
  institutionName: string;
  courseBranch: string;
  year: string;
  semester: string;
  regulationBoard: string;
  preferredLanguage: LanguageCode;
  bio: string;
}

interface ProfileActivity {
  totalChats: number;
  savedNotes: number;
  programsRun: number;
  savedPrograms: number;
}

const LANGUAGE_OPTIONS: { value: LanguageCode; label: string }[] = [
  { value: "en", label: "English" },
  { value: "te", label: "తెలుగు (Telugu)" },
  { value: "hi", label: "हिन्दी (Hindi)" },
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50";

function defaultCourseBranch(profile: StudentProfile): string {
  if (profile.courseBranch) return profile.courseBranch;
  if (profile.stream === "engineering") return `B.Tech ${profile.engBranch}`;
  if (profile.stream === "inter") return `Intermediate ${profile.interGroup}`;
  return `Class ${profile.schoolClass}`;
}

function GradeMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
      <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 break-words text-sm font-extrabold text-slate-900">{value}</p>
    </div>
  );
}

function formFromProfile(profile: StudentProfile): ProfileForm {
  const education =
    profile.stream === "engineering"
      ? {
          year: profile.engYear,
          semester: profile.engSemester,
          regulationBoard: profile.engRegulation,
        }
      : profile.stream === "inter"
        ? {
            year: profile.interYear,
            semester: "",
            regulationBoard: profile.interBoard,
          }
        : {
            year: profile.schoolClass,
            semester: "",
            regulationBoard: profile.schoolBoard,
          };

  return {
    fullName: profile.fullName,
    email: profile.email,
    rollNumber: profile.rollNumber,
    institutionName: profile.institutionName,
    courseBranch: defaultCourseBranch(profile),
    ...education,
    preferredLanguage: profile.preferredLanguage,
    bio: profile.bio,
  };
}

async function compressAvatar(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("This image could not be opened."));
      element.src = objectUrl;
    });
    const scale = Math.min(1, 320 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this photo.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function ProfilePage() {
  const safeBack = useSafeBack();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [avatar, setAvatar] = useState("");
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [activity, setActivity] = useState<ProfileActivity>({
    totalChats: 0,
    savedNotes: 0,
    programsRun: 0,
    savedPrograms: 0,
  });
  const [loading, setLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [gradeSummary, setGradeSummary] = useState<ExaminationSummary | null>(null);
  const [gradeLoading, setGradeLoading] = useState(false);
  const [gradeError, setGradeError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      setAuthStatus("loading");
      setError(null);
      try {
        const response = await fetch("/api/profile", {
          cache: "no-store",
          credentials: "include",
        });
        const data = (await response.json()) as {
          profile?: StudentProfile;
          activity?: { totalChats?: number; savedNotes?: number };
          error?: string;
        };
        if (response.status === 401) {
          if (active) {
            setProfile(null);
            setForm(null);
            setAuthStatus("signed-out");
          }
          return;
        }
        if (!response.ok || !data.profile) {
          throw new Error(data.error || "Could not load your profile.");
        }
        if (!active) return;
        setProfile(data.profile);
        setForm(formFromProfile(data.profile));
        setActivity((current) => ({
          ...current,
          totalChats: Number(data.activity?.totalChats || 0),
          savedNotes: Number(data.activity?.savedNotes || 0),
        }));
        setAuthStatus("ready");

        const avatarKey = `vidyasetu:profile:avatar:${data.profile.userId}`;
        const runCountKey = `vidyasetu:coding:runs:${data.profile.userId}`;
        const snippetsKey = `vidyasetu:coding:snippets:${data.profile.userId}`;
        try {
          setAvatar(localStorage.getItem(avatarKey) || "");
          const runCount = Number(localStorage.getItem(runCountKey) || "0");
          const snippets = JSON.parse(localStorage.getItem(snippetsKey) || "[]") as unknown;
          setActivity((current) => ({
            ...current,
            programsRun: Number.isSafeInteger(runCount) && runCount > 0 ? runCount : 0,
            savedPrograms: Array.isArray(snippets) ? snippets.length : 0,
          }));
        } catch (storageError) {
          console.error("Could not load local profile activity.", storageError);
          setError("Profile loaded, but some local activity data could not be read.");
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load your profile.");
          setAuthStatus("error");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [reloadCount]);

  useEffect(() => {
    if (authStatus !== "ready" || !profile) {
      setGradeSummary(null);
      return;
    }
    let active = true;
    setGradeLoading(true);
    setGradeError("");
    void (async () => {
      try {
        const response = await fetch("/api/examination/summary", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await response.json() as ExaminationSummary & { error?: string };
        if (!response.ok) throw new Error(data.error || "Your Grade Card could not be loaded.");
        if (active) setGradeSummary(data);
      } catch (gradeLoadError) {
        if (active) {
          setGradeSummary(null);
          setGradeError(gradeLoadError instanceof Error ? gradeLoadError.message : "Your Grade Card could not be loaded.");
        }
      } finally {
        if (active) setGradeLoading(false);
      }
    })();
    return () => { active = false; };
  }, [authStatus, profile]);

  function updateField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function handleAvatarChange(file: File | undefined) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError("Choose a photo smaller than 8 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP photo.");
      return;
    }
    try {
      setAvatar(await compressAvatar(file));
      setAvatarDirty(true);
      setError(null);
    } catch (imageError) {
      setError(imageError instanceof Error ? imageError.message : "Could not prepare this photo.");
    }
  }

  async function saveProfile() {
    if (!profile || !form) return;
    setError(null);
    setSaving(true);
    const updates: Partial<StudentProfile> = {
      fullName: form.fullName,
      email: form.email,
      rollNumber: form.rollNumber,
      institutionName: form.institutionName,
      courseBranch: form.courseBranch,
      preferredLanguage: form.preferredLanguage,
      bio: form.bio,
    };
    if (profile.stream === "engineering") {
      updates.engYear = form.year;
      updates.engSemester = form.semester;
      updates.engRegulation = form.regulationBoard;
    } else if (profile.stream === "inter") {
      updates.interYear = form.year;
      updates.interBoard = form.regulationBoard as StudentProfile["interBoard"];
    } else {
      updates.schoolClass = form.year;
      updates.schoolBoard = form.regulationBoard as StudentProfile["schoolBoard"];
    }

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = (await response.json()) as { profile?: StudentProfile; error?: string };
      if (!response.ok || !data.profile) {
        throw new Error(data.error || "Could not save your profile.");
      }
      setProfile(data.profile);
      setForm(formFromProfile(data.profile));
      persistSelectedSpeechLanguage(data.profile.preferredLanguage, data.profile.userId);
      window.dispatchEvent(new CustomEvent("vidyasetu:profile-updated", { detail: data.profile }));

      if (avatarDirty) {
        try {
          const key = `vidyasetu:profile:avatar:${profile.userId}`;
          if (avatar) localStorage.setItem(key, avatar);
          else localStorage.removeItem(key);
          setAvatarDirty(false);
        } catch (storageError) {
          console.error("Could not save the profile photo locally.", storageError);
          setToast("Profile saved; the photo could not be saved on this device.");
          window.setTimeout(() => setToast(null), 2800);
          return;
        }
      }

      setToast("Profile changes saved.");
      window.setTimeout(() => setToast(null), 2800);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  const initials =
    form?.fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S";

  return (
    <main className="min-h-dvh min-w-0 overflow-x-hidden bg-slate-50 px-3 py-6 text-slate-900 sm:px-6 sm:py-8">
      <div className="mx-auto min-w-0 max-w-5xl">
        <button
          type="button"
          onClick={safeBack}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to VidyaSetu
        </button>

        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Your account</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">User Profile</h1>
            <p className="mt-2 text-sm text-slate-500">Keep your details and study preferences up to date.</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle showLabel />
            {form && (
              <button
                type="button"
                onClick={() => void saveProfile()}
                disabled={saving || loading}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Changes
              </button>
            )}
          </div>
        </header>

        {error && authStatus === "ready" && (
          <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-72 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm font-medium text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Loading your profile…
          </div>
        ) : authStatus === "signed-out" ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="font-semibold">You’re signed out.</p>
            <Link href="/login?next=/profile" className="mt-3 inline-block text-sm font-bold text-indigo-700 hover:underline">
              Sign in to continue
            </Link>
          </div>
        ) : authStatus === "error" || !profile || !form ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
            <p role="alert" className="font-semibold text-rose-800">
              {error || "Your profile could not be loaded. Please retry."}
            </p>
            <button
              type="button"
              onClick={() => setReloadCount((count) => count + 1)}
              className="mt-4 min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Study activity overview">
              {[
                { label: "Total Chats", value: activity.totalChats, icon: UserRound, tone: "indigo" },
                { label: "Saved Notes", value: activity.savedNotes, icon: BookOpen, tone: "emerald" },
                { label: "Programs Run", value: activity.programsRun, icon: Code2, tone: "violet" },
                { label: "Programs Saved", value: activity.savedPrograms, icon: Save, tone: "amber" },
              ].map((item) => {
                const Icon = item.icon;
                const toneClass = {
                  indigo: "bg-indigo-50 text-indigo-700",
                  emerald: "bg-emerald-50 text-emerald-700",
                  violet: "bg-violet-50 text-violet-700",
                  amber: "bg-amber-50 text-amber-700",
                }[item.tone];
                return (
                  <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">{item.label}</span>
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneClass}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-3 text-2xl font-extrabold tracking-tight">{item.value}</div>
                  </div>
                );
              })}
            </section>

            <section className="mb-6 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="grade-card-title">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">Official examinations only</p>
                  <h2 id="grade-card-title" className="mt-1 text-xl font-extrabold">Cumulative Grade Card</h2>
                  <p className="mt-1 text-xs text-slate-500">Practice retakes never change these official grades.</p>
                </div>
                <Link href="/examination" className="inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700">Open Daily Examination</Link>
              </div>
              {gradeLoading ? (
                <div className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Loading official grades…</div>
              ) : gradeError ? (
                <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{gradeError}</p>
              ) : gradeSummary ? (
                <>
                  {gradeSummary.syncPending && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">DB sync pending: your grade data is using local fallback storage and may not survive a server restart.</p>}
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    <GradeMetric label="Official Exams" value={String(gradeSummary.examsTaken)} />
                    <GradeMetric label="Marks Earned" value={`${gradeSummary.totalMarksScored} / ${gradeSummary.totalPossibleMarks}`} />
                    <GradeMetric label="Cumulative Average" value={`${gradeSummary.averagePercentage.toFixed(2)}%`} />
                    <GradeMetric label="Overall Grade" value={gradeSummary.overallGrade || "—"} />
                    <GradeMetric label="Average Grade Point" value={`${gradeSummary.averageGradePoint.toFixed(2)} / 10`} />
                    <GradeMetric label="Highest Grade" value={gradeSummary.highestGrade || "—"} />
                  </div>
                  {gradeSummary.latestExam && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                      <p className="text-xs font-semibold text-slate-700">Latest official result · {gradeSummary.latestExam.examDate} · {gradeSummary.latestExam.streamLabel}</p>
                      <p className="text-xs font-extrabold text-indigo-800">{gradeSummary.latestExam.marksObtained}/{gradeSummary.latestExam.totalMarks} · {gradeSummary.latestExam.percentage.toFixed(2)}% · Grade {gradeSummary.latestExam.grade}</p>
                    </div>
                  )}
                  {gradeSummary.history.length > 0 && (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
                      <table className="w-full min-w-[540px] text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                          <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Stream</th><th className="px-3 py-2">Written / Oral</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Percentage</th><th className="px-3 py-2">Grade</th></tr>
                        </thead>
                        <tbody>
                          {gradeSummary.history.map((exam) => (
                            <tr key={exam.id} className="border-t border-slate-100 text-slate-700">
                              <td className="px-3 py-2">{exam.examDate}</td>
                              <td className="px-3 py-2">{exam.streamLabel}</td>
                              <td className="px-3 py-2">
                                {exam.writtenMarks !== undefined && exam.oralTotalMarks !== undefined
                                  ? `${exam.writtenMarks}/${exam.writtenTotalMarks ?? 30} + ${exam.oralMarks ?? 0}/${exam.oralTotalMarks}`
                                  : "Written only"}
                              </td>
                              <td className="px-3 py-2 font-semibold">{exam.marksObtained}/{exam.totalMarks}</td>
                              <td className="px-3 py-2">{exam.percentage.toFixed(2)}%</td>
                              <td className="px-3 py-2 font-extrabold text-indigo-700">{exam.grade}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No official examinations have been completed yet. Take your first daily paper to start your Grade Card.</div>
              )}
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4 sm:px-7">
                <h2 className="text-base font-bold">Personal details</h2>
                <p className="mt-1 text-xs text-slate-500">Your photo is stored on this device; other profile details are saved to your account.</p>
              </div>

              <div className="grid gap-7 p-5 sm:p-7 lg:grid-cols-[220px_1fr]">
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-indigo-50 bg-indigo-100 text-3xl font-extrabold text-indigo-700">
                    {avatar ? (
                      <NextImage
                        src={avatar}
                        alt={`${form.fullName} profile`}
                        width={128}
                        height={128}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      void handleAvatarChange(event.currentTarget.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Change photo
                  </button>
                  {avatar && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatar("");
                        setAvatarDirty(true);
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                    >
                      Remove photo
                    </button>
                  )}
                </div>

                <div className="grid content-start gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Full name
                    <input
                      className={inputClass}
                      value={form.fullName}
                      maxLength={120}
                      onChange={(event) => updateField("fullName", event.target.value)}
                      autoComplete="name"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Email
                    <input
                      className={inputClass}
                      type="email"
                      readOnly
                      value={form.email}
                      maxLength={254}
                      autoComplete="email"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Roll number / Student ID
                    <input
                      className={inputClass}
                      value={form.rollNumber}
                      maxLength={80}
                      placeholder="e.g. 24A91A0501"
                      onChange={(event) => updateField("rollNumber", event.target.value)}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    College / School
                    <input
                      className={inputClass}
                      value={form.institutionName}
                      maxLength={180}
                      placeholder="Your institution"
                      onChange={(event) => updateField("institutionName", event.target.value)}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                    Course / Branch
                    <input
                      className={inputClass}
                      value={form.courseBranch}
                      maxLength={120}
                      placeholder="e.g. B.Tech Computer Science"
                      onChange={(event) => updateField("courseBranch", event.target.value)}
                    />
                  </label>

                  <label className="text-xs font-semibold text-slate-600">
                    {profile.stream === "school" ? "Class" : "Year"}
                    {profile.stream === "engineering" ? (
                      <select className={inputClass} value={form.year} onChange={(event) => updateField("year", event.target.value)}>
                        {["1", "2", "3", "4"].map((year) => <option key={year} value={year}>{year}</option>)}
                      </select>
                    ) : profile.stream === "inter" ? (
                      <select className={inputClass} value={form.year} onChange={(event) => updateField("year", event.target.value)}>
                        {["1", "2"].map((year) => <option key={year} value={year}>{year}</option>)}
                      </select>
                    ) : (
                      <select className={inputClass} value={form.year} onChange={(event) => updateField("year", event.target.value)}>
                        {["5", "6", "7", "8", "9", "10"].map((year) => <option key={year} value={year}>{year}</option>)}
                      </select>
                    )}
                  </label>
                  {profile.stream === "engineering" ? (
                    <label className="text-xs font-semibold text-slate-600">
                      Semester
                      <select className={inputClass} value={form.semester} onChange={(event) => updateField("semester", event.target.value)}>
                        <option value="1">1</option>
                        <option value="2">2</option>
                      </select>
                    </label>
                  ) : (
                    <label className="text-xs font-semibold text-slate-600">
                      Study level
                      <input
                        className={`${inputClass} bg-slate-50`}
                        readOnly
                        value={profile.stream === "inter" ? "Intermediate" : "School"}
                      />
                    </label>
                  )}
                  <label className="text-xs font-semibold text-slate-600">
                    Regulation / Board
                    {profile.stream === "engineering" ? (
                      <input
                        className={inputClass}
                        value={form.regulationBoard}
                        maxLength={80}
                        onChange={(event) => updateField("regulationBoard", event.target.value)}
                      />
                    ) : profile.stream === "inter" ? (
                      <select className={inputClass} value={form.regulationBoard} onChange={(event) => updateField("regulationBoard", event.target.value)}>
                        <option value="TGBIE">TGBIE</option>
                        <option value="BIEAP">BIEAP</option>
                      </select>
                    ) : (
                      <select className={inputClass} value={form.regulationBoard} onChange={(event) => updateField("regulationBoard", event.target.value)}>
                        <option value="TS">Telangana (TS)</option>
                        <option value="AP">Andhra Pradesh (AP)</option>
                      </select>
                    )}
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Preferred study language
                    <select
                      className={inputClass}
                      value={form.preferredLanguage}
                      onChange={(event) => updateField("preferredLanguage", event.target.value as LanguageCode)}
                    >
                      {LANGUAGE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                    Bio
                    <textarea
                      className={`${inputClass} min-h-24 resize-y`}
                      value={form.bio}
                      maxLength={500}
                      placeholder="A little about your goals or interests…"
                      onChange={(event) => updateField("bio", event.target.value)}
                    />
                    <span className="mt-1 block text-right text-[10px] font-normal text-slate-400">
                      {form.bio.length}/500
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-7">
                <p className="text-xs text-slate-500">
                  <GraduationCap className="mr-1 inline h-4 w-4 text-indigo-600" />
                  Your study preferences stay with your account.
                </p>
                <button
                  type="button"
                  onClick={() => void saveProfile()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save Changes
                </button>
              </div>
            </section>
          </>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
