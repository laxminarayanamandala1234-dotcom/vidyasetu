"use client";

import React, { useState } from "react";
import { Check, Copy, Cpu, Play, Terminal } from "lucide-react";
import type { LanguageCode, TopicNoteContent } from "@/lib/types";
import { formatProgramForWhatsApp } from "@/lib/whatsapp";
import { SpeechControls } from "./SpeechControls";
import { WhatsAppShareButton } from "./WhatsAppShareButton";

export function ProgramExplainer({
  note,
  preferredLanguage,
}: {
  note: TopicNoteContent;
  preferredLanguage: LanguageCode;
}) {
  const program = note.program;
  const [copied, setCopied] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  if (!program) return null;
  const speechText = [
    program.title,
    `Sample input: ${program.sampleInput}`,
    `Sample output: ${program.sampleOutput}`,
    `Time complexity: ${program.timeComplexity}`,
    `Space complexity: ${program.spaceComplexity}`,
    ...program.steps.flatMap((step) => [
      `Step ${step.step}. ${step.action}`,
      `Variables and state: ${step.variables}`,
      step.memoryOrState,
    ]),
  ].join(". ");

  async function copyCode() {
    if (!program || !navigator.clipboard) return;
    await navigator.clipboard.writeText(program.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
            {program.language}
          </span>
          <h4 className="text-sm font-bold text-slate-900">{program.title}</h4>
          <span className="text-xs text-slate-500">({program.filename})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SpeechControls
            id={`program:${note.topicId}`}
            text={speechText}
            language={preferredLanguage}
            compact
          />
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy Code"}
          </button>

          <WhatsAppShareButton
            compact
            label="Share Code"
            kind="program"
            title={`${program.title} (${program.language})`}
            payload={{
              subjectName: note.subjectName,
              topicTitle: note.topicTitle,
              program,
            }}
            buildMessage={(url) => formatProgramForWhatsApp(note, url)}
          />
        </div>
      </div>

      <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
        <code>{program.code}</code>
      </pre>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
            <Terminal className="h-3.5 w-3.5 text-indigo-600" />
            Sample Input & Output
          </div>
          <div className="text-slate-600">
            <span className="font-semibold">Input:</span> {program.sampleInput}
          </div>
          <div className="mt-1 font-mono text-emerald-700">
            <span className="font-sans font-semibold text-slate-700">Output:</span> {program.sampleOutput}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
            <Cpu className="h-3.5 w-3.5 text-amber-600" />
            Time & Space Complexity
          </div>
          <div className="text-slate-700">
            <span className="font-semibold">Time:</span> {program.timeComplexity}
          </div>
          <div className="mt-1 text-slate-700">
            <span className="font-semibold">Space:</span> {program.spaceComplexity}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <Play className="h-3.5 w-3.5 text-indigo-600" />
            Step-by-Step Execution & Memory Trace
          </div>
          <div className="flex items-center gap-1">
            {program.steps.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                  activeStep === idx
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Step {s.step}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {program.steps.map((s, idx) => (
            <div
              key={s.step}
              onClick={() => setActiveStep(idx)}
              className={`cursor-pointer rounded-lg border p-2.5 text-xs transition ${
                activeStep === idx
                  ? "border-indigo-300 bg-indigo-50/80 ring-1 ring-indigo-200"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-indigo-800">
                  Step {s.step} • {s.lineRef}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                  {s.memoryOrState}
                </span>
              </div>
              <p className="mt-1 text-slate-800">{s.action}</p>
              <div className="mt-1 font-mono text-[11px] text-slate-600">Variables: {s.variables}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
