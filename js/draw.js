"use strict";
/* ---------- рисование ---------- */
const view = $("view");
function fit(c){
  const r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const g = c.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); return [g, w, h];
}
let keys = new Map(), keyTop = 0;
const phone = () => Math.min(innerWidth, innerHeight) < 600;
let phoneLo = 48; // левая белая клавиша на телефоне в свободной игре
function layout(w, h){
  let [lo, hi] = $("size").value.split("-").map(Number);
  if ($("zoom").checked && notes.length) {
    lo = Math.max(LOW, Math.min(...notes.map(e => e.n)) - 3); hi = Math.min(HIGH, Math.max(...notes.map(e => e.n)) + 3);
    while (isBlack(lo)) lo--; while (isBlack(hi)) hi++;
  }
  // на телефоне без пьесы 88 клавиш слишком узкие: показываем часть и даём листать
  const windowed = phone() && !($("zoom").checked && notes.length) && (hi - lo) * 12 > w / 2;
  if (windowed) {
    const whites = Math.max(8, Math.floor(w / 36)), all = [];
    for (let n = lo; n <= hi; n++) if (!isBlack(n)) all.push(n);
    let i = all.findIndex(n => n >= phoneLo); if (i < 0) i = all.length;
    i = Math.max(0, Math.min(i, all.length - whites));
    lo = all[i]; hi = all[Math.min(all.length - 1, i + whites - 1)];
  }
  if ($("octaves").hidden === windowed) $("octaves").hidden = !windowed;
  let count = 0; for (let n = lo; n <= hi; n++) if (!isBlack(n)) count++;
  const ww = w / count, kh = Math.max(90, Math.min(ww * 6.2, h * (phone() ? .3 : .26))); keyTop = h - kh; document.body.style.setProperty("--keys", kh + 8 + "px"); let white = 0; keys = new Map();
  for (let n = lo; n <= hi; n++) keys.set(n, isBlack(n) ? {n, x:white * ww - ww * .31, w:ww * .62, h:kh * .63, black:true}
    : {n, x:white++ * ww, w:ww, h:kh, black:false});
}
const sparks = []; let sparkT = 0;
const color = e => e.right ? $("colorR").value : $("colorL").value;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
for (const id of ["colorR","colorL","colorP"]) { $(id).value = store(id) || $(id).value; $(id).oninput = () => { store(id, $(id).value); paintColors(); }; }
function paintColors(){ document.documentElement.style.setProperty("--blue", $("colorR").value); }
paintColors();
$("size").value = store("size") || $("size").value;
$("size").onchange = () => { store("size", $("size").value); const [lo, hi] = $("size").value.split("-").map(Number);
  if (notes.some(e => e.n < lo || e.n > hi)) status("В пьесе есть ноты, которых нет на такой клавиатуре."); };
