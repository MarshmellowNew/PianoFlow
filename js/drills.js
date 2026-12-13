"use strict";
/* ---------- тренажеры с пояснениями: аккорды, интервалы, тональности, ритм ---------- */
const STEP_LETTERS = "cdefgab", SIGNS = {"-1":"♭", "0":"", "1":"♯"};
const toneName = ([letter, alter]) => KEY_NAMES[letter] + SIGNS[alter];
const pcOf = ([letter, alter]) => (PC[STEP_LETTERS.indexOf(letter)] + alter + 12) % 12;
// нота на letters ступеней и semis полутонов выше; null, если понадобился бы двойной знак
function above(root, letters, semis){
  const letter = STEP_LETTERS[(STEP_LETTERS.indexOf(root[0]) + letters) % 7];
  const alter = ((pcOf(root) + semis - PC[STEP_LETTERS.indexOf(letter)]) % 12 + 18) % 12 - 6;
  return Math.abs(alter) <= 1 ? [letter, alter] : null;
}
const WHITE_ROOTS = [..."cdefgab"].map(l => [l, 0]), ALL_ROOTS = [...WHITE_ROOTS, ["d",-1], ["e",-1], ["f",1], ["a",-1], ["b",-1]];
// [название, [ступени, полутоны]..., пояснение]
const CHORD_KINDS = [
  ["мажор", [[0,0],[2,4],[4,7]], "Мажорное трезвучие: 4 полутона, потом еще 3."],
  ["минор", [[0,0],[2,3],[4,7]], "Минорное трезвучие: 3 полутона, потом еще 4."],
  ["уменьшенный", [[0,0],[2,3],[4,6]], "Уменьшенное трезвучие: 3 и 3 полутона."],
  ["увеличенный", [[0,0],[2,4],[4,8]], "Увеличенное трезвучие: 4 и 4 полутона."],
  ["доминантсептаккорд", [[0,0],[2,4],[4,7],[6,10]], "Мажорное трезвучие и еще 3 полутона сверху."]];
// [винительный падеж, ступени, полутоны]
const BUILD = [["малую секунду",1,1],["большую секунду",1,2],["малую терцию",2,3],["большую терцию",2,4],["чистую кварту",3,5],["чистую квинту",4,7],
  ["малую сексту",5,8],["большую сексту",5,9],["малую септиму",6,10],["большую септиму",6,11]];
const MINOR_BY_SIGN = {"-6":["e",-1],"-5":["b",-1],"-4":["f",0],"-3":["c",0],"-2":["g",0],"-1":["d",0],"0":["a",0],"1":["e",0],"2":["b",0],"3":["f",1],"4":["c",1],"5":["g",1]};
const RHYTHMS = {
  1:["4 4 4 4", "2 4 4", "4 4 2", "4 r4 4 4", "2 2", "4 4 r4 4"],
  2:["8 8 4 4 4", "4 8 8 4 4", "8 8 8 8 2", "4 4 8 8 4", "r4 8 8 4 4", "8 8 4 8 8 4"],
  3:["4. 8 4 4", "4 4. 8 4", "4 2 4", "8 4 8 2", "4. 8 4. 8", "8 4 4 4 8"]};
const DRILLS = {
  chords:{title:"Аккорды", ask:"Нажмите все звуки аккорда, в любом порядке и октаве.", levels:["Мажор и минор", "Все трезвучия", "С септаккордом и черными клавишами"]},
  intervals:{title:"Интервалы на клавиатуре", ask:"Нажмите верхний звук интервала.", levels:["Терции, кварта, квинта", "Все интервалы", "От черных клавиш тоже"]},
  keys:{title:"Тональности", ask:"Посмотрите на знаки у ключа.", levels:["До трех знаков", "Все знаки", "Мажор и минор вперемешку"]},
  rhythm:{title:"Ритм", ask:"Послушайте, затем отстучите: кнопкой, пробелом или любой клавишей.", levels:["Четверти и половинные", "С восьмыми", "С точкой и синкопами"]}};
