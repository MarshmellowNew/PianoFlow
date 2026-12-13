"use strict";
/* ---------- чтение и запись MIDI ---------- */
function parseMidi(buf){
  const d = new Uint8Array(buf); let p = 0;
  const u8 = () => { if (p >= d.length) throw Error("файл обрезан"); return d[p++]; };
  const num = k => { let x = 0; while (k--) x = x * 256 + u8(); return x; };
  const vlq = () => { let x = 0, b; do { b = u8(); x = x * 128 + (b & 127); } while (b & 128); return x; };
  const tag = () => String.fromCharCode(u8(), u8(), u8(), u8());
  if (tag() !== "MThd") throw Error("это не MIDI-файл");
  const hlen = num(4); num(2); const tracks = num(2), div = num(2); p += hlen - 6;
  const raw = [], tempos = [[0, 500000]], pedal = [], meta = {num:4, den:4, sf:0};
  let hasSig = false, hasKey = false;
  for (let t = 0; t < tracks && p < d.length; t++) {
    const id = tag(), len = num(4), end = p + len;
    if (id !== "MTrk") { p = end; t--; continue; }
    let tick = 0, running = 0; const open = new Map();
    while (p < end) {
      tick += vlq();
      let s = d[p];
      if (s & 128) p++; else s = running;
      if (s === 0xff) { const type = u8(), l = vlq(); if (type === 0x58 && !hasSig) { hasSig = true; meta.num = d[p]; meta.den = 2 ** d[p+1]; }
        if (type === 0x59 && !hasKey) { hasKey = true; meta.sf = d[p] > 127 ? d[p] - 256 : d[p]; }
        if (type === 0x51) tempos.push([tick, (d[p] << 16) | (d[p+1] << 8) | d[p+2]]); p += l; continue; }
      if (s === 0xf0 || s === 0xf7) { const l = vlq(); p += l; continue; }
      running = s;
      const type = s & 0xf0, ch = s & 15, a = u8(), b = (type === 0xc0 || type === 0xd0) ? 0 : u8();
      if (type === 0xb0 && a === 64) pedal.push([tick, ch, b >= 64]);
      if (ch === 9 || (type !== 0x90 && type !== 0x80)) continue; // канал 10 — ударные
      const key = ch * 128 + a;
      if (!open.has(key)) open.set(key, []);
      if (type === 0x90 && b > 0) open.get(key).push({n:a, v:b, a:tick, track:t, ch});
      else { const e = open.get(key).shift(); if (e) { e.b = tick; raw.push(e); } }
    }
    p = end;
  }
  tempos.sort((x, y) => x[0] - y[0]);
  const smpte = div & 0x8000 ? (256 - (div >> 8)) * (div & 255) : 0;
  const sec = tick => {
    if (smpte) return tick / smpte;
    let time = 0, last = 0, tempo = 500000;
    for (const [at, value] of tempos) { if (at >= tick) break; time += (at - last) * tempo; last = at; tempo = value; }
    return (time + (tick - last) * tempo) / div / 1e6;
  };
  pedal.sort((x, y) => x[0] - y[0]);
  raw.forEach(e => {
    let down = false, up = null;
    for (const [at, ch, on] of pedal) { if (ch !== e.ch) continue; if (at <= e.b) down = on; else if (down && !on) { up = at; break; } else if (!down) break; }
    e.p = down && up !== null ? up : e.b;
  });
  const list = raw.filter(e => e.n >= LOW && e.n <= HIGH).map(e => ({q:smpte ? sec(e.a) * 2 : e.a / div, qe:smpte ? sec(e.b) * 2 : e.b / div, n:e.n, v:e.v, track:e.track, start:sec(e.a), end:sec(e.b), pe:sec(e.p)}));
  { const spans = [], on = new Set(); let from = null; // нажатия педали: общая линия по всем каналам
    for (const [at, ch, isOn] of pedal) {
      if (isOn) { if (!on.size) from = sec(at); on.add(ch); } else { on.delete(ch); if (!on.size && from !== null) { spans.push({start:from, end:sec(at)}); from = null; } }
    }
    if (from !== null && list.length) spans.push({start:from, end:Math.max(...list.map(e => e.end))});
    list.pedals = spans.filter(s => s.end > s.start); }
  list.meta = meta; return list;
}
function buildMidi(list, pedals = []){
  const ev = [];
  list.forEach(e => { // 960 тиков = 1 секунда при 120 уд/мин и 480 тиках на четверть
    ev.push([Math.round(e.start * 960), 0x90, e.n, e.v || 90]);
    ev.push([Math.round(e.end * 960), 0x80, e.n, 0]);
  });
  pedals.forEach(p => ev.push([Math.round(Math.max(0, p.t) * 960), 0xb0, 64, p.down ? 127 : 0]));
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const body = []; let last = 0;
  for (const [t, s, n, v] of ev) {
    let x = t - last; last = t; const bytes = [x & 127];
    while ((x >>= 7)) bytes.unshift((x & 127) | 128);
    body.push(...bytes, s, n, v);
  }
  body.push(0, 0xff, 0x2f, 0);
  const len = body.length;
  return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224, 77,84,114,107,
    (len>>>24)&255,(len>>>16)&255,(len>>>8)&255,len&255, ...body]);
}
// средняя высота каждой дорожки
function trackMeans(list){
  const sums = new Map();
  for (const e of list) { const s = sums.get(e.track) || [0, 0]; s[0] += e.n; s[1]++; sums.set(e.track, s); }
  return [...sums].map(([id, [total, count]]) => [id, total / count]).sort((a, b) => a[1] - b[1]);
}
// одна клавиша не может звучать дважды; ноту, записанную в обеих дорожках, отдаём той руке, к которой она ближе
function mergeSameKeys(list){
  const means = trackMeans(list), split = means.length === 2 ? (means[0][1] + means[1][1]) / 2 : null;
  const last = new Map(), out = [];
  for (const e of [...list].sort((a, b) => a.start - b.start)) {
    const p = last.get(e.n);
    if (p && e.start < p.end - .01) {
      if (e.start - p.start < .05) { // нажаты вместе: это одна нота
        if (split !== null && p.track !== e.track) p.track = means[e.n < split ? 0 : 1][0];
        p.end = Math.max(p.end, e.end); p.pe = Math.max(p.pe, e.pe); p.qe = Math.max(p.qe, e.qe); p.v = Math.max(p.v, e.v); continue;
      }
      p.end = p.pe = e.start; p.qe = e.q; // клавишу нажали снова: прежняя нота кончается здесь
    }
    last.set(e.n, e); out.push(e);
  }
  return out;
}
// две дорожки, разные по высоте, считаются руками; иначе делим по До первой октавы
function assignHands(){
  const means = trackMeans(notes), mode = $("handSplit").value;
  const byTracks = means.length === 2 && mode !== "pitch" && (mode === "tracks" || means[1][1] - means[0][1] >= 5);
  if (byTracks || mode === "pitch") notes.forEach(e => e.right = byTracks ? e.track === means[1][0] : e.n >= 60);
  else smartHands(notes);
}
let fromFile = false; // MIDI или аудио: руки назначает приложение
function load(list, title, edited){
  stop(); titleNow = title;
  const fromScore = list.fromScore, pedalIn = list.pedals;
  if (!fromScore) { mei = ""; history_ = []; selected = null; $("editor").hidden = true; }
  if (!list.length) return status("В файле не нашлось нот.");
  resetShift(fromScore);
  const first = Math.min(...list.map(e => e.start));
  meta = list.meta || {num:4, den:4, sf:0};
  // без долей из MIDI считаем темп равным 120 ударам в минуту
  const beats = list.fromScore ? list : list.map(e => ({q:e.q ?? (e.start - first) * 2, qe:e.qe ?? (e.end - first) * 2}));
  const bar = meta.num * 4 / meta.den, skip = list.fromScore ? 0 : Math.floor(Math.min(...beats.map(b => b.q)) / bar) * bar;
  list = list.map((e, i) => ({...e, q:beats[i].q - skip, qe:beats[i].qe - skip}));
  pedalSpans = (pedalIn || (fromScore ? pedalSpans : [])).map(s => ({start:s.start - first + 1, end:s.end - first + 1}));
  notes = list.map(e => ({...e, start:e.start - first + 1, end:e.end - first + 1, pe:(e.pe ?? e.end) - first + 1})).sort((a,b) => a.start - b.start);
  fromFile = !fromScore;
  if (fromScore) notes.forEach(e => e.right = e.track === 0);
  else { notes = mergeSameKeys(notes); assignHands(); }
  $("splitRow").hidden = fromScore;
  duration = Math.max(...notes.map(e => e.end));
  if (!fromScore) { measureIds = []; const bar = meta.num * 4 / meta.den; measureQ = Array.from({length:Math.ceil(Math.max(...notes.map(e => e.qe)) / bar)}, (_, i) => i * bar); }
  $("barFrom").value = 1; $("barTo").value = Math.min(4, measureQ.length);
  $("seek").max = duration; loopA = loopB = null; seek(0);
  loadWeak();
  $("start").hidden = true; $("song").textContent = title; status("");
  if (!edited) { drawn = false; lastLine = null; $("score").scrollTop = 0; if (!$("score").hidden) renderScore(); }
}
async function openFile(ev){
  const f = ev.target.files[0]; if (!f) return;
  ev.target.value = ""; $("start").hidden = true; $("settings").hidden = true;
  const name = f.name.toLowerCase();
  // звуковой файл (минус, песня): строим аккомпанемент
  if (/\.(mp3|m4a|aac|wav|ogg|flac|mp4)$/.test(name) || (f.type.startsWith("audio/") && !/\.(mid|midi|mxl|xml|musicxml|mei)$/.test(name) && !/midi/.test(f.type))) return askAudio(f);
  try {
    if (name.endsWith(".mid") || name.endsWith(".midi")) { const list = parseMidi(await f.arrayBuffer()); recorded = []; load(list, f.name); saveTrack(); }
    else if (name.endsWith(".mxl")) { if (await openScore(toBase64(new Uint8Array(await f.arrayBuffer())), f.name, true)) saveTrack(); }
    else if (await openScore(await f.text(), f.name, false)) saveTrack();
  } catch (e) { status("Не удалось прочитать файл: " + e.message); }
}
const toBase64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
$("midiFile").onchange = $("midiFile2").onchange = openFile;
// распознавание встроено в файл и работает без интернета; запускается только по запросу
let recognizer = null;
async function loadRecognizer(){
  const need = src => new Promise((resolve, reject) => { const s = document.createElement("script"); s.src = src; s.onload = resolve;
    s.onerror = () => reject(Error("не найден файл " + src)); document.head.append(s); });
  await need("vendor/basic-pitch.js"); await need("vendor/model.js");
  const m = window.BP_MODEL;
  const model = await BP.tf.loadGraphModel(BP.tf.io.fromMemory({modelTopology:m.topology, weightSpecs:m.specs, format:m.format, generatedBy:m.generatedBy,
    convertedBy:m.convertedBy, signature:m.signature, userDefinedMetadata:m.userDefinedMetadata, weightData:Uint8Array.from(atob(m.weights), c => c.charCodeAt(0)).buffer}));
  return new BP.BasicPitch(Promise.resolve(model));
}
// убираем ложные срабатывания: очень слабые ноты и повторы на затухающем звуке
const cleanNotes = found => found.filter(e => e.amplitude >= .4 && !found.some(o => o !== e && o.pitchMidi === e.pitchMidi &&
  e.startTimeSeconds > o.startTimeSeconds && e.startTimeSeconds - o.startTimeSeconds - o.durationSeconds < .05 && e.amplitude < o.amplitude * .8));
