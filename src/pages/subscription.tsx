import { lazy, Suspense, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Check, CreditCard, Crown, ExternalLink, LockKeyhole, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MobileNav } from "@/components/mobile-nav";
import { useSubscription, type PlanId, type BillingCycle } from "@/hooks/use-subscription";
import { planBenefits, MEMBER_TOOLS, hasMemberTool, type MemberTool } from "@/lib/premium-access";
import { PLAN_CATALOG as plans, formatINR as inr, yearlySavings } from "@/lib/plan-catalog";

const MemberTools = lazy(() => import("@/components/member-tools").then(module => ({ default: module.MemberTools })));

export default function SubscriptionPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { subscription, plan, isPremium, userId, loading, syncing, error, refresh } = useSubscription();
  const [tab, setTab] = useState("plans");
  const [cycle, setCycle] = useState<BillingCycle>("yearly");
  const [selection, setSelection] = useState<{ id: PlanId; cycle: BillingCycle } | null>(null);
  const selected = plans.find(p => p.id === selection?.id);
  const current = plans.find(p => p.id === plan);
  // The router's own position tells us if an earlier app screen exists; the
  // browser's history length also counts pages outside the app, so it can't.
  const goBack = () => {
    if (tab === "checkout") { setTab("plans"); return; }
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (index > 0) navigate(-1); else navigate("/", { replace: true });
  };
  const select = (id: PlanId) => { setSelection({ id, cycle }); setTab("checkout"); };

  return <div className="min-h-screen bg-background pb-28 text-foreground">
    <header className="border-b border-border bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-7 flex items-center justify-between gap-4">
          <Button variant="ghost" size="sm" onClick={goBack}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
          <Badge variant="outline"><ShieldCheck className="mr-2 h-3 w-3" />Verified membership</Badge>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div><div className="mb-3 flex items-center gap-2 text-primary"><Crown className="h-6 w-6" /><span className="text-sm font-semibold">FITXFUSION</span></div><h1 className="text-4xl font-bold sm:text-5xl">Premium</h1><p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">More insight into the training you actually do. Choose the member tools that fit your routine.</p></div>
          {isPremium && current && <Badge variant="secondary" className="px-3 py-2"><BadgeCheck className="mr-2 h-4 w-4" />{current.name} active</Badge>}
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {params.get("checkout") === "success" && <div role="status" className="rounded-lg border border-border bg-muted/40 p-4 text-sm">{isPremium ? "Your verified membership is active." : "Checking your membership. A checkout return alone does not confirm payment."}<Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={syncing} className="ml-2"><RefreshCw className="mr-2 h-4 w-4" />Check status</Button></div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm"><p>{error}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void refresh()} disabled={syncing}>Retry verification</Button></div>}
      <Tabs value={tab === "members" && !isPremium ? "plans" : tab} onValueChange={setTab}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="checkout" disabled={!selection}><CreditCard className="mr-2 h-4 w-4" />Checkout</TabsTrigger>
          <TabsTrigger value="manage">My subscription</TabsTrigger>
          {isPremium && <TabsTrigger value="members"><Sparkles className="mr-2 h-4 w-4" />Member tools</TabsTrigger>}
        </TabsList>
        <TabsContent value="plans" className="mt-6 space-y-7">
          <div role="status" className="border-l-2 border-primary bg-muted/30 px-4 py-3"><p className="font-medium">Online payments are unavailable</p><p className="mt-1 text-sm text-muted-foreground">No payment service is connected. You can review an order, but no money will be collected and no plan will be activated.</p></div>
          <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-semibold">Choose your plan</h2><Tabs value={cycle} onValueChange={v => setCycle(v as BillingCycle)}><TabsList><TabsTrigger value="monthly">Monthly</TabsTrigger><TabsTrigger value="yearly">Yearly</TabsTrigger></TabsList></Tabs></div>
          <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map(p => <Card key={p.id} className={p.id === "pro" ? "flex flex-col border-primary/50 bg-primary/5" : "flex flex-col bg-card/70 backdrop-blur-lg"}>
              <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-xl">{p.name}</CardTitle>{p.id === "pro" && <Badge variant="secondary">Recommended</Badge>}</div><p className="text-sm text-muted-foreground">{p.tagline}</p><div className="pt-3"><span className="text-3xl font-bold">{inr(p[cycle])}</span><span className="ml-1 text-xs text-muted-foreground">/{cycle === "monthly" ? "month" : "year"}</span>{cycle === "yearly" && <p className="mt-2 text-xs text-primary">Save {inr(yearlySavings(p).amount)} ({yearlySavings(p).percent}%) vs monthly</p>}</div></CardHeader>
              <CardContent className="flex flex-1 flex-col"><ul className="mb-6 space-y-2 text-sm">{planBenefits(p.id).map(benefit => <li key={benefit} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{benefit}</span></li>)}</ul><Button variant={p.id === "pro" ? "default" : "outline"} className="mt-auto w-full" disabled={loading || plan === p.id} onClick={() => select(p.id)}>{plan === p.id ? "Current plan" : `Choose ${p.name}`}</Button></CardContent>
            </Card>)}
          </div>
          <section className="space-y-3"><h2 className="text-xl font-semibold">Compare member tools</h2><div className="relative max-w-full overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-border"><th className="py-3 pr-4">Tool</th>{plans.map(p => <th key={p.id} className="px-3 py-3">{p.name}</th>)}</tr></thead><tbody>{(Object.keys(MEMBER_TOOLS) as MemberTool[]).map(tool => <tr key={tool} className="border-b border-border/60"><th scope="row" className="py-3 pr-4 font-normal">{MEMBER_TOOLS[tool].label}</th>{plans.map(p => <td key={p.id} className="px-3 py-3">{hasMemberTool(p.id, tool) ? <><Check className="h-4 w-4 text-primary" aria-hidden="true" /><span className="sr-only">Included</span></> : <span aria-label="Not included">—</span>}</td>)}</tr>)}</tbody></table></div></section>
          <section className="space-y-3 border-y border-border py-5"><h2 className="text-xl font-semibold">Billing questions</h2><details className="border-b border-border pb-3"><summary className="cursor-pointer font-medium">Are trials, coupons or referral discounts active?</summary><p className="mt-2 text-sm text-muted-foreground">No trial or discount campaign is configured yet. Listed prices stay unchanged; nothing is charged while checkout is unavailable.</p></details><details className="border-b border-border pb-3"><summary className="cursor-pointer font-medium">How is a purchase restored?</summary><p className="mt-2 text-sm text-muted-foreground">Sign in to the same account, open My subscription, and refresh status. Only verified account records restore paid access.</p></details><details><summary className="cursor-pointer font-medium">Does cancellation remove already-paid access?</summary><p className="mt-2 text-sm text-muted-foreground">A cancelled renewal keeps access until the recorded paid expiry. Refunds, expired plans and failed renewals without an explicitly authorized grace period do not grant Premium.</p></details></section>
          <div className="border-y border-border py-5"><h3 className="font-semibold">Your free tools stay free</h3><p className="mt-2 text-sm text-muted-foreground">Existing workouts, progress, scheduling and workout creation remain available. Member tools add training reviews, comparisons and reports based on recorded sessions.</p></div>
        </TabsContent>
        <TabsContent value="checkout" className="mt-6 space-y-5">
          {selected && selection && <>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-semibold">Review your order</h2><Button variant="ghost" onClick={() => setTab("plans")}><ArrowLeft className="mr-2 h-4 w-4" />Change plan</Button></div>
            <dl className="grid gap-4 border-y border-border py-5 sm:grid-cols-3"><div><dt className="text-sm text-muted-foreground">Plan</dt><dd className="mt-1 font-semibold">FitXFusion {selected.name}</dd></div><div><dt className="text-sm text-muted-foreground">Period</dt><dd className="mt-1 capitalize">{selection.cycle}</dd></div><div><dt className="text-sm text-muted-foreground">Listed price</dt><dd className="mt-1 text-xl font-semibold">{inr(selected[selection.cycle])}</dd></div></dl>
            <section className="space-y-3 border-l-2 border-primary bg-muted/30 p-4" role="status"><h3 className="flex items-center gap-2 font-semibold"><LockKeyhole className="h-4 w-4 shrink-0" />Checkout unavailable</h3><p className="text-sm text-muted-foreground">FitXFusion has not connected an Indian payment service. Google Pay, PhonePe, Paytm, Amazon Pay, other UPI apps, cards and net banking cannot collect a payment here yet.</p><p className="text-sm text-muted-foreground">Available methods will come from the secure payment checkout, not buttons that open a payment app without a verified order.</p></section>
            <div className="border-t border-border pt-5"><Button variant="outline" asChild><Link to="/help"><ExternalLink className="mr-2 h-4 w-4" />Payment help</Link></Button><p className="mt-3 text-xs text-muted-foreground">No payment has been taken. Premium activates only after verified payment. Cash is not supported for automatic online activation.</p></div>
            <div className="flex flex-wrap gap-4 text-sm"><Link to="/terms-of-service" className="text-primary underline">Terms</Link><Link to="/privacy-policy" className="text-primary underline">Privacy</Link><Link to="/refund-policy" className="text-primary underline">Refund policy</Link></div>
          </>}
        </TabsContent>
        <TabsContent value="manage" className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Your membership</h2><Button variant="outline" size="sm" disabled={syncing} onClick={() => void refresh()}><RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin motion-reduce:animate-none" : ""}`} />{syncing ? "Checking…" : "Refresh status"}</Button></div>
          {loading ? <p role="status" className="py-8 text-muted-foreground">Verifying your membership…</p> : isPremium && subscription && current ? <>
            <div className="border-y border-border py-6"><Badge variant="secondary"><BadgeCheck className="mr-2 h-4 w-4" />Verified {current.name}</Badge><dl className="mt-5 grid gap-5 sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Billing period</dt><dd className="mt-1 capitalize">{subscription.billing_cycle} · {inr(subscription.price_inr)}</dd></div><div><dt className="text-xs text-muted-foreground">Paid access until</dt><dd className="mt-1">{new Date(subscription.expires_at).toLocaleString()}</dd></div><div><dt className="text-xs text-muted-foreground">Renewal</dt><dd className="mt-1">{subscription.auto_renew ? "Enabled with your payment provider" : "Not renewing automatically"}</dd></div><div><dt className="text-xs text-muted-foreground">Payment reference</dt><dd className="mt-1 break-all">{subscription.transaction_id ?? "Not recorded"}</dd></div></dl></div>
            <Button onClick={() => setTab("members")}><Sparkles className="mr-2 h-4 w-4" />Open member tools</Button><p className="text-sm text-muted-foreground">Billing changes are unavailable while the payment service is disconnected. Your verified, already-paid access remains valid until expiry.</p><Button variant="outline" asChild><Link to="/help"><ExternalLink className="mr-2 h-4 w-4" />Billing help</Link></Button>
          </> : <div className="py-8"><h3 className="font-semibold">No verified active Premium plan</h3><p className="mt-2 text-sm text-muted-foreground">Your free workouts and progress tools are still available.</p><Button className="mt-4" variant="outline" onClick={() => setTab("plans")}>View plans</Button></div>}
        </TabsContent>
        {isPremium && plan && userId && <TabsContent value="members" className="mt-6"><Suspense fallback={<p role="status" className="py-6 text-muted-foreground">Loading member tools…</p>}><MemberTools plan={plan} userId={userId} /></Suspense></TabsContent>}
      </Tabs>
    </main><MobileNav />
  </div>;
}
