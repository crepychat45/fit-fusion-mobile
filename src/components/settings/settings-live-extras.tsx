import React, { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useWorkoutPrefs } from "@/hooks/use-workout-prefs";
import { buzz, listVoices, onVoicesChanged, playTone, primeAudio, speak, speechSupported, stopSpeaking, vibrationSupported } from "@/lib/voice-coach";
import { supabase } from "@/integrations/supabase/client";
import { useCloudSettingsGroup as useCloudGroup, type CloudGroupState as SyncState } from "@/hooks/use-cloud-settings-group";
import { SecurityActivity } from "@/components/security/security-activity";
import { runSecurityChecks, type SecurityCheck } from "@/lib/security-checks";
import { CheckCircle2, XCircle, ShieldCheck, LogOut, KeyRound, History, Radio, Moon, BellRing, Dumbbell, HardDrive, Loader2, Cloud, CloudOff } from "lucide-react";

function SyncBadge({ sync, remoteAt }: { sync: SyncState; remoteAt: number | null }) {
  if (sync === "loading") return <Badge variant="outline"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Loading</Badge>;
  if (sync === "signed-out") return <Badge variant="outline"><CloudOff className="h-3 w-3 mr-1" />Sign in to save</Badge>;
  if (sync === "saving") return <Badge variant="outline"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Saving</Badge>;
  if (sync === "error") return <Badge variant="destructive"><CloudOff className="h-3 w-3 mr-1" />Sync failed</Badge>;
  if (remoteAt && Date.now() - remoteAt < 10000) return <Badge><Radio className="h-3 w-3 mr-1" />Updated from another device</Badge>;
  if (sync === "saved") return <Badge variant="secondary"><Cloud className="h-3 w-3 mr-1" />Saved</Badge>;
  return null;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 min-h-12">
      <div className="min-w-0">
        <Label className="text-sm">{label}</Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/* ---------------- Security ---------------- */
export function SecurityLiveCenter() {
  const { toast } = useToast();
  const [checks, setChecks] = useState<SecurityCheck[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });

  const scanVersion = useRef(0);
  const scan = useCallback(async () => {
    const version = ++scanVersion.current;
    setBusy(true);
    try {
      const r = await runSecurityChecks();
      if (version !== scanVersion.current) return;
      setChecks(r.checks); setScore(r.score); setCheckError(false);
      setCheckedAt(new Date().toLocaleTimeString());
    } catch {
      if (version === scanVersion.current) { setChecks([]); setScore(null); setCheckError(true); }
    } finally { if (version === scanVersion.current) setBusy(false); }
  }, []);

  useEffect(() => {
    void scan();
    const refresh = () => { if (document.visibilityState !== "hidden") void scan(); };
    // Run outside the auth callback: awaiting auth methods inside it can deadlock.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => queueMicrotask(refresh));
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++scanVersion.current; subscription.unsubscribe();
      window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); window.removeEventListener("offline", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scan]);

  const signOut = async (scope: "others" | "global") => {
    const { error } = await supabase.auth.signOut({ scope });
    toast(error ? { title: "Couldn't sign out", description: error.message, variant: "destructive" } : { title: scope === "others" ? "Other devices signed out" : "Signed out everywhere" });
  };

  const changePassword = async () => {
    if (pw.next.length < 8) return toast({ title: "Password too short", description: "Use at least 8 characters.", variant: "destructive" });
    if (pw.next !== pw.confirm) return toast({ title: "Passwords don't match", variant: "destructive" });
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email;
    if (!email) return toast({ title: "Sign in first", variant: "destructive" });
    const check = await supabase.auth.signInWithPassword({ email, password: pw.current });
    if (check.error) return toast({ title: "Current password is wrong", variant: "destructive" });
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    if (error) return toast({ title: "Couldn't change password", description: error.message, variant: "destructive" });
    setPw({ current: "", next: "", confirm: "" });
    toast({ title: "Password changed" });
  };

  return (
    <Card className="liquid-glass">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" />Live Security Check</CardTitle>
        <CardDescription>Verified account and browser checks. Refreshes when sign-in or connection changes and when you return. This is a checklist, not a security audit.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="text-3xl font-bold w-20">{score ?? "--"}%</div>
          <Progress value={score ?? 0} className="h-2 flex-1" />
          <Button size="sm" variant="outline" onClick={scan} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Re-check"}</Button>
        </div>
        <p role="status" aria-label="Security check status" className="text-xs text-muted-foreground">{checkError ? "Account checks could not be completed. Reconnect and re-check." : busy ? "Verifying account and device…" : checkedAt ? `Checked at ${checkedAt} · ${checks.filter(c => c.passed).length} of ${checks.length} checks passed` : "Not checked yet"}</p>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2 text-sm">
              {c.passed ? <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" /> : <XCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />}
              <span>{c.label}{!c.passed && <span className="block text-xs text-muted-foreground">{c.tip}</span>}</span>
            </li>
          ))}
        </ul>

        <div className="grid sm:grid-cols-2 gap-2">
          <Button variant="destructive" onClick={() => signOut("global")}><LogOut className="h-4 w-4 mr-2" />Sign out everywhere</Button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium flex items-center gap-2"><KeyRound className="h-4 w-4" />Change password</p>
          <Input type="password" autoComplete="current-password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <Input type="password" autoComplete="new-password" placeholder="New password (8+ characters)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <Input type="password" autoComplete="new-password" placeholder="Confirm new password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <Button onClick={changePassword} disabled={!pw.current || !pw.next} className="w-full">Update password</Button>
        </div>

        <SecurityActivity />
      </CardContent>
    </Card>
  );
}

