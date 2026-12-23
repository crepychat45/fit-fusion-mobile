import { describe, expect, it } from 'vitest';
import { compareTraining } from './training-comparison';
import { trainingBrief, coachQuestion } from './coach-training';
import type { WorkoutSessionRecord } from './workout-history';
const row = (date: string, patch: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord => ({ id: date, workoutId: 'w1', workoutTitle: 'Private title', startedAt: date, completedAt: date, durationSec: 600, exercisesCompleted: [], totalExercises: 1, status: 'completed', ...patch });
const now = new Date(2026, 11, 23, 12);
const date = (day: number, hour = 0) => new Date(2026, 11, day, hour).toISOString();
describe('recorded period comparisons', () => {
  it('uses equal local calendar windows with no boundary overlap', () => {
    const result = compareTraining([row(date(17)), row(date(23,11)), row(date(16,23)), row(date(10)), row(date(9)), row(date(23,13)), row('invalid'), row(date(19), { status: 'abandoned' })], 7, now);
    expect(result.current.sessions).toBe(2); expect(result.previous.sessions).toBe(2); expect(result.sessionChange).toBe(0);
    expect(result.current.minutes).toBe(20); expect(result.previous.minutes).toBe(20);
  });
  it('counts training days independently of repeated workouts and preserves pending uploads', () => {
    const result = compareTraining([row(date(22), { syncState: 'pending' }), row(date(22,10), { workoutId: 'w2' })], 7, now);
    expect(result.current.trainingDays).toBe(1); expect(result.current.differentWorkouts).toBe(2); expect(result.current.pendingUploads).toBe(1);
  });
  it('excludes negative/invalid duration without fabricating minutes', () => {
    expect(compareTraining([row(date(22), { durationSec: NaN }), row(date(22), { durationSec: -100 })], 30, now).current.minutes).toBe(0);
    expect(compareTraining([], 90, now).current.sessions).toBe(0);
  });
  it('shares no comparison or records when opt-in is off', () => {
    const result = compareTraining([row(date(22))], 7, now);
    expect(coachQuestion('Help', null, result)).toBe('Help');
    const question = coachQuestion('Help', trainingBrief([row(date(22)), row(date(16))], now, 7), result);
    expect(question).toContain('"windowDays":7'); expect(question).toContain('"previous"'); expect(question).not.toContain('Private title');
  });
});
