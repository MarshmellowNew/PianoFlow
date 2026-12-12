"use strict";
/* ---------- воспроизведение ---------- */
const mine = e => $("hand").value === "both" || ($("hand").value === "right") === e.right;
function seek(t){
  takeFinish();
  // при перемотке назад эти ноты можно сыграть и засчитать ещё раз
  for (const e of tally.good) if (e.start >= t - .001) { tally.good.delete(e); tally.done++; tally.seen++; }
  silence(); fresh.clear(); pos = t; notes.forEach(e => { e.live = false; e.started = e.start < t; e.hit = e.start < t; e.judged = e.start < t; }); }
function stop(){ finishSession(); playing = false; seek(0); setButton("play", "play", "Играть"); }
$("play").onclick = () => {
  if (!notes.length) $("demo").onclick();
  audio(); if (!bank && !output()) return status("Звук ещё загружается, нажмите через пару секунд.");
  playing = !playing; if (!playing) silence(); fresh.clear();
  setButton("play", playing ? "pause" : "play", playing ? "Пауза" : "Играть");
};
$("stop").onclick = stop;
$("wait").onclick = () => { waitMode = !waitMode; $("wait").classList.toggle("on", waitMode); silence(); seek(pos); };
$("hand").onchange = () => seek(pos);
$("seek").oninput = e => seek(+e.target.value);
$("speed").oninput = e => $("speedText").textContent = Math.round(e.target.value * 100) + "%";
$("loopA").onclick = () => { loopA = pos; loopB = null; status("Начало повтора отмечено. Теперь отметьте конец."); };
$("loopB").onclick = () => {
  if (loopA !== null && pos > loopA + .2) { loopB = pos; status("Фрагмент повторяется. «Стоп» отменяет повтор."); }
  else status("Сначала отметьте начало, потом конец позже него.");
};
$("stop").addEventListener("click", () => { loopA = loopB = null; });

function advance(dt){
  let next = pos + dt * +$("speed").value;
  // при чтении с листа темп задаёте вы: курсор сразу встаёт на следующую ноту
  if (waitMode && sightOn()) { const note = notes.find(e => mine(e) && !e.hit); if (note) next = Math.max(next, note.start); }
  if (waitMode) {
    const pending = notes.filter(e => mine(e) && !e.hit && e.start <= next);
    if (pending.length) {
      const first = pending[0].start;
      const chord = notes.filter(e => mine(e) && !e.hit && e.start - first < .05);
      if (chord.every(e => fresh.has(e.n))) chord.forEach(e => { e.hit = true; fresh.delete(e.n); });
      else next = Math.max(pos, first);
    } else if (!notes.some(e => mine(e) && !e.hit && e.start - next < .15)) fresh.clear();
  }
  pos = next;
  judgeMissed();
  for (const e of notes) {
    // в режиме ожидания приложение играет только ту руку, которую вы не тренируете
    if (!e.started && e.start <= pos) {
      const waitingForMe = waitMode && mine(e) && !e.hit;
      if (waitingForMe) continue;
      e.started = true;
      if (!(waitMode && mine(e))) { appOn(e.n, e.v); e.live = true; }
    }
    if (e.live && e.pe <= pos) { e.live = false; if (!notes.some(o => o !== e && o.live && o.n === e.n)) appOff(e.n); }
  }
  if (loopB !== null && pos >= loopB) { nextPass(); seek(loopA); }
  else if (pos > duration + .5) {
    const good = tally.done + tally.good.size, total = Math.max(good, tally.seen + notes.filter(mine).length), wrong = tally.wrong;
    const hits = tally.hits, bars = tally.bars; stop(); if (good || wrong) status(`Верно ${good} из ${total}, лишних нажатий: ${wrong}` + (lastVerdict ? `. ${lastVerdict}` : ""));
    if (sightOn()) sightDone(good, total, wrong); else if (good + wrong > 0) gameDone(good, total, wrong, hits, bars);
  }
}

/* ---------- сохранение (запись — в rec.js) ---------- */
$("save").onclick = () => {
  const list = recorded.length ? recorded : notes;
  if (!list.length) return status("Пока нечего сохранять.");
  const pedals = recorded.length ? [] : pedalSpans.flatMap(s => [{t:s.start - 1, down:true}, {t:s.end - 1, down:false}]); // время нот в файле начинается с 1 секунды
  const base = (titleNow || "piano-flow").replace(/\.(mid|midi|mxl|xml|musicxml|mei)$/i, "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60) || "piano-flow";
  download(new Blob([buildMidi(recorded.length ? list : list.map(e => ({...e, start:e.start - 1, end:e.end - 1})), pedals)], {type:"audio/midi"}), base + ".mid");
};
function download(blob, name){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
