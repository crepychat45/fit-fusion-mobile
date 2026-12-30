// Only real browser push services may receive a delivery. A subscription row is
// written by the signed-in user, so its address is untrusted until it passes here.
// Keep this list in step with the push_subscriptions_endpoint_allowed constraint.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge (Chromium), Android
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^([a-z0-9-]+\.)+notify\.windows\.com$/, // Windows notification service
  /^([a-z0-9-]+\.)+push\.apple\.com$/, // Safari
];

const FCM_TOKEN = /^fcm:[A-Za-z0-9_:-]{20,4096}$/;

export const isFcmToken = (endpoint: string) => FCM_TOKEN.test(endpoint);

export function isAllowedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== "string" || endpoint.length > 2048) return false;
  if (endpoint.startsWith("fcm:")) return isFcmToken(endpoint);
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.port || parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  return PUSH_HOSTS.some((pattern) => pattern.test(host));
}