function setPaper(mode){
  const light = mode === "light"; document.body.classList.toggle("light-paper", light); store("paper", light ? "light" : "dark");
  document.querySelectorAll("[data-paper]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.paper === (light ? "light" : "dark"))));
}
document.querySelectorAll("[data-paper]").forEach(b => b.onclick = () => setPaper(b.dataset.paper));
document.querySelectorAll(".paperToggle").forEach(b => b.onclick = e => { e.stopPropagation(); setPaper(document.body.classList.contains("light-paper") ? "dark" : "light"); });
setPaper(store("paper"));
function box(g, x, y, w, h, r){ g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function draw(){
  const [g, w, h] = fit(view); layout(w, h);
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  for (const [x, y, c] of [[.14, .1, "#8a8a8a"], [.86, .24, "#6e6e6e"], [.5, .86, "#5c5c5c"]]) {
    const glow = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, Math.max(w, h) * .55);
    glow.addColorStop(0, c + "24"); glow.addColorStop(1, c + "00"); g.fillStyle = glow; g.fillRect(0, 0, w, h);
  }
  const scale = keyTop / LEAD, lit = new Map();
  keys.forEach(k => { if (k.n % 12 === 0 || k.n % 12 === 5) { g.fillStyle = k.n % 12 ? "#ffffff08" : "#ffffff16"; g.fillRect(k.x, 0, 1, keyTop); } });
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.save(); g.beginPath(); g.rect(0, 0, w, keyTop); g.clip();
  if ($("pedalShow").checked && !sightOn()) { // педаль: тонкая линия слева от начала нажатия до отпускания
    const pc = $("colorP").value; g.fillStyle = pc; g.shadowColor = pc;
    for (const s of pedalSpans) {
      const top = keyTop - (s.end - pos) * scale, bot = keyTop - (s.start - pos) * scale; if (bot < 0 || top > keyTop) continue;
      const y0 = Math.max(0, top), y1 = Math.min(keyTop, bot); g.globalAlpha = s.start <= pos + .01 && s.end > pos ? .95 : .55; g.fillRect(2, y0, 4, Math.max(2, y1 - y0 - 3));
    }
    if (pedalDown) { g.globalAlpha = 1; g.shadowBlur = 14; g.fillRect(2, keyTop - 34, 4, 34); g.shadowBlur = 0; }
    g.globalAlpha = 1;
  }
  const fxMode = $("fx").value;
  for (const e of sightOn() ? [] : notes) { // при чтении с листа ни падающих нот, ни подсветки
    const waiting = waitMode && mine(e) && !e.hit && e.start <= pos + .01;
    if ((e.end < pos && !waiting) || e.start > pos + LEAD) continue;
    const k = keys.get(e.n); if (!k) continue; // нота вне выбранной клавиатуры
    const bottom = keyTop - (e.start - pos) * scale, height = Math.max(10, (e.end - e.start) * scale - 3);
    const active = e.start <= pos + .01;
    g.globalAlpha = (mine(e) ? 1 : .3) * ($("dyn").checked && e.v ? .45 + .55 * Math.min(1, e.v / 110) : 1); g.fillStyle = color(e);
    g.shadowColor = color(e); g.shadowBlur = active ? 18 : 0;
    box(g, k.x + 1.5, bottom - height, k.w - 3, height, Math.min(11, k.w / 2));
    g.shadowBlur = 0; g.fillStyle = "#ffffff55"; g.fillRect(k.x + 3, bottom - height + 4, 2, Math.max(0, height - 8));
    if ($("names").checked && height > 14 && k.w > 9) {
      g.fillStyle = "#06101a"; g.font = `600 ${Math.min(13, k.w * .52)}px "Golos Text",system-ui`;
      g.fillText(NAMES[e.n % 12], k.x + k.w / 2, Math.min(bottom, keyTop) - 4);
    }
    if (e.finger && $("fingers").checked && height > 30 && k.w > 8) {
      const x = k.x + k.w / 2, y = Math.min(bottom, keyTop) - 24, r = Math.min(8, k.w * .45);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = "#06101a"; g.font = `700 ${r * 1.4}px system-ui`; g.fillText(e.finger, x, y + r * .5);
    }
    g.globalAlpha = 1;
    if (active) lit.set(e.n, color(e));
    if (active && fxMode !== "off" && held.has(e.n) && e.end > pos && mine(e)) { // нота «сгорает» в месте касания, только пока вы жмёте эту клавишу
      const heat = .6 + .4 * Math.min(1, (e.v || 90) / 110), c = color(e), x0 = k.x + 1.5, ww = k.w - 3;
      if (fxMode === "burn") { // тонкая полоска по всей ширине ноты, почти без высоты
        const flick = .75 + .25 * Math.sin(performance.now() / 45 + e.n * 3);
        const gr = g.createLinearGradient(0, keyTop - 9, 0, keyTop); gr.addColorStop(0, c + "00"); gr.addColorStop(1, c + "cc");
        g.globalAlpha = heat * flick; g.fillStyle = gr; g.fillRect(x0, keyTop - 9, ww, 9);
        g.fillStyle = "#fff"; g.shadowColor = c; g.shadowBlur = 12; g.fillRect(x0 - 1, keyTop - 3, ww + 2, 3); g.shadowBlur = 0; g.globalAlpha = 1;
        for (let i = 0; i < 2; i++) sparks.push({x:x0 + Math.random() * ww, y:keyTop - 3, vx:(Math.random() - .5) * 14, vy:-(22 + Math.random() * 26), life:0, max:.12 + Math.random() * .16, c, r:.7 + Math.random() * 1.1});
      } else {
        g.globalAlpha = heat; g.fillStyle = "#fff"; g.shadowColor = c; g.shadowBlur = 22; g.fillRect(k.x + 2, keyTop - 3, k.w - 4, 3); g.shadowBlur = 0; g.globalAlpha = 1;
        for (let i = 0; i < 2 + (e.v > 90); i++) sparks.push({x:k.x + 2 + Math.random() * (k.w - 4), y:keyTop - 2, vx:(Math.random() - .5) * 70, vy:-(40 + Math.random() * 110), life:0, max:.35 + Math.random() * .4, c, r:1 + Math.random() * 1.8});
      }
      if (sparks.length > 400) sparks.splice(0, sparks.length - 400);
    }
  }
  if (sparks.length) { // искры летят вверх и гаснут
    const now = performance.now(), dt = Math.min(.05, (now - sparkT) / 1000); sparkT = now;
    g.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life += dt; if (s.life >= s.max) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (fxMode === "burn" ? 40 : 160) * dt;
      g.globalAlpha = 1 - s.life / s.max; g.fillStyle = s.life < s.max * .3 ? "#fff" : s.c; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  } else sparkT = performance.now();
  g.restore();
  g.fillStyle = "#050505"; g.fillRect(0, keyTop, w, h - keyTop);
  for (const black of [false, true]) for (const k of keys.values()) {
    if (k.black !== black) continue;
    const on = bad.get(k.n) > performance.now() ? "#ff3b30" : held.has(k.n) ? "#7ee787" : lit.get(k.n), dip = on ? 2 : 0;
    const paint = g.createLinearGradient(0, keyTop, 0, keyTop + k.h);
    if (on) { paint.addColorStop(0, on); paint.addColorStop(1, on); }
    else if (black) { paint.addColorStop(0, "#0a0a0a"); paint.addColorStop(.85, "#2b2b2b"); paint.addColorStop(1, "#0d0d0d"); }
    else { paint.addColorStop(0, "#8f8c86"); paint.addColorStop(.12, "#bcb9b2"); paint.addColorStop(1, "#c9c6bf"); }
    g.fillStyle = paint;
    g.beginPath(); g.roundRect(k.x + (black ? 0 : .5), keyTop + dip, k.w - (black ? 0 : 1), k.h - (black ? 0 : 3), [0, 0, 7, 7]); g.fill();
    if (!black && k.w > 11 && $("names").checked) {
      g.fillStyle = "#666"; g.font = `${Math.min(11, k.w * .45)}px "Golos Text",system-ui`;
      g.fillText(NAMES[k.n % 12], k.x + k.w / 2, h - 18);
      if (k.n % 12 === 0) g.fillText(octave(k.n), k.x + k.w / 2, h - 7);
    }
  }
  if (typeof jamDots === "function") jamDots(g);
  for (const n of sightOn() ? [] : upcoming) { // жёлтая метка: нажать следующей
    const k = keys.get(n); if (!k) continue;
    g.fillStyle = "#ffd60a"; g.strokeStyle = "#000a"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(k.x + k.w / 2, keyTop + k.h * (k.black ? .8 : .72), Math.max(3.5, Math.min(7, k.w * .34)), 0, 7); g.fill(); g.stroke();
  }
  // красная фетровая лента над клавишами, как на инструменте
  g.fillStyle = "#ffffff30"; g.fillRect(0, keyTop - 4, w, 7);
  g.fillStyle = "#ffffffb0"; g.fillRect(0, keyTop - 4, w, 1);
}
