(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var ORG = '"Bacillus subtilis subsp. subtilis str. 168"[Organism]';
  var POP = ["spo0A", "sigA", "comK", "srfAA", "amyE", "aprE", "rpoB", "gyrB", "degU", "sinR", "abrB", "tasA", "spoIIE", "nprE", "yqgF"];

  function find(q) {
    q = (q || $("wkQ").value).trim(); if (!q) return;
    $("wkQ").value = q; K.loading($("wkOut"), "Looking up " + q + " in B. subtilis 168…");
    var term = ORG + " AND (" + q + "[Gene Name] OR " + q + "[All Fields]) AND alive[prop]";
    K.eutils("esearch", { db: "gene", term: term, retmode: "json", retmax: 20 }).then(function (t) {
      var ids = JSON.parse(t).esearchresult.idlist || [];
      if (!ids.length) return K.error($("wkOut"), "No B. subtilis 168 gene matches “" + q + "”.");
      if (ids.length === 1) return page(ids[0]);
      return K.eutils("esummary", { db: "gene", id: ids.join(","), retmode: "json" }).then(function (t2) {
        var r = JSON.parse(t2).result, lq = q.toLowerCase();
        var exact = ids.filter(function (id) { var g = r[id]; return g && (g.name.toLowerCase() === lq || ("," + (g.otheraliases || "").toLowerCase().replace(/\s/g, "") + ",").indexOf("," + lq + ",") >= 0); });
        if (exact.length === 1) { history.replaceState(null, "", "#/wiki/" + exact[0]); return page(exact[0]); }
        $("wkOut").innerHTML = '<div class="card"><h3>' + ids.length + " genes found</h3>" + ids.map(function (id) { var g = r[id]; return '<div class="res"><h4><a href="#/wiki/' + id + '">' + esc(g.name) + '</a></h4><div class="meta">' + esc(g.description) + (g.otheraliases ? " · aliases: " + esc(g.otheraliases) : "") + "</div></div>"; }).join("") + "</div>";
      });
    }).catch(function (e) { K.error($("wkOut"), "Could not reach NCBI (" + e.message + ")."); });
  }
  // Curated annotation from SubtiWiki v5 (Elfmann et al. 2025; Pedreira et al. 2022)
  function swText(t) {
    return String(t || "").replace(/<[^>]+>/g, "").replace(/\[(?:wiki|SW)\|([^\]]+)\]/gi, "$1").replace(/\[pubmed\|([\d, ]+)\]/gi, "").replace(/\[(?:gene|protein|metabolite)\|\d+\]/gi, "").replace(/\[https?:\S+ ([^\]]+)\]/g, "$1").replace(/''/g, "").replace(/\s+([,.;)])/g, "$1").replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
  }
  function uniq(a) { var seen = {}; return a.filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }); }
  function subti(name) {
    var box = $("wkSW"), url = "https://subtiwiki.uni-goettingen.de/v5/api/gene/" + encodeURIComponent(name);
    K.json(url, { timeout: 20000 }).then(function (j) {
      var d = j && j.data; if (!d) throw new Error("not found");
      var p = d.protein || {}, o = d.outlinks || {};
      var cats = uniq((d.categories || []).map(function (c) { return swText(c.name); })).slice(0, 8);
      var partners = uniq([].concat.apply([], (p.interactions || []).map(function (x) { return (x.molecules || []).map(function (m) { return m.name; }); })).filter(function (n) { return n && n.toLowerCase() !== (p.name || "").toLowerCase(); })).slice(0, 14);
      var operon = (d.operons || []).map(function (op) { return (op.genes || []).map(function (gg) { return gg.name; }).join("–"); }).filter(Boolean);
      var regs = ((d.regulon || {}).operon_regulations || []).length + ((d.regulon || {}).gene_regulations || []).length;
      var homs = (d.homologies || []).slice().sort(function (x, y) { return y.identity - x.identity; }).slice(0, 4);
      var row = function (k, v) { return v ? "<dt>" + k + "</dt><dd>" + v + "</dd>" : ""; };
      var html = '<div class="row"><h3 style="margin:0">From SubtiWiki</h3><span class="badge g">curated</span><span style="flex:1"></span><a class="btn sm line" target="_blank" rel="noopener" href="https://subtiwiki.uni-goettingen.de/v5/gene/' + encodeURIComponent(d.name) + '">Open in SubtiWiki ↗</a>' + (o.uniprot ? '<a class="btn sm line" target="_blank" rel="noopener" href="https://www.uniprot.org/uniprotkb/' + esc(o.uniprot) + '">UniProt ' + esc(o.uniprot) + ' ↗</a><a class="btn sm line" target="_blank" rel="noopener" href="https://alphafold.ebi.ac.uk/entry/' + esc(o.uniprot) + '">AlphaFold ↗</a>' : "") + "</div>";
      if (d.description) html += '<p style="margin:12px 0 4px">' + esc(swText(d.description)) + "</p>";
      html += '<dl class="kv" style="margin-top:12px">' +
        row("Function", esc(swText(d.function))) + row("Product", esc(swText(d.product))) +
        row("Essential", d.essential ? '<span class="badge ' + (d.essential === "yes" ? "w" : "") + '">' + esc(d.essential) + "</span>" : "") +
        row("Protein", p.name ? esc(p.name) + (p.molecular_weight ? " · " + Number(p.molecular_weight).toFixed(1) + " kDa" : "") + (p.isoelectric_point ? " · pI " + Number(p.isoelectric_point).toFixed(2) : "") : "") +
        row("Operon", operon.length ? esc(operon.join("; ")) : "") +
        row("Synonyms", (d.synonyms || []).length ? esc(d.synonyms.join(", ")) : "") +
        row("Regulates", regs ? regs + " operons / genes (regulon)" : "") +
        row("Interacts with", partners.length ? partners.map(function (n) { return '<span class="badge">' + esc(n) + "</span>"; }).join(" ") : "") +
        row("Categories", cats.length ? cats.map(function (n) { return '<span class="badge">' + esc(n) + "</span>"; }).join(" ") : "") +
        row("Homologs", homs.length ? homs.map(function (h) { return "<i>" + esc(h.organism) + "</i> " + Number(h.identity).toFixed(0) + "%"; }).join(" · ") : "") +
        row("Literature", (d.references || []).length ? (d.references || []).length + " curated references" : "") +
        "</dl>";
      box.innerHTML = html;
    }).catch(function () { box.innerHTML = '<h3>From SubtiWiki</h3><p class="note">SubtiWiki has no page for this gene, or it could not be reached. <a target="_blank" rel="noopener" href="https://subtiwiki.uni-goettingen.de/v5/">Open SubtiWiki ↗</a></p>'; });
  }
  function page(id) {
    K.loading($("wkOut"), "Building gene page…");
    K.eutils("esummary", { db: "gene", id: id, retmode: "json" }).then(function (t) {
      var g = JSON.parse(t).result[id]; if (!g) throw new Error("gene not found");
      var gi = (g.genomicinfo || [])[0], a = gi ? +gi.chrstart + 1 : 0, b = gi ? +gi.chrstop + 1 : 0, len = gi ? Math.abs(b - a) + 1 : 0, strand = gi && a > b ? "−" : "+";
      var html = '<div class="card"><div class="row"><h2 style="font-size:32px">' + esc(g.name) + '</h2><span class="badge g">B. subtilis 168</span>' + (g.otheraliases ? '<span class="badge">' + esc(g.otheraliases) + "</span>" : "") + '<span style="flex:1"></span><button class="btn sm line" id="wkSave">Save</button></div>';
      html += '<p style="font-size:18px;margin:8px 0 14px"><b>' + esc(g.description) + "</b></p>";
      html += '<div class="grid g4">' + [[gi ? K.fmt(len, 0) + " bp" : "–", "gene length"], [gi ? K.fmt(Math.floor(len / 3) - 1, 0) + " aa" : "–", "protein (approx.)"], [gi ? K.fmt(Math.min(a, b), 0) : "–", "start on chromosome"], [strand + " strand", "orientation"]].map(function (x) { return '<div class="stat"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>";
      if (gi) html += '<div style="margin-top:16px"><div class="note">Position on the 4.2 Mb chromosome (' + esc(gi.chraccver) + ')</div><svg id="wkMap" style="width:100%;height:56px;display:block"></svg></div>';
      if (g.summary) html += '<h3 style="margin-top:18px">Summary</h3><p>' + esc(g.summary) + "</p>";
      html += '<div class="row" style="margin-top:12px"><button class="btn" id="wkDna">Open DNA in Workbench</button><button class="btn alt" id="wkPrimer">Design primers for this gene</button><button class="btn alt" id="wkLit">Papers about ' + esc(g.name) + '</button><a class="btn line" target="_blank" rel="noopener" href="https://www.ncbi.nlm.nih.gov/gene/' + id + '">NCBI Gene ↗</a><a class="btn line" target="_blank" rel="noopener" href="https://subtiwiki.uni-goettingen.de/v5/gene/' + encodeURIComponent(g.name) + '">SubtiWiki ↗</a></div></div>';
      html += '<div class="card" style="margin-top:18px" id="wkSW"><h3>From SubtiWiki</h3><span class="spin"></span> <span class="note">Loading curated annotation…</span></div>';
      html += '<div class="grid g2" style="margin-top:18px"><div class="card"><h3>Gene sequence</h3><div id="wkSeq"><span class="spin"></span></div></div><div class="card"><h3>Recent papers (PubMed)</h3><div id="wkPap"><span class="spin"></span></div></div></div>';
      $("wkOut").innerHTML = html;
      if (gi) drawMap(Math.min(a, b), Math.max(a, b));
      subti(g.name);
      var fasta = null;
      var seqP = gi ? K.geneFasta(gi).then(function (f) { fasta = f; var s = Seq.parse(f)[0].seq; $("wkSeq").innerHTML = '<div class="row" style="margin-bottom:8px"><span class="badge">GC ' + Seq.gc(s).toFixed(1) + '%</span><span class="badge">' + s.length + ' bp</span><span class="badge">starts ' + s.slice(0, 3) + '</span><span class="badge">ends ' + s.slice(-3) + '</span></div><div class="seqview" style="max-height:260px">' + Seq.colour(s) + "</div>"; return f; }).catch(function () { $("wkSeq").innerHTML = '<p class="note">Sequence could not be loaded.</p>'; }) : Promise.resolve(null);
      $("wkDna").onclick = function () { seqP.then(function (f) { if (f) K.handoff("workbench", { seq: f }); }); };
      $("wkPrimer").onclick = function () { seqP.then(function (f) { if (f) K.handoff("primer", { seq: f }); }); };
      $("wkLit").onclick = function () { K.handoff("literature", { q: '"Bacillus subtilis" AND ' + g.name }); };
      $("wkSave").onclick = function () { K.saved.add("gene", g.name + ": " + g.description, { geneId: id }); };
      K.eutils("esearch", { db: "pubmed", term: '"Bacillus subtilis"[All Fields] AND ' + g.name + "[Title/Abstract]", retmode: "json", retmax: 6, sort: "pub_date" }).then(function (t3) {
        var ids = JSON.parse(t3).esearchresult.idlist || []; if (!ids.length) { $("wkPap").innerHTML = '<p class="note">No PubMed papers found by gene name.</p>'; return; }
        return K.eutils("esummary", { db: "pubmed", id: ids.join(","), retmode: "json" }).then(function (t4) {
          var r = JSON.parse(t4).result;
          $("wkPap").innerHTML = ids.map(function (p) { var x = r[p]; return '<div class="res"><h4 style="font-size:15.5px"><a target="_blank" rel="noopener" href="https://pubmed.ncbi.nlm.nih.gov/' + p + '/">' + esc(x.title) + '</a></h4><div class="meta"><i>' + esc(x.source) + "</i> · " + esc(x.pubdate) + "</div></div>"; }).join("");
        });
      }).catch(function () { $("wkPap").innerHTML = '<p class="note">Papers could not be loaded.</p>'; });
    }).catch(function (e) { K.error($("wkOut"), "Could not build the gene page (" + e.message + ")."); });
  }
  function drawMap(a, b) {
    var sv = $("wkMap"), L = 4215606;
    var draw = function () {
      var W = sv.clientWidth; if (!W) return; var x = a / L * W, w = Math.max(3, (b - a) / L * W);
      var ticks = ""; for (var m = 0; m <= 4; m++) { var tx = m * 1e6 / L * W; ticks += '<line x1="' + tx + '" x2="' + tx + '" y1="30" y2="36" stroke="#94a3b8"/><text x="' + tx + '" y="50" font-size="11" fill="#64748b" text-anchor="' + (m ? "middle" : "start") + '">' + m + " Mb</text>"; }
      sv.innerHTML = '<rect x="0" y="16" width="' + W + '" height="14" rx="7" fill="#e2e8f0"/><rect x="' + x + '" y="10" width="' + w + '" height="26" rx="3" fill="#16a34a"/>' + ticks;
    };
    draw(); new ResizeObserver(draw).observe(sv);
  }
  K.views.wiki = {
    init: function () {
      $("wkPop").innerHTML = POP.map(function (p) { return '<button class="chip">' + p + "</button>"; }).join("");
      $("wkPop").querySelectorAll(".chip").forEach(function (c) { c.onclick = function () { find(c.textContent); }; });
      $("wkGo").onclick = function () { find(); };
      $("wkQ").addEventListener("keydown", function (e) { if (e.key === "Enter") find(); });
      if (!$("wkOut").innerHTML) $("wkOut").innerHTML = '<div class="card"><div class="empty"><span class="big" data-ic="wiki"></span>Pick a popular gene or search by name. Pages are built live from NCBI Gene and PubMed.</div></div>';
    },
    show: function (args) { var a = args && args[0] && decodeURIComponent(args[0]); if (!a) return; if (/^\d+$/.test(a)) page(a); else find(a); }
  };
})();
