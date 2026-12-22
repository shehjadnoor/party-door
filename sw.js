// cache the app shell so one-phone mode works offline
const CACHE = "partydoor-v8";
const FONT_CACHE = "partydoor-fonts-v1";
const FILES = [
  ".", "index.html", "css/styles.css?v=8", "js/app.js?v=8",
  "js/content.js", "js/games.js", "js/i18n.js", "js/logic.js",
  "js/transport.js", "js/firebase-config.js", "assets/logo.svg",
  "assets/icon-192.png", "assets/icon-512.png", "manifest.webmanifest",
];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE && k !== FONT_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  // fonts get cached once seen, so the type stays right offline
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(event.request);
        if (hit) return hit;
        const res = await fetch(event.request);
        if (res.ok || res.type === "opaque") cache.put(event.request, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }
  // room sync traffic is never cached, only our own files
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
