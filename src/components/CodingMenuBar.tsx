"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSafeBack } from "@/lib/useSafeBack";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Code2,
  Menu,
  PanelBottom,
  PanelLeft,
  Search,
  Sparkles,
} from "lucide-react";

export interface MenuDropdownItem {
  id: string;
  label?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  onSelect?: () => void;
}

export interface TopMenuGroup {
  id: string;
  label: string;
  items: MenuDropdownItem[];
}

interface CodingMenuBarProps {
  menus: TopMenuGroup[];
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onOpenCommandCenter: (initialPrefix?: string) => void;
  onToggleTutor: () => void;
  onCycleLayout: () => void;
  activeFilename: string;
  isDark: boolean;
}

export function CodingMenuBar({
  menus,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  onOpenCommandCenter,
  onToggleTutor,
  onCycleLayout,
  activeFilename,
  isDark,
}: CodingMenuBarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const safeBack = useSafeBack();

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const surface = isDark
    ? "bg-[#1e1f22] border-slate-800 text-slate-200"
    : "bg-slate-100 border-slate-300 text-slate-800";
  const dropdownSurface = isDark
    ? "bg-[#25262a] border-slate-700 text-slate-200"
    : "bg-white border-slate-300 text-slate-800";
  const hoverItem = isDark ? "hover:bg-indigo-600 hover:text-white" : "hover:bg-indigo-600 hover:text-white";
  const primaryMenuIds = new Set(["file", "run"]);

  const renderMenuList = (items: MenuDropdownItem[]) => (
    <div
      role="menu"
      className={`absolute top-full left-0 z-50 mt-0.5 min-w-[235px] rounded-md border py-1 shadow-2xl ${dropdownSurface}`}
    >
      {items.map((item) => {
        if (item.separator) {
          return (
            <div
              key={item.id}
              className={`my-1 h-px ${isDark ? "bg-slate-700" : "bg-slate-200"}`}
            />
          );
        }
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              setOpenMenuId(null);
              setMobileMenuOpen(false);
              item.onSelect?.();
            }}
            className={`flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-[11px] transition disabled:cursor-not-allowed disabled:opacity-40 ${hoverItem}`}
          >
            <span className="flex items-center gap-1.5">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center">
                {item.checked ? <Check className="h-3 w-3" /> : null}
              </span>
              <span>{item.label}</span>
            </span>
            {item.shortcut && (
              <span className="shrink-0 font-mono text-[10px] opacity-65">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={barRef}
      className={`relative flex h-9 shrink-0 items-center justify-between gap-2 border-b px-2 select-none ${surface}`}
    >
      {/* Left: Logo + Menus */}
      <div className="flex min-w-0 items-center gap-0.5">
        <button
          type="button"
          onClick={safeBack}
          title="Back to VidyaSetu Home"
          className={`mr-1 inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-extrabold transition ${
            isDark ? "text-indigo-300 hover:bg-slate-800" : "text-indigo-700 hover:bg-slate-200"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">VidyaSetu</span>
        </button>

        {/* Desktop full menus */}
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Coding Lab menu bar">
          {menus.map((menu) => {
            const isOpen = openMenuId === menu.id;
            return (
              <div
                key={menu.id}
                className="relative"
                onMouseEnter={() => {
                  if (openMenuId && openMenuId !== menu.id) setOpenMenuId(menu.id);
                }}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                    isOpen
                      ? isDark
                        ? "bg-slate-700 text-white"
                        : "bg-slate-300 text-slate-900"
                      : isDark
                      ? "hover:bg-slate-800 hover:text-white"
                      : "hover:bg-slate-200"
                  }`}
                >
                  {menu.label}
                </button>
                {isOpen && renderMenuList(menu.items)}
              </div>
            );
          })}
        </nav>

        {/* Narrow screens: File + Run + overflow Menu */}
        <div className="flex items-center gap-0.5 lg:hidden">
          {menus
            .filter((m) => primaryMenuIds.has(m.id))
            .map((menu) => {
              const isOpen = openMenuId === menu.id;
              return (
                <div key={menu.id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setOpenMenuId(isOpen ? null : menu.id);
                    }}
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${
                      isOpen
                        ? isDark
                          ? "bg-slate-700 text-white"
                          : "bg-slate-300"
                        : isDark
                        ? "hover:bg-slate-800"
                        : "hover:bg-slate-200"
                    }`}
                  >
                    {menu.label}
                  </button>
                  {isOpen && renderMenuList(menu.items)}
                </div>
              );
            })}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                setMobileMenuOpen((v) => !v);
              }}
              aria-label="More menus"
              className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-semibold ${
                mobileMenuOpen
                  ? isDark
                    ? "bg-slate-700 text-white"
                    : "bg-slate-300"
                  : isDark
                  ? "hover:bg-slate-800"
                  : "hover:bg-slate-200"
              }`}
            >
              <Menu className="h-3.5 w-3.5" />
            </button>
            {mobileMenuOpen && (
              <div
                className={`absolute top-full left-0 z-50 mt-0.5 max-h-[70vh] w-56 overflow-y-auto rounded-md border py-1 shadow-2xl ${dropdownSurface}`}
              >
                {menus
                  .filter((m) => !primaryMenuIds.has(m.id))
                  .map((menu) => (
                    <div key={menu.id} className="py-1">
                      <div
                        className={`px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          isDark ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        {menu.label}
                      </div>
                      {menu.items
                        .filter((i) => !i.separator)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            disabled={item.disabled}
                            onClick={() => {
                              setMobileMenuOpen(false);
                              item.onSelect?.();
                            }}
                            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] disabled:opacity-40 ${hoverItem}`}
                          >
                            <span>{item.label}</span>
                            {item.shortcut && (
                              <span className="font-mono text-[9px] opacity-65">{item.shortcut}</span>
                            )}
                          </button>
                        ))}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center: Back / Forward + Command Center Search */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
        <button
          type="button"
          onClick={onGoBack}
          disabled={!canGoBack}
          title="Navigate Back (Tab History)"
          aria-label="Navigate Back"
          className={`hidden h-6 w-6 shrink-0 items-center justify-center rounded sm:inline-flex disabled:opacity-30 ${
            isDark ? "hover:bg-slate-800" : "hover:bg-slate-200"
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onGoForward}
          disabled={!canGoForward}
          title="Navigate Forward (Tab History)"
          aria-label="Navigate Forward"
          className={`hidden h-6 w-6 shrink-0 items-center justify-center rounded sm:inline-flex disabled:opacity-30 ${
            isDark ? "hover:bg-slate-800" : "hover:bg-slate-200"
          }`}
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onOpenCommandCenter("")}
          title="Search files, programs, lessons, or commands (Ctrl+P / Ctrl+Shift+P)"
          className={`flex h-6 w-full max-w-md min-w-0 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[11px] transition ${
            isDark
              ? "border-slate-700 bg-slate-900/80 text-slate-300 hover:border-indigo-500/70"
              : "border-slate-300 bg-white text-slate-600 hover:border-indigo-500"
          }`}
        >
          <Search className="h-3 w-3 shrink-0 opacity-70" />
          <span className="truncate">{activeFilename} — Search or Run Command</span>
          <span className="hidden shrink-0 font-mono text-[9px] opacity-60 md:inline">Ctrl+P</span>
        </button>
      </div>

      {/* Right: AI Tutor + Panel Layout Toggle */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleTutor}
          title="Toggle AI Coding Tutor"
          className="inline-flex h-6 items-center gap-1 rounded bg-indigo-600/90 px-2 text-[10px] font-bold text-white hover:bg-indigo-500"
        >
          <Sparkles className="h-3 w-3" />
          <span className="hidden sm:inline">AI Tutor</span>
        </button>
        <button
          type="button"
          onClick={onCycleLayout}
          title="Cycle Panel Layout (Sidebar / Terminal)"
          aria-label="Cycle Panel Layout"
          className={`inline-flex h-6 items-center gap-0.5 rounded px-1.5 ${
            isDark ? "hover:bg-slate-800 text-slate-300" : "hover:bg-slate-200 text-slate-700"
          }`}
        >
          <PanelLeft className="h-3.5 w-3.5" />
          <PanelBottom className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
