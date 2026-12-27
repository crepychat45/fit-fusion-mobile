import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { FunctionsHttpError } from "@supabase/supabase-js";

/**
 * Second step for the admin area. The password is checked on the server, which
 * records a short-lived unlock; the database's admin permissions require that
 * unlock, so nothing stored in this browser can open the admin area.
 */
type Reply = { unlocked?: boolean; configured?: boolean; code?: string; expiresAt?: string | null; error?: string };

async function callUnlock(body: { action: "status" | "unlock" | "lock"; password?: string }): Promise<Reply> {
  const { data, error } = await supabase.functions.invoke("admin-unlock", { body });
  if (!error) return (data ?? {}) as Reply;
  if (error instanceof FunctionsHttpError) {
    const detail = (await error.context.json().catch(() => null)) as Reply | null;
    return { ...detail, error: detail?.error ?? "The admin password could not be checked." };
  }
  return { error: "The admin password could not be checked. Check your connection and try again." };
}

export const AdminPasswordGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "locked" | "unlocked">("checking");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  const apply = useCallback((reply: Reply) => {
    setNeedsSetup(reply.configured === false || reply.code === "not_configured");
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
        <div className="flex items-center justify-end gap-2 bg-background px-4 pt-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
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
            {needsSetup ? "Admin access needs setup. After the app owner updates the admin password, check again." : "Enter the admin password to continue. Access locks again after 30 minutes."}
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
          {busy ? "Checking…" : "Unlock"}
        </Button>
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