/* ---------------- Privacy ---------------- */
export function PrivacyLivePanel() {
  const g = useCloudGroup("privacy_settings", { visibility: "public", messages: "everyone", hideLeaderboard: false, hideActivity: false, showOnline: true });
  return (
    <Card className="liquid-glass">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div><CardTitle>Live Privacy Controls</CardTitle><CardDescription>Saved to your account and synced to all devices.</CardDescription></div>
        <SyncBadge sync={g.sync} remoteAt={g.remoteAt} />
      </CardHeader>
      <CardContent className="divide-y divide-border/40">
        <Row label="Profile visibility">
          <Select value={g.value.visibility} onValueChange={(v) => g.update({ visibility: v })}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="public">Everyone</SelectItem><SelectItem value="contacts">Contacts</SelectItem><SelectItem value="private">Only me</SelectItem></SelectContent>
          </Select>
        </Row>
        <Row label="Who can message me">
          <Select value={g.value.messages} onValueChange={(v) => g.update({ messages: v })}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="everyone">Everyone</SelectItem><SelectItem value="contacts">Contacts</SelectItem><SelectItem value="nobody">Nobody</SelectItem></SelectContent>
          </Select>
        </Row>
        <Row label="Hide me from leaderboards"><Switch checked={g.value.hideLeaderboard} onCheckedChange={(v) => g.update({ hideLeaderboard: v })} /></Row>
        <Row label="Hide my workout activity"><Switch checked={g.value.hideActivity} onCheckedChange={(v) => g.update({ hideActivity: v })} /></Row>
        <Row label="Show when I'm online"><Switch checked={g.value.showOnline} onCheckedChange={(v) => g.update({ showOnline: v })} /></Row>
        <div className="pt-3"><Button variant="ghost" size="sm" onClick={g.reset}>Reset privacy section</Button></div>
      </CardContent>
    </Card>
  );
}

