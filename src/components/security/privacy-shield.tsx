import { useEffect, useState } from "react";
import { readJson } from "@/lib/safe-storage";

const PREFS_KEY = "fitfusion-privacy-security";
const AWAY_KEY = "fitfusion-max-privacy";

function readShield() {
  const prefs = readJson<Record<string, unknown>>(PREFS_KEY, {}) ?? {};
  const away = readJson<Record<string, unknown>>(AWAY_KEY, {}) ?? {};
  return {
    // Defaults match the Profile → Security switches: switcher cover on, the rest off.
    // Covering on window blur is opt-in; the switcher cover only acts while the app is hidden.
    coverOnBlur: prefs.privacyScreen === true || away.blurOnLeave === true,
    coverWhenHidden: prefs.privacyScreen === true || away.blurOnLeave === true || prefs.hideContentInSwitcher !== false,
    mask: prefs.maskSensitiveStats === true,
    switcher: prefs.hideContentInSwitcher !== false,
  };
}

/**
 * Applies the saved privacy switches on every page: covers the app when it loses focus
 * and blurs values marked `data-sensitive`. Mounted once at the app root; renders nothing.
 */
export function PrivacyShield() {
  const [shield, setShield] = useState(readShield);

  useEffect(() => {
    const sync = () => setShield(readShield());
    const events = ["fitfusion-privacy-security-changed", "fitfusion-settings-hydrated", "fitfusion-app-lock-prefs", "fitfusion-privacy-shield", "storage"];
    events.forEach((name) => window.addEventListener(name, sync));
    return () => events.forEach((name) => window.removeEventListener(name, sync));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("ff-mask-stats", shield.mask);
    root.classList.toggle("ff-hide-switcher-preview", shield.switcher);
  }, [shield.mask, shield.switcher]);

  useEffect(() => {
    const root = document.documentElement;
    const clear = () => root.classList.remove("ff-privacy-blur");
    if (!shield.coverWhenHidden) { clear(); return; }
    const cover = () => root.classList.add("ff-privacy-blur");
    const onVisibility = () => (document.hidden ? cover() : clear());
    if (shield.coverOnBlur) window.addEventListener("blur", cover);
    window.addEventListener("focus", clear);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clear();
      window.removeEventListener("blur", cover);
      window.removeEventListener("focus", clear);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [shield.coverOnBlur, shield.coverWhenHidden]);

  return null;
}
