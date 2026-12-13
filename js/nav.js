"use strict";
/* ---------- возврат туда, откуда открыли окно ----------
   Если окно открылось вместо другого (меню → История), то кнопка «Закрыть» возвращает прежнее окно,
   а не сразу пианино. Загрузка пьесы окна не возвращает: она их просто закрывает. */
const navOrigin = new Map();
const navVisible = new Set(PANELS.filter(id => !$(id).hidden));
new MutationObserver(records => {
  const shown = [], hid = [];
  for (const id of new Set(records.map(r => r.target.id).filter(id => PANELS.includes(id)))) {
    const now = !$(id).hidden, was = navVisible.has(id);
    if (now && !was) { navVisible.add(id); shown.push(id); } else if (!now && was) { navVisible.delete(id); hid.push(id); }
  }
  for (const id of shown) { const from = hid.find(h => h !== id && h !== "drill"); if (from) navOrigin.set(id, from); else if (!navOrigin.has(id)) navOrigin.set(id, null); }
}).observe(document.body, {subtree:true, attributes:true, attributeFilter:["hidden"]});
document.addEventListener("click", e => {
  const b = e.target.closest("button"), panel = b && b.closest(".panel"); if (!panel || !PANELS.includes(panel.id)) return;
  if (!(b.matches('[aria-label="Закрыть"]') || /Close$/.test(b.id))) return;
  setTimeout(() => {
    const back = navOrigin.get(panel.id); navOrigin.delete(panel.id);
    if (panel.hidden && back && !PANELS.some(id => !$(id).hidden)) $(back).hidden = false;
  }, 0);
});
