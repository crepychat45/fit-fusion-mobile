REVOKE INSERT, UPDATE, DELETE ON public.user_subscriptions FROM anon, authenticated;
GRANT SELECT ON public.user_subscriptions TO authenticated;
GRANT ALL ON public.user_subscriptions TO service_role;
DROP POLICY IF EXISTS "Admins can update any subscription" ON public.user_subscriptions;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions
 ADD COLUMN IF NOT EXISTS provider_event_at timestamptz,
 ADD COLUMN IF NOT EXISTS trial_expires_at timestamptz,
 ADD COLUMN IF NOT EXISTS grace_expires_at timestamptz;
CREATE TABLE public.billing_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 provider text NOT NULL,
 environment text NOT NULL CHECK (environment IN ('live','sandbox')),
 event_id text NOT NULL,
 subscription_reference text NOT NULL,
 user_id uuid,
 event_at timestamptz NOT NULL,
 processing_status text NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received','processed','stale','unmapped')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,environment,event_id)
);
GRANT SELECT ON public.billing_events TO authenticated;
GRANT ALL ON public.billing_events TO service_role;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read billing events" ON public.billing_events FOR SELECT TO authenticated USING (public.is_admin_or_super());
CREATE INDEX billing_events_subscription_idx ON public.billing_events(provider,environment,subscription_reference,event_at DESC);
CREATE OR REPLACE FUNCTION public.reconcile_legacy_billing_event(p_event_id text,p_occurred_at timestamptz,p_subscription_id text,p_environment text,p_patch jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE existing public.user_subscriptions%ROWTYPE; inserted_id uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server operation required'; END IF;
 IF p_environment NOT IN ('live','sandbox') OR p_event_id IS NULL OR length(p_event_id) NOT BETWEEN 1 AND 255 OR p_subscription_id IS NULL OR p_occurred_at IS NULL OR jsonb_typeof(p_patch) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid billing event'; END IF;
 IF p_patch->>'status' NOT IN ('active','trialing','past_due','cancelled','paused','expired','refunded') OR p_patch->>'status' IS NULL THEN RAISE EXCEPTION 'Invalid billing status'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_environment || ':' || p_subscription_id, 0));
 INSERT INTO public.billing_events(provider,environment,event_id,subscription_reference,event_at)
 VALUES('paddle',p_environment,p_event_id,p_subscription_id,p_occurred_at)
 ON CONFLICT(provider,environment,event_id) DO NOTHING RETURNING id INTO inserted_id;
 IF inserted_id IS NULL THEN RETURN 'duplicate'; END IF;
 SELECT * INTO existing FROM public.user_subscriptions WHERE paddle_subscription_id=p_subscription_id AND environment=p_environment FOR UPDATE;
 IF NOT FOUND THEN
   UPDATE public.billing_events SET processing_status='unmapped' WHERE id=inserted_id;
   RETURN 'unmapped';
 END IF;
 UPDATE public.billing_events SET user_id=existing.user_id WHERE id=inserted_id;
 IF existing.provider_event_at IS NOT NULL AND existing.provider_event_at >= p_occurred_at THEN
   UPDATE public.billing_events SET processing_status='stale' WHERE id=inserted_id;
   RETURN 'stale';
 END IF;
 IF p_patch->>'status' IN ('active','trialing') AND p_patch->>'expires_at' IS NULL THEN RAISE EXCEPTION 'Provider billing period required'; END IF;
 IF p_patch->>'plan_id' IS NOT NULL AND p_patch->>'plan_id' NOT IN ('starter','pro','elite','ultimate') THEN RAISE EXCEPTION 'Invalid plan'; END IF;
 UPDATE public.user_subscriptions SET
   status=p_patch->>'status',
   plan_id=COALESCE(p_patch->>'plan_id',existing.plan_id),
   plan_name=COALESCE(p_patch->>'plan_name',existing.plan_name),
   billing_cycle=COALESCE(p_patch->>'billing_cycle',existing.billing_cycle),
   price_inr=COALESCE((p_patch->>'price_inr')::numeric,existing.price_inr),
   expires_at=COALESCE((p_patch->>'expires_at')::timestamptz,existing.expires_at),
   trial_expires_at=CASE WHEN p_patch->>'status'='trialing' THEN (p_patch->>'expires_at')::timestamptz ELSE NULL END,
   grace_expires_at=NULL,
   auto_renew=COALESCE((p_patch->>'auto_renew')::boolean,existing.auto_renew),
   cancelled_at=(p_patch->>'cancelled_at')::timestamptz,
   provider_event_at=p_occurred_at,
   updated_at=now()
 WHERE id=existing.id;
 UPDATE public.billing_events SET processing_status='processed' WHERE id=inserted_id;
 RETURN 'processed';
END;
$$;
REVOKE ALL ON FUNCTION public.reconcile_legacy_billing_event(text,timestamptz,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_legacy_billing_event(text,timestamptz,text,text,jsonb) TO service_role;