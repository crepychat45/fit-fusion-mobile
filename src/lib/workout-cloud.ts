import { supabase } from "@/integrations/supabase/client";
import { markSessionSynced, type WorkoutSessionRecord } from "./workout-history";
import type { Json } from "@/integrations/supabase/types";

export async function uploadWorkoutSession(record: WorkoutSessionRecord) {
  if (!record.userId) return false;
  const payload = {
    user_id: record.userId, client_session_id: record.id,
    completed_at: record.completedAt, duration_minutes: Math.round(record.durationSec / 60),
    calories_burned: record.estimatedCalories ?? null, notes: record.workoutTitle,
    session_details: { ...record, syncState: "synced" } as unknown as Json,
  };
  // Adopt an older upload of this exact completion before introducing the stable
  // client ID; otherwise upgrading the app could duplicate previously saved sessions.
  const { data: legacy, error: lookupError } = await supabase.from("workout_sessions").select("id")
    .eq("user_id", record.userId).eq("completed_at", record.completedAt).eq("notes", record.workoutTitle)
    .is("client_session_id", null).limit(1).maybeSingle();
  if (lookupError) return false;
  const { error } = await supabase.from("workout_sessions").upsert({ ...payload, ...(legacy ? { id: legacy.id } : {}) }, { onConflict: "user_id,client_session_id" });
  if (error) return false;
  markSessionSynced(record.id);
  return true;
}