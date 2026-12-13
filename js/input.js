"use strict";
/* ---------- ввод ученика ---------- */
let tally = {good:new Set(), wrong:0, missed:{}, done:0, seen:0, bars:{}, hits:[]};
const bad = new Map();
let lastBeat = null;
function tick(){
  if (!playing || !$("metro").checked) { lastBeat = null; return; }
  const unit = 4 / meta.den, q = beatAt(pos), beat = Math.floor(q / unit);
  if (beat === lastBeat || q < 0) return;
  lastBeat = beat;
  const start = [...measureQ].reverse().find(m => m <= q + .01) ?? 0, strong = Math.abs((beat * unit - start) % (meta.num * unit)) < .01;
  const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.frequency.value = strong ? 1600 : 1100; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + .06);
}
function press(n, v = 90){
  if (n < LOW || n > HIGH) return;
  if (!$("trainer").hidden) return trainerAnswer(n);
  if (!$("drill").hidden) return drillKey(n);
  held.set(n, true); fresh.add(n);
  takePress(n, v);
  if (playing && notes.length) {
    const near = notes.find(e => mine(e) && e.n === n && !tally.good.has(e) && Math.abs(e.start - pos) < (waitMode ? .35 : .25) * +$("speed").value);
    if (near) { tally.good.add(near); addHit(near, v); } else { tally.wrong++; addBar(beatAt(pos)); bad.set(n, performance.now() + 350);
      upcoming.forEach(x => { const name = NAMES[x % 12] + octave(x); tally.missed[name] = (tally.missed[name] || 0) + 1; }); }
  }
  if (recording !== null) { closeRecorded(n); recording.open.set(n, {n, v, start:(performance.now() - recording.t0) / 1000}); }
  showHeld();
}
function release(n){
  held.delete(n); fresh.delete(n);
  takeRelease(n);
  if (recording !== null) closeRecorded(n);
  showHeld();
}
function closeRecorded(n){
  const e = recording.open.get(n); if (!e) return;
  e.end = (performance.now() - recording.t0) / 1000; e.track = 0;
  recording.list.push(e); recording.open.delete(n);
}
function showHeld(){} // подписи обновляются в follow() на каждом кадре
function showPiano(found){
  for (const id of ["connect","connectStart"]) {
    const card = $(id); card.classList.toggle("on", found.length > 0);
    card.querySelector(".t").textContent = found.length ? "Пианино подключено" : "Подключить пианино";
    card.querySelector(".sub").textContent = found.length ? [...new Set(found)].join(", ") : "NUX по USB или Bluetooth";
  }
}
$("connect").onclick = async () => {
  audio();
  if (!navigator.requestMIDIAccess) return status("Этот браузер не поддерживает MIDI. Откройте сайт в Chrome или Edge на компьютере или в Chrome на Android.");
  try { access = await navigator.requestMIDIAccess(); }
  catch { return status("Доступ к MIDI не разрешён. Разрешите его в настройках сайта."); }
  const bind = () => {
    const found = [];
    access.inputs.forEach(i => { found.push(i.name); i.onmidimessage = ({data:[s, n, v]}) => {
      const type = s & 0xf0;
      if (type === 0x90 && v > 0) { if ($("monitor").checked) myOn(n, v); press(n, v); }
      else if (type === 0x80 || type === 0x90) { myOff(n); release(n); }
      else if (type === 0xb0 && n === 64) pedal(v >= 64);
    }; });
    const sel = $("out"), old = sel.value;
    sel.length = 1;
    access.outputs.forEach(o => sel.add(new Option(o.name, o.id)));
    const wanted = (old && [...sel.options].find(o => o.value === old)) || [...sel.options].find(o => o.text === store("out-name"));
    sel.value = wanted ? wanted.value : "";
        showPiano(found);
    status(found.length ? "Подключено: " + found.join(", ") : "MIDI-устройства не найдены. Проверьте кабель и питание пианино.");
  };
  access.onstatechange = bind; bind();
};
$("connectStart").onclick = () => $("connect").onclick();
$("out").onchange = () => { silence(); store("out-name", $("out").value ? $("out").selectedOptions[0].text : ""); };
// команды уходят в выбранное пианино, а если «звук из браузера», то во все подключённые
function toPiano(message){
  if (!access || !access.outputs.size) return status("Сначала подключите пианино: Меню, «Пианино».");
  const one = $("out").value && access.outputs.get($("out").value);
  (one ? [one] : [...access.outputs.values()]).forEach(o => o.send(message));
}
$("program").onchange = e => { if (e.target.value !== "") { $("programNum").value = +e.target.value + 1; toPiano([0xc0, +e.target.value]); } };
$("programNum").onchange = e => { const n = Math.round(+e.target.value); if (n >= 1 && n <= 128) toPiano([0xc0, n - 1]); };
$("pianoVolume").oninput = e => toPiano([0xb0, 7, +e.target.value]);
$("timbre").onchange = useInstrument;
$("volume").oninput = e => { audio(); master.gain.value = +e.target.value; };
$("reverb").oninput = e => { audio(); wet.gain.value = +e.target.value; };
