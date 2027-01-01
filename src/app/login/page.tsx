"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthOnboarding } from "@/components/AuthOnboarding";
import type { StudentProfile } from "@/lib/types";
import { cacheProfile } from "@/lib/profile-cache";

function safeDestination(value: string | null): string {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function LoginPage() {
  const router = useRouter();
  const [destination, setDestination] = useState("/");
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    setDestination(safeDestination(next));
    let active = true;
    let redirecting = false;
    setSessionError("");
    fetch("/api/auth/session", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not verify your session.");
        return response.json() as Promise<{ authenticated?: boolean }>;
      })
      .then((session) => {
        if (active && session.authenticated) {
          redirecting = true;
          router.replace("/");
        }
      })
      .catch((error: unknown) => {
        if (active) setSessionError(error instanceof Error ? error.message : "Could not verify your session.");
      })
      .finally(() => {
        if (active && !redirecting) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [retryCount, router]);

  if (checkingSession) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white p-8">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="mt-5 h-11 rounded bg-slate-100" />
          <div className="mt-3 h-11 rounded bg-slate-100" />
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
    <>
      <AuthOnboarding
        existingProfile={null}
        onComplete={(profile: StudentProfile) => {
          cacheProfile(profile);
          window.dispatchEvent(new CustomEvent("vidyasetu:profile-updated", { detail: profile }));
          router.replace(destination);
        }}
      />
    </>
  );
}
