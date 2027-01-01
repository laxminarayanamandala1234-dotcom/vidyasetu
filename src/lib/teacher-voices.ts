"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LanguageCode } from "@/lib/types";
import { TEACHER_PERSONA_GENDERS, type TeacherPersonaId } from "@/lib/subject-teachers";
import { BCP47_BY_LANG } from "@/lib/useVoiceInput";

export interface TeacherVoiceProfile {
  gender: "male" | "female";
  voiceLabel: string;
  preferredSlotIndex: number;
  pitch: number;
  rate: number;
  singleVoicePitch: number;
}

// Strict word-boundary regexes. ALWAYS test female BEFORE male so "female" never matches "male".
const FEMALE_VOICE_PATTERN =
  /\b(?:female|woman|girl|zira|heera|neerja|aria|jenny|sonia|libby|hazel|susan|catherine|swara|shruti|pallavi|sapna|sobhana|samantha|lekha|veena|karen|moira|tessa|fiona|victoria|kalpana|priya|ava|serena|ananya|kavya|meera|nisha|divya|pooja|rani|sita|rekha|latha|vani|geetha|sunita)\b|google\s+us\s+english/i;

const MALE_VOICE_PATTERN =
  /\b(?:male|man|boy|ravi|prabhat|david|mark|george|guy|ryan|madhur|mohan|valluvar|rishi|daniel|alex|fred|aaron|gordon|oliver|hemant|jorge|arvind|andrew|alexander|tom|thomas|matthew|kiran|arjun|vikram|surya|raju|krishna|rahul|anil|suresh|ramesh|ajay|vijay)\b/i;

// Ordered locale preferences within the English family so a male teacher never grabs a female en-IN voice
// when a genuine male en-GB/en-US voice is available (and vice versa).
const ENGLISH_LOCALE_FALLBACK_ORDER = ["en-in", "en-gb", "en-us", "en-au", "en-ca", "en-ie", "en-nz", "en-za"] as const;

function profile(
  teacherId: TeacherPersonaId,
  voiceLabel: string,
  preferredSlotIndex: number,
  pitch: number,
  rate: number,
  singleVoicePitch: number
): TeacherVoiceProfile {
  return {
    gender: TEACHER_PERSONA_GENDERS[teacherId],
    voiceLabel,
    preferredSlotIndex,
    pitch,
    rate,
    singleVoicePitch,
  };
}

export const TEACHER_VOICE_PROFILES: Record<TeacherPersonaId, TeacherVoiceProfile> = {
  // Active portraits verified against public/teachers/*
  default: profile("default", "Energetic Male Voice", 0, 0.9, 0.99, 0.88),
  physics: profile("physics", "Calm Deep Male Voice", 1, 0.84, 0.94, 0.82),
  maths: profile("maths", "Bright Female Voice", 0, 1.14, 1.0, 1.18),
  english: profile("english", "Warm Female Voice", 1, 1.08, 0.94, 1.13),
  invigilator: profile("invigilator", "Authoritative Male Voice", 2, 0.8, 0.91, 0.8),
  // Optional future personas
  chemistry: profile("chemistry", "Clear Female Voice", 2, 1.05, 1.02, 1.15),
  biology: profile("biology", "Curious Male Voice", 3, 0.92, 0.96, 0.89),
  social: profile("social", "Expressive Female Voice", 3, 1.1, 0.92, 1.16),
  aptitude: profile("aptitude", "Focused Male Voice", 4, 0.88, 1.0, 0.85),
  "cs-lab": profile("cs-lab", "Precise Female Voice", 4, 1.12, 1.03, 1.18),
  "physics-lab": profile("physics-lab", "Steady Male Voice", 5, 0.85, 0.91, 0.82),
  "chemistry-lab": profile("chemistry-lab", "Measured Female Voice", 5, 1.04, 0.96, 1.14),
  "bio-lab": profile("bio-lab", "Warm Male Voice", 6, 0.93, 1.0, 0.88),
  "ece-lab": profile("ece-lab", "Confident Female Voice", 6, 1.11, 0.94, 1.17),
  "elcs-lab": profile("elcs-lab", "Analytical Male Voice", 7, 0.87, 1.02, 0.84),
  "workshop-lab": profile("workshop-lab", "Friendly Female Voice", 7, 1.15, 0.98, 1.19),
};

