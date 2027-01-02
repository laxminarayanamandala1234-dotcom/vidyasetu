"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Mail,
  School,
  Sparkles,
  UserRound,
} from "lucide-react";
import type {
  EducationLevel,
  InterBoard,
  InterGroup,
  LanguageCode,
  SchoolBoard,
  StreamType,
  StudentProfile,
} from "@/lib/types";
import {
  BTECH_BRANCHES,
  ENGINEERING_REGULATION_OPTIONS,
  INTER_GROUPS,
  SCHOOL_BOARD_OPTIONS,
} from "@/data/academic-catalog";
import { VIDYASETU_LOGO_PATH } from "@/lib/subject-teachers";

interface AuthOnboardingProps {
  existingProfile: StudentProfile | null;
  onComplete: (profile: StudentProfile) => void;
}

const inputClass =
  "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const LANGUAGE_CHOICES: { value: LanguageCode; label: string }[] = [
  { value: "en", label: "English" },
  { value: "te", label: "తెలుగు (Telugu)" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "ta", label: "தமிழ் (Tamil)" },
  { value: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { value: "ml", label: "മലയാളം (Malayalam)" },
  { value: "mr", label: "मराठी (Marathi)" },
  { value: "bn", label: "বাংলা (Bengali)" },
  { value: "gu", label: "ગુજરાતી (Gujarati)" },
  { value: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { value: "ur", label: "اردو (Urdu)" },
];

const EDUCATION_LEVELS: { value: EducationLevel; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "school", label: "School", hint: "Classes 5–10", icon: School },
  { value: "inter", label: "Intermediate", hint: "MPC, BiPC, MEC, CEC", icon: BookOpen },
  { value: "btech", label: "B.Tech", hint: "Engineering & Labs", icon: GraduationCap },
  { value: "degree_other", label: "Degree / Other", hint: "B.Sc, B.Com, BCA, etc.", icon: Award },
];

const TENTH_BOARD_OPTIONS = [
  "SSC (Telangana / TS)",
  "SSC (Andhra Pradesh / AP)",
  "CBSE",
  "ICSE",
  "Other State Board",
];

function inferEducationLevel(profile: StudentProfile | null): EducationLevel {
  if (!profile) return "btech";
  if (profile.educationLevel) return profile.educationLevel;
  if (profile.stream === "school") return "school";
  if (profile.stream === "inter") return "inter";
  return "btech";
}

function isValidPercent(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 && num <= 100;
}

