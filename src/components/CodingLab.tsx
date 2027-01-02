"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  AlertTriangle,
  Blocks,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  MessageSquareText,
  Play,
  Plus,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  X,
  Video,
  Zap,
} from "lucide-react";
import {
  ALL_PRACTICE_PROGRAMS,
  ALLOWED_UPLOAD_EXTENSIONS,
  checkJavaClassMismatch,
  CODING_LANGUAGES,
  DEFAULT_EDITOR_SETTINGS,
  detectLanguageFromFilename,
  ensureExtension,
  getFileBadge,
  getLanguageMeta,
  getProgramFilename,
  MAX_UPLOAD_BYTES,
  type CodeRunResponse,
  type CodingEditorSettings,
  type CodingLanguageId,
  type LanguagePackId,
  type OpenEditorTab,
  type PracticeProgram,
  type SavedSnippet,
} from "@/lib/coding";
import {
  buildHtmlPreviewSrcDoc,
  formatJson,
  formatXml,
  minifyJson,
  minifyXml,
  validateAndParseJson,
  validateAndParseXml,
  type ConsoleEntry,
  type SafeTreeNode,
} from "@/lib/coding/browser-runners";
import {
  parseErrorMarkers,
  registerVidyaSnippetProviders,
  type ParsedErrorMarker,
} from "@/lib/coding/monaco-support";
import { CodingMenuBar, type TopMenuGroup } from "@/components/CodingMenuBar";
import { CommandCenter, type PaletteCommand } from "@/components/CommandCenter";
import { FilenameModal, InfoModal, type InfoModalType } from "@/components/CodingModals";
import { ExtensionsPanel } from "@/components/ExtensionsPanel";
import { ProgramFinderPanel } from "@/components/ProgramFinderPanel";
import { XmlJsonTree } from "@/components/XmlJsonTree";
import { useBackOverlay } from "@/lib/useBackOverlay";
import { AITeacherWhiteboard } from "@/components/AITeacherWhiteboard";
import { CodingProfessorChat } from "@/components/CodingProfessorChat";
import { unlockSpeechSynthesis } from "@/lib/teacher-voices";
import { useSelectedSpeechLanguage } from "@/lib/speech";
import type { LanguageCode } from "@/lib/types";
import type { CodingLessonContext } from "@/lib/ai-lesson";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[280px] w-full flex-col bg-[#1e1e1e] p-3 sm:min-h-[360px]">
      <div className="mb-2 text-[11px] font-medium text-slate-400">
        Loading code editor...
      </div>
      <textarea
        readOnly
        aria-label="Code editor loading placeholder"
        className="h-full min-h-[260px] w-full flex-1 resize-none border-0 bg-transparent font-mono text-sm text-slate-500 outline-none sm:min-h-[340px]"
        value=""
      />
    </div>
  ),
});

interface CodingLabProps {
  userId: string;
  userName?: string;
  scopeLabel?: string;
  preferredLanguage: LanguageCode;
}

interface CodeRunSnapshot {
  runId: number;
  tabId: string;
  language: CodingLanguageId;
  filename: string;
  title: string;
  code: string;
  stdin: string;
}

type LeftTab = "programs" | "lessons" | "snippets" | "extensions";
type OutputTab = "output" | "stdin" | "preview";
type MobilePane = "learn" | "editor" | "output";
type HtmlSubTab = "html" | "css" | "js";

interface MonacoEditorHandle {
  layout: () => void;
  focus: () => void;
  trigger: (source: string, handlerId: string, payload?: unknown) => void;
  getAction: (id: string) => { run: () => Promise<void> | void } | null;
  getModel: () => unknown;
  getSelection: () => unknown;
  executeEdits: (source: string, edits: { range: unknown; text: string }[]) => void;
  revealLineInCenter: (lineNumber: number) => void;
  setPosition: (pos: { lineNumber: number; column: number }) => void;
  addCommand: (keybinding: number, handler: () => void) => void;
}

interface MonacoGlobalHandle {
  KeyMod: { CtrlCmd: number; Shift: number; Alt: number };
  KeyCode: Record<string, number>;
  MarkerSeverity: { Error: number; Warning: number };
  editor: {
    setModelMarkers: (model: unknown, owner: string, markers: unknown[]) => void;
  };
}

function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .trim();
}

