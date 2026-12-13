"use strict";
/* ---------- редактор: правки меняют и лист, и падающие ноты ---------- */
function select(id){
  $("paper").querySelectorAll(".sel").forEach(e => e.classList.remove("sel"));
  const el = id && $("paper").querySelector("#" + CSS.escape(id));
  selected = el ? id : null; el?.classList.add("sel");
  $("editor").hidden = !selected && !history_.length && !document.body.classList.contains("editing");
  $("editor").classList.toggle("idle", !selected);
  const isRest = !!el?.classList.contains("rest"); $("editor").classList.toggle("restsel", isRest);
  if (el) { const st = el.closest(".staff"); addOct = [...$("paper").querySelectorAll(".system .staff")].indexOf(st) % 2 ? 3 : 4; if (!isRest) { try { const p = tk.getMIDIValuesForElement(id).pitch; addOct = Math.floor(p / 12) - 1; } catch (_) {} } if (typeof restOctShow === "function") restOctShow(); const b = el.getBoundingClientRect(), edTop = $("editor").getBoundingClientRect().top; if (b.bottom > edTop - 12 || b.top < 80) $("score").scrollBy({top:b.top - Math.max(120, edTop / 2.5), behavior:"smooth"}); }
}
let addOct = 4, addAcc = null, addDur = 0, nextRest = -1, nextNote = -1;
function edit(action, value){
  if (!selected) return;
  const doc = xmlDoc(mei), all = [...doc.getElementsByTagName("*")], el = all.find(e => xid(e) === selected);
  if (!el) return;
  const make = (tag, attrs) => { const e = doc.createElementNS(el.namespaceURI, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const chord = el.parentElement.localName === "chord" ? el.parentElement : null, holder = chord || el;
  const measure = el.closest("measure"), staffN = el.closest("staff").getAttribute("n");
  const info = tk.getMIDIValuesForElement(selected);
  const setPitch = (note, midi, prefer) => {
    const p = spell(midi, meta.sf, prefer);
    ["accid","accid.ges","oct.ges","pname.ges"].forEach(a => note.removeAttribute(a));
    [...note.getElementsByTagName("accid")].forEach(a => a.remove());
    note.setAttribute("pname", p.pname); note.setAttribute("oct", p.oct);
    if (p.shown) note.setAttribute("accid", p.alter > 0 ? "s" : p.alter < 0 ? "f" : "n");
  };
  if (action === "pitch") {
    const target = info.pitch + value; if (target < LOW || target > HIGH) return;
    // ноты, связанные лигой, меняются вместе
    const chain = new Set([selected]), ties = [...doc.getElementsByTagName("tie")];
    for (let k = 0; k < 4; k++) ties.forEach(t => { const a = t.getAttribute("startid")?.slice(1), b = t.getAttribute("endid")?.slice(1); if (chain.has(a) || chain.has(b)) { chain.add(a); chain.add(b); } });
    all.filter(e => chain.has(xid(e))).forEach(e => setPitch(e, target, value));
  }
  if (action === "delete") {
    [...doc.getElementsByTagName("tie"), ...doc.getElementsByTagName("slur")].forEach(t => { if ([t.getAttribute("startid"), t.getAttribute("endid")].includes("#" + selected)) t.remove(); });
    if (chord && chord.getElementsByTagName("note").length > 1) el.remove();
    else if (el.localName === "rest") { // пауза убирается совсем; такт становится короче
      const layer = el.parentElement; el.remove();
      if (!layer.querySelector("note, chord, rest, mRest")) layer.append(make("mRest", {}));
    } else { const rest = make("rest", {dur:holder.getAttribute("dur") || "4"}); if (holder.getAttribute("dots")) rest.setAttribute("dots", holder.getAttribute("dots")); holder.replaceWith(rest); }
    selected = null;
  }
  if (action === "put") { // вписать ноту: заменить выбранное или вставить после него
    const isRest = el.localName === "rest", rv = d => 32 / d, valOf = x => rv(+x.getAttribute("dur") || 4) * (x.getAttribute("dots") ? 1.5 : 1);
    const L = "cdefgab".indexOf(value), base = [0, 2, 4, 5, 7, 9, 11][L], sf = meta.sf || 0;
    const flats = ["b", "e", "a", "d", "g", "c", "f"], sharps = ["f", "c", "g", "d", "a", "e", "b"];
    const keyAlt = sf < 0 ? (flats.slice(0, -sf).includes(value) ? -1 : 0) : (sharps.slice(0, sf).includes(value) ? 1 : 0);
    const alt = addAcc === null ? keyAlt : addAcc, midi = 12 * (addOct + 1) + base + alt;
    if (addMode === "chord" && !isRest) { // добавить звук в аккорд к выбранной ноте
      const nn = make("note", {}); setPitch(nn, midi, alt);
      if (chord) chord.append(nn);
      else { const ch = make("chord", {dur:el.getAttribute("dur") || "4"}); if (el.getAttribute("dots")) ch.setAttribute("dots", el.getAttribute("dots")); el.removeAttribute("dur"); el.removeAttribute("dots"); el.before(ch); ch.append(el, nn); }
      selected = null;
    } else if (addMode === "insert") {
      const note = make("note", {dur:String(addDur || +holder.getAttribute("dur") || 4)}); setPitch(note, midi, alt);
      holder.after(note); selected = null; nextNote = [...doc.getElementsByTagName("note")].indexOf(note);
    } else if (chord || (!isRest && !addDur)) { setPitch(el, midi, alt); selected = null; }
    else {
      const full = valOf(el), at = isRest ? [...doc.getElementsByTagName("rest")].indexOf(el) : -1;
      const nd = addDur || +el.getAttribute("dur") || 4, dots = !addDur && el.getAttribute("dots") ? "1" : null, want = rv(nd) * (dots ? 1.5 : 1);
      const note = isRest || !addDur ? make("note", {dur:String(nd)}) : el; if (dots) note.setAttribute("dots", dots);
      if (note === el) { el.setAttribute("dur", String(nd)); el.removeAttribute("dots"); }
      setPitch(note, midi, alt);
      const fill = (after, n) => { let a = after; for (const u of [32, 16, 8, 4, 2, 1]) while (n >= u) { const r = make("rest", {dur:String(32 / u)}); a.after(r); a = r; n -= u; } };
      if (note !== el) el.replaceWith(note);
      if (want < full) fill(note, full - want);
      else if (want > full) { let need = want - full, nx = note.nextElementSibling; while (need > 0 && nx && nx.localName === "rest") { const v = valOf(nx), nn = nx.nextElementSibling; if (v <= need) { need -= v; nx.remove(); } else { const left = v - need; nx.remove(); fill(note, left); need = 0; } nx = nn; } }
      selected = null; nextRest = at;
    }
  }
  if (action === "add") {
    const note = make("note", {}); setPitch(note, Math.min(HIGH, info.pitch + 4), meta.sf);
    if (chord) chord.append(note);
    else { const c = make("chord", {dur:el.getAttribute("dur") || "4"}); if (el.getAttribute("dots")) c.setAttribute("dots", el.getAttribute("dots")); el.replaceWith(c); el.removeAttribute("dur"); el.removeAttribute("dots"); el.removeAttribute("dur.ppq"); c.append(el, note); }
  }
  if (action === "shorter" || action === "longer") {
    const d = +holder.getAttribute("dur"); if (!d) return status("Эту длительность изменить нельзя.");
    const dots = holder.getAttribute("dots");
    holder.removeAttribute("dur.ppq"); holder.querySelectorAll("[*|id]").forEach(n => n.removeAttribute("dur.ppq"));
    if (action === "shorter") {
      if (d >= 32) return;
      holder.setAttribute("dur", d * 2); const rest = make("rest", {dur:d * 2}); if (dots) rest.setAttribute("dots", dots); holder.after(rest);
    } else {
      if (d <= 1) return status("Длиннее целой нельзя.");
      // забираем время у следующих пауз; если пауз не хватает, нота всё равно удлиняется (такт станет длиннее нормы)
      const val = x => 32 / (+x.getAttribute("dur") || 4) * (x.getAttribute("dots") ? 1.5 : 1), fillR = (after, n) => { let a = after; for (const u of [32, 16, 8, 4, 2, 1]) while (n >= u) { const r = make("rest", {dur:String(32 / u)}); a.after(r); a = r; n -= u; } };
      let need = val(holder) * (dots ? 1 : 1); need = 32 / (d / 2) * (dots ? 1.5 : 1) - val(holder);
      let nx = holder.nextElementSibling;
      while (need > 0 && nx && nx.localName === "rest") { const v = val(nx), nn = nx.nextElementSibling; nx.remove(); if (v <= need) need -= v; else { fillR(holder, v - need); need = 0; } nx = nn; }
      holder.setAttribute("dur", d / 2);
      if (need > 0) status("Нет пауз после ноты: такт стал длиннее нормы, лишнее подсветится.");
    }
  }
  if (action === "dot") {
    const d = +holder.getAttribute("dur"); if (!d || d >= 32) return status("Точку здесь поставить нельзя.");
    const had = !!holder.getAttribute("dots"), unit = 32 / d / 2; let need = unit;
    const fill = (after, n) => { let a = after; for (const u of [32, 16, 8, 4, 2, 1]) while (n >= u) { const r = make("rest", {dur:String(32 / u)}); a.after(r); a = r; n -= u; } };
    holder.removeAttribute("dur.ppq"); holder.querySelectorAll("[*|id]").forEach(n => n.removeAttribute("dur.ppq"));
    if (had) { holder.removeAttribute("dots"); fill(holder, unit); }
    else {
      let nx = holder.nextElementSibling; const gone = [];
      while (need > 0 && nx && nx.localName === "rest") { const v = 32 / (+nx.getAttribute("dur") || 4) * (nx.getAttribute("dots") ? 1.5 : 1); gone.push(nx); if (v <= need) need -= v; else { need = -(v - need); break; } nx = nx.nextElementSibling; }
      gone.forEach(r => r.remove()); holder.setAttribute("dots", "1");
      if (need > 0) status("Нет пауз после ноты: такт стал длиннее нормы, лишнее подсветится.");
      if (need < 0) fill(holder, -need);
    }
  }
  if (action === "tie") {
    const mine = [...doc.getElementsByTagName("tie")].filter(t => t.getAttribute("startid") === "#" + selected);
    if (mine.length) mine.forEach(t => t.remove());
    else {
      const info2 = tk.getMIDIValuesForElement(selected), notesIn = [...doc.getElementsByTagName("note")].filter(n => n.closest("staff")?.getAttribute("n") === staffN && n.closest("layer")?.getAttribute("n") === el.closest("layer")?.getAttribute("n"));
      const at = notesIn.indexOf(el), nx = notesIn[at + 1];
      if (!nx || tk.getMIDIValuesForElement(xid(nx)).pitch !== info2.pitch) return status("Лига ставится на следующую ноту той же высоты.");
      measure.append(make("tie", {startid:"#" + selected, endid:"#" + xid(nx), staff:staffN}));
    }
  }
  if (action === "stacc") {
    const has = el.getAttribute("artic") === "stacc" || [...el.getElementsByTagName("artic")].length;
    [...el.getElementsByTagName("artic")].forEach(a => a.remove());
    has ? el.removeAttribute("artic") : el.setAttribute("artic", "stacc");
  }
  if (action === "dynam") {
    [...measure.getElementsByTagName("dynam")].filter(d => d.getAttribute("startid") === "#" + selected).forEach(d => d.remove());
    const d = make("dynam", {startid:"#" + selected, staff:staffN, place:"below"}); d.textContent = value; measure.append(d);
  }
  if (action === "hairpin") {
    const same = [...[...measure.getElementsByTagName("staff")].find(s => s.getAttribute("n") === staffN).getElementsByTagName("note")];
    const end = same.at(-1); if (end === el) return status("Выберите ноту не в самом конце такта.");
    measure.append(make("hairpin", {startid:"#" + selected, endid:"#" + xid(end), form:value, staff:staffN, place:"below"}));
  }
  if (action === "finger") {
    [...measure.getElementsByTagName("fing")].filter(f => f.getAttribute("startid") === "#" + selected).forEach(f => f.remove());
    if (value) { const f = make("fing", {startid:"#" + selected, staff:staffN, place:staffN === "1" ? "above" : "below"}); f.textContent = value; measure.append(f); }
  }
  if (action === "bar") {
    const toggle = (a, v) => { if (measure.getAttribute(a) === v) measure.removeAttribute(a); else measure.setAttribute(a, v); };
    if (value === "rptstart") toggle("left", "rptstart");
    else if (value === "rptend") toggle("right", "rptend");
    else if (value === "end") toggle("right", "end");
    else if (value === "dbl") toggle("right", "dbl");
    else {
      const n = value === "v1" ? "1" : "2", host = measure.parentElement;
      if (host.localName === "ending") {
        const same = host.getAttribute("n") === n;
        if (same) { while (host.firstChild) host.before(host.firstChild); host.remove(); }
        else host.setAttribute("n", n);
      } else {
        const prev = measure.previousElementSibling;
        if (prev?.localName === "ending" && prev.getAttribute("n") === n) prev.append(measure);
        else { const en = make("ending", {n}); measure.before(en); en.append(measure); }
      }
    }
  }
  if (action === "ferm") {
    const mine = [...doc.getElementsByTagName("fermata")].filter(f => f.getAttribute("startid") === "#" + selected);
    if (mine.length) mine.forEach(f => f.remove()); else measure.append(make("fermata", {startid:"#" + selected, place:"above"}));
  }
  if (action === "key") {
    const sf = +value, ms = [...doc.getElementsByTagName("measure")], at = ms.indexOf(measure);
    const sigOf = m => { let p = m.previousElementSibling; if (!p && m.parentElement.localName === "ending") p = m.parentElement.previousElementSibling; return p?.localName === "scoreDef" && p.getAttribute("keysig") ? p : null; };
    let end = ms.length; for (let i = at + 1; i < ms.length; i++) if (sigOf(ms[i])) { end = i; break; }
    // высота нот не должна измениться: запоминаем её до правки и переписываем знаки под новую тональность
    const todo = []; for (let i = at; i < end; i++) for (const n of ms[i].getElementsByTagName("note")) { const id = xid(n); if (id) { try { todo.push([n, tk.getMIDIValuesForElement(id).pitch]); } catch (_) {} } }
    const str = s => s === 0 ? "0" : Math.abs(s) + (s > 0 ? "s" : "f");
    if (at === 0) { const sd = doc.getElementsByTagName("scoreDef")[0]; sd.setAttribute("keysig", str(sf)); [...sd.getElementsByTagName("keySig")].forEach(k => k.remove()); [...sd.getElementsByTagName("staffDef")].forEach(d => { d.removeAttribute("keysig"); d.removeAttribute("key.sig"); }); }
    else { const sd = sigOf(measure) || make("scoreDef", {}); sd.setAttribute("keysig", str(sf)); if (!sd.parentElement) (measure.parentElement.localName === "ending" && !measure.previousElementSibling ? measure.parentElement : measure).before(sd); }
    for (const [n, midi] of todo) { const p = spell(midi, sf, sf); ["accid", "accid.ges", "oct.ges", "pname.ges"].forEach(a => n.removeAttribute(a)); [...n.getElementsByTagName("accid")].forEach(a => a.remove()); n.setAttribute("pname", p.pname); n.setAttribute("oct", p.oct); if (p.shown) n.setAttribute("accid", p.alter > 0 ? "s" : p.alter < 0 ? "f" : "n"); }
    if (at === 0) meta.sf = sf;
  }
  history_.push(mei); applyEdit(new XMLSerializer().serializeToString(doc));
}
async function applyEdit(text){
  try { text = autoBeam(text); } catch (_) {}
  mei = text; const keep = pos, scroll = $("score").scrollTop, list = readScore();
  mei = tk.getMEI(); recorded = [];
  overflow = overflowList(mei);
  load(list, titleNow, true); seek(Math.min(keep, duration)); autoSave();
  await renderScore(); $("score").scrollTop = scroll; markOverflow();
  if (nextNote >= 0) { const n = $("paper").querySelectorAll("g.note")[nextNote]; nextNote = -1; if (n) select(n.id); }
  if (nextRest >= 0) { const r = $("paper").querySelectorAll("g.rest")[nextRest]; nextRest = -1; if (r && document.body.classList.contains("editing")) select(r.id); }
}
// пальцем легко промахнуться по пустой середине ноты, поэтому берём ближайшую
$("paper").onclick = e => {
  let best = e.target.closest("g.note, g.rest"), dist = 22;
  if (!best) for (const head of $("paper").querySelectorAll("g.note .notehead")) {
    const r = head.getBoundingClientRect(), d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
    if (d < dist) { dist = d; best = head.closest("g.note"); }
  }
  if (!best) for (const r of $("paper").querySelectorAll("g.rest")) { const b = r.getBoundingClientRect(), d = Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2); if (d < 30 && d < dist + 8) { dist = d; best = r; } }
  select(best ? best.id : null);
};
$("editor").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.edit) edit(b.dataset.edit, isNaN(b.dataset.value) ? b.dataset.value : +b.dataset.value);
};
$("edDyn").onchange = e => { if (e.target.value) edit("dynam", e.target.value); e.target.value = ""; };
$("edFinger").onchange = e => { if (e.target.value !== "") edit("finger", +e.target.value); e.target.value = ""; };
$("undo").onclick = () => { if (history_.length) { selected = null; applyEdit(history_.pop()); } };
$("edClose").onclick = () => { select(null); $("editor").hidden = true; };
$("saveScore").onclick = () => {
  if (!canFinish()) return;
  if (!notes.length) return status("Пока нечего сохранять.");
  download(new Blob([mei || buildMei(notes, meta)], {type:"application/xml"}), "piano-flow.mei");
};
$("saveXml").onclick = () => {
  if (!canFinish()) return;
  if (!notes.length) return status("Пока нечего сохранять.");
  try {
    const name = (titleNow || "piano-flow").replace(/\.(mid|midi|mxl|xml|musicxml|mei)$/i, "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60) || "piano-flow";
    download(new Blob([meiToMusicXml(mei || buildMei(notes, meta), titleNow)], {type:"application/vnd.recordare.musicxml+xml"}), name + ".musicxml");
    status("MusicXML сохранён. Динамика и пальцы в файл не попадают.");
  } catch (err) { status("Не получилось собрать MusicXML: " + err.message); }
};
$("view2").onclick = () => {
  const show = $("score").hidden; $("score").hidden = !show; $("start").hidden = true;
  setButton("view2", show ? "keys" : "score", show ? "Падающие" : "Ноты"); $("view2").classList.toggle("on", show);
  if (!show) { $("editor").hidden = true; } else if (!drawn) renderScore();
};
$("print").onclick = async () => {
  if (!notes.length) return status("Сначала выберите пьесу или запишите игру.");
  if ($("score").hidden) $("view2").onclick();
  if (!drawn || !marks.length) await renderScore();
  $("settings").hidden = true; setTimeout(() => print(), 200);
};
// для печати раскладываем ноты по листам A4, потом возвращаем экранный вид
addEventListener("beforeprint", () => {
  if (!tk || !mei) return;
  tk.setOptions({pageWidth:2100, pageHeight:2970, scale:40, adjustPageHeight:false, breaks:"auto"});
  tk.loadData(mei);
  $("score").hidden = false;
  $("paper").innerHTML = Array.from({length:tk.getPageCount()}, (_, i) => tk.renderToSVG(i + 1)).join("");
});
addEventListener("afterprint", () => { drawn = false; if ($("view2").classList.contains("on")) renderScore(); else $("score").hidden = true; });
let resizing, lastWidth = innerWidth;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(() => { if (innerWidth === lastWidth) return; lastWidth = innerWidth; drawn = false; if (!$("score").hidden) renderScore(); }, 300); });

