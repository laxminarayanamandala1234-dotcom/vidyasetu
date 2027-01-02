"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Bot,
  BookOpenCheck,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Globe,
  ImagePlus,
  Info,
  Languages,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Square,
  Trash2,
  X,
  Share2,
  WandSparkles,
} from "lucide-react";
import type { ChatMessageItem, LanguageCode, StudentProfile, SyllabusMode } from "@/lib/types";
import type { ChatLanguageStyle } from "@/lib/chat-stream";
import { HomeworkSolver } from "@/components/HomeworkSolver";
import { useVoiceInput } from "@/lib/useVoiceInput";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { SpeechControls } from "@/components/SpeechControls";
import { stopSpeech, useSelectedSpeechLanguage } from "@/lib/speech";
import { NoteCardRenderer } from "@/components/NoteCardRenderer";
import { VideoExplanationButton } from "@/components/VideoExplanationButton";
import { compressImageFile } from "@/lib/compress-image";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { detectImageIntent } from "@/lib/image-intent";

const MarkdownMath = dynamic(
  () => import("@/components/MarkdownMath").then((module) => module.MarkdownMath),
  { ssr: false, loading: () => <span className="animate-pulse text-slate-400">Rendering…</span> }
);

export interface ActiveNoteContextPayload {
  title: string;
  snippet: string;
  subject?: string;
}

function speechTextForMessage(message: LocalChatMsg): string {
  const explanation = normalizeChatExplanation(message.explanation);
  if (!explanation) return message.content;
  return [
    message.content,
    explanation.overview,
    ...explanation.steps,
    explanation.diagramTitle,
    ...explanation.diagramNodes,
    ...explanation.examples.flatMap((example) => [example.title, example.description]),
  ].join(". ");
}

interface StudyChatBoxProps {
  userId?: string;
  userName?: string;
  profile?: StudentProfile;
  preferredLanguage: LanguageCode;
  activeNoteContext?: ActiveNoteContextPayload | null;
  onClearActiveNoteContext?: () => void;
  syllabusMode?: SyllabusMode;
  studentScopeContext?: string;
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
  onOpenHomework?: () => void;
  autoOpenHomework?: boolean;
  onAutoOpenHomeworkHandled?: () => void;
  scopeKey?: string;
  onRefreshSyllabus?: () => Promise<void>;
  onOpenSuggestedTopic: (subjectId: string, topicId: string) => void;
}

interface LocalChatMsg extends ChatMessageItem {
  provider?: string;
  model?: string;
  isError?: boolean;
  retryQuery?: string;
  explanation?: ChatExplanation;
  attachmentCount?: number;
  generatedImagePrompt?: string;
  generatedImageThumbnail?: string;
}

interface ChatExplanation {
  overview: string;
  steps: string[];
  diagramTitle: string;
  diagramNodes: string[];
  examples: { title: string; description: string }[];
}

interface LocalChatThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  renamed: boolean;
  messages: LocalChatMsg[];
  legacyServerHistory?: boolean;
}

interface ChatPhoto {
  id: string;
  file: File;
  preview: string;
  rotation: number;
}

async function compressChatPhoto(file: File, rotation: number): Promise<File> {
  return compressImageFile(file, { rotation, maxDimension: 1400, maxBytes: 600 * 1024 });
}

function normalizeChatExplanation(value: unknown): ChatExplanation | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<ChatExplanation>;
  if (!Array.isArray(data.steps) || !Array.isArray(data.diagramNodes) || !Array.isArray(data.examples)) {
    return null;
  }
  const steps = data.steps.filter((step): step is string => typeof step === "string" && Boolean(step.trim()));
  const diagramNodes = data.diagramNodes.filter(
    (node): node is string => typeof node === "string" && Boolean(node.trim())
  );
  const examples = data.examples.filter(
    (example): example is { title: string; description: string } =>
      Boolean(
        example &&
          typeof example.title === "string" &&
          typeof example.description === "string"
      )
  );
  if (steps.length < 2 || diagramNodes.length < 2 || examples.length === 0) return null;
  return {
    overview: typeof data.overview === "string" ? data.overview.slice(0, 800) : "",
    steps: steps.slice(0, 7).map((step) => step.slice(0, 600)),
    diagramTitle:
      typeof data.diagramTitle === "string" ? data.diagramTitle.slice(0, 160) : "How it works",
    diagramNodes: diagramNodes.slice(0, 6).map((node) => node.slice(0, 160)),
    examples: examples.slice(0, 2).map((example) => ({
      title: example.title.slice(0, 120),
      description: example.description.slice(0, 800),
    })),
  };
}

function wrapDiagramLabel(label: string, maxLength = 34): string[] {
  const words = label.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (Array.from(next).length <= maxLength || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
    if (lines.length === 2) break;
  }
  if (line && lines.length < 3) lines.push(line);
  return lines.slice(0, 3);
}

