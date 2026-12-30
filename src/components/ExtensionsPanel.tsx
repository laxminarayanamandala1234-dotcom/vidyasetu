"use client";

import React from "react";
import { Blocks, CheckCircle2, Settings2 } from "lucide-react";
import {
  BUILT_IN_LANGUAGE_PACKS,
  type CodingEditorSettings,
  type LanguagePackId,
} from "@/lib/coding";

interface ExtensionsPanelProps {
  settings: CodingEditorSettings;
  onUpdateSettings: (patch: Partial<CodingEditorSettings>) => void;
  onTogglePack: (packId: LanguagePackId) => void;
}

export function ExtensionsPanel({
  settings,
  onUpdateSettings,
  onTogglePack,
}: ExtensionsPanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-indigo-300">
          <Settings2 className="h-3.5 w-3.5" />
          Editor Enhancements
        </div>
        <div className="space-y-2 text-[11px]">
          {(
            [
              { key: "bracketColorization", label: "Bracket Pair Colorization" },
              { key: "autoClosingBrackets", label: "Auto-Close Brackets & Quotes" },
              { key: "inlineDiagnostics", label: "Inline Error Squiggles" },
              { key: "formatOnSave", label: "Format on Save (JSON / XML / JS)" },
              { key: "autoSave", label: "Auto Save Drafts" },
              { key: "autoRunHtml", label: "Auto-Run HTML Preview (Debounced)" },
              { key: "wordWrap", label: "Word Wrap" },
              { key: "minimap", label: "Show Minimap (Desktop)" },
            ] as { key: keyof CodingEditorSettings; label: string }[]
          ).map((opt) => (
            <label key={opt.key} className="flex cursor-pointer items-center justify-between gap-2 text-slate-300">
              <span>{opt.label}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[opt.key])}
                onChange={(e) => onUpdateSettings({ [opt.key]: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-indigo-500"
              />
            </label>
          ))}

          <div className="flex items-center justify-between gap-2 pt-1 text-slate-300">
            <span>Tab Size</span>
            <div className="flex gap-1">
              {([2, 4] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ tabSize: sz })}
                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    settings.tabSize === sz
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {sz} spaces
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-1.5 px-0.5 text-[11px] font-bold text-slate-300">
          <Blocks className="h-3.5 w-3.5 text-emerald-400" />
          Built-in Language Packs ({BUILT_IN_LANGUAGE_PACKS.length})
        </div>
        <p className="mb-2.5 text-[10px] leading-relaxed text-slate-500">
          Safe browser-native Monaco snippet packs &amp; diagnostics (no desktop .vsix binaries required).
        </p>

        <div className="space-y-2.5">
          {BUILT_IN_LANGUAGE_PACKS.map((pack) => {
            const enabled = settings.enabledPacks[pack.id];
            return (
              <div
                key={pack.id}
                className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{pack.name}</span>
                      <span className="text-[9px] text-slate-500">v{pack.version}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">{pack.publisher}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePack(pack.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      enabled
                        ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                        : "bg-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {enabled && <CheckCircle2 className="h-3 w-3" />}
                    {enabled ? "Enabled" : "Disabled"}
                  </button>
                </div>

                <p className="mb-2 text-[11px] leading-relaxed text-slate-400">{pack.description}</p>
                <div className="flex flex-wrap gap-1">
                  {pack.features.map((f) => (
                    <span
                      key={f}
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
