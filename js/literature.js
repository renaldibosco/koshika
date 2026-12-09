(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;
  var API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
  var cursor = "*", q = "", total = 0, shown = 0;

  function build() {
    var s = $("liQ").value.trim(); if (!s) return "";
    if ($("liOA").checked) s += " AND OPEN_ACCESS:y";
    if ($("liIN").checked) s += ' AND AFF:"India"';
    return s;
  }
  var mode = "epmc", run = 0, pmStart = 0;
  function head(n, src) { $("liOut").innerHTML = '<div class="row"><h3 style="margin:0">' + K.fmt(n, 0) + ' papers</h3><span style="flex:1"></span><span class="note">via ' + src + '</span></div><div id="liList"></div><div id="liMore"></div>'; }
  function more(has) {
    $("liMore").innerHTML = has ? '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn line" id="liMoreBtn">Load more</button></div>' : "";
    if ($("liMoreBtn")) $("liMoreBtn").onclick = function () {
      var b = $("liMoreBtn"); b.disabled = true; b.innerHTML = '<span class="spin" style="width:16px;height:16px;border-width:2px"></span> Loading more papers…';
      mode === "pubmed" ? pubmed(true, run) : go(true);
    };
  }
  function wire() {
    $("liList").querySelectorAll("[data-abs]:not([data-w])").forEach(function (b) {
      b.dataset.w = 1;
      b.onclick = function () {
        var box = b.closest(".res"), p = box.querySelector(".abs");
        if (!p) { p = document.createElement("p"); p.className = "abs"; p.textContent = "Loading abstract…"; box.querySelector(".meta").after(p);
          K.eutils("efetch", { db: "pubmed", id: b.dataset.pm, rettype: "abstract", retmode: "text" }).then(function (t) { p.textContent = t.replace(/\n{3,}/g, "\n\n").trim(); }).catch(function () { p.textContent = "Abstract could not be loaded."; });
          b.textContent = "Hide abstract"; return; }
        p.classList.toggle("hidden"); b.textContent = p.classList.contains("hidden") ? "Show abstract" : "Hide abstract";
      };
    });
    $("liList").querySelectorAll("[data-sv]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { K.saved.add("paper", b.dataset.t, { source: b.dataset.src, id: b.dataset.sv, doi: b.dataset.doi, db: b.dataset.src === "MED" ? "pubmed" : undefined }); }; });
  }
  // Europe PMC first; if it is slow (or unreachable) for 7 s, PubMed at NCBI answers instead.
  function go(more_) {
    if (!more_) {
      q = build(); if (!q) return; cursor = "*"; shown = 0; mode = "epmc"; var my = ++run;
      K.loading($("liOut"), "Searching Europe PMC and PubMed…");
      var fb = setTimeout(function () { if (my === run && mode === "epmc" && !shown) { mode = "pubmed"; pubmed(false, my); } }, 7000);
    }
    var mine = run;
    var url = API + "?query=" + encodeURIComponent(q) + "&format=json&resultType=core&pageSize=20&cursorMark=" + encodeURIComponent(cursor) + ($("liSort").value ? "&sort=" + encodeURIComponent($("liSort").value) : "");
    K.json(url, { timeout: more_ ? 20000 : 60000 }).then(function (j) {
      if (mine !== run || mode !== "epmc") return;
      clearTimeout(fb);
      total = j.hitCount || 0; var list = (j.resultList || {}).result || [];
      if (!list.length && !more_) return K.error($("liOut"), "No papers found.");
      cursor = j.nextCursorMark;
      if (!more_) head(total, "Europe PMC");
      $("liList").insertAdjacentHTML("beforeend", list.map(card).join(""));
      shown += list.length; more(shown < total); wire();
    }).catch(function (e) {
      if (mine !== run || mode !== "epmc") return; clearTimeout(fb);
      if (more_ && $("liMoreBtn")) { $("liMoreBtn").disabled = false; $("liMoreBtn").textContent = "Try again: load more"; K.toast("Europe PMC is slow right now. Tap again, or search again to use PubMed."); return; }
      mode = "pubmed"; pubmed(false, mine);
    });
  }
  function pubmed(more_, my) {
    var s = $("liQ").value.trim(), sort = $("liSort").value;
    if ($("liOA").checked) s = "(" + s + ") AND free full text[sb]";
    if ($("liIN").checked) s = "(" + s + ") AND India[Affiliation]";
    if (!more_) pmStart = 0;
    K.eutils("esearch", { db: "pubmed", term: s, retmode: "json", retmax: 20, retstart: pmStart, sort: /PDATE/.test(sort) ? "pub_date" : "relevance" }).then(function (t) {
      if (my !== run) return;
      var r = JSON.parse(t).esearchresult, ids = r.idlist || [];
      if (!ids.length && !more_) return K.error($("liOut"), "No papers found.");
      total = +r.count || 0;
      return K.eutils("esummary", { db: "pubmed", id: ids.join(","), retmode: "json" }).then(function (t2) {
        if (my !== run) return;
        var res = JSON.parse(t2).result;
        if (!more_) head(total, "PubMed (NCBI)" + (/CITED/.test(sort) ? " · sorted by relevance" : ""));
        $("liList").insertAdjacentHTML("beforeend", ids.map(function (id) { return pmCard(res[id] || {}, id); }).join(""));
        pmStart += ids.length; shown = pmStart; more(pmStart < total); wire();
      });
    }).catch(function (e) {
      if (my !== run) return;
      if (more_ && $("liMoreBtn")) { $("liMoreBtn").disabled = false; $("liMoreBtn").textContent = "Try again: load more"; return; }
      K.error($("liOut"), "Could not reach Europe PMC or PubMed (" + e.message + "). Check your internet and try again.");
    });
  }
  function pmCard(d, id) {
    var ids = {}; (d.articleids || []).forEach(function (a) { ids[a.idtype] = a.value; });
    var pmc = ids.pmc, doi = ids.doi, title = (d.title || "").replace(/<[^>]+>/g, "");
    var authors = (d.authors || []).map(function (a) { return a.name; }).join(", ");
    return '<div class="res"><h4>' + esc(title) + '</h4><div class="meta">' + esc(authors.slice(0, 160)) + " · <i>" + esc(d.source || "") + "</i> · " + esc((d.pubdate || "").slice(0, 4)) + (pmc ? ' <span class="badge g">Free full text</span>' : "") + "</div>" +
      '<div class="row"><button class="btn sm line" data-abs data-pm="' + esc(id) + '">Show abstract</button><a class="btn sm alt" target="_blank" rel="noopener" href="' + (pmc ? "https://pmc.ncbi.nlm.nih.gov/articles/" + esc(pmc) + "/" : "https://pubmed.ncbi.nlm.nih.gov/" + esc(id) + "/") + '">' + (pmc ? "Read full text ↗" : "PubMed ↗") + "</a>" + (doi ? '<a class="btn sm line" target="_blank" rel="noopener" href="https://doi.org/' + esc(doi) + '">DOI ↗</a>' : "") + '<button class="btn sm line" data-sv="' + esc(id) + '" data-src="MED" data-doi="' + esc(doi || "") + '" data-t="' + esc(title.slice(0, 140)) + '">💾 Save</button></div></div>';
  }
  function card(r) {
    var oa = r.isOpenAccess === "Y", link = r.pmcid ? "https://europepmc.org/article/PMC/" + r.pmcid : "https://europepmc.org/article/" + r.source + "/" + r.id;
    var abs = (r.abstractText || "").replace(/<[^>]+>/g, " ");
    return '<div class="res"><h4>' + esc((r.title || "").replace(/<[^>]+>/g, "")) + '</h4><div class="meta">' + esc((r.authorString || "").slice(0, 160)) + " · <i>" + esc(r.journalTitle || (r.journalInfo && r.journalInfo.journal && r.journalInfo.journal.title) || r.source) + "</i> · " + esc(r.pubYear || "") + (r.citedByCount ? " · cited " + r.citedByCount + "×" : "") + " " + (oa ? '<span class="badge g">Open access</span>' : "") + "</div>" +
      (abs ? '<p class="abs hidden">' + esc(abs) + "</p>" : "") +
      '<div class="row">' + (abs ? '<button class="btn sm line" data-abs>Show abstract</button>' : "") + '<a class="btn sm alt" target="_blank" rel="noopener" href="' + link + '">' + (oa ? "Read full text ↗" : "View ↗") + "</a>" + (r.doi ? '<a class="btn sm line" target="_blank" rel="noopener" href="https://doi.org/' + esc(r.doi) + '">DOI ↗</a>' : "") + '<button class="btn sm line" data-sv="' + esc(r.id) + '" data-src="' + esc(r.source) + '" data-doi="' + esc(r.doi || "") + '" data-t="' + esc((r.title || "").replace(/<[^>]+>/g, "").slice(0, 140)) + '">💾 Save</button></div></div>';
  }
  K.views.literature = {
    init: function () {
      $("liGo").onclick = function () { go(); };
      $("liQ").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
      ["liOA", "liIN", "liSort"].forEach(function (id) { $(id).onchange = function () { if ($("liQ").value.trim()) go(); }; });
    },
    show: function () { var h = K.takeHandoff("literature"); if (h && h.q) { $("liQ").value = h.q; go(); } }
  };
})();
