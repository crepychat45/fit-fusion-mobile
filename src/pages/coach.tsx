import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { MainLayout } from '@/components/layout/main-layout';
import { MobileNav } from '@/components/mobile-nav';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { compareTraining, type TrainingWindow } from '@/lib/training-comparison';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { askCoach, type CoachMessage } from '@/lib/ai-coach';
import { COACH_TASKS, coachQuestion, trainingBrief, type CoachTask } from '@/lib/coach-training';
import { useWorkoutHistory } from '@/hooks/use-workout-history';
import { useEnhancedAuth } from '@/hooks/use-enhanced-auth';

export default function CoachPage() {
  const [params] = useSearchParams();
  const task = params.get('task');
  const { sessions } = useWorkoutHistory();
  const { user } = useEnhancedAuth();
  const rawDays = Number(params.get('days'));
  const [days, setDays] = useState<TrainingWindow>([7,30,90].includes(rawDays) ? rawDays as TrainingWindow : 30);
  const brief = useMemo(() => trainingBrief(sessions, new Date(), days), [sessions, days]);
  const comparison = useMemo(() => compareTraining(sessions, days), [sessions, days]);
  useEffect(() => { if (task && task in COACH_TASKS) setInput(COACH_TASKS[task as CoachTask]); }, [task]);
  const [input, setInput] = useState(task && task in COACH_TASKS ? COACH_TASKS[task as CoachTask] : '');
  const [include, setInclude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const generation = useRef(0);
  useEffect(() => { generation.current += 1; lock.current = false; setMessages([]); setPartial(''); setBusy(false); setError(''); setInclude(false); }, [user?.id]);
  useEffect(() => () => { generation.current += 1; }, []);
  const send = async () => {
    if (lock.current || !input.trim()) return;
    lock.current = true; const current = generation.current;
    const question = coachQuestion(input, include ? brief : null, include ? { days, previous: comparison.previous, sessionChange: comparison.sessionChange, minuteChange: comparison.minuteChange } : null);
    const next: CoachMessage[] = [...messages, { role: 'user', content: question }];
    setMessages(next); setPartial(''); setError(''); setBusy(true);
    try {
      const reply = await askCoach(next, text => { if (generation.current === current) setPartial(text); });
      if (generation.current === current) { setMessages([...next, { role: 'assistant', content: reply }]); setPartial(''); setInput(''); }
    } catch (e) {
      if (generation.current === current) { setError(e instanceof Error ? e.message : 'The coach could not respond. Your question is preserved.'); setMessages(messages); }
    } finally { if (generation.current === current) { setBusy(false); lock.current = false; } }
  };
  return <MainLayout><div className="mx-auto max-w-3xl px-4 py-6 pb-28 space-y-4"><h1 className="text-2xl font-bold">AI Coach workspace</h1><p className="text-sm text-muted-foreground">Real streamed replies. No automatic requests. General fitness guidance, not diagnosis or a medical assessment.</p>
    <Card><CardHeader><CardTitle className="text-base">Your recorded training · last {days} days</CardTitle><CardDescription>This summary updates from your account's workout history. Pending uploads may not be visible on another device yet.</CardDescription></CardHeader><CardContent className="space-y-3"><Select value={String(days)} onValueChange={v => setDays(Number(v) as TrainingWindow)} disabled={busy}><SelectTrigger aria-label="Coach training period" className="w-36"><SelectValue /></SelectTrigger><SelectContent>{[7,30,90].map(d => <SelectItem key={d} value={String(d)}>{d} days</SelectItem>)}</SelectContent></Select><div className="grid grid-cols-3 gap-2 text-center" data-sensitive="true">{[[brief.sessions, 'Sessions'], [brief.minutes, 'Minutes'], [brief.differentWorkouts, 'Workouts']].map(([value,label]) => <div key={label} className="rounded-lg bg-muted p-2"><strong className="block text-xl">{value}</strong><span className="text-xs text-muted-foreground">{label}</span></div>)}</div>{brief.sessions === 0 && <p className="text-sm text-muted-foreground">No completed sessions recorded in this period.</p>}{brief.pendingUploads > 0 && <p className="text-sm">{brief.pendingUploads} session uploads pending.</p>}<p className="text-xs text-muted-foreground" data-sensitive="true">Previous {days} days: {comparison.previous.sessions} sessions · {comparison.previous.minutes} minutes. Today is partial; this is not a health or recovery assessment.</p><details className="text-xs"><summary className="cursor-pointer">Preview shared totals</summary><pre className="mt-2 whitespace-pre-wrap break-words" data-sensitive="true">{JSON.stringify({ current: brief, previous: comparison.previous, sessionChange: comparison.sessionChange, minuteChange: comparison.minuteChange }, null, 2)}</pre><p>These totals are sent only when Include is on and you press Ask AI Coach.</p></details><div className="flex items-center justify-between gap-3"><Label htmlFor="coach-summary">Include this summary with my next question</Label><Switch id="coach-summary" checked={include} onCheckedChange={setInclude} disabled={busy} /></div><p className="text-xs text-muted-foreground">Off by default. Only current/previous period totals are shared, not names, notes, photos or sensor readings. Earlier messages remain in this conversation until cleared.</p></CardContent></Card>
    <div className="flex flex-wrap gap-2">{Object.entries(COACH_TASKS).map(([key, text]) => <Button key={key} variant="outline" size="sm" disabled={busy} onClick={() => setInput(text)}>{({ review: 'Training review', plan: 'Weekly plan', technique: 'Technique help', nutrition: 'Meal guidance', compare: 'Compare periods', return: 'Return after a break', equipment: 'Equipment alternatives' })[key]}</Button>)}</div>
    <div className="space-y-3">{messages.map((m,i) => <Card key={i}><CardContent className="p-4"><p className="text-xs font-semibold mb-2">{m.role === 'user' ? 'You' : 'AI Coach'}</p><div className="prose prose-sm dark:prose-invert max-w-none break-words whitespace-pre-wrap"><ReactMarkdown>{m.content}</ReactMarkdown></div></CardContent></Card>)}{busy && <Card><CardContent className="p-4"><p role="status" className="text-sm text-muted-foreground mb-2">Coach is responding…</p><div className="whitespace-pre-wrap break-words">{partial}</div></CardContent></Card>}</div>
    <Card><CardContent className="p-4 space-y-3"><Label htmlFor="coach-question">Your question</Label><Textarea id="coach-question" maxLength={4000} value={input} disabled={busy} onChange={e => setInput(e.target.value)} placeholder="Ask about training, exercise technique or meal planning" /><div className="flex flex-wrap gap-2"><Button disabled={busy || !input.trim()} onClick={send}>{busy ? 'Responding…' : 'Ask AI Coach'}</Button><Button variant="outline" disabled={busy} onClick={() => { setMessages([]); setPartial(''); setError(''); }}>Clear conversation</Button><Button variant="ghost" asChild><Link to="/settings?tab=display">Voice coach settings</Link></Button></div>{error && <p role="alert" className="text-sm text-destructive">{error} Your question is preserved; press Ask AI Coach to retry.</p>}<div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy || !messages.some(m => m.role === 'assistant')} onClick={() => setInput('Turn your last answer into three practical steps. Ask for missing details and do not assume health data.')}>Make it actionable</Button><Button size="sm" variant="outline" disabled={busy || !messages.some(m => m.role === 'assistant')} onClick={() => setInput('Explain the limits of your last answer and which information is still unknown.')}>Explain limitations</Button></div><p className="text-xs text-muted-foreground">Conversation stays on this screen only and is not saved as a chat. AI usage is charged when you send.</p></CardContent></Card>
    <div className="flex gap-3 text-sm"><Link to="/progress" className="underline">Progress</Link><Link to="/schedule" className="underline">Workout calendar</Link><Link to="/chat" className="underline">Community chat</Link></div>
  </div><MobileNav /></MainLayout>;
}
