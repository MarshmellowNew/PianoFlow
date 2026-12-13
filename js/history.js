"use strict";
/* ---------- история занятий и свои треки: хранятся в этом браузере ---------- */
let db = null, practiceTime = 0;
const dbReady = new Promise(resolve => {
  try {
    const open = indexedDB.open("piano-flow", 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("tracks", {keyPath:"title"}); open.result.createObjectStore("sessions", {keyPath:"date"}); };
    open.onsuccess = () => resolve(db = open.result);
    open.onerror = () => resolve(null);
  } catch { resolve(null); }
});
function dbDo(store, mode, action){
  return dbReady.then(d => new Promise((resolve, reject) => {
    if (!d) return reject(Error("браузер не даёт сохранять данные"));
    const tx = d.transaction(store, mode), request = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result); tx.onerror = tx.onabort = () => reject(tx.error);
  }));
}
const saveFailed = e => status("Не удалось сохранить: " + (e?.message || "нет места или запрещено браузером"));

// автосохранение правки: пишем через 0,7 с после последнего изменения и сразу при уходе из приложения
let saveTimer = null, saveDirty = false;
const saveState = t => { const e = $("saveState"); if (e) e.textContent = t; };
function autoSave(){ saveDirty = true; saveState("Сохраняю…"); clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, 700); }
function flushSave(){
  clearTimeout(saveTimer); if (!saveDirty) return; saveDirty = false;
  const p = saveTrack();
  try { store("lastEdit", JSON.stringify({title:titleNow, t:Date.now()})); } catch (_) {}
  Promise.resolve(p).then(() => saveState("✓ Сохранено на устройстве"), () => saveState("Не сохранилось"));
}
addEventListener("pagehide", flushSave);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushSave(); });
function saveTrack(){
  setTimeout(() => typeof refreshStart === "function" && refreshStart(), 600);
  if (!notes.length) return;
  const own = LIBRARY.some(p => titleNow === p.c + ", «" + p.t + "»") ? titleNow + " (моя версия)" : titleNow;
  titleNow = own; $("song").textContent = own;
  const track = {title:own, saved:Date.now(), meta, mei};
  if (typeof verifySrc !== "undefined" && verifySrc && verifySrc.title === own) track.src = verifySrc;
  if (!mei) track.list = notes.map(({n, v, track, start, end, pe, q, qe}) => ({n, v, track, start, end, pe, q, qe}));
  navigator.storage?.persist?.();
  return dbDo("tracks", "readwrite", s => s.put(track)).catch(e => { saveFailed(e); throw e; });
}
async function openTrack(track){
  $("history").hidden = true; $("start").hidden = true;
  verifySrc = track.src || null;
  if (track.mei) return openScore(track.mei, track.title, false);
  const list = track.list.map(e => ({...e})); list.meta = track.meta; recorded = []; load(list, track.title);
}
// занятие записывается, когда пьеса доиграна или остановлена
let lastVerdict = "";
function finishSession(){
  lastVerdict = "";
  const good = tally.done + tally.good.size;
  if (good + tally.wrong > 0) {
    const from = loopA ?? 0, current = notes.filter(e => mine(e) && e.start >= from && e.start <= pos + .3).length;
    const session = {date:Date.now(), title:titleNow || "Без названия", good, total:Math.max(good, tally.seen + current),
      wrong:tally.wrong, seconds:Math.round(practiceTime), missed:tally.missed, bars:tally.bars, ...judge(tally.hits)};
    lastVerdict = verdict(session);
    dbDo("sessions", "readwrite", s => s.put(session)).then(() => { loadWeak(); if (typeof refreshStart === "function") refreshStart(); }, saveFailed);
  }
  tally = {good:new Set(), wrong:0, missed:{}, done:0, seen:0, bars:{}, hits:[]}; practiceTime = 0;
}
addEventListener("pagehide", finishSession);

