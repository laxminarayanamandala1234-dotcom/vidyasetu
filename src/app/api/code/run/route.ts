import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import {
  getLanguageMeta,
  SERVER_LANGUAGE_ALLOWLIST,
  type CodeRunResponse,
  type CodingLanguageId,
} from "@/lib/coding";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRedisClient } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CODE_BYTES = 64 * 1024;
const MAX_STDIN_BYTES = 16 * 1024;
const RATE_LIMIT_MAX = 25;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const JUDGE0_LANGS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const EXEC_CACHE_TTL_SEC = 10 * 60; // 10 minutes
const EXEC_CACHE_LRU_MAX = 200;
const REDIS_OP_TIMEOUT_MS = 400; // Never let slow Redis stall execution
const REMOTE_RUNNER_TIMEOUT_MS = 5000;
const WANDBOX_CATALOG_TIMEOUT_MS = 1500;
const PISTON_API_BASE_URL = "https://emkc.org/api/v2/piston";
const JUDGE0_CE_BASE_URL = "https://ce.judge0.com";
const WANDBOX_BASE_URL = "https://wandbox.org/api";

const JUDGE0_CE_LANGUAGE_IDS: Partial<Record<CodingLanguageId, number>> = {
  javascript: 63,
  python: 71,
  c: 50,
  cpp: 54,
  java: 62,
  sql: 82,
  typescript: 74,
  php: 68,
  bash: 87,
  csharp: 51,
  go: 95,
  kotlin: 78,
  r: 80,
};

interface Judge0Language {
  id: number;
  name: string;
}

interface WandboxCompiler {
  name?: string;
  language?: string;
  compiler?: string;
}

class RunnerServiceError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "RunnerServiceError";
    this.status = status;
  }
}

interface ExecCacheEntry {
  value: CodeRunResponse;
  expiresAt: number;
}

declare global {
  var __vidyaJudge0Langs: { items: Judge0Language[]; fetchedAt: number; baseUrl: string } | undefined;
  var __vidyaExecLruCache: Map<string, ExecCacheEntry> | undefined;
  var __vidyaWandboxCompilers: { items: WandboxCompiler[]; fetchedAt: number } | undefined;
}

const lruCache = (globalThis.__vidyaExecLruCache ??= new Map<string, ExecCacheEntry>());

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

function lruGet(key: string): CodeRunResponse | null {
  const entry = lruCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    lruCache.delete(key);
    return null;
  }
  // Refresh recency
  lruCache.delete(key);
  lruCache.set(key, entry);
  return entry.value;
}

function lruSet(key: string, value: CodeRunResponse): void {
  if (lruCache.has(key)) lruCache.delete(key);
  if (lruCache.size >= EXEC_CACHE_LRU_MAX) {
    const oldest = lruCache.keys().next().value;
    if (oldest !== undefined) lruCache.delete(oldest);
  }
  lruCache.set(key, { value, expiresAt: Date.now() + EXEC_CACHE_TTL_SEC * 1000 });
}

