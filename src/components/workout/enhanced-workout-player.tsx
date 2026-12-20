import React, { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { VideoPlayer } from "./video-player";
import { Play, Pause, SkipForward, SkipBack, CheckCircle, Clock, Flame, Trophy, X, Volume2, VolumeX, Timer, Plus } from "lucide-react";
import { readJson, writeJson } from "@/lib/safe-storage";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useWorkoutPrefs } from "@/hooks/use-workout-prefs";
import {
  cueFor, exerciseAnnouncement, playCue, primeAudio, restAnnouncement, speak, speechSupported,
  stopSpeaking, vibrationSupported, type TimerKind,
} from "@/lib/voice-coach";

interface Exercise {
  id: string;
  name: string;
  sets?: number;
  reps?: number;
  duration?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  description?: string;
  instructions?: string;
  caloriesBurned?: number;
}

export interface PlayerResult {
  sessionId: string;
  startedAt: string;
  durationSec: number;
  exercisesCompleted: string[];
  estimatedCalories: number;
}

interface EnhancedWorkoutPlayerProps {
  exercises: Exercise[];
  workoutName: string;
  workoutId?: string;
  totalDuration?: number;
  onComplete?: (result: PlayerResult) => void;
  onExit?: () => void;
}

interface Draft {
  sessionId: string;
  startedAt: string;
  index: number;
  completed: string[];
  accumulatedSec: number;
}

/** A countdown shown in the player: get ready, a timed hold, or a rest. */
interface CoachTimer {
  id: number;
  kind: TimerKind;
  endsAt: number;
  total: number;
  /** A rest that leads on to the next exercise when it ends. */
  advance?: boolean;
  /** The rest has finished and is waiting for the person to continue. */
  over?: boolean;
}
const TIMER_LABEL: Record<TimerKind, string> = { ready: "Get ready", hold: "Hold", rest: "Rest" };

