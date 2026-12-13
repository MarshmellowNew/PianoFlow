"use strict";
/* ---------- выгрузка нот в MusicXML (для MuseScore, Finale, Sibelius и др.) ---------- */
// Берёт текущие ноты в формате MEI и собирает партию фортепиано. Динамика, аппликатура и лиги в файл не попадают.
function meiToMusicXml(meiText, title){
  const doc = new DOMParser().parseFromString(meiText, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("ноты не читаются");
  const DIV = 24, esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const TYPE = {1:"whole", 2:"half", 4:"quarter", 8:"eighth", 16:"16th", 32:"32nd", 64:"64th", 128:"128th"};
  const ALTER = {s:1, f:-1, n:0, ss:2, x:2, ff:-2, su:1, fu:-1};
  const ACC = {s:"sharp", f:"flat", n:"natural", ss:"double-sharp", x:"double-sharp", ff:"flat-flat"};
  const SHARPS = ["F","C","G","D","A","E","B"], FLATS = ["B","E","A","D","G","C","F"];
  const keyFifths = v => { const m = /^(\d+)([sf])?/.exec(v || "0"); return m ? (m[2] === "f" ? -1 : 1) * +m[1] : 0; };
  const keyAlter = (fifths, step) => fifths > 0 ? (SHARPS.slice(0, fifths).includes(step) ? 1 : 0) : (FLATS.slice(0, -fifths).includes(step) ? -1 : 0);
  const sd = doc.querySelector("scoreDef"), staffDefs = [...doc.querySelectorAll("staffDef")];
  const staves = Math.max(1, staffDefs.length);
  let beats = +(sd?.getAttribute("meter.count") || 4), beatType = +(sd?.getAttribute("meter.unit") || 4), fifths = keyFifths(sd?.getAttribute("keysig"));
  const CLEF = {G:["G", 2], F:["F", 4], C:["C", 3]};
  const clefOf = n => {
    const d = staffDefs.find(s => s.getAttribute("n") == n) || staffDefs[n - 1]; const shape = d?.getAttribute("clef.shape") || (n === 1 ? "G" : "F");
    const line = d?.getAttribute("clef.line") || CLEF[shape][1]; return `<clef number="${n}"><sign>${shape}</sign><line>${line}</line></clef>`;
  };
  const ticksOf = el => {
    let d = +el.getAttribute("dur") || 4; if (el.parentElement?.localName === "chord" && !el.getAttribute("dur")) d = +el.parentElement.getAttribute("dur") || 4;
    const src = el.getAttribute("dur") ? el : el.parentElement, dots = +src.getAttribute("dots") || 0;
    let t = DIV * 4 / d * (2 - Math.pow(2, -dots)), cur = el.parentElement;
    for (let g = 0; g < 4 && cur; g++, cur = cur.parentElement) if (cur.localName === "tuplet") t = t * (+cur.getAttribute("numbase") || 2) / (+cur.getAttribute("num") || 3);
    return {t:Math.round(t), d, dots, tuplet:!!el.closest("tuplet"), el:src};
  };
  const tupletOf = el => { const tp = el.closest("tuplet"); return tp ? `<time-modification><actual-notes>${tp.getAttribute("num") || 3}</actual-notes><normal-notes>${tp.getAttribute("numbase") || 2}</normal-notes></time-modification>` : ""; };
  // лиги из отдельных элементов <tie startid endid>
  const tieStart = new Set(), tieStop = new Set();
  doc.querySelectorAll("tie").forEach(t => { const a = (t.getAttribute("startid") || "").replace("#", ""), b = (t.getAttribute("endid") || "").replace("#", ""); if (a) tieStart.add(a); if (b) tieStop.add(b); });
  const measures = [], endingOf = new Map();
  doc.querySelectorAll("measure, scoreDef").forEach(el => {
    if (el.localName === "scoreDef") { if (el.parentElement.localName === "section" || el.parentElement.localName === "ending") measures.push({key:el.getAttribute("keysig"), meter:[el.getAttribute("meter.count"), el.getAttribute("meter.unit")]}); return; }
    measures.push({el});
  });
  let out = "", num = 0, pendingKey = null, pendingMeter = null;
  const real = measures.filter(m => m.el);
  real.forEach((m, mi) => { const e = m.el.closest("ending"); m.ending = e ? e.getAttribute("n") : null; m.first = e && e.querySelector("measure") === m.el; m.last = e && [...e.querySelectorAll("measure")].pop() === m.el; });
  for (const m of measures) {
    if (!m.el) { if (m.key !== null && m.key !== undefined) pendingKey = keyFifths(m.key); if (m.meter[0] && m.meter[1]) pendingMeter = [+m.meter[0], +m.meter[1]]; continue; }
    num++;
    const meas = m.el, first = num === 1, acc = new Map();
    if (pendingKey !== null) { fifths = pendingKey; }
    if (pendingMeter) { beats = pendingMeter[0]; beatType = pendingMeter[1]; }
    let x = `<measure number="${num}">`;
    if (first || pendingKey !== null || pendingMeter) {
      x += `<attributes>` + (first ? `<divisions>${DIV}</divisions>` : "") + `<key><fifths>${fifths}</fifths></key>` + (first || pendingMeter ? `<time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>` : "")
        + (first ? `<staves>${staves}</staves>` + Array.from({length:staves}, (_, i) => clefOf(i + 1)).join("") : "") + `</attributes>`;
    }
    pendingKey = null; pendingMeter = null;
    const left = meas.getAttribute("left"), right = meas.getAttribute("right");
    if (left === "rptstart" || m.first) {
      x += `<barline location="left">` + (m.first ? `<ending number="${esc(m.ending)}" type="start"/>` : "") + (left === "rptstart" ? `<repeat direction="forward"/>` : "") + `</barline>`;
    }
    const measLen = DIV * 4 * beats / beatType; let used = 0;
    const staffEls = [...meas.children].filter(c => c.localName === "staff");
    for (let si = 0; si < staves; si++) {
      const st = staffEls.find(s => s.getAttribute("n") == si + 1) || staffEls[si]; if (!st) continue;
      [...st.children].filter(c => c.localName === "layer").forEach((layer, li) => {
        if (si > 0 || li > 0) { x += `<backup><duration>${used}</duration></backup>`; }
        used = 0; const voice = si * 4 + li + 1;
        const walk = els => els.forEach(el => {
          const ln = el.localName;
          if (["beam", "tuplet", "graceGrp"].includes(ln)) return walk([...el.children]);
          if (ln === "mRest") { x += `<note><rest measure="yes"/><duration>${measLen}</duration><voice>${voice}</voice><staff>${si + 1}</staff></note>`; used += measLen; return; }
          if (ln !== "note" && ln !== "rest" && ln !== "chord") return;
          const items = ln === "chord" ? [...el.children].filter(c => c.localName === "note") : [el], info = ticksOf(ln === "chord" ? el : el);
          const grace = el.hasAttribute("grace");
          items.forEach((it, k) => {
            const id = it.getAttribute("xml:id") || it.getAttributeNS("http://www.w3.org/XML/1998/namespace", "id") || "";
            let tie = it.getAttribute("tie") || ""; const hasStart = /[im]/.test(tie) || tieStart.has(id), hasStop = /[mt]/.test(tie) || tieStop.has(id);
            let n = "<note>" + (grace ? "<grace/>" : "") + (k ? "<chord/>" : "");
            if (ln === "rest") n += "<rest/>";
            else {
              const step = (it.getAttribute("pname") || "c").toUpperCase(), oct = it.getAttribute("oct") || "4", key = step + oct;
              const a = it.getAttribute("accid"), g = it.getAttribute("accid.ges"); let alter;
              if (a && a in ALTER) { alter = ALTER[a]; acc.set(key, alter); } else if (g && g in ALTER) { alter = ALTER[g]; acc.set(key, alter); } else alter = acc.has(key) ? acc.get(key) : keyAlter(fifths, step);
              n += `<pitch><step>${step}</step>` + (alter ? `<alter>${alter}</alter>` : "") + `<octave>${oct}</octave></pitch>`;
            }
            const base = ticksOf(ln === "chord" ? el : it);
            if (!grace) n += `<duration>${base.t}</duration>`;
            if (hasStop) n += `<tie type="stop"/>`; if (hasStart) n += `<tie type="start"/>`;
            n += `<voice>${voice}</voice><type>${TYPE[base.d] || "quarter"}</type>` + "<dot/>".repeat(base.dots || 0);
            const a2 = ln === "rest" ? null : it.getAttribute("accid"); if (a2 && ACC[a2]) n += `<accidental>${ACC[a2]}</accidental>`;
            n += tupletOf(it) + `<staff>${si + 1}</staff>`;
            if (hasStart || hasStop) n += "<notations>" + (hasStop ? `<tied type="stop"/>` : "") + (hasStart ? `<tied type="start"/>` : "") + "</notations>";
            x += n + "</note>";
          });
          if (!grace) used += info.t;
        });
        walk([...layer.children]);
      });
    }
    const hasRight = ["rptend", "end", "dbl"].includes(right) || m.last;
    if (hasRight) {
      x += `<barline location="right">` + (right === "end" ? `<bar-style>light-heavy</bar-style>` : right === "dbl" ? `<bar-style>light-light</bar-style>` : right === "rptend" ? `<bar-style>light-heavy</bar-style>` : "")
        + (m.last ? `<ending number="${esc(m.ending)}" type="${right === "rptend" ? "stop" : "discontinue"}"/>` : "") + (right === "rptend" ? `<repeat direction="backward"/>` : "") + `</barline>`;
    }
    out += x + "</measure>";
  }
  return `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`
    + `<score-partwise version="3.1"><work><work-title>${esc(title || "Piano Flow")}</work-title></work><part-list><score-part id="P1"><part-name>Фортепиано</part-name></score-part></part-list><part id="P1">${out}</part></score-partwise>`;
}
