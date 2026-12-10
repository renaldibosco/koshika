// Koshika interface languages. The navigation, the home page and the common buttons can be read
// in Tamil or Hindi. The benches themselves stay in English on purpose: gene names, enzyme names
// and the scientific terms are the same words in every laboratory in the world, and translating
// them would make the site harder to use, not easier.
(function () {
  "use strict";
  var K = window.Koshika = window.Koshika || {};

  var LANGS = [
    { code: "en", name: "English", label: "English" },
    { code: "ta", name: "Tamil", label: "தமிழ்" },
    { code: "hi", name: "Hindi", label: "हिन्दी" }
  ];

  // key → [Tamil, Hindi]. English is whatever is already written in the page.
  var T = {
    "Home": ["முகப்பு", "होम"],
    "Benches": ["பணிமேசைகள்", "वर्कबेंच"],
    "Knowledge": ["தகவல்", "जानकारी"],
    "You": ["நீங்கள்", "आप"],
    "Sequence Workbench": ["வரிசைப் பணிமேசை", "अनुक्रम वर्कबेंच"],
    "Primer Studio": ["ப்ரைமர் ஸ்டுடியோ", "प्राइमर स्टूडियो"],
    "BLAST": ["BLAST தேடல்", "BLAST खोज"],
    "3D Structures": ["முப்பரிமாண அமைப்புகள்", "त्रि-आयामी संरचनाएँ"],
    "Gel Simulator": ["ஜெல் உருவகப்படுத்தி", "जेल सिम्युलेटर"],
    "Lab Calculators": ["ஆய்வக கணிப்பான்கள்", "लैब कैलकुलेटर"],
    "Plasmid Studio": ["பிளாஸ்மிட் ஸ்டுடியோ", "प्लास्मिड स्टूडियो"],
    "Stats & Graphs": ["புள்ளிவிவரம் & வரைபடம்", "सांख्यिकी और ग्राफ़"],
    "Alignment & Tree": ["வரிசை ஒப்பீடு & மரம்", "अलाइनमेंट और वृक्ष"],
    "Protein Properties": ["புரதப் பண்புகள்", "प्रोटीन गुण"],
    "Assay Analysis": ["சோதனை பகுப்பாய்வு", "असे विश्लेषण"],
    "Buffers & Media": ["பஃபர் & ஊடகம்", "बफ़र और माध्यम"],
    "NCBI Search": ["NCBI தேடல்", "NCBI खोज"],
    "Bacillus Wiki": ["பேசில்லஸ் விக்கி", "बैसिलस विकी"],
    "Literature": ["ஆய்வுக் கட்டுரைகள்", "शोध पत्र"],
    "Gene Explorer": ["மரபணு ஆய்வு", "जीन खोज"],
    "Sanger Viewer": ["சாங்கர் வாசிப்பு", "सैंगर व्यूअर"],
    "CRISPR Designer": ["CRISPR வடிவமைப்பு", "CRISPR डिज़ाइनर"],
    "Teaching": ["கற்பித்தல்", "शिक्षण"],
    "Practicals": ["செய்முறைகள்", "प्रायोगिक कार्य"],
    "Account & Saved": ["கணக்கு & சேமிப்பு", "खाता और सहेजा गया"],
    "Help & FAQ": ["உதவி & கேள்விகள்", "सहायता और प्रश्न"],
    "About": ["பற்றி", "परिचय"],
    "About Koshika": ["கோஷிகா பற்றி", "कोशिका के बारे में"],
    "Sign in": ["உள்நுழை", "साइन इन"],
    "Appearance": ["தோற்றம்", "दिखावट"],
    "Open the Workbench": ["பணிமேசையைத் திற", "वर्कबेंच खोलें"],
    "Design primers": ["ப்ரைமர் வடிவமை", "प्राइमर डिज़ाइन करें"],
    "Start with a sequence": ["ஒரு வரிசையுடன் தொடங்கு", "एक अनुक्रम से शुरू करें"],
    "How to use it": ["எப்படிப் பயன்படுத்துவது", "इसे कैसे उपयोग करें"],
    "Start in three steps": ["மூன்று படிகளில் தொடங்குங்கள்", "तीन चरणों में शुरू करें"],
    "All fifteen benches": ["பதினைந்து பணிமேசைகள்", "सभी पंद्रह वर्कबेंच"],
    "Who it is for": ["யாருக்காக", "यह किसके लिए है"],
    "Students": ["மாணவர்கள்", "विद्यार्थी"],
    "Teachers": ["ஆசிரியர்கள்", "शिक्षक"],
    "Working labs": ["ஆய்வகங்கள்", "कार्यरत प्रयोगशालाएँ"],
    "Open a bench": ["ஒரு பணிமேசையைத் திற", "एक वर्कबेंच खोलें"],
    "Paste your own data": ["உங்கள் தரவை ஒட்டுங்கள்", "अपना डेटा चिपकाएँ"],
    "Take the result with you": ["முடிவை எடுத்துச் செல்லுங்கள்", "परिणाम साथ ले जाएँ"],
    "Open it on the phone in your hand": ["உங்கள் கையிலுள்ள தொலைபேசியிலேயே திறக்கலாம்", "अपने हाथ के फ़ोन पर ही खोलिए"],
    "lab benches in one place": ["ஒரே இடத்தில் ஆய்வகப் பணிமேசைகள்", "एक ही जगह पर लैब वर्कबेंच"],
    "free for every student": ["ஒவ்வொரு மாணவருக்கும் இலவசம்", "हर विद्यार्थी के लिए निःशुल्क"],
    "live public data": ["நேரடி பொதுத் தரவு", "सार्वजनिक डेटा, सीधे"],
    "works on a weak connection": ["மெல்லிய இணைப்பிலும் வேலை செய்யும்", "कमज़ोर कनेक्शन पर भी चलता है"],
    "Live data from the sources researchers use": ["ஆய்வாளர்கள் பயன்படுத்தும் அதே தரவுத்தளங்கள்", "वही डेटाबेस जो शोधकर्ता उपयोग करते हैं"],
    "Built on published methods": ["வெளியிடப்பட்ட முறைகளின் அடிப்படையில்", "प्रकाशित विधियों पर आधारित"],
    "Citable, and open": ["மேற்கோள் காட்டத்தக்கது, திறந்த மூலம்", "उद्धरण योग्य, और मुक्त स्रोत"],
    "Help": ["உதவி", "सहायता"],
    "Source code": ["மூலக் குறியீடு", "सोर्स कोड"],
    "Language": ["மொழி", "भाषा"]
  };

  // The headline carries markup (the highlighted words), so it is swapped as HTML,
  // and the original English is kept so switching back restores it exactly.
  var RICH = {
    ".hero h1": {
      ta: 'உங்கள் உலாவியிலேயே ஒரு <span>முழு உலர் ஆய்வகம்</span>, இந்தியாவில் உருவானது.',
      hi: 'आपके ब्राउज़र में ही एक <span>पूरी ड्राई लैब</span>, भारत में बनी।'
    },
    ".hero > p": {
      ta: "வரிசைகளைப் படியுங்கள், PCR ப்ரைமர் வடிவமையுங்கள், NCBI-ல் தேடுங்கள், BLAST இயக்குங்கள், ஆய்வுக் கட்டுரைகளைக் கண்டறியுங்கள், பேசில்லஸ் மரபணுக்களைப் பாருங்கள். இலவசம், உங்கள் தொலைபேசியிலேயே வேலை செய்யும்.",
      hi: "अनुक्रम पढ़िए, PCR प्राइमर डिज़ाइन कीजिए, NCBI में खोजिए, BLAST चलाइए, शोध पत्र ढूँढिए और बैसिलस जीन देखिए। निःशुल्क, और आपके फ़ोन पर ही चलता है।"
    },
    ".cta p": {
      ta: "கணக்கு வேண்டாம், நிறுவல் வேண்டாம். முகப்புத் திரையில் சேர்த்தால் ஒரு செயலியைப் போலவே திறக்கும், மெல்லிய இணைப்பிலும்.",
      hi: "न खाता चाहिए, न इंस्टॉल। होम स्क्रीन पर जोड़ दीजिए और यह किसी ऐप की तरह खुलेगा, कमज़ोर सिग्नल पर भी।"
    }
  };
  function rich(code) {
    Object.keys(RICH).forEach(function (sel) {
      var el = document.querySelector(sel); if (!el) return;
      if (!el.dataset.enhtml) el.dataset.enhtml = el.innerHTML;
      el.innerHTML = (code !== "en" && RICH[sel][code]) ? RICH[sel][code] : el.dataset.enhtml;
    });
  }

  function idx(code) { return code === "ta" ? 0 : code === "hi" ? 1 : -1; }

  function tr(text, i) {
    var t = T[String(text).trim()];
    return t && t[i] ? t[i] : null;
  }

  // Walk the chrome and the landing page only; the benches keep their English wording.
  var SCOPE = '#nav a, #nav .sec, .hero .row a, .stat span, .sechead h2, .step h3, .cta h2, .cta .row a, .trust h3, #themeBtn, #userPill, .site-foot a, [data-view="home"] .card > h3';

  function apply(code) {
    var i = idx(code);
    document.documentElement.setAttribute("lang", code);
    document.querySelectorAll(SCOPE).forEach(function (el) {
      if (!el.dataset.en) {
        // remember the English once, including any icon that sits inside
        var ic = el.querySelector("[data-ic]");
        el.dataset.en = ic ? el.textContent.trim() : el.textContent.trim();
      }
      var en = el.dataset.en, out = i < 0 ? en : (tr(en, i) || en);
      var ic = el.querySelector("[data-ic]");
      if (ic) {
        // keep the icon, replace only the text after it
        var kids = Array.prototype.slice.call(el.childNodes);
        kids.forEach(function (n) { if (n.nodeType === 3) el.removeChild(n); });
        el.appendChild(document.createTextNode(out));
      } else el.textContent = out;
    });
    rich(code);
    var note = K.$ && K.$("langNote");
    if (note) note.textContent = i < 0 ? "" : "The benches themselves stay in English: gene names, enzyme names and the scientific terms are the same in every laboratory.";
  }

  K.lang = {
    list: LANGS,
    get: function () { return (K.store && K.store.get("lang", "en")) || "en"; },
    set: function (code) {
      if (K.store) K.store.set("lang", code);
      apply(code);
    },
    apply: apply,
    word: function (text) { var i = idx(this.get()); return i < 0 ? text : (tr(text, i) || text); }
  };
})();
