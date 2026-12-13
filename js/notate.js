"use strict";
/* ---------- запись живой игры превращается в ноты ---------- */
const TICKS = 12; // долей такта в четверти: хватает и на шестнадцатые (3), и на триоли (4)
const VALUES = {48:'dur="1"', 36:'dur="2" dots="1"', 24:'dur="2"', 18:'dur="4" dots="1"', 12:'dur="4"', 9:'dur="8" dots="1"', 6:'dur="8"', 3:'dur="16"'};
// на сколько долей игра в среднем отстаёт от щелчков (задержка звука и связи)
function lateness(list, beat){
  let x = 0, y = 0;
  for (const e of list) { const angle = 2 * Math.PI * (e.start / beat) * 2; x += Math.cos(angle); y += Math.sin(angle); }
  if (list.length < 4 || Math.hypot(x, y) / list.length < .5) return 0;
  const late = Math.atan2(y, x) / (4 * Math.PI); // в долях, не больше четверти доли
  return Math.abs(late) <= .2 ? late : 0;
}
// тональность по тому, какие звуки звучат дольше всего
function guessKey(list){
  const MAJ = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88], MIN = [6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
  const SF = [0,-5,2,-3,4,-1,6,1,-4,3,-2,5];
  const have = new Array(12).fill(0);
  for (const e of list) have[e.n % 12] += Math.min(2, e.end - e.start) + .1;
  const fit = (profile, tonic) => {
    const a = have.map((_, i) => have[(i + tonic) % 12]), ma = a.reduce((s, v) => s + v, 0) / 12, mb = profile.reduce((s, v) => s + v, 0) / 12;
    let top = 0, x = 0, y = 0;
    for (let i = 0; i < 12; i++) { top += (a[i] - ma) * (profile[i] - mb); x += (a[i] - ma) ** 2; y += (profile[i] - mb) ** 2; }
    return top / (Math.sqrt(x * y) || 1);
  };
  let best = {sf:0, minor:false}, score = -2;
  for (let t = 0; t < 12; t++) for (const minor of [false, true]) {
    const s = fit(minor ? MIN : MAJ, t);
    if (s > score) { score = s; best = {sf:SF[minor ? (t + 3) % 12 : t], minor}; }
  }
  return best;
}
// ноты в секундах -> ноты в долях такта (TICKS на четверть), по рукам
function quantize(raw, {bpm, grid = 4, triplets = true, split = 60}){
  const beat = 60 / bpm, late = lateness(raw, beat);
  const items = raw.map(e => ({n:e.n, v:e.v, staff:e.n >= split ? 0 : 1, a:Math.max(0, e.start / beat - late), b:Math.max(0, e.end / beat - late)}));
  const beatOf = x => Math.floor(x + .1); // чуть раньше доли — это уже она
  // для каждой доли решаем, делится она на 2–4 или на три
  const parts = new Map();
  for (const e of items) { const key = e.staff + ":" + beatOf(e.a); if (!parts.has(key)) parts.set(key, []); parts.get(key).push(e.a - beatOf(e.a)); }
  const three = new Set();
  if (triplets) for (const [key, list] of parts) {
    const miss = g => list.reduce((s, f) => s + Math.abs(f - Math.round(f * g) / g), 0) / list.length;
    const thirds = new Set(list.map(f => Math.round(f * 3)));
    if (thirds.size >= 2 && (thirds.has(1) || thirds.has(2)) && miss(3) < .09 && miss(3) < miss(grid) * .7) three.add(key);
  }
  const snap = (x, staff) => {
    const k = beatOf(x), g = three.has(staff + ":" + k) ? 3 : grid;
    return k * TICKS + Math.round(Math.max(0, x - k) * g) * TICKS / g;
  };
  const step = (at, staff) => three.has(staff + ":" + Math.floor(at / TICKS)) ? 4 : TICKS / grid;
  for (const e of items) { e.on = snap(e.a, e.staff); e.off = snap(e.b, e.staff); }
  for (const staff of [0, 1]) {
    const mine = items.filter(e => e.staff === staff), onsets = [...new Set(mine.map(e => e.on))].sort((a, b) => a - b);
    for (const e of mine) {
      const next = onsets.find(o => o > e.on);
      // отпустили чуть раньше следующей ноты — в нотах это одна непрерывная линия
      if (next !== undefined) { const gap = next - e.off; if (gap > 0 && (gap <= (next - e.on) * .45 && gap <= TICKS)) e.off = next; else if (gap < 0 && gap >= -TICKS / 4) e.off = next; }
      else if (e.off % TICKS && TICKS - e.off % TICKS <= TICKS / 4) e.off += TICKS - e.off % TICKS;
      if (e.off <= e.on) e.off = e.on + step(e.on, staff);
    }
  }
  return {items, three, late};
}
// не больше двух голосов на стане: долгая нота и движение под ней
function voices(items){
  const groups = new Map();
  for (const e of items) {
    const key = e.on + ":" + e.off, g = groups.get(key) || {on:e.on, off:e.off, notes:new Map()};
    g.notes.set(e.n, e); groups.set(key, g);
  }
  const lines = [[], []];
  const order = [...groups.values()].sort((a, b) => a.on - b.on || Math.max(...b.notes.keys()) - Math.max(...a.notes.keys()));
  for (const g of order) {
    const last = line => line.at(-1), free = lines.findIndex(line => !line.length || last(line).off <= g.on);
    if (free >= 0) { lines[free].push(g); continue; }
    const older = lines.findIndex(line => last(line).on < g.on);
    if (older >= 0) { last(lines[older]).off = g.on; lines[older].push(g); }
    else for (const [n, e] of g.notes) last(lines[0]).notes.set(n, e);
  }
  return lines;
}
// один голос -> содержимое тактов
function engraveLine(line, {bars, barTicks, three, staff, filler, name}){
  const out = [];
  let index = 0;
  for (let bar = 0; bar < bars; bar++) {
    const from = bar * barTicks, to = from + barTicks;
    while (index < line.length && line[index].off <= from) index++;
    const spans = []; let t = from;
    for (let i = index; i < line.length && line[i].on < to; i++) {
      const g = line[i], a = Math.max(from, g.on), b = Math.min(to, g.off);
      if (a > t) spans.push({a:t, b:a});
      spans.push({a, b, g}); t = b;
    }
    if (!spans.length) { out.push(null); continue; }
    if (t < to) spans.push({a:t, b:to});
    // доля пишется триолью, если внутри неё есть граница на трети
    const triple = new Set();
    for (const s of spans) for (const x of [s.a, s.b]) if (x % TICKS === 4 || x % TICKS === 8) triple.add(Math.floor(x / TICKS));
    const pieces = [];
    for (const s of spans) {
      let at = s.a;
      while (at < s.b) {
        const beat = Math.floor(at / TICKS), inBeat = at % TICKS;
        let len;
        if (triple.has(beat)) len = Math.min(s.b, (beat + 1) * TICKS) - at >= 8 ? 8 : 4;
        else {
          let limit = s.b;
          for (let k = beat + 1; k * TICKS < s.b; k++) if (triple.has(k)) { limit = k * TICKS; break; }
          const room = inBeat === 0 ? limit - at : inBeat === 6 ? Math.min(limit - at, 12) : Math.min(limit - at, TICKS - inBeat);
          len = [48,36,24,18,12,9,6,3].find(v => v <= room) || 3;
        }
        pieces.push({at, len, s, tripled:triple.has(beat)}); at += len;
      }
    }
    const xml = pieces.map(p => {
      const {g} = p.s, dur = p.tripled ? (p.len === 8 ? 'dur="4"' : 'dur="8"') : VALUES[p.len];
      if (!g) return filler ? `<space ${dur}/>` : `<rest ${dur}/>`;
      const first = p.at === g.on, last = p.at + p.len >= g.off;
      const tie = first && last ? "" : ` tie="${first ? "i" : last ? "t" : "m"}"`;
      const list = [...g.notes.keys()].sort((a, b) => a - b).map(n => name(n, bar, !first) + tie);
      return list.length > 1 ? `<chord ${dur}>${list.map(x => `<note ${x}/>`).join("")}</chord>` : `<note ${dur} ${list[0]}/>`;
    });
    // восьмые и шестнадцатые объединяются рёбрами внутри доли, триоли — скобкой
    let text = "";
    for (let i = 0; i < pieces.length;) {
      const beat = Math.floor(pieces[i].at / TICKS), p = pieces[i];
      let j = i + 1;
      if (p.tripled) while (j < pieces.length && Math.floor(pieces[j].at / TICKS) === beat) j++;
      else if (p.len < TICKS && p.s.g) while (j < pieces.length && pieces[j].s.g && pieces[j].len < TICKS && !pieces[j].tripled && Math.floor(pieces[j].at / TICKS) === beat) j++;
      let group = xml.slice(i, j).join("");
      if (j - i > 1 && pieces.slice(i, j).every(q => q.s.g && (p.tripled ? q.len === 4 : q.len < TICKS))) group = `<beam>${group}</beam>`;
      text += p.tripled ? `<tuplet num="3" numbase="2">${group}</tuplet>` : group; i = j;
    }
    out.push(text);
  }
  return out;
}
const DYNAMICS = [[40,"pp"],[55,"p"],[70,"mp"],[85,"mf"],[102,"f"],[128,"ff"]];
function pedalMarks(pedals, beat, late, bar, barTicks){
  let out = "";
  for (const p of pedals) {
    const at = Math.max(0, Math.round((p.t / beat - late) * 4) * 3);
    if (Math.floor(at / barTicks) === bar) out += `<pedal staff="2" tstamp="${1 + (at - bar * barTicks) / TICKS}" dir="${p.down ? "down" : "up"}"/>`;
  }
  return out;
}
// raw: [{n, v, start, end}] в секундах от первой доли; pedals: [{t, down}]
function notate(raw, pedals, options){
  const {bpm, beats = 4, sf = null, firstBar = 0} = options;
  const key = sf === null ? guessKey(raw) : {sf, minor:false};
  const {items, three, late} = quantize(raw, options);
  const barTicks = beats * TICKS;
  const total = Math.max(1, Math.ceil(Math.max(0, ...items.map(e => e.off)) / barTicks));
  const keyAlter = keyMap(key.sf), state = [new Map(), new Map()];
  const staves = [0, 1].map(staff => {
    const name = (n, bar, tied) => {
      const p = spell(n, key.sf, key.minor ? 1 : key.sf), where = bar + ":" + p.pname + p.oct;
      const now = state[staff].has(where) ? state[staff].get(where) : keyAlter[p.pname] || 0;
      const sign = {"1":"s", "-1":"f", "0":"n"}[p.alter];
      let accid = "";
      if (!tied && p.alter !== now) { accid = ` accid="${sign}"`; state[staff].set(where, p.alter); }
      else if (p.alter) accid = ` accid.ges="${sign}"`;
      return `pname="${p.pname}" oct="${p.oct}"${accid}`;
    };
    return voices(items.filter(e => e.staff === staff)).map((line, i) => engraveLine(line, {bars:total, barTicks, three, staff, filler:i > 0, name}));
  });
  let mark = "";
  const measures = [];
  for (let bar = 0; bar < total; bar++) {
    let dyn = "";
    const here = items.filter(e => e.on >= bar * barTicks && e.on < (bar + 1) * barTicks);
    if (here.length) {
      const average = here.reduce((s, e) => s + e.v, 0) / here.length, now = DYNAMICS.find(m => average < m[0])?.[1] || "ff";
      if (now !== mark) { dyn = `<dynam staff="1" tstamp="1" place="below">${now}</dynam>`; mark = now; }
    }
    if (bar < firstBar) continue;
    const body = staves.map((layers, s) => {
      const main = layers[0][bar] ?? "<mRest/>", second = layers[1][bar];
      return `<staff n="${s + 1}"><layer n="1">${main}</layer>${second ? `<layer n="2">${second}</layer>` : ""}</staff>`;
    }).join("");
    measures.push(`<measure n="${bar + 1}">${body}${dyn}${pedalMarks(pedals, 60 / bpm, late, bar, barTicks)}</measure>`);
  }
  const sig = key.sf === 0 ? "0" : Math.abs(key.sf) + (key.sf > 0 ? "s" : "f");
  const mei = `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="${beats}" meter.unit="4" keysig="${sig}" midi.bpm="${bpm}"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${measures.join("")}</section></score></mdiv></body></music></mei>`;
  return {mei, key, bars:total};
}
