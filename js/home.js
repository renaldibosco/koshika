(function () {
  "use strict";
  var K = window.Koshika;
  var MODS = [
    ["workbench", "workbench", "c-wb", "Sequence Workbench", "Composition, reverse complement, translation, ORFs, restriction sites and export."],
    ["primer", "primer", "c-pr", "Primer Studio", "Primer3-method design, universal primers, primer check and Primer-BLAST."],
    ["blast", "blast", "c-bl", "BLAST", "Find similar DNA or protein sequences in NCBI databases."],
    ["structure", "structure", "c-st", "3D Structures", "Load any PDB protein and rotate it in 3D."],
    ["gel", "gel", "c-ge", "Gel Simulator", "Predict band positions for PCR products and digests next to a ladder."],
    ["calc", "calc", "c-ca", "Lab Calculators", "Molarity, dilution, primers, ligation, annealing, master mix and more."],
    ["plasmid", "plasmid", "c-pl", "Plasmid Studio", "Circular plasmid maps, unique cut sites and a cloning plan that is checked for you."],
    ["stats", "stats", "c-sg", "Stats & Graphs", "Mean, SD, SEM, t-test and ANOVA from your readings, with a chart to download."],
    ["align", "align", "c-al", "Alignment & Tree", "Line sequences up, find what they share, and draw the tree their differences imply."],
    ["protein", "protein", "c-pt", "Protein Properties", "Weight, pI, charge, extinction coefficient and hydropathy for any protein."],
    ["assay", "assay", "c-as", "Assay Analysis", "qPCR fold change, amplification efficiency, and growth rate from OD readings."],
    ["buffer", "buffer", "c-bf", "Buffers & Media", "What to weigh out for any buffer or medium, scaled to your volume, with recipes."],
    ["crispr", "crispr", "c-cr", "CRISPR Designer", "Guide RNAs for Cas9 or Cas12a, ranked, with the sequence to order."],
    ["sanger", "sanger", "c-sq", "Sanger Viewer", "Open the .ab1 from your sequencing service: peaks, quality, trimming, clean sequence."],
    ["gene", "gene", "c-gn", "Gene Explorer", "Find a gene in human, mouse, yeast or Arabidopsis: location, transcripts, pathways."],
    ["search", "search", "c-se", "NCBI Search", "Nucleotide, Protein, Gene and PubMed in one search box."],
    ["wiki", "wiki", "c-wk", "Bacillus Wiki", "Live gene pages for Bacillus subtilis 168."],
    ["literature", "literature", "c-li", "Literature", "40M+ papers from Europe PMC with open-access full text."],
    ["account", "account", "c-ac", "Account & Saved", "Keep your work across phone and PC."]
  ];
  K.views.home = {
    init: function () {
      if (K.fillIcons) setTimeout(function(){ K.fillIcons(K.$("modGrid")); }, 0);
      K.$("modGrid").innerHTML = MODS.map(function (m) {
        return '<a class="mod" href="#/' + m[0] + '"><div class="ic ' + m[2] + '" data-ic="' + m[1] + '"></div><h3>' + m[3] + "</h3><p>" + m[4] + '</p><span class="go">Open</span></a>';
      }).join("");
      helix();
    }
  };
  // A real 3D double helix: points are placed in space, turned by a rotation matrix and
  // projected with perspective, then drawn back to front so the far strand sits behind the near one.
  function helix() {
    var cv = K.$("heroHelix"); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var BASE = { A: "#4ade80", T: "#fb7185", G: "#fbbf24", C: "#60a5fa" };
    var PAIR = { A: "T", T: "A", G: "C", C: "G" };
    var seq = "ATGCGTACGTTAGCCATGGCATCGTTACGGATCCAGTA";
    var N = 22, RISE = 3.4, TWIST = 36 * Math.PI / 180, RAD = 10;  // B-DNA: 3.4 Å rise, 36° twist per base
    var t = 0, tilt = -0.32, running = true, raf = 0;

    function project(p, W, H, span) {
      // turn about the vertical axis, then tip towards the viewer
      var ca = Math.cos(t), sa = Math.sin(t);
      var x = p.x * ca - p.z * sa, z = p.x * sa + p.z * ca, y = p.y;
      var cy2 = Math.cos(tilt), sy2 = Math.sin(tilt);
      var y2 = y * cy2 - z * sy2, z2 = y * sy2 + z * cy2;
      var f = 220, sc = f / (f + z2 + 90) * span;
      return { x: W / 2 + x * sc, y: H / 2 + y2 * sc, z: z2, s: sc };
    }

    function draw() {
      var W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!W || !H) { raf = requestAnimationFrame(draw); return; }
      if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      var span = Math.min(H / (N * RISE * 1.18), W / 26), items = [], i;   // fill the space without clipping

      for (i = 0; i < N; i++) {
        var ang = i * TWIST, y = (i - N / 2) * RISE;
        var b = seq[i % seq.length], p1 = { x: Math.cos(ang) * RAD, y: y, z: Math.sin(ang) * RAD };
        // the second strand sits 140° round, which is what makes the minor and major grooves
        var ang2 = ang + 2.44, p2 = { x: Math.cos(ang2) * RAD, y: y, z: Math.sin(ang2) * RAD };
        var a = project(p1, W, H, span), c = project(p2, W, H, span);
        items.push({ z: (a.z + c.z) / 2, kind: "rung", a: a, c: c, col: BASE[b] || "#94a3b8", col2: BASE[PAIR[b]] || "#94a3b8" });
        items.push({ z: a.z, kind: "node", p: a, col: "#e0e7ff" });
        items.push({ z: c.z, kind: "node", p: c, col: "#c7d2fe" });
        if (i) {
          var pa = project({ x: Math.cos((i - 1) * TWIST) * RAD, y: (i - 1 - N / 2) * RISE, z: Math.sin((i - 1) * TWIST) * RAD }, W, H, span);
          var pc = project({ x: Math.cos((i - 1) * TWIST + 2.44) * RAD, y: (i - 1 - N / 2) * RISE, z: Math.sin((i - 1) * TWIST + 2.44) * RAD }, W, H, span);
          items.push({ z: (a.z + pa.z) / 2, kind: "bond", p: pa, q: a });
          items.push({ z: (c.z + pc.z) / 2, kind: "bond", p: pc, q: c });
        }
      }
      items.sort(function (m, n) { return n.z - m.z; });   // far things first

      items.forEach(function (it) {
        var fog = Math.max(0.32, Math.min(1, 1 - (it.z + 100) / 220));   // things further away fade
        ctx.globalAlpha = fog;
        if (it.kind === "rung") {
          var g = ctx.createLinearGradient(it.a.x, it.a.y, it.c.x, it.c.y);
          g.addColorStop(0, it.col); g.addColorStop(1, it.col2);
          ctx.strokeStyle = g; ctx.lineWidth = Math.max(2.5, 5 * it.a.s / span); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(it.a.x, it.a.y); ctx.lineTo(it.c.x, it.c.y); ctx.stroke();
        } else if (it.kind === "bond") {
          ctx.strokeStyle = "rgba(226,232,255,.75)"; ctx.lineWidth = Math.max(3, 7 * it.p.s / span); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(it.p.x, it.p.y); ctx.lineTo(it.q.x, it.q.y); ctx.stroke();
        } else {
          var r = Math.max(3, 5.6 * it.p.s / span);
          var rg = ctx.createRadialGradient(it.p.x - r * 0.3, it.p.y - r * 0.3, r * 0.2, it.p.x, it.p.y, r);
          rg.addColorStop(0, "#ffffff"); rg.addColorStop(1, it.col);
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(it.p.x, it.p.y, r, 0, 7); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      if (!reduce && running) t += 0.009;
      raf = requestAnimationFrame(draw);
    }

    // stop the animation when it is off screen or the tab is hidden, to save battery and data
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { running = es[0].isIntersecting; }).observe(cv);
    }
    document.addEventListener("visibilitychange", function () { running = !document.hidden; });
    void raf; draw();
  }
})();
