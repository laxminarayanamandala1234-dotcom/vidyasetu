-- VidyaSetu 3-Tier Search & Multimodal Notes Schema (Supabase / PostgreSQL)
-- Idempotent migration: safe to run repeatedly in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Notes table (strictly scoped by board, class_or_year, semester, subject, unit)
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  board TEXT NOT NULL,
  stream TEXT NOT NULL DEFAULT '',
  class_or_year TEXT NOT NULL,
  semester TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  unit TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  body_text TEXT NOT NULL,
  key_points TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  file_url TEXT,
  source_type TEXT NOT NULL DEFAULT 'verified_syllabus'
    CHECK (source_type IN ('verified_syllabus', 'web_grounded', 'ai_generated', 'student_upload')),
  tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  approved BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(unit, '') || ' ' ||
      coalesce(topic, '') || ' ' ||
      coalesce(body_text, '')
    )
  ) STORED,
  CONSTRAINT notes_unique_item UNIQUE (board, class_or_year, semester, subject, unit, title)
);

-- 2. Safe column & constraint guards if public.notes existed previously
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'stream') THEN
    ALTER TABLE public.notes ADD COLUMN stream TEXT NOT NULL DEFAULT '';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'topic') THEN
    ALTER TABLE public.notes ADD COLUMN topic TEXT NOT NULL DEFAULT '';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'key_points') THEN
    ALTER TABLE public.notes ADD COLUMN key_points TEXT[] NOT NULL DEFAULT '{}'::TEXT[];
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'file_url') THEN
    ALTER TABLE public.notes ADD COLUMN file_url TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'tags') THEN
    ALTER TABLE public.notes ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[];
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'approved') THEN
    ALTER TABLE public.notes ADD COLUMN approved BOOLEAN NOT NULL DEFAULT true;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'created_at') THEN
    ALTER TABLE public.notes ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();
  END IF;

  -- Normalize nullable semester/stream/topic before enforcing NOT NULL DEFAULT ''
  UPDATE public.notes SET semester = '' WHERE semester IS NULL;
  UPDATE public.notes SET stream = '' WHERE stream IS NULL;
  UPDATE public.notes SET topic = '' WHERE topic IS NULL;

  ALTER TABLE public.notes ALTER COLUMN semester SET DEFAULT '';
  ALTER TABLE public.notes ALTER COLUMN semester SET NOT NULL;
  ALTER TABLE public.notes ALTER COLUMN stream SET DEFAULT '';
  ALTER TABLE public.notes ALTER COLUMN stream SET NOT NULL;
  ALTER TABLE public.notes ALTER COLUMN topic SET DEFAULT '';
  ALTER TABLE public.notes ALTER COLUMN topic SET NOT NULL;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notes' AND column_name = 'search_vector'
  ) THEN
    ALTER TABLE public.notes ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
      to_tsvector(
        'simple',
        coalesce(title, '') || ' ' ||
        coalesce(unit, '') || ' ' ||
        coalesce(topic, '') || ' ' ||
        coalesce(body_text, '')
      )
    ) STORED;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'notes_unique_item' AND conrelid = 'public.notes'::regclass
  ) THEN
    ALTER TABLE public.notes
      ADD CONSTRAINT notes_unique_item UNIQUE (board, class_or_year, semester, subject, unit, title);
  END IF;
END $$;

-- 3. Row Level Security: read-only for approved notes; writes stay server-side via secret key
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read access to approved notes" ON public.notes;
CREATE POLICY "Allow read access to approved notes"
  ON public.notes
  FOR SELECT
  USING (approved = true);

-- 4. Indexes for FTS, strict scope filtering, and typo-tolerant trigram suggestions
CREATE INDEX IF NOT EXISTS notes_search_idx ON public.notes USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS notes_scope_idx ON public.notes (board, class_or_year, semester, subject);
CREATE INDEX IF NOT EXISTS notes_title_trgm_idx ON public.notes USING GIN (title gin_trgm_ops);