export type DetectedVoiceGender = "male" | "female" | "unknown";

export type VoiceResolutionMode =
  | "override"
  | "matched-exact"
  | "matched-family"
  | "tuned-single-voice"
  | "fallback-cross-gender"
  | "none";

export interface ResolvedTeacherVoice {
  voice: SpeechSynthesisVoice | null;
  detectedGender: DetectedVoiceGender;
  mode: VoiceResolutionMode;
  pitch: number;
  rate: number;
  tuningLabel: string;
}

export function detectVoiceGender(
  voice: Pick<SpeechSynthesisVoice, "name">
): DetectedVoiceGender {
  const name = voice.name.trim();
  if (!name) return "unknown";
  // Check female FIRST with strict word boundaries so "female" can never match "male".
  if (FEMALE_VOICE_PATTERN.test(name)) return "female";
  if (MALE_VOICE_PATTERN.test(name)) return "male";
  return "unknown";
}

function getLocaleRank(voiceLang: string, targetLocale: string): number {
  const normalized = voiceLang.toLocaleLowerCase().replace(/_/g, "-");
  const target = targetLocale.toLocaleLowerCase().replace(/_/g, "-");
  const targetBase = target.split("-")[0];
  const voiceBase = normalized.split("-")[0];
  if (voiceBase !== targetBase) return -1;
  if (normalized === target) return 0;
  if (targetBase === "en") {
    const idx = ENGLISH_LOCALE_FALLBACK_ORDER.indexOf(normalized as typeof ENGLISH_LOCALE_FALLBACK_ORDER[number]);
    if (idx !== -1) return idx + 1;
  }
  return 100;
}

