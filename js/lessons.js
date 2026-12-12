"use strict";
/* ---------- уроки нотной грамоты: примеры рисует тот же нотный движок ---------- */
const N = (p, dur = 4, extra = "") => `<note pname="${p[0]}" oct="${p.slice(1)}"${dur ? ` dur="${dur}"` : ""} ${extra}/>`;
const run = (list, dur, extra) => list.split(" ").map(p => N(p, dur, extra)).join("");
const CLEF = (shape, line, extra = "") => ({shape, line, extra});
function snippet(layer, {clef = CLEF("G", 2), sig = "0", meter = "", control = "", measures} = {}){
  const body = measures || `<measure right="invis"><staff n="1"><layer n="1">${layer}</layer></staff>${control}</measure>`;
  return `<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef keysig="${sig}" ${meter}><staffGrp><staffDef n="1" lines="5" clef.shape="${clef.shape}" clef.line="${clef.line}" ${clef.extra}/></staffGrp></scoreDef><section>${body}</section></score></mdiv></body></music></mei>`;
}
const SCALE = "c4 d4 e4 f4 g4 a4 b4 c5";
const mark = (tag, id, text = "", attrs = "") => `<${tag} startid="#${id}" staff="1" ${attrs}>${text}</${tag}>`;
const four = (ids, extra = []) => ids.map((id, i) => N(["g4","a4","b4","c5"][i], 4, `xml:id="${id}" ${extra[i] || ""}`)).join("");