function ExplanationFlowchart({ title, nodes }: { title: string; nodes: string[] }) {
  const boxHeight = 58;
  const stepHeight = 92;
  const top = 12;
  const width = 320;
  const height = top * 2 + boxHeight + Math.max(0, nodes.length - 1) * stepHeight;
  return (
    <svg
      role="img"
      aria-label={`Flowchart: ${title}`}
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
    >
      <defs>
        <marker id="chat-explanation-arrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill="#6366f1" />
        </marker>
      </defs>
      {nodes.map((node, index) => {
        const y = top + index * stepHeight;
        const lines = wrapDiagramLabel(node);
        const baseline = y + (boxHeight - lines.length * 14) / 2 + 11;
        return (
          <g key={`${index}-${node}`}>
            {index < nodes.length - 1 && (
              <line
                x1={width / 2}
                y1={y + boxHeight + 2}
                x2={width / 2}
                y2={y + stepHeight - 4}
                stroke="#818cf8"
                strokeWidth="2"
                markerEnd="url(#chat-explanation-arrow)"
              />
            )}
            <rect
              x="12"
              y={y}
              width={width - 24}
              height={boxHeight}
              rx="12"
              fill="#eef2ff"
              stroke="#a5b4fc"
            />
            <text
              x={width / 2}
              y={baseline}
              textAnchor="middle"
              className="fill-slate-800"
              fontSize="11"
              fontWeight="600"
            >
              {lines.map((line, lineIndex) => (
                <tspan key={lineIndex} x={width / 2} dy={lineIndex === 0 ? 0 : 14}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function createChatThread(): LocalChatThread {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  return { id, title: "New chat", createdAt: now, updatedAt: now, renamed: false, messages: [] };
}

function titleFromMessages(messages: LocalChatMsg[]): string {
  const firstUserMessage = messages.find((message) => message.role === "user" && message.content.trim());
  if (!firstUserMessage) return "New chat";
  const title = firstUserMessage.content.replace(/\s+/g, " ").trim();
  return title.length > 42 ? `${title.slice(0, 39)}...` : title;
}

function latestThreadExplanation(messages: LocalChatMsg[]): ChatExplanation | null {
  for (const message of [...messages].reverse()) {
    if (message.role !== "assistant" || !message.explanation) continue;
    const explanation = normalizeChatExplanation(message.explanation);
    if (explanation) return explanation;
  }
  return null;
}

const LANG_META: Record<LanguageCode, { label: string; placeholder: string }> = {
  en: {
    label: "English",
    placeholder: "Ask anything in English...",
  },
  te: {
    label: "తెలుగు",
    placeholder: "తెలుగులో ఏదైనా అడగండి...",
  },
  hi: {
    label: "हिन्दी",
    placeholder: "हिन्दी में कोई भी प्रश्न पूछें...",
  },
  ta: {
    label: "தமிழ்",
    placeholder: "தமிழில் ஏதேனும் கேளுங்கள்...",
  },
  kn: {
    label: "ಕನ್ನಡ",
    placeholder: "ಕನ್ನಡದಲ್ಲಿ ಏನಾದರೂ ಕೇಳಿ...",
  },
  ml: {
    label: "മലയാളം",
    placeholder: "മലയാളത്തിൽ എന്തും ചോദിക്കൂ...",
  },
  mr: {
    label: "मराठी",
    placeholder: "मराठीत काहीही विचारा...",
  },
  bn: {
    label: "বাংলা",
    placeholder: "বাংলায় যেকোনো কিছু জিজ্ঞাসা করুন...",
  },
  gu: {
    label: "ગુજરાતી",
    placeholder: "ગુજરાતીમાં કંઈપણ પૂછો...",
  },
  pa: {
    label: "ਪੰਜਾਬੀ",
    placeholder: "ਪੰਜਾਬੀ ਵਿੱਚ ਕੁਝ ਵੀ ਪੁੱਛੋ...",
  },
  ur: {
    label: "اردو",
    placeholder: "اردو میں کچھ بھی پوچھیں...",
  },
};

const ALL_LANGUAGES: LanguageCode[] = ["en", "te", "hi", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "ur"];
const MAX_RAW_CHAT_PHOTO_BYTES = 15 * 1024 * 1024;

function isLanguageCode(value: string): value is LanguageCode {
  return Object.prototype.hasOwnProperty.call(LANG_META, value);
}

const FormattedChatText = React.memo(function FormattedChatText({
  content,
  isUser,
  isStreaming,
}: {
  content: string;
  isUser: boolean;
  isStreaming: boolean;
}) {
  if (isUser || isStreaming) {
    return <div className="whitespace-pre-wrap">{content}</div>;
  }
  return <MarkdownMath text={content} className="space-y-2" />;
});

interface ChatMessageRowProps {
  userId: string;
  message: LocalChatMsg;
  index: number;
  isLastAssistant: boolean;
  isStreamingPlaceholder: boolean;
  showThinkingDots: boolean;
  showRetry: boolean;
  isCopied: boolean;
  onCopy: (message: LocalChatMsg) => void;
  onRetry: (index: number, query: string) => void;
  onRegenerate: () => void;
  onOpenSuggestedTopic: (subjectId: string, topicId: string) => void;
  onSendMessage: (message: string) => void;
  language: LanguageCode;
  scopeLabel: string;
  generatedImageUrl?: string;
  generatingImage: boolean;
  onRegenerateImage: (prompt: string) => void;
}

function safeGeneratedImageSource(source: string | undefined): string {
  return source && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(source)
    ? source
    : "";
}

function createImageThumbnail(source: string): Promise<string> {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(1, 180 / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const context = canvas.getContext("2d");
        if (!context) {
          resolve("");
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const thumbnail = canvas.toDataURL("image/jpeg", 0.55);
        resolve(thumbnail.length <= 40_000 ? thumbnail : "");
      } catch {
        resolve("");
      }
    };
    image.onerror = () => resolve("");
    image.src = source;
  });
}

async function convertImageToPng(source: string): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new window.Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Could not prepare the image for download."));
    element.src = source;
  });
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image download is unavailable in this browser.");
  context.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the PNG download.")), "image/png");
  });
}

function GeneratedImageCard({
  imageUrl,
  thumbnail,
  prompt,
  loading,
  error,
  onRegenerate,
}: {
  imageUrl?: string;
  thumbnail?: string;
  prompt: string;
  loading: boolean;
  error?: string;
  onRegenerate: () => void;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<"download" | "share" | null>(null);
  const [actionError, setActionError] = useState("");
  const source = safeGeneratedImageSource(imageUrl) || safeGeneratedImageSource(thumbnail);
  const fullImageAvailable = Boolean(safeGeneratedImageSource(imageUrl));
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  useBackOverlay(previewOpen, closePreview);

  async function downloadPng() {
    if (!fullImageAvailable || !imageUrl) return;
    setBusyAction("download");
    setActionError("");
    try {
      const blob = await convertImageToPng(imageUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "vidyasetu-generated-image.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not download this image.");
    } finally {
      setBusyAction(null);
    }
  }

  async function shareImage() {
    if (!fullImageAvailable || !imageUrl) return;
    setBusyAction("share");
    setActionError("");
    try {
      if (!navigator.share) throw new Error("Image sharing is not supported in this browser.");
      const blob = await convertImageToPng(imageUrl);
      const file = new File([blob], "vidyasetu-generated-image.png", { type: "image/png" });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        throw new Error("This browser cannot share image files. Download the PNG instead.");
      }
      await navigator.share({ title: "VidyaSetu generated image", text: prompt, files: [file] });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setActionError(error instanceof Error ? error.message : "Could not share this image.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="mt-3 w-full max-w-xl space-y-2">
      {loading ? (
        <div role="status" className="aspect-square w-full animate-pulse rounded-xl bg-gradient-to-br from-slate-100 via-indigo-100 to-slate-100 p-4 text-xs font-semibold text-indigo-800">
          <span className="flex h-full items-end rounded-lg bg-white/50 p-3">Generating your image…</span>
        </div>
      ) : source ? (
        <>
          <button type="button" onClick={() => setPreviewOpen(true)} aria-label="Open generated image preview" className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <Image unoptimized src={source} alt={`Generated image: ${prompt}`} width={1024} height={1024} className="max-h-[min(65dvh,32rem)] w-full object-contain" />
          </button>
          {!fullImageAvailable && <p className="text-[11px] text-slate-500">Only a small preview is saved in chat history. Regenerate to download or share the full image.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void downloadPng()} disabled={!fullImageAvailable || busyAction !== null} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 disabled:opacity-50"><Download className="h-3.5 w-3.5" /> Download PNG</button>
            <button type="button" onClick={onRegenerate} disabled={loading} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 text-[11px] font-semibold text-indigo-700"><RotateCcw className="h-3.5 w-3.5" /> Regenerate</button>
            <button type="button" onClick={() => void shareImage()} disabled={!fullImageAvailable || busyAction !== null} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 disabled:opacity-50"><Share2 className="h-3.5 w-3.5" /> Share</button>
          </div>
          {actionError && <p role="alert" className="text-xs text-rose-700">{actionError}</p>}
        </>
      ) : (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p>{error || "The generated image is not available in this chat history."}</p>
          <button type="button" onClick={onRegenerate} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-amber-700 px-3 font-bold text-white"><RotateCcw className="h-3.5 w-3.5" /> Regenerate</button>
        </div>
      )}
      {previewOpen && source && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/90 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Generated image preview">
          <div className="relative flex max-h-[95dvh] max-w-6xl flex-col items-center">
            <button type="button" onClick={closePreview} aria-label="Close image preview" className="absolute -right-1 -top-1 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-800 shadow sm:right-2 sm:top-2"><X className="h-5 w-5" /></button>
            <Image unoptimized src={source} alt={`Generated image: ${prompt}`} width={1600} height={1600} className="max-h-[90dvh] max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

const ChatMessageRow = React.memo(function ChatMessageRow({
  userId,
  message,
  index,
  isLastAssistant,
  isStreamingPlaceholder,
  showThinkingDots,
  showRetry,
  isCopied,
  onCopy,
  onRetry,
  onRegenerate,
  onOpenSuggestedTopic,
  onSendMessage,
  language,
  scopeLabel,
  generatedImageUrl,
  generatingImage,
  onRegenerateImage,
}: ChatMessageRowProps) {
  return (
    <div className={`flex flex-col ${message.role === "user" ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
          message.role === "user"
            ? "bg-indigo-600 text-white"
            : message.isError
            ? "border border-amber-300 bg-amber-50 text-amber-950"
            : "border border-slate-200 bg-slate-50 text-slate-800"
        }`}
      >
        {message.role === "assistant" && message.provider && !message.isError && (
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
            {message.provider && message.model && (
              <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-500 ring-1 ring-slate-200">
                {message.provider} · {message.model}
              </span>
            )}
          </div>
        )}

        {message.generatedImagePrompt ? null : showThinkingDots ? (
          <div className="flex items-center gap-2 py-1 text-xs font-medium text-slate-500">
            <span className="flex gap-1">
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
            </span>
            Thinking...
          </div>
        ) : (
          <FormattedChatText
            content={message.content}
            isUser={message.role === "user"}
            isStreaming={isStreamingPlaceholder}
          />
        )}
        {message.role === "assistant" && message.generatedImagePrompt && (
          <GeneratedImageCard
            imageUrl={generatedImageUrl}
            thumbnail={message.generatedImageThumbnail}
            prompt={message.generatedImagePrompt}
            loading={generatingImage}
            error={message.isError ? message.content : undefined}
            onRegenerate={() => onRegenerateImage(message.generatedImagePrompt!)}
          />
        )}
        {message.role === "user" && message.attachmentCount ? (
          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-indigo-500/25 px-2 py-1 text-[10px] font-semibold">
            <ImagePlus className="h-3 w-3" /> {message.attachmentCount} photo{message.attachmentCount === 1 ? "" : "s"}
          </div>
        ) : null}

        {message.isError && message.retryQuery && showRetry && (
          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => onRetry(index, message.retryQuery!)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-bold text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        {message.role === "assistant" && !message.generatedImagePrompt && !message.isError && message.content && !isStreamingPlaceholder && (
          <div className="mt-2.5 space-y-2 border-t border-slate-200/80 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopy(message)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {isCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                )}
                {isCopied ? "Copied" : "Copy"}
              </button>

              <SpeechControls
                id={`chat:${message.id}`}
                text={speechTextForMessage(message)}
                language={language}
                compact
              />
              <VideoExplanationButton
                userId={userId}
                query={message.content.slice(0, 500)}
                subject="Tutor explanation"
                scope={scopeLabel}
                sourceText={message.content}
                language={language}
                label="Watch Explanation"
              />
              <NoteCardRenderer
                title="VidyaSetu Tutor Reply"
                badge="Study explanation"
                sections={[{ text: message.content }]}
              />

              {isLastAssistant && !message.generatedImagePrompt && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3 text-indigo-600" /> Regenerate
                </button>
              )}

              {message.suggestedTopicId && message.suggestedSubjectId && (
                <button
                  type="button"
                  onClick={() => onOpenSuggestedTopic(message.suggestedSubjectId!, message.suggestedTopicId!)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  <span>Notes: {message.suggestedTopicTitle || "Open"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              <a
                href={buildWhatsAppUrl(`*VidyaSetu AI Tutor*\n\n${message.content}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                WhatsApp
              </a>
            </div>

            {isLastAssistant && (
              <div className="flex flex-wrap gap-1.5">
                {buildFollowUpChips(message.content, language).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onSendMessage(chip)}
                    className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

interface ChatHistoryThreadItemProps {
  thread: LocalChatThread;
  active: boolean;
  renaming: boolean;
  renameDraft: string;
  streaming: boolean;
  onOpen: (threadId: string) => void;
  onBeginRename: (thread: LocalChatThread) => void;
  onSaveRename: (threadId: string) => void;
  onCancelRename: () => void;
  onDelete: (threadId: string) => void;
  onRenameDraftChange: (value: string) => void;
}

const ChatHistoryThreadItem = React.memo(function ChatHistoryThreadItem({
  thread,
  active,
  renaming,
  renameDraft,
  streaming,
  onOpen,
  onBeginRename,
  onSaveRename,
  onCancelRename,
  onDelete,
  onRenameDraftChange,
}: ChatHistoryThreadItemProps) {
  return (
    <div
      className={`group flex min-w-0 items-center gap-1 rounded-lg px-1.5 py-1 ${
        active ? "bg-indigo-100 text-indigo-900" : "text-slate-700 hover:bg-slate-200/70"
      }`}
    >
      {renaming ? (
        <input
          autoFocus
          value={renameDraft}
          onChange={(event) => onRenameDraftChange(event.target.value)}
          onBlur={() => onSaveRename(thread.id)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSaveRename(thread.id);
            if (event.key === "Escape") onCancelRename();
          }}
          aria-label="Rename chat"
          className="min-w-0 flex-1 rounded border border-indigo-300 bg-white px-1.5 py-1 text-xs outline-none"
        />
      ) : (
        <button
          type="button"
          disabled={streaming}
          onClick={() => onOpen(thread.id)}
          title={thread.title}
          className="min-w-0 flex-1 truncate px-1 py-1.5 text-left text-xs font-medium disabled:opacity-60"
        >
          {thread.title}
        </button>
      )}
      <div className="flex shrink-0 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        <button
          type="button"
          aria-label={`Rename ${thread.title}`}
          title="Rename chat"
          onClick={() => onBeginRename(thread)}
          className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-white hover:text-indigo-700"
        >
          <Pencil className="h-3 w-3" />
        </button>
        <button
          type="button"
          aria-label={`Delete ${thread.title}`}
          title="Delete chat"
          disabled={streaming}
          onClick={() => onDelete(thread.id)}
          className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-white hover:text-rose-600 disabled:opacity-50"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
});

function buildFollowUpChips(content: string, language: LanguageCode): string[] {
  const looksTelugu = /[\u0C00-\u0C7F]|\b(ante|enti|cheppu|ivvu|ela|unnav|unnaru|deenni)\b/i.test(content);
  if (looksTelugu || language === "te") {
    return ["Simple example ivvu", "Quiz me (3 Qs)", "Explain in English"];
  }
  if (language === "hi" || /[\u0900-\u097F]/.test(content)) {
    return ["Ek simple example do", "Quiz me (3 Qs)", "Explain in English"];
  }
  return ["Simple example ivvu", "Quiz me (3 Qs)", "Explain in Telugu"];
}

export function StudyChatBox({
  userId = "anon",
  userName = "Student",
  profile,
  preferredLanguage,
  activeNoteContext,
  onClearActiveNoteContext,
  syllabusMode = "academic",
  studentScopeContext,
  initialPrompt,
  onInitialPromptConsumed,
  autoOpenHomework = false,
  onAutoOpenHomeworkHandled,
  scopeKey = "",
  onRefreshSyllabus,
  onOpenSuggestedTopic,
}: StudyChatBoxProps) {
  const profileAvatarKey = `vidyasetu:profile:avatar:${userId}`;
  const languageStyleKey = `vidyasetu:chat-language-style:${userId}`;
  const [profileAvatar, setProfileAvatar] = useState("");
  const [language, setLanguage] = useSelectedSpeechLanguage(preferredLanguage, userId);
  const [messages, setMessages] = useState<LocalChatMsg[]>([]);
  const [chatMode, setChatMode] = useState<"syllabus" | "general">("syllabus");
  const [languageStyle, setLanguageStyle] = useState<ChatLanguageStyle>("native");
  const [loadedLanguageStyleKey, setLoadedLanguageStyleKey] = useState("");
  const [threads, setThreads] = useState<LocalChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [explanationCollapsed, setExplanationCollapsed] = useState(false);
  const [explanation, setExplanation] = useState<ChatExplanation | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);
  const [explanationError, setExplanationError] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [loadedHistoryStorageKey, setLoadedHistoryStorageKey] = useState("");
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  const [historySearchOpen, setHistorySearchOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyMobileOpen, setHistoryMobileOpen] = useState(false);
  const [explanationMobileOpen, setExplanationMobileOpen] = useState(false);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [waitingFirstToken, setWaitingFirstToken] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [attachmentStatus, setAttachmentStatus] = useState<string | null>(null);
  const [createImageMode, setCreateImageMode] = useState(false);
  const [generatedImageUrls, setGeneratedImageUrls] = useState<Record<string, string>>({});
  const [generatingImageKeys, setGeneratingImageKeys] = useState<Record<string, boolean>>({});
  const [photos, setPhotos] = useState<ChatPhoto[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [homeworkOpen, setHomeworkOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const voiceBaseRef = useRef("");
  const voiceListeningRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const explanationAbortRef = useRef<AbortController | null>(null);
  const activeThreadIdRef = useRef(activeThreadId);
  const lastInitialPromptRef = useRef<string | null>(null);
  const photosRef = useRef(photos);
  const pendingStreamRef = useRef<{ messageId: string; text: string; frameId: number | null }>({
    messageId: "",
    text: "",
    frameId: null,
  });
  const userScrolledUpRef = useRef(false);
  activeThreadIdRef.current = activeThreadId;
  photosRef.current = photos;

  const stopChatCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useBackOverlay(cameraOpen, () => {
    stopChatCamera();
    setCameraOpen(false);
  });
  useBackOverlay(attachmentMenuOpen, () => setAttachmentMenuOpen(false));
  useBackOverlay(historyMobileOpen, () => setHistoryMobileOpen(false));
  useBackOverlay(explanationMobileOpen, () => setExplanationMobileOpen(false));
  useBackOverlay(homeworkOpen, () => setHomeworkOpen(false));

  useEffect(() => {
    if (autoOpenHomework) {
      setHomeworkOpen(true);
      onAutoOpenHomeworkHandled?.();
    }
  }, [autoOpenHomework, onAutoOpenHomeworkHandled]);

  useEffect(() => {
    if (!cameraOpen) {
      stopChatCamera();
      return;
    }
    let cancelled = false;
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera preview needs HTTPS or localhost. Use the device camera fallback.");
      return () => { cancelled = true; };
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch((error: unknown) => {
            console.error("Could not start the chat camera preview.", error);
            setCameraError("Could not start the camera preview. Check browser camera permission and try again.");
            stopChatCamera();
          });
        }
      })
      .catch(() => {
        if (!cancelled) setCameraError("Camera permission was denied or unavailable. Use the device camera fallback.");
      });
    return () => {
      cancelled = true;
      stopChatCamera();
    };
  }, [cameraOpen, stopChatCamera]);

  useEffect(() => () => {
    photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
    stopChatCamera();
  }, [stopChatCamera]);

  function addChatPhotos(fileList: FileList | File[]) {
    if (fileList.length === 0) return;
    const files = Array.from(fileList).filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        file.size <= MAX_RAW_CHAT_PHOTO_BYTES
    );
    if (!files.length) {
      setAttachmentStatus("Select a JPEG, PNG, or WebP photo smaller than 15 MB.");
      return;
    }
    const additions = files.slice(0, Math.max(0, 3 - photos.length)).map((file) => ({
      id: crypto.randomUUID(),
      file,
      preview: URL.createObjectURL(file),
      rotation: 0,
    }));
    setPhotos((previous) => [...previous, ...additions].slice(0, 3));
    setAttachmentStatus(
      files.length !== fileList.length
        ? "Use a JPEG, PNG, or WebP photo smaller than 15 MB."
        : files.length > additions.length
          ? "Up to 3 photos can be attached to one message."
          : null
    );
  }

  function removeChatPhoto(id: string) {
    const removed = photos.find((photo) => photo.id === id);
    if (removed) URL.revokeObjectURL(removed.preview);
    setPhotos((previous) => previous.filter((photo) => photo.id !== id));
  }

  useEffect(() => {
    try {
      setProfileAvatar(localStorage.getItem(profileAvatarKey) || "");
    } catch (error) {
      console.error("Could not load the profile avatar.", error);
    }
  }, [profileAvatarKey]);

  useEffect(() => {
    try {
      const savedStyle = localStorage.getItem(languageStyleKey);
      if (savedStyle === "tenglish" || savedStyle === "hinglish") setLanguageStyle(savedStyle);
      else setLanguageStyle("native");
      setLoadedLanguageStyleKey(languageStyleKey);
    } catch (error) {
      console.error("Could not load the selected chat writing style.", error);
      setLoadedLanguageStyleKey(languageStyleKey);
    }
  }, [languageStyleKey]);

  useEffect(() => {
    if (loadedLanguageStyleKey !== languageStyleKey) return;
    try {
      localStorage.setItem(languageStyleKey, languageStyle);
    } catch (error) {
      console.error("Could not save the selected chat writing style.", error);
    }
  }, [languageStyleKey, languageStyle, loadedLanguageStyleKey]);

  const generalMode = chatMode === "general";
  const modeKey = generalMode ? ":general" : ":syllabus";
  const legacyStorageKey = `vidyasetu_chat_${userId}_${scopeKey || syllabusMode}${modeKey}`;
  const threadsStorageKey = `vidyasetu_chats_v2_${userId}_${scopeKey || syllabusMode}${modeKey}`;
  const activeThreadStorageKey = `${threadsStorageKey}_active`;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    explanationAbortRef.current?.abort();
    explanationAbortRef.current = null;
    setHistoryLoaded(false);
    setThreads([]);
    setMessages([]);
    setActiveThreadId("");
    setExplanation(null);
    setExplanationLoading(false);
    setExplanationError(null);

    async function loadThreads() {
      let storedThreads: LocalChatThread[] | null = null;
      let savedActiveThreadId = "";
      try {
        const stored = localStorage.getItem(threadsStorageKey);
        savedActiveThreadId = localStorage.getItem(activeThreadStorageKey) || "";
        if (stored !== null) {
          const parsed = JSON.parse(stored) as unknown;
          if (Array.isArray(parsed)) {
            storedThreads = parsed.filter(
              (thread): thread is LocalChatThread =>
                Boolean(
                  thread &&
                    typeof thread === "object" &&
                    typeof thread.id === "string" &&
                    typeof thread.title === "string" &&
                    Array.isArray(thread.messages)
                )
            );
          }
        }
      } catch {
        storedThreads = null;
      }

      if (!active) return;
      if (storedThreads) {
        const sortedThreads = [...storedThreads].sort(
          (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
        );
        const selected =
          sortedThreads.find((thread) => thread.id === savedActiveThreadId) ||
          sortedThreads[0] ||
          createChatThread();
        setThreads(sortedThreads.length > 0 ? sortedThreads : [selected]);
        setActiveThreadId(selected.id);
        setMessages(selected.messages);
        setExplanation(latestThreadExplanation(selected.messages));
        setLoadedHistoryStorageKey(threadsStorageKey);
        setHistoryLoaded(true);
        return;
      }

      let initialMessages: LocalChatMsg[] = [];
      try {
        const legacy = localStorage.getItem(legacyStorageKey);
        if (legacy) {
          const parsed = JSON.parse(legacy) as unknown;
          if (Array.isArray(parsed)) initialMessages = parsed as LocalChatMsg[];
        }
      } catch {
        initialMessages = [];
      }

      if (initialMessages.length === 0) {
        try {
          const response = await fetch(`/api/chat?mode=${encodeURIComponent(syllabusMode)}&general=${generalMode}`, {
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`Chat history request failed with HTTP ${response.status}.`);
          const data = (await response.json()) as { messages?: ChatMessageItem[] };
          initialMessages = (data.messages || []) as LocalChatMsg[];
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            console.error("Failed to load chat history.", error);
          }
        }
      }

      if (!active) return;
      const initialThread = createChatThread();
      initialThread.messages = initialMessages;
      initialThread.title = titleFromMessages(initialMessages);
      if (initialMessages.length > 0) {
        initialThread.updatedAt = initialMessages[initialMessages.length - 1].createdAt;
        initialThread.legacyServerHistory = true;
      }
      setThreads([initialThread]);
      setActiveThreadId(initialThread.id);
      setMessages(initialMessages);
      setExplanation(latestThreadExplanation(initialMessages));
      setLoadedHistoryStorageKey(threadsStorageKey);
      setHistoryLoaded(true);
    }

    void loadThreads();

    return () => {
      active = false;
      controller.abort();
    };
  }, [syllabusMode, generalMode, legacyStorageKey, threadsStorageKey, activeThreadStorageKey]);

  useEffect(() => {
    if (
      !historyLoaded ||
      loadedHistoryStorageKey !== threadsStorageKey ||
      !activeThreadId ||
      streaming ||
      messages.length === 0
    ) {
      return;
    }
    const savedMessages = messages.filter((message) => !message.isError).slice(-40);
    const lastMessage = savedMessages[savedMessages.length - 1];
    setThreads((previous) =>
      previous.map((thread) =>
        thread.id === activeThreadId
          ? {
              ...thread,
              title: thread.renamed ? thread.title : titleFromMessages(savedMessages),
              updatedAt: lastMessage?.createdAt || thread.updatedAt,
              messages: savedMessages,
            }
          : thread
      )
    );
  }, [messages, streaming, historyLoaded, loadedHistoryStorageKey, threadsStorageKey, activeThreadId]);

  useEffect(() => {
    if (!historyLoaded || loadedHistoryStorageKey !== threadsStorageKey) return;
    try {
      localStorage.setItem(threadsStorageKey, JSON.stringify(threads));
      if (activeThreadId) localStorage.setItem(activeThreadStorageKey, activeThreadId);
    } catch {
      const compactThreads = threads.map((thread) => ({
        ...thread,
        messages: thread.messages.map((message) => ({ ...message, generatedImageThumbnail: undefined })),
      }));
      try {
        localStorage.setItem(threadsStorageKey, JSON.stringify(compactThreads));
        if (activeThreadId) localStorage.setItem(activeThreadStorageKey, activeThreadId);
      } catch (error) {
        console.error("Failed to save chat history to local storage.", error);
      }
    }
  }, [
    threads,
    activeThreadId,
    historyLoaded,
    loadedHistoryStorageKey,
    threadsStorageKey,
    activeThreadStorageKey,
  ]);

  useEffect(() => {
    if (!userScrolledUpRef.current) {
      endRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth" });
    }
  }, [messages, waitingFirstToken, streaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(140, Math.max(40, el.scrollHeight))}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      explanationAbortRef.current?.abort();
      const frameId = pendingStreamRef.current.frameId;
      if (frameId !== null) cancelAnimationFrame(frameId);
      stopSpeech();
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    userScrolledUpRef.current = distanceFromBottom > 80;
  };

  const flushStreamDelta = useCallback((messageId: string) => {
    const pending = pendingStreamRef.current;
    if (pending.messageId !== messageId) return;
    if (pending.frameId !== null) cancelAnimationFrame(pending.frameId);
    pending.frameId = null;
    const text = pending.text;
    pending.text = "";
    if (!text) return;
    setMessages((prev) =>
      prev.map((message) =>
        message.id === messageId ? { ...message, content: message.content + text } : message
      )
    );
  }, []);

  const queueStreamDelta = useCallback(
    (messageId: string, text: string) => {
      const pending = pendingStreamRef.current;
      if (pending.messageId !== messageId) {
        if (pending.frameId !== null) cancelAnimationFrame(pending.frameId);
        pending.messageId = messageId;
        pending.text = "";
        pending.frameId = null;
      }
      pending.text += text;
      if (pending.frameId === null) {
        pending.frameId = requestAnimationFrame(() => flushStreamDelta(messageId));
      }
    },
    [flushStreamDelta]
  );

  const requestExplanation = useCallback(
    async (params: {
      question: string;
      answer: string;
      language: LanguageCode;
      threadId: string;
      messageId: string;
      localMessageId: string;
    }) => {
      explanationAbortRef.current?.abort();
      const controller = new AbortController();
      explanationAbortRef.current = controller;
      if (activeThreadIdRef.current === params.threadId) {
        setExplanation(null);
        setExplanationLoading(true);
        setExplanationError(null);
      }

      try {
        const response = await fetch("/api/chat/explanation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: params.question,
            answer: params.answer,
            language: params.language,
          }),
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          explanation?: unknown;
        };
        if (!response.ok) {
          throw new Error(data.error || `Explanation request failed with HTTP ${response.status}.`);
        }
        const result = normalizeChatExplanation(data.explanation);
        if (!result) throw new Error("The explanation response was incomplete.");

        setMessages((previous) =>
          previous.map((message) =>
            message.id === params.messageId || message.id === params.localMessageId
              ? { ...message, id: params.messageId, explanation: result }
              : message
          )
        );
        setThreads((previous) =>
          previous.map((thread) =>
            thread.id === params.threadId
              ? {
                  ...thread,
                  messages: thread.messages.map((message) =>
                    message.id === params.messageId || message.id === params.localMessageId
                      ? { ...message, id: params.messageId, explanation: result }
                      : message
                  ),
                }
              : thread
          )
        );
        if (activeThreadIdRef.current === params.threadId) setExplanation(result);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (activeThreadIdRef.current === params.threadId) {
          setExplanationError(
            error instanceof Error ? error.message : "Could not generate the explanation."
          );
        }
      } finally {
        if (explanationAbortRef.current === controller) {
          explanationAbortRef.current = null;
          if (activeThreadIdRef.current === params.threadId) setExplanationLoading(false);
        }
      }
    },
    []
  );

  const stopGenerating = useCallback(() => {
    const messageId = pendingStreamRef.current.messageId;
    if (messageId) flushStreamDelta(messageId);
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setWaitingFirstToken(false);
  }, [flushStreamDelta]);

  const sendMessage = useCallback(
    async (textToSend?: string, overrideHistory?: LocalChatMsg[], forceImageGeneration = false) => {
      if (voiceListeningRef.current) return;
      const typedQuery = (textToSend ?? input).trim();
      const photoAttachments = photos;
      const query = typedQuery || (photoAttachments.length ? "Please solve and explain the problem in the attached photo(s)." : "");
      const generateImage = forceImageGeneration || createImageMode || detectImageIntent(query);
      if (
        !query ||
        streaming ||
        !historyLoaded ||
        loadedHistoryStorageKey !== threadsStorageKey ||
        !activeThreadId
      ) {
        return;
      }

      explanationAbortRef.current?.abort();
      explanationAbortRef.current = null;
      setExplanation(null);
      setExplanationLoading(false);
      setExplanationError(null);

      const baseMessages = overrideHistory ?? messages;
      const cleanHistory = baseMessages
        .filter((m) => !m.isError && m.content.trim().length > 0)
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      const userMsg: LocalChatMsg = {
        id: `u-${Date.now()}`,
        userId,
        streamKey: scopeKey,
        language,
        role: "user",
        content: query,
        attachmentCount: photoAttachments.length,
        createdAt: new Date().toISOString(),
      };
      const assistantPlaceholderId = `a-${Date.now()}`;
      const imageGenerationKey = `${userId}:${assistantPlaceholderId}`;
      const assistantPlaceholder: LocalChatMsg = {
        id: assistantPlaceholderId,
        userId,
        streamKey: scopeKey,
        language,
        role: "assistant",
        content: generateImage ? "Generating your image…" : "",
        generatedImagePrompt: generateImage ? query : undefined,
        createdAt: new Date().toISOString(),
      };

      pendingStreamRef.current = { messageId: assistantPlaceholderId, text: "", frameId: null };
      userScrolledUpRef.current = false;
      setInput("");
      setCreateImageMode(false);
      photoAttachments.forEach((photo) => URL.revokeObjectURL(photo.preview));
      setPhotos([]);
      setMessages([...baseMessages, userMsg, assistantPlaceholder]);
      setThreads((previous) =>
        previous.map((thread) =>
          thread.id === activeThreadId
            ? {
                ...thread,
                title: thread.renamed ? thread.title : titleFromMessages([...baseMessages, userMsg]),
                updatedAt: userMsg.createdAt,
              }
            : thread
        )
      );
      setStreaming(true);
      setWaitingFirstToken(true);
      if (generateImage) setGeneratingImageKeys((previous) => ({ ...previous, [imageGenerationKey]: true }));

      const controller = new AbortController();
      abortRef.current = controller;
      let messageForTutor = query;

      try {
        if (generateImage) {
          const response = await fetch("/api/chat/image", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              prompt: query,
              requestText: query,
              explicitMode: forceImageGeneration || createImageMode,
            }),
          });
          const result = await response.json() as { base64?: unknown; mimeType?: unknown; error?: string };
          if (!response.ok) throw new Error(result.error || `Image generation failed (HTTP ${response.status}).`);
          if (
            typeof result.base64 !== "string" ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(result.base64) ||
            typeof result.mimeType !== "string" ||
            !["image/png", "image/jpeg", "image/webp"].includes(result.mimeType)
          ) {
            throw new Error("The image provider returned an invalid image. Please try again.");
          }
          const imageUrl = `data:${result.mimeType};base64,${result.base64}`;
          const thumbnail = await createImageThumbnail(imageUrl);
          setGeneratedImageUrls((previous) => ({ ...previous, [imageGenerationKey]: imageUrl }));
          setMessages((previous) => previous.map((message) => message.id === assistantPlaceholderId
            ? {
                ...message,
                content: `Image created for: ${query}`,
                generatedImagePrompt: query,
                generatedImageThumbnail: thumbnail || undefined,
              }
            : message));
          return;
        }

        if (photoAttachments.length > 0) {
          const form = new FormData();
          form.append("text", typedQuery);
          form.append("questionSelector", "All questions");
          form.append("language", language);
          for (const photo of photoAttachments) {
            form.append("images", await compressChatPhoto(photo.file, photo.rotation), photo.file.name);
          }
          const photoResponse = await fetch("/api/homework/solve", { method: "POST", body: form, signal: controller.signal, credentials: "include" });
          const photoResult = (await photoResponse.json()) as {
            readable?: boolean;
            questions_detected?: unknown[];
            summary_note?: string;
            error?: string;
          };
          if (!photoResponse.ok) throw new Error(photoResult.error || `Photo analysis failed (HTTP ${photoResponse.status}).`);
          messageForTutor = `${query}\n\nStructured photo solution:\n${JSON.stringify(photoResult).slice(0, 10000)}\n\nExplain the result clearly and mention any unreadable portion.`;
        }
        const res = await fetch("/api/chat", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: messageForTutor,
            history: cleanHistory,
            preferredLang: language,
            languageStyle,
            syllabusMode,
            generalMode,
            activeNoteContext: activeNoteContext && !generalMode
              ? `Title: ${activeNoteContext.title}\nSubject: ${activeNoteContext.subject || ""}\nSnippet: ${activeNoteContext.snippet}`
              : undefined,
            studentScopeContext: !generalMode ? studentScopeContext : undefined,
            chatId: activeThreadId,
            stream: true,
          }),
        });

        if (!res.ok || !res.body) {
          let errMsg = `Server error (${res.status}).`;
          try {
            const errJson = (await res.json()) as { error?: string; message?: string };
            errMsg = errJson.error || errJson.message || errMsg;
          } catch {
            // ignore
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId
                ? {
                    ...m,
                    content: errMsg,
                    isError: true,
                    retryQuery: messageForTutor,
                  }
                : m
            )
          );
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        let gotFirstToken = false;
        let streamedAssistantText = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const evt of events) {
            const line = evt.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const payload = JSON.parse(jsonStr) as {
                type: "delta" | "done" | "error";
                text?: string;
                message?: string;
                provider?: string;
                model?: string;
                messageId?: string;
                suggestedTopicId?: string | null;
                suggestedSubjectId?: string | null;
                suggestedTopicTitle?: string | null;
              };

              if (payload.type === "delta" && payload.text) {
                streamedAssistantText += payload.text;
                if (!gotFirstToken) {
                  gotFirstToken = true;
                  setWaitingFirstToken(false);
                }
                queueStreamDelta(assistantPlaceholderId, payload.text);
              } else if (payload.type === "done") {
                flushStreamDelta(assistantPlaceholderId);
                setWaitingFirstToken(false);
                if (streamedAssistantText.trim()) {
                  void requestExplanation({
                    question: query,
                    answer: streamedAssistantText.trim().slice(0, 8000),
                    language,
                    threadId: activeThreadId,
                    messageId: payload.messageId || assistantPlaceholderId,
                    localMessageId: assistantPlaceholderId,
                  });
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantPlaceholderId
                      ? {
                          ...m,
                          id: payload.messageId || m.id,
                          provider: payload.provider,
                          model: payload.model,
                          suggestedTopicId: payload.suggestedTopicId ?? null,
                          suggestedSubjectId: payload.suggestedSubjectId ?? null,
                          suggestedTopicTitle: payload.suggestedTopicTitle ?? null,
                        }
                      : m
                  )
                );
              } else if (payload.type === "error") {
                flushStreamDelta(assistantPlaceholderId);
                setWaitingFirstToken(false);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantPlaceholderId
                      ? {
                          ...m,
                          content: payload.message || "Streaming error occurred. Please retry.",
                          isError: true,
                          retryQuery: messageForTutor,
                        }
                      : m
                  )
                );
              }
            } catch {
              // Ignore incomplete event fragment
            }
          }
        }
      } catch (err) {
        flushStreamDelta(assistantPlaceholderId);
        if (err instanceof DOMException && err.name === "AbortError") {
          if (photoAttachments.length > 0 && messageForTutor === query) {
            setPhotos(photoAttachments.map((photo) => ({ ...photo, preview: URL.createObjectURL(photo.file) })));
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId && !m.content.trim()
                ? { ...m, content: "Generation stopped.", isError: true, retryQuery: messageForTutor }
                : m
            )
          );
          return;
        }
        if (photoAttachments.length > 0 && messageForTutor === query) {
          setPhotos(photoAttachments.map((photo) => ({ ...photo, preview: URL.createObjectURL(photo.file) })));
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholderId
              ? {
                  ...m,
                  content: err instanceof Error
                    ? err.message
                    : "Network error while contacting VidyaSetu Tutor. Please check your connection and retry.",
                  isError: true,
                  retryQuery: messageForTutor,
                }
              : m
          )
        );
      } finally {
        flushStreamDelta(assistantPlaceholderId);
        if (generateImage) {
          setGeneratingImageKeys((previous) => ({ ...previous, [imageGenerationKey]: false }));
        }
        if (pendingStreamRef.current.messageId === assistantPlaceholderId) {
          pendingStreamRef.current.messageId = "";
        }
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
        setWaitingFirstToken(false);
      }
    },
    [
      input,
      streaming,
      createImageMode,
      messages,
      photos,
      userId,
      scopeKey,
      language,
      languageStyle,
      syllabusMode,
      generalMode,
      activeNoteContext,
      studentScopeContext,
      flushStreamDelta,
      queueStreamDelta,
      requestExplanation,
      historyLoaded,
      loadedHistoryStorageKey,
      threadsStorageKey,
      activeThreadId,
    ]
  );

  useEffect(() => {
    if (!initialPrompt) {
      lastInitialPromptRef.current = null;
      return;
    }
    if (
      initialPrompt === lastInitialPromptRef.current ||
      !historyLoaded ||
      loadedHistoryStorageKey !== threadsStorageKey ||
      !activeThreadId ||
      streaming
    ) return;
    lastInitialPromptRef.current = initialPrompt;
    void sendMessage(initialPrompt);
    onInitialPromptConsumed?.();
  }, [
    initialPrompt,
    historyLoaded,
    loadedHistoryStorageKey,
    threadsStorageKey,
    activeThreadId,
    streaming,
    sendMessage,
    onInitialPromptConsumed,
  ]);

  async function handlePdfSelected(file: File | undefined) {
    if (!file) return;
    setAttachmentMenuOpen(false);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setAttachmentStatus("Choose a PDF file to import.");
      return;
    }
    setAttachmentStatus("Importing syllabus PDF…");

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", syllabusMode);

      const response = await fetch("/api/syllabus/import", { method: "POST", body: form });
      const result = (await response.json()) as {
        error?: string;
        subjectsImported?: number;
        unitsImported?: number;
        notesGenerated?: number;
      };
      if (!response.ok) {
        throw new Error(result.error || "Unable to import this syllabus PDF.");
      }

      await onRefreshSyllabus?.();
      setAttachmentStatus(
        `Imported ${result.subjectsImported || 0} subject(s) and ${result.unitsImported || 0} unit(s); generated ${result.notesGenerated || 0} note sets.`
      );
    } catch (error) {
      setAttachmentStatus(error instanceof Error ? error.message : "Unable to import this syllabus PDF.");
    }
  }

  function googleSearchUrl() {
    const query = input.trim();
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  }

  const voice = useVoiceInput({
    language,
    onInterim: (transcript) =>
      setInput([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
    onFinal: (transcript) =>
      setInput([voiceBaseRef.current, transcript].filter(Boolean).join(" ")),
  });
  voiceListeningRef.current = voice.listening;

  function selectLanguage(nextLanguage: LanguageCode) {
    stopSpeech();
    setLanguage(nextLanguage);
    setLanguageStyle("native");
  }

  useEffect(() => {
    if (
      (languageStyle === "tenglish" && language !== "te") ||
      (languageStyle === "hinglish" && language !== "hi")
    ) setLanguageStyle("native");
  }, [language, languageStyle]);

  async function copyMessage(msg: LocalChatMsg) {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  function startNewChat() {
    if (streaming) return;
    setHistoryMobileOpen(false);
    setCreateImageMode(false);
    stopSpeech();
    explanationAbortRef.current?.abort();
    explanationAbortRef.current = null;
    const thread = createChatThread();
    setThreads((previous) => [thread, ...previous]);
    setActiveThreadId(thread.id);
    setMessages([]);
    setExplanation(null);
    setExplanationLoading(false);
    setExplanationError(null);
    setInput("");
    setAttachmentStatus(null);
  }

  function openChatThread(threadId: string) {
    if (streaming) return;
    const thread = threads.find((item) => item.id === threadId);
    if (!thread) return;
    setHistoryMobileOpen(false);
    setCreateImageMode(false);
    stopSpeech();
    explanationAbortRef.current?.abort();
    explanationAbortRef.current = null;
    setActiveThreadId(thread.id);
    setMessages(thread.messages);
    setExplanation(latestThreadExplanation(thread.messages));
    setExplanationLoading(false);
    setExplanationError(null);
    setInput("");
    setRenamingThreadId(null);
    setAttachmentStatus(null);
  }

  async function deleteChatThread(threadId: string) {
    if (streaming) return;
    const deletedThread = threads.find((thread) => thread.id === threadId);
    if (!deletedThread) return;

    const remaining = threads.filter((thread) => thread.id !== threadId);
    let nextActiveThread = remaining.find((thread) => thread.id === activeThreadId);
    if (!nextActiveThread) {
      nextActiveThread =
        [...remaining].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ||
        createChatThread();
    }

    setThreads(remaining.length > 0 ? remaining : [nextActiveThread]);
    if (activeThreadId === threadId) {
      stopSpeech();
      explanationAbortRef.current?.abort();
      explanationAbortRef.current = null;
      setActiveThreadId(nextActiveThread.id);
      setMessages(nextActiveThread.messages);
      setExplanation(latestThreadExplanation(nextActiveThread.messages));
      setExplanationLoading(false);
      setExplanationError(null);
      setInput("");
    }
    setRenamingThreadId(null);

    const cleanupIds = deletedThread.legacyServerHistory
      ? [null, deletedThread.id]
      : [deletedThread.id];
    for (const chatId of cleanupIds) {
      const params = new URLSearchParams({ mode: syllabusMode });
      if (generalMode) params.set("general", "true");
      if (chatId) params.set("chatId", chatId);
      try {
        const response = await fetch(`/api/chat?${params.toString()}`, { method: "DELETE" });
        if (!response.ok) {
          setAttachmentStatus(`Chat removed locally, but server cleanup failed (HTTP ${response.status}).`);
        }
      } catch {
        setAttachmentStatus("Chat removed locally, but server cleanup failed.");
      }
    }
  }

  function beginRename(thread: LocalChatThread) {
    setRenamingThreadId(thread.id);
    setRenameDraft(thread.title);
  }

  function saveRename(threadId: string) {
    const title = renameDraft.trim();
    if (title) {
      setThreads((previous) =>
        previous.map((thread) =>
          thread.id === threadId ? { ...thread, title, renamed: true } : thread
        )
      );
    }
    setRenamingThreadId(null);
  }

  function handleRetry(msgIndex: number, retryQuery: string) {
    const trimmedHistory = messages.slice(0, Math.max(0, msgIndex - 1));
    sendMessage(retryQuery, trimmedHistory);
  }

  function handleRegenerateLast() {
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const actualUserIdx = messages.length - 1 - lastUserIdx;
    const query = messages[actualUserIdx].content;
    const priorHistory = messages.slice(0, actualUserIdx);
    sendMessage(query, priorHistory);
  }

  function handleRegenerateImage(prompt: string) {
    sendMessage(prompt, undefined, true);
  }

  const rowActionsRef = useRef({
    copyMessage,
    handleRetry,
    handleRegenerateLast,
    handleRegenerateImage,
    onOpenSuggestedTopic,
    sendMessage,
  });
  rowActionsRef.current = {
    copyMessage,
    handleRetry,
    handleRegenerateLast,
    handleRegenerateImage,
    onOpenSuggestedTopic,
    sendMessage,
  };
  const onRowCopy = useCallback((msg: LocalChatMsg) => rowActionsRef.current.copyMessage(msg), []);
  const onRowRetry = useCallback(
    (index: number, query: string) => rowActionsRef.current.handleRetry(index, query),
    []
  );
  const onRowRegenerate = useCallback(() => rowActionsRef.current.handleRegenerateLast(), []);
  const onRowRegenerateImage = useCallback((prompt: string) => rowActionsRef.current.handleRegenerateImage(prompt), []);
  const onRowOpenTopic = useCallback(
    (subjectId: string, topicId: string) => rowActionsRef.current.onOpenSuggestedTopic(subjectId, topicId),
    []
  );
  const onRowSendMessage = useCallback((text: string) => rowActionsRef.current.sendMessage(text), []);
  const historyActionsRef = useRef({
    open: openChatThread,
    beginRename,
    saveRename,
    delete: deleteChatThread,
  });
  historyActionsRef.current = {
    open: openChatThread,
    beginRename,
    saveRename,
    delete: deleteChatThread,
  };
  const onHistoryOpen = useCallback(
    (threadId: string) => historyActionsRef.current.open(threadId),
    []
  );
  const onHistoryBeginRename = useCallback(
    (thread: LocalChatThread) => historyActionsRef.current.beginRename(thread),
    []
  );
  const onHistorySaveRename = useCallback(
    (threadId: string) => historyActionsRef.current.saveRename(threadId),
    []
  );
  const onHistoryCancelRename = useCallback(() => setRenamingThreadId(null), []);
  const onHistoryDelete = useCallback(
    (threadId: string) => void historyActionsRef.current.delete(threadId),
    []
  );

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
    [threads]
  );
  const profileInitials =
    userName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S";
  const visibleThreads = useMemo(
    () => {
      const query = historySearch.trim().toLowerCase();
      return sortedThreads.filter((thread) => thread.title.toLowerCase().includes(query));
    },
    [historySearch, sortedThreads]
  );
  const latestAssistant = [...messages]
    .reverse()
    .find((message) => message.role === "assistant" && !message.isError && message.content.trim());
  const latestAssistantIndex = latestAssistant ? messages.indexOf(latestAssistant) : -1;
  const latestQuestion =
    latestAssistantIndex > 0
      ? [...messages.slice(0, latestAssistantIndex)]
          .reverse()
          .find((message) => message.role === "user")
      : undefined;
  const retryExplanation = () => {
    if (!latestAssistant || !latestQuestion || !activeThreadId) return;
    void requestExplanation({
      question: latestQuestion.content,
      answer: latestAssistant.content.slice(0, 8000),
      language: latestAssistant.language,
      threadId: activeThreadId,
      messageId: latestAssistant.id,
      localMessageId: latestAssistant.id,
    });
  };
  const emptyChat = messages.length === 0;
  const composer = (
    <>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) addChatPhotos(event.target.files);
          stopChatCamera();
          setCameraOpen(false);
          event.target.value = "";
        }}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files) addChatPhotos(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(event) => {
          void handlePdfSelected(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {attachmentStatus && (
        <div
          role="status"
          className={`text-xs text-slate-700 ${
            emptyChat
              ? "mx-auto mb-2 w-full max-w-3xl shrink-0 px-3"
              : "shrink-0 border-t border-slate-100 bg-slate-50 px-4 py-2"
          }`}
        >
          {attachmentStatus}
        </div>
      )}
      {photos.length > 0 && (
        <div className={`mx-auto grid w-full max-w-3xl grid-cols-3 gap-2 px-2 pb-2 ${emptyChat ? "" : "border-t border-slate-100 bg-slate-50 px-3 pt-2"}`}>
          {photos.map((photo) => (
            <div key={photo.id} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img src={photo.preview} alt={photo.file.name} className="h-24 w-full object-contain bg-slate-50" style={{ transform: `rotate(${photo.rotation}deg)` }} />
              <div className="absolute inset-x-1 bottom-1 flex justify-between">
                <button type="button" onClick={() => setPhotos((items) => items.map((item) => item.id === photo.id ? { ...item, rotation: (item.rotation + 90) % 360 } : item))} aria-label="Rotate image 90 degrees" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow"><RotateCcw className="h-4 w-4" /></button>
                <button type="button" onClick={() => removeChatPhoto(photo.id)} aria-label="Remove image" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-rose-600 shadow"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sendMessage();
        }}
        onDragOver={(event) => {
          if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
        }}
        onDrop={(event) => {
          if (Array.from(event.dataTransfer.types).includes("Files")) {
            event.preventDefault();
            addChatPhotos(event.dataTransfer.files);
          }
        }}
        className={
          emptyChat
            ? "flex w-full max-w-3xl shrink-0 items-end gap-1.5 rounded-3xl border border-slate-300 bg-white p-1.5 shadow-md focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100 sm:gap-2 sm:rounded-full sm:p-2"
            : "flex shrink-0 items-end gap-1.5 border-t border-slate-200 bg-white p-2 sm:gap-2 sm:p-3"
        }
      >
        <div className="relative shrink-0">
          <button
            type="button"
            aria-label="Open chat attachments"
            aria-expanded={attachmentMenuOpen}
            disabled={!historyLoaded || streaming}
            onClick={() => setAttachmentMenuOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 disabled:opacity-50 sm:h-11 sm:w-11"
          >
            <Plus className="h-5 w-5" />
          </button>
          {attachmentMenuOpen && (
            <div
              role="menu"
              aria-label="Chat attachments"
              className="absolute bottom-12 left-0 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
            >
              {profile && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachmentMenuOpen(false);
                    setHomeworkOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg bg-indigo-50/80 px-3 py-2 text-left text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  <BookOpenCheck className="h-4 w-4" /> Homework Solver
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAttachmentMenuOpen(false);
                  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
                    cameraInputRef.current?.click();
                  } else {
                    setCameraOpen(true);
                  }
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Camera className="h-4 w-4" /> Camera
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAttachmentMenuOpen(false);
                  photoInputRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ImagePlus className="h-4 w-4" /> Photo
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAttachmentMenuOpen(false);
                  pdfInputRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileText className="h-4 w-4" /> Import PDF
              </button>
              <a
                role="menuitem"
                href={googleSearchUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setAttachmentMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Globe className="h-4 w-4" /> Google
              </a>
            </div>
          )}
        </div>

        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          disabled={!historyLoaded}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              sendMessage();
            }
          }}
          onPaste={(event) => {
            const pasted = Array.from(event.clipboardData.items)
              .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
              .map((item) => item.getAsFile())
              .filter((file): file is File => file !== null);
            if (pasted.length > 0) {
              event.preventDefault();
              addChatPhotos(pasted);
            }
          }}
          placeholder={LANG_META[language].placeholder}
          className={`max-h-[140px] min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none disabled:opacity-50 sm:px-3.5 ${
            emptyChat ? "border-0" : "rounded-2xl border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          }`}
        />

        <button
          type="button"
          onClick={() => {
            if (voice.listening) {
              voice.stop();
            } else {
              voiceBaseRef.current = input.trim();
              voice.start();
            }
          }}
          disabled={!historyLoaded || streaming}
          title={voice.listening ? "Stop voice input" : "Speak in Chrome/Edge"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition disabled:opacity-50 sm:h-11 sm:w-11 ${
            voice.listening ? "animate-pulse bg-rose-50 text-rose-600" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setCreateImageMode((enabled) => !enabled)}
          disabled={!historyLoaded || streaming}
          aria-label={createImageMode ? "Turn off Create Image mode" : "Turn on Create Image mode"}
          aria-pressed={createImageMode}
          title={createImageMode ? "Create Image mode is on" : "Create an image from your next prompt"}
          className={`inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full px-2 transition disabled:opacity-50 sm:h-11 sm:px-3 ${
            createImageMode ? "bg-violet-100 text-violet-800 ring-1 ring-violet-300" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <WandSparkles className="h-4 w-4" />
          <span className="hidden text-[11px] font-semibold sm:inline">Create Image</span>
        </button>
        {voice.listening && (
          <button
            type="button"
            onClick={voice.stop}
            className="min-h-10 shrink-0 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
          >
            Stop
          </button>
        )}

        {streaming ? (
          <button
            type="button"
            onClick={stopGenerating}
            aria-label="Stop generating"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 sm:h-11 sm:w-auto sm:px-4"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span className="hidden sm:inline">Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={voice.listening || (!input.trim() && photos.length === 0) || !historyLoaded}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 sm:h-11 sm:w-auto sm:px-4"
          >
            <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        )}
      </form>
    </>
  );

  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 overflow-hidden rounded-none border border-slate-200 bg-white shadow-xs sm:rounded-2xl">
      {(historyMobileOpen || explanationMobileOpen) && (
        <button
          type="button"
          aria-label="Close chat side panel"
          onClick={() => {
            setHistoryMobileOpen(false);
            setExplanationMobileOpen(false);
          }}
          className="absolute inset-0 z-20 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
        />
      )}
      <aside
        className={`absolute inset-y-0 left-0 z-30 flex w-[min(86vw,16rem)] min-h-0 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 shadow-xl transition-transform duration-300 lg:relative lg:inset-auto lg:z-auto lg:translate-x-0 lg:shadow-none lg:transition-[width] ${
          historyMobileOpen
            ? "translate-x-0"
            : "-translate-x-full pointer-events-none lg:pointer-events-auto"
        } ${historyCollapsed ? "lg:w-14" : "lg:w-64"}`}
      >
        <div className="border-b border-slate-200 p-2">
          <div className="mb-1 flex items-center justify-between px-1 lg:hidden">
            <span className="text-xs font-bold text-slate-800">Recent chats</span>
            <button
              type="button"
              aria-label="Close chat history"
              onClick={() => setHistoryMobileOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className={`flex items-center ${historyCollapsed ? "flex-col" : "justify-between"}`}>
            <button
              type="button"
              aria-label={historyCollapsed ? "Expand chat history" : "Collapse chat history"}
              title={historyCollapsed ? "Expand chat history" : "Collapse chat history"}
              onClick={() => setHistoryCollapsed((collapsed) => !collapsed)}
              className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 lg:flex"
            >
              {historyCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            {historyCollapsed ? (
              <button
                type="button"
                aria-label="New chat"
                title="New chat"
                disabled={!historyLoaded || streaming}
                onClick={startNewChat}
                className="mt-1 flex h-9 w-9 items-center justify-center rounded-lg text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
                <button
                  type="button"
                  aria-label="Search chats"
                  title="Search chats"
                  onClick={() => {
                    setHistorySearchOpen((open) => !open);
                    setHistorySearch("");
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!historyLoaded || streaming}
                  onClick={startNewChat}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New chat
                </button>
              </div>
            )}
          </div>
          {!historyCollapsed && historySearchOpen && (
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder="Search chats"
                aria-label="Search chat history"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2 text-xs outline-none focus:border-indigo-400"
              />
            </div>
          )}
        </div>

        {!historyCollapsed && (
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <div className="px-2 pb-2 pt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
              Recent chats
            </div>
            {visibleThreads.length === 0 ? (
              <div className="px-2 py-3 text-xs text-slate-400">
                {historySearch.trim() ? "No matching chats." : "Your recent chats will appear here."}
              </div>
            ) : (
              <div className="space-y-1">
                {visibleThreads.map((thread) => (
                  <ChatHistoryThreadItem
                    key={thread.id}
                    thread={thread}
                    active={thread.id === activeThreadId}
                    renaming={renamingThreadId === thread.id}
                    renameDraft={renameDraft}
                    streaming={streaming}
                    onOpen={onHistoryOpen}
                    onBeginRename={onHistoryBeginRename}
                    onSaveRename={onHistorySaveRename}
                    onCancelRename={onHistoryCancelRename}
                    onDelete={onHistoryDelete}
                    onRenameDraftChange={setRenameDraft}
                  />
                ))}
              </div>
            )}
          </div>
        )}
        <div className="mt-auto border-t border-slate-200 p-2">
          <Link
            href="/profile"
            title="Open profile"
            aria-label="Open profile"
            className={`flex items-center rounded-xl text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-800 ${
              historyCollapsed ? "justify-center p-1" : "gap-2.5 px-2 py-2"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {profileAvatar ? (
                <Image
                  src={profileAvatar}
                  alt=""
                  width={36}
                  height={36}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                profileInitials
              )}
            </span>
            {!historyCollapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{userName}</span>
                <span className="block text-[10px] text-slate-500">Your profile</span>
              </span>
            )}
          </Link>
        </div>
      </aside>

      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white sm:flex">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-xs font-bold text-slate-900 sm:text-sm">
              VidyaSetu Conversational AI Tutor
            </h3>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              Real-time streaming · Multi-turn memory · Replies follow your selected language
            </p>
          </div>
        </div>

        <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:justify-end sm:gap-2 sm:overflow-visible sm:pb-0">
          <div role="group" aria-label="Chat mode" className="inline-flex min-h-9 shrink-0 items-center rounded-xl bg-slate-100 p-1 sm:min-h-11">
            <button type="button" aria-pressed={!generalMode} onClick={() => setChatMode("syllabus")} className={`min-h-7 rounded-lg px-2.5 text-[11px] font-bold sm:min-h-9 ${!generalMode ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>Syllabus</button>
            <button type="button" aria-pressed={generalMode} onClick={() => setChatMode("general")} className={`min-h-7 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-bold sm:min-h-9 ${generalMode ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>General doubt</button>
          </div>
          {(language === "te" || language === "hi") && (
            <div role="group" aria-label="Reply writing style" className="inline-flex min-h-9 shrink-0 items-center rounded-xl bg-slate-100 p-1 sm:min-h-11">
              <button type="button" aria-pressed={languageStyle === "native"} onClick={() => setLanguageStyle("native")} className={`min-h-7 whitespace-nowrap rounded-lg px-2 text-[10px] font-bold sm:min-h-9 ${languageStyle === "native" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>Native script</button>
              <button type="button" aria-pressed={languageStyle === (language === "te" ? "tenglish" : "hinglish")} onClick={() => setLanguageStyle(language === "te" ? "tenglish" : "hinglish")} className={`min-h-7 whitespace-nowrap rounded-lg px-2 text-[10px] font-bold sm:min-h-9 ${languageStyle !== "native" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"}`}>{language === "te" ? "Tenglish" : "Hinglish"}</button>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setHistoryCollapsed(false);
                setExplanationMobileOpen(false);
                setHistoryMobileOpen(true);
              }}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-4 w-4" />
              History
            </button>
            <button
              type="button"
              onClick={() => {
                setExplanationCollapsed(false);
                setHistoryMobileOpen(false);
                setExplanationMobileOpen(true);
              }}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Info className="h-4 w-4" />
              Explain
            </button>
          </div>
          <label className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 sm:min-h-10">
            <Languages className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span className="sr-only">Languages</span>
            <select
              aria-label="Languages"
              value={language}
              onChange={(event) => {
                const selectedLanguage = event.currentTarget.value;
                if (isLanguageCode(selectedLanguage)) selectLanguage(selectedLanguage);
              }}
              className="min-h-7 max-w-[140px] bg-transparent pr-1 text-xs font-bold text-slate-800 outline-none sm:max-w-[160px]"
            >
              {ALL_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANG_META[code].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Voice Listening Banner */}
      {voice.listening && (
        <div className="flex shrink-0 items-center justify-between bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-800">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-ping rounded-full bg-rose-500" />
            Listening ({LANG_META[language].label})...{" "}
            {voice.interimText ? `"${voice.interimText}"` : "Speak your question now"}
          </span>
          <button type="button" onClick={voice.stop} className="underline">
            Stop
          </button>
        </div>
      )}

      {voice.error && (
        <div className="flex shrink-0 items-center justify-between bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800">
          <span>{voice.error}</span>
          <button
            type="button"
            onClick={voice.clearError}
            className="ml-2 font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {emptyChat ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain px-3 py-5 sm:px-5 sm:py-8">
          <div className="mb-7 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Hey champion, welcome back
            </h1>
            <p className="mt-2 text-base text-slate-500">
              Every great idea starts with a question
            </p>
          </div>
          {composer}
        </div>
      ) : (
        <>
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-4"
          >
            {messages.map((message, index) => {
              const isLastAssistant =
                message.role === "assistant" && index === messages.length - 1;
              const isStreamingPlaceholder = isLastAssistant && streaming;
              return (
                <ChatMessageRow
                  key={message.id}
                  userId={userId}
                  message={message}
                  index={index}
                  isLastAssistant={isLastAssistant}
                  isStreamingPlaceholder={isStreamingPlaceholder}
                  showThinkingDots={isLastAssistant && streaming && waitingFirstToken && !message.content}
                  showRetry={Boolean(message.isError && message.retryQuery && !message.generatedImagePrompt && !streaming)}
                  isCopied={copiedId === message.id}
                  onCopy={onRowCopy}
                  onRetry={onRowRetry}
                  onRegenerate={onRowRegenerate}
                  onOpenSuggestedTopic={onRowOpenTopic}
                  onSendMessage={onRowSendMessage}
                  language={language}
                  scopeLabel={chatMode === "general" ? "General doubt mode" : studentScopeContext || "Active syllabus scope"}
                  generatedImageUrl={generatedImageUrls[`${userId}:${message.id}`]}
                  generatingImage={Boolean(generatingImageKeys[`${userId}:${message.id}`])}
                  onRegenerateImage={onRowRegenerateImage}
                />
              );
            })}
            <div ref={endRef} />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px]">
            {activeNoteContext && (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-0.5 font-semibold text-violet-800 ring-1 ring-violet-200">
                <span className="truncate">Discussing: {activeNoteContext.title}</span>
                {onClearActiveNoteContext && (
                  <button
                    type="button"
                    onClick={onClearActiveNoteContext}
                    aria-label="Clear note context"
                    className="hover:text-violet-950"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )}
          </div>
          {composer}
        </>
      )}
      </section>
      <aside
        aria-label="Explanation sidebar"
        className={`absolute inset-y-0 right-0 z-30 flex w-[min(90vw,20rem)] min-h-0 shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-xl transition-transform duration-300 ease-in-out lg:relative lg:inset-auto lg:z-auto lg:translate-x-0 lg:shadow-none lg:transition-[width] ${
          explanationMobileOpen
            ? "translate-x-0"
            : "translate-x-full pointer-events-none lg:pointer-events-auto"
        } ${explanationCollapsed ? "lg:w-12" : "lg:w-80"}`}
      >
        <div
          className={`flex min-h-14 shrink-0 items-center border-b border-slate-200 ${
            explanationCollapsed ? "justify-center" : "justify-between gap-2 px-3"
          }`}
        >
          <button
            type="button"
            aria-label="Close explanation"
            onClick={() => setExplanationMobileOpen(false)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
          {!explanationCollapsed && (
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">Explanation</h2>
              <p className="text-[10px] text-slate-500">Steps, visual flow, and examples</p>
            </div>
          )}
          <button
            type="button"
            aria-label={explanationCollapsed ? "Expand explanation sidebar" : "Collapse explanation sidebar"}
            title={explanationCollapsed ? "Expand explanation" : "Collapse explanation"}
            onClick={() => setExplanationCollapsed((collapsed) => !collapsed)}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:flex"
          >
            {explanationCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>

        {!explanationCollapsed && (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3">
            {explanationLoading && (
              <div role="status" className="flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs font-medium text-indigo-800">
                <Loader2 className="h-4 w-4 animate-spin" />
                Building your detailed explanation...
              </div>
            )}
            {explanationError && (
              <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p>{explanationError}</p>
                {latestAssistant && latestQuestion && (
                  <button
                    type="button"
                    onClick={retryExplanation}
                    disabled={explanationLoading || streaming}
                    className="mt-2 rounded-lg bg-amber-100 px-2.5 py-1.5 font-semibold hover:bg-amber-200 disabled:opacity-50"
                  >
                    Retry explanation
                  </button>
                )}
              </div>
            )}
            {!explanation && !explanationLoading && !explanationError && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
                Ask a question to see a detailed walkthrough, flowchart, and practical examples here.
              </div>
            )}
            {explanation && (
              <>
                {explanation.overview && (
                  <section className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
                    <h3 className="mb-1 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                      Key idea
                    </h3>
                    <MarkdownMath
                      text={explanation.overview}
                      className="text-xs leading-relaxed text-slate-800"
                    />
                  </section>
                )}

                <section>
                  <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Step-by-step explanation
                  </h3>
                  <ol className="space-y-2">
                    {explanation.steps.map((step, index) => (
                      <li key={`${index}-${step}`} className="flex gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                          {index + 1}
                        </span>
                        <MarkdownMath
                          text={step}
                          className="min-w-0 flex-1 text-xs leading-relaxed text-slate-700"
                        />
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-2">
                  <h3 className="mb-2 text-[11px] font-bold text-slate-700">{explanation.diagramTitle}</h3>
                  <ExplanationFlowchart
                    title={explanation.diagramTitle}
                    nodes={explanation.diagramNodes}
                  />
                </section>

                <section>
                  <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Real-world examples
                  </h3>
                  <div className="space-y-2">
                    {explanation.examples.map((example, index) => (
                      <article key={`${index}-${example.title}`} className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-2.5">
                        <h4 className="mb-1 text-xs font-bold text-emerald-900">{example.title}</h4>
                        <MarkdownMath
                          text={example.description}
                          className="text-xs leading-relaxed text-slate-700"
                        />
                      </article>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </aside>
      {cameraOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Chat camera capture">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">Attach a photo</h2>
              <button type="button" onClick={() => { stopChatCamera(); setCameraOpen(false); }} aria-label="Close camera" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            {cameraError ? (
              <div className="space-y-3 p-6 text-center">
                <p className="text-sm text-slate-600">{cameraError}</p>
                <button type="button" onClick={() => cameraInputRef.current?.click()} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white">Take Photo with Device Camera</button>
              </div>
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="max-h-[65dvh] w-full bg-slate-950 object-contain" />
            )}
            <div className="flex justify-end gap-2 border-t border-slate-200 p-3">
              <button type="button" onClick={() => { stopChatCamera(); setCameraOpen(false); }} className="min-h-11 rounded-lg border border-slate-300 px-4 text-xs font-semibold">Cancel</button>
              <button
                type="button"
                disabled={Boolean(cameraError)}
                onClick={() => {
                  const video = videoRef.current;
                  if (!video || !video.videoWidth) return;
                  const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
                  const canvas = document.createElement("canvas");
                  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
                  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
                  const context = canvas.getContext("2d");
                  if (!context) {
                    setCameraError("Camera capture is unavailable in this browser.");
                    return;
                  }
                  context.drawImage(video, 0, 0, canvas.width, canvas.height);
                  canvas.toBlob((blob) => {
                    if (!blob) {
                      setCameraError("Could not capture the camera photo.");
                      return;
                    }
                    addChatPhotos([new File([blob], "camera-photo.jpg", { type: "image/jpeg" })]);
                    stopChatCamera();
                    setCameraOpen(false);
                  }, "image/jpeg", 0.82);
                }}
                className="min-h-11 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white disabled:opacity-50"
              >
                Capture
              </button>
            </div>
          </div>
        </div>
      )}
      {homeworkOpen && profile && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Homework Solver"
        >
          <div className="flex max-h-[95dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="h-4 w-4 text-indigo-600" />
                <span className="text-sm font-extrabold text-slate-900">Homework Solver</span>
              </div>
              <button
                type="button"
                aria-label="Close Homework Solver"
                onClick={() => setHomeworkOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <HomeworkSolver
                profile={profile}
                syllabusMode={syllabusMode}
                onFollowUpInChat={(prompt) => {
                  setHomeworkOpen(false);
                  void sendMessage(prompt);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}