export function getLocaleVoices(
  voices: readonly SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice[] {
  const normalized = locale.toLocaleLowerCase().replace(/_/g, "-");
  const exact = voices.filter((voice) => voice.lang.toLocaleLowerCase().replace(/_/g, "-") === normalized);
  return exact.length ? exact : getLanguageFamilyVoices(voices, locale);
}

export function getLanguageFamilyVoices(
  voices: readonly SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice[] {
  return voices
    .map((voice, index) => ({ voice, index, rank: getLocaleRank(voice.lang, locale) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.voice);
}

function pickDistinctVoice(
  pool: readonly SpeechSynthesisVoice[],
  preferredSlotIndex: number,
  avoidURIs?: ReadonlySet<string>
): SpeechSynthesisVoice | null {
  if (!pool.length) return null;
  if (avoidURIs && avoidURIs.size > 0) {
    const unused = pool.filter((voice) => !avoidURIs.has(voice.voiceURI));
    if (unused.length > 0) return unused[preferredSlotIndex % unused.length];
  }
  return pool[preferredSlotIndex % pool.length];
}

export function resolveTeacherVoiceDetailed(
  teacher: TeacherVoiceProfile,
  locale: string,
  voices: readonly SpeechSynthesisVoice[],
  userOverrideVoiceURI?: string,
  avoidURIs?: ReadonlySet<string>
): ResolvedTeacherVoice {
  const familyVoices = getLanguageFamilyVoices(voices, locale);
  if (!familyVoices.length) {
    return {
      voice: null,
      detectedGender: "unknown",
      mode: "none",
      pitch: teacher.pitch,
      rate: teacher.rate,
      tuningLabel: "No voice installed for this language",
    };
  }

  if (userOverrideVoiceURI) {
    const override = familyVoices.find((voice) => voice.voiceURI === userOverrideVoiceURI);
    if (override) {
      const detectedGender = detectVoiceGender(override);
      return {
        voice: override,
        detectedGender,
        mode: "override",
        pitch: teacher.pitch,
        rate: teacher.rate,
        tuningLabel: detectedGender === "unknown"
          ? `${override.name} (tuned ${teacher.gender === "male" ? "deeper" : "brighter"})`
          : `${override.name} (${detectedGender})`,
      };
    }
  }

  const normalized = locale.toLocaleLowerCase().replace(/_/g, "-");
  const exactVoices = familyVoices.filter(
    (voice) => voice.lang.toLocaleLowerCase().replace(/_/g, "-") === normalized
  );
  const exactGenderMatches = exactVoices.filter((voice) => detectVoiceGender(voice) === teacher.gender);
  if (exactGenderMatches.length > 0) {
    const picked = pickDistinctVoice(exactGenderMatches, teacher.preferredSlotIndex, avoidURIs)!;
    return {
      voice: picked,
      detectedGender: teacher.gender,
      mode: "matched-exact",
      pitch: teacher.pitch,
      rate: teacher.rate,
      tuningLabel: `${picked.name} (${teacher.gender})`,
    };
  }

  // Strictly search the full same-language family (e.g., en-IN -> en-GB -> en-US -> en-*)
  // before ever touching an unknown or opposite-gender voice.
  const familyGenderMatches = familyVoices.filter((voice) => detectVoiceGender(voice) === teacher.gender);
  if (familyGenderMatches.length > 0) {
    const picked = pickDistinctVoice(familyGenderMatches, teacher.preferredSlotIndex, avoidURIs)!;
    return {
      voice: picked,
      detectedGender: teacher.gender,
      mode: "matched-family",
      pitch: teacher.pitch,
      rate: teacher.rate,
      tuningLabel: `${picked.name} (${teacher.gender})`,
    };
  }

  // Device has no confirmed voice of the target gender (common on mobile phones with opaque/single voices).
  const unknownVoices = familyVoices.filter((voice) => detectVoiceGender(voice) === "unknown");
  const fallbackPool = unknownVoices.length > 0 ? unknownVoices : familyVoices;
  const picked = pickDistinctVoice(fallbackPool, teacher.preferredSlotIndex, avoidURIs)!;
  const detectedGender = detectVoiceGender(picked);
  const isSingleOrUnknown = fallbackPool.length === 1 || detectedGender === "unknown";
  const direction = teacher.gender === "male" ? "deeper" : "brighter";

  return {
    voice: picked,
    detectedGender,
    mode: isSingleOrUnknown ? "tuned-single-voice" : "fallback-cross-gender",
    pitch: teacher.singleVoicePitch,
    rate: teacher.rate,
    tuningLabel: `Mobile single voice — tuned ${direction}`,
  };
}

export function resolveTeacherVoice(
  teacher: TeacherVoiceProfile,
  locale: string,
  voices: readonly SpeechSynthesisVoice[],
  userOverrideVoiceURI?: string
): SpeechSynthesisVoice | null {
  return resolveTeacherVoiceDetailed(teacher, locale, voices, userOverrideVoiceURI).voice;
}

export function getVoiceGroups(voices: readonly SpeechSynthesisVoice[], locale: string) {
  const family = getLanguageFamilyVoices(voices, locale);
  return {
    female: family.filter((voice) => detectVoiceGender(voice) === "female"),
    male: family.filter((voice) => detectVoiceGender(voice) === "male"),
    other: family.filter((voice) => detectVoiceGender(voice) === "unknown"),
  };
}

// Bumped to v2 so stale pre-fix swapped voice overrides in localStorage are ignored.
export function teacherVoiceStorageKey(userId: string, teacherId: TeacherPersonaId, language: LanguageCode): string {
  return `vidyasetu_voice_overrides_v2:${encodeURIComponent(userId)}:${teacherId}:${language}`;
}

/**
 * Unlocks Web Speech API inside a direct user click/tap gesture on iOS Safari and Android Chrome.
 * Call synchronously inside button click handlers BEFORE any async fetch().
 */
export function unlockSpeechSynthesis(): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    const synthesis = window.speechSynthesis;
    synthesis.resume();
    if (!synthesis.speaking && !synthesis.pending) {
      const primer = new SpeechSynthesisUtterance(" ");
      primer.volume = 0;
      primer.rate = 10;
      primer.pitch = 1;
      synthesis.speak(primer);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Splits long narration into short sentence chunks (<= maxLen chars) so Android Chrome
 * never silently cuts off speech synthesis mid-sentence.
 */
export function splitNarrationChunks(text: string, maxLen = 140): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentenceParts = normalized.match(/[^.!?।]+(?:[.!?।]+|$)/g) || [normalized];
  const chunks: string[] = [];

  for (const rawPart of sentenceParts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part.length <= maxLen) {
      chunks.push(part);
      continue;
    }
    const subParts = part.split(/(?<=[,;:])\s+/);
    let current = "";
    for (const sub of subParts) {
      const trimmedSub = sub.trim();
      if (!trimmedSub) continue;
      if (!current) {
        if (trimmedSub.length <= maxLen) {
          current = trimmedSub;
        } else {
          // Hard split very long unpunctuated clauses on spaces
          const words = trimmedSub.split(/\s+/);
          for (const word of words) {
            if (!current) current = word;
            else if (current.length + 1 + word.length <= maxLen) current += ` ${word}`;
            else {
              chunks.push(current);
              current = word;
            }
          }
        }
      } else if (current.length + 1 + trimmedSub.length <= maxLen) {
        current += ` ${trimmedSub}`;
      } else {
        chunks.push(current);
        current = trimmedSub;
      }
    }
    if (current) chunks.push(current);
  }

  return chunks.length ? chunks : [normalized.slice(0, maxLen)];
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
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    return () => synthesis.removeEventListener("voiceschanged", refresh);
  }, []);

  useEffect(() => {
    const next = { gender: baseProfile.gender, voiceURI: "" };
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

  const matchingVoices = useMemo(() => getLanguageFamilyVoices(voices, locale), [locale, voices]);
  const groups = useMemo(() => getVoiceGroups(voices, locale), [locale, voices]);

  // Avoid assigning the same voiceURI to two sibling teachers of the same gender when multiple exist.
  const siblingAvoidURIs = useMemo(() => {
    const used = new Set<string>();
    const activeOrder: TeacherPersonaId[] = ["default", "physics", "maths", "english", "invigilator"];
    for (const id of activeOrder) {
      if (id === teacherId) break;
      const other = TEACHER_VOICE_PROFILES[id];
      if (other.gender !== profile.gender) continue;
      const resolvedOther = resolveTeacherVoiceDetailed(other, locale, voices, undefined, used);
      if (resolvedOther.voice) used.add(resolvedOther.voice.voiceURI);
    }
    return used;
  }, [locale, profile.gender, teacherId, voices]);

  const resolved = useMemo(
    () => resolveTeacherVoiceDetailed(profile, locale, voices, effectiveSelection.voiceURI || undefined, siblingAvoidURIs),
    [effectiveSelection.voiceURI, locale, profile, siblingAvoidURIs, voices]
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
    if (!resolved.voice || typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    unlockSpeechSynthesis();
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    window.setTimeout(() => {
      try {
        synthesis.resume();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = resolved.voice?.lang || locale;
        utterance.voice = resolved.voice;
        utterance.pitch = resolved.pitch;
        utterance.rate = resolved.rate;
        utterance.volume = 1;
        synthesis.speak(utterance);
      } catch {
        // Ignore transient mobile speech errors during test playback
      }
    }, 90);
    return true;
  }, [locale, resolved.pitch, resolved.rate, resolved.voice]);

  return {
    profile,
    voice: resolved.voice,
    detectedGender: resolved.detectedGender,
    resolutionMode: resolved.mode,
    resolvedPitch: resolved.pitch,
    resolvedRate: resolved.rate,
    tuningLabel: resolved.tuningLabel,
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
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    return () => synthesis.removeEventListener("voiceschanged", refresh);
  }, []);

  return voices;
}

// Neural cloud voices (Azure, Google Cloud TTS, or ElevenLabs) can be plugged in later.
