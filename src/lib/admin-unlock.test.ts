import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerBiometric, unlockWithBiometric } from "./admin-unlock";
const { invoke, startAuthentication, startRegistration } = vi.hoisted(() => ({ invoke: vi.fn(), startAuthentication: vi.fn(), startRegistration: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@simplewebauthn/browser", () => ({ browserSupportsWebAuthn: () => true, platformAuthenticatorIsAvailable: async () => true, startAuthentication, startRegistration }));
beforeEach(() => { vi.resetAllMocks(); });

describe("admin biometric verification handoff", () => {
  it("sends the signed device assertion to the server and returns only its confirmed unlock", async () => {
    const response = { id: "device-key", response: { signature: "test-signature" } };
    invoke.mockResolvedValueOnce({ data: { options: { challenge: "one-time-challenge" } } });
    startAuthentication.mockResolvedValueOnce(response);
    invoke.mockResolvedValueOnce({ data: { unlocked: true, expiresAt: "2026-12-28T02:30:00Z" } });
    expect(await unlockWithBiometric()).toEqual({ unlocked: true, expiresAt: "2026-12-28T02:30:00Z" });
    expect(invoke).toHaveBeenLastCalledWith("admin-unlock", { body: { action: "biometric-unlock-verify", response } });
  });
  it("does not unlock when device verification passes locally but the server rejects it", async () => {
    invoke.mockResolvedValueOnce({ data: { options: { challenge: "one-time-challenge" } } });
    startAuthentication.mockResolvedValueOnce({ id: "unregistered-key" });
    invoke.mockResolvedValueOnce({ data: { error: "This device is not registered.", code: "not_registered" } });
    expect((await unlockWithBiometric()).unlocked).not.toBe(true);
  });
  it("keeps a cancelled biometric check locked without sending a fabricated result", async () => {
    invoke.mockResolvedValueOnce({ data: { options: { challenge: "one-time-challenge" } } });
    startAuthentication.mockRejectedValueOnce({ name: "NotAllowedError" });
    const result = await unlockWithBiometric();
    expect(result.error).toContain("cancelled");
    expect(result.unlocked).not.toBe(true);
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it("never registers if the server refuses options for a locked admin", async () => {
    invoke.mockResolvedValueOnce({ data: { error: "Unlock the admin area first.", code: "locked" } });
    expect((await registerBiometric("My phone")).registered).not.toBe(true);
    expect(startRegistration).not.toHaveBeenCalled();
  });
  it("registers only after sending the new credential to the server", async () => {
    const response = { id: "new-device" };
    invoke.mockResolvedValueOnce({ data: { options: { challenge: "registration-challenge" } } });
    startRegistration.mockResolvedValueOnce(response);
    invoke.mockResolvedValueOnce({ data: { registered: true } });
    expect((await registerBiometric("My phone")).registered).toBe(true);
    expect(invoke).toHaveBeenLastCalledWith("admin-unlock", { body: { action: "biometric-register-verify", response, label: "My phone" } });
  });
});
