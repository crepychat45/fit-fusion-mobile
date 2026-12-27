import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";

// Server-side check of the admin password. A correct password records a
// short-lived unlock that the database's admin permission functions require.
const UNLOCK_MINUTES = 30;
const MIN_LENGTH = 12;

const Body = z.object({
  action: z.enum(["status", "unlock", "lock"]),
  password: z.string().max(200).optional(),
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

const sameHash = (a: string, b: string) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u.user) return json({ error: "Unauthorized" }, 401);
    const userId = u.user.id;

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid request" }, 400);
    const { action, password } = parsed.data;

    const [{ data: roles }, { data: profile }] = await Promise.all([
      admin.from("user_roles").select("role").eq("user_id", userId).in("role", ["admin", "super_admin"]),
      admin.from("profiles").select("is_disabled").eq("user_id", userId).maybeSingle(),
    ]);
    if (!roles?.length || profile?.is_disabled) {
      await admin.from("admin_unlocks").delete().eq("user_id", userId);
      return json({ error: "Administrators only" }, 403);
    }

    if (action === "lock") {
      const { error } = await admin.from("admin_unlocks").delete().eq("user_id", userId);
      if (error) return json({ error: "Could not lock" }, 500);
      return json({ unlocked: false });
    }

    const secret = Deno.env.get("ADMIN_PANEL_PASSWORD") ?? "";
    if (secret.length < MIN_LENGTH) {
      await admin.from("admin_unlocks").delete().neq("secret_version", "");
      // A setup state is not a crashed status request. Never disclose details
      // about the stored secret, and never permit an unlock without it.
      return json({ unlocked: false, configured: false, error: "Admin access needs setup. The app owner must update the admin password in Project Settings → Secrets.", code: "not_configured" }, action === "status" ? 200 : 503);
    }
    const version = await sha256(`version:${secret}`);
    // A changed password ends every unlock made with the old one.
    await admin.from("admin_unlocks").delete().neq("secret_version", version);

    if (action === "status") {
      const { data } = await admin
        .from("admin_unlocks")
        .select("expires_at")
        .eq("user_id", userId)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      return json({ configured: true, unlocked: !!data, expiresAt: data?.expires_at ?? null });
    }

    const address = req.headers.get("cf-connecting-ip") ?? "none";
    const keys: [string, number, string][] = [
      [`admin:${userId}:${address}`, 5, "15 minutes"],
      [`admin:${userId}`, 50, "1 hour"],
    ];
    for (const [key, limit, window] of keys) {
      const { data: ok, error } = await admin.rpc("take_admin_unlock_attempt", { _key: key, _limit: limit, _window: window });
      if (error || ok !== true) return json({ error: "Too many attempts. Try again later.", code: "rate_limited" }, 429);
    }

    const [given, expected] = await Promise.all([sha256(password ?? ""), sha256(secret)]);
    if (!password || !sameHash(given, expected)) return json({ error: "Incorrect admin password.", code: "wrong_password" }, 401);

    await admin.from("admin_unlock_attempts").delete().in("key", keys.map(([key]) => key));
    const expiresAt = new Date(Date.now() + UNLOCK_MINUTES * 60_000).toISOString();
    const { error } = await admin
      .from("admin_unlocks")
      .upsert({ user_id: userId, expires_at: expiresAt, secret_version: version });
    if (error) return json({ error: "Could not unlock" }, 500);
    return json({ unlocked: true, expiresAt });
  } catch (error) {
    console.error("admin-unlock failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Something went wrong" }, 500);
  }
});
