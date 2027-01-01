"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import type { LanguageCode } from "@/lib/types";
import {
  pauseSpeech,
  playSpeech,
  resumeSpeech,
  stopSpeech,
  subscribeToSpeech,
  type ActiveSpeechState,
} from "@/lib/speech";

export function SpeechControls({
  id,
  text,
  language,
  compact = false,
}: {
  id: string;
  text: string;
  language: LanguageCode;
  compact?: boolean;
}) {
  const [speech, setSpeech] = useState<ActiveSpeechState>({
    id: null,
    status: "idle",
    error: null,
  });
  const isActive = speech.id === id;
  const isSpeaking = isActive && speech.status === "speaking";
  const isPaused = isActive && speech.status === "paused";

  useEffect(() => {
    const unsubscribe = subscribeToSpeech(setSpeech);
    return () => {
      unsubscribe();
      stopSpeech(id);
    };
  }, [id]);

  function play() {
    if (isPaused) resumeSpeech(id);
    else playSpeech(id, text, language);
  }

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${compact ? "text-[11px]" : "text-xs"}`}>
      <button
        type="button"
        onClick={play}
        aria-label={isPaused ? "Resume explanation" : "Listen to explanation"}
        title={isPaused ? "Resume" : "Listen"}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-100"
      >
        <Play className="h-3.5 w-3.5 text-indigo-600" />
        {isPaused ? "Resume" : "Listen"}
      </button>
      <button
        type="button"
        onClick={() => pauseSpeech(id)}
        disabled={!isSpeaking}
        aria-label="Pause explanation"
        title="Pause"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Pause className="h-3.5 w-3.5" />
        Pause
      </button>
      <button
        type="button"
        onClick={() => stopSpeech(id)}
        disabled={!isActive || speech.status === "idle"}
        aria-label="Stop explanation"
        title="Stop"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Square className="h-3 w-3 text-rose-600" />
        Stop
      </button>
      {isSpeaking && <span className="sr-only" aria-live="polite">Speaking</span>}
      {isPaused && <span className="sr-only" aria-live="polite">Paused</span>}
      {isActive && speech.error && (
        <span role="status" className="basis-full text-xs font-medium text-rose-700">
          {speech.error}
        </span>
      )}
    </div>
  );
}
