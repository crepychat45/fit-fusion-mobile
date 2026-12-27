import { FunctionsHttpError } from "@supabase/supabase-js";
import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { supabase } from "@/integrations/supabase/client";

/**
 * Admin step-up unlock. Both the password and the device biometric are checked
 * on the server; this module only carries the request and the browser's signed
 * biometric result. Nothing here can open the admin area by itself.
 */
export type AdminBiometricItem = { id: string; label: string; createdAt: string; lastUsedAt: string | null; thisSite: boolean };

export type AdminReply = {
  unlocked?: boolean;
  configured?: boolean;
  code?: string;
  expiresAt?: string | null;
  error?: string;
  biometrics?: number;
  biometricSite?: boolean;
  items?: AdminBiometricItem[];
  options?: unknown;
  registered?: boolean;
  removed?: boolean;
};

type Action =
  | "status" | "unlock" | "lock"
  | "biometric-list" | "biometric-register-options" | "biometric-register-verify" | "biometric-remove"
  | "biometric-unlock-options" | "biometric-unlock-verify";

export async function callAdminUnlock(body: { action: Action; password?: string; label?: string; id?: string; response?: unknown }): Promise<AdminReply> {
  const { data, error } = await supabase.functions.invoke("admin-unlock", { body });
  if (!error) return (data ?? {}) as AdminReply;
  if (error instanceof FunctionsHttpError) {
    const detail = (await error.context.json().catch(() => null)) as AdminReply | null;
    return { ...detail, error: detail?.error ?? "The admin check could not be completed." };
  }
  return { error: "The admin check could not be completed. Check your connection and try again." };
}

export const biometricSupported = () => browserSupportsWebAuthn();

/** True only when this device reports a built-in fingerprint, face or screen-lock authenticator. */
export const biometricDeviceReady = () => platformAuthenticatorIsAvailable().catch(() => false);

/** Plain words for what the browser reported; never claims success. */
export function biometricErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError") return "The biometric check was cancelled, timed out or is blocked in this window. If you are inside an embedded preview, open the app in its own tab.";
  if (name === "InvalidStateError") return "This device is already registered.";
  if (name === "SecurityError") return "This site cannot use biometrics here. Open the app in its own browser tab.";
  if (name === "NotSupportedError") return "This device has no fingerprint, face or screen lock the browser can use.";
  if (name === "AbortError") return "The biometric check was interrupted. Try again.";
  return "The biometric check could not be completed on this device.";
}

export async function unlockWithBiometric(): Promise<AdminReply> {
  const start = await callAdminUnlock({ action: "biometric-unlock-options" });
  if (!start.options) return { ...start, error: start.error ?? "The biometric check could not be started." };
  let response: unknown;
  try {
    response = await startAuthentication({ optionsJSON: start.options as Parameters<typeof startAuthentication>[0]["optionsJSON"] });
  } catch (error) {
    return { error: biometricErrorMessage(error) };
  }
  return callAdminUnlock({ action: "biometric-unlock-verify", response });
}

export async function registerBiometric(label: string): Promise<AdminReply> {
  const start = await callAdminUnlock({ action: "biometric-register-options" });
  if (!start.options) return { ...start, error: start.error ?? "Registration could not be started." };
  let response: unknown;
  try {
    response = await startRegistration({ optionsJSON: start.options as Parameters<typeof startRegistration>[0]["optionsJSON"] });
  } catch (error) {
    return { error: biometricErrorMessage(error) };
  }
  return callAdminUnlock({ action: "biometric-register-verify", response, label });
}

/** A readable default name from what the browser says about itself. */
export function deviceLabel(userAgent: string): string {
  const system = /Android/i.test(userAgent) ? "Android" : /iPhone|iPad|iPod/i.test(userAgent) ? "iPhone or iPad" : /Windows/i.test(userAgent) ? "Windows" : /Mac OS X|Macintosh/i.test(userAgent) ? "Mac" : /Linux/i.test(userAgent) ? "Linux" : "";
  const browser = /Edg\//.test(userAgent) ? "Edge" : /OPR\//.test(userAgent) ? "Opera" : /Firefox\//.test(userAgent) ? "Firefox" : /Chrome\//.test(userAgent) ? "Chrome" : /Safari\//.test(userAgent) ? "Safari" : "";
  return [system, browser].filter(Boolean).join(" · ") || "This device";
}
