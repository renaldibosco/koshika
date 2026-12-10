// Koshika service worker: keeps the app's own files on the device so it opens fast on slow or patchy mobile data.
// Pages: network first (fresh), falling back to the saved copy. Styles, scripts, icons: saved copy first, refreshed in the background.
// Data from NCBI, Europe PMC, RCSB, SubtiWiki, Supabase and /api is never cached here.
var CACHE = "koshika-v20261210d";

self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function timeout(ms, p) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error("timeout")); }, ms); p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); }); }); }

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.indexOf("/api/") === 0) return;

  if (req.mode === "navigate") {
    var key = url.pathname === "/primer.html" ? "/primer.html" : "/";
    e.respondWith(timeout(6000, fetch(req)).then(function (res) {
      // A weak or meddling network can hand back something that is not the page (a cut-off file, a stylesheet, an operator page).
      // Only trust a complete HTML page; otherwise show the last good copy kept on the device.
      var ct = res.headers.get("content-type") || "";
      if (!res.ok || ct.indexOf("text/html") < 0) return caches.match(key).then(function (r) { return r || res; });
      var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(url.pathname === "/primer.html" ? "/primer.html" : "/", copy); });
      return res;
    }).catch(function () { return caches.match(url.pathname === "/primer.html" ? "/primer.html" : "/").then(function (r) { return r || fetch(req); }); }));
    return;
  }
  if (/\.(css|js|svg|png|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; });
        if (hit) { net.catch(function () {}); return hit; }
        return net;
      });
    }));
  }
});
