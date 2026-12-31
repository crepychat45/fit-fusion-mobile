import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { accountMfaStatus, verifyAccountMfa } from "@/lib/account-mfa";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Status = Awaited<ReturnType<typeof accountMfaStatus>>;
type Setup = { id: string; secret: string; qr: string };

function CodeInput({ code, setCode }: { code: string; setCode: (s: string) => void }) {
  return <div className="space-y-2"><Label htmlFor="account-mfa-code">Authenticator code</Label><Input id="account-mfa-code" autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} placeholder="6-digit code" /></div>;
}

/** Only the auth service can enroll, verify or remove a factor. No device flags or secret storage. */
export function AccountMfaPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    try { setStatus(await accountMfaStatus()); }
    catch { setStatus(null); setMessage("Account verification could not be loaded. Reconnect and try again."); }
  }, []);
  useEffect(() => {
    void refresh();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => queueMicrotask(() => void refresh()));
    window.addEventListener("focus", refresh);
    return () => { subscription.unsubscribe(); window.removeEventListener("focus", refresh); };
  }, [refresh]);
  const act = async (task: () => Promise<void>) => {
    setBusy(true); setMessage("");
    try { await task(); await refresh(); }
    catch { setMessage("The account service could not complete this action. Check your code and connection, then try again."); }
    finally { setBusy(false); }
  };
  const enroll = () => act(async () => {
    const r = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `FitFusion authenticator ${new Date().toISOString()}`, issuer: "FitFusion" });
    if (r.error) throw r.error;
    setSetup({ id: r.data.id, secret: r.data.totp.secret, qr: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.data.totp.qr_code)}` });
  });
  const verify = () => act(async () => {
    const id = setup?.id ?? status?.factors[0]?.id;
    if (!id) throw new Error("No factor");
    await verifyAccountMfa(id, code);
    setSetup(null); setCode(""); setMessage("Authenticator verified by your account service.");
  });
  return <Card><CardHeader><CardTitle>Two-step verification</CardTitle><CardDescription>Real account verification through Lovable Cloud. Codes are checked by the account service, never by this device alone.</CardDescription></CardHeader><CardContent className="space-y-4">
    <p role="status" aria-label="Account MFA status">{status ? status.factors.length ? `${status.factors.length} verified authenticator${status.factors.length === 1 ? "" : "s"}` : "No verified authenticator" : "Account status unavailable"}</p>
    <p className="text-sm text-muted-foreground">The app asks for an authenticator code on protected pages after a fresh sign-in. This does not replace the access rules protecting your records.</p>
    {!status && <Button variant="outline" onClick={() => void refresh()}>Reload account verification</Button>}
    {setup && <div className="space-y-3 rounded-xl border p-4"><img src={setup.qr} alt="Scan with your authenticator app" className="h-44 w-44 rounded-lg" /><p className="text-sm text-muted-foreground">Scan this QR in your authenticator, or enter this secret manually. Do not share it.</p><code className="block break-all text-sm">{setup.secret}</code><CodeInput code={code} setCode={setCode} /><div className="flex flex-wrap gap-2"><Button disabled={busy || code.length !== 6} onClick={verify}>Verify & enable</Button><Button variant="outline" disabled={busy} onClick={() => void act(async () => { const r = await supabase.auth.mfa.unenroll({ factorId: setup.id }); if (r.error) throw r.error; setSetup(null); setCode(""); })}>Cancel setup</Button></div></div>}
    {status?.required && !setup && <div className="space-y-3"><CodeInput code={code} setCode={setCode} /><Button disabled={busy || code.length !== 6} onClick={verify}>Verify this session</Button></div>}
    {status?.factors.map(f => <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><span className="text-sm">Verified authenticator</span><Button variant="outline" disabled={busy || status.required} onClick={() => { if (window.confirm("Remove this authenticator from your account?")) void act(async () => { const r = await supabase.auth.mfa.unenroll({ factorId: f.id }); if (r.error) throw r.error; setMessage("Authenticator removed from your account."); }); }}>Remove authenticator</Button></div>)}
    {!setup && status && <Button disabled={busy} onClick={enroll}>Set up authenticator</Button>}
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </CardContent></Card>;
}

export function AccountMfaGate({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null), [error, setError] = useState(false);
  const [code, setCode] = useState(""), [busy, setBusy] = useState(false);
  const [owner, setOwner] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try { const next = await accountMfaStatus(); if (active) { setStatus(next); setOwner(userId); setError(false); } }
      catch { if (active) { setStatus(null); setError(true); } }
    };
    void refresh();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => queueMicrotask(() => void refresh()));
    return () => { active = false; subscription.unsubscribe(); };
  }, [userId]);
  if (status && owner === userId && !status.required) return <>{children}</>;
  return <div className="mx-auto max-w-md p-6"><Card><CardHeader><CardTitle>Account verification</CardTitle><CardDescription>{error ? "Your account verification could not be checked. Reconnect and reload." : !status || owner !== userId ? "Checking your account…" : "Enter the code from your verified authenticator to continue."}</CardDescription></CardHeader><CardContent className="space-y-4">
    {status?.required && owner === userId && <><CodeInput code={code} setCode={setCode} /><Button disabled={busy || code.length !== 6} onClick={async () => { setBusy(true); setMessage(""); try { await verifyAccountMfa(status.factors[0].id, code); setStatus(await accountMfaStatus()); setCode(""); } catch { setMessage("Code not verified. Check your authenticator and try again."); } finally { setBusy(false); } }}>Verify & continue</Button></>}
    {error && <Button onClick={() => window.location.reload()}>Reload verification</Button>}
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    <Button variant="ghost" onClick={() => void supabase.auth.signOut()}>Sign out</Button>
  </CardContent></Card></div>;
}