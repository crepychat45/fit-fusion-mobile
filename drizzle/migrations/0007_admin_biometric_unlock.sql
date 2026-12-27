CREATE TABLE public.admin_passkeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  credential_id text NOT NULL UNIQUE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  transports text[] NOT NULL DEFAULT '{}',
  rp_id text NOT NULL,
  label text NOT NULL,
  secret_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX admin_passkeys_user_rp_idx ON public.admin_passkeys (user_id, rp_id);
REVOKE ALL ON public.admin_passkeys FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_passkeys TO service_role;
ALTER TABLE public.admin_passkeys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_passkey_challenges (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('register', 'unlock')),
  challenge text NOT NULL,
  rp_id text NOT NULL,
  origin text NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, kind)
);
REVOKE ALL ON public.admin_passkey_challenges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_passkey_challenges TO service_role;
ALTER TABLE public.admin_passkey_challenges ENABLE ROW LEVEL SECURITY;