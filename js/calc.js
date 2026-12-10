// Koshika Lab Calculators: everyday wet-lab maths with units, updating as you type.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var NA = 6.02214076e23;

  // unit sets: [label, factor to base unit]
  var CONC = [["M", 1], ["mM", 1e-3], ["µM", 1e-6], ["nM", 1e-9]];
  var VOL = [["L", 1], ["mL", 1e-3], ["µL", 1e-6]];
  var MASS = [["g", 1], ["mg", 1e-3], ["µg", 1e-6], ["ng", 1e-9]];

  function fmt(x, unitSet, base) {
    if (!isFinite(x) || x <= 0) return "—";
    var u = unitSet || [[base || "", 1]], best = u[u.length - 1];
    for (var i = 0; i < u.length; i++) if (x / u[i][1] >= 1) { best = u[i]; break; }
    return num(x / best[1]) + " " + best[0];
  }
  function num(v) { if (!isFinite(v)) return "—"; var a = Math.abs(v); return (a >= 1000 ? Math.round(v).toLocaleString("en-IN") : a >= 100 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : a >= 0.01 ? v.toFixed(3) : v.toPrecision(3)).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""); }
  function sci(v) { if (!isFinite(v) || v <= 0) return "—"; var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e); return m.toFixed(2) + " × 10<sup>" + e + "</sup>"; }

  var CALCS = [
    { id: "mol", icon: "scale", title: "Molarity & mass", desc: "How much powder to weigh for a solution.",
      fields: [["mw", "Molecular weight (g/mol)", null, 58.44], ["c", "Concentration", CONC, 1, "M"], ["v", "Final volume", VOL, 100, "mL"]],
      run: function (f) { var g = f.c * f.v * f.mw; return "Weigh <b>" + fmt(g, MASS) + "</b><small>mass = concentration × volume × MW. Dissolve in a little less than " + fmt(f.v, VOL) + ", then make up to volume.</small>"; } },
    { id: "dil", icon: "buffer", title: "Dilution (C₁V₁ = C₂V₂)", desc: "Volume of stock needed to make a working solution.",
      fields: [["c1", "Stock concentration (C₁)", CONC, 10, "mM"], ["c2", "Final concentration (C₂)", CONC, 1, "mM"], ["v2", "Final volume (V₂)", VOL, 1, "mL"]],
      run: function (f) { if (f.c2 >= f.c1) return "Final concentration must be lower than the stock."; var v1 = f.c2 * f.v2 / f.c1; return "Take <b>" + fmt(v1, VOL) + "</b> of stock + <b>" + fmt(f.v2 - v1, VOL) + "</b> of diluent<small>Dilution factor " + num(f.c1 / f.c2) + "×</small>"; } },
    { id: "pri", icon: "primer", title: "Primer resuspension", desc: "Make a 100 µM stock and 10 µM working primer from the nmol on the tube.",
      fields: [["n", "Amount on the tube (nmol)", null, 25], ["s", "Stock concentration (µM)", null, 100], ["w", "Working concentration (µM)", null, 10], ["wv", "Working volume to make (µL)", null, 100]],
      run: function (f) { var vol = f.n / f.s * 1e3, take = f.w * f.wv / f.s; return "Add <b>" + num(vol) + " µL</b> water or TE → " + num(f.s) + " µM stock<small>Working " + num(f.w) + " µM: " + num(take) + " µL stock + " + num(f.wv - take) + " µL water. Spin the tube before opening; vortex and leave 10 min to dissolve.</small>"; } },
    { id: "dna", icon: "helix", title: "DNA: ng ↔ pmol ↔ copies", desc: "Convert DNA mass to moles and number of molecules.",
      fields: [["ng", "Amount (ng)", null, 100], ["bp", "Length (bp or nt)", null, 3000], ["t", "Type", [["double-stranded", 1], ["single-stranded", 2]], 1]],
      run: function (f) { var mw = f.t === 2 ? f.bp * 308.97 + 18.02 : f.bp * 617.96 + 36.04, pmol = f.ng * 1e3 / mw; return "<b>" + num(pmol) + " pmol</b> · <b>" + sci(pmol * 1e-12 * NA) + "</b> copies<small>MW ≈ " + Math.round(mw).toLocaleString("en-IN") + " g/mol (" + (f.t === 2 ? "308.97 × nt + 18.02" : "617.96 × bp + 36.04") + ")</small>"; } },
    { id: "lig", icon: "link", title: "Ligation insert amount", desc: "Insert ng for a chosen insert:vector molar ratio.",
      fields: [["vbp", "Vector length (bp)", null, 3000], ["ibp", "Insert length (bp)", null, 1000], ["vng", "Vector amount (ng)", null, 50], ["r", "Insert : vector ratio", null, 3]],
      run: function (f) { var ing = f.vng * (f.ibp / f.vbp) * f.r; return "Use <b>" + num(ing) + " ng</b> insert<small>with " + num(f.vng) + " ng vector at " + num(f.r) + ":1 (molar). Common ratios: 3:1 for most inserts, 5:1 for short inserts, 1:1 for large ones.</small>"; } },
    { id: "ta", icon: "thermometer", title: "Annealing temperature", desc: "PCR annealing temperature from primer Tm and product.",
      fields: [["tf", "Forward primer Tm (°C)", null, 60], ["tr", "Reverse primer Tm (°C)", null, 59], ["len", "Product length (bp)", null, 500], ["gc", "Product GC (%)", null, 50]],
      run: function (f) { var tmp = 81.5 + 16.6 * Math.log10(0.05) + 0.41 * f.gc - 675 / f.len, lo = Math.min(f.tf, f.tr), ta = 0.3 * lo + 0.7 * tmp - 14.9; return "Anneal at <b>" + ta.toFixed(1) + " °C</b><small>Rychlik formula: Ta = 0.3 × Tm(primer) + 0.7 × Tm(product) − 14.9, with product Tm ≈ " + tmp.toFixed(1) + " °C (81.5 + 16.6·log[Na⁺] + 0.41·GC − 675/L, 50 mM Na⁺). Simple rule: " + (lo - 5).toFixed(1) + " °C (lower primer Tm − 5). Run a gradient PCR around these if unsure." + (Math.abs(f.tf - f.tr) > 5 ? " Primer Tm values differ by more than 5 °C; consider redesigning." : "") + "</small>"; } },
    { id: "mix", icon: "dish", title: "PCR master mix", desc: "Volumes for n reactions with 10% extra.",
      fields: [["n", "Number of reactions", null, 10], ["vol", "Reaction volume (µL)", null, 25], ["tpl", "Template per reaction (µL)", null, 1], ["ex", "Extra (%)", null, 10]],
      run: function (f) {
        var m = f.n * (1 + f.ex / 100), V = f.vol;
        var rows = [["10× PCR buffer (with Mg²⁺)", V / 10], ["dNTP mix, 10 mM each", V * 0.2 / 10], ["Forward primer, 10 µM", V * 0.5 / 10], ["Reverse primer, 10 µM", V * 0.5 / 10], ["Taq polymerase (5 U/µL)", V / 25 * 0.25]]; // 0.25 µL per 25 µL = 1.25 U
        var used = rows.reduce(function (s, r) { return s + r[1]; }, 0) + f.tpl, water = V - used;
        if (water < 0) return "Template volume is too large for this reaction volume.";
        rows.push(["Nuclease-free water", water]);
        return '<div class="scroll"><table class="t"><tr><th>Component</th><th>Per reaction</th><th>Master mix (×' + num(m) + ")</th></tr>" + rows.map(function (r) { return "<tr><td>" + r[0] + '</td><td class="n">' + num(r[1]) + ' µL</td><td class="n"><b>' + num(r[1] * m) + " µL</b></td></tr>"; }).join("") + '<tr><td>Template (add separately)</td><td class="n">' + num(f.tpl) + ' µL</td><td class="n">—</td></tr></table></div><small>Final: 1× buffer, 0.2 mM each dNTP, 0.5 µM each primer, 1.25 U Taq per 25 µL. Aliquot ' + num(V - f.tpl) + " µL mix per tube, then add template. Check your enzyme's own protocol.</small>";
      } },
    { id: "rcf", icon: "spin", title: "Centrifuge: rpm ↔ × g", desc: "Convert between speed and force for your rotor.",
      fields: [["r", "Rotor radius (cm)", null, 8.5], ["rpm", "Speed (rpm)", null, 13000]],
      run: function (f) { var g = 1.118e-5 * f.r * f.rpm * f.rpm; return "<b>" + Math.round(g).toLocaleString("en-IN") + " × g</b><small>RCF = 1.118 × 10⁻⁵ × r × rpm². For " + num(f.r) + " cm, 10,000 × g needs " + Math.round(Math.sqrt(10000 / (1.118e-5 * f.r))).toLocaleString("en-IN") + " rpm.</small>"; } },
    { id: "aga", icon: "gel", title: "Agarose gel", desc: "Agarose and buffer for a gel of any % and volume.",
      fields: [["p", "Agarose (%)", null, 1], ["v", "Gel volume (mL)", null, 50], ["x", "Stock buffer (×, e.g. 50 for 50× TAE)", null, 50]],
      run: function (f) { var g = f.p * f.v / 100, stock = f.v / f.x; return "<b>" + num(g) + " g</b> agarose in <b>" + num(f.v) + " mL</b> 1× buffer<small>Make 1× buffer: " + num(stock) + " mL of " + num(f.x) + "× stock + " + num(f.v - stock) + " mL water. Microwave until clear, cool to ~55 °C, add stain, pour.</small>"; } }
  ];

  function field(c, fd) {
    var id = "cl_" + c.id + "_" + fd[0], units = fd[2], def = fd[3];
    if (units && fd[0] === "t") return '<div><label class="l" for="' + id + '">' + fd[1] + '</label><select class="in" id="' + id + '">' + units.map(function (u) { return '<option value="' + u[1] + '">' + u[0] + "</option>"; }).join("") + "</select></div>";
    return '<div><label class="l" for="' + id + '">' + fd[1] + '</label><div class="unit"><input class="in" id="' + id + '" type="number" inputmode="decimal" step="any" min="0" value="' + def + '">' +
      (units ? '<select class="in" id="' + id + '_u" aria-label="unit">' + units.map(function (u) { return "<option" + (u[0] === fd[4] ? " selected" : "") + ' value="' + u[1] + '">' + u[0] + "</option>"; }).join("") + "</select>" : "") + "</div></div>";
  }
  function read(c) {
    var v = {}, ok = true;
    c.fields.forEach(function (fd) {
      var el = $("cl_" + c.id + "_" + fd[0]), x = parseFloat(el.value);
      if (fd[0] === "t") { v.t = +el.value; return; }
      if (!(x > 0) && !(fd[0] === "tpl" && x === 0)) ok = false;
      var u = $("cl_" + c.id + "_" + fd[0] + "_u"); v[fd[0]] = x * (u ? +u.value : 1);
    });
    return ok ? v : null;
  }
  function update(c) { var v = read(c); $("cl_" + c.id + "_ans").innerHTML = v ? c.run(v) : '<span class="note">Enter positive numbers in every box.</span>'; }

  K.views.calc = {
    init: function () {
      $("calcGrid").innerHTML = CALCS.map(function (c) {
        return '<div class="card calc" id="calc_' + c.id + '"><h3><span class="ci" data-ic="' + c.icon + '"></span>' + esc(c.title) + '</h3><p class="note" style="margin:4px 0 0">' + esc(c.desc) + '</p><div class="f">' + c.fields.map(function (fd) { return field(c, fd); }).join("") + '</div><div class="ans" id="cl_' + c.id + '_ans" aria-live="polite"></div></div>';
      }).join("");
      CALCS.forEach(function (c) {
        $("calc_" + c.id).addEventListener("input", function () { update(c); });
        $("calc_" + c.id).addEventListener("change", function () { update(c); });
        update(c);
      });
      $("calcFind").oninput = function () {
        var q = this.value.toLowerCase().trim();
        CALCS.forEach(function (c) { $("calc_" + c.id).classList.toggle("hidden", !!q && (c.title + " " + c.desc).toLowerCase().indexOf(q) < 0); });
      };
    }
  };
})();
