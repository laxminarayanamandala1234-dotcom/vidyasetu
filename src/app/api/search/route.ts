import { NextResponse } from "next/server";
import { ensureUserProfile, getAuthenticatedUserId } from "@/lib/auth";
import { getTopicNoteContent } from "@/data/notes-content";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { redisGetJson, redisSetJson } from "@/lib/redis";
import {
  buildSearchCacheKey,
  isValidGroundableAnswer,
  querySupabaseNotes,
  querySupabaseSuggestions,
  resolveSearchScope,
  upsertNoteToSupabase,
} from "@/lib/search-helpers";
import {
  performLiveWebSearch,
  searchLocalSyllabus,
  type DualSearchResponse,
  type NoteSourceType,
  type SearchResultItem,
} from "@/lib/web-search";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const query = (url.searchParams.get("q") || "").trim();
  if (!query) {
    return NextResponse.json(
      { status: "error", error: "Query parameter q is required." },
      { status: 400 }
    );
  }

  const userId = await getAuthenticatedUserId();
  const rate = await checkRateLimit(`search:${userId || getClientIp(req)}`, 30, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { status: "error", error: `Search rate limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const skipFallback = url.searchParams.get("skip_fallback") === "true";
  const profile = userId ? ensureUserProfile({ userId }) : null;
  const scope = resolveSearchScope((key) => url.searchParams.get(key), profile);
  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  const cacheKey = buildSearchCacheKey(scope, query);

  // TIER 1: Upstash Redis Cache
  const cached = await redisGetJson<DualSearchResponse>(cacheKey);
  if (cached && cached.status === "success") {
    return NextResponse.json({
      ...cached,
      tier: "cache",
      cache_hit: true,
    });
  }

  // TIER 2: Supabase PostgreSQL Scoped Full-Text Search
  const dbLookup = await querySupabaseNotes(scope, query, 20);
  if (dbLookup.available && dbLookup.results.length > 0) {
    const localHits = searchLocalSyllabus(query, scope.effectiveProfile, scope.mode, 6);
    const response: DualSearchResponse = {
      status: "success",
      tier: "database",
      cache_hit: false,
      total_results: dbLookup.results.length,
      results: dbLookup.results,
      suggestions: [],
      grounding_links: [],
      query,
      googleSearchUrl,
      localHits,
      webAnswer: "",
      webResults: [],
      provider: "Supabase Scoped FTS",
    };

    await redisSetJson(cacheKey, response, 3600);
    return NextResponse.json(response);
  }

  // Typo suggestions from Supabase when Tier 2 returned 0 matches
  const suggestions = dbLookup.available ? await querySupabaseSuggestions(scope, query, 5) : [];

  // Local Syllabus Fallback when Supabase is not configured or unreachable
  const localHits = searchLocalSyllabus(query, scope.effectiveProfile, scope.mode, 8);
  const localResults: SearchResultItem[] = localHits.map((hit) => {
    const note = getTopicNoteContent(hit.topicId);
    const body = note
      ? `${note.highYieldSummary}\n\nDefinition: ${note.concise5Mark.definition}`
      : hit.subtopics.join(" • ");
    return {
      id: hit.topicId,
      title: hit.topicTitle,
      board: scope.board,
      stream: scope.stream,
      class_or_year: scope.class_or_year,
      semester: scope.semester,
      subject: hit.subjectName,
      unit: hit.unitTitle,
      topic: hit.subtopics.join(" • "),
      preview_text: body.slice(0, 500),
      body_text: body,
      key_points: note?.concise5Mark.keyPoints.slice(0, 5) || hit.subtopics,
      source_type: "verified_syllabus",
      tags: [hit.subjectCode.toLowerCase()],
      file_url: null,
      subject_id: hit.subjectId,
      subject_code: hit.subjectCode,
      topic_id: hit.topicId,
    };
  });

  // If Supabase is unavailable and we have local syllabus matches, return them + optional live web grounding
  if (!dbLookup.available && localResults.length > 0) {
    const web = skipFallback
      ? { webAnswer: "", webResults: [], provider: "Local Syllabus" }
      : await performLiveWebSearch(query);

    const response: DualSearchResponse = {
      status: "success",
      tier: "local_fallback",
      cache_hit: false,
      total_results: localResults.length,
      results: localResults,
      suggestions,
      grounding_links: web.webResults,
      query,
      googleSearchUrl,
      localHits,
      webAnswer: web.webAnswer,
      webResults: web.webResults,
      provider: web.provider,
    };

    if (!skipFallback && (localResults.length > 0 || isValidGroundableAnswer(web.webAnswer))) {
      await redisSetJson(cacheKey, response, 1800);
    }
    return NextResponse.json(response);
  }

  // If client explicitly opted out of Tier 3 fallback
  if (skipFallback) {
    return NextResponse.json({
      status: "success",
      tier: dbLookup.available ? "database" : "local_fallback",
      cache_hit: false,
      total_results: 0,
      results: [],
      suggestions,
      grounding_links: [],
      query,
      googleSearchUrl,
      localHits: [],
      webAnswer: "",
      webResults: [],
      provider: dbLookup.available ? "Supabase Scoped FTS" : "Local Syllabus",
    } satisfies DualSearchResponse);
  }

  // TIER 3: Web Grounding / AI Fallback (+ Safe Auto-Save into Supabase)
  const web = await performLiveWebSearch(query);
  const validWebAnswer = isValidGroundableAnswer(web.webAnswer);
  const sourceType: NoteSourceType =
    web.webResults.length > 0 || /google|wikipedia|duckduckgo|serper/i.test(web.provider)
      ? "web_grounded"
      : "ai_generated";

  const fallbackResults: SearchResultItem[] = validWebAnswer
    ? [
        {
          id: `fallback-${Date.now()}`,
          title: query,
          board: scope.board || "GENERAL",
          stream: scope.stream || "",
          class_or_year: scope.class_or_year || "GENERAL",
          semester: scope.semester || "",
          subject: scope.subject || "General Study",
          unit: scope.unit || (sourceType === "web_grounded" ? "Web Grounded Answer" : "AI Generated Note"),
          topic: query,
          preview_text: web.webAnswer.slice(0, 500),
          body_text: web.webAnswer,
          key_points: web.webResults.slice(0, 4).map((w) => `${w.title} (${w.source})`),
          source_type: sourceType,
          tags: [sourceType, scope.lang],
          file_url: null,
        },
      ]
    : [];

  if (validWebAnswer && dbLookup.available) {
    // Auto-save valid Tier 3 result so subsequent identical searches hit Tier 1 / Tier 2
    await upsertNoteToSupabase({
      title: query,
      board: scope.board || "GENERAL",
      stream: scope.stream || "",
      class_or_year: scope.class_or_year || "GENERAL",
      semester: scope.semester || "",
      subject: scope.subject || "General Study",
      unit: scope.unit || (sourceType === "web_grounded" ? "Web Grounded Notes" : "AI Generated Notes"),
      topic: query,
      body_text: web.webAnswer,
      key_points: web.webResults.slice(0, 4).map((w) => w.title),
      source_type: sourceType,
      tags: [sourceType, scope.lang],
      file_url: null,
    });
  }

  const response: DualSearchResponse = {
    status: "success",
    tier: "web_ai_fallback",
    cache_hit: false,
    total_results: fallbackResults.length,
    results: fallbackResults,
    suggestions,
    grounding_links: web.webResults,
    query,
    googleSearchUrl,
    localHits,
    webAnswer: web.webAnswer,
    webResults: web.webResults,
    provider: web.provider,
  };

  // Never cache empty or offline fallback error strings
  if (validWebAnswer) {
    await redisSetJson(cacheKey, response, 3600);
  }

  return NextResponse.json(response);
}
