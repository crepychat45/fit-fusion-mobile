import { supabase } from "@/integrations/supabase/client";
import { dayKey } from "@/lib/workout-history";
import { escapeHtml, exportCsv, removeIdentifiers, type ExportRows } from "@/lib/account-export";
export type ExportFileType = "json" | "csv" | "pdf" | "html";
export type DataCategory = "workouts" | "progress" | "nutrition" | "sleep" | "activity" | "heart-rate" | "all";
interface ExportConfig { fileType: ExportFileType; categories: DataCategory[]; timeRange: { start: Date; end: Date }; includeMedia: boolean; anonymized: boolean }

/** Exports only account-owned recorded rows. No demo records, fabricated file URLs or binary media claims. */
export async function exportUserData(config: Partial<ExportConfig> = {}): Promise<string> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (authError || !userId) throw new Error("Sign in to export your records.");
  const categories = config.categories ?? ["all"];
  if (!categories.length) throw new Error("Select at least one category.");
  if (config.includeMedia) throw new Error("Photo and video export is not available. Export recorded data instead.");
  if (categories.some(c => ["sleep", "heart-rate"].includes(c))) throw new Error("Recorded sleep and heart-rate export is not available here.");
  const start = config.timeRange?.start ?? new Date(0), end = config.timeRange?.end ?? new Date();
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) throw new Error("Choose a valid date range.");
  const nextDay = new Date(end); nextDay.setHours(0, 0, 0, 0); nextDay.setDate(nextDay.getDate() + 1);
  const firstDay = new Date(start); firstDay.setHours(0, 0, 0, 0);
  const wanted = (name: DataCategory) => categories.includes("all") || categories.includes(name);
  const selected: { table: "workout_sessions" | "body_records" | "strength_logs" | "nutrition_logs"; date: string; timestamp?: boolean }[] = [];
  if (wanted("workouts") || wanted("activity")) selected.push({ table: "workout_sessions", date: "completed_at", timestamp: true });
  if (wanted("progress")) selected.push({ table: "body_records", date: "recorded_on" }, { table: "strength_logs", date: "performed_on" });
  if (wanted("nutrition")) selected.push({ table: "nutrition_logs", date: "consumed_on" });
  const entries = await Promise.all(selected.map(async ({ table, date, timestamp }) => {
    const rows: Record<string, unknown>[] = [];
    for (let offset = 0; ; offset += 500) {
      let query = supabase.from(table).select("*").eq("user_id", userId).gte(date, timestamp ? firstDay.toISOString() : dayKey(start));
      query = timestamp ? query.lt(date, nextDay.toISOString()) : query.lte(date, dayKey(end));
      const { data, error } = await query.order(date).order("id").range(offset, offset + 499);
      if (error) throw new Error("Could not load your records. Reconnect and retry the export.");
      rows.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    return [table, rows] as const;
  }));
  const raw = Object.fromEntries(entries);
  const data = (config.anonymized ? removeIdentifiers(raw) : raw) as ExportRows;
  const payload = { exported_at: new Date().toISOString(), from: dayKey(start), to: dayKey(end), data };
  const format = config.fileType ?? "json";
  let blob: Blob;
  if (format === "csv") blob = new Blob([exportCsv(data)], { type: "text/csv;charset=utf-8" });
  else if (format === "html") blob = new Blob([`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>FitXFusion account records</title></head><body><h1>FitXFusion account records</h1><pre>${escapeHtml(JSON.stringify(payload, null, 2))}</pre></body></html>`], { type: "text/html" });
  else if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF(); doc.setFontSize(10);
    const lines: string[] = doc.splitTextToSize(JSON.stringify(payload, null, 2), 180);
    for (let offset = 0; offset < lines.length; offset += 50) { if (offset) doc.addPage(); doc.text(lines.slice(offset, offset + 50), 15, 15); }
    blob = doc.output("blob");
  } else blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  return URL.createObjectURL(blob);
}
/** File size can only be known after reading the actual records. */
export const getEstimatedFileSize = (_categories: DataCategory[]) => "Calculated from your recorded data";
export function downloadFile(url: string, fileName: string): void {
  if (!url.startsWith("blob:")) throw new Error("No prepared export is available. Generate a new export.");
  const link = document.createElement("a"); link.href = url; link.download = fileName; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
