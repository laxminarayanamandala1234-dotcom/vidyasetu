import { getSupabaseAdmin, normalizeScopeBoard, normalizeScopeClassOrYear } from "./supabase";
import {
  BTECH_BRANCHES,
  COMPETITIVE_EXAM_DEFINITIONS,
  ENGINEERING_REGULATION_OPTIONS,
  INTER_GROUPS,
} from "@/data/academic-catalog";
import type {
  InterBoard,
  SchoolBoard,
  StreamType,
  StudentProfile,
  SyllabusMode,
} from "./types";
import type { NoteSourceType, SearchResultItem } from "./web-search";

export interface NormalizedSearchScope {
  board: string;
  stream: string;
  class_or_year: string;
  semester: string;
  subject: string;
  unit: string;
  lang: string;
  mode: SyllabusMode;
  effectiveProfile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "engBranch"
    | "competitiveTrack"
  >;
}

function cleanParam(val: string | null | undefined, maxLen = 120): string {
  return String(val || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function normalizeCacheSegment(val: string): string {
  return val.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "_") || "_";
}

function isOneOf<T extends string>(value: string, options: readonly T[]): value is T {
  return (options as readonly string[]).includes(value);
}

export function resolveSearchScope(
  getter: (key: string) => string | null | undefined,
  profile?: StudentProfile | null
): NormalizedSearchScope {
  const rawMode = cleanParam(getter("mode")).toLowerCase();
  const mode: SyllabusMode = rawMode === "competitive" ? "competitive" : "academic";

  const rawStream = cleanParam(getter("stream")).toLowerCase();
  const rawBoard = cleanParam(getter("board"));
  const rawClassOrYear = cleanParam(getter("class_or_year"));
  const rawSemester = cleanParam(getter("semester"));
  const subject = cleanParam(getter("subject"), 160);
  const unit = cleanParam(getter("unit"), 160);
  const rawLang = cleanParam(getter("lang") || profile?.preferredLanguage || "en", 10).toLowerCase();
  const lang = rawLang === "te" || rawLang === "hi" ? rawLang : "en";

  const streamType: StreamType =
    rawStream === "school" || rawStream === "inter" || rawStream === "engineering"
      ? rawStream
      : profile?.stream || "engineering";

  const requestedSchoolBoard = cleanParam(getter("schoolBoard")).toUpperCase();
  const normalizedRawBoard = rawBoard.toUpperCase().replace(/-/g, "_");
  const profileSchoolBoard = profile?.schoolBoard || "TS";
  const schoolBoard: SchoolBoard =
    requestedSchoolBoard === "CBSE" || normalizedRawBoard === "CBSE"
      ? "CBSE"
      : requestedSchoolBoard === "ICSE" || normalizedRawBoard === "ICSE"
        ? "ICSE"
        : requestedSchoolBoard === "AP" || normalizedRawBoard === "AP_SCERT"
          ? "AP"
          : requestedSchoolBoard === "TS" || normalizedRawBoard === "TG_SCERT"
            ? "TS"
            : isOneOf(profileSchoolBoard, ["TS", "AP", "CBSE", "ICSE"])
              ? profileSchoolBoard
              : "TS";

  const interBoardCandidate =
    cleanParam(getter("interBoard")).toUpperCase() === "BIEAP" || rawBoard.toUpperCase() === "BIEAP"
      ? "BIEAP"
      : cleanParam(getter("interBoard")).toUpperCase() === "TGBIE" || rawBoard.toUpperCase() === "TGBIE"
      ? "TGBIE"
      : profile?.interBoard || "TGBIE";
  const interBoard: InterBoard = isOneOf(interBoardCandidate, ["BIEAP", "TGBIE"]) ? interBoardCandidate : "TGBIE";

  const requestedInterGroup = cleanParam(getter("interGroup")).toUpperCase();
  const requestedEngRegulation = cleanParam(getter("engRegulation"));
  const requestedEngBranch = cleanParam(getter("engBranch")).toUpperCase();
  const requestedCompetitiveTrack = cleanParam(getter("competitiveTrack")).toLowerCase();
  const requestedSchoolClass = cleanParam(getter("schoolClass") || (streamType === "school" ? rawClassOrYear : ""));
  const requestedInterYear = cleanParam(getter("interYear") || (streamType === "inter" ? rawClassOrYear : ""));
  const requestedEngYear = cleanParam(getter("engYear") || (streamType === "engineering" ? rawClassOrYear : ""));
  const requestedEngSemester = cleanParam(getter("engSemester") || rawSemester);
  const competitiveTrackCandidate =
    requestedCompetitiveTrack || (mode === "competitive" ? rawClassOrYear.toLowerCase() : "");
  const competitiveTracks = ["none", ...COMPETITIVE_EXAM_DEFINITIONS.map((exam) => exam.track)] as const;
  const profileSchoolClass = profile?.schoolClass || "";
  const profileInterYear = profile?.interYear || "";
  const profileInterGroup = profile?.interGroup || "";
  const profileEngRegulation = profile?.engRegulation || "";
  const profileEngYear = profile?.engYear || "";
  const profileEngSemester = profile?.engSemester || "";
  const profileEngBranch = profile?.engBranch || "";
  const profileCompetitiveTrack = profile?.competitiveTrack || "";
  const effectiveProfile = {
    stream: streamType,
    schoolBoard,
    schoolClass: isOneOf(requestedSchoolClass, ["5", "6", "7", "8", "9", "10"])
      ? requestedSchoolClass
      : isOneOf(profileSchoolClass, ["5", "6", "7", "8", "9", "10"])
        ? profileSchoolClass
        : "10",
    interBoard,
    interYear: isOneOf(requestedInterYear, ["1", "2"])
      ? requestedInterYear
      : isOneOf(profileInterYear, ["1", "2"])
        ? profileInterYear
        : "1",
    interGroup: isOneOf(requestedInterGroup, INTER_GROUPS)
      ? requestedInterGroup
      : isOneOf(profileInterGroup, INTER_GROUPS)
        ? profileInterGroup
        : "MPC",
    engRegulation: ENGINEERING_REGULATION_OPTIONS.some((option) => option.value === requestedEngRegulation)
      ? requestedEngRegulation
      : ENGINEERING_REGULATION_OPTIONS.some((option) => option.value === profileEngRegulation)
        ? profileEngRegulation
        : "JNTUH-R25",
    engYear: isOneOf(requestedEngYear, ["1", "2", "3", "4"])
      ? requestedEngYear
      : isOneOf(profileEngYear, ["1", "2", "3", "4"])
        ? profileEngYear
        : "1",
    engSemester: isOneOf(requestedEngSemester, ["1", "2"])
      ? requestedEngSemester
      : isOneOf(profileEngSemester, ["1", "2"])
        ? profileEngSemester
        : "1",
    engBranch: isOneOf(requestedEngBranch, BTECH_BRANCHES)
      ? requestedEngBranch
      : isOneOf(profileEngBranch, BTECH_BRANCHES)
        ? profileEngBranch
        : "CSE",
    competitiveTrack: isOneOf(competitiveTrackCandidate, competitiveTracks)
      ? competitiveTrackCandidate
      : isOneOf(profileCompetitiveTrack, competitiveTracks)
        ? profileCompetitiveTrack
        : "none",
  };

  const board = normalizeScopeBoard({
    board: rawBoard,
    mode,
    stream: effectiveProfile.stream,
    schoolBoard: effectiveProfile.schoolBoard,
    interBoard: effectiveProfile.interBoard,
    engRegulation: effectiveProfile.engRegulation,
  });

  const class_or_year = normalizeScopeClassOrYear({
    class_or_year: rawClassOrYear,
    mode,
    stream: effectiveProfile.stream,
    schoolClass: effectiveProfile.schoolClass,
    interYear: effectiveProfile.interYear,
    engYear: effectiveProfile.engYear,
    competitiveTrack: effectiveProfile.competitiveTrack,
  });

  const semester =
    mode === "academic" && effectiveProfile.stream === "engineering"
      ? (isOneOf(rawSemester, ["1", "2"]) ? rawSemester : effectiveProfile.engSemester)
      : "";

  const stream =
    mode === "competitive"
      ? "competitive"
      : effectiveProfile.stream === "inter"
      ? effectiveProfile.interGroup
      : effectiveProfile.stream === "engineering"
      ? effectiveProfile.engBranch
      : "school";

  return {
    board,
    stream,
    class_or_year,
    semester,
    subject,
    unit,
    lang,
    mode,
    effectiveProfile,
  };
}

export function buildSearchCacheKey(scope: NormalizedSearchScope, query: string): string {
  const normQ = query.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 180);
  return [
    "search:v1",
    normalizeCacheSegment(scope.board),
    normalizeCacheSegment(scope.stream),
    normalizeCacheSegment(scope.class_or_year),
    normalizeCacheSegment(scope.semester),
    normalizeCacheSegment(scope.subject),
    normalizeCacheSegment(scope.unit),
    normalizeCacheSegment(scope.lang),
    normQ,
  ].join(":");
}

