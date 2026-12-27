import { describe, expect, it } from "vitest";
import { allowedSite, fromBase64Url, toBase64Url } from "../../supabase/functions/admin-unlock/origin";

describe("admin biometric sites", () => {
  it("accepts the published app and binds the key to that exact site", () => {
    expect(allowedSite("https://fitxfusion.lovable.app")).toEqual({ origin: "https://fitxfusion.lovable.app", rpId: "fitxfusion.lovable.app" });
  });

  it("refuses unknown, look-alike and malformed sites", () => {
    for (const origin of [null, "", "https://evil.example", "https://fitxfusion.lovable.app.evil.example", "https://fitxfusion.lovable.app/admin", "http://fitxfusion.lovable.app", "not a url"]) {
      expect(allowedSite(origin)).toBeNull();
    }
  });

  it("accepts an owner-configured secure site only", () => {
    expect(allowedSite("https://app.example.com", "https://app.example.com, http://plain.example.com")?.rpId).toBe("app.example.com");
    expect(allowedSite("http://plain.example.com", "https://app.example.com, http://plain.example.com")).toBeNull();
  });

  it("stores and restores key bytes without loss", () => {
    for (const length of [0, 1, 2, 3, 31, 32, 77]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) % 256);
      expect(Array.from(fromBase64Url(toBase64Url(bytes)))).toEqual(Array.from(bytes));
    }
  });
});
