import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { verifyWebhook, type PaddleEnv } from '../_shared/paddle.ts';
import { legacyBillingPatch } from '../_shared/legacy-billing.ts';
import { validBillingDate } from '../_shared/billing-status.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

// Reconcile existing legacy accounts only. New checkout must create an authenticated
// server-side ownership mapping; browser customData is never proof of ownership.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const requestedEnv = new URL(req.url).searchParams.get('env') ?? 'sandbox';
  if (requestedEnv !== 'live' && requestedEnv !== 'sandbox') return json({ error: 'Invalid environment' }, 400);
  const env: PaddleEnv = requestedEnv;
  let event;
  try { event = await verifyWebhook(req, env); }
  catch (error) {
    const missingConfig = error instanceof Error && error.message.includes('not configured');
    return json({ error: missingConfig ? 'Payment service is not configured' : 'Invalid webhook signature' }, missingConfig ? 503 : 400);
  }
  if (!event.eventType.startsWith('subscription.')) return json({ received: true, result: 'ignored' });
  const data = event.data as unknown as Record<string, unknown>;
  if (typeof event.eventId !== 'string' || typeof data.id !== 'string' || !validBillingDate(event.occurredAt)) return json({ error: 'Invalid billing event' }, 400);
  let patch;
  try { patch = legacyBillingPatch(data); }
  catch { return json({ error: 'Invalid provider subscription data' }, 422); }
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json({ error: 'Payment service is not configured' }, 503);
  const { data: result, error } = await createClient(url, key).rpc('reconcile_legacy_billing_event', {
    p_event_id: event.eventId, p_occurred_at: event.occurredAt,
    p_subscription_id: data.id, p_environment: env, p_patch: patch,
  });
  // Database failures must be retryable; the atomic function rolls back the event marker.
  if (error) return json({ error: 'Unable to reconcile billing event' }, 500);
  return json({ received: true, result });
});
