CREATE TABLE public.admin_unlocks (
  user_id uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  secret_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.admin_unlocks FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_unlocks TO service_role;
ALTER TABLE public.admin_unlocks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_unlock_attempts (
  key text PRIMARY KEY,
  attempts int NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.admin_unlock_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_unlock_attempts TO service_role;
ALTER TABLE public.admin_unlock_attempts ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.take_admin_unlock_attempt(_key text, _limit int, _window interval)
RETURNS boolean
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO public.admin_unlock_attempts AS a (key, attempts) VALUES (_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start < now() - _window THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start < now() - _window THEN now() ELSE a.window_start END
  RETURNING a.attempts <= _limit;
$$;
REVOKE EXECUTE ON FUNCTION public.take_admin_unlock_attempt(text, int, interval) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_admin_unlock_attempt(text, int, interval) TO service_role;

-- Admin privileges now require an active admin-password unlock in addition to the role.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin')
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = auth.uid() AND u.expires_at > now());
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role IN ('admin','super_admin'))
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = _user_id AND u.expires_at > now());
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = 'super_admin')
     AND EXISTS (SELECT 1 FROM public.admin_unlocks u WHERE u.user_id = _user_id AND u.expires_at > now());
$$;