import { z } from "zod";
import { dayKey } from "./workout-history";
import { readJson } from "./safe-storage";

const pastDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(value => dayKey(new Date(`${value}T12:00:00`)) === value, "Choose a valid date")
  .refine(value => value <= dayKey(new Date()), "Date cannot be in the future");
const optional = (min: number, max: number) =>
  z.preprocess(value => value === "" || value == null ? null : Number(value), z.number().finite().min(min).max(max).nullable());
const required = (min: number, max: number) =>
  z.preprocess(value => value === "" || value == null ? NaN : Number(value), z.number().finite().min(min).max(max));

export const BODY_FIELDS = [
  { key: "weight_kg", label: "Weight", unit: "kg" },
  { key: "waist_cm", label: "Waist", unit: "cm" },
  { key: "chest_cm", label: "Chest", unit: "cm" },
  { key: "arms_cm", label: "Arms", unit: "cm" },
  { key: "thighs_cm", label: "Thighs", unit: "cm" },
] as const;
export type BodyField = typeof BODY_FIELDS[number]["key"];

export const bodyRecordSchema = z.object({
  recorded_on: pastDate,
  weight_kg: optional(20, 400),
  waist_cm: optional(10, 300), chest_cm: optional(10, 300), arms_cm: optional(10, 300), thighs_cm: optional(10, 300),
}).refine(record => BODY_FIELDS.some(field => record[field.key] != null), "Enter at least one value");
export type BodyRecordInput = z.infer<typeof bodyRecordSchema>;

export const strengthSetSchema = z.object({
  performed_on: pastDate,
  exercise: z.string().trim().min(1, "Name the exercise").max(80),
  weight_kg: required(0, 1000),
  reps: z.preprocess(value => value === "" || value == null ? NaN : Number(value), z.number().int().min(1).max(500)),
});
export type StrengthSetInput = z.infer<typeof strengthSetSchema>;

/** Epley estimate. Returned only for 1–12 reps with a load; outside that range the formula is unreliable. */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (!(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface StrengthRow { exercise: string; weight_kg: number; reps: number; performed_on: string }
export interface BestLift extends StrengthRow { estimate: number | null; sets: number }
/** Heaviest recorded set per exercise (case-insensitive); ties go to more reps, then the earlier date. */
export function bestLifts(rows: StrengthRow[]): BestLift[] {
  const best = new Map<string, BestLift>();
  for (const row of rows) {
    const key = row.exercise.trim().toLowerCase();
    const weight = Number(row.weight_kg);
    const current = best.get(key);
    const candidate: BestLift = { ...row, exercise: row.exercise.trim(), weight_kg: weight, estimate: estimateOneRepMax(weight, row.reps), sets: (current?.sets ?? 0) + 1 };
    if (!current) { best.set(key, candidate); continue; }
    const better = weight > current.weight_kg || weight === current.weight_kg && (row.reps > current.reps || row.reps === current.reps && row.performed_on < current.performed_on);
    best.set(key, better ? candidate : { ...current, sets: candidate.sets });
  }
  return [...best.values()].sort((a, b) => b.weight_kg - a.weight_kg || a.exercise.localeCompare(b.exercise));
}

/** Best estimated one-rep max per day for one exercise, oldest first. */
export function strengthTrend(rows: StrengthRow[], exercise: string) {
  const key = exercise.trim().toLowerCase();
  const days = new Map<string, number>();
  for (const row of rows) {
    if (row.exercise.trim().toLowerCase() !== key) continue;
    const estimate = estimateOneRepMax(Number(row.weight_kg), row.reps);
    if (estimate != null) days.set(row.performed_on, Math.max(days.get(row.performed_on) ?? 0, estimate));
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, estimate]) => ({ date, estimate }));
}

export interface BodyRow { recorded_on: string; created_at?: string; weight_kg: number | null; waist_cm: number | null; chest_cm: number | null; arms_cm: number | null; thighs_cm: number | null }
/** Latest value of a field and the change from the earliest recorded value. Null when nothing is recorded. */
export function fieldChange(rows: BodyRow[], field: BodyField) {
  const values = rows.filter(row => row[field] != null)
    .sort((a, b) => a.recorded_on.localeCompare(b.recorded_on) || (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  if (!values.length) return null;
  const first = values[0], latest = values[values.length - 1];
  return {
    latest: Number(latest[field]), date: latest.recorded_on, entries: values.length,
    change: values.length > 1 ? Math.round((Number(latest[field]) - Number(first[field])) * 10) / 10 : null,
    since: first.recorded_on,
  };
}

/** Body entries saved only on this device by the old tracker. Imported only when the user asks. */
export function legacyBodyRecords() {
  const list = (key: string) => { const raw = readJson<unknown>(key, []); return Array.isArray(raw) ? raw as Record<string, unknown>[] : []; };
  const out: (BodyRecordInput & { legacy_key: string })[] = [];
  for (const entry of list("weight-log")) {
    const parsed = bodyRecordSchema.safeParse({ recorded_on: entry?.date, weight_kg: entry?.weight });
    if (parsed.success) out.push({ ...parsed.data, legacy_key: `weight-log:${parsed.data.recorded_on}:${parsed.data.weight_kg}` });
  }
  for (const entry of list("measurements-log")) {
    const parsed = bodyRecordSchema.safeParse({ recorded_on: entry?.date, waist_cm: entry?.waist, chest_cm: entry?.chest, arms_cm: entry?.arms, thighs_cm: entry?.thighs });
    if (parsed.success) out.push({ ...parsed.data, legacy_key: `measurements-log:${parsed.data.recorded_on}:${parsed.data.waist_cm}-${parsed.data.chest_cm}-${parsed.data.arms_cm}-${parsed.data.thighs_cm}` });
  }
  return out;
}
