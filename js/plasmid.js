// Koshika Plasmid Studio: draws a circular (or linear) map of a plasmid and checks a cloning plan.
// Map: backbone ring with coordinate ticks, restriction sites (unique sites highlighted) and ORFs as arrows.
// Cloning check: does each enzyme cut the vector once and the insert nowhere inside, and how big is the final construct.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  var vec = null;   // { name, seq, circular }
  var ins = null;   // { name, seq }
  var rot = 0;      // map rotation, radians
  var minAa = 60;

  function parse1(text, what) {
    var r = Seq.parse(text)[0];
    if (!r || !r.seq) { K.toast("Paste a " + what + " sequence first"); return null; }
    if (Seq.kind(r.seq) === "protein") { K.toast("That looks like protein, not DNA"); return null; }
    return { name: (r.name || what).slice(0, 24), seq: r.seq, desc: r.desc || "" };
  }

  // ---------- a demo plasmid, built here so nothing is copied from a supplier map ----------
  function demo() {
    function rnd(n, gc) {
      var s = "", p = gc == null ? 0.5 : gc;
      for (var i = 0; i < n; i++) s += Math.random() < p ? (Math.random() < 0.5 ? "G" : "C") : (Math.random() < 0.5 ? "A" : "T");
      return s;
    }
    function orf(aa) { // ATG ... stop, no internal stop
      var s = "ATG", cod = ["GCT", "CGT", "AAC", "GAT", "TGC", "GAA", "CAA", "GGT", "CAT", "ATT", "CTG", "AAA", "ATG", "TTT", "CCG", "TCT", "ACT", "TGG", "TAT", "GTT"];
      for (var i = 0; i < aa; i++) s += cod[Math.floor(Math.random() * cod.length)];
      return s + "TAA";
    }
    // backbone: ori region, a marker gene, a multiple cloning site with unique sites, filler
    var mcs = "GAATTC" + rnd(8) + "TCTAGA" + rnd(8) + "GTCGAC" + rnd(8) + "CTGCAG" + rnd(8) + "AAGCTT";
    var seq = rnd(240, 0.45) + orf(260) + rnd(180) + "CATATG" + orf(150) + rnd(120, 0.6) + mcs + rnd(400, 0.45) + "GGATCC" + rnd(300);
    return { name: "pKoshika-demo", seq: Seq.clean(seq), desc: "teaching plasmid generated in your browser" };
  }

  // ---------- analysis ----------
  function siteList(seq) {
    return Seq.sites(seq).filter(function (s) { return s.cuts.length; }).sort(function (a, b) { return a.cuts.length - b.cuts.length || a.name.localeCompare(b.name); });
  }
  function uniqueNames(seq) {
    return siteList(seq).filter(function (s) { return s.cuts.length === 1; }).map(function (s) { return s.name; });
  }
  function features(v) {
    var f = Seq.orfs(v.seq, minAa).slice(0, 10).map(function (o) {
      return { kind: "orf", start: o.start, end: o.end, strand: o.strand, label: o.aa + " aa ORF", aa: o.aa };
    });
    return f;
  }

  // ---------- drawing ----------
  function col(i) { var c = ["#6366f1", "#14b8a6", "#f59e0b", "#ef4444", "#8b5cf6", "#0ea5e9", "#22c55e", "#ec4899", "#f97316", "#64748b"]; return c[i % c.length]; }

  function draw() {
    var cv = $("plCanvas"); if (!cv) return;
    var ctx = cv.getContext("2d");
    var W = Math.max(380, Math.min(760, cv.parentNode.clientWidth - 12)), H = W, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    var dark = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    var paper = $("plPrint") && $("plPrint").checked;
    var bg = paper ? "#ffffff" : "#0b1020", ink = paper ? "#0f172a" : "#e2e8f5", mute = paper ? "#64748b" : "#94a3b8";
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!vec) { ctx.fillStyle = mute; ctx.font = "500 14px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Paste a plasmid sequence, or press Example.", W / 2, H / 2); return; }

    var L = vec.seq.length, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.26;
    var ang = function (bp) { return rot - Math.PI / 2 + 2 * Math.PI * (bp / L); };

    if (vec.circular) {
      ctx.strokeStyle = paper ? "#cbd5e1" : "#243049"; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = paper ? "#cbd5e1" : "#243049"; ctx.lineWidth = 10; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(cx, cy, R, ang(0) + 0.12, ang(L) - 0.12); ctx.stroke(); ctx.lineCap = "butt";
    }

    // coordinate ticks
    var step = L > 12000 ? 2000 : L > 6000 ? 1000 : L > 2500 ? 500 : 200;
    ctx.font = "500 10px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var t = 0; t < L; t += step) {
      if (t && (L - t) < step * 0.5) break;   // a last tick too close to 0 would print over it
      var a = ang(t);
      ctx.strokeStyle = mute; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7)); ctx.lineTo(cx + Math.cos(a) * (R - 13), cy + Math.sin(a) * (R - 13)); ctx.stroke();
      ctx.fillStyle = mute;
      ctx.fillText(t >= 1000 ? (t / 1000) + "k" : String(t), cx + Math.cos(a) * (R - 24), cy + Math.sin(a) * (R - 24));
    }

    // ORF arcs inside the ring
    var feats = features(vec);
    feats.forEach(function (f, i) {
      var r = R - 34 - (i % 3) * 13, a1 = ang(Math.min(f.start, f.end)), a2 = ang(Math.max(f.start, f.end));
      ctx.strokeStyle = col(i); ctx.lineWidth = 9; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, r, a1, a2); ctx.stroke();
      // arrowhead at the 3' end
      var ae = f.strand === "+" ? a2 : a1, dir = f.strand === "+" ? 1 : -1;
      var hx = cx + Math.cos(ae) * r, hy = cy + Math.sin(ae) * r, tx = -Math.sin(ae) * dir, ty = Math.cos(ae) * dir;
      ctx.beginPath(); ctx.moveTo(hx + tx * 10, hy + ty * 10);
      ctx.lineTo(hx + Math.cos(ae) * 6 - tx * 2, hy + Math.sin(ae) * 6 - ty * 2);
      ctx.lineTo(hx - Math.cos(ae) * 6 - tx * 2, hy - Math.sin(ae) * 6 - ty * 2);
      ctx.closePath(); ctx.fillStyle = col(i); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // restriction sites outside the ring: single-cutters get a label on a leader line, multi-cutters a short mark
    var sites = siteList(vec.seq), labels = [];
    sites.forEach(function (s) {
      s.cuts.forEach(function (c) {
        var a = ang(c), uniq = s.cuts.length === 1;
        ctx.strokeStyle = uniq ? (paper ? "#0f172a" : "#f8fafc") : mute; ctx.lineWidth = uniq ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6)); ctx.lineTo(cx + Math.cos(a) * (R + (uniq ? 15 : 10)), cy + Math.sin(a) * (R + (uniq ? 15 : 10))); ctx.stroke();
        if (uniq) labels.push({ a: a, text: s.name + " " + c, side: Math.cos(a) >= 0 ? 1 : -1 });
      });
    });
    // stack the labels down each side so none sits on top of another
    ctx.font = "600 11px Inter, system-ui, sans-serif";
    [1, -1].forEach(function (side) {
      var col = labels.filter(function (l) { return l.side === side; });
      col.forEach(function (l) { l.y = cy + Math.sin(l.a) * (R + 15); });
      col.sort(function (p, q) { return p.y - q.y; });
      var gap = 15, top = 16, bot = H - 16;
      for (var i = 1; i < col.length; i++) if (col[i].y - col[i - 1].y < gap) col[i].y = col[i - 1].y + gap;
      for (var j = col.length - 1; j >= 0; j--) {
        if (col[j].y > bot) col[j].y = bot - (col.length - 1 - j) * gap;
        if (j && col[j].y - col[j - 1].y < gap) col[j - 1].y = col[j].y - gap;
      }
      if (col.length && col[0].y < top) { col[0].y = top; for (var m = 1; m < col.length; m++) if (col[m].y - col[m - 1].y < gap) col[m].y = col[m - 1].y + gap; }
      col.forEach(function (l) {
        l.x = cx + side * (R + 30);
        var tx = cx + Math.cos(l.a) * (R + 16), ty = cy + Math.sin(l.a) * (R + 16);
        ctx.strokeStyle = paper ? "#cbd5e1" : "#33415590"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(l.x - side * 4, l.y); ctx.stroke();
        ctx.fillStyle = ink; ctx.textAlign = side > 0 ? "left" : "right";
        ctx.fillText(l.text, l.x, l.y);
      });
    });

    // centre label
    ctx.textAlign = "center"; ctx.fillStyle = ink; ctx.font = "700 16px Inter, system-ui, sans-serif";
    ctx.fillText(vec.name.slice(0, 18), cx, cy - 8);
    ctx.font = "500 12px Inter, system-ui, sans-serif"; ctx.fillStyle = mute;
    ctx.fillText(L.toLocaleString("en-IN") + " bp · " + (vec.circular ? "circular" : "linear"), cx, cy + 12);
    ctx.fillText(Seq.gc(vec.seq).toFixed(1) + "% GC", cx, cy + 30);
    ctx.font = "500 10px Inter, system-ui, sans-serif"; ctx.textAlign = "right";
    ctx.fillText("Koshika", W - 10, H - 10);
    void dark;
    report(sites, feats);
  }

  function report(sites, feats) {
    var L = vec.seq.length;
    var uni = sites.filter(function (s) { return s.cuts.length === 1; });
    var multi = sites.filter(function (s) { return s.cuts.length > 1; });
    var none = Seq.sites(vec.seq).filter(function (s) { return !s.cuts.length; });
    var h = '<div class="scroll"><table class="t"><tr><th>Enzyme</th><th>Site</th><th>Cuts</th><th>Position(s)</th></tr>' +
      sites.map(function (s) {
        return "<tr><td><b>" + esc(s.name) + "</b></td><td class=\"mono\">" + esc(s.site) + "</td><td>" + s.cuts.length + '</td><td class="mono">' + s.cuts.slice(0, 8).join(", ") + (s.cuts.length > 8 ? " …" : "") + "</td></tr>";
      }).join("") + "</table></div>";
    $("plSites").innerHTML = (sites.length ? h : '<p class="note">None of the 20 enzymes in this list cut this sequence.</p>') +
      '<p class="note" style="margin-top:10px"><b>' + uni.length + " single-cutters</b>" + (uni.length ? " (good for cloning): " + uni.map(function (s) { return esc(s.name); }).join(", ") : "") +
      " · " + multi.length + " cut more than once · " + none.length + " do not cut.</p>";

    $("plFeat").innerHTML = (feats.length ? '<div class="scroll"><table class="t"><tr><th>Feature</th><th>Strand</th><th>From</th><th>To</th><th>Length</th></tr>' +
      feats.map(function (f, i) {
        return '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + col(i) + ';margin-right:6px"></span>' + esc(f.label) + "</td><td>" + esc(f.strand) + '</td><td class="mono">' + f.start + '</td><td class="mono">' + f.end + "</td><td>" + f.aa + " aa</td></tr>";
      }).join("") + "</table></div>" : '<p class="note">No open reading frame of at least ' + minAa + " amino acids was found. Lower the ORF size to see shorter ones.</p>") +
      '<p class="note" style="margin-top:10px">Arrows on the map point in the direction the gene is read. Positions are on the strand you pasted, counting from base 1.</p>';

    $("plStat").innerHTML = '<div class="kpis">' +
      kpi(L.toLocaleString("en-IN") + " bp", "length") +
      kpi(Seq.gc(vec.seq).toFixed(1) + "%", "GC content") +
      kpi(uni.length, "single-cut enzymes") +
      kpi(feats.length, "ORFs ≥ " + minAa + " aa") + "</div>";
  }
  function kpi(v, l) { return '<div class="kpi"><b>' + esc(String(v)) + "</b><span>" + esc(l) + "</span></div>"; }

  // ---------- cloning check ----------
  function cutsIn(seq, name) { var s = Seq.sites(seq).filter(function (x) { return x.name === name; })[0]; return s ? s.cuts : []; }

  function plan() {
    if (!vec) return K.toast("Load a vector first");
    if (!ins) return K.toast("Paste the insert sequence first");
    var e1 = $("plE1").value, e2 = $("plE2").value;
    if (e1 === e2) return K.toast("Choose two different enzymes");
    var out = [], ok = true;
    var vc1 = cutsIn(vec.seq, e1), vc2 = cutsIn(vec.seq, e2);
    var ic1 = cutsIn(ins.seq, e1), ic2 = cutsIn(ins.seq, e2);

    function line(good, text) { out.push('<li class="' + (good ? "yes" : "no") + '">' + (good ? '<span class="si ok" data-ic="check"></span>' : '<span class="si no" data-ic="warn"></span>') + text + "</li>"); if (!good) ok = false; }

    line(vc1.length === 1, "Vector: " + e1 + " cuts " + vc1.length + " time" + (vc1.length === 1 ? " (at " + vc1[0] + ")" : "s") + (vc1.length === 1 ? "" : " — you need exactly one cut, or the vector falls apart"));
    line(vc2.length === 1, "Vector: " + e2 + " cuts " + vc2.length + " time" + (vc2.length === 1 ? " (at " + vc2[0] + ")" : "s") + (vc2.length === 1 ? "" : " — you need exactly one cut"));
    line(ic1.length >= 1, "Insert: " + e1 + " cuts " + ic1.length + " time" + (ic1.length === 1 ? "" : "s") + (ic1.length ? "" : " — add this site to your forward primer's 5′ tail"));
    line(ic2.length >= 1, "Insert: " + e2 + " cuts " + ic2.length + " time" + (ic2.length === 1 ? "" : "s") + (ic2.length ? "" : " — add this site to your reverse primer's 5′ tail"));
    if (ic1.length > 1) line(false, "Insert: " + e1 + " also cuts inside the insert, which would chop your gene. Pick another enzyme.");
    if (ic2.length > 1) line(false, "Insert: " + e2 + " also cuts inside the insert, which would chop your gene. Pick another enzyme.");

    var html = "";
    if (vc1.length === 1 && vc2.length === 1) {
      var a = Math.min(vc1[0], vc2[0]), b = Math.max(vc1[0], vc2[0]);
      var dropped = b - a, backbone = vec.seq.length - dropped;
      var insertKept = (ic1.length && ic2.length) ? Math.abs(Math.max(ic1[0], ic2[0]) - Math.min(ic1[0], ic2[0])) : ins.seq.length;
      var final = backbone + insertKept;
      line(dropped < vec.seq.length * 0.5, "Double digest removes " + dropped.toLocaleString("en-IN") + " bp from the vector, leaving a " + backbone.toLocaleString("en-IN") + " bp backbone" + (dropped < vec.seq.length * 0.5 ? "" : " — that is over half the plasmid, so check your site choice"));
      line(insertKept >= 50, "Insert piece between the two sites: " + insertKept.toLocaleString("en-IN") + " bp");
      html = '<div class="callout" style="margin-top:12px"><b>Expected construct:</b> ' + final.toLocaleString("en-IN") + " bp (" +
        backbone.toLocaleString("en-IN") + " bp backbone + " + insertKept.toLocaleString("en-IN") + " bp insert).<br>" +
        "<b>On a gel after the double digest</b> you should see the backbone at ~" + backbone.toLocaleString("en-IN") + " bp" +
        (dropped > 20 ? " and the dropped piece at ~" + dropped.toLocaleString("en-IN") + " bp" : "") +
        ", and the cut insert at ~" + insertKept.toLocaleString("en-IN") + " bp.</div>";
      lastPlan = { backbone: backbone, dropped: dropped, insert: insertKept, final: final, e1: e1, e2: e2 };
    } else lastPlan = null;

    if (K.fillIcons) setTimeout(function () { K.fillIcons($("plPlan")); }, 0);
    $("plPlan").innerHTML = '<ul class="chk">' + out.join("") + "</ul>" + html +
      '<p class="note" style="margin-top:10px">' + (ok ? "This plan looks workable." : "Fix the ⚠️ points before ordering primers or enzymes.") +
      " Also check the buffer and temperature of both enzymes before a double digest; some pairs need separate digests.</p>" +
      (lastPlan ? '<div class="row" style="margin-top:12px"><button class="btn sm alt" id="plToGel">Run this digest on a gel</button><button class="btn sm line" id="plSave">Save plan</button></div>' : "");

    if (lastPlan) {
      $("plToGel").onclick = function () {
        var lanes = [
          { label: "Vector cut", bands: [lastPlan.backbone].concat(lastPlan.dropped > 20 ? [lastPlan.dropped] : []), note: "double digest " + lastPlan.e1 + "+" + lastPlan.e2 },
          { label: "Insert cut", bands: [lastPlan.insert], note: "cut insert" },
          { label: "Construct uncut", bands: [lastPlan.final], note: "expected ligation product" }
        ];
        K.handoff("gel", { lanes: lanes });
      };
      $("plSave").onclick = function () { K.saved.add("plasmid", "Cloning plan: " + vec.name + " + " + ins.name + " (" + lastPlan.e1 + "/" + lastPlan.e2 + ")", { plan: lastPlan, vector: vec.name, insert: ins.name }); };
    }
  }
  var lastPlan = null;

  function fillEnz() {
    var opts = Seq.ENZ.map(function (e) { return '<option value="' + e[0] + '">' + e[0] + " (" + e[1] + ")</option>"; }).join("");
    $("plE1").innerHTML = opts; $("plE2").innerHTML = opts;
    $("plE1").value = "EcoRI"; $("plE2").value = "HindIII";
  }
  function suggest() {
    if (!vec) return K.toast("Load a vector first");
    var u = uniqueNames(vec.seq);
    if (!ins) { K.toast(u.length ? "Single-cutters: " + u.slice(0, 8).join(", ") : "No single-cutters found"); return; }
    var ready = u.filter(function (n) { return cutsIn(ins.seq, n).length === 1; });   // site already in the insert
    var tails = u.filter(function (n) { return cutsIn(ins.seq, n).length === 0; });    // safe, but needs a primer tail
    var good = ready.concat(tails);
    if (good.length < 2) return K.toast("Could not find two safe enzymes in this vector. Try a vector with more single-cut sites.");
    $("plE1").value = good[0]; $("plE2").value = good[1];
    var n = (ready.indexOf(good[0]) >= 0 ? 1 : 0) + (ready.indexOf(good[1]) >= 0 ? 1 : 0);
    K.toast("Chose " + good[0] + " and " + good[1] + ": single cut in the vector" + (n === 2 ? ", and both sites are already in your insert" : n === 1 ? "; one site must be added to a primer tail" : "; add both sites to your primer 5′ tails"));
    plan();
  }

  function loadVec(v) { vec = v; $("plCirc").checked = true; vec.circular = true; draw(); }

  K.views.plasmid = {
    init: function () {
      fillEnz();
      $("plLoad").onclick = function () { var v = parse1($("plSeq").value, "plasmid"); if (v) { v.circular = $("plCirc").checked; vec = v; draw(); } };
      $("plEx").onclick = function () { var d = demo(); $("plSeq").value = Seq.fasta(d.name, d.seq); loadVec(d); K.toast("Demo plasmid made in your browser: " + d.seq.length + " bp"); };
      $("plCirc").onchange = function () { if (vec) { vec.circular = $("plCirc").checked; draw(); } };
      $("plPrint").onchange = draw;
      $("plRot").oninput = function () { rot = (+$("plRot").value) * Math.PI / 180; draw(); };
      $("plOrf").onchange = function () { minAa = +$("plOrf").value; draw(); };
      $("plInsLoad").onclick = function () { var i = parse1($("plIns").value, "insert"); if (i) { ins = i; K.toast("Insert loaded: " + i.seq.length + " bp"); plan(); } };
      $("plPlanBtn").onclick = plan;
      $("plSuggest").onclick = suggest;
      $("plPng").onclick = function () {
        if (!vec) return K.toast("Load a plasmid first");
        $("plCanvas").toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "koshika-plasmid-map.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); });
      };
      $("plGb").onclick = function () { if (!vec) return K.toast("Load a plasmid first"); K.download(vec.name + ".gb", Seq.genbank(vec.name, vec.seq, vec.desc)); };
      $("plToWb").onclick = function () { if (!vec) return K.toast("Load a plasmid first"); K.handoff("workbench", { seq: Seq.fasta(vec.name, vec.seq) }); };
      window.addEventListener("resize", function () { if ($("plCanvas") && $("plCanvas").offsetParent) draw(); });
      draw();
    },
    show: function () {
      var h = K.takeHandoff("plasmid");
      if (h && h.seq) { $("plSeq").value = h.seq; var v = parse1(h.seq, "plasmid"); if (v) { v.circular = $("plCirc").checked; vec = v; } }
      draw();
    }
  };
})();
