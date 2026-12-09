import { describe, expect, it } from "vitest";
import { refusesAppWorker } from "./pwa-safety";
describe("offline preview safety", () => {
  it.each(["id-preview--project.lovable.app", "preview-2--project.lovable.app", "project--project-dev.lovable.app", "project.lovableproject.com", "project.lovableproject-dev.com", "beta.lovable.dev", "preview--project.gpt-eng.com"])("blocks preview %s", host => expect(refusesAppWorker(true, host, false, "")).toBe(true));
  it("blocks development, iframes and the explicit kill switch", () => {
    expect(refusesAppWorker(false, "fitxfusion.lovable.app", false, "")).toBe(true);
    expect(refusesAppWorker(true, "fitxfusion.lovable.app", true, "")).toBe(true);
    expect(refusesAppWorker(true, "fitxfusion.lovable.app", false, "?sw=off")).toBe(true);
  });
  it("allows the published app and custom domains", () => {
    expect(refusesAppWorker(true, "fitxfusion.lovable.app", false, "")).toBe(false);
    expect(refusesAppWorker(true, "preview-v2--shop.example.com", false, "")).toBe(false);
  });
});
