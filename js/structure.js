(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var viewer = null, spin = false, libP = null;
  var EX = [["1GFL", "Green fluorescent protein"], ["4INS", "Insulin"], ["1BNA", "B-DNA double helix"], ["6VXX", "SARS-CoV-2 spike"], ["1TAQ", "Taq DNA polymerase"], ["1HHO", "Haemoglobin"]];

  function lib() {
    if (window.$3Dmol) return Promise.resolve();
    if (!libP) libP = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "vendor/3Dmol-min.js"; s.onload = ok; s.onerror = function () { no(new Error("3D viewer could not load")); }; document.head.appendChild(s); });
    return libP;
  }
  function style() {
    if (!viewer) return; var st = $("stStyle").value; viewer.removeAllSurfaces(); viewer.setStyle({}, {});
    if (st === "cartoon") viewer.setStyle({}, { cartoon: { color: "spectrum" } });
    if (st === "stick") viewer.setStyle({}, { stick: { colorscheme: "Jmol" } });
    if (st === "sphere") viewer.setStyle({}, { sphere: { colorscheme: "Jmol" } });
    if (st === "plddt") { viewer.setStyle({}, { cartoon: { colorfunc: plddt } }); }
    else if (st === "surface") { viewer.setStyle({}, { cartoon: { color: "spectrum", opacity: 0.6 } }); viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.75, color: "white" }); }
    viewer.setStyle({ hetflag: true }, { stick: { colorscheme: "greenCarbon" } });
    viewer.zoomTo(); viewer.render();
  }
  function showPdb(text, label) {
    return lib().then(function () {
      $("stView").innerHTML = "";
      viewer = $3Dmol.createViewer($("stView"), { backgroundColor: document.documentElement.getAttribute("data-theme") === "dark" ? "#121933" : "white" });
      viewer.addModel(text, "pdb"); style(); if (spin) viewer.spin("y");
      var atoms = viewer.getModel().selectedAtoms({}), chains = {}, res = {};
      atoms.forEach(function (a) { if (a.hetflag) return; chains[a.chain] = 1; res[a.chain + ":" + a.resi] = 1; });
      return { label: label, atoms: atoms.length, chains: Object.keys(chains).length, residues: Object.keys(res).length };
    });
  }
  // A UniProt accession, as UniProt itself defines the pattern.
  var UNIPROT = /^(?:[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9](?:[A-Z][A-Z0-9]{2}[0-9]){1,2})$/;

  // AlphaFold: a predicted structure, not an experiment. The per-atom B-factor column holds
  // pLDDT, the model's confidence in that residue, which is why it can be coloured by it.
  function loadAF(acc) {
    $("stQ").value = acc;
    K.loading($("stInfo"), "Asking AlphaFold for a predicted structure of " + acc + "…");
    K.json("https://alphafold.ebi.ac.uk/api/prediction/" + acc)
      .then(function (r) {
        var m = r && r[0];
        // AlphaFold is changing some field names, so read whichever is present and
        // never build the file URL by hand: its version number drifts (v4, v6, …).
        var url = m && (m.pdbUrl || m.structureUrl || m.modelUrl);
        if (!url) throw new Error("AlphaFold has no model for " + acc);
        return K.net(url).then(function (text) { return { text: text, m: m, url: url }; });
      })
      .then(function (d) {
        isAF = true;
        return showPdb(d.text, acc).then(function (c) {
          var m = d.m;
          $("stInfo").innerHTML = '<h3>' + esc(acc) + ' <span class="tag pred">predicted</span></h3>' +
            "<p>" + esc(m.uniprotDescription || m.uniprotId || "") + "</p>" +
            '<dl class="kv"><dt>Organism</dt><dd>' + esc(m.organismScientificName || "–") + "</dd>" +
            "<dt>Gene</dt><dd>" + esc(m.gene || "–") + "</dd>" +
            "<dt>Residues</dt><dd>" + K.fmt(c.residues, 0) + "</dd>" +
            "<dt>Atoms</dt><dd>" + K.fmt(c.atoms, 0) + "</dd>" +
            "<dt>Model</dt><dd>AlphaFold " + esc((/model_(v\d+)/.exec(d.url) || [, ""])[1]) + "</dd></dl>" +
            '<div class="callout" style="margin-top:12px">This is a <b>prediction</b>, not an experimental structure. Choose <b>Confidence (pLDDT)</b> in the style box to see which parts the model is sure about: dark blue is very high, yellow and orange are low and often mean a floppy region with no fixed shape at all.</div>' +
            '<div class="row" style="margin-top:12px"><a class="btn sm line" target="_blank" rel="noopener" href="https://alphafold.ebi.ac.uk/entry/' + esc(acc) + '">AlphaFold ↗</a><a class="btn sm line" target="_blank" rel="noopener" href="https://www.uniprot.org/uniprotkb/' + esc(acc) + '">UniProt ↗</a><button class="btn sm line" id="stSave">Save</button></div>';
          $("stSave").onclick = function () { K.saved.add("structure", acc + " · " + (m.uniprotDescription || "").slice(0, 90) + " (AlphaFold)", { af: acc }); };
        });
      })
      .catch(function (e) { K.error($("stInfo"), "Could not load " + acc + " from AlphaFold (" + e.message + ")."); });
  }

  var isAF = false;
  // AlphaFold's own confidence bands, so the colours mean the same thing they do on their site
  function plddt(atom) {
    var b = atom.b;
    return b > 90 ? "#0053D6" : b > 70 ? "#65CBF3" : b > 50 ? "#FFDB13" : "#FF7D45";
  }
  function load(id) {
    id = (id || $("stQ").value).trim().toUpperCase();
    if (UNIPROT.test(id)) return loadAF(id);
    if (!/^[0-9][A-Z0-9]{3}$/.test(id)) return K.toast("Type a 4-character PDB ID such as 1GFL, or a UniProt accession such as P42212 for a predicted structure");
    isAF = false;
    $("stQ").value = id; K.loading($("stInfo"), "Downloading " + id + " from RCSB PDB…");
    Promise.all([K.net("https://files.rcsb.org/download/" + id + ".pdb"), K.json("https://data.rcsb.org/rest/v1/core/entry/" + id).catch(function () { return null; })])
      .then(function (r) {
        return showPdb(r[0], id).then(function (c) {
          var e = r[1] || {}, info = e.rcsb_entry_info || {}, cit = e.rcsb_primary_citation || {};
          $("stInfo").innerHTML = '<h3>' + esc(id) + "</h3><p>" + esc((e.struct || {}).title || "") + '</p><dl class="kv"><dt>Method</dt><dd>' + esc((e.exptl || [{}])[0].method || "–") + "</dd><dt>Resolution</dt><dd>" + (info.resolution_combined ? info.resolution_combined[0] + " Å" : "–") + "</dd><dt>Chains</dt><dd>" + c.chains + "</dd><dt>Residues</dt><dd>" + K.fmt(c.residues, 0) + "</dd><dt>Atoms</dt><dd>" + K.fmt(c.atoms, 0) + "</dd><dt>Released</dt><dd>" + esc(((e.rcsb_accession_info || {}).initial_release_date || "").slice(0, 10)) + "</dd></dl>" + (cit.title ? '<p class="note" style="margin-top:12px">' + esc(cit.title) + (cit.journal_abbrev ? " · " + esc(cit.journal_abbrev) + " " + esc(cit.year || "") : "") + "</p>" : "") + '<div class="row" style="margin-top:12px"><a class="btn sm line" target="_blank" rel="noopener" href="https://www.rcsb.org/structure/' + id + '">RCSB ↗</a><button class="btn sm line" id="stSave">Save</button></div>';
          $("stSave").onclick = function () { K.saved.add("structure", id + " · " + ((e.struct || {}).title || "").slice(0, 100), { pdb: id }); };
        });
      }).catch(function (e) { K.error($("stInfo"), "Could not load " + id + " (" + e.message + ")."); });
  }
  K.views.structure = {
    init: function () {
      $("stEx").innerHTML = EX.map(function (x) { return '<button class="chip" data-id="' + x[0] + '">' + x[0] + " · " + x[1] + "</button>"; }).join("");
      $("stEx").querySelectorAll(".chip").forEach(function (c) { c.onclick = function () { load(c.dataset.id); }; });
      $("stGo").onclick = function () { load(); };
      $("stQ").addEventListener("keydown", function (e) { if (e.key === "Enter") load(); });
      $("stStyle").onchange = style;
      $("stSpin").onclick = function () { spin = !spin; if (viewer) { viewer.spin(spin ? "y" : false); } $("stSpin").classList.toggle("alt", spin); };
      $("stFile").onchange = function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { return showPdb(t, f.name); }).then(function (c) { $("stInfo").innerHTML = "<h3>" + esc(c.label) + '</h3><dl class="kv"><dt>Chains</dt><dd>' + c.chains + "</dd><dt>Residues</dt><dd>" + c.residues + "</dd><dt>Atoms</dt><dd>" + c.atoms + "</dd></dl>"; }).catch(function (er) { K.error($("stInfo"), er.message); }); e.target.value = ""; };
      var mq = window.matchMedia("(max-width: 900px)"), fit = function () { $("stGrid").style.gridTemplateColumns = mq.matches ? "1fr" : "minmax(0,2fr) minmax(0,1fr)"; $("stView").style.height = mq.matches ? "420px" : "560px"; };
      fit(); mq.addEventListener("change", fit);
    },
    show: function () { if (!viewer) $("stView").innerHTML = '<div class="empty" style="padding-top:200px"><span class="big" data-ic="structure"></span>Pick an example or type a PDB ID.</div>'; }
  };
})();
