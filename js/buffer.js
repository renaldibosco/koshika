// Koshika Buffer & Media: what to weigh out, scaled to the volume you actually want.
// Weigh-outs from molarity and molecular weight; buffer pairs by Henderson–Hasselbalch;
// standard recipes scaled from the usual per-litre figures; antibiotic stocks and working dilutions.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  // Molar masses, g/mol. Hydrated forms are named, because weighing the wrong form is a common error.
  var CHEM = [
    ["Tris base", 121.14], ["Tris-HCl", 157.60], ["NaCl", 58.44], ["KCl", 74.55],
    ["EDTA disodium, dihydrate", 372.24], ["Glycine", 75.07], ["SDS", 288.38],
    ["MgCl₂·6H₂O", 203.30], ["MgSO₄·7H₂O", 246.47], ["CaCl₂·2H₂O", 147.01],
    ["Na₂HPO₄ (anhydrous)", 141.96], ["NaH₂PO₄ (anhydrous)", 119.98], ["KH₂PO₄", 136.09],
    ["NaOH", 40.00], ["HCl", 36.46], ["Boric acid", 61.83], ["Acetic acid (glacial)", 60.05],
    ["Sodium acetate (anhydrous)", 82.03], ["Sodium acetate·3H₂O", 136.08],
    ["Ammonium sulfate", 132.14], ["Imidazole", 68.08], ["HEPES (free acid)", 238.30],
    ["Sucrose", 342.30], ["Glucose", 180.16], ["Glycerol", 92.09], ["Urea", 60.06],
    ["DTT", 154.25], ["IPTG", 238.30], ["Ampicillin, sodium salt", 371.39], ["Kanamycin sulfate", 582.58]
  ];

  // Buffer systems: pKa of the pair used in that pH window, and the two forms you weigh.
  var BUF = [
    { name: "Tris", pKa: 8.06, range: "7.0 – 9.0", acid: ["Tris-HCl", 157.60], base: ["Tris base", 121.14], note: "Tris pH shifts with temperature by about −0.03 per °C, so set the pH at the temperature you will use it." },
    { name: "Sodium phosphate", pKa: 7.20, range: "5.8 – 8.0", acid: ["NaH₂PO₄", 119.98], base: ["Na₂HPO₄", 141.96], note: "Phosphate precipitates with calcium and magnesium, and inhibits some enzymes." },
    { name: "Sodium acetate", pKa: 4.76, range: "3.6 – 5.6", acid: ["Acetic acid (glacial)", 60.05], base: ["Sodium acetate (anhydrous)", 82.03], note: "Acetic acid is a liquid: 1 g is about 0.95 mL." },
    { name: "HEPES", pKa: 7.55, range: "6.8 – 8.2", acid: ["HEPES free acid", 238.30], base: ["HEPES sodium salt", 260.29], note: "HEPES holds its pH better than Tris with temperature, and is kinder to cells." }
  ];

  var RECIPE = [
    { name: "LB broth (Miller)", per: "1 L", items: [["Tryptone", 10, "g"], ["Yeast extract", 5, "g"], ["NaCl", 10, "g"]], note: "Make up to the final volume with water, then autoclave. For LB agar plates add 15 g of agar per litre before autoclaving." },
    { name: "LB agar", per: "1 L", items: [["Tryptone", 10, "g"], ["Yeast extract", 5, "g"], ["NaCl", 10, "g"], ["Agar", 15, "g"]], note: "Autoclave, cool to about 50 °C before adding any antibiotic, then pour roughly 20 mL per plate." },
    { name: "TAE 50× stock", per: "1 L", items: [["Tris base", 242, "g"], ["Acetic acid (glacial)", 57.1, "mL"], ["0.5 M EDTA pH 8.0", 100, "mL"]], note: "Dilute 50× stock 1 in 50 for a working gel buffer: 20 mL of stock in 1 L of water." },
    { name: "TBE 10× stock", per: "1 L", items: [["Tris base", 108, "g"], ["Boric acid", 55, "g"], ["0.5 M EDTA pH 8.0", 40, "mL"]], note: "TBE resolves small fragments better than TAE, but is harder to extract DNA out of." },
    { name: "PBS 1×, pH 7.4", per: "1 L", items: [["NaCl", 8, "g"], ["KCl", 0.2, "g"], ["Na₂HPO₄", 1.44, "g"], ["KH₂PO₄", 0.24, "g"]], note: "Adjust to pH 7.4 with HCl, then make up to volume and autoclave." },
    { name: "TE buffer, pH 8.0", per: "1 L", items: [["1 M Tris-HCl pH 8.0", 10, "mL"], ["0.5 M EDTA pH 8.0", 2, "mL"]], note: "10 mM Tris, 1 mM EDTA. The EDTA protects DNA by tying up the magnesium that nucleases need." },
    { name: "SDS-PAGE running buffer 10×", per: "1 L", items: [["Tris base", 30.3, "g"], ["Glycine", 144, "g"], ["SDS", 10, "g"]], note: "Do not adjust the pH: it comes out near 8.3 on its own, and adding acid or base changes how the gel runs." }
  ];

  var ANTI = [
    { name: "Ampicillin", stock: "100 mg/mL in water", work: "100 µg/mL", fold: 1000, note: "Filter sterilise, do not autoclave. Loses strength in the fridge within weeks." },
    { name: "Kanamycin", stock: "50 mg/mL in water", work: "50 µg/mL", fold: 1000, note: "Filter sterilise. More stable than ampicillin." },
    { name: "Chloramphenicol", stock: "34 mg/mL in ethanol", work: "34 µg/mL", fold: 1000, note: "Dissolves in ethanol, not water." },
    { name: "Tetracycline", stock: "10 mg/mL in ethanol", work: "10 µg/mL", fold: 1000, note: "Breaks down in light: keep the tube wrapped in foil." },
    { name: "Spectinomycin", stock: "50 mg/mL in water", work: "50 µg/mL", fold: 1000, note: "Common for Bacillus work." }
  ];

  function num(id) { var v = parseFloat(String($(id).value).replace(/,/g, "")); return isFinite(v) ? v : NaN; }
  function g(x) {
    if (!isFinite(x)) return "—";
    if (x >= 10) return x.toFixed(2) + " g";
    if (x >= 0.1) return x.toFixed(3) + " g";
    return (x * 1000).toFixed(1) + " mg";
  }
  function vol(ml) {
    if (!isFinite(ml)) return "—";
    if (ml >= 1000) return (ml / 1000).toFixed(2) + " L";
    if (ml >= 1) return ml.toFixed(2) + " mL";
    return (ml * 1000).toFixed(1) + " µL";
  }

  /* ---------- 1. weigh out ---------- */
  function weigh() {
    var mw = num("bfMw"), c = num("bfConc"), v = num("bfVol");
    var cu = $("bfConcU").value, vu = $("bfVolU").value;
    var L = v * (vu === "L" ? 1 : vu === "mL" ? 0.001 : 0.000001);
    var out = "";
    if (cu === "pct") {
      var grams = c / 100 * (L * 1000);   // % w/v is grams per 100 mL
      out = '<div class="ans"><b>' + g(grams) + "</b> made up to " + vol(L * 1000) +
        "<small>" + c + "% w/v means " + c + " g in every 100 mL, so " + g(grams) + " in " + vol(L * 1000) + ".</small></div>";
    } else {
      var M = c * (cu === "M" ? 1 : cu === "mM" ? 0.001 : 0.000001);
      var grams2 = M * L * mw;
      out = '<div class="ans"><b>' + g(grams2) + "</b> made up to " + vol(L * 1000) +
        "<small>mass = molarity × volume × molar mass = " + (M < 0.001 ? M.toExponential(3) : M) + " mol/L × " + L + " L × " + mw + " g/mol</small></div>";
    }
    $("bfOut1").innerHTML = out + '<p class="note" style="margin-top:10px">Dissolve in about 80% of the final volume first, adjust the pH if the recipe asks for it, then make up to the mark. Adding water last is what makes the concentration right.</p>';
  }

  /* ---------- 2. dilution from a stock ---------- */
  function dilute() {
    var c1 = num("bfC1"), c2 = num("bfC2"), v2 = num("bfV2");
    var v1 = c1 ? c2 * v2 / c1 : NaN;
    var fold = c1 / c2;
    $("bfOut2").innerHTML = '<div class="ans"><b>' + vol(v1) + " of stock</b> plus " + vol(v2 - v1) + " of water" +
      "<small>C₁V₁ = C₂V₂ · a " + (isFinite(fold) ? fold.toFixed(fold >= 10 ? 0 : 1) : "—") + "-fold dilution, final volume " + vol(v2) + "</small></div>" +
      (v1 > v2 ? '<div class="callout" style="margin-top:10px">The stock is weaker than the solution you asked for, so this cannot be made by dilution.</div>' :
        v1 < 0.5 ? '<div class="callout" style="margin-top:10px">That is under 0.5 µL, which no ordinary pipette measures accurately. Make an intermediate dilution first, or mix a larger final volume.</div>' : "");
  }

  /* ---------- 3. buffer pH ---------- */
  function buffer() {
    var b = BUF[+$("bfSys").value], pH = num("bfPh"), c = num("bfBc"), v = num("bfBv");
    var L = v / 1000, M = c / 1000;
    // Henderson–Hasselbalch: pH = pKa + log10([base]/[acid])
    var ratio = Math.pow(10, pH - b.pKa);
    var fBase = ratio / (1 + ratio), fAcid = 1 - fBase;
    var molBase = M * L * fBase, molAcid = M * L * fAcid;
    var warn = "";
    if (Math.abs(pH - b.pKa) > 1.2) warn = '<div class="callout" style="margin-top:10px">pH ' + pH + " is more than one unit from " + b.name + "'s pKa of " + b.pKa +
      ", so this buffer has little power to resist a pH change there. Its useful window is " + b.range + ".</div>";
    $("bfOut3").innerHTML = '<div class="scroll"><table class="t"><tr><th>Weigh out</th><th>Amount</th><th>Share</th></tr>' +
      "<tr><td>" + esc(b.base[0]) + " (basic form)</td><td><b>" + g(molBase * b.base[1]) + "</b></td><td>" + (fBase * 100).toFixed(1) + "%</td></tr>" +
      "<tr><td>" + esc(b.acid[0]) + " (acidic form)</td><td><b>" + g(molAcid * b.acid[1]) + "</b></td><td>" + (fAcid * 100).toFixed(1) + "%</td></tr>" +
      "</table></div>" +
      '<p class="note" style="margin-top:10px">For ' + vol(v) + " of " + c + " mM " + esc(b.name) + " at pH " + pH + ". Henderson–Hasselbalch: pH = pKa + log₁₀(base ÷ acid), with pKa " + b.pKa + ". " + esc(b.note) +
      " Always check the pH with a meter afterwards and adjust: the calculation gets you close, the meter gets you right.</p>" + warn;
  }

  /* ---------- 4. recipes ---------- */
  function recipes() {
    var want = num("bfRv"), unit = $("bfRu").value, mlWant = want * (unit === "L" ? 1000 : 1);
    $("bfRecipes").innerHTML = RECIPE.map(function (r) {
      var factor = mlWant / 1000;   // every recipe is written per litre
      var rows = r.items.map(function (it) {
        var amt = it[1] * factor;
        var shown = it[2] === "g" ? g(amt) : vol(amt);
        return "<tr><td>" + esc(it[0]) + "</td><td><b>" + shown + "</b></td><td class=\"note\">" + it[1] + " " + it[2] + " per L</td></tr>";
      }).join("");
      return '<div class="card" style="margin-top:14px"><h3>' + esc(r.name) + " · " + vol(mlWant) + "</h3>" +
        '<div class="scroll" style="margin-top:8px"><table class="t">' + rows + "</table></div>" +
        '<p class="note" style="margin-top:8px">' + esc(r.note) + "</p></div>";
    }).join("");
  }

  /* ---------- 5. antibiotics ---------- */
  function anti() {
    var v = num("bfAv"), unit = $("bfAu").value, ml = v * (unit === "L" ? 1000 : 1);
    $("bfAnti").innerHTML = '<div class="scroll"><table class="t"><tr><th>Antibiotic</th><th>Stock</th><th>Working</th><th>Add to ' + vol(ml) + "</th></tr>" +
      ANTI.map(function (a) {
        return "<tr><td><b>" + esc(a.name) + "</b></td><td>" + esc(a.stock) + "</td><td>" + esc(a.work) + "</td><td><b>" + vol(ml / a.fold) + "</b></td></tr>";
      }).join("") + "</table></div>" +
      '<p class="note" style="margin-top:10px">Each of these stocks is 1000× the working strength, so add 1 µL per mL of medium. Let autoclaved agar cool to about 50 °C first: antibiotics break down in hot medium. ' +
      ANTI.map(function (a) { return esc(a.name) + ": " + esc(a.note); }).join(" ") + "</p>";
  }

  function tab(n) {
    [1, 2, 3].forEach(function (i) { $("bfP" + i).classList.toggle("hidden", i !== n); $("bfT" + i).classList.toggle("on", i === n); });
    if (n === 2) recipes(); if (n === 3) anti();
  }

  K.views.buffer = {
    init: function () {
      $("bfChem").innerHTML = '<option value="">Choose a chemical, or type a molar mass</option>' +
        CHEM.map(function (c, i) { return '<option value="' + i + '">' + c[0] + " (" + c[1] + " g/mol)</option>"; }).join("");
      $("bfChem").onchange = function () { var i = $("bfChem").value; if (i !== "") { $("bfMw").value = CHEM[+i][1]; weigh(); } };
      $("bfSys").innerHTML = BUF.map(function (b, i) { return '<option value="' + i + '">' + b.name + " (pKa " + b.pKa + ", useful " + b.range + ")</option>"; }).join("");
      ["bfMw", "bfConc", "bfVol", "bfConcU", "bfVolU"].forEach(function (id) { $(id).oninput = weigh; $(id).onchange = weigh; });
      ["bfC1", "bfC2", "bfV2"].forEach(function (id) { $(id).oninput = dilute; });
      ["bfSys", "bfPh", "bfBc", "bfBv"].forEach(function (id) { $(id).oninput = buffer; $(id).onchange = buffer; });
      ["bfRv", "bfRu"].forEach(function (id) { $(id).oninput = recipes; $(id).onchange = recipes; });
      ["bfAv", "bfAu"].forEach(function (id) { $(id).oninput = anti; $(id).onchange = anti; });
      [1, 2, 3].forEach(function (i) { $("bfT" + i).onclick = function () { tab(i); }; });
      weigh(); dilute(); buffer(); tab(1);
    },
    show: function () { }
  };
})();
