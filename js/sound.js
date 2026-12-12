"use strict";
/* ---------- звук: записи настоящих инструментов ---------- */
function audio(){
  if (!ac) {
    ac = new AudioContext({latencyHint:"interactive"});
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = +$("volume").value; master.connect(comp);
    const room = ac.createConvolver(), len = ac.sampleRate * 2.2, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    room.buffer = ir; wet = ac.createGain(); wet.gain.value = +$("reverb").value;
    master.connect(wet).connect(room).connect(comp);
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
const FLAT = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
const SHARP = ["C","Cs","D","Ds","E","F","Fs","G","Gs","A","As","B"];
const SUSTAINING = ["church_organ","drawbar_organ","string_ensemble_1","accordion"];
const banks = {};
function urls(kind, n){
  if (kind === "grand") { const f = `${SHARP[n % 12]}${octave(n)}.mp3`;
    return ["https://tonejs.github.io/audio/salamander/" + f, "https://raw.githubusercontent.com/Tonejs/audio/master/salamander/" + f]; }
  const f = `FluidR3_GM/${kind}-mp3/${FLAT[n % 12]}${octave(n)}.mp3`;
  return ["https://gleitz.github.io/midi-js-soundfonts/" + f, "https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/" + f];
}
// склеиваем середину записи в бесшовную петлю, чтобы орган тянулся сколько угодно
function makeLoop(buf){
  const r = buf.sampleRate, a = Math.floor(r * 1), b = Math.floor(Math.min(buf.duration - .3, 2.4) * r), f = Math.floor(r * .25);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < f; i++) { const k = i / f; d[b - f + i] = d[b - f + i] * Math.cos(k * Math.PI / 2) + d[a - f + i] * Math.sin(k * Math.PI / 2); }
  }
  return {loopStart:a / r, loopEnd:b / r};
}
function loadBank(kind){
  return banks[kind] ||= (async () => {
    const bank = new Map(), roots = [];
    for (let n = LOW; n <= HIGH; n += 3) roots.push(n); // записи через три клавиши, остальные получаются сдвигом
    await Promise.all(roots.map(async n => {
      for (const url of urls(kind, n)) {
        try {
          const res = await fetch(url); if (!res.ok) continue;
          const buf = await audio().decodeAudioData(await res.arrayBuffer());
          bank.set(n, {buf, loop:SUSTAINING.includes(kind) ? makeLoop(buf) : null}); return;
        } catch {}
      }
    }));
    if (!bank.size) { delete banks[kind]; throw Error("нет записей"); }
    return bank;
  })();
}
let bank = null;
async function useInstrument(){
  const kind = $("timbre").value; silence(); bank = null;
  status("Загружаю звук инструмента…");
  try { const b = await loadBank(kind); if (kind === $("timbre").value) { bank = b; status(""); } }
  catch { status("Звук не загрузился. Проверьте интернет и выберите инструмент ещё раз."); }
}
function voice(n, v){
  if (!bank) return () => {};
  const c = audio(), t = c.currentTime;
  const root = [...bank.keys()].reduce((best, k) => Math.abs(k - n) < Math.abs(best - n) ? k : best);
  const {buf, loop} = bank.get(root);
  const src = c.createBufferSource(), tone = c.createBiquadFilter(), g = c.createGain(), power = v / 127;
  src.buffer = buf; src.playbackRate.value = 2 ** ((n - root) / 12);
  if (loop) { src.loop = true; Object.assign(src, loop); }
  tone.type = "lowpass"; tone.frequency.value = 1200 + 17000 * power * power; // тихое нажатие звучит мягче
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15 + .75 * power * power, t + .005);
  src.connect(tone).connect(g).connect(master); src.start(t);
  let done = false;
  return () => { if (done) return; done = true; const e = c.currentTime;
    g.gain.setTargetAtTime(0, e, loop ? .08 : .12); src.stop(e + .9); };
}
function output(){ return access && $("out").value ? access.outputs.get($("out").value) : null; }
function appOn(n, v){
  appOff(n);
  const out = output();
  if (out) { out.send([0x90, n, v]); sounding.set(n, () => out.send([0x80, n, 0])); }
  else sounding.set(n, voice(n, v));
}
function appOff(n){ const f = sounding.get(n); if (f) { f(); sounding.delete(n); } }
function silence(){ [...sounding.keys()].forEach(appOff); notes.forEach(e => e.live = false); }
function myOn(n, v){ myStop(n); mineVoices.set(n, voice(n, v)); }
function myStop(n){ sustained.delete(n); const f = mineVoices.get(n); if (f) { f(); mineVoices.delete(n); } }
function myOff(n){ if (pedalDown) sustained.add(n); else myStop(n); }
function pedal(down){
  if (recording !== null && down !== pedalDown) recording.pedals.push({t:(performance.now() - recording.t0) / 1000, down});
  pedalDown = down; if (!down) [...sustained].forEach(myStop); }
