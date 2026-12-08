import { useMemo, useState } from "react";
import { Scale, Plus, Trash2, Download, Upload } from "lucide-react";
import { useBodyRecords } from "@/hooks/use-body-strength";
import { BODY_FIELDS, bodyRecordSchema, fieldChange, legacyBodyRecords, type BodyField } from "@/lib/body-strength";
import { dayKey } from "@/lib/workout-history";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Reveal } from "@/components/ui/reveal";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export function exportRecords(records: unknown[], name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function BodyRecordPanel() {
  const { records, loading, error, signedIn, add, remove, importLegacy } = useBodyRecords();
  const [date, setDate] = useState(dayKey(new Date()));
  const empty = { weight_kg: "", waist_cm: "", chest_cm: "", arms_cm: "", thighs_cm: "" };
  const [values, setValues] = useState(empty);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failure, setFailure] = useState("");
  const [field, setField] = useState<BodyField>("weight_kg"), [limit, setLimit] = useState(10);
  const [legacy, setLegacy] = useState(() => legacyBodyRecords().length);
  const summary = useMemo(() => BODY_FIELDS.map(f => ({ ...f, value: fieldChange(records, f.key) })), [records]);
  const chart = useMemo(() => [...records].reverse().filter(r => r[field] != null).map(r => ({ date: r.recorded_on, value: Number(r[field]) })), [records, field]);
  const perform = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true); setFailure(""); setMessage("");
    try { await action(); setMessage(success); } catch (err) { setFailure(err instanceof Error ? err.message : "Please try again."); } finally { setBusy(false); }
  };
  return <section className="space-y-5" aria-label="Body records">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-semibold"><Scale className="h-5 w-5 text-primary" />Body records</h2><Button size="sm" variant="outline" disabled={!records.length || !!error} onClick={() => exportRecords(records, "fitxfusion-body-records.json")}><Download className="mr-2 h-4 w-4" />Export</Button></div>
    {loading ? <p role="status">Loading your records…</p> : error ? <p role="alert" className="text-destructive">Unable to load body records. Reconnect and try again.</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{summary.map((f, i) => <Reveal key={f.key} delay={i * 35}><Card className="card-lift card-sheen h-full"><CardContent className="pt-5"><p className="text-sm text-muted-foreground">{f.label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{f.value ? `${f.value.latest} ${f.unit}` : "—"}</p><p className="mt-2 text-xs text-muted-foreground">{f.value?.change != null ? `${f.value.change > 0 ? "+" : ""}${f.value.change} ${f.unit} since ${f.value.since}` : f.value ? f.value.date : "Not recorded"}</p></CardContent></Card></Reveal>)}</div>}
    <form className="space-y-4 border-y border-border py-5" onSubmit={e => {
      e.preventDefault(); const parsed = bodyRecordSchema.safeParse({ recorded_on: date, ...values });
      if (!parsed.success) { setFailure(parsed.error.issues[0]?.message ?? "Check your entries"); return; }
      void perform(async () => { await add(parsed.data); setValues(empty); }, "Body record saved to your account.");
    }}><div className="grid gap-4 sm:grid-cols-3"><div className="space-y-2"><Label htmlFor="body-date">Record date</Label><Input id="body-date" type="date" max={dayKey(new Date())} value={date} onChange={e => setDate(e.target.value)} required /></div>{BODY_FIELDS.map(f => <div key={f.key} className="space-y-2"><Label htmlFor={`body-${f.key}`}>{f.label} ({f.unit})</Label><Input id={`body-${f.key}`} type="number" inputMode="decimal" step="0.1" min={f.key === "weight_kg" ? 20 : 10} max={f.key === "weight_kg" ? 400 : 300} value={values[f.key]} onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))} /></div>)}</div><Button type="submit" disabled={busy || !signedIn}><Plus className="mr-2 h-4 w-4" />{busy ? "Saving…" : "Save body record"}</Button>{failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}{message && <p role="status" className="text-sm text-primary">{message}</p>}</form>
    {legacy > 0 && <div className="flex flex-wrap items-center gap-3 border border-border p-4"><p className="flex-1 text-sm text-muted-foreground">{legacy} old device records are available. Import only if they belong to you.</p><Button variant="outline" disabled={busy || !signedIn} onClick={() => void perform(async () => { await importLegacy(); setLegacy(0); }, "Device records imported. Original device records were kept.")}><Upload className="mr-2 h-4 w-4" />Import my device records</Button></div>}
    <div className="flex flex-wrap gap-2">{BODY_FIELDS.map(f => <Button key={f.key} size="sm" variant={field === f.key ? "default" : "outline"} aria-pressed={field === f.key} onClick={() => setField(f.key)}>{f.label}</Button>)}</div>
    {!!chart.length && !error && <div className="h-56 min-w-0" aria-label="Body history chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart}><XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={45} /><YAxis domain={["auto", "auto"]} width={40} /><Tooltip contentStyle={{ background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))", borderColor: "hsl(var(--border))" }} /><Line dataKey="value" name={BODY_FIELDS.find(f => f.key === field)?.label} stroke="hsl(var(--primary))" strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>}
    {!loading && !error && !records.length && <p className="py-3 text-sm text-muted-foreground">No body records yet.</p>}
    <ul className="divide-y divide-border">{!error && records.slice(0, limit).map(r => <li key={r.id} className="flex items-center gap-3 py-4"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{r.recorded_on}</p><p className="mt-1 text-sm text-muted-foreground">{BODY_FIELDS.filter(f => r[f.key] != null).map(f => `${f.label}: ${r[f.key]} ${f.unit}`).join(" · ")}</p></div><Button variant="ghost" size="icon" aria-label={`Delete body record ${r.recorded_on}`} disabled={busy} onClick={() => { if (window.confirm("Delete this body record?")) void perform(() => remove(r.id), "Record deleted."); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></li>)}</ul>{records.length > limit && <Button variant="outline" onClick={() => setLimit(l => l + 20)}>Show more records</Button>}
  </section>;
}
