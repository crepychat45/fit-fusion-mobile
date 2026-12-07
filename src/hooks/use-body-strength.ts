import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEnhancedAuth } from "@/hooks/use-enhanced-auth";
import { bodyRecordSchema, legacyBodyRecords, strengthSetSchema, type BodyRecordInput, type StrengthSetInput } from "@/lib/body-strength";

type Table = "body_records" | "strength_logs" | "security_events";

/** Refreshes a query when the signed-in account's rows change on any device. */
function useLiveRefresh(table: Table, userId: string | undefined) {
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => void client.invalidateQueries({ queryKey: [table, userId] }), 150); };
    const channel = supabase.channel(`${table}:${userId}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table, filter: `user_id=eq.${userId}` }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [client, table, userId]);
  return () => client.invalidateQueries({ queryKey: [table, userId] });
}

const live = { staleTime: 10000, refetchOnWindowFocus: true, refetchOnReconnect: true, refetchInterval: 30000 } as const;

export function useBodyRecords() {
  const { user, loading: authLoading } = useEnhancedAuth();
  const userId = user?.id;
  const invalidate = useLiveRefresh("body_records", userId);
  const query = useQuery({
    queryKey: ["body_records", userId], enabled: Boolean(userId) && !authLoading, ...live,
    queryFn: async ({ signal }) => {
      const all = [];
      for (let start = 0; ; start += 500) {
        const { data, error } = await supabase.from("body_records").select("*").eq("user_id", userId ?? "")
          .order("recorded_on", { ascending: false }).order("created_at", { ascending: false }).order("id")
          .range(start, start + 499).abortSignal(signal);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < 500) break;
      }
      return all;
    },
  });
  const add = async (input: BodyRecordInput) => {
    if (!userId) throw new Error("Sign in to save body records");
    const valid = bodyRecordSchema.parse(input);
    const { error } = await supabase.from("body_records").insert({ ...valid, recorded_on: valid.recorded_on, user_id: userId });
    if (error) throw new Error("Record was not saved. Check your connection and try again.");
    await invalidate();
  };
  const remove = async (id: string) => {
    if (!userId) throw new Error("Sign in to remove body records");
    const { data, error } = await supabase.from("body_records").delete().eq("id", id).eq("user_id", userId).select("id");
    if (error || !data?.length) throw new Error("Record was not removed. Refresh and try again.");
    await invalidate();
  };
  const importLegacy = async () => {
    if (!userId) throw new Error("Sign in to import records");
    const records = legacyBodyRecords();
    for (let offset = 0; offset < records.length; offset += 100) {
      const { error } = await supabase.from("body_records").upsert(
        records.slice(offset, offset + 100).map(record => ({ ...record, recorded_on: record.recorded_on, user_id: userId })),
        { onConflict: "user_id,legacy_key", ignoreDuplicates: true });
      if (error) throw new Error("Import paused. Retry to continue without duplicates.");
    }
    await invalidate();
    return records.length;
  };
  return { records: query.data ?? [], loading: authLoading || (Boolean(userId) && query.isPending), error: query.error, signedIn: Boolean(userId), add, remove, importLegacy };
}

export function useStrengthLog() {
  const { user, loading: authLoading } = useEnhancedAuth();
  const userId = user?.id;
  const invalidate = useLiveRefresh("strength_logs", userId);
  const query = useQuery({
    queryKey: ["strength_logs", userId], enabled: Boolean(userId) && !authLoading, ...live,
    queryFn: async ({ signal }) => {
      const all = [];
      for (let start = 0; ; start += 500) {
        const { data, error } = await supabase.from("strength_logs").select("*").eq("user_id", userId ?? "")
          .order("performed_on", { ascending: false }).order("created_at", { ascending: false }).order("id")
          .range(start, start + 499).abortSignal(signal);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < 500) break;
      }
      return all;
    },
  });
  const add = async (input: StrengthSetInput) => {
    if (!userId) throw new Error("Sign in to save sets");
    const valid = strengthSetSchema.parse(input);
    const { error } = await supabase.from("strength_logs").insert({ performed_on: valid.performed_on, exercise: valid.exercise, weight_kg: valid.weight_kg, reps: valid.reps, user_id: userId });
    if (error) throw new Error("Set was not saved. Check your connection and try again.");
    await invalidate();
  };
  const remove = async (id: string) => {
    if (!userId) throw new Error("Sign in to remove sets");
    const { data, error } = await supabase.from("strength_logs").delete().eq("id", id).eq("user_id", userId).select("id");
    if (error || !data?.length) throw new Error("Set was not removed. Refresh and try again.");
    await invalidate();
  };
  return { sets: query.data ?? [], loading: authLoading || (Boolean(userId) && query.isPending), error: query.error, signedIn: Boolean(userId), add, remove };
}

export function useSecurityEvents(limit = 30) {
  const { user, loading: authLoading } = useEnhancedAuth();
  const userId = user?.id;
  const invalidate = useLiveRefresh("security_events", userId);
  const query = useQuery({
    queryKey: ["security_events", userId, limit], enabled: Boolean(userId) && !authLoading, ...live,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from("security_events").select("id, kind, device, created_at").eq("user_id", userId ?? "")
        .order("created_at", { ascending: false }).limit(limit).abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    },
  });
  return { events: query.data ?? [], loading: authLoading || (Boolean(userId) && query.isPending), error: query.error, signedIn: Boolean(userId), refresh: invalidate };
}
