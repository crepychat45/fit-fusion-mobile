import { useState } from "react";
import { Apple, ChefHat, Download, Plus, Trash2, Utensils, RefreshCw } from "lucide-react";
import { MobileNav } from "@/components/mobile-nav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { recipes } from "@/data/nutrition-recipes";
import { useNutritionLog, legacyMeals } from "@/hooks/use-nutrition-log";
import { mealSchema, nutritionTotals } from "@/lib/nutrition";
import { dayKey } from "@/lib/workout-history";

export default function NutritionPage() {
  const [date, setDate] = useState(dayKey(new Date()));
  const { logs, loading, error, refresh, add, remove, importLegacy } = useNutritionLog(date);
  const [meal, setMeal] = useState("Breakfast");
  const [food, setFood] = useState("");
  const [fields, setFields] = useState({ calories: "", protein: "", carbs: "", fat: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [legacyCount] = useState(() => legacyMeals().length);
  const totals = nutritionTotals(logs);
  const perform = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true); setMessage("");
    try { await action(); setMessage(success); }
    catch (failure) { setMessage(failure instanceof Error ? failure.message : "Could not save changes. Try again."); }
    finally { setBusy(false); }
  };
  const exportMeals = () => {
    const csv = [["Date", "Meal", "Food", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)"], ...logs.map(log => [log.consumed_on, log.meal, log.food, log.calories, log.protein ?? "", log.carbs ?? "", log.fat ?? ""])]
      .map(row => row.map(value => `"${String(value).replace(/^[=+@-]/, "'$&").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `nutrition-${date}.csv`; link.click(); URL.revokeObjectURL(url);
  };
  return <div className="min-h-dvh bg-background pb-28 text-foreground">
    <header className="border-b border-border bg-muted/30 px-4 py-8"><div className="mx-auto flex max-w-5xl items-center gap-4"><Apple className="h-9 w-9 text-primary" /><div><p className="text-sm font-semibold text-primary">FITXFUSION</p><h1 className="text-3xl font-bold">Nutrition</h1></div></div></header>
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <Tabs defaultValue="logger">
        <TabsList><TabsTrigger value="logger"><Utensils className="mr-2 h-4 w-4" />Meals</TabsTrigger><TabsTrigger value="recipes"><ChefHat className="mr-2 h-4 w-4" />Recipes</TabsTrigger></TabsList>
        <TabsContent value="logger" className="space-y-5 pt-4">
          <div className="flex flex-wrap items-end gap-3"><div><Label htmlFor="meal-date">Meal date</Label><Input id="meal-date" type="date" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); }} /></div><Button variant="outline" disabled={!logs.length} onClick={exportMeals}><Download className="mr-2 h-4 w-4" />Export CSV</Button><Button variant="ghost" size="icon" aria-label="Refresh meals" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button></div>
          {error && <p role="alert" className="text-sm text-destructive">Your meals could not be loaded. Check your connection and refresh.</p>}
          {message && <p role="status" className="border-l-2 border-primary bg-muted/30 p-3 text-sm">{message}</p>}
          {legacyCount > 0 && <div className="flex flex-wrap items-center gap-3 border-y border-border py-3"><p className="text-sm">{legacyCount} saved meals on this device</p><Button variant="outline" disabled={busy} onClick={() => void perform(importLegacy, "Device meals imported to your account. Existing entries were not duplicated.")}>Import to this account</Button></div>}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Daily nutrition totals">
            <Card><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Calories</p><p className="mt-2 text-2xl font-bold">{loading ? "—" : totals.calories.toFixed(0)} <span className="text-xs font-normal">kcal</span></p></CardContent></Card>
            {(["protein", "carbs", "fat"] as const).map(key => <Card key={key}><CardContent className="pt-5"><p className="text-xs capitalize text-muted-foreground">{key}</p><p className="mt-2 text-2xl font-bold">{loading ? "—" : totals[key].grams.toFixed(1)} <span className="text-xs font-normal">g</span></p>{totals[key].missing > 0 && <p className="mt-1 text-xs text-muted-foreground">Not recorded for {totals[key].missing} meal(s)</p>}</CardContent></Card>)}
          </section>
          <section className="border-y border-border py-5"><h2 className="mb-4 text-xl font-semibold">Log a meal</h2><form className="space-y-4" onSubmit={event => {
            event.preventDefault(); const parsed = mealSchema.safeParse({ consumed_on: date, meal, food, ...fields });
            if (!parsed.success) { setMessage("Enter a food name, a valid date, and non-negative nutrition values. Calories are required; macros are optional."); return; }
            void perform(async () => { await add(parsed.data); setFood(""); setFields({ calories: "", protein: "", carbs: "", fat: "" }); }, "Meal saved to your account.");
          }}>
            <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="meal-type">Meal</Label><Select value={meal} onValueChange={setMeal}><SelectTrigger id="meal-type"><SelectValue /></SelectTrigger><SelectContent>{["Breakfast", "Lunch", "Dinner", "Snack"].map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="food-name">Food and portion</Label><Input id="food-name" value={food} onChange={event => setFood(event.target.value)} maxLength={200} required placeholder="e.g. Dal, one bowl" /></div></div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{(["calories", "protein", "carbs", "fat"] as const).map(key => <div className="space-y-2" key={key}><Label htmlFor={`food-${key}`} className="capitalize">{key}{key !== "calories" ? " (g)" : " (kcal)"}</Label><Input id={`food-${key}`} type="number" min="0" max={key === "calories" ? 20000 : 2000} step="0.1" required={key === "calories"} value={fields[key]} onChange={event => setFields({ ...fields, [key]: event.target.value })} /></div>)}</div>
            <Button type="submit" disabled={busy || loading}><Plus className="mr-2 h-4 w-4" />{busy ? "Saving…" : "Save meal"}</Button>
          </form></section>
          <section><h2 className="mb-3 text-xl font-semibold">Meals for {date}</h2>{loading ? <p role="status" className="text-muted-foreground">Loading meals…</p> : logs.length === 0 ? <p className="py-5 text-sm text-muted-foreground">No meals recorded for this day.</p> : <div className="divide-y divide-border">{logs.map(log => <div key={log.id} className="flex items-center gap-3 py-4"><div className="min-w-0 flex-1"><Badge variant="outline">{log.meal}</Badge><p className="mt-2 break-words font-medium">{log.food}</p><p className="mt-1 text-sm text-muted-foreground">{log.calories} kcal · Protein {log.protein == null ? "not recorded" : `${log.protein}g`} · Carbs {log.carbs == null ? "not recorded" : `${log.carbs}g`} · Fat {log.fat == null ? "not recorded" : `${log.fat}g`}</p></div><Button variant="ghost" size="icon" aria-label={`Delete ${log.food}`} disabled={busy} onClick={() => void perform(() => remove(log.id), "Meal removed from your account.")}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>)}</div>}</section>
        </TabsContent>
        <TabsContent value="recipes" className="pt-4"><p className="mb-4 text-sm text-muted-foreground">Recipe nutrition values are estimates, not verified food-label measurements. Portions and ingredients affect the totals.</p><div className="grid gap-4 md:grid-cols-2">{recipes.map(recipe => <Card key={recipe.id}><CardHeader><CardTitle className="text-lg">{recipe.name}</CardTitle><p className="text-sm text-muted-foreground">~{recipe.calories} kcal · ~{recipe.protein}g protein · {recipe.prepTime}</p></CardHeader><CardContent className="space-y-4"><ul className="list-inside list-disc text-sm">{recipe.ingredients.map(ingredient => <li key={ingredient}>{ingredient}</li>)}</ul><p className="text-sm text-muted-foreground">{recipe.instructions}</p></CardContent></Card>)}</div></TabsContent>
      </Tabs>
    </main><MobileNav />
  </div>;
}
