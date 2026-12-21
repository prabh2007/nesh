"use strict";
const CACHE = "nesh-static-v3";
const KEEP = /^\/(img|fonts)\//;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("nesh-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin || !KEEP.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(r, { ignoreSearch: true });
    const net = fetch(r).then((res) => {
      if (res && res.ok && res.status === 200) cache.put(r, res.clone());
      return res;
    });
    if (hit) {
      e.waitUntil(net.catch(() => {
      }));
      return hit;
    }
    try {
      return await net;
    } catch (_) {
      return Response.error();
    }
  })());
});
