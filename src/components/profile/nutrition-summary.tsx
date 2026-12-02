import { Link } from "react-router-dom";
import { Apple, Droplet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNutritionLog } from "@/hooks/use-nutrition-log";
import { nutritionTotals } from "@/lib/nutrition";
import { useLiveHealth } from "@/hooks/use-live-health";

export function NutritionSummary({ targetKcal }: { targetKcal?: number }) {
  const { logs, loading, error } = useNutritionLog();
  const { waterMl, addWater } = useLiveHealth();
  const totals = nutritionTotals(logs);
  return <Card className="border-border/30 bg-card/60"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Apple className="h-4 w-4 text-primary" />Nutrition today</CardTitle></CardHeader><CardContent className="space-y-4">
    {error ? <p role="alert" className="text-sm text-destructive">Meals are unavailable. Open Nutrition to retry.</p> : <><p className="text-2xl font-bold">{loading ? "—" : Math.round(totals.calories)} <span className="text-sm font-normal text-muted-foreground">{targetKcal ? `/ ${targetKcal}` : ""} kcal</span></p><div className="grid grid-cols-3 gap-3">{(["protein", "carbs", "fat"] as const).map(key => <div key={key}><p className="text-xs capitalize text-muted-foreground">{key}</p><p className="text-sm font-semibold">{loading ? "—" : totals[key].grams.toFixed(1)}g</p>{totals[key].missing > 0 && <p className="text-xs text-muted-foreground">Some values unrecorded</p>}</div>)}</div></>}
    <div className="border-t border-border pt-3"><p className="flex items-center gap-2 text-sm"><Droplet className="h-4 w-4 text-primary" />Water logged: {waterMl} ml</p><div className="mt-3 flex flex-wrap gap-2">{[100, 250, 500].map(amount => <Button key={amount} variant="outline" size="sm" onClick={() => addWater(amount)}>+{amount} ml</Button>)}</div></div>
    <Button variant="outline" className="w-full" asChild><Link to="/nutrition">Open meal log</Link></Button>
  </CardContent></Card>;
}
export default NutritionSummary;
