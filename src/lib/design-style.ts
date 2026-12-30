import { readJson } from "@/lib/safe-storage";
import { applyTheme, getStoredTheme } from "@/lib/theme";

/** Device copy of the chosen look; the account copy lives in account_settings.live. */
export const DESIGN_STORAGE_KEY = "fitfusion-design-style";
export const DESIGN_EVENT = "fitfusion-design-style";

export type DesignGroup = "Classic" | "Glass" | "Light" | "Dark" | "Colour" | "Accessibility";
/** "auto" follows the light/dark choice; "light" and "dark" themes always use that mode. */
export type DesignMode = "auto" | "light" | "dark";
interface DesignStyleDef { id: string; name: string; description: string; group: DesignGroup; mode: DesignMode; glass: boolean }
const style = <T extends string>(id: T, name: string, group: DesignGroup, mode: DesignMode, glass: boolean, description: string) =>
  ({ id, name, description, group, mode, glass }) satisfies DesignStyleDef;

export const DESIGN_GROUPS: DesignGroup[] = ["Classic", "Glass", "Light", "Dark", "Colour", "Accessibility"];

export const DESIGN_STYLES = [
  style("standard", "Standard", "Classic", "auto", false, "The default FitXFusion look. Your accent colour applies here."),
  style("liquid", "Liquid Glass", "Glass", "auto", true, "Cool aqua tones on clear, frosted surfaces."),
  style("opal", "Opal Glass", "Glass", "auto", true, "Pearlescent blue and lilac glass with clear, high-contrast text."),
  style("aurora", "Aurora Glass", "Glass", "auto", true, "Teal and violet northern-lights glow behind frosted cards."),
  style("forest", "Forest Glass", "Glass", "auto", true, "Deep greens with soft, natural glass."),
  style("premium", "Premium Liquid Glass", "Glass", "auto", true, "Rich violet glass with a brighter sheen."),
  style("rose", "Rose Quartz Glass", "Glass", "light", true, "Light blush glass, warm gold glow and crisp dark text."),
  style("twilight", "Twilight Rose Glass", "Glass", "dark", true, "Midnight violet glass, rose light and crisp bright text."),
  style("velvet", "Red Velvet Glass", "Glass", "auto", true, "Warm crimson tones on smoked glass."),
  style("smoke", "Smoked Glass", "Glass", "dark", true, "Charcoal smoked glass with a warm amber accent."),
  style("daylight", "Clean Light", "Light", "light", false, "Bright white pages, solid cards and a clear blue accent."),
  style("paper", "Warm Paper", "Light", "light", false, "Soft cream pages with warm terracotta, easy on the eyes."),
  style("mint", "Fresh Mint", "Light", "light", false, "Pale green pages with a deep emerald accent."),
  style("lavender", "Soft Lavender", "Light", "light", false, "Gentle lilac pages with a rich purple accent."),
  style("midnight", "Midnight Blue", "Dark", "dark", false, "Deep navy pages with a bright sky-blue accent."),
  style("amoled", "Pure Black", "Dark", "dark", false, "True black pages that save battery on OLED screens."),
  style("graphite", "Graphite", "Dark", "dark", false, "Neutral dark grey with an energetic orange accent."),
  style("neon", "Neon Night", "Dark", "dark", false, "Near-black pages with electric cyan and magenta."),
  style("sunset", "Sunset", "Colour", "auto", false, "Warm orange and rose. Follows your light or dark mode."),
  style("ocean", "Ocean", "Colour", "auto", false, "Deep sea blue and teal. Follows your light or dark mode."),
  style("contrast", "High Contrast", "Accessibility", "auto", false, "Maximum text contrast and strong outlines."),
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

export const designStyleInfo = (id: DesignStyleId) => DESIGN_STYLES.find(style => style.id === id) ?? DESIGN_STYLES[0];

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
  const info = designStyleInfo(prefs.style);
  root.dataset.design = prefs.style;
  root.dataset.designKind = prefs.style === "standard" ? "standard" : info.glass ? "glass" : "solid";
  // Always-light and always-dark themes set the page mode too, so every screen's
  // light/dark styling agrees with the theme's colours.
  if (info.mode === "auto") delete root.dataset.designMode; else root.dataset.designMode = info.mode;
  if (typeof document !== "undefined" && root === document.documentElement) applyTheme(getStoredTheme());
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
