import { getAllWorkouts } from "@/data/workouts";
import { TiltCard } from "@/components/ui/tilt-card";
import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, Search, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useWorkoutHistory } from "@/hooks/use-workout-history";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment } from "@/lib/paddle";
import type { MemberTool } from "@/lib/premium-access";

type Sort = "newest" | "oldest" | "longest";
type Duration = "all" | "short" | "long";
interface MemberReview {
  days: number;
  ranges: number[];
  tools: MemberTool[];
  summary: { sessions: number; minutes: number; activeDays: number; averageMinutes: number; longestMinutes: number };
  mix: { title: string; count: number; seconds: number }[];
  previous: { count: number; minutes: number } | null;
  weekdays: { day: number; sessions: number; seconds: number }[] | null;
  thisWeek: number | null;
  timeline: { id: string; title: string; minutes: number; date: string }[] | null;
  repeats: { workoutId: string; title: string; latestMinutes: number; previousMinutes: number; changeMinutes: number; latestExercises: number; previousExercises: number }[] | null;
  coverage: { id: string; sessions: number }[] | null;
  matching: { id: string; workoutTitle: string; completedAt: string; startedAt: string; durationSec: number; completedExercises: number; totalExercises: number; notes: string | null }[];
}

/** The membership check and every paid analysis run on the server; this screen only shows what it returns. */
async function callMemberTools<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("member-tools", {
    body: { ...body, tzOffsetMinutes: new Date().getTimezoneOffset(), environment: getPaddleEnvironment() },
  });
  if (error || !data || data.error) throw new Error("Member tools could not be loaded.");
  return data as T;
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MemberTools({ userId }: { userId: string }) {
  const { toast } = useToast();
  const { sessions } = useWorkoutHistory();
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState(4);
  const [duration, setDuration] = useState<Duration>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = { days, search: query, duration, sort };
  // A newly synced workout changes the count, which refreshes the review.
  const synced = sessions.filter(s => s.userId === userId && s.syncState !== "pending").length;
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["member-tools", userId, days, query, duration, sort, synced],
    queryFn: () => callMemberTools<MemberReview>(filters),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  });
  const exerciseNames = useMemo(() => new Map(getAllWorkouts().flatMap(w => w.exercises.map(e => [e.id, e.name] as const))), []);

  const download = async (format: "csv" | "json") => {
    setExporting(true);
    try {
      const file = await callMemberTools<{ content: string; days: number }>({ ...filters, export: format });
      const url = URL.createObjectURL(new Blob([file.content], { type: format === "csv" ? "text/csv;charset=utf-8" : "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `fitxfusion-training-${file.days}d.${format}`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast({ title: "Export failed", description: "The report could not be created. Try again.", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  if (isPending) return <p role="status" className="py-6 text-muted-foreground">Loading member tools…</p>;
  if (isError || !data) return <div role="alert" className="space-y-3 py-6"><p className="text-sm">Member tools could not be loaded. Your membership is checked on the server each time, so a connection is needed.</p><Button variant="outline" size="sm" onClick={() => void refetch()}>Try again</Button></div>;

  const has = (tool: MemberTool) => data.tools.includes(tool);
  const { summary, matching } = data;
  return <section className="space-y-6 py-4" aria-busy={isFetching}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Member training studio</h2><p className="text-sm text-muted-foreground">Your recorded workouts saved to your account</p></div>
      <div className="flex gap-2">
        {has("csvReport") && <Button variant="outline" size="sm" onClick={() => void download("csv")} disabled={!matching.length || exporting}><Download className="mr-2 h-4 w-4" />CSV</Button>}
        {has("jsonReport") && <Button variant="outline" size="sm" onClick={() => void download("json")} disabled={!matching.length || exporting}><Download className="mr-2 h-4 w-4" />JSON</Button>}
      </div>
    </div>
    <Tabs value={String(data.days)} onValueChange={v => setDays(Number(v))}><TabsList className="flex h-auto flex-wrap justify-start">{data.ranges.map(n => <TabsTrigger key={n} value={String(n)}>{n} days</TabsTrigger>)}</TabsList></Tabs>
    <dl className="grid grid-cols-2 gap-4 border-y border-border py-5 sm:grid-cols-5">
      {([["Sessions", summary.sessions], ["Training minutes", summary.minutes], ["Active days", summary.activeDays], ["Average minutes", summary.averageMinutes], ["Longest minutes", summary.longestMinutes]] as const).map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-semibold">{value}</dd></div>)}
    </dl>
    {data.previous && <div><h3 className="font-semibold">Previous {data.days} days</h3><p className="text-sm text-muted-foreground">{data.previous.count} sessions · {data.previous.minutes} minutes</p><p className="mt-1 text-sm">Change: {signed(summary.sessions - data.previous.count)} sessions · {signed(summary.minutes - data.previous.minutes)} minutes</p></div>}
    {data.weekdays && <div><h3 className="mb-3 font-semibold">Training by day of week</h3><dl className="grid grid-cols-4 gap-3 sm:grid-cols-7">{data.weekdays.map(entry => <div key={entry.day} className="border-b-2 border-primary/30 py-3"><dt className="text-xs text-muted-foreground">{WEEKDAYS[entry.day]}</dt><dd className="mt-1 font-semibold">{entry.sessions}<span className="block text-xs font-normal text-muted-foreground">{Math.round(entry.seconds / 60)} min</span></dd></div>)}</dl></div>}
    {data.thisWeek !== null && <div className="flex flex-wrap items-end gap-4"><div><Label htmlFor="member-weekly-goal">This week’s session target</Label><Input id="member-weekly-goal" className="mt-2 w-24" type="number" min={1} max={14} value={goal} onChange={e => setGoal(Math.min(14, Math.max(1, Number(e.target.value) || 1)))} /></div><p className="pb-2 text-sm">{data.thisWeek} completed · {Math.max(0, goal - data.thisWeek)} remaining</p></div>}
    <div><h3 className="mb-3 font-semibold">Workout variety</h3>{data.mix.length ? <ul className="divide-y divide-border">{data.mix.map(m => <li key={m.title} className="flex justify-between gap-3 py-3 text-sm"><span className="min-w-0 break-words">{m.title}</span><span className="shrink-0 text-muted-foreground">{m.count} sessions · {Math.round(m.seconds / 60)} min</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No completed workouts in this period.</p>}</div>
    {data.timeline && <div><h3 className="mb-3 flex items-center gap-2 font-semibold"><Trophy className="h-4 w-4 text-primary" />Duration personal bests in this period</h3>{data.timeline.length ? <ul className="space-y-2">{data.timeline.map(r => <li key={r.id} className="text-sm">{new Date(r.date).toLocaleDateString()} · {r.minutes} minutes · {r.title}</li>)}</ul> : <p className="text-sm text-muted-foreground">No new duration records in this period.</p>}</div>}
    {data.repeats && <div className="space-y-3"><h3 className="font-semibold">Repeat-workout comparison</h3><p className="text-xs text-muted-foreground">The two latest recorded completions in your filtered period. A longer or shorter session does not by itself mean improved fitness.</p>{data.repeats.length ? <div className="grid gap-3 sm:grid-cols-2">{data.repeats.map((r, i) => <TiltCard key={r.workoutId} index={i} className="border border-border/50 bg-card/70 p-4"><h4 className="break-words font-medium">{r.title}</h4><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">Previous</dt><dd>{r.previousMinutes} min · {r.previousExercises} exercises</dd></div><div><dt className="text-xs text-muted-foreground">Latest</dt><dd>{r.latestMinutes} min · {r.latestExercises} exercises</dd></div></dl><p className="mt-3 text-xs text-muted-foreground">Change: {signed(r.changeMinutes)} min</p></TiltCard>)}</div> : <p className="text-sm text-muted-foreground">Complete the same workout twice in this period to compare sessions.</p>}</div>}
    {data.coverage && <div className="space-y-3"><h3 className="font-semibold">Recorded exercise coverage</h3><p className="text-xs text-muted-foreground">Exercises marked completed in the matching sessions; each exercise counts once per session.</p>{data.coverage.length ? <ul className="divide-y divide-border">{data.coverage.map(e => <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 break-words">{exerciseNames.get(e.id) ?? e.id}</span><span className="shrink-0 text-muted-foreground">{e.sessions} sessions</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No completed exercises recorded in this period.</p>}</div>}
    <div className="space-y-3"><Label htmlFor="member-history">Search member history</Label><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="member-history" className="pl-9" placeholder="Workout or notes" maxLength={80} value={search} onChange={e => setSearch(e.target.value)} /></div>
      {has("historyFilters") && <div className="grid gap-3 sm:grid-cols-2"><Select value={duration} onValueChange={v => { if (v === "all" || v === "short" || v === "long") setDuration(v); }}><SelectTrigger aria-label="Session duration"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All durations</SelectItem><SelectItem value="short">Under 30 minutes</SelectItem><SelectItem value="long">30 minutes or more</SelectItem></SelectContent></Select><Select value={sort} onValueChange={v => { if (v === "newest" || v === "oldest" || v === "longest") setSort(v); }}><SelectTrigger aria-label="History order"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem><SelectItem value="longest">Longest first</SelectItem></SelectContent></Select></div>}
      <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{matching.length} matching sessions</p>{(search || duration !== "all" || sort !== "newest") && <Button size="sm" variant="ghost" onClick={() => { setSearch(""); setDuration("all"); setSort("newest"); }}>Clear filters</Button>}</div>
      <ul className="max-h-96 divide-y divide-border overflow-auto">{matching.map(s => <li key={s.id} className="py-3 text-sm"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><span className="break-words font-medium">{s.workoutTitle}</span><p className="text-xs text-muted-foreground">{new Date(s.completedAt).toLocaleString()} · {Math.round(s.durationSec / 60)} min</p></div><Button variant="ghost" size="sm" aria-expanded={expanded === s.id} onClick={() => setExpanded(expanded === s.id ? null : s.id)}>{expanded === s.id ? "Hide" : "Details"}</Button></div>{expanded === s.id && <div className="mt-3 space-y-2 border-l-2 border-primary/30 pl-3"><p>{s.completedExercises} of {s.totalExercises} exercises completed</p><p className="text-xs text-muted-foreground">Started {new Date(s.startedAt).toLocaleString()}</p>{s.notes && <p className="break-words">{s.notes}</p>}</div>}</li>)}</ul>{!matching.length && <p className="text-sm text-muted-foreground">No matching completed sessions.</p>}</div>
  </section>;
}
