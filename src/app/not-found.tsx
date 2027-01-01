import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm font-bold text-indigo-700">404</p>
        <h1 className="mt-1 text-xl font-extrabold">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">That VidyaSetu page may have moved or no longer exists.</p>
        <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700">
          Return to workspace
        </Link>
      </section>
    </main>
  );
}
