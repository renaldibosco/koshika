// Koshika icon set: simple geometric line icons drawn here, so the site does not rely on
// emoji, which differ from phone to phone and read as informal. 24×24 grid, currentColor.
(function () {
  "use strict";
  var K = window.Koshika = window.Koshika || {};   // may load before core.js
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5h5v5"/>',
    workbench: '<path d="M9 3h6"/><path d="M10 3v6.2L5.6 17a2.4 2.4 0 0 0 2.1 3.6h8.6a2.4 2.4 0 0 0 2.1-3.6L14 9.2V3"/><path d="M7.6 14h8.8"/>',
    primer: '<path d="M2.5 7h19" opacity=".5"/><path d="M2.5 17h19" opacity=".5"/><path d="M4.5 12h8.6"/><path d="M10.6 9.4 13.4 12l-2.8 2.6"/>',
    blast: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    structure: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.5 20.5 7"/><path d="M12 11.5v10"/>',
    gel: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M7.5 7.5h3M13.5 7.5h3M7.5 12h3M13.5 11h3M7.5 16h3M13.5 15.5h3"/>',
    calc: '<rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 6.5h8"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
    plasmid: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v3M20.5 12h-3M12 20.5v-3M3.5 12h3"/><path d="M8.6 15.4a4.8 4.8 0 0 1 6.8-6.8"/>',
    stats: '<path d="M4 20.5V9"/><path d="M10 20.5V4"/><path d="M16 20.5v-7"/><path d="M2.5 20.5h19"/>',
    align: '<path d="M6 4v16"/><circle cx="6" cy="4" r="1.6"/><path d="M6 9h6a2 2 0 0 1 2 2v1"/><path d="M6 17h6a2 2 0 0 0 2-2v-1"/><circle cx="16" cy="12" r="1.8"/><path d="M18 12h3.5"/>',
    protein: '<path d="M5 20.5c0-4 3-5 7-5.5s7-1.5 7-5.5"/><path d="M5 10.5c0-4 3-5 7-5.5"/><circle cx="5" cy="20.5" r="1.5"/><circle cx="19" cy="9.5" r="1.5"/><circle cx="12" cy="15" r="1.5"/><circle cx="5" cy="10.5" r="1.5"/><circle cx="12" cy="5" r="1.5"/>',
    assay: '<path d="M2.5 20.5h19"/><path d="M4.5 16.5 9 11l3.5 3L20 5"/><path d="M15.5 5H20v4.5"/>',
    buffer: '<path d="M12 3.2c3.5 4.1 6 7 6 10a6 6 0 0 1-12 0c0-3 2.5-5.9 6-10z"/><path d="M9.3 13.9c0 1.8 1.3 3.2 3 3.4"/>',
    gene: '<path d="M3 7h4.5"/><path d="M16.5 7H21"/><path d="M3 17h4.5"/><path d="M16.5 17H21"/><rect x="7.5" y="4" width="9" height="16" rx="2.5"/><path d="M10.2 8.5h3.6M10.2 12h3.6M10.2 15.5h3.6"/>',
    sanger: '<path d="M2.5 16.5c1.6 0 1.6-7 3.2-7s1.6 7 3.2 7 1.6-9 3.2-9 1.6 9 3.2 9 1.6-5 3.2-5 1.6 5 3.2 5"/><path d="M2.5 20.5h19"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.4 15.4 21 21"/>',
    wiki: '<circle cx="12" cy="12" r="6"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/><path d="M10 11h.01M13.5 13h.01M13 9.5h.01"/>',
    literature: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v16H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M20 4.5A1.5 1.5 0 0 0 18.5 3H13v16h5.5a1.5 1.5 0 0 1 1.5 1.5z"/><path d="M11 19h2"/>',
    account: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.3a2.8 2.8 0 1 1 3.4 3.4c-.5.2-.7.7-.7 1.3v.4"/><path d="M12 17.5h.01"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>',
    privacy: '<path d="M12 2.8 20 6v6c0 4.6-3.3 8-8 9.2C8 20 4.7 16.6 4.7 12V6z"/><path d="M9 12.2l2.2 2.2L15.3 10"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.9 2-1.9 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="7.8" cy="11" r="1.1"/><circle cx="10.5" cy="7.2" r="1.1"/><circle cx="15" cy="7.8" r="1.1"/>',
    save: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h8.7L19 6.8v12.7A1.5 1.5 0 0 1 17.5 21h-11A1.5 1.5 0 0 1 5 19.5z"/><path d="M8.5 3v5h6"/><path d="M8.5 16h7"/>',
    download: '<path d="M12 3.5v12"/><path d="M7.5 11.5 12 16l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    sparkle: '<path d="M12 3.5 13.8 9 19 10.8 13.8 12.6 12 18l-1.8-5.4L5 10.8 10.2 9z"/><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    send: '<path d="M21 3.5 10.5 14"/><path d="M21 3.5 14.4 21l-3.9-7-7-3.9z"/>',
    tree: '<path d="M6 4v16"/><circle cx="6" cy="4" r="1.6"/><path d="M6 9h6a2 2 0 0 1 2 2v1"/><path d="M6 17h6a2 2 0 0 0 2-2v-1"/><circle cx="16" cy="12" r="1.8"/><path d="M18 12h3.5"/>'
  };

  K.icon = function (name) { return P[name] ? S + P[name] + "</svg>" : ""; };
  K.fillIcons = function (root) {
    (root || document).querySelectorAll("[data-ic]").forEach(function (el) {
      if (el.firstElementChild && el.firstElementChild.tagName === "svg") return;
      var svg = K.icon(el.getAttribute("data-ic"));
      if (svg) el.innerHTML = svg;
    });
  };
})();