const LESSONS = [
 {title:"Нотный стан и названия нот", items:[
  ["Скрипичный ключ", "Пять линеек читают снизу вверх. Первая октава от «до» на добавочной линейке: до, ре, ми, фа, соль, ля, си.", snippet(run(SCALE, 4))],
  ["Басовый ключ", "Обычно для левой руки. «До» первой октавы пишется на добавочной линейке сверху.", snippet(run("c3 d3 e3 f3 g3 a3 b3 c4", 4), {clef:CLEF("F", 4)})],
  ["Добавочные линейки", "Для нот выше и ниже стана добавляют короткие линейки.", snippet(run("a3 c4 a5 c6", 4))]]},
 {title:"Ключи", items:[
  ["Скрипичный (соль)", "Завиток обвивает вторую линейку: там «соль» первой октавы.", snippet(N("g4", 1))],
  ["Басовый (фа)", "Две точки окружают четвертую линейку: там «фа» малой октавы.", snippet(N("f3", 1), {clef:CLEF("F", 4)})],
  ["Альтовый (до)", "«До» первой октавы на третьей линейке. Так пишут для альта.", snippet(N("c4", 1), {clef:CLEF("C", 3)})],
  ["Теноровый (до)", "«До» первой октавы на четвертой линейке: виолончель, фагот, тромбон.", snippet(N("c4", 1), {clef:CLEF("C", 4)})],
  ["Сопрановый (до)", "«До» первой октавы на первой линейке. Встречается в старинных изданиях.", snippet(N("c4", 1), {clef:CLEF("C", 1)})],
  ["Меццо-сопрановый (до)", "«До» первой октавы на второй линейке. Встречается редко.", snippet(N("c4", 1), {clef:CLEF("C", 2)})],
  ["Баритоновый (фа)", "«Фа» малой октавы на третьей линейке. Встречается редко.", snippet(N("f3", 1), {clef:CLEF("F", 3)})],
  ["Скрипичный на октаву ниже", "Маленькая восьмерка под ключом: всё звучит октавой ниже. Так пишут для тенора.", snippet(N("g4", 1), {clef:CLEF("G", 2, 'clef.dis="8" clef.dis.place="below"')})],
  ["Нейтральный (ударные)", "Для инструментов без определенной высоты звука.", snippet(N("b4", 1), {clef:CLEF("perc", 3)}), true]]},
 {title:"Длительности и паузы", items:[
  ["Целая и половинная", "Целая длится 4 доли (если доля — четверть), половинная 2.", snippet(N("g4", 1) + N("g4", 2) + N("g4", 2))],
  ["Четверть, восьмая, шестнадцатая, тридцать вторая", "Каждая следующая вдвое короче. Флажки соседних нот объединяют в ребра.", snippet(N("g4", 4) + `<beam>${run("g4 g4", 8)}</beam><beam>${run("g4 g4 g4 g4", 16)}</beam><beam>${run("g4 g4 g4 g4 g4 g4 g4 g4", 32)}</beam>`)],
  ["Паузы", "Целая, половинная, четвертная, восьмая, шестнадцатая.", snippet('<rest dur="1"/><rest dur="2"/><rest dur="4"/><rest dur="8"/><rest dur="16"/>'), true],
  ["Точка", "Увеличивает длительность в полтора раза.", snippet(N("g4", 2, 'dots="1"') + N("g4", 4) + N("g4", 4, 'dots="1"') + N("g4", 8))],
  ["Триоль", "Три ноты занимают время двух.", snippet(`<tuplet num="3" numbase="2"><beam>${run("c5 d5 e5", 8)}</beam></tuplet>` + N("c5", 4))]]},
 {title:"Знаки альтерации и тональность", items:[
  ["Диез, бемоль, бекар", "Диез повышает на полутон, бемоль понижает, бекар отменяет. Знак действует до конца такта.", snippet(N("f4", 4, 'accid="s"') + N("b4", 4, 'accid="f"') + N("f4", 4, 'accid="n"'))],
  ["Дубль-диез и дубль-бемоль", "Повышают и понижают на два полутона.", snippet(N("f4", 2, 'accid="x"') + N("b4", 2, 'accid="ff"'))],
  ["Ключевые знаки: диезы", "Стоят у ключа и действуют на всю пьесу. Здесь соль мажор или ми минор: все «фа» играются как «фа-диез».", snippet(N("f4", 1, 'accid.ges="s"'), {sig:"1s"})],
  ["Ключевые знаки: бемоли", "Здесь фа мажор или ре минор: все «си» играются как «си-бемоль».", snippet(N("b4", 1, 'accid.ges="f"'), {sig:"1f"})]]},
 {title:"Размер и такт", items:[
  ["Четыре четверти", "Верхняя цифра: сколько долей в такте. Нижняя: какая длительность считается долей.", snippet(run("g4 g4 g4 g4", 4), {meter:'meter.count="4" meter.unit="4"'})],
  ["Три четверти", "Размер вальса и менуэта.", snippet(run("g4 g4 g4", 4), {meter:'meter.count="3" meter.unit="4"'})],
  ["Шесть восьмых", "Две группы по три восьмые.", snippet(`<beam>${run("g4 a4 b4", 8)}</beam><beam>${run("c5 b4 a4", 8)}</beam>`, {meter:'meter.count="6" meter.unit="8"'})],
  ["C и перечеркнутая C", "C означает 4/4, перечеркнутая C — 2/2.", snippet(run("g4 g4", 2), {meter:'meter.sym="cut"'})]]},
 {title:"Громкость (динамика)", items:[
  ["От pp до ff", "pp очень тихо, p тихо, mp умеренно тихо, mf умеренно громко, f громко, ff очень громко.", snippet(run("c5 c5 c5 c5 c5 c5", 4).split("/>").slice(0, 6).map((n, i) => n + ` xml:id="d${i}"/>`).join(""), {control:["pp","p","mp","mf","f","ff"].map((d, i) => mark("dynam", "d" + i, d, 'place="below"')).join("")})],
  ["Крещендо и диминуэндо", "Расходящаяся вилка: постепенно громче. Сходящаяся: постепенно тише.", snippet(four(["h1","h2","h3","h4"]), {control:mark("hairpin", "h1", "", 'endid="#h2" form="cres" place="below"') + mark("hairpin", "h3", "", 'endid="#h4" form="dim" place="below"')})],
  ["sf, sfz, fp", "sf и sfz: внезапный акцент. fp: громко и сразу тихо.", snippet(four(["s1","s2","s3","s4"]), {control:mark("dynam", "s1", "sf", 'place="below"') + mark("dynam", "s2", "sfz", 'place="below"') + mark("dynam", "s3", "fp", 'place="below"')}), true]]},
 {title:"Штрихи", items:[
  ["Стаккато и стаккатиссимо", "Точка: коротко и отрывисто. Клинышек: еще короче.", snippet(N("c5", 4, 'artic="stacc"') + N("c5", 4, 'artic="stacc"') + N("c5", 4, 'artic="stacciss"') + N("c5", 4, 'artic="stacciss"'))],
  ["Акцент, маркато, тенуто", "Акцент: выделить. Маркато: выделить сильнее. Тенуто: выдержать полностью.", snippet(N("c5", 4, 'artic="acc"') + N("c5", 4, 'artic="marc"') + N("c5", 4, 'artic="ten"'))],
  ["Легато и лига", "Дуга над разными нотами: играть связно.", snippet(four(["l1","l2","l3","l4"]), {control:mark("slur", "l1", "", 'endid="#l4"')})],
  ["Залигованные ноты", "Дуга между одинаковыми нотами: вторую не нажимать, а продлить первую.", snippet(N("c5", 2, 'tie="i"') + N("c5", 2, 'tie="t"'))],
  ["Фермата", "Задержать звук дольше написанного.", snippet(four(["f1","f2","f3","f4"]), {control:mark("fermata", "f4")}), true]]},
 {title:"Украшения", items:[
  ["Форшлаг", "Маленькая нота перед основной, играется очень быстро.", snippet(N("d5", 8, 'grace="unacc" stem.mod="1slash"') + N("c5", 2))],
  ["Трель", "Быстрое чередование ноты с соседней верхней.", snippet(N("c5", 1, 'xml:id="t1"'), {control:mark("trill", "t1")}), true],
  ["Мордент", "Короткий заход на соседнюю ноту и возврат.", snippet(N("c5", 2, 'xml:id="m1"') + N("c5", 2, 'xml:id="m2"'), {control:mark("mordent", "m1", "", 'form="upper"') + mark("mordent", "m2", "", 'form="lower"')}), true],
  ["Группетто", "Верхняя соседняя, основная, нижняя соседняя, основная.", snippet(N("c5", 1, 'xml:id="g1"'), {control:mark("turn", "g1")}), true],
  ["Арпеджиато", "Волнистая черта: звуки аккорда берутся по очереди снизу вверх.", snippet('<chord dur="1" xml:id="a1"><note pname="c" oct="4"/><note pname="e" oct="4"/><note pname="g" oct="4"/><note pname="c" oct="5"/></chord>', {control:'<arpeg plist="#a1" staff="1"/>'}), true],
  ["Тремоло", "Черточки на штиле: быстро повторять звук.", snippet(`<bTrem>${N("c5", 2, 'stem.mod="3slash"')}</bTrem>`), true]]},
 {title:"Повторы и переходы", items:[
  ["Знаки репризы", "Часть между знаками с точками играется дважды.", snippet("", {measures:`<measure left="rptstart"><staff n="1"><layer n="1">${run("c5 d5", 2)}</layer></staff></measure><measure right="rptend"><staff n="1"><layer n="1">${run("e5 c5", 2)}</layer></staff></measure>`})],
  ["Вольты 1 и 2", "Первый раз играют такт под цифрой 1, при повторе пропускают его и играют такт 2.", snippet("", {measures:`<measure><staff n="1"><layer n="1">${N("c5", 1)}</layer></staff></measure><ending n="1"><measure right="rptend"><staff n="1"><layer n="1">${N("d5", 1)}</layer></staff></measure></ending><ending n="2"><measure right="end"><staff n="1"><layer n="1">${N("e5", 1)}</layer></staff></measure></ending>`}), true],
  ["D.C., D.S., Fine, Coda", "D.C. (da capo): вернуться в начало. D.S. (dal segno): вернуться к знаку «сеньо» (перечеркнутая S с двумя точками). Fine: здесь конец. «al Coda»: по указанию перейти к заключению, отмеченному «фонарем» (кружок с крестом).", null]]},
 {title:"Педаль, октавы, пальцы", items:[
  ["Педаль", "Ped.: нажать правую педаль. Звездочка: отпустить.", snippet(four(["p1","p2","p3","p4"]), {control:mark("pedal", "p1", "", 'dir="down" form="pedstar"') + mark("pedal", "p4", "", 'dir="up" form="pedstar"')}), true],
  ["8va", "Играть на октаву выше написанного. 8vb: на октаву ниже.", snippet(four(["o1","o2","o3","o4"]), {control:'<octave startid="#o1" endid="#o4" staff="1" dis="8" dis.place="above"/>'}), true],
  ["Аппликатура", "Цифры над нотами: 1 большой палец, 2 указательный, 3 средний, 4 безымянный, 5 мизинец.", snippet(four(["n1","n2","n3","n4"]), {control:[1,2,3,4].map(i => mark("fing", "n" + i, i, 'place="above"')).join("")}), true]]},
 {title:"Темп и характер", items:[
  ["Медленные темпы", "Largo — очень медленно, широко. Adagio — медленно. Andante — спокойно, шагом.", null],
  ["Средние и быстрые", "Moderato — умеренно. Allegretto — оживленно. Allegro — быстро. Vivace — живо. Presto — очень быстро.", null],
  ["Изменения темпа", "ritardando (rit.) — замедляя. accelerando (accel.) — ускоряя. a tempo — вернуться к прежнему темпу.", null],
  ["Характер", "dolce — нежно. cantabile — певуче. legato — связно. con moto — с движением.", null]]},
];