function computeRunCacheKey(provider: string, baseUrl: string, lang: string, code: string, stdin: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${provider}\0${baseUrl}\0${lang}\0${code}\0${stdin}`)
    .digest("hex");
  return `coderun:v1:${hash}`;
}

async function getCachedRun(cacheKey: string): Promise<CodeRunResponse | null> {
  const local = lruGet(cacheKey);
  if (local?.status === "success" && local.exit_code === 0) return local;

  const redis = getRedisClient();
  if (!redis) return null;

  const remote = await withTimeout(
    redis.get<CodeRunResponse>(cacheKey),
    REDIS_OP_TIMEOUT_MS,
    null
  );
  if (remote?.status === "success" && remote.exit_code === 0) {
    lruSet(cacheKey, remote);
    return remote;
  }
  return null;
}

function setCachedRun(cacheKey: string, value: CodeRunResponse): void {
  if (value.status !== "success" || value.exit_code !== 0) return;
  lruSet(cacheKey, value);

  const redis = getRedisClient();
  if (redis) {
    // Fire-and-forget so cache write never adds response latency
    void withTimeout(
      redis.set(cacheKey, value, { ex: EXEC_CACHE_TTL_SEC }),
      REDIS_OP_TIMEOUT_MS,
      null
    );
  }
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "local";
}

async function checkRunRateLimit(key: string): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const redis = getRedisClient();
  if (redis) {
    const count = await withTimeout(
      (async () => {
        const redisKey = `ratelimit:coderun:${key}`;
        const n = await redis.incr(redisKey);
        if (n === 1) void redis.expire(redisKey, 60);
        return n;
      })(),
      REDIS_OP_TIMEOUT_MS,
      null
    );
    if (typeof count === "number") {
      if (count > RATE_LIMIT_MAX) {
        return { allowed: false, retryAfterSeconds: 60 };
      }
      return { allowed: true, retryAfterSeconds: 0 };
    }
  }
  const local = checkRateLimit(`coderun:${key}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  return { allowed: local.allowed, retryAfterSeconds: local.retryAfterSeconds };
}

function buildRunnerHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const apiKey = process.env.CODE_RUNNER_API_KEY?.trim();
  const apiHost = process.env.CODE_RUNNER_API_HOST?.trim();

  if (apiKey) {
    if (apiHost) {
      headers["X-RapidAPI-Key"] = apiKey;
      headers["X-RapidAPI-Host"] = apiHost;
    } else {
      headers["X-Auth-Token"] = apiKey;
    }
  }
  return headers;
}

async function resolveJudge0LanguageId(
  baseUrl: string,
  langId: CodingLanguageId,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<number | null> {
  const meta = getLanguageMeta(langId);
  if (meta.judge0EnvOverride) {
    const raw = process.env[meta.judge0EnvOverride]?.trim();
    if (raw && /^\d+$/.test(raw)) {
      return Number(raw);
    }
  }

  const defaultLanguageId = JUDGE0_CE_LANGUAGE_IDS[langId];
  if (baseUrl === JUDGE0_CE_BASE_URL && defaultLanguageId !== undefined) {
    return defaultLanguageId;
  }

  const now = Date.now();
  let items =
    globalThis.__vidyaJudge0Langs?.baseUrl === baseUrl &&
    now - globalThis.__vidyaJudge0Langs.fetchedAt < JUDGE0_LANGS_TTL_MS
      ? globalThis.__vidyaJudge0Langs.items
      : undefined;

  if (!items) {
    const redis = getRedisClient();
    const redisKey = `coderun:judge0langs:v1:${crypto.createHash("sha1").update(baseUrl).digest("hex")}`;
    if (redis) {
      const cached = await withTimeout(redis.get<Judge0Language[]>(redisKey), REDIS_OP_TIMEOUT_MS, null);
      if (Array.isArray(cached) && cached.length > 0) {
        items = cached;
        globalThis.__vidyaJudge0Langs = { items, fetchedAt: now, baseUrl };
      }
    }

    if (!items) {
      try {
        const res = await fetch(`${baseUrl}/languages`, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(Math.min(timeoutMs, 5000)),
        });
        if (res.ok) {
          const data = (await res.json()) as Judge0Language[];
          if (Array.isArray(data) && data.length > 0) {
            items = data;
            globalThis.__vidyaJudge0Langs = { items: data, fetchedAt: now, baseUrl };
            if (redis) {
              void withTimeout(
                redis.set(redisKey, data, { ex: Math.floor(JUDGE0_LANGS_TTL_MS / 1000) }),
                REDIS_OP_TIMEOUT_MS,
                null
              );
            }
          }
        }
      } catch {
        return null;
      }
    }
  }

  if (!items || !meta.judge0MatchHints?.length) return null;
  const lowerHints = meta.judge0MatchHints.map((h) => h.toLowerCase());
  for (const hint of lowerHints) {
    const matches = items.filter((l) => l.name.toLowerCase().includes(hint));
    if (matches.length > 0) {
      matches.sort((a, b) => b.id - a.id);
      return matches[0].id;
    }
  }
  return null;
}

