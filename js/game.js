"use strict";
/* ---------- очки, звёзды и рекорды за пьесу ---------- */
const STAR = "M12 2.8l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 17l-5.8 3.3 1.4-6.4L2.7 9.5l6.5-.7z";
const starsHtml = (n, big) => `<span class="stars${big ? " big" : ""}">` + [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? "on" : ""}"><path d="${STAR}"/></svg>`).join("") + "</span>";
const bestOf = title => { try { return JSON.parse(store("best-" + title)) || null; } catch { return null; } };
function totalStars(titles){ return titles.reduce((s, t) => s + (bestOf(t)?.stars || 0), 0); }
// звёзды: 1 — сыграно больше 40%, 2 — больше 70%, 3 — не менее 90% и мало лишних нажатий, ритм ровный; с ожиданием максимум 2
function rate(good, total, wrong, spread, waiting){
  const acc = total ? good / total : 0, extra = total ? wrong / total : 0;
  let stars = acc - extra / 2 >= .9 && wrong <= Math.max(2, total * .1) && (spread === undefined || spread < 85) ? 3 : acc - extra / 2 >= .7 ? 2 : acc - extra / 2 >= .4 ? 1 : 0;
  if (waiting) stars = Math.min(stars, 2);
  return stars;
}
function gameDone(good, total, wrong, hits, bars = {}){
  if (!titleNow || !total) return;
  const speed = +$("speed").value, spread = judge(hits).rhythm?.spread;
  const points = Math.max(0, Math.round((good * 100 - wrong * 20) * speed * (waitMode ? .5 : 1)));
  const stars = rate(good, total, wrong, spread, waitMode), old = bestOf(titleNow);
  const record = !old || points > old.points, better = !old || stars > old.stars;
  if (record || better) store("best-" + titleNow, JSON.stringify({points:record ? points : old.points, stars:Math.max(stars, old?.stars || 0), date:Date.now()}));
  if (typeof easyList === "function") easyList();
  if (typeof refreshStart === "function") setTimeout(refreshStart, 300);
  const hardBars = Object.entries(bars).map(([i, c]) => [+i, c]).filter(([i, c]) => c >= 2 && i < measureQ.length).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const box = $("result");
  box.innerHTML = `<h3>${titleNow}</h3>${starsHtml(stars, true)}<p class="pts">${points} очк.</p>` +
    `<p class="small">Верно ${good} из ${total}, лишних нажатий ${wrong}${waiting() ? ". С ожиданием максимум две звезды: третью дают за игру в темпе" : ""}</p>` +
    (old ? `<p class="small">${record ? "Новый рекорд! Прошлый: " : "Рекорд: "}${record ? old.points : old.points} очк., звёзд: ${Math.max(stars, old.stars)}</p>` : `<p class="small">Первый результат записан.</p>`) +
    (verdictLine() ? `<p class="small">${verdictLine()}</p>` : "") + (dynamicsLine(hits) ? `<p class="small">${dynamicsLine(hits)}</p>` : "") + rhythmHtml(hits) +
    (hardBars.length ? `<p class="small">Больше всего ошибок в тактах: ${hardBars.map(b => b[0] + 1).sort((a, b) => a - b).join(", ")}.</p><button id="resHard" class="choice"><svg aria-hidden="true"><use href="#i-target"/></svg><span><b>Потренировать трудные такты</b><span>Медленнее, с ускорением после чистого прохода</span></span></button>` : "") +
    `<div class="row"><button id="resAgain">Ещё раз</button><button id="resClose">Закрыть</button></div>`;
  box.hidden = false;
  $("resClose").onclick = () => box.hidden = true;
  if ($("resHard")) $("resHard").onclick = () => { box.hidden = true; practiceBars(...hardRange(hardBars)); };
  $("resAgain").onclick = () => { box.hidden = true; seek(0); $("play").onclick(); };
}
const waiting = () => waitMode;
const verdictLine = () => lastVerdict;

