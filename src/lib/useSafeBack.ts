"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

export function useSafeBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    const referrer = document.referrer;
    if (referrer) {
      try {
        if (new URL(referrer).origin === window.location.origin && window.history.length > 1) {
          router.back();
          return;
        }
      } catch {
        // An invalid referrer uses the safe workspace fallback.
      }
    }
    router.replace("/");
  }, [router]);
}
