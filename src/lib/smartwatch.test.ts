import { describe, expect, it, beforeEach } from "vitest";
import { loadState, STATE_KEY, DEFAULT_DIALER } from "./smartwatch";
describe("truthful watch state", () => {
  beforeEach(() => localStorage.clear());
  it("does not trust a saved connection after reload", () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ connected: true, battery: 98, bleSignal: 100, face: "noir" }));
    expect(loadState()).toMatchObject({ connected: false, battery: 0, bleSignal: 0, face: "noir" });
  });
  it("does not prefill fabricated personal contact numbers", () => expect(DEFAULT_DIALER.contacts.map(contact => contact.number)).toEqual(["112"]));
});