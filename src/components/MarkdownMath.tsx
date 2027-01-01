"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

function normalizeMathDelimiters(text: string): string {
  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((segment) => {
      if (segment.startsWith("`")) return segment;
      return segment
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, formula: string) => `$$\n${formula}\n$$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, formula: string) => `$${formula}$`);
    })
    .join("");
}

export function MarkdownMath({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={`markdown-math min-w-0 ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: "ignore" }]]}
        components={{
          p: ({ children }) => <p className="my-1 whitespace-pre-wrap">{children}</p>,
          h1: ({ children }) => <h1 className="my-2 text-base font-extrabold text-slate-950">{children}</h1>,
          h2: ({ children }) => <h2 className="my-2 text-sm font-extrabold text-slate-950">{children}</h2>,
          h3: ({ children }) => <h3 className="my-1.5 font-bold text-slate-950">{children}</h3>,
          ul: ({ children }) => <ul className="my-1 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-1 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold text-emerald-950">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
              {children}
            </pre>
          ),
          code: ({ children, className: codeClassName }) => (
            <code
              className={
                codeClassName
                  ? "font-mono text-[11px]"
                  : "rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[0.9em] text-indigo-900"
              }
            >
              {children}
            </code>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto">
              <table className="w-full border-collapse text-left">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border border-slate-300 bg-slate-100 px-2 py-1 font-bold">{children}</th>,
          td: ({ children }) => <td className="border border-slate-300 px-2 py-1">{children}</td>,
        }}
      >
        {normalizeMathDelimiters(text)}
      </ReactMarkdown>
    </div>
  );
}
