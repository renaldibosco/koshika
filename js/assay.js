// Koshika Assay Analysis: the three calculations that turn raw instrument readings into a result.
//   ΔΔCt relative expression (Livak & Schmittgen 2001)
//   qPCR standard curve and amplification efficiency, E = 10^(−1/slope) − 1
//   Bacterial growth curve: specific growth rate from the steepest part of ln(OD), doubling time = ln2/µ
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  function nums(line) { return line.split(/[,\t;]+|\s{2,}/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x); }); }
  function f(x, d) { if (!isFinite(x)) return "—"; return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d); }
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  function sd(a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1)); }
  function fit(xs, ys) {  // least squares
    var n = xs.length, mx = mean(xs), my = mean(ys), sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); syy += (ys[i] - my) * (ys[i] - my); }
    var slope = sxx ? sxy / sxx : 0;
    return { slope: slope, intercept: my - slope * mx, r2: (sxx && syy) ? (sxy * sxy) / (sxx * syy) : 0, n: n };
  }

  /* ================= 1. ΔΔCt ================= */
  function parseCt(text) {
    var groups = {};
    String(text || "").split(/\n+/).forEach(function (line) {
      line = line.trim(); if (!line || /^#/.test(line)) return;
      var m = /^([^,\t;]+)[,\t;]\s*(.+)$/.exec(line);
      if (!m) return;
      var name = m[1].trim(), v = nums(m[2]);
      if (v.length < 2) return;
      (groups[name] = groups[name] || []).push({ t: v[0], r: v[1] });
    });
    return groups;
  }
  function runCt() {
    var g = parseCt($("asCtIn").value), names = Object.keys(g);
    if (names.length < 2) return ($("asCtOut").innerHTML = '<p class="note">Add at least two samples: one control and one treated. One line per well, like <span class="mono">Control, 24.1, 18.3</span></p>');
    var calName = $("asCal").value && g[$("asCal").value] ? $("asCal").value : names[0];
    // refill the calibrator list
    var sel = $("asCal");
    if (sel.options.length !== names.length || sel.value !== calName) {
      sel.innerHTML = names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === calName ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");
    }
    var stats = names.map(function (n) {
      var d = g[n].map(function (w) { return w.t - w.r; });
      return { name: n, n: d.length, dct: mean(d), sd: sd(d), targets: g[n].map(function (w) { return w.t; }), refs: g[n].map(function (w) { return w.r; }) };
    });
    var cal = stats.filter(function (s) { return s.name === calName; })[0];
    var warn = [];
    stats.forEach(function (s) {
      if (s.n < 2) warn.push(s.name + ": only one well, so there is no measure of spread. Three technical replicates is the usual minimum.");
      if (sd(s.refs) > 0.5) warn.push(s.name + ": the reference gene varies by more than 0.5 Ct between wells (SD " + f(sd(s.refs), 2) + "). Check pipetting, because the reference is what everything else is divided by.");
      s.targets.concat(s.refs).forEach(function (c) { if (c > 35) warn.push(s.name + ": a Ct of " + f(c, 1) + " is very late and may be noise rather than signal."); });
    });
    var rows = stats.map(function (s) {
      var ddct = s.dct - cal.dct, fold = Math.pow(2, -ddct);
      // spread carried through: the usual range from the SD of the ΔCt values
      var hi = Math.pow(2, -(ddct - s.sd)), lo = Math.pow(2, -(ddct + s.sd));
      var tag = s.name === calName ? ' <span class="note">(calibrator)</span>' : "";
      return "<tr><td><b>" + esc(s.name) + "</b>" + tag + "</td><td>" + s.n + '</td><td class="mono">' + f(s.dct, 2) + " ± " + f(s.sd, 2) + '</td><td class="mono">' + f(ddct, 2) + '</td><td class="mono"><b>' + f(fold, 2) + "×</b></td><td class=\"mono\">" + f(lo, 2) + " – " + f(hi, 2) + "</td><td>" +
        (s.name === calName ? "—" : fold > 1.5 ? '<span style="color:#15803d">up ' + f(fold, 1) + "×</span>" : fold < 0.67 ? '<span style="color:#b91c1c">down ' + f(1 / fold, 1) + "×</span>" : '<span style="color:#64748b">about the same</span>') + "</td></tr>";
    }).join("");
    $("asCtOut").innerHTML = '<div class="scroll"><table class="t"><tr><th>Sample</th><th>Wells</th><th>ΔCt (target − ref)</th><th>ΔΔCt</th><th>Fold change</th><th>Range (±1 SD)</th><th></th></tr>' + rows + "</table></div>" +
      '<p class="note" style="margin-top:10px">Fold change = 2<sup>−ΔΔCt</sup>, relative to <b>' + esc(calName) + '</b>. This assumes both the target and the reference double every cycle; check that with a standard curve below, and if the efficiencies differ use the Pfaffl method instead.</p>' +
      (warn.length ? '<div class="callout" style="margin-top:12px">' + warn.filter(function (w, i, a) { return a.indexOf(w) === i; }).map(esc).join("<br>") + "</div>" : "");
    $("asCtToStats").onclick = function () {
      K.handoff("stats", { groups: stats.map(function (s) { return { name: s.name + " ΔCt", values: g[s.name].map(function (w) { return +(w.t - w.r).toFixed(3); }) }; }) });
    };
  }

  /* ================= 2. standard curve ================= */
  function runStd() {
    var pts = [];
    String($("asStdIn").value || "").split(/\n+/).forEach(function (line) {
      var v = nums(line); if (v.length >= 2 && v[0] > 0) pts.push({ q: v[0], ct: v[1] });
    });
    if (pts.length < 3) return ($("asStdOut").innerHTML = '<p class="note">Add at least three dilution points, one per line: <span class="mono">quantity, Ct</span> — for example <span class="mono">1000000, 15.2</span></p>');
    var xs = pts.map(function (p) { return Math.log10(p.q); }), ys = pts.map(function (p) { return p.ct; });
    var r = fit(xs, ys), E = Math.pow(10, -1 / r.slope) - 1;
    var good = E >= 0.9 && E <= 1.1, r2good = r.r2 >= 0.98;
    $("asStdOut").innerHTML = '<div class="kpis">' +
      '<div class="kpi"><b>' + f(E * 100, 1) + '%</b><span>efficiency</span></div>' +
      '<div class="kpi"><b>' + f(r.slope, 3) + '</b><span>slope</span></div>' +
      '<div class="kpi"><b>' + f(r.r2, 4) + '</b><span>R²</span></div>' +
      '<div class="kpi"><b>' + f(r.intercept, 2) + '</b><span>intercept (Ct at 1 copy)</span></div></div>' +
      '<p class="note" style="margin-top:10px">Efficiency = 10<sup>−1/slope</sup> − 1. A perfect reaction doubles every cycle: slope −3.32, efficiency 100%.</p>' +
      '<div class="callout" style="margin-top:12px">' +
      (good ? "✅ Efficiency " + f(E * 100, 0) + "% is inside the accepted 90–110% band." : "⚠️ Efficiency " + f(E * 100, 0) + "% is outside 90–110%. " + (E > 1.1 ? "Above 110% usually means inhibitors in the sample or a pipetting error in the dilution series, not a better reaction." : "Below 90% points to a poor primer pair, degraded template or an inhibitor.")) + "<br>" +
      (r2good ? "✅ R² " + f(r.r2, 4) + ": the points sit on a straight line." : "⚠️ R² " + f(r.r2, 4) + " is below 0.98, so the dilution series is not linear. Check the dilutions before trusting the efficiency.") + "</div>";
    drawStd(pts, r);
  }
  function drawStd(pts, r) {
    var cv = $("asStdCv"); if (!cv) return;
    var ctx = cv.getContext("2d");
    var W = Math.max(320, Math.min(820, cv.parentNode.clientWidth - 12)), H = 300, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var xs = pts.map(function (p) { return Math.log10(p.q); }), ys = pts.map(function (p) { return p.ct; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var padx = (x1 - x0) * 0.12 || 1, pady = (y1 - y0) * 0.14 || 1;
    x0 -= padx; x1 += padx; y0 -= pady; y1 += pady;
    var L = 48, T = 16, pw = W - L - 18, ph = H - T - 44;
    var X = function (v) { return L + pw * (v - x0) / (x1 - x0); }, Y = function (v) { return T + ph * (v - y0) / (y1 - y0); };
    ctx.strokeStyle = "#eef1f8"; ctx.lineWidth = 1; ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (var g = 0; g <= 4; g++) { var v = y0 + (y1 - y0) * g / 4; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke(); ctx.fillText(f(v, 1), L - 7, Y(v)); }
    ctx.strokeStyle = "#4f46e5"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(x0), Y(r.slope * x0 + r.intercept)); ctx.lineTo(X(x1), Y(r.slope * x1 + r.intercept)); ctx.stroke();
    pts.forEach(function (p) { ctx.fillStyle = "#0d9488"; ctx.beginPath(); ctx.arc(X(Math.log10(p.q)), Y(p.ct), 5, 0, 7); ctx.fill(); });
    ctx.fillStyle = "#334155"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "500 11px Inter, system-ui, sans-serif";
    ctx.fillText("log₁₀ (starting quantity)", L + pw / 2, H - 8);
    ctx.save(); ctx.translate(13, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.fillText("Ct", 0, 0); ctx.restore();
  }

  /* ================= 3. growth curve ================= */
  function runGrow() {
    var pts = [];
    String($("asGrIn").value || "").split(/\n+/).forEach(function (line) {
      var v = nums(line); if (v.length >= 2 && v[1] > 0) pts.push({ t: v[0], od: v[1] });
    });
    pts.sort(function (a, b) { return a.t - b.t; });
    if (pts.length < 4) return ($("asGrOut").innerHTML = '<p class="note">Add at least four readings, one per line: <span class="mono">time, OD</span> — for example <span class="mono">0, 0.05</span></p>');
    var blank = parseFloat($("asBlank").value) || 0;
    var use = pts.map(function (p) { return { t: p.t, od: Math.max(1e-4, p.od - blank) }; });
    var ln = use.map(function (p) { return Math.log(p.od); });
    // the steepest straight stretch of ln(OD): that is exponential growth
    var win = Math.max(3, Math.min(6, Math.floor(use.length / 2))), best = null;
    for (var i = 0; i + win <= use.length; i++) {
      var xs = use.slice(i, i + win).map(function (p) { return p.t; }), ys = ln.slice(i, i + win);
      var r = fit(xs, ys);
      if (r.slope > 0 && (!best || r.slope > best.slope)) best = { slope: r.slope, intercept: r.intercept, r2: r.r2, from: i, to: i + win - 1 };
    }
    if (!best) { $("asGrOut").innerHTML = '<div class="callout">These readings never rise, so no growth rate can be measured. Check the order of the columns: time first, then OD.</div>'; drawGrow(use, null); return; }
    var mu = best.slope, td = Math.log(2) / mu;
    var lnOD0 = ln[0], lag = (lnOD0 - best.intercept) / mu;
    var unit = $("asUnit").value;
    var perH = unit === "min" ? 60 : unit === "h" ? 1 : 1;
    var muH = mu * perH, tdH = Math.log(2) / muH;
    var maxOD = Math.max.apply(null, use.map(function (p) { return p.od; }));
    $("asGrOut").innerHTML = '<div class="kpis">' +
      '<div class="kpi"><b>' + f(muH, 3) + '</b><span>µ, growth rate per hour</span></div>' +
      '<div class="kpi"><b>' + f(tdH * 60, 0) + ' min</b><span>doubling time</span></div>' +
      '<div class="kpi"><b>' + f(Math.max(0, lag) * perH, 2) + ' h</b><span>lag phase</span></div>' +
      '<div class="kpi"><b>' + f(maxOD, 3) + '</b><span>highest OD reached</span></div>' +
      '<div class="kpi"><b>' + f(best.r2, 4) + '</b><span>R² of the fitted stretch</span></div></div>' +
      '<p class="note" style="margin-top:10px">µ is the slope of ln(OD) across its steepest straight stretch, from ' + f(use[best.from].t, 2) + " to " + f(use[best.to].t, 2) + " " + esc(unit === "min" ? "min" : "h") +
      ". Doubling time = ln2 ÷ µ. Lag is where that same straight line, carried backwards, meets the starting OD." +
      (best.r2 < 0.98 ? " The fit here is loose (R² " + f(best.r2, 3) + "), so take the rate as approximate." : "") +
      (maxOD > 1.0 ? " Readings above OD 1.0 bend away from the true cell count on most spectrophotometers; dilute the sample before reading, or treat the top of this curve with care." : "") + "</p>";
    drawGrow(use, best);
  }
  function drawGrow(pts, best) {
    var cv = $("asGrCv"); if (!cv) return;
    var ctx = cv.getContext("2d"), logY = $("asLog").checked;
    var W = Math.max(320, Math.min(820, cv.parentNode.clientWidth - 12)), H = 300, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var L = 52, T = 16, pw = W - L - 18, ph = H - T - 44;
    var ts = pts.map(function (p) { return p.t; }), vs = pts.map(function (p) { return logY ? Math.log10(p.od) : p.od; });
    var x0 = Math.min.apply(null, ts), x1 = Math.max.apply(null, ts);
    var y0 = Math.min.apply(null, vs), y1 = Math.max.apply(null, vs);
    var pad = (y1 - y0) * 0.12 || 0.1; y0 -= pad; y1 += pad;
    if (!logY && y0 > 0) y0 = 0;
    var X = function (v) { return L + pw * (v - x0) / ((x1 - x0) || 1); }, Y = function (v) { return T + ph - ph * (v - y0) / ((y1 - y0) || 1); };
    ctx.strokeStyle = "#eef1f8"; ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var v = y0 + (y1 - y0) * g / 4;
      ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke();
      ctx.fillText(logY ? "10" + sup(f(v, 1)) : f(v, 2), L - 7, Y(v));
    }
    if (best) {   // shade the exponential stretch
      ctx.fillStyle = "rgba(79,70,229,.10)";
      ctx.fillRect(X(pts[best.from].t), T, Math.max(2, X(pts[best.to].t) - X(pts[best.from].t)), ph);
      ctx.fillStyle = "#4f46e5"; ctx.font = "600 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText("exponential", (X(pts[best.from].t) + X(pts[best.to].t)) / 2, T + 12);
    }
    ctx.beginPath();
    pts.forEach(function (p, i) { var yy = Y(logY ? Math.log10(p.od) : p.od); if (i) ctx.lineTo(X(p.t), yy); else ctx.moveTo(X(p.t), yy); });
    ctx.strokeStyle = "#0d9488"; ctx.lineWidth = 2.2; ctx.stroke();
    pts.forEach(function (p) { ctx.fillStyle = "#0f766e"; ctx.beginPath(); ctx.arc(X(p.t), Y(logY ? Math.log10(p.od) : p.od), 4, 0, 7); ctx.fill(); });
    ctx.fillStyle = "#334155"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "500 11px Inter, system-ui, sans-serif";
    ctx.fillText("time (" + $("asUnit").value + ")", L + pw / 2, H - 8);
    ctx.save(); ctx.translate(14, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.fillText(logY ? "OD (log scale)" : "OD", 0, 0); ctx.restore();
  }
  function sup(s) { var m = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", ".": "·" }; return s.split("").map(function (c) { return m[c] || c; }).join(""); }

  /* ================= wiring ================= */
  function tab(n) {
    [1, 2, 3].forEach(function (i) {
      $("asP" + i).classList.toggle("hidden", i !== n);
      $("asT" + i).classList.toggle("on", i === n);
    });
    if (n === 2) runStd(); if (n === 3) runGrow();
  }

  K.views.assay = {
    init: function () {
      [1, 2, 3].forEach(function (i) { $("asT" + i).onclick = function () { tab(i); }; });
      $("asCtIn").oninput = deb(runCt, 250); $("asCtRun").onclick = runCt; $("asCal").onchange = runCt;
      $("asCtEx").onclick = function () {
        $("asCtIn").value = "Control, 24.10, 18.30\nControl, 24.25, 18.22\nControl, 23.98, 18.41\nHeat shock, 21.40, 18.35\nHeat shock, 21.62, 18.28\nHeat shock, 21.51, 18.44\nSalt stress, 25.90, 18.33\nSalt stress, 26.11, 18.40\nSalt stress, 25.78, 18.25";
        $("asCal").innerHTML = ""; runCt();
      };
      $("asStdIn").oninput = deb(runStd, 250); $("asStdRun").onclick = runStd;
      $("asStdEx").onclick = function () { $("asStdIn").value = "1000000, 15.20\n100000, 18.55\n10000, 21.88\n1000, 25.20\n100, 28.49\n10, 31.85"; runStd(); };
      $("asGrIn").oninput = deb(runGrow, 250); $("asGrRun").onclick = runGrow;
      ["asLog", "asUnit", "asBlank"].forEach(function (id) { $(id).onchange = runGrow; });
      $("asGrEx").onclick = function () {
        $("asGrIn").value = "0, 0.052\n0.5, 0.058\n1, 0.071\n1.5, 0.098\n2, 0.142\n2.5, 0.206\n3, 0.299\n3.5, 0.430\n4, 0.615\n4.5, 0.842\n5, 1.060\n6, 1.310\n7, 1.400\n8, 1.420";
        $("asUnit").value = "h"; runGrow();
      };
      window.addEventListener("resize", function () { if ($("asGrCv") && $("asGrCv").offsetParent) { runGrow(); runStd(); } });
      tab(1);
    },
    show: function () { }
  };
  function deb(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
})();
