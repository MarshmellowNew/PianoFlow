"use strict";
/* ---------- гаммы, арпеджио и аккорды с аппликатурой ---------- */
const KEY_NAMES = {c:"До", d:"Ре", e:"Ми", f:"Фа", g:"Соль", a:"Ля", b:"Си"};
// [буква, знак тоники, ключевые знаки]
const MAJOR = [["c",0,0],["g",0,1],["d",0,2],["a",0,3],["e",0,4],["b",0,5],["g",-1,-6],["d",-1,-5],["a",-1,-4],["e",-1,-3],["b",-1,-2],["f",0,-1]];
const MINOR = [["a",0,0],["e",0,1],["b",0,2],["d",0,-1],["g",0,-2],["c",0,-3],["f",0,-4]];
// пальцы на две октавы вверх: [правая, левая]
const WHITE = ["123123412312345","543213214321321"];
const FINGERS = {
  "c0":WHITE, "g0":WHITE, "d0":WHITE, "a0":WHITE, "e0":WHITE,
  "b0":[WHITE[0],"432143213214321"], "f0":["123412312341234",WHITE[1]], "b-1":["212312341231234","321432132143212"],
  "e-1":["312341231234123","321432132143212"], "a-1":["341231234123123","321432132143212"],
  "d-1":["231234123123412","321432132143212"], "g-1":["234123123412312","432132143213214"]};
const keyName = ([letter, alter], minor) => KEY_NAMES[letter] + (alter < 0 ? "-бемоль" : alter > 0 ? "-диез" : "") + (minor ? " минор" : " мажор");