interface Judge0SubmissionPayload {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id?: number; description?: string };
}

function normalizeJudge0Result(data: Judge0SubmissionPayload, totalMs: number): CodeRunResponse {
  const statusId = data.status?.id ?? 0;
  const desc = data.status?.description || (statusId === 3 ? "Completed" : "Runner Error");
  let status: CodeRunResponse["status"] = statusId === 3 ? "success" : "runtime_error";

  if (statusId === 5) status = "timeout";
  else if (statusId === 6) status = "compile_error";

  const timeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : null;

  return {
    status,
    stdout: data.stdout ?? "",
    stderr: data.stderr ?? data.message ?? "",
    compile_output: data.compile_output ?? "",
    exit_code: status === "success" ? 0 : 1,
    execution_time_ms: Number.isFinite(timeMs) ? timeMs : null,
    memory_kb: typeof data.memory === "number" ? data.memory : null,
    status_label: status === "success" ? "Passed" : desc,
    runner: "judge0",
    total_ms: totalMs,
    cache_hit: false,
  };
}

function findJavaClassEnd(code: string, openBrace: number): number {
  let depth = 0;
  for (let index = openBrace; index < code.length; index++) {
    if (code[index] === "{") depth++;
    else if (code[index] === "}" && --depth === 0) return index;
  }
  return code.length;
}

function resolveJavaEntryPoint(code: string): { sourceName: string; className: string } {
  const detectionCode = code.replace(
    /"""[\s\S]*?"""|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,
    (match) => match.replace(/[^\r\n]/g, " ")
  );
  const classDeclarations = Array.from(
    detectionCode.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)\b/g)
  ).map((match) => {
    const index = match.index ?? 0;
    const openBrace = detectionCode.indexOf("{", index);
    return {
      name: match[1],
      index,
      openBrace,
      closeBrace: findJavaClassEnd(detectionCode, openBrace),
    };
  });
  const topLevelClasses = classDeclarations.filter(
    (candidate) =>
      !classDeclarations.some(
        (parent) =>
          parent !== candidate &&
          parent.openBrace < candidate.index &&
          parent.closeBrace > candidate.index
      )
  );
  const publicClass = topLevelClasses.find((item) =>
    /\bpublic\s+(?:(?:abstract|final|strictfp)\s+)*$/.test(
      detectionCode.slice(0, item.index)
    )
  );
  const mainMethodIndex = detectionCode.search(/\bpublic\s+static\s+void\s+main\s*\(/);
  const mainClassPath =
    mainMethodIndex >= 0
      ? classDeclarations.filter(
          (item) => item.openBrace < mainMethodIndex && item.closeBrace > mainMethodIndex
        )
      : [];
  const entryClassName =
    mainClassPath.map((item) => item.name).join("$") ||
    publicClass?.name ||
    topLevelClasses[0]?.name ||
    classDeclarations[0]?.name ||
    "Main";
  const sourceName = `${publicClass?.name || mainClassPath[0]?.name || topLevelClasses[0]?.name || entryClassName}.java`;
  const packageName =
    detectionCode.match(/^\s*package\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*;/m)?.[1];
  return {
    sourceName,
    className: packageName ? `${packageName}.${entryClassName}` : entryClassName,
  };
}

