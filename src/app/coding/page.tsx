"use client";

import React, { useEffect, useState } from "react";
import { CodingLab } from "@/components/CodingLab";
import type { LanguageCode, StudentProfile } from "@/lib/types";
import { AUTH_LOGOUT_STORAGE_KEY } from "@/lib/auth-events";

export default function CodingPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | undefined>(undefined);
  const [scopeLabel, setScopeLabel] = useState<string | undefined>(undefined);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>("en");
  const [sessionLoading, setSessionLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store", credentials: "include" });
        if (!response.ok) throw new Error("Could not verify the coding workspace session.");
        const data = (await response.json()) as { authenticated?: boolean; profile?: StudentProfile | null };
        if (!active) return;
        if (!data.authenticated || !data.profile) {
          setUserId(`guest-${window.crypto.randomUUID()}`);
          return;
        }
        const profile = data.profile;
        setUserId(profile.userId);
        setUserName(profile.fullName);
        setPreferredLanguage(profile.preferredLanguage || "en");
        const label =
          profile.stream === "school"
            ? `${profile.schoolBoard || "TS"} • Class ${profile.schoolClass}th`
            : profile.stream === "inter"
              ? `${profile.interBoard} • Inter Y${profile.interYear} ${profile.interGroup}`
              : `${profile.engRegulation} • ${profile.engYear}-${profile.engSemester} ${profile.engBranch}`;
        setScopeLabel(label);
      } catch {
        if (active) setUserId(`guest-${window.crypto.randomUUID()}`);
      } finally {
        if (active) setSessionLoading(false);
      }
    }
    void loadSession();
    const handleLogout = (event: StorageEvent) => {
      if (event.key !== AUTH_LOGOUT_STORAGE_KEY) return;
      active = false;
      setSessionLoading(false);
      setUserId(`guest-${window.crypto.randomUUID()}`);
      setUserName(undefined);
      setScopeLabel(undefined);
      setPreferredLanguage("en");
    };
    window.addEventListener("storage", handleLogout);
    return () => {
      active = false;
      window.removeEventListener("storage", handleLogout);
    };
  }, []);

  if (sessionLoading || !userId) {
    return <div className="min-h-dvh animate-pulse bg-slate-950" aria-label="Loading coding workspace" />;
  }

  return (
    <div className="min-h-dvh w-full max-w-[100vw] overflow-x-hidden bg-slate-950">
      <CodingLab key={userId} userId={userId} userName={userName} scopeLabel={scopeLabel} preferredLanguage={preferredLanguage} />
    </div>
  );
}