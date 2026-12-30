"use client";

import React, { useState } from "react";
import { ArrowRight, Code2, GitBranch } from "lucide-react";
import type { TopicDiagram } from "@/lib/types";

const TONE_STYLES: Record<string, string> = {
  primary: "border-indigo-300 bg-indigo-50 text-indigo-950",
  accent: "border-amber-300 bg-amber-50 text-amber-950",
  success: "border-emerald-300 bg-emerald-50 text-emerald-950",
  warn: "border-rose-300 bg-rose-50 text-rose-950",
};

export function DiagramRenderer({ diagram }: { diagram: TopicDiagram }) {
  const [showMermaid, setShowMermaid] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-indigo-600" />
          <h4 className="text-sm font-semibold text-slate-900">{diagram.title}</h4>
        </div>
        <button
          type="button"
          onClick={() => setShowMermaid((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
        >
          <Code2 className="h-3.5 w-3.5" />
          {showMermaid ? "Visual Diagram" : "Mermaid Source"}
        </button>
      </div>

      {showMermaid ? (
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-emerald-300">
          {diagram.mermaidSource}
        </pre>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            {diagram.nodes.map((node, index) => {
              const tone = TONE_STYLES[node.tone || "primary"];
              const edge = diagram.edges[index];
              return (
                <React.Fragment key={node.id}>
                  <div className={`min-w-[170px] rounded-xl border-2 px-3.5 py-3 shadow-xs ${tone}`}>
                    <div className="text-xs font-bold tracking-tight">{node.label}</div>
                    {node.sublabel && <div className="mt-1 text-[11px] opacity-85">{node.sublabel}</div>}
                  </div>
                  {index < diagram.nodes.length - 1 && (
                    <div className="flex flex-row items-center justify-center gap-1 text-slate-500 sm:flex-col">
                      <ArrowRight className="h-4 w-4 rotate-90 text-indigo-500 sm:rotate-0" />
                      {edge?.label && (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-2xs ring-1 ring-slate-200">
                          {edge.label}
                        </span>
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      <p className="mt-2.5 text-xs text-slate-600">{diagram.caption}</p>
    </div>
  );
}
