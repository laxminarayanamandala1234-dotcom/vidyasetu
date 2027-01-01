"use client";

import { useMemo, useState } from "react";
import NextImage from "next/image";
import { Download, Image as ImageIcon, Minus, Plus, X } from "lucide-react";
import { ShareMenu } from "./ShareMenu";
import { useBackOverlay } from "@/lib/useBackOverlay";

export interface NoteCardSection {
  title?: string;
  text?: string;
  bullets?: string[];
}

interface CardLine {
  text: string;
  heading?: boolean;
}

function cleanCardText(value: string): string {
  return value
    .replace(/```[\w-]*\s*([\s\S]*?)```/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .trim();
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    if (ctx.measureText(word).width <= maxWidth) {
      line = word;
      continue;
    }
    let segment = "";
    for (const character of Array.from(word)) {
      if (ctx.measureText(segment + character).width > maxWidth && segment) {
        lines.push(segment);
        segment = character;
      } else {
        segment += character;
      }
    }
    line = segment;
  }
  if (line) lines.push(line);
  return lines;
}

function buildPages(
  title: string,
  badge: string,
  sections: NoteCardSection[],
  theme: "light" | "dark"
): HTMLCanvasElement[] {
  const width = 900;
  const margin = 64;
  const contentWidth = width - margin * 2;
  const rowHeight = 40;
  const maxBodyLines = 25;
  const background = theme === "dark" ? "#111827" : "#ffffff";
  const foreground = theme === "dark" ? "#f1f5f9" : "#172033";
  const muted = theme === "dark" ? "#aab6c8" : "#64748b";
  const accent = theme === "dark" ? "#a5b4fc" : "#4f46e5";
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Canvas rendering is unavailable in this browser.");

  const lines: CardLine[] = [];
  for (const section of sections) {
    if (section.title?.trim()) lines.push({ text: cleanCardText(section.title), heading: true });
    const body = section.text ? cleanCardText(section.text) : "";
    for (const paragraph of body.split(/\n+/).filter(Boolean)) {
      const prefix = paragraph.startsWith("• ") ? "• " : "";
      measure.font = "500 26px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
      const wrapped = wrapCanvasText(measure, paragraph, contentWidth - 8);
      lines.push(...wrapped.map((line, index) => ({ text: `${index === 0 ? prefix : "  "}${line}` })));
    }
    for (const bullet of section.bullets || []) {
      measure.font = "500 26px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
      lines.push(...wrapCanvasText(measure, `• ${cleanCardText(bullet)}`, contentWidth - 8).map((text) => ({ text })));
    }
  }

  const pages: CardLine[][] = [];
  for (let index = 0; index < lines.length; index += maxBodyLines) {
    pages.push(lines.slice(index, index + maxBodyLines));
  }
  if (pages.length === 0) pages.push([{ text: "No study notes provided." }]);

  return pages.map((page, pageIndex) => {
    measure.font = "700 38px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
    const titleLines = wrapCanvasText(measure, cleanCardText(title), contentWidth);
    const titleLineCount = Math.max(1, titleLines.length);
    const height = 340 + page.length * rowHeight + Math.max(0, titleLineCount - 2) * 46;
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas rendering is unavailable in this browser.");
    ctx.scale(2, 2);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = accent;
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.fillText("VIDYASETU  •  STUDY CARD", margin, 54);
    ctx.fillStyle = muted;
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(cleanCardText(badge).slice(0, 72), margin, 88);
    ctx.fillStyle = foreground;
    ctx.font = "700 38px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
    titleLines.forEach((line, index) => ctx.fillText(line, margin, 140 + index * 46));
    const contentStart = 180 + titleLineCount * 42;
    ctx.strokeStyle = theme === "dark" ? "#334155" : "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(margin, contentStart - 14);
    ctx.lineTo(width - margin, contentStart - 14);
    ctx.stroke();

    let y = contentStart + 24;
    for (const line of page) {
      ctx.fillStyle = line.heading ? accent : foreground;
      ctx.font = line.heading
        ? "700 27px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif"
        : "500 24px system-ui, 'Noto Sans Telugu', 'Noto Sans Devanagari', sans-serif";
      ctx.fillText(line.text, margin, y, contentWidth);
      y += rowHeight;
    }
    ctx.fillStyle = muted;
    ctx.font = "500 16px system-ui, sans-serif";
    ctx.fillText(`VidyaSetu • ${pageIndex + 1} / ${pages.length}`, margin, height - 34);
    return canvas;
  });
}

