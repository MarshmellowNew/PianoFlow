"use strict";
/* ---------- ноты: гравировка Verovio, документ в формате MEI ---------- */
let meta = {num:4, den:4, sf:0}, tk = null, mei = "", drawn = false, marks = [], measureQ = [], measureIds = [], selected = null, history_ = [];
let titleNow = "";
const engine = new Promise((resolve, reject) => {
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/verovio@6.4.1/dist/verovio-toolkit-wasm.js";
  s.crossOrigin = "anonymous"; // так движок можно сохранить для работы без интернета
  s.onload = () => { const ready = () => resolve(tk = new verovio.toolkit());
    verovio.module.calledRun ? ready() : verovio.module.onRuntimeInitialized = ready; };
  s.onerror = () => reject(Error("не загрузился нотный движок, проверьте интернет"));
  document.head.append(s);
});
engine.catch(() => {});
const xmlDoc = text => new DOMParser().parseFromString(text, "application/xml");
const xid = el => el.getAttribute("xml:id");

// ноты для клавиш и звука берутся прямо из партитуры: повторы, лиги, оттенки, педаль
const base = id => id.replace(/-rend\d+$/, ""); // копии нот в повторах
function flatRepeats(text){
  if (!/rpt|<ending/.test(text)) return text;
  const d = xmlDoc(text);
  d.querySelectorAll("measure").forEach(m => { if (/^rpt/.test(m.getAttribute("left") || "")) m.removeAttribute("left"); if (/^rpt/.test(m.getAttribute("right") || "")) m.removeAttribute("right"); });
  d.querySelectorAll("ending").forEach(e => { while (e.firstChild) e.before(e.firstChild); e.remove(); });
  return new XMLSerializer().serializeToString(d);
}
// повторы разворачиваем сами (repeatPlan), поэтому для времени берём ноты без знаков повтора
function timemapOf(opts){
  const flat = flatRepeats(mei);
  if (flat === mei) return tk.renderToTimemap(opts);
  tk.loadData(flat); const map = tk.renderToTimemap(opts);
  tk.loadData(mei); tk.renderToTimemap({}); // без этого getMIDIValuesForElement не работает
  return map;
}
function readScore(){
  tk.loadData(mei); mei = tk.getMEI(); // у каждой ноты появляется свой идентификатор
  const map = timemapOf({includeMeasures:true}), doc = xmlDoc(mei);
  const byId = new Map([...doc.getElementsByTagName("*")].filter(xid).map(e => [xid(e), e]));
  const tieEnds = new Set([...doc.getElementsByTagName("tie")].map(t => (t.getAttribute("endid") || "").slice(1)));
  const list = [], open = new Map(), pedals = [], levels = [];
  let level = 70, wedge = null, qEnd = 0, msEnd = 0;
  measureQ = []; measureIds = []; const measureSec = [];
  for (const ev of map) {
    const q = ev.qstamp, sec = ev.tstamp / 1000; qEnd = q; msEnd = sec;
    for (const id of (ev.off || [])) { const n = open.get(id); if (n) { n.end = sec; n.qe = q; open.delete(id); } }
    if (ev.measureOn) {
      measureQ.push(q); measureSec.push(sec); measureIds.push(base(ev.measureOn));
      const m = byId.get(base(ev.measureOn)), unit = meta.den;
      for (const el of m ? m.children : []) {
        const ref = byId.get((el.getAttribute("startid") || "").slice(1));
        const beat = +(el.getAttribute("tstamp") || (ref ? 1 : 0)); if (!beat) continue;
        const at = q + (beat - 1) * 4 / unit;
        if (el.localName === "dynam") {
          const v = +el.getAttribute("val") || {ppp:20, pp:33, p:49, mp:64, mf:80, f:96, ff:112, fff:124}[el.textContent.trim()];
          if (v) levels.push({q:at, v, ref:ref && xid(ref)});
        }
        if (el.localName === "hairpin") {
          const [bars, to] = (el.getAttribute("tstamp2") || "0m+" + (beat + 2)).split("m+").map(Number);
          levels.push({q:at, ramp:el.getAttribute("form") === "cres" ? 18 : -18, until:at + Math.max(1, (bars * meta.num + to - beat) * 4 / unit), ref:ref && xid(ref)});
        }
        if (el.localName === "pedal") pedals.push({q:at, dir:el.getAttribute("dir")});
      }
    }
    for (const id of ev.on || []) {
      const own = base(id), el = byId.get(own), info = tk.getMIDIValuesForElement(own);
      if (!el || !info || info.pitch < LOW || info.pitch > HIGH) continue;
      const staff = +(el.getAttribute("staff") || el.closest("staff")?.getAttribute("n") || 1);
      if (tieEnds.has(own) || ["t","m"].includes(el.getAttribute("tie"))) {
        const prev = [...list].reverse().find(n => n.n === info.pitch && n.track === staff - 1);
        if (prev) { open.set(id, prev); continue; }
      }
      const art = (el.getAttribute("artic") || "") + (el.closest("chord")?.getAttribute("artic") || "") + [...el.getElementsByTagName("artic")].map(a => a.getAttribute("artic")).join();
      const note = {n:info.pitch, id:own, track:staff - 1, start:sec, end:null, q, qe:q, v:70, stacc:art.includes("stacc"), accent:art.includes("acc")};
      list.push(note); open.set(id, note);
    }
  }
  open.forEach(n => { n.end = Math.max(n.start + .2, msEnd); n.qe = Math.max(n.q + .25, qEnd); });
  // оттенки и вилки крещендо/диминуэндо превращаются в силу звука
  levels.sort((a, b) => a.q - b.q);
  let i = 0;
  for (const n of list) {
    while (i < levels.length && levels[i].q <= n.q + .001) { const l = levels[i++]; if (l.v) { level = l.v; wedge = null; } else wedge = l; }
    let v = level;
    if (wedge) { const k = Math.min(1, (n.q - wedge.q) / (wedge.until - wedge.q)); v = level + wedge.ramp * k; if (k >= 1) { level = v; wedge = null; } }
    n.v = Math.round(Math.max(15, Math.min(127, v + (n.accent ? 18 : 0))));
    if (n.end === null || n.end <= n.start) n.end = n.start + .12;
    n.pe = n.end;
    if (n.stacc) n.end = n.pe = n.start + (n.end - n.start) * .45;
  }
  pedals.sort((a, b) => a.q - b.q);
  for (const n of list) {
    const before = [...pedals].reverse().find(p => p.q <= n.qe - .01);
    if (before && before.dir !== "up") { const up = pedals.find(p => p.q >= n.qe && p.dir !== "down"); if (up) { const a = list.find(o => o.q >= up.q); if (a) n.pe = Math.max(n.end, a.start); } }
  }
  // аппликатура, если она записана в нотах или добавлена вами
  const fingers = new Map();
  for (const f of doc.getElementsByTagName("fing")) { const id = (f.getAttribute("startid") || "").slice(1), v = f.textContent.trim(); if (id && /^[1-5]$/.test(v)) fingers.set(id, v); }
  list.forEach(n => n.finger = fingers.get(n.id));
  const plan = repeatPlan(doc, measureQ, measureSec, qEnd, msEnd);
  if (plan) {
    const out = [];
    plan.order.forEach((mi, pos) => {
      const lo = measureQ[mi] - 1e-6, hi = mi + 1 < measureQ.length ? measureQ[mi + 1] - 1e-6 : Infinity, dq = plan.newQ[pos] - measureQ[mi], ds = plan.newSec[pos] - measureSec[mi];
      for (const n of list) if (n.q >= lo && n.q < hi) out.push({...n, q:n.q + dq, qe:n.qe + dq, start:n.start + ds, end:n.end + ds, pe:n.pe + ds});
    });
    out.sort((a, b) => a.start - b.start);
    measureQ = plan.order.map((_, p) => plan.newQ[p]); measureIds = plan.order.map(mi => measureIds[mi]);
    out.fromScore = true; out.meta = meta; return out;
  }
  list.fromScore = true; list.meta = meta;
  return list;
}
// порядок игры с повторами: «|:» … «:|» и первая/вторая концовки; Verovio для MEI сам их не разворачивает
function repeatPlan(doc, mq, msec, qEnd, secEnd){
  const ms = [...doc.getElementsByTagName("measure")];
  if (!ms.length || ms.length !== mq.length) return null; // уже развёрнуто движком или что-то не сошлось
  const fl = ms.map(m => ({sr:m.getAttribute("left") === "rptstart", er:m.getAttribute("right") === "rptend", volta:m.parentElement.localName === "ending" ? +m.parentElement.getAttribute("n") || 0 : 0}));
  if (!fl.some(f => f.er)) return null;
  const order = [], done = new Set(); let i = 0, rs = 0, second = false, guard = 0;
  while (i < ms.length && guard++ < ms.length * 4) {
    const f = fl[i];
    if (f.sr) rs = i;
    if (second && f.volta === 1) { i++; continue; }
    order.push(i);
    if (f.er && !done.has(i)) { done.add(i); second = true; i = rs; continue; }
    if (f.er && done.has(i)) { second = false; rs = i + 1; }
    i++;
  }
  if (mq.length > 1) { const bar = meta.num * 4 / meta.den, rate = (msec.at(-1) - msec.at(-2)) / (mq.at(-1) - mq.at(-2)); qEnd = mq.at(-1) + bar; secEnd = msec.at(-1) + bar * rate; }
  const newQ = [], newSec = []; let aq = 0, as = 0;
  order.forEach(mi => { newQ.push(aq); newSec.push(as); aq += (mi + 1 < mq.length ? mq[mi + 1] : qEnd) - mq[mi]; as += (mi + 1 < msec.length ? msec[mi + 1] : secEnd) - msec[mi]; });
  return order.length === ms.length ? null : {order, newQ, newSec, baseQ:mq.slice(), baseSec:msec.slice()};
}
function expandMarks(list, plan){
  if (!plan) return list;
  const out = [];
  for (const m of list) {
    let mi = 0; while (mi + 1 < plan.baseQ.length && plan.baseQ[mi + 1] <= m.q + 1e-6) mi++;
    plan.order.forEach((o, pos) => { if (o === mi) out.push({...m, q:m.q + plan.newQ[pos] - plan.baseQ[mi]}); });
  }
  return out.sort((a, b) => a.q - b.q);
}
function readMeta(){
  const d = xmlDoc(mei), attr = (tags, name) => { for (const t of tags) for (const e of d.getElementsByTagName(t[0])) if (e.getAttribute(t[1])) return e.getAttribute(t[1]); return name; };
  const sig = String(attr([["keySig","sig"],["scoreDef","keysig"],["scoreDef","key.sig"],["staffDef","key.sig"]], "0"));
  meta = {num:parseInt(attr([["meterSig","count"],["scoreDef","meter.count"],["staffDef","meter.count"]], 4)) || 4,
          den:+attr([["meterSig","unit"],["scoreDef","meter.unit"],["staffDef","meter.unit"]], 4) || 4,
          sf:sig.endsWith("f") ? -parseInt(sig) : parseInt(sig) || 0};
}
async function openScore(data, title, zipped){
  try {
    status("Открываю ноты…"); await engine;
    if (!(zipped ? tk.loadZipDataBase64(data) : tk.loadData(data))) throw Error("файл не похож на ноты");
    mei = tk.getMEI(); history_ = []; selected = null; readMeta();
    const list = readScore(); recorded = [];
    load(list, title);
    return true;
  } catch (e) { status("Не удалось открыть: " + e.message); }
}

