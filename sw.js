/* ===================================================================
   sw.js – der "Service Worker": ein kleiner Helfer im Hintergrund,
   der die App auf dem Handy speichert, damit sie auch ohne Internet
   startet. Bei jeder Änderung an der App VERSION hochzählen.
   =================================================================== */
const VERSION = "miso-v18";
// Gleiche Nummer wie in index.html (?v=…), damit alle Dateien zusammenpassen
const V = "?v=18";
const DATEIEN = [
  "./", "index.html",
  ...["style.css", "cook.css", "extra.css", "eigene.css", "art.js", "recipes.js", "import.js", "booster.js", "eigene.js", "app.js"].map((f) => f + V),
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== "miso-bilder").map((k) => caches.delete(k))))
      // Eigene Rezeptfotos bei jeder neuen Version frisch laden (Dateinamen bleiben gleich, Inhalt kann sich ändern)
      .then(() => caches.open("miso-bilder"))
      .then((c) => c.keys().then((reqs) => Promise.all(reqs.filter((r) => r.url.includes("/img/rezepte/")).map((r) => c.delete(r)))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Fotos & Schriften: einmal laden, dann vom Handy nehmen
  if (/wikimedia\.org|fonts\.(googleapis|gstatic)\.com/.test(url.host) || (url.origin === location.origin && url.pathname.includes("/img/rezepte/"))) {
    e.respondWith(
      caches.open("miso-bilder").then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        c.put(req, res.clone());
        return res;
      }).catch(() => fetch(req))
    );
    return;
  }

  // App-Dateien: immer erst bei GitHub nachfragen ("no-cache" = Zwischenspeicher nicht blind benutzen),
  // ohne Internet die gespeicherte Version
  if (url.origin === location.origin) {
    const frisch = req.mode === "navigate"
      ? new Request(req.url, { cache: "no-cache", credentials: "same-origin" })
      : new Request(req, { cache: "no-cache" });
    e.respondWith(
      fetch(frisch)
        .then((res) => { const kopie = res.clone(); caches.open(VERSION).then((c) => c.put(req, kopie)); return res; })
        .catch(async () => (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true })) || caches.match("index.html"))
    );
  }
});

// Tippt man auf die "Timer fertig"-Benachrichtigung, öffnet sich MISO
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((liste) => {
      const offen = liste.find((c) => c.url.startsWith(self.registration.scope));
      return offen ? offen.focus() : self.clients.openWindow(self.registration.scope);
    })
  );
});
