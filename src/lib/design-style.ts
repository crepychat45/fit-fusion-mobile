import { readJson } from "@/lib/safe-storage";

/** Device copy of the chosen look; the account copy lives in account_settings.live. */
export const DESIGN_STORAGE_KEY = "fitfusion-design-style";
export const DESIGN_EVENT = "fitfusion-design-style";

export const DESIGN_STYLES = [
  { id: "standard", name: "Standard", description: "The default FitXFusion look. Your accent colour applies here." },
  { id: "liquid", name: "Liquid Glass", description: "Cool aqua tones on clear, frosted surfaces." },
  { id: "opal", name: "Opal Glass", description: "Pearlescent blue and lilac glass with clear, high-contrast text." },
  { id: "forest", name: "Forest Glass", description: "Deep greens with soft, natural glass." },
  { id: "premium", name: "Premium Liquid Glass", description: "Rich violet glass with a brighter sheen." },
  { id: "rose", name: "Rose Quartz Glass", description: "Light blush glass, warm gold glow and crisp dark text." },
  { id: "twilight", name: "Twilight Rose Glass", description: "Midnight violet glass, rose light and crisp bright text." },
  { id: "velvet", name: "Red Velvet Glass", description: "Warm crimson tones on smoked glass." },
] as const;

export type DesignStyleId = (typeof DESIGN_STYLES)[number]["id"];

export interface DesignPrefs {
  style: DesignStyleId;
  /** Card, page and button motion across the app. */
  animations: boolean;
  /** Slowly moving colour wash behind pages (glass designs only). */
  ambient: boolean;
  /** Frosted blur on cards; turning it off is lighter on older phones. */
  blur: boolean;
}

export const DEFAULT_DESIGN_PREFS: DesignPrefs = { style: "standard", animations: true, ambient: true, blur: true };

export const isDesignStyle = (value: unknown): value is DesignStyleId =>
  typeof value === "string" && DESIGN_STYLES.some(style => style.id === value);

/** Keep only known fields with valid values; anything else falls back to the default. */
export function sanitizeDesignPrefs(input: unknown): DesignPrefs {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    style: isDesignStyle(raw.style) ? raw.style : DEFAULT_DESIGN_PREFS.style,
    animations: typeof raw.animations === "boolean" ? raw.animations : DEFAULT_DESIGN_PREFS.animations,
    ambient: typeof raw.ambient === "boolean" ? raw.ambient : DEFAULT_DESIGN_PREFS.ambient,
    blur: typeof raw.blur === "boolean" ? raw.blur : DEFAULT_DESIGN_PREFS.blur,
  };
}

export const sameDesignPrefs = (a: DesignPrefs, b: DesignPrefs) =>
  a.style === b.style && a.animations === b.animations && a.ambient === b.ambient && a.blur === b.blur;

let cached: DesignPrefs | null = null;

export function readDesignPrefs(): DesignPrefs {
  if (cached) return cached;
  if (typeof localStorage === "undefined") return DEFAULT_DESIGN_PREFS;
  const stored = readJson<unknown>(DESIGN_STORAGE_KEY, null);
  if (stored) {
    cached = sanitizeDesignPrefs(stored);
  } else {
    // Carry over the older "Reduce motion" switch so nobody's choice is lost.
    const legacyReduce = readJson<unknown>("fitfusion-reduce-motion", false) === true;
    cached = { ...DEFAULT_DESIGN_PREFS, animations: !legacyReduce };
  }
  return cached;
}

/** Put the look on the page. Every screen reads these attributes through CSS. */
export function applyDesignPrefs(prefs: DesignPrefs, root: HTMLElement = document.documentElement) {
  root.dataset.design = prefs.style;
  root.dataset.ambient = prefs.ambient ? "on" : "off";
  root.dataset.glassBlur = prefs.blur ? "on" : "off";
  root.classList.toggle("ff-reduce-motion", !prefs.animations);
}

export type DesignChangeSource = "user" | "account";

export function writeDesignPrefs(patch: Partial<DesignPrefs>, source: DesignChangeSource = "user"): DesignPrefs {
  const next = sanitizeDesignPrefs({ ...readDesignPrefs(), ...patch });
  cached = next;
  try { localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage full or blocked: still applies for this visit */ }
  applyDesignPrefs(next);
  window.dispatchEvent(new CustomEvent(DESIGN_EVENT, { detail: { source } }));
  return next;
}

export function subscribeDesignPrefs(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== DESIGN_STORAGE_KEY) return;
    cached = null;
    applyDesignPrefs(readDesignPrefs());
    listener();
  };
  window.addEventListener(DESIGN_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(DESIGN_EVENT, listener); window.removeEventListener("storage", onStorage); };
}

/** Test helper. */
export function resetDesignPrefsCache() { cached = null; }
