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
  resultIndex: number;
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
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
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

export function useVoiceRecognition(options: {
  language: LanguageCode;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
}) {
  const { language, onInterim, onFinal } = options;
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const onInterimRef = useRef(onInterim);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onInterimRef.current = onInterim;
    onFinalRef.current = onFinal;
  }, [onInterim, onFinal]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (typeof window === "undefined") return;

    if (listening) {
      stop();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSupported(false);
      setError("Voice input requires Google Chrome or Microsoft Edge on desktop/Android.");
      return;
    }

    if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setError("Microphone access requires HTTPS or localhost.");
      return;
    }

    setError(null);
    setInterimText("");

    try {
      const rec = new SpeechRec();
      rec.lang = BCP47_BY_LANG[language] || "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
        setError(null);
      };

      rec.onresult = (ev) => {
        let interim = "";
        let finalTranscript = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const result = ev.results[i];
          const text = result[0]?.transcript || "";
          if (result.isFinal) {
            finalTranscript += text;
          } else {
            interim += text;
          }
        }
        if (interim) {
          setInterimText(interim.trim());
          onInterimRef.current?.(interim.trim());
        }
        if (finalTranscript.trim()) {
          setInterimText("");
          onFinalRef.current(finalTranscript.trim());
        }
      };

      rec.onerror = (ev) => {
        setListening(false);
        setInterimText("");
        switch (ev.error) {
          case "not-allowed":
          case "service-not-allowed":
            setError("Microphone permission denied. Click the lock/mic icon in Chrome's address bar to allow microphone access.");
            break;
          case "audio-capture":
            setError("No microphone device detected. Please connect or enable your mic.");
            break;
          case "no-speech":
            setError("No speech detected. Tap the mic and speak clearly near your microphone.");
            break;
          case "network":
            setError("Chrome speech service network error. Check your internet connection.");
            break;
          default:
            setError(`Voice recognition error (${ev.error}). Please type or try again.`);
        }
      };

      rec.onend = () => {
        setListening(false);
        setInterimText("");
      };

      recRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setError("Unable to start voice recognition in this browser.");
    }
  }, [language, listening, stop]);

  return {
    listening,
    interimText,
    error,
    supported,
    toggle,
    stop,
    clearError: () => setError(null),
  };
}
