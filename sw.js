
/* =====================================================
   FITNESS TRACKER V8.3
   Offline Cache & Service Worker
   ===================================================== */

const CACHE_PREFIX = "fitness-tracker-";

const CACHE_NAME = CACHE_PREFIX + "v8.3.0";

const APP_FILES = [
  "./",
  "./index.html",

  "./program.js?v=8.3",
  "./nutrition.js?v=8.3",
  "./mobility.js?v=8.3",
  "./workouts.js?v=8.3",
  "./schedule.js?v=8.3",
  "./running.js?v=8.3",
  "./progress.js?v=8.3",
  "./recovery.js?v=8.3",
  "./report.js?v=8.3",
  "./pwa.js?v=8.3",

  "./manifest.json",
  "./icon.svg"
];

const APP_URLS = new Set(
  APP_FILES.map(file =>
    new URL(
      file,
      self.registration.scope
    ).href
  )
);

/* INSTALL NEW VERSION */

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
            {
              cache: "reload"
            }
          )
        )
      );

      console.log(
        "Fitness Tracker V8.3 cached."
      );
    })()
  );
});

/* ACTIVATE NEW VERSION */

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
          .map(key =>
            caches.delete(key)
          )
      );

      await self.clients.claim();

      console.log(
        "Fitness Tracker V8.3 activated."
      );
    })()
  );
});

/* USER-APPROVED UPDATE */

self.addEventListener("message", event => {
  if (
    event.data &&
    event.data.type === "SKIP_WAITING"
  ) {
    event.waitUntil(
      self.skipWaiting()
    );
  }
});

/* OFFLINE REQUEST HANDLING */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(
      self.registration.scope
    )
  ) {
    return;
  }

  /* APPLICATION NAVIGATION */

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

        if (cached) {
          return cached;
        }

        try {
          return await fetch(request);

        } catch (error) {
          return new Response(
            "Fitness Tracker is not yet " +
            "available offline. Connect to " +
            "the internet and reopen the app.",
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

  /* APPLICATION ASSETS */

  if (APP_URLS.has(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(
          CACHE_NAME
        );

        const cached = await cache.match(
          request
        );

        if (cached) {
          return cached;
        }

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
