"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[VidyaSetu] Route rendering failed.", error.digest || "UNKNOWN");
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-extrabold">We hit a temporary problem</h1>
        <p className="mt-2 text-sm text-slate-600">Your session is safe. Retry this page or return to your workspace.</p>
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => retry()} className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700">
            Try again
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
