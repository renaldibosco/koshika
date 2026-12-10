(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var GFP = ">GFP Aequorea victoria green fluorescent protein\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACCTACGGCAAGCTGACCCTGAAGTTCATCTGCACCACCGGCAAGCTGCCCGTGCCCTGGCCCACCCTCGTGACCACCCTGACCTACGGCGTGCAGTGCTTCAGCCGCTACCCCGACCACATGAAGCAGCACGACTTCTTCAAGTCCGCCATGCCCGAAGGCTACGTCCAGGAGCGCACCATCTTCTTCAAGGACGACGGCAACTACAAGACCCGCGCCGAGGTGAAGTTCGAGGGCGACACCCTGGTGAACCGCATCGAGCTGAAGGGCATCGACTTCAAGGAGGACGGCAACATCCTGGGGCACAAGCTGGAGTACAACTACAACAGCCACAACGTCTATATCATGGCCGACAAGCAGAAGAACGGCATCAAGGTGAACTTCAAGATCCGCCACAACATCGAGGACGGCAGCGTGCAGCTCGCCGACCACTACCAGCAGAACACCCCCATCGGCGACGGCCCCGTGCTGCTGCCCGACAACCACTACCTGAGCACCCAGTCCGCCCTGAGCAAAGACCCCAACGAGAAGCGCGATCACATGGTCCTGCTGGAGTTCGTGACCGCCGCCGGGATCACTCTCGGCATGGACGAGCTGTACAAGTAA";
  var cur = null;

  function info() {
    var recs = Seq.parse($("wbIn").value);
    $("wbInfo").textContent = recs.length ? recs.length + " sequence" + (recs.length > 1 ? "s" : "") + " · " + K.fmt(recs[0].seq.length, 0) + (Seq.kind(recs[0].seq) === "protein" ? " aa" : " bp") : "";
  }
  function run() {
    var recs = Seq.parse($("wbIn").value);
    if (!recs.length) { $("wbOut").innerHTML = '<div class="card"><div class="empty"><span class="big">🧪</span>Paste a sequence or open a file first.</div></div>'; return; }
    cur = recs[0]; var s = cur.seq, k = Seq.kind(s);
    var html = recs.length > 1 ? '<div class="card"><div class="note">Showing the first of ' + recs.length + " sequences. Pick another:</div><div class=\"chips\" style=\"margin-top:8px\">" + recs.map(function (r, i) { return '<button class="chip" data-i="' + i + '">' + esc(r.name) + "</button>"; }).join("") + "</div></div>" : "";
    html += k === "protein" ? protein(s) : dna(s);
    $("wbOut").innerHTML = html;
    $("wbOut").querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { var r = recs[+b.dataset.i]; $("wbIn").value = Seq.fasta(r.name + (r.desc ? " " + r.desc : ""), r.seq); run(); }; });
    $("wbOut").querySelectorAll("[data-tab]").forEach(function (b) {
      b.onclick = function () {
        $("wbOut").querySelectorAll("[data-tab]").forEach(function (x) { x.classList.toggle("on", x === b); });
        $("wbOut").querySelectorAll("[data-pane]").forEach(function (p) { p.classList.toggle("hidden", p.dataset.pane !== b.dataset.tab); });
      };
    });
    $("wbOut").querySelectorAll("[data-ex]").forEach(function (b) { b.onclick = function () { exportAs(b.dataset.ex); }; });
    $("wbOut").querySelectorAll("[data-orf]").forEach(function (b) {
      b.onclick = function () { var o = Seq.orfs(cur.seq, 30)[+b.dataset.orf]; K.handoff("blast", { seq: ">" + cur.name + "_ORF\n" + o.protein, prog: "blastp" }); };
    });
    if (k !== "protein") drawGC(s);
  }
  function stats(items) { return '<div class="grid g4">' + items.map(function (x) { return '<div class="stat"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>"; }
  function dna(s) {
    var c = Seq.counts(s), L = s.length, rc = Seq.revcomp(s), orfs = Seq.orfs(s, 30), sites = Seq.sites(s);
    var out = '<div class="card"><h3>' + esc(cur.name) + ' <span class="badge">' + (Seq.kind(s) === "rna" ? "RNA" : "DNA") + "</span></h3>" + (cur.desc ? '<p class="note" style="margin-top:-6px">' + esc(cur.desc) + "</p>" : "");
    out += stats([[K.fmt(L, 0) + " bp", "length"], [K.fmt(Seq.gc(s)) + "%", "GC content"], [K.fmt(100 - Seq.gc(s)) + "%", "AT content"], [K.fmt(Seq.dnaMass(s) / 1000, 1) + " kDa", "dsDNA mass"]]);
    out += '<div class="grid g4" style="margin-top:12px">' + ["A", "T", "G", "C"].map(function (b) { return '<div class="stat"><b class="s' + b + '">' + K.fmt(c[b] || 0, 0) + "</b><span>" + b + " (" + K.fmt(100 * (c[b] || 0) / L) + "%)</span></div>"; }).join("") + "</div>";
    out += '<div style="margin-top:16px"><div class="note">GC along the sequence</div><svg id="wbGC" style="width:100%;height:120px;display:block"></svg></div></div>';
    out += '<div class="card"><div class="tabs"><button data-tab="seq" class="on">Sequence</button><button data-tab="rc">Reverse complement</button><button data-tab="tr">Translation</button><button data-tab="orf">ORFs (' + orfs.length + ')</button><button data-tab="re">Restriction sites</button><button data-tab="ex">Export</button></div>';
    out += '<div data-pane="seq"><div class="seqview">' + Seq.colour(s) + "</div></div>";
    out += '<div data-pane="rc" class="hidden"><div class="seqview">' + Seq.colour(rc) + "</div></div>";
    out += '<div data-pane="tr" class="hidden">' + [0, 1, 2].map(function (f) { return '<div class="note" style="margin:6px 0">Frame +' + (f + 1) + '</div><div class="seqview" style="max-height:160px">' + esc(Seq.translate(s, f)) + "</div>"; }).join("") + "</div>";
    out += '<div data-pane="orf" class="hidden">' + (orfs.length ? '<div class="scroll"><table class="t"><tr><th>#</th><th>Strand</th><th>Frame</th><th>Start</th><th>End</th><th>Length</th><th>Protein (start)</th><th></th></tr>' + orfs.slice(0, 40).map(function (o, i) { return "<tr><td>" + (i + 1) + "</td><td>" + o.strand + "</td><td>" + o.frame + '</td><td class="n">' + o.start + '</td><td class="n">' + o.end + '</td><td class="n">' + o.aa + ' aa</td><td class="mono">' + esc(o.protein.slice(0, 24)) + '…</td><td><button class="btn sm alt" data-orf="' + i + '">BLASTp</button></td></tr>'; }).join("") + "</table></div>" : '<div class="empty">No ORFs of 30+ amino acids.</div>') + "</div>";
    out += '<div data-pane="re" class="hidden"><div class="scroll"><table class="t"><tr><th>Enzyme</th><th>Site</th><th>Cuts</th><th>Positions</th></tr>' + sites.map(function (e) { return "<tr><td><b>" + e.name + '</b></td><td class="mono">' + e.site + "</td><td>" + (e.cuts.length ? '<span class="badge' + (e.cuts.length === 1 ? " g" : "") + '">' + e.cuts.length + "</span>" : '<span class="note">none</span>') + '</td><td class="mono">' + e.cuts.slice(0, 12).join(", ") + (e.cuts.length > 12 ? " …" : "") + "</td></tr>"; }).join("") + '</table></div><p class="note">Green = single cutter, useful for cloning.</p></div>';
    out += exportPane() + "</div>";
    return out;
  }
  function protein(p) {
    var c = Seq.counts(p), L = p.length, pos = (c.K || 0) + (c.R || 0), neg = (c.D || 0) + (c.E || 0);
    var out = '<div class="card"><h3>' + esc(cur.name) + ' <span class="badge">Protein</span></h3>' + stats([[K.fmt(L, 0) + " aa", "length"], [K.fmt(Seq.proteinMass(p) / 1000, 1) + " kDa", "mass"], [(pos - neg > 0 ? "+" : "") + (pos - neg), "net charge (pH 7, approx.)"], [K.fmt(100 * ((c.A || 0) + (c.V || 0) + (c.I || 0) + (c.L || 0) + (c.F || 0) + (c.W || 0) + (c.M || 0)) / L) + "%", "hydrophobic residues"]]);
    out += '<div class="scroll" style="margin-top:14px"><table class="t"><tr>' + Object.keys(c).sort().map(function (a) { return "<th>" + a + "</th>"; }).join("") + "</tr><tr>" + Object.keys(c).sort().map(function (a) { return '<td class="n">' + c[a] + "</td>"; }).join("") + "</tr></table></div></div>";
    out += '<div class="card"><div class="tabs"><button data-tab="seq" class="on">Sequence</button><button data-tab="ex">Export</button></div><div data-pane="seq"><div class="seqview">' + esc(p) + "</div></div>" + exportPane() + "</div>";
    return out;
  }
  function exportPane() { return '<div data-pane="ex" class="hidden"><div class="row"><button class="btn line" data-ex="fasta">FASTA</button><button class="btn line" data-ex="gb">GenBank</button><button class="btn line" data-ex="json">JSON</button><button class="btn line" data-ex="csv">CSV</button></div><p class="note">Files download to your device.</p></div>'; }
  function exportAs(t) {
    var s = cur.seq, n = cur.name.replace(/[^\w.-]+/g, "_");
    if (t === "fasta") K.download(n + ".fasta", Seq.fasta(cur.name, s));
    if (t === "gb") K.download(n + ".gb", Seq.genbank(cur.name, s, cur.desc));
    if (t === "json") K.download(n + ".json", JSON.stringify({ name: cur.name, description: cur.desc, type: Seq.kind(s), length: s.length, gc: +Seq.gc(s).toFixed(2), sequence: s }, null, 2), "application/json");
    if (t === "csv") { var c = Seq.counts(s); K.download(n + ".csv", "residue,count,percent\n" + Object.keys(c).sort().map(function (k) { return k + "," + c[k] + "," + (100 * c[k] / s.length).toFixed(2); }).join("\n"), "text/csv"); }
  }
  function drawGC(s) {
    var sv = $("wbGC"); if (!sv) return;
    var draw = function () {
      var W = sv.clientWidth, H = sv.clientHeight, d = Seq.gcWindow(s); if (!d.length || !W) return;
      var pts = d.map(function (p) { return (p.pos / s.length * W).toFixed(1) + "," + (H - 14 - (p.gc / 100) * (H - 24)).toFixed(1); }).join(" ");
      var y50 = H - 14 - 0.5 * (H - 24);
      sv.innerHTML = '<rect x="0" y="' + (H - 14 - 0.6 * (H - 24)) + '" width="' + W + '" height="' + (0.2 * (H - 24)) + '" fill="rgba(22,163,74,.08)"/><line x1="0" x2="' + W + '" y1="' + y50 + '" y2="' + y50 + '" stroke="#cbd5e1" stroke-dasharray="4 4"/><polyline points="' + pts + '" fill="none" stroke="#0d9488" stroke-width="2"/><text x="4" y="' + (y50 - 4) + '" font-size="11" fill="#64748b">50%</text><text x="4" y="' + (H - 2) + '" font-size="11" fill="#64748b">1</text><text x="' + (W - 4) + '" y="' + (H - 2) + '" font-size="11" fill="#64748b" text-anchor="end">' + s.length + " bp</text>";
    };
    draw(); new ResizeObserver(draw).observe(sv);
  }
  K.GFP = GFP;   // shared so other benches use exactly the same example sequence
  K.views.workbench = {
    init: function () {
      $("wbIn").addEventListener("input", info);
      $("wbExample").onclick = function () { $("wbIn").value = GFP; info(); run(); };
      $("wbClear").onclick = function () { $("wbIn").value = ""; info(); $("wbOut").innerHTML = ""; };
      $("wbRun").onclick = run;
      $("wbFile").onchange = function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { $("wbIn").value = t; info(); run(); }); e.target.value = ""; };
      $("wbToPrimer").onclick = function () { var r = Seq.parse($("wbIn").value)[0]; if (!r) return K.toast("Add a sequence first"); K.handoff("primer", { seq: Seq.fasta(r.name, r.seq) }); };
      $("wbToBlast").onclick = function () { var r = Seq.parse($("wbIn").value)[0]; if (!r) return K.toast("Add a sequence first"); K.handoff("blast", { seq: Seq.fasta(r.name, r.seq), prog: Seq.kind(r.seq) === "protein" ? "blastp" : "blastn" }); };
      $("wbToGel").onclick = function () { var r = Seq.parse($("wbIn").value)[0]; if (!r || Seq.kind(r.seq) === "protein") return K.toast("Add a DNA sequence first"); K.handoff("gel", { seq: Seq.fasta(r.name, r.seq) }); };
      $("wbSave").onclick = function () { var r = Seq.parse($("wbIn").value)[0]; if (!r) return K.toast("Add a sequence first"); K.saved.add("sequence", r.name + " (" + r.seq.length + ")", { fasta: Seq.fasta(r.name, r.seq) }); };
    },
    show: function () { var h = K.takeHandoff("workbench"); if (h && h.seq) { $("wbIn").value = h.seq; info(); run(); } }
  };
})();