// ступень гаммы (0 = тоника) в виде ноты с правильным написанием
function degree(key, minor, step, baseOct){
  const [letter, alter, sf] = key, STEPS = minor ? [0,2,3,5,7,8,11] : [0,2,4,5,7,9,11];
  const first = "cdefgab".indexOf(letter), at = first + step, l = "cdefgab"[((at % 7) + 7) % 7], oct = baseOct + Math.floor(at / 7);
  const pitch = (baseOct + 1) * 12 + PC[first] + alter + STEPS[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7);
  const a = pitch - ((oct + 1) * 12 + PC["cdefgab".indexOf(l)]), inKey = keyMap(sf)[l] || 0;
  const code = {"-2":"ff","-1":"f","0":"n","1":"s","2":"x"}[a];
  return {pname:l, oct, midi:pitch, accid:a !== inKey ? `accid="${code}"` : a ? `accid.ges="${code}"` : ""};
}
// что играет одна рука: список {steps:[ступени], fingers:[пальцы], len:четвертей}
function part(kind, key, minor, octaves, left){
  if (kind === "chords") {
    const shapes = left
      ? [[[0,2,4],"531"],[[0,3,5],"521"],[[-1,1,4],"531"],[[0,2,4],"531"]]
      : [[[0,2,4],"135"],[[0,3,5],"135"],[[-1,1,4],"125"],[[0,2,4],"135"]];
    return shapes.map(([steps, f]) => ({steps, fingers:[...f], len:2}));
  }
  let up, fingers;
  if (kind === "scale") {
    up = Array.from({length:7 * octaves + 1}, (_, i) => i);
    const table = (minor ? (key[0] === "b" ? FINGERS.b0 : key[0] === "f" ? FINGERS.f0 : WHITE) : FINGERS[key[0] + key[1]])[left ? 1 : 0];
    fingers = octaves === 2 ? [...table] : [...table.slice(0, 7), table.at(-1)];
  } else {
    up = Array.from({length:3 * octaves + 1}, (_, i) => Math.floor(i / 3) * 7 + [0,2,4][i % 3]);
    // пальцы арпеджио указаны только там, где позиция стандартная
    const id = key[0] + (minor ? "m" : "");
    const lh = ["c","g","f","am","em","dm"].includes(id) && key[1] === 0 ? "5421421" : ["d","a","e"].includes(id) && key[1] === 0 ? "5321321" : null;
    const one = lh && (left ? lh : "1231235");
    fingers = !one ? [] : octaves === 2 ? [...one] : left ? [one[0], one[1], one[2], one[3]] : ["1","2","3","5"];
  }
  const steps = [...up, ...up.slice(0, -1).reverse()], both = fingers.length ? [...fingers, ...fingers.slice(0, -1).reverse()] : [];
  const rest = (steps.length - 1) % 4;
  return steps.map((s, i) => ({steps:[s], fingers:both[i] ? [both[i]] : [], len:i < steps.length - 1 ? 1 : 4 - rest}));
}
function exerciseMei(kind, key, minor, octaves, hands){
  const high = "cdef".includes(key[0]) ? 4 : 3, fings = [];
  let count = 0;
  const voice = (left) => {
    const staff = left ? 2 : 1, on = hands === "both" || hands === (left ? "left" : "right");
    const events = part(kind, key, minor, octaves, left), bars = [];
    let beat = 0;
    for (const e of events) {
      const dur = `dur="${{1:4, 2:2, 4:1}[e.len]}"`;
      const xml = e.steps.map((s, i) => {
        const n = degree(key, minor, s, left ? high - 1 : high), id = "x" + count++;
        if (on && e.fingers[i]) fings.push({bar:Math.floor(beat / 4), xml:`<fing startid="#${id}" staff="${staff}" place="${left ? "below" : "above"}">${e.fingers[i]}</fing>`});
        return `<note xml:id="${id}" ${e.steps.length > 1 ? "" : dur} pname="${n.pname}" oct="${n.oct}" ${n.accid}/>`;
      }).join("");
      (bars[Math.floor(beat / 4)] ||= []).push(!on ? `<rest ${dur}/>` : e.steps.length > 1 ? `<chord ${dur}>${xml}</chord>` : xml);
      beat += e.len;
    }
    return bars;
  };
  const r = voice(false), l = voice(true), sf = key[2];
  const measures = r.map((bar, i) => `<measure n="${i + 1}"${i === r.length - 1 ? ' right="end"' : ""}><staff n="1"><layer n="1">${bar.join("")}</layer></staff><staff n="2"><layer n="1">${l[i].join("")}</layer></staff>${fings.filter(f => f.bar === i).map(f => f.xml).join("")}</measure>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="4" meter.unit="4" keysig="${sf === 0 ? "0" : Math.abs(sf) + (sf > 0 ? "s" : "f")}" midi.bpm="80"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${measures}</section></score></mdiv></body></music></mei>`;
}
function fillKeys(){
  const minor = $("scMode").value === "minor", list = minor ? MINOR : MAJOR;
  $("scKey").textContent = "";
  list.forEach((k, i) => $("scKey").add(new Option(keyName(k, minor), i)));
}
$("scMode").onchange = fillKeys; fillKeys();
$("scalesOpen").onclick = $("scalesStart").onclick = () => {
  stop(); for (const id of ["settings","start","lessons","history","trainer"]) $(id).hidden = true; $("scales").hidden = false;
};
$("scalesClose").onclick = () => $("scales").hidden = true;
$("scKind").onchange = () => $("scOctRow").hidden = $("scKind").value === "chords";
$("scGo").onclick = async () => {
  audio();
  const minor = $("scMode").value === "minor", key = (minor ? MINOR : MAJOR)[+$("scKey").value];
  const kind = $("scKind").value, octaves = +$("scOct").value, hands = $("scHands").value;
  const what = {scale:"Гамма", arpeggio:"Арпеджио", chords:"Аккорды"}[kind];
  const title = `${what} ${keyName(key, minor)}` + (kind === "chords" ? "" : `, ${octaves === 1 ? "1 октава" : "2 октавы"}`);
  $("scales").hidden = true;
  await openScore(exerciseMei(kind, key, minor, octaves, hands), title, false);
};
