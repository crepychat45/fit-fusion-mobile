import { safeJsonParse } from "@/lib/safe-storage";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEnhancedAuth } from "@/hooks/use-enhanced-auth";
import { dayKey as calendarDayKey, computeStreaks } from "@/lib/workout-history";
import { supabase } from "@/integrations/supabase/client";
import { sensorHub, loadState, EVT, type SensorReading } from "@/lib/smartwatch";

/**
 * Real health data only: watch sensor readings (Bluetooth), recorded workout
 * sessions (database, live), and hydration the user logs themselves.
 */
export type LiveHealth = {
  reading: SensorReading;
  watchConnected: boolean;
  watchBattery: number | null;
  todayMinutes: number;
  todayCalories: number;
  todaySessions: number;
  weekSessions: number;
  weeklyGoal: number;
  streakDays: number;
  bestStreak: number;
  weekDaysDone: boolean[];
  totalWorkouts: number;
  totalCalories: number;
  avgHeartRate: number | null;
  waterMl: number;
  waterGoalMl: number;
  loading: boolean;
  signedIn: boolean;
};

const dayKey = (d = new Date()) => calendarDayKey(d);
const WATER_KEY = "fitfusion.water";
const GOAL_KEY = "fitfusion.weeklyGoal";

const readWater = () => {
  try {
    const v = safeJsonParse<any>(localStorage.getItem(WATER_KEY), {});
    return v[dayKey()] ?? 0;
  } catch {
    return 0;
  }
};

export function useLiveHealth() {
  const [reading, setReading] = useState<SensorReading>(sensorHub.current);
  const [watch, setWatch] = useState(loadState());
  const { user, loading: authLoading } = useEnhancedAuth();
  const userId = user?.id ?? null;
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["health-history", userId], enabled: Boolean(userId) && !authLoading,
    staleTime: 15000, refetchOnReconnect: true, refetchOnWindowFocus: true, refetchInterval: 60000,
    queryFn: async ({ signal }) => {
      const all: { completed_at: string; duration_minutes: number | null; calories_burned: number | null }[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("workout_sessions").select("completed_at,duration_minutes,calories_burned")
          .eq("user_id", userId ?? "").order("completed_at", { ascending: false }).order("id")
          .range(offset, offset + 999).abortSignal(signal);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return all;
    },
  });
  const sessions = query.data ?? [];
  const loading = authLoading || (Boolean(userId) && query.isPending);
  const [waterMl, setWaterMl] = useState<number>(readWater());
  const [weeklyGoal, setWeeklyGoalState] = useState<number>(() => Number(localStorage.getItem(GOAL_KEY)) || 4);

  useEffect(() => sensorHub.subscribe(setReading) as unknown as () => void, []);
  useEffect(() => {
    const on = () => setWatch(loadState());
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => void client.invalidateQueries({ queryKey: ["health-history", userId] }), 150); };
    const channel = supabase.channel(`live-health-${userId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "workout_sessions", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "workout_sessions", filter: `user_id=eq.${userId}` }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [userId, client]);

  const addWater = (ml: number) => {
    try {
      const v = safeJsonParse<any>(localStorage.getItem(WATER_KEY), {});
      v[dayKey()] = Math.max(0, (v[dayKey()] ?? 0) + ml);
      localStorage.setItem(WATER_KEY, JSON.stringify(v));
      setWaterMl(v[dayKey()]);
    } catch {
      /* storage unavailable */
    }
  };

  const setWeeklyGoal = (n: number) => {
    localStorage.setItem(GOAL_KEY, String(n));
    setWeeklyGoalState(n);
  };

  const today = dayKey();
  const todays = sessions.filter((s) => dayKey(new Date(s.completed_at)) === today);
  const weekStart = Date.now() - 7 * 86400000;
  const days = new Set(sessions.map((s) => dayKey(new Date(s.completed_at))));
  const { current: streak, longest: best } = computeStreaks(sessions.map((session, index) => ({
    id: String(index), workoutId: "recorded", workoutTitle: "Recorded workout",
    startedAt: session.completed_at, completedAt: session.completed_at,
    durationSec: (session.duration_minutes ?? 0) * 60, exercisesCompleted: [], totalExercises: 0, status: "completed" as const,
  })));
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekDaysDone = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return days.has(dayKey(d));
  });

  const health: LiveHealth = {
    reading,
    watchConnected: watch.connected,
    watchBattery: watch.connected ? watch.battery : null,
    todayMinutes: todays.reduce((a, s) => a + (s.duration_minutes ?? 0), 0),
    todayCalories: todays.reduce((a, s) => a + (s.calories_burned ?? 0), 0),
    todaySessions: todays.length,
    weekSessions: sessions.filter((s) => new Date(s.completed_at).getTime() >= weekStart).length,
    weeklyGoal,
    streakDays: streak,
    bestStreak: Math.max(best, streak),
    weekDaysDone,
    totalWorkouts: sessions.length,
    totalCalories: sessions.reduce((a, s) => a + (s.calories_burned ?? 0), 0),
    avgHeartRate: reading.hr,
    waterMl,
    waterGoalMl: 2500,
    loading,
    signedIn: Boolean(userId),
  };

  return { ...health, addWater, setWeeklyGoal };
}
