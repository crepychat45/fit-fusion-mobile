CREATE TABLE public.body_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 recorded_on date NOT NULL,
 weight_kg numeric CHECK (weight_kg >= 20 AND weight_kg <= 400),
 waist_cm numeric CHECK (waist_cm >= 10 AND waist_cm <= 300),
 chest_cm numeric CHECK (chest_cm >= 10 AND chest_cm <= 300),
 arms_cm numeric CHECK (arms_cm >= 10 AND arms_cm <= 300),
 thighs_cm numeric CHECK (thighs_cm >= 10 AND thighs_cm <= 300),
 legacy_key text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id, legacy_key),
 CHECK (num_nonnulls(weight_kg, waist_cm, chest_cm, arms_cm, thighs_cm) > 0)
);
GRANT SELECT, INSERT, DELETE ON public.body_records TO authenticated;
GRANT ALL ON public.body_records TO service_role;
ALTER TABLE public.body_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own body records" ON public.body_records FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Add own body records" ON public.body_records FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Delete own body records" ON public.body_records FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE INDEX body_records_user_date_idx ON public.body_records(user_id, recorded_on DESC, created_at DESC);

CREATE TABLE public.strength_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 performed_on date NOT NULL,
 exercise text NOT NULL CHECK (length(btrim(exercise)) BETWEEN 1 AND 80),
 weight_kg numeric NOT NULL CHECK (weight_kg >= 0 AND weight_kg <= 1000),
 reps integer NOT NULL CHECK (reps BETWEEN 1 AND 500),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.strength_logs TO authenticated;
GRANT ALL ON public.strength_logs TO service_role;
ALTER TABLE public.strength_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own strength logs" ON public.strength_logs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Add own strength logs" ON public.strength_logs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Delete own strength logs" ON public.strength_logs FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE INDEX strength_logs_user_date_idx ON public.strength_logs(user_id, performed_on DESC, created_at DESC);

CREATE TABLE public.security_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 kind text NOT NULL CHECK (kind IN ('sign_in','sign_out','password_changed','app_lock_on','app_lock_off','other_devices_signed_out')),
 device text NOT NULL DEFAULT '' CHECK (length(device) <= 200),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.security_events TO authenticated;
GRANT ALL ON public.security_events TO service_role;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own security events" ON public.security_events FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Add own security events" ON public.security_events FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE INDEX security_events_user_time_idx ON public.security_events(user_id, created_at DESC);

ALTER PUBLICATION supabase_realtime ADD TABLE public.body_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.strength_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.security_events;