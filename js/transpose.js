"use strict";
/* ---------- транспонирование: пьеса выше или ниже на полутоны ---------- */
let baseMei = "", shiftNow = 0, keepShift = false;
const SHIFT_NAMES = {0:"как в нотах", 12:"октава вверх", "-12":"октава вниз"};
function shiftLabel(k){
  if (SHIFT_NAMES[k]) return SHIFT_NAMES[k];
  const n = Math.abs(k), pl = n === 1 ? "полутон" : n < 5 ? "полутона" : "полутонов", sign = k > 0 ? "+" : "−";
  const tones = n / 2, tw = tones === 1 ? "тон" : tones < 5 ? "тона" : "тонов";
  return `${sign}${n} ${pl}` + (n % 2 === 0 ? ` (${tones} ${tw})` : "");
}
function syncShift(){
  $("trText").textContent = shiftLabel(shiftNow);
  $("trDown").disabled = shiftNow <= -12; $("trUp").disabled = shiftNow >= 12; $("trReset").hidden = shiftNow === 0;
}
// вызывается из load(): новая пьеса начинается без сдвига
function resetShift(fromScore){ if (keepShift) return; baseMei = fromScore ? mei : ""; shiftNow = 0; syncShift(); }
async function transposeTo(target){
  target = Math.max(-12, Math.min(12, target)); if (target === shiftNow || !notes.length) return;
  const delta = target - shiftNow, keep = pos, wasPlaying = typeof playing !== "undefined" && playing;
  stop();
  if (baseMei) {
    // ноты из партитуры: движок сам меняет и ноты, и тональность
    const before = notes.length;
    try {
      await engine; tk.setOptions({transpose:target ? String(target) : ""}); tk.loadData(baseMei);
      const moved = tk.getMEI(); tk.setOptions({transpose:""}); tk.loadData(moved);
      const old = mei; mei = tk.getMEI(); readMeta(); const list = readScore();
      if (list.length < before) { mei = old; tk.loadData(old); readMeta(); status("Часть нот вышла бы за пределы клавиатуры, попробуйте меньший сдвиг."); return; }
      keepShift = true; load(list, titleNow, false); keepShift = false;
    } catch (e) { keepShift = false; return status("Не удалось транспонировать: " + e.message); }
  } else {
    // MIDI и записи: сдвигаем высоты, знаки при ключе пересчитываются
    if (notes.some(e => e.n + delta < 21 || e.n + delta > 108)) return status("Часть нот вышла бы за пределы клавиатуры, попробуйте меньший сдвиг.");
    notes.forEach(e => e.n += delta); recorded = [];
    let s = ((meta.sf + 7 * delta) % 12 + 12) % 12; if (s > 6) s -= 12; meta.sf = s;
    mei = ""; drawn = false; if (!$("score").hidden) renderScore();
  }
  shiftNow = target; syncShift(); drawn = false; if (!$("score").hidden) renderScore();
  seek(Math.min(keep, duration)); status(`Тональность: ${shiftLabel(shiftNow)}`);
}
$("trDown").onclick = () => transposeTo(shiftNow - 1);
$("trUp").onclick = () => transposeTo(shiftNow + 1);
$("trReset").onclick = () => transposeTo(0);
syncShift();