export function buildImageScopeSegment(scope: NormalizedSearchScope): string {
  return [
    normalizeCacheSegment(scope.board),
    normalizeCacheSegment(scope.stream),
    normalizeCacheSegment(scope.class_or_year),
    normalizeCacheSegment(scope.semester),
    normalizeCacheSegment(scope.subject),
    normalizeCacheSegment(scope.unit),
    normalizeCacheSegment(scope.lang),
  ].join(":");
}

export function isValidGroundableAnswer(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 20) return false;
  if (/^no instant web summary was returned offline/i.test(clean)) return false;
  return true;
}

interface SupabaseNoteRpcRow {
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
  key_points: string[] | null;
  source_type: NoteSourceType;
  tags: string[] | null;
  file_url: string | null;
  created_at: string;
}

export async function querySupabaseNotes(
  scope: NormalizedSearchScope,
  query: string,
  limit = 20
): Promise<{ available: boolean; results: SearchResultItem[]; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { available: false, results: [] };

  try {
    const { data, error } = await supabase.rpc("search_notes_scoped", {
      p_query: query.trim(),
      p_board: scope.board || "",
      p_stream: scope.stream || "",
      p_class_or_year: scope.class_or_year || "",
      p_semester: scope.semester || "",
      p_subject: scope.subject || "",
      p_unit: scope.unit || "",
      p_limit: limit,
    });

    if (error) {
      console.warn("[VidyaSetu] Supabase search_notes_scoped RPC error:", error.message);
      return { available: false, results: [], error: error.message };
    }

    const rows = (Array.isArray(data) ? data : []) as SupabaseNoteRpcRow[];
    const results: SearchResultItem[] = rows.map((r) => ({
      id: r.id,
      title: r.title,
      board: r.board,
      stream: r.stream || "",
      class_or_year: r.class_or_year,
      semester: r.semester || "",
      subject: r.subject,
      unit: r.unit,
      topic: r.topic || "",
      preview_text: r.preview_text || (r.body_text || "").slice(0, 500),
      body_text: r.body_text || "",
      key_points: Array.isArray(r.key_points) ? r.key_points : [],
      source_type: r.source_type || "verified_syllabus",
      tags: Array.isArray(r.tags) ? r.tags : [],
      file_url: r.file_url || null,
      created_at: r.created_at,
    }));

    return { available: true, results };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[VidyaSetu] Supabase query exception:", msg);
    return { available: false, results: [], error: msg };
  }
}

