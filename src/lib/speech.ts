"use client";

import { useCallback, useEffect, useState } from "react";
import { BCP47_BY_LANG } from "./useVoiceRecognition";
import type { LanguageCode } from "./types";

const LANGUAGE_CHANGED_EVENT = "vidyasetu:language-changed";
const SPEECH_LOCALE_BY_LANGUAGE = BCP47_BY_LANG;
const languageStorageKey = (userId: string) => `vidyasetu:selected-language:${userId}`;

const languageCodes = new Set<LanguageCode>(Object.keys(SPEECH_LOCALE_BY_LANGUAGE) as LanguageCode[]);

export function isLanguageCode(value: string | null): value is LanguageCode {
  return value !== null && languageCodes.has(value as LanguageCode);
}

export function persistSelectedSpeechLanguage(nextLanguage: LanguageCode, userId = "guest") {
  try {
    localStorage.setItem(languageStorageKey(userId), nextLanguage);
  } catch {
    console.error("Could not save the selected reply language.");
  }
  window.dispatchEvent(new Event(LANGUAGE_CHANGED_EVENT));
}

export function useSelectedSpeechLanguage(
  fallback: LanguageCode,
  userId = "guest"
): [LanguageCode, (value: LanguageCode) => void] {
  const [language, setLanguage] = useState(fallback);

  useEffect(() => {
    const syncLanguage = () => {
      try {
        const storedLanguage = localStorage.getItem(languageStorageKey(userId));
        setLanguage(isLanguageCode(storedLanguage) ? storedLanguage : fallback);
      } catch {
        setLanguage(fallback);
      }
    };
    syncLanguage();
    window.addEventListener(LANGUAGE_CHANGED_EVENT, syncLanguage);
    window.addEventListener("storage", syncLanguage);
    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, syncLanguage);
      window.removeEventListener("storage", syncLanguage);
    };
  }, [fallback, userId]);

  const updateLanguage = useCallback((nextLanguage: LanguageCode) => {
    setLanguage(nextLanguage);
    persistSelectedSpeechLanguage(nextLanguage, userId);
  }, [userId]);

  return [language, updateLanguage];
}

export type SpeechStatus = "idle" | "speaking" | "paused";

export interface ActiveSpeechState {
  id: string | null;
  status: SpeechStatus;
  error: string | null;
}

let activeSpeech: ActiveSpeechState = { id: null, status: "idle", error: null };
const speechListeners = new Set<(state: ActiveSpeechState) => void>();

function setActiveSpeech(state: ActiveSpeechState) {
  activeSpeech = state;
  speechListeners.forEach((listener) => listener(state));
}

export function subscribeToSpeech(listener: (state: ActiveSpeechState) => void) {
  speechListeners.add(listener);
  listener(activeSpeech);
  return () => {
    speechListeners.delete(listener);
  };
}

export function cleanTextForSpeech(content: string): string {
  return content
    .replace(/```[\w-]*\s*[\s\S]*?```/g, " Code example omitted. ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "$1 divided by $2")
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, "square root of $1")
    .replace(/\\text\s*\{([^{}]*)\}/g, "$1")
    .replace(/\\(?:times|cdot)\b/g, " times ")
    .replace(/\\div\b/g, " divided by ")
    .replace(/\\pm\b/g, " plus or minus ")
    .replace(/\\(?:leq|le)\b/g, " less than or equal to ")
    .replace(/\\(?:geq|ge)\b/g, " greater than or equal to ")
    .replace(/\\neq\b/g, " not equal to ")
    .replace(/\\approx\b/g, " approximately ")
    .replace(/\\pi\b/g, " pi ")
    .replace(/\\int\b/g, " integral of ")
    .replace(/\\sum\b/g, " sum of ")
    .replace(/\\infty\b/g, " infinity ")
    .replace(/\\(?:rightarrow|to)\b/g, " leads to ")
    .replace(/\\therefore\b/g, " therefore ")
    .replace(/\\(?:alpha|beta|gamma|theta|lambda|mu|sigma|omega)\b/gi, (symbol) =>
      symbol.slice(1)
    )
    .replace(/\\(?:left|right)\b/g, "")
    .replace(/\\(?:begin|end)\s*\{[^}]+\}/g, " ")
    .replace(/\\\\/g, ", ")
    .replace(/\^\s*\{?([^{}\s]+)\}?/g, " to the power of $1 ")
    .replace(/_\s*\{?([^{}\s]+)\}?/g, " sub $1 ")
    .replace(/\\[()[\]]/g, " ")
    .replace(/\${1,2}/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[*_~`|]/g, " ")
    .replace(/\\(?:[a-zA-Z]+|[{}])/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s+\+\s+/g, " plus ")
    .replace(/\s*\/\s*/g, " divided by ")
    .replace(/\s*&\s*/g, " and ")
    .replace(/[()[\]]/g, " ")
    .replace(/([.!?])(?=[A-Z])/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchingVoice(targetLocale: string) {
  const voices = window.speechSynthesis.getVoices();
  const normalizedTarget = targetLocale.toLowerCase();
  const languagePrefix = normalizedTarget.split("-")[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalizedTarget) ||
    voices.find((voice) => voice.lang.toLowerCase().split("-")[0] === languagePrefix) ||
    null
  );
}

export function playSpeech(id: string, content: string, language: LanguageCode) {
  if (!("speechSynthesis" in window)) {
    setActiveSpeech({ id, status: "idle", error: "Text-to-Speech is not supported in this browser." });
    return;
  }

  const text = cleanTextForSpeech(content);
  if (!text) {
    setActiveSpeech({ id, status: "idle", error: "There is no readable text to speak." });
    return;
  }

  if (activeSpeech.id === id && activeSpeech.status === "speaking") return;
  window.speechSynthesis.cancel();
  const locale = SPEECH_LOCALE_BY_LANGUAGE[language];
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.rate = 0.93;
  utterance.pitch = 1;
  const voice = matchingVoice(locale);
  if (voice) utterance.voice = voice;

  setActiveSpeech({ id, status: "speaking", error: null });
  utterance.onend = () => {
    if (activeSpeech.id === id) setActiveSpeech({ id: null, status: "idle", error: null });
  };
  utterance.onerror = (event) => {
    if (activeSpeech.id === id) {
      setActiveSpeech({
        id: null,
        status: "idle",
        error: event.error === "canceled" ? null : "Unable to play the audio explanation.",
      });
    }
  };
  window.speechSynthesis.speak(utterance);
}

export function pauseSpeech(id: string) {
  if (activeSpeech.id !== id || activeSpeech.status !== "speaking") return;
  window.speechSynthesis.pause();
  setActiveSpeech({ id, status: "paused", error: null });
}

export function resumeSpeech(id: string) {
  if (activeSpeech.id !== id || activeSpeech.status !== "paused") return;
  window.speechSynthesis.resume();
  setActiveSpeech({ id, status: "speaking", error: null });
}

export function stopSpeech(id?: string) {
  if (id && activeSpeech.id !== id) return;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  setActiveSpeech({ id: null, status: "idle", error: null });
}
