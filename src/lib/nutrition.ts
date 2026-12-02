import { z } from "zod";
import { dayKey } from "./workout-history";
const macro = z.preprocess(value => value === "" || value == null ? null : Number(value), z.number().finite().min(0).max(2000).nullable());
export const mealSchema = z.object({
  consumed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => dayKey(new Date(`${value}T12:00:00`)) === value, "Choose a valid date"),
  meal: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]),
  food: z.string().trim().min(1).max(200),
  calories: z.preprocess(value => value === "" ? NaN : Number(value), z.number().finite().min(0).max(20000)),
  protein: macro, carbs: macro, fat: macro,
});
export type MealInput = z.infer<typeof mealSchema>;
export function nutritionTotals(logs: { calories: number; protein: number | null; carbs: number | null; fat: number | null }[]) {
  return {
    calories: logs.reduce((sum, log) => sum + Number(log.calories), 0),
    ...Object.fromEntries((["protein", "carbs", "fat"] as const).map(key => [key, {
      grams: logs.reduce((sum, log) => sum + Number(log[key] ?? 0), 0),
      missing: logs.filter(log => log[key] == null).length,
    }])),
  } as { calories: number } & Record<"protein" | "carbs" | "fat", { grams: number; missing: number }>;
}