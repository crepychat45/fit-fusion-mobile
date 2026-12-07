import { describe, expect, it } from "vitest";
import { bestLifts, bodyRecordSchema, estimateOneRepMax, fieldChange, strengthSetSchema, strengthTrend } from "./body-strength";

const body = (recorded_on: string, weight_kg: number | null, waist_cm: number | null = null) => ({ recorded_on, weight_kg, waist_cm, chest_cm: null, arms_cm: null, thighs_cm: null });

describe("strength estimates", () => {
  it("uses the lifted weight for a single rep and the Epley estimate up to 12 reps", () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 6)).toBe(120);
  });
  it("gives no estimate for bodyweight sets or more than 12 reps", () => {
    expect(estimateOneRepMax(0, 10)).toBeNull();
    expect(estimateOneRepMax(40, 20)).toBeNull();
  });
  it("picks the heaviest set per exercise regardless of letter case and counts all sets", () => {
    const best = bestLifts([
      { exercise: "Squat", weight_kg: 80, reps: 5, performed_on: "2026-12-01" },
      { exercise: "squat ", weight_kg: 90, reps: 3, performed_on: "2026-12-03" },
      { exercise: "Bench", weight_kg: 60, reps: 8, performed_on: "2026-12-02" },
    ]);
    expect(best.map(b => [b.exercise, b.weight_kg, b.sets])).toEqual([["squat", 90, 2], ["Bench", 60, 1]]);
  });
  it("builds a per-day trend from the best estimate of each day", () => {
    expect(strengthTrend([
      { exercise: "Squat", weight_kg: 80, reps: 5, performed_on: "2026-12-03" },
      { exercise: "Squat", weight_kg: 60, reps: 5, performed_on: "2026-12-03" },
      { exercise: "Squat", weight_kg: 60, reps: 6, performed_on: "2026-12-01" },
      { exercise: "Bench", weight_kg: 200, reps: 1, performed_on: "2026-12-02" },
    ], "squat")).toEqual([{ date: "2026-12-01", estimate: 72 }, { date: "2026-12-03", estimate: 93.3 }]);
  });
});

describe("record validation", () => {
  it("rejects an empty body record, out-of-range values and future dates", () => {
    expect(bodyRecordSchema.safeParse({ recorded_on: "2026-01-01" }).success).toBe(false);
    expect(bodyRecordSchema.safeParse({ recorded_on: "2026-01-01", weight_kg: 5 }).success).toBe(false);
    expect(bodyRecordSchema.safeParse({ recorded_on: "2999-01-01", weight_kg: 70 }).success).toBe(false);
    expect(bodyRecordSchema.safeParse({ recorded_on: "2026-01-01", weight_kg: "70.5", waist_cm: "" }).success).toBe(true);
  });
  it("requires a named exercise, whole reps and a non-negative load", () => {
    expect(strengthSetSchema.safeParse({ performed_on: "2026-01-01", exercise: " ", weight_kg: 50, reps: 5 }).success).toBe(false);
    expect(strengthSetSchema.safeParse({ performed_on: "2026-01-01", exercise: "Row", weight_kg: 50, reps: 2.5 }).success).toBe(false);
    expect(strengthSetSchema.safeParse({ performed_on: "2026-01-01", exercise: "Row", weight_kg: -1, reps: 5 }).success).toBe(false);
    expect(strengthSetSchema.safeParse({ performed_on: "2026-01-01", exercise: "Push-up", weight_kg: 0, reps: 20 }).success).toBe(true);
  });
});

describe("body change", () => {
  it("reports the latest value and the change since the first entry", () => {
    expect(fieldChange([body("2026-12-05", 78.4), body("2026-11-01", 80), body("2026-11-20", null, 90)], "weight_kg"))
      .toMatchObject({ latest: 78.4, change: -1.6, entries: 2, since: "2026-11-01", date: "2026-12-05" });
  });
  it("shows no change for one entry and nothing when the field was never recorded", () => {
    expect(fieldChange([body("2026-12-05", 78)], "weight_kg")?.change).toBeNull();
    expect(fieldChange([body("2026-12-05", 78)], "waist_cm")).toBeNull();
  });
});
