import { describe, expect, it } from "vitest";
import { exerciseCoverage, filterMemberHistory, memberCsv, memberReview, repeatReview } from "../../supabase/functions/member-tools/analytics.ts";
import type { MemberSession as WorkoutSessionRecord } from "../../supabase/functions/member-tools/analytics.ts";
const now = new Date(2026, 10, 10, 12);
const session = (id: string, date: Date, durationSec: number, status: "completed" | "abandoned" = "completed"): WorkoutSessionRecord => ({ id, workoutId: "w", workoutTitle: "Strength", startedAt: date.toISOString(), completedAt: date.toISOString(), durationSec, exercisesCompleted: ["a"], totalExercises: 1, status });
describe("recorded member analytics", () => {
  it("counts only completed, non-future recorded sessions", () => {
    const review = memberReview([session("1", now, 600), session("2", now, 600, "abandoned"), session("3", new Date(2026, 10, 11), 600)], 7, now);
    expect(review.sessions).toHaveLength(1); expect(review.minutes).toBe(10);
  });
  it("compares distinct adjacent periods using local dates", () => {
    const review = memberReview([session("1", new Date(2026, 10, 4), 600), session("2", new Date(2026, 10, 3), 1200)], 7, now);
    expect(review.sessions).toHaveLength(1); expect(review.previousCount).toBe(1); expect(review.previousMinutes).toBe(20);
  });
  it("records improvements only, not invented personal bests", () => {
    const review = memberReview([session("1", new Date(2026, 10, 4), 600), session("2", new Date(2026, 10, 5), 300), session("3", now, 1200)], 7, now);
    expect(review.timeline.map(s => s.minutes)).toEqual([10, 20]);
    expect(review.mix[0].count).toBe(3);
  });
  it("escapes spreadsheet formulas and embedded quotes in exports", () => {
    expect(memberCsv([{ ...session("1", now, 600), workoutTitle: '=HYPERLINK("bad")' }])).toContain('"\'=HYPERLINK(""bad"")"');
  });
  it("does not call a shorter session a personal best after an older record", () => {
    const review = memberReview([session("old", new Date(2026, 9, 1), 3600), session("new", now, 1800)], 7, now);
    expect(review.timeline).toEqual([]);
  });
  it("calculates average, longest and weekday counts from completed records", () => {
    const review = memberReview([session("1", now, 600), session("2", now, 1800), session("3", now, 600, "abandoned")], 7, now);
    expect(review.averageMinutes).toBe(20);
    expect(review.longestMinutes).toBe(30);
    expect(review.weekdays[1].sessions).toBe(2);
    expect(review.weekdays[1].seconds).toBe(2400);
  });
  it("filters the 30-minute boundary and searches notes without changing source order", () => {
    const records = [session("short", now, 1799), { ...session("long", now, 1800), notes: "Morning" }];
    expect(filterMemberHistory(records, "", "short", "newest").map(s => s.id)).toEqual(["short"]);
    expect(filterMemberHistory(records, " morning ", "long", "longest").map(s => s.id)).toEqual(["long"]);
    expect(records[0].id).toBe("short");
  });
  it("sorts history by date and duration", () => {
    const records = [session("old", new Date(2026, 10, 9), 1800), session("new", now, 600)];
    expect(filterMemberHistory(records, "", "all", "newest")[0].id).toBe("new");
    expect(filterMemberHistory(records, "", "all", "oldest")[0].id).toBe("old");
    expect(filterMemberHistory(records, "", "all", "longest")[0].id).toBe("old");
  });
});
describe("member training details", () => {
  it("compares the two latest completions of the same workout", () => {
    const records = [session("first", new Date(2026, 10, 1), 600), session("second", new Date(2026, 10, 5), 1200), session("third", now, 900), session("abandoned", now, 3600, "abandoned")];
    expect(repeatReview(records, now)[0]).toMatchObject({ latestId: "third", previousId: "second", changeMinutes: -5, latestMinutes: 15, previousMinutes: 20 });
  });
  it("does not compare different workouts or a lone completion", () => {
    const records = [session("one", now, 600), { ...session("two", now, 900), workoutId: "other" }];
    expect(repeatReview(records, now)).toEqual([]);
  });
  it("ignores invalid and future session durations and dates", () => {
    expect(repeatReview([session("good", now, 600), session("bad", now, -1), session("future", new Date(2026, 10, 11), 600)], now)).toEqual([]);
  });
  it("counts an exercise only once per completed session", () => {
    const records = [{ ...session("one", now, 600), exercisesCompleted: ["squat", "squat", "push", ""] }, { ...session("two", now, 600), exercisesCompleted: ["squat"] }, session("skip", now, 600, "abandoned")];
    expect(exerciseCoverage(records)).toEqual([{ id: "squat", sessions: 2 }, { id: "push", sessions: 1 }]);
  });
});

describe("member calendar days on the server", () => {
  it("uses the member's time zone offset, not the server's", () => {
    // 20:30 UTC on Nov 9 is already Nov 10 in India (offset -330).
    const record = { id: "late", workoutId: "w", workoutTitle: "Strength", startedAt: "2026-11-09T20:30:00Z", completedAt: "2026-11-09T20:30:00Z", durationSec: 600, exercisesCompleted: [], totalExercises: 1, status: "completed" };
    const at = new Date("2026-11-10T06:00:00Z");
    expect(memberReview([record], 1, at, -330).sessions).toHaveLength(1);
    expect(memberReview([record], 1, at, 0).sessions).toHaveLength(0);
  });
});
