
/* Fitness Tracker V8.0 — Service Worker */

const CACHE_PREFIX = "fitness-tracker-";
const CACHE_NAME = CACHE_PREFIX + "v8.1.0";

const APP_FILES = [
  "./",
  "./index.html",
  "./program.js",
  "./nutrition.js",
  "./running.js?v=4.1",
  "./progress.js?v=5.0",
  "./recovery.js?v=6.0",
  "./report.js?v=7.0",
  "./pwa.js?v=8.0",
  "./manifest.json",
  "./icon.svg"
];

const APP_URLS = new Set(
  APP_FILES.map(
    file => new URL(
      file,
      self.registration.scope
    ).href
  )
);

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      await cache.addAll(
        APP_FILES.map(file =>
          new Request(
            new URL(
              file,
              self.registration.scope
            ),
            { cache: "reload" }
          )
        )
      );
    })()
  );
});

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

self.addEventListener("message", event => {
  if (
    event.data &&
    event.data.type === "SKIP_WAITING"
  ) {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(
      self.registration.scope
    )
  ) return;

  // Use the cached application shell
  // for page navigation.

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(
          CACHE_NAME
        );

        const cached = await cache.match(
          new URL(
            "./index.html",
            self.registration.scope
          )
        );

        if (cached) return cached;

        try {
          return await fetch(request);
        } catch (error) {
          return new Response(
            "Fitness Tracker is not yet available offline. Connect to the internet and reopen the app.",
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

  // Serve the versioned application
  // assets from the same cache.

  if (APP_URLS.has(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(
          CACHE_NAME
        );

        const cached = await cache.match(
          request
        );

        if (cached) return cached;

        const response = await fetch(
          request
        );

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
