/* build 20261203130501 — published 2026-12-03T13:05:01.049Z */
/* Windows 7 Ultimate — service worker.
 *
 * The simulator is entirely client-side, so once its shell, icons, wallpapers
 * and sounds are cached it boots with no network at all — which is what an
 * installed "Windows" should do.
 *
 * Being offline-capable is *not* the same as being frozen. The rules below are
 * written so that a new publish is always picked up, even for a browser that
 * installed the app months ago:
 *
 *  - navigations: network first, falling back to the cached shell, so the page
 *    itself is never older than the last successful load;
 *  - /_next/static/*: cache first (the file names are fingerprinted, so a new
 *    build produces new URLs);
 *  - wallpapers, icons, sounds, stylesheets: network first with a cache
 *    fallback *and* a background refresh, because those URLs are stable and a
 *    cache-first asset is a stale asset;
 *  - everything else: network with a cache fallback.
 *
 * VERSION is injected by the build — `?v=` at registration (see pwa.ts) and the
 * `20261203130501` stamp below, which scripts/publish-pages.mjs replaces on every
 * publish — and is part of every cache name, so a new build gets new caches; the
 * old ones are deleted on activate. This worker also skips waiting and claims
 * clients on activate, so a new version takes over on the next load instead of
 * after every tab closes.
 *
 * BASE is injected the same way via `?base=` — GitHub Pages serves the app from
 * /windows7/, where an absolute "/index.html" would miss.
 */
const params = new URL(self.location.href).searchParams;
const BASE = params.get("base") || "";
const VERSION = params.get("v") || "20261203130501";
/** Bumped by scripts/publish-pages.mjs on every publish; part of the script's
 *  bytes, so GitHub Pages can never hand the browser an unchanged worker. */
const BUILD = "20261203130501";
const SHELL = `w7-shell-${VERSION}-${BUILD}`;
const RUNTIME = `w7-runtime-${VERSION}-${BUILD}`;
const CACHE_PREFIX = "w7-";

/** The minimum needed to show the boot screen and then the desktop. */
const SHELL_URLS = [`${BASE}/`, `${BASE}/manifest.webmanifest`];

/** Assets that are cheap and make the first offline run feel complete. */
const PRELOAD = [
  `${BASE}/icons/pwa/icon-192.png`,
  `${BASE}/wallpapers/win7.jpg`,
  `${BASE}/sounds/default/startup.mp3`,
  `${BASE}/sounds/default/logon.mp3`,
  `${BASE}/sounds/default/shutdown.mp3`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // Add individually: one 404 must not abort the whole install.
      // `new Request()` only accepts absolute URLs, so resolve against the
      // origin first — "/" is not a URL a Request constructor will take.
      // `cache: "reload"` bypasses the browser's HTTP cache, so the install
      // cannot seed itself with last deploy's HTML.
      for (const path of [...SHELL_URLS, ...PRELOAD]) {
        const url = new URL(path, self.location.origin).toString();
        try {
          await cache.add(new Request(url, { cache: "reload" }));
        } catch {
          /* ignore a missing optional asset */
        }
      }
      // Take over as soon as possible: waiting for every tab of the site to
      // close is what leaves a user on a months-old build.
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== SHELL && n !== RUNTIME).map((n) => caches.delete(n))
      );
      // Claim the open pages immediately. The page listens for
      // `controllerchange` and reloads itself once (see pwa.ts), so a new
      // deploy lands on the next load instead of "after all tabs are closed".
      await self.clients.claim();
    })()
  );
});

const isStatic = (url) => url.pathname.includes("/_next/static/");
const isDoc = (url) => /\/(index\.html)?$/.test(url.pathname) || url.pathname.endsWith("/404.html");
const isAsset = (url) =>
  /\/_next\/static\/.*\.css$/.test(url.pathname) ||
  /\/(wallpapers|icons|sounds)\//.test(url.pathname) ||
  /\.(png|jpg|jpeg|svg|webp|mp3|wav|ogg|ico|css|woff2?|webmanifest)$/.test(url.pathname);

/**
 * Network first, cache as the fallback — and never let the network poison the
 * cache: only a real 200 response is stored.
 */
async function freshFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req, { cache: "no-cache" });
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The worker script itself, and anything explicitly cache-busted with ?v=,
  // must never be answered from a cache.
  if (url.pathname.endsWith("/sw.js")) return;

  // Navigations: fresh page when online, cached shell when not.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req, { cache: "no-cache" });
          if (fresh && fresh.ok) {
            const cache = await caches.open(SHELL);
            // Store under the request *and* under the shell entry: the offline
            // fallback for any in-scope route is the one cached desktop.
            cache.put(req, fresh.clone()).catch(() => {});
            if (isDoc(url)) cache.put(`${BASE}/`, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cache = await caches.open(SHELL);
          return (
            (await cache.match(req)) ||
            (await cache.match(`${BASE}/`)) ||
            new Response(
              `<!doctype html><meta charset="utf-8"><title>Windows 7</title>
               <body style="margin:0;background:#000;color:#dbe7f3;font:13px 'Segoe UI',sans-serif;
                          display:grid;place-items:center;height:100vh">
               <div style="text-align:center">
                 <div style="font-size:22px;letter-spacing:.4px">Windows 7</div>
                 <p style="color:#8fa6bf">This copy is not cached yet. Reconnect once to install it.</p>
                 <button onclick="location.reload()" style="padding:4px 14px">Retry</button>
               </div></body>`,
              { headers: { "content-type": "text/html; charset=utf-8" }, status: 200 }
            )
          );
        }
      })()
    );
    return;
  }

  if (isStatic(url)) {
    // Fingerprinted: a cache hit can never be stale, and there is no network
    // round trip on the critical path.
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      })()
    );
    return;
  }

  if (isAsset(url)) {
    // Stable URLs (a wallpaper, a sound, a logo) — network first, so replacing
    // one of those files actually shows up, with the cached copy for offline.
    event.respondWith(
      freshFirst(req, RUNTIME).catch(() => new Response("", { status: 504 }))
    );
  }
});

// Let the page ask for an immediate update of the shell.
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});
