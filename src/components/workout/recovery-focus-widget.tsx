import { useMemo } from "react";
import { Activity, Clock, ArrowUpRight, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkoutHistory } from "@/hooks/use-workout-history";

/** Recorded training context only: workout history cannot prove muscle recovery, sleep or readiness. */
export function RecoveryFocusWidget({ onStart }: { onStart?: () => void }) {
  const { sessions, stats } = useWorkoutHistory();
  const last = useMemo(() => sessions.filter(s => s.status === "completed").sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))[0], [sessions]);
  return <section className="glass-section py-4" aria-label="Training context">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /><h2 className="font-semibold">Your training rhythm</h2></div>
      <Button size="sm" variant="outline" onClick={onStart}><Clock className="h-4 w-4" />Short workouts<ArrowUpRight className="h-4 w-4" /></Button>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-4">
      <div><p className="text-xs text-muted-foreground">Sessions in the last 7 days</p><p className="mt-1 text-xl font-semibold tabular-nums">{stats.thisWeek}</p></div>
      <div><p className="text-xs text-muted-foreground">Current streak</p><p className="mt-1 text-xl font-semibold tabular-nums">{stats.currentStreak} days</p></div>
    </div>
    <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground"><History className="mt-0.5 h-4 w-4 shrink-0" /><span>{last ? `Last finished: ${last.workoutTitle} · ${new Date(last.completedAt).toLocaleDateString()}` : "No completed sessions recorded yet."}</span></p>
    <p className="mt-2 text-xs text-muted-foreground">Recovery and sleep are not measured here. Choose training based on how you feel and your recorded activity.</p>
  </section>;
}
