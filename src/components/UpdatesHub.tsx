"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bell, ExternalLink, Instagram, ShieldCheck } from "lucide-react";
import { ShareMenu } from "@/components/ShareMenu";
import type { ContentUpdate, SocialLink } from "@/lib/content-update-types";
import { useSafeBack } from "@/lib/useSafeBack";

type UpdateCategory = "all" | "school" | "inter" | "btech" | "competitive";

const CATEGORY_LABELS: Record<UpdateCategory, string> = {
  all: "All updates",
  school: "School",
  inter: "Inter",
  btech: "B.Tech",
  competitive: "Competitive exams",
};

function categorizeUpdate(update: ContentUpdate): Exclude<UpdateCategory, "all"> {
  const scope = `${update.exam_tag || ""} ${update.board || ""} ${update.subject || ""}`.toLowerCase();
  if (/\bb\.?\s*tech\b|jntuh|engineering/.test(scope)) return "btech";
  if (/\binter\b|tgbie|bieap/.test(scope)) return "inter";
  if (/jee|eapcet|eamcet|neet|bitsat|cuet|polycet|ecet|icet|gate|upsc|ssc|rrb|tgpsc|tspsc|appsc|ibps|sbi|cat|clat|nda|competitive/.test(scope)) {
    return "competitive";
  }
  return "school";
}

function formatDate(value: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString();
}

export function UpdatesHub({
  initialUpdates,
  updatesConfigured,
  socialLinks,
}: {
  initialUpdates: ContentUpdate[];
  updatesConfigured: boolean;
  socialLinks: SocialLink[];
}) {
  const safeBack = useSafeBack();
  const [category, setCategory] = useState<UpdateCategory>("all");
  const visibleUpdates = useMemo(
    () => category === "all"
      ? initialUpdates
      : initialUpdates.filter((update) => categorizeUpdate(update) === category),
    [category, initialUpdates]
  );

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-3 py-5 pb-16 sm:px-6 sm:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={safeBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 hover:bg-slate-50">
          VidyaSetu Workspace
        </button>
        <Link href="/updates/admin" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-bold text-white hover:bg-indigo-700">
          <ShieldCheck className="h-4 w-4" /> Admin Review
        </Link>
      </header>

      <section className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5 shadow-sm sm:p-8">
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-700">
          <Bell className="h-4 w-4" /> Verified notice board
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Updates &amp; Social Hub</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Official exam notices, syllabus revisions, and study updates appear here only after VidyaSetu admin review.
        </p>
      </section>

      <section className="mt-6" aria-labelledby="updates-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="updates-heading" className="text-lg font-extrabold text-slate-900">Latest approved updates</h2>
            <p className="mt-1 text-xs text-slate-500">Unapproved feed items are never shown in this public list.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" aria-label="Filter updates">
            {(Object.keys(CATEGORY_LABELS) as UpdateCategory[]).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={`min-h-11 rounded-full border px-3 text-xs font-semibold transition ${
                  category === item
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {CATEGORY_LABELS[item]}
              </button>
            ))}
          </div>
        </div>

        {!updatesConfigured && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
            The approved updates feed is not connected yet. Configure Supabase and apply the updates schema migration.
          </p>
        )}
        {updatesConfigured && visibleUpdates.length === 0 && (
          <p className="mt-4 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            No approved updates in this category yet.
          </p>
        )}
        <div className="mt-4 grid gap-3">
          {visibleUpdates.map((update) => (
            <article key={update.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800">{update.source_type}</span>
                {update.exam_tag && <span>{update.exam_tag}</span>}
                {update.board && <span>{update.board}</span>}
                {update.subject && <span>{update.subject}</span>}
                <time className="ml-auto" dateTime={update.published_at || update.created_at}>
                  {formatDate(update.published_at || update.created_at)}
                </time>
              </div>
              <h3 className="mt-3 break-words text-base font-extrabold text-slate-900">{update.title}</h3>
              {update.summary && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{update.summary}</p>}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                {update.url ? (
                  <a
                    href={update.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                  >
                    Official source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : <span />}
                <ShareMenu title={update.title} text={update.summary || update.title} url={update.url || undefined} compact />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6" aria-labelledby="social-heading">
        <h2 id="social-heading" className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Instagram className="h-5 w-5 text-indigo-600" /> Follow VidyaSetu
        </h2>
        {socialLinks.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {socialLinks.map((link) => (
              <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                {link.label}
              </a>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">Official social links will appear here when configured.</p>
        )}
      </section>
    </main>
  );
}