// режим правки: убираем клавиатуру и верхние элементы, лист занимает весь экран, панель правки внизу
(() => {
  const ed = $("editor"), go = document.createElement("button"), done = document.createElement("button"), hint = document.createElement("span");
  go.id = "editFull"; go.className = "ed-always"; go.textContent = "⤢ На весь экран"; go.title = "Убрать клавиатуру и верхнюю панель";
  done.id = "editDone"; done.textContent = "Готово"; done.hidden = true; done.setAttribute("aria-label", "Выйти из режима правки");
  hint.id = "editHint"; hint.textContent = "Коснитесь паузы или ноты";
  const pl = document.createElement("button"); pl.id = "editPlay"; pl.className = "ed-always"; pl.textContent = "▶ Слушать"; pl.onclick = () => $("play").click();
  const lg = document.querySelector('#editor [data-edit="longer"]');
  for (const [act, t, ttl] of [["dot", "• Точка", "Точка у ноты: удлиняет на половину"], ["tie", "⁀ Лига", "Лига на следующую ноту той же высоты"]]) { const b = document.createElement("button"); b.className = "ed"; b.dataset.edit = act; b.dataset.value = "0"; b.title = ttl; b.textContent = t; lg.after(b); }
  { const hd = document.createElement("span"); hd.className = "barHead ed rok"; hd.textContent = "Такт:"; let at = lg; at = ed.lastElementChild;
    for (const [v, t, ttl] of [["rptstart", "𝄆 Повтор с", "Знак повтора в начале такта"], ["rptend", "Повтор до 𝄇", "Знак повтора в конце такта"], ["v1", "1.", "Первая концовка (играется в первый раз)"], ["v2", "2.", "Вторая концовка (играется во второй раз)"], ["end", "Конец", "Конечная двойная черта"]]) {
      const b = document.createElement("button"); b.className = "ed rok"; b.dataset.edit = "bar"; b.dataset.value = v; b.title = ttl; b.textContent = t; if (!hd.isConnected) ed.insertBefore(hd, $("undo")); ed.insertBefore(b, $("undo")); } }
  { const sel = document.createElement("select"); sel.id = "edKey"; sel.className = "ed rok"; sel.setAttribute("aria-label", "Тональность с этого такта");
    sel.innerHTML = '<option value="">Тональность</option>' + Array.from({length:15}, (_, i) => { const s = i - 7; return `<option value="${s}">${s === 0 ? "Без знаков" : Math.abs(s) + (s > 0 ? " ♯" : " ♭")}</option>`; }).join("");
    sel.onchange = () => { if (sel.value !== "") edit("key", sel.value); sel.value = ""; }; ed.insertBefore(sel, $("undo")); }
  const ss = document.createElement("span"); ss.id = "saveState"; ss.className = "ed-always"; ss.setAttribute("aria-live", "polite");
  ed.prepend(ss); ed.prepend(pl); ed.prepend(go); ed.append(hint); document.body.append(done);
  const set = on => { document.body.classList.toggle("editing", on); done.hidden = !on; go.hidden = on; if (on) { $("settings").hidden = true; ed.hidden = false; } else ed.hidden = !selected && !history_.length; ed.classList.toggle("idle", !selected); };
  go.onclick = () => set(true); done.onclick = () => { if (canFinish()) set(false); };
})();

