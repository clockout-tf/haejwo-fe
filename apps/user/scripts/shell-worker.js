// The build prepends the integrity map. Cache only public build artifacts.
const cacheName = 'haejwo-public-shell-v1';
const lifetime = 120_000;
const refreshAhead = 20_000;
const expires = 'X-Shell-Expiry';
const version = 'X-Shell-Integrity';
function fresh(response, path, margin = 0) {
  return (
    response?.headers.get(version) === documents[path] &&
    Number(response.headers.get(expires)) > Date.now() + margin
  );
}
async function warm(cache, path) {
  const cached = await cache.match(path);
  if (fresh(cached, path, refreshAhead)) return;
  if (cached && !fresh(cached, path)) await cache.delete(path);
  const response = await fetch(path, {
    credentials: 'omit',
    redirect: 'error',
    integrity: documents[path],
    cache: 'no-store',
  });
  if (
    response.status !== 200 ||
    !response.headers.get('content-type')?.startsWith('text/html') ||
    /no-store|private/i.test(response.headers.get('cache-control') ?? '')
  )
    return;
  const headers = new Headers(response.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.set(expires, String(Date.now() + lifetime));
  headers.set(version, documents[path]);
  await cache.put(path, new Response(response.body, { headers }));
}
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
let warming;
self.addEventListener('message', (event) => {
  if (event.data !== 'warm-shells' || warming) return;
  warming = caches
    .open(cacheName)
    .then((cache) => Promise.allSettled(Object.keys(documents).map((path) => warm(cache, path))))
    .finally(() => {
      warming = undefined;
    });
  event.waitUntil(warming);
});
async function navigate(request, path) {
  try {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(path);
    if (fresh(cached, path)) return cached;
  } catch {
    // Storage may be blocked or evicted. The network is authoritative.
  }
  return fetch(request);
}
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (
    request.mode !== 'navigate' ||
    request.method !== 'GET' ||
    request.cache === 'reload' ||
    request.cache === 'no-store'
  )
    return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    [...url.searchParams.keys()].some((key) => !['view', 'section', 'id'].includes(key))
  )
    return;
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (Object.hasOwn(documents, path)) event.respondWith(navigate(request, path));
});
