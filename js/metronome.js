"use strict";
/* ---------- метроном: свой темп, доли, дробление и плавное ускорение ---------- */
const met = {bpm:80, beats:4, sub:1, faster:false, target:120, ...(() => { try { return JSON.parse(store("metronome")) || {}; } catch { return {}; } })()};
let metTimer = null, metAt = 0, metStep = 0, metBars = 0, metShow = [];
const metroOn = () => metTimer !== null;
const clampBpm = v => Math.max(30, Math.min(240, Math.round(v) || 80));
function metSave(){ store("metronome", JSON.stringify(met)); }
function metDraw(){
  $("metBpm").textContent = met.bpm; $("metSlider").value = met.bpm;
  $("metroChipText").textContent = `Метроном ${met.bpm}`;
  const dots = $("metDots");
  if (dots.children.length !== met.beats) { dots.textContent = ""; for (let i = 0; i < met.beats; i++) dots.append(make("i")); }
  $("metStart").textContent = metroOn() ? "Стоп" : "Старт";
  $("metroChip").hidden = !metroOn() || !$("metronome").hidden;
}
function metSet(bpm){ met.bpm = clampBpm(bpm); metSave(); metDraw(); }
// щелчки ставятся заранее по часам звукового движка, поэтому ритм не плавает
function metSchedule(){
  const c = audio();
  if (metAt < c.currentTime - .5) metAt = c.currentTime + .05; // вкладка спала: не догоняем пропущенное
  while (metAt < c.currentTime + .15) {
    const inBar = metStep % (met.beats * met.sub), beat = Math.floor(inBar / met.sub), main = inBar % met.sub === 0;
    if (inBar === 0 && metStep > 0) {
      metBars++;
      if (met.faster && metBars % 4 === 0 && met.bpm < met.target) metSet(Math.min(met.target, met.bpm + 4));
    }
    click(metAt, !main ? 700 : beat === 0 ? 1600 : 1050, !main ? .1 : beat === 0 ? .45 : .28);
    if (main) metShow.push(setTimeout(() => [...$("metDots").children].forEach((d, i) => d.classList.toggle("on", i === beat)), Math.max(0, (metAt - c.currentTime) * 1000)));
    metShow = metShow.slice(-12);
    metAt += 60 / met.bpm / met.sub; metStep++;
  }
}
function metStart(){ metStop(); const c = audio(); metAt = c.currentTime + .1; metStep = metBars = 0; metTimer = setInterval(metSchedule, 25); metSchedule(); metDraw(); }
function metStop(){
  clearInterval(metTimer); metTimer = null; metShow.forEach(clearTimeout); metShow = [];
  [...$("metDots").children].forEach(d => d.classList.remove("on")); metDraw();
}
let taps = [];
$("metTap").onpointerdown = () => {
  const now = performance.now(); if (taps.length && now - taps.at(-1) > 2000) taps = [];
  taps.push(now); taps = taps.slice(-5);
  if (taps.length > 1) metSet(60000 * (taps.length - 1) / (taps.at(-1) - taps[0]));
};
$("metStart").onclick = () => metroOn() ? metStop() : metStart();
$("metSlider").oninput = e => metSet(+e.target.value);
$("metLess").onclick = () => metSet(met.bpm - 1);
$("metMore").onclick = () => metSet(met.bpm + 1);
$("metBeats").value = met.beats; $("metSub").value = met.sub; $("metFaster").checked = met.faster; $("metTarget").value = met.target;
$("metBeats").onchange = e => { met.beats = +e.target.value; metSave(); metroOn() ? metStart() : metDraw(); };
$("metSub").onchange = e => { met.sub = +e.target.value; metSave(); if (metroOn()) metStart(); };
$("metFaster").onchange = e => { met.faster = e.target.checked; metSave(); };
$("metTarget").onchange = e => { met.target = clampBpm(e.target.value); e.target.value = met.target; metSave(); };
$("metOpen").onclick = () => { closePanels(); $("metronome").hidden = false; audio(); metDraw(); };
$("metClose").onclick = () => { $("metronome").hidden = true; metDraw(); }; // продолжает стучать, пока не нажать «Стоп»
$("metroChipOpen").onclick = $("metOpen").onclick;
$("metroChipStop").onclick = metStop;
metDraw();
