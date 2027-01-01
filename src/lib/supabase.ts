import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { COMPETITIVE_EXAM_DEFINITIONS, ENGINEERING_REGULATION_OPTIONS } from "@/data/academic-catalog";

declare global {
  var __vidyaSetuSupabase: SupabaseClient | null | undefined;
  var __vidyaSetuSupabaseWarned: boolean | undefined;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (globalThis.__vidyaSetuSupabase !== undefined) {
    return globalThis.__vidyaSetuSupabase;
  }

  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();

  if (!url || !key) {
    if (!globalThis.__vidyaSetuSupabaseWarned) {
      console.warn(
        "[VidyaSetu] Supabase is not configured (missing SUPABASE_URL or SUPABASE_SECRET_KEY). Falling back to local syllabus search."
      );
      globalThis.__vidyaSetuSupabaseWarned = true;
    }
    globalThis.__vidyaSetuSupabase = null;
    return null;
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  globalThis.__vidyaSetuSupabase = client;
  return client;
}

export function normalizeScopeBoard(params: {
  board?: string;
  mode?: string;
  stream?: string;
  schoolBoard?: string;
  interBoard?: string;
  engRegulation?: string;
}): string {
  if (params.board && params.board.trim()) {
    const board = params.board.trim().replace(/-/g, "_").toUpperCase();
    const knownBoards = new Set([
      "AP_SCERT",
      "TG_SCERT",
      "CBSE",
      "ICSE",
      "BIEAP",
      "TGBIE",
      "COMPETITIVE",
      "GENERAL",
      ...ENGINEERING_REGULATION_OPTIONS.map((option) => option.value.replace(/-/g, "_").toUpperCase()),
    ]);
    if (knownBoards.has(board)) return board;
  }
  if (params.mode === "competitive") return "COMPETITIVE";
  if (params.stream === "school") {
    if (params.schoolBoard === "AP") return "AP_SCERT";
    if (params.schoolBoard === "CBSE" || params.schoolBoard === "ICSE") return params.schoolBoard;
    return "TG_SCERT";
  }
  if (params.stream === "inter") {
    return params.interBoard === "BIEAP" ? "BIEAP" : "TGBIE";
  }
  if (params.stream === "engineering") {
    return (params.engRegulation || "JNTUH-R25").replace(/-/g, "_").toUpperCase();
  }
  return "GENERAL";
}

export function normalizeScopeClassOrYear(params: {
  class_or_year?: string;
  mode?: string;
  stream?: string;
  schoolClass?: string;
  interYear?: string;
  engYear?: string;
  competitiveTrack?: string;
}): string {
  if (params.class_or_year && params.class_or_year.trim()) {
    const value = params.class_or_year.trim();
    if (params.mode === "competitive") {
      const track = value.toLowerCase();
      return track === "all" || track === "general" ||
        COMPETITIVE_EXAM_DEFINITIONS.some((exam) => exam.track === track)
        ? value.toUpperCase()
        : "";
    }
    if (params.stream === "school") return ["5", "6", "7", "8", "9", "10"].includes(value) ? value : "";
    if (params.stream === "inter") return ["1", "2"].includes(value) ? value : "";
    if (params.stream === "engineering") return ["1", "2", "3", "4"].includes(value) ? value : "";
    return "";
  }
  if (params.mode === "competitive") {
    const track = String(params.competitiveTrack || "").toLowerCase();
    return COMPETITIVE_EXAM_DEFINITIONS.some((exam) => exam.track === track)
      ? track.toUpperCase()
      : "";
  }
  if (params.stream === "school") {
    return ["5", "6", "7", "8", "9", "10"].includes(String(params.schoolClass || "").trim())
      ? String(params.schoolClass).trim()
      : "";
  }
  if (params.stream === "inter") {
    return ["1", "2"].includes(String(params.interYear || "").trim())
      ? String(params.interYear).trim()
      : "";
  }
  if (params.stream === "engineering") {
    return ["1", "2", "3", "4"].includes(String(params.engYear || "").trim())
      ? String(params.engYear).trim()
      : "";
  }
  return "";
}
