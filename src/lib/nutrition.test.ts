import { describe, expect, it } from "vitest";
import { mealSchema, nutritionTotals } from "./nutrition";
const meal = { consumed_on: "2026-12-01", meal: "Lunch", food: "Dal, one bowl", calories: "250", protein: "12", carbs: "", fat: "" };
describe("recorded nutrition", () => {
  it("never derives macros from calories", () => {
    const parsed = mealSchema.parse(meal);
    expect(parsed.carbs).toBeNull(); expect(parsed.fat).toBeNull(); expect(parsed.protein).toBe(12);
  });
  it("rejects negative or non-finite nutrition values", () => {
    expect(mealSchema.safeParse({ ...meal, calories: "-1" }).success).toBe(false);
    expect(mealSchema.safeParse({ ...meal, protein: "Infinity" }).success).toBe(false);
    expect(mealSchema.safeParse({ ...meal, calories: "" }).success).toBe(false);
  });
  it("rejects invalid dates and unrecognized meals", () => {
    expect(mealSchema.safeParse({ ...meal, consumed_on: "2026-02-30" }).success).toBe(false);
    expect(mealSchema.safeParse({ ...meal, meal: "Unknown" }).success).toBe(false);
  });
  it("totals only recorded values and identifies missing macros", () => {
    expect(nutritionTotals([{ calories: 250, protein: 12, carbs: null, fat: null }, { calories: 100, protein: null, carbs: 20, fat: 2 }])).toEqual({ calories: 350, protein: { grams: 12, missing: 1 }, carbs: { grams: 20, missing: 1 }, fat: { grams: 2, missing: 1 } });
  });
});