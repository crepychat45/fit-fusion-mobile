export type ExportRows = Record<string, Record<string, unknown>[]>;
export function csvCell(value: unknown): string {
  let text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function exportCsv(data: ExportRows): string {
  const fields = [...new Set(Object.values(data).flatMap(rows => rows.flatMap(row => Object.keys(row))))];
  return [ ["category", ...fields].map(csvCell).join(","), ...Object.entries(data).flatMap(([category, rows]) => rows.map(row => [category, ...fields.map(field => row[field])].map(csvCell).join(","))) ].join("\r\n");
}
export function escapeHtml(value: string) { return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char)); }
export function removeIdentifiers(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(removeIdentifiers);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([key]) => !["id", "user_id", "email", "client_session_id", "legacy_key"].includes(key)).map(([key, child]) => [key, removeIdentifiers(child)]));
  return value;
}
