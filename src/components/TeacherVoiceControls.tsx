"use client";

import { useState } from "react";
import { RotateCcw, Volume2 } from "lucide-react";
import { teacherVoiceSample, useTeacherVoice } from "@/lib/teacher-voices";
import type { LanguageCode } from "@/lib/types";
import type { TeacherPersonaId } from "@/lib/subject-teachers";

type TeacherVoiceSelection = ReturnType<typeof useTeacherVoice>;

interface TeacherVoiceControlsProps {
  selection: TeacherVoiceSelection;
  language: LanguageCode;
  teacherId: TeacherPersonaId;
  teacherName: string;
}

export function TeacherVoiceControls({ selection, language, teacherId, teacherName }: TeacherVoiceControlsProps) {
  const [testInfo, setTestInfo] = useState("");
  const isSingleVoice =
    selection.resolutionMode === "tuned-single-voice" ||
    selection.resolutionMode === "fallback-cross-gender";

  return (
    <div className="space-y-1">
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
        <label className="sr-only" htmlFor={`teacher-gender-${teacherId}`}>Teacher voice profile</label>
        <select
          id={`teacher-gender-${teacherId}`}
          value={selection.gender}
          onChange={(event) => {
            setTestInfo("");
            selection.setGender(event.target.value as "male" | "female");
          }}
          className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 sm:text-xs"
        >
          <option value="male">Male voice</option>
          <option value="female">Female voice</option>
        </select>
        <label className="sr-only" htmlFor={`teacher-voice-${teacherId}`}>Select a device voice</label>
        <select
          id={`teacher-voice-${teacherId}`}
          value={selection.voiceURI}
          onChange={(event) => {
            setTestInfo("");
            selection.setVoiceURI(event.target.value);
          }}
          className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 sm:max-w-52 sm:text-xs"
        >
          <option value="">
            {isSingleVoice
              ? selection.tuningLabel
              : `Automatic ${selection.gender} voice`}
          </option>
          {selection.groups[selection.gender].length > 0 && (
            <optgroup label={`${selection.gender === "male" ? "Male" : "Female"} voices`}>
              {selection.groups[selection.gender].map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>
              ))}
            </optgroup>
          )}
          {selection.groups.other.length > 0 && (
            <optgroup label="Other voices (gender unknown)">
              {selection.groups.other.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>
              ))}
            </optgroup>
          )}
          {selection.groups[selection.gender === "male" ? "female" : "male"].length > 0 && (
            <optgroup label={`Other (${selection.gender === "male" ? "female" : "male"}) voices`}>
              {selection.groups[selection.gender === "male" ? "female" : "male"].map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>
              ))}
            </optgroup>
          )}
        </select>
        <button
          type="button"
          disabled={!selection.voice}
          onClick={() => {
            const started = selection.test(teacherVoiceSample(language, teacherName));
            if (started && selection.voice) {
              setTestInfo(
                `Voice: ${selection.voice.name} · detected: ${selection.detectedGender} · pitch: ${selection.resolvedPitch.toFixed(2)}`
              );
            }
          }}
          className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 text-[10px] font-bold text-indigo-800 disabled:opacity-50 sm:text-xs"
        >
          <Volume2 className="h-3.5 w-3.5" />Test Voice
        </button>
        <button
          type="button"
          onClick={() => {
            setTestInfo("");
            selection.reset();
          }}
          className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-[10px] font-semibold text-slate-700 sm:text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />Reset
        </button>
      </div>
      {testInfo && (
        <p role="status" className="text-[10px] font-semibold leading-snug text-indigo-800">
          {testInfo}
        </p>
      )}
      {isSingleVoice && selection.voice && !testInfo && (
        <p className="text-[10px] font-medium leading-snug text-slate-600">
          {selection.tuningLabel}
        </p>
      )}
      {selection.matchingVoices.length === 0 && (
        <p className="text-[10px] font-medium leading-snug text-amber-800">
          No installed voice matches this language; captions and board writing remain available.
        </p>
      )}
    </div>
  );
}
