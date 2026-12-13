"use strict";
/* ---------- упражнения для пальцев: рисунок повторяется на соседних клавишах ---------- */
// числа — номера пальцев правой руки (1 — большой), длительность в восьмых
const FINGER_PATTERNS = [
  {name:"Пять пальцев вверх и вниз", seq:"1 2 3 4 5 4 3 2", why:"Основа всего: пальцы ставятся по одному на соседние клавиши, каждый звук ровный и одинаково громкий. Не поднимайте пальцы высоко и не давите: играет вес руки."},
  {name:"Волны", seq:"1 3 2 4 3 5 4 2", why:"Каждая пара нот идёт «шаг вперёд, шаг назад». Тренирует слабые четвёртый и пятый пальцы и учит не зажимать руку."},
  {name:"Повторы пальцами", seq:"1 1 2 2 3 3 4 4", why:"Каждая нота звучит дважды, значит палец должен быстро вернуться. Следите, чтобы второй звук был таким же громким, как первый."},
  {name:"Через клавишу", seq:"1 3 5 3 1 3 5 3", why:"Прыжки через одну клавишу: рука держит форму, пальцы сами находят места. Основа арпеджио и аккордов."},
  {name:"Мизинец-опора", seq:"1 5 2 5 3 5 4 5", why:"Пятый палец остаётся на месте и звучит каждую вторую ноту, а между ними идут остальные. Укрепляет мизинец и тренирует независимость."},
  {name:"Трель", seq:"1 2 1 2 1 2 1 2", why:"Быстрое чередование двух пальцев. Начинайте медленно и ускоряйтесь, пока рука остаётся лёгкой. Потом повторите с парами 2–3, 3–4, 4–5."}];
const FINGER_START = [["До", 0], ["Ре", 1], ["Ми", 2], ["Фа", 3], ["Соль", 4]];
function fingersMei(pattern, hands, tempo){
  const fingers = pattern.seq.split(" ").map(Number), names = "cdefgab", bars = FINGER_START.length + 1;
  let id = 0; const marks = [];
  const staffXml = (left, bar) => {
    const on = hands === "both" || hands === (left ? "left" : "right");
    if (!on) return "<mRest/>";
    const base = left ? 3 : 4, last = bar === FINGER_START.length;
    const note = (finger, w, long) => {
      const w2 = w, name = "x" + id++, pitch = left ? finger : finger;
      marks.push({bar, xml:`<fing startid="#${name}" staff="${left ? 2 : 1}" place="${left ? "below" : "above"}">${left ? 6 - finger : finger}</fing>`});
      return `<note xml:id="${name}" dur="${long ? 1 : 8}" pname="${names[((w2 % 7) + 7) % 7]}" oct="${base + Math.floor(w2 / 7)}"/>`;
    };
    if (last) return note(1, 0, true);
    const start = FINGER_START[bar][1];
    // обе руки идут в одну сторону: у левой самый низкий звук играет мизинец, поэтому цифры зеркальные
    return `<beam>${fingers.slice(0, 4).map(f => note(f, start + f - 1)).join("")}</beam><beam>${fingers.slice(4).map(f => note(f, start + f - 1)).join("")}</beam>`;
  };
  const measures = [];
  for (let bar = 0; bar < bars; bar++) {
    const fixed = (xml, left) => xml;
    measures.push(`<measure n="${bar + 1}"${bar === bars - 1 ? ' right="end"' : ""}><staff n="1"><layer n="1">${staffXml(false, bar)}</layer></staff><staff n="2"><layer n="1">${staffXml(true, bar)}</layer></staff>${"@" + bar + "@"}</measure>`);
  }
  let xml = measures.join("");
  for (let i = 0; i < bars; i++) xml = xml.replace("@" + i + "@", marks.filter(m => m.bar === i).map(m => m.xml).join(""));
  return `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="4" meter.unit="4" keysig="0" midi.bpm="${tempo}"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${xml}</section></score></mdiv></body></music></mei>`;
}
FINGER_PATTERNS.forEach((p, i) => $("fgPattern").add(new Option(p.name, i)));
const fgWhy = () => $("fgWhy").textContent = FINGER_PATTERNS[+$("fgPattern").value].why;
$("fgPattern").onchange = fgWhy; fgWhy();
$("fgGo").onclick = async () => {
  audio(); const p = FINGER_PATTERNS[+$("fgPattern").value], hands = $("fgHands").value;
  $("fingerPanel").hidden = true;
  if (await openScore(fingersMei(p, hands, +$("fgTempo").value), "Пальцы: " + p.name, false)) {
    if ($("score").hidden) $("view2").onclick();
    status("Цифры у нот — пальцы. Играйте ровно и медленно, потом ускоряйтесь.");
  }
};
$("fingersOpen").onclick = () => { stop(); closePanels(); $("fingerPanel").hidden = false; };
$("fingersClose").onclick = () => $("fingerPanel").hidden = true;
$("fingersBack").onclick = $("drillsOpen").onclick;