let drill = null, work = null, drillRight = 0, drillTotal = 0;
const random = list => list[Math.floor(Math.random() * list.length)];

function say(text, kind = ""){ $("drillAnswer").textContent = text; $("drillAnswer").className = kind; }
function drillButton(text, action){ const b = make("button", text); b.onclick = action; $("drillButtons").append(b); return b; }
async function show(data){
  const box = $("drillNote"); box.textContent = ""; if (!data) return;
  try { await engine; engrave(box, data); } catch (e) { say(e.message, "miss"); }
}
function drillCount(){ if (drillRight >= 5) courseDone(`drill:${drill}:${$("drillLevel").value}`); }
function solved(explanation){
  work.done = true; drillTotal++; if (!work.failed) drillRight++;
  drillCount();
  $("drillWhy").textContent = explanation;
  $("drillScore").textContent = `С первой попытки: ${drillRight} из ${drillTotal}.`;
  $("drillButtons").textContent = ""; drillButton("Дальше", nextDrill);
}
const chordMei = tones => {
  let oct = 4, last = -1;
  return snippet(`<chord dur="1">${tones.map(([l, a]) => { const at = STEP_LETTERS.indexOf(l); if (at < last) oct++; last = at;
    return `<note pname="${l}" oct="${oct}"${a ? ` accid="${a > 0 ? "s" : "f"}"` : ""}/>`; }).join("")}</chord>`);
};
const MAKE = {
  chords(level){
    const kinds = CHORD_KINDS.slice(0, [2, 4, 5][level]), roots = level === 2 ? ALL_ROOTS : WHITE_ROOTS;
    for (;;) {
      const root = random(roots), [name, shape, why] = random(kinds), tones = shape.map(([l, s]) => above(root, l, s));
      if (tones.includes(null)) continue;
      return {text:`${toneName(root)} ${name}`, tones, want:new Set(tones.map(pcOf)), got:new Set(), why:`${why} Здесь: ${tones.map(toneName).join(", ")}.`};
    }
  },
  intervals(level){
    const list = level === 0 ? BUILD.slice(2, 6) : BUILD, roots = level === 2 ? ALL_ROOTS : WHITE_ROOTS;
    for (;;) {
      const root = random(roots), [name, letters, semis] = random(list), top = above(root, letters, semis);
      if (!top) continue;
      const n = semis, word = n === 1 ? "полутон" : n < 5 ? "полутона" : "полутонов";
      return {text:`Постройте ${name} вверх от ноты «${toneName(root)}»`, tones:[root, top], target:pcOf(top), why:`Это ${n} ${word} вверх: ${toneName(root)} → ${toneName(top)}.`};
    }
  },
  keys(level){
    const minor = level === 2 && Math.random() < .5;
    const all = MAJOR.filter(k => level > 0 || Math.abs(k[2]) <= 3), key = random(all), sf = key[2];
    const nameFor = k => keyName(minor ? MINOR_BY_SIGN[k[2]] : k, minor), answer = nameFor(key);
    const rule = sf > 0 ? "Диезы: мажорная тоника на полутон выше последнего диеза." : sf < -1 ? "Бемоли: мажорную тонику называет предпоследний бемоль." : sf === -1 ? "Один бемоль — это фа мажор или ре минор." : "Без знаков — до мажор или ля минор.";
    const count = sf === 0 ? "Знаков нет." : `Знаков: ${Math.abs(sf)}.`;
    return {text:minor ? "Какая это минорная тональность?" : "Какая это мажорная тональность?", answer,
      options:shuffle([answer, ...shuffle(all.map(nameFor).filter(n => n !== answer)).slice(0, 3)]),
      data:snippet('<space dur="1"/>', {sig:sf ? Math.abs(sf) + (sf > 0 ? "s" : "f") : "0"}),
      why:`${count} ${rule}${minor ? " Минор — на малую терцию ниже параллельного мажора." : ""}`};
  },
  rhythm(level){
    let pattern; do pattern = random(RHYTHMS[level + 1]); while (pattern === work?.pattern);
    let beat = 0; const onsets = [], parts = []; let beam = [];
    for (const token of pattern.split(" ")) {
      const rest = token.startsWith("r"), value = token.replace("r", ""), dot = value.endsWith("."), dur = parseInt(value);
      const xml = rest ? `<rest dur="${dur}"/>` : N("b4", dur, dot ? 'dots="1"' : "");
      if (!rest) onsets.push(beat);
      // две восьмые внутри одной доли соединяются ребром
      if (value === "8" && !rest && (beam.length || beat % 1 === 0)) { beam.push(xml); if (beam.length === 2) { parts.push(`<beam>${beam.join("")}</beam>`); beam = []; } }
      else { parts.push(...beam, xml); beam = []; }
      beat += 4 / dur * (dot ? 1.5 : 1);
    }
    parts.push(...beam);
    const counts = onsets.map(b => `${Math.floor(b) + 1}${b % 1 ? "-и" : ""}`).join(", ");
    return {pattern, onsets, text:"Отстучите ритм", data:snippet(parts.join(""), {meter:'meter.count="4" meter.unit="4"'}), why:`Считайте «1-и 2-и 3-и 4-и». Удары приходятся на: ${counts}.`};
  }
};
function nextDrill(){
  rhythmStop();
  work = {...MAKE[drill](+$("drillLevel").value), failed:false, done:false};
  $("drillTask").textContent = work.text; $("drillWhy").textContent = ""; $("drillButtons").textContent = ""; say("");
  show(drill === "keys" || drill === "rhythm" ? work.data : null);
  if (drill === "keys") for (const name of work.options) drillButton(name, () => {
    if (work.done) return;
    if (name === work.answer) { say("Верно: " + name, "good"); solved(work.why); }
    else { work.failed = true; say("Нет, посчитайте знаки еще раз", "miss"); }
  });
  else if (drill === "rhythm") {
    $("drillWhy").textContent = work.why;
    drillButton("Послушать", () => rhythmRun(false)); drillButton("Играть", () => rhythmRun(true));
    const knock = drillButton("Стук", null); knock.id = "tapButton"; knock.onpointerdown = tap; // удар засчитывается в момент касания
    drillButton("Другой ритм", nextDrill);
  } else drillButton("Показать ответ", () => {
    work.failed = true; say(work.tones.map(toneName).join(" – "), "miss"); show(chordMei(work.tones)); solved(work.why);
  });
}
// нажатие клавиши на пианино или на экране
function drillKey(n){
  if (!work) return;
  if (drill === "rhythm") return tap();
  if (work.done || drill === "keys") return;
  const pc = n % 12;
  if (drill === "intervals") {
    if (pc === work.target) { say("Верно", "good"); show(chordMei(work.tones)); solved(work.why); }
    else { work.failed = true; say(`Это ${NAMES[pc]}. Посчитайте полутоны`, "miss"); }
    return;
  }
  if (!work.want.has(pc)) { work.failed = true; return say(`${NAMES[pc]} в этот аккорд не входит`, "miss"); }
  work.got.add(pc);
  if (work.got.size < work.want.size) return say(`Есть: ${work.tones.filter(t => work.got.has(pcOf(t))).map(toneName).join(", ")}. Еще ${work.want.size - work.got.size}`);
  say("Верно", "good"); show(chordMei(work.tones)); solved(work.why);
}

