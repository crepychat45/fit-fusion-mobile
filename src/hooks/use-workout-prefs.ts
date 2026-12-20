import { useCloudSettingsGroup } from "@/hooks/use-cloud-settings-group";
import { WORKOUT_PREF_DEFAULTS, sanitizeWorkoutPrefs } from "@/lib/voice-coach";

/** Account-scoped preferences; never inherit another person's device copy. */
export function useWorkoutPrefs() {
  const group = useCloudSettingsGroup("account_settings", WORKOUT_PREF_DEFAULTS);
  return {
    prefs: sanitizeWorkoutPrefs(group.value),
    update: group.update,
    reset: group.reset,
    retry: group.retry,
    sync: group.sync,
    remoteAt: group.remoteAt,
    accountReady: group.signedIn,
  };
}
