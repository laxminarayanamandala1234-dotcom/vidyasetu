"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Mic,
  MicOff,
  Search,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import type { LanguageCode, StudentProfile, SyllabusMode, SyllabusSubject, SyllabusTopic } from "@/lib/types";
import type { DualSearchResponse, NoteSourceType, SearchResultItem } from "@/lib/web-search";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { isLikelyMathQuestion } from "@/lib/math-question";
import { SpeechControls } from "@/components/SpeechControls";
import { useSelectedSpeechLanguage } from "@/lib/speech";
import { NoteCardRenderer } from "@/components/NoteCardRenderer";
import { VideoExplanationButton } from "@/components/VideoExplanationButton";
import { compressImageFile } from "@/lib/compress-image";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { useVoiceInput } from "@/lib/useVoiceInput";

const MarkdownMath = dynamic(
  () => import("@/components/MarkdownMath").then((module) => module.MarkdownMath),
  { ssr: false, loading: () => <span className="animate-pulse text-slate-400">Rendering…</span> }
);

interface ImageSearchApiResult {
  status: "success";
  tier: "vision_ai" | "cache";
  cache_hit: boolean;
  readable: boolean;
  extracted_text: string;
  detected_subject: string;
  detected_topic: string;
  is_question: boolean;
  answer: {
    title: string;
    solution_markdown: string;
    key_points: string[];
    source_type: NoteSourceType;
  };
  related_notes: SearchResultItem[];
  grounding_links: { title: string; snippet: string; url: string; source: string }[];
  suggestions: string[];
  provider?: string;
  model?: string;
}

interface SearchBarWithVisionProps {
  profile: StudentProfile;
  syllabusMode: SyllabusMode;
  scopeBadge: string;
  activeSubject: SyllabusSubject | null;
  activeTopic: SyllabusTopic | null;
  onSelectLocalTopic: (subjectId: string, topicId: string) => void;
  onAskTutorAboutNote?: (note: { title: string; snippet: string; subject?: string }) => void;
  onOpenHomework?: () => void;
}

const ALLOWED_RAW_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw before compression
const MAX_CANVAS_DIM = 1400;
const JPEG_QUALITY = 0.8;

const SOURCE_BADGE_MAP: Record<NoteSourceType, { label: string; className: string }> = {
  verified_syllabus: {
    label: "Verified Syllabus",
    className: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  },
  web_grounded: {
    label: "Web / Google Grounded",
    className: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  },
  ai_generated: {
    label: "AI Generated",
    className: "bg-violet-50 text-violet-800 ring-1 ring-violet-200",
  },
  student_upload: {
    label: "Student Upload",
    className: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  },
};

function SafeMarkdownBlock({ text }: { text: string }) {
  return <MarkdownMath text={text} className="text-xs leading-relaxed text-slate-800" />;
}

async function compressImageToJpeg(file: Blob): Promise<Blob> {
  const input = file instanceof File ? file : new File([file], "photo.jpg", { type: file.type || "image/jpeg" });
  return compressImageFile(input, { maxDimension: MAX_CANVAS_DIM, maxBytes: 600 * 1024 });
}

function deriveNormalizedScopeParams(
  profile: StudentProfile,
  syllabusMode: SyllabusMode,
  lang: LanguageCode,
  narrowToActiveSubject: boolean,
  activeSubject: SyllabusSubject | null,
  activeTopic: SyllabusTopic | null
): Record<string, string> {
  const board =
    syllabusMode === "competitive"
      ? "COMPETITIVE"
      : profile.stream === "school"
      ? profile.schoolBoard === "AP"
        ? "AP_SCERT"
        : "TG_SCERT"
      : profile.stream === "inter"
      ? profile.interBoard
      : (profile.engRegulation || "JNTUH-R25").replace(/-/g, "_").toUpperCase();

  const stream =
    syllabusMode === "competitive"
      ? "competitive"
      : profile.stream === "inter"
      ? profile.interGroup
      : profile.stream === "engineering"
      ? profile.engBranch || "CSE"
      : "school";

  const classOrYear =
    syllabusMode === "competitive"
      ? profile.competitiveTrack !== "none"
        ? profile.competitiveTrack.toUpperCase()
        : ""
      : profile.stream === "school"
      ? profile.schoolClass
      : profile.stream === "inter"
      ? profile.interYear
      : profile.engYear;

  const semester = syllabusMode === "academic" && profile.stream === "engineering" ? profile.engSemester : "";

  return {
    board,
    stream,
    class_or_year: classOrYear,
    semester,
    subject: narrowToActiveSubject && activeSubject ? activeSubject.name : "",
    unit: narrowToActiveSubject && activeTopic ? activeTopic.unitTitle : "",
    lang,
    mode: syllabusMode,
    schoolBoard: profile.schoolBoard || "TS",
    schoolClass: profile.schoolClass,
    interBoard: profile.interBoard,
    interYear: profile.interYear,
    interGroup: profile.interGroup,
    engRegulation: profile.engRegulation,
    engYear: profile.engYear,
    engSemester: profile.engSemester,
    engBranch: profile.engBranch || "CSE",
    competitiveTrack: profile.competitiveTrack,
  };
}

