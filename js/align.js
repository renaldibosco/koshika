// Koshika Alignment & Tree: lines several sequences up against each other and draws the tree they imply.
// Method, the same shape as ClustalW and MUSCLE:
//   1. a fast k-mer distance between every pair, to decide the order of work (guide tree)
//   2. neighbour joining (Saitou & Nei 1987) on those distances
//   3. progressive alignment along that tree, profile against profile, with affine gaps (Gotoh 1982)
//   4. real distances recomputed from the finished alignment, corrected for hidden changes
//      (Jukes & Cantor 1969 for DNA, a Poisson correction for protein), then the final tree.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  /* ---------------- scoring ---------------- */
  // BLOSUM62 (Henikoff & Henikoff 1992), the standard protein substitution matrix.
  var AA = "ARNDCQEGHILKMFPSTWYVBZX*".split("");
  var B62 = [
    [4,-1,-2,-2,0,-1,-1,0,-2,-1,-1,-1,-1,-2,-1,1,0,-3,-2,0,-2,-1,0,-4],
    [-1,5,0,-2,-3,1,0,-2,0,-3,-2,2,-1,-3,-2,-1,-1,-3,-2,-3,-1,0,-1,-4],
    [-2,0,6,1,-3,0,0,0,1,-3,-3,0,-2,-3,-2,1,0,-4,-2,-3,3,0,-1,-4],
    [-2,-2,1,6,-3,0,2,-1,-1,-3,-4,-1,-3,-3,-1,0,-1,-4,-3,-3,4,1,-1,-4],
    [0,-3,-3,-3,9,-3,-4,-3,-3,-1,-1,-3,-1,-2,-3,-1,-1,-2,-2,-1,-3,-3,-2,-4],
    [-1,1,0,0,-3,5,2,-2,0,-3,-2,1,0,-3,-1,0,-1,-2,-1,-2,0,3,-1,-4],
    [-1,0,0,2,-4,2,5,-2,0,-3,-3,1,-2,-3,-1,0,-1,-3,-2,-2,1,4,-1,-4],
    [0,-2,0,-1,-3,-2,-2,6,-2,-4,-4,-2,-3,-3,-2,0,-2,-2,-3,-3,-1,-2,-1,-4],
    [-2,0,1,-1,-3,0,0,-2,8,-3,-3,-1,-2,-1,-2,-1,-2,-2,2,-3,0,0,-1,-4],
    [-1,-3,-3,-3,-1,-3,-3,-4,-3,4,2,-3,1,0,-3,-2,-1,-3,-1,3,-3,-3,-1,-4],
    [-1,-2,-3,-4,-1,-2,-3,-4,-3,2,4,-2,2,0,-3,-2,-1,-2,-1,1,-4,-3,-1,-4],
    [-1,2,0,-1,-3,1,1,-2,-1,-3,-2,5,-1,-3,-1,0,-1,-3,-2,-2,0,1,-1,-4],
    [-1,-1,-2,-3,-1,0,-2,-3,-2,1,2,-1,5,0,-2,-1,-1,-1,-1,1,-3,-1,-1,-4],
    [-2,-3,-3,-3,-2,-3,-3,-3,-1,0,0,-3,0,6,-4,-2,-2,1,3,-1,-3,-3,-1,-4],
    [-1,-2,-2,-1,-3,-1,-1,-2,-2,-3,-3,-1,-2,-4,7,-1,-1,-4,-3,-2,-2,-1,-2,-4],
    [1,-1,1,0,-1,0,0,0,-1,-2,-2,0,-1,-2,-1,4,1,-3,-2,-2,0,0,0,-4],
    [0,-1,0,-1,-1,-1,-1,-2,-2,-1,-1,-1,-1,-2,-1,1,5,-2,-2,0,-1,-1,0,-4],
    [-3,-3,-4,-4,-2,-2,-3,-2,-2,-3,-2,-3,-1,1,-4,-3,-2,11,2,-3,-4,-3,-2,-4],
    [-2,-2,-2,-3,-2,-1,-2,-3,2,-1,-1,-2,-1,3,-3,-2,-2,2,7,-1,-3,-2,-1,-4],
    [0,-3,-3,-3,-1,-2,-2,-3,-3,3,1,-2,1,-1,-2,-2,0,-3,-1,4,-3,-2,-1,-4],
    [-2,-1,3,4,-3,0,1,-1,0,-3,-4,0,-3,-3,-2,0,-1,-4,-3,-3,4,1,-1,-4],
    [-1,0,0,1,-3,3,4,-2,0,-3,-3,1,-1,-3,-1,0,-1,-3,-2,-2,1,4,-1,-4],
    [0,-1,-1,-1,-2,-1,-1,-1,-1,-1,-1,-1,-1,-1,-2,0,0,-2,-1,-1,-1,-1,-1,-4],
    [-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,1]
  ];
  var AAI = {}; AA.forEach(function (c, i) { AAI[c] = i; });

  function makeScore(kind) {
    if (kind === "protein") {
      return { s: function (a, b) { var i = AAI[a], j = AAI[b]; return (i == null || j == null) ? 0 : B62[i][j]; }, go: 11, ge: 1, name: "BLOSUM62, gap open 11, extend 1" };
    }
    // DNA/RNA: the scheme BLASTN uses for closely related sequences
    return { s: function (a, b) { return a === b ? 5 : -4; }, go: 10, ge: 0.5, name: "match +5 / mismatch −4, gap open 10, extend 0.5" };
  }

  /* ---------------- profiles ---------------- */
  // A profile is an array of columns; each column counts the letters it holds.
  function toProfile(seq) {
    var p = [];
    for (var i = 0; i < seq.length; i++) { var c = {}; c[seq[i]] = 1; p.push({ c: c, n: 1 }); }
    return p;
  }
  function colScore(a, b, sc) {
    var t = 0, ka = Object.keys(a.c), kb = Object.keys(b.c);
    for (var i = 0; i < ka.length; i++) {
      if (ka[i] === "-") continue;
      for (var j = 0; j < kb.length; j++) {
        if (kb[j] === "-") continue;
        t += a.c[ka[i]] * b.c[kb[j]] * sc.s(ka[i], kb[j]);
      }
    }
    return t / (a.n * b.n);
  }
  function gapCol(n) { return { c: { "-": n }, n: n }; }
  function mergeCol(a, b) {
    var c = {}, k;
    for (k in a.c) c[k] = (c[k] || 0) + a.c[k];
    for (k in b.c) c[k] = (c[k] || 0) + b.c[k];
    return { c: c, n: a.n + b.n };
  }

  // Gotoh affine global alignment of two profiles. Returns the two padded profiles.
  function alignProfiles(A, B, sc) {
    var n = A.length, m = B.length, NEG = -1e9;
    var M = new Float64Array((n + 1) * (m + 1)), X = new Float64Array((n + 1) * (m + 1)), Y = new Float64Array((n + 1) * (m + 1));
    var tM = new Uint8Array((n + 1) * (m + 1)), tX = new Uint8Array((n + 1) * (m + 1)), tY = new Uint8Array((n + 1) * (m + 1));
    var w = m + 1, i, j, k;
    for (k = 0; k < M.length; k++) { M[k] = NEG; X[k] = NEG; Y[k] = NEG; }
    M[0] = 0;
    for (i = 1; i <= n; i++) { X[i * w] = -(sc.go + sc.ge * (i - 1)); tX[i * w] = 1; }
    for (j = 1; j <= m; j++) { Y[j] = -(sc.go + sc.ge * (j - 1)); tY[j] = 2; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var id = i * w + j, dg = (i - 1) * w + (j - 1), up = (i - 1) * w + j, lf = i * w + (j - 1);
        var s = colScore(A[i - 1], B[j - 1], sc);
        var best = M[dg], t = 0;
        if (X[dg] > best) { best = X[dg]; t = 1; }
        if (Y[dg] > best) { best = Y[dg]; t = 2; }
        M[id] = best + s; tM[id] = t;
        var o = M[up] - sc.go, e = X[up] - sc.ge;
        if (o >= e) { X[id] = o; tX[id] = 0; } else { X[id] = e; tX[id] = 1; }
        o = M[lf] - sc.go; e = Y[lf] - sc.ge;
        if (o >= e) { Y[id] = o; tY[id] = 0; } else { Y[id] = e; tY[id] = 2; }
      }
    }
    // traceback from the best of the three at (n,m)
    var end = n * w + m, state = 0, bestEnd = M[end];
    if (X[end] > bestEnd) { bestEnd = X[end]; state = 1; }
    if (Y[end] > bestEnd) { bestEnd = Y[end]; state = 2; }
    var ra = [], rb = [];
    i = n; j = m;
    while (i > 0 || j > 0) {
      var idx = i * w + j;
      if (i === 0) { ra.push(null); rb.push(j - 1); j--; continue; }
      if (j === 0) { ra.push(i - 1); rb.push(null); i--; continue; }
      if (state === 0) { ra.push(i - 1); rb.push(j - 1); state = tM[idx]; i--; j--; }
      else if (state === 1) { ra.push(i - 1); rb.push(null); state = tX[idx]; i--; }
      else { ra.push(null); rb.push(j - 1); state = tY[idx]; j--; }
    }
    ra.reverse(); rb.reverse();
    var outA = [], outB = [], an = A.length ? A[0].n : 1, bn = B.length ? B[0].n : 1;
    for (k = 0; k < ra.length; k++) {
      outA.push(ra[k] == null ? gapCol(an) : A[ra[k]]);
      outB.push(rb[k] == null ? gapCol(bn) : B[rb[k]]);
    }
    return { a: outA, b: outB, score: bestEnd };
  }

  /* ---------------- fast k-mer distance for the guide tree ---------------- */
  function kmers(seq, k) {
    var m = {}, i;
    for (i = 0; i + k <= seq.length; i++) { var w = seq.substr(i, k); m[w] = (m[w] || 0) + 1; }
    return m;
  }
  function kmerDist(a, b) {
    var shared = 0, ta = 0, tb = 0, w;
    for (w in a) { ta += a[w]; if (b[w]) shared += Math.min(a[w], b[w]); }
    for (w in b) tb += b[w];
    var f = shared / Math.max(1, Math.min(ta, tb));
    return 1 - f;
  }

  /* ---------------- neighbour joining ---------------- */
  function neighbourJoin(D0, names) {
    var n = names.length;
    if (n === 1) return { name: names[0], len: 0 };
    var D = D0.map(function (r) { return r.slice(); });
    var nodes = names.map(function (nm) { return { name: nm, len: 0 }; });
    var act = nodes.map(function (_, i) { return i; });
    while (act.length > 2) {
      var N = act.length, r = {}, i, j, a, b;
      for (i = 0; i < N; i++) { var s = 0; for (j = 0; j < N; j++) if (i !== j) s += D[act[i]][act[j]]; r[act[i]] = s / (N - 2); }
      var bestQ = Infinity, bi = 0, bj = 1;
      for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) {
        var q = D[act[i]][act[j]] - r[act[i]] - r[act[j]];
        if (q < bestQ) { bestQ = q; bi = i; bj = j; }
      }
      a = act[bi]; b = act[bj];
      var dab = D[a][b], la = dab / 2 + (r[a] - r[b]) / 2, lb = dab - la;
      var node = { left: nodes[a], right: nodes[b], len: 0 };
      nodes[a].len = Math.max(0, la); nodes[b].len = Math.max(0, lb);
      // new row for the joined pair
      var newIdx = D.length;
      for (i = 0; i < D.length; i++) D[i].push(0);
      D.push(new Array(D.length + 1).fill(0));
      for (i = 0; i < act.length; i++) {
        var c = act[i]; if (c === a || c === b) continue;
        var d = (D[a][c] + D[b][c] - dab) / 2;
        D[newIdx][c] = d; D[c][newIdx] = d;
      }
      nodes.push(node);
      act = act.filter(function (x) { return x !== a && x !== b; });
      act.push(newIdx);
    }
    var x = act[0], y = act[1], dxy = D[x][y];
    nodes[x].len = dxy / 2; nodes[y].len = dxy / 2;
    return { left: nodes[x], right: nodes[y], len: 0 };
  }

  function upgma(D0, names) {
    var clusters = names.map(function (nm, i) { return { node: { name: nm, len: 0 }, members: [i], height: 0 }; });
    var D = D0.map(function (r) { return r.slice(); });
    while (clusters.length > 1) {
      var best = Infinity, bi = 0, bj = 1, i, j;
      for (i = 0; i < clusters.length; i++) for (j = i + 1; j < clusters.length; j++) {
        var s = 0, cnt = 0;
        clusters[i].members.forEach(function (p) { clusters[j].members.forEach(function (q) { s += D[p][q]; cnt++; }); });
        var d = s / cnt;
        if (d < best) { best = d; bi = i; bj = j; }
      }
      var h = best / 2, A = clusters[bi], B = clusters[bj];
      A.node.len = Math.max(0, h - A.height); B.node.len = Math.max(0, h - B.height);
      var merged = { node: { left: A.node, right: B.node, len: 0 }, members: A.members.concat(B.members), height: h };
      clusters = clusters.filter(function (_, k) { return k !== bi && k !== bj; });
      clusters.push(merged);
    }
    return clusters[0].node;
  }

  /* ---------------- distances from the finished alignment ---------------- */
  function pairStats(a, b) {
    var same = 0, cmp = 0, gaps = 0;
    for (var i = 0; i < a.length; i++) {
      var x = a[i], y = b[i];
      if (x === "-" || y === "-") { if (x !== y) gaps++; continue; }
      cmp++; if (x === y) same++;
    }
    return { id: cmp ? same / cmp : 0, cmp: cmp, gaps: gaps };
  }
  function correct(p, kind) {
    if (kind === "protein") { var d = -Math.log(Math.max(1e-9, 1 - p - 0.2 * p * p)); return isFinite(d) ? d : 3; }   // Kimura's protein correction
    var x = 1 - (4 / 3) * p; return x > 0 ? -0.75 * Math.log(x) : 3;                                                   // Jukes & Cantor 1969
  }

  /* ---------------- rendering ---------------- */
  var RES = null;   // { names, rows, kind, tree, ident, order }

  var NUC = { A: "nA", C: "nC", G: "nG", T: "nT", U: "nT" };
  var AAGRP = { A: "p1", I: "p1", L: "p1", M: "p1", F: "p1", W: "p1", V: "p1", C: "p1", K: "p2", R: "p2", D: "p3", E: "p3", N: "p4", Q: "p4", S: "p4", T: "p4", G: "p5", H: "p6", Y: "p6", P: "p7" };

  function conservation(rows) {
    var L = rows[0].length, out = [];
    for (var i = 0; i < L; i++) {
      var seen = {}, n = 0, top = 0, gap = 0;
      for (var r = 0; r < rows.length; r++) {
        var ch = rows[r][i];
        if (ch === "-") { gap++; continue; }
        seen[ch] = (seen[ch] || 0) + 1; n++;
        if (seen[ch] > top) top = seen[ch];
      }
      out.push({ frac: n ? top / rows.length : 0, full: gap === 0 && top === rows.length, n: n, top: top, gap: gap });
    }
    return out;
  }
  function consensus(rows) {
    var L = rows[0].length, s = "";
    for (var i = 0; i < L; i++) {
      var seen = {}, best = "-", bn = 0;
      for (var r = 0; r < rows.length; r++) { var ch = rows[r][i]; if (ch === "-") continue; seen[ch] = (seen[ch] || 0) + 1; if (seen[ch] > bn) { bn = seen[ch]; best = ch; } }
      s += bn >= rows.length * 0.5 ? best : (bn ? best.toLowerCase() : "-");
    }
    return s;
  }

  function render() {
    if (!RES) return;
    var rows = RES.rows, names = RES.names, cons = conservation(rows), L = rows[0].length;
    var block = 60, html = "", colour = $("alColour").checked;
    var pad = Math.max.apply(null, names.map(function (n) { return n.length; }));
    pad = Math.min(16, pad);
    function nm(s) { s = s.slice(0, 16); while (s.length < pad) s += " "; return s + " "; }

    for (var start = 0; start < L; start += block) {
      var end = Math.min(L, start + block);
      html += '<div class="alnblock">';
      for (var r = 0; r < rows.length; r++) {
        var line = "";
        for (var i = start; i < end; i++) {
          var ch = rows[r][i];
          if (!colour || ch === "-") line += (ch === "-" ? '<span class="gp">-</span>' : esc(ch));
          else {
            var cls = RES.kind === "protein" ? (AAGRP[ch] || "") : (NUC[ch] || "");
            line += cls ? '<span class="' + cls + '">' + esc(ch) + "</span>" : esc(ch);
          }
        }
        html += '<div class="alnrow"><span class="alnname">' + esc(nm(names[r])) + '</span><span class="alnseq">' + line + '</span><span class="alnpos">' + end + "</span></div>";
      }
      var mark = "";
      for (i = start; i < end; i++) mark += cons[i].full ? "*" : cons[i].frac >= 0.7 ? ":" : cons[i].frac >= 0.5 ? "." : " ";
      html += '<div class="alnrow"><span class="alnname">' + esc(nm("")) + '</span><span class="alnseq alncons">' + mark + "</span></div>";
      html += "</div>";
    }
    $("alOut").innerHTML = html;

    var full = cons.filter(function (c) { return c.full; }).length;
    var gapCols = cons.filter(function (c) { return c.gap > 0; }).length;
    $("alStat").innerHTML = '<div class="kpis">' +
      ['<div class="kpi"><b>' + rows.length + "</b><span>sequences</span></div>",
       '<div class="kpi"><b>' + L + "</b><span>alignment columns</span></div>",
       '<div class="kpi"><b>' + full + "</b><span>fully conserved (*)</span></div>",
       '<div class="kpi"><b>' + Math.round(100 * full / L) + "%</b><span>columns identical in all</span></div>",
       '<div class="kpi"><b>' + gapCols + "</b><span>columns with a gap</span></div>"].join("") + "</div>" +
      '<p class="note" style="margin-top:10px">Scoring: ' + esc(RES.scoreName) + '. A <b>*</b> marks a column where every sequence has the same letter, <b>:</b> at least 70% agree, <b>.</b> at least half.</p>';

    // identity matrix
    var m = '<div class="scroll"><table class="t"><tr><th></th>' + names.map(function (n) { return "<th>" + esc(n.slice(0, 10)) + "</th>"; }).join("") + "</tr>";
    for (r = 0; r < names.length; r++) {
      m += "<tr><td><b>" + esc(names[r].slice(0, 14)) + "</b></td>";
      for (var c = 0; c < names.length; c++) {
        if (c === r) m += '<td class="mono" style="color:var(--mute)">—</td>';
        else {
          var pc = RES.ident[r][c] * 100;
          var bg = pc >= 90 ? "#0f766e" : pc >= 70 ? "#2563eb" : pc >= 50 ? "#7c3aed" : "#64748b";
          m += '<td class="mono"><span style="display:inline-block;padding:1px 7px;border-radius:7px;color:#fff;background:' + bg + '">' + pc.toFixed(0) + "%</span></td>";
        }
      }
      m += "</tr>";
    }
    $("alMatrix").innerHTML = m + "</table></div><p class=\"note\" style=\"margin-top:8px\">Percent identity counted over the columns where both sequences have a letter.</p>";
    drawTree();
  }

  /* ---------------- tree drawing ---------------- */
  function leaves(node, out) { out = out || []; if (node.name != null) out.push(node); else { leaves(node.left, out); leaves(node.right, out); } return out; }
  function depth(node) { return node.name != null ? node.len : node.len + Math.max(depth(node.left), depth(node.right)); }

  function drawTree() {
    var cv = $("alTreeCv"); if (!cv || !RES || !RES.tree) return;
    var ctx = cv.getContext("2d");
    var lv = leaves(RES.tree), rowsN = lv.length;
    var W = Math.max(340, Math.min(900, cv.parentNode.clientWidth - 12)), H = 70 + rowsN * 34, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);

    var labelW = 0;
    ctx.font = "600 12.5px Inter, system-ui, sans-serif";
    lv.forEach(function (l) { labelW = Math.max(labelW, ctx.measureText(l.name.slice(0, 22)).width); });
    var left = 14, right = W - labelW - 26, maxD = depth(RES.tree) || 1, scale = (right - left) / maxD;
    var y = 36, step = (H - 56) / Math.max(1, rowsN);

    var pal = ["#4f46e5", "#0d9488", "#d97706", "#dc2626", "#7c3aed", "#0284c7", "#16a34a", "#db2777", "#475569", "#b45309", "#1d4ed8", "#be123c"];
    var li = 0;
    function walk(node, x0) {
      if (node.name != null) {
        var yy = y + li * step + step / 2, x1 = x0 + node.len * scale;
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
        ctx.fillStyle = pal[li % pal.length]; ctx.beginPath(); ctx.arc(x1, yy, 4, 0, 7); ctx.fill();
        ctx.fillStyle = "#0f172a"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.font = "600 12.5px Inter, system-ui, sans-serif";
        ctx.fillText(node.name.slice(0, 22), x1 + 9, yy);
        li++;
        return yy;
      }
      var x1b = x0 + node.len * scale;
      var ya = walk(node.left, x1b), yb = walk(node.right, x1b);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x1b, ya); ctx.lineTo(x1b, yb); ctx.stroke();            // the vertical join
      var ym = (ya + yb) / 2;
      ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1b, ym); ctx.stroke();             // the branch coming in
      return ym;
    }
    walk(RES.tree, left);

    // scale bar: how much distance one length on the page means
    var unit = Math.pow(10, Math.floor(Math.log10(maxD / 4))), n = maxD / 4 / unit;
    unit *= n >= 5 ? 5 : n >= 2 ? 2 : 1;
    var bx = left, by = H - 16;
    ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + unit * scale, by); ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by + 4); ctx.moveTo(bx + unit * scale, by - 4); ctx.lineTo(bx + unit * scale, by + 4); ctx.stroke();
    ctx.fillStyle = "#64748b"; ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText(unit.toFixed(unit < 0.1 ? 3 : 2) + " substitutions per site", bx + unit * scale + 8, by + 4);
    ctx.textAlign = "right"; ctx.fillText("Koshika · " + ($("alTreeType").value === "nj" ? "neighbour joining" : "UPGMA"), W - 10, by + 4);
  }

  function newick(node) {
    if (node.name != null) return node.name.replace(/[(),:;\s]/g, "_") + ":" + node.len.toFixed(5);
    return "(" + newick(node.left) + "," + newick(node.right) + "):" + node.len.toFixed(5);
  }

  /* ---------------- the run ---------------- */
  function run() {
    var recs = Seq.parse($("alIn").value);
    if (recs.length < 3) return K.toast("Paste at least 3 sequences in FASTA format (a line starting with > then the sequence)");
    if (recs.length > 12) { recs = recs.slice(0, 12); K.toast("Using the first 12 sequences"); }
    var tooLong = recs.filter(function (r) { return r.seq.length > 1600; });
    if (tooLong.length) return K.toast("Keep each sequence under 1600 letters: a browser alignment of " + tooLong[0].seq.length + " would be too slow on a phone");

    var kindSel = $("alKind").value;
    var kind = kindSel === "auto" ? (recs.filter(function (r) { return Seq.kind(r.seq) === "protein"; }).length > recs.length / 2 ? "protein" : "dna") : kindSel;
    var sc = makeScore(kind);
    var names = recs.map(function (r, i) { return (r.name || "seq" + (i + 1)).slice(0, 22); });

    $("alOut").innerHTML = '<span class="spin"></span> Aligning ' + recs.length + " sequences…";
    $("alStat").innerHTML = ""; $("alMatrix").innerHTML = "";

    setTimeout(function () {
      try {
        var t0 = Date.now();
        // 1. guide tree from k-mer distances
        var k = kind === "protein" ? 3 : 5;
        var km = recs.map(function (r) { return kmers(r.seq, k); });
        var n = recs.length, i, j;
        var D = []; for (i = 0; i < n; i++) D.push(new Array(n).fill(0));
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var d = kmerDist(km[i], km[j]); D[i][j] = d; D[j][i] = d; }
        var guide = neighbourJoin(D, names.map(function (_, idx) { return String(idx); }));

        // 2. progressive alignment along the guide tree
        function build(node) {
          if (node.name != null) { var idx = +node.name; return { prof: toProfile(recs[idx].seq), ids: [idx] }; }
          var a = build(node.left), b = build(node.right);
          var al = alignProfiles(a.prof, b.prof, sc);
          var merged = [];
          for (var q = 0; q < al.a.length; q++) merged.push(mergeCol(al.a[q], al.b[q]));
          return { prof: merged, ids: a.ids.concat(b.ids), a: al.a, b: al.b, left: a, right: b };
        }
        var tree = build(guide);
        // read each sequence back out of the final profile by re-aligning it to the profile columns
        var L = tree.prof.length;
        // read each sequence back out by replaying the merges, keeping each one's own gaps
        function expand(node) {
          if (node.ids.length === 1) return [{ id: node.ids[0], s: recs[node.ids[0]].seq.split("") }];
          var la = expand(node.left), lb = expand(node.right);
          var outA = [], outB = [], ca = 0, cb = 0, q;
          var A = node.a, B = node.b;
          la.forEach(function (r) { r.out = []; }); lb.forEach(function (r) { r.out = []; });
          for (q = 0; q < A.length; q++) {
            var gapA = A[q].c["-"] === A[q].n, gapB = B[q].c["-"] === B[q].n;
            la.forEach(function (r) { r.out.push(gapA ? "-" : r.s[ca]); });
            lb.forEach(function (r) { r.out.push(gapB ? "-" : r.s[cb]); });
            if (!gapA) ca++;
            if (!gapB) cb++;
          }
          la.forEach(function (r) { r.s = r.out; }); lb.forEach(function (r) { r.s = r.out; });
          return la.concat(lb);
        }
        var ex = expand(tree);
        var order = ex.map(function (r) { return r.id; });
        var aligned = []; ex.forEach(function (r) { aligned[r.id] = r.s.join(""); });
        outAcheck(aligned, L);

        // 3. real distances from the finished alignment, then the final tree
        var ident = []; for (i = 0; i < n; i++) ident.push(new Array(n).fill(1));
        var D2 = []; for (i = 0; i < n; i++) D2.push(new Array(n).fill(0));
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
          var ps = pairStats(aligned[i], aligned[j]);
          ident[i][j] = ps.id; ident[j][i] = ps.id;
          var dd = correct(1 - ps.id, kind);
          D2[i][j] = dd; D2[j][i] = dd;
        }
        var finalTree = $("alTreeType").value === "upgma" ? upgma(D2, names) : neighbourJoin(D2, names);

        RES = { names: names, rows: names.map(function (_, idx) { return aligned[idx]; }), kind: kind, tree: finalTree, ident: ident, scoreName: sc.name, ms: Date.now() - t0, order: order };
        render();
        K.toast("Aligned " + n + " sequences in " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
      } catch (e) {
        K.error($("alOut"), "Could not align these sequences (" + e.message + "). Check that they are all DNA or all protein.");
      }
    }, 30);
  }
  function outAcheck(aligned, L) { for (var i = 0; i < aligned.length; i++) if (!aligned[i] || aligned[i].length !== L) throw new Error("row " + i + " came out the wrong length"); return true; }

  // Example: five sequences simulated here in the browser from one ancestor, down a known tree.
  // Nothing is copied from a database, and because the true relationships are known, you can check
  // whether the method recovers them: A1 and A2 should pair, B1 and B2 should pair, Outgroup sits apart.
  function demoSet() {
    var B = "ACGT", anc = "ATG";
    var cod = ["GCT","CGT","AAC","GAT","TGC","GAA","CAA","GGT","CAT","ATT","CTG","AAA","ATG","TTT","CCG","TCT","ACT","TGG","TAT","GTT"];
    for (var i = 0; i < 198; i++) anc += cod[Math.floor(Math.random() * cod.length)];
    anc += "TAA";
    function mutate(seq, rate) {
      var out = "";
      for (var i = 0; i < seq.length; i++) {
        if (Math.random() < rate) { var c = B[Math.floor(Math.random() * 4)]; out += c; }
        else out += seq[i];
      }
      return out;
    }
    var stemA = mutate(anc, 0.06), stemB = mutate(anc, 0.09);
    return [
      [">Lineage_A1", mutate(stemA, 0.02)],
      [">Lineage_A2", mutate(stemA, 0.025)],
      [">Lineage_B1", mutate(stemB, 0.02)],
      [">Lineage_B2", mutate(stemB, 0.03)],
      [">Outgroup", mutate(anc, 0.20)]
    ].map(function (r) { return r[0] + "\n" + r[1]; }).join("\n");
  }

  K.views.align = {
    init: function () {
      $("alRun").onclick = run;
      $("alEx").onclick = function () { $("alIn").value = demoSet(); $("alKind").value = "dna"; run(); K.toast("Five sequences simulated in your browser from one ancestor: A1+A2 and B1+B2 should come out as pairs"); };
      $("alClear").onclick = function () { $("alIn").value = ""; RES = null; $("alOut").innerHTML = ""; $("alStat").innerHTML = ""; $("alMatrix").innerHTML = ""; var cv = $("alTreeCv"); if (cv) cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); };
      $("alColour").onchange = render;
      $("alTreeType").onchange = function () {
        if (!RES) return;
        var n = RES.names.length, D2 = [], i, j;
        for (i = 0; i < n; i++) D2.push(new Array(n).fill(0));
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var dd = correct(1 - RES.ident[i][j], RES.kind); D2[i][j] = dd; D2[j][i] = dd; }
        RES.tree = $("alTreeType").value === "upgma" ? upgma(D2, RES.names) : neighbourJoin(D2, RES.names);
        drawTree();
      };
      $("alPng").onclick = function () {
        if (!RES) return K.toast("Align some sequences first");
        $("alTreeCv").toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "koshika-tree.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); });
      };
      $("alFasta").onclick = function () {
        if (!RES) return K.toast("Align some sequences first");
        K.download("koshika-alignment.fasta", RES.names.map(function (n, i) { return Seq.fasta(n, RES.rows[i]); }).join(""));
      };
      $("alNwk").onclick = function () { if (!RES) return K.toast("Align some sequences first"); K.download("koshika-tree.nwk", newick(RES.tree) + ";\n"); };
      $("alSave").onclick = function () { if (!RES) return K.toast("Align some sequences first"); K.saved.add("align", "Alignment: " + RES.names.slice(0, 3).join(", ") + (RES.names.length > 3 ? " +" + (RES.names.length - 3) : ""), { names: RES.names, rows: RES.rows, newick: newick(RES.tree) + ";" }); };
      window.addEventListener("resize", function () { if ($("alTreeCv") && $("alTreeCv").offsetParent) drawTree(); });
    },
    show: function () {
      var h = K.takeHandoff("align");
      if (h && h.fasta) $("alIn").value = h.fasta;
      if (RES) { render(); }
    }
  };
})();
