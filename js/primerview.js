(function () {
  "use strict";
  var K = window.Koshika, $ = K.$;
  // Grow the frame to fit Primer Studio, so the page scrolls once instead of a box inside a box.
  function fit() {
    var fr = $("primerFrame"), d;
    try { d = fr.contentDocument; } catch (e) { return; }
    if (!d || !d.body) return;
    var h = Math.max(d.documentElement.scrollHeight, d.body.scrollHeight);
    if (h && Math.abs(fr.offsetHeight - h) > 4) fr.style.height = h + "px";
  }
  function watch() {
    var fr = $("primerFrame"), d = fr.contentDocument;
    if (!d || !d.body || fr._watched) return; fr._watched = 1;
    d.documentElement.style.overflow = "hidden";
    if (window.ResizeObserver) new ResizeObserver(fit).observe(d.body);
    fr.contentWindow.addEventListener("load", fit); fit();
  }
  K.views.primer = {
    init: function () { $("primerFrame").addEventListener("load", function () { this._watched = 0; watch(); }); },
    show: function () {
      var h = K.takeHandoff("primer"), fr = $("primerFrame");
      if (h && h.seq) { try { localStorage.setItem("koshika.primerSeq", JSON.stringify(h.seq)); } catch (e) {} }
      if (fr.getAttribute("src") === "about:blank") fr.setAttribute("src", "primer.html");
      else if (h && h.seq && fr.contentWindow && fr.contentWindow.koshikaTake) fr.contentWindow.koshikaTake();
    }
  };
})();
