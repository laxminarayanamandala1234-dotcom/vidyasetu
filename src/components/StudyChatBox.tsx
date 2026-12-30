"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Languages,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { ChatMessageItem, LanguageCode, StudentProfile, SyllabusMode, SyllabusSubject, SyllabusTopic } from "@/lib/types";
import { useVoiceRecognition } from "@/lib/useVoiceRecognition";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export interface ActiveNoteContextPayload {
  title: string;
  snippet: string;
  subject?: string;
}

interface StudyChatBoxProps {
  userId?: string;
  profile?: StudentProfile;
  preferredLanguage: LanguageCode;
  activeTopicId: string;
  activeSubject?: SyllabusSubject | null;
  activeTopic?: SyllabusTopic | null;
  activeNoteContext?: ActiveNoteContextPayload | null;
  onClearActiveNoteContext?: () => void;
  syllabusMode?: SyllabusMode;
  scopeKey?: string;
  scopeLabel?: string;
  onOpenSuggestedTopic: (subjectId: string, topicId: string) => void;
}

interface LocalChatMsg extends ChatMessageItem {
  provider?: string;
  model?: string;
  usedSyllabus?: boolean;
  isError?: boolean;
  retryQuery?: string;
}

const LANG_META: Record<LanguageCode, { label: string; bcp47: string; placeholder: string }> = {
  en: {
    label: "English",
    bcp47: "en-IN",
    placeholder: "Ask anything in English, Telugu, Tenglish, or Hindi (Shift+Enter for newline)...",
  },
  te: {
    label: "తెలుగు",
    bcp47: "te-IN",
    placeholder: "తెలుగు, Tenglish లేదా ఇంగ్లీష్‌లో ఏదైనా అడగండి...",
  },
  hi: {
    label: "हिन्दी",
    bcp47: "hi-IN",
    placeholder: "हिन्दी, Hinglish या अंग्रेज़ी में कोई भी प्रश्न पूछें...",
  },
};

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[11px] text-indigo-900">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedChatText({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <div className="whitespace-pre-wrap">{content}</div>;
  }

  // Safely split fenced code blocks without dangerouslySetInnerHTML
  const segments = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith("```") && seg.endsWith("```") && seg.length >= 6) {
          const inner = seg.slice(3, -3);
          const nlIdx = inner.indexOf("\n");
          const lang = nlIdx > -1 && nlIdx < 16 ? inner.slice(0, nlIdx).trim() : "";
          const code = nlIdx > -1 && nlIdx < 16 ? inner.slice(nlIdx + 1) : inner;
          return (
            <div key={sIdx} className="overflow-hidden rounded-xl bg-slate-950">
              {lang && (
                <div className="border-b border-slate-800 px-3 py-1 font-mono text-[10px] font-bold uppercase text-slate-400">
                  {lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split("\n");
        return (
          <div key={sIdx} className="space-y-1.5">
            {lines.map((line, i) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={i} className="h-0.5" />;
              if (/^#{1,4}\s+/.test(trimmed)) {
                return (
                  <div key={i} className="pt-1 font-bold text-slate-950">
                    {renderInlineMarkdown(trimmed.replace(/^#{1,4}\s+/, ""))}
                  </div>
                );
              }
              if (/^[•*-]\s+/.test(trimmed)) {
                return (
                  <div key={i} className="flex items-start gap-2 pl-1">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span>{renderInlineMarkdown(trimmed.replace(/^[•*-]\s+/, ""))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
                if (match) {
                  return (
                    <div key={i} className="flex items-start gap-2 pl-1">
                      <span className="shrink-0 font-bold text-indigo-700">{match[1]}</span>
                      <span>{renderInlineMarkdown(match[2])}</span>
                    </div>
                  );
                }
              }
              return <div key={i}>{renderInlineMarkdown(trimmed)}</div>;
            })}
          </div>
        );
      })}
    </div>
  );
}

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
  profile,
  preferredLanguage,
  activeTopicId,
  activeSubject,
  activeTopic,
  activeNoteContext,
  onClearActiveNoteContext,
  syllabusMode = "academic",
  scopeKey = "",
  scopeLabel,
  onOpenSuggestedTopic,
}: StudyChatBoxProps) {
  const [language, setLanguage] = useState<LanguageCode>(preferredLanguage);
  const [messages, setMessages] = useState<LocalChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [waitingFirstToken, setWaitingFirstToken] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const userScrolledUpRef = useRef(false);

  const storageKey = `vidyasetu_chat_${userId}_${scopeKey || syllabusMode}`;

  // Load cached localStorage thread immediately + hydrate from server DB
  useEffect(() => {
    let active = true;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as LocalChatMsg[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }

    fetch(`/api/chat?mode=${encodeURIComponent(syllabusMode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { messages?: ChatMessageItem[] } | null) => {
        if (!active || !data?.messages) return;
        setMessages(data.messages);
        try {
          localStorage.setItem(storageKey, JSON.stringify(data.messages.slice(-40)));
        } catch {
          // Ignore quota errors
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [syllabusMode, scopeKey, storageKey]);

  // Persist thread updates locally per user + scope
  useEffect(() => {
    if (streaming || messages.length === 0) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(messages.filter((m) => !m.isError).slice(-40))
      );
    } catch {
      // Ignore quota errors
    }
  }, [messages, streaming, storageKey]);

  // Smart auto-scroll: only scroll if user hasn't manually scrolled up
  useEffect(() => {
    if (!userScrolledUpRef.current) {
      endRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth" });
    }
  }, [messages, waitingFirstToken, streaming]);

  // Auto-grow textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(140, Math.max(40, el.scrollHeight))}px`;
  }, [input]);

  // Abort in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    userScrolledUpRef.current = distanceFromBottom > 80;
  };

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setWaitingFirstToken(false);
  }, []);

  const sendMessage = useCallback(
    async (textToSend?: string, overrideHistory?: LocalChatMsg[]) => {
      const query = (textToSend ?? input).trim();
      if (!query || streaming) return;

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
        createdAt: new Date().toISOString(),
      };
      const assistantPlaceholderId = `a-${Date.now()}`;
      const assistantPlaceholder: LocalChatMsg = {
        id: assistantPlaceholderId,
        userId,
        streamKey: scopeKey,
        language,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      };

      userScrolledUpRef.current = false;
      setInput("");
      setMessages([...baseMessages, userMsg, assistantPlaceholder]);
      setStreaming(true);
      setWaitingFirstToken(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const scopePayload = {
        board:
          syllabusMode === "competitive"
            ? "COMPETITIVE"
            : profile?.stream === "school"
            ? profile.schoolBoard === "AP"
              ? "AP_SCERT"
              : "TG_SCERT"
            : profile?.stream === "inter"
            ? profile.interBoard
            : profile?.engRegulation || "JNTUH_R25",
        stream:
          syllabusMode === "competitive"
            ? "competitive"
            : profile?.stream === "inter"
            ? profile.interGroup
            : profile?.stream === "engineering"
            ? profile.engBranch || "CSE"
            : "school",
        class_or_year:
          syllabusMode === "competitive"
            ? profile?.competitiveTrack && profile.competitiveTrack !== "none"
              ? profile.competitiveTrack.toUpperCase()
              : ""
            : profile?.stream === "school"
            ? profile.schoolClass
            : profile?.stream === "inter"
            ? profile.interYear
            : profile?.engYear,
        semester: syllabusMode === "academic" && profile?.stream === "engineering" ? profile.engSemester : "",
        subject: activeSubject?.name || "",
        unit: activeTopic?.unitTitle || "",
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: query,
            history: cleanHistory,
            scope: scopePayload,
            preferredLang: language,
            syllabusMode,
            activeTopicId,
            activeNoteContext: activeNoteContext
              ? `Title: ${activeNoteContext.title}\nSubject: ${activeNoteContext.subject || ""}\nSnippet: ${activeNoteContext.snippet}`
              : undefined,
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
                    retryQuery: query,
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
                usedSyllabus?: boolean;
                messageId?: string;
                suggestedTopicId?: string | null;
                suggestedSubjectId?: string | null;
                suggestedTopicTitle?: string | null;
              };

              if (payload.type === "delta" && payload.text) {
                if (!gotFirstToken) {
                  gotFirstToken = true;
                  setWaitingFirstToken(false);
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantPlaceholderId
                      ? { ...m, content: m.content + payload.text }
                      : m
                  )
                );
              } else if (payload.type === "done") {
                setWaitingFirstToken(false);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantPlaceholderId
                      ? {
                          ...m,
                          id: payload.messageId || m.id,
                          provider: payload.provider,
                          model: payload.model,
                          usedSyllabus: payload.usedSyllabus,
                          suggestedTopicId: payload.suggestedTopicId ?? null,
                          suggestedSubjectId: payload.suggestedSubjectId ?? null,
                          suggestedTopicTitle: payload.suggestedTopicTitle ?? null,
                        }
                      : m
                  )
                );
              } else if (payload.type === "error") {
                setWaitingFirstToken(false);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantPlaceholderId
                      ? {
                          ...m,
                          content: payload.message || "Streaming error occurred. Please retry.",
                          isError: true,
                          retryQuery: query,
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
        if (err instanceof DOMException && err.name === "AbortError") {
          // User clicked Stop Generating — keep whatever streamed so far
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId && !m.content.trim()
                ? { ...m, content: "Generation stopped.", isError: true, retryQuery: query }
                : m
            )
          );
          return;
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholderId
              ? {
                  ...m,
                  content: "Network error while contacting VidyaSetu Tutor. Please check your connection and retry.",
                  isError: true,
                  retryQuery: query,
                }
              : m
          )
        );
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
        setWaitingFirstToken(false);
      }
    },
    [input, streaming, messages, userId, scopeKey, language, syllabusMode, profile, activeSubject, activeTopic, activeTopicId, activeNoteContext]
  );

  const voice = useVoiceRecognition({
    language,
    onInterim: (interim) => setInput(interim),
    onFinal: (finalText) => {
      setInput(finalText);
      sendMessage(finalText);
    },
  });

  function speakText(msg: LocalChatMsg) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsNotice("Text-to-Speech is not supported in this browser.");
      return;
    }

    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = msg.content.replace(/[*`#]/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetLang = LANG_META[msg.language]?.bcp47 || "en-IN";
    utterance.lang = targetLang;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split("-")[0]));
    if (matched) utterance.voice = matched;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  }

  async function copyMessage(msg: LocalChatMsg) {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  async function clearChat() {
    stopGenerating();
    await fetch(`/api/chat?mode=${encodeURIComponent(syllabusMode)}`, { method: "DELETE" }).catch(() => {});
    setMessages([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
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

  const contextPill = [scopeLabel, activeSubject?.code].filter(Boolean).join(" · ");

  return (
    <div className="flex h-[700px] flex-col rounded-2xl border border-slate-200 bg-white shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              VidyaSetu Conversational AI Tutor
            </h3>
            <p className="text-[11px] text-slate-500">
              Real-time streaming · Multi-turn memory · Auto English / Telugu / Tenglish / Hindi mirroring
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <Languages className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
            {(["en", "te", "hi"] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  language === code ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                {LANG_META[code].label}
              </button>
            ))}
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              title="New chat / Clear history"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Starters */}
      {messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
          {[
            "Hey! ela unnav?",
            "Deadlock ante enti simple ga cheppu",
            "Explain BCNF normalization step by step",
            "Quiz me on my current subject (3 Qs)",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Voice Listening Banner */}
      {voice.listening && (
        <div className="flex items-center justify-between bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-800">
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

      {(voice.error || ttsNotice) && (
        <div className="flex items-center justify-between bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800">
          <span>{voice.error || ttsNotice}</span>
          <button
            type="button"
            onClick={() => {
              voice.clearError();
              setTtsNotice(null);
            }}
            className="ml-2 font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 space-y-3 overflow-y-auto p-4"
      >
        {messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-indigo-500" />
            <div className="text-sm font-bold text-slate-800">
              Start a conversation with your VidyaSetu Tutor
            </div>
            <p className="mt-1">
              Ask doubts naturally in <strong>English</strong>, <strong>Tenglish</strong>,{" "}
              <strong>తెలుగు</strong>, or <strong>हिन्दी</strong>. Follow up with &ldquo;example ivvu&rdquo;,
              &ldquo;why?&rdquo;, or &ldquo;quiz me&rdquo; — I remember your conversation and active syllabus!
            </p>
          </div>
        )}

        {messages.map((m, idx) => {
          const isLastAssistant =
            m.role === "assistant" && idx === messages.length - 1;
          const showThinkingDots =
            isLastAssistant && streaming && waitingFirstToken && !m.content;

          return (
            <div key={m.id} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                  m.role === "user"
                    ? "bg-indigo-600 text-white"
                    : m.isError
                    ? "border border-amber-300 bg-amber-50 text-amber-950"
                    : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {m.role === "assistant" && (m.usedSyllabus || m.provider) && !m.isError && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    {m.usedSyllabus && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        Grounded in Syllabus
                      </span>
                    )}
                    {m.provider && m.model && (
                      <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-500 ring-1 ring-slate-200">
                        {m.provider} · {m.model}
                      </span>
                    )}
                  </div>
                )}

                {showThinkingDots ? (
                  <div className="flex items-center gap-2 py-1 text-xs font-medium text-slate-500">
                    <span className="flex gap-1">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
                    </span>
                    Thinking...
                  </div>
                ) : (
                  <FormattedChatText content={m.content} isUser={m.role === "user"} />
                )}

                {/* Error Retry Action */}
                {m.isError && m.retryQuery && !streaming && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => handleRetry(idx, m.retryQuery!)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      <RotateCcw className="h-3 w-3" /> Retry
                    </button>
                  </div>
                )}

                {/* Completed Assistant Actions */}
                {m.role === "assistant" && !m.isError && m.content && !(isLastAssistant && streaming) && (
                  <div className="mt-2.5 space-y-2 border-t border-slate-200/80 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyMessage(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {copiedId === m.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        {copiedId === m.id ? "Copied" : "Copy"}
                      </button>

                      <button
                        type="button"
                        onClick={() => speakText(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {speakingId === m.id ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5 text-rose-600" /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-indigo-600" /> Listen
                          </>
                        )}
                      </button>

                      {isLastAssistant && (
                        <button
                          type="button"
                          onClick={handleRegenerateLast}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <RotateCcw className="h-3 w-3 text-indigo-600" /> Regenerate
                        </button>
                      )}

                      {m.suggestedTopicId && m.suggestedSubjectId && (
                        <button
                          type="button"
                          onClick={() => onOpenSuggestedTopic(m.suggestedSubjectId!, m.suggestedTopicId!)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <span>Notes: {m.suggestedTopicTitle || "Open"}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <a
                        href={buildWhatsAppUrl(`*VidyaSetu AI Tutor*\n\n${m.content}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        WhatsApp
                      </a>
                    </div>

                    {/* Quick Follow-Up Suggestion Chips on latest reply */}
                    {isLastAssistant && (
                      <div className="flex flex-wrap gap-1.5">
                        {buildFollowUpChips(m.content, language).map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => sendMessage(chip)}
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
        })}
        <div ref={endRef} />
      </div>

      {/* Subtle Context Pill + Active Note Context */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px]">
        {contextPill && (
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200">
            <Sparkles className="h-3 w-3" />
            {contextPill}
          </span>
        )}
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

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-end gap-2 border-t border-slate-200 p-3"
      >
        <button
          type="button"
          onClick={voice.toggle}
          title={voice.listening ? "Stop voice input" : "Speak in Chrome/Edge"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
            voice.listening
              ? "animate-pulse border-rose-400 bg-rose-50 text-rose-600"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder={LANG_META[language].placeholder}
          className="max-h-[140px] min-h-[40px] flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />

        {streaming ? (
          <button
            type="button"
            onClick={stopGenerating}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send</span>
          </button>
        )}
      </form>
    </div>
  );
}
