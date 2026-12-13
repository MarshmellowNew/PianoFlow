"use strict";
/* ---------- «Сверка»: кадр страницы рядом с распознанными нотами, чтобы быстро найти ошибки ---------- */
let verifySrc = null; // {title, systems:[{img, pw}], geo:[{s, x0, x1}]}: кадры систем и положение тактов на них
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const panel = el("div", "panel"); panel.id = "verify"; panel.hidden = true;
  const head = el("div", "sheethead"), h2 = el("h2", "", "Сверка с оригиналом"), close = el("button", "round", "✕"); close.setAttribute("aria-label", "Закрыть");
  head.append(h2, close);
  const tip = el("p", "gtip", "Коснитесь такта на кадре: ниже увидите его крупно рядом с тем, что прочитало приложение. Коснитесь ноты или паузы в нижнем такте, чтобы поправить её здесь же.");
  const rows = el("div", "vrows"), card = el("div", "vcard"); card.hidden = true;
  panel.append(head, tip, rows, card);
  document.body.append(panel);
  const open = el("button", "round vopen", "Сверка"); open.id = "verifyOpen"; open.hidden = true; open.setAttribute("aria-label", "Сверить с оригиналом");
  $("score").append(open);
  const available = () => !!(verifySrc && verifySrc.title === titleNow && mei);
  setInterval(() => { open.hidden = !available() || $("score").hidden; }, 600);
  let cur = -1, images = [], kit = null;
  const total = () => verifySrc.geo.length;
  const loadImg = s => images[s] || (images[s] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = verifySrc.systems[s].img; }));

  function draw() {
    rows.textContent = ""; images = [];
    verifySrc.systems.forEach((S, s) => {
      const box = el("div", "vsys"), im = el("img"); im.src = S.img; im.alt = "Система " + (s + 1); box.append(im);
      verifySrc.geo.forEach((g, mi) => { if (!g || g.s !== s) return;
        const b = el("button", "vbox"); b.style.left = (g.x0 * 100) + "%"; b.style.width = ((g.x1 - g.x0) * 100) + "%"; b.dataset.m = mi; b.append(el("span", "", String(mi + 1))); b.setAttribute("aria-label", "Такт " + (mi + 1));
        b.onclick = () => show(mi); box.append(b); });
      rows.append(box);
    });
  }
  async function show(mi) {
    const g = verifySrc.geo[mi]; if (!g) return;
    cur = mi; card.hidden = false; card.textContent = "";
    rows.querySelectorAll(".vbox").forEach(b => b.classList.toggle("on", +b.dataset.m === mi));
    const photo = el("canvas", "vphoto"), paper = el("div", "vengr"), nav = el("div", "vnav");
    const prev = el("button", "round", "‹"), next = el("button", "round", "›"), edit = el("button", "tool vedit", "Править"), title = el("div", "vtitle", "Такт " + (mi + 1) + " из " + total());
    prev.setAttribute("aria-label", "Предыдущий такт"); next.setAttribute("aria-label", "Следующий такт");
    prev.onclick = () => nextIdx(-1); next.onclick = () => nextIdx(1); edit.onclick = () => goEdit(mi);
    nav.append(prev, title, next, edit); card.append(nav, photo, paper);
    const im = await loadImg(g.s), S = verifySrc.systems[g.s], f = im.width / S.pw, mg = .6 * (im.height / 6); // поля вокруг такта
    const sx = Math.max(0, g.x0 * im.width - mg), sw = Math.min(im.width - sx, (g.x1 - g.x0) * im.width + 2 * mg);
    photo.width = Math.round(Math.min(900, sw * 2)); photo.height = Math.round(photo.width * im.height / sw);
    photo.getContext("2d").drawImage(im, sx, 0, sw, im.height, 0, 0, photo.width, photo.height);
    try {
      kit ||= new verovio.toolkit();
      kit.setOptions({pageWidth:1400, scale:48, adjustPageHeight:true, header:"none", footer:"none", pageMarginLeft:30, pageMarginRight:30, pageMarginTop:30, pageMarginBottom:30, breaks:"none", svgViewBox:true});
      kit.loadData(mei); kit.select({measureRange:(mi + 1) + "-" + (mi + 1)}); kit.redoLayout();
      paper.innerHTML = kit.renderToSVG(1);
    } catch (e) { paper.textContent = "Не получилось нарисовать такт: " + e.message; }
    // правка прямо здесь: коснитесь ноты или паузы на нарисованном такте, ниже появится панель правки
    paper.querySelectorAll("g.note, g.rest, g.mRest").forEach(n => { n.style.cursor = "pointer"; n.addEventListener("click", ev => { ev.stopPropagation(); if (n.id && typeof select === "function") { select(n.id); markSel(n.id); } }); });
    markSel(typeof selected !== "undefined" ? selected : null);
    prev.disabled = !prevIdx(-1); next.disabled = !prevIdx(1);
    rows.querySelector(".vbox.on")?.scrollIntoView({block:"nearest"});
  }
  const markSel = id => { card.querySelectorAll(".vengr .vsel").forEach(e => e.classList.remove("vsel")); if (id) { const e = card.querySelector(".vengr #" + CSS.escape(id)); if (e) e.classList.add("vsel"); } };
  // когда в панели правки что-то поменялось, перерисовываем такт и держим карточку над панелью правки
  const ed = $("editor");
  const sync = () => { panel.classList.toggle("edit", !panel.hidden && !ed.hidden); document.body.classList.toggle("verifying", !panel.hidden); document.documentElement.style.setProperty("--edh", (ed.hidden ? 0 : ed.offsetHeight) + "px"); };
  new MutationObserver(sync).observe(ed, {attributes:true, attributeFilter:["hidden", "class"]}); new ResizeObserver(sync).observe(ed);
  const _apply = applyEdit;
  applyEdit = async function (...a) { const r = await _apply.apply(this, a); if (!panel.hidden && cur >= 0) { await show(cur); sync(); } return r; };
  const prevIdx = d => { for (let i = cur + d; i >= 0 && i < total(); i += d) if (verifySrc.geo[i]) return i; return null; };
  const nextIdx = d => { const i = prevIdx(d); if (i !== null) show(i); };
  function goEdit(mi) {
    panel.hidden = true; sync();
    if ($("score").hidden && $("view2")) $("view2").click();
    setTimeout(() => {
      const m = [...xmlDoc(mei).getElementsByTagName("measure")][mi], n = m && m.getElementsByTagName("note")[0] || m?.getElementsByTagName("rest")[0], id = n && n.getAttribute("xml:id");
      if (id && typeof select === "function") { select(id); document.getElementById(id)?.scrollIntoView({block:"center"}); }
    }, 300);
  }
  open.onclick = () => { if (!available()) return; closePanels(); panel.hidden = false; panel.scrollTop = 0; card.hidden = true; draw(); const first = verifySrc.geo.findIndex(Boolean); if (first >= 0) show(first); };
  close.onclick = () => { panel.hidden = true; sync(); };
})();
