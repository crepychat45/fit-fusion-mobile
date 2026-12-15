import { beforeEach, describe, expect, it } from "vitest";
import { acknowledgeLibrary, hasPendingLibrary, markLibraryPending } from "./library-sync";
import { LIBRARY_KEY } from "./workout-history";
describe("saved workout reload recovery", () => {
  beforeEach(() => localStorage.clear());
  it("keeps a library write pending for its account across reload until the same value is acknowledged", () => {
    localStorage.setItem(LIBRARY_KEY, '{"favorites":["strength"]}'); markLibraryPending("a");
    expect(hasPendingLibrary("a")).toBe(true);
    expect(hasPendingLibrary("b")).toBe(false);
    acknowledgeLibrary("a", '{"favorites":[]}'); expect(hasPendingLibrary("a")).toBe(true);
    acknowledgeLibrary("a", '{"favorites":["strength"]}'); expect(hasPendingLibrary("a")).toBe(false);
  });
  it("does not acknowledge a newer edit or another account's pending write", () => {
    localStorage.setItem(LIBRARY_KEY, "old"); markLibraryPending("a");
    localStorage.setItem(LIBRARY_KEY, "new"); markLibraryPending("a");
    acknowledgeLibrary("a", "old"); expect(hasPendingLibrary("a")).toBe(true);
    acknowledgeLibrary("b", "new"); expect(hasPendingLibrary("a")).toBe(true);
  });
});
