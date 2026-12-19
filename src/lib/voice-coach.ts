/**
 * Voice coach: what to say and when, plus the one place the app speaks,
 * beeps and vibrates during a workout. Everything here uses the device's own
 * speech voice, sound output and vibration motor — nothing is pre-recorded
 * or pretended, so each capability reports honestly when it is missing.
 */

export type WorkoutPrefs = {
  restSeconds: number;
  autoNext: boolean;
  voiceCues: boolean;
  countdown: number;
  weightUnit: string;
  cueBeeps: boolean;
  cueHaptics: boolean;
  halfwayCue: boolean;
  voiceRate: number;
  voiceVolume: number;
  voiceUri: string;
};

export const WORKOUT_PREF_DEFAULTS: WorkoutPrefs = {
  restSeconds: 60,
  autoNext: true,
  voiceCues: false,
  countdown: 3,
  weightUnit: "kg",
  cueBeeps: true,
  cueHaptics: true,
  halfwayCue: true,
  voiceRate: 1,
  voiceVolume: 1,
  voiceUri: "",
};

const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

/** Stored values can be old or damaged: keep only what the player can use. */
export function sanitizeWorkoutPrefs(raw: unknown): WorkoutPrefs {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const d = WORKOUT_PREF_DEFAULTS;
  return {
    restSeconds: Math.round(clamp(r.restSeconds, 0, 600, d.restSeconds)),
    autoNext: bool(r.autoNext, d.autoNext),
    voiceCues: bool(r.voiceCues, d.voiceCues),
    countdown: Math.round(clamp(r.countdown, 0, 30, d.countdown)),
    weightUnit: r.weightUnit === "lb" ? "lb" : "kg",
    cueBeeps: bool(r.cueBeeps, d.cueBeeps),
    cueHaptics: bool(r.cueHaptics, d.cueHaptics),
    halfwayCue: bool(r.halfwayCue, d.halfwayCue),
    voiceRate: clamp(r.voiceRate, 0.6, 1.6, d.voiceRate),
    voiceVolume: clamp(r.voiceVolume, 0, 1, d.voiceVolume),
    voiceUri: typeof r.voiceUri === "string" ? r.voiceUri.slice(0, 200) : d.voiceUri,
  };
}

export type TimerKind = "ready" | "hold" | "rest";
export type Tone = "tick" | "go" | "done";
export interface Cue { say?: string; tone?: Tone; buzz?: number[] }

interface AnnouncedExercise { name: string; sets?: number; reps?: number; duration?: number }

/** "Exercise 2 of 5. Squats. 3 sets of 15 reps." — only what the workout records. */
export function exerciseAnnouncement(ex: AnnouncedExercise, position: number, total: number): string {
  const parts = [`Exercise ${position} of ${total}.`, `${ex.name}.`];
  const sets = ex.sets && ex.sets > 0 ? ex.sets : 0;
  const timed = !!ex.duration && ex.duration > 0 && (!ex.reps || ex.reps <= 1);
  if (timed) {
    parts.push(sets > 1 ? `${sets} sets of ${ex.duration} seconds.` : `${ex.duration} seconds.`);
  } else if (ex.reps && ex.reps > 0) {
    parts.push(sets > 1 ? `${sets} sets of ${ex.reps} reps.` : `${ex.reps} reps.`);
  } else if (sets > 1) {
    parts.push(`${sets} sets.`);
  }
  return parts.join(" ");
}

export function restAnnouncement(seconds: number, nextName?: string): string {
  return nextName ? `Rest ${seconds} seconds. Next: ${nextName}.` : `Rest ${seconds} seconds.`;
}

/**
 * The cue for one second of a countdown. Numbers are never spoken on the
 * very first second, so they cannot cut off the line that opened the timer.
 */
