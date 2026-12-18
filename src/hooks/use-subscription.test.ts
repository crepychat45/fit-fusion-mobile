import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSubscription } from "./use-subscription";
const state = vi.hoisted(() => ({ subscription: null as any, client: { invalidateQueries: vi.fn() } }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => state.client, useQuery: () => ({ data: state.subscription, isError: false, isPending: false, isFetching: false, refetch: vi.fn() }) }));
vi.mock("@/hooks/use-enhanced-auth", () => ({ useEnhancedAuth: () => ({ user: { id: "test-account" }, loading: false }) }));
vi.mock("@/lib/paddle", () => ({ getPaddleEnvironment: () => "sandbox", isPaymentsConfigured: () => false, openBillingPortal: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel: vi.fn() } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { vi.useRealTimers(); });
describe("membership clock stability", () => {
  for (const record of [null, { id: "expired", user_id: "test-account", environment: "sandbox", plan_id: "pro", status: "active", expires_at: "2020-01-01T00:00:00Z" }]) {
    it(`does not repeatedly update for ${record ? "an expired membership" : "a free account"}`, async () => {
      state.subscription = record;
      vi.useFakeTimers();
      let renders = 0;
      let premium = true;
      function Probe() { renders++; premium = useSubscription().isPremium; return null; }
      const root = createRoot(document.createElement("div"));
      try {
        await act(async () => { root.render(createElement(Probe)); });
        await act(async () => { vi.advanceTimersByTime(120_000); });
        expect(premium).toBe(false);
        expect(renders).toBe(1);
        expect(vi.getTimerCount()).toBe(0);
      } finally { await act(async () => { root.unmount(); }); }
    });
  }
});