/* ---------- ритм: щелчки идут по часам звукового движка ---------- */
const BEAT = .75; // 80 ударов в минуту
let run_ = null;
function click(at, freq, level = .2){
  const c = audio(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = freq; g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(.001, at + .06);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + .07);
  return o;
}
function rhythmStop(){ if (!run_) return; clearTimeout(run_.timer); run_.sounds.forEach(o => { try { o.stop(); } catch {} }); run_ = null; }
function rhythmRun(mine){
  rhythmStop();
  const c = audio(), zero = c.currentTime + .15 + 4 * BEAT, sounds = [];
  for (let i = -4; i < 4; i++) sounds.push(click(zero + i * BEAT, i === -4 || i === 0 ? 1500 : 1000, i < 0 ? .25 : .1)); // такт отсчета и тихий метроном
  if (!mine) for (const b of work.onsets) sounds.push(click(zero + b * BEAT, 520, .5));
  run_ = {mine, zero, sounds, taps:[], timer:setTimeout(() => { if (mine) judgeRhythm(); run_ = null; }, (zero - c.currentTime + 4 * BEAT + .35) * 1000)};
  say(mine ? "Четыре щелчка отсчета, потом стучите" : "Слушайте");
}
function tap(){
  const c = audio(); click(c.currentTime, 520, .35);
  if (run_?.mine && c.currentTime > run_.zero - .35) run_.taps.push(c.currentTime - run_.zero);
}
// общий сдвиг (задержка телефона или связи) вычитается: важны расстояния между ударами
function rhythmResult(onsets, taps){
  const want = onsets.map(b => b * BEAT);
  if (taps.length !== want.length) return {ok:false, text:`Ударов должно быть ${want.length}, а получилось ${taps.length}`};
  const diff = taps.map((t, i) => t - want[i]), sorted = [...diff].sort((a, b) => a - b);
  const shift = Math.max(-.25, Math.min(.25, sorted[Math.floor(sorted.length / 2)]));
  const off = diff.map(d => d - shift), worst = off.reduce((best, d, i) => Math.abs(d) > Math.abs(off[best]) ? i : best, 0);
  if (Math.abs(off[worst]) <= .13) return {ok:true, text:"Верно: ритм получился"};
  return {ok:false, text:`Удар ${worst + 1} ${off[worst] < 0 ? "раньше" : "позже"}, чем нужно`};
}
function judgeRhythm(){
  const {ok, text} = rhythmResult(work.onsets, run_.taps);
  if (!work.done) {
    if (ok) { drillTotal++; if (!work.failed) drillRight++; work.done = true; drillCount(); } else work.failed = true;
    $("drillScore").textContent = `С первой попытки: ${drillRight} из ${drillTotal}.`;
  }
  say(text, ok ? "good" : "miss");
}

