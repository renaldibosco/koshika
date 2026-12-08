// Koshika core: router, helpers, network, local storage, saved items, theme.
(function () {
  "use strict";
  var K = window.Koshika = window.Koshika || {};
  var CFG = window.KOSHIKA_CONFIG || {};
  K.cfg = CFG;
  K.$ = function (id) { return document.getElementById(id); };
  K.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  K.fmt = function (n, d) { return Number(n).toLocaleString("en-IN", { maximumFractionDigits: d == null ? 1 : d }); };
  K.toast = function (msg) {
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  };
  K.loading = function (el, msg) { el.innerHTML = '<div class="empty"><span class="spin"></span> ' + K.esc(msg || "Loading…") + "</div>"; };
  K.error = function (el, msg) { el.innerHTML = '<div class="empty"><span class="big">⚠️</span>' + K.esc(msg) + "</div>"; };

  // ---------- local storage (one browser only) ----------
  K.store = {
    get: function (k, d) { try { var v = localStorage.getItem("koshika." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("koshika." + k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- network ----------
  // Try the public API directly (NCBI E-utilities, Europe PMC and RCSB allow this); if the browser blocks it, go through our /api/proxy.
  // fetch with a time limit, so a silent network never leaves a bench spinning forever
  function timed(url, init, ms) {
    var c = window.AbortController ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, ms);
    if (c) init.signal = c.signal;
    return fetch(url, init).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e.name === "AbortError" ? new Error("timed out") : e; });
  }
  function viaProxy(url, opts) {
    return timed("/api/proxy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url, method: opts.method || "GET", body: opts.body || "", contentType: opts.contentType || "" }) }, opts.timeout || 45000)
      .then(function (r) { if (!r.ok) throw new Error("proxy " + r.status); return r.json(); })
      .then(function (j) { if (!j.status || j.status >= 400) throw new Error(j.status ? "HTTP " + j.status : "the data service did not answer"); return j.text; });
  }
  // Hosts that did not answer directly on this network are sent through the proxy for the rest of the visit.
  var slow = {};
  try { slow = JSON.parse(sessionStorage.getItem("koshika.slowHosts") || "{}"); } catch (e) {}
  function host(u) { try { return new URL(u).host; } catch (e) { return ""; } }
  K.net = function (url, opts) {
    opts = opts || {};
    var h = host(url);
    if (opts.proxy || slow[h]) return viaProxy(url, opts);
    return timed(url, { method: opts.method || "GET", body: opts.body || undefined, headers: opts.contentType ? { "Content-Type": opts.contentType } : undefined }, 8000)
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .catch(function (e) {
        if (/HTTP 4/.test(e.message)) throw e;
        slow[h] = 1; try { sessionStorage.setItem("koshika.slowHosts", JSON.stringify(slow)); } catch (x) {}
        return viaProxy(url, opts);
      });
  };
  K.json = function (url, opts) { return K.net(url, opts).then(function (t) { return JSON.parse(t); }); };
  var EU = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
  K.eutils = function (tool, params) {
    var q = Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    q += "&tool=" + encodeURIComponent(CFG.ncbiTool || "koshika") + (CFG.ncbiEmail ? "&email=" + encodeURIComponent(CFG.ncbiEmail) : "");
    return K.net(EU + tool + ".fcgi?" + q);
  };

  // ---------- hand-off between benches ----------
  K.handoff = function (target, payload) { K.store.set("handoff." + target, payload); location.hash = "#/" + target; };
  K.takeHandoff = function (target) { var v = K.store.get("handoff." + target, null); if (v) K.store.set("handoff." + target, null); return v; };
  K.download = function (name, text, type) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  // ---------- saved items (cloud when signed in, else this device) ----------
  K.saved = {
    list: function () { return K.account && K.account.user ? K.account.list() : Promise.resolve(K.store.get("saved", [])); },
    add: function (kind, title, data) {
      if (K.account && K.account.user) return K.account.add(kind, title, data).then(function () { K.toast("Saved to your account"); });
      var all = K.store.get("saved", []); all.unshift({ id: "l" + Date.now(), kind: kind, title: title, data: data, created_at: new Date().toISOString() });
      K.store.set("saved", all.slice(0, 200)); K.toast("Saved on this device. Sign in to keep it everywhere."); return Promise.resolve();
    },
    remove: function (id) {
      if (K.account && K.account.user && String(id)[0] !== "l") return K.account.remove(id);
      K.store.set("saved", K.store.get("saved", []).filter(function (x) { return x.id !== id; })); return Promise.resolve();
    }
  };

  // ---------- router ----------
  var NAMES = { home: "Home", workbench: "Sequence Workbench", primer: "Primer Studio", search: "NCBI Search", blast: "BLAST", literature: "Literature", wiki: "Bacillus Wiki", structure: "3D Structures", account: "Account & Saved", about: "About" };
  K.views = {};
  function route() {
    var parts = (location.hash.replace(/^#\/?/, "") || "home").split("/");
    var v = NAMES[parts[0]] ? parts[0] : "home";
    document.querySelectorAll("[data-view]").forEach(function (s) { s.classList.toggle("hidden", s.getAttribute("data-view") !== v); });
    document.querySelectorAll("#nav a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#/" + v); });
    K.$("crumb").textContent = "Koshika  ›  " + NAMES[v];
    document.title = NAMES[v] + " · Koshika";
    K.$("rail").classList.remove("open"); var sc = document.querySelector(".scrim"); if (sc) sc.remove();
    if (K.views[v] && K.views[v].show) K.views[v].show(parts.slice(1));
    window.scrollTo(0, 0);
  }
  K.start = function () {
    Object.keys(K.views).forEach(function (k) { if (K.views[k].init) try { K.views[k].init(); } catch (e) { console.error(k, e); } });
    window.addEventListener("hashchange", route); route();
    var th = K.store.get("theme", "light"); document.documentElement.setAttribute("data-theme", th);
    K.$("themeBtn").onclick = function () { th = th === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-theme", th); K.store.set("theme", th); };
    K.$("menuBtn").onclick = function () {
      K.$("rail").classList.add("open"); var s = document.createElement("div"); s.className = "scrim"; document.body.appendChild(s);
      s.onclick = function () { K.$("rail").classList.remove("open"); s.remove(); };
    };
  };
})();
