import type { CodeRunResponse } from "./types";

export interface ConsoleEntry {
  level: "log" | "info" | "warn" | "error";
  text: string;
}

export interface JsWorkerHandle {
  promise: Promise<CodeRunResponse & { logs: ConsoleEntry[] }>;
  cancel: () => void;
}

// Single warm reusable Web Worker to eliminate worker cold-start on every JS run.
// Terminated and recreated ONLY if a timeout/cancel kills an infinite loop.
let __warmWorker: Worker | null = null;
let __warmWorkerUrl: string | null = null;
let __activeRunId = 0;

function getOrCreateWarmWorker(): Worker {
  if (__warmWorker) return __warmWorker;

  const hostScript = `
    "use strict";
    let __curRunId = 0;
    let __pendingTimers = 0;
    let __userDone = false;
    let __errored = false;
    let __stdout = [];
    let __stderr = [];
    const __activeTimeouts = new Set();
    const __origSetTimeout = self.setTimeout.bind(self);
    const __origClearTimeout = self.clearTimeout.bind(self);

    function __fmt(v) {
      if (typeof v === "string") return v;
      if (v === undefined) return "undefined";
      if (v === null) return "null";
      if (v instanceof Error) return v.stack || v.message || String(v);
      try {
        const seen = new WeakSet();
        return JSON.stringify(v, (_, val) => {
          if (typeof val === "object" && val !== null) {
            if (seen.has(val)) return "[Circular]";
            seen.add(val);
          }
          if (typeof val === "bigint") return val.toString() + "n";
          return val;
        });
      } catch {
        return String(v);
      }
    }

    function __emit(level, args) {
      const text = Array.prototype.map.call(args, __fmt).join(" ");
      if (level === "error") __stderr.push(text);
      else __stdout.push(text);
      self.postMessage({ type: "log", runId: __curRunId, level, text });
    }

    self.console = {
      log: (...args) => __emit("log", args),
      info: (...args) => __emit("info", args),
      warn: (...args) => __emit("warn", args),
      error: (...args) => __emit("error", args),
      table: (data) => __emit("log", [data]),
    };

    function __clearAllTimers() {
      for (const id of __activeTimeouts) __origClearTimeout(id);
      __activeTimeouts.clear();
      __pendingTimers = 0;
    }

    function __maybeFinish(runId) {
      if (runId !== __curRunId) return;
      if (__userDone && !__errored && __pendingTimers <= 0) {
        self.postMessage({
          type: "done",
          runId,
          stdout: __stdout.join("\\n"),
          stderr: __stderr.join("\\n"),
        });
      }
    }

    self.setTimeout = function(fn, delay, ...rest) {
      const runId = __curRunId;
      __pendingTimers++;
      let id;
      id = __origSetTimeout(() => {
        __activeTimeouts.delete(id);
        if (runId !== __curRunId) return;
        try {
          if (typeof fn === "function") fn(...rest);
        } catch (err) {
          __errored = true;
          const msg = err instanceof Error ? (err.message || String(err)) : String(err);
          __emit("error", [msg]);
          self.postMessage({
            type: "error",
            runId,
            message: msg,
            stdout: __stdout.join("\\n"),
            stderr: __stderr.join("\\n"),
          });
        } finally {
          __pendingTimers = Math.max(0, __pendingTimers - 1);
          __maybeFinish(runId);
        }
      }, Math.min(Math.max(Number(delay) || 0, 0), 4000));
      __activeTimeouts.add(id);
      return id;
    };

    self.clearTimeout = function(id) {
      if (__activeTimeouts.has(id)) {
        __activeTimeouts.delete(id);
        __pendingTimers = Math.max(0, __pendingTimers - 1);
        __origClearTimeout(id);
        __maybeFinish(__curRunId);
      }
    };

    self.setInterval = function() {
      __emit("warn", ["setInterval is disabled in the quick sandbox; use setTimeout or loops."]);
      return 0;
    };

    self.__vidyaFinish = function(runId) {
      if (runId !== __curRunId) return;
      __userDone = true;
      __maybeFinish(runId);
    };

    self.__vidyaError = function(runId, err) {
      if (runId !== __curRunId) return;
      __errored = true;
      const msg = err instanceof Error ? (err.stack || err.message || String(err)) : String(err);
      __emit("error", [err instanceof Error ? (err.message || String(err)) : String(err)]);
      self.postMessage({
        type: "error",
        runId,
        message: msg,
        stdout: __stdout.join("\\n"),
        stderr: __stderr.join("\\n"),
      });
    };

    self.onmessage = function(ev) {
      const msg = ev.data || {};
      if (msg.type !== "run") return;
      __clearAllTimers();
      __curRunId = msg.runId;
      __userDone = false;
      __errored = false;
      __stdout = [];
      __stderr = [];
      self.stdin = msg.stdin || "";
      self.stdinLines = self.stdin ? self.stdin.split(/\\r?\\n/) : [];
      try {
        importScripts(msg.scriptUrl);
      } catch (err) {
        self.__vidyaError(msg.runId, err);
      }
    };
  `;

  const blob = new Blob([hostScript], { type: "text/javascript" });
  __warmWorkerUrl = URL.createObjectURL(blob);
  __warmWorker = new Worker(__warmWorkerUrl);
  return __warmWorker;
}

