"use client";

import { useState } from "react";
import { Video } from "lucide-react";
import { AITeacherWhiteboard } from "@/components/AITeacherWhiteboard";
import { unlockSpeechSynthesis } from "@/lib/teacher-voices";
import type { LanguageCode } from "@/lib/types";

interface VideoExplanationButtonProps {
  userId: string;
  query: string;
  subject?: string;
  scope?: string;
  sourceText?: string;
  language: LanguageCode;
  label?: string;
}

export function VideoExplanationButton({
  userId,
  query,
  subject = "Academic study",
  scope = "General curriculum",
  sourceText = query,
  language,
  label = "Watch Video Explanation",
}: VideoExplanationButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          unlockSpeechSynthesis();
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
      >
        <Video className="h-4 w-4" /> {label}
      </button>
      {open && (
        <AITeacherWhiteboard
          userId={userId}
          query={query}
          subject={subject}
          scope={scope}
          sourceText={sourceText}
          language={language}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
