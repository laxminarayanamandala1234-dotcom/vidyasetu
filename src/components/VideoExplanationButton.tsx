"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Video, X } from "lucide-react";
import { useBackOverlay } from "@/lib/useBackOverlay";
import type { LanguageCode } from "@/lib/types";

const VIDEO_LANGUAGES: { code: LanguageCode; label: string; voice: string }[] = [
  { code: "en", label: "English", voice: "en-IN" },
  { code: "te", label: "Telugu", voice: "te-IN" },
  { code: "hi", label: "Hindi", voice: "hi-IN" },
  { code: "ta", label: "Tamil", voice: "ta-IN" },
  { code: "kn", label: "Kannada", voice: "kn-IN" },
  { code: "ml", label: "Malayalam", voice: "ml-IN" },
];

interface VideoResult {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

interface StoryScene {
  title: string;
  narration: string;
  caption: string;
  highlight: string;
}

interface PlayerResponse {
  mode: "youtube" | "animated";
  videos: VideoResult[];
  scenes: StoryScene[];
  languageName: string;
  error?: string;
}

interface VideoExplanationButtonProps {
  query: string;
  subject?: string;
  scope?: string;
  sourceText?: string;
  language?: LanguageCode;
  label?: string;
}

function buildLocalScenes(query: string, sourceText: string): StoryScene[] {
  const parts = sourceText
    .split(/(?<=[.!?।])\s+|\n+/u)
    .map((part) => part.trim())
    .filter(Boolean);
  const labels = ["Understand the question", "Identify the key idea", "Explore the detail", "Connect the steps", "Check your understanding"];
  return labels.map((title, index) => {
    const caption = parts[index] || parts[0] || query;
    return {
      title,
      narration: caption,
      caption,
      highlight: caption.split(/[,:;.!?]/u).find((word) => word.trim().length > 3)?.trim().slice(0, 90) || query.slice(0, 90),
    };
  });
}

export function VideoExplanationButton({
  query,
  subject = "Academic study",
  scope = "General curriculum",
  sourceText = query,
  language = "en",
  label = "Watch Video Explanation",
}: VideoExplanationButtonProps) {
  const [open, setOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>(
    VIDEO_LANGUAGES.some((item) => item.code === language) ? language : "en"
  );
  const [forceAnimated, setForceAnimated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [player, setPlayer] = useState<PlayerResponse | null>(null);
  const [videoIndex, setVideoIndex] = useState(0);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [speed, setSpeed] = useState(1);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setSelectedLanguage(VIDEO_LANGUAGES.some((item) => item.code === language) ? language : "en");
  }, [language]);

  useEffect(() => {
    if (!open) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError("");
    setPlayer(null);
    setVideoIndex(0);
    setSceneIndex(0);
    setIsPlaying(false);
    setIsPaused(false);
    void fetch("/api/video/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        subject,
        scope,
        sourceText,
        language: selectedLanguage,
        forceAnimated,
      }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json() as PlayerResponse;
        if (!response.ok) throw new Error(result.error || "Video explanation could not be loaded.");
        setPlayer(result);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Video explanation could not be loaded.");
        setPlayer({
          mode: "animated",
          videos: [],
          scenes: buildLocalScenes(query, sourceText),
          languageName: VIDEO_LANGUAGES.find((item) => item.code === selectedLanguage)?.label || "English",
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, query, subject, scope, sourceText, selectedLanguage, forceAnimated]);

  useEffect(() => () => {
    controllerRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  useEffect(() => {
    if (!open || player?.mode !== "animated" || !isPlaying || !player.scenes[sceneIndex]) return;
    if (!("speechSynthesis" in window)) {
      setIsPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(player.scenes[sceneIndex].narration);
    utterance.lang = VIDEO_LANGUAGES.find((item) => item.code === selectedLanguage)?.voice || "en-IN";
    utterance.rate = speed;
    utterance.onend = () => {
      if (sceneIndex < player.scenes.length - 1) setSceneIndex((index) => index + 1);
      else setIsPlaying(false);
    };
    utterance.onerror = () => setIsPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [open, player, isPlaying, sceneIndex, selectedLanguage, speed]);

  function closePlayer() {
    controllerRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    setOpen(false);
  }

  useBackOverlay(open, closePlayer);

  function moveScene(nextIndex: number) {
    const count = player?.scenes.length || 0;
    if (!count) return;
    const wasPlaying = isPlaying;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPaused(false);
    setIsPlaying(false);
    setSceneIndex(Math.max(0, Math.min(count - 1, nextIndex)));
    if (wasPlaying) requestAnimationFrame(() => setIsPlaying(true));
  }

  function replay() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsPaused(false);
    setIsPlaying(false);
    setSceneIndex(0);
    requestAnimationFrame(() => setIsPlaying(true));
  }

  const currentScene = player?.scenes[sceneIndex];
  const activeVideo = player?.videos[videoIndex];
  const languageName = VIDEO_LANGUAGES.find((item) => item.code === selectedLanguage)?.label || "English";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setForceAnimated(false);
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
      >
        <Video className="h-4 w-4" /> {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label="Video explanation player">
          <section className="flex max-h-[96dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-3 sm:px-5">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-extrabold text-slate-900">{query}</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">{subject} · {scope}</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600">
                  Language
                  <select
                    value={selectedLanguage}
                    onChange={(event) => {
                      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                      setIsPlaying(false);
                      setSelectedLanguage(event.target.value as LanguageCode);
                    }}
                    className="ml-2 min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                  >
                    {VIDEO_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
                  </select>
                </label>
                <button type="button" onClick={closePlayer} className="min-h-11 min-w-11 rounded-lg hover:bg-slate-100" aria-label="Close video player"><X className="mx-auto h-4 w-4" /></button>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
              <p className="mb-3 text-xs font-bold text-indigo-800" aria-live="polite">
                {loading
                  ? "Finding a language-matched explanation…"
                  : player?.mode === "youtube"
                    ? `YouTube · ${languageName}`
                    : `VidyaSetu Animated Explainer · ${languageName}`}
              </p>
              {error && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
              {loading ? (
                <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-100 text-sm text-slate-500">Loading in-page lesson…</div>
              ) : player?.mode === "youtube" && activeVideo ? (
                <>
                  <div className="aspect-video overflow-hidden rounded-xl bg-slate-900">
                    <iframe
                      key={`${activeVideo.videoId}-${selectedLanguage}`}
                      title={activeVideo.title}
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.videoId}?rel=0&modestbranding=1&hl=${selectedLanguage}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      className="h-full w-full"
                      onError={() => setForceAnimated(true)}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="mr-auto text-xs font-semibold text-slate-700">{activeVideo.title} · {activeVideo.channel}</span>
                    <button type="button" onClick={() => setForceAnimated(true)} className="min-h-11 rounded-lg border border-indigo-200 px-3 text-xs font-bold text-indigo-700">Switch to Animated Explanation</button>
                  </div>
                  {player.videos.length > 1 && (
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {player.videos.map((video, index) => (
                        <button key={video.videoId} type="button" onClick={() => setVideoIndex(index)} className={`overflow-hidden rounded-lg border text-left ${videoIndex === index ? "border-indigo-500 ring-2 ring-indigo-100" : "border-slate-200"}`}>
                          {video.thumbnail && <img src={video.thumbnail} alt="" className="aspect-video w-full object-cover" />}
                          <span className="block p-2 text-[11px] font-semibold text-slate-700">{video.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : currentScene ? (
                <div className="space-y-3">
                  <div className="relative flex aspect-video flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950 p-5 text-white sm:p-8">
                    <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-indigo-400/20 blur-2xl" />
                    <div className="relative">
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-200">Scene {sceneIndex + 1} / {player?.scenes.length}</p>
                      <h3 className="mt-2 text-xl font-extrabold sm:text-3xl">{currentScene.title}</h3>
                    </div>
                    <div className="relative my-4 rounded-xl border border-white/20 bg-white/10 p-4 text-sm leading-relaxed backdrop-blur sm:text-lg" key={`${sceneIndex}-${currentScene.highlight}`}>
                      <span className="animate-pulse rounded bg-amber-300/25 px-1 text-amber-200">{currentScene.highlight}</span>
                      <p className="mt-2">{currentScene.caption}</p>
                    </div>
                    <p className="relative text-[11px] text-indigo-100">{subject} · {scope}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => moveScene(sceneIndex - 1)} disabled={sceneIndex === 0} className="min-h-11 min-w-11 rounded-lg border border-slate-300 disabled:opacity-40" aria-label="Previous scene"><SkipBack className="mx-auto h-4 w-4" /></button>
                    <button
                      type="button"
                      onClick={() => {
                        if ("speechSynthesis" in window && isPlaying && !isPaused) {
                          window.speechSynthesis.pause();
                          setIsPaused(true);
                        } else if ("speechSynthesis" in window && isPlaying && isPaused) {
                          window.speechSynthesis.resume();
                          setIsPaused(false);
                        } else {
                          setIsPaused(false);
                          setIsPlaying(true);
                        }
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white"
                    >
                      {isPlaying && !isPaused ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      {isPlaying && !isPaused ? "Pause" : isPaused ? "Resume" : "Play"}
                    </button>
                    <button type="button" onClick={replay} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold"><RotateCcw className="h-4 w-4" /> Replay</button>
                    <button type="button" onClick={() => moveScene(sceneIndex + 1)} disabled={sceneIndex >= (player?.scenes.length || 1) - 1} className="min-h-11 min-w-11 rounded-lg border border-slate-300 disabled:opacity-40" aria-label="Next scene"><SkipForward className="mx-auto h-4 w-4" /></button>
                    <label className="ml-auto text-[11px] font-semibold text-slate-600">Speed
                      <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="ml-1 min-h-11 rounded-lg border border-slate-300 bg-white px-2">
                        {[0.75, 1, 1.25, 1.5].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
                      </select>
                    </label>
                    <button type="button" onClick={() => setCaptionsEnabled((enabled) => !enabled)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-[11px] font-semibold">{captionsEnabled ? "Captions: On" : "Captions: Off"}</button>
                  </div>
                  <input
                    type="range"
                    aria-label="Lesson progress"
                    min={0}
                    max={Math.max(0, (player?.scenes.length || 1) - 1)}
                    value={sceneIndex}
                    onChange={(event) => moveScene(Number(event.target.value))}
                    className="w-full accent-indigo-600"
                  />
                  {captionsEnabled && <p aria-live="polite" className="rounded-lg bg-slate-100 p-3 text-sm text-slate-800">{currentScene.caption}</p>}
                  {!("speechSynthesis" in window) && <p className="text-xs text-amber-700">Voice narration is unavailable in this browser; the animated slides and captions remain available.</p>}
                </div>
              ) : (
                <div role="alert" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <p>No embeddable video was found. Switch to the built-in animated lesson.</p>
                  <button type="button" onClick={() => setForceAnimated(true)} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white">Animated Lesson</button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
