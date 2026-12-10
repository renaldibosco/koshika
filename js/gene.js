// Koshika Gene Explorer: look a gene up in Ensembl by name, in any of the common research species,
// and see where it sits, what it makes, and which pathways it takes part in (Reactome, CC-BY 4.0).
// The Bacillus Wiki covers one bacterium in depth; this covers the rest of the teaching organisms.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  var ENS = "https://rest.ensembl.org";
  var REACT = "https://reactome.org/ContentService";

  var SPECIES = [
    ["homo_sapiens", "Human", "9606"],
    ["mus_musculus", "Mouse", "10090"],
    ["rattus_norvegicus", "Rat", "10116"],
    ["danio_rerio", "Zebrafish", "7955"],
    ["drosophila_melanogaster", "Fruit fly", "7227"],
    ["caenorhabditis_elegans", "Roundworm (C. elegans)", "6239"],
    ["saccharomyces_cerevisiae", "Yeast", "4932"],
    ["gallus_gallus", "Chicken", "9031"],
    ["bos_taurus", "Cattle", "9913"],
    ["arabidopsis_thaliana", "Thale cress (Arabidopsis)", "3702"],
    ["oryza_sativa", "Rice", "39947"],
    // Crops that matter here. Reactome has pathways only for the model species above, so the
    // taxid is left empty for the rest and the pathway panel simply reports none, rather than
    // asking Reactome a question it cannot answer.
    ["triticum_aestivum", "Bread wheat", ""],
    ["zea_mays", "Maize", ""],
    ["sorghum_bicolor", "Sorghum (jowar)", ""],
    ["setaria_italica", "Foxtail millet", ""],
    ["vigna_radiata", "Mung bean (moong)", ""],
    ["cajanus_cajan_gca000340665v2gb", "Pigeonpea (tur)", ""],
    ["solanum_lycopersicum_gca000188115v5cm", "Tomato", ""],
    ["musa_acuminata", "Banana", ""]
  ];

  var G = null;   // the gene currently shown

  function j(url) { return K.json(url + (url.indexOf("?") < 0 ? "?" : ";") + "content-type=application/json"); }

  function fmtLoc(g) {
    return g.seq_region_name + ":" + K.fmt(g.start, 0) + "–" + K.fmt(g.end, 0) + " (" + (g.strand === 1 ? "+" : "−") + " strand)";
  }

  function lookup() {
    var sym = String($("gnQ").value || "").trim();
    if (!sym) return K.toast("Type a gene name, such as BRCA2 or ACT1");
    var sp = $("gnSp").value;
    G = null;
    K.loading($("gnOut"), "Looking up " + esc(sym) + " in Ensembl…");
    $("gnPath").innerHTML = "";
    // Most crop genomes have gene IDs but no curated gene symbols, so Sobic.001G000100 or
    // Os01g0100100 is what a reader actually has. Try the symbol first, then the ID.
    j(ENS + "/lookup/symbol/" + encodeURIComponent(sp) + "/" + encodeURIComponent(sym) + "?expand=1")
      .catch(function () { return j(ENS + "/lookup/id/" + encodeURIComponent(sym) + "?expand=1"); })
      .then(function (g) {
        if (!g || !g.id) throw new Error("not found");
        G = g; G.species = g.species || sp;
        show(g);
        return xrefs(g);
      })
      .catch(function (e) {
        // Two very different causes look the same from here, so say both rather than guess.
        $("gnOut").innerHTML = '<div class="callout"><b>' + esc(sym) + "</b> did not come back from Ensembl for " + esc(name(sp)) + ".<br>" +
          "Either Ensembl has no gene by that name in this species, or the lookup could not reach Ensembl just now.<br>" +
          "The same gene is often spelled differently per species: human <span class=\"mono\">TP53</span> is mouse <span class=\"mono\">Trp53</span>, and yeast genes look like <span class=\"mono\">ACT1</span>.<br>" +
          "Most crop genomes have no gene names at all, only identifiers \u2014 for those, paste the identifier instead: <span class=\"mono\">Os01g0100100</span> for rice, <span class=\"mono\">AT3G52430</span> for Arabidopsis, <span class=\"mono\">Sobic.001G000100</span> for sorghum. An identifier is looked up whichever species is selected.</div>";
      });
  }
  function name(sp) { var m = SPECIES.filter(function (s) { return s[0] === sp; })[0]; return m ? m[1] : sp; }
  function taxid(sp) { var m = SPECIES.filter(function (s) { return s[0] === sp; })[0]; return m ? m[2] : ""; }

  function show(g) {
    var tr = g.Transcript || [], coding = tr.filter(function (t) { return t.biotype === "protein_coding"; });
    var canon = tr.filter(function (t) { return t.is_canonical; })[0] || tr[0];
    $("gnOut").innerHTML =
      '<h3 style="margin-bottom:4px">' + esc(g.display_name || g.id) + ' <span class="note" style="font-weight:500">· ' + esc(name(g.species)) + "</span></h3>" +
      '<p class="note" style="margin-bottom:12px">' + esc((g.description || "").replace(/\s*\[Source:.*?\]$/, "")) + "</p>" +
      '<div class="kpis">' +
      kpi(K.fmt(g.end - g.start + 1, 0) + " bp", "span on the genome") +
      kpi(tr.length, "transcripts") +
      kpi(coding.length, "protein-coding") +
      kpi(esc(g.biotype || "–"), "biotype") + "</div>" +
      '<div class="scroll" style="margin-top:14px"><table class="t">' +
      row("Ensembl ID", '<span class="mono">' + esc(g.id) + "</span>") +
      row("Location", '<span class="mono">' + esc(fmtLoc(g)) + "</span>") +
      row("Assembly", esc(g.assembly_name || "–")) +
      (canon ? row("Main transcript", '<span class="mono">' + esc(canon.id) + "</span> · " + esc(canon.biotype || "")) : "") +
      "</table></div>" +
      '<div class="row" style="margin-top:14px">' +
      '<button class="btn sm" data-seq="genomic">Genomic sequence</button>' +
      '<button class="btn sm" data-seq="cdna">cDNA</button>' +
      '<button class="btn sm" data-seq="protein">Protein</button>' +
      '<a class="btn sm line" target="_blank" rel="noopener" href="https://www.ensembl.org/' + esc(g.species) + "/Gene/Summary?g=" + esc(g.id) + '">Ensembl ↗</a>' +
      '<button class="btn sm alt" id="gnSave">Save</button></div>' +
      '<p class="note" style="margin-top:10px">A gene is a stretch of a chromosome. The transcripts are the different messages that can be read off it; the protein-coding ones are the ones that end up as protein.</p>';

    $("gnOut").querySelectorAll("[data-seq]").forEach(function (b) { b.onclick = function () { getSeq(b.dataset.seq); }; });
    $("gnSave").onclick = function () { K.saved.add("gene", (g.display_name || g.id) + " · " + name(g.species), { ensembl: g.id, species: g.species }); };
  }
  function row(k, v) { return "<tr><td>" + k + "</td><td>" + v + "</td></tr>"; }
  function kpi(v, l) { return '<div class="kpi"><b>' + v + "</b><span>" + l + "</span></div>"; }

  function getSeq(type) {
    if (!G) return;
    K.toast("Fetching the " + type + " sequence from Ensembl…");
    j(ENS + "/sequence/id/" + G.id + "?type=" + type + (type === "genomic" ? "" : ";multiple_sequences=1"))
      .then(function (r) {
        var recs = [].concat(r), fasta = recs.map(function (x) {
          return Seq.fasta((G.display_name || G.id) + "_" + (x.id || type), x.seq);
        }).join("");
        if (!fasta) throw new Error("empty");
        var label = type === "protein" ? "protein" : type === "cdna" ? "cDNA" : "genomic";
        if (type === "protein") K.handoff("protein", { seq: fasta });
        else K.handoff("workbench", { seq: fasta });
        K.toast("Loaded the " + label + " sequence (" + recs.length + " record" + (recs.length > 1 ? "s" : "") + ")");
      })
      .catch(function () { K.toast("Ensembl did not return a " + type + " sequence for this gene"); });
  }

  // UniProt accession from Ensembl's cross-references, then the pathways that protein is in
  function xrefs(g) {
    return j(ENS + "/xrefs/id/" + g.id + "?external_db=UniProt%")
      .then(function (xs) {
        var acc = (xs || []).map(function (x) { return x.primary_id; }).filter(function (a) { return /^[A-Z0-9]{6,10}$/.test(a); })[0];
        if (!acc) { $("gnPath").innerHTML = '<p class="note">No UniProt protein is linked to this gene in Ensembl, so there are no pathways to show.</p>'; return; }
        $("gnPath").innerHTML = '<span class="spin"></span> Looking for pathways…';
        var links = '<div class="row" style="margin-bottom:12px"><a class="btn sm line" href="#/protein" id="gnToProt">Protein properties</a><a class="btn sm line" href="#/structure" id="gnToAF">Predicted structure</a><a class="btn sm line" target="_blank" rel="noopener" href="https://www.uniprot.org/uniprotkb/' + esc(acc) + '">UniProt ' + esc(acc) + " ↗</a></div>";
        return K.json(REACT + "/data/mapping/UniProt/" + acc + "/pathways?species=" + taxid(g.species))
          .then(function (ps) { paths(ps, acc, links); })
          .catch(function () { paths(null, acc, links); });
      })
      .catch(function () { $("gnPath").innerHTML = ""; });
  }

  function paths(ps, acc, links) {
    var top = (ps || []).filter(function (p) { return p && p.displayName; });
    $("gnPath").innerHTML = links +
      (top.length
        ? '<div class="scroll"><table class="t"><tr><th>Pathway</th><th>Species</th><th></th></tr>' +
          top.slice(0, 25).map(function (p) {
            return "<tr><td><b>" + esc(p.displayName) + "</b></td><td>" + esc(p.speciesName || "") + '</td><td><a class="btn sm line" target="_blank" rel="noopener" href="https://reactome.org/PathwayBrowser/#/' + esc(p.stId) + '">Open ↗</a></td></tr>';
          }).join("") + "</table></div>" +
          '<p class="note" style="margin-top:10px">' + top.length + " pathway" + (top.length > 1 ? "s" : "") + " contain the protein " + esc(acc) +
          ". Pathway data from <a href=\"https://reactome.org\" target=\"_blank\" rel=\"noopener\">Reactome</a>, used under CC-BY 4.0.</p>"
        : '<p class="note">Reactome has no pathway for ' + esc(acc) + " in this species. Reactome curates some organisms far more deeply than others, so an empty result here does not mean the protein does nothing.</p>");

    var p1 = $("gnToProt"), p2 = $("gnToAF");
    if (p1) p1.onclick = function (e) { e.preventDefault(); K.net("https://rest.uniprot.org/uniprotkb/" + acc + ".fasta").then(function (t) { K.handoff("protein", { seq: t }); }).catch(function () { K.toast("Could not fetch " + acc); }); };
    if (p2) p2.onclick = function (e) { e.preventDefault(); location.hash = "#/structure"; setTimeout(function () { var q = $("stQ"); if (q) { q.value = acc; var b = $("stGo"); if (b) b.click(); } }, 350); };
  }

  K.views.gene = {
    init: function () {
      $("gnSp").innerHTML = SPECIES.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + "</option>"; }).join("");
      $("gnGo").onclick = lookup;
      $("gnQ").addEventListener("keydown", function (e) { if (e.key === "Enter") lookup(); });
      $("gnSp").onchange = function () { if (G) lookup(); };
      $("gnEx").querySelectorAll("[data-g]").forEach(function (b) {
        b.onclick = function () { $("gnQ").value = b.dataset.g; $("gnSp").value = b.dataset.s; lookup(); };
      });
    },
    show: function (args) {
      if (args && args[0]) { $("gnQ").value = decodeURIComponent(args[0]); lookup(); }
    }
  };
})();
