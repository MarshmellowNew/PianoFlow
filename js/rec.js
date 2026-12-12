"use strict";
/* ---------- запись своей игры в ноты ---------- */
const recSet = {bpm:80, beats:4, grid:4, triplets:true, split:60, sf:null, click:true,
  ...(() => { try { const s = JSON.parse(store("rec-settings")) || {}; delete s.sf; delete s.split; return s; } catch { return {}; } })()};
let backing = null; // минус: {name, buffer, phase, bpm}
async function backingLoad(file){
  const say = t => $("recBackText").textContent = t;
  try {
    say("Читаю файл…");
    const decoded = await audio().decodeAudioData(await file.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.ceil(Math.min(480, decoded.duration) * RATE), RATE);
    const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
    say("Ищу темп…"); const {bpm, phase} = await findBeat((await off.startRendering()).getChannelData(0));
    backing = {name:file.name, buffer:decoded, phase, bpm};
    recSet.bpm = Math.round(bpm); recShow();
    say(`${file.name}: темп около ${Math.round(bpm)}. Если вышло вдвое быстрее или медленнее, поправьте число в поле «Темп» (метроном и ноты подстроятся, но минус звучит как есть). Первый удар записи совпадёт с первой долей минуса.`);
    $("recBackClear").hidden = false;
  } catch (e) { backing = null; say("Не удалось открыть файл: " + (e.message || "формат не поддерживается")); }
}
$("recBack").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) backingLoad(f); };
$("recBackClear").onclick = () => { backing = null; $("recBackText").textContent = "Файл не выбран: запись пойдёт под метроном."; $("recBackClear").hidden = true; };
let session = null, recClock = null, recKit = null, recDrawn = "", recDrawing = false;
const recShow = () => {
  $("recBpm").value = recSet.bpm; $("recBeats").value = recSet.beats; $("recGrid").value = recSet.grid; $("recTriplets").checked = recSet.triplets;
  $("recClick").checked = recSet.click; $("recSplit").value = recSet.split; $("recKey").value = recSet.sf === null ? "" : recSet.sf;
};
function recReadForm(){
  recSet.bpm = Math.max(30, Math.min(220, Math.round(+$("recBpm").value) || 80));
  recSet.beats = +$("recBeats").value; recSet.grid = +$("recGrid").value; recSet.triplets = $("recTriplets").checked;
  recSet.click = $("recClick").checked; recSet.split = +$("recSplit").value; recSet.sf = $("recKey").value === "" ? null : +$("recKey").value;
  store("rec-settings", JSON.stringify(recSet)); recShow();
}
// adjust: пересобрать ноты уже сделанной записи с другими настройками
function openRecorder(adjust){
  stop(); closePanels(); if (!adjust) { recSet.sf = null; recSet.split = 60; }
  recShow(); $("recorder").hidden = false; $("recorder").classList.toggle("adjust", adjust);
  $("recTitle").textContent = adjust ? "Настроить ноты" : "Запись в ноты";
}
function recStart(){
  recReadForm(); stop(); closePanels(); stopReplay(); if (typeof metStop === "function") metStop();
  $("recDone").hidden = true;
  if (!$("score").hidden) $("view2").onclick();
  titleNow = ""; $("song").textContent = ""; notes = []; mei = ""; duration = 0; drawn = false; recorded = [];
  const c = audio(), beat = 60 / recSet.bpm, zero = c.currentTime + .25 + recSet.beats * beat;
  const delay = (c.outputLatency || c.baseLatency || 0) * 1000;
  recording = {t0:performance.now() + (zero - c.currentTime) * 1000 + delay, open:new Map(), list:[], pedals:pedalDown ? [{t:0, down:true}] : []};
  recClock = {zero, beat, next:-recSet.beats, sounds:[], timer:setInterval(recTick, 25)};
  if (backing) { // минус стартует так, что его первая доля попадает на нулевую долю записи
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = backing.buffer; gain.gain.value = .9;
    src.connect(gain).connect(c.destination); src.start(zero - backing.phase); recClock.src = src;
  }
  $("rec").classList.add("on"); setButton("rec", "rec", "Готово");
  $("recBar").hidden = false; document.body.classList.add("recording"); $("recLive").textContent = ""; recDrawn = "";
  const dots = $("recDots"); dots.textContent = ""; for (let i = 0; i < recSet.beats; i++) dots.append(make("i"));
  recTick();
}
function recTick(){
  const c = audio(), k = recClock;
  while (k.zero + k.next * k.beat < c.currentTime + .15) {
    const inBar = ((k.next % recSet.beats) + recSet.beats) % recSet.beats;
    if (k.next < 0 || (recSet.click && !backing)) k.sounds.push(click(k.zero + k.next * k.beat, inBar === 0 ? 1600 : 1050, inBar === 0 ? .35 : .2));
    k.next++;
  }
  k.sounds = k.sounds.slice(-8);
  const passed = (c.currentTime - k.zero) / k.beat, now = Math.floor(passed), inBar = ((now % recSet.beats) + recSet.beats) % recSet.beats;
  [...$("recDots").children].forEach((d, i) => d.classList.toggle("on", i === inBar));
  const text = passed < 0 ? `${Math.ceil(-passed)}…` : `${Math.floor(now / recSet.beats) + 1}:${inBar + 1}`;
  if ($("recWhere").textContent !== text) { $("recWhere").textContent = text; recPreview(); }
}
// ноты, сыгранные к этой секунде, вместе с ещё не отпущенными
function recNotes(){
  const now = Math.max(0, (performance.now() - recording.t0) / 1000);
  const list = [...recording.list, ...[...recording.open.values()].map(e => ({...e, end:Math.max(now, e.start + .1)}))];
  return list.filter(e => e.end > -.1 && e.start > -.35).map(e => ({n:e.n, v:e.v, start:Math.max(0, e.start), end:Math.max(.05, e.end)})).sort((a, b) => a.start - b.start);
}
async function recPreview(){
  if (recording === null || recDrawing) return;
  const list = recNotes(), sign = list.length + ":" + recording.list.length;
  if (!list.length || sign === recDrawn) return;
  recDrawing = true;
  try {
    await engine; if (recording === null) return;
    const wide = $("recLive").clientWidth || 600, show = wide < 600 ? 2 : 4;
    const last = Math.floor(Math.max(...list.map(e => e.start)) / (recSet.beats * 60 / recSet.bpm));
    const {mei:data} = notate(list, [], {...recSet, firstBar:Math.max(0, last - show + 1)});
    recKit ||= new verovio.toolkit();
    recKit.setOptions({pageWidth:Math.round(wide * 100 / 36), pageHeight:2000, scale:36, adjustPageHeight:true, adjustPageWidth:true, svgViewBox:true, header:"none", footer:"none", breaks:"none", pageMarginTop:10, pageMarginBottom:10});
    recKit.loadData(data); $("recLive").innerHTML = recKit.renderToSVG(1); recDrawn = sign;
  } catch (e) { $("recLive").textContent = e.message; }
  finally { recDrawing = false; }
}
function recHalt(){
  try { recClock.src?.stop(); } catch {}
  clearInterval(recClock.timer); recClock.sounds.forEach(o => { try { o.stop(); } catch {} }); recClock = null;
  $("rec").classList.remove("on"); setButton("rec", "rec", "Запись");
  $("recBar").hidden = true; $("recAsk").hidden = true; document.body.classList.remove("recording"); $("recLive").textContent = "";
}
async function recFinish(){
  if (recording === null) return;
  [...recording.open.keys()].forEach(closeRecorded);
  const list = recNotes(), pedals = recording.pedals.map(p => ({t:Math.max(0, p.t), down:p.down}));
  recording = null; recHalt();
  if (!list.length) return status("Ни одна клавиша не нажата.");
  const date = new Date().toLocaleString("ru-RU", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit"});
  session = {list, pedals, title:"Запись " + date};
  await recBuild();
}
async function recBuild(){
  try {
    await engine;
    const made = notate(session.list, session.pedals, recSet);
    if (!await openScore(made.mei, session.title, false)) return;
    saveTrack(); session.title = titleNow;
    if ($("score").hidden) $("view2").onclick();
    $("recDone").hidden = false;
    $("recSummary").textContent = `Записано нот: ${session.list.length}, тактов: ${made.bars}. Тональность: ${recKeyName(made.key)}.`;
  } catch (e) { status("Не удалось собрать ноты: " + e.message); }
}
function recKeyName({sf, minor}){
  const majors = ["Соль-бемоль","Ре-бемоль","Ля-бемоль","Ми-бемоль","Си-бемоль","Фа","До","Соль","Ре","Ля","Ми","Си","Фа-диез"];
  const minors = ["ми-бемоль","си-бемоль","фа","до","соль","ре","ля","ми","си","фа-диез","до-диез","соль-диез","ре-диез"];
  if (recSet.sf !== null) return sf === 0 ? "без знаков" : `${Math.abs(sf)} ${sf > 0 ? "диез." : "бемол."}`;
  return minor ? `${minors[sf + 6]} минор` : `${majors[sf + 6]} мажор`;
}
$("rec").onclick = () => { $("settings").hidden = true; recording === null ? openRecorder(false) : recFinish(); };
$("recStart").onclick = recStart;
const recAsk = open => { $("recAsk").hidden = !open; if (open) $("recStop").focus(); };
$("recBar").onclick = () => recAsk(true);
$("recKeep").onclick = () => recAsk(false);
$("recAsk").onclick = e => { if (e.target === $("recAsk")) recAsk(false); };
$("recStop").onclick = () => { recAsk(false); recFinish(); };
addEventListener("keydown", e => { if (e.key === "Escape" && !$("recAsk").hidden) recAsk(false); });
$("recCancel").onclick = () => { recAsk(false); recording = null; recHalt(); status("Запись отменена."); };
$("recApply").onclick = () => { recReadForm(); $("recorder").hidden = true; recBuild(); };
$("recClose").onclick = () => $("recorder").hidden = true;
$("recAdjust").onclick = () => openRecorder(true);
$("recListen").onclick = () => { audio(); const was = !!replay; stopReplay(); if (was || !session) return; if (playing) $("play").onclick(); playList(session.list.map(e => [e.n, e.v, e.start, e.end]), 1); };
$("recMidi").onclick = () => session && download(new Blob([buildMidi(session.list, session.pedals)], {type:"audio/midi"}), "moya-zapis.mid");
$("recPlayIt").onclick = () => { stopReplay(); $("recDone").hidden = true; seek(0); audio(); if (!playing) $("play").onclick(); };
$("recHide").onclick = () => { stopReplay(); $("recDone").hidden = true; };
// вызывается каждый кадр: панель результата относится только к своей записи
function recCheck(){ if (session && !$("recDone").hidden && titleNow !== session.title) $("recDone").hidden = true; }
for (const [value, text] of [[0,"Без знаков"],[1,"1 диез"],[2,"2 диеза"],[3,"3 диеза"],[4,"4 диеза"],[5,"5 диезов"],[-1,"1 бемоль"],[-2,"2 бемоля"],[-3,"3 бемоля"],[-4,"4 бемоля"],[-5,"5 бемолей"]]) $("recKey").add(new Option(text, value));
for (let n = 48; n <= 72; n++) if (!isBlack(n)) $("recSplit").add(new Option(NAMES[n % 12] + octave(n), n));
