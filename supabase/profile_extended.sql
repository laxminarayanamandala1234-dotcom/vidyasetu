-- Idempotent Supabase migration for extended two-step student registration profile fields.
-- Run this in Supabase SQL Editor after supabase/profile_fix.sql.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS education_level TEXT NOT NULL DEFAULT 'btech';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS tenth_percentage TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS tenth_board TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS tenth_hall_ticket TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS inter_percentage TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wrote_competitive_exam BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS competitive_exam_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS competitive_exam_score TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS registration_complete BOOLEAN NOT NULL DEFAULT FALSE;

-- Keep registration_complete in sync for already-onboarded students.
UPDATE public.profiles
SET registration_complete = TRUE
WHERE onboarding_completed = TRUE AND registration_complete = FALSE;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_education_level_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_education_level_check
  CHECK (education_level IN ('school', 'inter', 'btech', 'degree_other'));
