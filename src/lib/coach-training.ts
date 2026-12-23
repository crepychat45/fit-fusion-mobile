import type { WorkoutSessionRecord } from './workout-history';
import type { TrainingWindow } from './training-comparison';
export const COACH_TASKS = {
  review: 'Review my recorded training consistency and suggest one practical next step. Do not infer health, strength gains or recovery from duration alone.',
  plan: 'Help me plan a realistic training week. Ask about my goal, available days and equipment before prescribing a plan.',
  technique: 'Help me understand exercise technique. Ask which exercise I mean. Do not claim to assess my form without observing it.',
  compare: 'Compare the current and previous recorded training periods. Describe consistency only; do not infer strength, fatigue or recovery from duration.',
  return: 'Help me return to training after a break. Ask about how long the break was, my current capacity and any constraints before making suggestions.',
  equipment: 'Help me adapt a workout to my available equipment. Ask which workout, equipment and time I have first.',
  nutrition: 'Help me plan balanced meals. Ask about dietary preferences and allergies. Label estimates and avoid medical advice.',
} as const;
export type CoachTask = keyof typeof COACH_TASKS;
export function trainingBrief(sessions: WorkoutSessionRecord[], now = new Date(), days: TrainingWindow = 30) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); start.setDate(start.getDate() - days + 1);
  const cutoff = start.getTime();
  const done = sessions.filter(s => s.status === 'completed' && Number.isFinite(Date.parse(s.completedAt)) && Date.parse(s.completedAt) >= cutoff && Date.parse(s.completedAt) <= now.getTime());
  const seconds = done.reduce((sum, s) => sum + (Number.isFinite(s.durationSec) ? Math.max(0, s.durationSec) : 0), 0);
  return { windowDays: days, sessions: done.length, minutes: Math.round(seconds / 60), differentWorkouts: new Set(done.map(s => s.workoutId)).size, pendingUploads: done.filter(s => s.syncState === 'pending').length };
}
export function coachQuestion(question: string, brief: ReturnType<typeof trainingBrief> | null, comparison: unknown = null) {
  return brief ? `${question.trim()}\n\nMy recorded training summary (not sensor readings or a medical assessment): ${JSON.stringify(brief)}. Missing data is unknown.${comparison ? ` Previous equal-length period comparison: ${JSON.stringify(comparison)}.` : ''}` : question.trim();
}
