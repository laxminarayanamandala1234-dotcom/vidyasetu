"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Cloud, Laptop, X } from "lucide-react";
import { CODING_LANGUAGES, ensureExtension, getLanguageMeta, type CodingLanguageId } from "@/lib/coding";

interface FilenameModalProps {
  open: boolean;
  mode: "new" | "rename";
  language: CodingLanguageId;
  initialName: string;
  onClose: () => void;
  onConfirm: (finalFilename: string, lang: CodingLanguageId) => void;
}

export function FilenameModal({
  open,
  mode,
  language,
  initialName,
  onClose,
  onConfirm,
}: FilenameModalProps) {
  const [name, setName] = useState(initialName || getLanguageMeta(language).filename);
  const [lang, setLang] = useState<CodingLanguageId>(language);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setName(mode === "new" ? getLanguageMeta(language).filename : initialName);
      setLang(language);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, mode, initialName, language]);

  if (!open) return null;

  const preview = name.trim() ? ensureExtension(name, lang) : getLanguageMeta(lang).filename;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold">{mode === "new" ? "New File" : "Save As / Rename"}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(preview, lang);
          }}
          className="space-y-3 text-xs"
        >
          {mode === "new" && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-300">Language</span>
              <select
                value={lang}
                onChange={(e) => {
                  const nextLanguage = e.target.value as CodingLanguageId;
                  const previousDefault = getLanguageMeta(lang).filename;
                  setLang(nextLanguage);
                  setName((currentName) =>
                    !currentName || currentName === previousDefault
                      ? getLanguageMeta(nextLanguage).filename
                      : currentName
                  );
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
              >
                {CODING_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} ({l.extension})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-slate-300">Filename</span>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === "java" ? "Main.java" : "matrix"}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <p className="text-[11px] text-slate-400">
            Will be saved as: <strong className="font-mono text-emerald-300">{preview}</strong>
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-500"
            >
              {mode === "new" ? "Create File" : "Rename"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export type InfoModalType = "quickstart" | "shortcuts" | "status" | null;

interface InfoModalProps {
  type: InfoModalType;
  runnerNotice: string | null;
  onClose: () => void;
}

const SHORTCUTS = [
  ["Ctrl+Enter / F5", "Run or Validate active file"],
  ["Ctrl+S", "Save active file to workspace"],
  ["Alt+N", "New file"],
  ["Alt+W", "Close active tab"],
  ["Ctrl+P", "Go to File / Program (Command Center)"],
  ["F1 / Ctrl+Shift+P", "Command Palette (>)"],
  ["Ctrl+G", "Go to Line / Column"],
  ["Ctrl+F / Ctrl+H", "Find / Replace"],
  ["Ctrl+/", "Toggle Line Comment"],
  ["Shift+Alt+F", "Format Document"],
];

export function InfoModal({ type, runnerNotice, onClose }: InfoModalProps) {
  if (!type) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[82vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-sm font-bold">
            {type === "quickstart"
              ? "Quick Start Guide"
              : type === "shortcuts"
              ? "Keyboard Shortcuts"
              : "Language Support & Runner Status"}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {type === "quickstart" && (
          <div className="space-y-2.5 text-xs leading-relaxed text-slate-300">
            <p>
              <strong>1. Pick a language or load a program:</strong> Browse 136 ready-made lab programs with proper file extensions (<code>.c</code>, <code>.cpp</code>, <code>.py</code>, <code>.java</code>, <code>.sql</code>, etc.) from the left sidebar or press <code>Ctrl+P</code>.
            </p>
            <p>
              <strong>2. Provide input (<code>stdin</code>):</strong> For interactive programs using <code>scanf</code>, <code>cin</code>, <code>input()</code>, or <code>Scanner</code>, open the <strong>Input (stdin)</strong> tab in the bottom terminal before clicking <strong>Run</strong>.
            </p>
            <p>
              <strong>3. Browser and server runners:</strong> HTML/CSS/JS renders in a live preview; XML and JSON validate in the browser. Server languages use local runtimes when installed (for example, Node.js, GCC/G++, Java, and Python), otherwise they try the configured runner or Judge0 CE/Wandbox. Missing tools are reported with the required compiler and file extension.
            </p>
            <p>
              <strong>4. Explain errors:</strong> Click <strong>Explain with AI Tutor</strong> to get step-by-step fixes in English, Telugu/Tenglish, or Hindi.
            </p>
          </div>
        )}

        {type === "shortcuts" && (
          <div className="space-y-1.5 text-xs">
            <p className="mb-2 text-[11px] text-slate-400">
              Browser-reserved shortcuts (<code>Ctrl+N</code>, <code>Ctrl+T</code>, <code>Ctrl+W</code>) are left untouched for safety.
            </p>
            {SHORTCUTS.map(([keys, desc]) => (
              <div
                key={keys}
                className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-1.5"
              >
                <span className="text-slate-300">{desc}</span>
                <kbd className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-300">
                  {keys}
                </kbd>
              </div>
            ))}
          </div>
        )}

        {type === "status" && (
          <div className="space-y-3 text-xs">
            {runnerNotice && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                {runnerNotice}
              </div>
            )}
            <div className="grid gap-1.5 sm:grid-cols-2">
              {CODING_LANGUAGES.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5"
                >
                  <div>
                    <div className="font-bold text-white">
                      {l.label}{" "}
                      <span className="font-mono text-[10px] text-slate-400">{l.extension}</span>
                    </div>
                  </div>
                  {l.mode === "browser" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                      <Laptop className="h-2.5 w-2.5" />
                      Browser
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[9px] font-bold text-sky-300">
                      <Cloud className="h-2.5 w-2.5" />
                      Server
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              All 16 languages include built-in Monaco snippet packs and downloadable file extensions.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
