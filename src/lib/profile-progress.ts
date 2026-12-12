/** Profile level, achievements and training score, derived only from recorded workout sessions. */
export interface ProgressStats {
  totalSessions: number;
  uniqueWorkouts: number;
  totalMinutes: number;
  thisMonth: number;
  currentStreak: number;
  longestStreak: number;
}

export const XP_PER_SESSION = 50;
export const XP_PER_STREAK_DAY = 20;
export const XP_PER_LEVEL = 500;
/** Three sessions a week over 30 days. */
export const MONTHLY_SESSION_TARGET = 12;

export function xpFor(stats: Pick<ProgressStats, "totalSessions" | "currentStreak">) {
  return Math.max(0, stats.totalSessions) * XP_PER_SESSION + Math.max(0, stats.currentStreak) * XP_PER_STREAK_DAY;
}

export function levelFor(xp: number) {
  const safe = Math.max(0, Math.floor(xp));
  const into = safe % XP_PER_LEVEL;
  return { level: Math.floor(safe / XP_PER_LEVEL) + 1, into, needed: XP_PER_LEVEL, percent: Math.round((into / XP_PER_LEVEL) * 100) };
}

export interface Achievement { id: string; label: string; detail: string; value: number; target: number; earned: boolean; percent: number }

export function achievementsFor(stats: ProgressStats): Achievement[] {
  const list: Array<[string, string, string, number, number]> = [
    ["first", "First workout", "Finish one session", stats.totalSessions, 1],
    ["ten", "10 sessions", "Finish 10 sessions", stats.totalSessions, 10],
    ["fifty", "50 sessions", "Finish 50 sessions", stats.totalSessions, 50],
    ["hundred", "100 sessions", "Finish 100 sessions", stats.totalSessions, 100],
    ["week", "7-day streak", "Train 7 days in a row", stats.longestStreak, 7],
    ["month", "30-day streak", "Train 30 days in a row", stats.longestStreak, 30],
    ["hours", "10 hours trained", "Record 600 minutes", stats.totalMinutes, 600],
    ["variety", "5 different workouts", "Finish 5 different workouts", stats.uniqueWorkouts, 5],
  ];
  return list.map(([id, label, detail, raw, target]) => {
    const value = Math.max(0, Math.min(raw || 0, target));
    return { id, label, detail, value, target, earned: value >= target, percent: Math.round((value / target) * 100) };
  });
}

/** 0–100: completed sessions in the last 30 days against the three-a-week target. */
export function trainingScore(stats: Pick<ProgressStats, "thisMonth">) {
  return Math.min(100, Math.round((Math.max(0, stats.thisMonth) / MONTHLY_SESSION_TARGET) * 100));
}

/** Completed sessions per workout category over the last `days` days; sessions whose workout is unknown are counted as "other". */
export function categoryBalance(
  sessions: Array<{ workoutId: string; completedAt: string; status: string }>,
  categoryOf: (workoutId: string) => string | undefined,
  now = new Date(),
  days = 30,
) {
  const since = now.getTime() - days * 86400000;
  const counts: Record<string, number> = {};
  for (const session of sessions) {
    if (session.status !== "completed") continue;
    const at = Date.parse(session.completedAt);
    if (!Number.isFinite(at) || at < since || at > now.getTime()) continue;
    const key = categoryOf(session.workoutId) ?? "other";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.entries(counts).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);
}
