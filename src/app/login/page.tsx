"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AuthOnboarding } from "@/components/AuthOnboarding";
import type { StudentProfile } from "@/lib/types";
import { cacheProfile } from "@/lib/profile-cache";
import { VIDYASETU_LOGO_PATH } from "@/lib/subject-teachers";

function safeDestination(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  if (value === "/login" || value.startsWith("/login?")) return "/";
  return value;
}

export default function LoginPage() {
  const router = useRouter();
  const [destination, setDestination] = useState("/");
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const verifySession = useCallback(async (target: string, isCancelled: () => boolean) => {
    setSessionError("");
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
      if (!response.ok) throw new Error("Could not verify your session.");
      const session = (await response.json()) as { authenticated?: boolean; profile?: StudentProfile | null };
      if (isCancelled()) return;
      if (session.authenticated && session.profile?.onboardingCompleted) {
        cacheProfile(session.profile);
        window.history.replaceState({ vidyasetuAuthHome: true }, "", target);
        router.replace(target);
        return;
      }
      setCheckingSession(false);
    } catch (error: unknown) {
      if (!isCancelled()) {
        setSessionError(error instanceof Error ? error.message : "Could not verify your session.");
        setCheckingSession(false);
      }
    }
  }, [router]);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    const target = safeDestination(next);
    setDestination(target);
    let active = true;
    void verifySession(target, () => !active);

    // Handle mobile browser bfcache restore so a logged-in user can never see a stale cached Login screen.
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setCheckingSession(true);
        void verifySession(target, () => !active);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [retryCount, verifySession]);

  if (checkingSession) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <Image src={VIDYASETU_LOGO_PATH} alt="VidyaSetu" width={64} height={64} unoptimized className="h-16 w-16 rounded-2xl object-contain shadow-sm" />
        <div>
          <p className="text-lg font-extrabold tracking-tight text-slate-900">VidyaSetu</p>
          <p className="mt-1 text-xs font-medium text-slate-500">Checking your session…</p>
        </div>
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p role="alert" className="text-sm font-medium text-rose-700">{sessionError}</p>
        <button
          type="button"
          onClick={() => {
            setCheckingSession(true);
            setRetryCount((count) => count + 1);
          }}
          className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white"
        >
          Retry
        </button>
      </main>
    );
  }

  return (
    <AuthOnboarding
      existingProfile={null}
      onComplete={(profile: StudentProfile) => {
        cacheProfile(profile);
        window.dispatchEvent(new CustomEvent("vidyasetu:profile-updated", { detail: profile }));
        window.history.replaceState({ vidyasetuAuthHome: true }, "", destination);
        router.replace(destination);
      }}
    />
  );
}