async function pollJudge0Token(
  baseUrl: string,
  token: string,
  headers: Record<string, string>,
  deadlineMs: number
): Promise<Judge0SubmissionPayload> {
  // Adaptive backoff: 150ms -> 250ms -> 400ms -> 700ms max
  const delays = [150, 250, 400, 700];
  let step = 0;

  while (Date.now() < deadlineMs) {
    const wait = delays[Math.min(step, delays.length - 1)];
    step++;
    await new Promise((r) => setTimeout(r, wait));

    const remaining = Math.max(1, deadlineMs - Date.now());
    const pollRes = await fetch(
      `${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=false`,
      {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(remaining),
      }
    );
    if (!pollRes.ok) {
      throw new Error(`Judge0 poll failed with HTTP ${pollRes.status}`);
    }
    const payload = (await pollRes.json()) as Judge0SubmissionPayload;
    const statusId = payload.status?.id ?? 0;
    // 1 = In Queue, 2 = Processing
    if (statusId !== 1 && statusId !== 2) {
      return payload;
    }
  }

  throw new RunnerServiceError("Judge0 did not finish within the 5-second runner timeout.", 504);
}

async function executeViaJudge0(
  baseUrl: string,
  langId: CodingLanguageId,
  code: string,
  stdin: string,
  timeoutMs: number,
  startedAt: number
): Promise<CodeRunResponse> {
  const headers =
    baseUrl === JUDGE0_CE_BASE_URL
      ? { "Content-Type": "application/json" }
      : buildRunnerHeaders();
  const judge0LangId = await resolveJudge0LanguageId(baseUrl, langId, headers, timeoutMs);

  if (!judge0LangId) {
    throw new RunnerServiceError(
      `Could not resolve Judge0 language ID for "${langId}". Set ${
        getLanguageMeta(langId).judge0EnvOverride || "JUDGE0_LANG_*"
      } in .env.local.`,
      502
    );
  }

  const submitRes = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      language_id: judge0LangId,
      source_code: code,
      stdin,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!submitRes.ok) {
    throw new RunnerServiceError(
      `Judge0 CE responded with HTTP ${submitRes.status}.`,
      submitRes.status
    );
  }

  let data = (await submitRes.json()) as Judge0SubmissionPayload;

  // Fallback adaptive polling if server ignored wait=true and returned In Queue / Processing
  if ((!data.status || data.status.id === 1 || data.status.id === 2) && data.token) {
    const deadline = startedAt + timeoutMs;
    data = await pollJudge0Token(baseUrl, data.token, headers, deadline);
  }

  return normalizeJudge0Result(data, Math.round(performance.now() - startedAt));
}

async function executeViaPiston(
  baseUrl: string,
  langId: CodingLanguageId,
  code: string,
  stdin: string,
  timeoutMs: number,
  startedAt: number
): Promise<CodeRunResponse> {
  const meta = getLanguageMeta(langId);
  const runtimeName = meta.pistonName || langId;
  const headers =
    baseUrl === PISTON_API_BASE_URL
      ? { "Content-Type": "application/json" }
      : buildRunnerHeaders();
  const javaEntryPoint = langId === "java" ? resolveJavaEntryPoint(code) : null;

  const res = await fetch(`${baseUrl}/execute`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      language: runtimeName,
      version: "*",
      files: [{ name: javaEntryPoint?.sourceName || getLanguageMeta(langId).filename, content: code }],
      stdin,
      run_timeout: Math.min(timeoutMs, 10000),
      compile_timeout: Math.min(timeoutMs, 10000),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new RunnerServiceError(`Piston runner responded with HTTP ${res.status}.`, res.status);
  }

  const data = (await res.json()) as {
    compile?: { stdout?: string; stderr?: string; output?: string; code?: number | null };
    run?: {
      stdout?: string;
      stderr?: string;
      output?: string;
      code?: number | null;
      signal?: string | null;
      time?: number | null;
    };
  };

  const compileFailed = Boolean(
    data.compile &&
      ((typeof data.compile.code === "number" && data.compile.code !== 0) ||
        (!data.run && Boolean(data.compile.stderr || data.compile.output)))
  );
  const timedOut = data.run?.signal === "SIGKILL";
  const runFailed = data.run && typeof data.run.code === "number" && data.run.code !== 0;
  const compileOutput = data.compile?.stderr || data.compile?.output || data.compile?.stdout || "";
  const stdout =
    data.run?.stdout || (!data.run?.stderr ? data.run?.output : "") || "";
  const stderr = data.run?.stderr || "";
  const totalMs = Math.max(1, Math.round(performance.now() - startedAt));

  let status: CodeRunResponse["status"] = "success";
  let statusLabel = "Passed";
  if (compileFailed) {
    status = "compile_error";
    statusLabel = "Compile Error";
  } else if (timedOut) {
    status = "timeout";
    statusLabel = "Timeout";
  } else if (runFailed) {
    status = "runtime_error";
    statusLabel = "Runtime Error";
  }

  return {
    status,
    stdout,
    stderr,
    compile_output: compileOutput,
    exit_code: compileFailed ? (data.compile?.code ?? 1) : (data.run?.code ?? 0),
    execution_time_ms:
      typeof data.run?.time === "number" && Number.isFinite(data.run.time)
        ? Math.round(data.run.time * 1000)
        : totalMs,
    memory_kb: null,
    status_label: statusLabel,
    runner: "piston",
    total_ms: totalMs,
    cache_hit: false,
  };
}

