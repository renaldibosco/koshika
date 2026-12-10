// Koshika Protein Properties: the numbers you need before you order, express or purify a protein.
// Molecular weight from average residue masses; isoelectric point by bisection on net charge;
// extinction coefficient after Gill & von Hippel (1989); aliphatic index after Ikai (1980);
// hydropathy after Kyte & Doolittle (1982).
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  // Standard pKa set (Lehninger). Different programs use slightly different tables,
  // so the pI is quoted to one decimal and the set is named on screen.
  var PKA = { Nterm: 9.69, Cterm: 2.34, D: 3.86, E: 4.25, C: 8.33, Y: 10.07, H: 6.00, K: 10.53, R: 12.48 };
  var NEG = ["D", "E", "C", "Y"], POS = ["K", "R", "H"];
  var KD = { A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5, Q: -3.5, E: -3.5, G: -0.4, H: -3.2, I: 4.5, L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6, S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2 };
  var NAME = { A: "Ala", R: "Arg", N: "Asn", D: "Asp", C: "Cys", Q: "Gln", E: "Glu", G: "Gly", H: "His", I: "Ile", L: "Leu", K: "Lys", M: "Met", F: "Phe", P: "Pro", S: "Ser", T: "Thr", W: "Trp", Y: "Tyr", V: "Val" };
  var GROUP = { A: "nonpolar", I: "nonpolar", L: "nonpolar", M: "nonpolar", F: "nonpolar", V: "nonpolar", P: "nonpolar", G: "nonpolar", W: "nonpolar", C: "polar", S: "polar", T: "polar", Y: "polar", N: "polar", Q: "polar", D: "acidic", E: "acidic", K: "basic", R: "basic", H: "basic" };

  var P = null;   // current protein

  function counts(seq) { var c = {}; for (var i = 0; i < seq.length; i++) c[seq[i]] = (c[seq[i]] || 0) + 1; return c; }

  function charge(seq, pH, c) {
    var q = 1 / (1 + Math.pow(10, pH - PKA.Nterm)) - 1 / (1 + Math.pow(10, PKA.Cterm - pH));
    POS.forEach(function (r) { if (c[r]) q += c[r] / (1 + Math.pow(10, pH - PKA[r])); });
    NEG.forEach(function (r) { if (c[r]) q -= c[r] / (1 + Math.pow(10, PKA[r] - pH)); });
    return q;
  }
  function pI(seq, c) {
    var lo = 0, hi = 14;
    for (var i = 0; i < 100; i++) { var mid = (lo + hi) / 2; if (charge(seq, mid, c) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  function analyse(seq) {
    var c = counts(seq), L = seq.length;
    var mw = Seq.proteinMass(seq);
    // Gill & von Hippel: Trp 5500, Tyr 1490, cystine (a pair of Cys) 125
    var eRed = (c.W || 0) * 5500 + (c.Y || 0) * 1490;
    var eOx = eRed + Math.floor((c.C || 0) / 2) * 125;
    var aliph = 100 * ((c.A || 0) + 2.9 * (c.V || 0) + 3.9 * ((c.I || 0) + (c.L || 0))) / L;
    var gravy = 0; for (var i = 0; i < L; i++) gravy += (KD[seq[i]] || 0); gravy /= L;
    var neg = (c.D || 0) + (c.E || 0), pos = (c.K || 0) + (c.R || 0);
    return {
      seq: seq, L: L, c: c, mw: mw, pI: pI(seq, c), q7: charge(seq, 7, c),
      eRed: eRed, eOx: eOx, a280red: eRed / mw, a280ox: eOx / mw,
      aliph: aliph, gravy: gravy, neg: neg, pos: pos,
      unknown: L - Object.keys(c).filter(function (k) { return KD[k] != null; }).reduce(function (s, k) { return s + c[k]; }, 0)
    };
  }

  function f(x, d) { return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function kpi(v, l, note) { return '<div class="kpi"><b>' + v + "</b><span>" + l + (note ? '<br><span style="opacity:.75">' + note + "</span>" : "") + "</span></div>"; }

  function render() {
    if (!P) return;
    var p = P;
    $("ptStat").innerHTML = '<div class="kpis">' +
      kpi(p.L.toLocaleString("en-IN"), "amino acids") +
      kpi(f(p.mw / 1000, 2) + " kDa", "molecular weight", f(p.mw, 1) + " Da") +
      kpi(f(p.pI, 2), "isoelectric point (pI)") +
      kpi((p.q7 > 0 ? "+" : "") + f(p.q7, 1), "net charge at pH 7") +
      kpi(f(p.aliph, 1), "aliphatic index") +
      kpi((p.gravy > 0 ? "+" : "") + f(p.gravy, 3), "GRAVY") +
      "</div>" +
      '<p class="note" style="margin-top:10px">pI and charge use the standard pKa set (Lehninger). Other programs use slightly different tables, so a pI may differ by a few tenths between tools; that is normal and not an error.</p>';

    // what the numbers mean, in words
    var says = [];
    says.push(p.pI < 6.5 ? "pI " + f(p.pI, 1) + ": acidic. At pH 7 the protein carries a net negative charge, so it binds an anion exchange column (Q) and runs towards the positive electrode."
      : p.pI > 7.5 ? "pI " + f(p.pI, 1) + ": basic. At pH 7 it carries a net positive charge, so it binds a cation exchange column (S)."
        : "pI " + f(p.pI, 1) + ": close to neutral. Near pH " + f(p.pI, 1) + " it carries almost no charge, which is where proteins are least soluble and most likely to drop out of solution.");
    says.push(p.eRed === 0 ? "No tryptophan or tyrosine, so this protein barely absorbs at 280 nm. You cannot measure its concentration on a NanoDrop at A280; use a Bradford or BCA assay instead."
      : "A 1 mg/mL solution gives A280 ≈ " + f(p.a280red, 3) + " with free cysteines" + (p.eOx !== p.eRed ? ", or " + f(p.a280ox, 3) + " if the cysteines are paired as cystines" : "") + ". Divide your reading by that to get mg/mL.");
    says.push(p.gravy > 0 ? "GRAVY is positive, so the sequence is overall water-hating. Expect membrane association or inclusion bodies when overexpressed."
      : "GRAVY is negative, so the sequence is overall water-liking, which usually means a soluble protein.");
    says.push("Aliphatic index " + f(p.aliph, 0) + ": " + (p.aliph > 85 ? "high, which is associated with thermostable proteins." : p.aliph > 60 ? "about average for a globular protein." : "low, which tends to go with less heat-stable proteins."));
    says.push(p.neg + " acidic residues (D, E) against " + p.pos + " basic (K, R). " + (p.c.C ? (p.c.C + " cysteine" + (p.c.C > 1 ? "s" : "") + ", so disulphide bonds are possible; add a reducing agent such as DTT if you want them broken.") : "No cysteine, so no disulphide bonds and no need for a reducing agent."));
    $("ptSays").innerHTML = "<ul class='chk'>" + says.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ul>";

    // composition
    var keys = Object.keys(NAME).sort(function (a, b) { return (P.c[b] || 0) - (P.c[a] || 0); });
    var rows = keys.map(function (k) {
      var n = p.c[k] || 0, pc = 100 * n / p.L;
      return "<tr><td><b>" + k + "</b> " + NAME[k] + "</td><td>" + n + '</td><td class="mono">' + f(pc, 1) + "%</td><td>" +
        '<span style="display:inline-block;height:9px;border-radius:5px;background:' + (GROUP[k] === "acidic" ? "#dc2626" : GROUP[k] === "basic" ? "#2563eb" : GROUP[k] === "polar" ? "#0d9488" : "#64748b") + ';width:' + Math.max(2, pc * 6) + 'px"></span></td><td>' + GROUP[k] + "</td></tr>";
    }).join("");
    $("ptComp").innerHTML = '<div class="scroll"><table class="t"><tr><th>Residue</th><th>Count</th><th>Share</th><th></th><th>Type</th></tr>' + rows + "</table></div>" +
      (p.unknown ? '<p class="note" style="margin-top:8px">' + p.unknown + " letter(s) were not one of the twenty standard amino acids and were skipped in the composition.</p>" : "");

    drawHydro(); drawCharge();
  }

  function drawHydro() {
    var cv = $("ptHydro"); if (!cv || !P) return;
    var ctx = cv.getContext("2d"), win = +$("ptWin").value;
    var W = Math.max(320, Math.min(880, cv.parentNode.clientWidth - 12)), H = 260, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var seq = P.seq, L = seq.length, half = Math.floor(win / 2), vals = [];
    for (var i = 0; i < L; i++) {
      var s = 0, n = 0;
      for (var j = i - half; j <= i + half; j++) if (j >= 0 && j < L && KD[seq[j]] != null) { s += KD[seq[j]]; n++; }
      vals.push(n ? s / n : 0);
    }
    var pad = 44, pw = W - pad - 16, ph = H - 54, top = 18;
    var y = function (v) { return top + ph / 2 - (v / 4.5) * (ph / 2); };
    ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 1; ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    [-4, -2, 0, 2, 4].forEach(function (v) {
      ctx.beginPath(); ctx.moveTo(pad, y(v)); ctx.lineTo(pad + pw, y(v)); ctx.strokeStyle = v === 0 ? "#cbd5e1" : "#eef1f8"; ctx.stroke();
      ctx.fillText(String(v), pad - 7, y(v));
    });
    // positive area = water-hating
    ctx.beginPath(); ctx.moveTo(pad, y(0));
    vals.forEach(function (v, i) { ctx.lineTo(pad + pw * i / Math.max(1, L - 1), y(Math.max(0, v))); });
    ctx.lineTo(pad + pw, y(0)); ctx.closePath(); ctx.fillStyle = "rgba(217,119,6,.18)"; ctx.fill();
    ctx.beginPath();
    vals.forEach(function (v, i) { var x = pad + pw * i / Math.max(1, L - 1); if (i) ctx.lineTo(x, y(v)); else ctx.moveTo(x, y(v)); });
    ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#334155"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.font = "500 11px Inter, system-ui, sans-serif";
    ctx.fillText("residue number", pad + pw / 2, H - 8);
    ctx.textAlign = "left"; ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif";
    ctx.fillText("1", pad, H - 24); ctx.textAlign = "right"; ctx.fillText(String(L), pad + pw, H - 24);
    ctx.save(); ctx.translate(12, top + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillStyle = "#334155"; ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.fillText("hydropathy (Kyte–Doolittle)", 0, 0); ctx.restore();
    var above = vals.filter(function (v) { return v > 1.6; }).length;
    $("ptHydroNote").innerHTML = "Window of " + win + " residues. Peaks above about +1.6 that run for 19 residues or more are the classic sign of a membrane-crossing helix. " +
      (above ? "Here " + above + " position(s) sit above +1.6." : "Nothing here reaches that height, which suggests a soluble protein.");
  }

  function drawCharge() {
    var cv = $("ptCharge"); if (!cv || !P) return;
    var ctx = cv.getContext("2d");
    var W = Math.max(320, Math.min(880, cv.parentNode.clientWidth - 12)), H = 230, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var pad = 46, pw = W - pad - 16, ph = H - 50, top = 14, pts = [];
    for (var pH = 0; pH <= 14.001; pH += 0.1) pts.push([pH, charge(P.seq, pH, P.c)]);
    var mx = Math.max.apply(null, pts.map(function (p) { return Math.abs(p[1]); })) || 1;
    var x = function (pH) { return pad + pw * pH / 14; }, y = function (q) { return top + ph / 2 - (q / mx) * (ph / 2 - 6); };
    ctx.strokeStyle = "#eef1f8"; ctx.lineWidth = 1;
    for (var g = 0; g <= 14; g += 2) { ctx.beginPath(); ctx.moveTo(x(g), top); ctx.lineTo(x(g), top + ph); ctx.stroke(); }
    ctx.strokeStyle = "#cbd5e1"; ctx.beginPath(); ctx.moveTo(pad, y(0)); ctx.lineTo(pad + pw, y(0)); ctx.stroke();
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i) ctx.lineTo(x(p[0]), y(p[1])); else ctx.moveTo(x(p[0]), y(p[1])); });
    ctx.strokeStyle = "#4f46e5"; ctx.lineWidth = 2; ctx.stroke();
    // the pI, where the line crosses zero
    ctx.setLineDash([4, 4]); ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x(P.pI), top); ctx.lineTo(x(P.pI), top + ph); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#dc2626"; ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.textAlign = x(P.pI) > W - 90 ? "right" : "left";
    ctx.fillText(" pI " + f(P.pI, 2), x(P.pI) + (x(P.pI) > W - 90 ? -4 : 4), top + 12);
    ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    for (g = 0; g <= 14; g += 2) ctx.fillText(String(g), x(g), H - 20);
    ctx.fillStyle = "#334155"; ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.fillText("pH", pad + pw / 2, H - 5);
    ctx.textAlign = "right"; ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif";
    ctx.fillText("+" + f(mx, 0), pad - 6, y(mx) + 4); ctx.fillText("0", pad - 6, y(0) + 4); ctx.fillText("−" + f(mx, 0), pad - 6, y(-mx) + 4);
  }

  // The same GFP the Workbench uses, so the two benches can be checked against each other.
  // Pasting DNA is fine: it is translated before the protein numbers are worked out.
  function example() { return Seq.GFP || ""; }

  function load(text) {
    var r = Seq.parse(text)[0];
    if (!r || !r.seq) return K.toast("Paste a protein sequence first");
    var seq = r.seq.replace(/\*/g, "");
    if (Seq.kind(seq) !== "protein") {
      // a DNA sequence was pasted: offer the translation instead of refusing
      if (seq.length % 3 === 0 || seq.length > 60) {
        var pr = Seq.translate(seq).replace(/\*.*$/, "");
        if (pr.length > 20) { seq = pr; K.toast("That looked like DNA, so it was translated first"); }
        else return K.toast("That does not look like a protein sequence");
      } else return K.toast("That does not look like a protein sequence");
    }
    P = analyse(seq); P.name = (r.name || "protein").slice(0, 40);
    render();
  }

  var UNIPROT = /^(?:[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})$/;
  function fetchUniprot() {
    var acc = String($("ptAcc").value || "").trim().toUpperCase();
    if (!acc) return K.toast("Type a UniProt accession, such as P42212");
    if (!UNIPROT.test(acc)) return K.toast(acc + " is not a UniProt accession. They look like P42212 or A0A0B4J2F0.");
    K.toast("Fetching " + acc + " from UniProt…");
    K.net("https://rest.uniprot.org/uniprotkb/" + acc + ".fasta")
      .then(function (t) {
        if (!t || t[0] !== ">") throw new Error("not found");
        $("ptIn").value = t;
        load(t);
        var r = Seq.parse(t)[0];
        if (r) K.toast("Loaded " + acc + ": " + (r.desc || r.name).slice(0, 60));
      })
      .catch(function () { K.toast("Could not fetch " + acc + " from UniProt. Check the accession, or paste the sequence."); });
  }

  K.views.protein = {
    init: function () {
      $("ptFetch").onclick = fetchUniprot;
      $("ptAcc").addEventListener("keydown", function (e) { if (e.key === "Enter") fetchUniprot(); });
      $("ptGo").onclick = function () { load($("ptIn").value); };
      $("ptEx").onclick = function () { var e = example(); if (!e) return K.toast("Example not available"); $("ptIn").value = e; load(e); };
      $("ptClear").onclick = function () { $("ptIn").value = ""; P = null; ["ptStat", "ptSays", "ptComp"].forEach(function (id) { $(id).innerHTML = ""; }); $("ptHydroNote").innerHTML = ""; };
      $("ptWin").oninput = function () { $("ptWinV").textContent = $("ptWin").value; drawHydro(); };
      $("ptSave").onclick = function () { if (!P) return K.toast("Analyse a protein first"); K.saved.add("protein", "Protein: " + P.name + " (" + P.L + " aa, pI " + f(P.pI, 2) + ")", { fasta: Seq.fasta(P.name, P.seq) }); };
      $("ptToWb").onclick = function () { if (!P) return K.toast("Analyse a protein first"); K.handoff("workbench", { seq: Seq.fasta(P.name, P.seq) }); };
      window.addEventListener("resize", function () { if ($("ptHydro") && $("ptHydro").offsetParent) { drawHydro(); drawCharge(); } });
    },
    show: function () {
      var h = K.takeHandoff("protein");
      if (h && h.seq) { $("ptIn").value = h.seq; load(h.seq); }
      else if (P) render();
    }
  };
})();
