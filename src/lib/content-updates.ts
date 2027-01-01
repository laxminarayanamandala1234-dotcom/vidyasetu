import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { ContentUpdate, ContentUpdateSource } from "@/lib/content-update-types";

const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_FEED_ITEMS = 100;
const MAX_TOTAL_ITEMS = 300;
const FEED_TIMEOUT_MS = 8_000;

interface FeedConfig {
  url: string;
  label: string;
  exam_tag: string | null;
  board: string | null;
  subject: string | null;
  source_type: "rss" | "youtube";
}

interface PendingUpdate {
  source_type: ContentUpdateSource;
  external_id: string;
  title: string;
  summary: string;
  url: string | null;
  exam_tag: string | null;
  board: string | null;
  subject: string | null;
  approved: false;
  published_at: string | null;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
  maxNestedTags: 16,
  trimValues: true,
});

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
    const named: Record<string, string> = {
      amp: "&",
      lt: "<",
      gt: ">",
      quot: "\"",
      apos: "'",
      nbsp: " ",
    };
    if (!code.startsWith("#")) return named[code.toLowerCase()] || entity;
    const numeric = code[1]?.toLowerCase() === "x"
      ? Number.parseInt(code.slice(2), 16)
      : Number.parseInt(code.slice(1), 10);
    if (!Number.isInteger(numeric) || numeric <= 0 || numeric > 0x10ffff || (numeric >= 0xd800 && numeric <= 0xdfff)) {
      return "";
    }
    try {
      return String.fromCodePoint(numeric);
    } catch {
      return "";
    }
  });
}

function xmlText(value: unknown): string {
  if (typeof value === "string") return decodeXmlEntities(value);
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return xmlText(value[0]);
  const record = asRecord(value);
  if (!record) return "";
  return xmlText(record["#text"] ?? record.__cdata ?? "");
}

function cleanSummary(value: string): string {
  return decodeXmlEntities(
    value
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2_000);
}

function safeFeedUrl(raw: string): string {
  const url = new URL(raw);
  const hostname = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    isIP(hostname) ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    throw new Error("Feed URLs must use a public HTTPS host.");
  }
  return url.toString();
}

function readConfiguredFeeds(): FeedConfig[] {
  const raw = process.env.OFFICIAL_RSS_FEEDS?.trim();
  if (!raw) return [];
  if (raw.length > 64_000) throw new Error("OFFICIAL_RSS_FEEDS configuration is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("OFFICIAL_RSS_FEEDS must be a JSON array.");
  }
  if (!Array.isArray(parsed) || parsed.length > 20) {
    throw new Error("OFFICIAL_RSS_FEEDS must contain at most 20 feed objects.");
  }
  return parsed.map((value, index) => {
    const entry = asRecord(value);
    if (!entry || typeof entry.url !== "string") {
      throw new Error(`Official feed entry ${index + 1} must include a URL.`);
    }
    return {
      url: safeFeedUrl(entry.url),
      label: typeof entry.label === "string" && entry.label.trim()
        ? entry.label.trim().slice(0, 100)
        : `Official feed ${index + 1}`,
      exam_tag: typeof entry.exam_tag === "string" ? entry.exam_tag.trim().slice(0, 120) || null : null,
      board: typeof entry.board === "string" ? entry.board.trim().slice(0, 120) || null : null,
      subject: typeof entry.subject === "string" ? entry.subject.trim().slice(0, 120) || null : null,
      source_type: "rss" as const,
    };
  });
}

