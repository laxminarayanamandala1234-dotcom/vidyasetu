"use client";

import React, { useState } from "react";
import { Check, Link2, Loader2, Share2 } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface WhatsAppShareButtonProps {
  label?: string;
  kind: "note" | "plan" | "program" | "challenge";
  title: string;
  payload: Record<string, unknown>;
  buildMessage: (shareUrl?: string) => string;
  compact?: boolean;
}

export function WhatsAppShareButton({
  label = "Share on WhatsApp",
  kind,
  title,
  payload,
  buildMessage,
  compact = false,
}: WhatsAppShareButtonProps) {
  const [busy, setBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  async function createSnapshotUrl(): Promise<string | undefined> {
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, title, payload }),
      });
      if (!res.ok) return undefined;
      const data = (await res.json()) as { sharePath?: string };
      if (!data.sharePath) return undefined;
      return `${window.location.origin}${data.sharePath}`;
    } catch {
      return undefined;
    }
  }

  async function handleWhatsAppShare() {
    setBusy(true);
    try {
      const shareUrl = await createSnapshotUrl();
      const message = buildMessage(shareUrl);

      if (typeof navigator !== "undefined" && navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        try {
          await navigator.share({ title, text: message, url: shareUrl });
          return;
        } catch {
          // Fall back to wa.me URL
        }
      }

      window.open(buildWhatsAppUrl(message), "_blank", "noopener,noreferrer");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyPublicLink() {
    setBusy(true);
    try {
      const shareUrl = await createSnapshotUrl();
      if (shareUrl && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(shareUrl);
        setTimeout(() => setCopiedLink(null), 2500);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={handleWhatsAppShare}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs sm:text-sm"
        }`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
        <span>{label}</span>
      </button>

      <button
        type="button"
        onClick={handleCopyPublicLink}
        disabled={busy}
        title="Copy public read-only link"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
      >
        {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
        <span>{copiedLink ? "Link Copied" : "Share Link"}</span>
      </button>
    </div>
  );
}
