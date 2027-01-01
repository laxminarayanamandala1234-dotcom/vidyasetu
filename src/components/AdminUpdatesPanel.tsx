"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { ContentUpdate } from "@/lib/content-update-types";

type HealthStatus = Record<
  "ai_gemini" | "ai_groq" | "supabase" | "redis" | "code_runner" | "youtube" | "telegram" | "cron",
  boolean
>;

const HEALTH_LABELS: Record<keyof HealthStatus, string> = {
  ai_gemini: "Gemini AI",
  ai_groq: "Groq AI",
  supabase: "Supabase",
  redis: "Redis",
  code_runner: "Code runner",
  youtube: "YouTube",
  telegram: "Telegram",
  cron: "Daily sync cron",
};

const EMPTY_MANUAL = { title: "", summary: "", url: "", exam_tag: "", board: "", subject: "" };

async function readResponse(response: Response): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await response.json();
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

export function AdminUpdatesPanel() {
  const [updates, setUpdates] = useState<ContentUpdate[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [edits, setEdits] = useState<Record<string, Partial<ContentUpdate>>>({});
  const [manual, setManual] = useState(EMPTY_MANUAL);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const authorizationResponse = await fetch("/api/admin/session", { cache: "no-store", signal });
      const authorization = await readResponse(authorizationResponse);
      if (!authorizationResponse.ok) {
        setAuthorized(false);
        setError(typeof authorization.error === "string" ? authorization.error : "Admin review could not be loaded.");
        setUpdates([]);
        setHealth(null);
        return;
      }
      setAuthorized(true);
      const healthResponse = await fetch("/api/health", { cache: "no-store", signal });
      if (healthResponse.ok) setHealth(await healthResponse.json() as HealthStatus);
      const response = await fetch("/api/admin/updates", { cache: "no-store", signal });
      const result = await readResponse(response);
      if (!response.ok) {
        setError(typeof result.error === "string" ? result.error : "Admin review could not be loaded.");
        setUpdates([]);
        return;
      }
      setUpdates(Array.isArray(result.updates) ? result.updates as ContentUpdate[] : []);
    } catch (loadError) {
      if (!signal?.aborted) {
        setAuthorized(false);
        setError(loadError instanceof Error ? loadError.message : "Admin review could not be loaded.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function runAction(action: "approve" | "edit" | "reject", update: ContentUpdate) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const method = action === "reject" ? "DELETE" : "PATCH";
      const edit = edits[update.id] || update;
      const response = await fetch("/api/admin/updates", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "edit" ? { action, id: update.id, ...edit } : { action, id: update.id }),
      });
      const result = await readResponse(response);
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Update action failed.");
      setNotice(action === "approve" ? "Update approved and published." : action === "reject" ? "Pending update rejected." : "Pending update saved.");
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Update action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/sync-updates", { method: "POST" });
      const result = await readResponse(response);
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Sync failed.");
      setNotice(`Sync complete: ${Number(result.fetched || 0)} fetched, ${Number(result.inserted || 0)} added to review.`);
      await load();
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addManualUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/updates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manual),
      });
      const result = await readResponse(response);
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Manual update could not be added.");
      setManual(EMPTY_MANUAL);
      setNotice("Manual update added to the pending review queue.");
      await load();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Manual update could not be added.");
    } finally {
      setBusy(false);
    }
  }

  function updateEdit(id: string, field: keyof ContentUpdate, value: string) {
    setEdits((current) => ({
      ...current,
      [id]: { ...(current[id] || {}), [field]: value },
    }));
  }

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-3 py-5 pb-12 sm:px-6 sm:py-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/updates" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
          <ArrowLeft className="h-4 w-4" /> Updates Hub
        </Link>
        <button type="button" onClick={() => void load()} disabled={loading || busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 disabled:opacity-60">
          <RefreshCw className="h-4 w-4" /> Refresh queue
        </button>
      </header>
      <section className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 sm:p-6">
        <h1 className="flex items-center gap-2 text-xl font-extrabold text-slate-900"><ShieldCheck className="h-5 w-5 text-indigo-700" /> Admin update review</h1>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          Only a verified Supabase Auth session whose email is listed in server-side <code>ADMIN_EMAILS</code> can read or change this queue. VidyaSetu profile cookies do not grant admin access.
        </p>
      </section>

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {authorized && health && (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4" aria-label="Configuration diagnostics">
          <h2 className="text-sm font-extrabold text-slate-900">Environment diagnostics</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(HEALTH_LABELS) as (keyof HealthStatus)[]).map((key) => (
              <span key={key} className={`rounded-full px-3 py-1.5 text-xs font-bold ${health[key] ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                {HEALTH_LABELS[key]}: {health[key] ? "ON" : "OFF"}
              </span>
            ))}
          </div>
        </section>
      )}

      {authorized && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div>
              <h2 className="font-extrabold text-slate-900">Pending items ({updates.length})</h2>
              <p className="mt-1 text-xs text-slate-600">Fetched items remain unpublished until you approve them.</p>
            </div>
            <button type="button" onClick={() => void syncNow()} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60">
              <RefreshCw className="h-4 w-4" /> Sync Now
            </button>
          </div>

          <form onSubmit={addManualUpdate} className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
            <h2 className="sm:col-span-2 text-sm font-extrabold text-slate-900">Add a manual notice or note</h2>
            <input required maxLength={300} aria-label="Manual update title" placeholder="Title" value={manual.title} onChange={(event) => setManual({ ...manual, title: event.target.value })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
            <input maxLength={120} aria-label="Exam tag" placeholder="Exam tag" value={manual.exam_tag} onChange={(event) => setManual({ ...manual, exam_tag: event.target.value })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
            <input maxLength={120} aria-label="Board" placeholder="Board" value={manual.board} onChange={(event) => setManual({ ...manual, board: event.target.value })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
            <input maxLength={120} aria-label="Subject" placeholder="Subject" value={manual.subject} onChange={(event) => setManual({ ...manual, subject: event.target.value })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
            <input type="url" aria-label="Official HTTPS URL" placeholder="https:// official source (optional)" value={manual.url} onChange={(event) => setManual({ ...manual, url: event.target.value })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
            <textarea maxLength={2000} aria-label="Update summary" placeholder="Summary" value={manual.summary} onChange={(event) => setManual({ ...manual, summary: event.target.value })} className="min-h-24 rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
            <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2 sm:justify-self-start">Add to pending review</button>
          </form>

          {loading ? <p className="mt-5 text-sm text-slate-600">Loading review queue…</p> : updates.length === 0 ? (
            <p className="mt-5 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No pending updates. Use Sync Now to check configured official sources.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {updates.map((update) => {
                const edit = edits[update.id] || update;
                return (
                  <article key={update.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <p className="mb-3 text-xs font-bold uppercase text-indigo-700">{update.source_type} · pending review</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">Title
                        <input maxLength={300} value={String(edit.title || "")} onChange={(event) => updateEdit(update.id, "title", event.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">Official HTTPS URL
                        <input value={String(edit.url || "")} onChange={(event) => updateEdit(update.id, "url", event.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">Exam tag
                        <input value={String(edit.exam_tag || "")} onChange={(event) => updateEdit(update.id, "exam_tag", event.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">Board
                        <input value={String(edit.board || "")} onChange={(event) => updateEdit(update.id, "board", event.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">Subject
                        <input value={String(edit.subject || "")} onChange={(event) => updateEdit(update.id, "subject", event.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600 sm:col-span-2">Summary
                        <textarea value={String(edit.summary || "")} onChange={(event) => updateEdit(update.id, "summary", event.target.value)} className="min-h-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900" />
                      </label>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => void runAction("edit", update)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 disabled:opacity-60">Save Edit</button>
                      <button type="button" disabled={busy} onClick={() => void runAction("approve", update)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white disabled:opacity-60"><Check className="h-4 w-4" /> Approve &amp; Publish</button>
                      <button type="button" disabled={busy} onClick={() => void runAction("reject", update)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800 disabled:opacity-60"><X className="h-4 w-4" /> Reject</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}