// ---------- знаки, которых не хватало (сверено со списком музыкальных символов) ----------
const addItems = (title, ...items) => LESSONS.find(l => l.title === title).items.push(...items);
const bar = (right, p) => `<measure right="${right}"><staff n="1"><layer n="1">${N(p, 1)}</layer></staff></measure>`;
const grand = `<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section><measure right="end"><staff n="1"><layer n="1">${N("c5", 1)}</layer></staff><staff n="2"><layer n="1">${N("c3", 1)}</layer></staff></measure></section></score></mdiv></body></music></mei>`;
addItems("Нотный стан и названия нот",
  ["Фортепианный стан (акколада)", "Фигурная скобка объединяет два стана: верхний обычно для правой руки, нижний для левой.", grand],
  ["Тактовые черты", "По порядку: обычная, пунктирная, двойная (конец раздела), заключительная (конец пьесы).", snippet("", {measures:bar("single","g4") + bar("dashed","a4") + bar("dbl","b4") + bar("end","c5")})]);
addItems("Ключи",
  ["Табулатура (TAB)", "Для гитары: шесть линий означают струны, а не высоту. На пианино не используется.", `<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef><staffGrp><staffDef n="1" lines="6" notationtype="tab.guitar" clef.shape="TAB" clef.line="5"/></staffGrp></scoreDef><section><measure right="invis"><staff n="1"><layer n="1"><space dur="1"/></layer></staff></measure></section></score></mdiv></body></music></mei>`, true]);
