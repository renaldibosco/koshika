/* Online specificity check with NCBI Primer-BLAST (needs internet).
   Sends the template and the chosen primer pair, waits for the result, and reports
   which genes the pair could copy besides the intended one. */
(function (root) {
  "use strict";
  var BASE = "https://www.ncbi.nlm.nih.gov/tools/primer-blast/primertool.cgi";
  // Primer-BLAST's own default form values (captured from the NCBI page)
  var DEFAULTS = "PRIMER5_START=&PRIMER5_END=&PRIMER3_START=&PRIMER3_END=&PRIMER_PRODUCT_MIN=70&PRIMER_PRODUCT_MAX=1000&PRIMER_NUM_RETURN=10&PRIMER_MIN_TM=57.0&PRIMER_OPT_TM=60.0&PRIMER_MAX_TM=63.0&PRIMER_MAX_DIFF_TM=3&PRIMER_ON_SPLICE_SITE=0&SPLICE_SITE_OVERLAP_5END=7&SPLICE_SITE_OVERLAP_3END=4&SPLICE_SITE_OVERLAP_3END_MAX=8&MIN_INTRON_SIZE=1000&MAX_INTRON_SIZE=1000000&SEARCH_SPECIFIC_PRIMER=on&SEARCHMODE=0&CUSTOM_DB=&ALLOW_NO_ORGANISM=&ORG_DBS=&ORGANISM_INCLUDES=&ORGANISM_EXCLUDES=&slctOrg=&ENTREZ_QUERY=&TOTAL_PRIMER_SPECIFICITY_MISMATCH=1&PRIMER_3END_SPECIFICITY_MISMATCH=1&MISMATCH_REGION_LENGTH=5&TOTAL_MISMATCH_IGNORE=6&MAX_TARGET_SIZE=4000&SHOW_SVIEWER=on&HITSIZE=50000&UNGAPPED_BLAST=on&EVALUE=30000&WORD_SIZE=7&MAX_CANDIDATE_PRIMER=500&NUM_TARGETS=20&NUM_TARGETS_WITH_PRIMERS=1000&MAX_TARGET_PER_TEMPLATE=100&PRODUCT_MIN_TM=&PRODUCT_OPT_TM=&PRODUCT_MAX_TM=&PRIMER_MIN_SIZE=15&PRIMER_OPT_SIZE=20&PRIMER_MAX_SIZE=25&PRIMER_MIN_GC=20.0&PRIMER_MAX_GC=80.0&GC_CLAMP=0&POLYX=5&PRIMER_MAX_END_STABILITY=9&PRIMER_MAX_END_GC=5&PRIMER_MAX_TEMPLATE_MISPRIMING_TH=40.00&PRIMER_PAIR_MAX_TEMPLATE_MISPRIMING_TH=70.00&PRIMER_MAX_SELF_ANY_TH=45.0&PRIMER_MAX_SELF_END_TH=35.0&PRIMER_PAIR_MAX_COMPL_ANY_TH=45.0&PRIMER_PAIR_MAX_COMPL_END_TH=35.0&PRIMER_MAX_HAIRPIN_TH=24.0&PRIMER_MAX_TEMPLATE_MISPRIMING=12.00&PRIMER_PAIR_MAX_TEMPLATE_MISPRIMING=24.00&SELF_ANY=8.00&SELF_END=3.00&PRIMER_PAIR_MAX_COMPL_ANY=8.00&PRIMER_PAIR_MAX_COMPL_END=3.00&EXCLUDED_REGIONS=&OVERLAP=&OVERLAP_5END=7&OVERLAP_3END=4&MONO_CATIONS=50.0&DIVA_CATIONS=1.5&CON_DNTPS=0.6&SALT_FORMULAR=1&TM_METHOD=1&CON_ANEAL_OLIGO=50.0&PRIMER_MISPRIMING_LIBRARY=AUTO&LOW_COMPLEXITY_FILTER=on&PRIMER_INTERNAL_OLIGO_MIN_SIZE=18&PRIMER_INTERNAL_OLIGO_OPT_SIZE=20&PRIMER_INTERNAL_OLIGO_MAX_SIZE=27&PRIMER_INTERNAL_OLIGO_MIN_TM=57.0&PRIMER_INTERNAL_OLIGO_OPT_TM=60.0&PRIMER_INTERNAL_OLIGO_MAX_TM=63.0&PRIMER_INTERNAL_OLIGO_MIN_GC=20.0&PRIMER_INTERNAL_OLIGO_OPT_GC_PERCENT=50&PRIMER_INTERNAL_OLIGO_MAX_GC=80.0&LINK_LOC=&SVIEWER_DATA_KEY=&CMD=request&NUM_DIFFS=0&NUM_OPTS_DIFFS=0";

  var ORGANISMS = [
    ["Homo sapiens (taxid:9606)", "Human"],
    ["Mus musculus (taxid:10090)", "Mouse"],
    ["Rattus norvegicus (taxid:10116)", "Rat"],
    ["Escherichia coli (taxid:562)", "E. coli"],
    ["Bacteria (taxid:2)", "All bacteria"],
    ["Saccharomyces cerevisiae (taxid:4932)", "Yeast"],
    ["Arabidopsis thaliana (taxid:3702)", "Arabidopsis"],
    ["Oryza sativa (taxid:4530)", "Rice"],
    ["Gallus gallus (taxid:9031)", "Chicken"],
    ["Danio rerio (taxid:7955)", "Zebrafish"],
    ["Viruses (taxid:10239)", "Viruses"]
  ];
  var DATABASES = [
    ["refseq_mrna", "RefSeq mRNA (genes, cDNA, qPCR)"],
    ["refseq_representative_genomes", "RefSeq reference genomes (genomic DNA)"],
    ["core_nt", "core_nt (broad, any organism)"]
  ];

  function enc(s) { return encodeURIComponent(s).replace(/%20/g, "+"); }

  function textOf(html) {
    return html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;?/g, " ").replace(/&gt;/g, ">").replace(/&lt;/g, "<")
      .replace(/&amp;/g, "&").replace(/\s+/g, " ");
  }

  function jobKey(html) { var m = html.match(/job_key=([A-Za-z0-9_\-]+)/); return m ? m[1] : null; }

  // Mismatch strings look like "....T.A....": every non-dot letter is a mismatch.
  function mm(s) { var n = 0; for (var i = 0; i < s.length; i++) if (s[i] !== ".") n++; return n; }
  function mm3(s) { return mm(s.slice(-5)); }

  // Parse a finished Primer-BLAST page for the first (our) primer pair.
  function parseResult(html) {
    var t = textOf(html);
    if (/No primers were found|no target templates were found/i.test(t) && t.indexOf("Products on") < 0)
      return { error: "Primer-BLAST found no matching target for this template. Check the organism and database." };
    var start = t.indexOf("Products on intended targets");
    if (start < 0) {
      var e = t.match(/(Error[^.]{0,200}\.)/i);
      return { error: e ? e[1] : "Could not read the Primer-BLAST result." };
    }
    var body = t.slice(start);
    var end = body.search(/Primer pair 2 |Products on target templates|Follow NCBI/);
    if (end > 0) body = body.slice(0, end);
    function section(name) {
      var i = body.indexOf(name); if (i < 0) return "";
      var rest = body.slice(i + name.length);
      var j = rest.search(/Products on (intended|allowed|potentially)/);
      return j >= 0 ? rest.slice(0, j) : rest;
    }
    function hits(s) {
      return s.split(" > ").slice(1).map(function (b) {
        var acc = b.split(" ")[0];
        var gene = (b.match(/\(([A-Za-z0-9\-\.]+)\)[^(]*?(, |product length)/) || b.match(/\(([A-Za-z0-9\-\.]+)\)/) || [])[1] || "";
        var desc = b.slice(acc.length + 1).split(" product length")[0].trim();
        var size = +((b.match(/product length = (\d+)/) || [])[1] || 0);
        var al = []; var re = /Template \d+ ([.ACGTN]+) \d+/g, m;
        while ((m = re.exec(b))) al.push(m[1]);
        return { acc: acc, gene: gene, desc: desc, size: size,
          fMis: al[0] != null ? mm(al[0]) : null, rMis: al[1] != null ? mm(al[1]) : null,
          f3: al[0] != null ? mm3(al[0]) : null, r3: al[1] != null ? mm3(al[1]) : null };
      });
    }
    var intended = hits(section("Products on intended targets"));
    var others = hits(section("Products on potentially unintended templates"));
    var genes = {}; intended.forEach(function (h) { if (h.gene) genes[h.gene] = 1; });
    var variants = others.filter(function (h) { return h.gene && genes[h.gene]; });
    var foreign = others.filter(function (h) { return !(h.gene && genes[h.gene]); });
    // Likely to copy: few mismatches on both primers and none (or one) near the 3' ends
    foreign.forEach(function (h) {
      h.likely = (h.fMis || 0) <= 2 && (h.rMis || 0) <= 2 && ((h.f3 || 0) + (h.r3 || 0)) <= 1;
    });
    var byGene = {};
    foreign.forEach(function (h) {
      var k = h.gene || h.acc, g = byGene[k];
      if (!g || (h.fMis + h.rMis) < (g.fMis + g.rMis)) byGene[k] = h;
    });
    var list = Object.keys(byGene).map(function (k) { return byGene[k]; })
      .sort(function (a, b) { return (b.likely - a.likely) || ((a.fMis + a.rMis) - (b.fMis + b.rMis)); });
    var risky = list.filter(function (h) { return h.likely; });
    return {
      intended: intended, variants: variants, others: list, risky: risky,
      targetGene: Object.keys(genes).join(", "),
      verdict: !intended.length ? "none" : risky.length ? "risky" : "specific"
    };
  }

  // transport(method, url, body, callback(status, text))
  function check(opts, transport, progress, done) {
    var params = DEFAULTS +
      "&INPUT_SEQUENCE=" + enc(">template\n" + opts.template) +
      "&PRIMER_LEFT_INPUT=" + enc(opts.forward) +
      "&PRIMER_RIGHT_INPUT=" + enc(opts.reverse) +
      "&PRIMER_SPECIFICITY_DATABASE=" + enc(opts.database || "refseq_mrna") +
      "&ORGANISM=" + enc(opts.organism || ORGANISMS[0][0]);
    var started = Date.now(), tries = 0, answeredTargets = false;
    function fail(msg) { done({ error: msg }); }
    function handle(status, html) {
      if (status === 0 || status >= 400) return fail(status === 0 ? "No internet connection (or NCBI is not reachable)." : "NCBI answered with error " + status + ".");
      var t = textOf(html);
      // Primer-BLAST asks which similar sequences are allowed targets: allow all of them (same gene)
      if (!answeredTargets && /USER_SEQLOC/.test(html) && /select all sequences/i.test(t)) {
        answeredTargets = true;
        progress("Template matches several records of the same gene; allowing them and continuing…");
        var form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
        var fields = [], re = /<input[^>]*>/g, m;
        while ((m = re.exec(form))) {
          var tag = m[0], name = (tag.match(/name="([^"]*)"/) || [])[1], val = (tag.match(/value="([^"]*)"/) || [])[1] || "";
          var type = ((tag.match(/type="([^"]*)"/) || [])[1] || "text").toLowerCase();
          if (!name) continue;
          if (type === "checkbox" && name !== "USER_SEQLOC") continue;
          fields.push(name + "=" + enc(val.replace(/&amp;/g, "&").replace(/&quot;/g, '"')));
        }
        return transport("POST", BASE, fields.join("&"), handle);
      }
      if (/Status Running|Status Queued|Time since submission/.test(t) && t.indexOf("Products on intended targets") < 0) {
        var key = jobKey(html) || check.key;
        if (key) check.key = key;
        if (Date.now() - started > 240000) return fail("NCBI is taking too long. Try again later, or open the check in the browser.");
        tries++;
        progress("Waiting for NCBI… " + Math.round((Date.now() - started) / 1000) + " s");
        return setTimeout(function () { transport("GET", BASE + "?job_key=" + check.key, null, handle); }, 5000);
      }
      if (t.indexOf("Products on") >= 0 || /No primers were found/i.test(t)) return done(parseResult(html));
      var k2 = jobKey(html);
      if (k2 && tries < 60) { check.key = k2; tries++; return setTimeout(function () { transport("GET", BASE + "?job_key=" + k2, null, handle); }, 4000); }
      fail("Could not read the NCBI answer.");
    }
    progress("Sending the primers to NCBI Primer-BLAST…");
    transport("POST", BASE, params, handle);
  }

  var api = { check: check, parseResult: parseResult, ORGANISMS: ORGANISMS, DATABASES: DATABASES, DEFAULTS: DEFAULTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NCBI = api;
})(this);
