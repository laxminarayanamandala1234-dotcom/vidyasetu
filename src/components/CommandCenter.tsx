"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Command, FileCode2, Search, X } from "lucide-react";
import {
  ALL_PRACTICE_PROGRAMS,
  CODING_LANGUAGES,
  getFileBadge,
  getProgramFilename,
  type CodingLanguageId,
  type OpenEditorTab,
  type PracticeProgram,
} from "@/lib/coding";

export interface PaletteCommand {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}

interface CommandCenterProps {
  open: boolean;
  initialQuery: string;
  openTabs: OpenEditorTab[];
  commands: PaletteCommand[];
  onClose: () => void;
  onSelectTab: (tabId: string) => void;
  onSelectProgram: (program: PracticeProgram) => void;
  onSelectLesson: (lang: CodingLanguageId, title: string, snippet: string) => void;
}

type ResultItem =
  | { kind: "command"; id: string; title: string; subtitle: string; shortcut?: string; run: () => void }
  | { kind: "tab"; id: string; title: string; subtitle: string; lang: CodingLanguageId; tabId: string }
  | { kind: "program"; id: string; title: string; subtitle: string; program: PracticeProgram }
  | { kind: "lesson"; id: string; title: string; subtitle: string; lang: CodingLanguageId; snippet: string };

export function CommandCenter({
  open,
  initialQuery,
  openTabs,
  commands,
  onClose,
  onSelectTab,
  onSelectProgram,
  onSelectLesson,
}: CommandCenterProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, initialQuery]);

  const results = useMemo<ResultItem[]>(() => {
    const trimmed = query.trim();
    const isCommandMode = trimmed.startsWith(">");
    const q = (isCommandMode ? trimmed.slice(1) : trimmed).trim().toLowerCase();

    const list: ResultItem[] = [];

    if (isCommandMode || q.length === 0) {
      for (const cmd of commands) {
        if (!q || cmd.label.toLowerCase().includes(q)) {
          list.push({
            kind: "command",
            id: `cmd:${cmd.id}`,
            title: cmd.label,
            subtitle: "Command",
            shortcut: cmd.shortcut,
            run: cmd.run,
          });
        }
      }
      if (isCommandMode) return list.slice(0, 30);
    }

    for (const tab of openTabs) {
      if (!q || tab.filename.toLowerCase().includes(q) || tab.language.includes(q)) {
        list.push({
          kind: "tab",
          id: `tab:${tab.id}`,
          title: tab.filename,
          subtitle: `Open tab • ${tab.language.toUpperCase()}`,
          lang: tab.language,
          tabId: tab.id,
        });
      }
    }

    for (const prog of ALL_PRACTICE_PROGRAMS) {
      const fname = getProgramFilename(prog);
      if (
        !q ||
        fname.toLowerCase().includes(q) ||
        prog.title.toLowerCase().includes(q) ||
        prog.language.includes(q) ||
        prog.category.toLowerCase().includes(q)
      ) {
        list.push({
          kind: "program",
          id: `prog:${prog.id}`,
          title: fname,
          subtitle: `${prog.title} • ${prog.category}`,
          program: prog,
        });
      }
    }

    if (q) {
      for (const lang of CODING_LANGUAGES) {
        for (const lesson of lang.lessons) {
          if (lesson.title.toLowerCase().includes(q) || lesson.summary.toLowerCase().includes(q)) {
            list.push({
              kind: "lesson",
              id: `lesson:${lesson.id}`,
              title: `${lang.shortLabel}: ${lesson.title}`,
              subtitle: "Lesson snippet",
              lang: lang.id,
              snippet: lesson.snippet,
            });
          }
        }
      }
    }

    return list.slice(0, 28);
  }, [query, commands, openTabs]);

  if (!open) return null;

  const activate = (item: ResultItem) => {
    onClose();
    if (item.kind === "command") item.run();
    else if (item.kind === "tab") onSelectTab(item.tabId);
    else if (item.kind === "program") onSelectProgram(item.program);
    else if (item.kind === "lesson") onSelectLesson(item.lang, item.title, item.snippet);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-16 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-700 bg-[#25262a] text-slate-100 shadow-2xl">
        <div className="flex items-center gap-2 border-b border-slate-700 px-3 py-2.5">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[activeIdx]) {
                e.preventDefault();
                activate(results[activeIdx]);
              }
            }}
            placeholder='Search files/programs (e.g. "bubble") or type ">" for commands...'
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
            aria-label="Close Command Center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {results.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              No matching files, programs, or commands.
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIdx;
              const badge =
                item.kind === "tab"
                  ? getFileBadge(item.title, item.lang)
                  : item.kind === "program"
                  ? getFileBadge(item.title, item.program.language)
                  : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => activate(item)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition ${
                    selected ? "bg-indigo-600 text-white" : "hover:bg-slate-800"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {item.kind === "command" ? (
                      <Command className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    ) : item.kind === "lesson" ? (
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    ) : badge ? (
                      <span
                        className={`inline-flex w-9 shrink-0 items-center justify-center rounded px-1 py-0.5 font-mono text-[9px] font-extrabold ${
                          selected ? "bg-white/20 text-white" : `${badge.bgClass} ${badge.textClass}`
                        }`}
                      >
                        {badge.label}
                      </span>
                    ) : (
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{item.title}</div>
                      <div className={`truncate text-[10px] ${selected ? "text-indigo-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  {item.kind === "command" && item.shortcut && (
                    <span className="shrink-0 font-mono text-[10px] opacity-75">{item.shortcut}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
