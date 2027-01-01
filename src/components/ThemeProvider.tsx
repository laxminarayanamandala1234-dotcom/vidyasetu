"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ThemeContext, type ThemeMode } from "@/lib/theme-context";
import { AUTH_LOGOUT_STORAGE_KEY } from "@/lib/auth-events";
const THEME_STORAGE_KEY = (userId: string) => `vidyasetu:theme:${userId}`;

function applyTheme(theme: ThemeMode) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.dataset.theme = theme;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const themeRef = useRef<ThemeMode>("light");
  const userIdRef = useRef("guest");

  useEffect(() => {
    let active = true;
    async function loadUserTheme(signedInUserId?: string) {
      let userId = signedInUserId || "guest";
      try {
        if (!signedInUserId) {
          const response = await fetch("/api/auth/session", { cache: "no-store" });
          if (response.ok) {
            const data = (await response.json()) as { profile?: { userId?: string } | null };
            if (data.profile?.userId) userId = data.profile.userId;
          }
        }
      } catch (error) {
        console.error("Could not load the signed-in theme identity.", error);
      }
      if (!active) return;
      userIdRef.current = userId;
      let savedTheme: string | null = null;
      try {
        savedTheme = localStorage.getItem(THEME_STORAGE_KEY(userId));
      } catch (error) {
        console.error("Could not load the saved theme.", error);
      }
      const initialTheme: ThemeMode =
        savedTheme === "dark" || savedTheme === "light"
          ? savedTheme
          : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
      applyTheme(initialTheme);
      themeRef.current = initialTheme;
      setTheme(initialTheme);
    }
    const handleProfileUpdate = (event: Event) => {
      const profile = (event as CustomEvent<{ userId?: string }>).detail;
      if (profile?.userId) void loadUserTheme(profile.userId);
    };
    const handleProfileLogout = () => { void loadUserTheme("guest"); };
    const handleCrossTabLogout = (event: StorageEvent) => {
      if (event.key === AUTH_LOGOUT_STORAGE_KEY) handleProfileLogout();
    };
    void loadUserTheme();
    window.addEventListener("vidyasetu:profile-updated", handleProfileUpdate);
    window.addEventListener("vidyasetu:profile-logged-out", handleProfileLogout);
    window.addEventListener("storage", handleCrossTabLogout);
    return () => {
      active = false;
      window.removeEventListener("vidyasetu:profile-updated", handleProfileUpdate);
      window.removeEventListener("vidyasetu:profile-logged-out", handleProfileLogout);
      window.removeEventListener("storage", handleCrossTabLogout);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme = themeRef.current === "dark" ? "light" : "dark";
    themeRef.current = nextTheme;
    document.documentElement.classList.add("theme-transition");
    applyTheme(nextTheme);
    window.setTimeout(() => document.documentElement.classList.remove("theme-transition"), 220);
    try {
      localStorage.setItem(THEME_STORAGE_KEY(userIdRef.current), nextTheme);
    } catch {
      console.error("Could not save the selected theme.");
    }
    setTheme(nextTheme);
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
