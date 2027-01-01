"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Camera, ImagePlus, Loader2, Mic, MicOff, RotateCcw, Trash2 } from "lucide-react";
import type { LanguageCode, StudentProfile, SyllabusMode } from "@/lib/types";
import { useSelectedSpeechLanguage } from "@/lib/speech";
import { NoteCardRenderer, type NoteCardSection } from "@/components/NoteCardRenderer";
import { VideoExplanationButton } from "@/components/VideoExplanationButton";
import { describeProfileCurriculum } from "@/data/academic-catalog";
import { compressImageFile } from "@/lib/compress-image";
import { useVoiceInput } from "@/lib/useVoiceInput";

const MarkdownMath = dynamic(
  () => import("@/components/MarkdownMath").then((module) => module.MarkdownMath),
  { ssr: false, loading: () => <span className="animate-pulse text-slate-400">Rendering…</span> }
);

interface SolvedQuestion {
  number: string;
  extracted_text: string;
  subject: string;
  topic: string;
  given: string;
  formula_or_concept: string;
  steps: string[];
  final_answer: string;
  common_mistake: string;
  verification_check: string;
}

interface HomeworkResult {
  readable: boolean;
  questions_detected: SolvedQuestion[];
  summary_note: string;
}

interface HomeworkImage {
  id: string;
  file: File;
  preview: string;
  rotation: number;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "te", label: "Telugu" },
  { code: "hi", label: "Hindi" },
  { code: "ta", label: "Tamil" },
  { code: "kn", label: "Kannada" },
  { code: "ml", label: "Malayalam" },
];

function getProfileScope(profile: StudentProfile, mode: SyllabusMode): Record<string, string> {
  return {
    mode,
    board: mode === "competitive"
      ? "COMPETITIVE"
      : profile.stream === "school"
        ? profile.schoolBoard
        : profile.stream === "inter"
          ? profile.interBoard
          : profile.engRegulation,
    stream: mode === "competitive" ? "competitive" : profile.stream,
    class_or_year: mode === "competitive"
      ? profile.competitiveTrack.toUpperCase()
      : profile.stream === "school"
        ? profile.schoolClass
        : profile.stream === "inter"
          ? profile.interYear
          : profile.engYear,
    semester: profile.stream === "engineering" ? profile.engSemester : "",
    subject: "",
    unit: "",
  };
}

