(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var URL_ = "https://blast.ncbi.nlm.nih.gov/Blast.cgi";
  var DBS = {
    blastn: [["core_nt", "Core nucleotide (core_nt)"], ["16S", "16S rRNA (bacteria & archaea type strains)"], ["refseq_rna", "RefSeq RNA"], ["refseq_genomes", "RefSeq genomes"]],
    blastp: [["nr", "Non-redundant proteins (nr)"], ["refseq_protein", "RefSeq proteins"], ["swissprot", "UniProtKB/Swiss-Prot"], ["pdb", "PDB proteins"]],
    blastx: [["nr", "Non-redundant proteins (nr)"], ["swissprot", "UniProtKB/Swiss-Prot"], ["refseq_protein", "RefSeq proteins"]],
    tblastn: [["core_nt", "Core nucleotide (core_nt)"], ["refseq_rna", "RefSeq RNA"]]
  };
  var EX16S = ">16S_fragment\nAGAGTTTGATCCTGGCTCAGGACGAACGCTGGCGGCGTGCCTAATACATGCAAGTCGAGCGGACAGATGGGAGCTTGCTCCCTGATGTTAGCGGCGGACGGGTGAGTAACACGTGGGTAACCTGCCTGTAAGACTGGGATAACTCCGGGAAACCGGGGCTAATACCGGATGGTTGTTTGAACCGCATGGTTCAAACATAAAAGGTGGCTTCGGCTACCACTTACAGATGGACCCGCGGCGCATTAGCTAGTTGGTGAGGTAACGGCTCACCAAGGC";
  var timer = null;
  // Recent results are cached on this device (NCBI keeps a request for ~24 h), so repeating a search is instant.
  function key(p) { var h = 0, t = [p.PROGRAM, p.DATABASE, p.ENTREZ_QUERY || "", p.QUERY.replace(/^>.*\n/, "").replace(/\s/g, "").toUpperCase()].join("|"); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return "b" + (h >>> 0).toString(36); }
  function cacheGet(k) { var c = K.store.get("blastCache", []), x = c.filter(function (e) { return e.k === k; })[0]; return x && Date.now() - x.t < 864e5 ? x : null; }
  function cachePut(k, rid, j) {
    var c = K.store.get("blastCache", []).filter(function (e) { return e.k !== k; });
    c.unshift({ k: k, rid: rid, t: Date.now(), j: j });
    for (var n = Math.min(c.length, 6); n > 0; n--) { try { localStorage.setItem("koshika.blastCache", JSON.stringify(c.slice(0, n))); return; } catch (e) {} }
  }
  function notify(msg) {
    document.title = "✅ " + msg + " · Koshika";
    if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) {}
    if (document.hidden && window.Notification && Notification.permission === "granted") try { new Notification("Koshika", { body: msg, icon: "assets/icon.svg" }); } catch (e) {}
    K.toast(msg);
  }
  var curKey = null;

  function fillDb() { var p = $("blProg").value; $("blDb").innerHTML = DBS[p].map(function (d) { return '<option value="' + d[0] + '">' + d[1] + "</option>"; }).join(""); }
  function status(msg, busy) { $("blStatus").innerHTML = (busy ? '<span class="spin"></span> ' : "") + esc(msg); }
  function form(o) { return Object.keys(o).map(function (k) { return k + "=" + encodeURIComponent(o[k]); }).join("&"); }

  function run() {
    var recs = Seq.parse($("blIn").value); if (!recs.length) return K.toast("Paste a query sequence first");
    var q = Seq.fasta(recs[0].name, recs[0].seq), prog = $("blProg").value, org = $("blOrg").value.trim();
    // "16S" is our own label, not a database NCBI has. NCBI's rRNA_typestrains database is
    // not on the fast path through this API — it estimates seven hours where core_nt
    // estimates thirty seconds — so the same records are reached by filtering core_nt down
    // to rRNA sequences from type material instead.
    var db = $("blDb").value, entrez = "";
    if (db === "16S") { db = "core_nt"; entrez = "biomol_rrna[PROP] AND sequence_from_type[Filter]"; }
    var p = { CMD: "Put", PROGRAM: prog, DATABASE: db, QUERY: q, HITLIST_SIZE: 50, FORMAT_TYPE: "JSON2_S", TOOL: K.cfg.ncbiTool || "koshika" };
    if (entrez) p.ENTREZ_QUERY = entrez;
    if (prog === "blastn") p.MEGABLAST = "on";
    if (org) p.ENTREZ_QUERY = '"' + org + '"[Organism]';
    if (K.cfg.ncbiEmail) p.EMAIL = K.cfg.ncbiEmail;
    var k = key(p), hit = cacheGet(k);
    if (hit) { clearTimeout(timer); curKey = null; status(""); K.toast("Shown instantly from your recent searches"); return show(hit.j, hit.rid, true); }
    curKey = k;
    if (window.Notification && Notification.permission === "default") try { Notification.requestPermission(); } catch (e) {}
    clearTimeout(timer); $("blGo").disabled = true; status("Sending to NCBI…", true);
    K.loading($("blOut"), "Your search is queued at NCBI BLAST. Often a few minutes, sometimes much longer when their servers are busy. You can use other benches meanwhile: Koshika will alert you when it is ready.");
    K.net(URL_, { method: "POST", body: form(p), contentType: "application/x-www-form-urlencoded", proxy: true })
      .then(function (html) {
        var rid = (html.match(/RID = (\S+)/) || [])[1], rtoe = +((html.match(/RTOE = (\d+)/) || [])[1] || 20);
        if (!rid) throw new Error("NCBI did not accept the search");
        status("Running at NCBI · request " + rid, true);
        K.store.set("blastPending", { rid: rid, k: curKey, t: Date.now(), q: $("blIn").value.slice(0, 20000), prog: prog, db: $("blDb").value });
        wait(rid, Math.min(60, Math.max(15, rtoe || 20)), Date.now()); // NCBI's estimate can be wildly high; check within a minute
      })
      .catch(fail);
  }
  function wait(rid, secs, t0) {
    var left = secs;
    (function tick() {
      var el = Math.round((Date.now() - t0) / 1000);
      status("Running at NCBI · request " + rid + " · next check in " + left + "s · " + (el >= 60 ? Math.floor(el / 60) + " min " + (el % 60) + "s" : el + "s") + " elapsed" + (el > 300 ? " · NCBI is busy right now. You can close this page: Koshika will pick the search up when you come back (for 24 h)." : ""), true);
      if (left-- > 0) { timer = setTimeout(tick, 1000); return; }
      K.net(URL_ + "?" + form({ CMD: "Get", FORMAT_OBJECT: "SearchInfo", RID: rid }), { proxy: true }).then(function (t) {
        var st = (t.match(/Status=(\w+)/) || [])[1];
        if (st === "WAITING") return wait(rid, 60, t0); // NCBI asks for at most one check per minute
        if (st === "READY") {
          if (/ThereAreHits=no/.test(t)) { done(); return K.error($("blOut"), "BLAST finished: no significant hits."); }
          status("Downloading results…", true);
          return K.net(URL_ + "?" + form({ CMD: "Get", RID: rid, FORMAT_TYPE: "JSON2_S" }), { proxy: true }).then(function (j) { j = JSON.parse(j); if (curKey) cachePut(curKey, rid, j); show(j, rid); notify("BLAST results ready"); });
        }
        throw new Error(st === "FAILED" ? "NCBI reported the search failed" : "The request expired at NCBI");
      }).catch(fail);
    })();
  }
  function done() { $("blGo").disabled = false; status(""); K.store.set("blastPending", null); }
  function fail(e) { done(); K.error($("blOut"), "BLAST could not finish: " + e.message + ". Please try again."); }
  function show(j, rid, cached) {
    done();
    var s = j.BlastOutput2[0].report.results.search, hits = s.hits || [], ql = s.query_len;
    if (!hits.length) return K.error($("blOut"), "No significant hits.");
    var rows = hits.map(function (h, i) {
      var d = h.description[0], hs = h.hsps[0], id = 100 * hs.identity / hs.align_len, cov = 100 * (hs.query_to - hs.query_from + 1) / ql;
      return { i: i, acc: d.accession, title: d.title, sci: d.sciname || "", id: id, cov: Math.min(100, cov), ev: hs.evalue, bits: hs.bit_score, len: h.len, hs: hs };
    });
    var html = '<div class="row"><h3 style="margin:0">' + hits.length + ' hits</h3><span style="flex:1"></span><span class="note">Query ' + ql + " · request " + esc(rid) + (cached ? " · from recent searches" : "") + '</span><button class="btn sm line" id="blCsv">CSV</button><button class="btn sm line" id="blSave">Save</button></div>';
    html += '<div class="scroll" style="margin-top:12px"><table class="t"><tr><th>#</th><th>Description</th><th>Identity</th><th>Coverage</th><th>E-value</th><th>Score</th><th>Accession</th></tr>' + rows.map(function (r) {
      var badge = r.id >= 97 ? "g" : r.id >= 85 ? "" : "w";
      return "<tr><td>" + (r.i + 1) + "</td><td>" + esc(r.title.slice(0, 110)) + (r.title.length > 110 ? "…" : "") + (r.sci ? '<div class="note"><i>' + esc(r.sci) + "</i></div>" : "") + '</td><td><span class="badge ' + badge + '">' + r.id.toFixed(1) + '%</span></td><td class="n">' + r.cov.toFixed(0) + '%</td><td class="n mono">' + Number(r.ev).toExponential(1) + '</td><td class="n">' + Math.round(r.bits) + '</td><td><a target="_blank" rel="noopener" href="https://www.ncbi.nlm.nih.gov/nuccore/' + esc(r.acc) + '">' + esc(r.acc) + "</a> <button class=\"btn sm line\" data-al=\"" + r.i + '">Align</button></td></tr>';
    }).join("") + '</table></div><div id="blAlign"></div>';
    $("blOut").innerHTML = html;
    $("blOut").querySelectorAll("[data-al]").forEach(function (b) {
      b.onclick = function () {
        var r = rows[+b.dataset.al], hs = r.hs, out = "";
        for (var i = 0; i < hs.qseq.length; i += 60) out += "Query " + String(hs.query_from + i).padStart(6) + "  " + hs.qseq.substr(i, 60) + "\n                " + hs.midline.substr(i, 60) + "\nSbjct " + String(hs.hit_from + i).padStart(6) + "  " + hs.hseq.substr(i, 60) + "\n\n";
        $("blAlign").innerHTML = '<h3 style="margin-top:18px">Alignment with ' + esc(r.acc) + '</h3><div class="seqview">' + esc(out) + "</div>";
        $("blAlign").scrollIntoView({ behavior: "smooth" });
      };
    });
    $("blCsv").onclick = function () { K.download("blast_" + rid + ".csv", "rank,accession,description,organism,identity,coverage,evalue,bitscore\n" + rows.map(function (r) { return [r.i + 1, r.acc, '"' + r.title.replace(/"/g, "'") + '"', '"' + r.sci + '"', r.id.toFixed(2), r.cov.toFixed(1), r.ev, r.bits].join(","); }).join("\n"), "text/csv"); };
    $("blSave").onclick = function () { K.saved.add("blast", "BLAST: " + rows[0].title.slice(0, 80), { rid: rid, top: rows.slice(0, 10).map(function (r) { return { acc: r.acc, title: r.title, id: +r.id.toFixed(1), ev: r.ev }; }) }); };
  }
  K.views.blast = {
    init: function () {
      fillDb(); $("blProg").onchange = fillDb; $("blGo").onclick = run;
      var pend = K.store.get("blastPending", null);
      if (pend && pend.rid && Date.now() - pend.t < 864e5) {
        $("blIn").value = pend.q || ""; if (pend.prog) { $("blProg").value = pend.prog; fillDb(); } if (pend.db) $("blDb").value = pend.db;
        curKey = pend.k; $("blGo").disabled = true;
        K.loading($("blOut"), "Picking up your earlier BLAST search at NCBI…");
        wait(pend.rid, 20, pend.t);
      }
      $("blEx").onclick = function () { $("blProg").value = "blastn"; fillDb(); $("blDb").value = "16S"; $("blIn").value = EX16S; };
    },
    show: function () { var h = K.takeHandoff("blast"); if (h) { $("blIn").value = h.seq; if (h.prog) { $("blProg").value = h.prog; fillDb(); } } }
  };
})();
