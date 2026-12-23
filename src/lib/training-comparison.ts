import type { WorkoutSessionRecord } from './workout-history';
export type TrainingWindow = 7 | 30 | 90;
/** Equal local-calendar windows. The current period includes today up to now. */
export function compareTraining(sessions: WorkoutSessionRecord[], days: TrainingWindow, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - days + 1);
  const previousStart = new Date(start); previousStart.setDate(previousStart.getDate() - days);
  const summarize = (from: number, to: number, inclusive: boolean) => {
    const rows = sessions.filter(s => { const time = Date.parse(s.completedAt); return s.status === 'completed' && time >= from && (inclusive ? time <= to : time < to); });
    return { sessions: rows.length, minutes: Math.round(rows.reduce((sum, s) => sum + (Number.isFinite(s.durationSec) ? Math.max(0, s.durationSec) : 0), 0) / 60), trainingDays: new Set(rows.map(s => { const d = new Date(s.completedAt); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; })).size, differentWorkouts: new Set(rows.map(s => s.workoutId)).size, pendingUploads: rows.filter(s => s.syncState === 'pending').length };
  };
  const current = summarize(start.getTime(), now.getTime(), true);
  const previous = summarize(previousStart.getTime(), start.getTime(), false);
  return { days, current, previous, sessionChange: current.sessions - previous.sessions, minuteChange: current.minutes - previous.minutes };
}
