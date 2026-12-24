// Offline support.  VERSION and FILES are filled in by the build.
const VERSION = "2aa0e4bdc36e3dfb";
const FILES = [
 "about/index.html",
 "assets/css/bootstrap.min.css",
 "assets/css/bootstrap.min.css.map",
 "assets/css/navbar-fixed-top.css",
 "assets/css/navbar-sticky-bottom.css",
 "assets/css/site.css",
 "assets/fonts/glyphicons-halflings-regular.eot",
 "assets/fonts/glyphicons-halflings-regular.svg",
 "assets/fonts/glyphicons-halflings-regular.ttf",
 "assets/fonts/glyphicons-halflings-regular.woff",
 "assets/fonts/glyphicons-halflings-regular.woff2",
 "assets/ico/favicon.ico",
 "assets/images/LZGliderFortIndep.JPG",
 "assets/images/apple-touch-icon.png",
 "assets/images/hangglider.icon.100x100.png",
 "assets/images/hangglider.icon.300x300.png",
 "assets/images/hangglider.icon.600x600.png",
 "assets/images/hangglider.icon.README.txt",
 "assets/images/icon-192.png",
 "assets/images/icon-512.png",
 "assets/images/icon-maskable-512.png",
 "assets/js/site.js",
 "db/index.html",
 "forums/index.html",
 "forums/signup/index.html",
 "index.html",
 "join/index.html",
 "live/index.html",
 "manifest.webmanifest",
 "members/index.html",
 "miscellaneous/index.html",
 "miscellaneous/recipe-cocktails/index.html",
 "miscellaneous/recipe-goat/index.html",
 "miscellaneous/recipe-smittysauce/index.html",
 "sites/alps/index.html",
 "sites/austria/index.html",
 "sites/bayarea/index.html",
 "sites/index.html",
 "sites/laketahoe-renoarea/index.html",
 "sites/lakeview/index.html",
 "sites/mendocino/index.html",
 "sites/mexico/index.html",
 "sites/owensvalley/index.html",
 "sites/sierranevada/index.html",
 "sites/socal/index.html",
 "sites/sonorapass-mono-mammoth/index.html",
 "sites/sweden/index.html",
 "sites/tam/index.html"
];

const CACHE = `bhgc-${VERSION}`;
const ROOT = new URL("./", self.location).pathname;
const PRECACHED = new Set(FILES.map((file) => ROOT + file));
const TIMEOUT_MS = 4000;

// The "?v=" query gets past CDN and browser caches, which may hold old copies
async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async (file) => {
    const response = await fetch(`${ROOT}${file}?v=${VERSION}`, { cache: "reload" });
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    await cache.put(ROOT + file, response);
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys
      .filter((key) => key.startsWith("bhgc-") && key !== CACHE)
      .map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

/** Pages: the network first, so announcements are current; else the saved copy */
async function page(request, path) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(path);
  const network = fetch(request).then((response) => {
    if (response.ok && !response.redirected) cache.put(path, response.clone());
    return response;
  });
  if (!saved) return network;
  network.catch(() => {});
  const slow = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS, saved));
  return Promise.race([network.then((r) => (r.status >= 500 ? saved : r)), slow])
    .catch(() => saved);
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  let path = url.pathname;
  if (path.endsWith("/")) path += "index.html";

  // "/sites" -> "/sites/", so relative links keep working offline
  if (event.request.mode === "navigate" && PRECACHED.has(`${path}/index.html`)) {
    event.respondWith(Response.redirect(`${url.pathname}/`, 301));
    return;
  }

  // Anything else, e.g. /mailman/, is left to the browser
  if (!PRECACHED.has(path)) return;

  if (path.endsWith(".html")) {
    event.respondWith(page(event.request, path));
  } else {
    event.respondWith(caches.match(path, { cacheName: CACHE })
      .then((saved) => saved ?? fetch(event.request)));
  }
});
