"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LanguageCode } from "@/lib/types";
import type { TeacherPersonaId } from "@/lib/subject-teachers";
import { BCP47_BY_LANG } from "@/lib/useVoiceInput";

export interface TeacherVoiceProfile {
  gender: "male" | "female";
  voiceLabel: string;
  preferredSlotIndex: number;
  pitch: number;
  rate: number;
  genderHints: {
    male: readonly string[];
    female: readonly string[];
  };
}

const MALE_VOICE_HINTS = [
  "male", "man", "david", "mark", "guy", "daniel", "jorge", "ravi", "arvind",
  "andrew", "alexander", "tom", "oliver", "fred", "thomas", "aaron", "matthew",
] as const;
const FEMALE_VOICE_HINTS = [
  "female", "woman", "zira", "hazel", "susan", "samantha", "karen", "heera",
  "veena", "lekha", "priya", "aria", "jenny", "ava", "serena", "victoria",
] as const;
const GENDER_HINTS = { male: MALE_VOICE_HINTS, female: FEMALE_VOICE_HINTS };

function profile(
  gender: TeacherVoiceProfile["gender"],
  voiceLabel: string,
  preferredSlotIndex: number,
  pitch: number,
  rate: number
): TeacherVoiceProfile {
  return { gender, voiceLabel, preferredSlotIndex, pitch, rate, genderHints: GENDER_HINTS };
}

export const TEACHER_VOICE_PROFILES: Record<TeacherPersonaId, TeacherVoiceProfile> = {
  default: profile("male", "Energetic Male Voice", 0, 1.02, 1.01),
  maths: profile("female", "Bright Female Voice", 0, 1.16, 1.02),
  english: profile("female", "Warm Female Voice", 1, 1.06, 0.94),
  physics: profile("male", "Calm Deep Male Voice", 1, 0.9, 0.95),
  invigilator: profile("male", "Authoritative Male Voice", 2, 0.84, 0.92),
  chemistry: profile("female", "Clear Female Voice", 2, 0.98, 1.04),
  biology: profile("male", "Curious Male Voice", 3, 1.08, 0.96),
  social: profile("female", "Expressive Female Voice", 3, 1.12, 0.9),
  aptitude: profile("male", "Focused Male Voice", 4, 0.96, 1),
  "cs-lab": profile("female", "Precise Female Voice", 4, 1.2, 1.06),
  "physics-lab": profile("male", "Steady Male Voice", 5, 0.87, 0.9),
  "chemistry-lab": profile("female", "Measured Female Voice", 5, 1, 0.96),
  "bio-lab": profile("male", "Warm Male Voice", 6, 1.1, 1.03),
  "ece-lab": profile("female", "Confident Female Voice", 6, 1.14, 0.92),
  "elcs-lab": profile("male", "Analytical Male Voice", 7, 0.94, 1.05),
  "workshop-lab": profile("female", "Friendly Female Voice", 7, 1.18, 0.98),
};

export type DetectedVoiceGender = "male" | "female" | "unknown";

export function detectVoiceGender(
  voice: Pick<SpeechSynthesisVoice, "name">,
  hints: TeacherVoiceProfile["genderHints"] = GENDER_HINTS
): DetectedVoiceGender {
  const name = voice.name.toLocaleLowerCase();
  const male = hints.male.some((hint) => name.includes(hint));
  const female = hints.female.some((hint) => name.includes(hint));
  if (male === female) return "unknown";
  return male ? "male" : "female";
}

