import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEnhancedAuth } from "@/hooks/use-enhanced-auth";
import { mealSchema, type MealInput } from "@/lib/nutrition";
import { dayKey } from "@/lib/workout-history";
import { readJson } from "@/lib/safe-storage";

export function legacyMeals() {
  const raw = readJson<unknown>("food-logs", []);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(value => {
    if (!value || typeof value !== "object") return [];
    const entry = value as Record<string, unknown>;
    const parsed = mealSchema.safeParse({ ...entry, consumed_on: entry.date, carbs: null, fat: null });
    return parsed.success && typeof entry.id === "string" ? [{ ...parsed.data, legacy_key: `food-logs:${entry.id}` }] : [];
  });
}

export function useNutritionLog(date = dayKey(new Date())) {
  const { user, loading: authLoading } = useEnhancedAuth();
  const userId = user?.id;
  const client = useQueryClient();
  const key = ["nutrition", userId, date];
  const query = useQuery({
    queryKey: key, enabled: Boolean(userId) && !authLoading, staleTime: 10000,
    refetchOnWindowFocus: true, refetchOnReconnect: true, refetchInterval: 30000,
    queryFn: async ({ signal }) => {
      const all = [];
      for (let start = 0; ; start += 500) {
        const { data, error } = await supabase.from("nutrition_logs").select("*").eq("user_id", userId ?? "")
          .eq("consumed_on", date).order("created_at", { ascending: false }).order("id")
          .range(start, start + 499).abortSignal(signal);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < 500) break;
      }
      return all;
    },
  });
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => void client.invalidateQueries({ queryKey: ["nutrition", userId] }), 150); };
    const channel = supabase.channel(`nutrition:${userId}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "nutrition_logs", filter: `user_id=eq.${userId}` }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [client, userId]);
  const invalidate = () => client.invalidateQueries({ queryKey: ["nutrition", userId] });
  const add = async (input: MealInput) => {
    if (!userId) throw new Error("Sign in to save meals");
    const valid = mealSchema.parse(input);
    const { error } = await supabase.from("nutrition_logs").insert({ ...valid, calories: Number(valid.calories), user_id: userId });
    if (error) throw new Error("Meal was not saved. Check your connection and try again.");
    await invalidate();
  };
  const remove = async (id: string) => {
    if (!userId) throw new Error("Sign in to remove meals");
    const { data, error } = await supabase.from("nutrition_logs").delete().eq("id", id).eq("user_id", userId).select("id");
    if (error || !data?.length) throw new Error("Meal was not removed. Refresh and try again.");
    await invalidate();
  };
  const importLegacy = async () => {
    if (!userId) throw new Error("Sign in to import meals");
    const meals = legacyMeals();
    for (let offset = 0; offset < meals.length; offset += 100) {
      const { error } = await supabase.from("nutrition_logs").upsert(meals.slice(offset, offset + 100).map(meal => ({ ...meal, calories: Number(meal.calories), user_id: userId })), { onConflict: "user_id,legacy_key", ignoreDuplicates: true });
      if (error) throw new Error("Import paused. Retry to safely continue without duplicate meals.");
    }
    await invalidate();
  };
  return { logs: query.data ?? [], loading: authLoading || (Boolean(userId) && query.isPending), error: query.error, refresh: query.refetch, add, remove, importLegacy };
}