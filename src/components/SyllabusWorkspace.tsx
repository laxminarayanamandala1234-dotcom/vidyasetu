"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Layers,
  ListChecks,
  PlayCircle,
  Printer,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import type {
  AnswerDepth,
  CompetitiveTrack,
  InterBoard,
  InterGroup,
  SchoolBoard,
  StreamType,
  StudentProfile,
  SyllabusMode,
  SyllabusSubject,
  TopicNoteContent,
} from "@/lib/types";
import { formatNoteForWhatsApp } from "@/lib/whatsapp";
import { DiagramRenderer } from "./DiagramRenderer";
import { ProgramExplainer } from "./ProgramExplainer";
import { SearchBarWithVision } from "./SearchBarWithVision";
import { WhatsAppShareButton } from "./WhatsAppShareButton";

interface SyllabusWorkspaceProps {
  profile: StudentProfile;
  syllabusMode: SyllabusMode;
  onChangeSyllabusMode: (mode: SyllabusMode) => void;
  onUpdateScope: (patch: Partial<StudentProfile>) => Promise<void>;
  subjects: SyllabusSubject[];
  selectedSubjectId: string;
  selectedTopicId: string;
  onSelectSubject: (subjectId: string) => void;
  onSelectTopic: (topicId: string) => void;
  onFlagWeakTopic: (payload: {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicTitle: string;
    reason: string;
    scheduleRefresher?: boolean;
  }) => Promise<void>;
  onRefreshSyllabus?: () => Promise<void>;
  onAskTutorAboutNote?: (note: { title: string; snippet: string; subject?: string }) => void;
  onJumpToGame: () => void;
}

