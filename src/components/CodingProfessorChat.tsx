"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bot,
  Check,
  Copy,
  Languages,
  Loader2,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type { ChatLanguageStyle } from "@/lib/chat-stream";
import type { LanguageCode } from "@/lib/types";

const MarkdownMath = dynamic(
  () => import("@/components/MarkdownMath").then((module) => module.MarkdownMath),
  { ssr: false, loading: () => <span className="animate-pulse text-slate-400">Rendering…</span> }
);

interface ProfessorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isError?: boolean;
}

const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "ml", label: "മലയാളം (Malayalam)" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { code: "ur", label: "اردو (Urdu)" },
];

interface CodingProfessorChatProps {
  programmingLanguage: string;
  filename: string;
  code: string;
  lastError?: string;
  lastOutput?: string;
  preferredLanguage: LanguageCode;
  isDark: boolean;
  open: boolean;
  onClose: () => void;
}

export function CodingProfessorChat({
  programmingLanguage,
  filename,
  code,
  lastError,
  lastOutput,
  preferredLanguage,
  isDark,
  open,
  onClose,
}: CodingProfessorChatProps) {
  const [language, setLanguage] = useState<LanguageCode>(preferredLanguage);
  const [languageStyle, setLanguageStyle] = useState<ChatLanguageStyle>("native");
  const [messages, setMessages] = useState<ProfessorMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const chatIdRef = useRef(`prof-${filename.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40)}`);

  useEffect(() => {
    setLanguage(preferredLanguage);
  }, [preferredLanguage]);

  useEffect(() => {
    if (language !== "te" && languageStyle === "tenglish") setLanguageStyle("native");
    if (language !== "hi" && languageStyle === "hinglish") setLanguageStyle("native");
  }, [language, languageStyle]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function sendPrompt(rawText?: string) {
    const query = (rawText ?? input).trim();
    if (!query || streaming) return;

    const userMsg: ProfessorMessage = { id: `u-${Date.now()}`, role: "user", content: query };
    const assistantId = `a-${Date.now()}`;
    const placeholder: ProfessorMessage = { id: assistantId, role: "assistant", content: "" };

    const history = messages
      .filter((m) => !m.isError && m.content.trim())
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setInput("");
    setMessages((prev) => [...prev, userMsg, placeholder]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          history,
          preferredLang: language,
          languageStyle,
          generalMode: true,
          chatId: chatIdRef.current,
          stream: true,
          codingProfessorContext: {
            programmingLanguage,
            filename,
            code,
            lastError,
            lastOutput,
          },
        }),
      });

      if (!response.ok || !response.body) {
        let errMsg = `Could not reach VidyaSetu Professor (HTTP ${response.status}).`;
        try {
          const json = (await response.json()) as { error?: string };
          if (json.error) errMsg = json.error;
        } catch {
          // ignore
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: errMsg, isError: true } : m))
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as { type: "delta" | "done" | "error"; text?: string; message?: string };
            if (payload.type === "delta" && payload.text) {
              accumulated += payload.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
              );
            } else if (payload.type === "error") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: payload.message || "Streaming error.", isError: true }
                    : m
                )
              );
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        const msg = err instanceof Error ? err.message : "Network error.";
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: msg, isError: true } : m))
        );
      }
    } finally {
      setStreaming(false);
    }
  }

  function copyText(msg: ProfessorMessage) {
    void navigator.clipboard?.writeText(msg.content);
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
  }

  const quickPrompts = [
    "How should I think about this problem?",
    "Help me write the algorithm step by step",
    "Hint to fix my code error",
  ];

  if (!open) return null;

  return (
    <aside
      aria-label="Chat with VidyaSetu Professor"
      className={`fixed inset-y-0 right-0 z-50 flex w-[min(94vw,24rem)] flex-col border-l shadow-2xl lg:static lg:z-auto lg:h-auto lg:w-80 lg:shrink-0 lg:shadow-none xl:w-96 ${
        isDark
          ? "border-slate-800 bg-slate-900 text-slate-100"
          : "border-slate-300 bg-white text-slate-900"
      }`}
    >
      {/* Header */}
      <div
        className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5 ${
          isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-indigo-50/70"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Bot className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-xs font-extrabold">Chat with VidyaSetu Professor</h2>
            <p className={`truncate text-[10px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
              Reading {filename} ({programmingLanguage})
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setMessages([]);
              }}
              aria-label="Clear professor chat"
              title="Clear chat"
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                isDark ? "text-slate-400 hover:bg-slate-800 hover:text-white" : "text-slate-500 hover:bg-slate-200"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close VidyaSetu Professor"
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              isDark ? "text-slate-400 hover:bg-slate-800 hover:text-white" : "text-slate-600 hover:bg-slate-200"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Language selector row */}
      <div
        className={`flex shrink-0 flex-wrap items-center gap-1.5 border-b px-3 py-2 ${
          isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
        }`}
      >
        <label
          className={`inline-flex flex-1 items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
            isDark ? "border-slate-700 bg-slate-900 text-slate-200" : "border-slate-300 bg-white text-slate-700"
          }`}
        >
          <Languages className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="sr-only">Languages</span>
          <select
            aria-label="Professor chat language"
            value={language}
            onChange={(event) => setLanguage(event.target.value as LanguageCode)}
            className={`w-full bg-transparent text-[11px] font-bold outline-none ${isDark ? "text-slate-100" : "text-slate-800"}`}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code} className="bg-white text-slate-900">
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        {(language === "te" || language === "hi") && (
          <select
            aria-label="Script style"
            value={languageStyle}
            onChange={(event) => setLanguageStyle(event.target.value as ChatLanguageStyle)}
            className={`rounded-lg border px-2 py-1 text-[11px] font-bold outline-none ${
              isDark ? "border-slate-700 bg-slate-900 text-slate-200" : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            <option value="native" className="bg-white text-slate-900">Native</option>
            <option value={language === "te" ? "tenglish" : "hinglish"} className="bg-white text-slate-900">
              {language === "te" ? "Tenglish" : "Hinglish"}
            </option>
          </select>
        )}
      </div>

      {/* Message stream */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed ${
                isDark
                  ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-100"
                  : "border-indigo-200 bg-indigo-50 text-indigo-950"
              }`}
            >
              <p className="font-bold">Hey! Stuck on {filename}?</p>
              <p className="mt-1 opacity-90">
                Ask me how to think through the problem, design the algorithm, or debug your code step-by-step in your language!
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendPrompt(prompt)}
                  className={`rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition ${
                    isDark
                      ? "border-slate-700 bg-slate-800/80 text-slate-200 hover:border-indigo-500 hover:bg-slate-800"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 hover:bg-indigo-50"
                  }`}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : msg.isError
                      ? "border border-amber-400 bg-amber-50 text-amber-950"
                      : isDark
                        ? "border border-slate-700 bg-slate-800 text-slate-100"
                        : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {msg.role === "assistant" && !msg.content && streaming ? (
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
                  </span>
                ) : msg.role === "user" ? (
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                ) : (
                  <MarkdownMath text={msg.content} className="space-y-1.5 break-words text-xs" />
                )}
                {msg.role === "assistant" && msg.content && !msg.isError && (
                  <button
                    type="button"
                    onClick={() => copyText(msg)}
                    className={`mt-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isDark ? "bg-slate-700 text-slate-200 hover:bg-slate-600" : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {copiedId === msg.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    {copiedId === msg.id ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Input box */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendPrompt();
        }}
        className={`flex shrink-0 items-end gap-1.5 border-t p-2.5 ${
          isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"
        }`}
      >
        <textarea
          rows={1}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendPrompt();
            }
          }}
          placeholder="Ask about logic, algorithm, or bug..."
          className={`max-h-28 min-h-10 min-w-0 flex-1 resize-none rounded-xl border px-3 py-2 text-xs outline-none focus:border-indigo-500 ${
            isDark
              ? "border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500"
              : "border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400"
          }`}
        />
        {streaming ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            aria-label="Stop generating"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white hover:bg-rose-500"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message to VidyaSetu Professor"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
    </aside>
  );
}
