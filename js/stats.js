// Koshika Stats & Graphs: paste lab readings, get the numbers a practical report needs, with a chart.
// Tests: Welch's t-test (unpaired), paired t-test, one-way ANOVA. P values from the t and F distributions
// via the regularised incomplete beta function, so nothing is looked up from a printed table.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  // ---------- maths ----------
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5, s = 1.000000000190015;
    t -= (x + 0.5) * Math.log(t);
    for (var j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function betacf(a, b, x) {
    var MAXIT = 200, EPS = 3e-12, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN; d = 1 / d; var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  function betai(a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function pFromT(t, df) { if (!isFinite(t) || df <= 0) return NaN; return betai(df / 2, 0.5, df / (df + t * t)); } // two-tailed
  function pFromF(F, d1, d2) { if (!isFinite(F) || F <= 0) return NaN; return betai(d2 / 2, d1 / 2, d2 / (d2 + d1 * F)); }
  // critical t for 95% CI, by bisection on the p value
  function tCrit(df, p) {
    var lo = 0, hi = 100;
    for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (pFromT(mid, df) > p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  function desc(v) {
    var n = v.length, mean = v.reduce(function (a, b) { return a + b; }, 0) / n;
    var ss = v.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0);
    var sd = n > 1 ? Math.sqrt(ss / (n - 1)) : 0, sem = n ? sd / Math.sqrt(n) : 0;
    var s = v.slice().sort(function (a, b) { return a - b; });
    var med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
    var ci = n > 1 ? tCrit(n - 1, 0.05) * sem : 0;
    return { n: n, mean: mean, sd: sd, sem: sem, min: s[0], max: s[n - 1], median: med, cv: mean ? 100 * sd / Math.abs(mean) : 0, ci: ci, values: v };
  }

  // ---------- input ----------
  function parseGroups(text) {
    var lines = String(text || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var groups = [];
    lines.forEach(function (l, i) {
      var name = null, rest = l;
      var m = /^([^:,\t]{1,28})\s*[:\t]\s*(.+)$/.exec(l);
      if (m && /[a-zA-Z]/.test(m[1])) { name = m[1].trim(); rest = m[2]; }
      var nums = rest.split(/[^0-9eE.+-]+/).map(parseFloat).filter(function (x) { return isFinite(x); });
      if (nums.length) groups.push({ name: name || "Group " + (groups.length + 1), values: nums });
      else if (name) groups.push({ name: name, values: [] });
      void i;
    });
    return groups.filter(function (g) { return g.values.length; });
  }

  var groups = [];

  function run() {
    groups = parseGroups($("sgIn").value);
    if (!groups.length) { $("sgOut").innerHTML = '<p class="note">Paste your readings above: one group per line, like <span class="mono">Control: 12, 13.5, 11.8</span></p>'; drawChart(); return; }
    var stats = groups.map(function (g) { return { name: g.name, d: desc(g.values) }; });

    var rows = stats.map(function (s) {
      var d = s.d;
      return "<tr><td><b>" + esc(s.name) + "</b></td><td>" + d.n + "</td><td>" + f(d.mean) + "</td><td>" + f(d.sd) + "</td><td>" + f(d.sem) + "</td><td>" + f(d.median) + "</td><td>" + f(d.min) + " – " + f(d.max) + "</td><td>" + d.cv.toFixed(1) + "%</td><td>" + f(d.mean - d.ci) + " – " + f(d.mean + d.ci) + "</td></tr>";
    }).join("");
    var tbl = '<div class="scroll"><table class="t"><tr><th>Group</th><th>n</th><th>Mean</th><th>SD</th><th>SEM</th><th>Median</th><th>Range</th><th>CV</th><th>95% CI of mean</th></tr>' + rows + "</table></div>";

    $("sgOut").innerHTML = tbl + test(stats) + outliers(stats) +
      '<div class="row" style="margin-top:14px"><button class="btn sm" id="sgPng">⬇ Download chart</button><button class="btn sm line" id="sgCsv">⬇ Download table (CSV)</button><button class="btn sm alt" id="sgSave">💾 Save</button></div>';

    $("sgPng").onclick = function () { $("sgCanvas").toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "koshika-chart.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }); };
    $("sgCsv").onclick = function () {
      var csv = "Group,n,Mean,SD,SEM,Median,Min,Max,CV%,CI95 low,CI95 high\n" + stats.map(function (s) {
        var d = s.d; return [s.name, d.n, d.mean, d.sd, d.sem, d.median, d.min, d.max, d.cv, d.mean - d.ci, d.mean + d.ci].map(function (x) { return typeof x === "number" ? x.toPrecision(6) : '"' + String(x).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\n") + "\n";
      K.download("koshika-stats.csv", csv, "text/csv");
    };
    $("sgSave").onclick = function () { K.saved.add("stats", "Stats: " + stats.map(function (s) { return s.name; }).join(", ").slice(0, 70), { groups: groups.map(function (g) { return { name: g.name, values: g.values }; }) }); };
    drawChart(stats);
  }
  function f(x) { if (!isFinite(x)) return "—"; var a = Math.abs(x); return a >= 1000 ? x.toFixed(0) : a >= 10 ? x.toFixed(2) : a >= 0.1 ? x.toFixed(3) : x.toPrecision(3); }
  function pTxt(p) { return !isFinite(p) ? "—" : p < 0.0001 ? "< 0.0001" : p.toFixed(4); }
  function stars(p) { return p < 0.001 ? "***" : p < 0.01 ? "**" : p < 0.05 ? "*" : "not significant (ns)"; }

  function test(stats) {
    if (stats.length < 2) return '<p class="note" style="margin-top:12px">Add a second group on the next line to compare them.</p>';
    var paired = $("sgPaired").checked;
    if (stats.length === 2) {
      var A = stats[0].d, B = stats[1].d, t, df, note = "";
      if (paired) {
        if (A.n !== B.n) return '<div class="callout" style="margin-top:12px">Paired test needs the same number of readings in both groups (' + A.n + " vs " + B.n + "). Untick “paired” or fix the data.</div>";
        var diff = A.values.map(function (v, i) { return v - B.values[i]; }), dd = desc(diff);
        if (!dd.sd) {
          return '<div class="callout" style="margin-top:14px"><b>' + esc(stats[0].name) + " vs " + esc(stats[1].name) + "</b><br>" +
            "Every pair differs by exactly the same amount (" + f(dd.mean) + "), so the spread of the differences is zero and a paired t-test cannot be worked out: the formula divides by that spread." +
            (dd.mean ? " A difference this consistent across all " + dd.n + " pairs is strong on its own, but quote it as a mean difference, not a p value." : " The two groups are identical.") +
            '<br><span class="note">With real measurements some scatter is normal, so check whether the readings were copied rather than measured.</span></div>';
        }
        t = dd.mean / dd.sem; df = dd.n - 1;
        note = "Paired t-test on the " + dd.n + " differences (mean difference " + f(dd.mean) + " ± " + f(dd.sd) + " SD).";
      } else {
        var se = Math.sqrt(A.sd * A.sd / A.n + B.sd * B.sd / B.n);
        t = (A.mean - B.mean) / (se || Infinity);
        var u1 = A.sd * A.sd / A.n, u2 = B.sd * B.sd / B.n;
        df = (u1 + u2) * (u1 + u2) / ((u1 * u1) / Math.max(1, A.n - 1) + (u2 * u2) / Math.max(1, B.n - 1));
        note = "Welch's unpaired t-test (does not assume the two groups have equal spread).";
      }
      var p = pFromT(t, df);
      var dpool = Math.sqrt(((A.n - 1) * A.sd * A.sd + (B.n - 1) * B.sd * B.sd) / Math.max(1, A.n + B.n - 2));
      var dC = dpool ? (A.mean - B.mean) / dpool : NaN;
      return '<div class="callout" style="margin-top:14px"><b>' + esc(stats[0].name) + " vs " + esc(stats[1].name) + "</b><br>" +
        "t = " + f(t) + ", df = " + f(df) + ", <b>p = " + pTxt(p) + "</b> → " + stars(p) + "<br>" +
        "Difference of means: " + f(A.mean - B.mean) + (isFinite(dC) ? " · Cohen's d = " + f(dC) : "") + "<br>" +
        '<span class="note">' + esc(note) + " A p below 0.05 means a difference this large would be unlikely if the two groups were really the same. It does not tell you the difference matters biologically.</span></div>";
    }
    // one-way ANOVA
    var all = [], k = stats.length, N = 0, gm = 0;
    stats.forEach(function (s) { all = all.concat(s.d.values); });
    N = all.length; gm = all.reduce(function (a, b) { return a + b; }, 0) / N;
    var ssb = 0, ssw = 0;
    stats.forEach(function (s) {
      ssb += s.d.n * (s.d.mean - gm) * (s.d.mean - gm);
      s.d.values.forEach(function (v) { ssw += (v - s.d.mean) * (v - s.d.mean); });
    });
    var df1 = k - 1, df2 = N - k, msb = ssb / df1, msw = ssw / Math.max(1, df2), F = msw ? msb / msw : NaN, p = pFromF(F, df1, df2);
    var pairs = [], nComp = k * (k - 1) / 2;
    for (var i = 0; i < k; i++) for (var j = i + 1; j < k; j++) {
      var a = stats[i].d, b = stats[j].d, se = Math.sqrt(msw * (1 / a.n + 1 / b.n));
      var tt = (a.mean - b.mean) / (se || Infinity), pp = pFromT(tt, df2), pb = Math.min(1, pp * nComp);
      pairs.push("<tr><td>" + esc(stats[i].name) + " vs " + esc(stats[j].name) + "</td><td>" + f(a.mean - b.mean) + "</td><td>" + pTxt(pp) + "</td><td><b>" + pTxt(pb) + "</b> " + (pb < 0.05 ? stars(pb) : "ns") + "</td></tr>");
    }
    return '<div class="callout" style="margin-top:14px"><b>One-way ANOVA across ' + k + " groups</b><br>" +
      "F(" + df1 + ", " + df2 + ") = " + f(F) + ", <b>p = " + pTxt(p) + "</b> → " + stars(p) + "<br>" +
      '<span class="note">ANOVA asks only whether at least one group differs. The pairwise table below uses the pooled error term; the last column multiplies each p by the number of comparisons (Bonferroni), which is the honest figure to quote.</span></div>' +
      '<div class="scroll" style="margin-top:12px"><table class="t"><tr><th>Comparison</th><th>Difference</th><th>p (raw)</th><th>p (Bonferroni)</th></tr>' + pairs.join("") + "</table></div>";
  }

  function outliers(stats) {
    var msgs = [];
    stats.forEach(function (s) {
      var d = s.d; if (d.n < 3 || !d.sd) return;
      d.values.forEach(function (v, i) {
        var z = Math.abs(v - d.mean) / d.sd;
        if (z > 2.5) msgs.push(esc(s.name) + ": reading " + (i + 1) + " (" + f(v) + ") is " + z.toFixed(1) + " SD from that group's mean — check for a pipetting or recording slip before dropping it.");
      });
      if (d.n < 3) msgs.push(esc(s.name) + ": only " + d.n + " readings, so the SD is not reliable.");
    });
    stats.forEach(function (s) { if (s.d.n < 3) msgs.push(esc(s.name) + ": only " + s.d.n + " reading" + (s.d.n === 1 ? "" : "s") + " — three or more is the usual minimum."); });
    return msgs.length ? '<div class="callout" style="margin-top:12px">' + msgs.filter(function (m, i, a) { return a.indexOf(m) === i; }).join("<br>") + "</div>" : "";
  }

  // ---------- chart ----------
  function drawChart(stats) {
    var cv = $("sgCanvas"); if (!cv) return;
    var ctx = cv.getContext("2d");
    var W = Math.max(340, Math.min(860, cv.parentNode.clientWidth - 12)), H = 420, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
    if (!stats || !stats.length) { ctx.fillStyle = "#94a3b8"; ctx.font = "500 14px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Your chart appears here.", W / 2, H / 2); return; }

    var kind = $("sgKind").value, errKind = $("sgErr").value;
    var L = 64, Rp = 18, T = 26, B = 58, pw = W - L - Rp, ph = H - T - B;
    var err = function (s) { return errKind === "sd" ? s.d.sd : errKind === "ci" ? s.d.ci : s.d.sem; };
    var pts = [];
    stats.forEach(function (s) { pts = pts.concat(s.d.values, [s.d.mean + err(s), s.d.mean - err(s)]); });
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts);
    if (kind === "bar" && lo > 0) lo = 0;                       // bars must start at zero to be honest
    var pad = (hi - lo) * 0.12 || Math.abs(hi) * 0.2 || 1;
    hi += pad; if (!(kind === "bar" && lo === 0)) lo -= pad;
    var y = function (v) { return T + ph - (v - lo) / (hi - lo) * ph; };

    // grid and axis, on round numbers a reader can quote
    var step = niceStep((hi - lo) / 5);
    ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 1; ctx.fillStyle = "#64748b"; ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (var v0 = Math.ceil(lo / step) * step; v0 <= hi + step * 0.01; v0 += step) {
      var yy = y(v0);
      ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + pw, yy); ctx.stroke();
      ctx.fillText(tick(v0, step), L - 8, yy);
    }
    ctx.strokeStyle = "#94a3b8"; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, T + ph); ctx.lineTo(L + pw, T + ph); ctx.stroke();
    var ylab = $("sgY").value.trim();
    if (ylab) { ctx.save(); ctx.translate(14, T + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillStyle = "#334155"; ctx.font = "600 12px Inter, system-ui, sans-serif"; ctx.fillText(ylab, 0, 0); ctx.restore(); }
    var title = $("sgTitle").value.trim();
    if (title) { ctx.textAlign = "center"; ctx.fillStyle = "#0f172a"; ctx.font = "700 14px Inter, system-ui, sans-serif"; ctx.fillText(title, L + pw / 2, 13); }

    var pal = ["#4f46e5", "#0d9488", "#d97706", "#dc2626", "#7c3aed", "#0284c7", "#16a34a", "#db2777"];
    var slot = pw / stats.length;
    stats.forEach(function (s, i) {
      var cx = L + slot * (i + 0.5), c = pal[i % pal.length], bw = Math.min(70, slot * 0.5);
      if (kind === "bar") {
        ctx.fillStyle = c; ctx.globalAlpha = 0.85;
        ctx.fillRect(cx - bw / 2, y(s.d.mean), bw, y(lo) - y(s.d.mean)); ctx.globalAlpha = 1;
      } else if (kind === "line") {
        if (i) { var p = stats[i - 1]; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L + slot * (i - 0.5), y(p.d.mean)); ctx.lineTo(cx, y(s.d.mean)); ctx.stroke(); }
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, y(s.d.mean), 5, 0, 7); ctx.fill();
      }
      // error bar on mean
      var e = err(s);
      if (e && kind !== "dot") {
        ctx.strokeStyle = "#1f2937"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx, y(s.d.mean - e)); ctx.lineTo(cx, y(s.d.mean + e));
        ctx.moveTo(cx - 8, y(s.d.mean + e)); ctx.lineTo(cx + 8, y(s.d.mean + e));
        ctx.moveTo(cx - 8, y(s.d.mean - e)); ctx.lineTo(cx + 8, y(s.d.mean - e)); ctx.stroke();
      }
      // every reading as a dot, so the reader sees the real spread
      if (kind === "dot" || $("sgDots").checked) {
        s.d.values.forEach(function (v, j) {
          var jx = cx + ((j % 5) - 2) * 5.5;
          ctx.fillStyle = kind === "dot" ? c : "rgba(15,23,42,.55)";
          ctx.beginPath(); ctx.arc(jx, y(v), kind === "dot" ? 4.5 : 3, 0, 7); ctx.fill();
        });
        if (kind === "dot") { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 14, y(s.d.mean)); ctx.lineTo(cx + 14, y(s.d.mean)); ctx.stroke(); }
      }
      ctx.fillStyle = "#334155"; ctx.font = "600 12px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
      wrap(ctx, s.name, cx, T + ph + 10, slot - 6);
    });
    ctx.textAlign = "left"; ctx.fillStyle = "#94a3b8"; ctx.font = "500 10px Inter, system-ui, sans-serif"; ctx.textBaseline = "alphabetic";
    ctx.fillText("error bars: " + (errKind === "sd" ? "SD" : errKind === "ci" ? "95% CI" : "SEM"), L, H - 8);
    ctx.textAlign = "right"; ctx.fillText("Koshika", W - 10, H - 8);
  }
  function niceStep(raw) {
    if (!(raw > 0)) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  function tick(v, step) {
    var dp = Math.max(0, -Math.floor(Math.log10(step)));
    var t = v.toFixed(Math.min(6, dp));
    return Math.abs(+t) < step / 1000 ? "0" : t;
  }
  function wrap(ctx, text, x, y, w) {
    var words = String(text).split(/\s+/), line = "", yy = y;
    words.forEach(function (word) {
      var t = line ? line + " " + word : word;
      if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, yy); yy += 14; line = word; } else line = t;
    });
    ctx.fillText(line, x, yy);
  }

  K.views.stats = {
    init: function () {
      ["sgKind", "sgErr", "sgDots", "sgPaired"].forEach(function (id) { $(id).onchange = run; });
      ["sgTitle", "sgY"].forEach(function (id) { $(id).oninput = function () { run(); }; });
      $("sgIn").oninput = debounce(run, 250);
      $("sgRun").onclick = run;
      $("sgEx").onclick = function () {
        $("sgIn").value = "Control: 12.1, 11.8, 12.6, 12.0, 11.5\nTreated 10 µM: 15.2, 14.8, 16.1, 15.5, 15.0\nTreated 50 µM: 18.4, 19.1, 17.9, 18.8, 19.4";
        $("sgTitle").value = "Enzyme activity after treatment"; $("sgY").value = "Units per mg protein"; run();
      };
      $("sgClear").onclick = function () { $("sgIn").value = ""; run(); };
      window.addEventListener("resize", function () { if ($("sgCanvas") && $("sgCanvas").offsetParent) run(); });
      run();
    },
    show: function () {
      var h = K.takeHandoff("stats");
      if (h && h.groups) $("sgIn").value = h.groups.map(function (g) { return g.name + ": " + g.values.join(", "); }).join("\n");
      run();
    }
  };
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
})();
