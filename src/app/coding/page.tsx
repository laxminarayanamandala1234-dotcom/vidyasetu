"use client";

import React, { useEffect, useState } from "react";
import { CodingLab } from "@/components/CodingLab";
import type { StudentProfile } from "@/lib/types";

export default function CodingPage() {
  const [userId, setUserId] = useState("anon");
  const [userName, setUserName] = useState<string | undefined>(undefined);
  const [scopeLabel, setScopeLabel] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; profile?: StudentProfile | null } | null) => {
        if (!active || !data?.authenticated || !data.profile) return;
        const p = data.profile;
        setUserId(p.userId);
        setUserName(p.fullName);
        const label =
          p.stream === "school"
            ? `${p.schoolBoard || "TS"} • Class ${p.schoolClass}th`
            : p.stream === "inter"
            ? `${p.interBoard} • Inter Y${p.interYear} ${p.interGroup}`
            : `${p.engRegulation} • ${p.engYear}-${p.engSemester} ${p.engBranch}`;
        setScopeLabel(label);
      })
      .catch(() => {
        // Guest fallback keeps Coding Lab usable without auth
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-dvh w-full max-w-[100vw] overflow-x-hidden bg-slate-950">
      <CodingLab userId={userId} userName={userName} scopeLabel={scopeLabel} />
    </div>
  );
}