function resetWarmWorker() {
  if (__warmWorker) {
    __warmWorker.terminate();
    __warmWorker = null;
  }
  if (__warmWorkerUrl) {
    URL.revokeObjectURL(__warmWorkerUrl);
    __warmWorkerUrl = null;
  }
}

/**
 * Runs JavaScript inside a pooled warm Blob Web Worker (zero DOM/cookie/localStorage access)
 * using importScripts() so we avoid eval/new Function AND avoid cold-spawning workers each run.
 * Terminates and replaces the worker on timeout/cancel so infinite loops cannot freeze the UI.
 */
export function runJavaScriptInWorker(
  code: string,
  stdin = "",
  timeoutMs = 5000
): JsWorkerHandle {
  const startTime = performance.now();
  const runId = ++__activeRunId;
  const logs: ConsoleEntry[] = [];
  let finished = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let scriptUrl: string | null = null;
  let resolveFn!: (res: CodeRunResponse & { logs: ConsoleEntry[] }) => void;

  const cleanup = (killWorker: boolean) => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (scriptUrl) {
      URL.revokeObjectURL(scriptUrl);
      scriptUrl = null;
    }
    if (killWorker) {
      resetWarmWorker();
    }
  };

  const finish = (res: CodeRunResponse, killWorker = false) => {
    if (finished) return;
    finished = true;
    cleanup(killWorker);
    resolveFn({ ...res, logs });
  };

  const promise = new Promise<CodeRunResponse & { logs: ConsoleEntry[] }>((resolve) => {
    resolveFn = resolve;

    if (typeof Worker === "undefined" || typeof Blob === "undefined") {
      finish({
        status: "runtime_error",
        stdout: "",
        stderr: "Web Workers are not supported in this browser.",
        compile_output: "",
        exit_code: 1,
        execution_time_ms: 0,
        total_ms: 0,
        memory_kb: null,
        status_label: "Runtime Error",
        runner: "browser-worker",
        cache_hit: false,
      });
      return;
    }

    let worker: Worker;
    try {
      worker = getOrCreateWarmWorker();
    } catch {
      resetWarmWorker();
      finish({
        status: "runtime_error",
        stdout: "",
        stderr: "Failed to initialize sandbox Web Worker.",
        compile_output: "",
        exit_code: 1,
        execution_time_ms: 0,
        total_ms: 0,
        memory_kb: null,
        status_label: "Runtime Error",
        runner: "browser-worker",
        cache_hit: false,
      });
      return;
    }

    const wrapped = `(async () => {
  try {
    const stdin = self.stdin;
    const stdinLines = self.stdinLines;
${code}
    self.__vidyaFinish(${runId});
  } catch (err) {
    self.__vidyaError(${runId}, err);
  }
})();`;

    const codeBlob = new Blob([wrapped], { type: "text/javascript" });
    scriptUrl = URL.createObjectURL(codeBlob);

    timerId = setTimeout(() => {
      const elapsed = Math.round(performance.now() - startTime);
      finish(
        {
          status: "timeout",
          stdout: logs.filter((l) => l.level !== "error").map((l) => l.text).join("\n"),
          stderr: `Execution timed out after ${timeoutMs}ms (possible infinite loop).`,
          compile_output: "",
          exit_code: 124,
          execution_time_ms: elapsed,
          total_ms: elapsed,
          memory_kb: null,
          status_label: "Timeout",
          runner: "browser-worker",
          cache_hit: false,
        },
        true
      );
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type: "log" | "done" | "error";
        runId?: number;
        level?: ConsoleEntry["level"];
        text?: string;
        stdout?: string;
        stderr?: string;
        message?: string;
      };
      if (data.runId !== runId) return;

      if (data.type === "log" && data.level && typeof data.text === "string") {
        logs.push({ level: data.level, text: data.text });
        return;
      }
      const elapsed = Math.round(performance.now() - startTime);
      if (data.type === "done") {
        finish({
          status: "success",
          stdout: data.stdout || "",
          stderr: data.stderr || "",
          compile_output: "",
          exit_code: 0,
          execution_time_ms: elapsed,
          total_ms: elapsed,
          memory_kb: null,
          status_label: "Passed",
          runner: "browser-worker",
          cache_hit: false,
        });
        return;
      }
      if (data.type === "error") {
        finish({
          status: "runtime_error",
          stdout: data.stdout || "",
          stderr: data.stderr || data.message || "Runtime error",
          compile_output: "",
          exit_code: 1,
          execution_time_ms: elapsed,
          total_ms: elapsed,
          memory_kb: null,
          status_label: "Runtime Error",
          runner: "browser-worker",
          cache_hit: false,
        });
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      const elapsed = Math.round(performance.now() - startTime);
      const msg = event.message || "Syntax or runtime error in JavaScript.";
      logs.push({ level: "error", text: msg });
      finish(
        {
          status: "compile_error",
          stdout: logs.filter((l) => l.level !== "error").map((l) => l.text).join("\n"),
          stderr: msg,
          compile_output: msg,
          exit_code: 1,
          execution_time_ms: elapsed,
          total_ms: elapsed,
          memory_kb: null,
          status_label: "Syntax Error",
          runner: "browser-worker",
          cache_hit: false,
        },
        true
      );
    };

    worker.postMessage({ type: "run", runId, scriptUrl, stdin });
  });

  return {
    promise,
    cancel: () => {
      const elapsed = Math.round(performance.now() - startTime);
      finish(
        {
          status: "timeout",
          stdout: logs.filter((l) => l.level !== "error").map((l) => l.text).join("\n"),
          stderr: "Execution stopped by user.",
          compile_output: "",
          exit_code: 130,
          execution_time_ms: elapsed,
          total_ms: elapsed,
          memory_kb: null,
          status_label: "Stopped",
          runner: "browser-worker",
          cache_hit: false,
        },
        true
      );
    },
  };
}

