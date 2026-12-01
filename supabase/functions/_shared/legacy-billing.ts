import { configuredPrice } from "./plan-catalog.ts";
import { mapPaddleStatus, validBillingDate } from "./billing-status.ts";

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}
export function legacyBillingPatch(value: unknown) {
  const data = object(value);
  const status = mapPaddleStatus(data.status);
  const period = object(data.currentBillingPeriod);
  const expiresAt = validBillingDate(period.endsAt) ? period.endsAt : null;
  if ((status === "active" || status === "trialing") && !expiresAt) throw new Error("Provider billing period required");
  const item = object(Array.isArray(data.items) ? data.items[0] : null);
  const price = object(item.price);
  const configured = configuredPrice(object(price.importMeta).externalId);
  const unit = object(price.unitPrice);
  const amount = Number(unit.amount);
  if ((status === "active" || status === "trialing") && !configured) throw new Error("Unknown provider plan");
  if (configured && (unit.currencyCode !== "INR" || !Number.isSafeInteger(amount) || amount < 0)) throw new Error("Invalid provider price");
  return {
    status,
    expires_at: expiresAt,
    ...(configured ? { plan_id: configured.plan.id, plan_name: configured.plan.name, billing_cycle: configured.cycle, price_inr: amount / 100 } : {}),
    auto_renew: object(data.scheduledChange).action !== "cancel" && data.status !== "canceled",
    cancelled_at: validBillingDate(data.canceledAt) ? data.canceledAt : null,
  };
}