export function SearchBarWithVision({
  profile,
  syllabusMode,
  scopeBadge,
  activeSubject,
  activeTopic,
  onSelectLocalTopic,
  onAskTutorAboutNote,
  onOpenHomework,
}: SearchBarWithVisionProps) {
  const [speechLanguage] = useSelectedSpeechLanguage(profile.preferredLanguage, profile.userId);
  const [searchQuery, setSearchQuery] = useState("");
  const voiceLang = speechLanguage;
  const voiceBaseRef = useRef("");
  const voiceListeningRef = useRef(false);
  const voiceNeedsSubmitRef = useRef(false);
  const voice = useVoiceInput({
    language: voiceLang,
    onInterim: (transcript) => setSearchQuery([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
    onFinal: (transcript) => setSearchQuery([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
  });
  voiceListeningRef.current = voice.listening;
  const [narrowToSubject, setNarrowToSubject] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<DualSearchResponse | null>(null);
  const [mathSolution, setMathSolution] = useState<string | null>(null);
  const [mathSolutionError, setMathSolutionError] = useState<string | null>(null);
  const [solvingMath, setSolvingMath] = useState(false);

  // Image / Camera Search state
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string>("");
  const [imageHint, setImageHint] = useState("");
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageResult, setImageResult] = useState<ImageSearchApiResult | null>(null);
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(false);

  // Camera Modal state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const imageSearchAbortRef = useRef<AbortController | null>(null);
  const imageSearchInFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mathSolveAbortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup preview URL on change / unmount
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useBackOverlay(cameraOpen, () => {
    stopCameraStream();
    setCameraOpen(false);
  });

  // Strict cleanup on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      abortControllerRef.current?.abort();
      mathSolveAbortRef.current?.abort();
      imageSearchAbortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [stopCameraStream]);

  // Start camera stream when modal opens
  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setCameraReady(false);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Live camera preview is unavailable on this browser/connection (HTTPS or localhost is required). Use the fallback button below to take a photo directly."
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setCameraError(
          "Camera permission denied or blocked (e.g., plain HTTP on mobile). Allow camera access in browser settings or use the Take Photo fallback button below."
        );
      });

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, stopCameraStream]);

  const executeSearch = useCallback(
    async (rawQuery?: string, options?: { skipFallback?: boolean }) => {
      if (voiceListeningRef.current) return;
      const q = (rawQuery ?? searchQuery).trim();
      if (!q) return;

      abortControllerRef.current?.abort();
      mathSolveAbortRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setSearching(true);
      setSearchError(null);
      setMathSolution(null);
      setMathSolutionError(null);
      setSolvingMath(false);
      try {
        const scopeParams = deriveNormalizedScopeParams(
          profile,
          syllabusMode,
          voiceLang,
          narrowToSubject,
          activeSubject,
          activeTopic
        );
        const params = new URLSearchParams({ q, ...scopeParams });
        if (options?.skipFallback) params.set("skip_fallback", "true");

        if (!options?.skipFallback && isLikelyMathQuestion(q)) {
          const solveController = new AbortController();
          mathSolveAbortRef.current = solveController;
          setSolvingMath(true);
          void fetch("/api/search/solve", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: q, language: voiceLang, scope: scopeParams }),
            signal: solveController.signal,
          })
            .then(async (solveResponse) => {
              const result = (await solveResponse.json()) as {
                solution?: unknown;
                error?: unknown;
              };
              if (!solveResponse.ok || typeof result.solution !== "string") {
                setMathSolutionError(
                  typeof result.error === "string"
                    ? result.error
                    : "Could not generate the worked solution. Please retry."
                );
                return;
              }
              setMathSolution(result.solution);
            })
            .catch((error: unknown) => {
              if (solveController.signal.aborted) return;
              setMathSolutionError(
                error instanceof Error
                  ? error.message
                  : "Network error while generating the worked solution."
              );
            })
            .finally(() => {
              if (mathSolveAbortRef.current === solveController) {
                setSolvingMath(false);
              }
            });
        }

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
          credentials: "include",
        });
        const data = (await res.json()) as DualSearchResponse & { error?: string };
        if (!res.ok) {
          setSearchError(data.error || "Search failed. Please try again or open Google Search.");
          return;
        }
        setSearchResult(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSearchError("Network error while searching. You can still use Open in Google Search.");
      } finally {
        if (abortControllerRef.current === controller) {
          setSearching(false);
        }
      }
    },
    [searchQuery, profile, syllabusMode, voiceLang, narrowToSubject, activeSubject, activeTopic]
  );

  // 350ms debounced search for live typing
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (trimmed.length < 3 || voiceListeningRef.current || voiceNeedsSubmitRef.current) return;
    debounceRef.current = setTimeout(() => {
      executeSearch(trimmed, { skipFallback: true });
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery, narrowToSubject, executeSearch]);

  async function acceptImageFile(file: File | Blob, label = "photo.jpg") {
    imageSearchAbortRef.current?.abort();
    setImageError(null);
    setImageResult(null);

    const fileType = (file.type || "").toLowerCase();
    if (fileType && !ALLOWED_RAW_TYPES.has(fileType)) {
      setImageError("Unsupported image format. Please choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > MAX_RAW_FILE_BYTES) {
      setImageError("Image is larger than 15 MB. Please crop or choose a smaller photo.");
      return;
    }

    try {
      const compressed = await compressImageToJpeg(file);
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
      setPendingBlob(compressed);
      setPendingPreviewUrl(URL.createObjectURL(compressed));
      setPendingFileName(label);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Could not process image.");
    }
  }

  function clearPendingImage() {
    imageSearchAbortRef.current?.abort();
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingBlob(null);
    setPendingPreviewUrl(null);
    setPendingFileName("");
    setImageHint("");
  }

  function handleCaptureFromVideo() {
    const video = videoRef.current;
    if (!video || !cameraReady) return;

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    let width = vw;
    let height = vh;
    if (width > MAX_CANVAS_DIM || height > MAX_CANVAS_DIM) {
      const ratio = Math.min(MAX_CANVAS_DIM / width, MAX_CANVAS_DIM / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not capture frame from camera.");
      stopCameraStream();
      return;
    }
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        stopCameraStream();
        setCameraOpen(false);
        if (blob) {
          void acceptImageFile(blob, "camera-capture.jpg");
        }
      },
      "image/jpeg",
      JPEG_QUALITY
    );
  }

  async function handleSubmitImageSearch() {
    if (!pendingBlob || imageSearchInFlightRef.current) return;
    imageSearchInFlightRef.current = true;
    const controller = new AbortController();
    imageSearchAbortRef.current = controller;
    setAnalyzingImage(true);
    setImageError(null);
    setImageResult(null);
    setShowExtractedText(false);

    try {
      const scopeParams = deriveNormalizedScopeParams(
        profile,
        syllabusMode,
        voiceLang,
        narrowToSubject,
        activeSubject,
        activeTopic
      );
      const form = new FormData();
      form.append("image", pendingBlob, pendingFileName || "photo.jpg");
      if (imageHint.trim()) form.append("hint", imageHint.trim());
      Object.entries(scopeParams).forEach(([k, v]) => {
        if (v) form.append(k, v);
      });

      const res = await fetch("/api/search/image", {
        method: "POST",
        credentials: "include",
        body: form,
        signal: controller.signal,
      });
      const data = (await res.json()) as Partial<ImageSearchApiResult> & { message?: string; error?: string };
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setImageError(
          data.message ||
            data.error ||
            (res.status === 503
              ? "Image search is not configured yet on the server (missing GEMINI_API_KEY or GROQ_API_KEY)."
              : "Failed to analyze photo. Please try again.")
        );
        return;
      }

      setImageResult(data as ImageSearchApiResult);
    } catch {
      if (!controller.signal.aborted) {
        setImageError("Network error while uploading photo. Check your connection and retry.");
      }
    } finally {
      if (imageSearchAbortRef.current === controller) {
        imageSearchAbortRef.current = null;
        imageSearchInFlightRef.current = false;
        setAnalyzingImage(false);
      }
    }
  }

  async function copyImageAnswer() {
    if (!imageResult) return;
    const text = [
      imageResult.answer.title,
      imageResult.answer.solution_markdown,
      imageResult.answer.key_points.length > 0
        ? "\nKey Points:\n" + imageResult.answer.key_points.map((p) => `- ${p}`).join("\n")
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAnswer(true);
      setTimeout(() => setCopiedAnswer(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  const tierLabel = (tier?: string, cacheHit?: boolean) => {
    if (cacheHit || tier === "cache") return "Cache Hit (Redis)";
    if (tier === "database") return "Supabase Scoped DB";
    if (tier === "local_fallback") return "Local Syllabus";
    if (tier === "web_ai_fallback") return "Web / AI Fallback";
    return "Search";
  };

  return (
    <div className="min-w-0 rounded-2xl border border-indigo-200/80 bg-white p-3 shadow-xs sm:p-4">
      {/* Search Form Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          voiceNeedsSubmitRef.current = false;
          if (debounceRef.current) clearTimeout(debounceRef.current);
          executeSearch();
        }}
        className="flex min-w-0 flex-wrap items-center gap-2"
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => {
              voiceNeedsSubmitRef.current = false;
              setSearchQuery(e.target.value);
            }}
            onPaste={(event) => {
              const imageItem = Array.from(event.clipboardData.items).find((item) =>
                item.type.startsWith("image/")
              );
              const file = imageItem?.getAsFile();
              if (file) {
                event.preventDefault();
                void acceptImageFile(file, file.name || "pasted-photo.jpg");
              }
            }}
            placeholder={`Search notes in ${scopeBadge}...`}
            className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-20 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchResult(null);
                setSearchError(null);
              }}
              aria-label="Clear search"
              className="absolute right-3 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (voice.listening) voice.stop();
              else {
                voiceBaseRef.current = searchQuery.trim();
                voiceNeedsSubmitRef.current = true;
                voice.start();
              }
            }}
            aria-label={voice.listening ? "Stop voice input" : "Search by voice"}
            className={`absolute right-9 inline-flex h-8 w-8 items-center justify-center rounded-full ${
              voice.listening ? "animate-pulse bg-rose-50 text-rose-600" : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>

        <button
          type="submit"
          disabled={searching || voice.listening || !searchQuery.trim()}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 sm:px-4"
        >
          <Search className="h-3.5 w-3.5" />
          {searching ? "Searching..." : "Search"}
        </button>

      </form>
      {(voice.listening || voice.error) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {voice.listening && (
            <>
              <span className="inline-flex items-center gap-2 font-semibold text-rose-700" role="status">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
                Listening{voice.interimText ? `: ${voice.interimText}` : ""}
              </span>
              <button type="button" onClick={voice.stop} className="min-h-9 rounded-lg bg-rose-600 px-3 font-bold text-white">
                Stop
              </button>
            </>
          )}
          {voice.error && <span role="status" className="font-medium text-rose-700">{voice.error}</span>}
        </div>
      )}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void acceptImageFile(file, file.name);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void acceptImageFile(file, file.name || "camera-photo.jpg");
          event.currentTarget.value = "";
        }}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={analyzingImage}
          onClick={() => galleryInputRef.current?.click()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Eye className="h-3.5 w-3.5" />
          Choose photo
        </button>
        <button
          type="button"
          disabled={analyzingImage}
          onClick={() => {
            setCameraError(null);
            setCameraOpen(true);
          }}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Camera className="h-3.5 w-3.5" />
          Camera
        </button>
        <span className="text-[11px] text-slate-500">Or paste a photo into the search field with Ctrl+V.</span>
      </div>
      {pendingPreviewUrl && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <Image
            src={pendingPreviewUrl}
            alt="Selected image search preview"
            width={96}
            height={80}
            unoptimized
            className="h-20 w-24 rounded-lg border border-slate-200 bg-white object-contain"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="truncate text-xs font-semibold text-slate-700">{pendingFileName || "Selected photo"}</p>
            <input
              value={imageHint}
              onChange={(event) => setImageHint(event.target.value)}
              placeholder="Optional: what should we focus on?"
              className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={clearPendingImage}
            aria-label="Remove selected photo"
            className="rounded-lg p-2 text-slate-600 hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={analyzingImage}
            onClick={() => void handleSubmitImageSearch()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {analyzingImage ? "Analyzing..." : "Search image"}
          </button>
        </div>
      )}
      {onOpenHomework && (
        <button
          type="button"
          onClick={onOpenHomework}
          className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
        >
          Open Step-by-step Homework Solver
        </button>
      )}

      {/* Scope Narrowing Row */}
      {activeSubject && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span>Scope:</span>
            <button
              type="button"
              onClick={() => setNarrowToSubject(false)}
              className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                !narrowToSubject
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All {scopeBadge}
            </button>
            <button
              type="button"
              onClick={() => setNarrowToSubject(true)}
              className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                narrowToSubject
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Only {activeSubject.code}
            </button>
          </div>
          <span className="hidden text-[10px] text-slate-400 sm:inline">
            Tip: Use Chat with VidyaSetu to attach photos or import a syllabus PDF
          </span>
        </div>
      )}

      {/* Search / Image Error Banner */}
      {(searchError || imageError) && (
        <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          <span>{searchError || imageError}</span>
          <button
            type="button"
            onClick={() => {
              setSearchError(null);
              setImageError(null);
              setMathSolutionError(null);
            }}
            className="ml-2 shrink-0 font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {(solvingMath || mathSolution || mathSolutionError) && (
        <section className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-900">
              <Sparkles className="h-3.5 w-3.5" />
              Worked Math Solution
            </div>
            {mathSolution && (
              <SpeechControls
                id={`syllabus-math:${searchResult?.query || searchQuery}`}
                text={mathSolution}
                language={speechLanguage}
                compact
              />
            )}
          </div>
          {solvingMath && (
            <p className="text-xs text-slate-600" role="status">
              Identifying the given values, checking the calculations, and preparing a step-by-step solution...
            </p>
          )}
          {mathSolutionError && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-rose-800" role="alert">
              <span>{mathSolutionError}</span>
              <button
                type="button"
                onClick={() => executeSearch(searchResult?.query || searchQuery)}
                className="font-bold underline"
              >
                Retry
              </button>
            </div>
          )}
          {mathSolution && (
            <>
              <MarkdownMath text={mathSolution} className="text-sm leading-relaxed text-slate-800" />
              <VideoExplanationButton
                userId={profile.userId}
                query={searchResult?.query || searchQuery}
                subject={activeSubject?.name || "Mathematics"}
                scope={scopeBadge}
                sourceText={`${searchResult?.query || searchQuery}\n${mathSolution}`}
                language={speechLanguage}
              />
            </>
          )}
        </section>
      )}

      {/* Image Search Loading Banner */}
      {analyzingImage && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-center text-xs font-bold text-indigo-800">
          Reading photo and finding matching notes...
        </div>
      )}

      {/* Image Search Results Panel */}
      {imageResult && (
        <div className="mt-3 space-y-3 rounded-xl border border-violet-200 bg-violet-50/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Sparkles className="h-3 w-3" />
                AI Vision
              </span>
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                {imageResult.cache_hit ? "Cache Hit (Redis)" : `${imageResult.provider || "Vision"} • ${imageResult.model || ""}`}
              </span>
              {imageResult.detected_subject && (
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {imageResult.detected_subject}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setImageResult(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>

          {!imageResult.readable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Photo unclear</strong> — please retake in better light, hold steady, or crop closer to the question/page.
              {imageResult.extracted_text && (
                <div className="mt-1 text-[11px] opacity-80">Note: {imageResult.extracted_text}</div>
              )}
            </div>
          ) : (
            <>
              {/* Collapsible Extracted Text */}
              {imageResult.extracted_text && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setShowExtractedText((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <span>Text Read from Photo</span>
                    {showExtractedText ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {showExtractedText && (
                    <div className="border-t border-slate-100 px-3 py-2 font-mono text-[11px] whitespace-pre-wrap text-slate-700">
                      {imageResult.extracted_text}
                    </div>
                  )}
                </div>
              )}

              {/* Answer / Study Notes Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-violet-700">
                      {imageResult.is_question ? "Step-by-Step Worked Solution" : "Structured Study Notes"}
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900">{imageResult.answer.title}</h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <SpeechControls
                      id={`vision-answer:${imageResult.detected_topic || imageResult.answer.title}`}
                      text={[
                        imageResult.answer.title,
                        imageResult.answer.solution_markdown,
                        ...imageResult.answer.key_points,
                      ].join(". ")}
                      language={speechLanguage}
                      compact
                    />
                    <button
                      type="button"
                      onClick={copyImageAnswer}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedAnswer ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedAnswer ? "Copied" : "Copy"}
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        `*VidyaSetu AI Vision Solution*\n\n*${imageResult.answer.title}*\n\n${imageResult.answer.solution_markdown}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      <Share2 className="h-3 w-3" /> WhatsApp
                    </a>
                  </div>

                </div>

                <SafeMarkdownBlock text={imageResult.answer.solution_markdown} />
                <VideoExplanationButton
                  userId={profile.userId}
                  query={imageResult.answer.title || imageResult.detected_topic}
                  subject={imageResult.detected_subject || activeSubject?.name || "Academic study"}
                  scope={scopeBadge}
                  sourceText={`${imageResult.answer.solution_markdown}\n${imageResult.answer.key_points.join("\n")}`}
                  language={speechLanguage}
                />
                <NoteCardRenderer
                  title={imageResult.answer.title}
                  badge={`${scopeBadge} • ${imageResult.detected_subject || "Study notes"}`}
                  sections={[
                    { text: imageResult.answer.solution_markdown },
                    { title: "Key takeaways", bullets: imageResult.answer.key_points },
                  ]}
                />

                {imageResult.answer.key_points.length > 0 && (
                  <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3">
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                      Key Takeaways
                    </div>
                    <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-800">
                      {imageResult.answer.key_points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Related VidyaSetu Syllabus Notes */}
              {imageResult.related_notes.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                    Related VidyaSetu Syllabus Notes ({imageResult.related_notes.length})
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {imageResult.related_notes.map((item) => {
                      const badge = SOURCE_BADGE_MAP[item.source_type] || SOURCE_BADGE_MAP.verified_syllabus;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[10px] font-bold text-indigo-600">
                              {item.subject} • {item.unit}
                            </span>
                            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-slate-900">{item.title}</div>
                          <MarkdownMath
                            text={item.preview_text}
                            className="mt-0.5 line-clamp-2 text-[11px] text-slate-600"
                          />
                          {item.subject_id && item.topic_id && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectLocalTopic(item.subject_id!, item.topic_id!);
                                setImageResult(null);
                              }}
                              className="mt-1.5 text-[11px] font-bold text-indigo-700 hover:underline"
                            >
                              Open Full Topic Notes →
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {imageResult.grounding_links.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {imageResult.grounding_links.map((g, idx) => (
                    <a
                      key={idx}
                      href={g.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      <span>{g.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Text Search Results Panel */}
      {searchResult && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-800">
              <span>Results for &ldquo;{searchResult.query}&rdquo;</span>
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-slate-200">
                {tierLabel(searchResult.tier, searchResult.cache_hit)}
              </span>
              {searchResult.provider && (
                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                  {searchResult.provider}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <a
                href={searchResult.googleSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
              >
                Open in Google Search <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setSearchResult(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
          </div>

          {/* Typo Suggestions ("Did you mean...") */}
          {searchResult.suggestions && searchResult.suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600">Did you mean:</span>
              {searchResult.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSearchQuery(s);
                    executeSearch(s);
                  }}
                  className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Waterfall Results Cards */}
          {searchResult.results && searchResult.results.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {searchResult.results.map((item) => {
                const badge = SOURCE_BADGE_MAP[item.source_type] || SOURCE_BADGE_MAP.verified_syllabus;
                const canOpenLocal = Boolean(item.subject_id && item.topic_id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-indigo-100 bg-white p-3 transition hover:border-indigo-300"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-bold text-indigo-600">
                          {item.subject} • {item.unit}
                        </span>
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-extrabold text-slate-900">{item.title}</div>
                      <MarkdownMath
                        text={item.preview_text}
                        className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-slate-600"
                      />
                      {item.key_points && item.key_points.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[10px] text-slate-600">
                          {item.key_points.slice(0, 3).map((kp, i) => (
                            <li key={i} className="truncate">
                              {kp}
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2">
                        <NoteCardRenderer
                          title={item.title}
                          badge={`${item.subject} • ${item.unit}`}
                          sections={[{ text: item.body_text || item.preview_text, bullets: item.key_points }]}
                        />
                        <VideoExplanationButton
                          userId={profile.userId}
                          query={item.title}
                          subject={item.subject}
                          scope={scopeBadge}
                          sourceText={`${item.body_text || item.preview_text}\n${(item.key_points || []).join("\n")}`}
                          language={speechLanguage}
                        />
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                      {canOpenLocal && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLocalTopic(item.subject_id!, item.topic_id!);
                            setSearchResult(null);
                          }}
                          className="text-[11px] font-bold text-indigo-700 hover:underline"
                        >
                          Open Full Notes →
                        </button>
                      )}
                      {onAskTutorAboutNote && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutorAboutNote({
                              title: item.title,
                              snippet: item.preview_text || item.body_text.slice(0, 600),
                              subject: item.subject,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 hover:bg-violet-100"
                        >
                          <Sparkles className="h-2.5 w-2.5" /> Ask Tutor
                        </button>
                      )}
                      {item.file_url && (
                        <>
                          <a
                            href={item.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3" /> Preview
                          </a>
                          <a
                            href={item.file_url}
                            download
                            className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Download className="h-3 w-3" /> Download
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs text-slate-600">
              <span>
                No direct syllabus match inside <strong>{scopeBadge}</strong> yet.
              </span>
              <button
                type="button"
                disabled={searching}
                onClick={() => executeSearch(searchResult.query, { skipFallback: false })}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" /> Request AI / Web Answer
              </button>
            </div>
          )}

          {/* Grounded Web Answer + Links */}
          {(searchResult.webAnswer || (searchResult.grounding_links && searchResult.grounding_links.length > 0)) && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                  Web / Google Grounded Answer
                </div>
                {searchResult.webAnswer && (
                  <SpeechControls
                    id={`web-answer:${searchResult.query}`}
                    text={searchResult.webAnswer}
                    language={speechLanguage}
                    compact
                  />
                )}
              </div>
              {searchResult.webAnswer && <SafeMarkdownBlock text={searchResult.webAnswer} />}
              {searchResult.webAnswer && (
                <div className="mt-2">
                  <NoteCardRenderer
                    title={searchResult.query}
                    badge={scopeBadge}
                    sections={[{ title: "Web grounded answer", text: searchResult.webAnswer }]}
                  />
                  <VideoExplanationButton
                    userId={profile.userId}
                    query={searchResult.query}
                    subject={activeSubject?.name || "Academic study"}
                    scope={scopeBadge}
                    sourceText={searchResult.webAnswer}
                    language={speechLanguage}
                  />
                </div>
              )}
              {(searchResult.grounding_links?.length || searchResult.webResults?.length || 0) > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(searchResult.grounding_links || searchResult.webResults || []).map((w, idx) => (
                    <a
                      key={idx}
                      href={w.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      <span>{w.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Camera Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Camera Question Capture"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Camera className="h-4 w-4 text-indigo-600" />
                Capture Question or Textbook Page
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setCameraOpen(false);
                }}
                aria-label="Close camera modal"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative bg-slate-950">
              {cameraError ? (
                <div className="space-y-3 p-6 text-center text-xs text-slate-200">
                  <p>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                  >
                    <Camera className="h-4 w-4" />
                    Take Photo with Device Camera
                  </button>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="max-h-[380px] w-full object-contain"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setCameraOpen(false);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!cameraReady || Boolean(cameraError)}
                onClick={handleCaptureFromVideo}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                Capture Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
