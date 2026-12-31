import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { callAdminUnlock, type AdminReply } from "@/lib/admin-unlock";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function AdminSecurityPanel() {
  const [reply, setReply] = useState<AdminReply | null>(null);
  const refresh = async () => setReply(await callAdminUnlock({ action: "status" }));
  useEffect(() => {
    void refresh(); window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return <Card><CardHeader><CardTitle>Admin security</CardTitle><CardDescription>Admin permissions and every unlock are verified by the server. Password and registered device biometrics remain separate from account MFA.</CardDescription></CardHeader><CardContent className="space-y-3">
    <p role="status" aria-label="Admin security status" className="text-sm">{!reply ? "Checking admin access…" : reply.error ? "Admin status unavailable or this account does not have access." : reply.configured === false ? "Admin access needs setup." : reply.unlocked ? `Server-verified unlock until ${new Date(reply.expiresAt!).toLocaleTimeString()}` : "Admin access is locked."}</p>
    <p className="text-sm text-muted-foreground">Register or remove a biometric device inside the Admin panel after a verified unlock. No browser setting can grant administrator access.</p>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void refresh()}>Check admin status</Button><Button asChild><Link to="/admin">Open verified Admin panel</Link></Button>{reply?.unlocked && <Button variant="outline" onClick={async () => { const result = await callAdminUnlock({ action: "lock" }); setReply(result); }}>Lock admin access</Button>}</div>
  </CardContent></Card>;
}