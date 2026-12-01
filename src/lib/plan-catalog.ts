// Shared with deployed functions so checkout and public pricing cannot drift.
export { PLAN_CATALOG, configuredPrice, yearlySavings } from "../../supabase/functions/_shared/plan-catalog";
export const formatINR = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);