"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { SafeTreeNode } from "@/lib/coding/browser-runners";

interface TreeNodeViewProps {
  node: SafeTreeNode;
  depth: number;
  defaultOpenDepth: number;
  collapseSignal: number;
  expandSignal: number;
}

function TreeNodeView({
  node,
  depth,
  defaultOpenDepth,
  collapseSignal,
  expandSignal,
}: TreeNodeViewProps) {
  const [open, setOpen] = useState(depth < defaultOpenDepth);
  const [lastExpand, setLastExpand] = useState(expandSignal);
  const [lastCollapse, setLastCollapse] = useState(collapseSignal);

  if (expandSignal !== lastExpand) {
    setLastExpand(expandSignal);
    setOpen(true);
  }
  if (collapseSignal !== lastCollapse) {
    setLastCollapse(collapseSignal);
    setOpen(false);
  }

  const hasChildren = node.children.length > 0;

  if (node.kind === "text") {
    return (
      <div className="py-0.5 pl-4 font-mono text-xs text-emerald-300">
        {node.value}
      </div>
    );
  }

  if (node.kind === "primitive") {
    return (
      <div className="flex items-start gap-1.5 py-0.5 font-mono text-xs">
        <span className="shrink-0 text-sky-300">{node.label}:</span>
        <span className="break-all text-amber-200">{node.value}</span>
      </div>
    );
  }

  const isXml = node.kind === "element";

  return (
    <div className="font-mono text-xs">
      <div className="flex items-start gap-1 py-0.5">
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label={open ? "Collapse node" : "Expand node"}
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-block w-4 shrink-0" />
        )}

        <div className="min-w-0 flex-1 break-all">
          {isXml ? (
            <>
              <span className="text-indigo-300">&lt;{node.label}</span>
              {node.attributes?.map((attr) => (
                <span key={attr.name} className="ml-1.5">
                  <span className="text-sky-300">{attr.name}</span>
                  <span className="text-slate-400">=</span>
                  <span className="text-amber-200">&quot;{attr.value}&quot;</span>
                </span>
              ))}
              <span className="text-indigo-300">{hasChildren || node.value ? ">" : " />"}</span>
              {!hasChildren && node.value && (
                <>
                  <span className="mx-1 text-emerald-300">{node.value}</span>
                  <span className="text-indigo-300">&lt;/{node.label}&gt;</span>
                </>
              )}
              {hasChildren && !open && (
                <span className="ml-1 text-[10px] text-slate-500">
                  ... ({node.children.length}) &lt;/{node.label}&gt;
                </span>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => hasChildren && setOpen((o) => !o)}
              className="text-left text-violet-300 hover:text-violet-200"
            >
              {node.label}
              {!open && hasChildren && (
                <span className="ml-1 text-[10px] text-slate-500">(collapsed)</span>
              )}
            </button>
          )}
        </div>
      </div>

      {hasChildren && open && (
        <div className="ml-2 border-l border-slate-800 pl-3">
          {node.children.map((child) => (
            <TreeNodeView
              key={child.id}
              node={child}
              depth={depth + 1}
              defaultOpenDepth={defaultOpenDepth}
              collapseSignal={collapseSignal}
              expandSignal={expandSignal}
            />
          ))}
          {isXml && (
            <div className="py-0.5 pl-1 text-indigo-300">&lt;/{node.label}&gt;</div>
          )}
        </div>
      )}
    </div>
  );
}

interface XmlJsonTreeProps {
  root: SafeTreeNode;
  statsLabel?: string;
}

export function XmlJsonTree({ root, statsLabel }: XmlJsonTreeProps) {
  const [expandSignal, setExpandSignal] = useState(0);
  const [collapseSignal, setCollapseSignal] = useState(0);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <span className="text-[11px] font-semibold text-emerald-400">
          {statsLabel || "Valid structure"}
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setExpandSignal((s) => s + 1)}
            className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={() => setCollapseSignal((s) => s + 1)}
            className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            Collapse All
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto pr-1">
        <TreeNodeView
          node={root}
          depth={0}
          defaultOpenDepth={3}
          expandSignal={expandSignal}
          collapseSignal={collapseSignal}
        />
      </div>
    </div>
  );
}
