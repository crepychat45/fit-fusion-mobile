import { useCallback, useEffect, useState } from "react";
import { useCloudSettingsGroup } from "@/hooks/use-cloud-settings-group";
import { readJson, writeJson } from "@/lib/safe-storage";
import { WORKOUT_PREF_DEFAULTS, sanitizeWorkoutPrefs, type WorkoutPrefs } from "@/lib/voice-coach";

/** Device copy so a workout started offline still uses the last known choices. */
export const WORKOUT_PREFS_KEY = "fitfusion-workout-prefs";

/**
 * Workout and voice-coach preferences. The account copy is the source of
 * truth and updates live from other devices; the device copy only covers the
 * moments before the account has loaded or while offline.
 */
export function useWorkoutPrefs() {
  const group = useCloudSettingsGroup("account_settings", WORKOUT_PREF_DEFAULTS);
  const [prefs, setPrefs] = useState<WorkoutPrefs>(() => sanitizeWorkoutPrefs(readJson<unknown>(WORKOUT_PREFS_KEY, null)));
  const { signedIn, value, update: save } = group;

  useEffect(() => {
    if (!signedIn) return;
    const next = sanitizeWorkoutPrefs(value);
    setPrefs(next);
    writeJson(WORKOUT_PREFS_KEY, next);
  }, [signedIn, value]);

  const update = useCallback((patch: Partial<WorkoutPrefs>) => {
    setPrefs((previous) => {
      const next = sanitizeWorkoutPrefs({ ...previous, ...patch });
      writeJson(WORKOUT_PREFS_KEY, next);
      return next;
    });
    if (signedIn) void save(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  return {
    prefs,
    update,
    reset: () => update(WORKOUT_PREF_DEFAULTS),
    retry: group.retry,
    sync: group.sync,
    remoteAt: group.remoteAt,
    /** True once the account copy has loaded, so changes reach other devices. */
    accountReady: signedIn,
  };
}
