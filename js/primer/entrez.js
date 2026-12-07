/* Get sequences from NCBI with the free E-utilities API.
   esearch finds records, esummary describes them, efetch returns the FASTA.
   NCBI allows 3 requests a second without a key and 10 with one, so calls are
   spaced out.  Guidelines: https://www.ncbi.nlm.nih.gov/books/NBK25497/ */
(function (root) {
  "use strict";

  var BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
  var TOOL = "DNA-Primer-Android";
  var GAP = 400;          // ms between calls, keeps us under 3 per second
  var lastCall = 0;

  /* Accessions look like NM_002046, NC_000913.3, U49845, CP001509.3 */
  function isAccession(q) {
    return /^[A-Za-z]{1,4}_?\d{4,}(\.\d+)?$/.test(String(q).trim());
  }

  function netError(status) {
    if (status === 0) return "No internet connection, or NCBI could not be reached.";
    if (status === 429) return "NCBI is rate limiting this device. Wait a few seconds, or add an API key below.";
    if (status >= 500) return "NCBI's server returned an error (" + status + "). Try again shortly.";
    return "NCBI returned status " + status + ".";
  }

  function call(path, params, transport, cb) {
    params.tool = TOOL;
    if (root.ENTREZ_KEY) params.api_key = root.ENTREZ_KEY;
    var parts = [];
    for (var k in params) {
      if (params[k] !== null && params[k] !== undefined && params[k] !== "") {
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
      }
    }
    var url = BASE + path + "?" + parts.join("&");
    var wait = Math.max(0, GAP - (Date.now() - lastCall));
    setTimeout(function () {
      lastCall = Date.now();
      transport("GET", url, null, cb);
    }, wait);
  }

  /* Search by gene name, then describe what was found so the user can choose. */
  function search(term, transport, onStep, done) {
    onStep("Searching NCBI…");
    call("esearch.fcgi",
      { db: "nuccore", term: term, retmax: 8, retmode: "json", sort: "relevance" },
      transport,
      function (status, text) {
        if (status !== 200) return done({ error: netError(status) });
        var ids;
        try { ids = (JSON.parse(text).esearchresult || {}).idlist || []; }
        catch (e) { return done({ error: "NCBI sent an answer the app could not read." }); }
        if (!ids.length) {
          return done({ error: "Nothing found. Try an accession such as NM_002046, " +
                               "or add the organism: \"GAPDH Homo sapiens\"." });
        }
        // If the summary step fails, the record ids still work with efetch,
        // so fall back to those rather than losing the whole search.
        function bare() {
          return ids.map(function (u) {
            return { accession: u, title: "NCBI record " + u, length: 0, organism: "" };
          });
        }

        onStep("Reading " + ids.length + " records…");
        call("esummary.fcgi",
          { db: "nuccore", id: ids.join(","), retmode: "json" },
          transport,
          function (s2, t2) {
            if (s2 !== 200) return done({ hits: bare() });
            var hits = [];
            try {
              var r = JSON.parse(t2).result || {};
              var uids = (r.uids && r.uids.length) ? r.uids : ids;
              uids.forEach(function (u) {
                var d = r[u];
                if (!d) return;
                hits.push({
                  accession: d.accessionversion || d.caption || u,
                  title: d.title || ("NCBI record " + u),
                  length: +d.slen || 0,
                  organism: d.organism || ""
                });
              });
            } catch (e) { hits = []; }
            done({ hits: hits.length ? hits : bare() });
          });
      });
  }

  /* Download one record as FASTA. */
  function fetchFasta(acc, transport, onStep, done) {
    onStep("Downloading " + acc + "…");
    call("efetch.fcgi",
      { db: "nuccore", id: acc, rettype: "fasta", retmode: "text" },
      transport,
      function (status, text) {
        if (status !== 200) return done({ error: netError(status) });
        var s = String(text || "").trim();
        if (s.charAt(0) !== ">") {
          return done({ error: "NCBI did not return a sequence for " + acc + ". Check the accession." });
        }
        done({ fasta: s });
      });
  }

  root.ENTREZ = { isAccession: isAccession, search: search, fetchFasta: fetchFasta };
})(window);
