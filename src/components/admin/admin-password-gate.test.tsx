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
});