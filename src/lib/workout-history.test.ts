import { describe, it, expect, beforeEach } from "vitest";
import { addSession, computeStats, computeStreaks, getSessions, mergeSessionRecords, sessionsForUser, type WorkoutSessionRecord } from "./workout-history";

const rec = (id: string, iso: string, workoutId = "w1"): WorkoutSessionRecord => ({
  id, workoutId, workoutTitle: workoutId, startedAt: iso, completedAt: iso, durationSec: 600,
  exercisesCompleted: [], totalExercises: 3, status: "completed",
});

describe("workout history", () => {
  beforeEach(() => localStorage.clear());

  it("migrates legacy completedWorkouts once", () => {
    localStorage.setItem("completedWorkouts", JSON.stringify([{ id: "w1", title: "A", completedAt: "2026-10-01T10:00:00Z" }]));
    expect(getSessions()).toHaveLength(1);
  });

  it("never double-counts the same session", () => {
    expect(addSession(rec("s1", new Date().toISOString()))).toBe(true);
    expect(addSession(rec("s1", new Date().toISOString()))).toBe(false);
    expect(getSessions()).toHaveLength(1);
  });

  it("preserves an offline session when cloud history arrives", () => {
    const local = { ...rec("offline", "2026-12-01T12:00:00Z"), userId: "a", syncState: "pending" as const };
    const cloud = { ...rec("cloud", "2026-12-01T13:00:00Z"), userId: "a", syncState: "synced" as const };
    expect(mergeSessionRecords([local], [cloud]).map(session => session.id)).toEqual(["cloud", "offline"]);
    expect(mergeSessionRecords([local], [local])).toHaveLength(1);
  });

  it("preserves older user data when a 501st session is recorded", () => {
    const saved = Array.from({ length: 500 }, (_, index) => rec(`old-${index}`, "2026-12-01T12:00:00Z"));
    localStorage.setItem("fitfusion-workout-history-v1", JSON.stringify(saved));
    expect(addSession(rec("new", "2026-12-02T12:00:00Z"))).toBe(true);
    expect(getSessions()).toHaveLength(501);
    expect(getSessions().some(session => session.id === "old-499")).toBe(true);
  });

  it("does not show another account's workouts", () => {
    const a = { ...rec("a", "2026-12-01T12:00:00Z"), userId: "a" };
    const b = { ...rec("b", "2026-12-01T12:00:00Z"), userId: "b" };
    expect(sessionsForUser([a, b], "a").map(session => session.id)).toEqual(["a"]);
    expect(sessionsForUser([a, b], null)).toEqual([]);
  });

  it("survives corrupted storage", () => {
    localStorage.setItem("fitfusion-workout-history-v1", "{bad");
    expect(getSessions()).toEqual([]);
  });

  it("computes streaks from local days, tolerating no workout yet today", () => {
    const now = new Date(2026, 9, 10, 23, 59);
    const s = [new Date(2026, 9, 9, 0, 1), new Date(2026, 9, 8, 12), new Date(2026, 9, 5, 9)].map((d, i) => rec(`s${i}`, d.toISOString()));
    expect(computeStreaks(s, now)).toEqual({ current: 2, longest: 2 });
  });

  it("separates sessions from unique workouts", () => {
    const t = new Date().toISOString();
    const st = computeStats([rec("a", t, "w1"), rec("b", t, "w1"), rec("c", t, "w2")]);
    expect(st.totalSessions).toBe(3);
    expect(st.uniqueWorkouts).toBe(2);
  });
});
