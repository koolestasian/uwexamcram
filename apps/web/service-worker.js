// Keep the old worker and its immutable packs alive until active sessions close.
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((cache) => cache.addAll(assets))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("uwexam-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = e.request.mode === "navigate" ? base + "index.html" : url.pathname;
  if (assets.includes(path))
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(path)) || fetch(e.request)),
    );
});
