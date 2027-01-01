"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { CompetitiveTrack, InterBoard, InterGroup, LanguageCode, SchoolBoard, StreamType, StudentProfile } from "@/lib/types";
import {
  BTECH_BRANCHES,
  COMPETITIVE_EXAM_DEFINITIONS,
  ENGINEERING_REGULATION_OPTIONS,
  INTER_GROUPS,
  SCHOOL_BOARD_OPTIONS,
} from "@/data/academic-catalog";

interface AuthOnboardingProps {
  existingProfile: StudentProfile | null;
  onComplete: (profile: StudentProfile) => void;
}

export function AuthOnboarding({ existingProfile, onComplete }: AuthOnboardingProps) {
  const [step, setStep] = useState<"auth" | "onboarding">(existingProfile ? "onboarding" : "auth");
  const [channel, setChannel] = useState<"email" | "mobile">("email");
  const [identifier, setIdentifier] = useState("");
  const [secondaryContact, setSecondaryContact] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [isLocalDev, setIsLocalDev] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = useState(false);

  // Onboarding / Auto-filled profile state
  const [fullName, setFullName] = useState(existingProfile?.fullName || "");
  const [email, setEmail] = useState(existingProfile?.email || "");
  const [mobile, setMobile] = useState(existingProfile?.mobile || "");
  const [stream, setStream] = useState<StreamType>(existingProfile?.stream || "engineering");
  const [schoolBoard, setSchoolBoard] = useState<SchoolBoard>(existingProfile?.schoolBoard || "TS");
  const [schoolClass, setSchoolClass] = useState(existingProfile?.schoolClass || "10");
  const [interBoard, setInterBoard] = useState<InterBoard>(existingProfile?.interBoard || "TGBIE");
  const [interYear, setInterYear] = useState(existingProfile?.interYear || "1");
  const [interGroup, setInterGroup] = useState<InterGroup>(existingProfile?.interGroup || "MPC");
  const [engRegulation, setEngRegulation] = useState(existingProfile?.engRegulation || "JNTUH-R25");
  const [engYear, setEngYear] = useState(existingProfile?.engYear || "1");
  const [engSemester, setEngSemester] = useState(existingProfile?.engSemester || "1");
  const [engBranch, setEngBranch] = useState(existingProfile?.engBranch || "CSE");
  const [competitiveTrack, setCompetitiveTrack] = useState<CompetitiveTrack>(
    existingProfile?.competitiveTrack || "none"
  );
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    existingProfile?.preferredLanguage || "en"
  );
  const [dailyStudyHours, setDailyStudyHours] = useState(existingProfile?.dailyStudyHours || 4);

  useEffect(() => {
    setIsLocalDev(
      process.env.NODE_ENV === "development" &&
        ["localhost", "127.0.0.1", "::1", "[::1]"].includes(window.location.hostname)
    );
  }, []);

  useEffect(() => {
    if ((schoolBoard === "CBSE" || schoolBoard === "ICSE") && schoolClass === "5") {
      setSchoolClass("6");
    }
  }, [schoolBoard, schoolClass]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDevOtp(null);
    setLoading(true);
    try {
      const res = await fetch(channel === "mobile" ? "/api/auth/send-phone-otp" : "/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          channel === "mobile"
            ? { phone: identifier }
            : { channel, identifier, purpose: "auth" }
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        resendCooldownSeconds?: number;
        devOtp?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to send OTP.");
        return;
      }
      setOtpSent(true);
      setOtpCode("");
      setDevOtp(data.devOtp || null);
      setResendTimer(data.resendCooldownSeconds || 30);
    } catch {
      setError("Network error requesting OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleContinueAsGuest() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/dev-guest", { method: "POST" });
      const data = (await res.json()) as { profile?: StudentProfile; error?: string };
      if (!res.ok || !data.profile) {
        setError(data.error || "Could not start a guest session.");
        return;
      }
      onComplete(data.profile);
    } catch {
      setError("Could not start a guest session.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(channel === "mobile" ? "/api/auth/verify-phone-otp" : "/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          channel === "mobile"
            ? { phone: identifier, otp: otpCode }
            : { channel, identifier, otp: otpCode, secondaryContact }
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        autoFilled?: boolean;
        profile?: StudentProfile;
      };
      if (!res.ok || !data.profile) {
        setError(data.error || "Invalid OTP.");
        return;
      }

      const p = data.profile;
      if (p.onboardingCompleted) {
        onComplete(p);
        return;
      }

      // Populate auto-filled profile fields for review
      setFullName(p.fullName);
      setEmail(p.email);
      setMobile(p.mobile);
      setStream(p.stream);
      setSchoolBoard(p.schoolBoard || "TS");
      setInterBoard(p.interBoard || "TGBIE");
      setInterGroup(p.interGroup || "MPC");
      setAutoFilledNotice(Boolean(data.autoFilled));
      setStep("onboarding");
    } catch {
      setError("Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          mobile,
          stream,
          schoolBoard,
          schoolClass,
          interBoard,
          interYear,
          interGroup,
          engRegulation,
          engYear,
          engSemester,
          engBranch,
          competitiveTrack,
          preferredLanguage,
          dailyStudyHours,
          onboardingCompleted: true,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; profile?: StudentProfile; error?: string };
      if (!res.ok || !data.profile) {
        setError(data.error || "Failed to save study profile.");
        return;
      }
      onComplete(data.profile);
    } catch {
      setError("Failed to save profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col justify-center px-3 py-6 sm:px-4 sm:py-8">
      <div className="grid gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Hero Pitch */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Multi-User Isolated Student Workspace
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Vidya<span className="text-indigo-600">Setu</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            One distraction-free platform for <strong>School (Classes 5–10)</strong>,{" "}
            <strong>Intermediate (1st & 2nd Year)</strong>, <strong>JEE / EAMCET / NEET</strong>, and{" "}
            <strong>B.Tech JNTUH R25</strong> — with scoped notes, visual diagrams, step-by-step code traces,
            multilingual voice chat, and WhatsApp sharing.
          </p>
          <div className="hidden grid-cols-2 gap-3 text-xs sm:grid">
            {[
              { title: "Strict Syllabus Scope", desc: "Only your selected class / JNTUH R25 sem" },
              { title: "EN • తెలుగు • हिन्दी", desc: "Multilingual chat & read-aloud" },
              { title: "Smart Focus Planner", desc: "Timetable + Pomodoro + Weak Topics" },
              { title: "One-Tap WhatsApp", desc: "Share notes, plans, code & scores" },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                <div className="font-bold text-slate-900">{item.title}</div>
                <div className="mt-0.5 text-slate-500">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Card */}
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:p-6 lg:col-span-7">
          {step === "auth" ? (
            <div>
              <div className="mb-5">
                <h2 className="text-xl font-bold text-slate-900">Sign Up or Log In with OTP</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Each student gets an isolated session, personal planner, weak-topic queue & leaderboard rank.
                </p>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setChannel("email");
                    setOtpSent(false);
                    setIdentifier("");
                    setOtpCode("");
                    setDevOtp(null);
                    setResendTimer(0);
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                    channel === "email" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Mail className="h-4 w-4" /> Email OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChannel("mobile");
                    setOtpSent(false);
                    setIdentifier("");
                    setOtpCode("");
                    setDevOtp(null);
                    setResendTimer(0);
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                    channel === "mobile" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Phone className="h-4 w-4" /> Phone OTP
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {channel === "email" ? "Student Email Address" : "10-Digit Indian Mobile Number"}
                    </label>
                    {channel === "mobile" ? (
                      <div className="flex">
                        <span className="inline-flex items-center rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-600">
                          +91
                        </span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          required
                          pattern="[6-9][0-9]{9}"
                          maxLength={10}
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          placeholder="9876543210"
                          title="Enter a valid 10-digit Indian mobile number"
                          className="w-full rounded-r-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        />
                      </div>
                    ) : (
                      <input
                        type="email"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. sriya.reddy@gmail.com"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />
                    )}
                  </div>

                  {channel === "email" && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Optional Mobile Number (linked to profile)
                      </label>
                      <input
                        type="tel"
                        value={secondaryContact}
                        onChange={(e) => setSecondaryContact(e.target.value)}
                        placeholder="9876543210"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4" />
                    {loading ? "Sending OTP..." : "Send Verification OTP"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    {devOtp ? "Dev OTP ready for" : "OTP sent to"}{" "}
                    <strong>{channel === "mobile" ? `+91${identifier}` : identifier}</strong>.
                  </div>
                  {devOtp && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      Dev Mode OTP: <strong className="font-mono tracking-wider">{devOtp}</strong>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Enter 6-Digit OTP</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="••••••"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="font-medium text-slate-500 hover:text-slate-800"
                    >
                      Change {channel}
                    </button>
                    <button
                      type="button"
                      disabled={resendTimer > 0 || loading}
                      onClick={handleRequestOtp}
                      className="font-semibold text-indigo-600 disabled:text-slate-400"
                    >
                      {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {loading ? "Verifying..." : "Verify OTP & Continue"}
                  </button>
                </form>
              )}
              {isLocalDev && (
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  disabled={loading}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-60"
                >
                  {loading ? "Opening guest session..." : "Continue as Guest / Skip Login (Dev)"}
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveOnboarding} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Complete Your Study Profile</h2>
                  <p className="text-xs text-slate-500">
                    Select your exact stream so VidyaSetu loads only your relevant syllabus & games.
                  </p>
                </div>
                {autoFilledNotice && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                    <Sparkles className="h-3 w-3" /> Auto-filled from Email
                  </span>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Mobile</label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Stream Selection */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Select Your Stream
                </label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { id: "school", label: "School", sub: "Classes 5th – 10th", icon: BookOpen },
                    { id: "inter", label: "Intermediate", sub: "Inter 1st & 2nd Year", icon: Sparkles },
                    { id: "engineering", label: "Engineering (B.Tech)", sub: "JNTUH R25 Syllabus", icon: GraduationCap },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = stream === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setStream(item.id as StreamType)}
                        className={`rounded-xl border-2 p-3 text-left transition ${
                          active
                            ? "border-indigo-600 bg-indigo-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <Icon className={`h-4 w-4 ${active ? "text-indigo-600" : "text-slate-500"}`} />
                        <div className="mt-1.5 text-sm font-bold text-slate-900">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Stream Details */}
              {stream === "school" && (
                <div className="grid gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">State Board</label>
                    <select
                      value={schoolBoard}
                      onChange={(e) => {
                        const nextBoard = e.target.value as SchoolBoard;
                        setSchoolBoard(nextBoard);
                        if ((nextBoard === "CBSE" || nextBoard === "ICSE") && schoolClass === "5") setSchoolClass("6");
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-700"
                    >
                      {SCHOOL_BOARD_OPTIONS.map((board) => (
                        <option key={board.value} value={board.value}>{board.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Select Class (5th – 10th)
                    </label>
                    <select
                      value={schoolClass}
                      onChange={(e) => setSchoolClass(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {(schoolBoard === "CBSE" || schoolBoard === "ICSE" ? ["6", "7", "8", "9", "10"] : ["5", "6", "7", "8", "9", "10"]).map((c) => (
                        <option key={c} value={c}>
                          Class {c}th
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {stream === "inter" && (
                <div className="grid gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Board</label>
                    <select
                      value={interBoard}
                      onChange={(e) => setInterBoard(e.target.value as InterBoard)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold text-indigo-700"
                    >
                      <option value="TGBIE">TGBIE (Telangana)</option>
                      <option value="BIEAP">BIEAP (Andhra Pradesh)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Inter Year</label>
                    <select
                      value={interYear}
                      onChange={(e) => setInterYear(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="1">Inter 1st Year</option>
                      <option value="2">Inter 2nd Year (2026–27)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Group</label>
                    <select
                      value={interGroup}
                      onChange={(e) => setInterGroup(e.target.value as InterGroup)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {INTER_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {stream === "engineering" && (
                <div className="grid gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Regulation</label>
                    <select
                      value={engRegulation}
                      onChange={(e) => setEngRegulation(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold text-indigo-700"
                    >
                      {ENGINEERING_REGULATION_OPTIONS.map((regulation) => (
                        <option key={regulation.value} value={regulation.value}>{regulation.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">B.Tech Year</label>
                    <select
                      value={engYear}
                      onChange={(e) => setEngYear(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="1">1st Year</option>
                      <option value="2">2nd Year</option>
                      <option value="3">3rd Year</option>
                      <option value="4">4th Year</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Semester</label>
                    <select
                      value={engSemester}
                      onChange={(e) => setEngSemester(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="1">Semester 1</option>
                      <option value="2">Semester 2</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Branch</label>
                    <select
                      value={engBranch}
                      onChange={(e) => setEngBranch(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {BTECH_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Competitive Exam Track</label>
                  <select
                    value={competitiveTrack}
                    onChange={(e) => setCompetitiveTrack(e.target.value as CompetitiveTrack)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="none">Primary Stream Only</option>
                    {COMPETITIVE_EXAM_DEFINITIONS.map((exam) => (
                      <option key={exam.track} value={exam.track}>{exam.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Chat & Voice Language</label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="te">తెలుగు (Telugu)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Daily Study Hours</label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={dailyStudyHours}
                    onChange={(e) => setDailyStudyHours(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <span>{loading ? "Saving Workspace..." : "Launch My VidyaSetu Workspace"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}