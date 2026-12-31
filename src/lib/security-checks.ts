import { supabase } from "@/integrations/supabase/client";

export type SecurityCheck = { id: string; label: string; passed: boolean; tip: string };

/** Real, device-observable security checks. No invented threats or scores. */
export async function runSecurityChecks(): Promise<{ checks: SecurityCheck[]; score: number }> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  const verified = session ? await supabase.auth.getUser() : null;
  const user = verified?.error ? null : verified?.data.user;
  let mfa = false;
  try {
    const f = await supabase.auth.mfa.listFactors();
    mfa = !f.error && (f.data?.totp ?? []).some(factor => factor.status === "verified");
  } catch {
    /* not available */
  }
  const signedInAt = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
  const ageH = (Date.now() - signedInAt) / 3600000;
  const notif = typeof Notification !== "undefined" ? Notification.permission : "default";
  const checks: SecurityCheck[] = [
    { id: "https", label: "Secure connection (HTTPS)", passed: location.protocol === "https:" || location.hostname === "localhost", tip: "Open the app over https." },
    { id: "signed-in", label: "Signed in to your account", passed: Boolean(user), tip: "Sign in to protect and sync your data." },
    { id: "email", label: "Email verified", passed: Boolean(user?.email_confirmed_at), tip: "Confirm your email address." },
    { id: "mfa", label: "Two-step verification", passed: Boolean(user) && mfa, tip: "Turn on two-step verification in Security." },
    { id: "valid-session", label: "Account session not expired", passed: Boolean(user && session?.expires_at && session.expires_at > Date.now() / 1000), tip: "Sign in again to renew your account session." },
    { id: "online", label: "Connected for account verification", passed: navigator.onLine, tip: "Reconnect so account status can be verified." },
    { id: "notif", label: "Security alerts allowed", passed: notif === "granted", tip: "Allow notifications to receive alerts." },
    { id: "fresh", label: "Recent sign-in", passed: Boolean(user) && Number.isFinite(ageH) && ageH >= 0 && ageH < 24 * 30, tip: "Sign in again to refresh your session." },
  ];
  const score = Math.round((checks.filter((c) => c.passed).length / checks.length) * 100);
  return { checks, score };
}
