"use strict";
/* ---------- лист: увеличение и уменьшение щипком, возврат кнопкой «100%» ---------- */
(() => {
  const box = $("score"), paper = $("paper"), MAX = 4;
  let z = 1, start = null;
  const reset = document.createElement("button"); reset.id = "zoomReset"; reset.className = "round"; reset.hidden = true; reset.textContent = "100%"; reset.setAttribute("aria-label", "Вернуть исходный масштаб");
  box.append(reset);
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const set = (k, cx, cy) => { // масштаб меняем так, чтобы точка между пальцами осталась на месте
    k = Math.max(1, Math.min(MAX, k)); if (k < 1.06) k = 1; if (k === z) return;
    const r = box.getBoundingClientRect(), px = cx - r.left + box.scrollLeft, py = cy - r.top + box.scrollTop, f = k / z;
    paper.style.zoom = k === 1 ? "" : k; z = k;
    box.scrollLeft = px * f - (cx - r.left); box.scrollTop = py * f - (cy - r.top);
    reset.hidden = z === 1; box.classList.toggle("zoomed", z !== 1);
  };
  box.addEventListener("touchstart", e => { if (e.touches.length === 2) start = {d:dist(e.touches), z}; else start = null; }, {passive:true});
  box.addEventListener("touchmove", e => {
    if (e.touches.length !== 2 || !start) return;
    e.preventDefault();
    const t = e.touches; set(start.z * dist(t) / start.d, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
  }, {passive:false});
  box.addEventListener("touchend", e => { if (e.touches.length < 2) start = null; }, {passive:true});
  reset.onclick = () => { const r = box.getBoundingClientRect(); set(1, r.left + r.width / 2, r.top + r.height / 2); box.scrollLeft = 0; };
  box.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); set(z * Math.exp(-e.deltaY / 200), e.clientX, e.clientY); }, {passive:false}); // щипок на трекпаде
  window.pianoZoom = {set, get: () => z, reset: reset.onclick};
})();
