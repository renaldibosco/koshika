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
    if (st === "surface") { viewer.setStyle({}, { cartoon: { color: "spectrum", opacity: 0.6 } }); viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.75, color: "white" }); }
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
  function load(id) {
    id = (id || $("stQ").value).trim().toUpperCase(); if (!/^[0-9][A-Z0-9]{3}$/.test(id)) return K.toast("A PDB ID has 4 characters, like 1GFL");
    $("stQ").value = id; K.loading($("stInfo"), "Downloading " + id + " from RCSB PDB…");
    Promise.all([K.net("https://files.rcsb.org/download/" + id + ".pdb"), K.json("https://data.rcsb.org/rest/v1/core/entry/" + id).catch(function () { return null; })])
      .then(function (r) {
        return showPdb(r[0], id).then(function (c) {
          var e = r[1] || {}, info = e.rcsb_entry_info || {}, cit = e.rcsb_primary_citation || {};
          $("stInfo").innerHTML = '<h3>' + esc(id) + "</h3><p>" + esc((e.struct || {}).title || "") + '</p><dl class="kv"><dt>Method</dt><dd>' + esc((e.exptl || [{}])[0].method || "–") + "</dd><dt>Resolution</dt><dd>" + (info.resolution_combined ? info.resolution_combined[0] + " Å" : "–") + "</dd><dt>Chains</dt><dd>" + c.chains + "</dd><dt>Residues</dt><dd>" + K.fmt(c.residues, 0) + "</dd><dt>Atoms</dt><dd>" + K.fmt(c.atoms, 0) + "</dd><dt>Released</dt><dd>" + esc(((e.rcsb_accession_info || {}).initial_release_date || "").slice(0, 10)) + "</dd></dl>" + (cit.title ? '<p class="note" style="margin-top:12px">' + esc(cit.title) + (cit.journal_abbrev ? " · " + esc(cit.journal_abbrev) + " " + esc(cit.year || "") : "") + "</p>" : "") + '<div class="row" style="margin-top:12px"><a class="btn sm line" target="_blank" rel="noopener" href="https://www.rcsb.org/structure/' + id + '">RCSB ↗</a><button class="btn sm line" id="stSave">💾 Save</button></div>';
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
    show: function () { if (!viewer) $("stView").innerHTML = '<div class="empty" style="padding-top:200px"><span class="big">🧊</span>Pick an example or type a PDB ID.</div>'; }
  };
})();
