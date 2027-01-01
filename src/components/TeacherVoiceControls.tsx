"use client";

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
  return (
    <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
      <label className="sr-only" htmlFor={`teacher-gender-${teacherId}`}>Teacher voice profile</label>
      <select
        id={`teacher-gender-${teacherId}`}
        value={selection.gender}
        onChange={(event) => selection.setGender(event.target.value as "male" | "female")}
        className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 sm:text-xs"
      >
        <option value="male">Male voice</option>
        <option value="female">Female voice</option>
      </select>
      <label className="sr-only" htmlFor={`teacher-voice-${teacherId}`}>Select a device voice</label>
      <select
        id={`teacher-voice-${teacherId}`}
        value={selection.voiceURI}
        onChange={(event) => selection.setVoiceURI(event.target.value)}
        className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-semibold text-slate-700 sm:max-w-52 sm:text-xs"
      >
        <option value="">Automatic {selection.gender} voice</option>
        {selection.groups[selection.gender].length > 0 && (
          <optgroup label={`${selection.gender === "male" ? "Male" : "Female"} voices`}>
            {selection.groups[selection.gender].map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>
            ))}
          </optgroup>
        )}
        {selection.groups.other.length > 0 && (
          <optgroup label="Other voices">
            {selection.groups.other.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>
            ))}
          </optgroup>
        )}
      </select>
      <button
        type="button"
        disabled={!selection.voice}
        onClick={() => selection.test(teacherVoiceSample(language, teacherName))}
        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 text-[10px] font-bold text-indigo-800 disabled:opacity-50 sm:text-xs"
      >
        <Volume2 className="h-3.5 w-3.5" />Test
      </button>
      <button
        type="button"
        onClick={selection.reset}
        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-[10px] font-semibold text-slate-700 sm:text-xs"
      >
        <RotateCcw className="h-3.5 w-3.5" />Reset
      </button>
      {selection.matchingVoices.length === 0 && (
        <p className="col-span-2 text-[10px] leading-snug text-amber-800 sm:basis-full">No installed voice matches this language; captions and board writing remain available.</p>
      )}
    </div>
  );
}
