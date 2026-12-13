"use strict";
/* ---------- ритм, сила нажатия, график занятий ---------- */
const average = a => a.reduce((s, x) => s + x, 0) / a.length;
function addHit(note, velocity){
  if (waitMode) return; // в режиме ожидания ноты ждут вас, ритм оценивать не по чему
  const speed = +$("speed").value, exact = pos + (performance.now() - last) / 1000 * speed; // между кадрами время тоже идёт
  tally.hits.push({late:(exact - note.start) / speed * 1000, v:velocity, written:note.v, q:note.q});
}
// bias: в среднем раньше (-) или позже (+); spread: насколько неровно, не зависит от задержки связи
function judge(hits){
  if (hits.length < 8) return {};
  const bias = average(hits.map(h => h.late)), spread = Math.sqrt(average(hits.map(h => (h.late - bias) ** 2)));
  const result = {rhythm:{bias:Math.round(bias), spread:Math.round(spread)}};
  // оттенки оцениваем, только если в нотах есть и тихие, и громкие места, а сила нажатия вообще меняется
  const levels = hits.map(h => h.written), middle = (Math.max(...levels) + Math.min(...levels)) / 2;
  const loud = hits.filter(h => h.written > middle), soft = hits.filter(h => h.written <= middle);
  if (Math.max(...levels) - Math.min(...levels) >= 20 && loud.length >= 4 && soft.length >= 4 && new Set(hits.map(h => h.v)).size > 2)
    result.touch = Math.round(average(loud.map(h => h.v)) - average(soft.map(h => h.v)));
  return result;
}
function verdict({rhythm, touch}){
  const parts = [];
  if (rhythm) {
    parts.push(rhythm.spread < 45 ? "Ритм ровный" : rhythm.spread < 80 ? "Ритм почти ровный" : "Ритм неровный");
    if (Math.abs(rhythm.bias) >= 50) parts.push(rhythm.bias < 0 ? "вы спешите" : "вы запаздываете");
  }
  if (touch !== undefined) parts.push(touch >= 10 ? "громкие места звучат громче тихих" : touch > -5 ? "оттенки почти не слышны" : "тихие места сыграны громче громких");
  return parts.join(", ");
}

const dayKey = t => new Date(t).toLocaleDateString("sv-SE"); // ГГГГ-ММ-ДД по местному времени
function progressBlock(sessions){
  const box = make("div"), goal = +(store("goal") || 10), days = new Map();
  for (const s of sessions) {
    const d = days.get(dayKey(s.date)) || {seconds:0, good:0, total:0};
    d.seconds += s.seconds; d.good += s.good; d.total += s.total; days.set(dayKey(s.date), d);
  }
  const ago = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const done = n => (days.get(dayKey(ago(n)))?.seconds || 0) >= goal * 60;
  let streak = 0;
  for (let n = done(0) ? 0 : 1; done(n); n++) streak++; // сегодняшний день ещё можно успеть
  const today = Math.floor((days.get(dayKey(ago(0)))?.seconds || 0) / 60);
  const row = make("label", "Цель на день", "row"), pick = make("select");
  for (const m of [5, 10, 15, 30, 60]) pick.add(new Option(m + " мин", m));
  pick.value = goal; pick.onchange = () => { store("goal", pick.value); box.replaceWith(progressBlock(sessions)); };
  row.append(pick);
  box.append(row, make("p", `Сегодня: ${today} из ${goal} мин. Дней подряд с выполненной целью: ${streak}.`));
  const chart = make("div", undefined, "chart"), shown = [...Array(14).keys()].reverse().map(n => ({date:ago(n), ...(days.get(dayKey(ago(n))) || {seconds:0, good:0, total:0})}));
  const top = Math.max(goal, ...shown.map(d => d.seconds / 60));
  for (const d of shown) {
    const col = make("div"), bar = make("i"), minutes = d.seconds / 60, percent = d.total ? Math.round(100 * d.good / d.total) : null;
    bar.style.height = (d.seconds ? Math.max(3, 100 * minutes / top) : 0) + "%"; if (minutes >= goal) bar.className = "reached";
    col.title = `${d.date.toLocaleDateString("ru-RU", {day:"numeric", month:"long"})}: ${Math.round(minutes)} мин` + (percent === null ? "" : `, верно ${percent}%`);
    const plot = make("div"); plot.append(bar);
    col.append(make("small", percent === null ? "" : percent + "%"), plot, make("span", d.date.getDate()));
    chart.append(col);
  }
  box.append(make("h3", "Две недели"), chart, make("small", "Высота столбика: минуты за день. Зеленый: цель выполнена. Сверху: доля верных нот."));
  return box;
}

