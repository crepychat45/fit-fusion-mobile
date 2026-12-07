import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export const SECURITY_EVENT_LABELS = {
  sign_in: "Signed in",
  sign_out: "Signed out",
  password_changed: "Password changed",
  app_lock_on: "App lock turned on",
  app_lock_off: "App lock turned off",
  other_devices_signed_out: "Other devices signed out",
} as const;
export type SecurityEventKind = keyof typeof SECURITY_EVENT_LABELS;

/** Short browser + system name taken from what this browser reports about itself. */
export function deviceLabel(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): string {
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [browser, os].filter(Boolean).join(" on ") || "Unknown device";
}

/** Adds one entry to the signed-in account's security history. Never throws: history must not block the action itself. */
export async function recordSecurityEvent(kind: SecurityEventKind, userId?: string | null): Promise<void> {
  try {
    const id = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
    if (!id) return;
    const { error } = await supabase.from("security_events").insert({ user_id: id, kind, device: deviceLabel().slice(0, 200) });
    if (error) logger.warn("Security history entry was not saved", error.message);
  } catch (error) {
    logger.warn("Security history entry was not saved", error);
  }
}

/** Records a sign-in once per real sign-in, not on every page load or token refresh. */
export function recordSignInOnce(userId: string, lastSignInAt: string | undefined | null): void {
  if (!lastSignInAt) return;
  const key = `fitfusion-recorded-sign-in:${userId}`;
  try {
    if (localStorage.getItem(key) === lastSignInAt) return;
    localStorage.setItem(key, lastSignInAt);
  } catch { return; }
  void recordSecurityEvent("sign_in", userId);
}
