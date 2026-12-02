import { describe, expect, it } from "vitest";
import { meetsMinimumVersion } from "./feature-version";
describe("admin minimum-version rollout", () => {
  it("blocks a client older than the configured minimum", () => expect(meetsMinimumVersion("8.7.0", "8.8.0")).toBe(false));
  it("accepts the minimum and newer patch versions", () => { expect(meetsMinimumVersion("8.8.0", "v8.8.0")).toBe(true); expect(meetsMinimumVersion("8.10.0", "8.9.0")).toBe(true); });
  it("fails closed on invalid configured versions", () => expect(meetsMinimumVersion("8.8.0", "invalid")).toBe(false));
});