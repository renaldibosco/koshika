// Koshika Lab Calculators: everyday wet-lab maths with units, updating as you type.
//
// Every calculator also shows its working: the formula, then the same formula with this
// student's own numbers substituted in. A number a student cannot reproduce by hand is a
// number they cannot defend in a viva, so the arithmetic is never hidden.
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
  function said(f, k) { var r = f.$ && f.$[k]; return r ? num(r.n) + (r.u ? " " + r.u : "") : "—"; }
  function bad(m) { return '<span class="errline">' + m + "</span>"; }
  function sci(v) { if (!isFinite(v) || v <= 0) return "—"; var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e); return m.toFixed(2) + " × 10<sup>" + e + "</sup>"; }
  // volume in mL, which is what a bench worker actually measures
  function mL(x) { return num(x * 1e3); }

  var CALCS = [
    { id: "mol", icon: "scale", title: "Molarity & mass", desc: "How much powder to weigh for a solution.",
      fields: [["mw", "Molecular weight (g/mol)", null, 58.44], ["c", "Concentration", CONC, 1, "M"], ["v", "Final volume", VOL, 100, "mL"]],
      run: function (f) { var g = f.c * f.v * f.mw; return "Weigh <b>" + fmt(g, MASS) + "</b><small>Dissolve in a little less than " + fmt(f.v, VOL) + ", then make up to volume.</small>"; },
      work: function (f) { return ["mass = concentration × volume × molecular weight",
        "mass = " + said(f, "c") + " × " + said(f, "v") + " × " + num(f.mw) + " g/mol",
        "mass = " + fmt(f.c * f.v * f.mw, MASS),
        "Converted to moles per litre and litres first, so the result comes out in grams."]; } },

    { id: "dil", icon: "buffer", title: "Dilution (C₁V₁ = C₂V₂)", desc: "Solve for whichever one of the four you do not know.",
      fields: [["solve", "Solve for", [["V₁ — volume of stock to take", "v1"], ["C₁ — stock concentration", "c1"], ["C₂ — final concentration", "c2"], ["V₂ — final volume", "v2"]], 0, null, "select"],
        ["c1", "Stock concentration (C₁)", CONC, 10, "mM"], ["v1", "Volume of stock (V₁)", VOL, 100, "µL"],
        ["c2", "Final concentration (C₂)", CONC, 1, "mM"], ["v2", "Final volume (V₂)", VOL, 1, "mL"]],
      ignore: function (v) { return v.solve; },
      run: function (f) {
        var s = f.solve;
        if (s === "v1") {
          if (f.c2 >= f.c1) return bad("The final concentration has to be lower than the stock.");
          var v1 = f.c2 * f.v2 / f.c1;
          return "Take <b>" + fmt(v1, VOL) + "</b> of stock, add <b>" + fmt(f.v2 - v1, VOL) + "</b> of diluent<small>Dilution factor " + num(f.c1 / f.c2) + "×. Make up to the mark at the end rather than adding the diluent first.</small>";
        }
        if (s === "c1") { var c1 = f.c2 * f.v2 / f.v1; return "Stock must be <b>" + fmt(c1, CONC) + "</b><small>That is a " + num(c1 / f.c2) + "× stock.</small>"; }
        if (s === "c2") { var c2 = f.c1 * f.v1 / f.v2; return "Final concentration <b>" + fmt(c2, CONC) + "</b><small>A " + num(f.c1 / c2) + "× dilution.</small>"; }
        var v2 = f.c1 * f.v1 / f.c2;
        if (v2 < f.v1) return bad("That would need a final volume smaller than the stock you are adding.");
        return "Make up to <b>" + fmt(v2, VOL) + "</b><small>so add " + fmt(v2 - f.v1, VOL) + " of diluent to " + fmt(f.v1, VOL) + " of stock.</small>";
      },
      work: function (f) {
        var s = f.solve, L = { v1: "V₁ = C₂V₂ ÷ C₁", c1: "C₁ = C₂V₂ ÷ V₁", c2: "C₂ = C₁V₁ ÷ V₂", v2: "V₂ = C₁V₁ ÷ C₂" }[s];
        var sub = { v1: "V₁ = (" + said(f, "c2") + " × " + said(f, "v2") + ") ÷ " + said(f, "c1"),
                    c1: "C₁ = (" + said(f, "c2") + " × " + said(f, "v2") + ") ÷ " + said(f, "v1"),
                    c2: "C₂ = (" + said(f, "c1") + " × " + said(f, "v1") + ") ÷ " + said(f, "v2"),
                    v2: "V₂ = (" + said(f, "c1") + " × " + said(f, "v1") + ") ÷ " + said(f, "c2") }[s];
        var ans = { v1: fmt(f.c2 * f.v2 / f.c1, VOL), c1: fmt(f.c2 * f.v2 / f.v1, CONC),
                    c2: fmt(f.c1 * f.v1 / f.v2, CONC), v2: fmt(f.c1 * f.v1 / f.c2, VOL) }[s];
        var cancels = s === "v1" || s === "v2" ? "The concentration units cancel, leaving a volume." : "The volume units cancel, leaving a concentration.";
        return ["C₁V₁ = C₂V₂, rearranged: " + L, sub, "= " + ans,
          cancels + " Mix the units if you like — millilitres with litres, mM with M — the conversion is done for you before dividing."];
      } },

    { id: "a260", icon: "helix", title: "Nucleic acid from A₂₆₀", desc: "Concentration from a spectrophotometer reading, with the purity check.",
      fields: [["a260", "A₂₆₀ reading", null, 0.35], ["a280", "A₂₈₀ reading", null, 0.19],
        ["df", "Dilution factor (1 if undiluted)", null, 50],
        ["kind", "Sample", [["Double-stranded DNA (50)", "50"], ["Single-stranded DNA (33)", "33"], ["RNA (40)", "40"], ["Oligonucleotide (33)", "33o"]], 0, null, "select"],
        ["vol", "Sample volume (µL, optional)", null, 0, null, "opt"]],
      run: function (f) {
        var factor = parseFloat(f.kind), isRNA = f.kind === 40;
        var ugml = f.a260 * factor * f.df;          // µg/mL, numerically the same as ng/µL
        var ratio = f.a280 > 0 ? f.a260 / f.a280 : 0;
        var want = isRNA ? 2.0 : 1.8;
        var h = "<b>" + num(ugml) + " ng/µL</b> (" + num(ugml) + " µg/mL)";
        if (f.vol > 0) h += " · total <b>" + num(ugml * f.vol / 1000) + " µg</b>";
        h += "<small>";
        if (ratio) {
          var verdict = ratio < want - 0.15
            ? "below " + want.toFixed(1) + ": protein or phenol is likely carried over, so clean it up before anything enzymatic"
            : ratio > want + 0.25
              ? "above " + want.toFixed(1) + ": for DNA this usually means RNA is present"
              : "about right for " + (isRNA ? "RNA" : "DNA");
          h += "A₂₆₀/A₂₈₀ = <b>" + ratio.toFixed(2) + "</b> — " + verdict + ". ";
        }
        if (f.a260 > 1 || f.a260 < 0.1) h += "<b>The reading is outside 0.1–1.0, where the instrument is linear.</b> Dilute (or concentrate) the sample and read it again, because this number is not trustworthy as it stands. ";
        h += "A₂₆₀/A₂₈₀ reports protein; it says nothing about whether the DNA is fragmented, and nothing about salt or guanidine, which need A₂₆₀/A₂₃₀.</small>";
        return h;
      },
      work: function (f) {
        var factor = parseFloat(f.kind);
        return ["concentration (µg/mL) = A₂₆₀ × factor × dilution factor",
          "concentration = " + num(f.a260) + " × " + factor + " × " + num(f.df),
          "concentration = " + num(f.a260 * factor * f.df) + " µg/mL, which is the same number in ng/µL",
          "The factor is how much of that sample gives A₂₆₀ = 1 in a 1 cm path: 50 µg/mL for double-stranded DNA, 33 for single-stranded DNA and oligos, 40 for RNA."];
      } },

    { id: "pct", icon: "buffer", title: "Percentage solutions (w/v, v/v)", desc: "How much solute for a % solution of any volume.",
      fields: [["kind", "Type", [["w/v — grams per 100 mL", "wv"], ["v/v — mL per 100 mL", "vv"]], 0, null, "select"],
        ["p", "Percentage (%)", null, 10], ["v", "Final volume", VOL, 500, "mL"]],
      run: function (f) {
        var amt = f.p * (f.v * 1e3) / 100;            // grams, or mL for v/v
        if (f.kind === "wv") return "Weigh <b>" + num(amt) + " g</b> and make up to <b>" + fmt(f.v, VOL) + "</b><small>w/v is defined as grams per 100 mL of final solution, not per 100 mL of solvent, so dissolve first and make up to the mark.</small>";
        return "Measure <b>" + num(amt) + " mL</b> and make up to <b>" + fmt(f.v, VOL) + "</b><small>with " + num(f.v * 1e3 - amt) + " mL of diluent. For anything that gives off heat when mixed, such as acid, add the solute to the water and never the other way round.</small>";
      },
      work: function (f) {
        var unit = f.kind === "wv" ? "g" : "mL";
        return [(f.kind === "wv" ? "grams" : "millilitres") + " = % × final volume in mL ÷ 100",
          "= " + num(f.p) + " × " + num(f.v * 1e3) + " mL ÷ 100" + (f.$ && f.$.v && f.$.v.u !== "mL" ? "   (" + said(f, "v") + " is " + num(f.v * 1e3) + " mL)" : ""),
          "= " + num(f.p * (f.v * 1e3) / 100) + " " + unit];
      } },

    { id: "xfold", icon: "scale", title: "Stock to working (10× → 1×)", desc: "Diluting a buffer stock down to its working strength.",
      fields: [["s", "Stock strength (×)", null, 10], ["w", "Working strength (×)", null, 1], ["v", "Volume to make", VOL, 1, "L"]],
      run: function (f) {
        if (f.w >= f.s) return bad("The working strength has to be lower than the stock.");
        var take = f.v * f.w / f.s;
        return "Take <b>" + fmt(take, VOL) + "</b> of " + num(f.s) + "× stock, add <b>" + fmt(f.v - take, VOL) + "</b> of water<small>A " + num(f.s / f.w) + "× dilution. For TAE, TBE, PBS and SDS running buffer this is the whole calculation.</small>";
      },
      work: function (f) { var take = f.v * f.w / f.s; return ["stock volume = final volume × working strength ÷ stock strength",
        "= " + said(f, "v") + " × " + num(f.w) + " ÷ " + num(f.s),
        "= " + fmt(take, VOL) + " of stock, topped up with " + fmt(f.v - take, VOL) + " of water"]; } },

    { id: "pri", icon: "primer", title: "Primer resuspension", desc: "Make a 100 µM stock and 10 µM working primer from the nmol on the tube.",
      fields: [["n", "Amount on the tube (nmol)", null, 25], ["s", "Stock concentration (µM)", null, 100], ["w", "Working concentration (µM)", null, 10], ["wv", "Working volume to make (µL)", null, 100]],
      run: function (f) { var vol = f.n / f.s * 1e3, take = f.w * f.wv / f.s; return "Add <b>" + num(vol) + " µL</b> water or TE → " + num(f.s) + " µM stock<small>Working " + num(f.w) + " µM: " + num(take) + " µL stock + " + num(f.wv - take) + " µL water. Spin the tube before opening; vortex and leave 10 min to dissolve.</small>"; },
      work: function (f) { return ["volume = nmol ÷ µM × 1000, because 1 nmol in 1 µL is 1000 µM",
        "= " + num(f.n) + " ÷ " + num(f.s) + " × 1000 = " + num(f.n / f.s * 1e3) + " µL",
        "then C₁V₁ = C₂V₂ for the working dilution: " + num(f.w * f.wv / f.s) + " µL stock in " + num(f.wv) + " µL"]; } },

    { id: "dna", icon: "helix", title: "DNA: ng ↔ pmol ↔ copies", desc: "Convert DNA mass to moles and number of molecules.",
      fields: [["ng", "Amount (ng)", null, 100], ["bp", "Length (bp or nt)", null, 3000], ["t", "Type", [["double-stranded", 1], ["single-stranded", 2]], 1, null, "select"]],
      run: function (f) { var mw = f.t === 2 ? f.bp * 308.97 + 18.02 : f.bp * 617.96 + 36.04, pmol = f.ng * 1e3 / mw; return "<b>" + num(pmol) + " pmol</b> · <b>" + sci(pmol * 1e-12 * NA) + "</b> copies<small>MW ≈ " + Math.round(mw).toLocaleString("en-IN") + " g/mol</small>"; },
      work: function (f) { var mw = f.t === 2 ? f.bp * 308.97 + 18.02 : f.bp * 617.96 + 36.04;
        return [(f.t === 2 ? "MW = 308.97 × nt + 18.02" : "MW = 617.96 × bp + 36.04") + " = " + Math.round(mw).toLocaleString("en-IN") + " g/mol",
          "pmol = ng × 1000 ÷ MW = " + num(f.ng) + " × 1000 ÷ " + Math.round(mw) + " = " + num(f.ng * 1e3 / mw) + " pmol",
          "copies = pmol × 10⁻¹² × Avogadro (6.022 × 10²³)"]; } },

    { id: "lig", icon: "link", title: "Ligation insert amount", desc: "Insert ng for a chosen insert:vector molar ratio.",
      fields: [["vbp", "Vector length (bp)", null, 3000], ["ibp", "Insert length (bp)", null, 1000], ["vng", "Vector amount (ng)", null, 50], ["r", "Insert : vector ratio", null, 3]],
      run: function (f) { var ing = f.vng * (f.ibp / f.vbp) * f.r; return "Use <b>" + num(ing) + " ng</b> insert<small>with " + num(f.vng) + " ng vector at " + num(f.r) + ":1 (molar). Common ratios: 3:1 for most inserts, 5:1 for short inserts, 1:1 for large ones.</small>"; },
      work: function (f) { return ["insert ng = vector ng × (insert bp ÷ vector bp) × ratio",
        "= " + num(f.vng) + " × (" + num(f.ibp) + " ÷ " + num(f.vbp) + ") × " + num(f.r),
        "= " + num(f.vng * (f.ibp / f.vbp) * f.r) + " ng"]; } },

    { id: "ta", icon: "thermometer", title: "Annealing temperature", desc: "PCR annealing temperature from primer Tm and product.",
      fields: [["tf", "Forward primer Tm (°C)", null, 60], ["tr", "Reverse primer Tm (°C)", null, 59], ["len", "Product length (bp)", null, 500], ["gc", "Product GC (%)", null, 50]],
      run: function (f) { var tmp = 81.5 + 16.6 * Math.log10(0.05) + 0.41 * f.gc - 675 / f.len, lo = Math.min(f.tf, f.tr), ta = 0.3 * lo + 0.7 * tmp - 14.9; return "Anneal at <b>" + ta.toFixed(1) + " °C</b><small>Simple rule: " + (lo - 5).toFixed(1) + " °C (lower primer Tm − 5). Run a gradient PCR around these if unsure." + (Math.abs(f.tf - f.tr) > 5 ? " Primer Tm values differ by more than 5 °C; consider redesigning." : "") + "</small>"; },
      work: function (f) { var tmp = 81.5 + 16.6 * Math.log10(0.05) + 0.41 * f.gc - 675 / f.len, lo = Math.min(f.tf, f.tr);
        return ["product Tm = 81.5 + 16.6·log[Na⁺] + 0.41·GC − 675/length, at 50 mM Na⁺",
          "= 81.5 + 16.6 × log(0.05) + 0.41 × " + num(f.gc) + " − 675 ÷ " + num(f.len) + " = " + tmp.toFixed(1) + " °C",
          "Rychlik: Ta = 0.3 × Tm(primer) + 0.7 × Tm(product) − 14.9",
          "= 0.3 × " + num(lo) + " + 0.7 × " + tmp.toFixed(1) + " − 14.9 = " + (0.3 * lo + 0.7 * tmp - 14.9).toFixed(1) + " °C"]; } },

    { id: "mix", icon: "dish", title: "PCR master mix", desc: "Volumes for n reactions with extra to cover pipetting loss.",
      fields: [["n", "Number of reactions", null, 10], ["vol", "Reaction volume (µL)", null, 25], ["tpl", "Template per reaction (µL)", null, 1, null, "opt"], ["ex", "Extra (%)", null, 10], ["mg", "Extra MgCl₂ (mM, 0 if buffer has it)", null, 0, null, "opt"]],
      run: function (f) {
        var m = f.n * (1 + f.ex / 100), V = f.vol;
        var rows = [["10× PCR buffer", V / 10], ["dNTP mix, 10 mM each", V * 0.2 / 10], ["Forward primer, 10 µM", V * 0.5 / 10], ["Reverse primer, 10 µM", V * 0.5 / 10], ["Taq polymerase (5 U/µL)", V / 25 * 0.25]];
        if (f.mg > 0) rows.splice(1, 0, ["MgCl₂, 25 mM stock", V * f.mg / 25]);
        var used = rows.reduce(function (s, r) { return s + r[1]; }, 0) + f.tpl, water = V - used;
        if (water < 0) return bad("The components already exceed the reaction volume. Reduce the template or the added MgCl₂.");
        rows.push(["Nuclease-free water", water]);
        return '<div class="scroll"><table class="t"><tr><th>Component</th><th>Per reaction</th><th>Master mix (×' + num(m) + ")</th></tr>" + rows.map(function (r) { return "<tr><td>" + r[0] + '</td><td class="n">' + num(r[1]) + ' µL</td><td class="n"><b>' + num(r[1] * m) + " µL</b></td></tr>"; }).join("") + '<tr><td>Template (add separately)</td><td class="n">' + num(f.tpl) + ' µL</td><td class="n">—</td></tr></table></div><small>Final: 1× buffer, 0.2 mM each dNTP, 0.5 µM each primer, 1.25 U Taq per 25 µL' + (f.mg > 0 ? ", plus " + num(f.mg) + " mM added MgCl₂" : "") + ". Aliquot " + num(V - f.tpl) + " µL mix per tube, then add template. Check your enzyme's own protocol.</small>";
      },
      work: function (f) { return ["Each component is a C₁V₁ = C₂V₂ dilution into the reaction volume.",
        "Buffer: 10× into 1× means one tenth of " + num(f.vol) + " µL = " + num(f.vol / 10) + " µL",
        "dNTPs: 10 mM → 0.2 mM means " + num(f.vol) + " × 0.2 ÷ 10 = " + num(f.vol * 0.2 / 10) + " µL",
        "Master mix multiplier = reactions × (1 + extra%) = " + num(f.n) + " × " + num(1 + f.ex / 100) + " = " + num(f.n * (1 + f.ex / 100)) + "",
        "Water makes the volume up to " + num(f.vol) + " µL; it is whatever is left over."]; } },

    { id: "rcf", icon: "spin", title: "Centrifuge: rpm ↔ × g", desc: "Convert between speed and force for your rotor.",
      fields: [["r", "Rotor radius (cm)", null, 8.5], ["rpm", "Speed (rpm)", null, 13000]],
      run: function (f) { var g = 1.118e-5 * f.r * f.rpm * f.rpm; return "<b>" + Math.round(g).toLocaleString("en-IN") + " × g</b><small>For " + num(f.r) + " cm, 10,000 × g needs " + Math.round(Math.sqrt(10000 / (1.118e-5 * f.r))).toLocaleString("en-IN") + " rpm. A protocol in × g is the one to follow: rpm means different forces in different rotors.</small>"; },
      work: function (f) { return ["RCF = 1.118 × 10⁻⁵ × radius in cm × rpm²",
        "= 1.118 × 10⁻⁵ × " + num(f.r) + " × " + num(f.rpm) + "²",
        "= " + Math.round(1.118e-5 * f.r * f.rpm * f.rpm).toLocaleString("en-IN") + " × g"]; } },

    { id: "aga", icon: "gel", title: "Agarose gel", desc: "Agarose and buffer for a gel of any % and volume.",
      fields: [["p", "Agarose (%)", null, 1], ["v", "Gel volume (mL)", null, 50], ["x", "Stock buffer (×, e.g. 50 for 50× TAE)", null, 50]],
      run: function (f) { var g = f.p * f.v / 100, stock = f.v / f.x; return "<b>" + num(g) + " g</b> agarose in <b>" + num(f.v) + " mL</b> 1× buffer<small>Make 1× buffer: " + num(stock) + " mL of " + num(f.x) + "× stock + " + num(f.v - stock) + " mL water. Microwave until clear, cool to ~55 °C, add stain, pour.</small>"; },
      work: function (f) { return ["agarose = % × volume in mL ÷ 100 = " + num(f.p) + " × " + num(f.v) + " ÷ 100 = " + num(f.p * f.v / 100) + " g",
        "1× buffer from " + num(f.x) + "× stock: " + num(f.v) + " ÷ " + num(f.x) + " = " + num(f.v / f.x) + " mL of stock, made up to " + num(f.v) + " mL"]; } }
  ];

  function field(c, fd) {
    var id = "cl_" + c.id + "_" + fd[0], units = fd[2], def = fd[3];
    if (fd[5] === "select") {
      return '<div style="grid-column:1/-1"><label class="l" for="' + id + '">' + fd[1] + '</label><select class="in" id="' + id + '">' +
        units.map(function (u, i) { return '<option value="' + esc(String(u[1])) + '"' + (i === def ? " selected" : "") + ">" + esc(u[0]) + "</option>"; }).join("") + "</select></div>";
    }
    return '<div id="' + id + '_w"><label class="l" for="' + id + '">' + fd[1] + '</label><div class="unit"><input class="in" id="' + id + '" type="number" inputmode="decimal" step="any" min="0" value="' + def + '">' +
      (units ? '<select class="in" id="' + id + '_u" aria-label="unit">' + units.map(function (u) { return "<option" + (u[0] === fd[4] ? " selected" : "") + ' value="' + u[1] + '">' + u[0] + "</option>"; }).join("") + "</select>" : "") + "</div></div>";
  }

  function read(c) {
    var v = {}, ok = true, raw = {};
    // selects first, because one of them may decide which number is not needed
    c.fields.forEach(function (fd) {
      if (fd[5] !== "select") return;
      var raw = $("cl_" + c.id + "_" + fd[0]).value;
      v[fd[0]] = raw !== "" && !isNaN(raw) ? +raw : raw;
    });
    var skip = c.ignore ? c.ignore(v) : null;
    c.fields.forEach(function (fd) {
      if (fd[5] === "select") return;
      var el = $("cl_" + c.id + "_" + fd[0]), x = parseFloat(el.value);
      var optional = fd[5] === "opt" || fd[0] === skip;
      $("cl_" + c.id + "_" + fd[0] + "_w").classList.toggle("off", fd[0] === skip);
      el.disabled = fd[0] === skip;
      if (optional) { if (!isFinite(x) || x < 0) x = 0; }
      else if (!(x > 0)) ok = false;
      var u = $("cl_" + c.id + "_" + fd[0] + "_u");
      v[fd[0]] = x * (u ? +u.value : 1);
      // the working is written in the units the student typed, not in base units: someone
      // who entered 1 mM should not have to recognise themselves in "0.001 M"
      raw[fd[0]] = { n: x, u: u ? u.options[u.selectedIndex].text : "" };
    });
    v.$ = raw;
    return ok ? v : null;
  }

  var opened = {};   // which calculators have their working showing
  var last = {};     // the last answer rendered, so an event that changes nothing rebuilds nothing
  function update(c) {
    var v = read(c), el = $("cl_" + c.id + "_ans");
    var d = el.querySelector("details");
    if (d) opened[c.id] = d.open;
    if (!v) { var m = '<span class="note">Enter a positive number in every box.</span>';
      if (last[c.id] !== m) { last[c.id] = m; el.innerHTML = m; } return; }
    var out = c.run(v), steps = c.work ? c.work(v) : null;
    if (out.indexOf("errline") >= 0) steps = null;   // no working for an answer that does not exist
    var html = out + (steps
      ? '<details class="work"' + (opened[c.id] ? " open" : "") + '><summary>Show the working</summary><ol>' + steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol></details>"
      : "");
    // Tapping "Show the working" just after editing a box blurs that box, which fires change,
    // which used to rebuild this panel and undo the tap. Nothing has changed, so build nothing.
    if (last[c.id] === html) return;
    last[c.id] = html;
    el.innerHTML = html;
    var nd = el.querySelector("details");
    if (nd) nd.addEventListener("toggle", function () { opened[c.id] = nd.open; });
  }

  K.views.calc = {
    init: function () {
      $("calcGrid").innerHTML = CALCS.map(function (c) {
        return '<div class="card calc" id="calc_' + c.id + '"><h3><span class="ci" data-ic="' + c.icon + '"></span>' + esc(c.title) + '</h3><p class="note" style="margin:4px 0 0">' + esc(c.desc) + '</p><div class="f">' + c.fields.map(function (fd) { return field(c, fd); }).join("") + '</div><div class="ans" id="cl_' + c.id + '_ans" aria-live="polite"></div></div>';
      }).join("");
      K.fillIcons($("calcGrid"));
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
