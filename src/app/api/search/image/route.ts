import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";
import { getTopicNoteContent } from "@/data/notes-content";
import { checkRateLimit } from "@/lib/rate-limit";
import { redisGetJson, redisSetJson } from "@/lib/redis";
import {
  buildImageScopeSegment,
  querySupabaseNotes,
  resolveSearchScope,
  upsertNoteToSupabase,
} from "@/lib/search-helpers";
import { analyzeStudyImage, getActiveVisionProvider } from "@/lib/vision";
import { searchLocalSyllabus, type SearchResultItem, type WebSearchResult } from "@/lib/web-search";

export const runtime = "nodejs";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export interface ImageSearchResponse {
  status: "success";
  tier: "vision_ai" | "cache";
  cache_hit: boolean;
  readable: boolean;
  extracted_text: string;
  detected_subject: string;
  detected_topic: string;
  is_question: boolean;
  answer: {
    title: string;
    solution_markdown: string;
    key_points: string[];
    source_type: "ai_generated";
  };
  related_notes: SearchResultItem[];
  grounding_links: WebSearchResult[];
  suggestions: string[];
  provider?: string;
  model?: string;
}

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId();
  const rate = checkRateLimit(`imgsearch:${userId || "anon"}`, 15, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { status: "error", message: `Image search rate limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { status: "error", message: "Invalid multipart form-data upload." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("image") || formData.get("file");
  if (!fileEntry || !(fileEntry instanceof File) || fileEntry.size === 0) {
    return NextResponse.json(
      { status: "error", message: "Please attach an image (JPEG, PNG, or WebP)." },
      { status: 400 }
    );
  }

  const mimeType = (fileEntry.type || "").toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      {
        status: "error",
        message: "Unsupported image format. Only JPEG, PNG, and WebP photos are allowed.",
      },
      { status: 400 }
    );
  }

  if (fileEntry.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        status: "error",
        message: "Image exceeds the 8 MB limit. Please crop or compress the photo and try again.",
      },
      { status: 413 }
    );
  }

  const profile = userId ? getProfileByUserId(userId) : null;
  const scope = resolveSearchScope((key) => {
    const val = formData.get(key);
    return typeof val === "string" ? val : null;
  }, profile);
  const hint = String(formData.get("hint") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

  let imageBuffer: Buffer | null = Buffer.from(await fileEntry.arrayBuffer());
  const hash = crypto
    .createHash("sha256")
    .update(imageBuffer)
    .update(`|${buildImageScopeSegment(scope)}|${hint.toLowerCase()}|${scope.lang}`)
    .digest("hex");
  const cacheKey = `imgsearch:v1:${buildImageScopeSegment(scope)}:${hash}`;

  // Tier 1: Redis cache (saves Vision API quota on duplicate uploads)
  const cached = await redisGetJson<ImageSearchResponse>(cacheKey);
  if (cached && cached.status === "success") {
    imageBuffer = null;
    return NextResponse.json({
      ...cached,
      tier: "cache",
      cache_hit: true,
    });
  }

  // Ensure Vision provider is configured before doing work
  const visionInfo = getActiveVisionProvider();
  if (!visionInfo.provider || !visionInfo.model) {
    imageBuffer = null;
    return NextResponse.json(
      {
        status: "error",
        message:
          "Image search is not configured. Add GEMINI_API_KEY (or GROQ_API_KEY) to server env.",
      },
      { status: 503 }
    );
  }

  let analysis;
  try {
    analysis = await analyzeStudyImage({
      imageBuffer,
      mimeType,
      board: scope.board,
      stream: scope.stream,
      classOrYear: scope.class_or_year,
      semester: scope.semester,
      subject: scope.subject,
      unit: scope.unit,
      hint,
      lang: scope.lang,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "VISION_NOT_CONFIGURED") {
      return NextResponse.json(
        {
          status: "error",
          message:
            "Image search is not configured. Add GEMINI_API_KEY (or GROQ_API_KEY) to server env.",
        },
        { status: 503 }
      );
    }
    console.error("[VidyaSetu] Vision analysis failed:", msg);
    return NextResponse.json(
      {
        status: "error",
        message: "Could not analyze the uploaded photo right now. Please try again.",
      },
      { status: 502 }
    );
  } finally {
    // Discard uploaded photo buffer immediately — never persist user images to disk or DB
    imageBuffer = null;
  }

  let relatedNotes: SearchResultItem[] = [];
  const lookupQuery = [
    analysis.detected_topic,
    ...analysis.search_keywords.slice(0, 4),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  if (analysis.readable && lookupQuery) {
    const dbLookup = await querySupabaseNotes(scope, lookupQuery, 5);
    if (dbLookup.available && dbLookup.results.length > 0) {
      relatedNotes = dbLookup.results;
    } else {
      const localHits = searchLocalSyllabus(lookupQuery, scope.effectiveProfile, scope.mode, 5);
      relatedNotes = localHits.map((hit) => {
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
    }

    // Safely persist clean conceptual study notes (never blurry photos or private questions)
    if (
      !analysis.is_question &&
      analysis.detected_topic &&
      analysis.solution_markdown.length >= 40
    ) {
      await upsertNoteToSupabase({
        title: analysis.answer_title || analysis.detected_topic,
        board: scope.board || "GENERAL",
        stream: scope.stream || "",
        class_or_year: scope.class_or_year || "GENERAL",
        semester: scope.semester || "",
        subject: scope.subject || analysis.detected_subject || "General Study",
        unit: scope.unit || analysis.detected_topic,
        topic: analysis.detected_topic,
        body_text: analysis.solution_markdown,
        key_points: analysis.key_points,
        source_type: "ai_generated",
        tags: ["ai_vision", scope.lang, ...analysis.search_keywords.slice(0, 5)],
        file_url: null,
      });
    }
  }

  const googleQuery = analysis.detected_topic || analysis.search_keywords.join(" ") || analysis.extracted_text.slice(0, 120);
  const groundingLinks: WebSearchResult[] =
    analysis.readable && googleQuery
      ? [
          {
            title: `Search "${googleQuery.slice(0, 60)}" on Google`,
            snippet: "Open live web results and references for this topic.",
            url: `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}`,
            source: "Google Search",
          },
        ]
      : [];

  const responsePayload: ImageSearchResponse = {
    status: "success",
    tier: "vision_ai",
    cache_hit: false,
    readable: analysis.readable,
    extracted_text: analysis.extracted_text,
    detected_subject: analysis.detected_subject,
    detected_topic: analysis.detected_topic,
    is_question: analysis.is_question,
    answer: {
      title: analysis.answer_title,
      solution_markdown: analysis.solution_markdown,
      key_points: analysis.key_points,
      source_type: "ai_generated",
    },
    related_notes: relatedNotes,
    grounding_links: groundingLinks,
    suggestions: analysis.search_keywords.slice(0, 4),
    provider: analysis.provider,
    model: analysis.model,
  };

  if (analysis.readable && analysis.solution_markdown) {
    await redisSetJson(cacheKey, responsePayload, 3600);
  }

  return NextResponse.json(responsePayload);
}
