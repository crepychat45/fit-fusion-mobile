import { useState } from "react";
import { History, RefreshCw, LogOut } from "lucide-react";
import { useSecurityEvents } from "@/hooks/use-body-strength";
import { supabase } from "@/integrations/supabase/client";
import { SECURITY_EVENT_LABELS, recordSecurityEvent, type SecurityEventKind } from "@/lib/security-events";
import { Button } from "@/components/ui/button";

export function SecurityActivity() {
  const [limit, setLimit] = useState(10);
  const { events, loading, error, signedIn, refresh } = useSecurityEvents(limit);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const signOutOthers = async () => {
    if (!window.confirm("Sign out other devices? Existing access tokens may remain valid until they expire.")) return;
    setBusy(true); setMessage("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      await recordSecurityEvent("other_devices_signed_out");
      await refresh();
      setMessage("Other sessions revoked. Existing access tokens remain valid until they expire.");
    } catch { setMessage("Other sessions could not be revoked. Reconnect and try again."); }
    finally { setBusy(false); }
  };
  return <section className="space-y-4 border-y border-border py-5" aria-label="Security activity">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-semibold"><History className="h-5 w-5 text-primary" />Security activity</h2><Button variant="ghost" size="icon" aria-label="Refresh security activity" disabled={loading} onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button></div>
    <p className="text-xs text-muted-foreground">Activity reported by this app, not a complete server audit or a list of active devices. Device names are browser-reported.</p>
    {loading ? <p role="status">Loading activity…</p> : error ? <p role="alert" className="text-destructive">Unable to load security activity.</p> : !events.length ? <p className="text-sm text-muted-foreground">No activity recorded yet.</p> : <ul className="divide-y divide-border">{events.map(event => <li key={event.id} className="py-3"><p className="font-medium">{SECURITY_EVENT_LABELS[event.kind as SecurityEventKind] ?? "Account activity"}</p><p className="mt-1 break-words text-sm text-muted-foreground">{event.device || "Unknown device"} · {new Date(event.created_at).toLocaleString()}</p></li>)}</ul>}
    {events.length === limit && limit < 100 && <Button variant="outline" onClick={() => setLimit(l => l + 10)}>Older activity</Button>}
    <Button variant="outline" disabled={!signedIn || busy} onClick={() => void signOutOthers()}><LogOut className="mr-2 h-4 w-4" />{busy ? "Revoking…" : "Sign out other devices"}</Button>{message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </section>;
}