// динамика: у пианино с датчиком силы нажатия сравниваем громкость ваших ударов с задуманной в нотах
function dynamicsLine(hits){
  const h = hits.filter(x => x.v && x.written);
  if (h.length < 8 || new Set(h.map(x => x.v)).size < 3) return ""; // экран или клавиатура без датчика силы
  const a = h.map(x => x.written), b = h.map(x => x.v), mean = l => l.reduce((s, x) => s + x, 0) / l.length, sd = l => Math.sqrt(mean(l.map(x => (x - mean(l)) ** 2)));
  const sa = sd(a), sb = sd(b);
  if (sa < 8) return sb < 14 ? "Громкость ровная, как и задумано." : "Нажатия разной силы, а в нотах громкость ровная: попробуйте играть ровнее.";
  const ma = mean(a), mb = mean(b), r = a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) / (h.length * sa * sb || 1);
  return r >= .5 ? "Динамика совпала с нотами: громкие и тихие места слышны." : r >= .2 ? "Динамика совпала частично: тихие места играйте мягче, громкие сильнее." : "Громкость почти не повторяет задуманную: следите за значками «тихо» и «громко».";
}

// ритм по тактам: отклонение от среднего по пьесе (задержка связи вычитается), + позже, − раньше
function rhythmByBar(hits){
  if (hits.length < 8 || !measureQ.length) return null;
  const sorted = hits.map(h => h.late).sort((a, b) => a - b), bias = sorted[sorted.length >> 1], per = new Map();
  for (const h of hits) { if (h.q === undefined) continue; const i = barOf(h.q); (per.get(i) || per.set(i, []).get(i)).push(h.late - bias); }
  const bars = [...per].filter(([, l]) => l.length >= 2).map(([i, l]) => ({bar:i, dev:Math.round(l.reduce((s, x) => s + x, 0) / l.length), n:l.length})).sort((a, b) => a.bar - b.bar);
  return bars.length >= 3 ? bars : null;
}
function rhythmHtml(hits){
  const bars = rhythmByBar(hits); if (!bars) return "";
  const W = 300, H = 56, max = Math.max(120, ...bars.map(b => Math.abs(b.dev))), step = W / (measureQ.length || bars.length), bw = Math.max(3, Math.min(14, step - 2));
  const rects = bars.map(b => { const h = Math.abs(b.dev) / max * (H / 2 - 4), bad = Math.abs(b.dev) > 60; return `<rect x="${(b.bar * step + (step - bw) / 2).toFixed(1)}" y="${b.dev > 0 ? H / 2 : H / 2 - h}" width="${bw}" height="${Math.max(1, h).toFixed(1)}" rx="2" fill="${bad ? "#ff9f0a" : "#7ee787"}"/>`; }).join("");
  const worst = bars.filter(b => Math.abs(b.dev) > 60).sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev)).slice(0, 3);
  const text = worst.length ? worst.map(b => `такт ${b.bar + 1}: ${b.dev > 0 ? "позже" : "раньше"} на ${Math.abs(b.dev)} мс`).join("; ") : "Ритм ровный по всей пьесе.";
  return `<p class="small">Ритм по тактам (вверх — позже, вниз — раньше): ${text}.</p><svg class="rhythm" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ритм по тактам"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#ffffff30"/>${rects}</svg>`;
}
