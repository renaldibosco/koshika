// Koshika Microbe ID: take the 16S rRNA sequence a sequencing service sent back and say,
// honestly, how far it identifies the organism.
//
// The identity thresholds are Yarza et al. 2014 (Nat Rev Microbiol 12:635): 98.7% for
// species, 94.5% for genus, 86.5% family, 82.0% order, 78.5% class, 75.0% phylum. They are
// printed here because they are what a journal referee expects, not because they are exact:
// a 2025 reassessment of 19,556 type strains (Int J Syst Evol Microbiol 75:4) found the
// boundaries are overlapping ranges rather than clean cuts, and 16S is in any case too
// conserved to separate some close species. The page says all of that out loud, because a
// student who is told "98.7% = species" and nothing else will over-claim in a report.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  var URL_ = "https://blast.ncbi.nlm.nih.gov/Blast.cgi";
  // Searched against RefSeq rRNA sequences from type material, which is the right comparison
  // for naming an isolate: one named reference culture per species.
  //
  // Not against NCBI's "rRNA_typestrains/16S_ribosomal_RNA" database, which is the obvious
  // choice and the wrong one. Through the URL API that database is not on the fast path:
  // asked for an estimate on the same short query at the same moment, NCBI said 26,407
  // seconds for it and 30 seconds for core_nt. Searches against it sat WAITING for half an
  // hour and more and never came back. Restricting core_nt with an Entrez filter gives the
  // same set of records — the NR_ targeted-loci accessions — in about half a minute.
  var DB = "core_nt";
  var ENTREZ = 'biomol_rrna[PROP] AND sequence_from_type[Filter]';

  // Yarza et al. 2014, Table 1. Lowest rank the identity still supports.
  var RANKS = [
    [98.7, "species", "the same species as"],
    [94.5, "genus", "the same genus as"],
    [86.5, "family", "the same family as"],
    [82.0, "order", "the same order as"],
    [78.5, "class", "the same class as"],
    [75.0, "phylum", "the same phylum as"]
  ];

  // Stretches of 16S that almost every bacterium and archaeon carries unchanged. Finding one
  // is good evidence the sequence really is 16S; finding them only in the reverse complement
  // means the read was pasted the wrong way round, which is the single commonest mistake.
  var MOTIF = [
    ["GTGCCAGCAGCCGCGGTAA", "515F region"],
    ["GGATTAGATACCC", "805R region"],
    ["AAACTCAAAGGAATTGACGG", "926F region"],
    ["TACGGGAGGCAGCAG", "338F region"]
  ];

  var SEQ = null, timer = null;

  // The example is fetched live from NCBI rather than kept here. Koshika does not hold its
  // own copy of biology anywhere else, and a reference sequence typed into a source file is
  // exactly the kind of thing that goes quietly wrong. NR_112116 is the 16S rRNA of
  // Bacillus subtilis strain IAM 12118, which is the type strain of the species. (Strain
  // 168, the laboratory workhorse, is a derivative of it and is not the type strain — worth
  // getting right in a bench whose whole premise is comparing against type strains. I had
  // written 168 here from memory; the record itself says otherwise.)
  var EX_ACC = "NR_112116.2";

  function form(o) { return Object.keys(o).map(function (k) { return k + "=" + encodeURIComponent(o[k]); }).join("&"); }
  function status(msg, busy) { $("mbStat").innerHTML = (busy ? '<span class="spin"></span> ' : "") + esc(msg); }

  // ---------- the checks that are worth doing before spending five minutes at NCBI ----------
  function inspect(seq) {
    var s = seq.toUpperCase().replace(/\s/g, "");
    var acgt = (s.match(/[ACGT]/g) || []).length;
    var amb = (s.match(/[RYKMSWBDHVN]/g) || []).length;
    var junk = s.length - acgt - amb;
    var rc = Seq.revcomp(s);
    var fwd = MOTIF.filter(function (m) { return s.indexOf(m[0]) >= 0; });
    var rev = MOTIF.filter(function (m) { return rc.indexOf(m[0]) >= 0; });
    var notes = [];

    if (s.length < 400) notes.push(["bad", "Only " + s.length + " bases. Below about 400 a 16S read cannot identify an organism reliably; this is worth repeating rather than interpreting."]);
    else if (s.length < 700) notes.push(["warn", s.length + " bases. Enough for the genus in most cases, but short for a species-level claim. A full read is about 1,500."]);
    else notes.push(["ok", s.length + " bases. A good length for a 16S identification."]);

    var ambPct = s.length ? 100 * amb / s.length : 0;
    if (ambPct > 5) notes.push(["bad", amb + " ambiguous bases (" + ambPct.toFixed(1) + "%). That is a poor read: trim it in the Sanger Viewer before using it."]);
    else if (amb > 0) notes.push(["warn", amb + " ambiguous base" + (amb === 1 ? "" : "s") + " (" + ambPct.toFixed(1) + "%). Acceptable, but each one is a position BLAST cannot score."]);
    else notes.push(["ok", "No ambiguous bases."]);

    if (junk > 0) notes.push(["bad", junk + " character" + (junk === 1 ? "" : "s") + " that are not nucleotides. Remove them before searching."]);

    var flip = false;
    if (fwd.length) notes.push(["ok", "Conserved 16S region found (" + fwd.map(function (m) { return m[1]; }).join(", ") + "). This reads as a 16S sequence."]);
    else if (rev.length) { flip = true; notes.push(["warn", "The conserved 16S regions are in the reverse complement, not in what you pasted. This is the reverse read. Use the button below to turn it round before searching."]); }
    else notes.push(["warn", "None of the four conserved 16S regions were found, in either direction. Either the read is poor, or this is not a 16S sequence. Searching anyway is fine, but read the result sceptically."]);

    if (/^.{0,40}AGAGTTTGATC[AC]TGGCTCAG/.test(s)) notes.push(["warn", "The 27F primer is still on the front of the read. It does no harm to the search, but trim it before depositing the sequence anywhere."]);

    return { seq: s, len: s.length, amb: amb, junk: junk, notes: notes, flip: flip, rc: rc };
  }

  function drawChecks() {
    if (!SEQ) { $("mbChecks").innerHTML = ""; return; }
    var r = SEQ, h = '<div class="card"><h3 style="margin-top:0">Before you search</h3><ul class="chk">';
    h += r.notes.map(function (n) {
      var cls = n[0] === "ok" ? "ok" : "no", ic = n[0] === "ok" ? "check" : "warn";
      return '<li><span class="si ' + cls + '" data-ic="' + ic + '"></span>' + esc(n[1]) + "</li>";
    }).join("");
    h += "</ul>";
    if (r.flip) h += '<div class="row" style="margin-top:12px"><button class="btn alt sm" id="mbFlip">Turn the sequence round</button></div>';
    h += "</div>";
    $("mbChecks").innerHTML = h;
    K.fillIcons($("mbChecks"));
    if ($("mbFlip")) $("mbFlip").onclick = function () {
      var recs = Seq.parse($("mbIn").value);
      $("mbIn").value = Seq.fasta((recs[0] && recs[0].name ? recs[0].name : "isolate") + "_revcomp", SEQ.rc);
      check(); K.toast("Reverse complement taken");
    };
  }

  function check() {
    var recs = Seq.parse($("mbIn").value);
    if (!recs.length || !recs[0].seq) { SEQ = null; $("mbChecks").innerHTML = ""; return; }
    SEQ = inspect(recs[0].seq); SEQ.name = recs[0].name || "isolate";
    drawChecks();
  }

  // ---------- the search ----------
  function run() {
    if (!SEQ) return K.toast("Paste a 16S sequence first");
    if (SEQ.len < 100) return K.toast("Too short to search");
    var p = {
      CMD: "Put", PROGRAM: "blastn", MEGABLAST: "on", DATABASE: DB, ENTREZ_QUERY: ENTREZ,
      QUERY: Seq.fasta(SEQ.name, SEQ.seq), HITLIST_SIZE: 25, FORMAT_TYPE: "JSON2_S",
      TOOL: (K.cfg && K.cfg.ncbiTool) || "koshika"
    };
    if (K.cfg && K.cfg.ncbiEmail) p.EMAIL = K.cfg.ncbiEmail;
    var ck = "mb" + hash(SEQ.seq), hit = K.store.get(ck, null);
    if (hit && Date.now() - hit.t < 864e5) { K.toast("Shown from your recent searches"); return show(hit.j, hit.rid, true); }
    $("mbGo").disabled = true; status("Sending to NCBI…", true);
    K.loading($("mbOut"), "The search is queued at NCBI, against the rRNA sequences of named type strains. Usually about a minute. You can use other benches meanwhile, or close the page \u2014 the search is remembered and picked up when you come back.");
    K.net(URL_, { method: "POST", body: form(p), contentType: "application/x-www-form-urlencoded", proxy: true })
      .then(function (html) {
        var rid = (html.match(/RID = (\S+)/) || [])[1];
        if (!rid) throw new Error("NCBI did not accept the search");
        status("Running at NCBI · request " + rid, true);
        // NCBI can take a quarter of an hour at its busiest. Remember the request so that
        // closing the page, or coming back tomorrow, picks it up instead of starting again.
        K.store.set("microbePending", { rid: rid, ck: ck, t: Date.now(), q: $("mbIn").value.slice(0, 20000) });
        wait(rid, ck, 20, Date.now());
      })
      .catch(fail);
  }
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  // NCBI's developer guidelines ask for no more than one contact every ten seconds, and no
  // more than one check per minute on any single request. The countdown below ticks locally;
  // only the check at the end of it goes over the network. Breaking this gets a site's
  // requests put in a slower queue, or blocked, which would take BLAST down for everybody.
  function wait(rid, ck, secs, t0) {
    var left = secs;
    (function tick() {
      var el = Math.round((Date.now() - t0) / 1000);
      var elapsed = el >= 60 ? Math.floor(el / 60) + " min " + (el % 60) + "s" : el + "s";
      status("Running at NCBI · request " + rid + " · next check in " + left + "s · " + elapsed + " elapsed"
        + (el > 180 ? " · Longer than usual. You can leave this page and come back: the result is kept for 24 hours." : ""), true);
      if (left-- > 0) { timer = setTimeout(tick, 1000); return; }
      K.net(URL_ + "?" + form({ CMD: "Get", FORMAT_OBJECT: "SearchInfo", RID: rid }), { proxy: true }).then(function (t) {
        var st = (t.match(/Status=(\w+)/) || [])[1];
        if (st === "WAITING") return wait(rid, ck, 60, t0);
        if (st === "READY") {
          if (/ThereAreHits=no/.test(t)) { done(); return K.error($("mbOut"), "No match in the 16S type-strain database. Check that the sequence really is 16S, and that it is the right way round."); }
          status("Downloading results…", true);
          return K.net(URL_ + "?" + form({ CMD: "Get", RID: rid, FORMAT_TYPE: "JSON2_S" }), { proxy: true }).then(function (j) {
            j = JSON.parse(j); K.store.set(ck, { j: j, rid: rid, t: Date.now() }); show(j, rid); K.toast("Identification ready");
          });
        }
        throw new Error(st === "FAILED" ? "NCBI reported the search failed" : "The request expired at NCBI");
      }).catch(fail);
    })();
  }
  function done() { $("mbGo").disabled = false; status(""); K.store.set("microbePending", null); }
  function fail(e) { done(); clearTimeout(timer); K.error($("mbOut"), (e && e.message) || "The search could not be completed."); }

  // ---------- reading the result like a microbiologist, not like a table ----------
  function show(j, rid, cached) {
    done();
    var s = j.BlastOutput2[0].report.results.search, hits = s.hits || [], ql = s.query_len;
    if (!hits.length) return K.error($("mbOut"), "No match in the 16S type-strain database.");
    var rows = hits.map(function (h) {
      var d = h.description[0], hs = h.hsps[0];
      return {
        acc: d.accession, title: d.title, sci: d.sciname || "",
        id: 100 * hs.identity / hs.align_len,
        cov: Math.min(100, 100 * (hs.query_to - hs.query_from + 1) / ql)
      };
    }).sort(function (a, b) { return b.id - a.id; });

    var top = rows[0];
    // Everything within half a per cent of the best hit is, for 16S, indistinguishable.
    var ties = rows.filter(function (r) { return top.id - r.id <= 0.5; });
    var names = []; ties.forEach(function (r) { var n = species(r); if (n && names.indexOf(n) < 0) names.push(n); });
    var genera = []; names.forEach(function (n) { var g = n.split(" ")[0]; if (genera.indexOf(g) < 0) genera.push(g); });

    var rank = RANKS.filter(function (r) { return top.id >= r[0]; })[0];
    var h = "";

    // the verdict
    h += '<div class="card" style="margin-bottom:16px"><h3 style="margin-top:0">What this sequence supports</h3>';
    if (!rank) {
      h += '<div class="callout danger">No usable identification.</div><p style="margin-top:10px">The best match is only ' + top.id.toFixed(1) + '% identical, below the 75% that would place it even in the same phylum. Before concluding anything unusual, check that the sequence is 16S and the right way round.</p>';
    } else {
      h += '<p style="margin:0 0 10px;font-size:15px">Best match <b>' + esc(top.sci || top.title.slice(0, 70)) + '</b> at <b>' + top.id.toFixed(2) + '%</b> identity over <b>' + top.cov.toFixed(0) + '%</b> of your read.</p>';
      if (top.cov < 80) h += '<div class="callout" style="margin:10px 0">Only ' + top.cov.toFixed(0) + '% of your sequence aligned. A low coverage usually means part of the read is poor quality or is not 16S, and the identity above is then calculated on a fragment.</div>';
      if (names.length > 1) {
        h += '<p style="margin:10px 0 6px">Your sequence matches <b>' + names.length + ' different named species</b> within half a per cent of each other:</p>';
        h += '<ul class="pl">' + names.slice(0, 8).map(function (n) { return "<li><i>" + esc(n) + "</i></li>"; }).join("") + "</ul>";
        if (genera.length === 1) h += '<p style="margin:8px 0 0">16S cannot separate them. The honest statement is the genus: <b><i>' + esc(genera[0]) + '</i> sp.</b> To go further you need biochemical tests, a housekeeping gene such as <i>gyrB</i> or <i>rpoB</i>, or a whole genome.</p>';
        else h += '<p style="margin:8px 0 0">These sit in more than one genus (' + genera.map(function (g) { return "<i>" + esc(g) + "</i>"; }).join(", ") + '), so this read does not settle even the genus. Check the read quality first, then use another marker gene.</p>';
      } else if (rank[1] === "species") {
        h += '<p style="margin:10px 0 0">At ' + top.id.toFixed(2) + '% the identity is above the 98.7% usually quoted for species, and no other named species comes within half a per cent. The defensible statement is <b><i>' + esc(names[0] || top.sci) + '</i></b> — but see the limits below before writing it down as settled.</p>';
      } else {
        h += '<p style="margin:10px 0 0">At ' + top.id.toFixed(2) + '% this supports <b>' + rank[1] + '</b> level only: ' + rank[2] + ' <i>' + esc(top.sci || "the best match") + '</i>. Reporting a species from this number would be over-claiming.</p>';
      }
    }
    h += "</div>";

    // the ladder, so the number can be placed without looking anything up
    h += '<div class="card" style="margin-bottom:16px"><h3 style="margin-top:0">Where your number falls</h3><div class="scroll"><table class="t"><tr><th>Identity</th><th>Lowest rank it supports</th><th></th></tr>';
    h += RANKS.map(function (r) {
      var on = rank && rank[0] === r[0];
      return '<tr' + (on ? ' class="hl"' : "") + "><td class=\"n mono\">&ge; " + r[0].toFixed(1) + "%</td><td>" + r[1] + "</td><td>" + (on ? '<span class="badge g">your sequence</span>' : "") + "</td></tr>";
    }).join("") + "</table></div>";
    h += '<p class="note" style="margin-top:10px">Thresholds from Yarza et al. 2014, <i>Nature Reviews Microbiology</i> 12:635, which is what a journal referee will expect to see cited.</p></div>';

    // the full table
    h += '<div class="card" style="margin-bottom:16px"><div class="row"><h3 style="margin:0">All ' + rows.length + ' matches</h3><span style="flex:1"></span><span class="note">request ' + esc(rid) + (cached ? " · from recent searches" : "") + '</span><button class="btn sm line" id="mbCsv">CSV</button><button class="btn sm line" id="mbSave">Save</button></div>';
    h += '<div class="scroll" style="margin-top:12px"><table class="t"><tr><th>#</th><th>Type strain</th><th>Identity</th><th>Coverage</th><th>Accession</th></tr>';
    h += rows.map(function (r, i) {
      var b = r.id >= 98.7 ? "g" : r.id >= 94.5 ? "" : "w";
      return "<tr><td>" + (i + 1) + "</td><td><i>" + esc(r.sci || r.title.slice(0, 70)) + "</i><div class=\"note\">" + esc(r.title.slice(0, 95)) + "</div></td><td><span class=\"badge " + b + '">' + r.id.toFixed(2) + '%</span></td><td class="n">' + r.cov.toFixed(0) + '%</td><td><a target="_blank" rel="noopener" href="https://www.ncbi.nlm.nih.gov/nuccore/' + esc(r.acc) + '">' + esc(r.acc) + "</a></td></tr>";
    }).join("") + "</table></div></div>";

    // the part most tools leave out
    h += '<div class="card"><h3 style="margin-top:0">What this does not tell you</h3><ul class="pl">';
    [
      "A 16S identity above 98.7% does not confirm a species. The threshold was set on a limited set of organisms, and a 2025 reassessment of 19,556 type strains found the boundaries between ranks are overlapping ranges rather than clean cuts.",
      "16S is too conserved to separate some close relatives at all. <i>Bacillus cereus</i> from <i>B. anthracis</i>, <i>Escherichia coli</i> from <i>Shigella</i>, and several <i>Mycobacterium</i> species are identical or nearly identical over this gene.",
      "This searched only the type strains of named species. An organism with no named relative in that set can still return a high identity to the nearest thing that is in it.",
      "A sequence is not an organism. Confirm with what you saw on the plate and under the microscope: colony form, Gram reaction, and the biochemical tests your practical already calls for.",
      "For a species claim in a report or a paper, back 16S with a housekeeping gene (<i>gyrB</i>, <i>rpoB</i>, <i>recA</i>) or average nucleotide identity from a genome."
    ].forEach(function (t) { h += "<li>" + t + "</li>"; });
    h += "</ul></div>";

    $("mbOut").innerHTML = h;
    $("mbCsv").onclick = function () {
      K.download("microbe_id_" + rid + ".csv", "rank,type_strain,description,identity,coverage,accession\n" + rows.map(function (r, i) {
        return [i + 1, '"' + r.sci + '"', '"' + r.title.replace(/"/g, "'") + '"', r.id.toFixed(2), r.cov.toFixed(1), r.acc].join(",");
      }).join("\n"), "text/csv");
    };
    $("mbSave").onclick = function () {
      K.saved.add("microbe", "Microbe ID: " + (top.sci || top.title.slice(0, 60)), {
        rid: rid, topIdentity: +top.id.toFixed(2), coverage: +top.cov.toFixed(1),
        candidates: names.slice(0, 8), rank: rank ? rank[1] : "none"
      });
    };
  }

  // "Bacillus subtilis subsp. subtilis" -> "Bacillus subtilis"; leaves anything odd alone.
  function species(r) {
    var n = (r.sci || "").trim(); if (!n) return "";
    var p = n.split(/\s+/);
    if (p.length < 2) return n;
    if (!/^[a-z-]+$/.test(p[1])) return p[0];
    return p[0] + " " + p[1];
  }

  K.views.microbe = {
    init: function () {
      $("mbIn").addEventListener("input", debounce(check, 300));
      $("mbGo").onclick = run;
      $("mbEx").onclick = function () {
        var b = $("mbEx"); b.disabled = true; b.textContent = "Fetching…";
        K.eutils("efetch", { db: "nuccore", id: EX_ACC, rettype: "fasta", retmode: "text" })
          .then(function (fa) {
            $("mbIn").value = fa; check();
            K.toast("Loaded " + EX_ACC + " from NCBI: the 16S of the Bacillus subtilis type strain");
          })
          .catch(function () { K.toast("Could not reach NCBI for the example sequence. Paste your own read instead."); })
          .then(function () { b.disabled = false; b.textContent = "Example"; });
      };
      $("mbClear").onclick = function () { $("mbIn").value = ""; SEQ = null; $("mbChecks").innerHTML = ""; $("mbOut").innerHTML = ""; };
      var pend = K.store.get("microbePending", null);
      if (pend && pend.rid && Date.now() - pend.t < 864e5) {
        $("mbIn").value = pend.q || ""; check(); $("mbGo").disabled = true;
        K.loading($("mbOut"), "Picking up the search you left running at NCBI…");
        wait(pend.rid, pend.ck, 20, pend.t);
      }
    },
    show: function () {
      var h = K.takeHandoff("microbe");
      if (h && h.seq) { $("mbIn").value = h.seq; }
      check();
    }
  };
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
})();
