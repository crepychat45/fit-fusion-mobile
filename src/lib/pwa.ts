import { refusesAppWorker } from "./pwa-safety";
import { logger } from "./logger";
let pending: Promise<ServiceWorkerRegistration | null> | undefined;

/** One guarded registration shared by all consumers; messaging-only workers are left alone. */
export function registerAppWorker(): Promise<ServiceWorkerRegistration | null> {
  if (pending) return pending;
  pending = (async () => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
    if (refusesAppWorker(import.meta.env.PROD, location.hostname, window.self !== window.top, location.search)) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.allSettled(registrations.filter(reg => {
        const worker = reg.active ?? reg.waiting ?? reg.installing;
        return worker && new URL(worker.scriptURL).origin === location.origin && new URL(worker.scriptURL).pathname === "/sw.js";
      }).map(reg => reg.unregister()));
      return null;
    }
    return await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  })().catch(error => { logger.warn("Offline app registration failed", error); pending = undefined; return null; });
  return pending;
}