addItems("Длительности и паузы",
  ["Бревис (двойная целая)", "Вдвое длиннее целой. Встречается в старинной и хоровой музыке.", snippet('<note pname="g" oct="4" dur="breve"/>')],
  ["Мелкие длительности и паузы", "Шестьдесят четвертые ноты и паузы: тридцать вторая и шестьдесят четвертая.", snippet(`<beam>${run("g4 a4 b4 c5 b4 a4 g4 a4", 64)}</beam><rest dur="32"/><rest dur="64"/>`), true],
  ["Многотактовая пауза", "Цифра показывает, сколько тактов молчать.", snippet('<multiRest num="8"/>'), true],
  ["Крестик вместо головки", "Звук без определенной высоты: хлопок, удар, приглушенная нота.", snippet(run("g4 g4 g4 g4", 4, 'head.shape="x"')), true]);
addItems("Знаки альтерации и тональность",
  ["Четвертитоны", "Повышение и понижение на четверть тона. Встречаются в современной музыке; на пианино их сыграть нельзя.", snippet(N("a4", 2, 'accid="1qs"') + N("b4", 2, 'accid="1qf"')), true]);
addItems("Размер и такт",
  ["Метроном", "«Четверть = 120»: 120 долей в минуту.", snippet(run("g4 g4 g4 g4", 4), {control:'<tempo tstamp="1" staff="1" place="above" mm="120" mm.unit="4"><rend glyph.auth="smufl">&#xE1D5;</rend> = 120</tempo>'})]);