export async function querySupabaseSuggestions(
  scope: NormalizedSearchScope,
  query: string,
  limit = 5
): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase.rpc("suggest_note_titles", {
      p_query: query.trim(),
      p_board: scope.board || "",
      p_stream: scope.stream || "",
      p_class_or_year: scope.class_or_year || "",
      p_semester: scope.semester || "",
      p_subject: scope.subject || "",
      p_limit: limit,
    });

    if (error) {
      console.warn("[VidyaSetu] Supabase suggest_note_titles RPC error:", error.message);
      return [];
    }

    const rows = (Array.isArray(data) ? data : []) as { title?: string }[];
    return Array.from(
      new Set(
        rows
          .map((r) => (r.title || "").trim())
          .filter((t) => t.length > 0 && t.toLowerCase() !== query.trim().toLowerCase())
      )
    ).slice(0, limit);
  } catch {
    return [];
  }
}

export async function upsertNoteToSupabase(payload: {
  title: string;
  board: string;
  stream: string;
  class_or_year: string;
  semester: string;
  subject: string;
  unit: string;
  topic: string;
  body_text: string;
  key_points: string[];
  source_type: NoteSourceType;
  tags: string[];
  file_url?: string | null;
}): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return false;
  if (!payload.title.trim() || !isValidGroundableAnswer(payload.body_text)) {
    return false;
  }

  try {
    const { error } = await supabase.from("notes").upsert(
      {
        title: payload.title.trim().slice(0, 200),
        board: (payload.board || "GENERAL").trim(),
        stream: (payload.stream || "").trim(),
        class_or_year: (payload.class_or_year || "GENERAL").trim(),
        semester: (payload.semester || "").trim(),
        subject: (payload.subject || "General").trim().slice(0, 160),
        unit: (payload.unit || "Reference Notes").trim().slice(0, 160),
        topic: (payload.topic || "").trim().slice(0, 240),
        body_text: payload.body_text.trim(),
        key_points: payload.key_points.filter(Boolean).slice(0, 8),
        file_url: payload.file_url ?? null,
        source_type: payload.source_type,
        tags: Array.from(new Set(payload.tags.filter(Boolean))).slice(0, 12),
        approved: true,
      },
      {
        onConflict: "board,class_or_year,semester,subject,unit,title",
        ignoreDuplicates: false,
      }
    );

    if (error) {
      console.warn("[VidyaSetu] Supabase upsert note failed:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[VidyaSetu] Supabase upsert exception:", err instanceof Error ? err.message : String(err));
    return false;
  }
}
