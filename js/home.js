(function () {
  "use strict";
  var K = window.Koshika;
  var MODS = [
    ["workbench", "🧪", "c-wb", "Sequence Workbench", "Composition, reverse complement, translation, ORFs, restriction sites and export."],
    ["primer", "🧬", "c-pr", "Primer Studio", "Primer3-method design, universal primers, primer check and Primer-BLAST."],
    ["blast", "🎯", "c-bl", "BLAST", "Find similar DNA or protein sequences in NCBI databases."],
    ["structure", "🧊", "c-st", "3D Structures", "Load any PDB protein and rotate it in 3D."],
    ["gel", "🧫", "c-ge", "Gel Simulator", "Predict band positions for PCR products and digests next to a ladder."],
    ["calc", "🧮", "c-ca", "Lab Calculators", "Molarity, dilution, primers, ligation, annealing, master mix and more."],
    ["plasmid", "🧷", "c-pl", "Plasmid Studio", "Circular plasmid maps, unique cut sites and a cloning plan that is checked for you."],
    ["stats", "📊", "c-sg", "Stats & Graphs", "Mean, SD, SEM, t-test and ANOVA from your readings, with a chart to download."],
    ["search", "🔎", "c-se", "NCBI Search", "Nucleotide, Protein, Gene and PubMed in one search box."],
    ["wiki", "🦠", "c-wk", "Bacillus Wiki", "Live gene pages for Bacillus subtilis 168."],
    ["literature", "📚", "c-li", "Literature", "40M+ papers from Europe PMC with open-access full text."],
    ["account", "👤", "c-ac", "Account & Saved", "Keep your work across phone and PC."]
  ];
  K.views.home = {
    init: function () {
      K.$("modGrid").innerHTML = MODS.map(function (m) {
        return '<a class="mod" href="#/' + m[0] + '"><div class="ic ' + m[2] + '">' + m[1] + "</div><h3>" + m[3] + "</h3><p>" + m[4] + '</p><span class="go">Open →</span></a>';
      }).join("");
      helix();
    }
  };
  function helix() {
    var cv = K.$("heroHelix"); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d"), t = 0, reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var col = { A: "#4ade80", T: "#fb7185", G: "#fbbf24", C: "#60a5fa" }, seq = "ATGCGTACGTTAGCCATGGCATCG";
    function draw() {
      var W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== W * d) { cv.width = W * d; cv.height = H * d; }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      var n = 22, amp = W * 0.28, cx = W / 2;
      for (var i = 0; i < n; i++) {
        var y = (i + 0.5) * H / n, a = i * 0.45 + t, x1 = cx + Math.sin(a) * amp, x2 = cx - Math.sin(a) * amp, z = Math.cos(a);
        ctx.globalAlpha = 0.35 + 0.35 * (z + 1) / 2; ctx.strokeStyle = col[seq[i % seq.length]]; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x1, y, 4 + 2 * (z + 1) / 2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x2, y, 4 + 2 * (1 - z) / 2, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1; if (!reduce) t += 0.015; requestAnimationFrame(draw);
    }
    draw();
  }
})();
