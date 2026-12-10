// Koshika sequence toolkit: parsing, composition, translation, ORFs, restriction sites, export.
(function () {
  "use strict";
  var COMP = { A: "T", T: "A", G: "C", C: "G", U: "A", R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K", B: "V", V: "B", D: "H", H: "D", N: "N" };
  var CODON = {};
  (function () {
    var b = "TCAG", aa = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG", i = 0;
    for (var x = 0; x < 4; x++) for (var y = 0; y < 4; y++) for (var z = 0; z < 4; z++) CODON[b[x] + b[y] + b[z]] = aa[i++];
  })();
  var AA_MASS = { A: 71.0788, R: 156.1875, N: 114.1038, D: 115.0886, C: 103.1388, E: 129.1155, Q: 128.1307, G: 57.0519, H: 137.1411, I: 113.1594, L: 113.1594, K: 128.1741, M: 131.1926, F: 147.1766, P: 97.1167, S: 87.0782, T: 101.1051, W: 186.2132, Y: 163.1760, V: 99.1326 };
  var ENZ = [["EcoRI", "GAATTC", 1], ["BamHI", "GGATCC", 1], ["HindIII", "AAGCTT", 1], ["NotI", "GCGGCCGC", 2], ["XhoI", "CTCGAG", 1], ["NdeI", "CATATG", 2], ["NcoI", "CCATGG", 1], ["SalI", "GTCGAC", 1], ["PstI", "CTGCAG", 5], ["SmaI", "CCCGGG", 3], ["KpnI", "GGTACC", 5], ["SacI", "GAGCTC", 5], ["XbaI", "TCTAGA", 1], ["SpeI", "ACTAGT", 1], ["EcoRV", "GATATC", 3], ["BglII", "AGATCT", 1], ["NheI", "GCTAGC", 1], ["ApaI", "GGGCCC", 5], ["ClaI", "ATCGAT", 2], ["MluI", "ACGCGT", 1]];

  function parse(text) {
    text = String(text || "").replace(/\r/g, "");
    var records = [];
    if (/^\s*LOCUS\s/m.test(text) && /^ORIGIN/m.test(text)) {
      text.split(/^\/\/\s*$/m).forEach(function (block) {
        if (!/ORIGIN/.test(block)) return;
        var name = (block.match(/^LOCUS\s+(\S+)/m) || [])[1] || "sequence";
        var def = (block.match(/^DEFINITION\s+([\s\S]*?)\n\S/m) || [])[1] || "";
        var seq = block.split(/^ORIGIN.*$/m)[1] || "";
        records.push({ name: name, desc: def.replace(/\s+/g, " ").trim(), seq: clean(seq) });
      });
      if (records.length) return records;
    }
    if (/^\s*>/.test(text)) {
      var cur = null;
      text.split("\n").forEach(function (line) {
        if (line[0] === ">") { var h = line.slice(1).trim(); cur = { name: h.split(/\s+/)[0] || "sequence", desc: h.split(/\s+/).slice(1).join(" "), seq: "" }; records.push(cur); }
        else if (cur) cur.seq += clean(line);
      });
      return records.filter(function (r) { return r.seq; });
    }
    var s = clean(text);
    return s ? [{ name: "sequence", desc: "", seq: s }] : [];
  }
  function clean(s) { return String(s || "").toUpperCase().replace(/[^A-Z*]/g, ""); }
  function kind(seq) {
    var nuc = (seq.match(/[ACGTUN]/g) || []).length;
    return nuc / Math.max(1, seq.length) > 0.9 ? (seq.indexOf("U") >= 0 && seq.indexOf("T") < 0 ? "rna" : "dna") : "protein";
  }
  function complement(s) { var o = ""; for (var i = 0; i < s.length; i++) o += COMP[s[i]] || "N"; return o; }
  function revcomp(s) { return complement(s).split("").reverse().join(""); }
  function translate(s, frame) {
    s = s.replace(/U/g, "T"); var o = "";
    for (var i = frame || 0; i + 3 <= s.length; i += 3) o += CODON[s.substr(i, 3)] || "X";
    return o;
  }
  function counts(s) { var c = {}; for (var i = 0; i < s.length; i++) c[s[i]] = (c[s[i]] || 0) + 1; return c; }
  function gc(s) { var c = counts(s); return 100 * ((c.G || 0) + (c.C || 0) + (c.S || 0)) / Math.max(1, s.length); }
  function dnaMass(s) { // dsDNA approx g/mol
    var c = counts(s); var ss = (c.A || 0) * 313.21 + (c.T || 0) * 304.2 + (c.G || 0) * 329.21 + (c.C || 0) * 289.18 - 61.96;
    var r = revcomp(s), c2 = counts(r); var ss2 = (c2.A || 0) * 313.21 + (c2.T || 0) * 304.2 + (c2.G || 0) * 329.21 + (c2.C || 0) * 289.18 - 61.96;
    return ss + ss2;
  }
  function proteinMass(p) { var m = 18.015; for (var i = 0; i < p.length; i++) m += AA_MASS[p[i]] || 110; return m; }
  function gcWindow(s, w) {
    w = w || Math.max(20, Math.round(s.length / 60)); var out = [];
    for (var i = 0; i + w <= s.length; i += Math.max(1, Math.round(w / 2))) out.push({ pos: i + w / 2, gc: gc(s.substr(i, w)) });
    return out;
  }
  function orfs(s, minAa) {
    minAa = minAa || 50; var res = [];
    [["+", s], ["−", revcomp(s)]].forEach(function (st) {
      var seq = st[1];
      for (var f = 0; f < 3; f++) {
        var start = -1;
        for (var i = f; i + 3 <= seq.length; i += 3) {
          var cod = seq.substr(i, 3);
          if (start < 0 && cod === "ATG") start = i;
          if (start >= 0 && (cod === "TAA" || cod === "TAG" || cod === "TGA")) {
            var len = (i + 3 - start) / 3 - 1;
            if (len >= minAa) {
              var a = st[0] === "+" ? start + 1 : s.length - (i + 3) + 1, b = st[0] === "+" ? i + 3 : s.length - start;
              res.push({ strand: st[0], frame: f + 1, start: a, end: b, aa: len, protein: translate(seq.substring(start, i)) });
            }
            start = -1;
          }
        }
      }
    });
    return res.sort(function (x, y) { return y.aa - x.aa; });
  }
  function sites(s) {
    return ENZ.map(function (e) {
      var pos = [], i = s.indexOf(e[1]);
      while (i >= 0) { pos.push(i + e[2]); i = s.indexOf(e[1], i + 1); }
      return { name: e[0], site: e[1], cuts: pos };
    });
  }
  function fasta(name, seq) { var o = ">" + name + "\n"; for (var i = 0; i < seq.length; i += 70) o += seq.substr(i, 70) + "\n"; return o; }
  function genbank(name, seq, desc) {
    var k = kind(seq), L = seq.length;
    var o = "LOCUS       " + (name || "seq").slice(0, 16).padEnd(16) + " " + String(L).padStart(11) + (k === "protein" ? " aa            " : " bp    DNA     ") + "linear   UNA " + new Date().toISOString().slice(0, 10) + "\n";
    o += "DEFINITION  " + (desc || name || "") + "\nSOURCE      Koshika export\nORIGIN\n";
    var low = seq.toLowerCase();
    for (var i = 0; i < L; i += 60) {
      var line = String(i + 1).padStart(9) + " ";
      for (var j = 0; j < 60 && i + j < L; j += 10) line += low.substr(i + j, 10) + " ";
      o += line.trimEnd() + "\n";
    }
    return o + "//\n";
  }
  function colour(seq) {
    return seq.replace(/[ACGT]/g, function (b) { return '<span class="s' + b + '">' + b + "</span>"; });
  }
  // One shared example, so the Workbench, Primer Studio and Protein Properties all
  // analyse exactly the same sequence and can be checked against each other.
  var GFP = ">GFP Aequorea victoria green fluorescent protein\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACCTACGGCAAGCTGACCCTGAAGTTCATCTGCACCACCGGCAAGCTGCCCGTGCCCTGGCCCACCCTCGTGACCACCCTGACCTACGGCGTGCAGTGCTTCAGCCGCTACCCCGACCACATGAAGCAGCACGACTTCTTCAAGTCCGCCATGCCCGAAGGCTACGTCCAGGAGCGCACCATCTTCTTCAAGGACGACGGCAACTACAAGACCCGCGCCGAGGTGAAGTTCGAGGGCGACACCCTGGTGAACCGCATCGAGCTGAAGGGCATCGACTTCAAGGAGGACGGCAACATCCTGGGGCACAAGCTGGAGTACAACTACAACAGCCACAACGTCTATATCATGGCCGACAAGCAGAAGAACGGCATCAAGGTGAACTTCAAGATCCGCCACAACATCGAGGACGGCAGCGTGCAGCTCGCCGACCACTACCAGCAGAACACCCCCATCGGCGACGGCCCCGTGCTGCTGCCCGACAACCACTACCTGAGCACCCAGTCCGCCCTGAGCAAAGACCCCAACGAGAAGCGCGATCACATGGTCCTGCTGGAGTTCGTGACCGCCGCCGGGATCACTCTCGGCATGGACGAGCTGTACAAGTAA";

  window.Seq = { GFP: GFP, parse: parse, clean: clean, kind: kind, complement: complement, revcomp: revcomp, translate: translate, counts: counts, gc: gc, dnaMass: dnaMass, proteinMass: proteinMass, gcWindow: gcWindow, orfs: orfs, sites: sites, fasta: fasta, genbank: genbank, colour: colour, ENZ: ENZ };
})();
