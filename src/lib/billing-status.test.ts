import { describe, expect, it } from "vitest";
import { mapPaddleStatus } from "../../supabase/functions/_shared/billing-status";
import { legacyBillingPatch } from "../../supabase/functions/_shared/legacy-billing";
import { configuredPrice, PLAN_CATALOG } from "./plan-catalog";
import { activePlan } from "./premium-access";

describe("verified billing rules", () => {
  it("never converts past_due into active", () => expect(mapPaddleStatus("past_due")).toBe("past_due"));
  it("keeps trialing distinct from a paid active state", () => expect(mapPaddleStatus("trialing")).toBe("trialing"));
  it("rejects a paid event without a real billing-period end", () => expect(() => legacyBillingPatch({ status: "active" })).toThrow("Provider billing period required"));
  it("does not invent a future expiry for overdue events", () => expect(legacyBillingPatch({ status: "past_due" }).expires_at).toBeNull());
  it("preserves configured Starter prices", () => expect([PLAN_CATALOG[0].monthly, PLAN_CATALOG[0].yearly]).toEqual([149, 1499]));
  it("preserves configured Pro prices", () => expect([PLAN_CATALOG[1].monthly, PLAN_CATALOG[1].yearly]).toEqual([299, 2999]));
  it("preserves configured Elite prices", () => expect([PLAN_CATALOG[2].monthly, PLAN_CATALOG[2].yearly]).toEqual([599, 5999]));
  it("preserves configured Ultimate prices", () => expect([PLAN_CATALOG[3].monthly, PLAN_CATALOG[3].yearly]).toEqual([999, 9999]));
  it("rejects arbitrary provider price identifiers", () => { expect(configuredPrice("fake_monthly")).toBeNull(); expect(configuredPrice("pro_monthly")?.amountPaise).toBe(29900); });
  const record = { user_id: "member", plan_id: "pro", environment: "live", status: "past_due", expires_at: "2026-12-10T12:00:00Z" };
  const now = Date.parse("2026-12-01T12:00:00Z");
  it("overdue access needs an explicit server grace expiry", () => expect(activePlan(record, "member", "live", now)).toBeNull());
  it("ends grace access at its exact deadline", () => {
    const grace = { ...record, grace_expires_at: "2026-12-02T12:00:00Z" };
    expect(activePlan(grace, "member", "live", now)).toBe("pro");
    expect(activePlan(grace, "member", "live", Date.parse(grace.grace_expires_at))).toBeNull();
  });
  it("trial access needs a server trial deadline and expires precisely", () => {
    expect(activePlan({ ...record, status: "trialing" }, "member", "live", now)).toBeNull();
    expect(activePlan({ ...record, status: "trialing", trial_expires_at: "2026-12-02T12:00:00Z" }, "member", "live", now)).toBe("pro");
  });
});