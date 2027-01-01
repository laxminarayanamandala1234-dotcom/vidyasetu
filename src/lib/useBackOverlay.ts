"use client";

import { useEffect, useId, useRef } from "react";

interface BackOverlayEntry {
  id: string;
  close: () => void;
}

const overlays: BackOverlayEntry[] = [];
let listenerAttached = false;
let pendingProgrammaticPops = 0;

function handlePopState() {
  if (pendingProgrammaticPops > 0) {
    pendingProgrammaticPops -= 1;
    return;
  }
  overlays[overlays.length - 1]?.close();
}

export function useBackOverlay(open: boolean, onBack: () => void): void {
  const id = useId();
  const closeRef = useRef(onBack);
  const cleanupTimerRef = useRef<number | null>(null);
  const cleanupPopPendingRef = useRef(false);
  closeRef.current = onBack;

  useEffect(() => {
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
      if (cleanupPopPendingRef.current) {
        pendingProgrammaticPops -= 1;
        cleanupPopPendingRef.current = false;
      }
    }
    if (!open) return;
    const entry: BackOverlayEntry = { id, close: () => closeRef.current() };
    overlays.push(entry);
    window.history.pushState(
      { ...(window.history.state || {}), __vidyasetuBackOverlay: id },
      ""
    );
    if (!listenerAttached) {
      window.addEventListener("popstate", handlePopState);
      listenerAttached = true;
    }

    return () => {
      const index = overlays.findIndex((overlay) => overlay.id === id);
      if (index !== -1) overlays.splice(index, 1);
      if (window.history.state?.__vidyasetuBackOverlay === id) {
        pendingProgrammaticPops += 1;
        cleanupPopPendingRef.current = true;
        cleanupTimerRef.current = window.setTimeout(() => {
          cleanupTimerRef.current = null;
          cleanupPopPendingRef.current = false;
          window.history.back();
        }, 0);
      }
    };
  }, [id, open]);
}
