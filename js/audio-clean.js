"use strict";
/* ---------- разбор ответа модели в ноты и очистка от ложных срабатываний ---------- */
// кадры идут со скоростью 22050 / 256 в секунду, нота с индексом p имеет номер MIDI 21 + p
const FPS = 22050 / 256;
// режимы: что записано в файле
const AUDIO_MODES = {
  piano:  {name:"Пианино или одно-два инструмента", onset:.6, frame:.3, minLen:.08, minAmp:.30, maxVoices:8,  ghosts:true,  melody:false, lo:21, hi:108},
  song:   {name:"Песня: голос, бас, аккомпанемент", onset:.6, frame:.30, minLen:.12, minAmp:.40, maxVoices:5,  ghosts:true,  melody:false, lo:36, hi:96},
  melody: {name:"Только мелодия (голос, соло)",      onset:.5, frame:.30, minLen:.10, minAmp:.35, maxVoices:1,  ghosts:true,  melody:true,  lo:48, hi:96}};
function pickNotes(frames, onsets, o){
  const T = frames.length, out = [], lastEnd = new Array(88).fill(-1);
  const peaks = [];
  for (let t = 1; t < T - 1; t++) for (let p = 0; p < 88; p++) {
    const v = onsets[t][p];
    if (v >= o.onset && v >= onsets[t - 1][p] && v > onsets[t + 1][p]) peaks.push([t, p]);
  }
  peaks.sort((a, b) => a[0] - b[0]);
  const nextOn = new Map(); // следующий пик той же высоты ограничивает ноту
  const byPitch = Array.from({length:88}, () => []); peaks.forEach(([t, p]) => byPitch[p].push(t));
  for (const [t, p] of peaks) {
    const list = byPitch[p], nxt = list[list.indexOf(t) + 1] ?? T;
    let e = t, gap = 0, sum = 0, cnt = 0;
    while (e < nxt && gap <= 2) { const v = frames[e][p]; if (v >= o.frame) { gap = 0; sum += v; cnt++; } else gap++; e++; }
    const end = e - gap, len = (end - t) / FPS;
    if (cnt && len >= o.minLen) out.push({n:21 + p, start:t / FPS, end:end / FPS, amp:sum / cnt, on:onsets[t][p]});
  }
  return out;
}
// обертоны: звук на октаву, квинту через октаву или две октавы выше слышимой ноты, который вступил вместе с ней и тише неё
function dropGhosts(list){
  const gone = new Set();
  for (const e of list) for (const o of list) {
    if (o === e || gone.has(o)) continue;
    const d = o.n - e.n; if (![12, 19, 24, 28].includes(d)) continue;
    if (Math.abs(o.start - e.start) < .06 && o.amp < e.amp * .85 && o.end <= e.end + .08) gone.add(o);
  }
  return list.filter(e => !gone.has(e));
}
function mergeSame(list, gap = .06){
  list.sort((a, b) => a.n - b.n || a.start - b.start); const out = [];
  for (const e of list) { const l = out[out.length - 1];
    if (l && l.n === e.n && e.start - l.end < gap && e.on < .75) { l.end = Math.max(l.end, e.end); l.amp = Math.max(l.amp, e.amp); } else out.push({...e}); }
  return out.sort((a, b) => a.start - b.start || a.n - b.n);
}
// не больше maxVoices звуков одновременно: оставляем самые громкие
function limitVoices(list, max){
  const sorted = [...list].sort((a, b) => a.start - b.start), live = [], keep = new Set(sorted);
  for (const e of sorted) {
    for (let i = live.length - 1; i >= 0; i--) if (live[i].end <= e.start + .03) live.splice(i, 1);
    live.push(e);
    if (live.length > max) { live.sort((a, b) => a.amp * (a.end - a.start + .2) - b.amp * (b.end - b.start + .2)); const lost = live.shift(); keep.delete(lost); }
  }
  return sorted.filter(e => keep.has(e));
}
// одна мелодия: из одновременных звуков берём самый уверенный, предпочитая середину диапазона голоса
function toMelody(list){
  const sorted = [...list].sort((a, b) => a.start - b.start), out = [];
  const score = e => e.amp * e.on * (1 - Math.min(.5, Math.abs(e.n - 69) / 48));
  for (const e of sorted) {
    const l = out[out.length - 1];
    if (l && e.start < l.end - .03) { if (score(e) > score(l)) { l.end = Math.min(l.end, e.start); out.push({...e}); } else if (e.end > l.end + .1 && false) {} }
    else out.push({...e});
  }
  return out.filter(e => e.end - e.start >= .06);
}
function cleanAudio(frames, onsets, mode){
  const o = typeof mode === "string" ? AUDIO_MODES[mode] : mode;
  let list = pickNotes(frames, onsets, o).filter(e => e.amp >= o.minAmp && e.n >= o.lo && e.n <= o.hi);
  if (o.ghosts) list = dropGhosts(list);
  list = mergeSame(list);
  if (o.melody) list = toMelody(list); else list = limitVoices(list, o.maxVoices);
  return list;
}
if (typeof module !== "undefined") module.exports = {cleanAudio, pickNotes, AUDIO_MODES, FPS};

// Педаль по нотам из аудио: когда педаль отпускается, сразу несколько нот, начатых в разное время, обрываются вместе.
// Приблизительно: на пробном файле с настоящей педалью совпадение ~98 % по точности и ~99 % по полноте.
function inferPedal(list, win = .12, spread = .4, minCount = 3){
  const long = list.filter(n => n.end - n.start > .25), ends = long.map(n => n.end).sort((a, b) => a - b), spans = [];
  let i = 0, prev = 0;
  while (i < ends.length) {
    let j = i; while (j + 1 < ends.length && ends[j + 1] - ends[j] < win) j++;
    if (j - i + 1 >= minCount) {
      const R = (ends[i] + ends[j]) / 2, st = long.filter(n => Math.abs(n.end - R) < win + .03).map(n => n.start).sort((a, b) => a - b);
      if (st.length && st[st.length - 1] - st[0] >= spread) { const d = Math.max(prev + .06, st[0]); if (R - d > .15) { spans.push({start:d, end:R}); prev = R; } }
    }
    i = j + 1;
  }
  return spans;
}
