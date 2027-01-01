/* רשת קודם, והעותק השמור כשאין חיבור */
const CACHE = "kartisiya-2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kartisiya-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  const mine = u.origin === location.origin && !/offline\.html|search\.json|admin\.html|ads\.json/.test(u.pathname);
  if (e.request.method !== "GET" || !mine) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then((x) => x.put(e.request, c))); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
