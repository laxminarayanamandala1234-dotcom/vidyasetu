import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { makeExternalId, insertPendingContentUpdate } from "@/lib/content-updates";
import { authorizeSupabaseAdmin } from "@/lib/supabase-admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPDATE_COLUMNS = "id,source_type,external_id,title,summary,url,exam_tag,board,subject,approved,published_at,created_at";

function tableUnavailableResponse() {
  return NextResponse.json(
    { error: "Content updates are unavailable. Apply supabase/updates_schema.sql and verify Supabase configuration." },
    { status: 503 }
  );
}

async function authorize(request: Request) {
  const authorization = await authorizeSupabaseAdmin(request);
  if (!authorization.allowed) {
    return {
      response: NextResponse.json({ error: authorization.error }, { status: authorization.status }),
      client: null,
    };
  }
  const client = getSupabaseAdmin();
  if (!client) return { response: tableUnavailableResponse(), client: null };
  return { response: null, client };
}

export async function GET(request: Request) {
  const { response, client } = await authorize(request);
  if (response) return response;
  if (!client) return tableUnavailableResponse();
  const { data, error } = await client
    .from("content_updates")
    .select(UPDATE_COLUMNS)
    .eq("approved", false)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.error("[VidyaSetu] Could not load pending updates:", error.message);
    return tableUnavailableResponse();
  }
  return NextResponse.json({ updates: data || [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const { response } = await authorize(request);
  if (response) return response;
  let body: Record<string, unknown>;
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return NextResponse.json({ error: "Update data must be an object." }, { status: 400 });
    }
    body = value as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
  if (!title) return NextResponse.json({ error: "A title is required." }, { status: 400 });
  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  let url: string | null = null;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("URL must use HTTPS without embedded credentials.");
      url = parsed.toString().slice(0, 2_000);
    } catch {
      return NextResponse.json({ error: "Update URLs must be valid HTTPS links." }, { status: 400 });
    }
  }
  const result = await insertPendingContentUpdate({
    source_type: "manual",
    external_id: makeExternalId("manual", randomUUID()),
    title,
    summary: typeof body.summary === "string" ? body.summary.trim().slice(0, 2_000) : "",
    url,
    exam_tag: typeof body.exam_tag === "string" ? body.exam_tag.trim().slice(0, 120) || null : null,
    board: typeof body.board === "string" ? body.board.trim().slice(0, 120) || null : null,
    subject: typeof body.subject === "string" ? body.subject.trim().slice(0, 120) || null : null,
    published_at: new Date().toISOString(),
  });
  if (!result.ok) return tableUnavailableResponse();
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { response, client } = await authorize(request);
  if (response) return response;
  if (!client) return tableUnavailableResponse();
  let body: Record<string, unknown>;
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return NextResponse.json({ error: "Update action must be an object." }, { status: 400 });
    }
    body = value as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "A valid update ID is required." }, { status: 400 });
  }

  if (body.action === "approve") {
    const { data, error } = await client
      .from("content_updates")
      .update({ approved: true })
      .eq("id", id)
      .eq("approved", false)
      .select("id");
    if (error) {
      console.error("[VidyaSetu] Could not approve update:", error.message);
      return tableUnavailableResponse();
    }
    if (!data?.length) return NextResponse.json({ error: "Pending update not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  if (body.action !== "edit") {
    return NextResponse.json({ error: "Choose approve or edit." }, { status: 400 });
  }
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
  if (!title) return NextResponse.json({ error: "A title is required." }, { status: 400 });
  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  let url: string | null = null;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("URL must use HTTPS without embedded credentials.");
      url = parsed.toString().slice(0, 2_000);
    } catch {
      return NextResponse.json({ error: "Update URLs must be valid HTTPS links." }, { status: 400 });
    }
  }
  const { data, error } = await client
    .from("content_updates")
    .update({
      title,
      summary: typeof body.summary === "string" ? body.summary.trim().slice(0, 2_000) : "",
      url,
      exam_tag: typeof body.exam_tag === "string" ? body.exam_tag.trim().slice(0, 120) || null : null,
      board: typeof body.board === "string" ? body.board.trim().slice(0, 120) || null : null,
      subject: typeof body.subject === "string" ? body.subject.trim().slice(0, 120) || null : null,
    })
    .eq("id", id)
    .eq("approved", false)
    .select("id");
  if (error) {
    console.error("[VidyaSetu] Could not edit pending update:", error.message);
    return tableUnavailableResponse();
  }
  if (!data?.length) return NextResponse.json({ error: "Pending update not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { response, client } = await authorize(request);
  if (response) return response;
  if (!client) return tableUnavailableResponse();
  let body: Record<string, unknown>;
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return NextResponse.json({ error: "Reject action must be an object." }, { status: 400 });
    }
    body = value as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "A valid update ID is required." }, { status: 400 });
  }
  const { data, error } = await client
    .from("content_updates")
    .delete()
    .eq("id", id)
    .eq("approved", false)
    .select("id");
  if (error) {
    console.error("[VidyaSetu] Could not reject update:", error.message);
    return tableUnavailableResponse();
  }
  if (!data?.length) return NextResponse.json({ error: "Pending update not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
