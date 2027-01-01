import { getTopicNoteContent } from "@/data/notes-content";
import { getScopedSubjects, SYLLABUS_CATALOG } from "@/data/syllabus-catalog";
import type { StudentProfile, SyllabusMode, SyllabusSubject } from "./types";
import { getGeminiClient } from "./vision";

export type NoteSourceType = "verified_syllabus" | "web_grounded" | "ai_generated" | "student_upload";
export type SearchTier = "cache" | "database" | "local_fallback" | "web_ai_fallback";

export interface SearchResultItem {
  id: string;
  title: string;
  board: string;
  stream: string;
  class_or_year: string;
  semester: string;
  subject: string;
  unit: string;
  topic: string;
  preview_text: string;
  body_text: string;
  key_points: string[];
  source_type: NoteSourceType;
  tags: string[];
  file_url: string | null;
  created_at?: string;
  subject_id?: string;
  subject_code?: string;
  topic_id?: string;
}

export interface LocalSearchHit {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  topicId: string;
  unitTitle: string;
  topicTitle: string;
  subtopics: string[];
  notePreview?: string;
  score: number;
}

export interface WebSearchResult {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export interface DualSearchResponse {
  status: "success";
  tier: SearchTier;
  cache_hit: boolean;
  total_results: number;
  results: SearchResultItem[];
  suggestions: string[];
  grounding_links: WebSearchResult[];
  // Backward-compatible fields consumed by existing UI & callers
  query: string;
  googleSearchUrl: string;
  localHits: LocalSearchHit[];
  webAnswer: string;
  webResults: WebSearchResult[];
  provider: string;
}

export function searchLocalSyllabus(
  query: string,
  profile?: Partial<StudentProfile> | null,
  mode: SyllabusMode = "academic",
  limit = 6
): LocalSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const pool: SyllabusSubject[] =
    profile && profile.stream
      ? getScopedSubjects(
          {
            stream: profile.stream,
            schoolBoard: profile.schoolBoard || "TS",
            schoolClass: profile.schoolClass || "10",
            interBoard: profile.interBoard || "TGBIE",
            interYear: profile.interYear || "1",
            interGroup: profile.interGroup || "MPC",
            engRegulation: profile.engRegulation || "JNTUH-R25",
            engYear: profile.engYear || "1",
            engSemester: profile.engSemester || "1",
            engBranch: profile.engBranch || "CSE",
            competitiveTrack: profile.competitiveTrack || "none",
          },
          mode
        )
      : SYLLABUS_CATALOG;

