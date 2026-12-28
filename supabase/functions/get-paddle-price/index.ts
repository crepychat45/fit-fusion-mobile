import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@4';
import { gatewayFetch } from '../_shared/paddle.ts';
import { configuredPrice } from '../_shared/plan-catalog.ts';

const Body = z.object({ priceId: z.string().max(64), environment: z.enum(['live', 'sandbox']).default('sandbox') });
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const header = req.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return json({ error: 'Please sign in.' }, 401);
  try {
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: header } } });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return json({ error: 'Please sign in.' }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request' }, 400);
    // Only the plans this app sells can be looked up; nothing else reaches the payment service.
    if (!configuredPrice(parsed.data.priceId)) return json({ error: 'Unknown plan' }, 400);

    const res = await gatewayFetch(parsed.data.environment, `/prices?external_id=${encodeURIComponent(parsed.data.priceId)}`);
    if (!res.ok) {
      console.warn('Price lookup failed', res.status);
      return json({ error: 'Price lookup failed' }, 502);
    }
    const body = await res.json();
    if (!body.data?.length) return json({ error: 'Price not found' }, 404);
    return json({ paddleId: body.data[0].id });
  } catch (e) {
    console.error('Price lookup error', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'Payments are unavailable.' }, 503);
  }
});
