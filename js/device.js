"use strict";
/* ---------- удобство за пианино ---------- */
// если доступ к MIDI уже разрешён, пианино подключается само
navigator.permissions?.query({name:"midi"}).then(p => { if (p.state === "granted") $("connect").onclick(); }).catch(() => {});
// пока открыта страница и идёт игра или подключено пианино, экран не гаснет
let screenLock = null, locking = false;
async function keepScreen(){
  if (!navigator.wakeLock || locking) return;
  const need = document.visibilityState === "visible" && (playing || recording !== null || (typeof metroOn === "function" && metroOn()) || $("connect").classList.contains("on"));
  locking = true;
  try {
    if (need && (!screenLock || screenLock.released)) screenLock = await navigator.wakeLock.request("screen");
    else if (!need && screenLock) { await screenLock.release(); screenLock = null; }
  } catch {} // например, при низком заряде телефон не разрешает
  locking = false;
}
setInterval(keepScreen, 3000);
document.addEventListener("visibilitychange", keepScreen);
// долгое нажатие на клавиатуре и нотах не должно открывать системное меню
document.addEventListener("contextmenu", e => { if (!e.target.closest?.("input,textarea")) e.preventDefault(); });
document.addEventListener("selectstart", e => { if (!e.target.closest?.("input,textarea")) e.preventDefault(); });
