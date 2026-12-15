import { readJson, writeJson } from "./safe-storage";
import { LIBRARY_KEY } from "./workout-history";

const KEY = "fitfusion-library-pending-sync";
type PendingLibrary = { userId: string; value: string };
export function markLibraryPending(userId: string | null) {
  if (!userId) return;
  try {
    const value = localStorage.getItem(LIBRARY_KEY);
    if (value !== null) writeJson(KEY, { userId, value });
  } catch { /* optional storage */ }
}
export function hasPendingLibrary(userId: string) {
  const pending = readJson<PendingLibrary | null>(KEY, null);
  try { return pending?.userId === userId && pending.value === localStorage.getItem(LIBRARY_KEY); }
  catch { return false; }
}
export function acknowledgeLibrary(userId: string, uploaded: string | undefined) {
  const pending = readJson<PendingLibrary | null>(KEY, null);
  if (pending?.userId !== userId || pending.value !== uploaded) return;
  try { localStorage.removeItem(KEY); } catch { /* optional storage */ }
}
export const LIBRARY_PENDING_KEY = KEY;
