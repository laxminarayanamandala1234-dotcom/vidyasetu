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

interface Judge0Language {
  id: number;
  name: string;
}

interface ExecCacheEntry {
  value: CodeRunResponse;
  expiresAt: number;
}

declare global {
  var __vidyaJudge0Langs: { items: Judge0Language[]; fetchedAt: number; baseUrl: string } | undefined;
  var __vidyaExecLruCache: Map<string, ExecCacheEntry> | undefined;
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

function computeRunCacheKey(provider: string, lang: string, code: string, stdin: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${provider}\0${lang}\0${code}\0${stdin}`)
    .digest("hex");
  return `coderun:v1:${hash}`;
}

async function getCachedRun(cacheKey: string): Promise<CodeRunResponse | null> {
  const local = lruGet(cacheKey);
  if (local) return local;

  const redis = getRedisClient();
  if (!redis) return null;

  const remote = await withTimeout(
    redis.get<CodeRunResponse>(cacheKey),
    REDIS_OP_TIMEOUT_MS,
    null
  );
  if (remote && (remote.status === "success" || remote.status === "compile_error")) {
    lruSet(cacheKey, remote);
    return remote;
  }
  return null;
}

function setCachedRun(cacheKey: string, value: CodeRunResponse): void {
  // Only cache deterministic completed outcomes (never timeouts or transient runtime failures)
  if (value.status !== "success" && value.status !== "compile_error") return;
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
  const desc = data.status?.description || "Completed";
  let status: CodeRunResponse["status"] = "success";

  if (statusId === 5) status = "timeout";
  else if (statusId === 6) status = "compile_error";
  else if (statusId >= 7 && statusId <= 14) status = "runtime_error";

  const timeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : null;

  return {
    status,
    stdout: data.stdout || "",
    stderr: data.stderr || data.message || "",
    compile_output: data.compile_output || "",
    exit_code: status === "success" ? 0 : 1,
    execution_time_ms: Number.isFinite(timeMs) ? timeMs : null,
    memory_kb: typeof data.memory === "number" ? data.memory : null,
    status_label: status === "success" ? "Passed" : desc,
    runner: "judge0",
    total_ms: totalMs,
    cache_hit: false,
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

    const remaining = Math.max(1000, deadlineMs - Date.now());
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

  return { status: { id: 5, description: "Time Limit Exceeded" } };
}

async function executeViaJudge0(
  baseUrl: string,
  langId: CodingLanguageId,
  code: string,
  stdin: string,
  timeoutMs: number,
  startedAt: number
): Promise<CodeRunResponse | NextResponse> {
  const headers = buildRunnerHeaders();
  const judge0LangId = await resolveJudge0LanguageId(baseUrl, langId, headers, timeoutMs);

  if (!judge0LangId) {
    return NextResponse.json(
      {
        status: "error",
        code: "LANGUAGE_NOT_FOUND",
        message: `Could not resolve Judge0 language ID for "${langId}". Set ${
          getLanguageMeta(langId).judge0EnvOverride || "JUDGE0_LANG_*"
        } in .env.local.`,
      },
      { status: 502 }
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
    return NextResponse.json(
      {
        status: "error",
        code: "RUNNER_ERROR",
        message: `Sandbox runner responded with HTTP ${submitRes.status}.`,
      },
      { status: 502 }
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
  filename: string | undefined,
  timeoutMs: number,
  startedAt: number
): Promise<CodeRunResponse | NextResponse> {
  const meta = getLanguageMeta(langId);
  const runtimeName = meta.pistonName || langId;
  const headers = buildRunnerHeaders();
  const safeName =
    filename && /^[a-zA-Z0-9._-]+$/.test(filename) && filename.endsWith(meta.extension)
      ? filename
      : meta.filename;

  const res = await fetch(`${baseUrl}/execute`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      language: runtimeName,
      version: "*",
      files: [{ name: safeName, content: code }],
      stdin,
      run_timeout: Math.min(timeoutMs, 10000),
      compile_timeout: Math.min(timeoutMs, 10000),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    return NextResponse.json(
      {
        status: "error",
        code: "RUNNER_ERROR",
        message: `Piston runner responded with HTTP ${res.status}.`,
      },
      { status: 502 }
    );
  }

  const data = (await res.json()) as {
    compile?: { stdout?: string; stderr?: string; output?: string; code?: number | null };
    run?: { stdout?: string; stderr?: string; output?: string; code?: number | null; signal?: string | null };
  };

  const compileFailed = data.compile && typeof data.compile.code === "number" && data.compile.code !== 0;
  const timedOut = data.run?.signal === "SIGKILL";
  const runFailed = data.run && typeof data.run.code === "number" && data.run.code !== 0;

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
    stdout: data.run?.stdout || "",
    stderr: data.run?.stderr || "",
    compile_output: data.compile?.stderr || data.compile?.output || "",
    exit_code: compileFailed ? (data.compile?.code ?? 1) : (data.run?.code ?? 0),
    execution_time_ms: null,
    memory_kb: null,
    status_label: statusLabel,
    runner: "piston",
    total_ms: Math.round(performance.now() - startedAt),
    cache_hit: false,
  };
}

export async function POST(req: Request) {
  const startedAt = performance.now();

  let body: {
    language?: unknown;
    code?: unknown;
    stdin?: unknown;
    filename?: unknown;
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

  const rawLang = typeof body.language === "string" ? body.language.trim().toLowerCase() : "";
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
  const filename = typeof body.filename === "string" ? body.filename.trim() : undefined;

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

  const baseUrl = process.env.CODE_RUNNER_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return NextResponse.json(
      {
        status: "error",
        code: "RUNNER_NOT_CONFIGURED",
        message:
          "Server runner is not configured yet. Add CODE_RUNNER_URL (and optional CODE_RUNNER_API_KEY) to .env.local. HTML/CSS/JS, JavaScript, XML, and JSON run directly in your browser right now.",
      },
      { status: 503 }
    );
  }

  const provider = (process.env.CODE_RUNNER_PROVIDER?.trim().toLowerCase() || "judge0") as
    | "judge0"
    | "piston";
  const cacheKey = computeRunCacheKey(provider, rawLang, code, stdin);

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

  const rawTimeout = Number(process.env.CODE_RUNNER_TIMEOUT_MS || "10000");
  const timeoutMs = Number.isFinite(rawTimeout) ? Math.min(Math.max(rawTimeout, 2000), 20000) : 10000;

  try {
    const result =
      provider === "piston"
        ? await executeViaPiston(
            baseUrl,
            rawLang as CodingLanguageId,
            code,
            stdin,
            filename,
            timeoutMs,
            startedAt
          )
        : await executeViaJudge0(
            baseUrl,
            rawLang as CodingLanguageId,
            code,
            stdin,
            timeoutMs,
            startedAt
          );

    if (result instanceof NextResponse) return result;
    setCachedRun(cacheKey, result);
    return NextResponse.json(result);
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    if (isTimeout) {
      const normalized: CodeRunResponse = {
        status: "timeout",
        stdout: "",
        stderr: `Execution timed out after ${timeoutMs}ms.`,
        compile_output: "",
        exit_code: 124,
        execution_time_ms: timeoutMs,
        memory_kb: null,
        status_label: "Timeout",
        runner: provider,
        total_ms: Math.round(performance.now() - startedAt),
        cache_hit: false,
      };
      return NextResponse.json(normalized);
    }
    return NextResponse.json(
      {
        status: "error",
        code: "RUNNER_UNREACHABLE",
        message: "Unable to reach the configured code runner service. Verify CODE_RUNNER_URL.",
      },
      { status: 502 }
    );
  }
}
