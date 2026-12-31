import { supabase } from "@/integrations/supabase/client";

export function needsMfa(current: string | null, next: string | null) {
  return next === "aal2" && current !== "aal2";
}

export async function accountMfaStatus() {
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) throw factors.error;
  const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error) throw assurance.error;
  return {
    factors: factors.data.totp.filter(f => f.status === "verified"),
    required: needsMfa(assurance.data.currentLevel, assurance.data.nextLevel),
  };
}

export async function verifyAccountMfa(factorId: string, code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Enter the six-digit code from your authenticator.");
  const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (result.error) throw result.error;
}