/**
 * Generates an isolated HTML srcDoc for <iframe sandbox="allow-scripts" />
 * (strictly NO allow-same-origin). Captures console logs & runtime errors via postMessage.
 */
export function buildHtmlPreviewSrcDoc(html: string, css: string, js: string): string {
  const consoleBridge = `<script>
(function(){
  function fmt(v){
    if(typeof v==="string") return v;
    if(v===undefined) return "undefined";
    if(v===null) return "null";
    try { return JSON.stringify(v); } catch(e){ return String(v); }
  }
  ["log","info","warn","error"].forEach(function(lvl){
    var orig = console[lvl];
    console[lvl] = function(){
      var text = Array.prototype.map.call(arguments, fmt).join(" ");
      try { parent.postMessage({ __vidyaConsole: true, level: lvl, text: text }, "*"); } catch(e){}
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener("error", function(ev){
    try { parent.postMessage({ __vidyaConsole: true, level: "error", text: ev.message || "Script error" }, "*"); } catch(e){}
  });
  window.addEventListener("unhandledrejection", function(ev){
    try { parent.postMessage({ __vidyaConsole: true, level: "error", text: String(ev.reason) }, "*"); } catch(e){}
  });
})();
</script>`;

  const safeJs = js.replace(/<\/script>/gi, "<\\/script>");
  const safeCss = css.replace(/<\/style>/gi, "<\\/style>");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>${safeCss}</style>
${consoleBridge}
</head>
<body>
${html}
<script>
try {
${safeJs}
} catch (err) {
  console.error(err && err.message ? err.message : String(err));
}
</script>
</body>
</html>`;
}

// ================= XML Validator, Formatter & Safe Tree =================

export interface SafeTreeNode {
  id: string;
  label: string;
  kind: "element" | "text" | "object" | "array" | "primitive";
  attributes?: { name: string; value: string }[];
  value?: string;
  children: SafeTreeNode[];
}

export interface XmlValidationResult {
  valid: boolean;
  error?: string;
  tagCount: number;
  attributeCount: number;
  tree: SafeTreeNode | null;
}

export function validateAndParseXml(raw: string): XmlValidationResult {
  if (!raw.trim()) {
    return { valid: false, error: "XML input is empty.", tagCount: 0, attributeCount: 0, tree: null };
  }
  if (typeof DOMParser === "undefined") {
    return { valid: false, error: "DOMParser is unavailable in this environment.", tagCount: 0, attributeCount: 0, tree: null };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, "text/xml");
  const parseErr = doc.getElementsByTagName("parsererror")[0];

  if (parseErr) {
    const msg = (parseErr.textContent || "Malformed XML document.").replace(/\s+/g, " ").trim();
    return { valid: false, error: msg, tagCount: 0, attributeCount: 0, tree: null };
  }

  let tagCount = 0;
  let attributeCount = 0;
  let seq = 0;

  function buildNode(el: Element): SafeTreeNode {
    tagCount++;
    const attrs: { name: string; value: string }[] = [];
    for (let i = 0; i < el.attributes.length; i++) {
      const a = el.attributes[i];
      attributeCount++;
      attrs.push({ name: a.name, value: a.value });
    }

    const children: SafeTreeNode[] = [];
    let inlineText = "";
    const childElements = Array.from(el.childNodes).filter((n) => n.nodeType === 1) as Element[];

    if (childElements.length === 0) {
      inlineText = (el.textContent || "").trim();
    } else {
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === 1) {
          children.push(buildNode(child as Element));
        } else if (child.nodeType === 3) {
          const txt = (child.textContent || "").trim();
          if (txt) {
            children.push({
              id: `x-${++seq}`,
              label: "#text",
              kind: "text",
              value: txt,
              children: [],
            });
          }
        }
      }
    }

    return {
      id: `x-${++seq}`,
      label: el.tagName,
      kind: "element",
      attributes: attrs,
      value: inlineText || undefined,
      children,
    };
  }

  const tree = doc.documentElement ? buildNode(doc.documentElement) : null;
  return { valid: true, tagCount, attributeCount, tree };
}

export function formatXml(raw: string, indentSize = 2): { ok: boolean; output: string; error?: string } {
  const check = validateAndParseXml(raw);
  if (!check.valid) return { ok: false, output: raw, error: check.error };

  const indent = " ".repeat(indentSize);
  const cleaned = raw.trim().replace(/>\s+</g, "><");
  const tokens = cleaned.replace(/(>)(<)(\/*)/g, "$1\n$2$3").split("\n");
  let depth = 0;
  const lines: string[] = [];

  for (const tok of tokens) {
    const line = tok.trim();
    if (!line) continue;
    if (/^<\//.test(line)) {
      depth = Math.max(0, depth - 1);
      lines.push(indent.repeat(depth) + line);
    } else if (/^<\?|^<!/.test(line) || /\/>$/.test(line) || /^<[^/!][^>]*>.*<\/[^>]+>$/.test(line)) {
      lines.push(indent.repeat(depth) + line);
    } else if (/^<[^/!][^>]*>$/.test(line)) {
      lines.push(indent.repeat(depth) + line);
      depth++;
    } else {
      lines.push(indent.repeat(depth) + line);
    }
  }

  return { ok: true, output: lines.join("\n") };
}

export function minifyXml(raw: string): { ok: boolean; output: string; error?: string } {
  const check = validateAndParseXml(raw);
  if (!check.valid) return { ok: false, output: raw, error: check.error };
  return {
    ok: true,
    output: raw.trim().replace(/>\s+</g, "><").replace(/\s{2,}/g, " "),
  };
}

// ================= JSON Validator, Formatter & Safe Tree =================

export interface JsonValidationResult {
  valid: boolean;
  error?: string;
  keyCount: number;
  depth: number;
  formatted2?: string;
  tree: SafeTreeNode | null;
}

export function validateAndParseJson(raw: string): JsonValidationResult {
  if (!raw.trim()) {
    return { valid: false, error: "JSON input is empty.", keyCount: 0, depth: 0, tree: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
      keyCount: 0,
      depth: 0,
      tree: null,
    };
  }

  let keyCount = 0;
  let maxDepth = 0;
  let seq = 0;

  function buildJsonNode(label: string, val: unknown, d: number): SafeTreeNode {
    if (d > maxDepth) maxDepth = d;
    if (val === null || typeof val !== "object") {
      return {
        id: `j-${++seq}`,
        label,
        kind: "primitive",
        value: typeof val === "string" ? `"${val}"` : String(val),
        children: [],
      };
    }
    if (Array.isArray(val)) {
      return {
        id: `j-${++seq}`,
        label: `${label} [${val.length}]`,
        kind: "array",
        children: val.map((item, idx) => buildJsonNode(String(idx), item, d + 1)),
      };
    }
    const entries = Object.entries(val as Record<string, unknown>);
    keyCount += entries.length;
    return {
      id: `j-${++seq}`,
      label: `${label} {${entries.length}}`,
      kind: "object",
      children: entries.map(([k, v]) => buildJsonNode(k, v, d + 1)),
    };
  }

  const tree = buildJsonNode("root", parsed, 1);
  return {
    valid: true,
    keyCount,
    depth: maxDepth,
    formatted2: JSON.stringify(parsed, null, 2),
    tree,
  };
}

export function formatJson(raw: string, spaces = 2): { ok: boolean; output: string; error?: string } {
  try {
    return { ok: true, output: JSON.stringify(JSON.parse(raw), null, spaces) };
  } catch (err) {
    return { ok: false, output: raw, error: err instanceof Error ? err.message : "Invalid JSON." };
  }
}

export function minifyJson(raw: string): { ok: boolean; output: string; error?: string } {
  try {
    return { ok: true, output: JSON.stringify(JSON.parse(raw)) };
  } catch (err) {
    return { ok: false, output: raw, error: err instanceof Error ? err.message : "Invalid JSON." };
  }
}