export function cueFor(kind: TimerKind, secondsLeft: number, total: number, halfway = true): Cue | null {
  if (secondsLeft < 0 || secondsLeft > total) return null;
  if (secondsLeft === 0) {
    if (kind === "ready") return { say: "Go", tone: "go", buzz: [200] };
    if (kind === "hold") return { say: "Time", tone: "done", buzz: [120, 80, 120] };
    return { say: "Rest over", tone: "go", buzz: [200] };
  }
  if (secondsLeft <= 3) {
    return secondsLeft < total ? { say: String(secondsLeft), tone: "tick", buzz: [40] } : { tone: "tick", buzz: [40] };
  }
  if (kind === "ready" || secondsLeft === total) return null;
  if (secondsLeft === 10 && total >= 20) {
    return { say: kind === "rest" ? "10 seconds of rest left" : "10 seconds left" };
  }
  if (kind === "hold" && halfway && total >= 20 && secondsLeft === Math.floor(total / 2)) {
    return { say: "Halfway" };
  }
  return null;
}

/* ------------------------------ device output ------------------------------ */

export const speechSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export const vibrationSupported = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
export const toneSupported = () =>
  typeof window !== "undefined" && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);

export interface CoachVoice { uri: string; name: string; lang: string }

/** Voices installed on this device; the list can arrive late (see onVoicesChanged). */
export function listVoices(): CoachVoice[] {
  if (!speechSupported()) return [];
  try {
    return window.speechSynthesis.getVoices().map((v) => ({ uri: v.voiceURI, name: v.name, lang: v.lang }));
  } catch { return []; }
}

export function onVoicesChanged(handler: () => void): () => void {
  if (!speechSupported() || typeof window.speechSynthesis.addEventListener !== "function") return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", handler);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", handler);
}

type SpeechPrefs = Pick<WorkoutPrefs, "voiceRate" | "voiceVolume" | "voiceUri">;

/** Returns false when this device cannot speak, so callers never claim it did. */
export function speak(text: string, prefs: SpeechPrefs, interrupt = true): boolean {
  if (!speechSupported() || !text.trim()) return false;
  try {
    const synth = window.speechSynthesis;
    if (interrupt) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = prefs.voiceRate;
    utterance.volume = prefs.voiceVolume;
    const voice = prefs.voiceUri ? synth.getVoices().find((v) => v.voiceURI === prefs.voiceUri) : undefined;
    if (voice) { utterance.voice = voice; utterance.lang = voice.lang; }
    synth.speak(utterance);
    return true;
  } catch { return false; }
}

export function stopSpeaking(): void {
  try { if (speechSupported()) window.speechSynthesis.cancel(); } catch { /* nothing to stop */ }
}

let audio: AudioContext | null = null;
function audioContext(): AudioContext | null {
  if (!toneSupported()) return null;
  try {
    if (!audio) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio = new Ctor();
    }
    return audio;
  } catch { return null; }
}

/** Browsers only allow sound after a tap: call this from the Start button. */
export function primeAudio(): void {
  const ctx = audioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
}

const TONES: Record<Tone, { freq: number; at: number; len: number }[]> = {
  tick: [{ freq: 880, at: 0, len: 0.09 }],
  go: [{ freq: 1320, at: 0, len: 0.35 }],
  done: [{ freq: 990, at: 0, len: 0.16 }, { freq: 1320, at: 0.2, len: 0.3 }],
};

export function playTone(kind: Tone, volume = 1): boolean {
  const ctx = audioContext();
  if (!ctx || volume <= 0) return false;
  try {
    for (const note of TONES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + note.at;
      osc.type = "sine";
      osc.frequency.value = note.freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.4 * volume), start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.len + 0.02);
    }
    return true;
  } catch { return false; }
}

export function buzz(pattern: number[]): boolean {
  try { return vibrationSupported() ? navigator.vibrate(pattern) : false; } catch { return false; }
}

/** Play one cue through whichever outputs the person has switched on. */
export function playCue(cue: Cue, prefs: WorkoutPrefs, interrupt = true): void {
  if (cue.tone && prefs.cueBeeps) playTone(cue.tone, prefs.voiceVolume);
  if (cue.buzz && prefs.cueHaptics) buzz(cue.buzz);
  if (cue.say && prefs.voiceCues) speak(cue.say, prefs, interrupt);
}
