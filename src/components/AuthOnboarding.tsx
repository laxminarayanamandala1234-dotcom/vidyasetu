"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Mail,
  UserRound,
  UsersRound,
} from "lucide-react";
import type {
  CompetitiveTrack,
  InterBoard,
  InterGroup,
  LanguageCode,
  SchoolBoard,
  StreamType,
  StudentProfile,
} from "@/lib/types";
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

const inputClass =
  "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100";

function RegistrationCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-white/40 bg-white/95 p-4 text-slate-900 shadow-2xl backdrop-blur-md sm:p-6">
      <header className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="flex items-center gap-2 text-xs font-extrabold tracking-[0.12em] text-slate-800">
          <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </h2>
      </header>
      {children}
    </section>
  );
}

function courseValue(profile: StudentProfile | null): string {
  if (!profile) return "CSE";
  if (profile.stream === "school") return profile.schoolClass;
  if (profile.stream === "inter") return profile.interGroup;
  return profile.engBranch;
}

export function AuthOnboarding({ existingProfile, onComplete }: AuthOnboardingProps) {
  const [emailVerified, setEmailVerified] = useState(Boolean(existingProfile));
  const [email, setEmail] = useState(existingProfile?.email || "");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(1);

  const [fullName, setFullName] = useState(existingProfile?.fullName || "");
  const [dateOfBirth, setDateOfBirth] = useState(existingProfile?.dateOfBirth || "");
  const [gender, setGender] = useState(existingProfile?.gender || "");
  const [guardianName, setGuardianName] = useState(existingProfile?.guardianName || "");
  const [guardianContact, setGuardianContact] = useState(existingProfile?.guardianContact || "");
  const [username, setUsername] = useState(existingProfile?.username || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(Boolean(existingProfile?.onboardingCompleted));

  const [stream, setStream] = useState<StreamType>(existingProfile?.stream || "engineering");
  const [courseGroupClass, setCourseGroupClass] = useState(courseValue(existingProfile));
  const [institutionName, setInstitutionName] = useState(existingProfile?.institutionName || "");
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
    if (resendTimer <= 0) return;
    const timer = window.setTimeout(() => setResendTimer((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendTimer]);

  function setEducationLevel(nextStream: StreamType) {
    setStream(nextStream);
    if (nextStream === "school") {
      const nextClass = (schoolBoard === "CBSE" || schoolBoard === "ICSE") && schoolClass === "5" ? "6" : schoolClass;
      setSchoolClass(nextClass);
      setCourseGroupClass(nextClass);
    } else if (nextStream === "inter") {
      setCourseGroupClass(interGroup);
    } else {
      setCourseGroupClass(engBranch);
    }
  }

  function setCourseValue(value: string) {
    setCourseGroupClass(value);
    if (stream === "school" && ["5", "6", "7", "8", "9", "10"].includes(value)) {
      setSchoolClass(value);
    } else if (stream === "inter" && INTER_GROUPS.includes(value as InterGroup)) {
      setInterGroup(value as InterGroup);
    } else if (stream === "engineering" && BTECH_BRANCHES.includes(value as typeof BTECH_BRANCHES[number])) {
      setEngBranch(value);
    }
  }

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
      if (profile.onboardingCompleted) {
        onComplete(profile);
        return;
      }

      setEmail(profile.email);
      setFullName(profile.fullName);
      setDateOfBirth(profile.dateOfBirth || "");
      setGender(profile.gender || "");
      setGuardianName(profile.guardianName || "");
      setGuardianContact(profile.guardianContact || "");
      setUsername(profile.username || "");
      setStream(profile.stream);
      setSchoolBoard(profile.schoolBoard || "TS");
      setSchoolClass(profile.schoolClass || "10");
      setInterBoard(profile.interBoard || "TGBIE");
      setInterYear(profile.interYear || "1");
      setInterGroup(profile.interGroup || "MPC");
      setEngRegulation(profile.engRegulation || "JNTUH-R25");
      setEngYear(profile.engYear || "1");
      setEngSemester(profile.engSemester || "1");
      setEngBranch(profile.engBranch || "CSE");
      setCourseGroupClass(courseValue(profile));
      setCurrentStep(1);
      setEmailVerified(true);
    } catch {
      setError("Verification failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveOnboarding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailVerified) {
      if (otpSent) await handleVerifyOtp();
      else await handleRequestOtp();
      return;
    }
    if (currentStep !== 4) return;

    setError(null);
    const courseBranch =
      stream === "school"
        ? `Class ${schoolClass}`
        : stream === "inter"
          ? `${interGroup} Group`
          : `B.Tech ${engBranch}`;
    const payload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      dateOfBirth,
      gender,
      guardianName: guardianName.trim(),
      guardianContact: guardianContact.trim(),
      username: username.trim(),
      ...(password ? { password } : {}),
      termsAccepted,
      institutionName: institutionName.trim(),
      courseBranch,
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
    };
    setLoading(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { ok?: boolean; profile?: StudentProfile; error?: string };
      if (!response.ok || !data.profile) {
        setError(data.error || "Could not save your registration. Please retry.");
        return;
      }
      setPassword("");
      onComplete(data.profile);
    } catch {
      setError("Could not save your registration. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  const schoolClassOptions =
    schoolBoard === "CBSE" || schoolBoard === "ICSE"
      ? ["6", "7", "8", "9", "10"]
      : ["5", "6", "7", "8", "9", "10"];
  const yearOptions =
    stream === "school"
      ? schoolClassOptions
      : stream === "inter"
        ? ["1", "2"]
        : ["1", "2", "3", "4"];
  const currentYear = stream === "school" ? schoolClass : stream === "inter" ? interYear : engYear;
  const passwordRequired = !existingProfile?.onboardingCompleted;
  const canContinue =
    currentStep === 1
      ? Boolean(fullName.trim() && dateOfBirth && gender)
      : currentStep === 2
        ? Boolean(guardianName.trim() && guardianContact.trim())
        : currentStep === 3
          ? Boolean(institutionName.trim() && courseGroupClass && currentYear && (stream !== "engineering" || engSemester))
          : false;
  const stepLabels = [
    "Personal Information",
    "Guardian Information",
    "Academic Information",
    "Account Security",
  ];

  return (
    <main className="registration-light relative isolate min-h-dvh w-full overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 scale-105 bg-[url('/registration-banner.png')] bg-cover bg-center bg-no-repeat blur-md" />
        <div className="absolute inset-0 bg-amber-500/10 mix-blend-soft-light" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/55 via-slate-900/45 to-slate-950/70" />
      </div>

      <div className="relative h-36 w-full overflow-hidden sm:h-48 lg:h-56">
        <Image
          src="/registration-banner.png"
          alt="VidyaSetu student registration — Dream, Learn, Achieve"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-950/5 to-slate-950/35" />
      </div>

      <div className="mx-auto w-full max-w-xl px-4 py-6 sm:px-6 sm:py-8">
        {emailVerified && (
          <nav aria-label="Registration progress" className="mb-5 rounded-2xl border border-slate-200 bg-white/90 px-3 py-4 shadow-sm sm:px-5">
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={currentStep}
              aria-valuetext={`Step ${currentStep} of 4: ${stepLabels[currentStep - 1]}`}
              className="grid grid-cols-4 gap-2"
            >
              {stepLabels.map((label, index) => (
                <span
                  key={label}
                  aria-hidden="true"
                  className={`h-1.5 rounded-full ${currentStep >= index + 1 ? "bg-indigo-600" : "bg-slate-200"}`}
                />
              ))}
            </div>
            <ol className="mt-3 grid grid-cols-4 gap-1">
              {stepLabels.map((label, index) => (
                <li
                  key={label}
                  aria-current={currentStep === index + 1 ? "step" : undefined}
                  className={`min-w-0 text-center text-[9px] font-semibold leading-tight sm:text-[11px] ${
                    currentStep === index + 1 ? "text-indigo-700" : "text-slate-500"
                  }`}
                >
                  <span className="sm:hidden">Step {index + 1}</span>
                  <span className="hidden sm:inline">{label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-center text-xs font-semibold text-indigo-700 sm:hidden">
              {stepLabels[currentStep - 1]}
            </p>
          </nav>
        )}

        <form
          onSubmit={(event) => void handleSaveOnboarding(event)}
          className="min-w-0"
        >
          {(!emailVerified || currentStep === 1) && (
          <RegistrationCard title={emailVerified ? "Personal Information" : "Verify Email"} icon={emailVerified ? UserRound : Mail}>
            <div className="space-y-4">
              <div>
                <label htmlFor="registration-email" className="text-xs font-bold text-slate-700">Email Address</label>
                <input
                  id="registration-email"
                  type="email"
                  autoComplete="email"
                  required
                  readOnly={emailVerified}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setOtpSent(false);
                    setOtpCode("");
                    setDevOtp(null);
                    setError(null);
                  }}
                  placeholder="you@example.com"
                  className={`${inputClass} ${emailVerified ? "bg-emerald-50 text-emerald-900" : ""}`}
                />
              </div>

              {!emailVerified && (
                <>
                  {otpSent ? (
                    <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
                      <p className="text-xs leading-relaxed text-indigo-900">
                        <Mail className="mr-1 inline h-3.5 w-3.5" />
                        Enter the 6-digit code sent to <strong>{email}</strong>.
                      </p>
                      {devOtp && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          Local development verification code: <strong className="font-mono">{devOtp}</strong>
                        </p>
                      )}
                      <label htmlFor="registration-otp" className="text-xs font-bold text-slate-700">
                        Email verification code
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
                        className={`${inputClass} text-center font-mono text-lg tracking-[0.35em]`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtpCode("");
                            setDevOtp(null);
                            setError(null);
                          }}
                          className="font-semibold text-slate-500 hover:text-slate-800"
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
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-500">
                      Verify your email to unlock the student profile and account setup cards.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={loading || (otpSent && otpCode.length !== 6)}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {loading ? (
                      "Please wait..."
                    ) : otpSent ? (
                      <><CheckCircle2 className="h-4 w-4" /> Verify Email OTP</>
                    ) : (
                      <><KeyRound className="h-4 w-4" /> Send Verification OTP</>
                    )}
                  </button>
                </>
              )}

              {emailVerified && (
                <>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="mr-1 inline h-4 w-4" /> Verified email
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="registration-name" className="text-xs font-bold text-slate-700">Full Name</label>
                      <input
                        id="registration-name"
                        autoComplete="name"
                        required
                        maxLength={120}
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="Your full name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="registration-dob" className="text-xs font-bold text-slate-700">Date of Birth</label>
                      <input
                        id="registration-dob"
                        type="date"
                        required
                        max={new Date().toISOString().slice(0, 10)}
                        value={dateOfBirth}
                        onChange={(event) => setDateOfBirth(event.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="registration-gender" className="text-xs font-bold text-slate-700">Gender</label>
                      <select
                        id="registration-gender"
                        required
                        value={gender}
                        onChange={(event) => setGender(event.target.value)}
                        className={inputClass}
                      >
                        <option value="" disabled>Select gender</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="other">Other</option>
                        <option value="prefer_not_to_say">Prefer not to say</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canContinue}
                    onClick={() => {
                      setError(null);
                      setCurrentStep(2);
                    }}
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next: Guardian Info
                  </button>
                </>
              )}
            </div>
          </RegistrationCard>
          )}

          {emailVerified && currentStep === 2 && <RegistrationCard title="Guardian Information" icon={UsersRound}>
            <div className="grid gap-3">
              <div>
                <label htmlFor="guardian-name" className="text-xs font-bold text-slate-700">Parent / Guardian Name</label>
                <input
                  id="guardian-name"
                  required
                  maxLength={120}
                  value={guardianName}
                  onChange={(event) => setGuardianName(event.target.value)}
                  placeholder="Parent or guardian full name"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="guardian-contact" className="text-xs font-bold text-slate-700">Guardian Contact Number</label>
                <input
                  id="guardian-contact"
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={32}
                  value={guardianContact}
                  onChange={(event) => setGuardianContact(event.target.value)}
                  placeholder="Phone number with country code"
                  className={inputClass}
                />
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Used only as the guardian contact on your student profile; it is not used for OTP login.
              </p>
              <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setCurrentStep(1);
                  }}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!canContinue}
                  onClick={() => {
                    setError(null);
                    setCurrentStep(3);
                  }}
                  className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next: Academic Info
                </button>
              </div>
            </div>
          </RegistrationCard>
          }

          {emailVerified && currentStep === 3 && <RegistrationCard title="Academic Information" icon={GraduationCap}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="education-level" className="text-xs font-bold text-slate-700">Education Level</label>
                <select
                  id="education-level"
                  value={stream}
                  onChange={(event) => setEducationLevel(event.target.value as StreamType)}
                  className={inputClass}
                >
                  <option value="school">School</option>
                  <option value="inter">Intermediate</option>
                  <option value="engineering">Undergraduate</option>
                </select>
              </div>
              <div>
                <label htmlFor="course-group-class" className="text-xs font-bold text-slate-700">Course / Group / Class</label>
                <select
                  id="course-group-class"
                  required
                  value={courseGroupClass}
                  onChange={(event) => setCourseValue(event.target.value)}
                  className={inputClass}
                >
                  {stream === "school"
                    ? schoolClassOptions.map((value) => (
                      <option key={value} value={value}>Class {value}</option>
                    ))
                    : stream === "inter"
                      ? INTER_GROUPS.map((value) => <option key={value} value={value}>{value}</option>)
                      : BTECH_BRANCHES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="institution-name" className="text-xs font-bold text-slate-700">
                  College / School / University Name
                </label>
                <input
                  id="institution-name"
                  required
                  maxLength={180}
                  value={institutionName}
                  onChange={(event) => setInstitutionName(event.target.value)}
                  placeholder="Name of your institution"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="current-year" className="text-xs font-bold text-slate-700">Current Year</label>
                <select
                  id="current-year"
                  value={currentYear}
                  onChange={(event) => {
                    if (stream === "school") {
                      setSchoolClass(event.target.value);
                      setCourseGroupClass(event.target.value);
                    } else if (stream === "inter") {
                      setInterYear(event.target.value);
                    } else {
                      setEngYear(event.target.value);
                    }
                  }}
                  className={inputClass}
                >
                  {yearOptions.map((value) => (
                    <option key={value} value={value}>
                      {stream === "school" ? `Class ${value}` : `${value}${value === "1" ? "st" : value === "2" ? "nd" : value === "3" ? "rd" : "th"} Year`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="current-semester" className="text-xs font-bold text-slate-700">Semester</label>
                <select
                  id="current-semester"
                  value={stream === "engineering" ? engSemester : ""}
                  disabled={stream !== "engineering"}
                  onChange={(event) => setEngSemester(event.target.value)}
                  className={inputClass}
                >
                  {stream === "engineering" ? (
                    <>
                      <option value="1">Semester 1</option>
                      <option value="2">Semester 2</option>
                    </>
                  ) : (
                    <option value="">Not applicable</option>
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="curriculum-board" className="text-xs font-bold text-slate-700">
                  {stream === "school" ? "School Board" : stream === "inter" ? "Intermediate Board" : "Regulation"}
                </label>
                <select
                  id="curriculum-board"
                  value={stream === "school" ? schoolBoard : stream === "inter" ? interBoard : engRegulation}
                  onChange={(event) => {
                    if (stream === "school") {
                      const board = event.target.value as SchoolBoard;
                      setSchoolBoard(board);
                      if ((board === "CBSE" || board === "ICSE") && schoolClass === "5") {
                        setSchoolClass("6");
                        setCourseGroupClass("6");
                      }
                    }
                    else if (stream === "inter") setInterBoard(event.target.value as InterBoard);
                    else setEngRegulation(event.target.value);
                  }}
                  className={inputClass}
                >
                  {stream === "school" ? (
                    SCHOOL_BOARD_OPTIONS.map((board) => (
                      <option key={board.value} value={board.value}>{board.label}</option>
                    ))
                  ) : stream === "inter" ? (
                    <>
                      <option value="TGBIE">TGBIE (Telangana)</option>
                      <option value="BIEAP">BIEAP (Andhra Pradesh)</option>
                    </>
                  ) : (
                    ENGINEERING_REGULATION_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="competitive-track" className="text-xs font-bold text-slate-700">Exam Track</label>
                <select
                  id="competitive-track"
                  value={competitiveTrack}
                  onChange={(event) => setCompetitiveTrack(event.target.value as CompetitiveTrack)}
                  className={inputClass}
                >
                  <option value="none">Primary stream only</option>
                  {COMPETITIVE_EXAM_DEFINITIONS.map((exam) => (
                    <option key={exam.track} value={exam.track}>{exam.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="study-language" className="text-xs font-bold text-slate-700">Study Language</label>
                <select
                  id="study-language"
                  value={preferredLanguage}
                  onChange={(event) => setPreferredLanguage(event.target.value as LanguageCode)}
                  className={inputClass}
                >
                  <option value="en">English</option>
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep(2);
                }}
                className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!canContinue}
                onClick={() => {
                  setError(null);
                  setCurrentStep(4);
                }}
                className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next: Account Security
              </button>
            </div>
          </RegistrationCard>
          }

          {emailVerified && currentStep === 4 && <RegistrationCard title="Account Security" icon={KeyRound}>
            <div className="space-y-3">
              <div>
                <label htmlFor="account-username" className="text-xs font-bold text-slate-700">Create Username</label>
                <input
                  id="account-username"
                  autoComplete="username"
                  required={!existingProfile?.username}
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_.]{3,32}"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="3–32 letters, numbers, dots, or underscores"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="account-password" className="text-xs font-bold text-slate-700">Create Password</label>
                <div className="relative">
                  <input
                    id="account-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required={passwordRequired}
                    minLength={passwordRequired ? 8 : undefined}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={passwordRequired ? "At least 8 characters" : "Leave blank to keep current password"}
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-1 my-1 inline-flex w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">Your password is stored as a one-way hash.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="daily-study-hours" className="text-xs font-bold text-slate-700">Daily Study Hours</label>
                  <input
                    id="daily-study-hours"
                    type="number"
                    min={1}
                    max={14}
                    required
                    value={dailyStudyHours}
                    onChange={(event) => setDailyStudyHours(Number(event.target.value))}
                    className={inputClass}
                  />
                </div>
                <label className="flex min-h-11 items-center gap-2 self-end rounded-xl border border-slate-200 px-3 py-2 text-xs leading-relaxed text-slate-700">
                  <input
                    type="checkbox"
                    required={!existingProfile?.onboardingCompleted}
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="h-4 w-4 shrink-0 accent-indigo-600"
                  />
                  <span>I agree to the Terms &amp; Conditions and Privacy Policy.</span>
                </label>
              </div>
              <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setCurrentStep(3);
                  }}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-orange-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-900/15 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-1"
                >
                  {loading ? (
                    "Saving your registration..."
                  ) : (
                    <>Save &amp; Complete Registration <BookOpen className="h-4 w-4" /></>
                  )}
                </button>
              </div>
            </div>
          </RegistrationCard>
          }
        </form>

        {error && (
          <div role="alert" className="mx-auto mt-4 max-w-xl rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm font-medium text-rose-700 shadow-sm">
            {error}
          </div>
        )}
        <footer className="mt-6 text-center text-xs font-medium text-slate-200">
          <GraduationCap className="mr-1 inline h-4 w-4 text-indigo-600" />
          A brighter learning journey starts here.
        </footer>
      </div>
    </main>
  );
}
