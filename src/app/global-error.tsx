"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[VidyaSetu] Root rendering failed.", error.digest || "UNKNOWN");
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: "1rem", color: "#0f172a", background: "#f8fafc", fontFamily: "system-ui, sans-serif" }}>
          <section style={{ maxWidth: "28rem", padding: "1.5rem", textAlign: "center", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "1rem" }}>
            <h1 style={{ fontSize: "1.25rem", fontWeight: 800 }}>VidyaSetu is temporarily unavailable</h1>
            <p style={{ marginTop: ".5rem", color: "#475569" }}>Your session is safe. Please retry.</p>
            <button type="button" onClick={() => retry()} style={{ minHeight: "2.75rem", marginTop: "1rem", padding: "0 1rem", border: 0, borderRadius: ".75rem", color: "#fff", background: "#4f46e5", fontWeight: 700 }}>
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
