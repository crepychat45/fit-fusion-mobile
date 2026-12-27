import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Fingerprint, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { biometricSupported, callAdminUnlock, unlockWithBiometric, type AdminReply } from "@/lib/admin-unlock";
import { AdminBiometricDialog } from "@/components/admin/admin-biometric-dialog";

/**
 * Second step for the admin area, opened by either the admin password or a
 * registered device biometric. Both are checked on the server, which records a
 * short-lived unlock; the database's admin permissions require that unlock, so
 * nothing stored in this browser can open the admin area.
 */
type Reply = AdminReply;
const callUnlock = callAdminUnlock;

export const AdminPasswordGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "locked" | "unlocked">("checking");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [biometrics, setBiometrics] = useState(0);
  const canUseBiometric = biometricSupported();

  const apply = useCallback((reply: Reply) => {
    setNeedsSetup(reply.configured === false || reply.code === "not_configured");
    if (typeof reply.biometrics === "number") setBiometrics(reply.biometrics);
    if (reply.unlocked && reply.expiresAt) {
      setExpiresAt(reply.expiresAt);
      setState("unlocked");
      setError("");
    } else {
      setExpiresAt(null);
      setState("locked");
      setError(reply.error ?? "");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    callUnlock({ action: "status" }).then((reply) => {
      if (!cancelled) apply(reply);
    });
    return () => {
      cancelled = true;
    };
  }, [apply]);

  // Return to the password screen the moment the server-side unlock expires.
  useEffect(() => {
    if (state !== "unlocked" || !expiresAt) return;
    const ms = Math.max(0, new Date(expiresAt).getTime() - Date.now());
    const timer = window.setTimeout(() => {
      setState("locked");
      setExpiresAt(null);
      setError("Your admin session ended. Enter the password again.");
    }, Math.min(ms, 2_000_000_000));
    return () => window.clearTimeout(timer);
  }, [state, expiresAt]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || needsSetup || !value) return;
    setBusy(true);
    setError("");
    const reply = await callUnlock({ action: "unlock", password: value });
    setValue("");
    setBusy(false);
    apply(reply);
  };

  const unlockBiometric = async () => {
    if (busy || needsSetup) return;
    setBusy(true);
    setError("");
    const reply = await unlockWithBiometric();
    setBusy(false);
    apply(reply);
  };

  const refreshBiometrics = async () => {
    const reply = await callUnlock({ action: "status" });
    if (typeof reply.biometrics === "number") setBiometrics(reply.biometrics);
  };

  const recheck = async () => {
    setBusy(true);
    apply(await callUnlock({ action: "status" }));
    setBusy(false);
  };

  const lock = async () => {
    setBusy(true);
    const reply = await callUnlock({ action: "lock" });
    setBusy(false);
    if (reply.error) {
      setError(reply.error);
      return;
    }
    setState("locked");
    setExpiresAt(null);
  };

  if (state === "checking") {
    return (
      <div className="min-h-screen space-y-4 bg-background p-6" aria-busy="true">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  if (state === "unlocked") {
    return (
      <>
        <div className="flex flex-wrap items-center justify-end gap-2 bg-background px-4 pt-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <AdminBiometricDialog onChanged={refreshBiometrics} />
          <Button type="button" variant="outline" size="sm" onClick={lock} disabled={busy}>
            <Lock className="mr-2 h-4 w-4" />
            Lock admin
          </Button>
        </div>
        {children}
      </>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="liquid-glass w-full max-w-sm space-y-4 rounded-3xl border border-border/40 p-8 text-center"
      >
        <ShieldCheck className="mx-auto h-9 w-9 text-primary" />
        <div>
          <h1 className="text-xl font-bold">Admin Control Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {needsSetup ? "Admin access needs setup. After the app owner updates the admin password, check again." : "Unlock with the admin password or this device's biometric. Access locks again after 30 minutes."}
          </p>
        </div>
        <div className="relative">
          <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="password"
            autoFocus
            autoComplete="off"
            className="pl-9"
            placeholder="Admin password"
            aria-label="Admin password"
            disabled={busy || needsSetup}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
            }}
          />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy || needsSetup || !value}>
          {busy ? "Checking…" : "Unlock with password"}
        </Button>
        <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
        </div>
        <Button type="button" variant="secondary" className="w-full" onClick={unlockBiometric} disabled={busy || needsSetup || !canUseBiometric || biometrics === 0}>
          <Fingerprint className="mr-2 h-4 w-4" />
          Unlock with biometrics
        </Button>
        {!needsSetup && (!canUseBiometric || biometrics === 0) && (
          <p className="text-xs text-muted-foreground">
            {!canUseBiometric
              ? "This browser does not support biometric unlock."
              : "No biometric is registered for this site yet. Unlock with the password once, then choose Biometric unlock → Register this device."}
          </p>
        )}
        <Button type="button" variant="outline" className="w-full" onClick={recheck} disabled={busy}>
          Check again
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => navigate("/")}>
          Back to app
        </Button>
      </motion.form>
    </div>
  );
};

export default AdminPasswordGate;