/* ---------- окна ---------- */
const PANELS = ["settings","start","lessons","history","trainer","scales","ear","drills","drill","editor","scales","metronome","sight","course","accomp","recorder","fingerPanel","jam","remind","guide","verify"];
function closePanels(){ for (const id of PANELS) $(id).hidden = true; }
function drillClose(){ rhythmStop(); work = null; $("drill").hidden = true; }
function openDrill(kind){
  stop(); drillClose(); closePanels(); audio(); drill = kind; drillRight = drillTotal = 0; $("drillScore").textContent = "";
  const d = DRILLS[kind]; $("drillTitle").textContent = d.title; $("drillAsk").textContent = d.ask;
  const level = $("drillLevel"); level.textContent = ""; d.levels.forEach((name, i) => level.add(new Option(name, i)));
  if (!$("score").hidden) $("view2").onclick();
  $("drill").classList.toggle("play", kind === "chords" || kind === "intervals"); $("drill").hidden = false; phoneLo = 60; nextDrill();
}
$("drillsOpen").onclick = $("drillsStart").onclick = () => { stop(); drillClose(); earClose(); $("trainerClose").onclick(); closePanels(); $("drills").hidden = false; };
$("drillsClose").onclick = () => $("drills").hidden = true;
$("drillClose").onclick = drillClose;
$("drillBack").onclick = $("drillsOpen").onclick;
$("drillLevel").onchange = () => { drillRight = drillTotal = 0; $("drillScore").textContent = ""; nextDrill(); };
document.querySelectorAll("[data-drill]").forEach(b => b.onclick = () => openDrill(b.dataset.drill));
["lessonsOpen","scalesOpen","historyOpen","lib"].forEach(i => $(i)?.addEventListener("click", () => { drillClose(); $("drills").hidden = true; $("trainerClose").onclick(); }));
addEventListener("keydown", e => {
  if (e.code === "Space" && drill === "rhythm" && !$("drill").hidden) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tap(); }
}, true);