-- 5. Scoped Full-Text + Partial ILIKE Search RPC
CREATE OR REPLACE FUNCTION public.search_notes_scoped(
  p_query TEXT,
  p_board TEXT DEFAULT '',
  p_stream TEXT DEFAULT '',
  p_class_or_year TEXT DEFAULT '',
  p_semester TEXT DEFAULT '',
  p_subject TEXT DEFAULT '',
  p_unit TEXT DEFAULT '',
  p_limit INT DEFAULT 20
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  board TEXT,
  stream TEXT,
  class_or_year TEXT,
  semester TEXT,
  subject TEXT,
  unit TEXT,
  topic TEXT,
  preview_text TEXT,
  body_text TEXT,
  key_points TEXT[],
  source_type TEXT,
  tags TEXT[],
  file_url TEXT,
  created_at TIMESTAMPTZ,
  rank REAL
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_query TEXT := NULLIF(btrim(coalesce(p_query, '')), '');
  v_board TEXT := NULLIF(btrim(coalesce(p_board, '')), '');
  v_stream TEXT := NULLIF(btrim(coalesce(p_stream, '')), '');
  v_class TEXT := NULLIF(btrim(coalesce(p_class_or_year, '')), '');
  v_sem TEXT := NULLIF(btrim(coalesce(p_semester, '')), '');
  v_subject TEXT := NULLIF(btrim(coalesce(p_subject, '')), '');
  v_unit TEXT := NULLIF(btrim(coalesce(p_unit, '')), '');
  v_limit INT := LEAST(GREATEST(coalesce(p_limit, 20), 1), 50);
  v_tsq tsquery;
  v_like TEXT;
BEGIN
  IF v_query IS NULL THEN
    RETURN;
  END IF;

  v_tsq := websearch_to_tsquery('simple', v_query);
  IF v_tsq IS NOT NULL AND numnode(v_tsq) = 0 THEN
    v_tsq := NULL;
  END IF;

  v_like := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  RETURN QUERY
  SELECT
    n.id,
    n.title,
    n.board,
    n.stream,
    n.class_or_year,
    n.semester,
    n.subject,
    n.unit,
    n.topic,
    LEFT(n.body_text, 500) AS preview_text,
    n.body_text,
    n.key_points,
    n.source_type,
    n.tags,
    n.file_url,
    n.created_at,
    (
      CASE
        WHEN v_tsq IS NOT NULL AND n.search_vector @@ v_tsq
          THEN 1.0 + ts_rank(n.search_vector, v_tsq)
        ELSE 0.25
      END
    )::REAL AS rank
  FROM public.notes n
  WHERE n.approved = true
    AND (v_board IS NULL OR lower(n.board) = lower(v_board))
    AND (
      v_stream IS NULL
      OR lower(n.stream) = lower(v_stream)
      OR lower(v_stream) = ANY(string_to_array(lower(n.stream), ','))
    )
    AND (v_class IS NULL OR lower(n.class_or_year) = lower(v_class))
    AND (v_sem IS NULL OR lower(n.semester) = lower(v_sem))
    AND (v_subject IS NULL OR lower(n.subject) = lower(v_subject))
    AND (v_unit IS NULL OR lower(n.unit) = lower(v_unit))
    AND (
      (v_tsq IS NOT NULL AND n.search_vector @@ v_tsq)
      OR n.title ILIKE v_like ESCAPE '\'
      OR n.topic ILIKE v_like ESCAPE '\'
      OR n.unit ILIKE v_like ESCAPE '\'
    )
  ORDER BY rank DESC, n.created_at DESC
  LIMIT v_limit;
END;
$$;

-- 6. Typo-tolerant Title Suggestion RPC (uses word_similarity so short typos match long titles)
CREATE OR REPLACE FUNCTION public.suggest_note_titles(
  p_query TEXT,
  p_board TEXT DEFAULT '',
  p_stream TEXT DEFAULT '',
  p_class_or_year TEXT DEFAULT '',
  p_semester TEXT DEFAULT '',
  p_subject TEXT DEFAULT '',
  p_limit INT DEFAULT 5
)
RETURNS TABLE (
  title TEXT,
  unit TEXT,
  score REAL
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_query TEXT := NULLIF(btrim(coalesce(p_query, '')), '');
  v_board TEXT := NULLIF(btrim(coalesce(p_board, '')), '');
  v_stream TEXT := NULLIF(btrim(coalesce(p_stream, '')), '');
  v_class TEXT := NULLIF(btrim(coalesce(p_class_or_year, '')), '');
  v_sem TEXT := NULLIF(btrim(coalesce(p_semester, '')), '');
  v_subject TEXT := NULLIF(btrim(coalesce(p_subject, '')), '');
  v_limit INT := LEAST(GREATEST(coalesce(p_limit, 5), 1), 15);
BEGIN
  IF v_query IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    n.title,
    n.unit,
    MAX(GREATEST(word_similarity(v_query, n.title), similarity(n.title, v_query)))::REAL AS score
  FROM public.notes n
  WHERE n.approved = true
    AND (v_board IS NULL OR lower(n.board) = lower(v_board))
    AND (
      v_stream IS NULL
      OR lower(n.stream) = lower(v_stream)
      OR lower(v_stream) = ANY(string_to_array(lower(n.stream), ','))
    )
    AND (v_class IS NULL OR lower(n.class_or_year) = lower(v_class))
    AND (v_sem IS NULL OR lower(n.semester) = lower(v_sem))
    AND (v_subject IS NULL OR lower(n.subject) = lower(v_subject))
    AND GREATEST(word_similarity(v_query, n.title), similarity(n.title, v_query)) > 0.2
  GROUP BY n.title, n.unit
  ORDER BY score DESC
  LIMIT v_limit;
END;
$$;

-- 7. Restrict RPC execution to backend service_role (never public/anon)
REVOKE ALL ON FUNCTION public.search_notes_scoped(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.suggest_note_titles(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.search_notes_scoped(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;
    GRANT EXECUTE ON FUNCTION public.suggest_note_titles(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;
  END IF;
END $$;
