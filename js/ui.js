"use strict";
/* ---------- клавиши на экране, панели ---------- */
const pointers = new Map();
function keyAt(x, clientY){
  const y = clientY - keyTop; if (y < 0) return;
  const hit = k => x >= k.x && x < k.x + k.w && y <= k.h, all = [...keys.values()];
  return all.find(k => k.black && hit(k)) || all.find(k => !k.black && hit(k));
}
view.onpointerdown = e => {
  audio(); $("settings").hidden = true; $("start").hidden = true;
  const k = keyAt(e.clientX, e.clientY); if (!k) return;
  view.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, k.n); myOn(k.n, 90); press(k.n);
};
// можно вести пальцем по клавишам
view.onpointermove = e => {
  const old = pointers.get(e.pointerId); if (old === undefined) return;
  const k = keyAt(e.clientX, e.clientY); if (!k || k.n === old) return;
  myOff(old); release(old); pointers.set(e.pointerId, k.n); myOn(k.n, 90); press(k.n);
};
$("octDown").onclick = () => phoneLo = Math.max(LOW, phoneLo - 12);
$("octUp").onclick = () => phoneLo = Math.min(96, phoneLo + 12);
view.onpointerup = view.onpointercancel = e => {
  const n = pointers.get(e.pointerId); if (n === undefined) return;
  myOff(n); release(n); pointers.delete(e.pointerId);
};
document.querySelectorAll("[data-hand]").forEach(b => b.onclick = () => {
  $("hand").value = b.dataset.hand; seek(pos);
  document.querySelectorAll("[data-hand]").forEach(o => o.setAttribute("aria-pressed", o === b));
});
["demo","loopA","loopB"].forEach(i => $(i).addEventListener("click", () => $("settings").hidden = true));
$("close").onclick = () => $("settings").hidden = true;
addEventListener("keydown", e => {
  if (e.key === "Escape") $("settings").hidden = $("start").hidden = true;
  if (e.code === "Space" && (e.target === document.body || e.target === $("view"))) { e.preventDefault(); $("play").onclick(); }
});
LIBRARY.forEach(p => {
  const b = document.createElement("button"); b.className = "piece"; b.innerHTML = `<b>${p.t}</b><span>${p.c}</span>`;
  b.onclick = () => { audio(); $("start").hidden = true; openScore(p.d, p.c + ", «" + p.t + "»", true); };
  $("pieces").append(b);
});
$("lib").onclick = () => { stop(); $("settings").hidden = true; $("score").hidden || $("view2").onclick(); $("start").hidden = false; };
$("gear").onclick = () => $("settings").hidden = !$("settings").hidden;
$("startDemo").onclick = () => { $("demo").onclick(); $("play").onclick(); wake(); };
const place = () => document.body.style.setProperty("--below", document.querySelector("header").getBoundingClientRect().bottom + 8 + "px");
new ResizeObserver(place).observe(document.querySelector("header")); addEventListener("resize", place);
$("zoom").checked = phone();
$("free").onclick = $("startClose").onclick = () => { audio(); $("start").hidden = true; };
$("full").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();

// панели прячутся во время игры
let idle;
function wake(){
  document.body.classList.remove("quiet"); clearTimeout(idle);
  idle = setTimeout(() => { if (playing && $("settings").hidden && !document.querySelector("header:hover")) document.body.classList.add("quiet"); }, 3000);
}
["pointermove","pointerdown","keydown","focusin"].forEach(t => addEventListener(t, wake));
$("play").addEventListener("click", wake);
addEventListener("pointerdown", () => audio(), {once:true});
