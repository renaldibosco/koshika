/* Primer3-compatible primer picking, as used inside NCBI Primer-BLAST.
   Re-implemented from Primer3's documented method and checked against primer3 2.x output:
   - Tm: SantaLucia 1998 nearest-neighbour, SantaLucia salt correction, Mg2+/dNTP converted
     to monovalent (von Ahsen), oligo 50 nM.
   - Self / pair complementarity: Primer3 "old" alignment scores (match +1, mismatch -1,
     gap -2, gaps of one base).
   - End stability: deltaG of the last 5 bases.
   - Penalty: |Tm - opt| + |length - opt|; pair penalty = left + right. */
(function (root) {
  "use strict";
  var COMP = { A: "T", T: "A", G: "C", C: "G" };
  function rc(s) { var o = ""; for (var i = s.length - 1; i >= 0; i--) o += COMP[s[i]] || "N"; return o; }

  var NN = { // dH, dS, dG37
    "AA": [-7.9, -22.2, -1.00], "TT": [-7.9, -22.2, -1.00],
    "AT": [-7.2, -20.4, -0.88], "TA": [-7.2, -21.3, -0.58],
    "CA": [-8.5, -22.7, -1.45], "TG": [-8.5, -22.7, -1.45],
    "GT": [-8.4, -22.4, -1.44], "AC": [-8.4, -22.4, -1.44],
    "CT": [-7.8, -21.0, -1.28], "AG": [-7.8, -21.0, -1.28],
    "GA": [-8.2, -22.2, -1.30], "TC": [-8.2, -22.2, -1.30],
    "CG": [-10.6, -27.2, -2.17], "GC": [-9.8, -24.4, -2.24],
    "GG": [-8.0, -19.9, -1.84], "CC": [-8.0, -19.9, -1.84]
  };
  function initTerm(b) { return b === "A" || b === "T" ? [2.3, 4.1, 1.03] : [0.1, -2.8, 0.98]; }

  function tm(seq, o) {
    o = o || {};
    var mv = o.mv != null ? o.mv : 50, dv = o.dv != null ? o.dv : 1.5, dntp = o.dntp != null ? o.dntp : 0.6, dna = o.dna != null ? o.dna : 50;
    var dh = 0, ds = 0, n = seq.length;
    var a = initTerm(seq[0]), b = initTerm(seq[n - 1]);
    dh += a[0] + b[0]; ds += a[1] + b[1];
    for (var i = 0; i < n - 1; i++) { var v = NN[seq.substr(i, 2)]; dh += v[0]; ds += v[1]; }
    var mon = mv; if (dv > dntp) mon += 120 * Math.sqrt(dv - dntp);
    ds += 0.368 * (n - 1) * Math.log(mon / 1000);
    if (seq === rc(seq)) { ds += -1.4; return (1000 * dh) / (ds + 1.987 * Math.log(dna / 1e9)) - 273.15; }
    return (1000 * dh) / (ds + 1.987 * Math.log(dna / 4e9)) - 273.15;
  }

  // deltaG (kcal/mol, reported positive) of the 5 bases at the 3' end
  function endStability(seq) {
    var s = seq.slice(-5), g = initTerm(s[0])[2] + initTerm(s[s.length - 1])[2];
    for (var i = 0; i < s.length - 1; i++) g += NN[s.substr(i, 2)][2];
    return -g;
  }

  // Primer3 alignment: s1 against s2 (identity scoring), gaps of length one only.
  // mode "any": best local alignment. mode "end": must run to the last base of s1.
  function align(s1, s2, mode) {
    var n = s1.length, m = s2.length, NEG = -1e9, best = 0;
    var Hp = new Array(m + 1), Gp = new Array(m + 1), H = new Array(m + 1), G = new Array(m + 1);
    for (var j = 0; j <= m; j++) { Hp[j] = 0; Gp[j] = NEG; }
    for (var i = 1; i <= n; i++) {
      H[0] = 0; G[0] = NEG;
      for (j = 1; j <= m; j++) {
        G[j] = Math.max(Hp[j], H[j - 1]) - 2;
        var sc = s1[i - 1] === s2[j - 1] ? 1 : -1;
        var v = Math.max(Hp[j - 1], Gp[j - 1]) + sc;
        if (mode === "any") { if (v < 0) v = 0; if (v > best) best = v; }
        H[j] = v;
      }
      if (mode === "end" && i === n) for (j = 0; j <= m; j++) if (H[j] > best) best = H[j];
      var t = Hp; Hp = H; H = t; t = Gp; Gp = G; G = t;
    }
    return Math.max(0, best);
  }
  function selfAny(p) { return align(p, rc(p), "any"); }
  function selfEnd(p) { return align(p, rc(p), "end"); }
  function pairAny(f, r) { return align(f, rc(r), "any"); }
  function pairEnd(f, r) { return Math.max(align(f, rc(r), "end"), align(r, rc(f), "end")); }

  function gc(p) { var n = 0; for (var i = 0; i < p.length; i++) if (p[i] === "G" || p[i] === "C") n++; return 100 * n / p.length; }
  function polyX(p) { var b = 1, c = 1; for (var i = 1; i < p.length; i++) { c = p[i] === p[i - 1] ? c + 1 : 1; if (c > b) b = c; } return b; }

  // Primer-BLAST defaults (GC 40-60 is this app's choice; NCBI's advanced default is 20-80)
  var DEFAULTS = {
    productMin: 70, productMax: 1000, numReturn: 10,
    tmMin: 57, tmOpt: 60, tmMax: 63, maxTmDiff: 3,
    lenMin: 15, lenOpt: 20, lenMax: 25, gcMin: 40, gcMax: 60, gcClamp: 0,
    maxPolyX: 5, maxSelfAny: 8, maxSelfEnd: 3, maxPairAny: 8, maxPairEnd: 3, maxEndStability: 9,
    mv: 50, dv: 1.5, dntp: 0.6, dna: 50
  };

  function settings(o) {
    var s = {}, k;
    for (k in DEFAULTS) s[k] = DEFAULTS[k];
    for (k in o) if (o[k] !== "" && o[k] != null && !(typeof o[k] === "number" && isNaN(o[k]))) s[k] = o[k];
    for (k in DEFAULTS) s[k] = +s[k];
    return s;
  }

  // Check one oligo against the limits. Returns record or {fail: reason}.
  function evalPrimer(p, s) {
    if (/[^ACGT]/.test(p)) return { fail: "N" };
    var g = gc(p);
    if (g < s.gcMin || g > s.gcMax) return { fail: "GC content" };
    if (s.gcClamp > 0) { var e = p.slice(-s.gcClamp); if (/[AT]/.test(e)) return { fail: "GC clamp" }; }
    var t = tm(p, s);
    if (t < s.tmMin) return { fail: "low Tm" };
    if (t > s.tmMax) return { fail: "high Tm" };
    if (polyX(p) > s.maxPolyX) return { fail: "poly-X" };
    var es = endStability(p);
    if (es > s.maxEndStability) return { fail: "high end stability" };
    var sa = selfAny(p); if (sa > s.maxSelfAny) return { fail: "high any compl" };
    var se = selfEnd(p); if (se > s.maxSelfEnd) return { fail: "high end compl" };
    var pen = Math.round((Math.abs(t - s.tmOpt) + Math.abs(p.length - s.lenOpt)) * 1e9) / 1e9;
    return { seq: p, tm: t, gc: g, selfAny: sa, selfEnd: se, endStab: es, penalty: pen };
  }

  // template: clean ACGT string. opts may include fRange/rRange [from,to] (1-based), ownF, ownR
  function pick(template, opts) {
    var s = settings(opts || {}), T = template, L = T.length;
    var stats = { left: { considered: 0 }, right: { considered: 0 }, pair: { considered: 0 } };
    function tally(side, why) { stats[side][why] = (stats[side][why] || 0) + 1; }
    function range(r) {
      var a = r && r[0] ? Math.max(1, +r[0]) : 1, b = r && r[1] ? Math.min(L, +r[1]) : L;
      return [a - 1, b];
    }
    var fr = range(opts.fRange), rr = range(opts.rRange);
    var lefts = [], rights = [], i, len, p, e;
    function own(seq, left) {
      seq = seq.toUpperCase().replace(/[^ACGT]/g, "");
      var site = left ? seq : rc(seq), at = T.indexOf(site);
      var r = evalPrimer(seq, settings({ gcMin: 0, gcMax: 100, tmMin: 0, tmMax: 100, maxPolyX: 99, maxSelfAny: 99, maxSelfEnd: 99, maxEndStability: 99, tmOpt: s.tmOpt, lenOpt: s.lenOpt, mv: s.mv, dv: s.dv, dntp: s.dntp, dna: s.dna }));
      r.start = at >= 0 ? (left ? at : at + seq.length - 1) : -1; r.len = seq.length; r.own = true; r.found = at >= 0;
      return r;
    }
    if (opts.ownF) lefts.push(own(opts.ownF, true));
    else for (i = fr[0]; i < fr[1]; i++) for (len = s.lenMin; len <= s.lenMax && i + len <= fr[1]; len++) {
      stats.left.considered++;
      p = T.substr(i, len); e = evalPrimer(p, s);
      if (e.fail) { tally("left", e.fail); continue; }
      tally("left", "ok"); e.start = i; e.len = len; lefts.push(e);
    }
    if (opts.ownR) rights.push(own(opts.ownR, false));
    else for (i = rr[0]; i < rr[1]; i++) for (len = s.lenMin; len <= s.lenMax && i + len <= rr[1]; len++) {
      stats.right.considered++;
      p = rc(T.substr(i, len)); e = evalPrimer(p, s);
      if (e.fail) { tally("right", e.fail); continue; }
      // Primer3 reports a right primer by its 3' end (highest template position)
      tally("right", "ok"); e.start = i + len - 1; e.len = len; rights.push(e);
    }
    // Primer3 order: lower penalty first, then the primer nearer the template end
    lefts.sort(function (a, b) { return a.penalty - b.penalty || b.start - a.start; });
    rights.sort(function (a, b) { return a.penalty - b.penalty || a.start - b.start; });

    // Best-first search with early stop (like Primer3): lists are sorted by penalty, so once
    // left + best possible right cannot beat the worst kept pair, nothing later can either.
    var N = Math.max(1, s.numReturn), pairs = [];
    function worse(x, y) { return x.penalty - y.penalty || x.li - y.li || x.ri - y.ri; }
    for (var a = 0; a < lefts.length; a++) {
      var l = lefts[a];
      if (pairs.length >= N && rights.length && l.penalty + rights[0].penalty >= pairs[N - 1].penalty) break;
      for (var b = 0; b < rights.length; b++) {
        var r = rights[b];
        var pen = Math.round((l.penalty + r.penalty) * 1e9) / 1e9;
        if (pairs.length >= N && pen >= pairs[N - 1].penalty) break;
        var known = l.start >= 0 && r.start >= 0;
        var size = known ? r.start - l.start + 1 : NaN;
        stats.pair.considered++;
        if (known && (size < s.productMin || size > s.productMax || r.start - r.len + 1 < l.start)) { tally("pair", "unacceptable product size"); continue; }
        var dT = Math.abs(l.tm - r.tm);
        if (dT > s.maxTmDiff) { tally("pair", "tm diff too large"); continue; }
        var pa = pairAny(l.seq, r.seq); if (pa > s.maxPairAny) { tally("pair", "high any compl"); continue; }
        var pe = pairEnd(l.seq, r.seq); if (pe > s.maxPairEnd) { tally("pair", "high end compl"); continue; }
        tally("pair", "ok");
        var rec = { left: l, right: r, size: size, penalty: pen, tmDiff: dT, pairAny: pa, pairEnd: pe, li: a, ri: b };
        pairs.push(rec); pairs.sort(worse); if (pairs.length > N) pairs.length = N;
      }
    }
    return { pairs: pairs.slice(0, s.numReturn), stats: stats, settings: s, length: L };
  }

  function explain(st) {
    var out = [];
    for (var side in st) {
      var o = st[side], parts = ["considered " + o.considered];
      for (var k in o) if (k !== "considered" && k !== "ok") parts.push(k + " " + o[k]);
      parts.push("ok " + (o.ok || 0));
      out.push((side === "pair" ? "Primer pairs" : side === "left" ? "Left primers" : "Right primers") + ": " + parts.join(", "));
    }
    return out;
  }

  var api = { tm: tm, endStability: endStability, selfAny: selfAny, selfEnd: selfEnd, pairAny: pairAny, pairEnd: pairEnd, pick: pick, explain: explain, DEFAULTS: DEFAULTS, rc: rc };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.P3 = api;
})(this);