// громкость из записи: самые тихие ноты → тихо, самые громкие → громко, независимо от общего уровня записи
function dynamicsMap(amps){
  const s = amps.slice().sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0, lo = at(.08), hi = at(.95);
  if (hi - lo < .08) return () => 80;
  return a => Math.round(38 + 84 * Math.max(0, Math.min(1, (a - lo) / (hi - lo))));
}
let audioMode = "piano";
let pendingAudio = null;
const askAudio = f => { pendingAudio = f || null; $("audioAsk").hidden = false; };
$("audioOpen").onclick = () => askAudio(null);
$("audioCancel").onclick = () => { pendingAudio = null; $("audioAsk").hidden = true; };
document.querySelectorAll("#audioAsk [data-mode]").forEach(b => b.onclick = () => {
  const f = pendingAudio; pendingAudio = null; $("audioAsk").hidden = true;
  if (b.dataset.mode === "chords") { openAccomp(); return f ? accompFile(f) : $("acFile").click(); }
  audioMode = b.dataset.mode; f ? recognizeAudio(f) : $("audioFile").click();
});
// тембр по длине нот: долгие ровные звуки похожи на струнные или орган, остальное оставляем роялем
function guessTimbre(list){
  if (list.length < 8) return null;
  const lens = list.map(e => e.end - e.start).sort((a, b) => a - b), med = lens[lens.length >> 1];
  return med > 1.3 ? {id:"string_ensemble_1", name:"струнные"} : null;
}
$("audioFile").onchange = ev => { const f = ev.target.files[0]; ev.target.value = ""; if (f) recognizeAudio(f); };
async function recognizeAudio(f){
  $("start").hidden = true; $("settings").hidden = true; stop();
  try {
    status("Готовлю распознавание…");
    await new Promise(r => setTimeout(r, 50));
    recognizer ||= await loadRecognizer();
    const decoded = await audio().decodeAudioData(await f.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 22050), 22050);
    const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
    const mono = await off.startRendering();
    const frames = [], onsets = [];
    await recognizer.evaluateModel(mono, (fr, on) => { frames.push(...fr); onsets.push(...on); }, pct => status(`Распознаю ноты: ${Math.round(pct * 100)}%`));
    const found = cleanAudio(frames, onsets, audioMode);
    const vOf = dynamicsMap(found.map(e => e.amp));
    const heard = found.map(e => ({n:e.n, v:vOf(e.amp), track:0, start:Math.max(0, e.start - .06), end:e.end})).sort((a, b) => a.start - b.start);
    if (audioMode !== "melody") heard.pedals = inferPedal(heard);
    load(heard, f.name + " (распознано, проверьте ноты)");
    recorded = notes; saveTrack();
    const t = audioMode === "melody" ? null : guessTimbre(found);
    if (t && $("timbre").value !== t.id) { $("timbre").value = t.id; $("timbre").dispatchEvent(new Event("change")); }
    if (found.length) status("Готово" + (pedalSpans.length ? ", педаль найдена (примерно)" : "") + (t ? `, звук похож на ${t.name}: выбрал этот тембр` : "") + ". Ноты примерные: проверьте на слух.");
    else status("Нот не нашлось. Попробуйте другой режим или запись погромче.");
  } catch (e) { status("Распознавание не удалось: " + e.message); }
}
$("handSplit").onchange = () => {
  if (!fromFile || !notes.length) return;
  stop(); assignHands(); drawn = false; lastLine = null; if (!$("score").hidden) renderScore();
};
$("demo").onclick = () => {
  const tune = [64,64,65,67,67,65,64,62,60,60,62,64,64,62,62];
  const len =  [1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2];
  const list = []; let t = 0;
  tune.forEach((n, i) => { list.push({n, v:90, track:0, start:t * .5, end:(t + len[i]) * .5 - .04}); t += len[i]; });
  [48,43,48,43].forEach((n, i) => list.push({n, v:70, track:1, start:i * 2, end:i * 2 + 1.9}));
  load(list, "Бетховен, «Ода к радости»");
};
