import { useSearchParams } from "react-router-dom";
import { MobileNav } from "@/components/mobile-nav";
import { BodyRecordPanel } from "@/components/body/body-record-panel";
import { StrengthLogPanel } from "@/components/body/strength-log-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Scale, Dumbbell } from "lucide-react";

export default function ProgressTrackerPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "strength" ? "strength" : "body";
  return <div className="min-h-screen bg-background pb-28"><header className="border-b border-border px-4 pb-6 pt-10"><div className="mx-auto max-w-5xl"><p className="text-sm font-medium text-primary">FitXFusion</p><h1 className="mt-2 text-3xl font-bold">Body & strength</h1></div></header>
    <main className="mx-auto max-w-5xl px-4 py-6"><Tabs value={tab} onValueChange={value => setParams(p => { p.set("tab", value); return p; })}><TabsList className="mb-6 grid w-full grid-cols-2"><TabsTrigger value="body"><Scale className="mr-2 h-4 w-4" />Body records</TabsTrigger><TabsTrigger value="strength"><Dumbbell className="mr-2 h-4 w-4" />Strength log</TabsTrigger></TabsList><TabsContent value="body"><BodyRecordPanel /></TabsContent><TabsContent value="strength"><StrengthLogPanel /></TabsContent></Tabs></main><MobileNav /></div>;
}
