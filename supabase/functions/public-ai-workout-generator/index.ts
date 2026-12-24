import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

import { createClient } from "npm:@supabase/supabase-js@2";
import { streamChatCompletion, GatewayError } from "npm:@lovable.dev/ai-gateway@0.4.1";
import type {} from "../_shared/ai-gateway/models.d.ts";
import { workoutInputSchema } from "../_shared/coach-input.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const header = req.headers.get("Authorization");
    if (!header?.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "Please sign in to generate a workout." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: header } } });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return new Response(JSON.stringify({ error: "Please sign in to generate a workout." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const input = workoutInputSchema.safeParse(await req.json().catch(() => null));
    if (!input.success) return new Response(JSON.stringify({ error: "Invalid workout request." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const { goal, duration, equipment, level, focus } = input.data;

    const systemPrompt = `You are an expert AI fitness coach powering a signed-in workout generator. Produce a safe, high-quality workout in strict JSON with this schema:
{
  "name": string,
  "summary": string,
  "duration_minutes": number,
  "difficulty": "beginner" | "intermediate" | "advanced",
  "focus": string,
  "warmup": [{"name": string, "duration": string, "instructions": string}],
  "exercises": [{"name": string, "sets": number, "reps": string, "rest": string, "instructions": string, "muscle_groups": string[]}],
  "cooldown": [{"name": string, "duration": string, "instructions": string}],
  "tips": string[],
  "estimated_calories": number
}
Return ONLY valid JSON, no markdown.`;

    const userPrompt = `Generate a workout.
Goal: ${goal}
Focus area: ${focus}
Duration: ${duration} minutes
Available equipment: ${equipment}
Fitness level: ${level}`;

    const stream = await streamChatCompletion({ model: "google/gemini-3.8-flash", messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }] });
    let content = "";
    for await (const event of stream) {
      const delta = event.choices?.[0]?.delta?.content;
      if (typeof delta === "string") content += delta;
    }
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Could not parse workout JSON from AI response");
    const workout = JSON.parse(match[0]);

    return new Response(JSON.stringify({ workout }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const status = err instanceof GatewayError && err.httpStatus === 402 ? 402 : err instanceof GatewayError && err.httpStatus === 429 ? 429 : 502;
    return new Response(JSON.stringify({ error: status === 402 ? "AI credits are unavailable." : status === 429 ? "AI is busy. Please try again shortly." : "Workout generation could not finish. Try again later." }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
