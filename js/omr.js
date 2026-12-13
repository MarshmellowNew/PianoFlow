"use strict";
/* ---------- распознавание нот с изображения (печатные ноты, фото или скан) ---------- */
// Все функции работают с массивами пикселей: серое изображение Uint8Array (w*h), чёрно-белое Uint8Array (1 = чёрный).
const OMR = {};
OMR.resize = (g, w, h, k) => {
  const W = Math.round(w * k), H = Math.round(h * k), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { const sy = Math.min(h - 1.001, y / k), y0 = sy | 0, fy = sy - y0;
    for (let x = 0; x < W; x++) { const sx = Math.min(w - 1.001, x / k), x0 = sx | 0, fx = sx - x0, i = y0 * w + x0;
      out[y * W + x] = (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy; } }
  return {g:out, w:W, h:H};
};
// локальный порог: пиксель чёрный, если заметно темнее среднего вокруг него (убирает тени и неровный свет)
// лёгкое сглаживание 3×3: убирает зернистость и шум камеры
OMR.smooth3 = (g, w, h) => {
  const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += g[yy * w + xx]; c++; } } o[y * w + x] = s / c; }
  return o;
};
// оценка шума: медианный модуль разности соседних пикселей в ровных местах
OMR.noiseLevel = (g, w, h) => {
  const d = []; for (let y = 0; y < h; y += 7) for (let x = 0; x + 1 < w; x += 7) d.push(Math.abs(g[y * w + x] - g[y * w + x + 1]));
  d.sort((a, b) => a - b); return d[d.length >> 1] || 0;
};
OMR.binarize = (g, w, h, win = 31) => {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  const b = new Uint8Array(w * h), r = win >> 1;
  for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
      b[y * w + x] = g[y * w + x] < mean * .86 && g[y * w + x] < 190 ? 1 : 0; } }
  return b;
};
// нотные линейки: строки, где почти вся ширина нотоносца чёрная; группируем по пять
OMR.findStaves = (b, w, h, frac = .3) => {
  const rows = new Int32Array(h); for (let y = 0; y < h; y++) { let c = 0; for (let x = 0; x < w; x++) c += b[y * w + x]; rows[y] = c; }
  const sorted = [...rows].sort((a, c) => c - a), top = sorted[Math.max(0, Math.min(4, Math.round(h * .01)))] || 1, thr = top * frac;
  const lines = [];
  for (let y = 1; y < h - 1; y++) if (rows[y] >= thr && rows[y] >= rows[y - 1] && rows[y] > rows[y + 1]) {
    const last = lines[lines.length - 1]; if (last && y - last.y < 3) { if (rows[y] > last.c) { last.y = y; last.c = rows[y]; } } else lines.push({y, c:rows[y]});
  }
  const strong = lines.filter(l => l.c >= top * .3), diffs = new Map();
  for (let i = 1; i < strong.length; i++) { const d = Math.round(strong[i].y - strong[i - 1].y); diffs.set(d, (diffs.get(d) || 0) + 1); }
  let sp = 0, best = 0; for (const [d] of diffs) if (d >= 5) { const c = (diffs.get(d) || 0) + (diffs.get(d - 1) || 0) + (diffs.get(d + 1) || 0); if (c > best) { best = c; sp = d; } }
  const chains = [];
  for (const l0 of lines) {
    const ys = [l0.y]; let cur = l0.y, score = l0.c;
    for (let k = 1; k <= 4; k++) {
      let best = null; for (const l of lines) if (Math.abs(l.y - (cur + sp)) <= Math.max(2.5, sp * .2) && (!best || Math.abs(l.y - cur - sp) < Math.abs(best.y - cur - sp))) best = l;
      if (!best) break; ys.push(best.y); cur = best.y; score += best.c;
    }
    if (ys.length === 5) chains.push({ys, score});
  }
  chains.sort((p, q) => q.score - p.score);
  const staves = [];
  for (const c of chains) if (!staves.some(s => c.ys[0] <= s.lines[4] + sp * .5 && c.ys[4] >= s.lines[0] - sp * .5)) staves.push({lines:c.ys, sp:(c.ys[4] - c.ys[0]) / 4});
  staves.sort((p, q) => p.lines[0] - q.lines[0]);
  const spAvg = staves.length ? staves.reduce((s, v) => s + v.sp, 0) / staves.length : sp;
  if (!staves.length && frac > .12) return OMR.findStaves(b, w, h, .1);
  return {staves, sp:spAvg};
};
// убираем линейки нотоносца, оставляя штили и головки, которые их пересекают
OMR.removeLines = (b, w, h, st) => {
  const sp = st.sp, out = Uint8Array.from(b), B = 24, nb = Math.ceil(w / B), offs = st.lines.map(() => new Float32Array(nb).fill(NaN)), R = Math.round(.42 * sp);
  // 1) где на самом деле идёт каждая линия: ищем по блокам, потому что снимок может быть чуть кривым
  st.lines.forEach((ly, li) => { for (let bi = 0; bi < nb; bi++) {
    let best = -1, bd = 0; for (let d = -R; d <= R; d++) { let c = 0; const y = Math.round(ly) + d; if (y < 0 || y >= h) continue; for (let x = bi * B; x < Math.min(w, (bi + 1) * B); x++) c += b[y * w + x]; if (c > best) { best = c; bd = d; } }
    if (best >= B * .6) offs[li][bi] = bd; } });
  // общий сдвиг нотоносца по блокам: медиана по пяти линиям, дальше сглаживание и заполнение пропусков
  const drift = new Float32Array(nb).fill(NaN);
  for (let bi = 0; bi < nb; bi++) { const v = offs.map(o => o[bi]).filter(x => !isNaN(x)).sort((p, q) => p - q); if (v.length >= 3) drift[bi] = v[v.length >> 1]; }
  let last = 0; for (let bi = 0; bi < nb; bi++) { if (isNaN(drift[bi])) drift[bi] = last; else last = drift[bi]; } for (let bi = nb - 1, nx = 0; bi >= 0; bi--) { if (drift[bi] === 0 && isNaN(offs[0][bi])) drift[bi] = nx; else nx = drift[bi]; }
  const sm = Float32Array.from(drift, (_, i) => { let s2 = 0, n = 0; for (let k = -2; k <= 2; k++) if (i + k >= 0 && i + k < nb) { s2 += drift[i + k]; n++; } return s2 / n; });
  st.drift = x => { const p = Math.max(0, Math.min(nb - 1.001, x / B - .5)), i = Math.floor(p), f = p - i; return sm[i] * (1 - f) + sm[i + 1] * f; };
  // 2) толщина линии: типичная длина чёрной вертикальной полосы на линии
  const runs = []; for (let x = 0; x < w; x += 7) { let y = Math.round(st.lines[2] + st.drift(x)); if (!b[y * w + x]) { const d = [1, -1, 2, -2].find(d => b[(y + d) * w + x]); if (d === undefined) continue; y += d; } let r0 = y, r1 = y; while (b[(r0 - 1) * w + x]) r0--; while (b[(r1 + 1) * w + x]) r1++; runs.push(r1 - r0 + 1); }
  runs.sort((p, q) => p - q); const t = runs.length ? runs[runs.length >> 1] : Math.max(1, Math.round(sp * .16)), tol = Math.max(3, Math.round(t * 1.5 + 1)); st.lineThick = t;
  for (const ly of st.lines) for (let x = 0; x < w; x++) { const c = Math.round(ly + st.drift(x)); for (let y = c - Math.ceil(t / 2) - 2; y <= c + Math.ceil(t / 2) + 2; y++) {
    if (y < 1 || y >= h - 1 || !b[y * w + x]) continue;
    let r0 = y, r1 = y; while (r0 > 0 && b[(r0 - 1) * w + x]) r0--; while (r1 < h - 1 && b[(r1 + 1) * w + x]) r1++;
    if (r1 - r0 + 1 <= tol) for (let k = r0; k <= r1; k++) out[k * w + x] = 0;
    y = r1;
  } }
  return out;
};
// связные области (8 соседей); возвращает список {x0,y0,x1,y1,area,cx,cy,id}
OMR.components = (b, w, h, region) => {
  const lab = new Int32Array(w * h), list = [], stack = [];
  const [rx0, ry0, rx1, ry1] = region || [0, 0, w, h];
  for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) {
    if (!b[y * w + x] || lab[y * w + x]) continue;
    const id = list.length + 1, c = {id, x0:x, x1:x, y0:y, y1:y, area:0, sx:0, sy:0}; stack.push(y * w + x); lab[y * w + x] = id;
    while (stack.length) { const p = stack.pop(), px = p % w, py = (p / w) | 0; c.area++; c.sx += px; c.sy += py;
      if (px < c.x0) c.x0 = px; if (px > c.x1) c.x1 = px; if (py < c.y0) c.y0 = py; if (py > c.y1) c.y1 = py;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = px + dx, ny = py + dy;
        if (nx < rx0 || ny < ry0 || nx >= rx1 || ny >= ry1) continue; const q = ny * w + nx; if (b[q] && !lab[q]) { lab[q] = id; stack.push(q); } } }
    c.cx = c.sx / c.area; c.cy = c.sy / c.area; list.push(c);
  }
  return {list, lab};
};
// головки: сплошные — места, где помещается чёрный квадрат (штили и балки уже́); пустые — замкнутые белые «дырки» нужного размера
OMR.findHeads = (b, w, h, st, x0) => {
  const sp = st.sp, band = [Math.max(0, Math.round(st.lines[0] - 3.6 * sp)), Math.min(h, Math.round(st.lines[4] + 3.6 * sp))];
  const k = Math.max(3, Math.round(sp * .6)), heads = [];
  // интегральное изображение полосы
  const bw = w, I = new Int32Array((w + 1) * (band[1] - band[0] + 1)), H = band[1] - band[0];
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < w; x++) { s += b[(y + band[0]) * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  const full = new Uint8Array(w * H);
  for (let y = 0; y + k <= H; y++) for (let x = Math.max(0, x0); x + k <= w; x++) {
    const sum = I[(y + k) * (w + 1) + x + k] - I[y * (w + 1) + x + k] - I[(y + k) * (w + 1) + x] + I[y * (w + 1) + x];
    if (sum >= k * k * .9) full[(y + (k >> 1)) * w + x + (k >> 1)] = 1;
  }
  const comp = OMR.components(full, w, H);
  for (const c of comp.list) if (c.area >= 2 && c.x1 - c.x0 < sp * 1.2 && c.y1 - c.y0 < sp * 1.2) heads.push({x:c.cx, y:c.cy + band[0], filled:true});
  // пустые головки
  const white = new Uint8Array(w * H); for (let i = 0; i < w * H; i++) white[i] = b[band[0] * w + i] ? 0 : 1;
  const holes = OMR.components(white, w, H);
  for (const c of holes.list) {
    if (c.x0 === 0 || c.y0 === 0 || c.x1 === w - 1 || c.y1 === H - 1) continue;
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
    if (c.x0 < x0 || c.area < sp * sp * .12 || c.area > sp * sp * .7 || ch < sp * .35 || ch > sp * .95 || cw < sp * .5 || cw > sp * 1.5) continue;
    heads.push({x:c.cx, y:c.cy + band[0], filled:false});
  }
  return heads.sort((a, c) => a.x - c.x);
};
// доля чёрного внутри эллипса вокруг точки
OMR.ellipseFill = (b, w, h, cx, cy, a, c) => {
  let on = 0, all = 0;
  for (let y = Math.floor(cy - c); y <= Math.ceil(cy + c); y++) for (let x = Math.floor(cx - a); x <= Math.ceil(cx + a); x++) {
    if (((x - cx) / a) ** 2 + ((y - cy) / c) ** 2 > 1 || x < 0 || y < 0 || x >= w || y >= h) continue; all++; on += b[y * w + x];
  }
  return all ? on / all : 0;
};
// штиль рядом с головкой: самая длинная вертикальная чёрная полоса в колонках сбоку от неё
OMR.findStem = (b, w, h, hd, sp) => {
  let best = null;
  for (const side of [1, -1]) for (let d = .3; d <= .85; d += 1 / sp) {
    const x = Math.round(hd.x + side * d * sp); if (x < 1 || x >= w - 1) continue;
    let y = Math.round(hd.y), r0 = null;
    for (let k = -Math.round(.3 * sp); k <= Math.round(.3 * sp) && r0 === null; k++) if (b[(y + k) * w + x]) r0 = y + k;
    if (r0 === null) continue;
    let top = r0, bot = r0; while (top > 0 && b[(top - 1) * w + x]) top--; while (bot < h - 1 && b[(bot + 1) * w + x]) bot++;
    if (bot - top + 1 >= 2 * sp && (!best || bot - top > best.bot - best.top)) best = {x, top, bot, side};
  }
  if (!best) return null;
  best.up = (hd.y - best.top) > (best.bot - hd.y); best.tip = best.up ? best.top : best.bot; return best;
};
// сколько перекладин (хвостиков или балок) у штиля: считаем чёрные полосы в колонке рядом с концом штиля
OMR.beamCount = (b, w, h, stem, sp) => {
  let best = 0;
  for (const side of [1, -1]) {
    const x = Math.round(stem.x + side * .7 * sp); if (x < 0 || x >= w) continue;
    let runs = 0, inRun = false;
    for (let k = 0; k <= 2.4 * sp; k++) { const y = stem.up ? stem.tip + k : stem.tip - k; if (y < 0 || y >= h) break;
      if (b[y * w + x]) { if (!inRun) { runs++; inRun = true; } } else inRun = false; }
    // одиночная нота с хвостиком (флажком): балка тянется к соседней ноте, у флажка её нет
    const xb = Math.round(stem.x + side * 2.6 * sp); let joined = false;
    if (xb >= 0 && xb < w) for (let k = 0; k <= 2.4 * sp && !joined; k++) { const y = stem.up ? stem.tip + k : stem.tip - k; if (y >= 0 && y < h && b[y * w + xb]) joined = true; }
    best = Math.max(best, joined ? runs : Math.min(runs, 1));
  }
  return best;
};
// вертикальные линии (штили и тактовые черты) в полосе нотоносца
OMR.findVerticals = (b, w, h, st) => {
  const sp = st.sp, y0 = Math.max(0, Math.round(st.lines[0] - 4.5 * sp)), y1 = Math.min(h, Math.round(st.lines[4] + 4.5 * sp)), minLen = 1.9 * sp, cols = [];
  for (let x = 0; x < w; x++) {
    let y = y0;
    while (y < y1) { if (b[y * w + x]) { let e = y; while (e + 1 < y1 && b[(e + 1) * w + x]) e++; if (e - y + 1 >= minLen) cols.push({x, top:y, bot:e}); y = e + 1; } else y++; }
  }
  const groups = [];
  for (const c of cols) { const g = groups.find(q => c.x - q.x1 <= 1 && c.top <= q.bot && c.bot >= q.top); if (g) { g.items.push(c); g.x1 = c.x; } else groups.push({x0:c.x, x1:c.x, items:[c]}); }
  return groups.filter(g => g.x1 - g.x0 + 1 <= sp * .4).map(g => {
    const med = key => { const a = g.items.map(i => i[key]).sort((p, q) => p - q); return a[a.length >> 1]; };
    return {x:(g.x0 + g.x1) / 2, top:med("top"), bot:med("bot")};
  });
};
// длина чёрной полосы по строке через точку
OMR.rowRun = (b, w, x, y) => { let l = x, r = x; while (l > 0 && b[y * w + l - 1]) l--; while (r < w - 1 && b[y * w + r + 1]) r++; return r - l + 1; };
// оценка «похожести на головку» в точке: 'filled' сплошная, 'hollow' пустая (кольцо)
OMR.headAt = (b, w, h, x, y, sp) => {
  const fill = OMR.ellipseFill(b, w, h, x, y, .5 * sp, .36 * sp);
  if (fill >= .72) { // настоящая головка толстая по вертикали; остатки линий у штиля тонкие
    const col = xx => { let yy = Math.round(y), r0 = yy, r1 = yy; if (!b[yy * w + xx]) return 0; while (r0 > 0 && b[(r0 - 1) * w + xx]) r0--; while (r1 < h - 1 && b[(r1 + 1) * w + xx]) r1++; return r1 - r0 + 1; };
    const cx = Math.round(x); if (Math.max(col(cx), col(cx - Math.round(.25 * sp)), col(cx + Math.round(.25 * sp))) >= .72 * sp && col(cx) >= .55 * sp) return {kind:"filled", score:fill};
  }
  const outer = OMR.ellipseFill(b, w, h, x, y, .62 * sp, .48 * sp), inner = OMR.ellipseFill(b, w, h, x, y, .22 * sp, .13 * sp);
  const mid = OMR.ellipseFill(b, w, h, x, y, .5 * sp, .36 * sp);
  if (mid >= .38 && inner <= .22 && outer >= .34 && mid - inner >= .3) return {kind:"hollow", score:mid - inner};
  // линия нотоносца могла съесть дугу кольца: проверяем два боковых «бока» головки
  const lf = OMR.ellipseFill(b, w, h, x - .5 * sp, y, .22 * sp, .34 * sp), rt = OMR.ellipseFill(b, w, h, x + .5 * sp, y, .22 * sp, .34 * sp);
  if (lf >= .55 && rt >= .55 && inner <= .3 && mid < .62) return {kind:"hollow", score:(lf + rt) / 2 - inner - .15};
  return null;
};
// есть ли балка на конце штиля: чёрная полоса в колонке за пределами головки с одной из сторон
OMR.beamAt = (b, w, h, v, end, sp) => {
  // балка: чёрная полоса идёт от штиля вбок на 2 интервала и больше; головка с добавочной линейкой короче
  const y = end === "top" ? v.top : v.bot, dir = end === "top" ? 1 : -1, need = Math.round(2.1 * sp);
  for (const side of [-1, 1]) for (let k = -3; k <= .5 * sp; k++) {
    const yy = Math.round(y + dir * k); if (yy < 0 || yy >= h) continue;
    let run = 0, gap = 0; for (let d = 2; d <= need + 6; d++) { const xx = Math.round(v.x + side * d); if (xx < 0 || xx >= w) break; if (b[yy * w + xx]) { run++; gap = 0; } else if (++gap > 1) break; }
    if (run >= need) { const t = (yy2 => { let n = 0; for (let q = -3; q <= 3; q++) { const y2 = yy + q, x2 = Math.round(v.x + side * need * .6); if (y2 >= 0 && y2 < h && b[y2 * w + x2]) n++; } return n; })(); if (t >= 3) return true; }
  }
  return false;
};
// головки вдоль штилей; штили без головок на концах считаем тактовыми чертами
OMR.findNotes = (b, w, h, st, startX = 0) => {
  const sp = st.sp, rawV = OMR.findVerticals(b, w, h, st).filter(v => v.x >= startX).sort((p, q) => p.x - q.x), verticals = [], heads = [], bars = [];
  for (const v of rawV) { const last = verticals[verticals.length - 1];
    if (last && v.x - last.lastX <= 1.5 && v.x - last.firstX <= .5 * sp && v.top < last.bot && v.bot > last.top) { last.lastX = v.x; if (v.bot - v.top > last.bot - last.top) { last.x = v.x; last.top = v.top; last.bot = v.bot; } }
    else verticals.push({...v, firstX: v.x, lastX: v.x}); }
  for (const v of verticals) {
    const found = [];
    for (const side of [-1, 1]) {
      const x = v.x + side * .55 * sp, cand = [];
      for (let y = v.top - .5 * sp; y <= v.bot + .5 * sp; y += 1) {
        const hd = OMR.headAt(b, w, h, x, y, sp); if (!hd) continue;
        if (OMR.rowRun(b, w, Math.round(x), Math.round(y)) > 2.2 * sp) continue;
        cand.push({x, y, side, ...hd});
      }
      cand.sort((p, q) => q.score - p.score);
      for (const c of cand) if (!found.some(f => Math.abs(f.y - c.y) < .6 * sp && f.side === c.side)) found.push(c);
    }
    const real = found.filter(f => f.y >= v.top - .4 * sp && f.y <= v.bot + .4 * sp);
    if (!real.length) { if (v.bot - v.top >= 3.6 * sp) bars.push(v); continue; }
    const mid = (v.top + v.bot) / 2, topEnd = real.filter(f => f.y < mid), botEnd = real.filter(f => f.y >= mid);
    const ends = [["top", topEnd], ["bot", botEnd]].filter(([, l]) => l.length);
    let keep = [];
    for (const [end, list] of ends) {
      const beam = OMR.beamAt(b, w, h, v, end, sp), filled = list.some(f => f.kind === "filled"), best = Math.max(...list.map(f => f.score));
      list.endInfo = {end, beam, filled, best}; if (!beam) keep.push(list);
    }
    if (keep.length === 2) {
      const [p, q] = keep, ip = p.endInfo, iq = q.endInfo;
      if (ip.filled !== iq.filled) keep = [ip.filled ? p : q];
      else if (Math.min(ip.best, iq.best) < .85) keep = [ip.best >= iq.best ? p : q];
    }
    let chosen = keep.flat().sort((p, q) => q.score - p.score);
    chosen = chosen.filter((f, i) => !chosen.slice(0, i).some(g => Math.abs(g.y - f.y) < (g.side === f.side ? .9 : .4) * sp));
    if (!chosen.length) continue;
    if (v.bot - v.top < 2.5 * sp && chosen.every(f => f.kind === "hollow")) continue; // бок целой ноты в аккорде, а не штиль
    { const tot = {"-1": 0, "1": 0}; for (const f of chosen) tot[f.side] += f.score; const main = tot[-1] > tot[1] ? -1 : 1, mh = chosen.filter(f => f.side === main);
      chosen = chosen.filter(f => f.side === main || mh.some(m => { const d = Math.abs(m.y - f.y) / sp; return d >= .35 && d <= .7; }) && !mh.some(m => Math.abs(m.y - f.y) / sp < .35)); }
    const up = keep.length === 1 ? keep[0].endInfo.end === "bot" : true;
    for (const f of chosen) heads.push({...f, stem:{x:v.x, top:v.top, bot:v.bot, up}});
  }
  return {heads, bars, verticals};
};
// где кончается «вступление» нотоносца (скрипичный ключ, знаки при ключе, размер): цепочка близких фигур слева
OMR.preamble = (b, w, h, st, left) => {
  const sp = st.sp, y0b = Math.round(st.lines[0] - 3 * sp), y1b = Math.round(st.lines[4] + 3 * sp), L = st.lines;
  const cols = new Uint8Array(w); for (let x = 0; x < w; x++) for (let y = y0b; y <= y1b; y++) if (b[y * w + x]) { cols[x] = 1; break; }
  const groups = []; let x = Math.round(left + .8 * sp);
  while (x < w) { if (!cols[x]) { x++; continue; } const g = {x0: x, x1: x}; let gap = 0; while (x < w && gap <= .45 * sp) { if (cols[x]) { g.x1 = x; gap = 0; } else gap++; x++; } groups.push(g); if (groups.length > 8) break; }
  // клеф занимает около 3.9 интервала от соединительной вертикали; дальше идут знаки при ключе и размер
  let barX = left, gi = 0; if (groups.length > 1 && (groups[0].x1 - groups[0].x0 + 1) <= .85 * sp) { barX = groups[0].x1; gi = 1; }
  const clefEnd = gi ? Math.round(barX + 3.5 * sp) : (groups.length && (groups[0].x1 - groups[0].x0 + 1) <= 4 * sp ? groups[0].x1 : Math.round(left + .8 * sp)); if (!gi) gi = groups.length ? 1 : 0;
  let end = clefEnd, keys = 0, time = false, keyEnd = clefEnd, prev = clefEnd;
  for (; gi < groups.length; gi++) {
    const g = groups[gi]; if (g.x1 <= clefEnd) continue;
    let t = h, bt = 0; for (let yy = y0b; yy <= y1b; yy++) for (let xx = g.x0; xx <= g.x1; xx++) if (b[yy * w + xx]) { if (yy < t) t = yy; if (yy > bt) bt = yy; }
    const cw = (g.x1 - g.x0 + 1) / sp, ch = (bt - t + 1) / sp;
    if (g.x0 - prev > 1.3 * sp) break;
    const isTime = !time && cw <= 2.2 && ch >= 3.2 && Math.abs(t - L[0]) < .6 * sp && Math.abs(bt - L[4]) < .6 * sp;
    const isKey = !time && keys < 7 && cw <= 1.15 * (7 - keys) && ch >= 1.6 && ch <= 5.2;
    if (isTime) { time = true; end = g.x1; prev = g.x1; } else if (isKey) { keys += Math.max(1, Math.round(cw / .95)); end = g.x1; keyEnd = end; prev = g.x1; } else break;
  }
  return {end, keyEnd, clefEnd};
};
// ---------- сборка: высота, длительность, паузы, такты ----------
const OMR_BASE = [0, 2, 4, 5, 7, 9, 11], OMR_FLATS = [6, 2, 5, 1, 4, 0, 3], OMR_SHARPS = [3, 0, 4, 1, 5, 2, 6]; // порядок знаков: си ми ля ре соль до фа / фа до соль ре ля ми си
OMR.cleanDots = (nb, w, h, st, comps) => comps.list.filter(c => { const sp = st.sp, cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
  return cw >= .15 * sp && cw <= .55 * sp && ch >= .15 * sp && ch <= .55 * sp && c.area >= .08 * sp * sp; });
OMR.vRun = (b, w, c) => { let best = 0; for (let x = c.x0; x <= c.x1; x++) { let run = 0; for (let y = c.y0; y <= c.y1; y++) { if (b[y * w + x]) { run++; if (run > best) best = run; } else run = 0; } } return best; };
// знаки при ключе из вступления: считаем фигуры высотой около 2–3.3 интервала с длинной вертикалью
OMR.keySignature = (nb, w, h, st, start, end) => {
  // у бемоля один вертикальный штрих, у диеза два; линии нотоносца режут значки на куски, поэтому считаем штрихи
  const sp = st.sp, y0 = Math.round(st.lines[0] - 2.4 * sp), y1 = Math.round(st.lines[4] + 2.4 * sp), strokes = [];
  for (let x = Math.round(start + .3 * sp); x <= end; x++) {
    let run = 0, best = 0; for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) { if (nb[y * w + x]) { run++; if (run > best) best = run; } else run = 0; }
    if (best >= 2.0 * sp && best <= 3.6 * sp) { const last = strokes[strokes.length - 1]; if (last && x - last.x1 <= 1) last.x1 = x; else strokes.push({x0:x, x1:x}); }
  }
  const pos = strokes.map(t => (t.x0 + t.x1) / 2), groups = [];
  for (const x of pos) { const g = groups[groups.length - 1]; if (g && x - g[g.length - 1] < .6 * sp) g.push(x); else groups.push([x]); }
  const sharps = groups.filter(g => g.length >= 2).length, flats = groups.filter(g => g.length === 1).length, n = Math.min(7, groups.length);
  return sharps > flats ? n : -n * (flats ? 1 : 0) || 0;
};
// главная функция: серое изображение -> ноты
// выравнивание наклона: угол, при котором линии нотоносца ложатся ровно по строкам
OMR.deskew = (gray, w, h) => {
  const f = Math.max(1, Math.round(Math.max(w, h) / 900)), sw = Math.floor(w / f), sh = Math.floor(h / f), sm = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) sm[y * sw + x] = gray[y * f * w + x * f];
  const bn = OMR.binarize(sm, sw, sh, 21), pts = []; for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (bn[y * sw + x]) pts.push(x, y);
  const score = a => { const t = Math.tan(a * Math.PI / 180), cnt = new Float32Array(sh * 3 + 40); for (let i = 0; i < pts.length; i += 2) { const yy = Math.round(pts[i + 1] + pts[i] * t) + sh; if (yy >= 0 && yy < cnt.length) cnt[yy]++; } let s2 = 0; for (const c of cnt) s2 += c * c; return s2; };
  let best = 0, bs = score(0); for (let a = -4; a <= 4; a += .25) { const sc = score(a); if (sc > bs) { bs = sc; best = a; } }
  for (let a = best - .25; a <= best + .25; a += .05) { const sc = score(a); if (sc > bs) { bs = sc; best = a; } }
  if (Math.abs(best) < .12) return {g:gray, w, h, angle:0};
  const r = best * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), out = new Uint8Array(w * h).fill(255), cx = w / 2, cy = h / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // поворачиваем так, чтобы вдоль x линии стали горизонтальными
    const dx = x - cx, dy = y - cy, sx = cx + dx * c + dy * sn, sy = cy - dx * sn + dy * c; // положение в исходнике
    if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) continue;
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0, i = y0 * w + x0;
    out[y * w + x] = gray[i] * (1 - fx) * (1 - fy) + gray[i + 1] * fx * (1 - fy) + gray[i + w] * (1 - fx) * fy + gray[i + w + 1] * fx * fy;
  }
  return {g:out, w, h, angle:best};
};
OMR.recognize = (gray0, w00, h00, opts = {}) => {
  const log = [], report = {measures:[], warnings:[]};
  const noisy = OMR.noiseLevel(gray0, w00, h00) >= 3, ds0 = opts.noDeskew ? {g:gray0, w:w00, h:h00, angle:0} : OMR.deskew(gray0, w00, h00), ds = noisy ? {...ds0, g:OMR.smooth3(ds0.g, ds0.w, ds0.h)} : ds0, gray = ds.g, w0 = ds.w, h0 = ds.h; report.angle = ds.angle;
  // масштаб: интервал нотоносца приводим к ~14 пикселям
  let probe = OMR.binarize(gray, w0, h0, 31), found = OMR.findStaves(probe, w0, h0);
  if (!found.staves.length) throw Error("Нотоносцы не найдены: сфотографируйте страницу ровнее и крупнее.");
  const k = Math.max(.5, Math.min(3, 14 / found.sp)), img = Math.abs(k - 1) > .08 ? OMR.resize(gray, w0, h0, k) : {g:gray, w:w0, h:h0};
  const w = img.w, h = img.h, bin = OMR.binarize(img.g, w, h, Math.round(41)); found = OMR.findStaves(bin, w, h);
  const sp = found.sp, staves = found.staves;
  // системы: пары нотоносцев (скрипичный + басовый) на расстоянии не больше 7 интервалов
  const systems = [];
  // пары «скрипичный + басовый»: если стан чётное число и промежутки внутри пар стабильно меньше промежутков между системами, пары идут подряд (даже при большом зазоре между руками)
  const gap = i => staves[i + 1].lines[0] - staves[i].lines[4];
  let alt = false;
  if (opts.single !== true && staves.length >= 2 && staves.length % 2 === 0) {
    const inn = [], out = []; for (let i = 0; i + 1 < staves.length; i++) (i % 2 ? out : inn).push(gap(i));
    const mi = Math.max(...inn); alt = mi <= 22 * sp && (!out.length || mi < Math.min(...out));
  }
  for (let i = 0; i < staves.length; i++) {
    const a = staves[i], bn = staves[i + 1];
    if (bn && (alt ? i % 2 === 0 : bn.lines[0] - a.lines[4] <= 7 * sp) && opts.single !== true) { systems.push([{...a, clef:"treble"}, {...bn, clef:"bass"}]); i++; } else systems.push([{...a, clef:opts.clef || "treble"}]);
  }
  const hands = [[], []]; let t0 = 0, barNo = 0;
  const sysResults = systems.map(sys => sys.map(st => {
    const nb = OMR.removeLines(bin, w, h, st);
    const bandPad = 3.8 * sp, band = [Math.max(0, Math.round(st.lines[0] - bandPad)), Math.min(h, Math.round(st.lines[4] + bandPad))];
    // левый край нотоносца: первая длинная вертикаль
    const verts = OMR.findVerticals(nb, w, h, st).filter(v => v.bot - v.top >= 3.8 * sp).sort((a, b) => a.x - b.x);
    const left = verts.length ? verts[0].x : 0, pr = OMR.preamble(nb, w, h, st, left), pre = pr.end;
    const key = OMR.keySignature(nb, w, h, st, pr.clefEnd, pr.keyEnd), res = OMR.findNotes(nb, w, h, st, pre + .5 * sp);
    const comps = OMR.components(nb, w, h, [Math.round(pre), band[0], w, band[1]]), dots = OMR.cleanDots(nb, w, h, st, comps);
    return {st, nb, left, pre, key, res, comps, dots};
  }));
  return {k, sp, systems, sysResults, bin, w, h, report, proc:img.g};
};
// целые ноты без штилей
OMR.wholeNotes = (b, w, h, st, startX, barX, heads) => {
  const sp = st.sp, out = [], L = st.lines, E = OMR.ellipseFill, hMax = L[4] + 3.2 * sp, hMin = L[0] - 3.2 * sp;
  const right = Math.min(w - 2, Math.max(...barX, startX) + 0), cand = [];
  for (let k = -6; k <= 14; k++) {
    const y = L[4] - k * sp / 2; if (y < hMin || y > hMax) continue;
    for (let x = Math.round(startX + .8 * sp); x < w - sp; x++) {
      const lf = E(b, w, h, x - .52 * sp, y, .26 * sp, .36 * sp), rt = E(b, w, h, x + .52 * sp, y, .26 * sp, .36 * sp);
      if (lf < .55 || rt < .55) continue;
      let mid = E(b, w, h, x, y, .1 * sp, .1 * sp);
      if (mid > .6 && Math.max(E(b, w, h, x, y - .2 * sp, .1 * sp, .08 * sp), E(b, w, h, x, y + .2 * sp, .1 * sp, .08 * sp)) < .55 && OMR.rowRun(b, w, Math.round(x), Math.round(y)) >= 1.7 * sp) mid = .2; // добавочная линейка через пустую головку
      const top = E(b, w, h, x, y - .4 * sp, .3 * sp, .1 * sp), bot = E(b, w, h, x, y + .4 * sp, .3 * sp, .1 * sp);
      if (mid > .6) continue; // сплошная фигура — не полая
      cand.push({x, y, score:lf + rt + .5 * (top + bot) - .5 * mid});
    }
  }
  cand.sort((p, q) => q.score - p.score);
  for (const c of cand) {
    if (barX.some(x => Math.abs(x - c.x) < 1.3 * sp) || heads.some(hd => Math.abs(hd.x - c.x) < 1.4 * sp && Math.abs(hd.y - c.y) < .9 * sp)) continue;
    if (out.some(o => (Math.abs(o.y - c.y) < .9 * sp && Math.abs(o.x - c.x) < 2 * sp) || (Math.abs(o.x - c.x) < .6 * sp && Math.abs(o.y - c.y) < .9 * sp))) continue;
    // рядом по высоте у центра не должно быть длинной вертикали (штиль, черта)
    let vr = 0; for (let yy = Math.round(c.y - 2.4 * sp); yy <= Math.round(c.y + 2.4 * sp); yy++) if (yy >= 0 && yy < h && b[yy * w + Math.round(c.x + .75 * sp)]) vr++; if (vr > 3.6 * sp) continue;
    out.push(c);
  }
  return out;
};
// ---------- второй этап: события, длительности, такты ----------
OMR.accidentalKind = (nb, w, c, sp) => {
  const mid = (c.y0 + c.y1) / 2, skew = (c.cy - mid) / (c.y1 - c.y0 + 1), fill = c.area / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1));
  if (skew > .06) return "flat"; return fill > OMR.NATURAL_FILL ? "sharp" : "natural";
};
OMR.NATURAL_FILL = .42;
OMR.tieBetween = (nb, w, h, a, b, sp) => {
  if (Math.abs(a.y - b.y) > .35 * sp) return false;
  for (const sign of [-1, 1]) for (const hgt of [.35, .55, .8]) {
    let on = 0, all = 0;
    for (let x = a.x + .6 * sp; x <= b.x - .6 * sp; x += 1) {
      const t = (x - a.x) / (b.x - a.x), y = a.y + sign * (.6 * sp + hgt * sp * 4 * t * (1 - t) * .8);
      let hit = 0; for (let dy = -2; dy <= 2; dy++) { const yy = Math.round(y + dy); if (yy >= 0 && yy < h && nb[yy * w + Math.round(x)]) hit = 1; }
      on += hit; all++;
    }
    if (all > 4 && on / all >= .85) return true;
  }
  return false;
};
let A_keys = [];
OMR.assemble = (r, opts = {}) => {
  const {sp, w, h, sysResults} = r, warn = r.report.warnings;
  // общий знак при ключе: большинство по всем нотоносцам
  const keys = sysResults.flat().map(s => s.key), keyOf = n => keys.filter(k => k === n).length;
  let key = 0, bestKey = -1; for (const kk of new Set(keys)) if (keyOf(kk) > bestKey) { bestKey = keyOf(kk); key = kk; }
  if (opts.key !== undefined) key = opts.key;
  A_keys = keys;
  // тональность каждой системы (в пьесе она может меняться); одиночный выброс между двумя одинаковыми соседями исправляем
  const sysKey = sysResults.map(sys => { const ks = sys.map(x => x.key); return ks.every(k => k === ks[0]) ? ks[0] : (ks.find(k => k !== 0) ?? 0); });
  for (let i = 1; i + 1 < sysKey.length; i++) if (sysKey[i - 1] === sysKey[i + 1] && sysKey[i] !== sysKey[i - 1]) sysKey[i] = sysKey[i - 1];
  if (opts.key === undefined) key = sysKey[0] ?? key;
  const alterOf = k => { const a = {}; (k < 0 ? OMR_FLATS.slice(0, -k) : OMR_SHARPS.slice(0, k)).forEach(l => a[l] = k < 0 ? -1 : 1); return a; };
  const keyAlter = {}; (key < 0 ? OMR_FLATS.slice(0, -key) : OMR_SHARPS.slice(0, key)).forEach(l => keyAlter[l] = key < 0 ? -1 : 1);
  // тактовые черты пианино проходят через обе руки: оставляем только те, что есть на обоих нотоносцах системы (штили без найденной головки не считаются)
  const barsOf = s => s.res.bars.filter(v => v.top <= s.st.lines[0] + .8 * sp && v.bot >= s.st.lines[4] - .8 * sp).map(v => v.x);
  for (const sys of sysResults) if (sys.length === 2) { const A = barsOf(sys[0]), B = barsOf(sys[1]), spanOf = s => s.res.verticals.filter(v => v.top <= s.st.lines[0] + .8 * sp && v.bot >= s.st.lines[4] - .8 * sp).map(v => v.x), SA = spanOf(sys[0]), SB = spanOf(sys[1]), near = (x, arr) => arr.some(y => Math.abs(x - y) <= .7 * sp);
    const all = [...A.filter(x => near(x, B) || near(x, SB)), ...B.filter(x => near(x, SA))].sort((p, q) => p - q), uniq = []; for (const x of all) if (!uniq.length || x - uniq[uniq.length - 1] > .7 * sp) uniq.push(x); sys[0].shared = sys[1].shared = uniq; }
  // события каждого нотоносца
  const staffEvents = [];
  for (const sys of sysResults) for (const s of sys) {
    const {st, nb} = s, barX = s.res.verticals.filter(v => v.top <= st.lines[0] + .8 * sp && v.bot >= st.lines[4] - .8 * sp && !s.res.heads.some(hd => Math.abs(hd.stem.x - v.x) < 1)).map(v => v.x), heads = s.res.heads.filter(hd => hd.x > s.pre && !barX.some(x => Math.abs(x - hd.x) < 1.3 * sp)).sort((p, q) => q.score - p.score).filter((hd, i, all) => !all.slice(0, i).some(o => Math.abs(o.x - hd.x) < .75 * sp && Math.abs(o.y - hd.y) < .6 * sp)), byStem = new Map();
    for (const hd of heads) { const id = Math.round(hd.stem.x); let g = null; for (const [x, v] of byStem) if (Math.abs(x - id) <= 1) g = v; if (!g) { g = {stem:hd.stem, heads:[]}; byStem.set(id, g); } g.heads.push(hd); }
    const accs = s.comps.list.filter(c => { const cw = (c.x1 - c.x0 + 1) / sp, ch = (c.y1 - c.y0 + 1) / sp; return cw >= .5 && cw <= 1.5 && ch >= 1.7 && ch <= 3.5 && c.area >= sp * sp * .4 && OMR.vRun(nb, w, c) >= 1.5 * sp && heads.some(hd => hd.x - c.x1 > -.3 * sp && hd.x - c.x1 < 2.4 * sp && Math.abs(hd.y - (c.y0 + c.y1) / 2) < 2.6 * sp); });
    const events = [];
    // головка далеко за станом обязана стоять на добавочной линейке: иначе это цифра, буква или другой знак
    const ledgerOK = hd => { const top = st.lines[0], bot = st.lines[4], d = hd.y < top - .75 * sp ? top - hd.y : hd.y > bot + .75 * sp ? hd.y - bot : 0; if (!d) return true;
      const n = Math.floor(d / sp + .25), ly = hd.y < top ? top - n * sp : bot + n * sp;
      for (let dy = -2; dy <= 2; dy++) if (OMR.rowRun(nb, w, Math.round(hd.x), Math.round(ly) + dy) >= 1.6 * sp) return true;
      return false; };
    for (const g of byStem.values()) {
      g.heads = g.heads.filter(ledgerOK); if (!g.heads.length) continue;
      const hs = g.heads.sort((p, q) => q.y - p.y), tip = g.stem.up ? g.stem.top : g.stem.bot;
      const hollow = hs.every(x => x.kind === "hollow"), beams = hollow ? 0 : OMR.beamCount(nb, w, h, {...g.stem, tip}, sp);
      let beats = hollow ? 2 : beams === 0 ? 1 : beams === 1 ? .5 : .25;
      const x = hs.reduce((a, c) => a + c.x, 0) / hs.length, ev = {x, beats, pitches:[], staff:st, heads:hs, rest:false, stemX:g.stem.x};
      const dotted = s.dots.some(d => hs.some(hd => d.cx > hd.x + .5 * sp && d.cx < hd.x + 2.4 * sp && d.cy > hd.y - .75 * sp && d.cy < hd.y + .4 * sp));
      if (dotted) ev.beats *= 1.5;
      { const up = g.stem.up, hx = hs[0].x, yref = up ? hs[0].y : hs[hs.length - 1].y;
        if (s.dots.some(d => Math.abs(d.cx - hx) < .55 * sp && (up ? d.cy - yref : yref - d.cy) > .8 * sp && (up ? d.cy - yref : yref - d.cy) < 2.6 * sp && !(d.cy > st.lines[0] - .2 * sp && d.cy < st.lines[4] + .2 * sp && false))) ev.stacc = true; }
      for (const hd of hs) {
        const step = Math.round((st.lines[4] + (st.drift ? st.drift(hd.x) : 0) - hd.y) / (sp / 2)), dia0 = st.clef === "bass" ? 18 : 30, dia = dia0 + step;
        const a = accs.filter(c => c.x1 < hd.x - .3 * sp && hd.x - c.x1 < 2.8 * sp && Math.abs(c.cy - hd.y) < 1.4 * sp && Math.abs(c.y1 - hd.y) < 2.2 * sp && Math.abs(c.y0 - hd.y) < 2.2 * sp).sort((p, q) => q.x1 - p.x1)[0];
        ev.pitches.push({dia, acc:a ? OMR.accidentalKind(nb, w, a, sp) : null, x:hd.x, y:hd.y});
      }
      events.push(ev);
    }
    // целые ноты: пустые головки без штилей. Линии нотоносца режут кольцо, поэтому ищем два боковых «бока» и дуги сверху и снизу
    const wholeX = new Set(), wholes = OMR.wholeNotes(nb, w, h, st, s.pre, barX, heads);
    // пустая головка со штилем сбоку — это половинная, а не целая (штиль мог не найтись при поиске «от штиля»)
    const stemmed = p => { const run = (xs, y0, dir) => { let n = 0; for (let y = Math.round(y0); y >= 0 && y < h && n < 4 * sp; y += dir) { let ink = false; for (let dx = -1; dx <= 1 && !ink; dx++) if (nb[y * w + Math.round(xs) + dx]) ink = true; if (!ink) break; n++; } return n; };
      return [.6, .7].some(k => run(p.x + k * sp, p.y - .3 * sp, -1) > 2.6 * sp) || [.6, .7].some(k => run(p.x - k * sp, p.y + .3 * sp, 1) > 2.6 * sp); };
    for (const g of wholes.reduce((m, p) => { const t = m.find(q => Math.abs(q.x - p.x) < .5 * sp); if (t) t.p.push(p); else m.push({x:p.x, p:[p]}); return m; }, []))
      events.push({x:g.x, beats:g.p.some(stemmed) ? 2 : 4, pitches:g.p.map(p => ({dia:(st.clef === "bass" ? 18 : 30) + Math.round((st.lines[4] - p.y) / (sp / 2)), acc:null, x:p.x, y:p.y})), staff:st, rest:false, whole:true, heads:g.p});
    // паузы: фигуры без головок и штилей
    const restComps = new Set(); const used = new Set(); for (const hd of heads) { const id = s.comps.lab[Math.round(hd.y) * w + Math.round(hd.x)]; if (id) used.add(id); for (let y = hd.stem.top; y <= hd.stem.bot; y += 3) { const q = s.comps.lab[y * w + Math.round(hd.stem.x)]; if (q) used.add(q); } }
    for (const c of s.comps.list) {
      if (used.has(c.id) || wholeX.has(c.id) || accs.includes(c)) continue;
      const cw = (c.x1 - c.x0 + 1) / sp, ch = (c.y1 - c.y0 + 1) / sp; if (cw < .6 || cw > 1.5 || c.area < sp * sp * .15) continue;
      let beats = 0; const L = st.lines;
      if (ch >= .3 && ch <= .75 && cw >= .8 && cw <= 1.5) { if (c.y0 - L[1] > -.15 * sp && c.y0 - L[1] < .45 * sp) beats = 4; else if (Math.abs(c.y1 - L[2]) < .45 * sp) beats = 2; }
      else if (ch >= 2.2 && ch <= 3.5) beats = 1; else if (ch >= 1.5 && ch < 2.2) beats = .5;
      if (!beats || c.y0 < L[0] - 1.8 * sp || c.y1 > L[4] + 1.8 * sp) continue;
      const dotted = s.dots.some(d => d.cx > c.x1 && d.cx < c.x1 + 1.3 * sp && d.cy > c.y0 - .3 * sp && d.cy < c.y1 + .3 * sp && d !== c);
      events.push({x:(c.x0 + c.x1) / 2, beats:beats * (dotted ? 1.5 : 1), pitches:[], staff:st, rest:true}); restComps.add(c);
    }
    // цифра «3» над или под группой: кандидат в триоль (решает сумма долей такта, см. toNotes)
    const digits = s.comps.list.filter(c => !restComps.has(c) && !used.has(c.id) && !wholeX.has(c.id) && !accs.includes(c)).filter(c => { const cw = (c.x1 - c.x0 + 1) / sp, ch = (c.y1 - c.y0 + 1) / sp, fill = c.area / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1)); return cw >= .5 && cw <= 1.2 && ch >= .8 && ch <= 1.45 && fill >= .3 && fill <= .75 && c.y0 > st.lines[0] - 5 * sp && c.y1 < st.lines[4] + 5 * sp; }).map(c => (c.x0 + c.x1) / 2);
    // лиги: дуга между двумя нотами одной высоты (над или под головками)
    { const hasArc = (a, c) => {
        const xa = Math.round(a.x + .9 * sp), xb = Math.round(c.x - .9 * sp); if (xb - xa < sp) return false;
        for (const dir of [-1, 1]) { let cols = 0, last = -1, jumps = 0; for (let x = xa; x <= xb; x++) { let hit = -1; for (let y = Math.round(a.y + dir * .45 * sp); Math.abs(y - a.y) <= 2.3 * sp; y += dir) if (y >= 0 && y < h && nb[y * w + x]) { hit = y; break; } if (hit >= 0) { cols++; if (last >= 0 && Math.abs(hit - last) > .35 * sp) jumps++; last = hit; } } if (cols >= .5 * (xb - xa + 1) && jumps <= 2) return true; }
        return false; };
      const seq = events.filter(e => !e.rest && e.pitches.length).sort((p, q) => p.x - q.x);
      seq.forEach((e, i) => { const nx = seq[i + 1]; if (!nx || nx.x - e.x < 2 * sp || nx.x - e.x > 22 * sp) return;
        for (const p of e.pitches) { const q = nx.pitches.find(z => z.dia === p.dia); if (q && Math.abs(q.y - p.y) < .6 * sp && hasArc(p, q)) { p.tieTo = true; q.tied = true; } } }); }
    // тактовые черты: полная высота нотоносца
    const bars = []; for (const x of (s.shared || barsOf(s)).slice().sort((p, q) => p - q)) if (!bars.length || x - bars[bars.length - 1] > 1.6 * sp) bars.push(x);
    const right = bars.length ? bars[bars.length - 1] : w, edges = [s.pre + .3 * sp, ...bars.filter(x => x < right - 1), right];
    // фигура, центр которой лежит на тактовой черте, — не нота: головка стоит минимум в паре шагов от черты
    for (let i = events.length - 1; i >= 0; i--) if (!events[i].rest && edges.slice(1).some(b => b - events[i].x > -.1 * sp && b - events[i].x < .75 * sp)) events.splice(i, 1);
    const measures = []; for (let i = 0; i + 1 < edges.length; i++) measures.push(events.filter(e => e.x >= edges[i] && e.x < edges[i + 1]).sort((p, q) => p.x - q.x));
    // повторы (двоеточия у тактовой черты) и вольты (скобки «1.» «2.» над нотоносцем)
    const L0 = st.lines, ys = [(L0[1] + L0[2]) / 2, (L0[2] + L0[3]) / 2];
    const dotsAt = (x, side) => ys.every(y => s.dots.some(d => Math.abs(d.cy - y) < .45 * sp && (side < 0 ? d.cx > x - 1.9 * sp && d.cx < x - .1 * sp : d.cx > x + .1 * sp && d.cx < x + 2.8 * sp)));
    // у знака повтора обязательна толстая черта: считаем столбцы рядом с чертой, закрашенные по всей высоте нотоносца
    const thickAt = x => { let n = 0; const y0 = Math.round(L0[0]) + 1, y1 = Math.round(L0[4]) - 1;
      for (let xx = Math.round(x - 1.1 * sp); xx <= Math.round(x + 1.1 * sp); xx++) { if (xx < 0 || xx >= w) continue; let c = 0; for (let y = y0; y <= y1; y++) if (nb[y * w + xx]) c++; if (c >= .85 * (y1 - y0 + 1)) n++; }
      return n >= Math.max(3, Math.round(.3 * sp)); };
    const rep = measures.map((_, i) => ({sr:i > 0 && dotsAt(edges[i], 1) && thickAt(edges[i]), er:dotsAt(edges[i + 1], -1) && thickAt(edges[i + 1]), volta:0}));
    if (st.clef !== "bass") {
      const rowRuns = []; for (let y = Math.round(L0[0] - 5.5 * sp); y <= Math.round(L0[0] - 1.6 * sp); y++) { let x = Math.round(s.pre); while (x < w) { if (!nb[y * w + x]) { x++; continue; } const x0 = x; while (x < w && nb[y * w + x]) x++; if (x - x0 >= 2.5 * sp) rowRuns.push({y, x0, x1:x - 1}); } }
      const used = new Set();
      for (const r of rowRuns) { if (used.has(r)) continue; const same = rowRuns.filter(q => Math.abs(q.y - r.y) <= 3 && Math.abs(q.x0 - r.x0) < 4 && Math.abs(q.x1 - r.x1) < 4); same.forEach(q => used.add(q));
        const X0 = Math.min(...same.map(q => q.x0)), X1 = Math.max(...same.map(q => q.x1)), Y = Math.max(...same.map(q => q.y)); let hookL = 0, hookR = 0;
        for (let k = 2; k < 2 * sp; k++) { if (nb[(Y + k) * w + X0] || nb[(Y + k) * w + X0 + 1]) hookL++; if (nb[(Y + k) * w + X1] || nb[(Y + k) * w + X1 - 1]) hookR++; }
        if (hookL < .8 * sp) continue; // у скобки всегда есть «крючок» слева
        const closed = hookR >= .8 * sp; measures.forEach((_, i) => { const c = (edges[i] + edges[i + 1]) / 2; if (c > X0 && c < X1 + 4) rep[i].volta = closed ? 1 : 2; }); }
    }
    staffEvents.push({s, st, measures, events, edges, rep, digits, sf:opts.key !== undefined ? null : sysKey[sysResults.indexOf(sys)], keyAlter:opts.key !== undefined ? null : alterOf(sysKey[sysResults.indexOf(sys)])});
  }
  // длина такта: самая частая сумма долей среди тактов
  const sums = new Map(); for (const se of staffEvents) for (const m of se.measures) if (m.length) { const t = m.reduce((a, e) => a + e.beats, 0); const key2 = Math.round(t * 4) / 4; sums.set(key2, (sums.get(key2) || 0) + 1); }
  let M = opts.measureBeats || 4, bestC = -1; for (const [t, c] of sums) if (c > bestC + (t === 4 ? .5 : 0) && t >= 1.5) { bestC = c; M = t; }
  if (opts.forceM) M = opts.forceM;
  return {staffEvents, M, key, keyAlter};
};
// события -> список нот приложения (120 уд/мин); ноты, знаки и такты — по порядку слева направо
OMR.toNotes = A => {
  const list = [], M = A.M, STEP = [0, 2, 4, 5, 7, 9, 11], sp0 = 1;
  const flags = [], geo = [], openTie = {}, done = [0, 0]; // сколько тактов уже прошло у каждой руки: строки идут одна за другой
  A.staffEvents.forEach((se, si) => {
    const sp = se.st.sp, track = se.st.clef === "bass" ? 1 : 0, base = done[track];
    done[track] += se.measures.length;
    const pair = track === 0 && A.staffEvents[si + 1] && A.staffEvents[si + 1].st.clef === "bass" ? A.staffEvents[si + 1] : null;
    se.measures.forEach((m, mi0) => { const mi = base + mi0; if (track === 0) geo[mi] = {x0:se.edges[mi0], x1:se.edges[mi0 + 1], y0:se.st.lines[0] - 3.6 * sp, y1:(pair ? pair.st.lines[4] : se.st.lines[4]) + 3.6 * sp}; if (track === 0 && se.sf !== null && se.sf !== undefined) (flags[mi] || (flags[mi] = {sr:false, er:false, volta:0})).key = se.sf; const rp = se.rep && se.rep[mi0]; if (rp) { const f = flags[mi] || (flags[mi] = {sr:false, er:false, volta:0}); f.sr ||= rp.sr; f.er ||= rp.er; f.volta = f.volta || rp.volta; }
      const ev = m.filter(e => e.pitches.length || e.rest).sort((p, q) => p.x - q.x), carry = {};
      let q = mi * M;
      // события в одном месте по горизонтали звучат вместе (аккорд, два голоса); время идёт на самую короткую из них,
      // а пауза второго голоса под нотами времени не занимает
      const clusters = [];
      for (const e of ev) { const c = clusters[clusters.length - 1];
        if (c && !e.rest && !c.rest && e.x - c.x0 < .6 * sp) c.items.push(e);
        else if (c && e.rest && !c.rest && e.x - c.x0 < 1.2 * sp) c.items.push(e);
        else if (c && c.rest && !e.rest && e.x - c.x0 < 1.2 * sp) { c.rest = false; c.items.push(e); }
        else clusters.push({x0:e.x, rest:!!e.rest, items:[e]}); }
      for (const cl of clusters) cl.adv = Math.min(...cl.items.map(e => e.beats));
      // триоли: три подряд идущие группы одной длины и рядом с серединой цифра; применяем, только если сумма такта сходится с размером
      if (se.digits?.length && clusters.length >= 3) {
        const sum = () => clusters.reduce((a, c) => a + c.adv, 0), ok = t => Math.abs(t - M) < .06;
        if (!ok(sum())) {
          const cand = [], seen = new Set();
          for (const dx of se.digits) { if (dx < se.edges[mi0] || dx > se.edges[mi0 + 1]) continue;
            let k = 1; for (let i = 2; i < clusters.length; i++) if (Math.abs(clusters[i - 1].x0 - dx) < Math.abs(clusters[k].x0 - dx)) k = i - 1;
            k = Math.max(1, Math.min(clusters.length - 2, k)); const g = [clusters[k - 1], clusters[k], clusters[k + 1]];
            if (Math.abs(g[1].x0 - dx) > 1.1 * sp || seen.has(k) || g.some(c => c.adv !== g[0].adv) || g[0].adv > 2) continue; seen.add(k); cand.push(g); }
          for (let mask = 1; mask < (1 << Math.min(cand.length, 6)); mask++) {
            const pick = cand.filter((_, i) => mask >> i & 1), cs = new Set(pick.flat());
            if (pick.length !== cs.size / 3) continue;
            const t = clusters.reduce((a, c) => a + (cs.has(c) ? c.adv * 2 / 3 : c.adv), 0);
            if (ok(t)) { for (const c of cs) { c.adv *= 2 / 3; c.items.forEach(e => e.beats *= 2 / 3); } break; }
          }
        }
      }
      for (const cl of clusters) { const start = q;
       for (const e of cl.items) { if (e.rest) continue;
        for (const p of e.pitches.slice().sort((a, b) => a.x - b.x)) {
          const st = p.dia % 7, oct = Math.floor(p.dia / 7);
          if (p.acc) carry[p.dia] = p.acc === "sharp" ? 1 : p.acc === "flat" ? -1 : 0;
          const al = p.dia in carry ? carry[p.dia] : ((se.keyAlter || A.keyAlter)[st] || 0), n = 12 * (oct + 1) + STEP[st] + al;
          const tkey = track + ":" + p.dia;
          if (p.tied && openTie[tkey]) { const o = openTie[tkey]; o.qe = start + Math.max(.25, e.beats) * (e.stacc ? .5 : .96); o.end = o.qe * .5; if (!p.tieTo) delete openTie[tkey]; continue; }
          if (n >= 21 && n <= 108) { const o = {n, v:80, track, q:start, qe:start + Math.max(.25, e.beats) * (e.stacc ? .5 : .96), start:start * .5, end:(start + Math.max(.25, e.beats) * (e.stacc ? .5 : .96)) * .5}; list.push(o); if (p.tieTo) openTie[tkey] = o; }
        }
       }
       q += cl.adv;
      }
    });
  });
  list.meta = {num:Math.min(7, Math.max(2, Math.round(M))), den:4, sf:A.key}; list.measures = Math.max(done[0], done[1]); list.flags = flags; list.geo = geo;
  return list.sort((a, b) => a.start - b.start);
};
// фото (ImageData) -> ноты
OMR.fromImageData = img => {
  const w = img.width, h = img.height, g = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = (img.data[i * 4] * 77 + img.data[i * 4 + 1] * 150 + img.data[i * 4 + 2] * 29) >> 8;
  const r = OMR.recognize(g, w, h), A = OMR.assemble(r), list0 = OMR.toNotes(A), list = OMR.expand(list0, list0.flags, A.M, list0.measures);
  list.info = {staves:A.staffEvents.length, M:A.M, key:A.key}; list.geo = list0.geo.map(g => g && {...g, page:0}); list.procs = [{g:r.proc, w:r.w, h:r.h}];
  return list;
};
if (typeof module !== "undefined") module.exports = OMR;

