import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { useCloudSettingsGroup } from "./use-cloud-settings-group";

const mocks = vi.hoisted(() => ({ read: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: "test-account" } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }),
  rpc: mocks.rpc,
  channel: () => ({ on() { return this; }, subscribe() { return this; } }),
  removeChannel: vi.fn(),
} }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("settings initial-read retry", () => {
  it("loads the account after a failed read, then allows a real preference write", async () => {
    mocks.read.mockResolvedValueOnce({ data: null, error: new Error("offline") })
      .mockResolvedValue({ data: { account_settings: { live: { designStyle: "forest" } } }, error: null });
    mocks.rpc.mockResolvedValue({ error: null });
    let settings: ReturnType<typeof useCloudSettingsGroup<{ designStyle: string }>>;
    function Probe() { settings = useCloudSettingsGroup("account_settings", { designStyle: "standard" }); return null; }
    const el = document.createElement("div");
    const root = createRoot(el);
    try {
      await act(async () => { root.render(createElement(Probe)); });
      expect(settings!.sync).toBe("error");
      expect(settings!.signedIn).toBe(false);
      await act(async () => { await settings!.retry(); });
      expect(mocks.read).toHaveBeenCalledTimes(2);
      expect(settings!.value.designStyle).toBe("forest");
      expect(settings!.signedIn).toBe(true);
      await act(async () => { await settings!.update({ designStyle: "velvet" }); });
      expect(mocks.rpc).toHaveBeenCalledWith("merge_settings_preferences", { p_patch: { account_settings: { live: { designStyle: "velvet" } } } });
      expect(settings!.sync).toBe("saved");
    } finally { await act(async () => { root.unmount(); }); }
  });
});
