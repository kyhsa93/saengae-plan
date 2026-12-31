// build-worker.ts injects the version and allowlist at the top of the worker.
const prefix = "saengae-plan:static:";
const current = prefix + build.version;
const paths = new Set(build.paths);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current);
      await cache.addAll(
        build.paths.map((path) => new Request(path, { cache: "reload" })),
      );
    })(),
  );
});

// Keep the previous version active while a user is editing a plan.
self.addEventListener("message", (event) => {
  if (event.data === "APPLY_UPDATE") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((key) => key.startsWith(prefix) && key !== current)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.headers.has("range") ||
    request.headers.has("rsc")
  )
    return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname.replace(/\/index\.html$/, "/");
  if (!paths.has(path)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(current);
      const cached = await cache.match(path);
      return cached || fetch(request);
    })(),
  );
});
