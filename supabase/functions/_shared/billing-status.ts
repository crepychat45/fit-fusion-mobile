export type BillingStatus = "active" | "trialing" | "past_due" | "cancelled" | "paused" | "expired" | "refunded";
export function mapPaddleStatus(status: unknown): BillingStatus {
  switch (status) {
    case "active": return "active";
    case "trialing": return "trialing";
    case "past_due": return "past_due";
    case "canceled": return "cancelled";
    case "paused": return "paused";
    default: return "expired";
  }
}
export function validBillingDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}