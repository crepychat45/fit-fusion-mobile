import { beforeEach, describe, expect, it, vi } from "vitest";
import { runSecurityChecks } from "./security-checks";
const { getSession, getUser, listFactors } = vi.hoisted(() => ({ getSession: vi.fn(), getUser: vi.fn(), listFactors: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession, getUser, mfa: { listFactors } } } }));
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); listFactors.mockResolvedValue({ data: { totp: [] } }); });
describe("observed security checklist", () => {
  it("does not count a signed-out account as a recent sign-in", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const { checks } = await runSecurityChecks();
    expect(checks.find(c => c.id === "fresh")?.passed).toBe(false);
  });
  it("never treats local flags or unverified factors as account MFA", async () => {
    localStorage.setItem("fitfusion.totp", "true");
    getSession.mockResolvedValue({ data: { session: { expires_at: Date.now() / 1000 + 3600 } } });
    getUser.mockResolvedValue({ data: { user: { email_confirmed_at: "yes", last_sign_in_at: new Date().toISOString() } } });
    listFactors.mockResolvedValue({ data: { totp: [{ status: "unverified" }] } });
    const { checks } = await runSecurityChecks();
    expect(checks.find(c => c.id === "mfa")?.passed).toBe(false);
    expect(checks.find(c => c.id === "fresh")?.passed).toBe(true);
  });
  it("counts only verified factors belonging to a verified account", async () => {
    getSession.mockResolvedValue({ data: { session: { expires_at: Date.now() / 1000 + 3600 } } });
    getUser.mockResolvedValue({ data: { user: { last_sign_in_at: new Date(Date.now() - 32 * 86400000).toISOString() } } });
    listFactors.mockResolvedValue({ data: { totp: [{ status: "verified" }] } });
    const { checks } = await runSecurityChecks();
    expect(checks.find(c => c.id === "mfa")?.passed).toBe(true);
    expect(checks.find(c => c.id === "fresh")?.passed).toBe(false);
  });
});