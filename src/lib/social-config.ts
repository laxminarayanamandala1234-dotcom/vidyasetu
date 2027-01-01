import "server-only";
import type { SocialLink } from "./content-update-types";

const SOCIAL_HOSTS: Record<string, string[]> = {
  VIDYASETU_YOUTUBE_URL: ["youtube.com", "www.youtube.com", "youtu.be"],
  VIDYASETU_TELEGRAM_URL: ["t.me", "telegram.me"],
  VIDYASETU_INSTAGRAM_URL: ["instagram.com", "www.instagram.com"],
  VIDYASETU_X_URL: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  VIDYASETU_LINKEDIN_URL: ["linkedin.com", "www.linkedin.com"],
};

const SOCIAL_LABELS: Record<string, string> = {
  VIDYASETU_YOUTUBE_URL: "YouTube",
  VIDYASETU_TELEGRAM_URL: "Telegram",
  VIDYASETU_INSTAGRAM_URL: "Instagram",
  VIDYASETU_X_URL: "X",
  VIDYASETU_LINKEDIN_URL: "LinkedIn",
};

export function getOfficialSocialLinks(): SocialLink[] {
  return Object.entries(SOCIAL_HOSTS).flatMap(([key, allowedHosts]) => {
    const raw = process.env[key]?.trim();
    if (!raw) return [];
    try {
      const url = new URL(raw);
      if (
        url.protocol !== "https:" ||
        !allowedHosts.includes(url.hostname.toLowerCase()) ||
        url.pathname === "#" ||
        url.username ||
        url.password
      ) {
        return [];
      }
      return [{ label: SOCIAL_LABELS[key], url: url.toString() }];
    } catch {
      return [];
    }
  });
}
