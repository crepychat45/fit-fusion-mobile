import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@4';
import { activePlan, hasMemberTool, MEMBER_TOOLS, type MemberTool } from '../_shared/member-access.ts';
import { exerciseCoverage, filterMemberHistory, memberCsv, memberReview, repeatReview, type MemberSession } from './analytics.ts';

const Body = z.object({
  days: z.number().int().min(1).max(365).default(30),
  search: z.string().max(80).default(''),
  duration: z.enum(['all', 'short', 'long']).default('all'),
  sort: z.enum(['newest', 'oldest', 'longest']).default('newest'),
  tzOffsetMinutes: z.number().int().min(-900).max(900).default(0),
  environment: z.enum(['live', 'sandbox']).default('live'),
  export: z.enum(['csv', 'json']).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const text = (value: unknown) => (typeof value === 'string' ? value : null);
function toSession(value: unknown): MemberSession | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as Record<string, unknown>;
  const id = text(r.id), workoutId = text(r.workoutId), workoutTitle = text(r.workoutTitle), completedAt = text(r.completedAt), status = text(r.status);
  if (!id || !workoutId || !workoutTitle || !completedAt || !status) return null;
  if (typeof r.durationSec !== 'number' || !Number.isFinite(Date.parse(completedAt))) return null;
  return {
    id, workoutId, workoutTitle, completedAt, status, durationSec: r.durationSec,
    startedAt: text(r.startedAt) ?? completedAt,
    exercisesCompleted: Array.isArray(r.exercisesCompleted) ? r.exercisesCompleted.filter((e): e is string => typeof e === 'string') : [],
    totalExercises: typeof r.totalExercises === 'number' ? r.totalExercises : 0,
    notes: text(r.notes) ?? undefined,
  };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const header = req.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return json({ error: 'Please sign in.' }, 401);
  try {
    // Runs as the signed-in member, so the database only returns their own rows.
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: header } } });
    const { data: auth, error: authError } = await client.auth.getUser(header.slice(7));
    if (authError || !auth.user) return json({ error: 'Please sign in.' }, 401);
    const userId = auth.user.id;

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request' }, 400);
    const input = parsed.data;

    const { data: record, error: subError } = await client.from('user_subscriptions')
      .select('user_id, plan_id, status, expires_at, environment, trial_expires_at, grace_expires_at')
      .eq('user_id', userId).eq('environment', input.environment)
      .order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle();
    if (subError) return json({ error: 'Membership could not be verified.' }, 500);
    const plan = activePlan(record, userId, input.environment);
    if (!plan) return json({ error: 'An active membership is required.', code: 'no_membership' }, 403);
    const can = (tool: MemberTool) => hasMemberTool(plan, tool);

    const ranges = can('annualRange') ? [7, 30, 90, 180, 365] : can('extendedRange') ? [7, 30, 90, 180] : [7, 30, 90];
    const days = ranges.includes(input.days) ? input.days : 30;

    const sessions: MemberSession[] = [];
    for (let offset = 0; offset < 10_000; offset += 500) {
      const { data, error } = await client.from('workout_sessions').select('session_details')
        .eq('user_id', userId).not('session_details', 'is', null).order('id').range(offset, offset + 499);
      if (error) return json({ error: 'Workout history could not be read.' }, 500);
      for (const row of data ?? []) { const s = toSession(row.session_details); if (s) sessions.push(s); }
      if (!data || data.length < 500) break;
    }

    const review = memberReview(sessions, days, new Date(), input.tzOffsetMinutes);
    const filters = can('historyFilters');
    const matching = filterMemberHistory(review.sessions, input.search, filters ? input.duration : 'all', filters ? input.sort : 'newest');

    if (input.export) {
      if (!can(input.export === 'csv' ? 'csvReport' : 'jsonReport')) return json({ error: 'Your plan does not include this export.', code: 'plan_required' }, 403);
      const content = input.export === 'csv'
        ? memberCsv(matching)
        : JSON.stringify({ source: 'Recorded account workouts', days, filters: { search: input.search, duration: input.duration, sort: input.sort }, sessions: matching }, null, 2);
      return json({ format: input.export, days, content });
    }

    return json({
      plan, days, ranges,
      tools: (Object.keys(MEMBER_TOOLS) as MemberTool[]).filter(can),
      summary: { sessions: review.sessions.length, minutes: review.minutes, activeDays: review.activeDays, averageMinutes: review.averageMinutes, longestMinutes: review.longestMinutes },
      mix: review.mix,
      previous: can('periodComparison') ? { count: review.previousCount, minutes: review.previousMinutes } : null,
      weekdays: can('weekdayAnalysis') ? review.weekdays : null,
      thisWeek: can('weeklyTarget') ? review.thisWeek : null,
      timeline: can('recordTimeline') ? review.timeline : null,
      repeats: can('repeatReview') ? repeatReview(matching) : null,
      coverage: can('exerciseCoverage') ? exerciseCoverage(matching) : null,
      matching: matching.map(s => ({ id: s.id, workoutTitle: s.workoutTitle, completedAt: s.completedAt, startedAt: s.startedAt, durationSec: s.durationSec, completedExercises: s.exercisesCompleted.length, totalExercises: s.totalExercises, notes: s.notes ?? null })),
    });
  } catch (error) {
    console.error('member-tools failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Member tools are unavailable right now.' }, 500);
  }
});
