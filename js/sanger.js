// Koshika Sanger Viewer: opens the .ab1 file a sequencing service emails back.
// ABIF is Applied Biosystems' own format: a short header, then a directory of tagged records.
// We read the four dye traces (DATA9–12), the base calls (PBAS), the per-base quality (PCON)
// and the peak positions (PLOC), draw the chromatogram, and trim the ends by quality
// using Mott's algorithm, which is what phred and most assemblers use.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  /* ---------------- ABIF reader ---------------- */
  function readAbif(buf) {
    var d = new DataView(buf);
    var magic = String.fromCharCode(d.getUint8(0), d.getUint8(1), d.getUint8(2), d.getUint8(3));
    if (magic !== "ABIF") throw new Error("This is not an .ab1 file: it does not start with ABIF");
    // The header's own directory entry sits at byte 6 and describes where the directory is.
    var numEntries = d.getInt32(18), dirOffset = d.getInt32(26);
    var tags = {};
    for (var i = 0; i < numEntries; i++) {
      var p = dirOffset + i * 28;
      if (p + 28 > buf.byteLength) break;
      var name = String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3));
      var num = d.getInt32(p + 4), etype = d.getInt16(p + 8), esize = d.getInt16(p + 10);
      var n = d.getInt32(p + 12), dsize = d.getInt32(p + 16), doff = d.getInt32(p + 20);
      // Four bytes or fewer are stored in the offset field itself rather than elsewhere.
      var off = dsize <= 4 ? p + 20 : doff;
      tags[name + num] = { type: etype, size: esize, n: n, bytes: dsize, off: off };
    }
    function bytes(key) {
      var t = tags[key]; if (!t) return null;
      var out = [];
      for (var i = 0; i < t.n; i++) out.push(d.getUint8(t.off + i));
      return out;
    }
    function val(key) {
      var t = tags[key]; if (!t) return null;
      var out = [], i, o = t.off;
      try {
        if (t.type === 2 || t.type === 18 || t.type === 19) {       // char / pString / cString
          var start = o, len = t.bytes;
          if (t.type === 18) { len = d.getUint8(o); start = o + 1; }
          if (t.type === 19) { len = t.bytes - 1; }
          var s = "";
          for (i = 0; i < len; i++) s += String.fromCharCode(d.getUint8(start + i));
          return s;
        }
        for (i = 0; i < t.n; i++) {
          if (t.type === 1) out.push(d.getUint8(o + i));
          else if (t.type === 3) out.push(d.getUint16(o + i * 2));
          else if (t.type === 4) out.push(d.getInt16(o + i * 2));
          else if (t.type === 5) out.push(d.getInt32(o + i * 4));
          else if (t.type === 7) out.push(d.getInt32(o + i * 4) / 65536);
          else if (t.type === 10) out.push(d.getInt16(o + i * 4) + "-" + d.getUint8(o + i * 4 + 2) + "-" + d.getUint8(o + i * 4 + 3));
          else if (t.type === 11) out.push(d.getUint8(o + i * 4) + ":" + d.getUint8(o + i * 4 + 1));
        }
      } catch (e) { return null; }
      return out;
    }
    var order = (val("FWO_1") || "GATC").toUpperCase();              // which dye is in which DATA channel
    var traces = {};
    [9, 10, 11, 12].forEach(function (ch, i) {
      var v = val("DATA" + ch);
      if (v) traces[order[i] || "ACGT"[i]] = v;
    });
    var bases = (val("PBAS2") || val("PBAS1") || "").toUpperCase();
    var qual = bytes("PCON2") || bytes("PCON1") || [];   // quality is bytes, not text
    var loc = val("PLOC2") || val("PLOC1") || [];
    if (!bases) throw new Error("No base calls were found in this file");
    return {
      bases: bases, qual: qual, loc: loc, traces: traces, order: order,
      sample: (val("SMPL1") || "").trim(),
      machine: (val("MCHN1") || "").trim(),
      run: ((val("RUND1") || [])[0] || "") + " " + ((val("RUNT1") || [])[0] || ""),
      dye: (val("DySN1") || "").trim()
    };
  }

  /* ---------------- quality trimming (Mott) ---------------- */
  // Each base scores (cutoff − error probability). The best-scoring stretch is the good read.
  function mott(qual, cut) {
    var n = qual.length, best = { s: 0, a: 0, b: -1 }, run = 0, start = 0, score = 0;
    var lim = Math.pow(10, -cut / 10);
    for (var i = 0; i < n; i++) {
      var p = Math.pow(10, -(qual[i] || 0) / 10);
      var s = lim - p;
      if (score + s > 0) { if (score === 0) start = i; score += s; }
      else { score = 0; }
      if (score > best.s) { best = { s: score, a: start, b: i }; }
      void run;
    }
    return best.b >= best.a ? { from: best.a, to: best.b } : { from: 0, to: -1 };
  }
  function meanQ(q, a, b) {
    if (!q.length) return 0;
    a = a == null ? 0 : a; b = b == null ? q.length - 1 : b;
    var s = 0, n = 0;
    for (var i = a; i <= b && i < q.length; i++) { s += q[i] || 0; n++; }
    return n ? s / n : 0;
  }

  /* ---------------- state ---------------- */
  var R = null, trim = null, pos = 0, span = 60;
  var COL = { A: "#16a34a", C: "#2563eb", G: "#111827", T: "#dc2626", N: "#9ca3af" };

  function load(buf, filename) {
    R = readAbif(buf);
    R.file = filename;
    retrim();
    pos = trim.from;
    report();
    draw();
  }
  function retrim() {
    var cut = +$("sgqCut").value;
    trim = R.qual.length ? mott(R.qual, cut) : { from: 0, to: R.bases.length - 1 };
    if (trim.to < trim.from) trim = { from: 0, to: -1 };
  }

  function report() {
    var n = R.bases.length, good = trim.to >= trim.from ? trim.to - trim.from + 1 : 0;
    var mq = meanQ(R.qual), tq = meanQ(R.qual, trim.from, trim.to);
    var ns = (R.bases.match(/N/g) || []).length;
    var q20 = R.qual.filter(function (q) { return q >= 20; }).length;
    $("sgqStat").innerHTML = '<div class="kpis">' +
      kpi(n.toLocaleString("en-IN"), "bases called") +
      kpi(good.toLocaleString("en-IN"), "after trimming") +
      kpi(mq.toFixed(0), "mean quality (whole read)") +
      kpi(tq.toFixed(0), "mean quality (trimmed)") +
      kpi(R.qual.length ? Math.round(100 * q20 / n) + "%" : "—", "bases at Q20 or better") +
      kpi(ns, "ambiguous (N)") + "</div>" +
      '<div class="scroll" style="margin-top:12px"><table class="t">' +
      (R.sample ? "<tr><td>Sample</td><td><b>" + esc(R.sample) + "</b></td></tr>" : "") +
      (R.file ? "<tr><td>File</td><td>" + esc(R.file) + "</td></tr>" : "") +
      (R.machine ? "<tr><td>Instrument</td><td>" + esc(R.machine) + "</td></tr>" : "") +
      (R.run.trim() ? "<tr><td>Run</td><td>" + esc(R.run.trim()) + "</td></tr>" : "") +
      "<tr><td>Dye order</td><td class=\"mono\">" + esc(R.order) + "</td></tr>" +
      (trim.to >= trim.from ? "<tr><td>Good region</td><td class=\"mono\">base " + (trim.from + 1) + " to " + (trim.to + 1) + "</td></tr>" : "") +
      "</table></div>" + advice(n, good, tq, ns);
    links();
  }
  function kpi(v, l) { return '<div class="kpi"><b>' + esc(String(v)) + "</b><span>" + esc(l) + "</span></div>"; }

  function advice(n, good, tq, ns) {
    var m = [];
    if (!R.qual.length) m.push("This file carries no quality values, so the trimming above is only a guess. Judge it by the peaks instead: even, well separated peaks are good.");
    if (good < 100 && R.qual.length) m.push("Only " + good + " bases survive trimming. That usually means the reaction failed, the template was too dilute, or the primer bound in more than one place.");
    if (tq < 20 && R.qual.length) m.push("Mean quality of the trimmed read is " + tq.toFixed(0) + ", which is low. Below about Q20 one base in a hundred is wrong.");
    if (ns > n * 0.05) m.push(ns + " bases could not be called. Overlapping peaks usually mean two different templates in the same tube, or a heterozygous position if this is from a diploid.");
    if (good >= 400 && tq >= 30) m.push("This is a clean read: " + good + " usable bases at mean quality " + tq.toFixed(0) + ".");
    return m.length ? '<div class="callout" style="margin-top:12px">' + m.map(esc).join("<br>") + "</div>" : "";
  }

  function seqOut(trimmed) {
    if (!R) return "";
    return trimmed && trim.to >= trim.from ? R.bases.slice(trim.from, trim.to + 1) : R.bases;
  }
  function links() {
    var name = (R.sample || R.file || "read").replace(/\.ab1$/i, "");
    $("sgqOut").innerHTML =
      '<div class="row"><button class="btn sm" id="sgqMb">Identify the organism</button><button class="btn sm line" id="sgqWb">Send to Workbench</button><button class="btn sm line" id="sgqBl">Send to BLAST</button><button class="btn sm line" id="sgqFa">Download FASTA</button><button class="btn sm alt" id="sgqSave">Save</button></div>' +
      '<label class="chip" style="margin-top:12px;display:inline-block"><input type="checkbox" id="sgqTrimmed" checked> Use the trimmed sequence</label>' +
      '<textarea class="in mono" id="sgqSeq" rows="5" readonly style="margin-top:10px"></textarea>';
    var fill = function () { $("sgqSeq").value = Seq.fasta(name, seqOut($("sgqTrimmed").checked)); };
    $("sgqTrimmed").onchange = fill; fill();
    // The commonest reason a department sends a sample out at all is to name the organism,
    // so that route is the first button rather than something to be assembled by hand.
    $("sgqMb").onclick = function () { K.handoff("microbe", { seq: $("sgqSeq").value }); };
    $("sgqWb").onclick = function () { K.handoff("workbench", { seq: $("sgqSeq").value }); };
    $("sgqBl").onclick = function () { K.handoff("blast", { seq: $("sgqSeq").value }); };
    $("sgqFa").onclick = function () { K.download(name + ".fasta", $("sgqSeq").value); };
    $("sgqSave").onclick = function () { K.saved.add("sanger", "Read: " + name + " (" + seqOut(true).length + " bp)", { fasta: $("sgqSeq").value }); };
  }

  /* ---------------- chromatogram ---------------- */
  function draw() {
    var cv = $("sgqCv"); if (!cv || !R) return;
    var ctx = cv.getContext("2d");
    var W = Math.max(340, Math.min(1100, cv.parentNode.clientWidth - 12)), H = 318, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d; cv.style.width = "100%"; cv.style.maxWidth = W + "px"; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

    var nb = R.bases.length;
    pos = Math.max(0, Math.min(nb - 1, pos));
    var a = Math.floor(pos), b = Math.min(nb - 1, a + span - 1);
    var haveTrace = R.loc.length === nb && Object.keys(R.traces).length;
    var x0 = 34, plotW = W - x0 - 10, top = 56, plotH = H - top - 62;

    // quality bars behind the trace
    if (R.qual.length) {
      for (var i = a; i <= b; i++) {
        var q = R.qual[i] || 0, bw = plotW / (b - a + 1), bx = x0 + (i - a) * bw;
        var h = Math.min(1, q / 50) * 26;
        ctx.fillStyle = q >= 30 ? "#bbf7d0" : q >= 20 ? "#fde68a" : "#fecaca";
        ctx.fillRect(bx + 1, top - 30 + (26 - h), Math.max(1, bw - 2), h);
      }
      ctx.fillStyle = "#94a3b8"; ctx.font = "500 9.5px Inter, system-ui, sans-serif"; ctx.textAlign = "left";
      ctx.fillText("quality", 4, top - 18);
    }

    if (haveTrace) {
      var s0 = R.loc[a], s1 = R.loc[b], padS = Math.round((s1 - s0) / Math.max(1, (b - a)) / 2);
      s0 = Math.max(0, s0 - padS); s1 = s1 + padS;
      var maxY = 1;
      Object.keys(R.traces).forEach(function (base) {
        var t = R.traces[base];
        for (var k = s0; k <= s1 && k < t.length; k++) if (t[k] > maxY) maxY = t[k];
      });
      Object.keys(R.traces).forEach(function (base) {
        var t = R.traces[base];
        ctx.strokeStyle = COL[base] || "#64748b"; ctx.lineWidth = 1.4; ctx.beginPath();
        for (var k = s0; k <= s1 && k < t.length; k++) {
          var X = x0 + plotW * (k - s0) / Math.max(1, s1 - s0);
          var Y = top + plotH - (t[k] / maxY) * plotH;
          if (k === s0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        }
        ctx.stroke();
      });
      // base letters above their peaks
      ctx.textAlign = "center"; ctx.font = "600 12px ui-monospace, Menlo, monospace";
      for (i = a; i <= b; i++) {
        var X2 = x0 + plotW * (R.loc[i] - s0) / Math.max(1, s1 - s0);
        var ch = R.bases[i];
        var inTrim = i >= trim.from && i <= trim.to;
        ctx.fillStyle = inTrim ? (COL[ch] || "#64748b") : "#cbd5e1";
        ctx.fillText(ch, X2, top - 36);
      }
    } else {
      ctx.fillStyle = "#64748b"; ctx.font = "500 13px Inter, system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("This file has base calls but no trace data, so only the sequence is shown.", W / 2, top + plotH / 2);
      ctx.textAlign = "left"; ctx.font = "600 13px ui-monospace, Menlo, monospace";
      var line = R.bases.slice(a, b + 1);
      ctx.fillStyle = "#0f172a"; ctx.fillText(line, x0, top + plotH / 2 + 26);
    }

    // position scale
    ctx.fillStyle = "#64748b"; ctx.font = "500 10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText("base " + (a + 1), x0, H - 32);
    ctx.textAlign = "right"; ctx.fillText("base " + (b + 1) + " of " + nb.toLocaleString("en-IN"), W - 10, H - 32);
    if (trim.to >= trim.from) {
      var tw = W - x0 - 10;
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x0, H - 24, tw, 6);
      ctx.fillStyle = "#4f46e5";
      ctx.fillRect(x0 + tw * trim.from / nb, H - 24, Math.max(2, tw * (trim.to - trim.from + 1) / nb), 6);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x0 + tw * a / nb, H - 26, Math.max(2, tw * (b - a + 1) / nb), 10);
      ctx.fillStyle = "#94a3b8"; ctx.textAlign = "left"; ctx.font = "500 9.5px Inter, system-ui, sans-serif";
      ctx.fillText("purple: the good region kept after trimming · black: the part you are looking at", x0, H - 6);
    }
  }

  /* ---------------- wiring ---------------- */
  function open(file) {
    if (!file) return;
    if (!/\.ab1$|\.abi$|\.fsa$/i.test(file.name)) K.toast("Expecting a .ab1 file, trying anyway…");
    file.arrayBuffer().then(function (buf) {
      try { load(buf, file.name); K.toast("Opened " + file.name); }
      catch (e) { K.error($("sgqStat"), "Could not read this file: " + e.message + ". A sequencing service usually sends .ab1; a .pdf or .txt of the sequence will not work here, but you can paste that into the Workbench instead."); }
    });
  }

  K.views.sanger = {
    init: function () {
      $("sgqFile").onchange = function (e) { open(e.target.files[0]); e.target.value = ""; };
      var drop = $("sgqDrop");
      ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
      ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
      drop.addEventListener("drop", function (e) { open(e.dataTransfer.files[0]); });
      drop.onclick = function () { $("sgqFile").click(); };
      $("sgqCut").oninput = function () { $("sgqCutV").textContent = $("sgqCut").value; if (R) { retrim(); report(); draw(); } };
      $("sgqSpan").oninput = function () { span = +$("sgqSpan").value; $("sgqSpanV").textContent = span; draw(); };
      $("sgqPos").oninput = function () { if (!R) return; pos = Math.round(R.bases.length * (+$("sgqPos").value) / 100); draw(); };
      $("sgqPrev").onclick = function () { pos -= span; draw(); sync(); };
      $("sgqNext").onclick = function () { pos += span; draw(); sync(); };
      window.addEventListener("resize", function () { if ($("sgqCv") && $("sgqCv").offsetParent) draw(); });
    },
    show: function () { if (R) draw(); }
  };
  function sync() { if (R) $("sgqPos").value = Math.round(100 * pos / Math.max(1, R.bases.length)); }
})();
