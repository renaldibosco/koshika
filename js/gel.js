// Koshika Gel Simulator: predicts where DNA bands run on an agarose gel.
// Model: migration is linear in log10(size) across the separation range of the chosen agarose percentage
// (the standard semi-log relationship); fragments outside the range bunch near the well or run near the front.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  // Common ladders (sizes in bp; the bold reference band is drawn brighter). Generic values used by most suppliers.
  var LADDERS = {
    "100bp": { name: "100 bp ladder", bands: [1500, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100], bold: [500, 1000] },
    "1kb": { name: "1 kb ladder", bands: [10000, 8000, 6000, 5000, 4000, 3000, 2500, 2000, 1500, 1000, 750, 500, 250], bold: [3000, 1000] },
    "50bp": { name: "50 bp ladder", bands: [1000, 800, 600, 500, 400, 350, 300, 250, 200, 150, 100, 50], bold: [500, 250] },
    "lambda": { name: "λ DNA / HindIII", bands: [23130, 9416, 6557, 4361, 2322, 2027, 564], bold: [] }
  };
  // Effective separation range (bp) for each agarose %, from standard gel guides.
  var RANGE = { "0.7": [800, 12000], "0.8": [700, 10000], "1": [500, 10000], "1.2": [400, 7000], "1.5": [200, 3000], "2": [100, 2000], "2.5": [70, 1500], "3": [50, 1000] };
  var STAINS = { etbr: { bg: "#120a1a", band: [255, 140, 70], name: "Ethidium bromide (UV)" }, sybr: { bg: "#061409", band: [120, 255, 140], name: "SYBR Safe / Green" }, white: { bg: "#e8edf5", band: [30, 41, 59], name: "Printable (dark bands)" } };

  var lanes = [];
  function suggestLadder(sizes) {
    var all = [].concat.apply([], sizes); if (!all.length) return "1kb";
    var mx = Math.max.apply(null, all);
    return mx <= 1000 ? "100bp" : mx <= 1500 ? "100bp" : "1kb";
  }
  function suggestAgarose(sizes) {
    var all = [].concat.apply([], sizes); if (!all.length) return "1";
    var mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
    if (mx <= 600) return "2"; if (mx <= 3000 && mn < 300) return "1.5"; if (mx <= 3000) return "1.2"; if (mx >= 8000) return "0.8"; return "1";
  }
  function parseSizes(t) {
    return String(t || "").split(/[^0-9.kK]+/).map(function (x) { if (!x) return 0; var k = /k/i.test(x); var n = parseFloat(x); return Math.round(k ? n * 1000 : n); }).filter(function (n) { return n >= 10 && n <= 100000; });
  }

  function pos(size, rng, top, bottom) {
    var lo = Math.log10(rng[0]), hi = Math.log10(rng[1]), l = Math.log10(size);
    var f = (hi - l) / (hi - lo); // 0 at the top of the range, 1 at the bottom
    if (f < 0) f = -0.06 * (1 - Math.exp(f * 3)) ; // larger than range: compress just below the well
    if (f > 1) f = 1 + 0.08 * (1 - Math.exp(-(f - 1) * 3)); // smaller: compress near the dye front
    return top + (bottom - top) * (0.06 + 0.86 * f);
  }

  function draw() {
    var cv = $("gelCanvas"), ctx = cv.getContext("2d");
    var lad = LADDERS[$("gelLadder").value], rng = RANGE[$("gelAg").value], st = STAINS[$("gelStain").value];
    var cols = [{ label: lad.name.replace(" ladder", ""), bands: lad.bands, ladder: true }].concat(lanes);
    var W = Math.max(520, Math.min(980, 120 + cols.length * 92)), H = 560, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    // gel slab
    ctx.fillStyle = "#0b1020"; ctx.fillRect(0, 0, W, H);
    var gx = 70, gy = 36, gw = W - 90, gh = H - 70;
    var g = ctx.createLinearGradient(0, gy, 0, gy + gh); g.addColorStop(0, st.bg); g.addColorStop(1, shade(st.bg, 10));
    roundRect(ctx, gx, gy, gw, gh, 12); ctx.fillStyle = g; ctx.fill();
    var lw = gw / cols.length, top = gy + 18, bottom = gy + gh - 16;
    ctx.font = "600 12px Inter, system-ui, sans-serif"; ctx.textAlign = "center";
    cols.forEach(function (c, i) {
      var cx = gx + lw * (i + 0.5), bw = Math.min(64, lw * 0.7);
      // well
      ctx.fillStyle = $("gelStain").value === "white" ? "rgba(15,23,42,.25)" : "rgba(255,255,255,.18)"; ctx.fillRect(cx - bw / 2, top - 10, bw, 7);
      // label
      ctx.fillStyle = "#c7d2fe"; ctx.fillText(trim(c.label, 12), cx, 24);
      // bands: equal moles → brightness grows with size (more dye per molecule); ladder bold bands brighter
      var mx = Math.max.apply(null, c.bands.concat([1]));
      c.bands.forEach(function (b) {
        var y = pos(b, rng, top, bottom), amt = c.ladder ? (lad.bold.indexOf(b) >= 0 ? 1 : 0.6) : 0.45 + 0.55 * Math.min(1, Math.log10(b) / Math.log10(Math.max(mx, 10)));
        band(ctx, cx, y, bw, amt, st);
      });
    });
    // ladder size labels
    ctx.textAlign = "right"; ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.fillStyle = "#94a3b8";
    var last = -99;
    lad.bands.slice().sort(function (a, b) { return b - a; }).forEach(function (b) {
      var y = pos(b, rng, top, bottom); if (y - last < 12) return; last = y;
      ctx.fillText(b >= 1000 ? (b / 1000) + " kb" : b + " bp", gx - 8, y + 4);
    });
    ctx.textAlign = "left"; ctx.fillStyle = "#64748b"; ctx.font = "500 11px Inter, system-ui, sans-serif";
    ctx.fillText($("gelAg").value + "% agarose · " + st.name + " · simulated", gx, H - 12);
    ctx.textAlign = "right"; ctx.fillText("Koshika", W - 20, H - 12);
    table(cols, rng);
  }
  function band(ctx, cx, y, bw, amt, st) {
    var c = st.band, a = Math.max(0.25, Math.min(1, amt));
    ctx.save();
    if (st.bg !== "#e8edf5") { ctx.shadowColor = "rgba(" + c.join(",") + "," + (0.8 * a) + ")"; ctx.shadowBlur = 10; }
    var g = ctx.createLinearGradient(0, y - 3, 0, y + 3);
    g.addColorStop(0, "rgba(" + c.join(",") + ",0)"); g.addColorStop(0.5, "rgba(" + c.join(",") + "," + a + ")"); g.addColorStop(1, "rgba(" + c.join(",") + ",0)");
    ctx.fillStyle = g; roundRect(ctx, cx - bw / 2, y - 3.5, bw, 7, 3); ctx.fill(); ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function shade(hex, p) { var n = parseInt(hex.slice(1), 16), r = (n >> 16) + p, g = ((n >> 8) & 255) + p, b = (n & 255) + p; return "rgb(" + [r, g, b].map(function (v) { return Math.max(0, Math.min(255, v)); }).join(",") + ")"; }
  function trim(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + "…" : t; }

  function table(cols, rng) {
    var warn = [];
    var rows = lanes.map(function (l, i) {
      l.bands.forEach(function (b) { if (b > rng[1] * 1.5) warn.push(l.label + ": " + b + " bp is above this gel's range and will barely enter the gel. Use lower % agarose."); if (b < rng[0] * 0.5) warn.push(l.label + ": " + b + " bp is below this gel's range and may run off. Use higher % agarose."); });
      var close = []; var s = l.bands.slice().sort(function (a, b) { return a - b; });
      for (var k = 1; k < s.length; k++) if (s[k] / s[k - 1] < 1.08) close.push(s[k - 1] + " & " + s[k]);
      if (close.length) warn.push(l.label + ": bands " + close.join(", ") + " bp are within 8% of each other and may look like one band.");
      return "<tr><td>" + (i + 2) + "</td><td>" + esc(l.label) + '</td><td class="mono">' + l.bands.map(function (b) { return b.toLocaleString("en-IN"); }).join(", ") + " bp</td><td>" + esc(l.note || "") + '</td><td><button class="btn sm line" data-rm="' + i + '">Remove</button></td></tr>';
    }).join("");
    $("gelTable").innerHTML = (lanes.length ? '<div class="scroll"><table class="t"><tr><th>Lane</th><th>Sample</th><th>Bands</th><th>Source</th><th></th></tr>' + rows + "</table></div>" : '<p class="note">Lane 1 is the ladder. Add samples above to see where they run.</p>') +
      (warn.length ? '<div class="callout" style="margin-top:12px">' + warn.map(esc).join("<br>") + "</div>" : "");
    $("gelTable").querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { lanes.splice(+b.dataset.rm, 1); draw(); }; });
  }

  function addLane(label, bands, note) {
    if (!bands.length) return K.toast("Enter at least one size between 10 bp and 100 kb");
    if (lanes.length >= 11) return K.toast("Up to 11 sample lanes");
    lanes.push({ label: label || "Sample " + (lanes.length + 1), bands: bands.sort(function (a, b) { return b - a; }), note: note || "" });
    draw();
  }
  function auto() {
    var sizes = lanes.map(function (l) { return l.bands; });
    $("gelLadder").value = suggestLadder(sizes); $("gelAg").value = suggestAgarose(sizes); draw();
    K.toast("Ladder and agarose % chosen for your bands");
  }
  // Digest a sequence with chosen enzymes → fragment sizes (linear or circular)
  function digest(seq, enz, circular) {
    var all = Seq.sites(seq).filter(function (s) { return enz.indexOf(s.name) >= 0; }), cuts = [];
    all.forEach(function (s) { cuts = cuts.concat(s.cuts); });
    cuts = cuts.filter(function (c, i, a) { return a.indexOf(c) === i; }).sort(function (a, b) { return a - b; });
    if (!cuts.length) return { frags: [seq.length], cuts: 0 };
    var f = [];
    if (circular) { for (var i = 0; i < cuts.length; i++) f.push(i < cuts.length - 1 ? cuts[i + 1] - cuts[i] : seq.length - cuts[i] + cuts[0]); }
    else { var prev = 0; cuts.forEach(function (c) { f.push(c - prev); prev = c; }); f.push(seq.length - prev); }
    return { frags: f.filter(function (x) { return x > 0; }), cuts: cuts.length };
  }

  K.views.gel = {
    init: function () {
      $("gelEnz").innerHTML = Seq.ENZ.map(function (e) { return '<label class="chip"><input type="checkbox" value="' + e[0] + '"> ' + e[0] + "</label>"; }).join("");
      ["gelLadder", "gelAg", "gelStain"].forEach(function (id) { $(id).onchange = draw; });
      $("gelAdd").onclick = function () { addLane($("gelName").value.trim(), parseSizes($("gelSizes").value), "typed"); $("gelSizes").value = ""; $("gelName").value = ""; };
      $("gelSizes").onkeydown = function (e) { if (e.key === "Enter") $("gelAdd").click(); };
      $("gelAuto").onclick = auto;
      $("gelClear").onclick = function () { lanes = []; draw(); };
      $("gelEx").onclick = function () { lanes = []; addLane("PCR 256", [256], "example"); addLane("Plasmid cut", [3000, 1200, 450], "example"); addLane("Primer dimer?", [256, 60], "example"); auto(); };
      $("gelDigest").onclick = function () {
        var r = Seq.parse($("gelSeq").value)[0]; if (!r || Seq.kind(r.seq) === "protein") return K.toast("Paste a DNA sequence first");
        var enz = [].slice.call($("gelEnz").querySelectorAll("input:checked")).map(function (i) { return i.value; });
        if (!enz.length) return K.toast("Tick at least one enzyme");
        var res = digest(r.seq, enz, $("gelCirc").checked);
        addLane(r.name.slice(0, 14) + " / " + enz.join("+"), res.frags, res.cuts ? res.cuts + " cut" + (res.cuts > 1 ? "s" : "") + ($("gelCirc").checked ? ", circular" : "") : "no sites: uncut");
      };
      $("gelUncut").onclick = function () { var r = Seq.parse($("gelSeq").value)[0]; if (!r) return K.toast("Paste a DNA sequence first"); addLane(r.name.slice(0, 14) + " uncut", [r.seq.length], $("gelCirc").checked ? "circular (runs differently from linear)" : "linear"); };
      $("gelPng").onclick = function () { $("gelCanvas").toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "koshika-gel.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }); };
      $("gelSave").onclick = function () { if (!lanes.length) return K.toast("Add a lane first"); K.saved.add("gel", "Gel: " + lanes.map(function (l) { return l.label; }).join(", ").slice(0, 80), { lanes: lanes, ladder: $("gelLadder").value, agarose: $("gelAg").value }); };
      window.addEventListener("resize", function () { if (!$("gelCanvas").offsetParent) return; draw(); });
      draw();
    },
    show: function () {
      var h = K.takeHandoff("gel");
      if (h && h.lanes) { h.lanes.forEach(function (l) { addLane(l.label, l.bands, l.note); }); auto(); }
      else if (h && h.seq) { $("gelSeq").value = h.seq; }
      draw();
    }
  };
})();
