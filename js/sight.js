"use strict";
/* ---------- чтение с листа: каждый раз новая короткая мелодия ---------- */
const SIGHT = [
  {name:"Правая рука, пять нот", keys:[0], low:0, high:4, leap:1, hand:"right"},
  {name:"Левая рука, пять нот", keys:[0], low:0, high:4, leap:1, hand:"left"},
  {name:"Мелодия и басы", keys:[0], low:0, high:4, leap:2, hand:"both", bass:1},
  {name:"Октава, восьмые, один знак", keys:[0,1,-1], low:0, high:7, leap:3, hand:"right", eighths:true},
  {name:"Обе руки, до двух знаков", keys:[0,1,-1,2,-2], low:0, high:9, leap:3, hand:"both", bass:2, eighths:true}];
const SIGHT_TITLE = "Чтение с листа";
const sightOn = () => titleNow.startsWith(SIGHT_TITLE);
const TONIC = {"0":60, "1":67, "-1":65, "2":62, "-2":58};
const MAJOR_STEPS = [0,2,4,5,7,9,11];
const degreeMidi = (tonic, d) => tonic + MAJOR_STEPS[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
function sightMelody(level){
  const L = SIGHT[level], pick = list => list[Math.floor(Math.random() * list.length)];
  const sf = pick(L.keys), tonic = TONIC[sf], list = [];
  const patterns = [[1,1,1,1], [2,1,1], [1,1,2], [2,2], ...(L.eighths ? [[.5,.5,1,2], [1,.5,.5,1,1], [1,1,.5,.5,1]] : [])];
  const add = (midi, q, len, right) => list.push({n:midi, q, qe:q + len, start:q * .75, end:(q + len) * .75, v:80, track:right ? 0 : 1, right});
  const bars = 4, melodyLeft = L.hand === "left";
  let d = pick([0, 2, 4]);
  for (let bar = 0; bar < bars; bar++) {
    let q = bar * 4;
    for (const len of bar === bars - 1 ? [4] : pick(patterns)) {
      if (bar === bars - 1) d = 0; // заканчиваем на тонике
      add(degreeMidi(tonic, d) - (melodyLeft ? 12 : 0), q, len, !melodyLeft);
      const moves = []; for (let m = -L.leap; m <= L.leap; m++) if (m && d + m >= L.low && d + m <= L.high) moves.push(m, ...(Math.abs(m) === 1 ? [m, m] : []));
      d += pick(moves); q += len;
    }
    if (L.bass) {
      const chord = bar === 0 || bar === bars - 1 ? 0 : pick([0, 3, 4]); // I, IV или V ступень
      // левая рука всегда ниже мелодии
      const under = d => { let n = degreeMidi(tonic, d) - (tonic >= 65 ? 24 : 12); while (n >= tonic) n -= 12; return n; };
      const root = under(chord);
      if (L.bass === 1 || bar === bars - 1) add(root, bar * 4, 4, false);
      else { add(root, bar * 4, 2, false); add(under(chord + 4), bar * 4 + 2, 2, false); }
    }
  }
  return {sf, list:list.sort((a, b) => a.q - b.q)};
}
let sightLevel = +(store("sight-level") || 0), sightTurnedWait = false;
async function startSight(level = sightLevel){
  sightLevel = level; store("sight-level", level); audio(); stop(); closePanels();
  const {sf, list} = sightMelody(level);
  if (!await openScore(buildMei(list, {num:4, den:4, sf}), `${SIGHT_TITLE}, уровень ${level + 1}`, false)) return;
  if ($("score").hidden) $("view2").onclick();
  if (!waitMode) { $("wait").onclick(); sightTurnedWait = true; }
  document.querySelector('[data-hand="both"]').click();
  document.body.classList.add("sight"); $("sightBar").hidden = false;
  $("sightText").textContent = `${SIGHT[level].name}. Просмотрите ноты и играйте: приложение ждёт каждую.`;
  $("play").onclick();
}
function sightDone(good, total, wrong){
  const clean = total > 0 && good === total && wrong <= 2;
  $("sightText").textContent = `Верно ${good} из ${total}, лишних нажатий: ${wrong}. ${clean ? "Отлично!" : "Ничего, следующая получится лучше."}`;
  if (clean) courseDone("sight:" + sightLevel);
}
// вызывается каждый кадр: убирает режим, когда открыта другая пьеса
function sightCheck(){
  if (!document.body.classList.contains("sight") || sightOn()) return;
  document.body.classList.remove("sight"); $("sightBar").hidden = true;
  if (sightTurnedWait && waitMode) $("wait").onclick();
  sightTurnedWait = false;
}
SIGHT.forEach((l, i) => {
  const b = make("button", `${i + 1}. ${l.name}`, "piece"); b.onclick = () => startSight(i); $("sightLevels").append(b);
});
$("sightOpen").onclick = () => { stop(); closePanels(); $("sight").hidden = false; };
$("sightClose").onclick = () => $("sight").hidden = true;
$("sightBackHub").onclick = $("drillsOpen").onclick;
$("sightNext").onclick = () => startSight();
$("sightExit").onclick = () => { stop(); titleNow = ""; $("song").textContent = ""; notes = []; mei = ""; duration = 0; drawn = false; if (!$("score").hidden) $("view2").onclick(); $("start").hidden = false; };
