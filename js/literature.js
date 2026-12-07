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
  function go(more) {
    if (!more) { q = build(); if (!q) return; cursor = "*"; shown = 0; K.loading($("liOut"), "Searching Europe PMC…"); }
    var url = API + "?query=" + encodeURIComponent(q) + "&format=json&resultType=core&pageSize=20&cursorMark=" + encodeURIComponent(cursor) + ($("liSort").value ? "&sort=" + encodeURIComponent($("liSort").value) : "");
    K.json(url).then(function (j) {
      total = j.hitCount || 0; var list = (j.resultList || {}).result || [];
      if (!list.length && !more) return K.error($("liOut"), "No papers found.");
      cursor = j.nextCursorMark;
      if (!more) $("liOut").innerHTML = '<div class="row"><h3 style="margin:0">' + K.fmt(total, 0) + ' papers</h3></div><div id="liList"></div><div id="liMore"></div>';
      $("liList").insertAdjacentHTML("beforeend", list.map(card).join(""));
      shown += list.length;
      $("liMore").innerHTML = shown < total ? '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn line" id="liMoreBtn">Load more</button></div>' : "";
      if ($("liMoreBtn")) $("liMoreBtn").onclick = function () { go(true); };
      $("liList").querySelectorAll("[data-abs]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { var p = b.closest(".res").querySelector(".abs"); p.classList.toggle("hidden"); b.textContent = p.classList.contains("hidden") ? "Show abstract" : "Hide abstract"; }; });
      $("liList").querySelectorAll("[data-sv]:not([data-w])").forEach(function (b) { b.dataset.w = 1; b.onclick = function () { K.saved.add("paper", b.dataset.t, { source: b.dataset.src, id: b.dataset.sv, doi: b.dataset.doi }); }; });
    }).catch(function (e) { K.error($("liOut"), "Could not reach Europe PMC (" + e.message + ")."); });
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
