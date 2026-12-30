"use client";

import React, { useState } from "react";
import { AlertCircle, CalendarPlus, CheckCircle2, Download, ExternalLink } from "lucide-react";
import type { WeakTopicItem } from "@/lib/types";

interface WeakTopicsPanelProps {
  scopeLabel?: string;
  items: WeakTopicItem[];
  onRefresh: () => Promise<void>;
  onOpenTopic: (subjectId: string, topicId: string) => void;
}

export function WeakTopicsPanel({ scopeLabel, items, onRefresh, onOpenTopic }: WeakTopicsPanelProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  async function scheduleRefresher(item: WeakTopicItem) {
    await fetch("/api/weak-topics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, scheduleRefresher: true }),
    });
    setFeedback(`Refresher scheduled in your Study Planner for "${item.topicTitle}".`);
    setTimeout(() => setFeedback(null), 3500);
    await onRefresh();
  }

  async function markResolved(item: WeakTopicItem) {
    await fetch("/api/weak-topics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        status: item.status === "resolved" ? "needs_revision" : "resolved",
      }),
    });
    await onRefresh();
  }

  function exportAllWeakTopics() {
    const lines = [
      "# VidyaSetu Personal Weak-Topic Revision Sheet",
      "",
      ...items.map(
        (it, i) =>
          `${i + 1}. **${it.topicTitle}** (${it.subjectName}) — Status: \`${it.status}\` | Misses: ${it.missCount} | Reason: ${it.reason}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vidyasetu-weak-topics.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const pending = items.filter((i) => i.status === "needs_revision");

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            Weak-Topic Revision Queue ({pending.length} Active)
          </h3>
          <p className="text-xs text-slate-500">
            {scopeLabel ? (
              <>
                Strictly scoped to <strong>{scopeLabel}</strong>.{" "}
              </>
            ) : null}
            Topics missed in MCQ/Coding games or manually marked &ldquo;Needs Revision&rdquo; appear here automatically.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={exportAllWeakTopics}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" />
            Export Revision List (.md)
          </button>
        )}
      </div>

      {feedback && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            No weak topics flagged yet! Miss a question in the Game Arena or click &ldquo;Needs Revision&rdquo; on any note.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                item.status === "resolved"
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-amber-200 bg-amber-50/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{item.topicTitle}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                    {item.missCount}x flagged
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {item.subjectName} • {item.reason}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenTopic(item.subjectId, item.topicId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Study Notes
                </button>
                <button
                  type="button"
                  onClick={() => scheduleRefresher(item)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> Schedule Refresher
                </button>
                <button
                  type="button"
                  onClick={() => markResolved(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {item.status === "resolved" ? "Reopen" : "Mark Mastered"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
