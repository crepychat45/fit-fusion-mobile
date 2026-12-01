// Existing configured prices, not approval to change commercial pricing.
export const PLAN_IDS = ["starter", "pro", "elite", "ultimate"] as const;
export type PlanId = typeof PLAN_IDS[number];
export type BillingCycle = "monthly" | "yearly";
export const PLAN_CATALOG = [
  { id: "starter", name: "Starter", monthly: 149, yearly: 1499, tagline: "Your training, organised" },
  { id: "pro", name: "Pro", monthly: 299, yearly: 2999, tagline: "Compare, plan and export" },
  { id: "elite", name: "Elite", monthly: 599, yearly: 5999, tagline: "A deeper view of your training" },
  { id: "ultimate", name: "Ultimate", monthly: 999, yearly: 9999, tagline: "The full member training studio" },
] as const;
export function configuredPrice(externalId: unknown) {
  if (typeof externalId !== "string") return null;
  for (const plan of PLAN_CATALOG) {
    for (const cycle of ["monthly", "yearly"] as const) {
      if (externalId === `${plan.id}_${cycle}`) return { plan, cycle, amountPaise: plan[cycle] * 100 };
    }
  }
  return null;
}
export function yearlySavings(plan: typeof PLAN_CATALOG[number]) {
  return { amount: plan.monthly * 12 - plan.yearly, percent: Math.round((1 - plan.yearly / (plan.monthly * 12)) * 100) };
}