export function getLocaleVoices(
  voices: readonly SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice[] {
  const normalized = locale.toLocaleLowerCase();
  const language = normalized.split("-")[0];
  const exact = voices.filter((voice) => voice.lang.toLocaleLowerCase() === normalized);
  return exact.length
    ? exact
    : voices.filter((voice) => voice.lang.toLocaleLowerCase().split("-")[0] === language);
}

export function resolveTeacherVoice(
  teacher: TeacherVoiceProfile,
  locale: string,
  voices: readonly SpeechSynthesisVoice[],
  userOverrideVoiceURI?: string
): SpeechSynthesisVoice | null {
  const matching = getLocaleVoices(voices, locale);
  if (userOverrideVoiceURI) {
    const override = matching.find((voice) => voice.voiceURI === userOverrideVoiceURI);
    if (override) return override;
  }

  const genderVoices = matching.filter((voice) => detectVoiceGender(voice, teacher.genderHints) === teacher.gender);
  const pool = genderVoices.length ? genderVoices : matching;
  return pool.length ? pool[teacher.preferredSlotIndex % pool.length] : null;
}

export function getVoiceGroups(voices: readonly SpeechSynthesisVoice[], locale: string) {
  const matching = getLocaleVoices(voices, locale);
  return {
    female: matching.filter((voice) => detectVoiceGender(voice) === "female"),
    male: matching.filter((voice) => detectVoiceGender(voice) === "male"),
    other: matching.filter((voice) => detectVoiceGender(voice) === "unknown"),
  };
}

export function teacherVoiceStorageKey(userId: string, teacherId: TeacherPersonaId, language: LanguageCode): string {
  return `vidyasetu:teacher-voice:${encodeURIComponent(userId)}:${teacherId}:${language}`;
}

export function useTeacherVoice(userId: string, teacherId: TeacherPersonaId, language: LanguageCode) {
  const baseProfile = TEACHER_VOICE_PROFILES[teacherId];
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selection, setSelection] = useState<{ gender: "male" | "female"; voiceURI: string }>({
    gender: baseProfile.gender,
    voiceURI: "",
  });
  const [loadedKey, setLoadedKey] = useState("");
  const key = teacherVoiceStorageKey(userId, teacherId, language);
  const locale = BCP47_BY_LANG[language];

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    return () => synthesis.removeEventListener("voiceschanged", refresh);
  }, []);

  useEffect(() => {
    let next = { gender: baseProfile.gender, voiceURI: "" };
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        const record = saved as { gender?: unknown; voiceURI?: unknown };
        if (record.gender === "male" || record.gender === "female") next.gender = record.gender;
        if (typeof record.voiceURI === "string") next.voiceURI = record.voiceURI;
      }
    } catch {
      console.error("Could not load this teacher's voice preference.");
    }
    setSelection(next);
    setLoadedKey(key);
  }, [baseProfile.gender, key]);

  const effectiveSelection = loadedKey === key
    ? selection
    : { gender: baseProfile.gender, voiceURI: "" };
  const profile = useMemo<TeacherVoiceProfile>(
    () => ({ ...baseProfile, gender: effectiveSelection.gender }),
    [baseProfile, effectiveSelection.gender]
  );
  const matchingVoices = useMemo(() => getLocaleVoices(voices, locale), [locale, voices]);
  const groups = useMemo(() => getVoiceGroups(voices, locale), [locale, voices]);
  const voice = useMemo(
    () => resolveTeacherVoice(profile, locale, voices, effectiveSelection.voiceURI || undefined),
    [effectiveSelection.voiceURI, locale, profile, voices]
  );

  const save = useCallback((next: { gender: "male" | "female"; voiceURI: string }) => {
    setSelection(next);
    setLoadedKey(key);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      console.error("Could not save this teacher's voice preference.");
    }
  }, [key]);

  const setGender = useCallback((gender: "male" | "female") => {
    save({ gender, voiceURI: "" });
  }, [save]);

  const setVoiceURI = useCallback((voiceURI: string) => {
    save({ ...effectiveSelection, voiceURI });
  }, [effectiveSelection, save]);

  const reset = useCallback(() => {
    save({ gender: baseProfile.gender, voiceURI: "" });
  }, [baseProfile.gender, save]);

  const test = useCallback((text: string) => {
    if (!voice || !("speechSynthesis" in window)) return false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.voice = voice;
    utterance.pitch = profile.pitch;
    utterance.rate = profile.rate;
    window.speechSynthesis.speak(utterance);
    return true;
  }, [locale, profile.pitch, profile.rate, voice]);

  return {
    profile,
    voice,
    voices,
    matchingVoices,
    groups,
    gender: effectiveSelection.gender,
    voiceURI: effectiveSelection.voiceURI,
    setGender,
    setVoiceURI,
    reset,
    test,
  };
}

export function teacherVoiceSample(language: LanguageCode, teacherName: string): string {
  const samples: Record<LanguageCode, (name: string) => string> = {
    en: (name) => `Hello, I am your ${name}. Let us learn together.`,
    te: (name) => `నమస్కారం, నేను మీ ${name}. కలిసి నేర్చుకుందాం.`,
    hi: (name) => `नमस्ते, मैं आपका ${name} हूँ। आइए साथ में सीखें।`,
    ta: (name) => `வணக்கம், நான் உங்கள் ${name}. ஒன்றாகக் கற்போம்.`,
    kn: (name) => `ನಮಸ್ಕಾರ, ನಾನು ನಿಮ್ಮ ${name}. ಒಟ್ಟಿಗೆ ಕಲಿಯೋಣ.`,
    ml: (name) => `നമസ്കാരം, ഞാൻ നിങ്ങളുടെ ${name}. നമുക്ക് ഒരുമിച്ച് പഠിക്കാം.`,
    mr: (name) => `नमस्कार, मी तुमचा ${name}. चला, एकत्र शिकूया.`,
    bn: (name) => `নমস্কার, আমি আপনার ${name}। চলুন একসঙ্গে শিখি।`,
    gu: (name) => `નમસ્તે, હું તમારા ${name}. ચાલો સાથે શીખીએ.`,
    pa: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ਤੁਹਾਡਾ ${name}। ਆਓ ਇਕੱਠੇ ਸਿੱਖੀਏ।`,
    ur: (name) => `السلام علیکم، میں آپ کا ${name} ہوں۔ آئیے مل کر سیکھیں۔`,
  };
  return samples[language](teacherName);
}

export function useAvailableTeacherVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    return () => synthesis.removeEventListener("voiceschanged", refresh);
  }, []);

  return voices;
}

// Neural cloud voices (Azure, Google Cloud TTS, or ElevenLabs) can be plugged in later.
