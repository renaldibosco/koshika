// Koshika core: router, helpers, network, local storage, saved items, theme.
(function () {
  "use strict";
  var K = window.Koshika = window.Koshika || {};
  var CFG = window.KOSHIKA_CONFIG || {};
  K.cfg = CFG;
  K.$ = function (id) { return document.getElementById(id); };
  K.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  K.fmt = function (n, d) { return Number(n).toLocaleString("en-IN", { maximumFractionDigits: d == null ? 1 : d }); };
  function announce(msg) { var el = K.$("liveRegion"); if (el) { el.textContent = ""; setTimeout(function () { el.textContent = msg; }, 60); } }
  K.announce = announce;
  K.toast = function (msg) {
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    announce(msg);   // a toast that only appears is invisible to a screen reader
    setTimeout(function () { t.remove(); }, 2600);
  };
  K.loading = function (el, msg) { el.innerHTML = '<div class="empty"><span class="spin"></span> ' + K.esc(msg || "Loading…") + "</div>"; };
  K.error = function (el, msg) { el.innerHTML = '<div class="empty"><span class="big" data-ic="warn"></span>' + K.esc(msg) + "</div>"; };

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
  // ---------- keep the whole site on the device ----------
  // The service worker saves a file once it has been asked for, which means a student who
  // opened three benches has three benches when the signal goes. This asks for everything
  // once, so the rest is there too. It is a plain fetch per file: the service worker is
  // already listening and stores each one as it arrives, so there is nothing to keep in step.
  K.cacheAll = function (onProgress) {
    var v = window.KOSHIKA_V || "", q = v ? "?v=" + v : "";
    var files = ["/", "css/app.css" + q, "manifest.webmanifest", "vendor/3Dmol-min.js"];
    Object.keys(LAZY).forEach(function (k) { files.push("js/" + LAZY[k] + ".js" + q); });
    ["icons", "lang", "config", "seq", "core", "home", "account"].forEach(function (k) { files.push("js/" + k + ".js" + q); });
    var done = 0, bytes = 0, failed = 0, total = files.length;
    return files.reduce(function (chain, f) {
      return chain.then(function () {
        return fetch(f, { cache: "no-cache" })
          .then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { bytes += b.size; })
          .catch(function () { failed++; })
          .then(function () { done++; if (onProgress) onProgress(done, total, bytes, failed); });
      });
    }, Promise.resolve()).then(function () { return { total: total, bytes: bytes, failed: failed }; });
  };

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
  var NAMES = { home: "Home", workbench: "Sequence Workbench", primer: "Primer Studio", search: "NCBI Search", blast: "BLAST", literature: "Literature", wiki: "Bacillus Wiki", structure: "3D Structures", gel: "Gel Simulator", calc: "Lab Calculators", plasmid: "Plasmid Studio", stats: "Stats & Graphs", align: "Alignment & Tree", protein: "Protein Properties", assay: "Assay Analysis", buffer: "Buffers & Media", gene: "Gene Explorer", sanger: "Sanger Viewer", crispr: "CRISPR Designer", microbe: "Microbe ID", teach: "Practicals", account: "Account & Saved", about: "About", help: "Help & FAQ", privacy: "Privacy & Terms" };
  // one line per bench, used as the page description so a search result or a shared link
  // says what that page does rather than repeating the site's tagline
  var DESC = {
    home: "A complete dry laboratory in your browser: sequence analysis, PCR primer design, BLAST, plasmid maps, gels, statistics and more. Free, and it works on a phone.",
    workbench: "Read a DNA, RNA or protein sequence: composition, GC content, reverse complement, translation, open reading frames and restriction sites.",
    primer: "Design PCR primers by the published Primer3 method, with nearest-neighbour melting temperatures and a specificity check at NCBI.",
    blast: "Run a BLAST search against NCBI's databases from your browser, and keep the result when you come back.",
    structure: "Load any protein structure from the Protein Data Bank and turn it in 3D.",
    gel: "Predict where DNA bands will run on an agarose gel before you pour one, for PCR products and restriction digests.",
    calc: "Nine everyday laboratory calculations: molarity, dilution, primer resuspension, ligation ratio, annealing temperature, master mix and more.",
    plasmid: "Draw a map of a plasmid, find the enzymes that cut it once, and check a cloning plan before you spend money on it.",
    stats: "Mean, standard deviation, confidence interval, t-test and ANOVA from laboratory readings, with a chart to download.",
    align: "Align several sequences, see what they share, and build a phylogenetic tree by neighbour joining.",
    protein: "Molecular weight, isoelectric point, extinction coefficient and hydropathy for any protein sequence.",
    assay: "qPCR relative expression by the 2^-ddCt method, amplification efficiency from a standard curve, and growth rate from OD readings.",
    buffer: "What to weigh out for any buffer or medium, scaled to the volume you want, with standard recipes.",
    crispr: "Find CRISPR guide RNAs in a gene for SpCas9, SaCas9 or Cas12a, ranked on published rules, with the sequence to order.",
    sanger: "Open the .ab1 file a sequencing service sends back: chromatogram peaks, quality scores, end trimming and a clean sequence, all inside your browser.",
    gene: "Look a gene up in nineteen species including wheat, maize, sorghum, millet and pulses: location, transcripts, sequences and pathways. Crop genomes can be searched by identifier.",
    search: "Search NCBI nucleotide, protein, gene and PubMed from one box.",
    wiki: "Live gene pages for Bacillus subtilis 168, with sequence, protein and function from SubtiWiki.",
    literature: "Search 40 million papers through Europe PMC, with open-access full text where it exists.",
    microbe: "Identify a bacterium from its 16S rRNA sequence against NCBI type strains, with the published identity thresholds and an honest account of what 16S cannot settle.",
    teach: "Eleven ready-made dry-lab practicals for a biotechnology class, each with the steps, the expected answer and a question to discuss. Free to print and adapt.",
    account: "Your saved sequences, primers and results, available on any device.",
    about: "Who built Koshika, the methods it follows, and how to cite it.",
    help: "How to use each bench, and answers to common questions.",
    privacy: "What Koshika stores, what it does not, and how to delete it."
  };
  K.views = {};

  // Benches load the first time you open them. The home page then needs about a quarter
  // of the javascript it used to, which is the difference between opening and not opening
  // on a weak mobile connection.
  var LAZY = {
    workbench: "workbench", primer: "primerview", search: "search", blast: "blast",
    literature: "literature", wiki: "wiki", structure: "structure", gel: "gel",
    calc: "calc", plasmid: "plasmid", stats: "stats", align: "align",
    protein: "protein", assay: "assay", buffer: "buffer", gene: "gene", sanger: "sanger", crispr: "crispr", microbe: "microbe", teach: "teach", account: "account"
  };
  var pending = {};
  function ensure(v) {
    if (K.views[v] || !LAZY[v]) return Promise.resolve();
    if (pending[v]) return pending[v];
    pending[v] = new Promise(function (ok, fail) {
      var s = document.createElement("script");
      s.src = "js/" + LAZY[v] + ".js?v=" + (window.KOSHIKA_V || "1");
      s.onload = function () {
        try { if (K.views[v] && K.views[v].init) K.views[v].init(); } catch (e) { console.error(v, e); }
        ok();
      };
      s.onerror = function () { pending[v] = null; fail(new Error("offline")); };
      document.head.appendChild(s);
    });
    return pending[v];
  }
  function route() {
    var parts = (location.hash.replace(/^#\/?/, "") || "home").split("/");
    var v = NAMES[parts[0]] ? parts[0] : "home";
    document.querySelectorAll("[data-view]").forEach(function (s) { s.classList.toggle("hidden", s.getAttribute("data-view") !== v); });
    document.querySelectorAll("#nav a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#/" + v); });
    var cname = NAMES[v];
    if (K.lang && K.lang.get() !== "en" && K.lang.word) cname = K.lang.word(cname) || cname;
    K.$("crumb").textContent = "Koshika  ›  " + cname;
    document.title = (v === "home" ? "Koshika · India's Dry Laboratory" : NAMES[v] + " · Koshika");
    var md = document.querySelector('meta[name="description"]');
    if (md && DESC[v]) md.setAttribute("content", DESC[v]);
    document.body.setAttribute("data-bench", v);
    K.$("nav").querySelectorAll("a").forEach(function (a) {
      var on = a.getAttribute("href") === "#/" + v;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });   // the page takes on that bench's colour
    if (K.fillIcons) K.fillIcons();
    if (K.lang && v === "home") try { K.lang.apply(K.lang.get()); } catch (e) {}
    K.$("rail").classList.remove("open"); var sc = document.querySelector(".scrim"); if (sc) sc.remove();
    window.scrollTo(0, 0);
    var sec = document.querySelector('[data-view="' + v + '"]');
    if (!K.views[v] && LAZY[v] && sec) sec.classList.add("loadingview");
    ensure(v).then(function () {
      if (sec) sec.classList.remove("loadingview");
      if (K.views[v] && K.views[v].show) K.views[v].show(parts.slice(1));
      if (K.fillIcons) K.fillIcons(sec || document);
    }).catch(function () {
      if (sec) {
        sec.classList.remove("loadingview");
        var box = sec.querySelector(".card");
        if (box) K.error(box, "This bench could not be downloaded. You may be offline: the pages you have already opened still work, and this one will load when the connection returns.");
      }
    });
  }
  // version, shown on the About page and in the footer so a figure can be traced to a build
  K.version = (window.KOSHIKA_CONFIG && window.KOSHIKA_CONFIG.version) || "1.0";
  K.built = (window.KOSHIKA_CONFIG && window.KOSHIKA_CONFIG.built) || "";
  function stamp() {
    ["abVer", "abVer2"].forEach(function (id) { var e = K.$(id); if (e) e.textContent = K.version; });
    var d = K.$("abDate"); if (d) d.textContent = K.built;
    var f = K.$("footVer"); if (f) f.textContent = "v" + K.version + (K.built ? " · " + K.built : "") + (window.KOSHIKA_V ? " · build " + window.KOSHIKA_V : "");
  }
  // The offline button lives on a static page, so it is wired here rather than in a view.
  function wireOffline() {
    var b = K.$("offlineGo"), s = K.$("offlineStat");
    if (!b || !s) return;
    if (!("serviceWorker" in navigator) || location.protocol !== "https:") {
      b.disabled = true;
      s.textContent = "Saving for offline needs the live site at koshika-dun.vercel.app.";
      return;
    }
    b.onclick = function () {
      b.disabled = true;
      K.cacheAll(function (done, total, bytes) {
        s.textContent = "Saving " + done + " of " + total + " files · " + Math.round(bytes / 1024) + " KB";
      }).then(function (r) {
        b.disabled = false;
        if (r.failed) {
          s.textContent = r.failed + " of " + r.total + " files could not be fetched. Try again on a better connection.";
        } else {
          s.textContent = "Saved. " + Math.round(r.bytes / 1024) + " KB on this device; all nineteen benches now open offline.";
          K.announce("Koshika saved for offline use");
        }
      });
    };
  }

  // Supabase keeps its session under a key beginning sb-. Checking for one here means
  // account.js itself can wait: twenty kilobytes that a first-time visitor never needs.
  function hasSavedSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && localStorage.getItem(k)) return true;
      }
    } catch (e) {}
    return false;
  }

  // ---------- am I looking at an old copy? ----------
  // The service worker falls back to the saved page when the network is slow, and that saved
  // page asks for the script URLs of the build it came from, so the whole app can quietly be
  // a week old with nothing on screen to say so. This asks the server what the current build
  // is and offers a real way out. It catches every cause — stale worker cache, stale browser
  // cache, a tab left open for days — because it compares what is running with what is live
  // rather than trying to reason about which cache did it.
  function offerUpdate(live) {
    if (document.getElementById("updBar")) return;
    var bar = document.createElement("div");
    bar.id = "updBar"; bar.className = "updbar"; bar.setAttribute("role", "status");
    bar.innerHTML = '<span>You are viewing a saved copy of Koshika. A newer version is available.</span>' +
      '<button class="btn sm" id="updGo">Update</button><button class="x" id="updNo" aria-label="Dismiss">\u00d7</button>';
    document.body.appendChild(bar);
    announce("A newer version of Koshika is available");
    K.$("updNo").onclick = function () { bar.remove(); };
    K.$("updGo").onclick = function () {
      K.$("updGo").disabled = true; K.$("updGo").textContent = "Updating\u2026";
      var done = function () { location.replace(location.pathname + "?u=" + Date.now() + location.hash); };
      // clear every saved copy and retire the worker, or the reload just serves the same files
      var jobs = [];
      try { if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
      try {
        if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
          return Promise.all(rs.map(function (r) { return r.unregister(); }));
        }));
      } catch (e) {}
      Promise.all(jobs).catch(function () {}).then(done);
      setTimeout(done, 4000);   // never leave the button spinning
    };
  }

  function checkBuild() {
    if (!navigator.onLine || !window.fetch) return;
    var mine = window.KOSHIKA_V;
    if (!mine) return;
    fetch("js/config.js?fresh=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        if (!txt) return;
        var m = /KOSHIKA_V\s*=\s*"([^"]+)"/.exec(txt);
        if (m && m[1] && m[1] !== mine) offerUpdate(m[1]);
      })
      .catch(function () {});
  }

  K.start = function () {
    stamp();
    wireOffline();
    // after first paint, and only once: this is a diagnosis, not part of loading the page
    setTimeout(checkBuild, 3500);
    // Load the account module only for someone it concerns: a saved session to restore, or a
    // confirmation or password-reset link that brought them here. Opening #/account loads it
    // through the ordinary lazy route. Everything in core guards on K.account being absent,
    // so until then saving simply goes to this device, which is the signed-out behaviour.
    if (/access_token=|error_description=|[?&#]code=/.test(location.hash + location.search) || hasSavedSession()) {
      ensure("account").catch(function () {});
    }
    if (K.lang) try { K.lang.apply(K.lang.get()); } catch (e) {}
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) { try { navigator.serviceWorker.register("/sw.js"); } catch (e) {} }
    Object.keys(K.views).forEach(function (k) { if (K.views[k].init) try { K.views[k].init(); } catch (e) { console.error(k, e); } });
    window.addEventListener("hashchange", route); route();
    // ---------- appearance: mode, accent, text size ----------
    var AP = K.store.get("appearance", { mode: K.store.get("theme", "system"), accent: "indigo", size: "m", density: "roomy", finish: "lab", icons: "auto" });
    var mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
    var ACC = [["indigo", "#4338ca", "Indigo"], ["teal", "#0f766e", "Teal"], ["saffron", "#c2410c", "Saffron"], ["emerald", "#15803d", "Emerald"], ["rose", "#be123c", "Rose"], ["ocean", "#1d4ed8", "Ocean"], ["graphite", "#334155", "Graphite"]];
    function apply() {
      var r = document.documentElement, dark = AP.mode === "dark" || (AP.mode === "system" && mq && mq.matches);
      r.setAttribute("data-theme", dark ? "dark" : "light");
      if (AP.accent && AP.accent !== "indigo") r.setAttribute("data-accent", AP.accent); else r.removeAttribute("data-accent");
      if (AP.size && AP.size !== "m") r.setAttribute("data-size", AP.size); else r.removeAttribute("data-size");
      if (AP.density === "tight") r.setAttribute("data-density", "tight"); else r.removeAttribute("data-density");
      if (AP.finish && AP.finish !== "lab") r.setAttribute("data-finish", AP.finish); else r.removeAttribute("data-finish");
      // Auto: a hairline reads beautifully on a laptop and disappears on a phone,
      // so the default follows the screen rather than forcing one answer on both.
      var ic = AP.icons || "auto";
      if (ic === "auto") ic = (window.matchMedia && matchMedia("(max-width:760px)").matches) ? "bold" : "fine";
      if (ic !== "line") r.setAttribute("data-icons", ic); else r.removeAttribute("data-icons");
      var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = getComputedStyle(r).getPropertyValue("--r1").trim() || "#1e1b4b";
      K.store.set("appearance", AP);
      try { window.dispatchEvent(new Event("koshika:appearance")); } catch (e) {}
    }
    if (mq && mq.addEventListener) mq.addEventListener("change", function () { if (AP.mode === "system") apply(); });
    if (window.matchMedia) { var mqw = matchMedia("(max-width:760px)"); if (mqw.addEventListener) mqw.addEventListener("change", function () { if ((AP.icons || "auto") === "auto") apply(); }); }
    apply();
    K.$("themeBtn").setAttribute("aria-expanded", "false");
    K.$("themeBtn").onclick = function () {
      var seg = function (key, opts) { return '<div class="seg" data-k="' + key + '">' + opts.map(function (o) { return '<button data-v="' + o[0] + '"' + (AP[key] === o[0] ? ' class="on"' : "") + ">" + o[1] + "</button>"; }).join("") + "</div>"; };
      var el = document.createElement("div"); el.className = "ap"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Appearance");
      K.$("themeBtn").setAttribute("aria-expanded", "true");
      var shut = function () { el.remove(); K.$("themeBtn").setAttribute("aria-expanded", "false"); K.$("themeBtn").focus(); document.removeEventListener("keydown", esckey); };
      var esckey = function (ev) { if (ev.key === "Escape") shut(); };
      document.addEventListener("keydown", esckey);
      el.innerHTML = '<div class="panel"><h3>Appearance<button class="x" aria-label="Close">✕</button></h3>' +
        '<div class="preview" id="apPrev"><div class="pv-rail"></div><div class="pv-body"><span class="pv-h"></span><span class="pv-l"></span><span class="pv-l short"></span><div class="pv-kpi"><i></i><i></i><i></i></div></div></div>' +
        '<div class="lab">Mode</div>' + seg("mode", [["light", "Light"], ["dark", "Dark"], ["system", "Auto"]]) +
        '<div class="lab">Finish</div>' + seg("finish", [["lab", "Lab"], ["paper", "Paper"], ["console", "Console"]]) +
        '<div class="lab">Density</div>' + seg("density", [["roomy", "Roomy"], ["tight", "Tight"]]) +
        '<div class="lab">Icons</div><div class="seg wrap" data-k="icons">' +
          [["auto", "Auto"], ["fine", "Fine"], ["line", "Line"], ["bold", "Bold"], ["schematic", "Schematic"], ["soft", "Soft"], ["plated", "Plated"], ["mono", "Mono"]]
            .map(function (o) { return '<button data-v="' + o[0] + '"' + (AP.icons === o[0] ? ' class="on"' : "") + ">" + o[1] + "</button>"; }).join("") + "</div>" +
        '<div class="lab">Accent colour</div><div class="sw">' + ACC.map(function (a) { return '<button data-a="' + a[0] + '" title="' + a[2] + '" aria-label="' + a[2] + '" style="background:' + a[1] + '"' + (AP.accent === a[0] ? ' class="on"' : "") + "></button>"; }).join("") + "</div>" +
        '<div class="lab">Text size</div>' + seg("size", [["s", "A−"], ["m", "A"], ["l", "A+"], ["xl", "A++"]]) +
        (K.lang ? '<div class="lab">Language</div><div class="seg" data-k="lang">' + K.lang.list.map(function (L) {
          return '<button data-l="' + L.code + '"' + (K.lang.get() === L.code ? ' class="on"' : "") + ">" + L.label + "</button>";
        }).join("") + '</div><p class="hint" id="langNote"></p>' : "") +
        '<p class="hint">Saved on this device. Auto follows your phone or computer setting.</p></div>';
      document.body.appendChild(el);
      var close = function () { shut(); document.removeEventListener("keydown", esc_); };
      var esc_ = function (e) { if (e.key === "Escape") close(); };
      document.addEventListener("keydown", esc_);
      el.onclick = function (e) {
        var t = e.target;
        if (t === el || t.classList.contains("x")) return close();
        if (t.dataset.a) { AP.accent = t.dataset.a; el.querySelectorAll(".sw button").forEach(function (b) { b.classList.toggle("on", b === t); }); apply(); }
        if (t.dataset.v) { var k = t.parentNode.dataset.k; AP[k] = t.dataset.v; t.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === t); }); apply(); }
        if (t.dataset.l && K.lang) { K.lang.set(t.dataset.l); t.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === t); }); var n = K.$("langNote"); if (n) n.textContent = t.dataset.l === "en" ? "" : "The benches stay in English: gene and enzyme names are the same in every laboratory."; }
      };
      el.querySelector(".x").focus();
    };
    // Quick switch: press / or Ctrl-K anywhere and type a few letters of a bench name.
    function quick() {
      if (document.querySelector(".qs")) return;
      var el = document.createElement("div"); el.className = "qs"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Go to a bench");
      var keys = Object.keys(NAMES);
      el.innerHTML = '<div class="qsbox"><input class="in" id="qsIn" placeholder="Go to a bench…" autocomplete="off"><div class="qslist" id="qsList"></div><p class="hint">Enter to open · Esc to close</p></div>';
      document.body.appendChild(el);
      var sel = 0, shown = keys;
      function draw() {
        var q = K.$("qsIn").value.trim().toLowerCase();
        shown = keys.filter(function (k) { return !q || NAMES[k].toLowerCase().indexOf(q) >= 0 || k.indexOf(q) >= 0; });
        if (sel >= shown.length) sel = 0;
        K.$("qsList").innerHTML = shown.map(function (k, i) {
          return '<button class="qsrow' + (i === sel ? " on" : "") + '" data-go="' + k + '"><span class="dot" data-ic="' + k + '"></span>' + K.esc(NAMES[k]) + "</button>";
        }).join("") || '<p class="hint" style="padding:10px 4px">Nothing matches that.</p>';
        if (K.fillIcons) K.fillIcons(K.$("qsList"));
      }
      function close() { el.remove(); document.removeEventListener("keydown", nav); }
      function go(k) { close(); location.hash = "#/" + k; }
      function nav(e) {
        if (e.key === "Escape") return close();
        if (e.key === "ArrowDown") { sel = Math.min(shown.length - 1, sel + 1); draw(); e.preventDefault(); }
        if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
        if (e.key === "Enter" && shown[sel]) { go(shown[sel]); e.preventDefault(); }
      }
      document.addEventListener("keydown", nav);
      el.onclick = function (e) { if (e.target === el) return close(); var b = e.target.closest("[data-go]"); if (b) go(b.dataset.go); };
      K.$("qsIn").oninput = function () { sel = 0; draw(); };
      draw(); K.$("qsIn").focus();
    }
    document.addEventListener("keydown", function (e) {
      var t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return quick(); }
      if (e.key === "/" && !typing) { e.preventDefault(); quick(); }
    });
    K.$("menuBtn").onclick = function () {
      K.$("rail").classList.add("open"); var s = document.createElement("div"); s.className = "scrim"; document.body.appendChild(s);
      s.onclick = function () { K.$("rail").classList.remove("open"); s.remove(); };
    };
  };
})();