// ввод нот: выбрали паузу или ноту → буква, знак, длительность. «Заменить» меняет выбранное, «Вставить» ставит новую ноту после него
let restOctShow = null, addMode = "replace";
(() => {
  const ed = $("editor"), box = document.createElement("div"); box.id = "restPick";
  const row = cls => { const r = document.createElement("div"); r.className = "prow " + cls; box.append(r); return r; };
  const names = [["c", "До"], ["d", "Ре"], ["e", "Ми"], ["f", "Фа"], ["g", "Соль"], ["a", "Ля"], ["b", "Си"]];
  const r1 = row("letters"), r2 = row("opts"), r3 = row("ctl");
  for (const [k, t] of names) { const b = document.createElement("button"); b.textContent = t; b.dataset.edit = "put"; b.dataset.value = k; b.setAttribute("aria-label", "Нота " + t); r1.append(b); }
  const refresh = () => box.querySelectorAll(".opt").forEach(x => x.classList.toggle("on", x._on()));
  const tog = (parent, label, aria, get, set) => { const b = document.createElement("button"); b.textContent = label; b.setAttribute("aria-label", aria); b.className = "opt"; b.onclick = ev => { ev.stopPropagation(); set(); refresh(); }; b._on = get; parent.append(b); return b; };
  for (const [t, a, v] of [["♯", "Диез", 1], ["♮", "Бекар", 0], ["♭", "Бемоль", -1]]) tog(r2, t, a, () => addAcc === v, () => { addAcc = addAcc === v ? null : v; });
  // значки длительностей рисуем сами (в шрифтах телефона нет нужных символов)
  const noteSvg = v => { const hollow = v <= 2, stem = v >= 2, flags = v >= 8 ? (v === 8 ? 1 : 2) : 0;
    let s = `<svg viewBox="0 0 24 30" width="22" height="26" aria-hidden="true"><ellipse cx="9" cy="23" rx="5.6" ry="4" transform="rotate(-20 9 23)" ${hollow ? 'fill="none" stroke="currentColor" stroke-width="1.8"' : 'fill="currentColor"'}/>`;
    if (v === 1) s = s.replace('rx="5.6" ry="4"', 'rx="6.5" ry="4.2"');
    if (stem) s += '<line x1="14.2" y1="22" x2="14.2" y2="3" stroke="currentColor" stroke-width="1.8"/>';
    for (let i = 0; i < flags; i++) s += `<path d="M14.2 ${3 + i * 5} q7 4 4 11" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
    return s + "</svg>"; };
  for (const [t, a, v] of [["1", "Целая", 1], ["1/2", "Половинная", 2], ["1/4", "Четверть", 4], ["1/8", "Восьмая", 8], ["1/16", "Шестнадцатая", 16]]) { const b = tog(r2, t, a, () => addDur === v, () => { addDur = addDur === v ? 0 : v; }); b.innerHTML = noteSvg(v) + "<small>" + t + "</small>"; b.classList.add("dur"); }
  const oct = document.createElement("span"); oct.id = "putOct";
  const step = d => { const b = document.createElement("button"); b.textContent = d > 0 ? "8↑" : "8↓"; b.setAttribute("aria-label", d > 0 ? "Октава выше" : "Октава ниже"); b.onclick = ev => { ev.stopPropagation(); addOct = Math.max(1, Math.min(7, addOct + d)); restOctShow(); }; return b; };
  restOctShow = () => { oct.textContent = "окт. " + addOct; refresh(); };
  r3.append(step(-1), oct, step(1));
  tog(r3, "Заменить", "Заменить выбранное", () => addMode === "replace", () => { addMode = "replace"; });
  tog(r3, "Вставить", "Вставить после выбранного", () => addMode === "insert", () => { addMode = "insert"; });
  tog(r3, "Аккорд", "Добавить звук в аккорд", () => addMode === "chord", () => { addMode = "chord"; });
  ed.append(box); restOctShow();
  ed.querySelectorAll('[data-edit="shorter"],[data-edit="longer"]').forEach(b => b.classList.add("rok"));
})();

// новая пустая пьеса: 8 тактов пауз на двух нотоносцах; ноты вписываются через «Вписать ноту»
$("newPiece").onclick = async () => {
  stop(); $("start").hidden = true; $("settings").hidden = true;
  const seed = []; for (let i = 0; i < 8; i++) { seed.push({n:72, v:80, track:0, q:i * 4, qe:i * 4 + 4, start:i * 2, end:i * 2 + 2}); seed.push({n:48, v:80, track:1, q:i * 4, qe:i * 4 + 4, start:i * 2, end:i * 2 + 2}); }
  seed.meta = {num:4, den:4, sf:0};
  load(seed, "Новая пьеса"); if ($("score").hidden) $("view2").click();
  await renderScore();
  const doc = xmlDoc(mei);
  [...doc.getElementsByTagName("tie"), ...doc.getElementsByTagName("slur"), ...doc.getElementsByTagName("dynam"), ...doc.getElementsByTagName("hairpin")].forEach(t => t.remove());
  [...doc.getElementsByTagName("note")].forEach(n => { const r = doc.createElementNS(n.namespaceURI, "rest"); r.setAttribute("dur", "1"); (n.parentElement.localName === "chord" ? n.parentElement : n).replaceWith(r); });
  [...doc.getElementsByTagName("rest")].forEach(r => { r.removeAttribute("xml:id"); });
  history_ = []; await applyEdit(new XMLSerializer().serializeToString(doc));
  if ($("score").hidden) $("view2").click();
  $("editFull").click(); status("Коснитесь паузы и выберите ноту.");
};

// такт, в который не помещаются все доли, подсвечивается жёлтым; пока такие есть, нельзя выйти из правки и сохранить пьесу
let overflow = [];
function overflowList(text) {
  const doc = xmlDoc(text), sd = doc.getElementsByTagName("scoreDef")[0], ms = doc.getElementsByTagName("meterSig")[0];
  const cnt = +(sd?.getAttribute("meter.count") || ms?.getAttribute("count") || meta.num || 4), unit = +(sd?.getAttribute("meter.unit") || ms?.getAttribute("unit") || meta.den || 4), cap = cnt * 32 / unit, bad = [];
  [...doc.getElementsByTagName("measure")].forEach((m, mi) => [...m.getElementsByTagName("staff")].forEach((st, si) => {
    let worst = 0; for (const layer of st.getElementsByTagName("layer")) {
      if (layer.getElementsByTagName("mRest").length) continue;
      let sum = 0; for (const x of layer.querySelectorAll("note, rest, chord, space")) {
        if (x.parentElement.localName === "chord" || x.hasAttribute("grace") || x.closest("[grace]")) continue;
        let v = 32 / (+x.getAttribute("dur") || (x.localName === "chord" ? +(x.getAttribute("dur") || 4) : 4)); if (x.getAttribute("dots")) v *= 1.5;
        const tp = x.closest("tuplet"); if (tp) v *= (+tp.getAttribute("numbase") || 2) / (+tp.getAttribute("num") || 3);
        sum += v; }
      worst = Math.max(worst, sum); }
    if (worst > cap + .01) bad.push({m:mi, s:si, over:worst - cap});
  }));
  return bad;
}
function markOverflow() {
  $("paper").querySelectorAll(".overbox").forEach(r => r.remove());
  const ms = [...$("paper").querySelectorAll("g.measure")];
  for (const b of overflow) { const st = ms[b.m]?.querySelectorAll(":scope > g.staff")[b.s]; if (!st) continue;
    const bb = st.getBBox(), r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", bb.x - 40); r.setAttribute("y", bb.y - 120); r.setAttribute("width", bb.width + 80); r.setAttribute("height", bb.height + 240); r.setAttribute("class", "overbox"); st.prepend(r); }
  if (overflow.length) status(`Такт ${overflow[0].m + 1}: нот больше, чем помещается. Исправьте выделенное жёлтым: сделайте ноты короче или удалите лишние.`);
}
const canFinish = () => { if (!overflow.length) return true; status(`Нельзя завершить: в такте ${overflow[0].m + 1} слишком много нот (выделен жёлтым). Исправьте или отмените правку.`); return false; };

// высота панели правки: лист прокручивается так, чтобы нижние такты не пропадали под ней
new ResizeObserver(() => { const hgt = $("editor").hidden ? 0 : Math.round($("editor").getBoundingClientRect().height); document.body.style.setProperty("--edh", hgt + "px"); }).observe($("editor"));

// восьмые и более короткие ноты в пределах одной доли объединяем балкой (в MEI балки надо указывать явно)
function autoBeam(text) {
  const doc = xmlDoc(text), sd = doc.getElementsByTagName("scoreDef")[0], ms = doc.getElementsByTagName("meterSig")[0];
  const cnt = +(sd?.getAttribute("meter.count") || ms?.getAttribute("count") || 4), den = +(sd?.getAttribute("meter.unit") || ms?.getAttribute("unit") || 4);
  const beat = den === 8 && cnt % 3 === 0 ? 12 : 32 / den; let changed = false;
  const val = x => { let v = 32 / (+x.getAttribute("dur") || 4); if (x.getAttribute("dots")) v *= 1.5; return v; };
  for (const layer of doc.getElementsByTagName("layer")) {
    let pos = 0, group = [], gbeat = -1;
    const flush = () => { if (group.length >= 2) { const bm = doc.createElementNS(group[0].namespaceURI, "beam"); group[0].before(bm); group.forEach(x => bm.append(x)); changed = true; } group = []; gbeat = -1; };
    for (const x of [...layer.children]) {
      const n = x.localName;
      if (n === "beam" || n === "tuplet") { flush(); pos += [...x.querySelectorAll("note, rest, chord")].filter(q => q.parentElement.localName !== "chord").reduce((a, q) => a + val(q), 0); continue; }
      if (n !== "note" && n !== "rest" && n !== "chord" && n !== "space") { flush(); continue; }
      const v = val(x), short = (n === "note" || n === "chord") && (+x.getAttribute("dur") || (n === "chord" && +x.querySelector("note")?.getAttribute("dur")) || 4) >= 8 && !x.hasAttribute("grace");
      if (!short) { flush(); pos += v; continue; }
      const b = Math.floor((pos + .001) / beat); if (b !== gbeat) { flush(); gbeat = b; }
      group.push(x); pos += v;
    }
    flush();
  }
  return changed ? new XMLSerializer().serializeToString(doc) : text;
}

// панель правки по вкладкам: «Нота», «Вписать», «Звук», «Такт»
(() => {
  const ed = $("editor"), q = s => [...ed.querySelectorAll(s)];
  const tabs = {}, bar = document.createElement("div"), seg = document.createElement("div"); bar.id = "edTabs"; seg.className = "seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Раздел правки"); bar.append(seg);
  const make = (key, title, nodes) => {
    const box = document.createElement("div"); box.className = "edTab"; box.dataset.tab = key; box.append(...nodes.filter(Boolean)); tabs[key] = box;
    const b = document.createElement("button"); b.className = "edTabBtn"; b.dataset.t = key; b.textContent = title; b.setAttribute("aria-pressed", "false"); b.onclick = () => setTab(key); seg.append(b);
  };
  const mkb = (act, val, text, ttl) => { const b = document.createElement("button"); b.className = "ed rok"; b.dataset.edit = act; b.dataset.value = val; b.title = ttl; b.textContent = text; return b; };
  // карточки по смыслу: у каждой короткий заголовок и ровная сетка кнопок
  const card = (title, cols, nodes) => { const c = document.createElement("section"), h = document.createElement("div"), g = document.createElement("div"); c.className = "edCard"; h.className = "edCapt"; h.textContent = title; g.className = "edGrid"; g.style.setProperty("--c", cols); g.append(...nodes.filter(Boolean)); c.append(h, g); return c; };
  const pick = (act, val) => q(`[data-edit="${act}"]` + (val !== undefined ? `[data-value="${val}"]` : ""));
  const rest = mkb("delete", "0", "Убрать паузу", "Убрать паузу совсем: такт станет короче"); rest.classList.add("restonly");
  make("note", "Нота", [
    card("Высота", 4, [...pick("pitch", 1), ...pick("pitch", -1), ...pick("pitch", 12), ...pick("pitch", -12)]),
    card("Длит.", 4, [...pick("shorter"), ...pick("longer"), ...pick("dot"), ...pick("tie")]),
    card("Нота", 3, [...pick("add"), ...pick("stacc"), ...pick("delete")])]);
  { const pr = $("restPick"); [...pr.children].forEach((row, i) => { const c = document.createElement("section"), h = document.createElement("div"); c.className = "edCard"; h.className = "edCapt"; h.textContent = ["Нота", "Знак, длит.", "Октава"][i] || ""; row.before(c); c.append(h, row); });
    { const ctl = pr.querySelector(".ctl"), acts = [...ctl.children].slice(3); // октава отдельно от действий
      if (acts.length) { const c2 = card("Как", 3, acts); ctl.closest(".edCard").after(c2); ctl.closest(".edCard").querySelector(".edCapt").textContent = "Октава"; ctl.style.justifyContent = "center"; } }
    pr.append(card("Выбранное", 3, [rest, mkb("shorter", "0", "Короче", "Вдвое короче (остаток — пауза)"), mkb("longer", "0", "Длиннее", "Вдвое длиннее")])); }
  make("put", "Вписать", [$("restPick")]);
  make("sound", "Звук", [card("Громкость", 3, [$("edDyn"), ...pick("hairpin", "cres"), ...pick("hairpin", "dim")]), card("Палец", 2, [$("edFinger"), mkb("ferm", "0", "Фермата", "Фермата над нотой: пауза на звуке")])]);
  make("bar", "Такт", [card("Повтор", 2, [...pick("bar", "rptstart"), ...pick("bar", "rptend")]), card("Концовка", 4, [...pick("bar", "v1"), ...pick("bar", "v2"), ...pick("bar", "end"), mkb("bar", "dbl", "Двойная", "Двойная тактовая черта")]), card("Тональность", 1, [$("edKey")])]);
  const undo = $("undo"), close = $("edClose");
  const help = document.createElement("button"); help.className = "qm"; help.id = "edHelp"; help.textContent = "?"; help.setAttribute("aria-label", "Инструкция по правке"); help.title = "Как создавать и править ноты";
  help.onclick = () => { const g = $("guide"); if (g) { g.hidden = false; g.style.zIndex = 12; g.scrollTop = 0; } };
  bar.append(help, undo, close);
  const first = ed.querySelector("#editFull, #editPlay") ? ed.querySelector("#editHint") : null;
  ed.append(bar, ...Object.values(tabs));
  function setTab(k) { ed.dataset.tab = k; seg.querySelectorAll(".edTabBtn").forEach(b => { b.classList.toggle("on", b.dataset.t === k); b.setAttribute("aria-pressed", b.dataset.t === k); }); }
  setTab("note");
  const base = select;
  select = function (id) {
    base(id); if (ed.classList.contains("restsel")) setTab("put");
    const onRest = ed.classList.contains("restsel"); // у паузы доступны только кнопки с классом rok
    ed.querySelectorAll(".edCard").forEach(c => { c.hidden = onRest && !c.querySelector(".rok, .opt, .letters, .ctl"); });
  };
})();