const SUBJECT_TYPE_STYLES: Record<string, string> = {
  Theory: "bg-slate-100 text-slate-700",
  Lab: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Skill: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  Elective: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
  Mandatory: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  Competitive: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

export function SyllabusWorkspace({
  profile,
  syllabusMode,
  onChangeSyllabusMode,
  onUpdateScope,
  subjects,
  selectedSubjectId,
  selectedTopicId,
  onSelectSubject,
  onSelectTopic,
  onFlagWeakTopic,
  onRefreshSyllabus,
  onAskTutorAboutNote,
  onJumpToGame,
}: SyllabusWorkspaceProps) {
  const [answerDepth, setAnswerDepth] = useState<AnswerDepth>("5mark");
  const [notesViewMode, setNotesViewMode] = useState<"single" | "all">("single");
  const [note, setNote] = useState<TopicNoteContent | null>(null);
  const [allSubjectNotes, setAllSubjectNotes] = useState<TopicNoteContent[]>([]);
  const [loadingNote, setLoadingNote] = useState(false);
  const [loadingAllNotes, setLoadingAllNotes] = useState(false);
  const [flaggedFeedback, setFlaggedFeedback] = useState(false);
  const [showAllUnitsGrid, setShowAllUnitsGrid] = useState(true);

  // Syllabus PDF / Text Import state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importCode, setImportCode] = useState("");
  const [importName, setImportName] = useState("");
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null;
  const activeTopic =
    activeSubject?.topics.find((t) => t.id === selectedTopicId) || activeSubject?.topics[0] || null;

  useEffect(() => {
    if (!activeTopic) {
      setNote(null);
      return;
    }
    let cancelled = false;
    setLoadingNote(true);
    fetch(`/api/syllabus?topicId=${encodeURIComponent(activeTopic.id)}`)
      .then((r) => r.json())
      .then((data: { note?: TopicNoteContent }) => {
        if (!cancelled && data.note) {
          setNote(data.note);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingNote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTopic]);

  useEffect(() => {
    if (notesViewMode !== "all" || !activeSubject) {
      return;
    }
    let cancelled = false;
    setLoadingAllNotes(true);
    fetch(`/api/syllabus?subjectId=${encodeURIComponent(activeSubject.id)}`)
      .then((r) => r.json())
      .then((data: { notes?: TopicNoteContent[] }) => {
        if (!cancelled && data.notes) {
          setAllSubjectNotes(data.notes);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAllNotes(false);
      });
    return () => {
      cancelled = true;
    };
  }, [notesViewMode, activeSubject]);

  function downloadRevisionSheet() {
    if (!note) return;
    const lines = [
      `# ${note.topicTitle}`,
      `**Subject:** ${note.subjectName} (${note.unitLabel})`,
      `**Mode:** ${answerDepth === "5mark" ? "5-Mark Concise Revision" : "10-Mark Detailed Exam Notes"}`,
      "",
      `## High-Yield Summary`,
      note.highYieldSummary,
      "",
      ...(answerDepth === "5mark"
        ? [
            `## Definition`,
            note.concise5Mark.definition,
            "",
            `## Key Points`,
            ...note.concise5Mark.keyPoints.map((p) => `- ${p}`),
            "",
            `**Formula / Syntax:** \`${note.concise5Mark.formulaOrSyntax}\``,
            `**Exam Tip:** ${note.concise5Mark.examTip}`,
          ]
        : [
            `## Detailed Explanation`,
            note.detailed10Mark.introduction,
            "",
            ...note.detailed10Mark.sections.flatMap((s) => [
              `### ${s.heading}`,
              ...s.points.map((pt) => `- ${pt}`),
              "",
            ]),
            `### Worked Example`,
            note.detailed10Mark.workedExample,
          ]),
      ...(note.program
        ? [
            "",
            `## ${note.program.language} Program (${note.program.filename})`,
            "```" + note.program.language.toLowerCase(),
            note.program.code,
            "```",
            `Sample Output: ${note.program.sampleOutput}`,
          ]
        : []),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${note.topicId}-revision-sheet.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleNeedsRevision(scheduleRefresher = false) {
    if (!note) return;
    await onFlagWeakTopic({
      subjectId: note.subjectId,
      subjectName: note.subjectName,
      topicId: note.topicId,
      topicTitle: note.topicTitle,
      reason: scheduleRefresher ? "Flagged + Scheduled Refresher" : "Marked Needs Revision",
      scheduleRefresher,
    });
    setFlaggedFeedback(true);
    setTimeout(() => setFlaggedFeedback(false), 2500);
  }

  const unitNoun =
    activeSubject?.topics.every((t) => t.unitTitle.toLowerCase().startsWith("chapter"))
      ? "Chapters"
      : "Units";

  async function handleImportSyllabus(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile && !importText.trim()) {
      setImportMessage({ kind: "err", text: "Select a .pdf syllabus file or paste syllabus text first." });
      return;
    }
    setImporting(true);
    setImportMessage(null);
    try {
      const form = new FormData();
      if (importFile) form.append("file", importFile);
      if (importText.trim()) form.append("rawText", importText.trim());
      if (importCode.trim()) form.append("subjectCode", importCode.trim());
      if (importName.trim()) form.append("subjectName", importName.trim());
      form.append("mode", syllabusMode);

      const res = await fetch("/api/syllabus/import", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        subjectsImported?: number;
        unitsImported?: number;
        notesGenerated?: number;
        usedToUnicodeCMap?: boolean;
        subjects?: SyllabusSubject[];
      };
      if (!res.ok) {
        setImportMessage({ kind: "err", text: data.error || "Failed to import syllabus." });
        return;
      }

      setImportMessage({
        kind: "ok",
        text: `Imported ${data.subjectsImported} subject(s), ${data.unitsImported} unit(s), and generated ${data.notesGenerated} complete note sets${data.usedToUnicodeCMap ? " (ToUnicode CMap decoded)" : ""}!`,
      });
      setImportFile(null);
      setImportText("");
      setImportCode("");
      setImportName("");

      if (onRefreshSyllabus) await onRefreshSyllabus();
      if (data.subjects?.[0]) {
        onSelectSubject(data.subjects[0].id);
        if (data.subjects[0].topics[0]) onSelectTopic(data.subjects[0].topics[0].id);
      }
    } catch {
      setImportMessage({ kind: "err", text: "Network error while importing syllabus PDF." });
    } finally {
      setImporting(false);
    }
  }

  async function handleDeleteCustomSubject(subjectId: string) {
    const res = await fetch(`/api/syllabus/import?subjectId=${encodeURIComponent(subjectId)}`, {
      method: "DELETE",
    });
    if (res.ok && onRefreshSyllabus) {
      onSelectSubject("");
      onSelectTopic("");
      await onRefreshSyllabus();
    }
  }

  const scopeBadge =
    syllabusMode === "competitive"
      ? `Competitive Syllabus • ${
          profile.competitiveTrack === "none" ? "All Entrance Exams" : profile.competitiveTrack.toUpperCase()
        }`
      : profile.stream === "school"
      ? `${profile.schoolBoard === "AP" ? "AP SCERT" : "TS / TG SCERT"} • Class ${profile.schoolClass}th`
      : profile.stream === "inter"
      ? `${profile.interBoard} • Inter Year ${profile.interYear} (${profile.interGroup})`
      : `${profile.engRegulation} • Year ${profile.engYear} Sem ${profile.engSemester} (${profile.engBranch})`;

  const activeStreamChoice = syllabusMode === "competitive" ? "competitive" : profile.stream;

  async function handleStreamDropdownChange(nextVal: string) {
    if (nextVal === "competitive") {
      onChangeSyllabusMode("competitive");
      return;
    }
    if (syllabusMode === "competitive") {
      onChangeSyllabusMode("academic");
    }
    await onUpdateScope({ stream: nextVal as StreamType });
  }

  return (
    <div className="space-y-4">
      {/* Top Mode & Strict Scope Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onChangeSyllabusMode("academic")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                syllabusMode === "academic"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              Study / Exam Notes Mode
            </button>
            <button
              type="button"
              onClick={() => onChangeSyllabusMode("competitive")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                syllabusMode === "competitive"
                  ? "bg-white text-amber-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Competitive Exam Syllabus
            </button>
          </div>

          <select
            aria-label="Select Stream"
            value={activeStreamChoice}
            onChange={(e) => handleStreamDropdownChange(e.target.value)}
            className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-bold text-indigo-800"
          >
            <option value="school">School (Classes 5–10)</option>
            <option value="inter">Intermediate (1st &amp; 2nd Year)</option>
            <option value="engineering">Engineering B.Tech (JNTUH R25)</option>
            <option value="competitive">Competitive (JEE / EAMCET / NEET / GATE)</option>
          </select>
        </div>

        {/* Inline Exact Scope Controls */}
        {syllabusMode === "academic" ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {profile.stream === "engineering" && (
              <>
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 font-bold text-indigo-700">
                  {profile.engRegulation} • {profile.engBranch}
                </span>
                <select
                  aria-label="Select B.Tech Year"
                  value={profile.engYear}
                  onChange={(e) => onUpdateScope({ engYear: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  <option value="1">Year 1</option>
                  <option value="2">Year 2</option>
                  <option value="3">Year 3</option>
                  <option value="4">Year 4</option>
                </select>
                <select
                  aria-label="Select B.Tech Semester"
                  value={profile.engSemester}
                  onChange={(e) => onUpdateScope({ engSemester: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  <option value="1">Sem 1</option>
                  <option value="2">Sem 2</option>
                </select>
              </>
            )}

            {profile.stream === "inter" && (
              <>
                <select
                  aria-label="Select Intermediate Board"
                  value={profile.interBoard}
                  onChange={(e) => onUpdateScope({ interBoard: e.target.value as InterBoard })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-indigo-700"
                >
                  <option value="TGBIE">TGBIE (Telangana)</option>
                  <option value="BIEAP">BIEAP (Andhra Pradesh)</option>
                </select>
                <select
                  aria-label="Select Intermediate Year"
                  value={profile.interYear}
                  onChange={(e) => onUpdateScope({ interYear: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year (2026–27)</option>
                </select>
                <select
                  aria-label="Select Intermediate Group"
                  value={profile.interGroup}
                  onChange={(e) => onUpdateScope({ interGroup: e.target.value as InterGroup })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  {(["MPC", "BiPC", "MEC", "CEC", "HEC", "ACE"] as InterGroup[]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </>
            )}

            {profile.stream === "school" && (
              <>
                <select
                  aria-label="Select School Board"
                  value={profile.schoolBoard || "TS"}
                  onChange={(e) => onUpdateScope({ schoolBoard: e.target.value as SchoolBoard })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-indigo-700"
                >
                  <option value="TS">TS Board (TG SCERT)</option>
                  <option value="AP">AP Board (AP SCERT)</option>
                </select>
                <select
                  aria-label="Select School Class"
                  value={profile.schoolClass}
                  onChange={(e) => onUpdateScope({ schoolClass: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  {["5", "6", "7", "8", "9", "10"].map((c) => (
                    <option key={c} value={c}>
                      Class {c}th
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">Entrance Exam:</span>
            <select
              aria-label="Select Competitive Exam"
              value={profile.competitiveTrack}
              onChange={(e) => onUpdateScope({ competitiveTrack: e.target.value as CompetitiveTrack })}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-bold text-amber-900"
            >
              <option value="none">All Competitive Tracks</option>
              <option value="jee">JEE Main &amp; Advanced</option>
              <option value="eamcet">TS / AP EAMCET (EAPCET)</option>
              <option value="neet">NEET UG</option>
              <option value="gate">GATE CS &amp; Placements</option>
            </select>
          </div>
        )}
      </div>

      {/* Prominent In-Page 3-Tier Search + Voice + Camera/Gallery Vision Search Bar */}
      <SearchBarWithVision
        profile={profile}
        syllabusMode={syllabusMode}
        scopeBadge={scopeBadge}
        activeSubject={activeSubject}
        activeTopic={activeTopic}
        onSelectLocalTopic={(subjectId, topicId) => {
          onSelectSubject(subjectId);
          onSelectTopic(topicId);
          setNotesViewMode("single");
        }}
        onAskTutorAboutNote={onAskTutorAboutNote}
        onToggleImportPanel={() => {
          setShowImportPanel((v) => !v);
          setImportMessage(null);
        }}
        importPanelSlot={
          showImportPanel ? (
            <form
              onSubmit={handleImportSyllabus}
              className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-indigo-950">
                    Import Syllabus PDF or Text → Auto-Generate Units, Notes, 2/5/10M Qs &amp; Links
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Saved strictly under your account &amp; active scope (<strong>{scopeBadge}</strong>). Supports custom-encoded PDFs (ToUnicode CMap).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportPanel(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={importCode}
                  onChange={(e) => setImportCode(e.target.value)}
                  placeholder="Subject code (optional, e.g. CS501PC)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  placeholder="Subject name (optional)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>

              <textarea
                rows={3}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Optional: Paste syllabus text here (e.g. UNIT - I: Introduction, Framing, CRC ... UNIT - II: Routing ...)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={importing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {importing ? "Parsing PDF & Generating Notes..." : "Parse & Save Syllabus + Notes"}
                </button>
                {importMessage && (
                  <span
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      importMessage.kind === "ok"
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                        : "bg-rose-50 text-rose-800 ring-1 ring-rose-200"
                    }`}
                  >
                    {importMessage.text}
                  </span>
                )}
              </div>
            </form>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Scoped Syllabus Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                <Layers className="h-3.5 w-3.5" />
                {scopeBadge}
              </span>
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Exact Prescribed Subjects ({subjects.length})
            </h3>

            <div className="mt-2.5 max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {subjects.map((sub) => {
                const isSelected = activeSubject?.id === sub.id;
                const badgeCls = SUBJECT_TYPE_STYLES[sub.subjectType || "Theory"] || SUBJECT_TYPE_STYLES.Theory;
                const subUnitWord = sub.topics.every((t) => t.unitTitle.toLowerCase().startsWith("chapter"))
                  ? "Chapters"
                  : "Units";
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      onSelectSubject(sub.id);
                      if (sub.topics[0]) onSelectTopic(sub.topics[0].id);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/70 shadow-2xs"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-indigo-700">{sub.code}</span>
                      <div className="flex items-center gap-1.5">
                        {sub.subjectType && (
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                            {sub.subjectType}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-600">
                          {sub.topics.length} {subUnitWord}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{sub.name}</span>
                      {sub.isCustom && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          Imported
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{sub.creditsOrWeightage}</span>
                      {sub.isCustom && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCustomSubject(sub.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.stopPropagation();
                              handleDeleteCustomSubject(sub.id);
                            }
                          }}
                          title="Remove imported syllabus"
                          className="rounded p-0.5 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* All Units / Chapters in Active Subject */}
          {activeSubject && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  All {activeSubject.topics.length} {unitNoun} in {activeSubject.code}
                </h3>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {activeSubject.topics.length} {unitNoun}
                </span>
              </div>
              <div className="mt-2.5 space-y-2">
                {activeSubject.topics.map((topic) => {
                  const isSelected = activeTopic?.id === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        onSelectTopic(topic.id);
                        setNotesViewMode("single");
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50/60 text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      <div
                        className={`text-[11px] font-semibold ${
                          isSelected ? "text-indigo-100" : "text-slate-500"
                        }`}
                      >
                        {topic.unitTitle}
                      </div>
                      <div className="mt-0.5 text-sm font-bold">{topic.title}</div>
                      <div
                        className={`mt-1 text-[11px] ${
                          isSelected ? "text-indigo-100" : "text-slate-500"
                        }`}
                      >
                        Topics: {topic.subtopics.join(" • ")}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right Full Subject Unit Roadmap + Exact-Topic Notes */}
        <section className="space-y-4 lg:col-span-8">
          {/* Complete Unit & Topic Breakdown Card */}
          {activeSubject && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ListChecks className="h-4 w-4 text-indigo-600" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {activeSubject.name}
                    </h3>
                    <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      {activeSubject.topics.length} {unitNoun}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{activeSubject.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setNotesViewMode("single")}
                      className={`rounded-md px-2.5 py-1 font-bold transition ${
                        notesViewMode === "single" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
                      }`}
                    >
                      Focused Unit Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotesViewMode("all")}
                      className={`rounded-md px-2.5 py-1 font-bold transition ${
                        notesViewMode === "all" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
                      }`}
                    >
                      All {activeSubject.topics.length} {unitNoun} Notes
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllUnitsGrid((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {showAllUnitsGrid ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" /> Collapse Index
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" /> Show All {activeSubject.topics.length} {unitNoun}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showAllUnitsGrid && (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {activeSubject.topics.map((unit) => {
                    const isSelected = activeTopic?.id === unit.id;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => {
                          onSelectTopic(unit.id);
                          setNotesViewMode("single");
                        }}
                        className={`rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-300"
                            : "border-slate-200 bg-slate-50/50 hover:bg-slate-100"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-indigo-700">
                            {unit.unitTitle}
                          </span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {unit.subtopics.length} Topics
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900">{unit.title}</div>
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                          {unit.subtopics.map((st, idx) => (
                            <li key={idx}>{st}</li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {notesViewMode === "all" ? (
            loadingAllNotes ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading complete study notes for all {activeSubject?.topics.length || ""} {unitNoun.toLowerCase()}...
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/60 px-4 py-3">
                  <div className="text-xs font-bold text-indigo-900">
                    Complete Subject Study Guide — {allSubjectNotes.length} {unitNoun} with Full Notes
                  </div>
                  <div className="inline-flex rounded-xl bg-white p-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setAnswerDepth("5mark")}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                        answerDepth === "5mark" ? "bg-indigo-600 text-white" : "text-slate-600"
                      }`}
                    >
                      5-Mark Concise
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswerDepth("10mark")}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                        answerDepth === "10mark" ? "bg-indigo-600 text-white" : "text-slate-600"
                      }`}
                    >
                      10-Mark Detailed
                    </button>
                  </div>
                </div>
                {allSubjectNotes.map((unitNote) => {
                  const matchedTopic = activeSubject?.topics.find((t) => t.id === unitNote.topicId);
                  return (
                    <NoteDetailsBody
                      key={unitNote.topicId}
                      note={unitNote}
                      subtopics={matchedTopic?.subtopics || []}
                      answerDepth={answerDepth}
                      onChangeAnswerDepth={setAnswerDepth}
                      onDownload={downloadRevisionSheet}
                      onFlagRevision={handleNeedsRevision}
                      flaggedFeedback={flaggedFeedback}
                      onJumpToGame={onJumpToGame}
                      compactActions
                    />
                  );
                })}
              </div>
            )
          ) : loadingNote || !note ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading exact notes for your selected subject and topic...
            </div>
          ) : (
            <NoteDetailsBody
              note={note}
              subtopics={activeTopic?.subtopics || []}
              answerDepth={answerDepth}
              onChangeAnswerDepth={setAnswerDepth}
              onDownload={downloadRevisionSheet}
              onFlagRevision={handleNeedsRevision}
              flaggedFeedback={flaggedFeedback}
              onJumpToGame={onJumpToGame}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function NoteDetailsBody({
  note,
  subtopics,
  answerDepth,
  onChangeAnswerDepth,
  onDownload,
  onFlagRevision,
  flaggedFeedback,
  onJumpToGame,
  compactActions = false,
}: {
  note: TopicNoteContent;
  subtopics: string[];
  answerDepth: AnswerDepth;
  onChangeAnswerDepth: (d: AnswerDepth) => void;
  onDownload: () => void;
  onFlagRevision: (scheduleRefresher?: boolean) => Promise<void>;
  flaggedFeedback: boolean;
  onJumpToGame: () => void;
  compactActions?: boolean;
}) {
  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-indigo-600">
              {note.subjectName} • {note.unitLabel}
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">{note.topicTitle}</h2>
          </div>

          {!compactActions && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onChangeAnswerDepth("5mark")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  answerDepth === "5mark" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                5-Mark Concise
              </button>
              <button
                type="button"
                onClick={() => onChangeAnswerDepth("10mark")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  answerDepth === "10mark" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                10-Mark Detailed
              </button>
            </div>
          )}
        </div>

        {subtopics.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500">Topics Covered:</span>
            {subtopics.map((st, idx) => (
              <span
                key={idx}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {st}
              </span>
            ))}
          </div>
        )}

        <p className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-sm leading-relaxed text-slate-800">
          <strong className="text-indigo-900">High-Yield Summary:</strong> {note.highYieldSummary}
        </p>

        {!compactActions && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <WhatsAppShareButton
              label="Share Notes on WhatsApp"
              kind="note"
              title={note.topicTitle}
              payload={{
                subjectName: note.subjectName,
                unitLabel: note.unitLabel,
                highYieldSummary: note.highYieldSummary,
                keyPoints: note.concise5Mark.keyPoints,
                formulaOrSyntax: note.concise5Mark.formulaOrSyntax,
              }}
              buildMessage={(url) => formatNoteForWhatsApp(note, url)}
            />

            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600" />
              Export Sheet (.md)
            </button>

            <button
              type="button"
              onClick={() => onFlagRevision(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              {flaggedFeedback ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {flaggedFeedback ? "Added to Revision + Planner!" : "Needs Revision"}
            </button>

            <button
              type="button"
              onClick={onJumpToGame}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Practice 10–15 Qs on This Subject
            </button>
          </div>
        )}
      </div>

      {/* 5-Mark or 10-Mark Exam Notes Body */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        {answerDepth === "5mark" ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileText className="h-4 w-4 text-indigo-600" />
              5-Mark Structured Exam Answer
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800">
              <span className="font-bold text-slate-900">Definition: </span>
              {note.concise5Mark.definition}
            </div>
            <ul className="space-y-2 text-sm text-slate-700">
              {note.concise5Mark.keyPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                    {i + 1}
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-mono text-xs font-semibold text-emerald-900">
              Key Formula / Syntax: {note.concise5Mark.formulaOrSyntax}
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
              <strong>Examiner Tip:</strong> {note.concise5Mark.examTip}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpenCheck className="h-4 w-4 text-indigo-600" />
              10-Mark Detailed University / Board Answer
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{note.detailed10Mark.introduction}</p>
            <div className="space-y-3">
              {note.detailed10Mark.sections.map((sec) => (
                <div key={sec.heading} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <h4 className="text-sm font-bold text-slate-900">{sec.heading}</h4>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {sec.points.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-sm text-indigo-950">
              <strong>Worked Example:</strong> {note.detailed10Mark.workedExample}
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
              <strong>Common Mistakes to Avoid:</strong>
              <ul className="mt-1 list-disc pl-4">
                {note.detailed10Mark.commonMistakes.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {note.competitiveTips && note.competitiveTips.length > 0 && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
              <Sparkles className="h-3.5 w-3.5" />
              Competitive Exam High-Yield Corner
            </div>
            {note.competitiveTips.map((tip) => (
              <div key={tip.track} className="space-y-1 text-xs text-amber-950">
                <div className="font-bold">{tip.track}</div>
                <div className="font-mono font-semibold text-indigo-900">{tip.shortcutFormula}</div>
                <div>{tip.pyqPattern}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visual Diagram */}
      <DiagramRenderer diagram={note.diagram} />

      {/* Step-by-Step Program & Trace */}
      {note.program && <ProgramExplainer note={note} />}

      {/* Targeted 2-Mark, 5-Mark & 10-Mark Exam Questions */}
      {note.examQuestions && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Exam Questions &amp; Answers — {note.topicTitle}
            </h3>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              2-Mark • 5-Mark • 10-Mark
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
              2-Mark Short Answer Questions ({note.examQuestions.twoMark.length})
            </div>
            {note.examQuestions.twoMark.map((qa, i) => (
              <details key={i} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <summary className="cursor-pointer font-bold text-slate-900">
                  Q{i + 1}. {qa.question}
                </summary>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700">{qa.answer}</p>
              </details>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wide text-indigo-700">
              5-Mark Medium Answer Questions ({note.examQuestions.fiveMark.length})
            </div>
            {note.examQuestions.fiveMark.map((qa, i) => (
              <details key={i} className="rounded-xl border border-slate-200 bg-indigo-50/40 p-3 text-xs">
                <summary className="cursor-pointer font-bold text-slate-900">
                  Q{i + 1}. {qa.question}
                </summary>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700">{qa.answer}</p>
              </details>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
              10-Mark Long Essay Questions ({note.examQuestions.tenMark.length})
            </div>
            {note.examQuestions.tenMark.map((qa, i) => (
              <details key={i} className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs">
                <summary className="cursor-pointer font-bold text-slate-900">
                  Q{i + 1}. {qa.question}
                </summary>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700">{qa.answer}</p>
              </details>
            ))}
          </div>
        </div>
      )}

      {/* YouTube Lectures & PDF / Printable Notes Resources */}
      {note.resources && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-rose-700">
              <PlayCircle className="h-4 w-4" />
              YouTube Video Lectures ({note.topicTitle})
            </div>
            <div className="space-y-2">
              {note.resources.youtubeLinks.map((yt, i) => (
                <a
                  key={i}
                  href={yt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-rose-300 hover:bg-rose-50/50"
                >
                  <div>
                    <div>{yt.title}</div>
                    {yt.channel && <div className="text-[10px] font-medium text-slate-500">{yt.channel}</div>}
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-indigo-700">
              <FileText className="h-4 w-4" />
              PDF Notes &amp; Syllabus Resources
            </div>
            <div className="space-y-2">
              {note.resources.pdfLinks.map((pdf, i) =>
                pdf.kind === "print" ? (
                  <button
                    key={i}
                    type="button"
                    onClick={() => window.print()}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-left text-xs font-semibold text-indigo-900 transition hover:bg-indigo-100"
                  >
                    <div>
                      <div>{pdf.title}</div>
                      <div className="text-[10px] font-normal text-indigo-700">{pdf.description}</div>
                    </div>
                    <Printer className="h-4 w-4 shrink-0 text-indigo-700" />
                  </button>
                ) : (
                  <a
                    key={i}
                    href={pdf.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div>
                      <div>{pdf.title}</div>
                      <div className="text-[10px] font-normal text-slate-500">{pdf.description}</div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                  </a>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