export function HomeworkSolver({
  profile,
  syllabusMode,
  onFollowUpInChat,
}: {
  profile: StudentProfile;
  syllabusMode: SyllabusMode;
  onFollowUpInChat: (prompt: string) => void;
}) {
  const [language, setLanguage] = useSelectedSpeechLanguage(profile.preferredLanguage, profile.userId);
  const [text, setText] = useState("");
  const voiceBaseRef = useRef("");
  const voice = useVoiceInput({
    language,
    onInterim: (transcript) => setText([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
    onFinal: (transcript) => setText([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
  });
  const [selector, setSelector] = useState("All questions");
  const [customSelector, setCustomSelector] = useState("");
  const [images, setImages] = useState<HomeworkImage[]>([]);
  const [result, setResult] = useState<HomeworkResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const solveAbortRef = useRef<AbortController | null>(null);
  const solveInFlightRef = useRef(false);
  const processingImagesRef = useRef(false);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const scope = getProfileScope(profile, syllabusMode);

  useEffect(() => () => {
    imagesRef.current.forEach((image) => URL.revokeObjectURL(image.preview));
    solveAbortRef.current?.abort();
  }, []);

  async function addImages(files: FileList | File[]) {
    if (!files.length || processingImagesRef.current) return;
    const candidates = Array.from(files);
    const supported = candidates.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    const availableSlots = Math.max(0, 3 - images.length);
    if (!supported.length) {
      setError("Choose a JPG, PNG, or WebP image. If pasting, copy the image itself first.");
      return;
    }
    if (!availableSlots) {
      setError("Up to 3 homework photos can be attached.");
      return;
    }

    const additions: HomeworkImage[] = [];
    processingImagesRef.current = true;
    setProcessingImages(true);
    setError("");
    try {
      for (const file of supported.slice(0, availableSlots)) {
        if (file.size > 25 * 1024 * 1024) {
          throw new Error("This photo is too large to process. Crop it or choose a smaller image.");
        }
        const compressed = await compressImageFile(file);
        additions.push({
          id: crypto.randomUUID(),
          file: compressed,
          preview: URL.createObjectURL(compressed),
          rotation: 0,
        });
      }
      setImages((previous) => [...previous, ...additions].slice(0, 3));
      if (supported.length !== candidates.length) {
        setError("Some files were skipped. Only JPG, PNG, and WebP photos are supported.");
      } else if (supported.length > availableSlots) {
        setError("Only the first available photo slots were added; up to 3 photos can be attached.");
      }
    } catch (imageError) {
      additions.forEach((image) => URL.revokeObjectURL(image.preview));
      setError(imageError instanceof Error ? imageError.message : "Could not prepare this photo. Try another image.");
    } finally {
      processingImagesRef.current = false;
      setProcessingImages(false);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLFormElement>) {
    const files = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (files.length) {
      event.preventDefault();
      void addImages(files);
    }
    setResult(null);
  }

  function removeImage(imageId: string) {
    const image = images.find((item) => item.id === imageId);
    if (image) URL.revokeObjectURL(image.preview);
    setImages((previous) => previous.filter((item) => item.id !== imageId));
  }

  async function solve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (solveInFlightRef.current || loading || processingImagesRef.current || (!text.trim() && images.length === 0)) return;
    solveInFlightRef.current = true;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const form = new FormData();
      form.append("text", text.trim());
      form.append("questionSelector", selector === "Custom" ? customSelector.trim() || "All questions" : selector);
      form.append("language", language);
      Object.entries(scope).forEach(([key, value]) => form.append(key, value));
      for (const image of images) {
        const prepared = image.rotation ? await compressImageFile(image.file, { rotation: image.rotation }) : image.file;
        form.append("images", prepared, prepared.name);
      }
      const totalImageBytes = images.reduce((total, image) => total + image.file.size, 0);
      if (totalImageBytes >= 2 * 1024 * 1024) {
        throw new Error("The prepared photos exceed 2 MB. Remove a photo or choose a smaller crop.");
      }
      const controller = new AbortController();
      solveAbortRef.current?.abort();
      solveAbortRef.current = controller;
      const response = await fetch("/api/homework/solve", { method: "POST", body: form, signal: controller.signal, credentials: "include" });
      const payload = (await response.json()) as HomeworkResult & { error?: string };
      if (!response.ok) throw new Error(payload.error || `Homework solve failed (HTTP ${response.status}).`);
      if (!payload || typeof payload.readable !== "boolean" || !Array.isArray(payload.questions_detected) || typeof payload.summary_note !== "string") {
        throw new Error("Homework Solver returned an invalid response. Please retry.");
      }
      setResult(payload);
    } catch (solveError) {
      setError(solveError instanceof Error ? solveError.message : "Could not solve this homework. Please retry.");
    } finally {
      solveInFlightRef.current = false;
      setLoading(false);
    }
  }

  const solvedText = result
    ? `${result.summary_note}\n\n${result.questions_detected.map((question) => [
      `${question.number}: ${question.extracted_text}`,
      `Subject: ${question.subject} | Topic: ${question.topic}`,
      `Given: ${question.given}`,
      `Formula/concept: ${question.formula_or_concept}`,
      ...question.steps.map((step, index) => `Step ${index + 1}: ${step}`),
      `Final answer: ${question.final_answer}`,
      `Common mistake: ${question.common_mistake}`,
      `Verification: ${question.verification_check}`,
    ].join("\n")).join("\n\n")}`
    : "";
  const noteSections: NoteCardSection[] = result
    ? result.questions_detected.map((question) => ({
      title: `${question.number} • ${question.subject} • ${question.topic}`,
      text: `Problem: ${question.extracted_text}\nGiven: ${question.given}\nFormula / concept: ${question.formula_or_concept}`,
      bullets: [
        ...question.steps.map((step, index) => `Step ${index + 1}: ${step}`),
        `Final answer: ${question.final_answer}`,
        `Verification: ${question.verification_check}`,
        `Common mistake: ${question.common_mistake}`,
      ],
    }))
    : [];

  return (
    <section className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-5 sm:py-6">
      <header className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 p-4 sm:p-6">
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">Step-by-step Homework Solver</h1>
        <p className="mt-1 text-sm text-slate-600">Upload a page or paste problems. VidyaSetu solves every readable question and flags anything that needs a clearer photo.</p>
      </header>

      <form onSubmit={(event) => void solve(event)} onPaste={handlePaste} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-700">
            Response language
            <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Questions to solve
            <select value={selector} onChange={(event) => setSelector(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              {["All questions", "Q1 only", "Q2 only", "Q3 only", "Q4 only", "Q5 only", "Custom"].map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
        </div>
        {selector === "Custom" && <input value={customSelector} onChange={(event) => setCustomSelector(event.target.value)} placeholder="For example: Q3 only" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2" />}
        <label className="block text-xs font-bold text-slate-700">
          Problem text (optional if you upload a photo)
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={5} placeholder="Type or paste homework problems here…" className="mt-1 block min-h-32 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal leading-relaxed" />
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (voice.listening) voice.stop();
                else {
                  voiceBaseRef.current = text.trim();
                  voice.start();
                }
              }}
              aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-bold ${
                voice.listening
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {voice.listening ? "Stop recording" : "Speak"}
            </button>
            {voice.listening && (
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700" role="status">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
                Listening{voice.interimText ? `: ${voice.interimText}` : ""}
              </span>
            )}
            {voice.error && <span className="text-xs font-medium text-rose-700" role="status">{voice.error}</span>}
          </span>
        </label>

        <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { void addImages(Array.from(event.target.files || [])); event.currentTarget.value = ""; }} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(event) => { void addImages(Array.from(event.target.files || [])); event.currentTarget.value = ""; }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => cameraRef.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-700"><Camera className="h-4 w-4" /> Camera</button>
          <button type="button" onClick={() => galleryRef.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-700"><ImagePlus className="h-4 w-4" /> Gallery</button>
          <span className="self-center text-xs text-slate-500">{processingImages ? "Preparing photos…" : `${images.length}/3 photos • compressed on this device`}</span>
        </div>
        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {images.map((image) => (
              <div key={image.id} className="relative overflow-hidden rounded-xl border border-slate-200">
                {/* The local object URL exists only while this component is mounted. */}
                <Image src={image.preview} alt={image.file.name} width={320} height={128} unoptimized className="h-32 w-full bg-slate-50 object-contain" style={{ transform: `rotate(${image.rotation}deg)` }} />
                <div className="absolute inset-x-1 bottom-1 flex justify-between">
                  <button type="button" onClick={() => setImages((items) => items.map((item) => item.id === image.id ? { ...item, rotation: (item.rotation + 90) % 360 } : item))} aria-label="Rotate image 90 degrees" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow"><RotateCcw className="h-4 w-4" /></button>
                  <button type="button" onClick={() => removeImage(image.id)} aria-label="Remove homework photo" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-rose-600 shadow"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <button type="submit" disabled={loading || processingImages || (!text.trim() && images.length === 0)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 sm:w-auto">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Solving every readable question…</> : "Solve Homework"}
        </button>
      </form>

      {result && (
        <section className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-6">
          {!result.readable && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{result.summary_note || "Some parts need a clearer retake."}</p>}
          {result.questions_detected.map((question) => (
            <article key={`${question.number}-${question.extracted_text}`} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <header>
                <h2 className="text-base font-bold text-slate-900">{question.number}: {question.topic}</h2>
                <p className="text-xs text-slate-500">{question.subject} • {question.extracted_text}</p>
              </header>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3"><b className="text-xs">Given</b><MarkdownMath text={question.given} className="mt-1 text-sm" /></div>
                <div className="rounded-lg bg-slate-50 p-3"><b className="text-xs">Formula / concept</b><MarkdownMath text={question.formula_or_concept} className="mt-1 text-sm" /></div>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {question.steps.map((step, index) => <li key={`${index}-${step}`}><MarkdownMath text={step} className="inline text-sm" /></li>)}
              </ol>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3"><b className="text-xs text-emerald-900">Final answer</b><MarkdownMath text={question.final_answer} className="mt-1 text-sm font-semibold" /></div>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <p><b>Verification:</b> <MarkdownMath text={question.verification_check} className="inline" /></p>
                <p><b>Common mistake:</b> <MarkdownMath text={question.common_mistake} className="inline" /></p>
              </div>
              <VideoExplanationButton
                userId={profile.userId}
                query={`${question.subject}: ${question.topic} — ${question.extracted_text}`}
                subject={question.subject}
                scope={describeProfileCurriculum(profile, syllabusMode)}
                sourceText={`${question.extracted_text}\n${question.given}\n${question.formula_or_concept}\n${question.steps.join("\n")}\nFinal answer: ${question.final_answer}\n${question.verification_check}`}
                language={language}
                label="Watch this solution"
              />
            </article>
          ))}
          {result.summary_note && <p className="text-sm text-slate-700">{result.summary_note}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onFollowUpInChat(`Please follow up on this solved homework and answer my next question using the full solution:\n\n${solvedText}`)} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white">Follow up in Chat</button>
            <VideoExplanationButton userId={profile.userId} query={result.questions_detected.map((question) => `${question.subject} ${question.topic}`).join("; ") || result.summary_note} subject={result.questions_detected[0]?.subject || "Homework"} scope={describeProfileCurriculum(profile, syllabusMode)} sourceText={solvedText} language={language} />
            <NoteCardRenderer title="Homework Solution" badge={describeProfileCurriculum(profile, syllabusMode)} sections={[{ text: result.summary_note }, ...noteSections]} />
          </div>
        </section>
      )}
    </section>
  );
}
