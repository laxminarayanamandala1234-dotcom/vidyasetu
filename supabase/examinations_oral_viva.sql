-- Idempotent migration adding Oral Viva & Written/Oral marks breakdown to public.exam_attempts.
-- Run this in Supabase SQL Editor after supabase/examinations.sql.

ALTER TABLE public.exam_attempts ADD COLUMN IF NOT EXISTS written_marks INTEGER;
ALTER TABLE public.exam_attempts ADD COLUMN IF NOT EXISTS written_total_marks INTEGER;
ALTER TABLE public.exam_attempts ADD COLUMN IF NOT EXISTS oral_marks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.exam_attempts ADD COLUMN IF NOT EXISTS oral_total_marks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.exam_attempts ADD COLUMN IF NOT EXISTS oral_review_json JSONB NOT NULL DEFAULT '[]'::jsonb;
