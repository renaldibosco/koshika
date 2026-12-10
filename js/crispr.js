// Koshika CRISPR Designer: finds the guide RNAs in a sequence and ranks them on the rules
// that are published and checkable, rather than on a score whose weights you cannot see.
// Supports SpCas9 (NGG), SaCas9 (NNGRRT) and Cas12a/Cpf1 (TTTV, which reads 5' of the target).
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  // Each enzyme: PAM pattern, guide length, which side the PAM sits, and where it cuts.
  var ENZ = {
    spcas9: { name: "SpCas9", pam: "NGG", len: 20, side: 3, cut: -3, note: "The common one. Cuts 3 bases back from the PAM, leaving blunt ends." },
    sacas9: { name: "SaCas9", pam: "NNGRRT", len: 21, side: 3, cut: -3, note: "Smaller, so it fits in one AAV vector. Its PAM is rarer, so there are fewer choices." },
    cas12a: { name: "Cas12a (Cpf1)", pam: "TTTV", len: 23, side: 5, cut: 18, note: "PAM comes first, and it leaves sticky ends. Good where the target is AT-rich." }
  };
  var IUPAC = { A: "A", C: "C", G: "G", T: "T", R: "[AG]", Y: "[CT]", S: "[GC]", W: "[AT]", K: "[GT]", M: "[AC]", B: "[CGT]", D: "[AGT]", H: "[ACT]", V: "[ACG]", N: "[ACGT]" };
  function pamRe(p) { return new RegExp("^" + p.split("").map(function (c) { return IUPAC[c] || c; }).join("") + "$"); }

  var RES = null;

  function gc(s) { var n = 0; for (var i = 0; i < s.length; i++) if (s[i] === "G" || s[i] === "C") n++; return 100 * n / s.length; }
  function longestRun(s) { var best = 1, run = 1; for (var i = 1; i < s.length; i++) { run = s[i] === s[i - 1] ? run + 1 : 1; if (run > best) best = run; } return best; }

  // Guides are scored only on published, checkable rules. Each one costs points, and the
  // reason is shown, so a student can argue with the ranking instead of trusting it.
  function judge(g, e) {
    var warn = [], score = 100, seed = e.side === 3 ? g.slice(-12) : g.slice(0, 12);
    var G = gc(g);
    if (G < 30) { score -= 25; warn.push(["low", "GC " + G.toFixed(0) + "%: very AT-rich guides bind weakly"]); }
    else if (G < 40) { score -= 10; warn.push(["low", "GC " + G.toFixed(0) + "%, a little below the usual 40–60% window"]); }
    else if (G > 80) { score -= 25; warn.push(["low", "GC " + G.toFixed(0) + "%: very GC-rich guides stick where they should not"]); }
    else if (G > 60) { score -= 10; warn.push(["low", "GC " + G.toFixed(0) + "%, a little above the usual 40–60% window"]); }
    if (/TTTT/.test(g)) { score -= 35; warn.push(["bad", "contains TTTT, which ends transcription early from a U6 promoter"]); }
    var run = longestRun(g);
    if (run >= 5) { score -= 20; warn.push(["bad", "a run of " + run + " identical bases, which is hard to synthesise and often works poorly"]); }
    else if (run === 4) { score -= 8; warn.push(["low", "a run of 4 identical bases"]); }
    if (e.side === 3 && g[g.length - 1] === "G") { score += 5; warn.push(["good", "ends in G next to the PAM, which tends to cut better"]); }
    if (e.side === 3 && /^G/.test(g)) { warn.push(["good", "starts with G, so it transcribes cleanly from a U6 promoter"]); }
    else if (e.side === 3) warn.push(["note", "does not start with G: add one to the front when ordering for a U6 promoter"]);
    if (gc(seed) > 80) { score -= 8; warn.push(["low", "the seed, the 12 bases next to the PAM, is very GC-rich"]); }
    return { score: Math.max(0, Math.min(100, score)), warn: warn, gc: G, seed: seed };
  }

  // Off-targets WITHIN the pasted sequence only. A genome-wide search is a different job
  // and needs the genome; the page says so rather than implying this is the whole answer.
  function selfOff(guides) {
    guides.forEach(function (a) {
      a.near = 0;
      guides.forEach(function (b) {
        if (a === b) return;
        var m = 0;
        for (var i = 0; i < a.guide.length && i < b.guide.length; i++) if (a.guide[i] === b.guide[i]) m++;
        if (m >= a.guide.length - 3) a.near++;
      });
    });
  }

  function find(seq, key) {
    var e = ENZ[key], re = pamRe(e.pam), out = [];
    function scan(s, strand) {
      var L = e.len, P = e.pam.length;
      for (var i = 0; i + L + P <= s.length; i++) {
        var guide, pam, cutAt;
        if (e.side === 3) { guide = s.substr(i, L); pam = s.substr(i + L, P); cutAt = i + L + e.cut; }
        else { pam = s.substr(i, P); guide = s.substr(i + P, L); cutAt = i + P + e.cut; }
        if (!re.test(pam)) continue;
        if (/[^ACGT]/.test(guide + pam)) continue;
        var j = judge(guide, e);
        out.push({
          guide: guide, pam: pam, strand: strand, score: j.score, warn: j.warn, gc: j.gc,
          start: strand === "+" ? i + 1 : seq.length - i - L - P + 1,
          cut: strand === "+" ? cutAt : seq.length - cutAt
        });
      }
    }
    scan(seq, "+");
    scan(Seq.revcomp(seq), "−");
    selfOff(out);
    out.sort(function (a, b) { return b.score - a.score || a.start - b.start; });
    return out;
  }

  function run() {
    var r = Seq.parse($("crIn").value)[0];
    if (!r || !r.seq) return K.toast("Paste the DNA of the region you want to cut");
    var seq = Seq.clean(r.seq).toUpperCase();
    if (seq.length < 40) return K.toast("Paste at least 40 bases, so there is room for a guide and its PAM");
    if (seq.length > 20000) return K.toast("Keep it under 20,000 bases: paste the gene or the exon, not the whole genome");
    if (Seq.kind(seq) === "protein") return K.toast("That looks like protein. CRISPR guides are designed against DNA.");
    var key = $("crEnz").value, e = ENZ[key];
    var all = find(seq, key);
    RES = { seq: seq, name: r.name || "target", enz: e, key: key, all: all };
    render();
  }

  function render() {
    if (!RES) return;
    var all = RES.all, e = RES.enz, only = $("crGood").checked ? all.filter(function (g) { return g.score >= 70; }) : all;
    var show = only.slice(0, 40);
    $("crStat").innerHTML = '<div class="kpis">' +
      kpi(RES.seq.length.toLocaleString("en-IN"), "bases searched") +
      kpi(all.length, "guides found") +
      kpi(all.filter(function (g) { return g.score >= 70; }).length, "rated 70 or better") +
      kpi(e.name, "enzyme · PAM " + e.pam) + "</div>" +
      '<p class="note" style="margin-top:10px">' + esc(e.note) + " One guide per " + (all.length ? Math.round(RES.seq.length / all.length) : "—") + " bases on average here.</p>";

    if (!all.length) {
      $("crOut").innerHTML = '<div class="callout">No ' + esc(e.pam) + " site was found in this sequence. " +
        (RES.key === "cas12a" ? "Cas12a needs a TTTV site, which is scarce in GC-rich DNA; try SpCas9." : "Try another enzyme, or a longer stretch of the gene.") + "</div>";
      return;
    }
    $("crOut").innerHTML = '<div class="scroll"><table class="t"><tr><th>Rank</th><th>Guide (5′→3′)</th><th>PAM</th><th>Strand</th><th>Cuts at</th><th>GC</th><th>Score</th></tr>' +
      show.map(function (g, i) {
        var col = g.score >= 80 ? "#15803d" : g.score >= 70 ? "#0369a1" : g.score >= 50 ? "#b45309" : "#be123c";
        return '<tr class="gr" data-i="' + all.indexOf(g) + '"><td>' + (i + 1) + '</td><td class="mono"><b>' + esc(g.guide) + "</b></td><td class=\"mono\" style=\"color:var(--mute)\">" + esc(g.pam) + "</td><td>" + g.strand + '</td><td class="mono">' + g.cut + "</td><td>" + g.gc.toFixed(0) + '%</td><td><span style="display:inline-block;min-width:34px;text-align:center;padding:2px 8px;border-radius:8px;color:#fff;background:' + col + '">' + g.score + "</span></td></tr>";
      }).join("") + "</table></div>" +
      (only.length > 40 ? '<p class="note" style="margin-top:8px">Showing the best 40 of ' + only.length + ".</p>" : "") +
      '<p class="note" style="margin-top:10px">Tap a row to see why it scored what it did.</p>';

    $("crOut").querySelectorAll(".gr").forEach(function (tr) {
      tr.style.cursor = "pointer";
      tr.onclick = function () { detail(all[+tr.dataset.i]); };
    });
    detail(show[0]);
  }
  function kpi(v, l) { return '<div class="kpi"><b>' + esc(String(v)) + "</b><span>" + esc(l) + "</span></div>"; }

  function detail(g) {
    if (!g) return;
    var e = RES.enz;
    var order5 = (e.side === 3 && g.guide[0] !== "G" ? "G" : "") + g.guide;
    $("crDetail").innerHTML =
      '<h3 style="margin-bottom:8px">Guide at base ' + g.cut + ", " + g.strand + " strand</h3>" +
      '<div class="mono" style="background:var(--soft);padding:12px 14px;border-radius:12px;word-break:break-all;font-size:14px;line-height:1.7">' +
        (e.side === 3 ? '<b>' + esc(g.guide) + '</b> <span style="color:var(--rose)">' + esc(g.pam) + "</span>"
                      : '<span style="color:var(--rose)">' + esc(g.pam) + "</span> <b>" + esc(g.guide) + "</b>") + "</div>" +
      '<ul class="chk" style="margin-top:12px">' + g.warn.map(function (w) {
        var ic = w[0] === "bad" ? '<span class="si no" data-ic="warn"></span>' : w[0] === "good" ? '<span class="si ok" data-ic="check"></span>' : w[0] === "low" ? '<span class="si no" data-ic="warn"></span>' : '<span class="si" data-ic="pin"></span>';
        return "<li>" + ic + esc(w[1]) + "</li>";
      }).join("") + "</ul>" +
      (g.near ? '<div class="callout" style="margin-top:10px">' + g.near + " other site(s) in this same sequence differ by three bases or fewer, so this guide may cut them too.</div>" : "") +
      '<div class="card" style="margin-top:14px;padding:14px"><b>To order it</b>' +
        '<p class="note" style="margin-top:6px">For a U6 promoter, the guide should start with G:</p>' +
        '<p class="mono" style="margin-top:6px;word-break:break-all"><b>' + esc(order5) + "</b></p>" +
        '<p class="note" style="margin-top:8px">Do not include the PAM when you order: the enzyme reads that from the target DNA, not from the guide.</p></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn sm" id="crPrimers">Design screening primers</button><button class="btn sm line" id="crCopy">Copy guide</button><button class="btn sm alt" id="crSave">Save</button></div>';
    if (K.fillIcons) K.fillIcons($("crDetail"));
    $("crPrimers").onclick = function () {
      // a window around the cut, so a PCR across it shows whether the edit happened
      var a = Math.max(0, g.cut - 300), b = Math.min(RES.seq.length, g.cut + 300);
      K.handoff("primer", { seq: Seq.fasta(RES.name + "_around_cut", RES.seq.slice(a, b)) });
    };
    $("crCopy").onclick = function () {
      navigator.clipboard && navigator.clipboard.writeText(order5).then(function () { K.toast("Guide copied: " + order5); }, function () { K.toast(order5); });
    };
    $("crSave").onclick = function () { K.saved.add("crispr", "Guide " + order5 + " (" + RES.enz.name + ", cuts at " + g.cut + ")", { guide: order5, pam: g.pam, enzyme: RES.enz.name, cut: g.cut }); };
  }

  K.views.crispr = {
    init: function () {
      $("crEnz").innerHTML = Object.keys(ENZ).map(function (k) { return '<option value="' + k + '">' + ENZ[k].name + " · PAM " + ENZ[k].pam + "</option>"; }).join("");
      $("crGo").onclick = run;
      $("crGood").onchange = render;
      $("crEnz").onchange = function () { if (RES) run(); };
      $("crEx").onclick = function () { $("crIn").value = Seq.GFP; run(); };
      $("crClear").onclick = function () { $("crIn").value = ""; RES = null; ["crStat", "crOut", "crDetail"].forEach(function (i) { $(i).innerHTML = ""; }); };
    },
    show: function () {
      var h = K.takeHandoff("crispr");
      if (h && h.seq) { $("crIn").value = h.seq; run(); }
    }
  };
})();