const make = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
async function showHistory(){
  $("settings").hidden = true; $("start").hidden = true; stop(); $("history").hidden = false;
  const body = $("historyBody"); body.textContent = "";
  let sessions, tracks;
  try { sessions = (await dbDo("sessions", "readonly", s => s.getAll())).reverse(); tracks = await dbDo("tracks", "readonly", s => s.getAll()); }
  catch (e) { body.textContent = e.message; return; }
  const percent = s => Math.round(100 * s.good / Math.max(1, s.total));
  const minutes = Math.round(sessions.reduce((a, s) => a + s.seconds, 0) / 60);
  body.append(make("p", sessions.length ? `Занятий: ${sessions.length}. Минут за пианино: ${minutes}.` : "Занятий пока нет. Включите «Играть» и нажимайте клавиши: результат появится здесь."));
  body.append(progressBlock(sessions));
  const missed = {};
  sessions.slice(0, 20).forEach(s => Object.entries(s.missed || {}).forEach(([n, c]) => missed[n] = (missed[n] || 0) + c));
  const worst = Object.entries(missed).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (worst.length) body.append(make("p", "Чаще всего ошибки на нотах: " + worst.map(([n, c]) => `${n} (${c})`).join(", ")));
  if (sessions.length) body.append(make("h3", "Последние занятия"));
  sessions.slice(0, 30).forEach(s => {
    const row = make("div", undefined, "entry"), best = Math.max(...sessions.filter(o => o.title === s.title).map(percent));
    row.append(make("b", s.title), make("span", `${new Date(s.date).toLocaleString("ru-RU", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"})}. Верно ${s.good} из ${s.total} (${percent(s)}%), лишних ${s.wrong}. Лучший результат ${best}%.`));
    const told = verdict(s);
    if (told) row.append(make("span", " " + told + (s.rhythm ? ` (разброс ${s.rhythm.spread} мс).` : ".")));
    body.append(row);
  });
  body.append(make("h3", "Мои треки"));
  if (!tracks.length) body.append(make("p", "Здесь появятся открытые вами файлы, записи и пьесы с вашими правками."));
  tracks.sort((a, b) => b.saved - a.saved).forEach(t => {
    const row = make("div", undefined, "entry track"), open = make("button", t.title, "piece"), remove = make("button", "Удалить");
    open.onclick = () => openTrack(t);
    const del = () => { if (confirm(`Удалить «${t.title}»?`)) dbDo("tracks", "readwrite", s => s.delete(t.title)).then(showHistory, saveFailed); else row.style.transform = ""; };
    remove.onclick = del;
    row.append(open, remove); swipeDelete(row, del); body.append(row);
  });
}
$("historyOpen").onclick = showHistory;
$("historyClose").onclick = () => $("history").hidden = true;
$("backup").onclick = async () => {
  try {
    const prefs = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); prefs[k] = localStorage.getItem(k); } } catch {}
    const data = {version:2, prefs, sessions:await dbDo("sessions", "readonly", s => s.getAll()), tracks:await dbDo("tracks", "readonly", s => s.getAll())};
    download(new Blob([JSON.stringify(data)], {type:"application/json"}), "piano-flow-backup.json");
  } catch (e) { saveFailed(e); }
};
$("restore").onchange = async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.sessions) || !Array.isArray(data.tracks)) throw Error("это не копия Piano Flow");
    for (const s of data.sessions) await dbDo("sessions", "readwrite", o => o.put(s));
    for (const t of data.tracks) await dbDo("tracks", "readwrite", o => o.put(t));
    // рекорды, прогресс курса и настройки: свои значения не затираем, у рекордов берём лучшее
    for (const [k, v] of Object.entries(data.prefs || {})) {
      const mine = store(k);
      if (k.startsWith("best-")) { try { const a = JSON.parse(mine), b = JSON.parse(v); if (!a || b.points > a.points || b.stars > a.stars) store(k, JSON.stringify({points:Math.max(a?.points || 0, b.points), stars:Math.max(a?.stars || 0, b.stars), date:Math.max(a?.date || 0, b.date || 0)})); } catch { store(k, v); } }
      else if (mine === null && k !== "welcome") store(k, v);
    }
    if (typeof easyList === "function") easyList();
    showHistory();
  } catch (err) { status("Не удалось загрузить копию: " + err.message); }
};
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

// удаление свайпом влево: потянули строку дальше порога — спрашиваем и удаляем
function swipeDelete(row, onDelete) {
  let x0 = null, y0 = 0, dx = 0, lock = false;
  row.classList.add("swipe");
  row.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; dx = 0; lock = false; });
  row.addEventListener("pointermove", e => {
    if (x0 === null) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!lock) { if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; } if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) { lock = true; try { row.setPointerCapture(e.pointerId); } catch (_) {} } }
    if (!lock) return;
    dx = Math.min(0, mx); row.style.transition = "none"; row.style.transform = `translateX(${dx}px)`; row.style.background = `rgba(255,69,58,${Math.min(.35, -dx / 300)})`;
  });
  const end = () => {
    if (x0 === null) return; const was = lock; x0 = null; lock = false;
    row.style.transition = "transform .2s, background .2s"; row.style.background = "";
    if (was && dx < -90) { row.style.transform = "translateX(-100%)"; setTimeout(onDelete, 180); } else row.style.transform = "";
    if (was) row.addEventListener("click", ev => ev.stopPropagation(), {capture:true, once:true});
  };
  row.addEventListener("pointerup", end); row.addEventListener("pointercancel", end);
}
