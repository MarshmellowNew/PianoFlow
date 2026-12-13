"use strict";
/* ---------- свободная игра: подсветка звуков лада или аккорда на клавишах ---------- */
const JAM_KINDS = [
  {id:"major", name:"Мажор", short:"мажор", steps:[0,2,4,5,7,9,11], chords:["", "m", "m", "", "", "m", "dim"]},
  {id:"minor", name:"Минор (натуральный)", short:"минор", steps:[0,2,3,5,7,8,10], chords:["m", "dim", "", "m", "m", "", ""]},
  {id:"pentMajor", name:"Мажорная пентатоника", short:"пентатоника", steps:[0,2,4,7,9]},
  {id:"pentMinor", name:"Минорная пентатоника", short:"минор. пентатоника", steps:[0,3,5,7,10]},
  {id:"blues", name:"Блюзовая гамма", short:"блюз", steps:[0,3,5,6,7,10]},
  {id:"triad", name:"Мажорное трезвучие", short:"трезвучие", steps:[0,4,7]},
  {id:"triadMinor", name:"Минорное трезвучие", short:"минор. трезвучие", steps:[0,3,7]},
  {id:"dom7", name:"Септаккорд (доминантовый)", short:"септаккорд", steps:[0,4,7,10]},
  {id:"min7", name:"Малый септаккорд", short:"малый септ.", steps:[0,3,7,10]}];
const jam = {on:false, root:0, kind:"major", ...(() => { try { return JSON.parse(store("jam")) || {}; } catch { return {}; } })()};
jam.on = false;
JAM_KINDS.forEach(k => $("jamKind").add(new Option(k.name, k.id)));
NAMES.forEach((n, i) => $("jamRoot").add(new Option(n, i)));
$("jamRoot").value = jam.root; $("jamKind").value = jam.kind;
const jamKind = () => JAM_KINDS.find(k => k.id === jam.kind) || JAM_KINDS[0];
const jamTones = () => new Set(jamKind().steps.map(s => (jam.root + s) % 12));
function jamInfo(){
  const kind = $("jamKind").value, k = JAM_KINDS.find(x => x.id === kind), root = +$("jamRoot").value;
  const tones = k.steps.map(s => NAMES[(root + s) % 12]);
  let text = `Звуки: ${tones.join(", ")}.`;
  if (k.chords) text += ` Аккорды этого лада: ${k.steps.map((s, i) => NAMES[(root + s) % 12] + ({"":"", m:" минор", dim:" уменьшённый"}[k.chords[i]])).join(", ")}. Любые из них звучат вместе с мелодией.`;
  $("jamInfo").textContent = text;
}
function jamChip(){ $("jamChip").hidden = !jam.on || !$("jam").hidden; $("jamChipText").textContent = `${NAMES[jam.root]} ${jamKind().short}`; }
function jamDots(g){
  if (!jam.on) return;
  const tones = jamTones();
  for (const k of keys.values()) {
    const pc = k.n % 12; if (!tones.has(pc)) continue;
    const tonic = pc === jam.root, r = Math.max(3.5, Math.min(tonic ? 8 : 6.5, k.w * (tonic ? .4 : .32)));
    g.fillStyle = tonic ? "#ff9f0a" : "#f2f2f2"; g.strokeStyle = "#000a"; g.lineWidth = 1.4;
    g.beginPath(); g.arc(k.x + k.w / 2, keyTop + k.h * (k.black ? .8 : .86), r, 0, 7); g.fill(); g.stroke();
  }
}
$("jamOpen").onclick = () => { closePanels(); $("jam").hidden = false; jamInfo(); jamChip(); };
$("jamRoot").onchange = $("jamKind").onchange = jamInfo;
$("jamShow").onclick = () => {
  jam.on = true; jam.root = +$("jamRoot").value; jam.kind = $("jamKind").value; store("jam", JSON.stringify({root:jam.root, kind:jam.kind}));
  $("jam").hidden = true; stop(); audio(); jamChip(); status("Точки отмечают звуки выбранного лада. Оранжевая точка: основной звук.");
};
$("jamOff").onclick = $("jamChipStop").onclick = () => { jam.on = false; $("jam").hidden = true; jamChip(); };
$("jamClose").onclick = () => { $("jam").hidden = true; jamChip(); };
$("jamChipOpen").onclick = $("jamOpen").onclick;
jamInfo();
