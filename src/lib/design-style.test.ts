import { beforeEach, describe, expect, it } from "vitest";
import { applyDesignPrefs, DEFAULT_DESIGN_PREFS, DESIGN_STORAGE_KEY, readDesignPrefs, resetDesignPrefsCache, sanitizeDesignPrefs, writeDesignPrefs } from "./design-style";

describe("design style", () => {
  beforeEach(() => { localStorage.clear(); resetDesignPrefsCache(); document.documentElement.className = ""; delete document.documentElement.dataset.designMode; });

  it("offers the supported glass designs and rejects unknown ones", () => {
    for (const style of ["liquid", "opal", "forest", "premium", "velvet", "rose", "twilight"]) expect(sanitizeDesignPrefs({ style }).style).toBe(style);
    expect(sanitizeDesignPrefs({ style: "bogus", animations: "yes" })).toEqual(DEFAULT_DESIGN_PREFS);
  });

  it("applies a chosen design to the whole page immediately and keeps it for the next visit", () => {
    writeDesignPrefs({ style: "forest" });
    expect(document.documentElement.dataset.design).toBe("forest");
    resetDesignPrefsCache();
    expect(readDesignPrefs().style).toBe("forest");
    expect(JSON.parse(localStorage.getItem(DESIGN_STORAGE_KEY)!).style).toBe("forest");
  });

  it("turning animation effects off stops motion app-wide, and on restores it", () => {
    writeDesignPrefs({ animations: false });
    expect(document.documentElement.classList.contains("ff-reduce-motion")).toBe(true);
    writeDesignPrefs({ animations: true });
    expect(document.documentElement.classList.contains("ff-reduce-motion")).toBe(false);
  });

  it("an always-dark theme switches the whole app to dark, and an always-light one back to light", () => {
    writeDesignPrefs({ style: "midnight" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.designKind).toBe("solid");
    writeDesignPrefs({ style: "paper" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });

  it("themes that follow light and dark mode leave the chosen mode alone", () => {
    localStorage.setItem("theme", "dark");
    writeDesignPrefs({ style: "amoled" });
    writeDesignPrefs({ style: "ocean" });
    expect(document.documentElement.dataset.designMode).toBeUndefined();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.designKind).toBe("solid");
    writeDesignPrefs({ style: "aurora" });
    expect(document.documentElement.dataset.designKind).toBe("glass");
  });

  it("carries over the older reduce-motion choice", () => {
    localStorage.setItem("fitfusion-reduce-motion", "true");
    expect(readDesignPrefs().animations).toBe(false);
  });

  it("reflects blur and background choices on the page", () => {
    applyDesignPrefs({ style: "velvet", animations: true, ambient: false, blur: false });
    expect(document.documentElement.dataset.ambient).toBe("off");
    expect(document.documentElement.dataset.glassBlur).toBe("off");
  });
});
