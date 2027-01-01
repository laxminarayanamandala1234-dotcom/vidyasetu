"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { LESSON_LANGUAGES, type BoardSlide } from "@/lib/ai-lesson";
import type { LanguageCode } from "@/lib/types";

interface VideoResult {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

interface AITeacherWhiteboardProps {
  query: string;
  subject: string;
  scope: string;
  sourceText: string;
  language: LanguageCode;
  onClose: () => void;
}

type TeacherState = "idle" | "writing" | "explaining" | "asking" | "listening" | "thinking" | "happy";
type DoubtTurn = { role: "user" | "assistant"; content: string };

const DOUBT_PROMPTS: Record<LanguageCode, string> = {
  en: "Do you have any doubt?",
  te: "మీకు ఏదైనా సందేహం ఉందా?",
  hi: "क्या आपको कोई सवाल है?",
  ta: "உங்களுக்கு ஏதேனும் சந்தேகம் உள்ளதா?",
  kn: "ನಿಮಗೆ ಯಾವುದಾದರೂ ಸಂದೇಹವಿದೆಯೇ?",
  ml: "നിങ്ങൾക്ക് എന്തെങ്കിലും സംശയമുണ്ടോ?",
  mr: "तुम्हाला काही शंका आहे का?",
  bn: "আপনার কি কোনো প্রশ্ন আছে?",
  gu: "તમને કોઈ પ્રશ્ન છે?",
  pa: "ਕੀ ਤੁਹਾਡਾ ਕੋਈ ਸਵਾਲ ਹੈ?",
  ur: "کیا آپ کا کوئی سوال ہے؟",
};

const CLOSING_LINES: Record<LanguageCode, string> = {
  en: "Awesome! Keep practicing!",
  te: "చాలా బాగుంది! సాధన కొనసాగించండి!",
  hi: "बहुत बढ़िया! अभ्यास जारी रखें!",
  ta: "அருமை! தொடர்ந்து பயிற்சி செய்யுங்கள்!",
  kn: "ಅದ್ಭುತ! ಅಭ್ಯಾಸ ಮುಂದುವರಿಸಿ!",
  ml: "മികച്ചത്! പരിശീലനം തുടരൂ!",
  mr: "छान! सराव सुरू ठेवा!",
  bn: "দারুণ! অনুশীলন চালিয়ে যান!",
  gu: "ખૂબ સરસ! અભ્યાસ ચાલુ રાખો!",
  pa: "ਸ਼ਾਬਾਸ਼! ਅਭਿਆਸ ਜਾਰੀ ਰੱਖੋ!",
  ur: "زبردست! مشق جاری رکھیں!",
};

function teacherStateLabel(state: TeacherState): string {
  switch (state) {
    case "writing": return "Writing on the board";
    case "explaining": return "Explaining";
    case "asking": return "Asking a question";
    case "listening": return "Listening";
    case "thinking": return "Preparing your explanation";
    case "happy": return "Great work";
    default: return "Ready to teach";
  }
}

function TeacherCharacter({ state, speaking }: { state: TeacherState; speaking: boolean }) {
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
    <svg viewBox="0 0 240 250" role="img" aria-label="Friendly animated AI teacher" className="mx-auto h-full max-h-64 w-full">
      <defs>
        <linearGradient id="teacher-shirt" x1="0" x2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <ellipse cx="123" cy="231" rx="82" ry="12" fill="#c7d2fe" opacity=".55" />
      <path d="M55 228c3-43 25-65 67-65s65 22 68 65" fill="url(#teacher-shirt)" />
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

function speakText(text: string, language: LanguageCode, speed: number, muted: boolean, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || muted) {
    onEnd?.();
    return null;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = BCP47_BY_LANG[language] || "en-IN";
  utterance.rate = speed;
  let completed = false;
  const complete = () => {
    if (completed) return;
    completed = true;
    onEnd?.();
  };
  utterance.onend = complete;
  utterance.onerror = complete;
  window.speechSynthesis.speak(utterance);
  return utterance;
}

export function AITeacherWhiteboard({
  query,
  subject,
  scope,
  sourceText,
  language: initialLanguage,
  onClose,
}: AITeacherWhiteboardProps) {
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [slides, setSlides] = useState<BoardSlide[]>([]);
  const [originalSlides, setOriginalSlides] = useState<BoardSlide[]>([]);
  const [sectionTitle, setSectionTitle] = useState("Lesson");
  const [slideIndex, setSlideIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teacherState, setTeacherState] = useState<TeacherState>("idle");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [writtenChars, setWrittenChars] = useState(0);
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
  const requestRef = useRef<AbortController | null>(null);
  const youtubeRequestRef = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const pausedRef = useRef(false);
  const voiceMutedRef = useRef(voiceMuted);
  const finishedSlideRef = useRef(false);
  const questionTimerRef = useRef<number | null>(null);
  const writtenCharsRef = useRef(0);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const voice = useVoiceInput({
    language,
    onInterim: setDoubtDraft,
    onFinal: setDoubtDraft,
  });
  const stopVoiceInput = voice.stop;

  const currentSlide = slides[slideIndex];
  const boardLines = useMemo(() => currentSlide
    ? [currentSlide.title, ...currentSlide.bullets, ...(currentSlide.formula ? [`Formula: ${currentSlide.formula}`] : [])]
    : [], [currentSlide]);
  const totalWritingChars = boardLines.reduce((total, line) => total + line.length, 0);

  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");
    void fetch("/api/video/lesson", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ topic: query, subject, scope, sourceText, language }),
    })
      .then(async (response) => {
        const result = await response.json() as { slides?: BoardSlide[]; youtubeConfigured?: boolean; error?: string };
        if (!response.ok || !Array.isArray(result.slides) || result.slides.length === 0) {
          throw new Error(result.error || "Could not prepare this whiteboard lesson.");
        }
        if (controller.signal.aborted) return;
        setSlides(result.slides);
        setOriginalSlides(result.slides);
        setSectionTitle("Lesson");
        setYoutubeConfigured(Boolean(result.youtubeConfigured));
        setIsPlaying(true);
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
  }, [query, subject, scope, sourceText, language]);

  useEffect(() => {
    pausedRef.current = isPaused;
    if (!("speechSynthesis" in window)) return;
    if (isPaused) window.speechSynthesis.pause();
    else if (isPlaying) window.speechSynthesis.resume();
  }, [isPaused, isPlaying]);

  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
    if (utteranceRef.current) utteranceRef.current.volume = voiceMuted ? 0 : 1;
  }, [voiceMuted]);

  useEffect(() => {
    if (!isPlaying || loading || !currentSlide) return;
    const utterance = currentSlide.narration;
    const total = totalWritingChars;
    let fallbackTimer: number | null = null;
    let intervalTimer: number | null = null;
    let completionTimer: number | null = null;
    let activeSpeech: SpeechSynthesisUtterance | null = null;
    let disposed = false;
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
            setIsSpeaking(true);
            utteranceRef.current = speakText(DOUBT_PROMPTS[language], language, speed, voiceMutedRef.current, () => {
              setIsSpeaking(false);
              utteranceRef.current = null;
            });
          }, 100);
        }
      }, 500);
    };

    if ("speechSynthesis" in window && !voiceMutedRef.current) {
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(utterance);
      speech.lang = BCP47_BY_LANG[language] || "en-IN";
      speech.rate = speed;
      speech.volume = 1;
      speech.onstart = () => {
        if (!disposed) setIsSpeaking(true);
      };
      speech.onboundary = (event) => {
        if (disposed || total === 0 || !utterance.length) return;
        const fraction = Math.min(1, Math.max(0, event.charIndex / utterance.length));
        writtenCharsRef.current = Math.max(writtenCharsRef.current, Math.floor(total * fraction));
        setWrittenChars(writtenCharsRef.current);
      };
      speech.onend = () => {
        if (disposed) return;
        setIsSpeaking(false);
        utteranceRef.current = null;
        finishSlide();
      };
      speech.onerror = () => {
        if (disposed) return;
        setIsSpeaking(false);
        utteranceRef.current = null;
        finishSlide();
      };
      activeSpeech = speech;
      utteranceRef.current = speech;
      window.speechSynthesis.speak(speech);
    }

    intervalTimer = window.setInterval(() => {
      if (pausedRef.current) return;
      const next = Math.min(total, writtenCharsRef.current + Math.max(1, Math.ceil(total / 80)));
      writtenCharsRef.current = next;
      setWrittenChars(next);
      if (next >= total) setTeacherState(voiceMutedRef.current || !("speechSynthesis" in window) ? "writing" : "explaining");
      if ((voiceMutedRef.current || !("speechSynthesis" in window)) && next >= total) finishSlide();
    }, 60);
    fallbackTimer = window.setTimeout(() => {
      if (voiceMutedRef.current || !("speechSynthesis" in window)) finishSlide();
    }, Math.max(3000, Math.ceil(total / 16) * 60));

    return () => {
      disposed = true;
      if (intervalTimer !== null) window.clearInterval(intervalTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      if (completionTimer !== null) window.clearTimeout(completionTimer);
      if (activeSpeech && utteranceRef.current === activeSpeech) {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        utteranceRef.current = null;
      }
    };
  }, [isPlaying, loading, currentSlide, slideIndex, slides.length, totalWritingChars, language, speed]);

  useEffect(() => () => {
    requestRef.current?.abort();
    youtubeRequestRef.current?.abort();
    stopVoiceInput();
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, [stopVoiceInput]);

  const close = useCallback(() => {
    requestRef.current?.abort();
    youtubeRequestRef.current?.abort();
    stopVoiceInput();
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsSpeaking(false);
    closeRef.current();
  }, [stopVoiceInput]);
  useBackOverlay(true, close);

  function moveSlide(nextIndex: number) {
    if (!slides.length) return;
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setIsSpeaking(false);
    setIsPaused(false);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setSlideIndex(Math.max(0, Math.min(slides.length - 1, nextIndex)));
    setIsPlaying(true);
  }

  function replayLesson() {
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSlides(originalSlides);
    setSectionTitle("Lesson");
    setSlideIndex(0);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setShowClosing(false);
    setShowDoubtBox(false);
    setDoubtError("");
    setIsPaused(false);
    setIsPlaying(true);
    setTeacherState("writing");
  }

  function replayCurrentSlide() {
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPaused(false);
    writtenCharsRef.current = 0;
    setWrittenChars(0);
    setIsPlaying(false);
    window.requestAnimationFrame(() => setIsPlaying(true));
    setTeacherState("writing");
  }

  function answerNo() {
    if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPlaying(false);
    setShowDoubtBox(false);
    setShowClosing(true);
    setTeacherState("happy");
    setIsSpeaking(true);
    utteranceRef.current = speakText(CLOSING_LINES[language], language, speed, voiceMuted, () => {
      setIsSpeaking(false);
      utteranceRef.current = null;
    });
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
    stopVoiceInput();
    setDoubtSubmitting(true);
    setDoubtError("");
    setTeacherState("thinking");
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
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
        }),
      });
      const result = await response.json() as { slides?: BoardSlide[]; sectionTitle?: string; error?: string };
      if (!response.ok || !Array.isArray(result.slides) || result.slides.length === 0) {
        throw new Error(result.error || "Could not explain this doubt.");
      }
      const answer = result.slides.map((slide) => slide.narration).join(" ");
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
  const isBoardComplete = writtenChars >= totalWritingChars;
  const progress = slides.length ? Math.round(((slideIndex + (isBoardComplete ? 1 : 0)) / slides.length) * 100) : 0;
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Live AI Teacher Whiteboard">
      <section className="flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">Live AI Teacher Whiteboard</h2>
            <p className="max-w-[65vw] truncate text-[11px] text-slate-500">{query} · {subject}</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-semibold text-slate-600">
              <span className="sr-only">Lesson language</span>
              <select value={language} onChange={(event) => {
                if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current);
                if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                setIsPlaying(false);
                setLanguage(event.target.value as LanguageCode);
              }} className="min-h-11 max-w-32 rounded-lg border border-slate-300 bg-white px-2 text-xs">
                {Object.entries(LESSON_LANGUAGES).map(([code, item]) => <option key={code} value={code}>{item.label}</option>)}
              </select>
            </label>
            <button type="button" onClick={close} aria-label="Close whiteboard lesson" className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
        </header>

        {youtubeConfigured && (
          <nav className="flex shrink-0 gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-5" aria-label="Lesson views">
            <button type="button" onClick={() => setActiveTab("board")} className={`min-h-10 rounded-lg px-3 text-xs font-bold ${activeTab === "board" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>Live Whiteboard</button>
            <button type="button" onClick={() => { setActiveTab("youtube"); void loadYouTubeVideos(); }} className={`min-h-10 rounded-lg px-3 text-xs font-bold ${activeTab === "youtube" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>Optional YouTube videos</button>
          </nav>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5 sm:p-4">
          {loading ? (
            <div role="status" className="flex min-h-64 items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-indigo-700">
              <Loader2 className="h-5 w-5 animate-spin" /> Preparing your live lesson…
            </div>
          ) : error ? (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p>{error}</p>
              <button type="button" onClick={close} className="mt-3 min-h-11 rounded-lg bg-rose-700 px-4 text-xs font-bold text-white">Close</button>
            </div>
          ) : activeTab === "youtube" ? (
            <div className="space-y-3">
              {youtubeLoading && <div role="status" className="flex items-center gap-2 rounded-xl bg-white p-4 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Loading videos…</div>}
              {youtubeError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{youtubeError}</p>}
              {!youtubeLoading && youtubeLoaded && youtubeVideos.length === 0 && <p className="rounded-lg bg-white p-4 text-sm text-slate-600">No embeddable videos were found. The live whiteboard is still available.</p>}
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
              <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(14rem,0.75fr)]">
                <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4" aria-label="Animated whiteboard">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-700">
                      {sectionTitle} · Slide {slideIndex + 1} / {slides.length}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500" aria-live="polite">{teacherStateLabel(teacherState)}</span>
                  </div>
                  <div className="min-h-[250px] overflow-hidden rounded-lg border-2 border-slate-300 bg-[#fffef8] p-3 shadow-inner sm:min-h-[300px] sm:p-5">
                    {currentSlide ? (
                      <div className="space-y-3 font-medium text-slate-800">
                        <h3 className="min-h-7 border-b-2 border-indigo-100 pb-2 text-lg font-extrabold text-indigo-950 sm:text-2xl">
                          {visibleLines[0]}{writtenChars < totalWritingChars && slideIndex >= 0 && <span className="ml-0.5 inline-block h-5 w-0.5 animate-pulse bg-indigo-500 align-middle" />}
                        </h3>
                        <ul className="space-y-2 text-sm leading-relaxed sm:text-base">
                          {currentSlide.bullets.map((bullet, index) => (
                            <li key={`${index}-${bullet}`} className="flex gap-2">
                              <span className="shrink-0 text-indigo-600">•</span>
                              <span>{visibleLines[index + 1] || ""}</span>
                            </li>
                          ))}
                        </ul>
                        {currentSlide.formula && (
                          <p className="rounded-md border border-amber-200 bg-amber-50 p-2 font-mono text-sm font-bold text-amber-950">
                            {visibleLines[1 + currentSlide.bullets.length] || ""}
                          </p>
                        )}
                        {isBoardComplete && currentSlide.diagram && currentSlide.diagram.length > 0 && (
                          <svg viewBox={`0 0 ${Math.max(300, currentSlide.diagram.length * 170)} 90`} role="img" aria-label="Lesson concept diagram" className="mt-2 h-20 w-full">
                            {currentSlide.diagram.map((node, index) => {
                              const width = 142;
                              const x = index * 170 + 8;
                              return (
                                <g key={`${index}-${node}`}>
                                  {index > 0 && <path d={`M${x - 26} 45h18m-6-6 6 6-6 6`} fill="none" stroke="#6366f1" strokeWidth="3" />}
                                  <rect x={x} y="20" width={width} height="50" rx="9" fill="#eef2ff" stroke="#818cf8" strokeWidth="2" />
                                  <text x={x + width / 2} y="49" textAnchor="middle" fontSize="12" fill="#312e81">{node.slice(0, 22)}</text>
                                </g>
                              );
                            })}
                          </svg>
                        )}
                      </div>
                    ) : <span className="text-sm text-slate-500">The board is ready.</span>}
                  </div>
                  {captionsEnabled && currentSlide && <p aria-live="polite" className="mt-3 rounded-lg bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-950 sm:text-sm">{currentSlide.narration}</p>}
                </section>

                <section className="flex min-w-0 flex-col items-center justify-between rounded-xl border border-indigo-100 bg-gradient-to-b from-indigo-50 to-violet-100 p-3 text-center sm:p-4" aria-label="AI teacher">
                  <div className="w-full">
                    <div className={`mx-auto flex min-h-52 max-w-64 items-center justify-center rounded-xl bg-white/75 ${teacherState === "happy" ? "ring-2 ring-emerald-300" : ""}`}>
                      <TeacherCharacter state={teacherState} speaking={isSpeaking} />
                    </div>
                    <h3 className="mt-2 text-sm font-extrabold text-indigo-950">VidyaSetu AI Teacher</h3>
                    <p className="text-xs text-indigo-700">{teacherStateLabel(teacherState)}</p>
                  </div>
                  {teacherState === "asking" && !showClosing && (
                    <div className="mt-3 w-full space-y-2 rounded-xl border border-indigo-200 bg-white p-3">
                      <p className="text-sm font-bold text-slate-900">{DOUBT_PROMPTS[language]}</p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => { if (questionTimerRef.current !== null) window.clearTimeout(questionTimerRef.current); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setIsSpeaking(false); setShowDoubtBox(true); setTeacherState("listening"); setDoubtError(""); }} className="min-h-11 flex-1 rounded-lg bg-indigo-600 px-3 text-sm font-bold text-white hover:bg-indigo-700">Yes</button>
                        <button type="button" onClick={answerNo} className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50">No</button>
                      </div>
                    </div>
                  )}
                  {showClosing && (
                    <div className="mt-3 flex w-full flex-col gap-2">
                      <p className="rounded-lg bg-emerald-50 p-2 text-sm font-bold text-emerald-900">{CLOSING_LINES[language]}</p>
                      <button type="button" onClick={replayLesson} className="min-h-11 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white">Replay Lesson</button>
                      <button type="button" onClick={close} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700">Done / Close</button>
                    </div>
                  )}
                </section>
              </div>

              {showDoubtBox && !showClosing && (
                <form onSubmit={(event) => { void submitDoubt(event); }} className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3 shadow-sm">
                  <label htmlFor="teacher-doubt" className="text-xs font-bold text-slate-800">What would you like me to explain?</label>
                  <div className="flex min-w-0 items-end gap-2">
                    <textarea id="teacher-doubt" value={doubtDraft} onChange={(event) => setDoubtDraft(event.target.value)} rows={2} maxLength={1200} disabled={doubtSubmitting} placeholder="Ask your doubt…" className="min-h-11 min-w-0 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                    <button type="button" onClick={() => voice.listening ? voice.stop() : voice.start()} disabled={doubtSubmitting} aria-label={voice.listening ? "Stop voice input" : "Speak your doubt"} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${voice.listening ? "animate-pulse bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}`}>
                      {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                    <button type="submit" disabled={doubtSubmitting || !doubtDraft.trim()} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50">
                      {doubtSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}<span className="hidden sm:inline">{doubtSubmitting ? "Thinking" : "Ask"}</span>
                    </button>
                  </div>
                  {voice.listening && <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800"><span className="flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" /> Listening…</span><button type="button" onClick={voice.stop} className="font-bold underline">Stop</button></div>}
                  {voice.error && <p role="alert" className="text-xs text-amber-800">{voice.error}</p>}
                  {doubtError && <p role="alert" className="text-xs text-rose-800">{doubtError}</p>}
                </form>
              )}

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => moveSlide(slideIndex - 1)} disabled={!slides.length || slideIndex === 0 || loading} aria-label="Previous slide" className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                  <button type="button" onClick={() => {
                    if (isPlaying && !isPaused) setIsPaused(true);
                    else if (isPlaying && isPaused) setIsPaused(false);
                    else { setIsPaused(false); setIsPlaying(true); setTeacherState("writing"); }
                  }} disabled={loading || !currentSlide} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white disabled:opacity-50">
                    {isPlaying && !isPaused ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{isPlaying && !isPaused ? "Pause" : isPaused ? "Resume" : "Play"}
                  </button>
                  <button type="button" onClick={() => {
                    replayCurrentSlide();
                  }} disabled={loading || !currentSlide} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700"><RotateCcw className="h-4 w-4" /> Replay</button>
                  <button type="button" onClick={() => moveSlide(slideIndex + 1)} disabled={!slides.length || slideIndex >= slides.length - 1 || loading} aria-label="Next slide" className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                  <label className="ml-auto flex min-h-11 items-center gap-1 text-[11px] font-semibold text-slate-600">Speed
                    <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="min-h-11 rounded-lg border border-slate-300 bg-white px-2">
                      {[0.75, 1, 1.25].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
                    </select>
                  </label>
                  <button type="button" onClick={() => setVoiceMuted((muted) => !muted)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700" aria-label={voiceMuted ? "Unmute teacher voice" : "Mute teacher voice"}>
                    {voiceMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}<span className="hidden sm:inline">{voiceMuted ? "Unmute" : "Mute"}</span>
                  </button>
                  <button type="button" onClick={() => setCaptionsEnabled((enabled) => !enabled)} aria-pressed={captionsEnabled} className="min-h-11 rounded-lg border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-700">{captionsEnabled ? "Captions: On" : "Captions: Off"}</button>
                </div>
                <input type="range" aria-label="Lesson progress" min={0} max={Math.max(0, slides.length - 1)} value={slideIndex} onChange={(event) => moveSlide(Number(event.target.value))} className="w-full accent-indigo-600" />
                <div className="flex justify-between text-[10px] text-slate-500"><span>{slides.length ? `Slide ${slideIndex + 1} of ${slides.length}` : "Lesson"}</span><span>{progress}% complete</span></div>
                {!speechSupported && <p className="text-xs text-amber-800">Voice narration is unavailable here; the animated board and captions still work.</p>}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
