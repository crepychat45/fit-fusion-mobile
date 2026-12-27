import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AdminPasswordGate } from "./admin-password-gate";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("admin setup recovery", () => {
  it("keeps admin content locked during setup and rechecks before accepting a password", async () => {
    invoke.mockReset();
    invoke.mockResolvedValueOnce({ data: { unlocked: false, configured: false, code: "not_configured", error: "Admin access needs setup." }, error: null });
    const el = document.createElement("div");
    document.body.append(el);
    const root = createRoot(el);
    try {
      await act(async () => root.render(<MemoryRouter><AdminPasswordGate><p>Private admin tools</p></AdminPasswordGate></MemoryRouter>));
      expect(el.textContent).not.toContain("Private admin tools");
      expect(el.querySelector<HTMLInputElement>("input")?.disabled).toBe(true);
      expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
      expect(el.querySelector('[role="alert"]')?.textContent).toContain("needs setup");
      invoke.mockResolvedValueOnce({ data: { unlocked: false, configured: true }, error: null });
      await act(async () => [...el.querySelectorAll("button")].find(b => b.textContent === "Check again")!.click());
      expect(invoke).toHaveBeenLastCalledWith("admin-unlock", { body: { action: "status" } });
      expect(el.querySelector<HTMLInputElement>("input")?.disabled).toBe(false);
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.textContent).not.toContain("Private admin tools");
    } finally {
      await act(async () => root.unmount());
      el.remove();
    }
  });

  it("offers biometric unlock only when the server reports a registered device, and opens only on a server-confirmed unlock", async () => {
    invoke.mockReset();
    (window as unknown as { PublicKeyCredential: unknown }).PublicKeyCredential = function PublicKeyCredential() {};
    invoke.mockResolvedValueOnce({ data: { unlocked: false, configured: true, biometrics: 0 }, error: null });
    const el = document.createElement("div");
    document.body.append(el);
    const root = createRoot(el);
    const bio = () => [...el.querySelectorAll("button")].find(b => b.textContent?.includes("Unlock with biometrics"))!;
    try {
      await act(async () => root.render(<MemoryRouter><AdminPasswordGate><p>Private admin tools</p></AdminPasswordGate></MemoryRouter>));
      expect(bio().disabled).toBe(true);
      invoke.mockResolvedValueOnce({ data: { unlocked: false, configured: true, biometrics: 1 }, error: null });
      await act(async () => [...el.querySelectorAll("button")].find(b => b.textContent === "Check again")!.click());
      expect(bio().disabled).toBe(false);
      // The server refuses to start the check: the admin area must stay closed.
      invoke.mockResolvedValueOnce({ data: { error: "No biometric is registered for this site yet.", code: "none_registered" }, error: null });
      await act(async () => bio().click());
      expect(invoke).toHaveBeenLastCalledWith("admin-unlock", { body: { action: "biometric-unlock-options" } });
      expect(el.textContent).not.toContain("Private admin tools");
      expect(el.querySelector('[role="alert"]')?.textContent).toContain("No biometric");
    } finally {
      await act(async () => root.unmount());
      el.remove();
      delete (window as unknown as { PublicKeyCredential?: unknown }).PublicKeyCredential;
    }
  });
});
