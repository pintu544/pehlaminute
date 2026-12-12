const CACHE = "pehlaminute-shell-v3";
const PAGES = ["/", "/dashboard", "/bystander", "/evidence"];
const ASSETS = ["/manifest.json", "/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png",
  "/fonts/noto-devanagari.woff2", "/fonts/noto-latin.woff2"];

async function cached(request) {
  try { return await caches.match(request, { cacheName: CACHE }); }
  catch { return undefined; }
}

async function remember(request, response) {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  } catch { /* Cache storage can be unavailable or full. */ }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(ASSETS.map((asset) => cache.add(asset)));
    await Promise.allSettled(PAGES.map(async (page) => {
      const response = await fetch(page, { cache: "reload" });
      if (!response.ok) return;
      const html = await response.clone().text();
      const references = new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((match) => match[1]));
      await Promise.allSettled([cache.put(page, response), ...[...references].map((asset) => cache.add(asset))]);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      for (const key of await caches.keys()) {
        if (key.startsWith("pehlaminute-shell-") && key !== CACHE) await caches.delete(key);
      }
    } finally { await self.clients.claim(); }
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate" && PAGES.includes(url.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) await remember(url.pathname, response);
        return response;
      } catch {
        return await cached(url.pathname) ?? new Response("Open PehlaMinute online once to cache this page.", { status: 503 });
      }
    })());
    return;
  }
  if (!url.pathname.startsWith("/_next/static/") && !ASSETS.includes(url.pathname)) return;
  event.respondWith((async () => {
    const hit = await cached(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok) await remember(request, response);
    return response;
  })());
});
