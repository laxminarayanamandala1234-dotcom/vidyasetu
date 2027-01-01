import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
    return params.board.trim().replace(/-/g, "_").toUpperCase();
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
  return "";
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
    return params.class_or_year.trim();
  }
  if (params.mode === "competitive") {
    return params.competitiveTrack && params.competitiveTrack !== "none"
      ? params.competitiveTrack.toUpperCase()
      : "";
  }
  if (params.stream === "school") return String(params.schoolClass || "").trim();
  if (params.stream === "inter") return String(params.interYear || "").trim();
  if (params.stream === "engineering") return String(params.engYear || "").trim();
  return "";
}
