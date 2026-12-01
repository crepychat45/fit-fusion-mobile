import { Link } from "react-router-dom";
import { LegalPage } from "@/components/legal/legal-page";
import { PLAN_CATALOG as plans, formatINR as inr } from "@/lib/plan-catalog";
import { planBenefits } from "@/lib/premium-access";

const Pricing = () => (
  <LegalPage title="Pricing">
    <p>FitXFusion is free to use. Premium plans unlock extra features and are billed in Indian Rupees, monthly or yearly. Taxes may be added at checkout.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {plans.map((p) => (
        <div key={p.name} className="rounded-xl border border-border bg-card p-5 text-card-foreground">
          <h2 className="!mt-0">{p.name}</h2>
          <p className="mt-2 text-2xl font-bold text-foreground">{inr(p.monthly)}<span className="text-sm font-normal text-muted-foreground"> / month</span></p>
          <p className="text-muted-foreground">or {inr(p.yearly)} / year</p>
          <p className="mt-3 text-muted-foreground">{p.tagline}</p>
          <ul className="mt-3 space-y-1 text-sm">{planBenefits(p.id).map(benefit => <li key={benefit}>{benefit}</li>)}</ul>
        </div>
      ))}
    </div>
    <p>Online payments are not available yet, so no plan can be purchased right now. When checkout opens, Premium will activate only after a verified payment. See our <Link to="/refund-policy">Refund Policy</Link>.</p>
    <p><Link to="/subscription">View Premium plans</Link></p>
  </LegalPage>
);

export default Pricing;
