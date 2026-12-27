import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "npm:@simplewebauthn/server@13.1.1";
import { allowedSite, fromBase64Url, toBase64Url } from "./origin.ts";

// Server-side check of the admin password or a registered device biometric
// (WebAuthn, verified here against the stored public key). Either one records a
// short-lived unlock that the database's admin permission functions require.
const UNLOCK_MINUTES = 30;
const MIN_LENGTH = 12;

const MAX_PASSKEYS = 5;
const CHALLENGE_MINUTES = 5;

const Body = z.object({
  action: z.enum([
    "status", "unlock", "lock",
    "biometric-list", "biometric-register-options", "biometric-register-verify", "biometric-remove",
    "biometric-unlock-options", "biometric-unlock-verify",
  ]),
  password: z.string().max(200).optional(),
  label: z.string().trim().min(1).max(60).optional(),
  id: z.string().uuid().optional(),
  response: z.object({ id: z.string().min(1).max(1024) }).passthrough().optional(),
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
    const { action, password, label, id, response } = parsed.data;
    const site = allowedSite(req.headers.get("Origin"), Deno.env.get("ADMIN_BIOMETRIC_ORIGINS") ?? "");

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
    // ...and removes every biometric registered under the old one.
    await admin.from("admin_passkeys").delete().neq("secret_version", version);

    const activeUnlock = async () => {
      const { data } = await admin
        .from("admin_unlocks")
        .select("expires_at")
        .eq("user_id", userId)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      return data?.expires_at ?? null;
    };
    const grantUnlock = async () => {
      const expiresAt = new Date(Date.now() + UNLOCK_MINUTES * 60_000).toISOString();
      const { error } = await admin.from("admin_unlocks").upsert({ user_id: userId, expires_at: expiresAt, secret_version: version });
      return error ? null : expiresAt;
    };
    const takeChallenge = async (kind: "register" | "unlock") => {
      const { data } = await admin
        .from("admin_passkey_challenges")
        .delete()
        .eq("user_id", userId)
        .eq("kind", kind)
        .gt("expires_at", new Date().toISOString())
        .select("challenge, rp_id, origin")
        .maybeSingle();
      return data;
    };
    const saveChallenge = (kind: "register" | "unlock", challenge: string) =>
      admin.from("admin_passkey_challenges").upsert({
        user_id: userId, kind, challenge, rp_id: site!.rpId, origin: site!.origin,
        expires_at: new Date(Date.now() + CHALLENGE_MINUTES * 60_000).toISOString(),
      });

    if (action.startsWith("biometric-")) {
      if (!site) return json({ error: "Biometric unlock is not available on this site.", code: "site_not_allowed" }, 400);
      const unlockedUntil = await activeUnlock();
      const needsUnlock = action !== "biometric-unlock-options" && action !== "biometric-unlock-verify";
      if (needsUnlock && !unlockedUntil) return json({ error: "Unlock the admin area first.", code: "locked" }, 403);

      if (action === "biometric-list") {
        const { data, error } = await admin
          .from("admin_passkeys")
          .select("id, label, rp_id, created_at, last_used_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: true });
        if (error) return json({ error: "Could not load registered devices" }, 500);
        return json({ items: (data ?? []).map((row) => ({ id: row.id, label: row.label, createdAt: row.created_at, lastUsedAt: row.last_used_at, thisSite: row.rp_id === site.rpId })) });
      }

      if (action === "biometric-remove") {
        if (!id) return json({ error: "Invalid request" }, 400);
        const { error } = await admin.from("admin_passkeys").delete().eq("id", id).eq("user_id", userId);
        if (error) return json({ error: "Could not remove this device" }, 500);
        return json({ removed: true });
      }

      if (action === "biometric-register-options") {
        const { data: existing } = await admin.from("admin_passkeys").select("credential_id, rp_id").eq("user_id", userId);
        if ((existing?.length ?? 0) >= MAX_PASSKEYS) return json({ error: `You can register up to ${MAX_PASSKEYS} devices. Remove one first.`, code: "limit" }, 409);
        const options = await generateRegistrationOptions({
          rpName: "FitXFusion Admin",
          rpID: site.rpId,
          userName: u.user.email ?? userId,
          userID: new TextEncoder().encode(userId),
          attestationType: "none",
          excludeCredentials: (existing ?? []).filter((row) => row.rp_id === site.rpId).map((row) => ({ id: row.credential_id })),
          authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "discouraged", userVerification: "required" },
        });
        const { error } = await saveChallenge("register", options.challenge);
        if (error) return json({ error: "Could not start registration" }, 500);
        return json({ options });
      }

      if (action === "biometric-register-verify") {
        const pending = await takeChallenge("register");
        if (!response || !pending || pending.origin !== site.origin) return json({ error: "Registration expired. Start again.", code: "expired" }, 400);
        let result;
        try {
          result = await verifyRegistrationResponse({
            // deno-lint-ignore no-explicit-any
            response: response as any,
            expectedChallenge: pending.challenge,
            expectedOrigin: pending.origin,
            expectedRPID: pending.rp_id,
            requireUserVerification: true,
          });
        } catch {
          return json({ error: "This device's biometric check could not be verified.", code: "not_verified" }, 400);
        }
        if (!result.verified || !result.registrationInfo) return json({ error: "This device's biometric check could not be verified.", code: "not_verified" }, 400);
        const { credential } = result.registrationInfo;
        const { error } = await admin.from("admin_passkeys").insert({
          user_id: userId,
          credential_id: credential.id,
          public_key: toBase64Url(credential.publicKey),
          counter: credential.counter,
          transports: credential.transports ?? [],
          rp_id: pending.rp_id,
          label: label ?? "This device",
          secret_version: version,
        });
        if (error) return json({ error: "Could not save this device" }, 500);
        return json({ registered: true });
      }

      if (action === "biometric-unlock-options") {
        const { data: keys } = await admin.from("admin_passkeys").select("credential_id, transports").eq("user_id", userId).eq("rp_id", site.rpId);
        if (!keys?.length) return json({ error: "No biometric is registered for this site yet. Unlock with the password, then register this device.", code: "none_registered" }, 404);
        const options = await generateAuthenticationOptions({
          rpID: site.rpId,
          // deno-lint-ignore no-explicit-any
          allowCredentials: keys.map((key) => ({ id: key.credential_id, transports: key.transports as any })),
          userVerification: "required",
        });
        const { error } = await saveChallenge("unlock", options.challenge);
        if (error) return json({ error: "Could not start the biometric check" }, 500);
        return json({ options });
      }

      // biometric-unlock-verify
      const pending = await takeChallenge("unlock");
      if (!response || !pending || pending.origin !== site.origin) return json({ error: "The biometric check expired. Try again.", code: "expired" }, 400);
      const { data: key } = await admin
        .from("admin_passkeys")
        .select("id, credential_id, public_key, counter, transports")
        .eq("user_id", userId)
        .eq("rp_id", pending.rp_id)
        .eq("credential_id", response.id)
        .maybeSingle();
      if (!key) return json({ error: "This device is not registered for admin unlock.", code: "not_registered" }, 401);
      let result;
      try {
        result = await verifyAuthenticationResponse({
          // deno-lint-ignore no-explicit-any
          response: response as any,
          expectedChallenge: pending.challenge,
          expectedOrigin: pending.origin,
          expectedRPID: pending.rp_id,
          // deno-lint-ignore no-explicit-any
          credential: { id: key.credential_id, publicKey: fromBase64Url(key.public_key), counter: Number(key.counter), transports: key.transports as any },
          requireUserVerification: true,
        });
      } catch {
        return json({ error: "The biometric check did not pass.", code: "not_verified" }, 401);
      }
      if (!result.verified) return json({ error: "The biometric check did not pass.", code: "not_verified" }, 401);
      await admin.from("admin_passkeys").update({ counter: result.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq("id", key.id);
      const expiresAt = await grantUnlock();
      if (!expiresAt) return json({ error: "Could not unlock" }, 500);
      return json({ unlocked: true, expiresAt, method: "biometric" });
    }

    if (action === "status") {
      let biometrics = 0;
      if (site) {
        const { count } = await admin.from("admin_passkeys").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("rp_id", site.rpId);
        biometrics = count ?? 0;
      }
      const { data } = await admin
        .from("admin_unlocks")
        .select("expires_at")
        .eq("user_id", userId)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      return json({ configured: true, unlocked: !!data, expiresAt: data?.expires_at ?? null, biometrics, biometricSite: !!site });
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