  const words = q
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}_-]+/gu, ""))
    .filter((w) => w.length >= 2);

  const hits: LocalSearchHit[] = [];

  for (const subject of pool) {
    for (const topic of subject.topics) {
      let score = 0;
      const titleLower = topic.title.toLowerCase();
      const unitLower = topic.unitTitle.toLowerCase();
      const subLower = topic.subtopics.join(" ").toLowerCase();
      const subjLower = `${subject.name} ${subject.code}`.toLowerCase();
      const note = getTopicNoteContent(topic.id);
      const noteTextLower = note
        ? `${note.highYieldSummary} ${note.concise5Mark.definition} ${note.concise5Mark.formulaOrSyntax} ${note.concise5Mark.keyPoints.join(" ")}`.toLowerCase()
        : "";

      if (titleLower.includes(q)) score += 12;
      if (subLower.includes(q)) score += 8;
      if (subjLower.includes(q)) score += 5;
      if (noteTextLower.includes(q)) score += 4;

      for (const word of words) {
        if (titleLower.includes(word)) score += 4;
        if (subLower.includes(word)) score += 3;
        if (unitLower.includes(word)) score += 2;
        if (subjLower.includes(word)) score += 2;
        if (noteTextLower.includes(word)) score += 1;
      }

      if (score > 0) {
        hits.push({
          subjectId: subject.id,
          subjectCode: subject.code,
          subjectName: subject.name,
          topicId: topic.id,
          unitTitle: topic.unitTitle,
          topicTitle: topic.title,
          subtopics: topic.subtopics,
          notePreview: note?.concise5Mark.formulaOrSyntax || note?.highYieldSummary,
          score,
        });
      }
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function truncateAtSentenceBoundary(text: string, maxChars = 600): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars);
  const lastPeriod = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  if (lastPeriod >= Math.floor(maxChars * 0.45)) {
    return slice.slice(0, lastPeriod + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim() + ".";
}

function isOffTargetWebResult(originalQuery: string, title: string, snippet: string): boolean {
  const qLower = originalQuery.toLowerCase();
  const hay = `${title} ${snippet}`.toLowerCase();

  // Prevent narrow OS brand/disambiguation hits for general "what is os" / "operating system"
  if (/\b(os|operating system)\b/i.test(qLower) && !/\b(macos|ios|windows|android|os\/2|linux)\b/i.test(qLower)) {
    if (/\b(macos|ios|os\/2|iphone|apple inc|album|village|commune|municipality|surname)\b/i.test(hay)) {
      return true;
    }
  }
  if (/\b(disambiguation|may refer to)\b/i.test(hay)) {
    return true;
  }
  return false;
}

export async function performLiveWebSearch(
  query: string,
  options?: { disambiguatedQuery?: string; originalQuery?: string }
): Promise<{
  webAnswer: string;
  webResults: WebSearchResult[];
  provider: string;
}> {
  const rawOriginal = (options?.originalQuery || query).trim();
  const cleanQuery = (options?.disambiguatedQuery || query).trim();
  if (!cleanQuery) {
    return { webAnswer: "", webResults: [], provider: "none" };
  }

  // 1. Optional Google Gemini (@google/genai) with Google Search Grounding (never retired 2.0/1.5 models)
  const geminiClient = getGeminiClient();
  if (geminiClient) {
    try {
      const modelName =
        process.env.GEMINI_MODEL?.trim() ||
        process.env.VISION_MODEL?.trim() ||
        "gemini-3.5-flash-lite";
      const resp = await geminiClient.models.generateContent({
        model: modelName,
        contents: `Give a clear, accurate student-friendly explanation with key definitions, formulas, and concise bullet points for: ${cleanQuery}`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      const text = (resp.text || "").trim();
      const chunks =
        (resp.candidates?.[0]?.groundingMetadata?.groundingChunks as
          | { web?: { uri?: string; title?: string } }[]
          | undefined) || [];
      const webResults: WebSearchResult[] = chunks
        .filter((c) => c.web?.uri)
        .slice(0, 4)
        .map((c) => ({
          title: c.web?.title || "Google Grounded Source",
          snippet: "Verified source via Google Search grounding.",
          url: c.web!.uri!,
          source: "Google Search",
        }));

      if (text) {
        return { webAnswer: text, webResults, provider: "Google Search (Gemini Grounded)" };
      }
    } catch {
      // Fall through to Serper / Wikipedia + DuckDuckGo
    }
  }

  // 2. Optional Serper Google Search API
  const serperKey = process.env.SERPER_API_KEY;
  if (serperKey) {
    try {
      const resp = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": serperKey,
        },
        body: JSON.stringify({ q: cleanQuery, num: 4 }),
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          answerBox?: { answer?: string; snippet?: string };
          organic?: { title?: string; link?: string; snippet?: string }[];
        };
        const results: WebSearchResult[] = (data.organic || []).slice(0, 4).map((o) => ({
          title: o.title || "Google Result",
          snippet: o.snippet || "",
          url: o.link || `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`,
          source: "Google (Serper)",
        }));
        const answer = data.answerBox?.answer || data.answerBox?.snippet || results[0]?.snippet || "";
        if (answer || results.length > 0) {
          return { webAnswer: answer, webResults: results, provider: "Google Search (Serper)" };
        }
      }
    } catch {
      // Fall through to free live Wikipedia + DuckDuckGo APIs
    }
  }

  // 3. Zero-key Live Web Search (Wikipedia Search/Summary API + DuckDuckGo Instant Answer API)
  const webResults: WebSearchResult[] = [];
  let webAnswer = "";

  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery
    )}&utf8=1&format=json&srlimit=3`;
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      cleanQuery
    )}&format=json&no_html=1&skip_disambig=1`;

    const [wikiRes, ddgRes] = await Promise.allSettled([
      fetch(wikiUrl, { signal: AbortSignal.timeout(4500) }),
      fetch(ddgUrl, { signal: AbortSignal.timeout(4500) }),
    ]);

    if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
      const ddg = (await ddgRes.value.json()) as {
        AbstractText?: string;
        AbstractURL?: string;
        Heading?: string;
        Answer?: string;
      };
      if (ddg.AbstractText && !isOffTargetWebResult(rawOriginal, ddg.Heading || "", ddg.AbstractText)) {
        webAnswer = truncateAtSentenceBoundary(ddg.AbstractText, 650);
        if (ddg.AbstractURL) {
          webResults.push({
            title: ddg.Heading || cleanQuery,
            snippet: truncateAtSentenceBoundary(ddg.AbstractText, 240),
            url: ddg.AbstractURL,
            source: "DuckDuckGo / Encyclopedia",
          });
        }
      } else if (ddg.Answer && !isOffTargetWebResult(rawOriginal, ddg.Heading || "", String(ddg.Answer))) {
        webAnswer = truncateAtSentenceBoundary(String(ddg.Answer), 650);
      }
    }

    if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
      const wiki = (await wikiRes.value.json()) as {
        query?: { search?: { title: string; snippet: string; pageid: number }[] };
      };
      const items = (wiki.query?.search || []).filter(
        (item) => !isOffTargetWebResult(rawOriginal, item.title, item.snippet.replace(/<[^>]+>/g, ""))
      );
      for (const item of items) {
        const cleanSnippet = item.snippet.replace(/<[^>]+>/g, "");
        webResults.push({
          title: item.title,
          snippet: cleanSnippet,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`,
          source: "Wikipedia",
        });
      }

      if (!webAnswer && items[0]) {
        try {
          const summaryRes = await fetch(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
              items[0].title.replace(/\s+/g, "_")
            )}`,
            { signal: AbortSignal.timeout(3500) }
          );
          if (summaryRes.ok) {
            const sumJson = (await summaryRes.json()) as { extract?: string };
            if (sumJson.extract && !isOffTargetWebResult(rawOriginal, items[0].title, sumJson.extract)) {
              webAnswer = truncateAtSentenceBoundary(sumJson.extract, 650);
            }
          }
        } catch {
          webAnswer = truncateAtSentenceBoundary(items[0].snippet.replace(/<[^>]+>/g, ""), 400);
        }
      }
    }
  } catch {
    // Network unavailable or blocked
  }

  return {
    webAnswer:
      webAnswer ||
      `No instant web summary was returned offline. Use the matched VidyaSetu syllabus topics or click "Open in Google Search" for live browser results on "${cleanQuery}".`,
    webResults,
    provider: webResults.length > 0 ? "Live Web (Wikipedia + DuckDuckGo)" : "Local + Google Link",
  };
}

