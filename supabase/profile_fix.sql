-- Supabase Auth profile schema only. The current app profile API uses SQLite,
-- so applying this migration alone does not change its runtime data store.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Student',
  email TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL DEFAULT '',
  roll_number TEXT NOT NULL DEFAULT '',
  institution_name TEXT NOT NULL DEFAULT '',
  course_branch TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  stream TEXT NOT NULL DEFAULT 'engineering',
  school_board TEXT NOT NULL DEFAULT 'TS',
  school_class TEXT NOT NULL DEFAULT '10',
  inter_board TEXT NOT NULL DEFAULT 'TGBIE',
  inter_year TEXT NOT NULL DEFAULT '1',
  inter_group TEXT NOT NULL DEFAULT 'MPC',
  eng_regulation TEXT NOT NULL DEFAULT 'JNTUH-R25',
  eng_year TEXT NOT NULL DEFAULT '1',
  eng_semester TEXT NOT NULL DEFAULT '1',
  eng_branch TEXT NOT NULL DEFAULT 'CSE',
  competitive_track TEXT NOT NULL DEFAULT 'none',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  daily_study_hours NUMERIC(4, 1) NOT NULL DEFAULT 4,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  xp INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT 'Student';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mobile TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS roll_number TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institution_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS course_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stream TEXT NOT NULL DEFAULT 'engineering';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS school_board TEXT NOT NULL DEFAULT 'TS';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS school_class TEXT NOT NULL DEFAULT '10';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS inter_board TEXT NOT NULL DEFAULT 'TGBIE';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS inter_year TEXT NOT NULL DEFAULT '1';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS inter_group TEXT NOT NULL DEFAULT 'MPC';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS eng_regulation TEXT NOT NULL DEFAULT 'JNTUH-R25';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS eng_year TEXT NOT NULL DEFAULT '1';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS eng_semester TEXT NOT NULL DEFAULT '1';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS eng_branch TEXT NOT NULL DEFAULT 'CSE';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS competitive_track TEXT NOT NULL DEFAULT 'none';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_study_hours NUMERIC(4, 1) NOT NULL DEFAULT 4;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS streak_days INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own profile" ON public.profiles;
CREATE POLICY "Users can read their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;
CREATE POLICY "Users can create their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, mobile)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''), NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), 'Student'),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.phone, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();
