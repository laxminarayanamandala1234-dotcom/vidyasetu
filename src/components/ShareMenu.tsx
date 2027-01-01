"use client";

import { useState } from "react";
import { Check, Copy, Linkedin, Loader2, MessageCircle, Send, Share2 } from "lucide-react";

export type ShareSnapshotKind = "note" | "plan" | "program" | "challenge";

interface ShareMenuProps {
  title: string;
  text: string | ((shareUrl?: string) => string);
  url?: string;
  kind?: ShareSnapshotKind;
  payload?: Record<string, unknown>;
  getFile?: () => Promise<File | null>;
  label?: string;
  whatsappLabel?: string;
  compact?: boolean;
}

function safeUrl(value: string): string {
  const url = new URL(value, window.location.origin);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only HTTP and HTTPS share links are allowed.");
  }
  return url.toString();
}

export function ShareMenu({
  title,
  text,
  url,
  kind,
  payload,
  getFile,
  label = "Share",
  whatsappLabel = "WhatsApp",
  compact = false,
}: ShareMenuProps) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function resolveShareData() {
    let shareUrl = url ? safeUrl(url) : "";
    if (!shareUrl && kind && payload) {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, title, payload }),
      });
      const result = await response.json() as { sharePath?: string; error?: string };
      if (!response.ok || !result.sharePath) {
        throw new Error(result.error || "Could not create a share link.");
      }
      shareUrl = safeUrl(`${window.location.origin}${result.sharePath}`);
    }
    if (!shareUrl) shareUrl = window.location.href;
    const message = typeof text === "function" ? text(shareUrl) : text;
    const withUrl = message.includes(shareUrl) ? message : `${message}\n${shareUrl}`;
    return { shareUrl, message, withUrl };
  }

  async function perform(action: "native" | "whatsapp" | "telegram" | "x" | "linkedin" | "copy") {
    setBusy(true);
    setError("");
    try {
      const data = await resolveShareData();
      if (action === "copy") {
        if (!navigator.clipboard) throw new Error("Clipboard access is unavailable in this browser.");
        await navigator.clipboard.writeText(data.shareUrl);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
        return;
      }
      if (action === "native") {
        if (!navigator.share) {
          window.open(`https://wa.me/?text=${encodeURIComponent(data.withUrl)}`, "_blank", "noopener,noreferrer");
          return;
        }
        const file = getFile ? await getFile() : null;
        const shareData: ShareData = { title, text: data.message, url: data.shareUrl };
        if (file && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
          shareData.files = [file];
        }
        await navigator.share(shareData);
        return;
      }

      const encodedText = encodeURIComponent(data.withUrl);
      const destinations: Record<Exclude<typeof action, "native" | "copy">, string> = {
        whatsapp: `https://wa.me/?text=${encodedText}`,
        telegram: `https://t.me/share/url?url=${encodeURIComponent(data.shareUrl)}&text=${encodeURIComponent(data.message)}`,
        x: `https://x.com/intent/post?text=${encodedText}`,
        linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(data.shareUrl)}`,
      };
      window.open(destinations[action], "_blank", "noopener,noreferrer");
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      setError(shareError instanceof Error ? shareError.message : "Could not share this item.");
    } finally {
      setBusy(false);
    }
  }

  const buttonClass = `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${
    compact ? "text-[11px]" : "text-xs"
  }`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void perform("native")}
          disabled={busy}
          className={`${buttonClass} border-indigo-200 bg-indigo-600 text-white hover:bg-indigo-700`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          {label}
        </button>
        <button type="button" onClick={() => void perform("whatsapp")} disabled={busy} className={`${buttonClass} border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`} aria-label={whatsappLabel}>
          <MessageCircle className="h-4 w-4" /><span>{whatsappLabel}</span>
        </button>
        <button type="button" onClick={() => void perform("telegram")} disabled={busy} className={`${buttonClass} border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100`} aria-label="Share on Telegram">
          <Send className="h-4 w-4" /><span>Telegram</span>
        </button>
        <button type="button" onClick={() => void perform("x")} disabled={busy} className={`${buttonClass} border-slate-300 bg-white text-slate-800 hover:bg-slate-50`} aria-label="Share on X">
          <span className="font-extrabold">X</span><span className="sr-only">Share on X</span>
        </button>
        <button type="button" onClick={() => void perform("linkedin")} disabled={busy} className={`${buttonClass} border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100`} aria-label="Share on LinkedIn">
          <Linkedin className="h-4 w-4" /><span className="sr-only">LinkedIn</span>
        </button>
        <button type="button" onClick={() => void perform("copy")} disabled={busy} className={`${buttonClass} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`} aria-label="Copy share link">
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          <span>{copied ? "Copied" : "Copy Link"}</span>
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    </div>
  );
}