// из MIDI, записи и аудио собираем партитуру сами (длительности округляются)
const PC = [0,2,4,5,7,9,11], LETTERS = "cdefgab";
function keyMap(sf){ const k = {}; [..."fcgdaeb"].slice(0, Math.max(0, sf)).forEach(l => k[l] = 1); [..."beadgcf"].slice(0, Math.max(0, -sf)).forEach(l => k[l] = -1); return k; }
function spell(midi, sf, prefer = sf){
  const key = keyMap(sf);
  let i = PC.findIndex((p, j) => (p + (key[LETTERS[j]] || 0) + 12) % 12 === midi % 12), alter;
  if (i >= 0) alter = key[LETTERS[i]] || 0;
  else { alter = 0; i = PC.indexOf(midi % 12); if (i < 0) { alter = prefer < 0 ? -1 : 1; i = PC.indexOf((midi - alter + 12) % 12); } }
  const pname = LETTERS[i], oct = Math.floor((midi - alter) / 12) - 1;
  const shown = alter !== 0 || key[pname] ? ` accid="${alter > 0 ? "s" : alter < 0 ? "f" : "n"}"` : "";
  return {pname, oct, alter, shown};
}
function buildMei(list, info){
  const bar = info.num * 16 / info.den, beat = info.den === 8 && info.num % 3 === 0 ? 6 : 16 / info.den;
  const sf = Math.max(-7, Math.min(7, info.sf)), q = v => Math.round(v * 4);
  const keyOf = mi => { const k = info.flags?.[mi]?.key; return k === undefined || k === null ? sf : Math.max(-7, Math.min(7, k)); };
  const total = Math.ceil(Math.max(bar, ...list.map(e => Math.max(q(e.qe), q(e.q) + 1))) / bar) * bar;
  const DUR = {16:'dur="1"', 12:'dur="2" dots="1"', 8:'dur="2"', 6:'dur="4" dots="1"', 4:'dur="4"', 3:'dur="8" dots="1"', 2:'dur="8"', 1:'dur="16"'};
  const voice = right => {
    const groups = new Map();
    list.filter(e => e.right === right).forEach(e => { const at = q(e.q), g = groups.get(at) || {at, len:1, notes:new Set()}; g.len = Math.max(g.len, q(e.qe) - at); g.notes.add(e.n); groups.set(at, g); });
    const events = [...groups.values()].sort((a, b) => a.at - b.at), spans = [];
    let t = 0;
    events.forEach((g, i) => {
      if (g.at > t) spans.push({at:t, len:g.at - t});
      const until = events[i + 1]?.at ?? total; let len = Math.min(g.len, until - g.at); if (until - g.at - len === 1) len++;
      spans.push({...g, len}); t = g.at + len;
    });
    if (t < total) spans.push({at:t, len:total - t});
    const bars = Array.from({length:total / bar}, () => []);
    for (const s of spans) {
      let at = s.at, left = s.len, first = true;
      while (left > 0) {
        const len = [16,12,8,6,4,3,2,1].find(v => v <= Math.min(left, bar - at % bar));
        let xml = `<rest ${DUR[len]}/>`;
        if (s.notes) {
          const tie = left > len ? (first ? ' tie="i"' : ' tie="m"') : (first ? "" : ' tie="t"');
          const names = [...s.notes].sort((a, b) => a - b).map(n => { const p = spell(n, keyOf(Math.floor(at / bar))); return `pname="${p.pname}" oct="${p.oct}"${p.shown}`; });
          xml = names.length > 1 ? `<chord ${DUR[len]}>` + names.map(n => `<note ${n}${tie}/>`).join("") + "</chord>" : `<note ${DUR[len]} ${names[0]}${tie}/>`;
        }
        bars[Math.floor(at / bar)].push({xml, beat:Math.floor(at % bar / beat), short:len < 4 && !!s.notes});
        at += len; left -= len; first = false;
      }
    }
    return bars.map(parts => {
      let out = "";
      for (let i = 0; i < parts.length;) {
        let j = i + 1;
        while (parts[i].short && parts[j]?.short && parts[j].beat === parts[i].beat) j++;
        const piece = parts.slice(i, j).map(p => p.xml).join("");
        out += j - i > 1 ? `<beam>${piece}</beam>` : piece; i = j;
      }
      return out;
    });
  };
  const r = voice(true), l = voice(false);
  const MARKS = [[40,"pp"],[55,"p"],[70,"mp"],[85,"mf"],[102,"f"],[128,"ff"]];
  let last = "";
  const measures = r.map((rm, i) => {
    const here = list.filter(e => q(e.q) >= i * bar && q(e.q) < (i + 1) * bar);
    let dyn = "";
    if (here.length) { const avg = here.reduce((s, e) => s + (e.v || 80), 0) / here.length, mark = MARKS.find(m => avg < m[0])?.[1] || "ff";
      if (mark !== last) { dyn = `<dynam staff="1" tstamp="1" place="below">${mark}</dynam>`; last = mark; } }
    const f = info.flags?.[i] || {}, isLast = i === r.length - 1;
    const edge = (f.sr ? ' left="rptstart"' : "") + (f.er ? ' right="rptend"' : isLast ? ' right="end"' : "");
    const kk = keyOf(i), sd = i > 0 && kk !== keyOf(i - 1) ? `<scoreDef keysig="${kk === 0 ? "0" : Math.abs(kk) + (kk > 0 ? "s" : "f")}"/>` : "";
    return {v:f.volta || 0, sd, xml:`<measure n="${i + 1}"${edge}><staff n="1"><layer n="1">${rm}</layer></staff><staff n="2"><layer n="1">${l[i]}</layer></staff>${dyn}</measure>`};
  }).reduce((out, m, i, all) => out + (m.sd || "") + (m.v && all[i - 1]?.v !== m.v ? `<ending n="${m.v}">` : "") + m.xml + (m.v && all[i + 1]?.v !== m.v ? "</ending>" : ""), "");
  const bpm = list.length > 1 ? Math.round(60 * (list.at(-1).q - list[0].q) / Math.max(.1, list.at(-1).start - list[0].start)) || 120 : 120;
  return `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="${info.num}" meter.unit="${info.den}" keysig="${sf === 0 ? "0" : Math.abs(sf) + (sf > 0 ? "s" : "f")}" midi.bpm="${bpm}"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${measures}</section></score></mdiv></body></music></mei>`;
}

