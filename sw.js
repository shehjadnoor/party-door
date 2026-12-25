// cache the app shell so one-phone mode works offline.
// heavy chunks (content, solo, help) are not precached:
// they runtime-cache on first use, so home stays light
// and a game already opened still works offline after
const CACHE = "partydoor-v29";
const FONT_CACHE = "partydoor-fonts-v1";
const FILES = [
  ".", "index.html", "css/styles.css?v=29", "js/app.js?v=29",
  "js/games.js?v=29", "js/i18n.js?v=29",
  "js/logic.js?v=29", "js/transport.js?v=29",
  "js/firebase-config.js?v=29", "assets/logo.svg",
  "assets/icon-192.png", "assets/icon-512.png", "manifest.webmanifest",
];
self.addEventListener("install", (event) => {
  // no skipWaiting here: the new version waits until the
  // player taps update, so a game in progress is never
  // swapped or reloaded from under them
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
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
  // room sync traffic is never cached, only our own files.
  // cache-first for our versioned files (shell + lazy chunks
  // once seen), network refresh in the background
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(event.request);
      const net = fetch(event.request)
        .then((res) => {
          if (res.ok) cache.put(event.request, res.clone()).catch(() => {});
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
