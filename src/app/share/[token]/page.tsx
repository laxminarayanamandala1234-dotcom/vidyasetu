import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";

export default async function SharedSnapshotPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = getDb();
  const row = db
    .prepare("SELECT token, author_name, kind, title, payload_json, views, created_at FROM shared_snapshots WHERE token = ?")
    .get(token) as Record<string, unknown> | undefined;

  if (!row) notFound();

  db.prepare("UPDATE shared_snapshots SET views = views + 1 WHERE token = ?").run(token);

  const payload = JSON.parse(String(row.payload_json)) as Record<string, unknown>;
  const kind = String(row.kind);

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold uppercase text-indigo-700">
              VidyaSetu Public {kind} Preview
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900">{String(row.title)}</h1>
            <p className="mt-1 text-xs text-slate-500">
              Shared by <strong>{String(row.author_name)}</strong> • Read-only snapshot •{" "}
              {Number(row.views) + 1} views
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Open VidyaSetu Workspace
          </Link>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-800">
          {kind === "note" && (
            <>
              <div className="text-xs font-semibold text-indigo-700">
                {String(payload.subjectName || "")} • {String(payload.unitLabel || "")}
              </div>
              <p className="rounded-xl bg-slate-50 p-3.5">{String(payload.highYieldSummary || "")}</p>
              {Array.isArray(payload.keyPoints) && (
                <ul className="list-disc space-y-1.5 pl-5">
                  {payload.keyPoints.map((pt, i) => (
                    <li key={i}>{String(pt)}</li>
                  ))}
                </ul>
              )}
              {Boolean(payload.formulaOrSyntax) && (
                <div className="rounded-xl bg-emerald-50 p-3 font-mono text-xs text-emerald-900">
                  {String(payload.formulaOrSyntax)}
                </div>
              )}
            </>
          )}

          {kind === "program" && Boolean(payload.program) && (
            <>
              <div className="text-xs font-semibold text-indigo-700">
                {String(payload.subjectName || "")} → {String(payload.topicTitle || "")}
              </div>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-100">
                <code>{String((payload.program as Record<string, unknown>).code || "")}</code>
              </pre>
              <div className="rounded-xl bg-slate-50 p-3 text-xs">
                <strong>Sample Output:</strong>{" "}
                {String((payload.program as Record<string, unknown>).sampleOutput || "")}
              </div>
            </>
          )}

          {kind === "plan" && Array.isArray(payload.blocks) && (
            <div className="space-y-2">
              {(payload.blocks as Record<string, unknown>[]).map((b, i) => (
                <div key={i} className="rounded-xl border border-slate-200 p-3 text-xs">
                  <strong>
                    {String(b.dayLabel)} {String(b.startTime)} ({String(b.durationMins)}m)
                  </strong>{" "}
                  — {String(b.subjectName)}: {String(b.topicTitle)}
                </div>
              ))}
            </div>
          )}

          {kind === "challenge" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
              <div className="text-lg font-extrabold text-slate-900">
                {String(payload.studentName)} scored {String(payload.score)}/{String(payload.total)} (
                {String(payload.accuracy)}%)
              </div>
              <p className="mt-1 text-xs text-slate-700">
                Subject: {String(payload.subjectName)} • Topic: {String(payload.topicTitle)}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
