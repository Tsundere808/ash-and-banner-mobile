// Offline play. The build stamps VERSION, ASSETS and BUNDLES (scripts/stampServiceWorker.mjs);
// a new build changes this file, so the phone notices an update and the app offers to reload.
const VERSION = "c7b5d5686d08";
const ASSETS = ["./","./assets/index-Cjarw-M1.js","./assets/index-DmJXUrrX.css","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest"];
/** The hashed JS/CSS files of this build: the cached page must point at these. */
const BUNDLES = ["assets/index-Cjarw-M1.js","assets/index-DmJXUrrX.css"];
const CACHE = `ash-and-banner-${VERSION}`;

/**
 * GitHub Pages' CDN can keep serving the old index.html for a few minutes after a deploy.
 * Fetch each file with the version in the query (a fresh CDN key), and refuse to install if
 * the page still names an older build: the phone tries again on its next update check.
 */
async function precache() {
  const cache = await caches.open(CACHE);
  for (const url of ASSETS) {
    const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}v=${VERSION}`, { cache: 'reload' });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    if (url === './' || url === './index.html') {
      const html = await res.clone().text();
      for (const b of BUNDLES) if (!html.includes(b)) throw new Error(`stale page (no ${b})`);
    }
    await cache.put(url, res);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().catch(async (err) => {
    await caches.delete(CACHE);
    throw err;
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ash-and-banner-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The app asks the waiting worker to take over when you tap "update".
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Pages: the cached app shell (works offline); built files: cache first.
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html', { cacheName: CACHE }).then((hit) => hit || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { cacheName: CACHE }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