/* ---------------- Notifications ---------------- */
export function NotificationLivePanel() {
  const { toast } = useToast();
  const g = useCloudGroup("notification_settings", { testTitle: "FitxFusion", testMessage: "Notification test" });
  const [busy, setBusy] = useState(false);
  const test = async () => {
    setBusy(true);
    try {
      if (typeof Notification === "undefined") throw new Error("Notifications aren't supported on this device.");
      const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (perm !== "granted") throw new Error("Notifications are blocked. Allow them in your device settings.");
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(g.value.testTitle, { body: g.value.testMessage, icon: "/icons/icon-192.png" });
      else new Notification(g.value.testTitle, { body: g.value.testMessage });
    } catch (error) {
      toast({ title: "Notification not sent", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally { setBusy(false); }
  };
  return <Card className="liquid-glass">
    <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
      <CardTitle className="flex items-center gap-2"><BellRing className="h-5 w-5 text-primary" />Device Notification Test</CardTitle>
      <SyncBadge sync={g.sync} remoteAt={g.remoteAt} />
    </CardHeader>
    <CardContent className="space-y-3">
      <Label htmlFor="notification-test-title">Title</Label>
      <Input id="notification-test-title" value={g.value.testTitle} disabled={!g.signedIn} maxLength={80} onChange={e => g.update({ testTitle: e.target.value })} />
      <Label htmlFor="notification-test-message">Message</Label>
      <Input id="notification-test-message" value={g.value.testMessage} disabled={!g.signedIn} maxLength={240} onChange={e => g.update({ testMessage: e.target.value })} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={test} disabled={busy || !g.value.testTitle.trim()}>{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Send device test</Button>
        {g.sync === "error" && <Button variant="outline" onClick={g.retry}>Retry save</Button>}
      </div>
    </CardContent>
  </Card>;
}

/* ---------------- Workout preferences ---------------- */
export function WorkoutLivePanel() {
  const { prefs, update, reset, retry, sync, remoteAt, accountReady } = useWorkoutPrefs();
  const [voices, setVoices] = useState(() => listVoices());
  useEffect(() => { setVoices(listVoices()); return onVoicesChanged(() => setVoices(listVoices())); }, []);
  const canSpeak = speechSupported();
  const canBuzz = vibrationSupported();
  const test = () => {
    primeAudio();
    if (prefs.cueBeeps) playTone("go", prefs.voiceVolume);
    if (prefs.cueHaptics) buzz([200]);
    speak("Exercise 1 of 5. Squats. 3 sets of 15 reps.", prefs);
  };
  const off = !accountReady;
  return (
    <Card className="liquid-glass">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div><CardTitle className="flex items-center gap-2"><Dumbbell className="h-5 w-5" />Workout & Voice Coach</CardTitle><CardDescription>Used by the workout player on every device you sign in to.</CardDescription></div>
        <SyncBadge sync={sync} remoteAt={remoteAt} />
      </CardHeader>
      <CardContent className="divide-y divide-border/40">
        <Row label="Rest after each exercise" hint={prefs.restSeconds ? `${prefs.restSeconds} seconds, with a countdown` : "No rest countdown"}>
          <Select value={String(prefs.restSeconds)} disabled={off} onValueChange={(v) => update({ restSeconds: Number(v) })}>
            <SelectTrigger className="w-28" aria-label="Rest after each exercise"><SelectValue /></SelectTrigger>
            <SelectContent>{[0, 30, 45, 60, 90, 120, 180].map((n) => <SelectItem key={n} value={String(n)}>{n ? `${n}s` : "Off"}</SelectItem>)}</SelectContent>
          </Select>
        </Row>
        <Row label="Get-ready countdown" hint="Counts down before the session clock starts">
          <Select value={String(prefs.countdown)} disabled={off} onValueChange={(v) => update({ countdown: Number(v) })}>
            <SelectTrigger className="w-28" aria-label="Get-ready countdown"><SelectValue /></SelectTrigger>
            <SelectContent>{[0, 3, 5, 10].map((n) => <SelectItem key={n} value={String(n)}>{n ? `${n}s` : "Off"}</SelectItem>)}</SelectContent>
          </Select>
        </Row>
        <Row label="Continue automatically after rest" hint="Off: wait for you to tap Start next exercise">
          <Switch aria-label="Continue automatically after rest" checked={prefs.autoNext} disabled={off} onCheckedChange={(v) => update({ autoNext: v })} />
        </Row>
        <Row label="Weight unit">
          <Select value={prefs.weightUnit} disabled={off} onValueChange={(v) => update({ weightUnit: v })}>
            <SelectTrigger className="w-28" aria-label="Weight unit"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="kg">kg</SelectItem><SelectItem value="lb">lb</SelectItem></SelectContent>
          </Select>
        </Row>
        <Row label="Voice cues" hint={canSpeak ? "Speaks exercise names, sets, reps and countdowns" : "This device has no speech voice"}>
          <Switch aria-label="Voice cues" checked={prefs.voiceCues} disabled={off || !canSpeak} onCheckedChange={(v) => {
            update({ voiceCues: v });
            if (v) speak("Voice cues on", prefs); else stopSpeaking();
          }} />
        </Row>
        {canSpeak && (
          <Row label="Voice" hint="Voices installed on this device; others use their own default">
            <Select value={voices.some((v) => v.uri === prefs.voiceUri) ? prefs.voiceUri : "default"} disabled={off || !voices.length} onValueChange={(v) => update({ voiceUri: v === "default" ? "" : v })}>
              <SelectTrigger className="w-40" aria-label="Voice"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Device default</SelectItem>
                {voices.map((v) => <SelectItem key={v.uri} value={v.uri}>{v.name} ({v.lang})</SelectItem>)}
              </SelectContent>
            </Select>
          </Row>
        )}
        {canSpeak && (
          <Row label="Speaking speed">
            <Select value={String(prefs.voiceRate)} disabled={off} onValueChange={(v) => update({ voiceRate: Number(v) })}>
              <SelectTrigger className="w-28" aria-label="Speaking speed"><SelectValue /></SelectTrigger>
              <SelectContent>{[[0.8, "Slow"], [1, "Normal"], [1.2, "Fast"], [1.4, "Faster"]].map(([n, l]) => <SelectItem key={n} value={String(n)}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </Row>
        )}
        <Row label="Cue volume" hint={`${Math.round(prefs.voiceVolume * 100)}% of your device volume`}>
          <Slider aria-label="Cue volume" className="w-32" min={0} max={100} step={10} disabled={off} value={[Math.round(prefs.voiceVolume * 100)]} onValueChange={([n]) => update({ voiceVolume: n / 100 })} />
        </Row>
        <Row label="Countdown beeps" hint="Short tones for 3, 2, 1 and Go">
          <Switch aria-label="Countdown beeps" checked={prefs.cueBeeps} disabled={off} onCheckedChange={(v) => update({ cueBeeps: v })} />
        </Row>
        <Row label="Vibration on cues" hint={canBuzz ? "Short pulses with each countdown" : "Not available on this device"}>
          <Switch aria-label="Vibration on cues" checked={prefs.cueHaptics && canBuzz} disabled={off || !canBuzz} onCheckedChange={(v) => update({ cueHaptics: v })} />
        </Row>
        <Row label="Halfway callout" hint="Says Halfway during timed holds of 20 seconds or more">
          <Switch aria-label="Halfway callout" checked={prefs.halfwayCue} disabled={off} onCheckedChange={(v) => update({ halfwayCue: v })} />
        </Row>
        <div className="pt-3 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={test}>Play a test cue</Button>
          <Button variant="ghost" size="sm" disabled={off} onClick={reset}>Reset section</Button>
          {sync === "error" && <Button variant="outline" size="sm" onClick={() => void retry()}>Retry save</Button>}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------------- Storage ---------------- */
export function StorageLivePanel() {
  const { toast } = useToast();
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  const [caches_, setCaches] = useState(0);
  const refresh = useCallback(async () => {
    const e = await navigator.storage?.estimate?.();
    if (e) setEst({ usage: e.usage ?? 0, quota: e.quota ?? 0 });
    if ("caches" in window) setCaches((await caches.keys()).length);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const clear = async () => {
    if ("caches" in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    await refresh();
    toast({ title: "Offline cache cleared", description: "Recorded workouts and account preferences were not removed." });
  };
  const mb = (n: number) => (n / 1048576).toFixed(1);
  return (
    <Card className="liquid-glass">
      <CardHeader><CardTitle className="flex items-center gap-2"><HardDrive className="h-5 w-5" />Device Storage</CardTitle><CardDescription>Measured by your browser.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        {est ? (<>
          <div className="flex justify-between text-sm"><span>{mb(est.usage)} MB used</span><span className="text-muted-foreground">of {mb(est.quota)} MB</span></div>
          <Progress value={est.quota ? (est.usage / est.quota) * 100 : 0} className="h-2" />
        </>) : <p className="text-sm text-muted-foreground">Storage size isn't available on this device.</p>}
        <p className="text-xs text-muted-foreground">{caches_} offline cache{caches_ === 1 ? "" : "s"} stored</p>
        <Button variant="outline" size="sm" onClick={clear}>Clear offline cache</Button>
      </CardContent>
    </Card>
  );
}
