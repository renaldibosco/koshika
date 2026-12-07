/* DNA Primer engine: Tm, GC, checks, template building. No network. */
(function (root) {
  "use strict";

  var IUPAC = {
    A: "A", C: "C", G: "G", T: "T", U: "T",
    R: "AG", Y: "CT", S: "CG", W: "AT", K: "GT", M: "AC",
    B: "CGT", D: "AGT", H: "ACT", V: "ACG", N: "ACGT", I: "ACGT"
  };
  var COMP = {
    A: "T", T: "A", G: "C", C: "G", U: "A",
    R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K",
    B: "V", V: "B", D: "H", H: "D", N: "N", I: "N"
  };

  function clean(seq) {
    seq = String(seq || "");
    // drop FASTA header lines
    seq = seq.split(/\r?\n/).filter(function (l) { return l.charAt(0) !== ">"; }).join("");
    return seq.toUpperCase().replace(/U/g, "T").replace(/[^ACGTRYSWKMBDHVNI]/g, "");
  }
  function cleanStrict(seq) { return clean(seq).replace(/[^ACGT]/g, ""); }

  function complement(seq) {
    var out = "";
    for (var i = 0; i < seq.length; i++) out += COMP[seq[i]] || "N";
    return out;
  }
  function revcomp(seq) { return complement(seq).split("").reverse().join(""); }

  function isDegenerate(seq) { return /[^ACGT]/.test(seq); }

  function gcPercent(seq) {
    if (!seq.length) return 0;
    var gc = 0;
    for (var i = 0; i < seq.length; i++) {
      var opts = IUPAC[seq[i]] || "ACGT";
      var n = 0;
      for (var j = 0; j < opts.length; j++) if (opts[j] === "G" || opts[j] === "C") n++;
      gc += n / opts.length;
    }
    return (gc / seq.length) * 100;
  }

  // Weakest (lowest Tm) and strongest (highest Tm) concrete versions of a degenerate primer
  function expandExtreme(seq, strong) {
    var out = "";
    for (var i = 0; i < seq.length; i++) {
      var o = IUPAC[seq[i]] || "ACGT";
      var pick = null;
      var pref = strong ? "GCAT" : "ATGC";
      for (var j = 0; j < pref.length && !pick; j++) if (o.indexOf(pref[j]) >= 0) pick = pref[j];
      out += pick;
    }
    return out;
  }

  function degeneracy(seq) {
    var d = 1;
    for (var i = 0; i < seq.length; i++) d *= (IUPAC[seq[i]] || "ACGT").length;
    return d;
  }

  // Nearest-neighbour Tm (Allawi & SantaLucia 1997 table, as Biopython DNA_NN3,
  // salt correction method 5, Na+ 50 mM, Mg2+ 1.5 mM, dNTP 0.6 mM, primer 50 nM: Primer3 defaults)
  var NN = {
    "AA/TT": [-7.9, -22.2], "AT/TA": [-7.2, -20.4], "TA/AT": [-7.2, -21.3],
    "CA/GT": [-8.5, -22.7], "GT/CA": [-8.4, -22.4], "CT/GA": [-7.8, -21.0],
    "GA/CT": [-8.2, -22.2], "CG/GC": [-10.6, -27.2], "GC/CG": [-9.8, -24.4],
    "GG/CC": [-8.0, -19.9]
  };
  var INIT_AT = [2.3, 4.1], INIT_GC = [0.1, -2.8];

  function tmNN(seq, opts) {
    opts = opts || {};
    var Na = opts.Na != null ? opts.Na : 50;
    var Mg = opts.Mg != null ? opts.Mg : 1.5, dNTP = opts.dNTP != null ? opts.dNTP : 0.6;
    var dnac1 = opts.dnac1 != null ? opts.dnac1 : 25;
    var dnac2 = opts.dnac2 != null ? opts.dnac2 : 25;
    seq = cleanStrict(seq);
    if (seq.length < 2) return NaN;
    var c = complement(seq);
    var dh = 0, ds = 0;
    var ends = seq[0] + seq[seq.length - 1];
    for (var e = 0; e < 2; e++) {
      if (ends[e] === "A" || ends[e] === "T") { dh += INIT_AT[0]; ds += INIT_AT[1]; }
      else { dh += INIT_GC[0]; ds += INIT_GC[1]; }
    }
    for (var i = 0; i < seq.length - 1; i++) {
      var key = seq.substr(i, 2) + "/" + c.substr(i, 2);
      var v = NN[key] || NN[key.split("").reverse().join("")];
      dh += v[0]; ds += v[1];
    }
    var k = (dnac1 - dnac2 / 2) * 1e-9;
    var mon = (Na + (Mg > dNTP ? 120 * Math.sqrt(Mg - dNTP) : 0)) * 1e-3;
    ds += 0.368 * (seq.length - 1) * Math.log(mon);
    var R = 1.987;
    return (1000 * dh) / (ds + R * Math.log(k)) - 273.15;
  }

  // Tm for any primer (handles degenerate bases as a range)
  function tmInfo(seq) {
    seq = clean(seq);
    if (!isDegenerate(seq)) { var t = tmNN(seq); return { min: t, max: t, mid: t }; }
    var lo = tmNN(expandExtreme(seq, false)), hi = tmNN(expandExtreme(seq, true));
    return { min: lo, max: hi, mid: (lo + hi) / 2 };
  }

  // Molecular weight of single-stranded DNA oligo (anhydrous, 5'-OH)
  function mw(seq) {
    seq = clean(seq);
    var w = { A: 313.21, C: 289.18, G: 329.21, T: 304.2 }, s = 0;
    for (var i = 0; i < seq.length; i++) {
      var o = IUPAC[seq[i]] || "ACGT", a = 0;
      for (var j = 0; j < o.length; j++) a += w[o[j]];
      s += a / o.length;
    }
    return s - 61.96;
  }

  function canPair(a, b) {
    var oa = IUPAC[a] || "ACGT", ob = IUPAC[b] || "ACGT";
    // count a pair only if every option pairs (strict) for concrete bases
    if (oa.length === 1 && ob.length === 1) return COMP[a] === b;
    for (var i = 0; i < oa.length; i++) if (ob.indexOf(COMP[oa[i]]) >= 0) return true;
    return false;
  }

  // Longest run of complementary bases when b (3'->5') lies under a.
  // Returns {run, at3: true if the run reaches the 3' end of a or b}
  function dimer(a, b) {
    var best = { run: 0, at3: false };
    var bRev = b.split("").reverse().join(""); // b written 3'->5'
    for (var shift = -bRev.length + 1; shift < a.length; shift++) {
      var run = 0, start = -1;
      for (var i = 0; i < a.length; i++) {
        var j = i - shift;
        var ok = j >= 0 && j < bRev.length && canPair(a[i], bRev[j]);
        if (ok) { if (run === 0) start = i; run++; }
        if (!ok || i === a.length - 1) {
          if (run > 0) {
            var endI = ok ? i : i - 1;
            var jStart = start - shift;
            var at3 = endI >= a.length - 2 || jStart <= 1;
            if (run > best.run || (run === best.run && at3 && !best.at3)) best = { run: run, at3: at3 };
          }
          run = 0;
        }
      }
    }
    return best;
  }

  // Simple hairpin: stem of >=4 bp with loop >=3 inside one primer
  function hairpin(seq) {
    var best = 0;
    for (var i = 0; i < seq.length; i++) {
      for (var j = seq.length - 1; j > i + 3; j--) {
        var s = 0;
        while (i + s < j - s - 3 && canPair(seq[i + s], seq[j - s])) s++;
        if (s > best) best = s;
      }
    }
    return best;
  }

  function longestRun(seq) {
    var best = 1, cur = 1, base = seq[0];
    for (var i = 1; i < seq.length; i++) {
      if (seq[i] === seq[i - 1]) { cur++; if (cur > best) { best = cur; base = seq[i]; } }
      else cur = 1;
    }
    return { len: seq.length ? best : 0, base: base };
  }

  function longestRepeat(seq) {
    var best = 0, unit = "";
    for (var i = 0; i + 4 <= seq.length; i++) {
      var di = seq.substr(i, 2);
      if (di[0] === di[1]) continue;
      var n = 1, k = i + 2;
      while (seq.substr(k, 2) === di) { n++; k += 2; }
      if (n > best) { best = n; unit = di; }
    }
    return { count: best, unit: unit };
  }

  // Quality checks for a single binding sequence
  function check(seq) {
    seq = clean(seq);
    var out = [];
    var gc = gcPercent(seq), t = tmInfo(seq);
    function add(level, text) { out.push({ level: level, text: text }); }
    if (seq.length < 18) add("warn", "Short (" + seq.length + " nt). 18–25 nt is usual.");
    else if (seq.length > 30) add("warn", "Long (" + seq.length + " nt). 18–25 nt is usual.");
    else add("ok", "Length " + seq.length + " nt");
    if (gc < 40 || gc > 60) add("warn", "GC " + gc.toFixed(0) + "% (aim 40–60%)");
    else add("ok", "GC " + gc.toFixed(0) + "%");
    if (t.mid < 50) add("warn", "Tm low (" + t.mid.toFixed(1) + " °C). Make it longer.");
    else if (t.mid > 68) add("warn", "Tm high (" + t.mid.toFixed(1) + " °C). Make it shorter.");
    else add("ok", "Tm " + t.mid.toFixed(1) + " °C");
    var last5 = seq.slice(-5), gcEnd = 0;
    for (var i = 0; i < last5.length; i++) if (last5[i] === "G" || last5[i] === "C") gcEnd++;
    var last = seq[seq.length - 1];
    if (last !== "G" && last !== "C") add("info", "No G/C at the 3' end (a GC clamp helps).");
    else add("ok", "GC clamp at 3' end");
    if (gcEnd > 3) add("warn", gcEnd + " G/C in last 5 bases (more than 3 can prime falsely).");
    var r = longestRun(seq);
    if (r.len >= 4) add("warn", "Run of " + r.len + " " + r.base + " (avoid 4 or more).");
    var rep = longestRepeat(seq);
    if (rep.count >= 4) add("warn", "Repeat " + rep.unit + " × " + rep.count + " (avoid 4 or more).");
    var hp = hairpin(seq);
    if (hp >= 4) add("warn", "Possible hairpin (" + hp + " bp stem).");
    var sd = dimer(seq, seq);
    if (sd.run >= 4 && sd.at3) add("warn", "Self-dimer at 3' end (" + sd.run + " bp).");
    else if (sd.run >= 6) add("info", "Self-dimer (" + sd.run + " bp), not at 3' end.");
    if (isDegenerate(seq)) add("info", "Degenerate primer: " + degeneracy(seq) + " variants. Tm shown as a range.");
    return out;
  }

  function pairCheck(f, r) {
    f = clean(f); r = clean(r);
    var out = [];
    var tf = tmInfo(f).mid, tr = tmInfo(r).mid, d = Math.abs(tf - tr);
    if (d > 5) out.push({ level: "warn", text: "Tm differ by " + d.toFixed(1) + " °C (keep within 5 °C)." });
    else out.push({ level: "ok", text: "Tm match (Δ " + d.toFixed(1) + " °C)" });
    var x = dimer(f, r);
    if (x.run >= 4 && x.at3) out.push({ level: "warn", text: "Primer-dimer at 3' end (" + x.run + " bp)." });
    else out.push({ level: "ok", text: "No strong 3' primer-dimer" });
    return out;
  }

  // Restriction sites and tails that can be added to the 5' end
  var SITES = {
    "None": "",
    "EcoRI (G^AATTC)": "GAATTC",
    "BamHI (G^GATCC)": "GGATCC",
    "HindIII (A^AGCTT)": "AAGCTT",
    "XhoI (C^TCGAG)": "CTCGAG",
    "NdeI (CA^TATG)": "CATATG",
    "NcoI (C^CATGG)": "CCATGG",
    "XbaI (T^CTAGA)": "TCTAGA",
    "SalI (G^TCGAC)": "GTCGAC",
    "KpnI (GGTAC^C)": "GGTACC",
    "NheI (G^CTAGC)": "GCTAGC",
    "PstI (CTGCA^G)": "CTGCAG",
    "SacI (GAGCT^C)": "GAGCTC",
    "NotI (GC^GGCCGC)": "GCGGCCGC"
  };
  var TAILS = {
    "None": "",
    "M13 forward tail": "TGTAAAACGACGGCCAGT",
    "M13 reverse tail": "CAGGAAACAGCTATGAC",
    "T7 promoter tail": "TAATACGACTCACTATAGGG",
    "Kozak (GCCACC)": "GCCACC"
  };

  // ---------- Primer design (Primer-BLAST style settings) ----------
  // Score one candidate primer against the settings. Lower is better.
  function scorePrimer(p, o) {
    var gc = gcPercent(p), t = tmNN(p), s = 0, fails = [];
    if (gc < o.gcMin) { s += 10 + (o.gcMin - gc); fails.push("GC low"); }
    else if (gc > o.gcMax) { s += 10 + (gc - o.gcMax); fails.push("GC high"); }
    else s += Math.abs(gc - (o.gcMin + o.gcMax) / 2) * 0.04;
    if (t < o.tmMin) { s += 10 + (o.tmMin - t) * 2; fails.push("Tm low"); }
    else if (t > o.tmMax) { s += 10 + (t - o.tmMax) * 2; fails.push("Tm high"); }
    s += Math.abs(t - o.tmOpt);
    var last = p[p.length - 1];
    if (last !== "G" && last !== "C") s += 2;
    var e5 = p.slice(-5), n = 0;
    for (var i = 0; i < 5; i++) if (e5[i] === "G" || e5[i] === "C") n++;
    if (n > 3) { s += 4; fails.push("3' end too GC-rich"); }
    return { score: s, gc: gc, tm: t, fails: fails };
  }
  // Slower structure checks, only for the shortlist
  function structurePenalty(p, c) {
    if (longestRun(p).len >= 4) { c.score += 6; c.fails.push("base run"); }
    if (longestRepeat(p).count >= 4) { c.score += 6; c.fails.push("repeat"); }
    var hp = hairpin(p); if (hp >= 4) { c.score += 5; c.fails.push("hairpin"); }
    var sd = dimer(p, p); if (sd.run >= 4 && sd.at3) { c.score += 6; c.fails.push("self-dimer"); }
  }

  function defaults(o) {
    o = o || {};
    function d(k, v) { if (o[k] == null || o[k] === "" || isNaN(o[k])) o[k] = v; else o[k] = +o[k]; }
    d("productMin", 70); d("productMax", 1000); d("numReturn", 10);
    d("tmMin", 57); d("tmOpt", 60); d("tmMax", 63); d("maxTmDiff", 3);
    d("gcMin", 40); d("gcMax", 60); d("lenMin", 18); d("lenMax", 25);
    return o;
  }

  // Candidate list for one strand. Positions are 0-based on the template.
  function scan(seq, forward, o, from, to) {
    var list = [];
    for (var st = from; st < to; st++) {
      for (var L = o.lenMin; L <= o.lenMax; L++) {
        if (st + L > to || st + L > seq.length) break;
        var top = seq.substr(st, L);
        var p = forward ? top : revcomp(top);
        var c = scorePrimer(p, o);
        if (o.prefer3) c.score -= (st / seq.length) * 2;
        list.push({ seq: p, start: st, len: L, score: c.score, gc: c.gc, tm: c.tm, fails: c.fails });
      }
    }
    list.sort(function (a, b) { return a.score - b.score; });
    var short = list.slice(0, 400);
    short.forEach(function (c) { structurePenalty(c.seq, c); });
    short.sort(function (a, b) { return a.score - b.score; });
    return short.slice(0, 120);
  }

  function ownPrimer(seq, p, forward) {
    p = clean(p);
    var site = forward ? p : revcomp(p);
    var at = seq.indexOf(site);
    var c = scorePrimer(p, defaults({}));
    return { seq: p, start: at, len: p.length, score: 0, gc: c.gc, tm: tmInfo(p).mid, fails: [], own: true, found: at >= 0 };
  }

  function rangeOf(r, len) {
    var a = r && r[0] ? Math.max(1, +r[0]) : 1, b = r && r[1] ? Math.min(len, +r[1]) : len;
    return [a - 1, b];
  }

  // Main design. template: raw text (FASTA ok). opts: settings above +
  // fRange [from,to], rRange [from,to] (1-based), ownF, ownR, prefer3,
  // fSite, rSite, clamp, fTail, rTail
  function design(template, opts) {
    var o = defaults(opts);
    var seq = cleanStrict(template);
    if (seq.length < 40) return { error: "Paste a DNA template of at least 40 bases (A, C, G, T or FASTA)." };
    if (o.productMin > seq.length) return { error: "Template (" + seq.length + " bp) is shorter than the minimum product size (" + o.productMin + " bp)." };
    var fr = rangeOf(o.fRange, seq.length), rr = rangeOf(o.rRange, seq.length);
    var fs = o.ownF ? [ownPrimer(seq, o.ownF, true)] : scan(seq, true, o, fr[0], fr[1]);
    var rs = o.ownR ? [ownPrimer(seq, o.ownR, false)] : scan(seq, false, o, rr[0], rr[1]);
    var notes = [];
    if (o.ownF && !fs[0].found) notes.push("Your forward primer was not found on the plus strand of the template.");
    if (o.ownR && !rs[0].found) notes.push("Your reverse primer was not found on the minus strand of the template.");
    var pairs = [];
    for (var i = 0; i < fs.length; i++) for (var j = 0; j < rs.length; j++) {
      var f = fs[i], r = rs[j];
      var size = (f.start >= 0 && r.start >= 0) ? r.start + r.len - f.start : NaN;
      if (!isNaN(size)) {
        if (r.start < f.start + f.len) continue;
        if (size < o.productMin || size > o.productMax) continue;
      }
      var dT = Math.abs(f.tm - r.tm);
      var x = dimer(f.seq, r.seq);
      var pf = [];
      if (dT > o.maxTmDiff) pf.push("Tm difference " + dT.toFixed(1) + " °C");
      if (x.run >= 4 && x.at3) pf.push("primer-dimer");
      var sc = f.score + r.score + dT * 1.5 + (dT > o.maxTmDiff ? 10 : 0) + (pf.indexOf("primer-dimer") >= 0 ? 8 : 0);
      pairs.push({ f: f, r: r, size: size, dTm: dT, score: sc, pairFails: pf });
    }
    if (!pairs.length) return { error: "No primer pair fits these settings. Try a wider product size, Tm range or search range.", length: seq.length };
    pairs.sort(function (a, b) { return a.score - b.score; });
    // Return distinct pairs (skip pairs that only shift by 1–2 bases)
    var out = [];
    for (var k = 0; k < pairs.length && out.length < o.numReturn; k++) {
      var p = pairs[k], dup = false;
      for (var m = 0; m < out.length; m++) {
        if (Math.abs(out[m].f.start - p.f.start) < 3 && Math.abs(out[m].r.start - p.r.start) < 3) { dup = true; break; }
      }
      if (!dup) out.push(p);
    }
    return {
      length: seq.length, notes: notes,
      pairs: out.map(function (p, idx) {
        var all = p.f.fails.concat(p.r.fails.map(function (x) { return "R: " + x; })).concat(p.pairFails);
        var fAll = p.f.fails.map(function (x) { return "F: " + x; }).concat(p.r.fails.map(function (x) { return "R: " + x; })).concat(p.pairFails);
        return {
          rank: idx + 1, product: p.size, dTm: p.dTm, good: fAll.length === 0, problems: fAll,
          forward: decorate(p.f, true, o, seq),
          reverse: decorate(p.r, false, o, seq),
          amplicon: isNaN(p.size) ? "" : seq.substr(p.f.start, p.size)
        };
      })
    };
  }

  function decorate(c, forward, o, seq) {
    var site = SITES[forward ? o.fSite : o.rSite] || "";
    var tail = TAILS[forward ? o.fTail : o.rTail] || "";
    var parts = [];
    if (tail) parts.push({ kind: "tail", seq: tail, label: forward ? o.fTail : o.rTail });
    if (site) {
      if (o.clamp) parts.push({ kind: "clamp", seq: o.clamp, label: "Clamp" });
      parts.push({ kind: "site", seq: site, label: (forward ? o.fSite : o.rSite).split(" ")[0] });
    }
    parts.push({ kind: "bind", seq: c.seq, label: "Binds template" });
    var start1 = c.start >= 0 ? c.start + 1 : null;
    return {
      bind: c.seq, full: parts.map(function (p) { return p.seq; }).join(""), parts: parts,
      len: c.seq.length, gc: c.gc, gcCount: gcCount(c.seq), tm: c.tm, own: !!c.own,
      from: start1 == null ? null : (forward ? start1 : start1 + c.len - 1),
      to: start1 == null ? null : (forward ? start1 + c.len - 1 : start1),
      siteInside: site && seq.indexOf(site) >= 0
    };
  }

  // PCR program from two primers and product size
  function pcrProgram(fBind, rBind, productBp, polymerase) {
    var tf = tmInfo(fBind).min, tr = tmInfo(rBind).min;
    var low = Math.min(tf, tr);
    var pol = polymerase || "taq";
    var ta, extT, extRate, denat, initDen;
    if (pol === "hifi") { ta = Math.min(low + 3, 72); extT = 72; extRate = 30; denat = 98; initDen = "98 °C · 30 s"; }
    else { ta = low - 5; extT = 72; extRate = 60; denat = 95; initDen = "95 °C · 3 min"; }
    ta = Math.round(ta);
    var secs = Math.max(15, Math.ceil((productBp / 1000) * extRate / 5) * 5);
    function t(s) { return s >= 60 ? (Math.floor(s / 60) + " min" + (s % 60 ? " " + (s % 60) + " s" : "")) : s + " s"; }
    return {
      ta: ta,
      steps: [
        { step: "Initial denaturation", temp: initDen.split(" · ")[0], time: initDen.split(" · ")[1], cycles: "1" },
        { step: "Denaturation", temp: denat + " °C", time: pol === "hifi" ? "10 s" : "30 s", cycles: "30–35" },
        { step: "Annealing", temp: ta + " °C", time: pol === "hifi" ? "20 s" : "30 s", cycles: "" },
        { step: "Extension", temp: extT + " °C", time: t(secs), cycles: "" },
        { step: "Final extension", temp: extT + " °C", time: pol === "hifi" ? "2 min" : "5 min", cycles: "1" },
        { step: "Hold", temp: "4 °C", time: "∞", cycles: "" }
      ]
    };
  }

  function gcCount(seq) {
    seq = clean(seq);
    var n = 0;
    for (var i = 0; i < seq.length; i++) if (seq[i] === "G" || seq[i] === "C" || seq[i] === "S") n++;
    return n;
  }

  var api = {
    gcCount: gcCount,
    clean: clean, cleanStrict: cleanStrict, complement: complement, revcomp: revcomp,
    gcPercent: gcPercent, tmNN: tmNN, tmInfo: tmInfo, mw: mw, check: check, pairCheck: pairCheck,
    dimer: dimer, hairpin: hairpin, isDegenerate: isDegenerate, degeneracy: degeneracy,
    design: design, decorate: decorate, pcrProgram: pcrProgram, SITES: SITES, TAILS: TAILS, IUPAC: IUPAC
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DNA = api;
})(this);
