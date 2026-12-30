import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { z } from "npm:zod@3.23.8";
import { isAllowedPushEndpoint } from "./endpoint.ts";

const Body = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(500).default(""),
  url: z.string().max(300).optional(),
  // "self" = test push to the caller only (any signed-in user); "all" = admins only.
  target: z.enum(["self", "all"]).default("self"),
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const pub = Deno.env.get("VAPID_PUBLIC_KEY");
    const priv = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!pub || !priv) return json({ error: "Push keys are not configured" }, 500);

    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const admin = createClient(url, service);
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u.user) return json({ error: "Unauthorized" }, 401);

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { title, body, url: link, target } = parsed.data;

    // A disabled account cannot send anything, to itself or to others.
    const { data: profile } = await admin.from("profiles").select("is_disabled").eq("user_id", u.user.id).maybeSingle();
    if (profile?.is_disabled) return json({ error: "This account is disabled" }, 403);

    if (target === "all") {
      // Same rule as the database: admin role, active admin unlock, not disabled.
      const anon = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anon) return json({ error: "Admins only" }, 403);
      const asCaller = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
      const { data: allowed, error: roleError } = await asCaller.rpc("is_admin_or_super");
      if (roleError || allowed !== true) return json({ error: "Admins only. Unlock the Admin panel and try again." }, 403);
    }

    let q = admin.from("push_subscriptions").select("id, endpoint, p256dh, auth_key");
    if (target === "self") q = q.eq("user_id", u.user.id);
    const { data: subs, error } = await q;
    if (error) return json({ error: error.message }, 500);

    webpush.setVapidDetails("mailto:support@fitxfusion.app", pub, priv);
    const payload = JSON.stringify({ title, body, url: link && link.startsWith("/") ? link : "/notifications" });
    let sent = 0;
    const stale: string[] = [];
    await Promise.all(
      (subs ?? []).map(async (s) => {
        // Never contact an address that is not a known push service; drop the row instead.
        if (!isAllowedPushEndpoint(s.endpoint)) {
          stale.push(s.id);
          return;
        }
        if (s.endpoint.startsWith("fcm:")) {
          const lovableKey = Deno.env.get("LOVABLE_API_KEY");
          const fcmKey = Deno.env.get("FIREBASE_MESSAGING_API_KEY");
          if (!lovableKey || !fcmKey) return;
          const res = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
            method: "POST",
            headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": fcmKey, "Content-Type": "application/json" },
            body: JSON.stringify({ message: { token: s.endpoint.slice(4), notification: { title, body }, data: { path: link && link.startsWith("/") ? link : "/notifications" } } }),
          });
          const text = await res.text();
          if (res.ok) sent++;
          else if (res.status === 404 || (res.status === 400 && text.includes("INVALID_ARGUMENT"))) stale.push(s.id);
          else console.error("fcm failed", res.status, text);
          return;
        }
        if (!s.p256dh || !s.auth_key) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, payload, { TTL: 86400 });
          sent++;
        } catch (e: any) {
          if (e?.statusCode === 404 || e?.statusCode === 410) stale.push(s.id);
          else console.error("push failed", e?.statusCode, e?.body);
        }
      }),
    );
    if (stale.length) await admin.from("push_subscriptions").delete().in("id", stale);
    return json({ sent, removed: stale.length, devices: subs?.length ?? 0 });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