const draftKey = (id: string) => `fitfusion-active-session-${id}`;
const newId = () => (crypto?.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function EnhancedWorkoutPlayer({ exercises, workoutName, workoutId = workoutName, onComplete, onExit }: EnhancedWorkoutPlayerProps) {
  const saved = readJson<Draft | null>(draftKey(workoutId), null);
  const initial: Draft = saved && typeof saved.sessionId === "string"
    ? { ...saved, index: Math.min(Math.max(0, saved.index | 0), Math.max(0, exercises.length - 1)), completed: Array.isArray(saved.completed) ? saved.completed : [] }
    : { sessionId: newId(), startedAt: new Date().toISOString(), index: 0, completed: [], accumulatedSec: 0 };

  const [index, setIndex] = useState(initial.index);
  const [completed, setCompleted] = useState<string[]>(initial.completed);
  const [isPlaying, setIsPlaying] = useState(false);
  const [accumulated, setAccumulated] = useState(initial.accumulatedSec);
  const [runStart, setRunStart] = useState<number | null>(null);
  const [, tick] = useState(0);
  const finishedRef = useRef(false);
  const meta = useRef({ sessionId: initial.sessionId, startedAt: initial.startedAt });

  // Wall-clock timer: accurate across background tabs/sleep.
  const elapsed = accumulated + (runStart ? Math.floor((Date.now() - runStart) / 1000) : 0);
  useEffect(() => {
    if (!runStart) return;
    const t = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [runStart]);

  const setPlaying = (play: boolean) => {
    if (play && !runStart) setRunStart(Date.now());
    if (!play && runStart) { setAccumulated((a) => a + Math.floor((Date.now() - runStart) / 1000)); setRunStart(null); }
    setIsPlaying(play);
  };

  // Persist progress so a refresh/interruption can resume.
  useEffect(() => {
    if (finishedRef.current) return;
    writeJson(draftKey(workoutId), { ...meta.current, index, completed, accumulatedSec: elapsed } satisfies Draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, completed, isPlaying, workoutId, elapsed]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!finishedRef.current && completed.length) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [completed.length]);

  /* ----------------------------- voice coach ----------------------------- */
  const { prefs, update: updatePrefs, accountReady } = useWorkoutPrefs();
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const [timer, setTimer] = useState<CoachTimer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const timerSeq = useRef(0);
  const lastCue = useRef("");
  const startedRef = useRef(false);
  const announcedRef = useRef(-1);

  const say = (text: string, interrupt = true) => { if (prefsRef.current.voiceCues) speak(text, prefsRef.current, interrupt); };
  const startTimer = (kind: TimerKind, seconds: number, advance = false) => {
    const at = Date.now();
    setNow(at);
    setTimer({ id: ++timerSeq.current, kind, endsAt: at + seconds * 1000, total: seconds, advance });
  };
  const announceCurrent = (interrupt = false) => {
    const ex = exercises[index];
    if (!ex || announcedRef.current === index) return;
    announcedRef.current = index;
    say(exerciseAnnouncement(ex, index + 1, exercises.length), interrupt);
  };

  const timerRunning = !!timer && !timer.over;
  useEffect(() => {
    if (!timerRunning) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [timerRunning]);
  const secondsLeft = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;

  // One cue per second of a countdown, then whatever the countdown leads to.
  useEffect(() => {
    if (!timer || timer.over) return;
    const key = `${timer.id}-${secondsLeft}`;
    if (lastCue.current === key) return;
    lastCue.current = key;
    const cue = cueFor(timer.kind, secondsLeft, timer.total, prefsRef.current.halfwayCue);
    if (cue) playCue(cue, prefsRef.current);
    if (secondsLeft > 0) return;
    if (timer.kind === "ready") { setTimer(null); setPlaying(true); announceCurrent(); }
    else if (timer.kind === "rest" && timer.advance) {
      if (prefsRef.current.autoNext) { setTimer(null); setIndex((i) => Math.min(exercises.length - 1, i + 1)); }
      else setTimer({ ...timer, over: true });
    } else setTimer(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer, secondsLeft]);

  // Name each exercise as it comes up, once the session has been started.
  useEffect(() => {
    if (startedRef.current) announceCurrent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => () => stopSpeaking(), []);

  const calories = exercises.filter((e) => completed.includes(e.id)).reduce((a, e) => a + (e.caloriesBurned ?? 0), 0);

  const finish = useCallback((done: string[]) => {
    if (finishedRef.current) return; // prevent double submission
    finishedRef.current = true;
    try { localStorage.removeItem(draftKey(workoutId)); } catch { /* noop */ }
    setTimer(null);
    playCue({ say: "Workout complete.", tone: "done", buzz: [120, 80, 240] }, prefsRef.current);
    onComplete?.({
      sessionId: meta.current.sessionId,
      startedAt: meta.current.startedAt,
      durationSec: elapsed,
      exercisesCompleted: done,
      estimatedCalories: exercises.filter((e) => done.includes(e.id)).reduce((a, e) => a + (e.caloriesBurned ?? 0), 0),
    });
  }, [elapsed, exercises, onComplete, workoutId]);

  if (!exercises.length) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <h2 className="text-xl font-bold">This workout has no exercises</h2>
          <Button className="mt-4" onClick={onExit}>Back to workouts</Button>
        </div>
      </div>
    );
  }

  const current = exercises[index];
  const progress = (completed.length / exercises.length) * 100;
  const isLast = index === exercises.length - 1;

  const markComplete = () => {
    const next = completed.includes(current.id) ? completed : [...completed, current.id];
    setCompleted(next);
    return next;
  };
  const goTo = (i: number) => { stopSpeaking(); setTimer(null); setIndex(i); };
  const handleNext = () => {
    const next = markComplete();
    if (isLast) { finish(next); return; }
    if (prefs.restSeconds > 0) {
      startTimer("rest", prefs.restSeconds, true);
      say(restAnnouncement(prefs.restSeconds, exercises[index + 1]?.name));
    } else goTo(index + 1);
  };
  const handleSkip = () => { if (isLast) finish(completed); else goTo(index + 1); };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const togglePlay = () => {
    primeAudio();
    if (timer?.kind === "ready") { setTimer(null); stopSpeaking(); return; }
    if (isPlaying) { stopSpeaking(); setPlaying(false); return; }
    startedRef.current = true;
    if (prefs.countdown > 0) {
      startTimer("ready", prefs.countdown);
      say("Get ready.");
    } else {
      setPlaying(true);
      playCue({ tone: "go", buzz: [200] }, prefs);
      announceCurrent(true);
    }
  };
  const startHold = () => {
    if (!current.duration) return;
    primeAudio();
    startedRef.current = true;
    announcedRef.current = index;
    if (!isPlaying) setPlaying(true);
    startTimer("hold", current.duration);
    say(`${current.duration} seconds. Go.`);
  };
  const startSetRest = () => {
    primeAudio();
    startTimer("rest", prefs.restSeconds, false);
    say(restAnnouncement(prefs.restSeconds));
  };
  const addRest = () => setTimer((t) => (t && !t.over ? { ...t, endsAt: t.endsAt + 15000, total: t.total + 15 } : t));
  const endTimerNow = () => {
    stopSpeaking();
    if (timer?.kind === "rest" && timer.advance) goTo(Math.min(exercises.length - 1, index + 1));
    else setTimer(null);
  };

  const exit = () => {
    setPlaying(false);
    setTimer(null);
    stopSpeaking();
    onExit?.();
  };
  const canSpeak = speechSupported();

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary p-4 text-primary-foreground">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">{workoutName}</h1>
            <p className="opacity-80 text-sm">Exercise {index + 1} of {exercises.length}</p>
          </div>
          <div className="flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Coach sound" className="text-primary-foreground hover:bg-primary-foreground/20">
                  {prefs.voiceCues && canSpeak ? <Volume2 className="h-6 w-6" /> : <VolumeX className="h-6 w-6" />}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-3">
                <p className="text-sm font-semibold">Coach sound</p>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="coach-voice" className="text-sm">Voice cues</Label>
                  <Switch id="coach-voice" checked={prefs.voiceCues} disabled={!canSpeak || !accountReady} onCheckedChange={(v) => {
                    updatePrefs({ voiceCues: v });
                    if (v) speak("Voice cues on", prefs); else stopSpeaking();
                  }} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="coach-beeps" className="text-sm">Countdown beeps</Label>
                  <Switch id="coach-beeps" checked={prefs.cueBeeps} disabled={!accountReady} onCheckedChange={(v) => { primeAudio(); updatePrefs({ cueBeeps: v }); }} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="coach-buzz" className="text-sm">Vibration</Label>
                  <Switch id="coach-buzz" checked={prefs.cueHaptics && vibrationSupported()} disabled={!vibrationSupported() || !accountReady} onCheckedChange={(v) => updatePrefs({ cueHaptics: v })} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {!canSpeak ? "This device has no speech voice, so cues use beeps only. " : ""}
                  {!vibrationSupported() ? "Vibration is not available on this device. " : ""}
                  More voice options are in Settings. Keep the app open for reliable cues; background audio depends on your device.
                </p>
              </PopoverContent>
            </Popover>
            <Button variant="ghost" size="icon" onClick={exit} aria-label="Exit workout" className="text-primary-foreground hover:bg-primary-foreground/20">
              <X className="h-6 w-6" />
            </Button>
          </div>
        </div>
        <Progress value={progress} className="h-2 bg-primary-foreground/20" aria-label={`${completed.length} of ${exercises.length} exercises done`} />
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="flex items-center gap-2"><Clock className="h-4 w-4" />{fmt(elapsed)}{!isPlaying && " (paused)"}</span>
          <span className="flex items-center gap-2"><Flame className="h-4 w-4" />~{calories} kcal est.</span>
          <span className="flex items-center gap-2"><Trophy className="h-4 w-4" />{completed.length} done</span>
        </div>
      </div>

      <div className="p-4 space-y-4 pb-28">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl">{current.name}</CardTitle>
              {completed.includes(current.id) && <Badge><CheckCircle className="h-4 w-4 mr-1" />Complete</Badge>}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {current.videoUrl && <VideoPlayer videoUrl={current.videoUrl} thumbnailUrl={current.thumbnailUrl} title={current.name} autoPlay={isPlaying} />}
            <div className="grid grid-cols-3 gap-4">
              {!!current.sets && <Stat v={current.sets} l="Sets" />}
              {!!current.reps && <Stat v={current.reps} l="Reps" />}
              {!!current.duration && <Stat v={`${current.duration}s`} l="Duration" />}
            </div>
            {(current.instructions || current.description) && <p className="text-muted-foreground">{current.instructions || current.description}</p>}
            {timer ? (
              <div className="rounded-lg border bg-muted/60 p-4 text-center space-y-3" data-testid="coach-timer">
                <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground" role="status">
                  {timer.over ? "Rest finished" : TIMER_LABEL[timer.kind]}
                  {timer.kind === "rest" && timer.advance && exercises[index + 1] ? ` · Next: ${exercises[index + 1].name}` : ""}
                </p>
                <div className="text-6xl font-bold tabular-nums text-foreground" data-testid="coach-seconds" aria-hidden="true">{fmt(secondsLeft)}</div>
                <Progress value={timer.total ? ((timer.total - secondsLeft) / timer.total) * 100 : 100} className="h-2" aria-label={`${secondsLeft} seconds left`} />
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {timer.kind === "rest" && !timer.over && <Button variant="outline" onClick={addRest}><Plus className="h-4 w-4 mr-1" />15s</Button>}
                  <Button onClick={endTimerNow}>
                    {timer.over ? "Start next exercise" : timer.kind === "rest" ? "Skip rest" : timer.kind === "hold" ? "Stop timer" : "Cancel"}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-4">
                  <Button variant="outline" size="icon" aria-label="Previous exercise" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0}><SkipBack className="h-5 w-5" /></Button>
                  <Button size="lg" aria-label={isPlaying ? "Pause" : "Start"} onClick={togglePlay} className="h-14 w-14 rounded-full">
                    {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                  </Button>
                  <Button variant="outline" size="icon" aria-label="Skip exercise" onClick={handleSkip}><SkipForward className="h-5 w-5" /></Button>
                </div>
                {(!!current.duration || prefs.restSeconds > 0) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {!!current.duration && <Button variant="outline" onClick={startHold}><Timer className="h-4 w-4 mr-2" />Start {current.duration}s timer</Button>}
                    {prefs.restSeconds > 0 && <Button variant="outline" onClick={startSetRest}><Clock className="h-4 w-4 mr-2" />Rest {prefs.restSeconds}s between sets</Button>}
                  </div>
                )}
                <Button onClick={handleNext} className="w-full">
                  {isLast ? "Complete & finish workout" : "Done — next exercise"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Exercise list</CardTitle></CardHeader>
          <CardContent>
            <ScrollArea className="h-48">
              <div className="space-y-2">
                {exercises.map((ex, i) => (
                  <button key={ex.id} type="button" onClick={() => goTo(i)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${i === index ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80"}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{i + 1}. {ex.name}</div>
                        <div className="text-xs opacity-80">{ex.sets ? `${ex.sets} sets` : ""}{ex.reps ? ` × ${ex.reps} reps` : ""}{ex.duration ? ` ${ex.duration}s` : ""}</div>
                      </div>
                      {completed.includes(ex.id) && <CheckCircle className="h-5 w-5 text-accent" />}
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ v, l }: { v: React.ReactNode; l: string }) {
  return (
    <div className="text-center p-3 bg-muted rounded-lg">
      <div className="text-2xl font-bold text-primary">{v}</div>
      <div className="text-sm text-muted-foreground">{l}</div>
    </div>
  );
}