function createInitialTab(lang: CodingLanguageId): OpenEditorTab {
  const meta = getLanguageMeta(lang);
  return {
    id: `tab-${lang}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: meta.filename,
    language: lang,
    code: meta.starterCode,
    savedCode: meta.starterCode,
    css: lang === "html" ? meta.starterCss || "" : undefined,
    savedCss: lang === "html" ? meta.starterCss || "" : undefined,
    js: lang === "html" ? meta.starterJs || "" : undefined,
    savedJs: lang === "html" ? meta.starterJs || "" : undefined,
    stdin: meta.defaultStdin,
    dirty: false,
  };
}

function formatMsBadge(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function CodingLab({ userId, userName, scopeLabel, preferredLanguage }: CodingLabProps) {
  const safeUid = userId || "anon";
  const workspaceKey = `vidyasetu:coding:workspace:${safeUid}`;
  const snippetsKey = `vidyasetu:coding:snippets:${safeUid}`;
  const settingsKey = `vidyasetu:coding:settings:${safeUid}`;
  const runCountKey = `vidyasetu:coding:runs:${safeUid}`;
  const [teachingLanguage] = useSelectedSpeechLanguage(preferredLanguage, safeUid);

  // Multi-tab workspace state
  const [tabs, setTabs] = useState<OpenEditorTab[]>(() => [createInitialTab("c")]);
  const [activeTabId, setActiveTabId] = useState<string>("");
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [htmlTab, setHtmlTab] = useState<HtmlSubTab>("html");
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);

  // Settings & layout
  const [settings, setSettings] = useState<CodingEditorSettings>(DEFAULT_EDITOR_SETTINGS);
  const [fontSize, setFontSize] = useState<number>(14);
  const [leftOpen, setLeftOpen] = useState<boolean>(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState<boolean>(true);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [leftTab, setLeftTab] = useState<LeftTab>("programs");
  const [outputTab, setOutputTab] = useState<OutputTab>("output");
  const [mobilePane, setMobilePane] = useState<MobilePane>("editor");

  // Modals & Command Center
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandInitialQuery, setCommandInitialQuery] = useState("");
  const [fileModal, setFileModal] = useState<{ open: boolean; mode: "new" | "rename" }>({
    open: false,
    mode: "new",
  });
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  // Saved Snippets
  const [snippets, setSnippets] = useState<SavedSnippet[]>([]);

  // Execution state
  const [running, setRunning] = useState(false);
  const [elapsedTenths, setElapsedTenths] = useState(0);
  const [runResult, setRunResult] = useState<CodeRunResponse | null>(null);
  const [runSnapshot, setRunSnapshot] = useState<CodeRunSnapshot | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [previewSrcDoc, setPreviewSrcDoc] = useState<string>("");
  const [treeData, setTreeData] = useState<{ root: SafeTreeNode; stats: string } | null>(null);
  const [lastMarkers, setLastMarkers] = useState<ParsedErrorMarker[]>([]);
  const [runnerConfigNotice, setRunnerConfigNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // AI Tutor Explain Drawer
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorLang, setTutorLang] = useState<"en" | "te" | "hi">("en");
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorText, setTutorText] = useState("");
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [codingLessonOpen, setCodingLessonOpen] = useState(false);
  const [professorOpen, setProfessorOpen] = useState(true);
  const [professorMobileOpen, setProfessorMobileOpen] = useState(false);
  useBackOverlay(professorMobileOpen, () => setProfessorMobileOpen(false));
  useBackOverlay(mobileSidebarOpen, () => setMobileSidebarOpen(false));
  useBackOverlay(commandOpen, () => setCommandOpen(false));
  useBackOverlay(fileModal.open, () => setFileModal((current) => ({ ...current, open: false })));
  useBackOverlay(infoModal !== null, () => setInfoModal(null));
  useBackOverlay(tutorOpen, () => setTutorOpen(false));

  // Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<MonacoEditorHandle | null>(null);
  const monacoRef = useRef<MonacoGlobalHandle | null>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const snippetCleanupRef = useRef<(() => void) | null>(null);
  const enabledPacksRef = useRef<Record<LanguagePackId, boolean>>(settings.enabledPacks);
  const runAbortRef = useRef<AbortController | null>(null);
  const runSequenceRef = useRef(0);
  const tutorAbortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runHandlerRef = useRef<(skipCache?: boolean) => void>(() => {});
  const saveHandlerRef = useRef<() => void>(() => {});
  const closeTabHandlerRef = useRef<() => void>(() => {});

  enabledPacksRef.current = settings.enabledPacks;

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  const language = activeTab.language;
  const langMeta = useMemo(() => getLanguageMeta(language), [language]);
  const code = activeTab.code;
  const cssCode = activeTab.css || "";
  const jsCode = activeTab.js || "";
  const stdin = activeTab.stdin || "";
  const isDark = settings.theme === "vs-dark";
  const latestRun = runSnapshot?.tabId === activeTab.id ? runSnapshot : null;
  const latestRunResult = latestRun ? runResult : null;
  const codingLessonContext = useMemo<CodingLessonContext>(() => ({
    language: langMeta.label,
    filename: activeTab.filename,
    code,
    sampleInput: stdin,
    lastRunInput: latestRun?.stdin || "",
    relatedCode: language === "html"
      ? [`CSS:\n${cssCode}`, `JavaScript:\n${jsCode}`].filter((part) => part.trim()).join("\n\n")
      : "",
    runOutput: latestRunResult?.stdout || "",
    runError: latestRunResult && latestRunResult.status !== "success"
      ? [latestRunResult.status_label, latestRunResult.compile_output, latestRunResult.stderr].filter(Boolean).join("\n").slice(0, 4_000)
      : "",
    lastRunCode: latestRun?.code || "",
  }), [
    activeTab.filename,
    code,
    stdin,
    latestRun?.stdin,
    latestRun?.code,
    langMeta.label,
    language,
    cssCode,
    jsCode,
    latestRunResult,
  ]);
  const editorOptions = useMemo(
    () => ({
      fontSize,
      minimap: { enabled: settings.minimap },
      wordWrap: settings.wordWrap ? ("on" as const) : ("off" as const),
      automaticLayout: true,
      scrollBeyondLastLine: false,
      tabSize: settings.tabSize,
      bracketPairColorization: { enabled: settings.bracketColorization },
      autoClosingBrackets: settings.autoClosingBrackets ? ("always" as const) : ("never" as const),
      autoClosingQuotes: settings.autoClosingBrackets ? ("always" as const) : ("never" as const),
      padding: { top: 10, bottom: 10 },
    }),
    [
      fontSize,
      settings.minimap,
      settings.wordWrap,
      settings.tabSize,
      settings.bracketColorization,
      settings.autoClosingBrackets,
    ]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const triggerEditorLayout = useCallback(() => {
    const ed = editorRef.current;
    if (!ed) return;
    requestAnimationFrame(() => {
      ed.layout();
    });
  }, []);

  // Load user-scoped workspace, snippets, and settings
  useEffect(() => {
    try {
      const rawSettings = localStorage.getItem(settingsKey);
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings) as Partial<CodingEditorSettings>;
        setSettings({
          ...DEFAULT_EDITOR_SETTINGS,
          ...parsed,
          enabledPacks: {
            ...DEFAULT_EDITOR_SETTINGS.enabledPacks,
            ...(parsed.enabledPacks || {}),
          },
        });
      }
    } catch {
      // Keep defaults
    }

    try {
      const rawSnips = localStorage.getItem(snippetsKey);
      setSnippets(rawSnips ? (JSON.parse(rawSnips) as SavedSnippet[]) : []);
    } catch {
      setSnippets([]);
    }

    try {
      const rawWs = localStorage.getItem(workspaceKey);
      if (rawWs) {
        const parsed = JSON.parse(rawWs) as { tabs?: OpenEditorTab[]; activeTabId?: string };
        if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
          setTabs(parsed.tabs);
          const nextActive =
            parsed.tabs.find((t) => t.id === parsed.activeTabId)?.id || parsed.tabs[0].id;
          setActiveTabId(nextActive);
          setHistoryStack([nextActive]);
          setHistoryIndex(0);
          setWorkspaceLoaded(true);
          return;
        }
      }
    } catch {
      // Ignore corrupt workspace
    }

    const first = createInitialTab("c");
    setTabs([first]);
    setActiveTabId(first.id);
    setHistoryStack([first.id]);
    setHistoryIndex(0);
    setWorkspaceLoaded(true);
  }, [workspaceKey, snippetsKey, settingsKey]);

  // Persist settings
  useEffect(() => {
    if (!workspaceLoaded) return;
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // Ignore storage quota
    }
  }, [settings, settingsKey, workspaceLoaded]);

  // Auto-save workspace drafts per userId (debounced)
  useEffect(() => {
    if (!workspaceLoaded || !settings.autoSave) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          workspaceKey,
          JSON.stringify({ tabs: tabs.slice(0, 20), activeTabId: activeTab.id })
        );
      } catch {
        // Ignore storage quota
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [tabs, activeTab.id, workspaceKey, workspaceLoaded, settings.autoSave]);

  // Live elapsed timer while running (0.1s ticks)
  useEffect(() => {
    if (!running) {
      setElapsedTenths(0);
      return;
    }
    const id = setInterval(() => {
      setElapsedTenths((t) => t + 1);
    }, 100);
    return () => clearInterval(id);
  }, [running]);

  // Optional debounced HTML auto-run
  useEffect(() => {
    if (language !== "html" || !settings.autoRunHtml) return;
    const timer = setTimeout(() => {
      setPreviewSrcDoc(buildHtmlPreviewSrcDoc(code, cssCode, jsCode));
    }, 550);
    return () => clearTimeout(timer);
  }, [language, code, cssCode, jsCode, settings.autoRunHtml]);

  // Listen to sandboxed HTML iframe console messages
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const d = event.data as {
        __vidyaConsole?: boolean;
        level?: ConsoleEntry["level"];
        text?: string;
      } | null;
      if (d && d.__vidyaConsole && d.level && typeof d.text === "string") {
        setConsoleLogs((prev) => [...prev.slice(-199), { level: d.level!, text: d.text! }]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // ResizeObserver & relayout hooks
  useEffect(() => {
    const el = editorContainerRef.current;
    if (!el) return;
    const onResize = () => triggerEditorLayout();
    window.addEventListener("resize", onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(onResize);
      ro.observe(el);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [triggerEditorLayout]);

  useEffect(() => {
    triggerEditorLayout();
    const t = setTimeout(triggerEditorLayout, 60);
    return () => clearTimeout(t);
  }, [
    mobilePane,
    leftOpen,
    terminalOpen,
    zenMode,
    language,
    htmlTab,
    activeTab.id,
    runnerConfigNotice,
    triggerEditorLayout,
  ]);

  // Cleanup workers, abort controllers, and Monaco snippet providers on unmount
  useEffect(() => {
    return () => {
      runAbortRef.current?.abort();
      tutorAbortRef.current?.abort();
      snippetCleanupRef.current?.();
      snippetCleanupRef.current = null;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Apply or clear inline Monaco error squiggles
  const applyMonacoMarkers = useCallback(
    (markers: ParsedErrorMarker[]) => {
      const monaco = monacoRef.current;
      const model = editorRef.current?.getModel();
      if (!monaco || !model) return;
      if (!settings.inlineDiagnostics || markers.length === 0) {
        monaco.editor.setModelMarkers(model, "vidyasetu", []);
        return;
      }
      monaco.editor.setModelMarkers(
        model,
        "vidyasetu",
        markers.map((m) => ({
          startLineNumber: m.line,
          startColumn: m.column,
          endLineNumber: m.line,
          endColumn: m.column + 8,
          message: m.message,
          severity: monaco.MarkerSeverity.Error,
        }))
      );
    },
    [settings.inlineDiagnostics]
  );

  useEffect(() => {
    applyMonacoMarkers(lastMarkers);
  }, [lastMarkers, applyMonacoMarkers, activeTab.id]);

  // Helper to update the active tab
  const patchActiveTab = useCallback(
    (patch: Partial<OpenEditorTab>) => {
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTab.id) return t;
          const next = { ...t, ...patch };
          next.dirty =
            next.code !== next.savedCode ||
            (next.css ?? "") !== (next.savedCss ?? "") ||
            (next.js ?? "") !== (next.savedJs ?? "");
          return next;
        })
      );
    },
    [activeTab.id]
  );

  // Tab navigation with back/forward history
  const activateTab = useCallback(
    (tabId: string, pushHistory = true) => {
      setActiveTabId(tabId);
      setRunResult(null);
      setConsoleLogs([]);
      setTreeData(null);
      setLastMarkers([]);
      if (pushHistory) {
        setHistoryStack((prev) => {
          const sliced = prev.slice(0, historyIndex + 1);
          if (sliced[sliced.length - 1] === tabId) return sliced;
          const next = [...sliced, tabId].slice(-30);
          setHistoryIndex(next.length - 1);
          return next;
        });
      }
      const target = tabs.find((t) => t.id === tabId);
      if (target) {
        if (target.language === "html" || target.language === "xml" || target.language === "json") {
          setOutputTab("preview");
        } else {
          setOutputTab("output");
        }
      }
    },
    [historyIndex, tabs]
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < historyStack.length - 1;

  const handleGoBack = useCallback(() => {
    if (!canGoBack) return;
    let idx = historyIndex - 1;
    while (idx >= 0 && !tabs.some((t) => t.id === historyStack[idx])) idx--;
    if (idx >= 0) {
      setHistoryIndex(idx);
      activateTab(historyStack[idx], false);
    }
  }, [canGoBack, historyIndex, historyStack, tabs, activateTab]);

  const handleGoForward = useCallback(() => {
    if (!canGoForward) return;
    let idx = historyIndex + 1;
    while (idx < historyStack.length && !tabs.some((t) => t.id === historyStack[idx])) idx++;
    if (idx < historyStack.length) {
      setHistoryIndex(idx);
      activateTab(historyStack[idx], false);
    }
  }, [canGoForward, historyIndex, historyStack, tabs, activateTab]);

  const openOrFocusTab = useCallback(
    (tab: OpenEditorTab) => {
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(tab.id);
      setHistoryStack((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const next = [...sliced, tab.id].slice(-30);
        setHistoryIndex(next.length - 1);
        return next;
      });
      setRunResult(null);
      setConsoleLogs([]);
      setTreeData(null);
      setLastMarkers([]);
      if (tab.language === "html") {
        setHtmlTab("html");
        setOutputTab("preview");
      } else if (tab.language === "xml" || tab.language === "json") {
        setOutputTab("preview");
      } else {
        setOutputTab("output");
      }
      setMobilePane("editor");
    },
    [historyIndex]
  );

  const handleSwitchLanguage = useCallback(
    (nextLang: CodingLanguageId) => {
      const existing = tabs.find((t) => t.language === nextLang);
      if (existing) {
        activateTab(existing.id);
        return;
      }
      openOrFocusTab(createInitialTab(nextLang));
    },
    [tabs, activateTab, openOrFocusTab]
  );

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const reset = createInitialTab(prev[0].language);
          setActiveTabId(reset.id);
          return [reset];
        }
        const idx = prev.findIndex((t) => t.id === tabId);
        const next = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTab.id) {
          const fallback = next[Math.min(idx, next.length - 1)];
          setActiveTabId(fallback.id);
        }
        return next;
      });
      setRunResult(null);
      setLastMarkers([]);
    },
    [activeTab.id]
  );

  const handleCloseOtherTabs = useCallback(() => {
    setTabs([activeTab]);
    setHistoryStack([activeTab.id]);
    setHistoryIndex(0);
    showToast("Closed other tabs.");
  }, [activeTab, showToast]);

  const handleCloseAllTabs = useCallback(() => {
    const fresh = createInitialTab(language);
    setTabs([fresh]);
    setActiveTabId(fresh.id);
    setHistoryStack([fresh.id]);
    setHistoryIndex(0);
    showToast("Closed all tabs.");
  }, [language, showToast]);

  const handleStop = useCallback(() => {
    if (runAbortRef.current) {
      runAbortRef.current.abort();
      runAbortRef.current = null;
    }
    setRunning(false);
  }, []);

  const handleFormatDocument = useCallback(() => {
    if (language === "json") {
      const res = formatJson(code, settings.tabSize);
      if (res.ok) {
        patchActiveTab({ code: res.output });
        showToast("Formatted JSON.");
      } else {
        showToast(res.error || "Invalid JSON.");
      }
      return;
    }
    if (language === "xml") {
      const res = formatXml(code, settings.tabSize);
      if (res.ok) {
        patchActiveTab({ code: res.output });
        showToast("Formatted XML.");
      } else {
        showToast(res.error || "Invalid XML.");
      }
      return;
    }
    const action = editorRef.current?.getAction("editor.action.formatDocument");
    if (action) {
      void action.run();
      showToast("Format triggered.");
    } else {
      showToast("Auto-formatting is built-in for JS/TS/HTML/CSS/JSON/XML.");
    }
  }, [language, code, settings.tabSize, patchActiveTab, showToast]);

  const handleSave = useCallback(() => {
    let nextCode = code;
    if (settings.formatOnSave) {
      if (language === "json") {
        const res = formatJson(code, settings.tabSize);
        if (res.ok) nextCode = res.output;
      } else if (language === "xml") {
        const res = formatXml(code, settings.tabSize);
        if (res.ok) nextCode = res.output;
      }
    }

    const updatedTab: OpenEditorTab = {
      ...activeTab,
      code: nextCode,
      savedCode: nextCode,
      savedCss: activeTab.css,
      savedJs: activeTab.js,
      dirty: false,
    };
    const nextTabs = tabs.map((t) => (t.id === activeTab.id ? updatedTab : t));
    setTabs(nextTabs);

    try {
      localStorage.setItem(
        workspaceKey,
        JSON.stringify({ tabs: nextTabs.slice(0, 20), activeTabId: activeTab.id })
      );
    } catch {
      // Ignore quota
    }

    // Also update/add inside saved snippets for easy reopening
    const snippetItem: SavedSnippet = {
      id: `snip-${activeTab.filename}-${language}`,
      language,
      title: activeTab.filename,
      filename: activeTab.filename,
      code: nextCode,
      css: language === "html" ? cssCode : undefined,
      js: language === "html" ? jsCode : undefined,
      stdin,
      savedAt: new Date().toISOString(),
    };
    const nextSnips = [
      snippetItem,
      ...snippets.filter((s) => !(s.filename === activeTab.filename && s.language === language)),
    ].slice(0, 80);
    setSnippets(nextSnips);
    try {
      localStorage.setItem(snippetsKey, JSON.stringify(nextSnips));
    } catch {
      // Ignore quota
    }

    showToast(`Saved ${activeTab.filename}`);
  }, [
    activeTab,
    code,
    cssCode,
    jsCode,
    language,
    settings.formatOnSave,
    settings.tabSize,
    snippets,
    snippetsKey,
    stdin,
    tabs,
    workspaceKey,
    showToast,
  ]);

  const handleDuplicateTab = useCallback(() => {
    const base = activeTab.filename.replace(/\.[^.]+$/, "");
    const dupName = ensureExtension(`${base}_copy`, language);
    openOrFocusTab({
      ...activeTab,
      id: `tab-${language}-${Date.now()}`,
      filename: dupName,
      savedCode: activeTab.code,
      savedCss: activeTab.css,
      savedJs: activeTab.js,
      dirty: false,
    });
    showToast(`Duplicated as ${dupName}`);
  }, [activeTab, language, openOrFocusTab, showToast]);

  const handleDownload = useCallback(() => {
    const content = language === "html" ? buildHtmlPreviewSrcDoc(code, cssCode, jsCode) : code;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeTab.filename || langMeta.filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${activeTab.filename}`);
  }, [activeTab.filename, code, cssCode, jsCode, langMeta.filename, language, showToast]);

  const handleExportWorkspace = useCallback(() => {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), tabs, snippets },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vidyasetu-coding-workspace.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported workspace (.json)");
  }, [tabs, snippets, showToast]);

  const handleFileUpload = useCallback(
    async (file: File | null) => {
      if (!file) return;
      if (file.size > MAX_UPLOAD_BYTES) {
        showToast("File too large (max 256 KB allowed).");
        return;
      }
      const extMatch = file.name.lastIndexOf(".");
      const ext = extMatch >= 0 ? file.name.slice(extMatch).toLowerCase() : "";
      if (!ext || !ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
        showToast(`Unsupported extension "${ext || "none"}". Allowed: .c, .cpp, .py, .java, .js, .html, .xml, .json, .sql, .ts, etc.`);
        return;
      }
      const text = await file.text();
      const detected = detectLanguageFromFilename(file.name) || language;
      openOrFocusTab({
        id: `tab-upload-${Date.now()}`,
        filename: ensureExtension(file.name, detected),
        language: detected,
        code: text,
        savedCode: text,
        stdin: "",
        dirty: false,
      });
      showToast(`Opened ${file.name}`);
    },
    [language, openOrFocusTab, showToast]
  );

  const handleRun = useCallback(
    async (skipCache = false) => {
      const runId = ++runSequenceRef.current;
      handleStop();
      try {
        const previousCount = Number(localStorage.getItem(runCountKey) || "0");
        const nextCount =
          Number.isSafeInteger(previousCount) && previousCount >= 0 ? previousCount + 1 : 1;
        localStorage.setItem(runCountKey, String(nextCount));
      } catch (error) {
        console.error("Could not update Coding Lab run activity.", error);
        showToast("Run started, but activity could not be saved.");
      }
      const programTitle =
        ALL_PRACTICE_PROGRAMS.find((program) => program.id === activeTab.programId)?.title ||
        activeTab.filename;
      setRunSnapshot({
        runId,
        tabId: activeTab.id,
        language,
        filename: activeTab.filename,
        title: programTitle,
        code,
        stdin,
      });
      setRunResult(null);
      setRunnerConfigNotice(null);
      setConsoleLogs([]);
      setTreeData(null);
      setLastMarkers([]);
      setTerminalOpen(true);

      const t0 = performance.now();

      if (language === "html") {
        setRunning(true);
        const src = buildHtmlPreviewSrcDoc(code, cssCode, jsCode);
        setPreviewSrcDoc(src);
        setOutputTab("preview");
        setMobilePane("output");
        const ms = Math.max(1, Math.round(performance.now() - t0));
        setRunResult({
          status: "success",
          stdout: "Live preview rendered inside isolated sandbox (no cookie/storage access).",
          stderr: "",
          compile_output: "",
          exit_code: 0,
          execution_time_ms: ms,
          total_ms: ms,
          memory_kb: null,
          status_label: "Preview Live",
          runner: "browser-iframe",
          cache_hit: false,
        });
        setRunning(false);
        return;
      }

      if (language === "xml") {
        const res = validateAndParseXml(code);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        if (res.valid && res.tree) {
          const stats = `Valid XML • ${res.tagCount} tags • ${res.attributeCount} attributes`;
          setTreeData({ root: res.tree, stats });
          setOutputTab("preview");
          setRunResult({
            status: "success",
            stdout: stats,
            stderr: "",
            compile_output: "",
            exit_code: 0,
            execution_time_ms: ms,
            total_ms: ms,
            memory_kb: null,
            status_label: "Valid XML",
            runner: "browser-domparser",
            cache_hit: false,
          });
        } else {
          const markers = parseErrorMarkers("xml", res.error || "", "");
          setLastMarkers(markers);
          setOutputTab("output");
          setRunResult({
            status: "compile_error",
            stdout: "",
            stderr: res.error || "Invalid XML syntax.",
            compile_output: res.error || "",
            exit_code: 1,
            execution_time_ms: ms,
            total_ms: ms,
            memory_kb: null,
            status_label: "Invalid XML",
            runner: "browser-domparser",
            cache_hit: false,
          });
        }
        setMobilePane("output");
        return;
      }

      if (language === "json") {
        const res = validateAndParseJson(code);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        if (res.valid && res.tree) {
          const stats = `Valid JSON • ${res.keyCount} keys • depth ${res.depth}`;
          setTreeData({ root: res.tree, stats });
          setOutputTab("preview");
          setRunResult({
            status: "success",
            stdout: stats,
            stderr: "",
            compile_output: "",
            exit_code: 0,
            execution_time_ms: ms,
            total_ms: ms,
            memory_kb: null,
            status_label: "Valid JSON",
            runner: "browser-native",
            cache_hit: false,
          });
        } else {
          const markers = parseErrorMarkers("json", res.error || "", "");
          setLastMarkers(markers);
          setOutputTab("output");
          setRunResult({
            status: "compile_error",
            stdout: "",
            stderr: res.error || "Invalid JSON syntax.",
            compile_output: res.error || "",
            exit_code: 1,
            execution_time_ms: ms,
            total_ms: ms,
            memory_kb: null,
            status_label: "Invalid JSON",
            runner: "browser-native",
            cache_hit: false,
          });
        }
        setMobilePane("output");
        return;
      }

      // Sandboxed server languages via POST /api/code/run
      setRunning(true);
      setOutputTab("output");
      setMobilePane("output");
      const controller = new AbortController();
      runAbortRef.current = controller;

      try {
        const res = await fetch("/api/code/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            code,
            stdin,
            skipCache,
          }),
          signal: controller.signal,
        });

        const data = (await res.json()) as CodeRunResponse & { code?: string; message?: string };
        if (runSequenceRef.current !== runId) return;
        if (!res.ok) {
          if (res.status === 503 && data.code === "RUNNER_NOT_CONFIGURED") {
            setRunnerConfigNotice(data.message || "Server code runner is not configured yet.");
          }
          setRunResult({
            status: "runtime_error",
            stdout: "",
            stderr: data.message || `Server returned HTTP ${res.status}.`,
            compile_output: "",
            exit_code: 1,
            execution_time_ms: null,
            total_ms: Math.round(performance.now() - t0),
            memory_kb: null,
            status_label: res.status === 503 ? "Runner Not Set Up" : `HTTP ${res.status}`,
          });
        } else {
          setRunResult(data);
          setLastMarkers(parseErrorMarkers(language, data.compile_output, data.stderr));
        }
      } catch (err) {
        if (runSequenceRef.current !== runId) return;
        if (err instanceof Error && err.name === "AbortError") {
          setRunResult({
            status: "timeout",
            stdout: "",
            stderr: "Execution cancelled.",
            compile_output: "",
            exit_code: 130,
            execution_time_ms: null,
            total_ms: Math.round(performance.now() - t0),
            memory_kb: null,
            status_label: "Stopped",
          });
        } else {
          setRunResult({
            status: "runtime_error",
            stdout: "",
            stderr: "Network error while contacting /api/code/run.",
            compile_output: "",
            exit_code: 1,
            execution_time_ms: null,
            total_ms: Math.round(performance.now() - t0),
            memory_kb: null,
            status_label: "Network Error",
          });
        }
      } finally {
        if (runSequenceRef.current === runId && runAbortRef.current === controller) {
          runAbortRef.current = null;
        }
        if (runSequenceRef.current === runId) setRunning(false);
      }
    },
    [activeTab.filename, activeTab.id, activeTab.programId, code, cssCode, handleStop, jsCode, language, runCountKey, showToast, stdin]
  );

  runHandlerRef.current = handleRun;
  saveHandlerRef.current = handleSave;
  closeTabHandlerRef.current = () => handleCloseTab(activeTab.id);

  const handleLoadProgram = useCallback(
    (p: PracticeProgram) => {
      setMobileSidebarOpen(false);
      const fname = getProgramFilename(p);
      const existing = tabs.find((t) => t.programId === p.id);
      if (existing) {
        activateTab(existing.id);
        setMobilePane("editor");
        return;
      }
      openOrFocusTab({
        id: `tab-prog-${p.id}-${Date.now()}`,
        filename: fname,
        language: p.language,
        code: p.code,
        savedCode: p.code,
        css: p.language === "html" ? p.css || "" : undefined,
        savedCss: p.language === "html" ? p.css || "" : undefined,
        js: p.language === "html" ? p.js || "" : undefined,
        savedJs: p.language === "html" ? p.js || "" : undefined,
        stdin: p.sampleStdin || "",
        programId: p.id,
        expectedOutput: p.expectedOutput,
        dirty: false,
      });
    },
    [tabs, activateTab, openOrFocusTab]
  );
  const handleLoadProgramRef = useRef(handleLoadProgram);
  handleLoadProgramRef.current = handleLoadProgram;
  const handleOpenProgramFromSidebar = useCallback(
    (program: PracticeProgram) => handleLoadProgramRef.current(program),
    []
  );

  const handleOpenGeneratedProgram = useCallback(
    (payload: {
      filename: string;
      language: CodingLanguageId;
      code: string;
      stdin: string;
      expectedOutput: string;
    }) => {
      openOrFocusTab({
        id: `tab-ai-${Date.now()}`,
        filename: ensureExtension(payload.filename, payload.language),
        language: payload.language,
        code: payload.code,
        savedCode: payload.code,
        stdin: payload.stdin,
        expectedOutput: payload.expectedOutput || undefined,
        dirty: false,
      });
      setMobileSidebarOpen(false);
      showToast(`Opened ${payload.filename}`);
    },
    [openOrFocusTab, showToast]
  );

  const handleLoadSampleStdin = useCallback(
    (sample: string) => {
      patchActiveTab({ stdin: sample });
      setTerminalOpen(true);
      setOutputTab("stdin");
      setMobilePane("output");
      setMobileSidebarOpen(false);
      showToast("Loaded sample input.");
    },
    [patchActiveTab, showToast]
  );

  const handleExplainWithTutor = useCallback(async () => {
    tutorAbortRef.current?.abort();
    setTutorOpen(true);
    setTutorLoading(true);
    setTutorText("");
    setTutorError(null);

    const errText = [runResult?.compile_output, runResult?.stderr].filter(Boolean).join("\n").trim();
    const prompt = errText
      ? `Please explain why this ${langMeta.label} file (${activeTab.filename}) failed and show how to fix it step by step.\n\nError:\n${errText.slice(0, 1200)}\n\nCode:\n\`\`\`${langMeta.monacoId}\n${code.slice(0, 2500)}\n\`\`\`${stdin ? `\n\nstdin:\n${stdin.slice(0, 400)}` : ""}`
      : `Briefly review this ${langMeta.label} file (${activeTab.filename}), explain how it works line by line, and suggest 1 improvement.\n\nCode:\n\`\`\`${langMeta.monacoId}\n${code.slice(0, 2500)}\n\`\`\``;

    const controller = new AbortController();
    tutorAbortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt,
          preferredLang: tutorLang,
          history: [],
          scope: { subject: `Coding Lab - ${langMeta.label}` },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        setTutorError(
          res.status === 401
            ? "Please log in from the VidyaSetu Home page to use the AI Tutor."
            : res.status === 503
            ? errJson.error || "AI Tutor is not configured yet (add GEMINI_API_KEY or GROQ_API_KEY to .env.local)."
            : errJson.error || errJson.message || `AI Tutor returned HTTP ${res.status}.`
        );
        return;
      }

      if (!res.body) {
        setTutorError("Streaming response unavailable.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          try {
            const evt = JSON.parse(payload) as { type: string; text?: string; message?: string };
            if (evt.type === "delta" && evt.text) {
              setTutorText((prev) => prev + evt.text);
            } else if (evt.type === "error" && evt.message) {
              setTutorError(evt.message);
            }
          } catch {
            // Skip malformed SSE event
          }
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setTutorError("Could not reach AI Tutor. Check your connection and try again.");
      }
    } finally {
      if (tutorAbortRef.current === controller) {
        tutorAbortRef.current = null;
      }
      setTutorLoading(false);
    }
  }, [activeTab.filename, code, langMeta.label, langMeta.monacoId, runResult, stdin, tutorLang]);

  const runMonacoAction = useCallback(
    (actionId: string, fallbackTrigger?: string) => {
      const ed = editorRef.current;
      if (!ed) return;
      ed.focus();
      const action = ed.getAction(actionId);
      if (action) {
        void action.run();
      } else if (fallbackTrigger) {
        ed.trigger("menu", fallbackTrigger, null);
      }
    },
    []
  );

  const handleClipboardOp = useCallback(
    async (op: "cut" | "copy" | "paste") => {
      const ed = editorRef.current;
      if (!ed) return;
      ed.focus();
      if (op === "paste") {
        try {
          const txt = await navigator.clipboard.readText();
          const sel = ed.getSelection();
          if (sel) ed.executeEdits("menu-paste", [{ range: sel, text: txt }]);
        } catch {
          showToast("Clipboard paste blocked by browser. Press Ctrl+V inside the editor.");
        }
        return;
      }
      try {
        ed.trigger("menu", op === "copy" ? "editor.action.clipboardCopyAction" : "editor.action.clipboardCutAction", null);
      } catch {
        showToast(`Use Ctrl+${op === "copy" ? "C" : "X"} inside the editor.`);
      }
    },
    [showToast]
  );

  const jumpToLastError = useCallback(() => {
    if (lastMarkers.length === 0) {
      showToast("No parsed error line from the last run.");
      return;
    }
    const target = lastMarkers[0];
    editorRef.current?.focus();
    editorRef.current?.setPosition({ lineNumber: target.line, column: target.column });
    editorRef.current?.revealLineInCenter(target.line);
    setMobilePane("editor");
  }, [lastMarkers, showToast]);

  const handleCycleLayout = useCallback(() => {
    if (leftOpen && terminalOpen) {
      setTerminalOpen(false);
    } else if (leftOpen && !terminalOpen) {
      setLeftOpen(false);
      setTerminalOpen(true);
    } else if (!leftOpen && terminalOpen) {
      setTerminalOpen(false);
    } else {
      setLeftOpen(true);
      setTerminalOpen(true);
    }
    setZenMode(false);
  }, [leftOpen, terminalOpen]);

  // Safe global keyboard shortcuts (never hijack Ctrl+N, Ctrl+T, Ctrl+W, Ctrl+Shift+T)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (e.altKey && !e.ctrlKey && !e.metaKey && key === "n") {
        e.preventDefault();
        setFileModal({ open: true, mode: "new" });
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && key === "w") {
        e.preventDefault();
        closeTabHandlerRef.current();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === "s") {
        e.preventDefault();
        saveHandlerRef.current();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === "p") {
        e.preventDefault();
        setCommandInitialQuery("");
        setCommandOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === "p") {
        e.preventDefault();
        setCommandInitialQuery(">");
        setCommandOpen(true);
      } else if (e.key === "F1") {
        e.preventDefault();
        setCommandInitialQuery(">");
        setCommandOpen(true);
      } else if (e.key === "F5") {
        e.preventDefault();
        runHandlerRef.current(false);
      } else if ((e.ctrlKey || e.metaKey) && key === "enter") {
        e.preventDefault();
        runHandlerRef.current(false);
      } else if (e.shiftKey && e.altKey && key === "f") {
        e.preventDefault();
        handleFormatDocument();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFormatDocument]);

  const javaWarning = useMemo(
    () => checkJavaClassMismatch(activeTab.filename, activeTab.code),
    [activeTab.filename, activeTab.code]
  );

  const expectedCheck = useMemo(() => {
    if (!activeTab.expectedOutput || !runResult || runResult.status !== "success") return null;
    if (language === "html" || language === "xml" || language === "json") return null;
    const actual = normalizeOutput(runResult.stdout);
    const expected = normalizeOutput(activeTab.expectedOutput);
    return { matched: actual === expected, actual, expected };
  }, [activeTab.expectedOutput, runResult, language]);

  const langSnippets = useMemo(
    () => snippets.filter((s) => s.language === language),
    [snippets, language]
  );

  // Menus configuration
  const menus = useMemo<TopMenuGroup[]>(
    () => [
      {
        id: "file",
        label: "File",
        items: [
          { id: "new", label: "New File...", shortcut: "Alt+N", onSelect: () => setFileModal({ open: true, mode: "new" }) },
          { id: "open", label: "Open File from Computer...", onSelect: () => fileInputRef.current?.click() },
          { id: "sep1", separator: true },
          { id: "save", label: "Save", shortcut: "Ctrl+S", onSelect: handleSave },
          { id: "rename", label: "Save As / Rename...", onSelect: () => setFileModal({ open: true, mode: "rename" }) },
          { id: "dup", label: "Duplicate File", onSelect: handleDuplicateTab },
          { id: "dl", label: "Download Current File", onSelect: handleDownload },
          { id: "export", label: "Export Workspace (.json)", onSelect: handleExportWorkspace },
          {
            id: "revert",
            label: "Revert to Starter Template",
            onSelect: () => {
              patchActiveTab({
                code: langMeta.starterCode,
                css: language === "html" ? langMeta.starterCss || "" : undefined,
                js: language === "html" ? langMeta.starterJs || "" : undefined,
              });
              showToast(`Reverted ${activeTab.filename}`);
            },
          },
          { id: "sep2", separator: true },
          {
            id: "autosave",
            label: "Auto Save",
            checked: settings.autoSave,
            onSelect: () => setSettings((s) => ({ ...s, autoSave: !s.autoSave })),
          },
          { id: "sep3", separator: true },
          { id: "close", label: "Close Active Tab", shortcut: "Alt+W", onSelect: () => handleCloseTab(activeTab.id) },
          { id: "close-others", label: "Close Other Tabs", onSelect: handleCloseOtherTabs },
          { id: "close-all", label: "Close All Tabs", onSelect: handleCloseAllTabs },
        ],
      },
      {
        id: "edit",
        label: "Edit",
        items: [
          { id: "undo", label: "Undo", shortcut: "Ctrl+Z", onSelect: () => runMonacoAction("undo", "undo") },
          { id: "redo", label: "Redo", shortcut: "Ctrl+Y", onSelect: () => runMonacoAction("redo", "redo") },
          { id: "sep-e1", separator: true },
          { id: "cut", label: "Cut", shortcut: "Ctrl+X", onSelect: () => void handleClipboardOp("cut") },
          { id: "copy", label: "Copy", shortcut: "Ctrl+C", onSelect: () => void handleClipboardOp("copy") },
          { id: "paste", label: "Paste", shortcut: "Ctrl+V", onSelect: () => void handleClipboardOp("paste") },
          { id: "sep-e2", separator: true },
          { id: "find", label: "Find", shortcut: "Ctrl+F", onSelect: () => runMonacoAction("actions.find") },
          { id: "replace", label: "Replace", shortcut: "Ctrl+H", onSelect: () => runMonacoAction("editor.action.startFindReplaceAction") },
          { id: "sep-e3", separator: true },
          { id: "line-comment", label: "Toggle Line Comment", shortcut: "Ctrl+/", onSelect: () => runMonacoAction("editor.action.commentLine") },
          { id: "block-comment", label: "Toggle Block Comment", shortcut: "Shift+Alt+A", onSelect: () => runMonacoAction("editor.action.blockComment") },
          { id: "format", label: "Format Document", shortcut: "Shift+Alt+F", onSelect: handleFormatDocument },
        ],
      },
      {
        id: "selection",
        label: "Selection",
        items: [
          { id: "sel-all", label: "Select All", shortcut: "Ctrl+A", onSelect: () => runMonacoAction("editor.action.selectAll") },
          { id: "copy-up", label: "Copy Line Up", onSelect: () => runMonacoAction("editor.action.copyLinesUpAction") },
          { id: "copy-down", label: "Copy Line Down", onSelect: () => runMonacoAction("editor.action.copyLinesDownAction") },
          { id: "move-up", label: "Move Line Up", onSelect: () => runMonacoAction("editor.action.moveLinesUpAction") },
          { id: "move-down", label: "Move Line Down", onSelect: () => runMonacoAction("editor.action.moveLinesDownAction") },
          { id: "sep-s1", separator: true },
          { id: "expand", label: "Expand Selection", onSelect: () => runMonacoAction("editor.action.smartSelect.expand") },
          { id: "shrink", label: "Shrink Selection", onSelect: () => runMonacoAction("editor.action.smartSelect.shrink") },
          { id: "sep-s2", separator: true },
          { id: "cur-above", label: "Add Cursor Above", onSelect: () => runMonacoAction("editor.action.insertCursorAbove") },
          { id: "cur-below", label: "Add Cursor Below", onSelect: () => runMonacoAction("editor.action.insertCursorBelow") },
          { id: "next-occ", label: "Select Next Occurrence", shortcut: "Ctrl+D", onSelect: () => runMonacoAction("editor.action.addSelectionToNextFindMatch") },
        ],
      },
      {
        id: "view",
        label: "View",
        items: [
          { id: "palette", label: "Command Palette...", shortcut: "F1", onSelect: () => { setCommandInitialQuery(">"); setCommandOpen(true); } },
          { id: "sep-v1", separator: true },
          { id: "sidebar", label: "Toggle Programs & Explorer", checked: leftOpen, onSelect: () => { setLeftOpen((o) => !o); setZenMode(false); } },
          {
            id: "ext",
            label: "Toggle Extensions Panel",
            checked: leftOpen && leftTab === "extensions",
            onSelect: () => {
              setLeftOpen(true);
              setLeftTab("extensions");
              setMobilePane("learn");
              setMobileSidebarOpen(true);
              setZenMode(false);
            },
          },
          { id: "term", label: "Toggle Output / Terminal", checked: terminalOpen, onSelect: () => { setTerminalOpen((o) => !o); setZenMode(false); } },
          { id: "sep-v2", separator: true },
          { id: "minimap", label: "Toggle Minimap", checked: settings.minimap, onSelect: () => setSettings((s) => ({ ...s, minimap: !s.minimap })) },
          { id: "wrap", label: "Toggle Word Wrap", checked: settings.wordWrap, onSelect: () => setSettings((s) => ({ ...s, wordWrap: !s.wordWrap })) },
          { id: "theme", label: isDark ? "Switch to Light Theme" : "Switch to Dark Theme", onSelect: () => setSettings((s) => ({ ...s, theme: s.theme === "vs-dark" ? "light" : "vs-dark" })) },
          { id: "sep-v3", separator: true },
          { id: "zin", label: "Zoom In", onSelect: () => setFontSize((f) => Math.min(24, f + 1)) },
          { id: "zout", label: "Zoom Out", onSelect: () => setFontSize((f) => Math.max(11, f - 1)) },
          { id: "zreset", label: "Reset Font Size", onSelect: () => setFontSize(14) },
          {
            id: "zen",
            label: "Zen Mode (Focus Editor)",
            checked: zenMode,
            onSelect: () => {
              const next = !zenMode;
              setZenMode(next);
              setLeftOpen(!next);
              setTerminalOpen(!next);
            },
          },
        ],
      },
      {
        id: "go",
        label: "Go",
        items: [
          { id: "goto-file", label: "Go to File / Program...", shortcut: "Ctrl+P", onSelect: () => { setCommandInitialQuery(""); setCommandOpen(true); } },
          { id: "goto-line", label: "Go to Line / Column...", shortcut: "Ctrl+G", onSelect: () => runMonacoAction("editor.action.gotoLine") },
          { id: "sep-g1", separator: true },
          { id: "back", label: "Back", disabled: !canGoBack, onSelect: handleGoBack },
          { id: "forward", label: "Forward", disabled: !canGoForward, onSelect: handleGoForward },
          { id: "goto-err", label: "Go to Last Error Line", disabled: lastMarkers.length === 0, onSelect: jumpToLastError },
        ],
      },
      {
        id: "run",
        label: "Run",
        items: [
          { id: "run-normal", label: "Run Code", shortcut: "Ctrl+Enter", onSelect: () => void handleRun(false) },
          { id: "run-fresh", label: "Run Fresh (Skip Cache)", onSelect: () => void handleRun(true) },
          { id: "stop", label: "Stop Execution", disabled: !running, onSelect: handleStop },
          { id: "sep-r1", separator: true },
          {
            id: "load-stdin",
            label: "Load Sample Input (stdin)",
            onSelect: () => {
              const prog = ALL_PRACTICE_PROGRAMS.find((p) => p.id === activeTab.programId);
              if (prog?.sampleStdin) {
                patchActiveTab({ stdin: prog.sampleStdin });
                setTerminalOpen(true);
                setOutputTab("stdin");
                showToast("Loaded sample stdin.");
              } else {
                setTerminalOpen(true);
                setOutputTab("stdin");
                showToast("Enter stdin values in the Input tab.");
              }
            },
          },
          {
            id: "check-exp",
            label: "Check Expected Output",
            disabled: !activeTab.expectedOutput,
            onSelect: () => {
              if (!runResult) {
                void handleRun(false);
              } else if (expectedCheck) {
                showToast(expectedCheck.matched ? "Output matches expected!" : "Output differs — check Output tab.");
                setTerminalOpen(true);
                setOutputTab("output");
              }
            },
          },
          { id: "explain", label: "Explain Error with AI Tutor", onSelect: () => void handleExplainWithTutor() },
        ],
      },
      {
        id: "terminal",
        label: "Terminal",
        items: [
          { id: "term-out", label: "Focus Output Console", onSelect: () => { setTerminalOpen(true); setOutputTab("output"); setMobilePane("output"); } },
          { id: "term-in", label: "Focus Input (stdin)", onSelect: () => { setTerminalOpen(true); setOutputTab("stdin"); setMobilePane("output"); } },
          {
            id: "term-prev",
            label: "Focus Live Preview / Tree View",
            disabled: language !== "html" && language !== "xml" && language !== "json",
            onSelect: () => { setTerminalOpen(true); setOutputTab("preview"); setMobilePane("output"); },
          },
          { id: "sep-t1", separator: true },
          { id: "term-clear", label: "Clear Terminal Output", onSelect: () => { setRunResult(null); setConsoleLogs([]); } },
          {
            id: "term-copy",
            label: "Copy Terminal Output",
            onSelect: () => {
              const text = [runResult?.stdout, runResult?.compile_output, runResult?.stderr].filter(Boolean).join("\n");
              navigator.clipboard?.writeText(text);
              showToast("Terminal output copied.");
            },
          },
          {
            id: "term-wrap",
            label: "Toggle Console Word Wrap",
            checked: settings.consoleWordWrap,
            onSelect: () => setSettings((s) => ({ ...s, consoleWordWrap: !s.consoleWordWrap })),
          },
        ],
      },
      {
        id: "help",
        label: "Help",
        items: [
          { id: "qs", label: "Quick Start Guide", onSelect: () => setInfoModal("quickstart") },
          { id: "kb", label: "Keyboard Shortcuts", onSelect: () => setInfoModal("shortcuts") },
          { id: "status", label: "Language Support & Runner Status", onSelect: () => setInfoModal("status") },
          { id: "sep-h1", separator: true },
          { id: "ask-ai", label: "Ask AI Tutor", onSelect: () => void handleExplainWithTutor() },
        ],
      },
    ],
    [
      activeTab,
      canGoBack,
      canGoForward,
      expectedCheck,
      handleClipboardOp,
      handleCloseAllTabs,
      handleCloseOtherTabs,
      handleCloseTab,
      handleDownload,
      handleDuplicateTab,
      handleExplainWithTutor,
      handleExportWorkspace,
      handleFormatDocument,
      handleGoBack,
      handleGoForward,
      handleRun,
      handleSave,
      handleStop,
      isDark,
      jumpToLastError,
      langMeta,
      language,
      lastMarkers.length,
      leftOpen,
      leftTab,
      patchActiveTab,
      runMonacoAction,
      runResult,
      running,
      settings,
      showToast,
      terminalOpen,
      zenMode,
    ]
  );

  const paletteCommands = useMemo<PaletteCommand[]>(
    () => [
      { id: "run", label: "Run Code", shortcut: "Ctrl+Enter", run: () => void handleRun(false) },
      { id: "run-fresh", label: "Run Fresh (Skip Cache)", run: () => void handleRun(true) },
      { id: "new-file", label: "New File", shortcut: "Alt+N", run: () => setFileModal({ open: true, mode: "new" }) },
      { id: "save", label: "Save File", shortcut: "Ctrl+S", run: handleSave },
      { id: "format", label: "Format Document", shortcut: "Shift+Alt+F", run: handleFormatDocument },
      { id: "wrap", label: "Toggle Word Wrap", run: () => setSettings((s) => ({ ...s, wordWrap: !s.wordWrap })) },
      { id: "minimap", label: "Toggle Minimap", run: () => setSettings((s) => ({ ...s, minimap: !s.minimap })) },
      { id: "theme", label: "Toggle Dark / Light Theme", run: () => setSettings((s) => ({ ...s, theme: s.theme === "vs-dark" ? "light" : "vs-dark" })) },
      { id: "ext", label: "Open Extensions / Language Packs", run: () => { setLeftOpen(true); setLeftTab("extensions"); setMobilePane("learn"); setMobileSidebarOpen(true); } },
      { id: "tutor", label: "Explain Code / Error with AI Tutor", run: () => void handleExplainWithTutor() },
      { id: "zen", label: "Toggle Zen Mode", run: () => { const next = !zenMode; setZenMode(next); setLeftOpen(!next); setTerminalOpen(!next); } },
      { id: "shortcuts", label: "Show Keyboard Shortcuts", run: () => setInfoModal("shortcuts") },
    ],
    [handleExplainWithTutor, handleFormatDocument, handleRun, handleSave, zenMode]
  );

  const editorValue =
    language === "html" ? (htmlTab === "html" ? code : htmlTab === "css" ? cssCode : jsCode) : code;
  const editorLang = language === "html" ? (htmlTab === "js" ? "javascript" : htmlTab) : langMeta.monacoId;

  const handleEditorChange = useCallback(
    (val: string | undefined) => {
      const next = val ?? "";
      React.startTransition(() => {
        if (language === "html") {
          if (htmlTab === "html") patchActiveTab({ code: next });
          else if (htmlTab === "css") patchActiveTab({ css: next });
          else patchActiveTab({ js: next });
        } else {
          patchActiveTab({ code: next });
        }
      });
    },
    [htmlTab, language, patchActiveTab]
  );

  const handleFormatAction = (mode: "pretty2" | "pretty4" | "minify") => {
    if (language === "json") {
      const res = mode === "minify" ? minifyJson(code) : formatJson(code, mode === "pretty4" ? 4 : 2);
      if (res.ok) {
        patchActiveTab({ code: res.output });
        const parsed = validateAndParseJson(res.output);
        if (parsed.valid && parsed.tree) {
          setTreeData({ root: parsed.tree, stats: `Valid JSON • ${parsed.keyCount} keys • depth ${parsed.depth}` });
        }
      } else {
        setOutputTab("output");
        setRunResult({ status: "compile_error", stdout: "", stderr: res.error || "Invalid JSON.", compile_output: "", exit_code: 1, execution_time_ms: null, memory_kb: null, status_label: "Invalid JSON" });
      }
    } else if (language === "xml") {
      const res = mode === "minify" ? minifyXml(code) : formatXml(code, mode === "pretty4" ? 4 : 2);
      if (res.ok) {
        patchActiveTab({ code: res.output });
        const parsed = validateAndParseXml(res.output);
        if (parsed.valid && parsed.tree) {
          setTreeData({ root: parsed.tree, stats: `Valid XML • ${parsed.tagCount} tags • ${parsed.attributeCount} attributes` });
        }
      } else {
        setOutputTab("output");
        setRunResult({ status: "compile_error", stdout: "", stderr: res.error || "Invalid XML.", compile_output: "", exit_code: 1, execution_time_ms: null, memory_kb: null, status_label: "Invalid XML" });
      }
    }
  };

  const statusBadgeClass = !runResult
    ? "bg-slate-800 text-slate-300"
    : runResult.status === "success"
    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
    : runResult.status === "compile_error"
    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
    : "bg-rose-500/20 text-rose-300 border border-rose-500/40";

  return (
    <div
      className={`flex h-dvh min-h-0 flex-col overflow-hidden ${
        isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"
      }`}
    >
      {/* Hidden File Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={Array.from(ALLOWED_UPLOAD_EXTENSIONS).join(",")}
        onChange={(e) => {
          const f = e.target.files?.[0] || null;
          void handleFileUpload(f);
          e.target.value = "";
        }}
      />

      {/* VS Code-Style Top Menu Bar */}
      <CodingMenuBar
        menus={menus}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onOpenCommandCenter={(prefix = "") => {
          setCommandInitialQuery(prefix);
          setCommandOpen(true);
        }}
        onToggleTutor={() => {
          if (tutorOpen) {
            tutorAbortRef.current?.abort();
            setTutorOpen(false);
          } else {
            void handleExplainWithTutor();
          }
        }}
        onCycleLayout={handleCycleLayout}
        activeFilename={activeTab.filename}
        isDark={isDark}
      />

      {/* Compact Action Toolbar */}
      <div
        className={`flex shrink-0 items-center justify-between gap-1.5 overflow-x-auto border-b px-2 py-1.5 sm:px-3 ${
          isDark ? "border-slate-800 bg-slate-900/95" : "border-slate-300 bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select programming language"
            value={language}
            onChange={(e) => handleSwitchLanguage(e.target.value as CodingLanguageId)}
            className={`min-h-9 max-w-[140px] rounded-md border px-2 py-1.5 text-xs font-bold focus:border-indigo-500 focus:outline-none sm:min-h-10 sm:max-w-none sm:py-2 ${
              isDark
                ? "border-slate-700 bg-slate-800 text-white"
                : "border-slate-300 bg-slate-50 text-slate-900"
            }`}
          >
            <optgroup label="Runs in Browser (Instant)">
              {CODING_LANGUAGES.filter((l) => l.mode === "browser").map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} ({l.extension})
                </option>
              ))}
            </optgroup>
            <optgroup label="Server Sandbox">
              {CODING_LANGUAGES.filter((l) => l.mode === "server").map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} ({l.extension})
                </option>
              ))}
            </optgroup>
          </select>

          <span
            className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline ${
              langMeta.mode === "browser"
                ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30"
                : "bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30"
            }`}
          >
            {langMeta.badge}
          </span>

          {scopeLabel && (
            <span className="hidden rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-400 ring-1 ring-indigo-500/30 xl:inline">
              {scopeLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleRun(false)}
            disabled={running}
            className="inline-flex min-h-10 items-center gap-1 rounded-md bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
            title="Run or Validate (Ctrl+Enter)"
          >
            <Play className="h-3 w-3 fill-current" />
            {running
              ? `Running ${(elapsedTenths / 10).toFixed(1)}s`
              : language === "xml" || language === "json"
              ? "Validate"
              : "Run"}
          </button>

          <button
            type="button"
            onClick={() => {
              unlockSpeechSynthesis();
              setCodingLessonOpen(true);
            }}
            aria-label="Explain Code & Algorithm (Video)"
            title="Explain Code & Algorithm (Video)"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-2 text-[11px] font-extrabold text-white shadow-sm hover:bg-emerald-500 sm:px-3"
          >
            <Video className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Explain Video</span>
            <span className="hidden sm:inline lg:hidden">Explain Code &amp; Algorithm</span>
            <span className="hidden lg:inline">Explain Code &amp; Algorithm (Video)</span>
          </button>

          {running && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-500"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) setProfessorMobileOpen((open) => !open);
              else setProfessorOpen((open) => !open);
            }}
            aria-label="Toggle Chat with VidyaSetu Professor"
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-2.5 py-2 text-[11px] font-bold transition ${
              professorOpen || professorMobileOpen
                ? "border-indigo-500/50 bg-indigo-600 text-white hover:bg-indigo-500"
                : isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-200"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Professor</span>
            <span className="hidden sm:inline">Professor Chat</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className={`min-h-10 rounded-md border px-3 py-2 text-[11px] font-semibold ${
              isDark
                ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                : "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-200"
            }`}
            title="Save (Ctrl+S)"
          >
            Save
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={`flex h-10 w-10 items-center justify-center rounded-md border ${
              isDark
                ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-200"
            }`}
            title={`Download ${activeTab.filename}`}
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Non-blocking 503 Setup Notice */}
      {runnerConfigNotice && (
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              <strong>Server Sandbox Not Configured:</strong> {runnerConfigNotice} HTML/CSS/JS, JS, XML, and JSON run instantly in your browser.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRunnerConfigNotice(null)}
            className="shrink-0 text-amber-300 hover:text-white"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div
        className={`flex shrink-0 border-b lg:hidden ${
          isDark ? "border-slate-800 bg-slate-900" : "border-slate-300 bg-white"
        }`}
      >
        {(
          [
            { id: "learn", label: "Programs", icon: BookOpen },
            { id: "editor", label: "Editor", icon: FileCode2 },
            { id: "output", label: "Output / Input", icon: Terminal },
          ] as { id: MobilePane; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMobilePane(tab.id);
                if (tab.id === "learn") {
                  setLeftOpen(true);
                  setMobileSidebarOpen(true);
                  return;
                }
                if (tab.id === "output") {
                  setTerminalOpen(true);
                  setOutputTab("output");
                }
                document
                  .getElementById(tab.id === "editor" ? "coding-editor-pane" : "coding-output-pane")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1 py-2 text-[11px] font-bold ${
                mobilePane === tab.id
                  ? "border-b-2 border-indigo-500 bg-indigo-500/10 text-indigo-400"
                  : "text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Responsive Split Workspace */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {mobileSidebarOpen && (
          <button
            type="button"
            aria-label="Close Coding Lab program sidebar"
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 z-40 bg-slate-950/55 backdrop-blur-[1px] lg:hidden"
          />
        )}
        {/* Left Sidebar */}
        <aside
          className={`absolute inset-y-0 left-0 z-50 flex w-[min(90vw,24rem)] min-h-0 shrink-0 flex-col border-r shadow-2xl transition-transform duration-300 ${
            mobileSidebarOpen
              ? "translate-x-0"
              : "-translate-x-full pointer-events-none lg:pointer-events-auto"
          } ${leftOpen ? "lg:flex" : "lg:hidden"} lg:static lg:z-auto lg:h-auto lg:w-80 lg:translate-x-0 lg:shadow-none xl:w-96 ${
            isDark ? "border-slate-800 bg-slate-900/75" : "border-slate-300 bg-white"
          }`}
        >
          <div className={`flex shrink-0 items-center justify-between border-b px-3 py-2 lg:hidden ${
            isDark ? "border-slate-800" : "border-slate-200"
          }`}>
            <span className={`text-xs font-bold ${isDark ? "text-white" : "text-slate-800"}`}>
              Programs &amp; tools
            </span>
            <button
              type="button"
              aria-label="Close program sidebar"
              onClick={() => setMobileSidebarOpen(false)}
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                isDark ? "text-slate-300 hover:bg-slate-800" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className={`flex shrink-0 border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            {(
              [
                { id: "programs", label: `Programs (${ALL_PRACTICE_PROGRAMS.filter((p) => p.language === language).length})` },
                { id: "lessons", label: `Lessons` },
                { id: "snippets", label: `Saved (${langSnippets.length})` },
                { id: "extensions", label: "Packs", icon: Blocks },
              ] as { id: LeftTab; label: string; icon?: React.ComponentType<{ className?: string }> }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 py-2 text-[10px] font-bold transition ${
                  leftTab === t.id
                    ? "border-b-2 border-indigo-500 bg-indigo-500/10 text-indigo-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.icon && <t.icon className="h-3 w-3" />}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {leftTab === "programs" && (
              <ProgramFinderPanel
                language={language}
                activeProgramId={activeTab.programId}
                activeTabId={activeTab.id}
                hasCurrentRun={runSnapshot?.tabId === activeTab.id && runSnapshot.code === code}
                runResult={runResult}
                runSnapshot={runSnapshot}
                onOpenProgram={handleOpenProgramFromSidebar}
                onOpenGenerated={handleOpenGeneratedProgram}
                onLoadSampleStdin={handleLoadSampleStdin}
              />
            )}

            {leftTab === "lessons" && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-400">{langMeta.description}</p>
                {langMeta.lessons.map((lesson) => (
                  <div key={lesson.id} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                    <h3 className="mb-1 text-xs font-bold text-indigo-300">{lesson.title}</h3>
                    <p className="mb-2 text-[11px] leading-relaxed text-slate-300">{lesson.summary}</p>
                    <ul className="mb-2 list-disc space-y-1 pl-4 text-[11px] text-slate-400">
                      {lesson.points.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                    <pre className="mb-2 overflow-x-auto rounded-lg bg-slate-900 p-2 font-mono text-[10px] text-emerald-200">
                      {lesson.snippet}
                    </pre>
                    <button
                      type="button"
                      onClick={() => {
                        patchActiveTab({ code: lesson.snippet });
                        setMobilePane("editor");
                        setMobileSidebarOpen(false);
                        showToast(`Loaded snippet into ${activeTab.filename}`);
                      }}
                      className="rounded-md bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-600"
                    >
                      Load Snippet
                    </button>
                  </div>
                ))}
              </div>
            )}

            {leftTab === "snippets" && (
              <div className="space-y-2.5">
                {langSnippets.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-center text-xs text-slate-400">
                    <FolderOpen className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                    No saved {langMeta.shortLabel} files yet. Press <strong>Ctrl+S</strong> or <strong>Save</strong> ({userName || "local"}).
                  </div>
                ) : (
                  langSnippets.map((s) => {
                    const fname = ensureExtension(s.filename || s.title, s.language);
                    const badge = getFileBadge(fname, s.language);
                    return (
                      <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className={`rounded px-1 py-0.5 font-mono text-[8px] font-extrabold ${badge.bgClass} ${badge.textClass}`}>
                              {badge.label}
                            </span>
                            <span className="truncate font-mono text-xs font-bold text-white">{fname}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = snippets.filter((x) => x.id !== s.id);
                              setSnippets(next);
                              try {
                                localStorage.setItem(snippetsKey, JSON.stringify(next));
                              } catch {
                                // Ignore
                              }
                            }}
                            className="text-slate-500 hover:text-rose-400"
                            title="Delete saved file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mb-2 text-[10px] text-slate-500">
                          Saved {new Date(s.savedAt).toLocaleString()}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            openOrFocusTab({
                              id: `tab-snip-${Date.now()}`,
                              filename: fname,
                              language: s.language,
                              code: s.code,
                              savedCode: s.code,
                              css: s.css,
                              savedCss: s.css,
                              js: s.js,
                              savedJs: s.js,
                              stdin: s.stdin || "",
                              dirty: false,
                            });
                          }}
                          className="rounded-md bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-500"
                        >
                          Open File
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === "extensions" && (
              <ExtensionsPanel
                settings={settings}
                onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
                onTogglePack={(packId) =>
                  setSettings((s) => ({
                    ...s,
                    enabledPacks: {
                      ...s.enabledPacks,
                      [packId]: !s.enabledPacks[packId],
                    },
                  }))
                }
              />
            )}
          </div>
        </aside>

        {/* Center + Bottom Split: Multi-Tab Editor & Terminal */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-y-auto">
          {/* Code Editor Pane */}
          <section
            id="coding-editor-pane"
            className={`flex min-h-[340px] shrink-0 flex-col border-b lg:min-h-[420px] lg:flex-1 ${
              isDark ? "border-slate-800" : "border-slate-300"
            }`}
          >
            {/* Multi-Tab Open Files Bar */}
            <div
              className={`flex shrink-0 items-center overflow-x-auto border-b ${
                isDark ? "border-slate-800 bg-[#1b1c1f]" : "border-slate-300 bg-slate-200"
              }`}
            >
              {tabs.map((tab) => {
                const isAct = tab.id === activeTab.id;
                const badge = getFileBadge(tab.filename, tab.language);
                return (
                  <div
                    key={tab.id}
                    className={`group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-2.5 py-1.5 text-[11px] font-medium transition ${
                      isAct
                        ? isDark
                          ? "border-slate-800 border-t-2 border-t-indigo-500 bg-[#1e1e1e] text-white"
                          : "border-slate-300 border-t-2 border-t-indigo-600 bg-white text-slate-900"
                        : isDark
                        ? "border-slate-800 text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                        : "border-slate-300 text-slate-600 hover:bg-slate-100"
                    }`}
                    onClick={() => activateTab(tab.id)}
                  >
                    <span className={`rounded px-1 py-0.2 font-mono text-[8px] font-extrabold ${badge.bgClass} ${badge.textClass}`}>
                      {badge.label}
                    </span>
                    <span className="max-w-[140px] truncate font-mono">{tab.filename}</span>
                    {tab.dirty && (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Unsaved changes" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloseTab(tab.id);
                      }}
                      aria-label={`Close ${tab.filename}`}
                      className="rounded p-0.5 text-slate-500 hover:bg-slate-700 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setFileModal({ open: true, mode: "new" })}
                title="New File (Alt+N)"
                aria-label="New File"
                className="shrink-0 px-2 py-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* HTML Sub-Tabs / XML-JSON Formatter Bar */}
            {(language === "html" || language === "xml" || language === "json" || javaWarning) && (
              <div
                className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1 ${
                  isDark ? "border-slate-800 bg-slate-900" : "border-slate-300 bg-slate-50"
                }`}
              >
                {language === "html" ? (
                  <div className="flex gap-1">
                    {(
                      [
                        { id: "html", label: "index.html" },
                        { id: "css", label: "style.css" },
                        { id: "js", label: "script.js" },
                      ] as { id: HtmlSubTab; label: string }[]
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setHtmlTab(sub.id)}
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          htmlTab === sub.id
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] font-medium text-amber-300">
                    {javaWarning && (
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        {javaWarning}
                      </span>
                    )}
                  </div>
                )}

                {(language === "xml" || language === "json") && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleFormatAction("pretty2")}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                    >
                      Pretty (2)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFormatAction("pretty4")}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                    >
                      Pretty (4)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFormatAction("minify")}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                    >
                      Minify
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Guaranteed Non-Zero Monaco Editor Container */}
            <div
              ref={editorContainerRef}
              className="relative h-[42dvh] min-h-[280px] w-full flex-1 bg-[#1e1e1e] lg:h-auto lg:min-h-[420px]"
            >
              <div className="absolute inset-0">
                <MonacoEditor
                  height="100%"
                  width="100%"
                  language={editorLang}
                  theme={settings.theme}
                  value={editorValue}
                  onChange={handleEditorChange}
                  onMount={(editor, monaco) => {
                    const ed = editor as unknown as MonacoEditorHandle;
                    const mn = monaco as unknown as MonacoGlobalHandle;
                    editorRef.current = ed;
                    monacoRef.current = mn;

                    // Register built-in snippet providers cleanly (disposed on unmount)
                    snippetCleanupRef.current?.();
                    snippetCleanupRef.current = registerVidyaSnippetProviders(
                      monaco,
                      () => enabledPacksRef.current
                    );

                    ed.addCommand(mn.KeyMod.CtrlCmd | mn.KeyCode.Enter, () => {
                      runHandlerRef.current(false);
                    });
                    requestAnimationFrame(() => ed.layout());
                    setTimeout(() => ed.layout(), 80);
                  }}
                  options={editorOptions}
                />
              </div>
            </div>
          </section>

          {/* Bottom Terminal & Output Panel */}
          {terminalOpen && (
            <section
              id="coding-output-pane"
              className="flex h-[40dvh] min-h-[280px] shrink-0 flex-col bg-slate-950 lg:h-64"
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setOutputTab("output")}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-md px-2.5 py-2 text-xs font-bold ${
                      outputTab === "output" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    Output
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputTab("stdin")}
                    className={`min-h-10 rounded-md px-2.5 py-2 text-xs font-bold ${
                      outputTab === "stdin" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Input (stdin)
                  </button>
                  {(language === "html" || language === "xml" || language === "json") && (
                    <button
                      type="button"
                      onClick={() => setOutputTab("preview")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${
                        outputTab === "preview" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {language === "html" ? "Live Preview" : "Tree View"}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {runResult && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}>
                      {runResult.status_label}
                    </span>
                  )}
                  {runResult?.cache_hit && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                      <Zap className="h-2.5 w-2.5" />
                      Cached{runResult.total_ms != null ? ` · ${formatMsBadge(runResult.total_ms)}` : ""}
                    </span>
                  )}
                  {runResult && !runResult.cache_hit && runResult.total_ms != null && (
                    <span className="text-[10px] font-mono text-slate-400">
                      {formatMsBadge(runResult.total_ms)}
                      {runResult.execution_time_ms != null && runResult.execution_time_ms !== runResult.total_ms
                        ? ` (CPU ${formatMsBadge(runResult.execution_time_ms)})`
                        : ""}
                    </span>
                  )}
                  {runResult?.memory_kb != null && (
                    <span className="text-[10px] text-slate-400">{Math.round(runResult.memory_kb)} KB</span>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleExplainWithTutor()}
                    className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-violet-600 to-indigo-600 px-2 py-1 text-[10px] font-bold text-white hover:from-violet-500 hover:to-indigo-500"
                  >
                    <Sparkles className="h-3 w-3" />
                    Explain
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const text = [runResult?.stdout, runResult?.compile_output, runResult?.stderr]
                        .filter(Boolean)
                        .join("\n");
                      navigator.clipboard?.writeText(text);
                      flashCopied("out");
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                  >
                    {copiedKey === "out" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunResult(null);
                      setConsoleLogs([]);
                      setLastMarkers([]);
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-auto p-3">
                {outputTab === "output" && (
                  <div className={`space-y-2 font-mono text-xs ${settings.consoleWordWrap ? "break-words" : "whitespace-nowrap"}`}>
                    {running && (
                      <div className="text-indigo-300">
                        Running {activeTab.filename}... ({(elapsedTenths / 10).toFixed(1)}s)
                      </div>
                    )}

                    {!running && !runResult && consoleLogs.length === 0 && (
                      <div className="text-slate-500">
                        Press <strong className="text-slate-300">Run</strong> (or <kbd className="rounded bg-slate-800 px-1">Ctrl+Enter</kbd>) to execute <strong className="text-slate-300">{activeTab.filename}</strong>.
                      </div>
                    )}

                    {runResult?.compile_output && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 whitespace-pre-wrap text-amber-200">
                        <div className="mb-1 text-[10px] font-bold uppercase text-amber-400">Compiler Output</div>
                        {runResult.compile_output}
                      </div>
                    )}

                    {runResult?.stdout && (
                      <pre className={settings.consoleWordWrap ? "whitespace-pre-wrap text-emerald-300" : "text-emerald-300"}>
                        {runResult.stdout}
                      </pre>
                    )}

                    {consoleLogs.length > 0 && !runResult?.stdout && (
                      <div className="space-y-0.5">
                        {consoleLogs.map((l, idx) => (
                          <div
                            key={idx}
                            className={
                              l.level === "error"
                                ? "text-rose-400"
                                : l.level === "warn"
                                ? "text-amber-300"
                                : "text-emerald-300"
                            }
                          >
                            {l.text}
                          </div>
                        ))}
                      </div>
                    )}

                    {runResult?.stderr && (
                      <pre className={`rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-300 ${settings.consoleWordWrap ? "whitespace-pre-wrap" : ""}`}>
                        {runResult.stderr}
                      </pre>
                    )}

                    {expectedCheck && (
                      <div
                        className={`mt-2 rounded-lg border p-2.5 text-[11px] ${
                          expectedCheck.matched
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <CheckCircle2 className="h-4 w-4" />
                          {expectedCheck.matched
                            ? "Output Matched Expected Output!"
                            : "Output differs from expected sample:"}
                        </div>
                        {!expectedCheck.matched && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">Your Output</div>
                              <pre className="mt-0.5 whitespace-pre-wrap rounded bg-slate-900 p-1.5 text-amber-200">
                                {expectedCheck.actual || "(empty)"}
                              </pre>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">Expected Output</div>
                              <pre className="mt-0.5 whitespace-pre-wrap rounded bg-slate-900 p-1.5 text-emerald-300">
                                {expectedCheck.expected}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {outputTab === "stdin" && (
                  <div className="flex h-full flex-col gap-1.5">
                    <label className="text-[11px] text-slate-400">
                      Standard Input (<code className="text-indigo-300">stdin</code>) — passed to{" "}
                      <code className="text-slate-300">scanf / cin / input() / Scanner / read / fmt.Scan</code>:
                    </label>
                    <textarea
                      value={stdin}
                      onChange={(e) => patchActiveTab({ stdin: e.target.value })}
                      placeholder={langMeta.stdinPlaceholder}
                      className="min-h-24 flex-1 rounded-lg border border-slate-700 bg-slate-900 p-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                {outputTab === "preview" && language === "html" && (
                  <div className="flex h-full flex-col gap-1.5">
                    {previewSrcDoc ? (
                      <iframe
                        title="VidyaSetu HTML Sandbox Preview"
                        sandbox="allow-scripts"
                        srcDoc={previewSrcDoc}
                        className="h-full min-h-[190px] w-full rounded-lg border border-slate-700 bg-white"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-700 text-xs text-slate-400">
                        Click <strong className="mx-1 text-white">Run</strong> to launch the sandboxed HTML/CSS/JS preview.
                      </div>
                    )}
                  </div>
                )}

                {outputTab === "preview" && (language === "xml" || language === "json") && (
                  treeData ? (
                    <XmlJsonTree root={treeData.root} statsLabel={treeData.stats} />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Click <strong className="mx-1 text-white">Validate</strong> to inspect the {language.toUpperCase()} tree view.
                    </div>
                  )
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right-side docked "Chat with VidyaSetu Professor" panel (desktop docked, mobile slide-over drawer) */}
        {professorMobileOpen && (
          <button
            type="button"
            aria-label="Close VidyaSetu Professor drawer"
            onClick={() => setProfessorMobileOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[1px] lg:hidden"
          />
        )}
        <div
          className={`${professorMobileOpen ? "flex" : "hidden"} ${professorOpen ? "lg:flex" : "lg:hidden"} shrink-0`}
        >
          <CodingProfessorChat
            programmingLanguage={langMeta.label}
            filename={activeTab.filename}
            code={code}
            lastError={codingLessonContext.runError}
            lastOutput={codingLessonContext.runOutput}
            preferredLanguage={teachingLanguage}
            isDark={isDark}
            open
            onClose={() => {
              if (window.innerWidth < 1024) setProfessorMobileOpen(false);
              else setProfessorOpen(false);
            }}
          />
        </div>
      </div>

      {/* Inline AI Tutor Explain Drawer */}
      {tutorOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-3xl rounded-t-2xl border border-indigo-500/40 bg-slate-900 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400" />
              <span className="text-xs font-bold text-white">AI Coding Tutor — {activeTab.filename}</span>
              <select
                aria-label="Tutor language"
                value={tutorLang}
                onChange={(e) => setTutorLang(e.target.value as "en" | "te" | "hi")}
                className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200"
              >
                <option value="en">English</option>
                <option value="te">Telugu / Tenglish</option>
                <option value="hi">Hindi / Hinglish</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              {tutorLoading && (
                <button
                  type="button"
                  onClick={() => tutorAbortRef.current?.abort()}
                  className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white"
                >
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleExplainWithTutor()}
                className="rounded border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  tutorAbortRef.current?.abort();
                  setTutorOpen(false);
                }}
                className="text-slate-400 hover:text-white"
                aria-label="Close AI Tutor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-4 text-xs leading-relaxed text-slate-200">
            {tutorError ? (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-200">
                {tutorError}
              </div>
            ) : (
              <div className="whitespace-pre-wrap">
                {tutorText || (tutorLoading ? "Analyzing your code and error..." : "")}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Command Center / Palette */}
      <CommandCenter
        open={commandOpen}
        initialQuery={commandInitialQuery}
        openTabs={tabs}
        commands={paletteCommands}
        onClose={() => setCommandOpen(false)}
        onSelectTab={(id) => activateTab(id)}
        onSelectProgram={handleLoadProgram}
        onSelectLesson={(lang, title, snippet) => {
          openOrFocusTab({
            id: `tab-lesson-${Date.now()}`,
            filename: ensureExtension(title.split(":").pop()?.trim() || "lesson", lang),
            language: lang,
            code: snippet,
            savedCode: snippet,
            stdin: "",
            dirty: false,
          });
        }}
      />

      {/* New File / Rename Modal */}
      <FilenameModal
        open={fileModal.open}
        mode={fileModal.mode}
        language={language}
        initialName={fileModal.mode === "rename" ? activeTab.filename : ""}
        onClose={() => setFileModal({ open: false, mode: "new" })}
        onConfirm={(finalName, chosenLang) => {
          setFileModal({ open: false, mode: "new" });
          if (fileModal.mode === "new") {
            const meta = getLanguageMeta(chosenLang);
            openOrFocusTab({
              id: `tab-new-${Date.now()}`,
              filename: finalName,
              language: chosenLang,
              code: meta.starterCode,
              savedCode: meta.starterCode,
              css: chosenLang === "html" ? meta.starterCss || "" : undefined,
              savedCss: chosenLang === "html" ? meta.starterCss || "" : undefined,
              js: chosenLang === "html" ? meta.starterJs || "" : undefined,
              savedJs: chosenLang === "html" ? meta.starterJs || "" : undefined,
              stdin: meta.defaultStdin,
              dirty: false,
            });
            showToast(`Created ${finalName}`);
          } else {
            patchActiveTab({ filename: finalName });
            showToast(`Renamed to ${finalName}`);
          }
        }}
      />

      {/* Help Info Modal */}
      <InfoModal type={infoModal} runnerNotice={runnerConfigNotice} onClose={() => setInfoModal(null)} />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 rounded-lg border border-indigo-500/40 bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}

      {codingLessonOpen && (
        <AITeacherWhiteboard
          userId={safeUid}
          query={`Explain this ${langMeta.label} program and algorithm`}
          subject="Computer Science & Programming"
          scope={scopeLabel || "Coding Lab"}
          sourceText={`Active file: ${activeTab.filename}\nProgramming language: ${langMeta.label}`}
          language={teachingLanguage}
          mode="coding"
          codingContext={codingLessonContext}
          onClose={() => setCodingLessonOpen(false)}
        />
      )}
    </div>
  );
}