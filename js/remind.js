"use strict";
/* ---------- напоминание через календарь телефона и строка «сегодня» на стартовом экране ---------- */
const pad2 = n => String(n).padStart(2, "0");
$("remindTime").value = store("remind-time") || "19:00"; $("remindLen").value = store("remind-len") || "30";
$("remindOpen").onclick = () => { closePanels(); $("remind").hidden = false; };
$("remindClose").onclick = () => $("remind").hidden = true;
function remindIcs(time, minutes){
  const [h, m] = time.split(":").map(Number), now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  if (start < now) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + minutes * 60000);
  const f = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
  const url = location.href.split("#")[0];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Piano Flow//RU", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:pianoflow-daily-${f(start)}@pianoflow`, `DTSTAMP:${f(now)}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`, "RRULE:FREQ=DAILY",
    "SUMMARY:Занятие на пианино", `DESCRIPTION:Откройте Piano Flow: ${url}`, `URL:${url}`,
    "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Время поиграть на пианино", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
$("remindMake").onclick = () => {
  const time = $("remindTime").value || "19:00", len = +$("remindLen").value;
  store("remind-time", time); store("remind-len", String(len));
  download(new Blob([remindIcs(time, len)], {type:"text/calendar"}), "piano-flow-reminder.ics");
  status(`Файл создан: откройте его, и событие каждый день в ${time} появится в календаре.`);
};
// сколько сыграно сегодня и сколько дней подряд выполнялась цель
async function todayLine(){
  const el = $("todayLine"); if (!el) return;
  let sessions = []; try { sessions = await dbDo("sessions", "readonly", s => s.getAll()); } catch { return; }
  if (!sessions.length) { el.textContent = "Сыграйте сегодня, и здесь появится серия занятий."; return; }
  const goal = +(store("goal") || 10), per = new Map();
  for (const s of sessions) per.set(dayKey(s.date), (per.get(dayKey(s.date)) || 0) + s.seconds);
  const ago = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const done = n => (per.get(dayKey(ago(n))) || 0) >= goal * 60;
  let streak = 0; for (let n = done(0) ? 0 : 1; done(n); n++) streak++;
  const today = Math.floor((per.get(dayKey(ago(0))) || 0) / 60);
  const days = word => word % 10 === 1 && word % 100 !== 11 ? "день" : [2, 3, 4].includes(word % 10) && ![12, 13, 14].includes(word % 100) ? "дня" : "дней";
  el.textContent = `Сегодня ${today} из ${goal} мин.` + (streak ? ` Серия: ${streak} ${days(streak)} подряд.` : " Цель на сегодня ещё впереди.");
}
// «Мои записи»: свои треки со звёздами, играть можно как обычную пьесу
async function recordsList(){
  const box = $("myRecords"); if (!box) return;
  let tracks = []; try { tracks = await dbDo("tracks", "readonly", s => s.getAll()); } catch { return; }
  box.textContent = "";
  tracks = tracks.filter(t => !EASY.some(p => t.title === easyTitle(p)) && !LIBRARY.some(p => t.title === p.c + ", «" + p.t + "»")).sort((a, b) => b.saved - a.saved).slice(0, 12);
  if (!tracks.length) return;
  box.append(make("h3", "Мои записи и файлы", "cap"));
  tracks.forEach(t => {
    const best = bestOf(t.title), b = make("button", undefined, "piece");
    b.innerHTML = `<span class="txt"><b></b><span>${best ? "рекорд " + best.points : "ещё не играли"}</span></span>${starsHtml(best?.stars || 0)}`;
    b.querySelector("b").textContent = t.title; b.onclick = () => openTrack(t); box.append(b);
  });
}
function refreshStart(){ todayLine(); recordsList(); }
addEventListener("load", refreshStart);
