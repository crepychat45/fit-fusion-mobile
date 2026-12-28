// Paid member analysis. Runs only on the server, after the membership is verified there.
export interface MemberSession {
  id: string;
  workoutId: string;
  workoutTitle: string;
  startedAt: string;
  completedAt: string;
  durationSec: number;
  exercisesCompleted: string[];
  totalExercises: number;
  status: string;
  notes?: string;
}
type WorkoutSessionRecord = MemberSession;
const DAY = 86_400_000;

/** `offsetMin` is the member's `Date#getTimezoneOffset()`, so periods follow their local calendar days. */
export function memberReview(records: MemberSession[], days: number, now = new Date(), offsetMin = now.getTimezoneOffset()) {
  const local = (ms: number) => ms - offsetMin * 60_000;
  const at = (s: MemberSession) => local(Date.parse(s.completedAt));
  const today = Math.floor(local(now.getTime()) / DAY) * DAY;
  const start = today - (days - 1) * DAY;
  const previous = start - days * DAY;
  const valid = records.filter(s => s.status === "completed" && Number.isFinite(s.durationSec) && s.durationSec >= 0 && Date.parse(s.completedAt) <= now.getTime());
  const current = valid.filter(s => at(s) >= start).sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const before = valid.filter(s => at(s) >= previous && at(s) < start);
  const minutes = (sessions: MemberSession[]) => Math.round(sessions.reduce((sum, s) => sum + s.durationSec, 0) / 60);
  const mix = new Map<string, { title: string; count: number; seconds: number }>();
  const timeline: { id: string; title: string; minutes: number; date: string }[] = [];
  // Older completed sessions establish the real personal best before this range.
  let best = valid.filter(s => at(s) < start).reduce((max, s) => Math.max(max, s.durationSec), 0);
  for (const session of [...current].reverse()) {
    if (session.durationSec > best) {
      best = session.durationSec;
      timeline.push({ id: session.id, title: session.workoutTitle, minutes: Math.round(best / 60), date: session.completedAt });
    }
    const entry = mix.get(session.workoutId) ?? { title: session.workoutTitle, count: 0, seconds: 0 };
    entry.count++;
    entry.seconds += session.durationSec;
    mix.set(session.workoutId, entry);
  }
  const weekday = (ms: number) => (new Date(ms).getUTCDay() + 6) % 7;
  const week = today - weekday(today) * DAY;
  const weekdays = Array.from({ length: 7 }, (_, index) => ({ day: index, sessions: 0, seconds: 0 }));
  for (const session of current) {
    const entry = weekdays[weekday(at(session))];
    if (entry) { entry.sessions++; entry.seconds += session.durationSec; }
  }
  return {
    sessions: current, minutes: minutes(current), previousCount: before.length, previousMinutes: minutes(before),
    activeDays: new Set(current.map(s => Math.floor(at(s) / DAY))).size,
    thisWeek: valid.filter(s => at(s) >= week).length,
    mix: [...mix.values()].sort((a, b) => b.count - a.count), timeline, weekdays,
    averageMinutes: current.length ? Math.round(current.reduce((sum, s) => sum + s.durationSec, 0) / current.length / 60) : 0,
    longestMinutes: current.length ? Math.round(Math.max(...current.map(s => s.durationSec)) / 60) : 0,
  };
}

export type MemberHistorySort = "newest" | "oldest" | "longest";
export function filterMemberHistory(sessions: WorkoutSessionRecord[], search: string, duration: "all" | "short" | "long", sort: MemberHistorySort) {
  const query = search.trim().toLowerCase();
  return sessions.filter(s => `${s.workoutTitle} ${s.notes ?? ""}`.toLowerCase().includes(query) && (duration === "all" || (duration === "short" ? s.durationSec < 1800 : s.durationSec >= 1800)))
    .sort((a, b) => sort === "longest" ? b.durationSec - a.durationSec : sort === "oldest" ? Date.parse(a.completedAt) - Date.parse(b.completedAt) : Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

const csvCell = (value: string | number) => {
  const text = String(value);
  // Prevent spreadsheet formula execution from user-created workout names/notes.
  const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};
export function memberCsv(sessions: WorkoutSessionRecord[]): string {
  return ["Date,Workout,Minutes,Exercises completed,Notes", ...sessions.map(s => [s.completedAt, s.workoutTitle, Math.round(s.durationSec / 60), s.exercisesCompleted.length, s.notes ?? ""].map(csvCell).join(","))].join("\r\n");
}
/** Two most recent completions per workout. Duration change is descriptive, not a fitness improvement claim. */
export function repeatReview(records: WorkoutSessionRecord[], now = new Date()) {
  const groups = new Map<string, WorkoutSessionRecord[]>();
  for (const session of records) {
    const at = Date.parse(session.completedAt);
    if (session.status !== "completed" || !Number.isFinite(at) || at > now.getTime() || !Number.isFinite(session.durationSec) || session.durationSec < 0) continue;
    const group = groups.get(session.workoutId) ?? [];
    group.push(session); groups.set(session.workoutId, group);
  }
  return [...groups].flatMap(([workoutId, group]) => {
    group.sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt) || a.id.localeCompare(b.id));
    const [latest, previous] = group;
    if (!latest || !previous) return [];
    return [{ workoutId, title: latest.workoutTitle, latestId: latest.id, previousId: previous.id, latestAt: latest.completedAt,
      latestMinutes: Math.round(latest.durationSec / 60), previousMinutes: Math.round(previous.durationSec / 60),
      changeMinutes: Math.round((latest.durationSec - previous.durationSec) / 60),
      latestExercises: latest.exercisesCompleted.length, previousExercises: previous.exercisesCompleted.length }];
  }).sort((a, b) => Date.parse(b.latestAt) - Date.parse(a.latestAt));
}

/** Counts an exercise at most once per completed session, using recorded exercise IDs. */
export function exerciseCoverage(records: WorkoutSessionRecord[]) {
  const counts = new Map<string, number>();
  for (const session of records) {
    if (session.status !== "completed") continue;
    for (const id of new Set(session.exercisesCompleted.filter(Boolean))) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].map(([id, sessions]) => ({ id, sessions })).sort((a, b) => b.sessions - a.sessions || a.id.localeCompare(b.id));
}