async function resolveWandboxCompiler(langId: CodingLanguageId): Promise<string> {
  const cached = globalThis.__vidyaWandboxCompilers;
  let compilers =
    cached && Date.now() - cached.fetchedAt < JUDGE0_LANGS_TTL_MS
      ? cached.items
      : undefined;

  if (!compilers) {
    try {
      const response = await fetch(`${WANDBOX_BASE_URL}/list.json`, {
        method: "GET",
        signal: AbortSignal.timeout(WANDBOX_CATALOG_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Wandbox compiler list responded with HTTP ${response.status}.`);
      const data = (await response.json()) as WandboxCompiler[];
      if (!Array.isArray(data)) throw new Error("Wandbox returned an invalid compiler list.");
      compilers = data;
      globalThis.__vidyaWandboxCompilers = { items: data, fetchedAt: Date.now() };
    } catch {
      compilers = [];
    }
  }

  const languageNames: Partial<Record<CodingLanguageId, string[]>> = {
    python: ["python"],
    c: ["c"],
    cpp: ["c++"],
    java: ["java"],
    javascript: ["javascript", "node"],
    sql: ["sql", "sqlite"],
    typescript: ["typescript"],
    php: ["php"],
    bash: ["bash"],
    csharp: ["c#", "csharp", "mono"],
    go: ["go"],
    kotlin: ["kotlin"],
    r: ["r"],
  };
  const expected = languageNames[langId];
  if (!expected) throw new RunnerServiceError(`Wandbox fallback does not support "${langId}".`);

  const match = compilers.find((item) => {
    const language = item.language?.trim().toLowerCase() || "";
    return (
      item.compiler &&
      expected.some((name) => language === name || language.startsWith(`${name} `))
    );
  });
  if (match?.compiler) return match.compiler;

  const knownCompiler: Partial<Record<CodingLanguageId, string>> = {
    python: "cpython-3.13.1",
    c: "gcc-head",
    cpp: "gcc-head",
    java: "openjdk-jdk-21+35",
  };
  const fallback = knownCompiler[langId];
  if (fallback) return fallback;
  throw new RunnerServiceError(`Wandbox has no available ${expected[0]} compiler.`);
}

interface WandboxCompilePayload {
  compiler_output?: string | null;
  compiler_error?: string | null;
  program_output?: string | null;
  program_error?: string | null;
  status?: string | number | null;
  signal?: string | null;
  time?: string | number | null;
  memory?: number | null;
}

async function executeViaWandbox(
  langId: CodingLanguageId,
  code: string,
  stdin: string,
  startedAt: number
): Promise<CodeRunResponse> {
  const compiler = await resolveWandboxCompiler(langId);
  const response = await fetch(`${WANDBOX_BASE_URL}/compile.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ compiler, code, stdin }),
    signal: AbortSignal.timeout(REMOTE_RUNNER_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new RunnerServiceError(`Wandbox responded with HTTP ${response.status}.`, response.status);
  }

  const data = (await response.json()) as WandboxCompilePayload;
  const compileOutput = data.compiler_error ?? data.compiler_output ?? "";
  const stderr = data.program_error ?? "";
  const parsedStatus = typeof data.status === "number" ? data.status : Number(data.status);
  const compileFailed = Boolean(data.compiler_error) || (Number.isFinite(parsedStatus) && parsedStatus !== 0 && !stderr);
  const timedOut = /SIGKILL|TIMEOUT/i.test(data.signal || "");
  const hasRuntimeError = Boolean(stderr) || (Number.isFinite(parsedStatus) && parsedStatus !== 0);
  let status: CodeRunResponse["status"] = "success";
  let statusLabel = "Passed";
  if (compileFailed) {
    status = "compile_error";
    statusLabel = "Compile Error";
  } else if (timedOut) {
    status = "timeout";
    statusLabel = "Timeout";
  } else if (hasRuntimeError) {
    status = "runtime_error";
    statusLabel = "Runtime Error";
  }

  const elapsedSeconds = data.time === undefined || data.time === null ? Number.NaN : Number(data.time);
  const executionTimeMs = Number.isFinite(elapsedSeconds) ? Math.round(elapsedSeconds * 1000) : null;
  return {
    status,
    stdout: data.program_output ?? "",
    stderr,
    compile_output: compileOutput,
    exit_code: status === "success" ? 0 : (Number.isFinite(parsedStatus) ? parsedStatus : 1),
    execution_time_ms: executionTimeMs,
    memory_kb: typeof data.memory === "number" ? data.memory : null,
    status_label: statusLabel,
    runner: "wandbox",
    total_ms: Math.max(1, Math.round(performance.now() - startedAt)),
    cache_hit: false,
  };
}

function canFallbackRunner(error: unknown): boolean {
  if (error instanceof RunnerServiceError) {
    return error.status === 401 || error.status === 502 || (error.status !== undefined && error.status >= 500);
  }
  return (
    error instanceof TypeError ||
    (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError"))
  );
}

function getRunnerErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function POST(req: Request) {
  const startedAt = performance.now();

  let body: {
    language?: unknown;
    code?: unknown;
    stdin?: unknown;
    skipCache?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { status: "error", message: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const requestedLanguage = typeof body.language === "string" ? body.language.trim().toLowerCase() : "";
  const rawLang =
    requestedLanguage === "python3"
      ? "python"
      : requestedLanguage === "node"
        ? "javascript"
        : requestedLanguage;
  if (!rawLang || !SERVER_LANGUAGE_ALLOWLIST.has(rawLang)) {
    return NextResponse.json(
      {
        status: "error",
        code: "UNSUPPORTED_LANGUAGE",
        message:
          "Unsupported server language. HTML/CSS/JS, XML, and JSON run directly in the browser; server languages are c, cpp, python, java, javascript, sql, typescript, php, bash, csharp, go, kotlin, r.",
      },
      { status: 400 }
    );
  }

  const code = typeof body.code === "string" ? body.code : "";
  if (!code.trim()) {
    return NextResponse.json(
      { status: "error", code: "EMPTY_CODE", message: "Code cannot be empty." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    return NextResponse.json(
      { status: "error", code: "PAYLOAD_TOO_LARGE", message: "Code exceeds the 64 KB size limit." },
      { status: 413 }
    );
  }

  const stdin = typeof body.stdin === "string" ? body.stdin : "";
  if (Buffer.byteLength(stdin, "utf8") > MAX_STDIN_BYTES) {
    return NextResponse.json(
      { status: "error", code: "PAYLOAD_TOO_LARGE", message: "Standard input exceeds the 16 KB size limit." },
      { status: 413 }
    );
  }

  const skipCache = body.skipCache === true;
  const userId = await getAuthenticatedUserId().catch(() => null);
  const rateKey = userId || getClientIp(req);
  const rate = await checkRunRateLimit(rateKey);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        status: "error",
        code: "RATE_LIMITED",
        message: `Too many code runs. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      { status: 429 }
    );
  }

  const configuredBaseUrl = process.env.CODE_RUNNER_URL?.trim().replace(/\/+$/, "");
  const provider = (configuredBaseUrl
    ? process.env.CODE_RUNNER_PROVIDER?.trim().toLowerCase() || "judge0"
    : "judge0") as
    | "judge0"
    | "piston";
  const baseUrl = configuredBaseUrl || JUDGE0_CE_BASE_URL;
  const language = rawLang as CodingLanguageId;
  const cacheKey = computeRunCacheKey(provider, baseUrl, rawLang, code, stdin);

  if (!skipCache) {
    const cached = await getCachedRun(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached,
        cache_hit: true,
        total_ms: Math.max(1, Math.round(performance.now() - startedAt)),
      });
    }
  }

  const timeoutMs = REMOTE_RUNNER_TIMEOUT_MS;
  const attempts: { provider: "judge0" | "piston"; baseUrl: string }[] = [
    { provider, baseUrl },
  ];
  if (provider !== "judge0" || baseUrl !== JUDGE0_CE_BASE_URL) {
    attempts.push({ provider: "judge0", baseUrl: JUDGE0_CE_BASE_URL });
  }

  let lastError: unknown = null;
  const runnerFailures: string[] = [];
  for (const attempt of attempts) {
    try {
      const result =
        attempt.provider === "piston"
          ? await executeViaPiston(
              attempt.baseUrl,
              language,
              code,
              stdin,
              timeoutMs,
              startedAt
            )
          : await executeViaJudge0(
              attempt.baseUrl,
              language,
              code,
              stdin,
              timeoutMs,
              startedAt
            );
      if (result.status === "timeout") {
        lastError = new RunnerServiceError(`${attempt.provider} execution exceeded the 5-second timeout.`, 504);
        runnerFailures.push(`${attempt.provider}: execution exceeded the 5-second timeout`);
        continue;
      }
      setCachedRun(cacheKey, result);
      return NextResponse.json(result);
    } catch (error) {
      lastError = error;
      runnerFailures.push(`${attempt.provider}: ${getRunnerErrorMessage(error)}`);
      if (!canFallbackRunner(error)) break;
    }
  }

  try {
    const result = await executeViaWandbox(
      language,
      code,
      stdin,
      startedAt
    );
    if (result.status === "timeout") {
      lastError = new RunnerServiceError("Wandbox execution exceeded the 5-second timeout.", 504);
      runnerFailures.push("Wandbox: execution exceeded the 5-second timeout");
    } else {
      setCachedRun(cacheKey, result);
      return NextResponse.json(result);
    }
  } catch (error) {
    lastError = error;
    runnerFailures.push(`Wandbox: ${getRunnerErrorMessage(error)}`);
  }

  const message = [
    "The remote sandbox is temporarily unavailable.",
    runnerFailures.join(" | ") || getRunnerErrorMessage(lastError || "No external sandbox is available."),
  ]
    .filter(Boolean)
    .join(" ");
  const unavailable: CodeRunResponse = {
    status: "runtime_error",
    stdout: "",
    stderr: message,
    compile_output: "",
    exit_code: 1,
    execution_time_ms: null,
    memory_kb: null,
    status_label: "Runner Unavailable",
    runner: "unavailable",
    total_ms: Math.max(1, Math.round(performance.now() - startedAt)),
    cache_hit: false,
  };
  return NextResponse.json(unavailable);
}