export async function runDualSearch(params: {
  query: string;
  profile?: Partial<StudentProfile> | null;
  mode?: SyllabusMode;
}): Promise<DualSearchResponse> {
  const { query, profile, mode = "academic" } = params;
  const localHits = searchLocalSyllabus(query, profile, mode, 6);
  const web = await performLiveWebSearch(query);

  const results: SearchResultItem[] = localHits.map((hit) => {
    const note = getTopicNoteContent(hit.topicId);
    const body = note
      ? `${note.highYieldSummary}\n\nDefinition: ${note.concise5Mark.definition}`
      : hit.subtopics.join(" • ");
    return {
      id: hit.topicId,
      title: hit.topicTitle,
      board: profile?.stream === "school" ? (profile.schoolBoard === "AP" ? "AP_SCERT" : profile.schoolBoard === "CBSE" || profile.schoolBoard === "ICSE" ? profile.schoolBoard : "TG_SCERT") : profile?.stream === "inter" ? (profile.interBoard || "TGBIE") : mode === "competitive" ? "COMPETITIVE" : (profile?.engRegulation || "JNTUH_R25"),
      stream: mode === "competitive" ? "competitive" : profile?.stream || "",
      class_or_year: profile?.stream === "school" ? String(profile.schoolClass || "") : profile?.stream === "inter" ? String(profile.interYear || "") : String(profile?.engYear || ""),
      semester: profile?.stream === "engineering" ? String(profile.engSemester || "") : "",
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

  return {
    status: "success",
    tier: localHits.length > 0 ? "local_fallback" : "web_ai_fallback",
    cache_hit: false,
    total_results: results.length,
    results,
    suggestions: [],
    grounding_links: web.webResults,
    query,
    googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    localHits,
    webAnswer: web.webAnswer,
    webResults: web.webResults,
    provider: web.provider,
  };
}
