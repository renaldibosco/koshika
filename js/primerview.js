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
  // Primer Studio follows Koshika's mode, accent and text size.
  function sync() {
    var fr = $("primerFrame"), d; try { d = fr.contentDocument; } catch (e) { return; }
    if (!d || !d.head) return;
    var cs = getComputedStyle(document.documentElement), v = function (n) { return cs.getPropertyValue(n).trim(); };
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    var css = ":root{--bg:" + v("--bg") + ";--card:" + v("--card") + ";--ink:" + v("--ink") + ";--mute:" + v("--mute") + ";--line:" + v("--line") + ";--brand:" + v("--brand") + ";--brand2:" + v("--brand") + ";--soft:" + v("--soft") + ";color-scheme:" + (dark ? "dark" : "light") + "}" +
      "header{background:linear-gradient(90deg," + v("--r1") + "," + v("--r2") + ")!important}.btn{color:" + v("--onbrand") + "}";
    var st = d.getElementById("koshikaSync"); if (!st) { st = d.createElement("style"); st.id = "koshikaSync"; d.head.appendChild(st); }
    st.textContent = css; setTimeout(fit, 50);
  }
  window.addEventListener("koshika:appearance", sync);
  K.views.primer = {
    init: function () { $("primerFrame").addEventListener("load", function () { this._watched = 0; sync(); watch(); }); },
    show: function () {
      var h = K.takeHandoff("primer"), fr = $("primerFrame");
      if (h && h.seq) { try { localStorage.setItem("koshika.primerSeq", JSON.stringify(h.seq)); } catch (e) {} }
      if (fr.getAttribute("src") === "about:blank") fr.setAttribute("src", "primer.html");
      else if (h && h.seq && fr.contentWindow && fr.contentWindow.koshikaTake) fr.contentWindow.koshikaTake();
    }
  };
})();
