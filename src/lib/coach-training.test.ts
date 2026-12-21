import { describe, it, expect } from 'vitest';
import { trainingBrief, coachQuestion } from './coach-training';
import type { WorkoutSessionRecord } from './workout-history';
const row = (patch: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord => ({ id: '1', workoutId: 'w1', workoutTitle: 'Recorded', startedAt: '2026-12-10', completedAt: '2026-12-10', durationSec: 600, exercisesCompleted: [], totalExercises: 1, status: 'completed', ...patch });
describe('coach recorded context', () => {
  it('uses only completed records in the previous 30 days, never future data', () => {
    expect(trainingBrief([row(), row({ id: '2', workoutId: 'w2', syncState: 'pending' }), row({ status: 'abandoned' }), row({ completedAt: '2025-12-10' }), row({ completedAt: '2027-01-10' })], new Date('2026-12-21'))).toEqual({ windowDays: 30, sessions: 2, minutes: 20, differentWorkouts: 2, pendingUploads: 1 });
  });
  it('keeps missing history at zero and invalid durations out', () => {
    expect(trainingBrief([], new Date('2026-12-21')).sessions).toBe(0);
    expect(trainingBrief([row({ durationSec: NaN }), row({ durationSec: -100 })], new Date('2026-12-21')).minutes).toBe(0);
  });
  it('attaches no records unless the user chooses to include a summary', () => {
    expect(coachQuestion(' Help me plan ', null)).toBe('Help me plan');
    expect(coachQuestion('Help me plan', trainingBrief([]))).toContain('"sessions":0');
    expect(coachQuestion('Help me plan', trainingBrief([row()]))).not.toContain('Recorded');
  });
});
