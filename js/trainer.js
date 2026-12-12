"use strict";
/* ---------- тренажер чтения нот ---------- */
// ступени считаем по белым клавишам: до первой октавы = 28
const step = (letter, oct) => oct * 7 + "cdefgab".indexOf(letter);
const SPANS = {treble:{staff:[step("e",4), step("f",5)], ledger:[step("a",3), step("c",6)]},
               bass:{staff:[step("g",2), step("a",3)], ledger:[step("c",2), step("e",4)]}};
const trWeak = (() => { try { return JSON.parse(store("trainer")) || {}; } catch { return {}; } })();
let task = null, trKit = null, trTotal = 0, trRight = 0, streak = 0, trTimer = null;
function pickTask(){
  const clef = $("trClef").value === "both" ? (Math.random() < .5 ? "treble" : "bass") : $("trClef").value;
  const [lo, hi] = SPANS[clef][$("trRange").value], pool = [];
  for (let s = lo; s <= hi; s++) {
    const letter = "cdefgab"[s % 7], oct = Math.floor(s / 7), natural = (oct + 1) * 12 + [0,2,4,5,7,9,11][s % 7];
    let alters = [0];
    if ($("trAccid").checked) { if (!"eb".includes(letter)) alters.push(1); if (!"cf".includes(letter)) alters.push(-1); }
    for (const a of alters) {
      const key = clef + letter + oct + a;
      // ноты, на которых вы ошибались, выпадают чаще
      for (let i = 0; i <= Math.min(4, trWeak[key] || 0) * 2; i++) pool.push({clef, letter, oct, alter:a, midi:natural + a, key});
    }
  }
  const other = pool.filter(t => t.key !== task?.key);
  return other[Math.floor(Math.random() * other.length)];
}
async function nextTask(){
  clearTimeout(trTimer);
  try { await engine; } catch (e) { $("trAnswer").textContent = e.message; return; }
  task = pickTask(); task.failed = false; task.done = false;
  const accid = task.alter ? `accid="${task.alter > 0 ? "s" : "f"}"` : "";
  trKit ||= new verovio.toolkit();
  trKit.setOptions({pageWidth:500, pageHeight:2000, scale:60, adjustPageHeight:true, adjustPageWidth:true, svgViewBox:true, header:"none", footer:"none", breaks:"none"});
  trKit.loadData(snippet(N(task.letter + task.oct, 1, accid), {clef:task.clef === "bass" ? CLEF("F", 4) : CLEF("G", 2)}));
  $("trNote").innerHTML = trKit.renderToSVG(1);
  $("trAnswer").textContent = "Нажмите эту ноту"; $("trAnswer").className = "";
  trainerButtons();
}
// где нота стоит на стане
function staffPlace(t){
  const d = step(t.letter, t.oct) - (t.clef === "bass" ? step("g", 2) : step("e", 4));
  const order = ["первой","второй","третьей","четвертой","пятой"];
  if (d >= 0 && d <= 8) return d % 2 ? `в промежутке между ${order[(d - 1) / 2]} и ${order[(d + 1) / 2]} линейками` : `на ${order[d / 2]} линейке`;
  if (d === -1) return "под нижней линейкой";
  if (d === 9) return "над верхней линейкой";
  return d < 0 ? "на добавочных линейках снизу" : "на добавочных линейках сверху";
}
function trainerButtons(){
  const box = $("trButtons"), pcs = $("trAccid").checked ? [...Array(12).keys()] : [0,2,4,5,7,9,11];
  box.textContent = "";
  for (const pc of pcs) { const b = make("button", NAMES[pc]); b.onclick = () => trainerAnswer(60 + pc, true); box.append(b); }
}
// кнопки проверяют только название, клавиши на пианино и экране ещё и октаву
function trainerAnswer(n, nameOnly){
  if (!task || task.done) return;
  const right = nameOnly ? n % 12 === task.midi % 12 : n === task.midi;
  if (right) {
    task.done = true; trTotal++;
    if (!task.failed) { trRight++; streak++; if (trRight >= 10) courseDone("notes:" + task.clef); if (trWeak[task.key]) trWeak[task.key]--; }
    $("trAnswer").textContent = `Верно: ${NAMES[task.midi % 12]}${octave(task.midi)}, пишется ${staffPlace(task)}`; $("trAnswer").className = "good";
    trTimer = setTimeout(nextTask, 1800);
  } else {
    if (!task.failed) { task.failed = true; streak = 0; trWeak[task.key] = (trWeak[task.key] || 0) + 1; }
    $("trAnswer").textContent = !nameOnly && n % 12 === task.midi % 12 ? "Нота та, но октава другая" :
      `Это ${NAMES[n % 12]}${nameOnly ? "" : octave(n)}. Попробуйте ещё`;
    $("trAnswer").className = "miss";
  }
  store("trainer", JSON.stringify(trWeak));
  $("trScore").textContent = `С первой попытки: ${trRight} из ${trTotal}. Подряд: ${streak}.`;
}
function openTrainer(){
  stop(); closePanels();
  if (!$("score").hidden) $("view2").onclick();
  $("trainer").hidden = false; trTotal = trRight = streak = 0; $("trScore").textContent = "";
  phoneLo = $("trClef").value === "bass" ? 43 : 64;
  nextTask();
}
$("trainerStart").onclick = () => { audio(); openTrainer(); };
$("trainerClose").onclick = () => { clearTimeout(trTimer); task = null; $("trainer").hidden = true; };
for (const id of ["trClef","trRange","trAccid"]) $(id).onchange = () => { phoneLo = $("trClef").value === "bass" ? 43 : 64; nextTask(); };
