import React, { useCallback, useEffect, useState } from "react";
import { Fingerprint, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  biometricDeviceReady, biometricSupported, callAdminUnlock, deviceLabel, registerBiometric, type AdminBiometricItem,
} from "@/lib/admin-unlock";

const day = (value: string | null) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never");

/** Register or remove the device biometrics that can unlock the admin area. Only reachable while unlocked. */
export const AdminBiometricDialog: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminBiometricItem[] | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [label, setLabel] = useState(() => deviceLabel(navigator.userAgent));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const supported = biometricSupported();

  const load = useCallback(async () => {
    const reply = await callAdminUnlock({ action: "biometric-list" });
    if (reply.items) {
      setItems(reply.items);
      setError("");
    } else {
      setItems([]);
      setError(reply.error ?? "Registered devices could not be loaded.");
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setItems(null);
    setNotice("");
    void load();
    if (supported) void biometricDeviceReady().then(setReady);
    else setReady(false);
  }, [open, load, supported]);

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !label.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    const reply = await registerBiometric(label.trim());
    setBusy(false);
    if (!reply.registered) {
      setError(reply.error ?? "This device could not be registered.");
      return;
    }
    setNotice("Registered. This device can now unlock the admin area on this site.");
    await load();
    onChanged?.();
  };

  const remove = async (id: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    const reply = await callAdminUnlock({ action: "biometric-remove", id });
    setBusy(false);
    if (!reply.removed) {
      setError(reply.error ?? "This device could not be removed.");
      return;
    }
    await load();
    onChanged?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Fingerprint className="mr-2 h-4 w-4" />
          Biometric unlock
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Biometric unlock</DialogTitle>
          <DialogDescription>
            Register this device's fingerprint, face or screen lock to open the admin area without typing the password. The check is confirmed on the server each time, and works only on the site and device where it was registered.
          </DialogDescription>
        </DialogHeader>

        <section aria-label="Registered devices" className="space-y-2">
          <h3 className="text-sm font-medium">Registered devices</h3>
          {items === null ? (
            <Skeleton className="h-14 w-full rounded-lg" />
          ) : items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">No device is registered yet.</p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                  <Fingerprint className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.thisSite ? "This site" : "Another site"} · Added {day(item.createdAt)} · Last used {day(item.lastUsedAt)}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item.label}`} disabled={busy} onClick={() => remove(item.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <form onSubmit={register} className="space-y-3 border-t border-border pt-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-biometric-label">Device name</Label>
            <Input id="admin-biometric-label" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} disabled={busy || ready === false} />
          </div>
          {ready === false && (
            <p className="text-sm text-muted-foreground">
              {supported ? "This device reports no fingerprint, face or screen lock the browser can use, so it cannot be registered." : "This browser does not support biometric unlock."}
            </p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
          <Button type="submit" className="w-full" disabled={busy || ready !== true || !label.trim()}>
            <Fingerprint className="mr-2 h-4 w-4" />
            {busy ? "Waiting for this device…" : "Register this device"}
          </Button>
          <p className="text-xs text-muted-foreground">Changing the admin password removes every registered device, so each admin registers again afterwards.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AdminBiometricDialog;
