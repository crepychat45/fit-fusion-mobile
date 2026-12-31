import { describe, expect, it, vi, beforeEach } from "vitest";
import { accountMfaStatus, needsMfa, verifyAccountMfa } from "./account-mfa";
const { listFactors, getAuthenticatorAssuranceLevel, challengeAndVerify } = vi.hoisted(() => ({ listFactors: vi.fn(), getAuthenticatorAssuranceLevel: vi.fn(), challengeAndVerify: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { mfa: { listFactors, getAuthenticatorAssuranceLevel, challengeAndVerify } } } }));
beforeEach(() => vi.resetAllMocks());
describe("account MFA", () => {
  it("requires verification after first-factor sign-in when the account has a second factor", () => {
    expect(needsMfa("aal1", "aal2")).toBe(true);
    expect(needsMfa("aal2", "aal2")).toBe(false);
    expect(needsMfa("aal1", "aal1")).toBe(false);
  });
  it("uses only verified account factors", async () => {
    listFactors.mockResolvedValue({ data: { totp: [{ id: "a", status: "verified" }, { id: "b", status: "unverified" }] }, error: null });
    getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null });
    expect(await accountMfaStatus()).toEqual({ factors: [{ id: "a", status: "verified" }], required: true });
  });
  it("never accepts a code rejected by the account service", async () => {
    challengeAndVerify.mockResolvedValue({ error: new Error("invalid") });
    await expect(verifyAccountMfa("a", "123456")).rejects.toThrow("invalid");
    expect(challengeAndVerify).toHaveBeenCalledWith({ factorId: "a", code: "123456" });
  });
  it("refuses malformed codes without contacting the account service", async () => {
    await expect(verifyAccountMfa("a", "fake")).rejects.toThrow();
    expect(challengeAndVerify).not.toHaveBeenCalled();
  });
});