async function renderScore(){
  drawn = true; marks = []; const paper = $("paper");
  if (!notes.length) { paper.innerHTML = "<p style='text-align:center'>Выберите пьесу или запишите свою игру, и здесь появятся ноты.</p>"; return; }
  try { await engine; } catch (e) { drawn = false; paper.textContent = e.message; return; }
  const width = Math.max(320, Math.min(1100, $("score").clientWidth - 16)), scale = width < 600 ? 34 : 42;
  tk.setOptions({pageWidth:Math.round(width * 100 / scale), pageHeight:60000, scale, adjustPageHeight:true, svgViewBox:true, header:"none", footer:"none", breaks:"auto"});
  if (!mei) mei = buildMei(notes, meta);
  tk.loadData(mei); mei = tk.getMEI();
  const map = timemapOf({includeMeasures:true});
  paper.innerHTML = Array.from({length:tk.getPageCount()}, (_, i) => tk.renderToSVG(i + 1)).join("");
  marks = map.filter(e => e.on).map(e => ({q:e.qstamp, ids:e.on.map(base)}));
  { const mq = [], msec = []; let qe = 0, se = 0; for (const ev of map) { if (ev.measureOn) { mq.push(ev.qstamp); msec.push(ev.tstamp / 1000); } qe = ev.qstamp; se = ev.tstamp / 1000; }
    marks = expandMarks(marks, repeatPlan(xmlDoc(mei), mq, msec, qe, se)); }
  shown = ""; select(selected); markWeak();
}
// положение в долях по текущему времени
function beatAt(t){
  if (!notes.length) return 0;
  let a = notes[0], b = null;
  for (const n of notes) { if (n.start <= t + .005) a = n; else { b = n; break; } }
  const rate = b && b.start > a.start ? (b.q - a.q) / (b.start - a.start) : 2;
  return a.q + (t - a.start) * rate;
}
const label = list => [...new Set(list)].sort((a, b) => a - b).map(n => NAMES[n % 12] + octave(n)).join(" ");
let upcoming = new Set(), shown = "", lastLine = null;
function follow(){
  const own = notes.filter(mine);
  const pending = waitMode ? own.filter(e => !e.hit) : own.filter(e => e.start > pos + .01);
  const next = pending.length ? pending.filter(e => e.start - pending[0].start < .05).map(e => e.n) : [];
  upcoming = new Set(next);
  const now = held.size ? [...held.keys()] : playing ? own.filter(e => e.start <= pos && e.end > pos && !(waitMode && !e.hit)).map(e => e.n) : [];
  $("now").textContent = label(now) || "—"; $("next").textContent = label(next) || "—";
  if ($("score").hidden || !marks.length) return;
  const q = beatAt(pos); let i = -1;
  while (i + 1 < marks.length && marks[i + 1].q <= q + .02) i++;
  if (shown === "" + i) return;
  shown = "" + i;
  $("paper").querySelectorAll(".cur,.nxt").forEach(e => e.classList.remove("cur", "nxt"));
  const paint = (m, c) => m?.ids.map(id => $("paper").querySelector("#" + CSS.escape(id))).filter(Boolean).map(el => (el.classList.add(c), el)) || [];
  const cur = paint(marks[i], "cur"), nxt = paint(marks[i + 1], "nxt"), el = cur[0] || nxt[0];
  if (playing && el) {
    const box = $("score"), top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    if (lastLine === null || Math.abs(top - lastLine) > 130) { lastLine = top; box.scrollTo({top:Math.max(0, top - 80), behavior:"smooth"}); }
  }
}