// несколько страниц подряд: общая тональность и размер, такты продолжаются со страницы на страницу
OMR.fromPages = imgs => {
  const rs = imgs.map(img => { const w = img.width, h = img.height, g = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = (img.data[i * 4] * 77 + img.data[i * 4 + 1] * 150 + img.data[i * 4 + 2] * 29) >> 8;
    try { return OMR.recognize(g, w, h); } catch (e) { return null; } }).filter(Boolean);
  if (!rs.length) throw Error("Нотоносцы не найдены: сфотографируйте страницы ровнее и крупнее.");
  const As = rs.map(r => OMR.assemble(r)), cnt = new Map(); rs.forEach(r => r.sysResults.flat().forEach(x => cnt.set(x.key, (cnt.get(x.key) || 0) + 1)));
  const first = As[0], key = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0];
  let out = [], off = 0, M = first.M; const flags = [], geo = [], procs = []; let meta = null;
  rs.forEach((r, i) => { const A = OMR.assemble(r, {forceM:M}), l = OMR.toNotes(A);
    for (const n of l) { n.q += off * M; n.qe += off * M; n.start += off * M * .5; n.end += off * M * .5; out.push(n); }
    (l.flags || []).forEach((f, k) => { if (f) flags[off + k] = f; });
    (l.geo || []).forEach((g, k) => { if (g) geo[off + k] = {...g, page:i}; }); procs.push({g:r.proc, w:r.w, h:r.h});
    off += l.measures || 0; if (i === 0) meta = l.meta; });
  out.sort((a, b) => a.start - b.start); out.meta = meta; out.flags = flags; out.measures = off;
  const ex = OMR.expand(out, flags, M, off); ex.info = {pages:rs.length, M, key, repeats:ex.expanded || 0}; ex.geo = geo; ex.procs = procs;
  return ex;
};

