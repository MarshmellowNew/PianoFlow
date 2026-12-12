"use strict";
/* ---------- аккомпанемент: из аккордов получаются ноты для пианино ---------- */
const QUALITY = {"":[0,4,7], m:[0,3,7], min:[0,3,7], 7:[0,4,7,10], m7:[0,3,7,10], maj7:[0,4,7,11], 6:[0,4,7,9], m6:[0,3,7,9], dim:[0,3,6], aug:[0,4,8], sus2:[0,2,7], sus4:[0,5,7]};
const ROOTS = {C:0, D:2, E:4, F:5, G:7, A:9, B:11, H:11};
// те же буквы, набранные в русской раскладке
const LOOKALIKE = {"А":"A","В":"B","С":"C","Е":"E","Н":"H","м":"m","М":"m"};
function parseChord(token){
  const clean = [...token].map(c => LOOKALIKE[c] || c).join("").replace("♯", "#").replace("♭", "b");
  const m = clean.match(/^([A-Ha-h])([#b]?)(maj7|m7|min|dim|aug|sus2|sus4|m6|m|7|6)?(?:\/([A-Ha-h])([#b]?))?$/);
  if (!m) return null;
  const pc = (letter, sign) => (ROOTS[letter.toUpperCase()] + (sign === "#" ? 1 : sign === "b" ? -1 : 0) + 12) % 12;
  const root = pc(m[1], m[2]), quality = m[3] || "";
  return {name:m[1].toUpperCase() + m[2] + quality + (m[4] ? "/" + m[4].toUpperCase() + m[5] : ""), root, bass:m[4] ? pc(m[4], m[5]) : root, tones:QUALITY[quality].map(s => (root + s) % 12)};
}
// «Am | F | C G»: такты разделены чертой или переносом строки; без черты каждый аккорд — такт
function parseBars(text){
  const split = /[|\n]/.test(text) ? text.split(/[|\n]+/) : text.trim().split(/\s+/);
  const bars = split.map(s => s.trim()).filter(Boolean).map(bar => bar.split(/\s+/).map(token => {
    if (/^[-–—]$/.test(token)) return null;
    const chord = parseChord(token); if (!chord) throw Error(`не понимаю аккорд «${token}»`);
    return chord;
  }));
  if (!bars.length) throw Error("впишите хотя бы один аккорд");
  if (bars.length > 400) throw Error("слишком много тактов");
  return bars;
}
// ближайшее к предыдущему обращение: рука не прыгает по клавиатуре
function voicing(chord, center, previous){
  const options = chord.tones.map((_, turn) => {
    const order = [...chord.tones.slice(turn), ...chord.tones.slice(0, turn)], out = [];
    let n = center - 6 + ((order[0] - (center - 6)) % 12 + 12) % 12;
    for (const pc of order) { while (n % 12 !== pc) n++; out.push(n); }
    return out;
  });
  const middle = v => v.reduce((a, b) => a + b, 0) / v.length;
  const cost = v => Math.abs(middle(v) - (previous ? middle(previous) : center)) + .3 * Math.abs(middle(v) - center);
  return options.sort((a, b) => cost(a) - cost(b))[0];
}
function accompNotes(bars, {beats, style, hands, bpm}){
  const list = [], labels = [], sec = 60 / bpm, both = hands === "both";
  let previous = null, named = "";
  const add = (n, q, len, right, v = 80) => list.push({n, q, qe:q + len, start:q * sec, end:(q + len) * sec - .03, v, right, track:right ? 0 : 1});
  bars.forEach((bar, b) => {
    // аккорды такта делят доли поровну, лишние достаются первым
    const chords = bar.slice(0, beats), base = Math.floor(beats / chords.length);
    let q = b * beats;
    chords.forEach((chord, i) => {
      const len = base + (i < beats % chords.length ? 1 : 0), at = q; q += len;
      if (!chord) return;
      if (chord.name !== named) labels.push({bar:b, beat:at - b * beats + 1, name:named = chord.name});
      const upper = previous = voicing(chord, both ? 62 : 53, previous);
      const low = 40 + (chord.bass - 4 + 12) % 12; // бас от ми большой октавы
      if (style === "hold") {
        if (both) { add(low, at, len, false); upper.forEach(n => add(n, at, len, true)); }
        else upper.forEach(n => add(n, at, len, false));
      } else if (style === "pulse") {
        if (both) { add(low, at, len, false); for (let k = 0; k < len; k++) upper.forEach(n => add(n, at + k, 1, true, k ? 70 : 85)); }
        else for (let k = 0; k < len; k++) if (k % 2 === 0 && (len < 3 || beats === 4 || k === 0)) add(low, at + k, 1, false, 85); else upper.forEach(n => add(n, at + k, 1, false, 70));
      } else { // перебор восьмыми
        const wave = [0, 1, 2, 1], tones = upper.slice(0, 3);
        if (both) { add(low, at, len, false); for (let k = 0; k < len * 2; k++) add(tones[wave[k % 4]], at + k / 2, .5, true); }
        else { const line = [low, tones[0], tones[1], tones[2]]; for (let k = 0; k < len * 2; k++) add(line[[0, 1, 2, 3, 2, 1][k % 6]], at + k / 2, .5, false); }
      }
    });
  });
  return {list:list.sort((a, b) => a.q - b.q || a.n - b.n), labels};
}
// знаки у ключа подбираются так, чтобы случайных знаков было меньше
function bestKey(list){
  const outside = sf => { const key = keyMap(sf), scale = new Set([..."cdefgab"].map((l, i) => (PC[i] + (key[l] || 0) + 12) % 12)); return list.filter(e => !scale.has(e.n % 12)).length; };
  return [0,1,-1,2,-2,3,-3,4,-4,5,-5].reduce((best, sf) => outside(sf) < outside(best) ? sf : best, 0);
}
function accompMei(bars, options){
  const {list, labels} = accompNotes(bars, options);
  if (!list.length) throw Error("в аккордах одни паузы");
  let mei = buildMei(list, {num:options.beats, den:4, sf:bestKey(list)}).replace(/midi\.bpm="\d+"/, `midi.bpm="${Math.round(options.bpm)}"`);
  const marks = n => labels.filter(l => l.bar === n).map(l => `<harm staff="1" tstamp="${l.beat}" place="above">${l.name}</harm>`).join("");
  return mei.replace(/<measure n="(\d+)">([\s\S]*?)<\/measure>/g, (_, n, inside) => `<measure n="${n}">${inside}${marks(n - 1)}</measure>`);
}
let accompName = "";
const accompSay = text => $("accompStatus").textContent = text;
async function accompBuild(){
  try {
    const bpm = Math.max(40, Math.min(220, +$("acBpm").value || 90));
    const mei = accompMei(parseBars($("acChords").value), {beats:+$("acBeats").value, style:$("acStyle").value, hands:$("acHands").value, bpm});
    audio(); $("accomp").hidden = true;
    if (await openScore(mei, "Аккомпанемент: " + (accompName || $("acChords").value.trim().replace(/\s+/g, " ").slice(0, 30)), false)) {
      saveTrack(); if ($("score").hidden) $("view2").onclick();
      status("Готово. Нажмите «Играть», чтобы послушать.");
    }
  } catch (e) { accompSay("Не получилось: " + e.message); $("accomp").hidden = false; }
}
let accompBusy = false, accompData = null, accompFactor = 1;
async function accompRead(){
  const found = await analyseChords(accompData, +$("acBeats").value, accompSay, accompFactor);
  if (!found.bars.length) throw Error("в записи не слышно аккордов");
  const lines = []; for (let i = 0; i < found.bars.length; i += 4) lines.push(found.bars.slice(i, i + 4).join(" | "));
  $("acChords").value = lines.join("\n"); $("acBpm").value = Math.round(found.bpm); $("acTempoFix").hidden = false;
  accompSay(`Нашёл темп около ${Math.round(found.bpm)} и тактов: ${found.bars.length}. Это догадка: проверьте аккорды на слух, исправьте и нажмите «Построить ноты».`);
}
// темп иногда определяется вдвое быстрее или медленнее настоящего
async function accompRetempo(times){
  if (accompBusy || !accompData) return;
  accompBusy = true; const old = accompFactor; accompFactor *= times;
  try { await accompRead(); } catch (e) { accompFactor = old; accompSay("Распознать не удалось: " + e.message); }
  accompBusy = false;
}
$("acHalf").onclick = () => accompRetempo(.5);
$("acDouble").onclick = () => accompRetempo(2);
async function accompFile(file){
  if (accompBusy) return accompSay("Подождите: предыдущий файл ещё разбирается.");
  accompBusy = true;
  try {
    accompSay("Читаю файл…");
    const decoded = await audio().decodeAudioData(await file.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.ceil(Math.min(480, decoded.duration) * RATE), RATE);
    const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
    accompData = (await off.startRendering()).getChannelData(0); accompFactor = 1; accompName = file.name.replace(/\.[^.]+$/, "");
    await accompRead();
  } catch (e) { accompSay("Распознать не удалось: " + (e.message || "формат файла не поддерживается")); }
  accompBusy = false;
}
$("acFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) accompFile(f); };
$("acChords").oninput = () => { if (!$("acChords").value.trim()) accompName = ""; };
$("acGo").onclick = accompBuild;
const openAccomp = () => { stop(); closePanels(); $("accomp").hidden = false; };
$("accompStart").onclick = openAccomp;
$("accompClose").onclick = () => $("accomp").hidden = true;
