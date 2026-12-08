import { useMemo, useState } from "react";
import { Dumbbell, Plus, Trash2, Download, Trophy } from "lucide-react";
import { useStrengthLog } from "@/hooks/use-body-strength";
import { bestLifts, strengthSetSchema, strengthTrend } from "@/lib/body-strength";
import { useSubscription } from "@/hooks/use-subscription";
import { dayKey } from "@/lib/workout-history";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { exportRecords } from "./body-record-panel";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export function StrengthLogPanel() {
  const { sets, loading, error, signedIn, add, remove } = useStrengthLog();
  const { hasFeature } = useSubscription();
  const [form, setForm] = useState({ performed_on: dayKey(new Date()), exercise: "", weight_kg: "", reps: "" });
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failure, setFailure] = useState("");
  const [exercise, setExercise] = useState(""), [limit, setLimit] = useState(10);
  const best = useMemo(() => bestLifts(sets), [sets]);
  const selected = best.some(b => b.exercise === exercise) ? exercise : best[0]?.exercise ?? "";
  const trend = useMemo(() => strengthTrend(sets, selected), [sets, selected]);
  const perform = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true); setFailure(""); setMessage("");
    try { await action(); setMessage(success); } catch (e) { setFailure(e instanceof Error ? e.message : "Please try again."); } finally { setBusy(false); }
  };
  return <section className="space-y-5" aria-label="Strength log"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-semibold"><Dumbbell className="h-5 w-5 text-primary" />Strength log</h2>{hasFeature("strengthReport") && <Button size="sm" variant="outline" disabled={!sets.length || !!error} onClick={() => exportRecords(sets, "fitxfusion-strength-report.json")}><Download className="mr-2 h-4 w-4" />Export strength report</Button>}</div>
    <form className="space-y-4 border-y border-border py-5" onSubmit={e => { e.preventDefault(); const parsed = strengthSetSchema.safeParse(form); if (!parsed.success) { setFailure(parsed.error.issues[0]?.message ?? "Check your set"); return; } void perform(() => add(parsed.data), "Set saved to your account."); }}><div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><div className="col-span-2 space-y-2 sm:col-span-1"><Label htmlFor="set-exercise">Exercise name</Label><Input id="set-exercise" value={form.exercise} maxLength={80} onChange={e => setForm(v => ({ ...v, exercise: e.target.value }))} required /></div><div className="space-y-2"><Label htmlFor="set-date">Set date</Label><Input id="set-date" type="date" max={dayKey(new Date())} value={form.performed_on} onChange={e => setForm(v => ({ ...v, performed_on: e.target.value }))} required /></div><div className="space-y-2"><Label htmlFor="set-weight">Load (kg)</Label><Input id="set-weight" type="number" min={0} max={1000} step="0.1" inputMode="decimal" value={form.weight_kg} onChange={e => setForm(v => ({ ...v, weight_kg: e.target.value }))} required /></div><div className="space-y-2"><Label htmlFor="set-reps">Repetitions</Label><Input id="set-reps" type="number" min={1} max={500} step={1} inputMode="numeric" value={form.reps} onChange={e => setForm(v => ({ ...v, reps: e.target.value }))} required /></div></div><Button type="submit" disabled={busy || !signedIn}><Plus className="mr-2 h-4 w-4" />{busy ? "Saving…" : "Save set"}</Button>{failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}{message && <p role="status" className="text-sm text-primary">{message}</p>}</form>
    {loading ? <p role="status">Loading your sets…</p> : error ? <p role="alert" className="text-destructive">Unable to load sets. Reconnect and try again.</p> : !sets.length ? <p className="text-sm text-muted-foreground">No strength sets recorded yet.</p> : <><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{best.map(b => <Card key={b.exercise} className="card-lift"><CardContent className="pt-5"><p className="flex items-center gap-2 break-words font-medium"><Trophy className="h-4 w-4 shrink-0 text-primary" />{b.exercise}</p><p className="mt-2 text-xl font-semibold">{b.weight_kg} kg × {b.reps}</p><p className="mt-1 text-xs text-muted-foreground">Heaviest recorded set · {b.performed_on} · {b.sets} sets logged</p></CardContent></Card>)}</div>
      {hasFeature("strengthTrend") && <div className="space-y-4 border-y border-border py-5"><h3 className="font-semibold">Member strength trend</h3><Select value={selected} onValueChange={setExercise}><SelectTrigger aria-label="Strength trend exercise"><SelectValue /></SelectTrigger><SelectContent>{best.map(b => <SelectItem key={b.exercise} value={b.exercise}>{b.exercise}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">Estimated one-rep maximum using the Epley formula, from loaded sets of 1–12 reps. An estimate, not a tested maximum.</p>{trend.length ? <div className="h-52"><ResponsiveContainer width="100%" height="100%"><LineChart data={trend}><XAxis dataKey="date" minTickGap={45} /><YAxis width={40} domain={["auto", "auto"]} /><Tooltip contentStyle={{ background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))", borderColor: "hsl(var(--border))" }} /><Line dataKey="estimate" name="Estimated 1RM (kg)" stroke="hsl(var(--primary))" strokeWidth={2} isAnimationActive={false} /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-muted-foreground">No eligible loaded sets for this exercise.</p>}</div>}
      <ul className="divide-y divide-border">{sets.slice(0, limit).map(s => <li key={s.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-words font-medium">{s.exercise} · {s.weight_kg} kg × {s.reps}</p><p className="text-xs text-muted-foreground">{s.performed_on}</p></div><Button variant="ghost" size="icon" aria-label={`Delete ${s.exercise} set`} disabled={busy} onClick={() => { if (window.confirm("Delete this strength set?")) void perform(() => remove(s.id), "Set deleted."); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></li>)}</ul>{sets.length > limit && <Button variant="outline" onClick={() => setLimit(l => l + 20)}>Show more sets</Button>}</>}
  </section>;
}
