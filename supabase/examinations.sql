CREATE TABLE IF NOT EXISTS public.daily_exams (
  id UUID PRIMARY KEY,
  exam_date DATE NOT NULL,
  stream_key TEXT NOT NULL,
  stream_label TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 180),
  total_marks INTEGER NOT NULL CHECK (total_marks > 0),
  questions_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT daily_exams_date_stream_unique UNIQUE (exam_date, stream_key)
);

CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  daily_exam_id UUID NOT NULL REFERENCES public.daily_exams(id) ON DELETE CASCADE,
  exam_date DATE NOT NULL,
  stream_key TEXT NOT NULL,
  is_official BOOLEAN NOT NULL DEFAULT TRUE,
  answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  marks_obtained INTEGER NOT NULL CHECK (marks_obtained >= 0),
  total_marks INTEGER NOT NULL CHECK (total_marks > 0),
  percentage NUMERIC(5, 2) NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  grade TEXT NOT NULL CHECK (grade IN ('O', 'A+', 'A', 'B+', 'B', 'C', 'F')),
  grade_point SMALLINT NOT NULL CHECK (grade_point BETWEEN 0 AND 10),
  passed BOOLEAN NOT NULL,
  correct_count INTEGER NOT NULL CHECK (correct_count >= 0),
  wrong_count INTEGER NOT NULL CHECK (wrong_count >= 0),
  unanswered_count INTEGER NOT NULL CHECK (unanswered_count >= 0),
  time_taken_sec INTEGER NOT NULL DEFAULT 0 CHECK (time_taken_sec >= 0),
  tab_switch_count INTEGER NOT NULL DEFAULT 0 CHECK (tab_switch_count >= 0),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS exam_attempts_official_daily_unique
  ON public.exam_attempts(user_id, exam_date, stream_key)
  WHERE is_official = TRUE;
CREATE INDEX IF NOT EXISTS exam_attempts_user_official_submitted
  ON public.exam_attempts(user_id, is_official, submitted_at DESC);

ALTER TABLE public.daily_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own exam attempts" ON public.exam_attempts;
CREATE POLICY "Users can read their own exam attempts"
  ON public.exam_attempts FOR SELECT
  USING (auth.uid()::text = user_id);

REVOKE ALL ON public.daily_exams FROM anon, authenticated;
REVOKE ALL ON public.exam_attempts FROM anon, authenticated;
GRANT SELECT ON public.exam_attempts TO authenticated;
GRANT ALL ON public.daily_exams TO service_role;
GRANT ALL ON public.exam_attempts TO service_role;