addItems("Громкость (динамика)",
  ["ppp и fff", "ppp: еле слышно. fff: предельно громко.", snippet(four(["x1","x2","x3","x4"]), {control:mark("dynam", "x1", "ppp", 'place="below"') + mark("dynam", "x3", "fff", 'place="below"')})],
  ["niente и subito", "n (niente): до полной тишины. subito (sub.): внезапно, например «sub. p» значит сразу тихо.", snippet(four(["y1","y2","y3","y4"]), {control:mark("dynam", "y1", "n", 'place="below"') + mark("dynam", "y3", "sub. p", 'place="below"')}), true]);
addItems("Штрихи",
  ["Фразировочная лига", "Длинная дуга над целой фразой: сыграть ее на одном дыхании.", snippet(run("g4 a4 b4 c5", 4).replace("/>", ' xml:id="ph1"/>') + run("b4 a4 g4", 4) + N("g4", 4, 'xml:id="ph2"'), {control:mark("slur", "ph1", "", 'endid="#ph2"')})],
  ["Глиссандо и портаменто", "Скользить от одной ноты к другой. На пианино: провести пальцем по клавишам.", snippet(N("e4", 2, 'xml:id="gl1"') + N("e5", 2, 'xml:id="gl2"'), {control:mark("gliss", "gl1", "", 'endid="#gl2"')}), true],
  ["Дыхание и цезура", "Запятая: короткий вдох. Две косые черты: заметная остановка.", snippet(four(["br1","br2","br3","br4"]), {control:mark("breath", "br2") + mark("caesura", "br3")}), true],
  ["Смычковые знаки", "Для струнных: смычок вниз, смычок вверх, флажолет, щипок с ударом о гриф.", snippet(N("c5", 4, 'artic="dnbow"') + N("c5", 4, 'artic="upbow"') + N("c5", 4, 'artic="harm"') + N("c5", 4, 'artic="snap"')), true]);
addItems("Украшения",
  ["Долгий форшлаг (апподжиатура)", "Маленькая нота без перечеркивания: берет часть длительности основной ноты.", snippet(N("d5", 4, 'grace="acc"') + N("c5", 2)), true],
  ["Перевернутое группетто", "Начинается с нижней соседней ноты.", snippet(N("c5", 1, 'xml:id="g2"'), {control:mark("turn", "g2", "", 'form="lower"')}), true]);
addItems("Повторы и переходы",
  ["Сеньо и фонарь", "Первый знак — «сеньо» (к нему возвращаются по D.S.), второй — «фонарь», или кода.", snippet(N("c5", 2) + N("e5", 2), {control:'<repeatMark func="segno" tstamp="1" staff="1"/><repeatMark func="coda" tstamp="3" staff="1"/>'}), true],
  ["Повторить такт", "Этот знак значит: сыграть предыдущий такт еще раз.", snippet("", {measures:`<measure><staff n="1"><layer n="1">${run("c5 d5 e5 d5", 4)}</layer></staff></measure><measure right="end"><staff n="1"><layer n="1"><mRpt num.visible="false"/></layer></staff></measure>`}), true]);