function getConfiguredFeeds(): FeedConfig[] {
  const feeds = readConfiguredFeeds();
  const channelIds = (process.env.YOUTUBE_CHANNEL_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (channelIds.length > 50) throw new Error("YOUTUBE_CHANNEL_IDS may contain at most 50 channel IDs.");
  for (const channelId of channelIds) {
    if (!/^UC[\w-]{20,30}$/.test(channelId)) {
      throw new Error("YOUTUBE_CHANNEL_IDS contains an invalid channel ID.");
    }
    feeds.push({
      url: `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      label: `YouTube channel ${channelId}`,
      exam_tag: null,
      board: null,
      subject: null,
      source_type: "youtube",
    });
  }
  return feeds;
}

async function readBoundedResponse(response: Response): Promise<string> {
  const contentLength = Number(response.headers.get("content-length") || "0");
  if (contentLength > MAX_FEED_BYTES) throw new Error("Feed exceeds the allowed size.");
  if (!response.body) throw new Error("Feed response has no body.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      total += result.value.byteLength;
      if (total > MAX_FEED_BYTES) {
        await reader.cancel();
        throw new Error("Feed exceeds the allowed size.");
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))));
}

async function fetchFeed(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml" },
    });
    if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}.`);
    return await readBoundedResponse(response);
  } finally {
    clearTimeout(timeout);
  }
}

function extractEntries(xml: string): unknown[] {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error("Feed document types and entities are not accepted.");
  const validation = XMLValidator.validate(xml, { allowBooleanAttributes: false });
  if (validation !== true) throw new Error("Feed XML is malformed.");
  const parsed = asRecord(xmlParser.parse(xml));
  if (!parsed) return [];
  const rss = asRecord(parsed.rss);
  const channel = asRecord(rss?.channel);
  const atomFeed = asRecord(parsed.feed);
  const entries = channel?.item ?? atomFeed?.entry;
  return asArray(entries).slice(0, MAX_FEED_ITEMS);
}

function readEntryLink(entry: Record<string, unknown>): string | null {
  const candidates = asArray(entry.link);
  for (const candidate of candidates) {
    const linkRecord = asRecord(candidate);
    const href = linkRecord?.["@_href"];
    const relation = linkRecord?.["@_rel"];
    if (typeof href === "string" && (!relation || relation === "alternate")) {
      return href;
    }
    const text = xmlText(candidate);
    if (text) return text;
  }
  return null;
}

function createPendingUpdate(
  entryValue: unknown,
  feed: FeedConfig
): PendingUpdate | null {
  const entry = asRecord(entryValue);
  if (!entry) return null;
  const title = cleanSummary(xmlText(entry.title)).slice(0, 300);
  const rawSummary = xmlText(
    entry.description ??
    entry.summary ??
    entry["content:encoded"] ??
    asRecord(entry["media:group"])?.["media:description"] ??
    ""
  );
  const summary = cleanSummary(rawSummary);
  const link = readEntryLink(entry);
  let safeLink: string | null = null;
  if (link) {
    try {
      const parsedUrl = new URL(link);
      if (
        (parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:") &&
        !parsedUrl.username &&
        !parsedUrl.password
      ) {
        safeLink = parsedUrl.toString().slice(0, 2_000);
      }
    } catch {
      safeLink = null;
    }
  }
  const rawId = xmlText(entry["yt:videoId"] ?? entry.guid ?? entry.id) || safeLink;
  if (!rawId || !title) return null;
  const externalId = createHash("sha256")
    .update(`${feed.source_type}:${rawId}`)
    .digest("hex");
  const publishedText = xmlText(entry.pubDate ?? entry.published ?? entry.updated);
  const publishedTimestamp = publishedText ? Date.parse(publishedText) : Number.NaN;
  return {
    source_type: feed.source_type,
    external_id: externalId,
    title,
    summary,
    url: safeLink,
    exam_tag: feed.exam_tag,
    board: feed.board,
    subject: feed.subject,
    approved: false,
    published_at: Number.isFinite(publishedTimestamp) ? new Date(publishedTimestamp).toISOString() : null,
  };
}

export interface SyncUpdatesResult {
  status: number;
  body: {
    ok: boolean;
    fetched?: number;
    inserted?: number;
    duplicates?: number;
    failedSources?: string[];
    error?: string;
    message?: string;
  };
}

export async function syncOfficialUpdates(): Promise<SyncUpdatesResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { status: 503, body: { ok: false, error: "Supabase is not configured." } };
  }

  let feeds: FeedConfig[];
  try {
    feeds = getConfiguredFeeds();
  } catch (error) {
    return {
      status: 503,
      body: { ok: false, error: error instanceof Error ? error.message : "Official feed configuration is invalid." },
    };
  }
  if (feeds.length === 0) {
    return { status: 200, body: { ok: true, fetched: 0, inserted: 0, duplicates: 0, message: "No official feeds are configured." } };
  }

  const records: PendingUpdate[] = [];
  const failedSources: string[] = [];
  for (const feed of feeds) {
    try {
      const xml = await fetchFeed(feed.url);
      for (const entry of extractEntries(xml)) {
        const record = createPendingUpdate(entry, feed);
        if (record) records.push(record);
        if (records.length >= MAX_TOTAL_ITEMS) break;
      }
    } catch (error) {
      console.warn(`[VidyaSetu] Official update feed failed (${feed.label}):`, error instanceof Error ? error.message : String(error));
      failedSources.push(feed.label);
    }
    if (records.length >= MAX_TOTAL_ITEMS) break;
  }

  if (records.length === 0) {
    return {
      status: 200,
      body: {
        ok: failedSources.length === 0,
        fetched: 0,
        inserted: 0,
        duplicates: 0,
        ...(failedSources.length ? { failedSources } : {}),
      },
    };
  }

  const { data, error } = await supabase
    .from("content_updates")
    .upsert(records, { onConflict: "external_id", ignoreDuplicates: true })
    .select("id");
  if (error) {
    console.error("[VidyaSetu] Could not store official updates:", error.message);
    return {
      status: 503,
      body: { ok: false, error: "Could not store updates. Apply supabase/updates_schema.sql and verify Supabase configuration." },
    };
  }
  const inserted = data?.length || 0;
  return {
    status: 200,
    body: {
      ok: failedSources.length === 0,
      fetched: records.length,
      inserted,
      duplicates: Math.max(0, records.length - inserted),
      ...(failedSources.length ? { failedSources } : {}),
    },
  };
}

export async function getApprovedContentUpdates(): Promise<{
  configured: boolean;
  items: ContentUpdate[];
}> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { configured: false, items: [] };
  const { data, error } = await supabase
    .from("content_updates")
    .select("id,source_type,external_id,title,summary,url,exam_tag,board,subject,approved,published_at,created_at")
    .eq("approved", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.error("[VidyaSetu] Could not load approved updates:", error.message);
    return { configured: false, items: [] };
  }
  return { configured: true, items: (data || []) as ContentUpdate[] };
}

export function makeExternalId(source: ContentUpdateSource, externalId: string): string {
  return createHash("sha256").update(`${source}:${externalId}`).digest("hex");
}

export async function insertPendingContentUpdate(
  record: Omit<PendingUpdate, "approved">
): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { ok: false, error: "Supabase is not configured." };
  const { data, error } = await supabase
    .from("content_updates")
    .upsert({ ...record, approved: false }, { onConflict: "external_id", ignoreDuplicates: true })
    .select("id");
  if (error) {
    console.error("[VidyaSetu] Could not store pending social update:", error.message);
    return { ok: false, error: "Could not store the update." };
  }
  return { ok: true, duplicate: !data?.length };
}
