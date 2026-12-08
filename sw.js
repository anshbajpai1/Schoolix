const CACHE_NAME = "schoolix-shell-v3";
const APP_SHELL = ["/offline.html", "/schoolix-app-icon.svg"];
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname);
const isApiRequest = (url) => url.pathname.startsWith("/api/") || url.pathname.includes("/.netlify/functions/");
const isVersionedRequest = (url) => /\/(?:version|update)\.json$/.test(url.pathname);
const isStaticAsset = (request) => ["style", "script", "image", "font"].includes(request.destination);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
    // One unavailable file must not prevent offline support from installing.
    await Promise.allSettled(APP_SHELL.map((url) => cache.add(url)));
    await self.skipWaiting();
  }));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("schoolix-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function fetchAndCache(request) {
  const response = await fetch(request);
  if (response.ok && response.type !== "opaque") {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    } catch (_) {
      // A full cache must not prevent a successful response from being used.
    }
  }
  return response;
}

async function cachedNavigation(request, network) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  let timer;
  try {
    // Prefer fresh HTML, but show the visited screen promptly on a slow link.
    const response = cached
      ? await Promise.race([network, new Promise((resolve) => { timer = setTimeout(() => resolve(null), 1500); })])
      : await network;
    if (response && response.status < 500) return response;
    return cached || await cache.match("/offline.html") || Response.error();
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || isApiRequest(url) || isVersionedRequest(url)) return;
  // Local previews always read current source files and gateway configuration.
  if (isLocal) return;
  if (request.mode !== "navigate" && !isStaticAsset(request)) return;
  const network = fetchAndCache(request).catch(() => null);
  event.waitUntil(network);
  if (request.mode === "navigate") {
    event.respondWith(cachedNavigation(request, network));
  } else {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(request) || await network || Response.error();
    })());
  }
});
