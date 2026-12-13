"use strict";
/* ---------- ваша последняя игра: послушать и сравнить с оригиналом ---------- */
let take = null, lastTake = null, replay = null;
// отдельная нота для прослушивания: в пианино, если оно выбрано для звука, иначе из браузера
function playNote(n, v){
  const out = output();
  if (!out) return voice(n, v);
  out.send([0x90, n, v]); return () => out.send([0x80, n, 0]);
}
function takePress(n, v){
  if (!playing || waitMode || !notes.length) return; // с ожиданием паузы исказили бы запись
  take ||= {title:titleNow, speed:+$("speed").value, list:[], open:new Map()};
  takeRelease(n); take.open.set(n, {n, v, start:pos, track:0});
}
function takeRelease(n){
  const e = take?.open.get(n); if (!e) return;
  e.end = Math.max(e.start + .05, pos); take.list.push(e); take.open.delete(n);
}
// вызывается перед любой перемоткой: отрывок закончен
function takeFinish(){
  if (!take) return;
  [...take.open.keys()].forEach(takeRelease);
  if (take.list.length >= 4) lastTake = {...take, list:take.list.sort((a, b) => a.start - b.start)};
  take = null; showTake();
}
function showTake(){ $("takeRow").hidden = !lastTake || lastTake.title !== titleNow; }
function stopReplay(){
  if (!replay) return;
  replay.timers.forEach(clearTimeout); replay.sounding.forEach(off => off()); replay = null;
  document.querySelectorAll("[data-take]").forEach(b => b.classList.remove("on"));
}
// список [нота, сила, начало, конец] во времени пьесы
function playList(list, speed){
  const first = Math.min(...list.map(e => e[2])), current = replay = {timers:[], sounding:new Set()};
  const later = (t, f) => current.timers.push(setTimeout(f, (t - first) / speed * 1000 + 50));
  for (const [n, v, start, end] of list) {
    let off = null;
    later(start, () => { off = playNote(n, v); current.sounding.add(off); });
    later(end, () => { if (off) { off(); current.sounding.delete(off); } });
  }
  later(Math.max(...list.map(e => e[3])) + .3, stopReplay);
}
document.querySelectorAll("[data-take]").forEach(b => b.onclick = () => {
  const again = b.classList.contains("on"); stopReplay(); if (again || !lastTake) return;
  audio(); if (playing) $("play").onclick();
  const mode = b.dataset.take, you = lastTake.list.map(e => [e.n, e.v, e.start, e.end]);
  const from = Math.min(...you.map(e => e[2])) - .25, to = Math.max(...you.map(e => e[2])) + .25;
  const original = notes.filter(e => e.start >= from && e.start <= to).map(e => [e.n, mode === "both" ? Math.round(e.v * .55) : e.v, e.start, e.pe]);
  const list = mode === "mine" ? you : mode === "original" ? original : [...you, ...original];
  if (!list.length) return;
  playList(list, lastTake.speed); b.classList.add("on");
});
$("takeSave").onclick = () => {
  if (!lastTake) return;
  const s = lastTake.speed, first = lastTake.list[0].start;
  download(new Blob([buildMidi(lastTake.list.map(e => ({...e, start:(e.start - first) / s, end:(e.end - first) / s})))], {type:"audio/midi"}), "moya-igra.mid");
};
$("gear").addEventListener("click", showTake);
["play","stop","close"].forEach(i => $(i).addEventListener("click", stopReplay));

/* ---------- тренировка слуха ---------- */
const INTERVALS = [[1,"Малая секунда"],[2,"Большая секунда"],[3,"Малая терция"],[4,"Большая терция"],[5,"Кварта"],[6,"Тритон"],[7,"Квинта"],
  [8,"Малая секста"],[9,"Большая секста"],[10,"Малая септима"],[11,"Большая септима"],[12,"Октава"]];
const CHORDS = [[[0,4,7],"Мажор"],[[0,3,7],"Минор"],[[0,3,6],"Уменьшенный"],[[0,4,8],"Увеличенный"]];
const EAR = {
  easy:INTERVALS.filter(([s]) => [2,4,5,7,12].includes(s)).map(([s, name]) => ({name, steps:[0, s]})),
  all:INTERVALS.map(([s, name]) => ({name, steps:[0, s]})),
  chords:CHORDS.map(([steps, name]) => ({name, steps, together:true}))
};
const earWeak = (() => { try { return JSON.parse(store("ear")) || {}; } catch { return {}; } })();
let earTask = null, earTotal = 0, earRight = 0, earTimer = null;
function earPlay(){
  if (!earTask) return;
  stopReplay(); audio();
  const {steps, together, root} = earTask;
  playList(steps.map((s, i) => { const start = together ? 0 : i * .7; return [root + s, 85, start, start + (together ? 1.6 : .65)]; }), 1);
}
function earNext(){
  clearTimeout(earTimer);
  const set = EAR[$("earMode").value], pool = [];
  // что путаете, то выпадает чаще
  for (const item of set) for (let i = 0; i <= Math.min(4, earWeak[item.name] || 0); i++) if (item.name !== earTask?.name) pool.push(item);
  earTask = {...pool[Math.floor(Math.random() * pool.length)], root:55 + Math.floor(Math.random() * 13), failed:false, done:false};
  $("earAnswer").textContent = "Что прозвучало?"; $("earAnswer").className = "";
  const box = $("earButtons"); box.textContent = "";
  for (const item of set) { const b = make("button", item.name); b.onclick = () => earReply(item.name); box.append(b); }
  earPlay();
}
function earReply(name){
  if (!earTask || earTask.done) return;
  if (name === earTask.name) {
    earTask.done = true; earTotal++;
    if (!earTask.failed) { earRight++; if (earRight >= 5) courseDone("ear"); if (earWeak[name]) earWeak[name]--; }
    const {steps, together} = earTask;
    $("earAnswer").textContent = `Верно: ${name.toLowerCase()}. ${together ? "От нижнего звука полутонов: " + steps.slice(1).join(" и ") : "Полутонов между звуками: " + steps[1]}.`; $("earAnswer").className = "good";
    earTimer = setTimeout(earNext, 2600);
  } else {
    if (!earTask.failed) { earTask.failed = true; earWeak[earTask.name] = (earWeak[earTask.name] || 0) + 1; }
    $("earAnswer").textContent = "Нет, послушайте ещё раз"; $("earAnswer").className = "miss";
  }
  store("ear", JSON.stringify(earWeak));
  $("earScore").textContent = `С первой попытки: ${earRight} из ${earTotal}.`;
}
function earClose(){ clearTimeout(earTimer); stopReplay(); earTask = null; $("ear").hidden = true; }
$("earStart").onclick = () => {
  stop(); closePanels();
  $("ear").hidden = false; earTotal = earRight = 0; $("earScore").textContent = ""; audio(); earNext();
};
$("earClose").onclick = earClose;
$("earAgain").onclick = earPlay;
$("earMode").onchange = earNext;
["trainerStart","drillsOpen","lessonsOpen","scalesOpen","historyOpen","lib"].forEach(i => $(i)?.addEventListener("click", earClose));
