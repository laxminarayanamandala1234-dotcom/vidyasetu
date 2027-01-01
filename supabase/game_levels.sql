CREATE TABLE IF NOT EXISTS public.game_level_progress (
  user_id TEXT NOT NULL,
  track_key TEXT NOT NULL,
  game_level INTEGER NOT NULL CHECK (game_level BETWEEN 1 AND 10),
  best_stars SMALLINT NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 5),
  best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0),
  unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, track_key, game_level)
);

ALTER TABLE public.game_level_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own game level progress"
  ON public.game_level_progress;
CREATE POLICY "Users can read their own game level progress"
  ON public.game_level_progress FOR SELECT
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can create their own game level progress"
  ON public.game_level_progress;
CREATE POLICY "Users can create their own game level progress"
  ON public.game_level_progress FOR INSERT
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can update their own game level progress"
  ON public.game_level_progress;
CREATE POLICY "Users can update their own game level progress"
  ON public.game_level_progress FOR UPDATE
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);
