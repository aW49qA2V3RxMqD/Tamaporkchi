// Keeps a copy of the game so the hosted version opens without a connection.
// Online: always the newest files. Offline: the last copy.
const PREFIX = "tamaporkchi-";
const CACHE = PREFIX + "v2";
const FILES = ["./", "index.html", "css/style.css", "js/font.js", "js/core.js", "js/progress.js", "js/pig.js", "js/sky.js", "js/games.js",
  "js/game.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // Only our own old caches (clawdagotchi- is the game's first name): other projects on the same github.io share this list.
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => (k.startsWith(PREFIX) || k.startsWith("clawdagotchi-")) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch (err) {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
