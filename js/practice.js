"use strict";
/* ---------- тренировка по тактам и запоминание настроек ---------- */
// время, на котором звучит доля q (обратное к beatAt)
function timeAt(q){
  if (!notes.length) return 0;
  let a = notes[0], b = null;
  for (const n of notes) { if (n.q <= q + .001) { if (n.q > a.q) a = n; } else { b = n; break; } }
  if (Math.abs(a.q - q) < .001) return a.start;
  const rate = b && b.q > a.q ? (b.start - a.start) / (b.q - a.q) : .5;
  return a.start + (q - a.q) * rate;
}
let passWrong = 0;
const inLoop = () => notes.filter(e => mine(e) && e.start >= loopA && e.start < loopB);
function nextPass(){
  const part = inLoop(), good = part.filter(e => tally.good.has(e)).length;
  const clean = part.length > 0 && good === part.length && tally.wrong === passWrong;
  tally.done += good; tally.seen += part.length; tally.good.clear(); passWrong = tally.wrong;
  if (clean && $("faster").checked && +$("speed").value < 1) {
    $("speed").value = Math.min(1, +$("speed").value + .05); $("speed").oninput({target:$("speed")});
    status("Чисто! Темп " + $("speedText").textContent);
  }
}
$("practice").onclick = () => {
  if (!notes.length || !measureQ.length) return status("Сначала выберите пьесу.");
  const count = measureQ.length, from = Math.round(+$("barFrom").value), to = Math.round(+$("barTo").value);
  if (!(from >= 1 && to >= from && to <= count)) return status(`Укажите такты от 1 до ${count}.`);
  stop();
  loopA = Math.max(0, timeAt(measureQ[from - 1]) - .01);
  loopB = to < count ? timeAt(measureQ[to]) - .02 : duration + .1;
  seek(loopA); passWrong = 0; $("settings").hidden = true;
  $("play").onclick();
  if (playing) status(`Повторяю такты ${from}–${to}. «Стоп» отменяет повтор.`);
};

const SETTINGS = ["timbre","volume","reverb","speed","monitor","names","dyn","pedalShow","bigUi","lefty","fx","zoom","metro","fingers","faster","showCard"];
for (const id of SETTINGS) {
  const el = $(id), saved = store("set-" + id), box = el.type === "checkbox";
  if (saved !== null && saved !== undefined) box ? el.checked = saved === "true" : el.value = saved;
  el.addEventListener("change", () => store("set-" + id, box ? el.checked : el.value));
}
const applyCard = () => document.body.classList.toggle("no-card", !$("showCard").checked);
$("showCard").addEventListener("change", applyCard); applyCard();
if (!$("timbre").value) $("timbre").value = "grand";
$("speedText").textContent = Math.round($("speed").value * 100) + "%";
