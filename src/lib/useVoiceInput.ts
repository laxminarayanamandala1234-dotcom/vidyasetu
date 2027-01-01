"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LanguageCode } from "./types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

export const BCP47_BY_LANG: Record<LanguageCode, string> = {
  en: "en-IN",
  te: "te-IN",
  hi: "hi-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  bn: "bn-IN",
  gu: "gu-IN",
  pa: "pa-IN",
  ur: "ur-IN",
};

function messageForSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow microphone access in your browser settings and try again.";
    case "no-speech":
      return "No speech was detected. You can keep editing your text or start recording again.";
    case "audio-capture":
      return "No microphone was detected. Connect or enable a microphone and try again.";
    case "network":
      return "Voice recognition could not connect. Check your internet connection and try again.";
    default:
      return "Voice input stopped unexpectedly. You can type or try recording again.";
  }
}

export function useVoiceInput(options: {
  language: LanguageCode;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
}) {
  const { language, onInterim, onFinal } = options;
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const listeningRef = useRef(false);
  const stoppedByUserRef = useRef(false);
  const finalTextRef = useRef("");
  const interimRef = useRef("");
  const onInterimRef = useRef(onInterim);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onInterimRef.current = onInterim;
    onFinalRef.current = onFinal;
  }, [onInterim, onFinal]);

  useEffect(() => {
    const win = window as SpeechRecognitionWindow;
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      listeningRef.current = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!listeningRef.current) return;
    stoppedByUserRef.current = true;
    listeningRef.current = false;
    setListening(false);
    setError("Recording stopped because the selected language changed. Start again to use the new language.");
    try {
      recognitionRef.current?.stop();
    } catch {
      recognitionRef.current?.abort();
    }
  }, [language]);

  const stop = useCallback(() => {
    stoppedByUserRef.current = true;
    listeningRef.current = false;
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      setError("Voice input could not be stopped cleanly. Please try again.");
    }
  }, []);

  const start = useCallback(() => {
    if (typeof window === "undefined" || listeningRef.current) return;
    const win = window as SpeechRecognitionWindow;
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setSupported(false);
      setError("Voice input is not supported in this browser. Type your message instead.");
      return;
    }
    if (!window.isSecureContext && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      setError("Microphone access requires a secure HTTPS connection.");
      return;
    }

    setError(null);
    setInterimText("");
    finalTextRef.current = "";
    interimRef.current = "";
    stoppedByUserRef.current = false;

    try {
      const recognition = new Recognition();
      recognition.lang = BCP47_BY_LANG[language];
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        listeningRef.current = true;
        setListening(true);
      };
      recognition.onresult = (event) => {
        let finalized = "";
        let interim = "";
        for (let index = 0; index < event.results.length; index += 1) {
          const result = event.results[index];
          const text = result[0]?.transcript || "";
          if (result.isFinal) finalized += `${text} `;
          else interim += `${text} `;
        }
        finalTextRef.current = finalized.trim();
        interimRef.current = interim.trim();
        const liveText = [finalTextRef.current, interimRef.current].filter(Boolean).join(" ").trim();
        setInterimText(interimRef.current);
        if (interimRef.current) onInterimRef.current?.(liveText);
        if (finalTextRef.current) onFinalRef.current(liveText);
      };
      recognition.onerror = (event) => {
        listeningRef.current = false;
        setListening(false);
        setInterimText("");
        setError(messageForSpeechError(event.error));
      };
      recognition.onend = () => {
        listeningRef.current = false;
        setListening(false);
        const finalTranscript = [
          finalTextRef.current,
          stoppedByUserRef.current ? interimRef.current : "",
        ].filter(Boolean).join(" ").trim();
        if (finalTranscript) onFinalRef.current(finalTranscript);
        setInterimText("");
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      listeningRef.current = true;
      setListening(true);
      recognition.start();
    } catch {
      listeningRef.current = false;
      setListening(false);
      recognitionRef.current = null;
      setError("Unable to start voice input. Check microphone permission and try again.");
    }
  }, [language]);

  const toggle = useCallback(() => {
    if (listeningRef.current) stop();
    else start();
  }, [start, stop]);

  const clearError = useCallback(() => setError(null), []);

  return { listening, interimText, error, supported, start, stop, toggle, clearError };
}
