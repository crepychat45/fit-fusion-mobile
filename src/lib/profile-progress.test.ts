import { describe, expect, it } from "vitest";
import { achievementsFor, categoryBalance, levelFor, trainingScore, xpFor } from "./profile-progress";

const base = { totalSessions: 0, uniqueWorkouts: 0, totalMinutes: 0, thisMonth: 0, currentStreak: 0, longestStreak: 0 };

describe("profile progress", () => {
  it("gives a new account level 1 with no earned achievements", () => {
    expect(xpFor(base)).toBe(0);
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, percent: 0 });
    expect(achievementsFor(base).some((a) => a.earned)).toBe(false);
    expect(trainingScore(base)).toBe(0);
  });

  it("earns 50 XP per session and 20 per streak day, 500 XP per level", () => {
    const xp = xpFor({ totalSessions: 11, currentStreak: 3 });
    expect(xp).toBe(610);
    expect(levelFor(xp)).toMatchObject({ level: 2, into: 110, percent: 22 });
  });

  it("marks achievements earned only at their target and caps progress", () => {
    const list = achievementsFor({ ...base, totalSessions: 10, longestStreak: 6, totalMinutes: 5000 });
    const by = Object.fromEntries(list.map((a) => [a.id, a]));
    expect(by.first.earned).toBe(true);
    expect(by.ten.earned).toBe(true);
    expect(by.fifty).toMatchObject({ earned: false, percent: 20 });
    expect(by.week.earned).toBe(false);
    expect(by.hours).toMatchObject({ earned: true, value: 600, percent: 100 });
  });

  it("scores 12 sessions in 30 days as 100 and never more", () => {
    expect(trainingScore({ thisMonth: 6 })).toBe(50);
    expect(trainingScore({ thisMonth: 40 })).toBe(100);
  });

  it("counts only completed sessions inside the window per category", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const sessions = [
      { workoutId: "a", completedAt: "2026-12-10T10:00:00Z", status: "completed" },
      { workoutId: "a", completedAt: "2026-12-11T10:00:00Z", status: "abandoned" },
      { workoutId: "b", completedAt: "2026-10-01T10:00:00Z", status: "completed" },
      { workoutId: "zzz", completedAt: "2026-12-09T10:00:00Z", status: "completed" },
    ];
    const cat = (id: string) => ({ a: "strength", b: "cardio" } as Record<string, string>)[id];
    expect(categoryBalance(sessions, cat, now)).toEqual([{ category: "strength", count: 1 }, { category: "other", count: 1 }]);
  });
});
