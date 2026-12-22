import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Video, SkipBack, SkipForward } from "lucide-react";
import { workoutVideos } from "@/data/workout-videos";
import { WorkoutVideo } from "@/components/workout-video";

export function WorkoutVideoLab() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [index, setIndex] = useState(0);
  const [mirror, setMirror] = useState(false);
  const [work, setWork] = useState(40);
  const [rest, setRest] = useState(20);
  const [timer, setTimer] = useState({ running: false, phase: 'work' as 'work' | 'rest', remaining: 40, rounds: 0 });
  const filtered = useMemo(() => workoutVideos.filter(v => (category === 'all' || v.category === category) && v.title.toLowerCase().includes(query.trim().toLowerCase())), [query, category]);
  const current = filtered[index % (filtered.length || 1)];
  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setTimer(prev => {
      if (prev.remaining > 1) return { ...prev, remaining: prev.remaining - 1 };
      const phase = prev.phase === 'work' ? 'rest' : 'work';
      return { ...prev, phase, remaining: phase === 'work' ? work : rest, rounds: prev.rounds + (phase === 'work' ? 1 : 0) };
    }), 1000);
    return () => window.clearInterval(id);
  }, [timer.running, work, rest]);
  return <Card role="region" aria-label="Video Training Lab"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Video className="h-4 w-4 text-primary" />Video Training Lab</CardTitle><CardDescription>Exercise demos, mirror view and a separate interval timer. No simulated workout videos.</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="flex flex-wrap gap-2"><Input aria-label="Search exercise videos" placeholder="Search exercise videos" className="flex-1 min-w-40" value={query} onChange={e => { setQuery(e.target.value); setIndex(0); }} /><Select value={category} onValueChange={v => { setCategory(v); setIndex(0); }}><SelectTrigger className="w-36" aria-label="Video category"><SelectValue /></SelectTrigger><SelectContent>{['all', 'Strength', 'Cardio', 'Mobility'].map(v => <SelectItem key={v} value={v}>{v === 'all' ? 'All categories' : v}</SelectItem>)}</SelectContent></Select></div>
    {current ? <><h3 className="font-semibold">{current.title}</h3><div><WorkoutVideo key={current.id} mirror={mirror} title={current.title} videoUrl={current.videoUrl} thumbnailUrl={current.thumbnailUrl} duration="" inline /></div><div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" aria-label="Previous video" onClick={() => setIndex(i => (i - 1 + filtered.length) % filtered.length)}><SkipBack className="h-4 w-4" /></Button><span className="text-sm">{index % filtered.length + 1} of {filtered.length} demos</span><Button variant="outline" size="sm" aria-label="Next video" onClick={() => setIndex(i => (i + 1) % filtered.length)}><SkipForward className="h-4 w-4" /></Button><Label htmlFor="mirror-demo" className="ml-auto">Mirror view</Label><Switch id="mirror-demo" checked={mirror} onCheckedChange={setMirror} /></div></> : <p role="status">No matching exercise demos. Try another search.</p>}
    <div className="rounded-xl border p-3 space-y-3"><h3 className="font-semibold text-sm">Interval trainer</h3><p className="text-sm text-muted-foreground">Timing practice only; this does not record a completed workout.</p><div className="flex flex-wrap gap-3">{[['Work seconds', work, setWork], ['Rest seconds', rest, setRest]].map(([label, value, setter]) => <div key={String(label)}><Label htmlFor={String(label)}>{String(label)}</Label><Input id={String(label)} type="number" min={5} max={300} className="w-28" disabled={timer.running} value={Number(value)} onChange={e => (setter as React.Dispatch<React.SetStateAction<number>>)(Math.min(300, Math.max(5, Number(e.target.value) || 5)))} /></div>)}</div><p className="font-semibold" role="status">{timer.phase === 'work' ? 'Work' : 'Rest'} · {timer.remaining}s · {timer.rounds} rounds</p><div className="flex gap-2"><Button size="sm" onClick={() => setTimer(t => ({ ...t, running: !t.running }))}>{timer.running ? 'Pause intervals' : 'Start intervals'}</Button><Button size="sm" variant="outline" onClick={() => setTimer({ running: false, phase: 'work', remaining: work, rounds: 0 })}>Reset intervals</Button></div></div>
  </CardContent></Card>;
}
