import { useSyncExternalStore } from "react";
import { readDesignPrefs, subscribeDesignPrefs, writeDesignPrefs, type DesignPrefs } from "@/lib/design-style";

/** Current look for this device; changes apply to every open screen at once. */
export function useDesignPrefs() {
  const prefs = useSyncExternalStore(subscribeDesignPrefs, readDesignPrefs, readDesignPrefs);
  return { prefs, update: (patch: Partial<DesignPrefs>) => writeDesignPrefs(patch, "user") };
}
