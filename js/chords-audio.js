"use strict";
/* ---------- аккорды, темп и доли из аудиозаписи ---------- */
const CHORD_NAMES = ["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
const RATE = 22050;
function fft(re, im){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j |= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = -2 * Math.PI / size, wr = Math.cos(step), wi = Math.sin(step);
    for (let start = 0; start < n; start += size) {
      let cr = 1, ci = 0;
      for (let k = start; k < start + half; k++) {
        const tr = re[k + half] * cr - im[k + half] * ci, ti = re[k + half] * ci + im[k + half] * cr;
        re[k + half] = re[k] - tr; im[k + half] = im[k] - ti; re[k] += tr; im[k] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}
async function spectra(data, size, hop, each){
  const win = Float32Array.from({length:size}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / size));
  const re = new Float64Array(size), im = new Float64Array(size), mag = new Float64Array(size / 2);
  for (let at = 0, f = 0; at + size <= data.length; at += hop, f++) {
    for (let i = 0; i < size; i++) { re[i] = data[at + i] * win[i]; im[i] = 0; }
    fft(re, im);
    for (let i = 0; i < size / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
    each(mag, f, (at + size / 2) / RATE);
    if (f % 200 === 199) await new Promise(r => setTimeout(r)); // страница не должна замирать
  }
}
// темп по повторяемости ударов; phase — время первой доли
async function findBeat(data){
  const hop = 256, fps = RATE / hop, flux = [], old = new Float64Array(512);
  await spectra(data, 1024, hop, mag => {
    let rise = 0;
    for (let i = 1; i < 512; i++) { const v = Math.log1p(10 * mag[i]); rise += Math.max(0, v - old[i]); old[i] = v; }
    flux.push(rise);
  });
  const env = flux.map((v, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 40); j < Math.min(flux.length, i + 40); j++) { s += flux[j]; c++; } return Math.max(0, v - s / c); });
  const at = x => { const i = Math.floor(x), k = x - i; return (env[i] || 0) * (1 - k) + (env[i + 1] || 0) * k; };
  const lag = L => { let s = 0, c = 0; for (let i = 0; i + L < env.length; i++, c++) s += env[i] * at(i + L); return c ? s / c : 0; };
  let best = 100, top = -1;
  for (let bpm = 60; bpm <= 180; bpm += .5) {
    const L = 60 * fps / bpm, score = (lag(L) + .5 * lag(2 * L) + .25 * lag(4 * L)) * Math.exp(-.5 * (Math.log2(bpm / 95) / .9) ** 2);
    if (score > top) { top = score; best = bpm; }
  }
  // уточняем темп и сдвиг сразу по всей записи
  let result = {bpm:best, phase:0}, sum = -1;
  for (let bpm = best - 1; bpm <= best + 1; bpm += .05) {
    const L = 60 * fps / bpm;
    for (let p = 0; p < L; p++) {
      let s = 0, c = 0; for (let x = p; x < env.length; x += L, c++) s += at(x);
      if (s / c > sum) { sum = s / c; result = {bpm:Math.round(bpm * 10) / 10, phase:(p * hop + 512) / RATE}; }
    }
  }
  const beat = 60 / result.bpm; result.phase = ((result.phase % beat) + beat) % beat;
  if (beat - result.phase < .08) result.phase -= beat;
  return result;
}
// энергия двенадцати нот в каждом кадре: отдельно бас и середина
async function chromaFrames(data){
  const size = 8192, peaks = [];
  await spectra(data, size, 2048, (mag, f, time) => {
    const found = [];
    let loudest = 0; for (let i = 15; i < 800; i++) loudest = Math.max(loudest, mag[i]);
    for (let i = 15; i < 800; i++) { // примерно 40–2150 Гц
      if (mag[i] < loudest * .04 || mag[i] <= mag[i - 1] || mag[i] < mag[i + 1]) continue;
      const a = Math.log(mag[i - 1] + 1e-9), b = Math.log(mag[i] + 1e-9), c = Math.log(mag[i + 1] + 1e-9);
      const shift = .5 * (a - c) / (a - 2 * b + c || 1);
      found.push([69 + 12 * Math.log2((i + shift) * RATE / size / 440), Math.sqrt(mag[i])]);
    }
    peaks.push({time, found});
  });
  // запись может быть настроена чуть выше или ниже обычного строя
  let x = 0, y = 0;
  for (const p of peaks) for (const [m, w] of p.found) { x += w * Math.cos(2 * Math.PI * m); y += w * Math.sin(2 * Math.PI * m); }
  const tune = Math.atan2(y, x) / (2 * Math.PI);
  return peaks.map(({time, found}) => {
    const mid = new Float64Array(12), bass = new Float64Array(12);
    for (const [raw, w] of found) {
      const m = raw - tune, n = Math.round(m), fit = Math.max(0, 1 - 2 * Math.abs(m - n)), pc = ((n % 12) + 12) % 12;
      if (n >= 28 && n < 52) bass[pc] += w * fit;
      if (n >= 48 && n < 84) mid[pc] += w * fit;
    }
    return {time, mid, bass};
  });
}
const unit = v => { const len = Math.hypot(...v) || 1; return Array.from(v, x => x / len); };
// 24 аккорда: мажорные (0–11) и минорные (12–23)
const SHAPES = [...Array(24)].map((_, i) => { const v = new Array(12).fill(0), r = i % 12; v[r] = 1; v[(r + (i < 12 ? 4 : 3)) % 12] = .8; v[(r + 7) % 12] = .9; return unit(v); });
function meanChroma(frames, from, to){
  const mid = new Float64Array(12), bass = new Float64Array(12); let count = 0;
  for (const f of frames) if (f.time >= from && f.time < to) { count++; for (let i = 0; i < 12; i++) { mid[i] += f.mid[i]; bass[i] += f.bass[i]; } }
  const power = count ? (mid.reduce((a, b) => a + b, 0) + bass.reduce((a, b) => a + b, 0)) / count : 0;
  return {mid:unit(mid), bass:unit(bass), power};
}
// самая вероятная цепочка аккордов: короткие случайные скачки отсеиваются
function chordPath(parts, stay = .12){
  const loud = Math.max(...parts.map(p => p.power)) || 1;
  const scores = parts.map(p => SHAPES.map((shape, i) => shape.reduce((s, x, k) => s + x * p.mid[k], 0) + .25 * p.bass[i % 12] + .08 * p.bass[(i + 7) % 12]));
  let total = scores[0].slice(); const from = [];
  for (let t = 1; t < scores.length; t++) {
    const best = total.indexOf(Math.max(...total)), back = [];
    total = scores[t].map((s, i) => { const keep = total[i] >= total[best] - stay; back[i] = keep ? i : best; return s + (keep ? total[i] : total[best] - stay); });
    from.push(back);
  }
  let i = total.indexOf(Math.max(...total)); const path = [i];
  for (let t = from.length - 1; t >= 0; t--) path.unshift(i = from[t][i]);
  return path.map((c, t) => parts[t].power < loud * .06 ? null : CHORD_NAMES[c % 12] + (c < 12 ? "" : "m"));
}
async function analyseChords(data, beats, progress = () => {}, factor = 1){
  progress("Ищу темп…"); const found = await findBeat(data), bpm = found.bpm * factor, phase = found.phase, beat = 60 / bpm;
  progress("Определяю аккорды…"); const frames = await chromaFrames(data);
  const count = Math.max(1, Math.floor((data.length / RATE - phase) / beat));
  // начало такта там, где гармония меняется сильнее всего: две доли до черты против двух после
  const pairAt = i => meanChroma(frames, phase + i * beat, phase + (i + 2) * beat).mid;
  const change = [...Array(count)].map((_, i) => i < 2 || i > count - 2 ? 0 : 1 - pairAt(i - 2).reduce((a, x, k) => a + x * pairAt(i)[k], 0));
  let shift = 0, top = -1;
  for (let s = 0; s < beats; s++) {
    let sum = 0, c = 0;
    for (let i = s || beats; i < count - 1; i += beats, c++) sum += change[i];
    if (c && sum / c > top * 1.05) { top = sum / c; shift = s; } // при равенстве считаем, что запись начинается с первой доли
  }
  const start = phase + shift * beat, per = beats === 4 ? 2 : beats; // четырёхдольный такт можно разделить пополам
  const parts = [];
  for (let t = start; t + per * beat <= data.length / RATE + beat / 2; t += per * beat) parts.push(meanChroma(frames, t, t + per * beat));
  if (!parts.length) throw Error("запись слишком короткая");
  const path = chordPath(parts), group = beats / per, bars = [];
  for (let i = 0; i < path.length; i += group) {
    const bar = path.slice(i, i + group).map(c => c || "-");
    bars.push(bar.every(c => c === bar[0]) ? bar[0] : bar.join(" "));
  }
  while (bars.length && bars.at(-1) === "-") bars.pop();
  while (bars.length && bars[0] === "-") bars.shift();
  return {bpm, start, bars};
}
