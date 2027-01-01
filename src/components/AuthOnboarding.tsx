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
  LockKeyhole,
  Mail,
  ShieldCheck,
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
  unlocked,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  unlocked: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className="relative min-w-0 rounded-2xl border border-white/80 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-6"
    >
      <header className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="flex items-center gap-2 text-xs font-extrabold tracking-[0.12em] text-slate-800">
          <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </h2>
        {!unlocked && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
            <LockKeyhole className="h-3 w-3" />
            Verify Email OTP to unlock
          </span>
        )}
      </header>
      <fieldset disabled={!unlocked} className={!unlocked ? "opacity-55" : ""}>
        {children}
      </fieldset>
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
  const registrationUnlocked = emailVerified;

  return (
    <main className="relative isolate min-h-dvh w-full overflow-x-hidden bg-gradient-to-br from-sky-100 via-indigo-50 to-orange-50 px-3 py-6 sm:px-6 sm:py-9">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-28 -top-28 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute -right-24 top-24 h-96 w-96 rounded-full bg-orange-200/35 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(71,85,105,0.08)_1px,transparent_0)] bg-[size:24px_24px]" />
        <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-36 w-full opacity-20 sm:h-52">
          <path d="M0 260h1440V138l-84 32v-48l-88 48V90l-105 62V52h-22v100l-80-40v58l-91-42v74l-105-55v-32h-32v32l-105 55v-74l-91 42v-58l-80 40V52h-22v100l-105-62v80l-88-48v48L0 138z" fill="#475569" />
          <path d="M557 260V84h326v176M600 119h52v42h-52zm92 0h52v42h-52zm92 0h52v42h-52zM600 184h52v42h-52zm92 0h52v42h-52zm92 0h52v42h-52z" fill="#fff" />
        </svg>
      </div>

      <div className="mx-auto w-full max-w-7xl">
        <header className="mb-6 flex flex-col items-center gap-3 text-center sm:mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2 shadow-sm backdrop-blur">
            <Image src="/vidyasetu-icon.svg" alt="" width={36} height={36} priority />
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Vidya<span className="text-indigo-600">Setu</span>
            </span>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-[0.12em] text-slate-900 sm:text-3xl">
              STUDENT REGISTRATION
            </h1>
            <p className="mt-2 text-sm font-medium text-slate-600 sm:text-base">
              Dream • Learn • Achieve — Your Journey to Success Begins Here
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
            <ShieldCheck className="h-4 w-4" />
            Secure email verification
          </div>
        </header>

        <form
          onSubmit={(event) => void handleSaveOnboarding(event)}
          className="grid min-w-0 grid-cols-1 items-stretch gap-4 md:grid-cols-2 md:gap-5"
        >
          <RegistrationCard title="PERSONAL INFORMATION" icon={UserRound} unlocked>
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
                </>
              )}
            </div>
          </RegistrationCard>

          <RegistrationCard title="GUARDIAN INFORMATION" icon={UsersRound} unlocked={registrationUnlocked}>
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
            </div>
          </RegistrationCard>

          <RegistrationCard title="ACADEMIC INFORMATION" icon={GraduationCap} unlocked={registrationUnlocked}>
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
          </RegistrationCard>

          <RegistrationCard title="ACCOUNT SECURITY" icon={KeyRound} unlocked={registrationUnlocked}>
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
              <button
                type="submit"
                disabled={!registrationUnlocked || loading}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-orange-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-900/15 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  "Saving your registration..."
                ) : (
                  <>Save &amp; Complete Registration <BookOpen className="h-4 w-4" /></>
                )}
              </button>
            </div>
          </RegistrationCard>
        </form>

        {error && (
          <div role="alert" className="mx-auto mt-4 max-w-3xl rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm font-medium text-rose-700 shadow-sm">
            {error}
          </div>
        )}
        <footer className="mt-6 text-center text-xs font-medium text-slate-500">
          <GraduationCap className="mr-1 inline h-4 w-4 text-indigo-600" />
          A brighter learning journey starts here.
        </footer>
      </div>
    </main>
  );
}