// разворачиваем повторы: от «|:» (или с начала) до «:|», вторая «концовка» заменяет первую
OMR.expand = (list, flags, M, total) => {
  if (!flags.some(f => f && f.er)) return list;
  const order = []; let i = 0, rs = 0, second = false, guard = 0; const done = new Set();
  while (i < total && guard++ < total * 4) {
    const f = flags[i] || {};
    if (f.sr) rs = i;
    if (second && f.volta === 1) { i++; continue; }
    order.push(i);
    if (f.er && !done.has(i)) { done.add(i); second = true; i = rs; continue; }
    if (f.er && done.has(i)) second = false;
    i++;
  }
  const byM = []; for (const n of list) { const k = Math.min(total - 1, Math.max(0, Math.floor(n.q / M + 1e-6))); (byM[k] || (byM[k] = [])).push(n); }
  const out = []; order.forEach((mi, pos) => { for (const n of byM[mi] || []) { const sh = (pos - mi) * M; out.push({...n, q:n.q + sh, qe:n.qe + sh, start:n.start + sh * .5, end:n.end + sh * .5}); } });
  out.meta = list.meta; out.measures = order.length; out.flags = flags; out.expanded = order.length - total; out.base = list; list.flags = flags;
  return out.sort((a, b) => a.start - b.start);
};
