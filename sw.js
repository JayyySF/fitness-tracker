
/* Fitness Tracker — Service Worker V8.2 */

const CACHE_PREFIX = "fitness-tracker-";
const CACHE_NAME = CACHE_PREFIX + "v8.2.0";

/* APPLICATION FILES */

const APP_FILES = [
  "./",
  "./index.html",
  "./program.js?v=8.2",
  "./nutrition.js",
  "./schedule.js?v=8.2",
  "./running.js?v=8.2",
  "./progress.js?v=8.2",
  "./recovery.js?v=8.2",
  "./report.js?v=8.2",
  "./pwa.js?v=8.2",
  "./manifest.json",
  "./icon.svg"
];

const APP_URLS = new Set(
  APP_FILES.map(file =>
    new URL(file, self.registration.scope).href
  )
);

/* INSTALL */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(
        APP_FILES.map(file =>
          new Request(
            new URL(file, self.registration.scope),
            { cache: "reload" }
          )
        )
      );
    })()
  );
});

/* ACTIVATE */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* MANUAL UPDATE ACTIVATION */

self.addEventListener("message", event => {
  if (
    event.data &&
    event.data.type === "SKIP_WAITING"
  ) {
    event.waitUntil(self.skipWaiting());
  }
});

/* OFFLINE FUNCTIONALITY */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  ) {
    return;
  }

  /* APPLICATION NAVIGATION */

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        const cached = await cache.match(
          new URL(
            "./index.html",
            self.registration.scope
          )
        );

        if (cached) return cached;

        try {
          return await fetch(request);
        } catch (_) {
          return new Response(
            "Fitness Tracker is not yet available offline. " +
            "Connect to the internet and reopen the app.",
            {
              status: 503,
              headers: {
                "Content-Type":
                  "text/plain;charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }

  /* CACHED APPLICATION ASSETS */

  if (APP_URLS.has(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        const cached = await cache.match(request);

        if (cached) return cached;

        const response = await fetch(request);

        if (response.ok) {
          await cache.put(
            request,
            response.clone()
          );
        }

        return response;
      })()
    );
  }
});
