import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSessions, HISTORY_EVENT, mergeCloudSessions, type WorkoutSessionRecord } from "@/lib/workout-history";
import { uploadWorkoutSession } from "@/lib/workout-cloud";

const watchers = new Map<string, { count: number; stop: () => void }>();
function watch(userId: string) {
  const existing = watchers.get(userId);
  if (existing) { existing.count++; return; }
  let active = true, running = false;
  const sync = async () => {
    if (!active || running || !navigator.onLine) return;
    running = true;
    try {
      for (const record of getSessions().filter(record => record.userId === userId && record.syncState === "pending")) {
        if (!active) return;
        if (!await uploadWorkoutSession(record)) return;
      }
      const cloud: WorkoutSessionRecord[] = [];
      for (let offset = 0; active; offset += 500) {
        const { data, error } = await supabase.from("workout_sessions").select("session_details")
          .eq("user_id", userId).not("session_details", "is", null).order("id").range(offset, offset + 499);
        if (error || !active) return;
        for (const row of data ?? []) {
          const record = row.session_details as unknown as WorkoutSessionRecord;
          if (record?.userId === userId) cloud.push({ ...record, syncState: "synced" });
        }
        if (!data || data.length < 500) break;
      }
      if (active && cloud.length) mergeCloudSessions(cloud);
    } finally { running = false; }
  };
  const onVisible = () => { if (document.visibilityState === "visible") void sync(); };
  const channel = supabase.channel(`workout-recovery:${userId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "workout_sessions", filter: `user_id=eq.${userId}` }, () => void sync())
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "workout_sessions", filter: `user_id=eq.${userId}` }, () => void sync())
    .subscribe(status => { if (status === "SUBSCRIBED") void sync(); });
  window.addEventListener("online", sync); window.addEventListener(HISTORY_EVENT, sync);
  document.addEventListener("visibilitychange", onVisible);
  const timer = window.setInterval(sync, 60000);
  watchers.set(userId, { count: 1, stop: () => {
    active = false; clearInterval(timer); void supabase.removeChannel(channel);
    window.removeEventListener("online", sync); window.removeEventListener(HISTORY_EVENT, sync); document.removeEventListener("visibilitychange", onVisible);
  } });
  void sync();
}
export function useWorkoutCloudSync(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    watch(userId);
    return () => {
      const watcher = watchers.get(userId);
      if (!watcher) return;
      if (--watcher.count === 0) { watcher.stop(); watchers.delete(userId); }
    };
  }, [userId]);
}