export function AuthOnboarding({ existingProfile, onComplete }: AuthOnboardingProps) {
  // Step 1: Email OTP verification; Step 2: Conditional Profile Information
  const [step, setStep] = useState<1 | 2>(existingProfile ? 2 : 1);
  const [email, setEmail] = useState(existingProfile?.email || "");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Common Step 2 fields
  const [fullName, setFullName] = useState(existingProfile?.fullName || "");
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(inferEducationLevel(existingProfile));
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    existingProfile?.preferredLanguage || "en"
  );
  const [institutionName, setInstitutionName] = useState(existingProfile?.institutionName || "");

  // School fields
  const [schoolBoard, setSchoolBoard] = useState<SchoolBoard>(existingProfile?.schoolBoard || "TS");
  const [schoolClass, setSchoolClass] = useState(existingProfile?.schoolClass || "10");

  // Inter / B.Tech shared 10th details
  const [tenthPercentage, setTenthPercentage] = useState(existingProfile?.tenthPercentage || "");
  const [tenthBoard, setTenthBoard] = useState(existingProfile?.tenthBoard || TENTH_BOARD_OPTIONS[0]);
  const [tenthHallTicket, setTenthHallTicket] = useState(existingProfile?.tenthHallTicket || "");

  // Inter fields
  const [interBoard, setInterBoard] = useState<InterBoard>(existingProfile?.interBoard || "TGBIE");
  const [interYear, setInterYear] = useState(existingProfile?.interYear || "1");
  const [interGroup, setInterGroup] = useState<InterGroup>(existingProfile?.interGroup || "MPC");

  // B.Tech fields
  const [interPercentage, setInterPercentage] = useState(existingProfile?.interPercentage || "");
  const [engRegulation, setEngRegulation] = useState(existingProfile?.engRegulation || "JNTUH-R25");
  const [engYear, setEngYear] = useState(existingProfile?.engYear || "1");
  const [engSemester, setEngSemester] = useState(existingProfile?.engSemester || "1");
  const [engBranch, setEngBranch] = useState(existingProfile?.engBranch || "CSE");
  const [wroteCompetitiveExam, setWroteCompetitiveExam] = useState(
    Boolean(existingProfile?.wroteCompetitiveExam)
  );
  const [competitiveExamName, setCompetitiveExamName] = useState(
    existingProfile?.competitiveExamName || ""
  );
  const [competitiveExamScore, setCompetitiveExamScore] = useState(
    existingProfile?.competitiveExamScore || ""
  );

  // Degree / Other field
  const [customCourse, setCustomCourse] = useState(existingProfile?.courseBranch || "");

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = window.setTimeout(() => setResendTimer((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendTimer]);

  const schoolClassOptions =
    schoolBoard === "CBSE" || schoolBoard === "ICSE"
      ? ["6", "7", "8", "9", "10"]
      : ["5", "6", "7", "8", "9", "10"];

  async function handleRequestOtp() {
    const normalizedEmail = email.trim().toLowerCase();
    setError(null);
    setDevOtp(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email", identifier: normalizedEmail, purpose: "auth" }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        resendCooldownSeconds?: number;
        devOtp?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not send the verification code.");
        return;
      }
      setEmail(normalizedEmail);
      setOtpSent(true);
      setOtpCode("");
      setDevOtp(data.devOtp || null);
      setResendTimer(data.resendCooldownSeconds || 30);
    } catch {
      setError("Network error requesting the email verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email", identifier: email.trim().toLowerCase(), otp: otpCode }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        profile?: StudentProfile;
      };
      if (!response.ok || !data.profile) {
        setError(data.error || "That verification code is invalid or expired.");
        return;
      }

      const profile = data.profile;
      if (profile.onboardingCompleted || profile.registrationComplete) {
        onComplete(profile);
        return;
      }

      setEmail(profile.email);
      setFullName(profile.fullName === "VidyaSetu Student" ? "" : profile.fullName);
      setEducationLevel(inferEducationLevel(profile));
      setPreferredLanguage(profile.preferredLanguage || "en");
      setInstitutionName(profile.institutionName || "");
      setSchoolBoard(profile.schoolBoard || "TS");
      setSchoolClass(profile.schoolClass || "10");
      setInterBoard(profile.interBoard || "TGBIE");
      setInterYear(profile.interYear || "1");
      setInterGroup(profile.interGroup || "MPC");
      setEngRegulation(profile.engRegulation || "JNTUH-R25");
      setEngYear(profile.engYear || "1");
      setEngSemester(profile.engSemester || "1");
      setEngBranch(profile.engBranch || "CSE");
      setTenthPercentage(profile.tenthPercentage || "");
      setTenthBoard(profile.tenthBoard || TENTH_BOARD_OPTIONS[0]);
      setTenthHallTicket(profile.tenthHallTicket || "");
      setInterPercentage(profile.interPercentage || "");
      setWroteCompetitiveExam(Boolean(profile.wroteCompetitiveExam));
      setCompetitiveExamName(profile.competitiveExamName || "");
      setCompetitiveExamScore(profile.competitiveExamScore || "");
      setCustomCourse(profile.courseBranch || "");
      setStep(2);
    } catch {
      setError("Verification failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function validateStep2(): string | null {
    if (!fullName.trim()) return "Please enter your full name.";
    if (!institutionName.trim()) {
      return educationLevel === "school"
        ? "Please enter your school name."
        : "Please enter your college or university name.";
    }
    if (educationLevel === "inter") {
      if (!isValidPercent(tenthPercentage)) return "Enter a valid 10th pass percentage (0–100).";
      if (!tenthBoard.trim()) return "Please select your 10th board.";
      if (!tenthHallTicket.trim()) return "Please enter your 10th hall ticket number.";
    }
    if (educationLevel === "btech") {
      if (!isValidPercent(tenthPercentage)) return "Enter a valid 10th pass percentage (0–100).";
      if (!tenthBoard.trim()) return "Please select your 10th board.";
      if (!tenthHallTicket.trim()) return "Please enter your 10th hall ticket number.";
      if (!isValidPercent(interPercentage)) return "Enter a valid Intermediate percentage (0–100).";
      if (wroteCompetitiveExam) {
        if (!competitiveExamName.trim()) return "Please enter the competitive exam name (e.g., TG EAPCET, JEE Main).";
        if (!competitiveExamScore.trim()) return "Please enter your competitive exam score or rank.";
      }
    }
    if (educationLevel === "degree_other" && !customCourse.trim()) {
      return "Please enter your degree / course name.";
    }
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      if (otpSent) await handleVerifyOtp();
      else await handleRequestOtp();
      return;
    }

    const validationError = validateStep2();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    const stream: StreamType =
      educationLevel === "school" ? "school" : educationLevel === "inter" ? "inter" : "engineering";
    const courseBranch =
      educationLevel === "school"
        ? `Class ${schoolClass}`
        : educationLevel === "inter"
          ? `${interGroup} Group`
          : educationLevel === "btech"
            ? `B.Tech ${engBranch}`
            : customCourse.trim();

    setLoading(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          educationLevel,
          stream,
          institutionName: institutionName.trim(),
          courseBranch,
          schoolBoard,
          schoolClass,
          interBoard,
          interYear,
          interGroup,
          engRegulation,
          engYear,
          engSemester,
          engBranch,
          tenthPercentage: tenthPercentage.trim(),
          tenthBoard: tenthBoard.trim(),
          tenthHallTicket: tenthHallTicket.trim(),
          interPercentage: interPercentage.trim(),
          wroteCompetitiveExam: educationLevel === "btech" ? wroteCompetitiveExam : false,
          competitiveExamName: educationLevel === "btech" && wroteCompetitiveExam ? competitiveExamName.trim() : "",
          competitiveExamScore: educationLevel === "btech" && wroteCompetitiveExam ? competitiveExamScore.trim() : "",
          preferredLanguage,
          onboardingCompleted: true,
          registrationComplete: true,
        }),
      });
      const data = (await response.json()) as { ok?: boolean; profile?: StudentProfile; error?: string };
      if (!response.ok || !data.profile) {
        setError(data.error || "Could not save your profile. Please retry.");
        return;
      }
      onComplete(data.profile);
    } catch {
      setError("Could not save your profile. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="registration-light relative isolate flex min-h-dvh w-full flex-col overflow-x-hidden">
      {/* Full-viewport seamless background matched to /registration-banner.png */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0c1a3a]">
        <div className="absolute inset-0 scale-110 bg-[url('/registration-banner.png')] bg-cover bg-center bg-no-repeat opacity-45 blur-xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(59,130,246,0.42),transparent_44%),radial-gradient(circle_at_84%_22%,rgba(249,115,22,0.34),transparent_42%),radial-gradient(circle_at_50%_92%,rgba(99,102,241,0.38),transparent_52%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b1936]/55 via-[#132550]/65 to-[#0b142c]/90" />
      </div>

      {/* Top Banner Hero blended into full-page palette */}
      <div className="relative h-36 w-full shrink-0 overflow-hidden sm:h-48 lg:h-52">
        <Image
          src="/registration-banner.png"
          alt="VidyaSetu student registration — Dream, Learn, Achieve"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#0b1936]/20 via-transparent to-[#0f1f44]" />
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center px-4">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-[#0b1936]/70 px-4 py-1.5 text-white shadow-lg backdrop-blur-md">
            <Image
              src={VIDYASETU_LOGO_PATH}
              alt="VidyaSetu Logo"
              width={28}
              height={28}
              unoptimized
              className="h-7 w-7 rounded-full object-contain bg-white/90 p-0.5"
            />
            <span className="text-sm font-extrabold tracking-tight">VidyaSetu</span>
            <span className="hidden text-[11px] font-medium text-amber-200 sm:inline">• Dream · Learn · Achieve</span>
          </div>
        </div>
      </div>

      {/* Centered Glassmorphic Form Area */}
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-start px-3 pt-4 pb-10 sm:px-6 sm:pt-6">
        {/* Two-step tabs header */}
        <nav
          aria-label="Registration steps"
          className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/20 bg-white/12 p-1.5 backdrop-blur-lg"
        >
          <div
            aria-current={step === 1 ? "step" : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
              step === 1
                ? "bg-white text-indigo-900 shadow-md"
                : "text-emerald-200"
            }`}
          >
            {step === 2 ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" /> : <Mail className="h-4 w-4 shrink-0" />}
            <span className="truncate">1. Verify Email</span>
          </div>
          <div
            aria-current={step === 2 ? "step" : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
              step === 2
                ? "bg-white text-indigo-900 shadow-md"
                : "text-white/70"
            }`}
          >
            <UserRound className="h-4 w-4 shrink-0" />
            <span className="truncate">2. Profile Info</span>
          </div>
        </nav>

        <form onSubmit={(event) => void handleSubmit(event)} className="min-w-0">
          <section className="min-w-0 rounded-3xl border border-white/35 bg-white/90 p-5 text-slate-900 shadow-[0_24px_64px_rgba(4,12,34,0.45)] backdrop-blur-xl sm:p-7">
            {step === 1 ? (
              <div className="space-y-4">
                <header className="border-b border-slate-200/80 pb-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> Step 1 of 2
                  </div>
                  <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    Sign in or Create Account
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Verify your email with a quick 6-digit OTP to unlock your personalised study workspace.
                  </p>
                </header>

                <div>
                  <label htmlFor="registration-email" className="text-xs font-bold text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="registration-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setOtpSent(false);
                      setOtpCode("");
                      setDevOtp(null);
                      setError(null);
                    }}
                    placeholder="student@example.com"
                    className={inputClass}
                  />
                </div>

                {otpSent && (
                  <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4">
                    <p className="text-xs leading-relaxed text-indigo-950">
                      <Mail className="mr-1 inline h-3.5 w-3.5" />
                      Enter the 6-digit code sent to <strong>{email}</strong>.
                    </p>
                    {devOtp && (
                      <p className="rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-950">
                        Local development verification code: <strong className="font-mono">{devOtp}</strong>
                      </p>
                    )}
                    <div>
                      <label htmlFor="registration-otp" className="text-xs font-bold text-slate-800">
                        Verification OTP
                      </label>
                      <input
                        id="registration-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        className={`${inputClass} text-center font-mono text-lg tracking-[0.38em]`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtpCode("");
                          setDevOtp(null);
                          setError(null);
                        }}
                        className="font-semibold text-slate-600 hover:text-slate-900"
                      >
                        Change email
                      </button>
                      <button
                        type="button"
                        disabled={resendTimer > 0 || loading}
                        onClick={() => void handleRequestOtp()}
                        className="font-bold text-indigo-700 disabled:text-slate-400"
                      >
                        {resendTimer > 0 ? `Resend code in ${resendTimer}s` : "Resend code"}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (otpSent && otpCode.length !== 6)}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-orange-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-indigo-900/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {loading ? (
                    "Please wait..."
                  ) : otpSent ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Verify OTP &amp; Continue
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" /> Send Verification OTP
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <header className="border-b border-slate-200/80 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Email verified ({email})
                    </span>
                    <span className="text-[11px] font-bold text-indigo-700">Step 2 of 2</span>
                  </div>
                  <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    Profile Information
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Tell us about your studies so VidyaSetu matches your exact syllabus, exams, and AI tutor level.
                  </p>
                </header>

                {/* Always-required Name */}
                <div>
                  <label htmlFor="profile-student-name" className="text-xs font-bold text-slate-800">
                    Name of the Student <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="profile-student-name"
                    autoComplete="name"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Enter your full name"
                    className={inputClass}
                  />
                </div>

                {/* Always-required Graduation / Education Level */}
                <div>
                  <span className="block text-xs font-bold text-slate-800">
                    Graduation / Education Level <span className="text-rose-600">*</span>
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {EDUCATION_LEVELS.map(({ value, label, hint, icon: Icon }) => {
                      const active = educationLevel === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setEducationLevel(value);
                            setError(null);
                          }}
                          className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 text-center transition ${
                            active
                              ? "border-indigo-600 bg-indigo-50 text-indigo-900 shadow-sm"
                              : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                          }`}
                        >
                          <Icon className={`h-5 w-5 ${active ? "text-indigo-600" : "text-slate-500"}`} />
                          <span className="mt-1 text-xs font-extrabold">{label}</span>
                          <span className="text-[10px] font-medium text-slate-500">{hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Conditional Fields: School */}
                {educationLevel === "school" && (
                  <div className="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/55 p-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="school-name" className="text-xs font-bold text-slate-800">
                        School Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="school-name"
                        required
                        maxLength={180}
                        value={institutionName}
                        onChange={(event) => setInstitutionName(event.target.value)}
                        placeholder="Enter your school name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="school-board" className="text-xs font-bold text-slate-800">
                        Board <span className="text-rose-600">*</span>
                      </label>
                      <select
                        id="school-board"
                        value={schoolBoard}
                        onChange={(event) => {
                          const board = event.target.value as SchoolBoard;
                          setSchoolBoard(board);
                          if ((board === "CBSE" || board === "ICSE") && schoolClass === "5") {
                            setSchoolClass("6");
                          }
                        }}
                        className={inputClass}
                      >
                        {SCHOOL_BOARD_OPTIONS.map((item) => (
                          <option key={item.value} value={item.value}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="school-class" className="text-xs font-bold text-slate-800">
                        Class <span className="text-rose-600">*</span>
                      </label>
                      <select
                        id="school-class"
                        value={schoolClass}
                        onChange={(event) => setSchoolClass(event.target.value)}
                        className={inputClass}
                      >
                        {schoolClassOptions.map((c) => (
                          <option key={c} value={c}>Class {c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Conditional Fields: Intermediate */}
                {educationLevel === "inter" && (
                  <div className="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/55 p-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="inter-college" className="text-xs font-bold text-slate-800">
                        Junior College Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="inter-college"
                        required
                        maxLength={180}
                        value={institutionName}
                        onChange={(event) => setInstitutionName(event.target.value)}
                        placeholder="Enter your junior college name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="inter-board" className="text-xs font-bold text-slate-800">
                        Intermediate Board
                      </label>
                      <select id="inter-board" value={interBoard} onChange={(e) => setInterBoard(e.target.value as InterBoard)} className={inputClass}>
                        <option value="TGBIE">TGBIE (Telangana)</option>
                        <option value="BIEAP">BIEAP (Andhra Pradesh)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inter-year" className="text-xs font-bold text-slate-800">
                        Year
                      </label>
                      <select id="inter-year" value={interYear} onChange={(e) => setInterYear(e.target.value)} className={inputClass}>
                        <option value="1">1st Year</option>
                        <option value="2">2nd Year</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inter-group" className="text-xs font-bold text-slate-800">
                        Stream / Group <span className="text-rose-600">*</span>
                      </label>
                      <select id="inter-group" value={interGroup} onChange={(e) => setInterGroup(e.target.value as InterGroup)} className={inputClass}>
                        {INTER_GROUPS.map((grp) => (
                          <option key={grp} value={grp}>{grp}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inter-tenth-pct" className="text-xs font-bold text-slate-800">
                        10th Pass Percentage (%) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="inter-tenth-pct"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        required
                        value={tenthPercentage}
                        onChange={(e) => setTenthPercentage(e.target.value)}
                        placeholder="e.g. 92.5"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="inter-tenth-board" className="text-xs font-bold text-slate-800">
                        10th Board <span className="text-rose-600">*</span>
                      </label>
                      <select id="inter-tenth-board" value={tenthBoard} onChange={(e) => setTenthBoard(e.target.value)} className={inputClass}>
                        {TENTH_BOARD_OPTIONS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inter-tenth-ht" className="text-xs font-bold text-slate-800">
                        10th Hall Ticket Number <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="inter-tenth-ht"
                        required
                        maxLength={40}
                        value={tenthHallTicket}
                        onChange={(e) => setTenthHallTicket(e.target.value)}
                        placeholder="e.g. 2401123456"
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}

                {/* Conditional Fields: B.Tech */}
                {educationLevel === "btech" && (
                  <div className="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/55 p-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="btech-college" className="text-xs font-bold text-slate-800">
                        College / University Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="btech-college"
                        required
                        maxLength={180}
                        value={institutionName}
                        onChange={(e) => setInstitutionName(e.target.value)}
                        placeholder="Enter your engineering college name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="btech-tenth-pct" className="text-xs font-bold text-slate-800">
                        10th Pass Percentage (%) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="btech-tenth-pct"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        required
                        value={tenthPercentage}
                        onChange={(e) => setTenthPercentage(e.target.value)}
                        placeholder="e.g. 94.0"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="btech-tenth-board" className="text-xs font-bold text-slate-800">
                        10th Board <span className="text-rose-600">*</span>
                      </label>
                      <select id="btech-tenth-board" value={tenthBoard} onChange={(e) => setTenthBoard(e.target.value)} className={inputClass}>
                        {TENTH_BOARD_OPTIONS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="btech-tenth-ht" className="text-xs font-bold text-slate-800">
                        10th Hall Ticket Number <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="btech-tenth-ht"
                        required
                        maxLength={40}
                        value={tenthHallTicket}
                        onChange={(e) => setTenthHallTicket(e.target.value)}
                        placeholder="e.g. 2201123456"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="btech-inter-pct" className="text-xs font-bold text-slate-800">
                        Inter Percentage (%) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="btech-inter-pct"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        required
                        value={interPercentage}
                        onChange={(e) => setInterPercentage(e.target.value)}
                        placeholder="e.g. 91.2"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="btech-branch" className="text-xs font-bold text-slate-800">
                        Branch <span className="text-rose-600">*</span>
                      </label>
                      <select id="btech-branch" value={engBranch} onChange={(e) => setEngBranch(e.target.value)} className={inputClass}>
                        {BTECH_BRANCHES.map((branch) => (
                          <option key={branch} value={branch}>{branch}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="btech-regulation" className="text-xs font-bold text-slate-800">
                        Regulation
                      </label>
                      <select id="btech-regulation" value={engRegulation} onChange={(e) => setEngRegulation(e.target.value)} className={inputClass}>
                        {ENGINEERING_REGULATION_OPTIONS.map((reg) => (
                          <option key={reg.value} value={reg.value}>{reg.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="btech-year" className="text-xs font-bold text-slate-800">Year</label>
                      <select id="btech-year" value={engYear} onChange={(e) => setEngYear(e.target.value)} className={inputClass}>
                        <option value="1">1st Year</option>
                        <option value="2">2nd Year</option>
                        <option value="3">3rd Year</option>
                        <option value="4">4th Year</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="btech-sem" className="text-xs font-bold text-slate-800">Semester</label>
                      <select id="btech-sem" value={engSemester} onChange={(e) => setEngSemester(e.target.value)} className={inputClass}>
                        <option value="1">Semester 1</option>
                        <option value="2">Semester 2</option>
                      </select>
                    </div>

                    {/* Competitive exam toggle */}
                    <div className="sm:col-span-2 rounded-xl border border-indigo-200 bg-white/90 p-3">
                      <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-bold text-slate-800">
                        <span>Did you write any competitive exam (EAPCET / JEE / etc.)?</span>
                        <input
                          type="checkbox"
                          checked={wroteCompetitiveExam}
                          onChange={(e) => setWroteCompetitiveExam(e.target.checked)}
                          className="h-5 w-5 shrink-0 accent-indigo-600"
                        />
                      </label>
                      {wroteCompetitiveExam && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div>
                            <label htmlFor="comp-exam-name" className="text-xs font-bold text-slate-700">
                              Competitive Exam Name <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id="comp-exam-name"
                              required
                              maxLength={80}
                              value={competitiveExamName}
                              onChange={(e) => setCompetitiveExamName(e.target.value)}
                              placeholder="e.g. TG EAPCET, JEE Main"
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label htmlFor="comp-exam-score" className="text-xs font-bold text-slate-700">
                              Score / Rank <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id="comp-exam-score"
                              required
                              maxLength={80}
                              value={competitiveExamScore}
                              onChange={(e) => setCompetitiveExamScore(e.target.value)}
                              placeholder="e.g. Rank 8,420 / 95 percentile"
                              className={inputClass}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Conditional Fields: Degree / Other */}
                {educationLevel === "degree_other" && (
                  <div className="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/55 p-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="degree-college" className="text-xs font-bold text-slate-800">
                        College / University Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="degree-college"
                        required
                        maxLength={180}
                        value={institutionName}
                        onChange={(e) => setInstitutionName(e.target.value)}
                        placeholder="Enter your college or university name"
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="degree-course" className="text-xs font-bold text-slate-800">
                        Course / Degree <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="degree-course"
                        required
                        maxLength={120}
                        value={customCourse}
                        onChange={(e) => setCustomCourse(e.target.value)}
                        placeholder="e.g. B.Sc Computer Science, B.Com, BCA"
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}

                {/* Preferred medium / language */}
                <div>
                  <label htmlFor="study-language" className="text-xs font-bold text-slate-800">
                    Preferred Medium / Language
                  </label>
                  <select
                    id="study-language"
                    value={preferredLanguage}
                    onChange={(event) => setPreferredLanguage(event.target.value as LanguageCode)}
                    className={inputClass}
                  >
                    {LANGUAGE_CHOICES.map((lang) => (
                      <option key={lang.value} value={lang.value}>{lang.label}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-orange-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-indigo-900/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {loading ? (
                    "Saving your profile..."
                  ) : (
                    <>
                      Save &amp; Enter VidyaSetu <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </section>
        </form>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800 shadow-md">
            {error}
          </div>
        )}

        <footer className="mt-6 text-center text-xs font-medium text-indigo-100/90">
          <GraduationCap className="mr-1 inline h-4 w-4 text-amber-300" />
          VidyaSetu — Built for School, Intermediate, B.Tech &amp; Competitive Exam Students
        </footer>
      </div>
    </main>
  );
}
