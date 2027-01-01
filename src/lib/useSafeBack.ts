"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

const AUTH_ROUTE_PREFIXES = ["/login", "/register", "/onboarding"];

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function useSafeBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    const referrer = document.referrer;
    if (referrer) {
      try {
        const parsed = new URL(referrer);
        if (
          parsed.origin === window.location.origin &&
          !isAuthRoute(parsed.pathname) &&
          window.history.length > 1
        ) {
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
