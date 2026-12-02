ALTER TABLE public.workout_sessions ADD COLUMN IF NOT EXISTS client_session_id text, ADD COLUMN IF NOT EXISTS session_details jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS workout_sessions_client_dedup ON public.workout_sessions(user_id,client_session_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_sessions TO authenticated;
GRANT ALL ON public.workout_sessions TO service_role;
CREATE TABLE public.nutrition_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 consumed_on date NOT NULL,
 meal text NOT NULL CHECK (meal IN ('Breakfast','Lunch','Dinner','Snack')),
 food text NOT NULL CHECK (length(btrim(food)) BETWEEN 1 AND 200),
 calories numeric NOT NULL CHECK (calories >= 0 AND calories <= 20000),
 protein numeric CHECK (protein >= 0 AND protein <= 2000),
 carbs numeric CHECK (carbs >= 0 AND carbs <= 2000),
 fat numeric CHECK (fat >= 0 AND fat <= 2000),
 legacy_key text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,legacy_key)
);
GRANT SELECT, INSERT, DELETE ON public.nutrition_logs TO authenticated;
GRANT ALL ON public.nutrition_logs TO service_role;
ALTER TABLE public.nutrition_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own meals" ON public.nutrition_logs FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY "Add own meals" ON public.nutrition_logs FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid());
CREATE POLICY "Delete own meals" ON public.nutrition_logs FOR DELETE TO authenticated USING (user_id=auth.uid());
CREATE INDEX nutrition_logs_user_date_idx ON public.nutrition_logs(user_id,consumed_on DESC,created_at DESC);
ALTER PUBLICATION supabase_realtime ADD TABLE public.nutrition_logs;