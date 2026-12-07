(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var db = "nuccore", term = "", start = 0, PAGE = 20;
  var EX = { nuccore: ["16S rRNA Bacillus subtilis", "GAPDH Homo sapiens mRNA", "Oryza sativa rbcL", "NM_002046"], protein: ["insulin Homo sapiens", "amylase Bacillus", "spike protein SARS-CoV-2"], gene: ["BRCA1 human", "spo0A Bacillus subtilis", "OsSWEET14 rice"], pubmed: ["Bacillus subtilis biofilm", "PCR primer design", "dengue India"] };

  function chips() { $("seEx").innerHTML = EX[db].map(function (e) { return '<button class="chip">' + esc(e) + "</button>"; }).join(""); $("seEx").querySelectorAll(".chip").forEach(function (c) { c.onclick = function () { $("seQ").value = c.textContent; go(); }; }); }
  function go(more) {
    term = $("seQ").value.trim(); if (!term) return;
    if (!more) { start = 0; K.loading($("seOut"), "Searching NCBI " + label() + "…"); }
    K.eutils("esearch", { db: db, term: term, retmode: "json", retmax: PAGE, retstart: start, sort: db === "pubmed" ? "relevance" : "" })
      .then(function (t) {
        var r = JSON.parse(t).esearchresult, ids = r.idlist || [], count = +r.count || 0;
        if (!ids.length) { if (!more) K.error($("seOut"), "No results for “" + term + "”."); return; }
        return K.eutils("esummary", { db: db, id: ids.join(","), retmode: "json" }).then(function (t2) { render(JSON.parse(t2).result, ids, count, more); });
      })
      .catch(function (e) { K.error($("seOut"), "Could not reach NCBI (" + e.message + "). Check your internet and try again."); });
  }
  function label() { return { nuccore: "Nucleotide", protein: "Protein", gene: "Gene", pubmed: "PubMed" }[db]; }
  function item(r, id) {
    if (db === "pubmed") {
      var au = (r.authors || []).slice(0, 4).map(function (a) { return a.name; }).join(", ") + ((r.authors || []).length > 4 ? " et al." : "");
      return '<div class="res"><h4>' + esc(r.title) + '</h4><div class="meta">' + esc(au) + " · <i>" + esc(r.source) + "</i> · " + esc(r.pubdate) + '</div><div class="row"><a class="btn sm line" target="_blank" rel="noopener" href="https://pubmed.ncbi.nlm.nih.gov/' + id + '/">PubMed ↗</a><button class="btn sm line" data-save="' + id + '">💾 Save</button></div></div>';
    }
    if (db === "gene") {
      var g = r.genomicinfo && r.genomicinfo[0], loc = g ? g.chraccver + ":" + g.chrstart + "-" + g.chrstop : "";
      var bs = /Bacillus subtilis/i.test((r.organism || {}).scientificname || "");
      return '<div class="res"><h4>' + esc(r.name) + ' <span class="badge">Gene</span></h4><div class="meta">' + esc(r.description) + " · <i>" + esc((r.organism || {}).scientificname) + "</i>" + (loc ? " · " + esc(loc) : "") + "</div>" + (r.summary ? "<p>" + esc(r.summary.slice(0, 320)) + (r.summary.length > 320 ? "…" : "") + "</p>" : "") + '<div class="row">' + (g ? '<button class="btn sm alt" data-gene="' + id + '">🧪 Gene DNA to Workbench</button>' : "") + (bs ? '<a class="btn sm alt" href="#/wiki/' + id + '">🦠 Open in Bacillus Wiki</a>' : "") + '<a class="btn sm line" target="_blank" rel="noopener" href="https://www.ncbi.nlm.nih.gov/gene/' + id + '">NCBI ↗</a><button class="btn sm line" data-save="' + id + '">💾 Save</button></div></div>';
    }
    return '<div class="res"><h4>' + esc(r.title) + '</h4><div class="meta"><b>' + esc(r.caption || r.accessionversion) + "</b> · " + K.fmt(r.slen, 0) + (db === "protein" ? " aa" : " bp") + (r.organism ? " · <i>" + esc(r.organism) + "</i>" : "") + (r.moltype ? " · " + esc(r.moltype) : "") + '</div><div class="row"><button class="btn sm alt" data-open="' + id + '">🧪 Open in Workbench</button>' + (db === "nuccore" && r.slen <= 50000 ? '<button class="btn sm alt" data-primer="' + id + '">🧬 Design primers</button>' : "") + '<a class="btn sm line" target="_blank" rel="noopener" href="https://www.ncbi.nlm.nih.gov/' + db + "/" + esc(r.accessionversion || id) + '">NCBI ↗</a><button class="btn sm line" data-save="' + id + '">💾 Save</button></div></div>';
  }
  function render(res, ids, count, more) {
    var html = ids.map(function (id) { return res[id] ? item(res[id], id) : ""; }).join("");
    if (!more) $("seOut").innerHTML = '<div class="row" style="margin-bottom:6px"><h3 style="margin:0">' + K.fmt(count, 0) + " " + label() + ' results</h3><span class="sp" style="flex:1"></span><span class="note">for “' + esc(term) + '”</span></div><div id="seList"></div><div id="seMore"></div>';
    $("seList").insertAdjacentHTML("beforeend", html);
    start += ids.length;
    $("seMore").innerHTML = start < count ? '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn line" id="seMoreBtn">Load more</button></div>' : "";
    if ($("seMoreBtn")) $("seMoreBtn").onclick = function () { go(true); };
    wire(res);
  }
  function fetchFasta(dbn, id, extra) {
    var p = { db: dbn, id: id, rettype: "fasta", retmode: "text" }; for (var k in extra || {}) p[k] = extra[k];
    return K.eutils("efetch", p);
  }
  function wire(res) {
    $("seList").querySelectorAll("[data-open]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { b.disabled = true; fetchFasta(db, b.dataset.open).then(function (f) { K.handoff("workbench", { seq: f }); }).catch(function () { b.disabled = false; K.toast("Could not download sequence"); }); }; });
    $("seList").querySelectorAll("[data-primer]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { b.disabled = true; fetchFasta("nuccore", b.dataset.primer).then(function (f) { K.handoff("primer", { seq: f }); }).catch(function () { b.disabled = false; K.toast("Could not download sequence"); }); }; });
    $("seList").querySelectorAll("[data-gene]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { var g = res[b.dataset.gene].genomicinfo[0]; b.disabled = true; K.geneFasta(g).then(function (f) { K.handoff("workbench", { seq: f }); }).catch(function () { b.disabled = false; K.toast("Could not download gene"); }); }; });
    $("seList").querySelectorAll("[data-save]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { var r = res[b.dataset.save]; K.saved.add(db === "pubmed" ? "paper" : db, (r.title || r.name || b.dataset.save).slice(0, 140), { db: db, id: b.dataset.save, accession: r.accessionversion || "" }); }; });
  }
  // gene region → FASTA (used by search and wiki)
  K.geneFasta = function (g) {
    var a = +g.chrstart, b = +g.chrstop, rev = a > b;
    return K.eutils("efetch", { db: "nuccore", id: g.chraccver, rettype: "fasta", retmode: "text", seq_start: Math.min(a, b) + 1, seq_stop: Math.max(a, b) + 1, strand: rev ? 2 : 1 });
  };
  K.views.search = {
    init: function () {
      $("seTabs").querySelectorAll("button").forEach(function (b) { b.onclick = function () { $("seTabs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); db = b.dataset.db; chips(); if ($("seQ").value.trim()) go(); }; });
      $("seGo").onclick = function () { go(); };
      $("seQ").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
      chips();
    }
  };
})();
