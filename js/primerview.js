(function () {
  "use strict";
  var K = window.Koshika, $ = K.$;
  K.views.primer = {
    show: function () {
      var h = K.takeHandoff("primer"), fr = $("primerFrame");
      if (h && h.seq) { try { localStorage.setItem("koshika.primerSeq", JSON.stringify(h.seq)); } catch (e) {} }
      if (fr.getAttribute("src") === "about:blank") fr.setAttribute("src", "primer.html");
      else if (h && h.seq && fr.contentWindow && fr.contentWindow.koshikaTake) fr.contentWindow.koshikaTake();
    }
  };
})();
