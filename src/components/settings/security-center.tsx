import { AdvancedAuthentication } from "./advanced-authentication";
import { SecurityActivity } from "@/components/security/security-activity";

// Observable security checks live in SecurityLiveCenter. Never present switches as proof of encryption, VPN protection or account MFA.
export function SecurityCenter() {
  return <div className="space-y-6"><AdvancedAuthentication /><SecurityActivity /></div>;
}
