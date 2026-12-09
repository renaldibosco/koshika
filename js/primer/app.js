(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var Bridge = window.Android || null;

  var GFP = ">GFP (example)\nATGGCTAGCAAAGGAGAAGAACTTTTCACTGGAGTTGTCCCAATTCTTGTTGAATTAGATGGTGATGTTAATGGGCACAAATTTTCTGTCAGTGGAGAGGGTGAAGGTGATGCAACATACGGAAAACTTACCCTTAAATTTATTTGCACTACTGGAAAACTACCTGTTCCATGGCCAACACTTGTCACTACTTTCTCTTATGGTGTTCAATGCTTTTCAAGATACCCAGATCATATGAAACAGCATGACTTTTTCAAGAGTGCCATGCCCGAAGGTTATGTACAGGAAAGAACTATATTTTTCAAAGATGACGGGAACTACAAGACACGTGCTGAAGTCAAGTTTGAAGGTGATACCCTTGTTAATAGAATCGAGTTAAAAGGTATTGATTTTAAAGAAGATGGAAACATTCTTGGACACAAATTGGAATACAACTATAACTCACACAATGTATACATCATGGCAGACAAACAAAAGAATGGAATCAAAGTTAACTTCAAAATTAGACACAACATTGAAGATGGAAGCGTTCAACTAGCAGACCATTATCAACAAAATACTCCAATTGGCGATGGCCCTGTCCTTTTACCAGACAACCATTACCTGTCCACACAATCTGCCCTTTCGAAAGATCCCAACGAAAAGAGAGACCACATGGTCCTTCTTGAGTTTGTAACAGCTGCTGGGATTACACATGGCATGGATGAACTATACAAATAA";

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var host = null; try { host = window.parent !== window && window.parent.Koshika ? window.parent : null; } catch (e) {}
  function toast(t) { if (host) return host.Koshika.toast(t); var el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("on"); }, 1800); }
  function copy(text, msg) {
    try { if (Bridge && Bridge.copy) { Bridge.copy(text); toast(msg || "Copied"); return; } } catch (e) {}
    try { navigator.clipboard.writeText(text).then(function () { toast(msg || "Copied"); }); }
    catch (e) { var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); toast(msg || "Copied"); }
  }
  function share(text) {
    try { if (Bridge && Bridge.share) { Bridge.share(text); return; } } catch (e) {}
    copy(text, "Copied (sharing not available)");
  }
  function openUrl(u) {
    try { if (Bridge && Bridge.openUrl) { Bridge.openUrl(u); return; } } catch (e) {}
    window.open(u, "_blank");
  }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  // ---------- tabs ----------
  Array.prototype.forEach.call(document.querySelectorAll("nav button"), function (b) {
    b.onclick = function () {
      document.querySelectorAll("nav button").forEach(function (x) { x.classList.toggle("on", x === b); });
      document.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("on", t.id === b.dataset.tab); });
      if (b.dataset.tab === "saved") renderSaved();
      if (host) { try { window.frameElement.scrollIntoView({ block: "start" }); } catch (e) {} } else window.scrollTo(0, 0);
    };
  });

  // ---------- coloured sequence + GC panel ----------
  function colorSeq(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i], k = "ACGT".indexOf(c) >= 0 ? c.toLowerCase() : "x";
      out += '<span class="' + k + '">' + c + "</span>";
    }
    return out;
  }
  function partsHtml(parts) {
    return parts.map(function (p) {
      if (p.kind === "bind") return colorSeq(p.seq);
      return '<span class="part ' + p.kind + '">' + p.seq + "</span>";
    }).join("");
  }
  function gcClass(gc, lo, hi) {
    lo = lo == null ? 40 : lo; hi = hi == null ? 60 : hi;
    if (gc >= lo && gc <= hi) return "good";
    if (gc >= lo - 5 && gc <= hi + 5) return "warn";
    return "bad";
  }
  function gcVerdict(gc, lo, hi) {
    lo = lo == null ? 40 : lo; hi = hi == null ? 60 : hi;
    if (gc < lo) return "Too low — add G/C or pick another site";
    if (gc > hi) return "Too high — may bind falsely";
    return "Good (" + lo + "–" + hi + "%)";
  }
  function gcPanel(seq, lo, hi) {
    lo = lo == null ? 40 : lo; hi = hi == null ? 60 : hi;
    var gc = DNA.gcPercent(seq), n = DNA.gcCount(seq), L = seq.length, cls = gcClass(gc, lo, hi);
    var at = L - n;
    var deg = DNA.isDegenerate(seq) ? " (average over mixed bases)" : "";
    return '<div class="gcbox">' +
      '<div class="gcnum ' + cls + '"><b>' + gc.toFixed(1) + '%</b><span>GC content</span></div>' +
      '<div class="gcbar"><div class="bar">' +
        '<div class="zone" style="left:' + lo + '%;width:' + (hi - lo) + '%"></div>' +
        '<div class="fill" style="width:' + Math.min(100, gc) + '%"></div>' +
        '<div class="mark" style="left:calc(' + Math.min(100, gc) + '% - 1px)"></div>' +
      '</div><div class="scale"><span>0</span><span>' + lo + '</span><span>' + hi + '</span><span>100%</span></div>' +
      '<div class="gctext"><b>' + n + " of " + L + "</b> bases are G or C · " + at + " are A or T" + deg + "<br>" +
      '<span style="color:var(--' + (cls === "good" ? "good" : cls === "warn" ? "warn" : "bad") + ')">' + gcVerdict(gc, lo, hi) + "</span></div></div></div>";
  }
  function statGrid(seq) {
    var t = DNA.tmInfo(seq), tm = t.min === t.max ? t.mid.toFixed(1) : t.min.toFixed(0) + "–" + t.max.toFixed(0);
    var last = seq[seq.length - 1];
    return '<div class="stats">' +
      '<div class="stat"><b>' + seq.length + '</b><span>bases</span></div>' +
      '<div class="stat"><b>' + tm + '</b><span>Tm °C</span></div>' +
      '<div class="stat"><b>' + (last === "G" || last === "C" ? "Yes" : "No") + '</b><span>3\' GC clamp</span></div>' +
      '<div class="stat"><b>' + Math.round(DNA.mw(seq)) + '</b><span>MW (g/mol)</span></div></div>';
  }
  function checksHtml(list) {
    return '<ul class="checks">' + list.map(function (c) { return '<li class="' + c.level + '">' + esc(c.text) + "</li>"; }).join("") + "</ul>";
  }
  var LEGEND = '<div class="legend"><span><i style="background:var(--gc)"></i>G / C</span><span><i style="background:var(--at)"></i>A / T</span><span><i style="background:var(--site)"></i>Restriction site</span><span><i style="background:var(--tail)"></i>Tail</span></div>';

  // ---------- design tab ----------
  var siteOpts = Object.keys(DNA.SITES).map(function (k) { return "<option>" + k + "</option>"; }).join("");
  var tailOpts = Object.keys(DNA.TAILS).map(function (k) { return "<option>" + k + "</option>"; }).join("");
  $("fSite").innerHTML = siteOpts; $("rSite").innerHTML = siteOpts;
  $("fTail").innerHTML = tailOpts; $("rTail").innerHTML = tailOpts;

  function parseTemplate(text) {
    text = String(text || "");
    var m = text.match(/\nORIGIN[^\n]*\n([\s\S]*?)(\n\/\/|$)/); // GenBank
    if (m) return m[1].replace(/[^A-Za-z]/g, "");
    return text;
  }
  function tplInfo() {
    var s = DNA.cleanStrict(parseTemplate($("tpl").value));
    $("tplInfo").innerHTML = s.length ? s.length + " bp · GC " + DNA.gcPercent(s).toFixed(1) + "% (whole template)" : "";
    store("tpl", $("tpl").value);
    var h = $("tpl").value.match(/^>\s*([^\s|]+)/) || $("tpl").value.match(/LOCUS\s+(\S+)/);
    store("tplName", h ? h[1].replace(/[^\w.-]/g, "") : "Primer");
  }
  $("tpl").addEventListener("input", tplInfo);
  $("exampleBtn").onclick = function () { $("tpl").value = GFP; tplInfo(); };
  $("clearBtn").onclick = function () { $("tpl").value = ""; tplInfo(); $("results").innerHTML = ""; };
  $("fileBtn").onclick = function () { $("file").click(); };
  $("file").onchange = function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { $("tpl").value = String(r.result); tplInfo(); toast("Loaded " + f.name); };
    r.readAsText(f);
    e.target.value = "";
  };

  var FIELDS = { pMin: "70", pMax: "1000", num: "10", tmMin: "57.0", tmOpt: "60.0", tmMax: "63.0", tmDiff: "3",
    lMin: "15", lOpt: "20", lMax: "25", gcMin: "40", gcMax: "60", gcClamp: "0", polyX: "5", endStab: "9",
    sAny: "8", sEnd: "3", pAny: "8", pEnd: "3", mv: "50", dv: "1.5", dntp: "0.6", dna: "50", maxOff: "4000" };
  $("resetBtn").onclick = function () {
    Object.keys(FIELDS).forEach(function (k) { $(k).value = FIELDS[k]; });
    ["fFrom", "fTo", "rFrom", "rTo", "ownF", "ownR"].forEach(function (k) { $(k).value = ""; });
    $("pref3").checked = false; $("fSite").selectedIndex = 0; $("rSite").selectedIndex = 0; $("fTail").selectedIndex = 0; $("rTail").selectedIndex = 0;
    toast("Parameters reset");
  };

  // ---- Primer-BLAST style specificity on the template itself ----
  // A site counts as a binding site unless it has >= 2 mismatches in total AND >= 2 in the
  // last 5 bases at the 3' end (Primer-BLAST default); sites with >= 6 mismatches are ignored.
  function bindingSites(T, primer) {
    var L = primer.length, plus = [], minus = [], rcP = P3.rc(primer), i, k, mm, mm5;
    for (i = 0; i + L <= T.length; i++) {
      mm = 0; mm5 = 0;
      for (k = L - 1; k >= 0 && mm < 6; k--) if (T[i + k] !== primer[k]) { mm++; if (k >= L - 5) mm5++; }
      if (mm < 6 && !(mm >= 2 && mm5 >= 2)) plus.push({ pos: i, mm: mm });
      mm = 0; mm5 = 0;
      for (k = 0; k < L && mm < 6; k++) if (T[i + k] !== rcP[k]) { mm++; if (k < 5) mm5++; }
      if (mm < 6 && !(mm >= 2 && mm5 >= 2)) minus.push({ pos: i, end: i + L - 1, mm: mm });
    }
    return { plus: plus, minus: minus };
  }
  function templateProducts(T, prim, maxSize) {
    var all = prim.map(function (p) { return { name: p.name, s: bindingSites(T, p.seq) }; });
    var out = [];
    all.forEach(function (a) { a.s.plus.forEach(function (x) {
      all.forEach(function (b) { b.s.minus.forEach(function (y) {
        var size = y.end - x.pos + 1;
        if (y.end > x.pos && size <= maxSize) out.push({ f: a.name, r: b.name, from: x.pos + 1, to: y.end + 1, size: size, mm: x.mm + y.mm });
      }); });
    }); });
    out.sort(function (p, q) { return p.mm - q.mm || p.size - q.size; });
    return out;
  }

  function designP3(tpl, o) {
    var seq = DNA.cleanStrict(tpl);
    if (seq.length < 40) return { error: "Paste a DNA template of at least 40 bases (A, C, G, T or FASTA)." };
    if (+o.productMin > seq.length && !(o.ownF && o.ownR)) return { error: "Template (" + seq.length + " bp) is shorter than the minimum product size (" + o.productMin + " bp)." };
    var r = P3.pick(seq, o);
    var stats = P3.explain(r.stats);
    if (!r.pairs.length) return { error: "No primer pair fits these settings. Try a wider product size, Tm, GC or primer-size range.", stats: stats, length: seq.length };
    var notes = [];
    var pairs = r.pairs.map(function (p, idx) {
      function side(x, fwd) {
        var low = x.start < 0 ? -1 : (fwd ? x.start : x.start - x.len + 1);
        var d = DNA.decorate({ seq: x.seq, start: low, len: x.len, gc: x.gc != null ? x.gc : DNA.gcPercent(x.seq), tm: x.tm, own: !!x.own }, fwd, o, seq);
        d.selfAny = x.selfAny != null ? x.selfAny : P3.selfAny(x.seq);
        d.selfEnd = x.selfEnd != null ? x.selfEnd : P3.selfEnd(x.seq);
        d.endStab = x.endStab != null ? x.endStab : P3.endStability(x.seq);
        d.penalty = x.penalty;
        return d;
      }
      var f = side(p.left, true), rv = side(p.right, false);
      var prob = [];
      [["Forward", f], ["Reverse", rv]].forEach(function (z) {
        var x = z[1];
        if (!x.own) return;
        if (x.gc < +o.gcMin || x.gc > +o.gcMax) prob.push(z[0] + ": GC " + x.gc.toFixed(1) + "% is outside " + o.gcMin + "–" + o.gcMax + "%");
        if (x.tm < +o.tmMin || x.tm > +o.tmMax) prob.push(z[0] + ": Tm " + x.tm.toFixed(1) + " °C is outside " + o.tmMin + "–" + o.tmMax + " °C");
        if (x.selfAny > +o.maxSelfAny) prob.push(z[0] + ": self complementarity " + x.selfAny + " (max " + o.maxSelfAny + ")");
        if (x.selfEnd > +o.maxSelfEnd) prob.push(z[0] + ": self 3' complementarity " + x.selfEnd + " (max " + o.maxSelfEnd + ")");
      });
      if (p.left.own && !p.left.found) notes.push("Your forward primer was not found on the plus strand of the template.");
      if (p.right.own && !p.right.found) notes.push("Your reverse primer was not found on the minus strand of the template.");
      var prods = templateProducts(seq, [{ name: "F", seq: p.left.seq }, { name: "R", seq: p.right.seq }], +o.maxOff || 4000);
      var intendedFrom = f.from, intendedTo = rv.from;
      var others = prods.filter(function (q) { return !(q.f === "F" && q.r === "R" && q.from === intendedFrom && q.to === intendedTo); });
      if (others.length) prob.push((others.length) + " other product" + (others.length > 1 ? "s" : "") + " possible on this template");
      return {
        rank: idx + 1, product: isNaN(p.size) ? 0 : p.size, dTm: p.tmDiff, penalty: p.penalty,
        pairAny: p.pairAny, pairEnd: p.pairEnd, good: prob.length === 0, problems: prob,
        forward: f, reverse: rv, others: others,
        amplicon: isNaN(p.size) ? "" : seq.substr(p.left.start, p.size)
      };
    });
    var uniq = notes.filter(function (n, i) { return notes.indexOf(n) === i; });
    return { length: seq.length, pairs: pairs, stats: stats, notes: uniq };
  }

  function num(id) { return $(id).value; }
  var lastResult = null, lastOpts = null, lastTemplate = "";
  $("goBtn").onclick = function () {
    var tpl = parseTemplate($("tpl").value);
    var o = {
      productMin: num("pMin"), productMax: num("pMax"), numReturn: num("num"),
      tmMin: num("tmMin"), tmOpt: num("tmOpt"), tmMax: num("tmMax"), maxTmDiff: num("tmDiff"),
      lenMin: num("lMin"), lenOpt: num("lOpt"), lenMax: num("lMax"), gcMin: num("gcMin"), gcMax: num("gcMax"), gcClamp: num("gcClamp"),
      maxPolyX: num("polyX"), maxEndStability: num("endStab"), maxSelfAny: num("sAny"), maxSelfEnd: num("sEnd"),
      maxPairAny: num("pAny"), maxPairEnd: num("pEnd"), mv: num("mv"), dv: num("dv"), dntp: num("dntp"), dna: num("dna"), maxOff: num("maxOff"),
      fRange: [num("fFrom"), num("fTo")], rRange: [num("rFrom"), num("rTo")],
      ownF: $("ownF").value.trim(), ownR: $("ownR").value.trim(), prefer3: $("pref3").checked,
      fSite: $("fSite").value, rSite: $("rSite").value, clamp: $("clamp").value, fTail: $("fTail").value, rTail: $("rTail").value
    };
    if (o.prefer3 && !o.fRange[0] && !o.fRange[1]) {
      var L0 = DNA.cleanStrict(tpl).length; o.fRange = [Math.max(1, Math.floor(L0 / 2)), ""]; 
    }
    var b = $("goBtn");
    b.innerHTML = '<span class="spin"></span> Finding suitable primers…'; b.disabled = true;
    setTimeout(function () {
      var r;
      try { r = designP3(tpl, o); } catch (e) { r = { error: "Something went wrong: " + e.message }; }
      b.textContent = "Get primers"; b.disabled = false;
      lastResult = r; lastOpts = o; lastTemplate = DNA.cleanStrict(tpl);
      renderResults(r, o);
      $("results").scrollIntoView({ behavior: "smooth" });
    }, 30);
  };

  function primerBlock(p, label, o, pairIdx, which) {
    var hasAdd = p.full !== p.bind;
    var pos = p.from != null ? "Template " + p.from + "–" + p.to : (p.own ? "Not found on template" : "");
    var tm = p.tm.toFixed(1);
    var checks = DNA.check(p.bind).filter(function (c) { return !/dimer|hairpin|^Tm |Tm (low|high)/.test(c.text); });
    checks.push({ level: p.selfAny <= +o.maxSelfAny ? "ok" : "warn", text: "Self complementarity " + p.selfAny.toFixed(2) + " (max " + o.maxSelfAny + ")" });
    checks.push({ level: p.selfEnd <= +o.maxSelfEnd ? "ok" : "warn", text: "Self 3' complementarity " + p.selfEnd.toFixed(2) + " (max " + o.maxSelfEnd + ")" });
    checks.push({ level: p.endStab <= +o.maxEndStability ? "ok" : "warn", text: "3' end stability " + p.endStab.toFixed(2) + " kcal/mol (max " + o.maxEndStability + ")" });
    if (p.penalty != null) checks.push({ level: "info", text: "Primer3 penalty " + p.penalty.toFixed(3) + " (lower is better)" });
    if (p.siteInside) checks.unshift({ level: "warn", text: "This restriction site also cuts inside the template. Choose another site." });
    return '<div class="primer"><div class="top"><span class="name">' + label + (p.own ? " (yours)" : "") + '</span><span class="small">' + pos + "</span></div>" +
      '<div class="seq">5\'-' + partsHtml(p.parts) + "-3'</div>" +
      (hasAdd ? '<div class="small">Full primer ' + p.full.length + " nt. GC %, Tm and checks below are for the binding part (" + p.len + " nt).</div>" : "") +
      gcPanel(p.bind, +o.gcMin, +o.gcMax) +
      '<div class="stats">' +
        '<div class="stat"><b>' + p.len + '</b><span>bases</span></div>' +
        '<div class="stat"><b>' + tm + '</b><span>Tm °C</span></div>' +
        '<div class="stat"><b>' + p.gcCount + "/" + p.len + '</b><span>G+C</span></div>' +
        '<div class="stat"><b>' + Math.round(DNA.mw(p.full)) + '</b><span>MW</span></div></div>' +
      "<details><summary>Quality checks</summary>" + checksHtml(checks) + "</details>" +
      '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' +
        '<button class="btn sm alt" data-act="copy1" data-i="' + pairIdx + '" data-w="' + which + '">Copy</button>' +
        '<button class="btn sm alt" data-act="save1" data-i="' + pairIdx + '" data-w="' + which + '">Save</button></div></div>';
  }

  // Same columns as the NCBI Primer-BLAST results table
  function blastTable(p) {
    function row(name, x, strand) {
      return "<tr><th>" + name + '</th><td class="mono">' + colorSeq(x.bind) + "</td><td>" + strand + "</td><td>" + x.len +
        "</td><td>" + (x.from != null ? x.from : "—") + "</td><td>" + (x.to != null ? x.to : "—") + "</td><td>" + x.tm.toFixed(2) +
        '</td><td><b class="minigc ' + (gcClass(x.gc) === "good" ? "good" : "warn") + '">' + x.gc.toFixed(2) + "</b></td><td>" + x.selfAny.toFixed(2) + "</td><td>" + x.selfEnd.toFixed(2) + "</td></tr>";
    }
    return '<div class="tblwrap"><table class="bt"><tr><th></th><th>Sequence (5\'→3\')</th><th>Strand</th><th>Length</th><th>Start</th><th>Stop</th><th>Tm</th><th>GC%</th><th>Self compl.</th><th>Self 3\' compl.</th></tr>' +
      row("Forward", p.forward, "Plus") + row("Reverse", p.reverse, "Minus") +
      '<tr><th>Product length</th><td colspan="9">' + (p.product ? p.product + " bp" : "—") + "</td></tr></table></div>" +
      '<div class="small" style="padding:4px 12px 0">Swipe the table sideways. Values are calculated the same way as Primer3 / Primer-BLAST.</div>';
  }

  function renderResults(r, o) {
    var el = $("results");
    function statsHtml(st) { return st ? "<details><summary>Statistics</summary><ul class=\"checks\">" + st.map(function (x) { return '<li class="info">' + esc(x) + "</li>"; }).join("") + "</ul></details>" : ""; }
    if (r.error) { el.innerHTML = '<div class="card"><div class="err">' + esc(r.error) + "</div>" + statsHtml(r.stats) + "</div>"; return; }
    var head = '<div class="card"><h2>Results: ' + r.pairs.length + " primer pair" + (r.pairs.length === 1 ? "" : "s") + "</h2>" +
      '<div class="small">Template ' + r.length + " bp · ranked by Primer3 penalty, best first. Every primer shows its GC content; the green zone on the bar is your GC range (" + o.gcMin + "–" + o.gcMax + "%).</div>" +
      r.notes.map(function (n) { return '<div class="note">' + esc(n) + "</div>"; }).join("") +
      '<div style="margin-top:8px">' + LEGEND + "</div>" + statsHtml(r.stats) + "</div>";
    var body = r.pairs.map(function (p, i) {
      var badge = p.good ? '<span class="badge good">All checks pass</span>' : '<span class="badge warn">' + p.problems.length + " issue" + (p.problems.length > 1 ? "s" : "") + "</span>";
      var prog = DNA.pcrProgram(p.forward.bind, p.reverse.bind, p.product || 500, "taq");
      var pairChecks = [
        { level: p.dTm <= +o.maxTmDiff ? "ok" : "warn", text: "Tm difference " + p.dTm.toFixed(2) + " °C (max " + o.maxTmDiff + ")" },
        { level: p.pairAny <= +o.maxPairAny ? "ok" : "warn", text: "Pair complementarity " + p.pairAny.toFixed(2) + " (max " + o.maxPairAny + ")" },
        { level: p.pairEnd <= +o.maxPairEnd ? "ok" : "warn", text: "Pair 3' complementarity " + p.pairEnd.toFixed(2) + " (max " + o.maxPairEnd + ")" },
        { level: p.others.length ? "warn" : "ok", text: p.others.length ? "Other products on this template: " + p.others.slice(0, 4).map(function (q) { return q.f + "+" + q.r + " " + q.size + " bp at " + q.from + "–" + q.to; }).join("; ") + (p.others.length > 4 ? " …" : "") : "Only the intended product on this template" }
      ];
      return '<div class="pair"><div class="pair-head"><b>Primer pair ' + p.rank + "</b>" + badge + "</div>" + blastTable(p) +
        primerBlock(p.forward, "Forward", o, i, "f") +
        primerBlock(p.reverse, "Reverse", o, i, "r") +
        '<div class="primer"><table>' +
          "<tr><th>Product size</th><td>" + (p.product ? p.product + " bp" : "—") + (p.forward.full.length > p.forward.len || p.reverse.full.length > p.reverse.len ? " (+" + (p.forward.full.length - p.forward.len + p.reverse.full.length - p.reverse.len) + " bp with add-ons)" : "") + "</td></tr>" +
          "<tr><th>Tm difference</th><td>" + p.dTm.toFixed(1) + " °C</td></tr>" +
          "<tr><th>Product GC</th><td>" + (p.amplicon ? DNA.gcPercent(p.amplicon).toFixed(1) + "%" : "—") + "</td></tr>" +
          "<tr><th>Annealing (Taq)</th><td>" + prog.ta + " °C</td></tr></table>" +
          checksHtml(pairChecks.concat(p.problems.filter(function (x) { return !/other product/.test(x); }).map(function (x) { return { level: "warn", text: x }; }))) +
          "<details><summary>PCR program (Taq)</summary><table><tr><th>Step</th><th>Temp</th><th>Time</th><th>Cycles</th></tr>" +
          prog.steps.map(function (s) { return "<tr><td>" + s.step + "</td><td>" + s.temp + "</td><td>" + s.time + "</td><td>" + s.cycles + "</td></tr>"; }).join("") +
          "</table></details></div>" +
        '<div class="actions">' +
          '<button class="btn sm" data-act="savePair" data-i="' + i + '">Save pair</button>' +
          '<button class="btn sm alt" data-act="copyPair" data-i="' + i + '">Copy pair</button>' +
          '<button class="btn sm" data-act="blast" data-i="' + i + '">Check specificity (NCBI)</button>' +
          '<button class="btn sm alt" data-act="blastWeb" data-i="' + i + '">Open in Primer-BLAST</button>' +
          (host ? '<button class="btn sm alt" data-act="gel" data-i="' + i + '">🧫 Run on gel</button>' : "") +
        "</div>" + '<div id="spec-' + i + '"></div>' + "</div>";
    }).join("");
    el.innerHTML = head + body;
  }

  function pairText(p, i) {
    return "Pair " + (i + 1) + "\nForward 5'-" + p.forward.full + "-3' (" + p.forward.full.length + " nt, GC " + p.forward.gc.toFixed(1) + "%, Tm " + p.forward.tm.toFixed(1) + " °C)" +
      "\nReverse 5'-" + p.reverse.full + "-3' (" + p.reverse.full.length + " nt, GC " + p.reverse.gc.toFixed(1) + "%, Tm " + p.reverse.tm.toFixed(1) + " °C)" +
      (p.product ? "\nProduct " + p.product + " bp" : "") +
      (p.specificity && !p.specificity.error ? "\nNCBI specificity: " + (p.specificity.verdict === "specific" ? "specific to " + p.specificity.targetGene : p.specificity.verdict === "risky" ? "may also copy " + p.specificity.risky.map(function (h) { return h.gene || h.acc; }).join(", ") : "target not found") : "");
  }

  $("results").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-act]"); if (!b || !lastResult) return;
    var p = lastResult.pairs[+b.dataset.i], act = b.dataset.act;
    var one = b.dataset.w === "f" ? p.forward : p.reverse;
    var base = (store("tplName") || "Primer") + "_" + p.rank;
    if (act === "copy1") copy(one.full);
    if (act === "save1") saveItems([{ name: base + (b.dataset.w === "f" ? "_F" : "_R"), seq: one.full }]);
    if (act === "copyPair") copy(pairText(p, +b.dataset.i), "Pair copied");
    if (act === "savePair") saveItems([{ name: base + "_F", seq: p.forward.full }, { name: base + "_R", seq: p.reverse.full }]);
    if (act === "blastWeb") {
      copy(p.forward.bind + "\n" + p.reverse.bind, "Primers copied · opening Primer-BLAST");
      var url = "https://www.ncbi.nlm.nih.gov/tools/primer-blast/index.cgi?LINK_LOC=bookmark&PRIMER_LEFT_INPUT=" + p.forward.bind + "&PRIMER_RIGHT_INPUT=" + p.reverse.bind;
      setTimeout(function () { openUrl(url); }, 400);
    }
    if (act === "blast") runSpecificity(p, +b.dataset.i, b);
    if (act === "gel" && host) {
      var bands = [p.product].concat((p.others || []).slice(0, 4).map(function (q) { return q.size; })).filter(Boolean);
      host.Koshika.handoff("gel", { lanes: [{ label: "Pair " + p.rank, bands: bands, note: p.others && p.others.length ? "intended + other products" : "PCR product" }] });
    }
  });

  // ---------- online specificity check (NCBI Primer-BLAST) ----------
  var httpCallbacks = {}, httpSeq = 0;
  window.__httpDone = function (id, status, text) {
    var cb = httpCallbacks[id]; delete httpCallbacks[id];
    if (cb) cb(status, text);
  };
  function transport(method, url, body, cb) {
    if (Bridge && Bridge.http) {
      var id = "h" + (++httpSeq); httpCallbacks[id] = cb;
      try { Bridge.http(id, method, url, body || ""); } catch (e) { delete httpCallbacks[id]; cb(0, ""); }
      return;
    }
    function direct() {
      fetch(url, { method: method, headers: body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}, body: body || undefined })
        .then(function (r) { return r.text().then(function (t) { cb(r.status, t); }); })
        .catch(function () { cb(0, ""); });
    }
    // Website: go through our own /api/ncbi proxy (Vercel) so NCBI pages work in the browser.
    fetch("/api/ncbi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method: method, url: url, body: body || "" }) })
      .then(function (r) {
        if (r.status === 404 || r.status === 405) return direct();
        return r.json().then(function (j) { cb(j.status || 0, j.text || ""); });
      })
      .catch(direct);
  }
  function fillSpecSettings() {
    var org = $("spOrg"), db = $("spDb"); if (!org) return;
    org.innerHTML = NCBI.ORGANISMS.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + "</option>"; }).join("");
    db.innerHTML = NCBI.DATABASES.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + "</option>"; }).join("");
    var so = store("spOrg"), sd = store("spDb");
    if (so) org.value = so; if (sd) db.value = sd;
    org.onchange = function () { store("spOrg", org.value); };
    db.onchange = function () { store("spDb", db.value); };
  }
  fillSpecSettings();

  function runSpecificity(p, i, btn) {
    var box = $("spec-" + i); if (!box) return;
    if (!p.forward.bind || !p.reverse.bind) return;
    var tpl = lastTemplate || "";
    if (tpl.length > 50000 && p.forward.from) {           // very long templates: send the region around the product
      var a = Math.max(0, p.forward.from - 1001), z = Math.min(tpl.length, (p.reverse.from || p.forward.from) + 1000);
      tpl = tpl.slice(a, z);
    }
    var orgSel = $("spOrg"), orgName = orgSel ? orgSel.options[orgSel.selectedIndex].text : "Human";
    box.innerHTML = '<div class="spec wait"><span class="spin"></span> <span class="msg">Sending to NCBI…</span></div>';
    btn.disabled = true;
    NCBI.check({ template: tpl, forward: p.forward.bind, reverse: p.reverse.bind,
                 organism: orgSel ? orgSel.value : "", database: $("spDb") ? $("spDb").value : "" },
      transport,
      function (msg) { var m = box.querySelector(".msg"); if (m) m.textContent = msg; },
      function (r) {
        btn.disabled = false;
        p.specificity = r;
        box.innerHTML = specHtml(r, orgName, p);
      });
  }

  function specHtml(r, orgName, p) {
    if (r.error) return '<div class="spec bad"><b>Could not check.</b> ' + esc(r.error) + "</div>";
    function hitLine(h) {
      return "<li><b>" + esc(h.gene || h.acc) + "</b> · " + h.size + " bp · mismatches F " + h.fMis + " / R " + h.rMis +
        " (3' end: " + h.f3 + " / " + h.r3 + ")</li>";
    }
    var tgt = r.targetGene ? esc(r.targetGene) : "your template";
    if (r.verdict === "none")
      return '<div class="spec warn"><b>No product found on the intended target.</b> NCBI did not find your template in the ' + esc(orgName) +
        ' database, so specificity could not be judged. Try another organism or the core_nt database.</div>';
    var variants = r.variants.length ? "<div class=\"small\">Also copies " + r.variants.length + " other transcript variant" + (r.variants.length > 1 ? "s" : "") + " of " + tgt + " (same gene, usually fine).</div>" : "";
    if (r.verdict === "specific") {
      var near = r.others.slice(0, 3);
      return '<div class="spec good"><b>✓ Specific to ' + tgt + "</b> in " + esc(orgName) + ". No other gene is likely to be copied." + variants +
        (near.length ? '<div class="small" style="margin-top:6px">Closest other matches (too many mismatches to copy):</div><ul>' + near.map(hitLine).join("") + "</ul>" : "") + "</div>";
    }
    return '<div class="spec bad"><b>✗ Not specific.</b> Besides ' + tgt + ", this pair may also copy:" +
      "<ul>" + r.risky.slice(0, 6).map(hitLine).join("") + "</ul>" + variants +
      '<div class="small" style="margin-top:6px">Each primer has only 0–2 mismatches with these genes, so they could be copied too. Try another pair below and check it, or use <b>Open in Primer-BLAST</b> to let NCBI pick specific primers.</div></div>';
  }

  // ---------- library ----------
  function renderLibrary(q) {
    q = (q || "").toLowerCase();
    var html = "";
    LIBRARY.forEach(function (g, gi) {
      var items = g.items.filter(function (it) {
        return !q || (g.group + " " + it.name + " " + it.use + " " + it.seq).toLowerCase().indexOf(q) >= 0;
      });
      if (!items.length) return;
      html += '<div class="lib-group">' + esc(g.group) + "</div>";
      items.forEach(function (it) {
        var gc = DNA.gcPercent(it.seq), t = DNA.tmInfo(it.seq), cls = gcClass(gc) === "good" ? "good" : "warn";
        var tm = t.min === t.max ? t.mid.toFixed(1) : t.min.toFixed(0) + "–" + t.max.toFixed(0);
        var id = gi + ":" + g.items.indexOf(it);
        html += '<div class="lib"><div class="top"><b>' + esc(it.name) + '</b><span class="pill">' + (it.dir === "F" ? "Forward" : "Reverse") + "</span></div>" +
          '<div class="seq">5\'-' + colorSeq(it.seq) + "-3'</div>" +
          '<div><span class="minigc ' + cls + '">GC ' + gc.toFixed(1) + "% (" + DNA.gcCount(it.seq) + "/" + it.seq.length + ")</span> · Tm " + tm + " °C · " + it.seq.length + " nt" + (DNA.isDegenerate(it.seq) ? " · " + DNA.degeneracy(it.seq) + " variants" : "") + "</div>" +
          '<div class="use">' + esc(it.use) + " Pair with <b>" + esc(it.pair) + "</b> · product " + esc(it.size) + "</div>" +
          '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn sm alt" data-lib="copy" data-id="' + id + '">Copy</button>' +
            '<button class="btn sm alt" data-lib="save" data-id="' + id + '">Save</button>' +
            '<button class="btn sm alt" data-lib="check" data-id="' + id + '">Full check</button></div></div>';
      });
    });
    $("libList").innerHTML = html || '<div class="empty">No primers match.</div>';
  }
  function libItem(id) { var a = id.split(":"); return LIBRARY[+a[0]].items[+a[1]]; }
  function libPartner(it) {
    for (var g = 0; g < LIBRARY.length; g++) for (var i = 0; i < LIBRARY[g].items.length; i++) if (LIBRARY[g].items[i].name === it.pair) return LIBRARY[g].items[i];
    return null;
  }
  $("libSearch").addEventListener("input", function (e) { renderLibrary(e.target.value); });
  $("libList").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-lib]"); if (!b) return;
    var it = libItem(b.dataset.id);
    if (b.dataset.lib === "copy") copy(it.seq);
    if (b.dataset.lib === "save") saveItems([{ name: it.name, seq: it.seq }]);
    if (b.dataset.lib === "check") {
      var p = libPartner(it);
      $("chkSeq").value = it.seq; $("chkSeq2").value = p ? p.seq : "";
      document.querySelector('nav button[data-tab="check"]').click();
      runCheck();
    }
  });
  renderLibrary("");

  // ---------- check ----------
  function runCheck() {
    var s = DNA.clean($("chkSeq").value), s2 = DNA.clean($("chkSeq2").value);
    if (s.length < 8) { $("chkOut").innerHTML = '<div class="card"><div class="err">Enter a primer of at least 8 bases.</div></div>'; return; }
    function one(seq, title) {
      return '<div class="card"><h2>' + title + "</h2>" + '<div class="seq">5\'-' + colorSeq(seq) + "-3'</div>" +
        gcPanel(seq) + statGrid(seq) + "<h3>Quality checks</h3>" + checksHtml(DNA.check(seq)) +
        '<div class="small" style="margin-top:8px">Reverse complement: <span style="font-family:var(--mono)">' + DNA.revcomp(seq) + "</span></div></div>";
    }
    var html = one(s, "Primer");
    if (s2.length >= 8) {
      html += one(s2, "Partner primer");
      var prog = DNA.pcrProgram(s, s2, 500, "taq");
      html += '<div class="card"><h2>Pair</h2>' + checksHtml(DNA.pairCheck(s, s2)) + '<div class="small" style="margin-top:6px">Suggested annealing (Taq): <b>' + prog.ta + " °C</b></div></div>";
    }
    $("chkOut").innerHTML = html;
  }
  $("chkBtn").onclick = runCheck;

  // ---------- saved / order sheet ----------
  function getSaved() { return store("saved") || []; }
  function saveItems(items) {
    var s = getSaved();
    items.forEach(function (it) { s.push({ name: it.name, seq: it.seq, t: Date.now() }); });
    store("saved", s); toast(items.length > 1 ? "Pair saved" : "Saved");
  }
  function orderText() {
    return getSaved().map(function (x) {
      return x.name + "\t5'-" + x.seq + "-3'\t" + x.seq.length + " nt\tGC " + DNA.gcPercent(x.seq).toFixed(1) + "%\tTm " + DNA.tmInfo(x.seq).mid.toFixed(1) + " °C";
    }).join("\n");
  }
  function renderSaved() {
    var s = getSaved();
    if (!s.length) { $("savedList").innerHTML = '<div class="empty">Nothing saved yet.</div>'; return; }
    $("savedList").innerHTML = s.map(function (x, i) {
      var gc = DNA.gcPercent(x.seq);
      return '<div class="lib"><div class="top"><input value="' + esc(x.name) + '" data-rename="' + i + '" style="font-weight:700;padding:4px 6px"><button class="btn sm alt" data-del="' + i + '">Remove</button></div>' +
        '<div class="seq">5\'-' + colorSeq(x.seq) + "-3'</div>" +
        '<div><span class="minigc ' + (gcClass(gc) === "good" ? "good" : "warn") + '">GC ' + gc.toFixed(1) + "% (" + DNA.gcCount(x.seq) + "/" + x.seq.length + ")</span> · Tm " + DNA.tmInfo(x.seq).mid.toFixed(1) + " °C · " + x.seq.length + " nt</div></div>";
    }).join("");
  }
  $("savedList").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-del]"); if (!b) return;
    var s = getSaved(); s.splice(+b.dataset.del, 1); store("saved", s); renderSaved();
  });
  $("savedList").addEventListener("change", function (e) {
    if (!e.target.dataset.rename) return;
    var s = getSaved(); s[+e.target.dataset.rename].name = e.target.value; store("saved", s);
  });
  $("copyOrder").onclick = function () { var t = orderText(); if (t) copy(t, "List copied"); else toast("Nothing saved"); };
  $("shareOrder").onclick = function () { var t = orderText(); if (t) share(t); else toast("Nothing saved"); };
  $("clearOrder").onclick = function () { if (confirm("Remove all saved primers?")) { store("saved", []); renderSaved(); } };

  // ---------- get a sequence from NCBI (E-utilities) ----------
  (function () {
    var q = $("accQ"), btn = $("accBtn"), out = $("accOut"), keyIn = $("apiKey");
    if (!q || !btn || !out || !window.ENTREZ) return;

    var saved = store("ncbiKey");
    window.ENTREZ_KEY = saved || "";
    if (keyIn) {
      if (saved) keyIn.value = saved;
      keyIn.oninput = function () {
        var v = keyIn.value.trim();
        store("ncbiKey", v);
        window.ENTREZ_KEY = v;
      };
    }

    function step(t) {
      out.innerHTML = '<div class="small" style="margin-top:8px">' +
        '<span class="spin" style="border-color:rgba(128,128,128,.3);border-top-color:var(--brand)"></span> ' +
        esc(t) + "</div>";
    }
    function fail(t) { out.innerHTML = '<div class="err" style="margin-top:8px">' + esc(t) + "</div>"; }

    function load(acc) {
      ENTREZ.fetchFasta(acc, transport, step, function (r) {
        if (r.error) return fail(r.error);
        $("tpl").value = r.fasta;
        tplInfo();
        var n = DNA.cleanStrict(parseTemplate(r.fasta)).length;
        out.innerHTML = '<div class="note" style="margin-top:8px">Loaded ' + esc(acc) + " · " + n + " bp" +
          (n > 200000 ? ". That is a long sequence, so designing will take a while." : "") + "</div>";
        toast("Sequence loaded");
      });
    }

    btn.onclick = function () {
      var term = q.value.trim();
      if (!term) { toast("Type a gene name or accession"); return; }
      store("accQ", term);
      if (ENTREZ.isAccession(term)) { step("Downloading " + term + "…"); load(term); return; }
      step("Searching NCBI…");
      ENTREZ.search(term, transport, step, function (r) {
        if (r.error) return fail(r.error);
        out.innerHTML = '<div class="small" style="margin:8px 0 4px">Tap a record to load it:</div>' +
          r.hits.map(function (h) {
            return '<div class="lib" data-acc="' + esc(h.accession) + '">' +
              '<div class="top"><b>' + esc(h.accession) + '</b>' +
              (h.length ? '<span class="pill">' + h.length + ' bp</span>' : '') + '</div>' +
              '<div class="use">' + esc(h.title) + "</div></div>";
          }).join("");
      });
    };

    out.addEventListener("click", function (e) {
      var el = e.target;
      while (el && el !== out && !el.getAttribute("data-acc")) el = el.parentNode;
      if (el && el !== out) {
        var acc = el.getAttribute("data-acc");
        step("Downloading " + acc + "…");
        load(acc);
      }
    });

    q.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.keyCode === 13) { e.preventDefault(); btn.click(); }
    });

    var lastQ = store("accQ"); if (lastQ) q.value = lastQ;
  })();

  // restore last template
  var t0 = store("tpl"); if (t0) { $("tpl").value = t0; tplInfo(); }
})();
