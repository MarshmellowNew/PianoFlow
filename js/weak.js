"use strict";
/* ---------- трудные такты: где вы ошибаетесь в этой пьесе ---------- */
let weak = []; // [номер такта с нуля, число ошибок], от худшего
function barOf(q){ let i = 0; while (i + 1 < measureQ.length && measureQ[i + 1] <= q + .001) i++; return i; }
function addBar(q){ if (!measureQ.length) return; const i = barOf(q); tally.bars[i] = (tally.bars[i] || 0) + 1; }
// пропущенная нота считается ошибкой, только если вы в этом проходе уже играете
function judgeMissed(){
  if (waitMode) return;
  const late = .3 * +$("speed").value;
  for (const e of notes) {
    if (e.start + late >= pos) break;
    if (e.judged || !mine(e)) continue;
    e.judged = true;
    if (!tally.good.has(e) && tally.good.size + tally.wrong + tally.done > 0) addBar(e.q);
  }
}
async function loadWeak(){
  const title = titleNow; let sessions = [];
  if (sightOn()) { weak = []; $("weakRow").hidden = true; return markWeak(); } // мелодия каждый раз новая
  try { sessions = await dbDo("sessions", "readonly", s => s.getAll()); } catch {}
  if (title !== titleNow) return;
  const sum = {};
  // только три последних занятия: выученный такт перестаёт считаться трудным
  sessions.filter(s => s.title === title).slice(-3).forEach(s =>
    Object.entries(s.bars || {}).forEach(([i, c]) => sum[i] = (sum[i] || 0) + c));
  weak = Object.entries(sum).map(([i, c]) => [+i, c]).filter(([i]) => i < measureQ.length).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $("weakRow").hidden = !weak.length;
  $("weakList").textContent = "Трудные такты: " + weak.map(([i]) => i + 1).sort((a, b) => a - b).join(", ");
  markWeak();
}
function markWeak(){
  const paper = $("paper");
  paper.querySelectorAll(".weakbox").forEach(e => e.remove());
  const all = [...paper.querySelectorAll("g.measure")];
  for (const [i] of weak) {
    const el = measureIds[i] ? paper.querySelector("#" + CSS.escape(measureIds[i])) : all[i];
    if (!el) continue;
    // рамка по нотным станам: лиги и подписи не растягивают подсветку
    const boxes = [...el.querySelectorAll("g.staff > path")].map(p => p.getBBox());
    if (!boxes.length) continue;
    const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({x, y, width:Math.max(...boxes.map(b => b.x + b.width)) - x, height:Math.max(...boxes.map(b => b.y + b.height)) - y, class:"weakbox"})) r.setAttribute(k, v);
    el.prepend(r);
  }
}
// трудные такты: начинаем помедленнее, а с каждым чистым проходом темп растёт (включается «Ускорять после чистого прохода»)
function practiceBars(from, to){
  $("barFrom").value = from + 1; $("barTo").value = to + 1;
  if (+$("speed").value > .7) { $("speed").value = .7; $("speed").oninput({target:$("speed")}); }
  $("faster").checked = true; store("set-faster", "true");
  $("practice").onclick();
}
// ближайшие трудные такты берём вместе, не больше четырёх подряд
function hardRange(bars){
  const hard = new Set(bars.map(b => b[0])), i = bars[0][0]; let from = i, to = i;
  while (to - from < 3 && hard.has(from - 1)) from--; while (to - from < 3 && hard.has(to + 1)) to++;
  return [from, to];
}
$("weakPractice").onclick = () => { if (weak.length) practiceBars(...hardRange(weak)); };
