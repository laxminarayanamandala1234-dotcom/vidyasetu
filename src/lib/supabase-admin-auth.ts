import "server-only";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";

export type AdminAuthorization =
  | { allowed: true; email: string }
  | { allowed: false; status: 401 | 403 | 503; error: string };

function getProjectRef(): string | null {
  try {
    const hostname = new URL(process.env.SUPABASE_URL || "").hostname;
    return hostname.endsWith(".supabase.co") ? hostname.split(".")[0] : null;
  } catch {
    return null;
  }
}

function decodeCookieValue(value: string): string | null {
  if (value.length > 16_384) return null;
  let decoded = value;
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return null;
  }
  if (decoded.startsWith("base64-")) {
    try {
      decoded = Buffer.from(decoded.slice(7), "base64url").toString("utf8");
    } catch {
      return null;
    }
  }
  try {
    const parsed: unknown = JSON.parse(decoded);
    if (Array.isArray(parsed) && typeof parsed[0] === "string") return parsed[0];
    if (parsed && typeof parsed === "object") {
      const accessToken = (parsed as { access_token?: unknown }).access_token;
      return typeof accessToken === "string" ? accessToken : null;
    }
  } catch {
    if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(decoded)) return decoded;
  }
  return null;
}

async function getSupabaseAccessToken(request?: Request): Promise<string | null> {
  const authorization = request?.headers.get("authorization") || "";
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (bearer && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(bearer)) return bearer;

  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();
  const groups = new Map<string, { order: number; value: string }[]>();
  for (const cookie of allCookies) {
    if (cookie.name === "sb-access-token" || cookie.name === "supabase-auth-token") {
      const token = decodeCookieValue(cookie.value);
      if (token) return token;
      continue;
    }
    const match = cookie.name.match(/^(sb-[\w-]+-auth-token)(?:\.(\d+))?$/);
    if (!match) continue;
    const entries = groups.get(match[1]) || [];
    entries.push({ order: Number(match[2] || 0), value: cookie.value });
    groups.set(match[1], entries);
  }

  const projectRef = getProjectRef();
  const expectedName = projectRef ? `sb-${projectRef}-auth-token` : null;
  const selected = (expectedName && groups.get(expectedName))
    || (groups.size === 1 ? [...groups.values()][0] : null);
  if (!selected) return null;
  const value = selected.sort((a, b) => a.order - b.order).map((part) => part.value).join("");
  return decodeCookieValue(value);
}

export async function authorizeSupabaseAdmin(request?: Request): Promise<AdminAuthorization> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { allowed: false, status: 503, error: "Supabase Auth is not configured." };
  }
  const adminEmails = new Set(
    (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
  if (adminEmails.size === 0) {
    return { allowed: false, status: 503, error: "Admin access is not configured." };
  }
  const token = await getSupabaseAccessToken(request);
  if (!token) {
    return { allowed: false, status: 401, error: "A valid Supabase Auth session is required." };
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error) {
      if (error.status === 401 || error.status === 403) {
        return { allowed: false, status: 401, error: "A valid Supabase Auth session is required." };
      }
      console.warn("[VidyaSetu] Supabase admin session verification failed.");
      return { allowed: false, status: 503, error: "Could not verify the Supabase Auth session." };
    }
    const email = data.user?.email?.trim().toLowerCase();
    if (!email || !adminEmails.has(email)) {
      return { allowed: false, status: 403, error: "This Supabase account is not an authorized admin." };
    }
    return { allowed: true, email };
  } catch {
    console.warn("[VidyaSetu] Supabase admin session verification is unavailable.");
    return { allowed: false, status: 503, error: "Could not verify the Supabase Auth session." };
  }
}
