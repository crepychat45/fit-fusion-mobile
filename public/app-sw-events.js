// Messaging and cache-management compatibility for the generated Workbox worker.
// No fetch handlers: offline caching is owned entirely by vite-plugin-pwa.
function ownedCache(name) {
  return name.startsWith("fitfusion-") || name.includes("fitxfusion-offline");
}
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.allSettled(keys.filter(name => name.startsWith("fitfusion-")).map(name => caches.delete(name)))));
});
self.addEventListener("message", event => {
  if (event.data?.type === "CLEAR_CACHES") event.waitUntil((async () => {
    const names = (await caches.keys()).filter(ownedCache);
    await Promise.all(names.map(name => caches.delete(name)));
    event.ports[0]?.postMessage({ ok: true, cleared: names.length });
  })());
  if (event.data?.type === "GET_CACHE_INFO") event.waitUntil((async () => {
    const names = (await caches.keys()).filter(ownedCache);
    const stats = await Promise.all(names.map(async name => ({ name, entries: (await (await caches.open(name)).keys()).length })));
    event.ports[0]?.postMessage({ ok: true, caches: stats });
  })());
});
self.addEventListener("push", event => {
  if (!event.data) return;
  let data;
  try { data = event.data.json(); } catch { data = { title: "FitXFusion", body: event.data.text() }; }
  if (!data || typeof data !== "object") return;
  event.waitUntil((async () => {
    const title = typeof data.title === "string" ? data.title : "FitXFusion";
    const body = typeof data.body === "string" ? data.body : "";
    await self.registration.showNotification(title, { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: typeof data.tag === "string" ? data.tag : undefined, data });
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach(client => client.postMessage({ type: "PUSH_RECEIVED", title, body, url: data.url || null }));
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  let target = new URL("/notifications", self.location.origin);
  try {
    const requested = new URL(event.notification.data?.url || "/notifications", self.location.origin);
    if (requested.origin === self.location.origin && ["https:", "http:"].includes(requested.protocol)) target = requested;
  } catch { /* retain notifications */ }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find(w => new URL(w.url).origin === self.location.origin);
    if (win) { await win.focus(); if ("navigate" in win) return win.navigate(target.href); return; }
    return self.clients.openWindow(target.href);
  })());
});
