import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import type { CloudGroupState } from "@/hooks/use-cloud-settings-group";
import { useCloudSettingsGroup } from "@/hooks/use-cloud-settings-group";
import { DEFAULT_DESIGN_PREFS, DESIGN_EVENT, applyDesignPrefs, readDesignPrefs, sameDesignPrefs, sanitizeDesignPrefs, writeDesignPrefs } from "@/lib/design-style";

const DesignSyncContext = createContext<{ sync: CloudGroupState; retry: () => void }>({ sync: "loading", retry: () => {} });
export const useDesignSync = () => useContext(DesignSyncContext);

const CLOUD_DEFAULTS = {
  designStyle: DEFAULT_DESIGN_PREFS.style as string,
  designAnimations: DEFAULT_DESIGN_PREFS.animations,
  designAmbient: DEFAULT_DESIGN_PREFS.ambient,
  designBlur: DEFAULT_DESIGN_PREFS.blur,
};
const toCloud = (prefs = readDesignPrefs()) => ({ designStyle: prefs.style as string, designAnimations: prefs.animations, designAmbient: prefs.ambient, designBlur: prefs.blur });

/**
 * Mounted once at the app root. Applies the chosen look to the page and keeps
 * it in step with the signed-in account so other devices change live.
 */
export function DesignStyleSync({ children }: { children: ReactNode }) {
  const { value, update, signedIn, sync, retry } = useCloudSettingsGroup("account_settings", CLOUD_DEFAULTS);
  const dirty = useRef(false);
  const live = useRef({ update, signedIn });
  live.current = { update, signedIn };

  useEffect(() => { applyDesignPrefs(readDesignPrefs()); }, []);

  // A choice made on this device goes to the account; one made before the
  // account finished loading is sent as soon as it has.
  useEffect(() => {
    const onChange = (event: Event) => {
      if ((event as CustomEvent<{ source?: string }>).detail?.source === "account") return;
      if (live.current.signedIn) void live.current.update(toCloud());
      else dirty.current = true;
    };
    window.addEventListener(DESIGN_EVENT, onChange);
    return () => window.removeEventListener(DESIGN_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!signedIn) { if (sync === "signed-out") dirty.current = false; return; }
    if (dirty.current) { dirty.current = false; void update(toCloud()); return; }
    const saved = sanitizeDesignPrefs({ style: value.designStyle, animations: value.designAnimations, ambient: value.designAmbient, blur: value.designBlur });
    if (!sameDesignPrefs(saved, readDesignPrefs())) writeDesignPrefs(saved, "account");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, sync, value.designStyle, value.designAnimations, value.designAmbient, value.designBlur]);

  return <DesignSyncContext.Provider value={{ sync, retry: () => void retry() }}>{children}</DesignSyncContext.Provider>;
}
