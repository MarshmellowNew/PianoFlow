// «Из фото» и «из PDF»: ноты с фотографии или скана печатных нот (бета). Можно выбрать несколько страниц и поставить их по порядку
let photoPages = []; // {name, url, get: () => Promise<ImageData>}
const photoFree = () => { photoPages.forEach(p => p.url.startsWith("blob:") && URL.revokeObjectURL(p.url)); photoPages = []; };
let pdfLib = null;
function loadPdfJs() {
  if (pdfLib) return pdfLib;
  return pdfLib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/pdf.min.js"; s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js"; ok(pdfjsLib); }; s.onerror = () => { pdfLib = null; no(Error("не загрузился модуль PDF")); }; document.head.append(s); });
}
async function pdfPages(f) {
  const lib = await loadPdfJs(), doc = await lib.getDocument({data:await f.arrayBuffer()}).promise, out = [], n = Math.min(doc.numPages, 12);
  for (let i = 1; i <= n; i++) {
    const page = await doc.getPage(i), v1 = page.getViewport({scale:1}), k = 2600 / Math.max(v1.width, v1.height), vp = page.getViewport({scale:k});
    const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const cx = cv.getContext("2d", {willReadFrequently:true}); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
    await page.render({canvasContext:cx, viewport:vp}).promise;
    const th = document.createElement("canvas"); th.width = 96; th.height = Math.round(96 * cv.height / cv.width); th.getContext("2d").drawImage(cv, 0, 0, th.width, th.height);
    const img = cx.getImageData(0, 0, cv.width, cv.height);
    out.push({name:f.name.replace(/\.pdf$/i, "") + ", стр. " + i, url:th.toDataURL("image/jpeg", .7), get:async () => img});
  }
  return out;
}
$("photoOpen").onclick = () => { photoFree(); $("photoFile").click(); };
$("photoMore").onclick = () => $("photoFile").click();
$("photoCancel").onclick = () => { photoFree(); $("photoSet").hidden = true; };
function photoDraw() {
  const box = $("photoList"); box.textContent = "";
  photoPages.forEach((p, i) => {
    const it = document.createElement("div"); it.className = "it";
    const im = document.createElement("img"); im.src = p.url; im.alt = "";
    const nm = document.createElement("div"); nm.className = "nm" + (p.name.length > 60 ? " xlong" : p.name.length > 32 ? " long" : ""); nm.textContent = (i + 1) + ". " + p.name; nm.title = p.name;
    const mk = (t, label, on, off) => { const b = document.createElement("button"); b.textContent = t; b.setAttribute("aria-label", label); b.disabled = off; b.onclick = on; return b; };
    const mv = d => () => { const j = i + d; [photoPages[i], photoPages[j]] = [photoPages[j], photoPages[i]]; photoDraw(); };
    it.append(im, nm, mk("↑", "Выше", mv(-1), i === 0), mk("↓", "Ниже", mv(1), i === photoPages.length - 1), mk("✕", "Убрать", () => { p.url.startsWith("blob:") && URL.revokeObjectURL(p.url); photoPages.splice(i, 1); photoPages.length ? photoDraw() : ($("photoSet").hidden = true); }, false));
    box.append(it);
  });
}
$("photoFile").onchange = async ev => {
  const fs = [...ev.target.files]; ev.target.value = ""; if (!fs.length) return;
  fs.sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric:true}));
  $("start").hidden = true; $("settings").hidden = true;
  for (const f of fs) {
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
      try { status("Открываю PDF…"); photoPages.push(...await pdfPages(f)); } catch (e) { status("PDF не открылся: " + e.message); }
    } else photoPages.push({name:f.name, url:URL.createObjectURL(f), get:() => photoImage(f)});
  }
  if (!photoPages.length) { $("start").hidden = false; return; }
  photoDraw(); $("photoSet").hidden = false;
};
async function photoImage(f) {
  const bmp = await createImageBitmap(f), k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const cx = cv.getContext("2d", {willReadFrequently:true}); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
  return cx.getImageData(0, 0, cv.width, cv.height);
}
$("photoGo").onclick = async () => {
  const pages = photoPages.slice(); if (!pages.length) return;
  $("photoSet").hidden = true; stop();
  try {
    status("Читаю ноты… " + (pages.length > 1 ? pages.length + " стр." : ""));
    await new Promise(r => setTimeout(r, 50));
    const imgs = []; for (const p of pages) imgs.push(await p.get());
    const list = pages.length === 1 ? OMR.fromImageData(imgs[0]) : OMR.fromPages(imgs);
    photoFree();
    if (!list.length) { $("start").hidden = false; return status("Нот не нашлось. Нужна печатная партитура, снятая ровно и при хорошем свете."); }
    const name = pages[0].name.replace(/\.[^.]+$/, "") + " (с фото, проверьте ноты)";
    // лист строим со знаками повтора; падающие ноты повторяются сами
    const meta0 = list.meta || {num:4, den:4, sf:0}, marks = (list.flags || []).filter(f => f && (f.sr || f.er || f.volta)).length;
    let ok = false;
    const keyChange = new Set((list.flags || []).map(f => f?.key).filter(k => k !== undefined)).size > 1;
    if (list.flags) {
      const src = (list.base || list).map(e => ({...e, right:e.track === 0}));
      ok = await openScore(buildMei(src, {...meta0, flags:list.flags}), name, false);
    }
    verifySrc = ok ? buildVerify(list, name) : null;
    if (ok) { recorded = notes; saveTrack(); }
    else { load(list.base || list, name); recorded = notes; saveTrack(); }
    const rep = list.info?.repeats || list.expanded || 0;
    status(`Нашёл нот: ${list.length}.` + (rep ? ` Повторы: ${marks ? "знаки на листе, играются дважды" : "развёрнуты"} (+${rep} тактов).` : "") + " Это бета: сверьте с листом и поправьте в редакторе.");
  } catch (e) { $("start").hidden = false; status("Не получилось прочитать: " + e.message); }
};

// кадры систем и положение тактов на них: нужны для режима «Сверка»
function buildVerify(list, title) {
  if (!list.geo || !list.procs) return null;
  const keys = new Map(), systems = [], geo = [];
  list.geo.forEach((g, mi) => {
    if (!g) return;
    const k = g.page + ":" + Math.round(g.y0); let s = keys.get(k);
    if (s === undefined) {
      const P = list.procs[g.page], y0 = Math.max(0, Math.floor(g.y0)), y1 = Math.min(P.h, Math.ceil(g.y1)), hh = y1 - y0; if (hh < 8) return;
      const full = document.createElement("canvas"); full.width = P.w; full.height = hh; const id = full.getContext("2d").createImageData(P.w, hh);
      for (let i = 0; i < P.w * hh; i++) { const v = P.g[y0 * P.w + i]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      full.getContext("2d").putImageData(id, 0, 0);
      const W = Math.min(1100, P.w), cv = document.createElement("canvas"); cv.width = W; cv.height = Math.max(1, Math.round(hh * W / P.w)); cv.getContext("2d").drawImage(full, 0, 0, cv.width, cv.height);
      s = systems.push({img:cv.toDataURL("image/jpeg", .72), pw:P.w}) - 1; keys.set(k, s);
    }
    geo[mi] = {s, x0:g.x0 / systems[s].pw, x1:g.x1 / systems[s].pw};
  });
  return systems.length ? {title, systems, geo} : null;
}