addItems("Педаль, октавы, пальцы",
  ["15ma", "Играть на две октавы выше написанного.", snippet(four(["q1","q2","q3","q4"]), {control:'<octave startid="#q1" endid="#q4" staff="1" dis="15" dis.place="above"/>'}), true],
  ["Какой рукой", "m.d. (или r.h.) — правой рукой, m.s. (или m.g., l.h.) — левой.", snippet(four(["w1","w2","w3","w4"]), {control:mark("dir", "w1", "m.d.", 'place="above"') + mark("dir", "w3", "m.s.", 'place="above"')}), true],
  ["Левая педаль", "una corda: нажать левую педаль (звук мягче). tre corde: отпустить.", snippet(four(["u1","u2","u3","u4"]), {control:mark("dir", "u1", "una corda", 'place="below"') + mark("dir", "u4", "tre corde", 'place="below"')}), true]);

let lessonKit = null;
const LESSON_VIEW = {pageWidth:900, pageHeight:2000, scale:40, adjustPageHeight:true, adjustPageWidth:true, svgViewBox:true, header:"none", footer:"none", breaks:"none", pageMarginTop:0, pageMarginBottom:0, pageMarginLeft:10, pageMarginRight:10};
function engrave(paper, data){
  lessonKit ||= new verovio.toolkit();
  lessonKit.setOptions(LESSON_VIEW); lessonKit.loadData(data); paper.innerHTML = lessonKit.renderToSVG(1);
  const width = paper.firstElementChild?.getAttribute("viewBox")?.split(" ")[2];
  if (width) paper.style.maxWidth = Math.round(width * 1.7) + "px";
}
// пример можно послушать: высоты и время берём из той же гравировки
function playExample(){
  if (!bank && !output()) return status("Звук ещё загружается.");
  const events = lessonKit.renderToTimemap({});
  const offs = new Map();
  events.forEach(ev => (ev.off || []).forEach(id => offs.set(id, ev.tstamp)));
  events.forEach(ev => (ev.on || []).forEach(id => {
    const info = lessonKit.getMIDIValuesForElement(id); if (!info?.pitch) return;
    setTimeout(() => { const stopVoice = playNote(info.pitch, 85); setTimeout(stopVoice, Math.max(150, (offs.get(id) ?? ev.tstamp + 500) - ev.tstamp)); }, ev.tstamp);
  }));
}
async function openLesson(index){
  const body = $("lessonBody"), lesson = LESSONS[index]; body.textContent = ""; $("lessonTitle").textContent = lesson.title;
  try { await engine; } catch (e) { body.textContent = e.message; return; }
  for (const [name, text, data, silent] of lesson.items) {
    const card = make("section", undefined, "lesson"); card.append(make("h3", name), make("p", text));
    if (data) {
      const paper = make("div", undefined, "example"); engrave(paper, data); card.append(paper);
      if (!silent) { const listen = make("button", "Послушать", "listen"); listen.onclick = () => { audio(); lessonKit.setOptions(LESSON_VIEW); lessonKit.loadData(data); playExample(); }; card.append(listen); }
    }
    body.append(card);
  }
  const check = make("button", "Проверить себя", "choice"); check.onclick = () => startQuiz(index); body.append(check);
  body.scrollTop = 0;
}
function showLessons(){
  stop(); $("settings").hidden = true; $("start").hidden = true; $("lessons").hidden = false;
  $("lessonTitle").textContent = "Теория"; const body = $("lessonBody"); body.textContent = "";
  const best = quizBest();
  LESSONS.forEach((l, i) => { const b = make("button", l.title, "piece"); if (best[l.title] !== undefined) b.append(make("span", `Проверка: ${best[l.title]}%`)); b.onclick = () => openLesson(i); body.append(b); });
}
$("lessonsOpen").onclick = $("lessonsStart").onclick = showLessons;
$("lessonsBack").onclick = showLessons;
$("lessonsClose").onclick = () => $("lessons").hidden = true;
