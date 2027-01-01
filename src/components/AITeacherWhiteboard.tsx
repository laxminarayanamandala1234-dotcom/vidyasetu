"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { BCP47_BY_LANG, useVoiceInput } from "@/lib/useVoiceInput";
import { LESSON_LANGUAGES, type BoardSlide, type CodingLessonContext, type LessonMode } from "@/lib/ai-lesson";
import { SUBJECT_TEACHERS, TEACHER_NAMES, TEACHER_PORTRAIT_PATHS, VIDYASETU_LOGO_PATH, type SubjectTeacherId } from "@/lib/subject-teachers";
import { WHITEBOARD_COPY } from "@/lib/whiteboard-copy";
import type { LanguageCode } from "@/lib/types";
import { splitNarrationChunks, unlockSpeechSynthesis, useTeacherVoice } from "@/lib/teacher-voices";
import { TeacherVoiceControls } from "@/components/TeacherVoiceControls";

interface VideoResult {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

interface AITeacherWhiteboardProps {
  userId: string;
  query: string;
  subject: string;
  scope: string;
  sourceText: string;
  language: LanguageCode;
  mode?: LessonMode;
  codingContext?: CodingLessonContext;
  onClose: () => void;
}

type TeacherState = "idle" | "writing" | "explaining" | "asking" | "listening" | "thinking" | "happy";
type AudioStatus = "speaking" | "ready" | "blocked" | "no-voice" | "muted";
type DoubtTurn = { role: "user" | "assistant"; content: string };

const CANCEL_BEFORE_SPEAK_MS = 100;
const ONSTART_WATCHDOG_MS = 700;

function TeacherCharacter({ state, speaking, color, label }: { state: TeacherState; speaking: boolean; color: string; label: string }) {
  const [blink, setBlink] = useState(false);
  const [gesture, setGesture] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setBlink(true), 3600);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (state !== "writing" && state !== "asking" && state !== "happy") {
      setGesture(false);
      return;
    }
    const timer = window.setInterval(() => setGesture((value) => !value), state === "writing" ? 420 : 780);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (!blink) return;
    const timer = window.setTimeout(() => setBlink(false), 130);
    return () => window.clearTimeout(timer);
  }, [blink]);

  const armAngle = state === "writing"
    ? gesture ? -18 : 5
    : state === "asking" || state === "happy"
      ? gesture ? -42 : -26
      : state === "listening"
        ? 12
        : -4;
  const headAngle = state === "listening" ? 7 : state === "happy" && gesture ? -4 : 0;

  return (
    <svg viewBox="0 0 240 250" role="img" aria-label={label} className="mx-auto h-full max-h-64 w-full">
      <defs>
        <linearGradient id="teacher-shirt" x1="0" x2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <ellipse cx="123" cy="231" rx="82" ry="12" fill="#c7d2fe" opacity=".55" />
      <path className="teacher-body-breathe" d="M55 228c3-43 25-65 67-65s65 22 68 65" fill="url(#teacher-shirt)" />
      <path d="M89 169l33 28 31-28" fill="#fff" opacity=".9" />
      <path d="M117 193l5 10 6-10-6-9z" fill="#fbbf24" />
      <g style={{ transform: `rotate(${armAngle}deg)`, transformOrigin: "178px 177px", transition: "transform 350ms ease-in-out" }}>
        <path d="M175 177c13 4 22 18 28 35" fill="none" stroke="#f1b98e" strokeWidth="16" strokeLinecap="round" />
        <path d="M200 209l16-14" fill="none" stroke="#f1b98e" strokeWidth="12" strokeLinecap="round" />
        <path d="M211 192l15-20" fill="none" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M65 184c-9 9-15 22-18 40" fill="none" stroke="#f1b98e" strokeWidth="15" strokeLinecap="round" />
      <g style={{ transform: `rotate(${headAngle}deg)`, transformOrigin: "122px 90px", transition: "transform 300ms ease" }}>
        <path d="M78 83c0-34 19-56 47-56s49 22 49 56v34c0 31-22 50-50 50s-46-19-46-50z" fill="#f4bd91" />
        <path d="M75 91c-8-50 16-71 50-71 34 0 52 22 50 63-11-10-18-25-20-39-17 15-41 22-77 20z" fill="#312e81" />
        <path d="M78 76c-8 13-8 26-6 37" fill="none" stroke="#312e81" strokeWidth="11" strokeLinecap="round" />
        <path d="M168 73c8 12 10 26 7 41" fill="none" stroke="#312e81" strokeWidth="11" strokeLinecap="round" />
        <path d={blink ? "M96 100h12M137 100h12" : "M102 94v13M143 94v13"} stroke="#1e1b4b" strokeWidth="4" strokeLinecap="round" />
        <circle cx="102" cy="101" r="13" fill="none" stroke="#334155" strokeWidth="3" />
        <circle cx="143" cy="101" r="13" fill="none" stroke="#334155" strokeWidth="3" />
        <path d="M115 101h15" stroke="#334155" strokeWidth="3" />
        <path d="M116 119c4 3 8 3 12 0" fill="none" stroke="#d99068" strokeWidth="3" strokeLinecap="round" />
        {speaking ? (
          <ellipse cx="123" cy="137" rx="7" ry="5" fill="#7f1d1d" className="animate-pulse" />
        ) : state === "happy" ? (
          <path d="M109 133c8 12 20 12 29 0" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M112 134c7 5 15 5 22 0" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
        )}
        <circle cx="88" cy="119" r="7" fill="#fb7185" opacity=".35" />
        <circle cx="158" cy="119" r="7" fill="#fb7185" opacity=".35" />
      </g>
      <path d="M97 227h51" stroke="#c7d2fe" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

interface SpeechQueueHandle {
  cancel: () => void;
}

function speakChunkedQueue(options: {
  text: string;
  locale: string;
  voice: SpeechSynthesisVoice;
  pitch: number;
  rate: number;
  immediate?: boolean;
  onStart?: () => void;
  onProgress?: (fraction: number) => void;
  onBlocked?: () => void;
  onEnd?: () => void;
}): SpeechQueueHandle {
  const { text, locale, voice, pitch, rate, immediate = false, onStart, onProgress, onBlocked, onEnd } = options;
  const chunks = splitNarrationChunks(text, 140);
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !chunks.length) {
    onEnd?.();
    return { cancel: () => undefined };
  }

  const synthesis = window.speechSynthesis;
  let cancelled = false;
  let started = false;
  let delayTimer: number | null = null;
  let watchdogTimer: number | null = null;
  let currentIndex = 0;

  const totalChars = chunks.reduce((sum, chunk) => sum + chunk.length, 0) || 1;
  let spokenChars = 0;

  const clearTimers = () => {
    if (delayTimer !== null) {
      window.clearTimeout(delayTimer);
      delayTimer = null;
    }
    if (watchdogTimer !== null) {
      window.clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  const speakNextChunk = () => {
    if (cancelled) return;
    if (currentIndex >= chunks.length) {
      clearTimers();
      onProgress?.(1);
      onEnd?.();
      return;
    }

    const chunk = chunks[currentIndex];
    const chunkStartChars = spokenChars;

    try {
      synthesis.resume();
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = voice.lang || locale;
      utterance.voice = voice;
      utterance.pitch = pitch;
      utterance.rate = rate;
      utterance.volume = 1;

      if (currentIndex === 0) {
        if (watchdogTimer !== null) window.clearTimeout(watchdogTimer);
        watchdogTimer = window.setTimeout(() => {
          watchdogTimer = null;
          if (!cancelled && !started) {
            onBlocked?.();
          }
        }, ONSTART_WATCHDOG_MS);
      }

      utterance.onstart = () => {
        if (cancelled) return;
        if (!started) {
          started = true;
          if (watchdogTimer !== null) {
            window.clearTimeout(watchdogTimer);
            watchdogTimer = null;
          }
          onStart?.();
        }
      };

      utterance.onboundary = (event) => {
        if (cancelled) return;
        const fraction = Math.min(1, Math.max(0, (chunkStartChars + (event.charIndex || 0)) / totalChars));
        onProgress?.(fraction);
      };

      utterance.onend = () => {
        if (cancelled) return;
        spokenChars += chunk.length;
        onProgress?.(Math.min(1, spokenChars / totalChars));
        currentIndex += 1;
        speakNextChunk();
      };

      utterance.onerror = (event) => {
        if (cancelled) return;
        clearTimers();
        const reason = event?.error || "";
        if (reason === "not-allowed" || reason === "audio-busy" || (!started && reason === "interrupted")) {
          onBlocked?.();
          return;
        }
        // Advance past transient per-chunk synthesis glitch so narration doesn't hang
        spokenChars += chunk.length;
        currentIndex += 1;
        if (currentIndex < chunks.length) {
          speakNextChunk();
        } else {
          onEnd?.();
        }
      };

      synthesis.speak(utterance);
    } catch {
      clearTimers();
      onBlocked?.();
    }
  };

  synthesis.cancel();
  if (immediate) {
    // Direct tap-gesture path for mobile Safari/Chrome: speak synchronously right inside the gesture.
    speakNextChunk();
  } else {
    delayTimer = window.setTimeout(() => {
      delayTimer = null;
      speakNextChunk();
    }, CANCEL_BEFORE_SPEAK_MS);
  }

  return {
    cancel: () => {
      cancelled = true;
      clearTimers();
      try {
        synthesis.cancel();
      } catch {
        // Ignore cancel errors on torn-down speech engines
      }
    },
  };
}

export function AITeacherWhiteboard({
  userId,
  query,
  subject,
  scope,
  sourceText,
  language: initialLanguage,
  mode = "academic",
  codingContext,
  onClose,
}: AITeacherWhiteboardProps) {
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [audioLanguageOverride, setAudioLanguageOverride] = useState<LanguageCode | null>(null);
  const [slides, setSlides] = useState<BoardSlide[]>([]);
  const [originalSlides, setOriginalSlides] = useState<BoardSlide[]>([]);
  const [sectionTitle, setSectionTitle] = useState(WHITEBOARD_COPY[initialLanguage].title);
  const [slideIndex, setSlideIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teacherState, setTeacherState] = useState<TeacherState>("idle");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>("ready");
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [writtenChars, setWrittenChars] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);
  const [doubtHistory, setDoubtHistory] = useState<DoubtTurn[]>([]);
  const [doubtDraft, setDoubtDraft] = useState("");
  const [doubtError, setDoubtError] = useState("");
  const [doubtSubmitting, setDoubtSubmitting] = useState(false);
  const [showDoubtBox, setShowDoubtBox] = useState(false);
  const [showClosing, setShowClosing] = useState(false);
  const [youtubeConfigured, setYoutubeConfigured] = useState(false);
  const [youtubeVideos, setYoutubeVideos] = useState<VideoResult[]>([]);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeError, setYoutubeError] = useState("");
  const [activeTab, setActiveTab] = useState<"board" | "youtube">("board");
  const [youtubeLoaded, setYoutubeLoaded] = useState(false);
  const [teacherId, setTeacherId] = useState<SubjectTeacherId>(() => {
    if (mode === "coding") return "default";
    const normalizedSubject = subject.toLowerCase();
    if (normalizedSubject.includes("math")) return "maths";
    if (normalizedSubject.includes("english")) return "english";
    if (normalizedSubject.includes("physics")) return "physics";
    return "default";
  });

  const requestRef = useRef<AbortController | null>(null);
  const youtubeRequestRef = useRef<AbortController | null>(null);
  const activeQueueRef = useRef<SpeechQueueHandle | null>(null);
  const pausedRef = useRef(false);
  const voiceMutedRef = useRef(voiceMuted);
  const finishedSlideRef = useRef(false);
  const questionTimerRef = useRef<number | null>(null);
  const writtenCharsRef = useRef(0);
  const closeRef = useRef(onClose);
  const initialLanguageRef = useRef(initialLanguage);
  const activeDoubtRef = useRef<{ text: string; history: DoubtTurn[] } | null>(null);
  const originalSlidesRef = useRef(originalSlides);
  const skipNextAutoSpeakRef = useRef(false);
  closeRef.current = onClose;
  originalSlidesRef.current = originalSlides;

  const copy = WHITEBOARD_COPY[language];
  const audioLanguage = audioLanguageOverride || language;
  const audioLocale = BCP47_BY_LANG[audioLanguage] || "en-IN";
  const activeTeacher = SUBJECT_TEACHERS.find((option) => option.id === teacherId) || SUBJECT_TEACHERS[0];
  const teacherPortraitPath = TEACHER_PORTRAIT_PATHS[teacherId];
  const teacherVoice = useTeacherVoice(userId, teacherId, audioLanguage);
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const codingPayload = useMemo(() => codingContext ? {
    language: codingContext.language,
    filename: codingContext.filename,
    code: codingContext.code,
    sampleInput: codingContext.sampleInput,
    lastRunInput: codingContext.lastRunInput,
    relatedCode: codingContext.relatedCode,
    runOutput: codingContext.runOutput,
    runError: codingContext.runError,
    lastRunCode: codingContext.lastRunCode,
  } : undefined, [codingContext]);
  const codingLines = useMemo(() => codingPayload?.code.split(/\r?\n/) || [], [codingPayload?.code]);

  const voice = useVoiceInput({
    language,
    onInterim: setDoubtDraft,
    onFinal: setDoubtDraft,
  });
  const stopVoiceInput = voice.stop;

  const currentSlide = slides[slideIndex];
  const boardLines = useMemo(() => currentSlide
    ? [
      currentSlide.title,
      ...currentSlide.bullets,
      ...(currentSlide.formula ? [currentSlide.formula] : []),
      ...(currentSlide.chalkSteps || []).map((step) => {
        const codeLine = codingLines[step.lineNumber - 1] || "";
        return codeLine ? `${codeLine}  ${step.explanation}` : step.explanation;
      }),
    ]
    : [], [currentSlide, codingLines]);
  const totalWritingChars = boardLines.reduce((total, line) => total + line.length, 0);

  const stopAllAudio = useCallback(() => {
    if (questionTimerRef.current !== null) {
      window.clearTimeout(questionTimerRef.current);
      questionTimerRef.current = null;
    }
    if (activeQueueRef.current) {
      activeQueueRef.current.cancel();
      activeQueueRef.current = null;
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    if (voiceMuted) {
      setAudioStatus("muted");
      return;
    }
    if (!speechSupported || !teacherVoice.voice) {
      setAudioStatus("no-voice");
      return;
    }
    setAudioStatus((prev) => (prev === "no-voice" || prev === "muted" ? "ready" : prev));
  }, [speechSupported, teacherVoice.voice, voiceMuted]);

  useEffect(() => {
    if (initialLanguageRef.current === initialLanguage) return;
    initialLanguageRef.current = initialLanguage;
    stopAllAudio();
    setLanguage(initialLanguage);
    setAudioLanguageOverride(null);
    setDoubtHistory([]);
    activeDoubtRef.current = null;
    setDoubtDraft("");
    setShowDoubtBox(false);
    setShowClosing(false);
  }, [initialLanguage, stopAllAudio]);

  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");
    const activeDoubt = activeDoubtRef.current;
    const endpoint = activeDoubt ? "/api/video/doubt" : "/api/video/lesson";
    const requestBody = activeDoubt
      ? {
        topic: query,
        lessonSummary: originalSlidesRef.current.map((slide) => `${slide.title}: ${slide.narration}`).join("\n"),
        doubtHistory: activeDoubt.history,
        doubtText: activeDoubt.text,
        language,
        mode,
        coding: codingPayload,
      }
      : { topic: query, subject, scope, sourceText, language, mode, coding: codingPayload };
    void fetch(endpoint, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify(requestBody),
    })
      .then(async (response) => {
        const result = await response.json() as { slides?: BoardSlide[]; sectionTitle?: string; youtubeConfigured?: boolean; error?: string };
        if (!response.ok || !Array.isArray(result.slides) || result.slides.length === 0) {
          throw new Error(result.error || "Could not prepare this whiteboard lesson.");
        }
        if (controller.signal.aborted) return;
        setSlides(result.slides);
        if (activeDoubt) {
          const answer = result.slides.map((slide) => slide.narration).join(" ");
          activeDoubtRef.current = activeDoubt;
          setSectionTitle(result.sectionTitle || `Doubt #${activeDoubt.history.filter((turn) => turn.role === "user").length + 1}`);
          setDoubtHistory([
            ...activeDoubt.history,
            { role: "user", content: activeDoubt.text },
            { role: "assistant", content: answer },
          ]);
        } else {
          setOriginalSlides(result.slides);
          setSectionTitle(copy.title);
          setDoubtHistory([]);
        }
        setSlideIndex(0);
        setDoubtDraft("");
        setShowDoubtBox(false);
        setShowClosing(false);
        setYoutubeConfigured(Boolean(result.youtubeConfigured));
        setIsPlaying(true);
        setIsPaused(false);
        setTeacherState("writing");
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Could not prepare this whiteboard lesson.");
        setTeacherState("idle");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, subject, scope, sourceText, language, mode, codingPayload, copy.title]);

  useEffect(() => {
    pausedRef.current = isPaused;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isPaused) {
      window.speechSynthesis.pause();
      setIsSpeaking(false);
    } else if (isPlaying && audioStatus === "speaking") {
      window.speechSynthesis.resume();
    }
  }, [isPaused, isPlaying, audioStatus]);

  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
    if (voiceMuted) {
      stopAllAudio();
      setAudioStatus("muted");
    }
  }, [voiceMuted, stopAllAudio]);

  const startSlidePlayback = useCallback((immediateGesture: boolean) => {
    if (!currentSlide) return;
    const total = totalWritingChars;
    const utteranceText = currentSlide.narration;

    stopAllAudio();
    finishedSlideRef.current = false;

    if (voiceMutedRef.current) {
      setAudioStatus("muted");
      return;
    }
    if (!speechSupported || !teacherVoice.voice) {
      setAudioStatus("no-voice");
      return;
    }

    setAudioStatus("ready");
    activeQueueRef.current = speakChunkedQueue({
      text: utteranceText,
      locale: audioLocale,
      voice: teacherVoice.voice,
      pitch: teacherVoice.resolvedPitch,
      rate: speed * teacherVoice.resolvedRate,
      immediate: immediateGesture,
      onStart: () => {
        setIsSpeaking(true);
        setAudioStatus("speaking");
      },
      onProgress: (fraction) => {
        if (total <= 0) return;
        const nextChars = Math.max(writtenCharsRef.current, Math.floor(total * fraction));
        writtenCharsRef.current = nextChars;
        setWrittenChars(nextChars);
      },
      onBlocked: () => {
        setIsSpeaking(false);
        setAudioStatus("blocked");
      },
      onEnd: () => {
        setIsSpeaking(false);
        activeQueueRef.current = null;
        if (!voiceMutedRef.current) setAudioStatus("ready");
        writtenCharsRef.current = total;
        setWrittenChars(total);
        setTeacherState("explaining");
      },
    });
  }, [audioLocale, currentSlide, speechSupported, speed, stopAllAudio, teacherVoice.resolvedPitch, teacherVoice.resolvedRate, teacherVoice.voice, totalWritingChars]);

  // Trigger audio directly inside a mobile tap gesture when the user hits "Tap for Sound".
  function handleTapForSound() {
    unlockSpeechSynthesis();
    setVoiceMuted(false);
    voiceMutedRef.current = false;
    setIsPaused(false);
    setIsPlaying(true);
    setTeacherState("explaining");
    skipNextAutoSpeakRef.current = true;
    startSlidePlayback(true);
  }

  useEffect(() => {
    if (!isPlaying || loading || !currentSlide) return;
    if (skipNextAutoSpeakRef.current) {
      skipNextAutoSpeakRef.current = false;
      return;
    }

    const utterance = currentSlide.narration;
    const total = totalWritingChars;
    let intervalTimer: number | null = null;
    let completionTimer: number | null = null;
    let disposed = false;
    let fallbackElapsed = 0;
    const selectedVoice = !voiceMutedRef.current && speechSupported ? teacherVoice.voice : null;
    let fallbackMode = voiceMutedRef.current || !selectedVoice;
    const fallbackDuration = Math.max(3500, Math.ceil(Math.max(utterance.length / 15, total / 30) / speed * 1000));
    finishedSlideRef.current = false;
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setTeacherState("writing");

    const finishSlide = () => {
      if (finishedSlideRef.current || disposed) return;
      finishedSlideRef.current = true;
      writtenCharsRef.current = total;
      setWrittenChars(total);
      setIsSpeaking(false);
      setTeacherState("explaining");
      completionTimer = window.setTimeout(() => {
        if (disposed) return;
        if (slideIndex < slides.length - 1) {
          setSlideIndex((index) => index + 1);
          setIsPaused(false);
        } else {
          setIsPlaying(false);
          setIsPaused(false);
          setTeacherState("asking");
          questionTimerRef.current = window.setTimeout(() => {
            questionTimerRef.current = null;
            if (voiceMutedRef.current || !speechSupported || !teacherVoice.voice) return;
            activeQueueRef.current = speakChunkedQueue({
              text: copy.doubtPrompt,
              locale: audioLocale,
              voice: teacherVoice.voice,
              pitch: teacherVoice.resolvedPitch,
              rate: speed * teacherVoice.resolvedRate,
              onStart: () => {
                setIsSpeaking(true);
                setAudioStatus("speaking");
              },
              onBlocked: () => {
                setIsSpeaking(false);
                setAudioStatus("blocked");
              },
              onEnd: () => {
                setIsSpeaking(false);
                activeQueueRef.current = null;
                if (!voiceMutedRef.current) setAudioStatus("ready");
              },
            });
          }, CANCEL_BEFORE_SPEAK_MS);
        }
      }, 500);
    };

    if (!voiceMutedRef.current && speechSupported && selectedVoice) {
      fallbackMode = false;
      setAudioStatus("ready");
      activeQueueRef.current = speakChunkedQueue({
        text: utterance,
        locale: audioLocale,
        voice: selectedVoice,
        pitch: teacherVoice.resolvedPitch,
        rate: speed * teacherVoice.resolvedRate,
        onStart: () => {
          if (disposed) return;
          setIsSpeaking(true);
          setAudioStatus("speaking");
        },
        onProgress: (fraction) => {
          if (disposed || total <= 0) return;
          writtenCharsRef.current = Math.max(writtenCharsRef.current, Math.floor(total * fraction));
          setWrittenChars(writtenCharsRef.current);
        },
        onBlocked: () => {
          if (disposed) return;
          setIsSpeaking(false);
          setAudioStatus("blocked");
          // Keep chalkboard writing smoothly so student still learns while "Tap for Sound" is shown.
          fallbackMode = true;
        },
        onEnd: () => {
          if (disposed) return;
          setIsSpeaking(false);
          activeQueueRef.current = null;
          if (!voiceMutedRef.current) setAudioStatus("ready");
          finishSlide();
        },
      });
    } else {
      fallbackMode = true;
      setAudioStatus(voiceMutedRef.current ? "muted" : "no-voice");
    }

    intervalTimer = window.setInterval(() => {
      if (pausedRef.current) return;
      let next: number;
      if (fallbackMode) {
        fallbackElapsed += 60;
        next = Math.min(total, Math.floor(total * Math.min(1, fallbackElapsed / fallbackDuration)));
      } else {
        next = Math.min(total, writtenCharsRef.current + Math.max(1, Math.ceil(total / 80)));
      }
      writtenCharsRef.current = next;
      setWrittenChars(next);
      if (next >= total) setTeacherState("explaining");
      if (fallbackMode && fallbackElapsed >= fallbackDuration) finishSlide();
    }, 60);

    return () => {
      disposed = true;
      if (intervalTimer !== null) window.clearInterval(intervalTimer);
      if (completionTimer !== null) window.clearTimeout(completionTimer);
      if (activeQueueRef.current) {
        activeQueueRef.current.cancel();
        activeQueueRef.current = null;
      }
    };
  }, [isPlaying, loading, currentSlide, slideIndex, slides.length, totalWritingChars, replayNonce, audioLocale, speed, copy.doubtPrompt, speechSupported, teacherVoice.resolvedPitch, teacherVoice.resolvedRate, teacherVoice.voice]);

  useEffect(() => () => {
    requestRef.current?.abort();
    youtubeRequestRef.current?.abort();
    stopVoiceInput();
    stopAllAudio();
  }, [stopAllAudio, stopVoiceInput]);

  const close = useCallback(() => {
    requestRef.current?.abort();
    youtubeRequestRef.current?.abort();
    stopVoiceInput();
    stopAllAudio();
    setIsPlaying(false);
    closeRef.current();
  }, [stopAllAudio, stopVoiceInput]);
  useBackOverlay(true, close);

  function moveSlide(nextIndex: number) {
    if (!slides.length) return;
    unlockSpeechSynthesis();
    stopAllAudio();
    setIsPaused(false);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setSlideIndex(Math.max(0, Math.min(slides.length - 1, nextIndex)));
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  }

  function replayLesson() {
    unlockSpeechSynthesis();
    stopAllAudio();
    setSlides(originalSlides);
    setSectionTitle(copy.title);
    setSlideIndex(0);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setShowClosing(false);
    setShowDoubtBox(false);
    setDoubtError("");
    setIsPaused(false);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
    setTeacherState("writing");
  }

  function replayCurrentSlide() {
    unlockSpeechSynthesis();
    stopAllAudio();
    setVoiceMuted(false);
    voiceMutedRef.current = false;
    setIsPaused(false);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
    setTeacherState("writing");
  }

  function answerNo() {
    unlockSpeechSynthesis();
    stopAllAudio();
    setIsPlaying(false);
    setShowDoubtBox(false);
    setShowClosing(true);
    setTeacherState("happy");
    if (!voiceMutedRef.current && speechSupported && teacherVoice.voice) {
      activeQueueRef.current = speakChunkedQueue({
        text: copy.closing,
        locale: audioLocale,
        voice: teacherVoice.voice,
        pitch: teacherVoice.resolvedPitch,
        rate: speed * teacherVoice.resolvedRate,
        immediate: true,
        onStart: () => {
          setIsSpeaking(true);
          setAudioStatus("speaking");
        },
        onBlocked: () => {
          setIsSpeaking(false);
          setAudioStatus("blocked");
        },
        onEnd: () => {
          setIsSpeaking(false);
          activeQueueRef.current = null;
          if (!voiceMutedRef.current) setAudioStatus("ready");
        },
      });
    }
  }

  async function loadYouTubeVideos() {
    if (youtubeLoaded || youtubeLoading) return;
    const controller = new AbortController();
    youtubeRequestRef.current = controller;
    setYoutubeLoading(true);
    setYoutubeError("");
    try {
      const response = await fetch("/api/video/search", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ query, subject, scope, sourceText, language, forceAnimated: false }),
      });
      const result = await response.json() as { videos?: VideoResult[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not load optional YouTube videos.");
      setYoutubeVideos(Array.isArray(result.videos) ? result.videos : []);
      setYoutubeLoaded(true);
    } catch (requestError) {
      if (!controller.signal.aborted) setYoutubeError(requestError instanceof Error ? requestError.message : "Could not load optional YouTube videos.");
    } finally {
      if (!controller.signal.aborted) setYoutubeLoading(false);
    }
  }

  async function submitDoubt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const doubtText = doubtDraft.trim();
    if (!doubtText || doubtSubmitting) return;
    unlockSpeechSynthesis();
    stopVoiceInput();
    stopAllAudio();
    setDoubtSubmitting(true);
    setDoubtError("");
    setTeacherState("thinking");
    try {
      const response = await fetch("/api/video/doubt", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: query,
          lessonSummary: originalSlides.map((slide) => `${slide.title}: ${slide.narration}`).join("\n"),
          doubtHistory,
          doubtText,
          language,
          mode,
          coding: codingPayload,
        }),
      });
      const result = await response.json() as { slides?: BoardSlide[]; sectionTitle?: string; error?: string };
      if (!response.ok || !Array.isArray(result.slides) || result.slides.length === 0) {
        throw new Error(result.error || "Could not explain this doubt.");
      }
      const answer = result.slides.map((slide) => slide.narration).join(" ");
      activeDoubtRef.current = { text: doubtText, history: doubtHistory };
      setDoubtHistory((history) => [
        ...history,
        { role: "user", content: doubtText },
        { role: "assistant", content: answer },
      ]);
      setSlides(result.slides);
      setSectionTitle(result.sectionTitle || `Doubt #${doubtHistory.filter((turn) => turn.role === "user").length + 1}`);
      setSlideIndex(0);
      setWrittenChars(0);
      setDoubtDraft("");
      setShowDoubtBox(false);
      setShowClosing(false);
      setIsPaused(false);
      setIsPlaying(true);
      setReplayNonce((n) => n + 1);
      setTeacherState("writing");
    } catch (requestError) {
      setDoubtError(requestError instanceof Error ? requestError.message : "Could not explain this doubt.");
      setTeacherState("listening");
      setShowDoubtBox(true);
    } finally {
      setDoubtSubmitting(false);
    }
  }

  const visibleLines = useMemo(() => {
    let remaining = writtenChars;
    return boardLines.map((line) => {
      const visible = line.slice(0, Math.max(0, Math.min(line.length, remaining)));
      remaining = Math.max(0, remaining - visible.length);
      return visible;
    });
  }, [boardLines, writtenChars]);

  // Identify the single line currently being written so only it shows the active chalk caret.
  const activeLineIndex = useMemo(() => {
    if (writtenChars >= totalWritingChars || !isPlaying || isPaused) return -1;
    let remaining = writtenChars;
    for (let i = 0; i < boardLines.length; i += 1) {
      if (remaining < boardLines[i].length) return i;
      remaining -= boardLines[i].length;
    }
    return -1;
  }, [boardLines, isPaused, isPlaying, totalWritingChars, writtenChars]);

  const isBoardComplete = writtenChars >= totalWritingChars;
  const progress = slides.length ? Math.round(((slideIndex + (isBoardComplete ? 1 : 0)) / slides.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 p-1.5 sm:p-4" role="dialog" aria-modal="true" aria-label={copy.title}>
      <section className="flex max-h-[97dvh] w-full max-w-6xl min-w-0 flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">{copy.title}</h2>
            <p className="truncate text-[11px] text-slate-500">{query} · {subject}</p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:max-w-[74%] sm:justify-end">
            <label className="text-[11px] font-semibold text-slate-600">
              <span className="sr-only">{copy.language}</span>
              <select
                value={language}
                onChange={(event) => {
                  stopAllAudio();
                  setIsPlaying(false);
                  if (!activeDoubtRef.current) setDoubtHistory([]);
                  setDoubtDraft("");
                  setDoubtError("");
                  setShowDoubtBox(false);
                  setShowClosing(false);
                  setAudioLanguageOverride(null);
                  setLanguage(event.target.value as LanguageCode);
                }}
                className="min-h-10 max-w-32 rounded-lg border border-slate-300 bg-white px-2 text-xs"
              >
                {Object.entries(LESSON_LANGUAGES).map(([code, item]) => <option key={code} value={code}>{item.label}</option>)}
              </select>
            </label>
            <div className="min-w-0 flex-1 sm:flex-none">
              <TeacherVoiceControls
                selection={teacherVoice}
                language={audioLanguage}
                teacherId={teacherId}
                teacherName={TEACHER_NAMES[language][teacherId]}
              />
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={copy.doneClose}
              className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 sm:ml-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {youtubeConfigured && (
          <nav className="flex shrink-0 gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-5" aria-label={copy.title}>
            <button type="button" onClick={() => setActiveTab("board")} className={`min-h-10 rounded-lg px-3 text-xs font-bold ${activeTab === "board" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>{copy.boardTab}</button>
            <button type="button" onClick={() => { setActiveTab("youtube"); void loadYouTubeVideos(); }} className={`min-h-10 rounded-lg px-3 text-xs font-bold ${activeTab === "youtube" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>{copy.videoTab}</button>
          </nav>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:p-4">
          {loading ? (
            <div role="status" className="flex min-h-64 items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-indigo-700">
              <Loader2 className="h-5 w-5 animate-spin" /> {copy.preparing}
            </div>
          ) : error ? (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p>{error}</p>
              <button type="button" onClick={close} className="mt-3 min-h-11 rounded-lg bg-rose-700 px-4 text-xs font-bold text-white">{copy.doneClose}</button>
            </div>
          ) : activeTab === "youtube" ? (
            <div className="space-y-3">
              {youtubeLoading && <div role="status" className="flex items-center gap-2 rounded-xl bg-white p-4 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> {copy.preparing}</div>}
              {youtubeError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{youtubeError}</p>}
              {!youtubeLoading && youtubeLoaded && youtubeVideos.length === 0 && <p className="rounded-lg bg-white p-4 text-sm text-slate-600">{copy.noVideos}</p>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {youtubeVideos.map((video) => (
                  <article key={video.videoId} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="aspect-video bg-slate-900">
                      <iframe title={video.title} src={`https://www.youtube-nocookie.com/embed/${video.videoId}?rel=0&modestbranding=1&hl=${language}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" className="h-full w-full" />
                    </div>
                    <div className="p-3">
                      <h3 className="line-clamp-2 text-sm font-bold text-slate-900">{video.title}</h3>
                      <p className="mt-1 text-xs text-slate-500">{video.channel}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobile-visible Tap for Sound banner when autoplay / async TTS is blocked */}
              {audioStatus === "blocked" && !voiceMuted && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-amber-400 bg-amber-300 px-3 py-2.5 text-slate-950 shadow-sm">
                  <span className="text-xs font-extrabold sm:text-sm">Sound is paused by your browser — tap to hear your teacher!</span>
                  <button
                    type="button"
                    onClick={handleTapForSound}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 text-xs font-extrabold text-white shadow hover:bg-slate-800"
                  >
                    <Volume2 className="h-4 w-4 text-amber-300" /> Tap for Sound
                  </button>
                </div>
              )}

              {/* Compact notice when selected language has 0 installed voices */}
              {audioStatus === "no-voice" && !voiceMuted && (
                <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  <span className="font-semibold">
                    {speechSupported
                      ? `No ${LESSON_LANGUAGES[audioLanguage].label} voice installed on this device — showing clear board & captions.`
                      : copy.unsupportedVoice}
                  </span>
                  {speechSupported && audioLanguage !== "en" && (
                    <button
                      type="button"
                      onClick={() => {
                        unlockSpeechSynthesis();
                        setAudioLanguageOverride("en");
                        setReplayNonce((n) => n + 1);
                      }}
                      className="min-h-9 shrink-0 rounded-lg bg-amber-900 px-3 text-[11px] font-bold text-white"
                    >
                      Use English voice
                    </button>
                  )}
                </div>
              )}

              {/* Stacked on mobile (compact teacher strip ABOVE full-width chalkboard), side-by-side on desktop */}
              <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(14rem,0.72fr)]">
                {/* High-contrast crystal-clear chalkboard */}
                <section className="order-2 min-w-0 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm sm:p-4 lg:order-1" aria-label={copy.boardTab}>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-800 sm:text-xs">
                      {sectionTitle} · {slideIndex + 1} / {slides.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          audioStatus === "speaking"
                            ? "bg-emerald-100 text-emerald-800"
                            : audioStatus === "blocked"
                              ? "bg-amber-200 text-amber-950"
                              : audioStatus === "muted"
                                ? "bg-slate-200 text-slate-700"
                                : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {audioStatus === "speaking"
                          ? "Speaking"
                          : audioStatus === "blocked"
                            ? "Tap for Sound"
                            : audioStatus === "muted"
                              ? "Muted"
                              : audioStatus === "no-voice"
                                ? "Captions Only"
                                : copy.state[teacherState]}
                      </span>
                    </div>
                  </div>

                  <div className="vidyasetu-chalkboard min-h-[260px] w-full overflow-x-hidden rounded-xl p-3.5 sm:min-h-[320px] sm:p-6">
                    {currentSlide ? (
                      <div className="chalk-body space-y-3.5 font-medium">
                        <h3 className="chalk-title min-h-8 border-b-2 pb-2 text-lg font-extrabold leading-snug sm:text-2xl">
                          {visibleLines[0] || currentSlide.title}
                          {activeLineIndex === 0 && <span aria-hidden="true" className="chalk-caret" />}
                        </h3>

                        <ul className="space-y-2.5">
                          {currentSlide.bullets.map((bullet, index) => {
                            const lineIdx = index + 1;
                            const text = visibleLines[lineIdx] ?? "";
                            if (!text && !isBoardComplete && !isPaused) return null;
                            const isCurrent = activeLineIndex === lineIdx;
                            return (
                              <li key={`${index}-${bullet}`} className="flex items-start gap-2.5">
                                <span className="chalk-badge-amber mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-extrabold leading-none">
                                  Step {index + 1}
                                </span>
                                <span className={isCurrent ? "chalk-active-line min-w-0 break-words" : "min-w-0 break-words"}>
                                  {text || bullet}
                                  {isCurrent && <span aria-hidden="true" className="chalk-caret" />}
                                </span>
                              </li>
                            );
                          })}
                        </ul>

                        {currentSlide.formula && (
                          <div className="chalk-formula overflow-x-auto rounded-lg p-3 font-mono text-[15px] font-bold sm:text-base">
                            <span className="chalk-badge-sky mr-2 inline-block rounded px-1.5 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-wide align-middle">
                              Formula
                            </span>
                            {visibleLines[1 + currentSlide.bullets.length] || (isPaused ? currentSlide.formula : "")}
                            {activeLineIndex === 1 + currentSlide.bullets.length && <span aria-hidden="true" className="chalk-caret" />}
                          </div>
                        )}

                        {currentSlide.chalkSteps && currentSlide.chalkSteps.length > 0 && (
                          <div className="chalk-code-panel max-h-[45dvh] space-y-2.5 overflow-y-auto rounded-lg p-2.5 sm:p-3.5">
                            <div className="chalk-badge-sky inline-block rounded px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">
                              Dry Run &amp; Line-by-Line
                            </div>
                            {currentSlide.chalkSteps.map((step, index) => {
                              const sourceLine = codingLines[step.lineNumber - 1] || "";
                              const lineOffset = 1 + currentSlide.bullets.length + (currentSlide.formula ? 1 : 0) + index;
                              const revealed = visibleLines[lineOffset] || "";
                              const shownCode = sourceLine ? revealed.slice(0, sourceLine.length) : "";
                              const explanation = sourceLine ? revealed.slice(sourceLine.length).trimStart() : revealed;
                              const isCurrent = activeLineIndex === lineOffset;
                              return (
                                <div key={`${step.lineNumber}-${index}`} className="chalk-code-step rounded-md p-2.5">
                                  {sourceLine && (
                                    <pre className="chalk-code-text overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm font-bold sm:text-[15px]">
                                      <span className="chalk-code-lineno mr-2">{step.lineNumber}</span>
                                      {shownCode || (isPaused ? sourceLine : "")}
                                    </pre>
                                  )}
                                  <p className={`mt-1 break-words text-[15px] leading-relaxed ${isCurrent ? "chalk-active-line" : ""}`}>
                                    {explanation || (isPaused ? step.explanation : "")}
                                    {isCurrent && <span aria-hidden="true" className="chalk-caret" />}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {isBoardComplete && currentSlide.traceRows && currentSlide.traceRows.length > 0 && (
                          <div className="chalk-answer-box overflow-x-auto rounded-lg p-2.5 sm:p-3">
                            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#6ee7b7]">
                              {copy.traceStep} / {copy.traceOutput}
                            </div>
                            <table className="chalk-table w-full min-w-[18rem] border-collapse text-left text-sm">
                              <thead>
                                <tr>
                                  <th className="border-b p-2">{copy.traceStep}</th>
                                  <th className="border-b p-2">{copy.traceVariables}</th>
                                  <th className="border-b p-2">{copy.traceOutput}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {currentSlide.traceRows.map((row, index) => (
                                  <tr key={`${index}-${row.step}`}>
                                    <td className="border-t p-2">{row.step}</td>
                                    <td className="border-t p-2 font-mono text-[#7dd3fc]">{row.variables}</td>
                                    <td className="border-t p-2 font-mono font-bold text-[#6ee7b7]">{row.output}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {isBoardComplete && currentSlide.diagram && currentSlide.diagram.length > 0 && (
                          <svg viewBox={`0 0 ${Math.max(300, currentSlide.diagram.length * 170)} 90`} role="img" aria-label={copy.diagramLabel} className="mt-2 h-24 w-full">
                            {currentSlide.diagram.map((node, index) => {
                              const width = 142;
                              const x = index * 170 + 8;
                              return (
                                <g key={`${index}-${node}`}>
                                  {index > 0 && <path d={`M${x - 26} 45h18m-6-6 6 6-6 6`} fill="none" stroke="#fde047" strokeWidth="3" />}
                                  <rect x={x} y="20" width={width} height="50" rx="9" fill="#081711" stroke="#34d399" strokeWidth="2.5" />
                                  <text x={x + width / 2} y="49" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ecfdf5">{node.slice(0, 22)}</text>
                                </g>
                              );
                            })}
                          </svg>
                        )}
                      </div>
                    ) : <span className="text-base font-semibold text-[#f8fafc]">{copy.boardReady}</span>}
                  </div>

                  {captionsEnabled && currentSlide && (
                    <p aria-live="polite" className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm leading-relaxed text-indigo-950">
                      {currentSlide.narration}
                    </p>
                  )}
                </section>

                {/* Teacher panel: compact horizontal strip on mobile (<lg), tall portrait card on desktop */}
                <section className="order-1 flex min-w-0 flex-col items-center justify-between rounded-xl border border-indigo-100 bg-gradient-to-b from-indigo-50 to-violet-100 p-2.5 text-center sm:p-4 lg:order-2" aria-label={copy.teacher}>
                  <div className="flex w-full items-center gap-3 lg:flex-col lg:gap-0">
                    <div data-teacher-state={teacherState} className={`relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/85 lg:mx-auto lg:min-h-52 lg:w-full lg:max-w-64 ${teacherState === "happy" ? "ring-2 ring-emerald-400" : ""}`}>
                      <Image src={VIDYASETU_LOGO_PATH} alt="" aria-hidden="true" width={160} height={160} unoptimized className="pointer-events-none absolute inset-1 z-20 m-auto h-12 w-12 object-contain opacity-[0.08] lg:inset-4 lg:h-36 lg:w-36" />
                      {teacherPortraitPath ? (
                        <Image
                          src={teacherPortraitPath}
                          alt={TEACHER_NAMES[language][teacherId]}
                          width={256}
                          height={256}
                          unoptimized
                          className={`relative z-10 h-full w-full object-contain lg:h-52 teacher-portrait teacher-portrait-${teacherState}`}
                        />
                      ) : (
                        <TeacherCharacter state={teacherState} speaking={isSpeaking} color={activeTeacher.color} label={TEACHER_NAMES[language][teacherId]} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-left lg:mt-2 lg:text-center">
                      <h3 className="truncate text-sm font-extrabold text-indigo-950">{TEACHER_NAMES[language][teacherId]}</h3>
                      <p className="text-xs font-medium text-indigo-800">{copy.state[teacherState]}</p>
                      <button
                        type="button"
                        onClick={() => {
                          stopAllAudio();
                          const index = SUBJECT_TEACHERS.findIndex((teacher) => teacher.id === teacherId);
                          setTeacherId(SUBJECT_TEACHERS[(index + 1) % SUBJECT_TEACHERS.length].id);
                        }}
                        className="mt-1.5 min-h-9 rounded-lg border border-indigo-200 bg-white px-3 text-[11px] font-bold text-indigo-800 lg:mt-2"
                      >
                        {copy.switchTeacher}
                      </button>
                    </div>
                  </div>
                  {teacherState === "asking" && !showClosing && (
                    <div className="mt-3 w-full space-y-2 rounded-xl border border-indigo-200 bg-white p-3">
                      <p className="text-sm font-bold text-slate-900">{copy.doubtPrompt}</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            unlockSpeechSynthesis();
                            stopAllAudio();
                            setShowDoubtBox(true);
                            setTeacherState("listening");
                            setDoubtError("");
                          }}
                          className="min-h-11 flex-1 rounded-lg bg-indigo-600 px-3 text-sm font-bold text-white hover:bg-indigo-700"
                        >
                          {copy.yes}
                        </button>
                        <button type="button" onClick={answerNo} className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50">{copy.no}</button>
                      </div>
                    </div>
                  )}
                  {showClosing && (
                    <div className="mt-3 flex w-full flex-col gap-2">
                      <p className="rounded-lg bg-emerald-50 p-2 text-sm font-bold text-emerald-900">{copy.closing}</p>
                      <button type="button" onClick={replayLesson} className="min-h-11 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white">{copy.replayLesson}</button>
                      <button type="button" onClick={close} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700">{copy.doneClose}</button>
                    </div>
                  )}
                </section>
              </div>

              {showDoubtBox && !showClosing && (
                <form onSubmit={(event) => { void submitDoubt(event); }} className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3 shadow-sm">
                  <label htmlFor="teacher-doubt" className="text-xs font-bold text-slate-800">{copy.doubtLabel}</label>
                  <div className="flex min-w-0 items-end gap-2">
                    <textarea id="teacher-doubt" value={doubtDraft} onChange={(event) => setDoubtDraft(event.target.value)} rows={2} maxLength={1200} disabled={doubtSubmitting} placeholder={copy.doubtPlaceholder} className="min-h-11 min-w-0 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                    <button type="button" onClick={() => voice.listening ? voice.stop() : voice.start()} disabled={doubtSubmitting} aria-label={voice.listening ? copy.stopMic : copy.startMic} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${voice.listening ? "animate-pulse bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}`}>
                      {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                    <button type="submit" disabled={doubtSubmitting || !doubtDraft.trim()} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50">
                      {doubtSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}<span className="hidden sm:inline">{doubtSubmitting ? copy.thinking : copy.ask}</span>
                    </button>
                  </div>
                  {voice.listening && <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800"><span className="flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" /> {copy.listening}</span><button type="button" onClick={voice.stop} className="font-bold underline">{copy.stopMic}</button></div>}
                  {voice.error && <p role="alert" className="text-xs text-amber-800">{copy.voiceInputError}</p>}
                  {doubtError && <p role="alert" className="text-xs text-rose-800">{doubtError}</p>}
                </form>
              )}

              {/* One-thumb playback controls bar */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <button type="button" onClick={() => moveSlide(slideIndex - 1)} disabled={!slides.length || slideIndex === 0 || loading} aria-label={copy.previous} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying && !isPaused) {
                        setIsPaused(true);
                        if (typeof window !== "undefined" && "speechSynthesis" in window) {
                          window.speechSynthesis.pause();
                        }
                      } else if (isPlaying && isPaused) {
                        unlockSpeechSynthesis();
                        setIsPaused(false);
                        if (audioStatus === "blocked") {
                          skipNextAutoSpeakRef.current = true;
                          startSlidePlayback(true);
                        } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
                          window.speechSynthesis.resume();
                        }
                      } else {
                        unlockSpeechSynthesis();
                        setIsPaused(false);
                        setIsPlaying(true);
                        setReplayNonce((n) => n + 1);
                        setTeacherState("writing");
                      }
                    }}
                    disabled={loading || !currentSlide}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {isPlaying && !isPaused ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {isPlaying && !isPaused ? copy.pause : isPaused ? copy.resume : copy.play}
                  </button>
                  <button
                    type="button"
                    onClick={replayCurrentSlide}
                    disabled={loading || !currentSlide}
                    aria-label="Replay Slide Audio"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 sm:px-3"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span className="sm:hidden">Replay</span>
                    <span className="hidden sm:inline">Replay Slide Audio</span>
                  </button>
                  <button type="button" onClick={() => moveSlide(slideIndex + 1)} disabled={!slides.length || slideIndex >= slides.length - 1 || loading} aria-label={copy.next} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceMuted) {
                        handleTapForSound();
                      } else {
                        setVoiceMuted(true);
                        stopAllAudio();
                        setAudioStatus("muted");
                      }
                    }}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold ${
                      voiceMuted
                        ? "border-rose-300 bg-rose-50 text-rose-800"
                        : "border-emerald-300 bg-emerald-50 text-emerald-800"
                    }`}
                    aria-label={voiceMuted ? copy.unmute : copy.mute}
                  >
                    {voiceMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    <span className="hidden sm:inline">{voiceMuted ? copy.unmute : copy.mute}</span>
                  </button>
                  <label className="ml-auto flex min-h-11 items-center gap-1 text-[11px] font-semibold text-slate-600">{copy.speed}
                    <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="min-h-11 rounded-lg border border-slate-300 bg-white px-2">
                      {[0.75, 1, 1.25].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
                    </select>
                  </label>
                  <button type="button" onClick={() => setCaptionsEnabled((enabled) => !enabled)} aria-pressed={captionsEnabled} className="min-h-11 rounded-lg border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-700">{captionsEnabled ? copy.captionsOn : copy.captionsOff}</button>
                </div>
                <input type="range" aria-label={copy.progress} min={0} max={Math.max(0, slides.length - 1)} value={slideIndex} onChange={(event) => moveSlide(Number(event.target.value))} className="w-full accent-indigo-600" />
                <div className="flex justify-between text-[10px] text-slate-500"><span>{slides.length ? `${slideIndex + 1} / ${slides.length}` : copy.title}</span><span>{progress}% {copy.complete}</span></div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