export function NoteCardRenderer({
  title,
  badge,
  sections,
  buttonLabel,
}: {
  title: string;
  badge: string;
  sections: NoteCardSection[];
  buttonLabel?: string;
}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [pages, setPages] = useState<HTMLCanvasElement[] | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  useBackOverlay(Boolean(pages), () => setPages(null));
  const shareText = useMemo(() => `${title}\n${sections.map((section) => section.text || section.bullets?.join("\n") || "").join("\n")}`, [sections, title]);

  async function openPreview() {
    try {
      setError("");
      await document.fonts.ready;
      setPages(buildPages(title, badge, sections, theme));
      setPageIndex(0);
    } catch (renderError) {
      setError(renderError instanceof Error ? renderError.message : "Could not render this study card.");
    }
  }

  function downloadCurrentPage() {
    const canvas = pages?.[pageIndex];
    if (!canvas) return;
    const anchor = document.createElement("a");
    anchor.download = `${title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "vidyasetu-note"}-${pageIndex + 1}.png`;
    anchor.href = canvas.toDataURL("image/png");
    anchor.click();
  }

  async function getCurrentPageFile(): Promise<File | null> {
    const canvas = pages?.[pageIndex];
    if (!canvas) return null;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new File([blob], "vidyasetu-study-card.png", { type: "image/png" }) : null;
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Study card theme"
          value={theme}
          onChange={(event) => setTheme(event.target.value as "light" | "dark")}
          className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="light">Light card</option>
          <option value="dark">Dark card</option>
        </select>
        <button
          type="button"
          onClick={openPreview}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
        >
          <ImageIcon className="h-4 w-4" /> {buttonLabel || "View as Image / Download PNG"}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {pages && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Study card preview">
          <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 sm:px-5">
              <div className="flex items-center gap-2">
                <button type="button" disabled={pageIndex === 0} onClick={() => setPageIndex((index) => index - 1)} className="min-h-11 min-w-11 rounded-lg border border-slate-200 text-sm disabled:opacity-40" aria-label="Previous card">‹</button>
                <span className="text-xs font-semibold text-slate-700">Slide {pageIndex + 1} of {pages.length}</span>
                <button type="button" disabled={pageIndex >= pages.length - 1} onClick={() => setPageIndex((index) => index + 1)} className="min-h-11 min-w-11 rounded-lg border border-slate-200 text-sm disabled:opacity-40" aria-label="Next card">›</button>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((value) => Math.max(0.65, value - 0.15))} className="min-h-11 min-w-11 rounded-lg hover:bg-slate-100" aria-label="Zoom out"><Minus className="mx-auto h-4 w-4" /></button>
                <button type="button" onClick={() => setZoom((value) => Math.min(1.8, value + 0.15))} className="min-h-11 min-w-11 rounded-lg hover:bg-slate-100" aria-label="Zoom in"><Plus className="mx-auto h-4 w-4" /></button>
                <button type="button" onClick={() => setPages(null)} className="min-h-11 min-w-11 rounded-lg hover:bg-slate-100" aria-label="Close preview"><X className="mx-auto h-4 w-4" /></button>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 text-center sm:p-5">
              <NextImage
                src={pages[pageIndex].toDataURL("image/png")}
                alt={`${title}, study card ${pageIndex + 1} of ${pages.length}`}
                width={pages[pageIndex].width}
                height={pages[pageIndex].height}
                unoptimized
                style={{ width: "100%", transform: `scale(${zoom})`, transformOrigin: "center top" }}
                className="mx-auto h-auto max-w-none rounded-lg shadow-md"
              />
            </div>
            <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 p-3">
              <ShareMenu
                title={title}
                text={shareText}
                kind="note"
                payload={{ badge, sections, page: pageIndex + 1 }}
                getFile={getCurrentPageFile}
                label="Share Card"
                whatsappLabel="WhatsApp"
                compact
              />
              <button type="button" onClick={downloadCurrentPage} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white"><Download className="h-4 w-4" /> Download PNG</button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
