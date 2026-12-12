"use strict";
let last = performance.now();
function frame(now){
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (playing) { practiceTime += dt; advance(dt); } else document.body.classList.remove("quiet");
  $("seek").value = pos;
  $("time").textContent = `${Math.floor(pos / 60)}:${String(Math.floor(pos % 60)).padStart(2, "0")}`;
  $("gear").classList.toggle("alert", recording !== null);
  tick(); sightCheck(); recCheck(); follow(); draw(); requestAnimationFrame(frame);
}
useInstrument(); requestAnimationFrame(frame);
