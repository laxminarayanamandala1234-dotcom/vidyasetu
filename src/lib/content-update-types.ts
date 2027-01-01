export type ContentUpdateSource = "rss" | "youtube" | "telegram" | "manual";

export interface ContentUpdate {
  id: string;
  source_type: ContentUpdateSource;
  external_id: string;
  title: string;
  summary: string;
  url: string | null;
  exam_tag: string | null;
  board: string | null;
  subject: string | null;
  approved: boolean;
  published_at: string | null;
  created_at: string;
}

export interface SocialLink {
  label: string;
  url: string;
}
