"use strict";
/* ---------- курс с нуля: уроки, тренажеры и упражнения по дням ---------- */
const courseState = (() => { try { return JSON.parse(store("course")) || {}; } catch { return {}; } })();
function courseDone(key, value = true){
  if (value) courseState[key] = true; else delete courseState[key];
  store("course", JSON.stringify(courseState));
}
const stLesson = title => ({key:"lesson:" + title, text:`Теория: ${title}`, how:"Отметится после проверки на 80% и больше",
  open(){ showLessons(); openLesson(LESSONS.findIndex(l => l.title === title)); }});
const stDrill = (kind, level) => ({key:`drill:${kind}:${level}`, get text(){ return `Тренажер «${DRILLS[kind].title}»: ${DRILLS[kind].levels[level].toLowerCase()}`; }, how:"5 верных ответов с первой попытки",
  open(){ openDrill(kind); $("drillLevel").value = level; $("drillLevel").onchange(); }});
const stNotes = (clef, range) => ({key:"notes:" + clef, text:`Читаем ноты: ${clef === "bass" ? "басовый" : "скрипичный"} ключ`, how:"10 верных ответов с первой попытки",
  open(){ $("trClef").value = clef; $("trRange").value = range; audio(); openTrainer(); }});
const stSight = level => ({key:"sight:" + level, get text(){ return "Чтение с листа: " + SIGHT[level].name.toLowerCase(); }, how:"Сыграть мелодию без пропусков, не больше 2 лишних нажатий",
  open(){ startSight(level); }});
const stEar = () => ({key:"ear", text:"Тренируем слух: простые интервалы", how:"5 верных ответов с первой попытки", open(){ $("earStart").onclick(); }});
const stScale = (key, kind, hands, text) => ({key:`scale:${key}:${kind}:${hands}`, text, how:"Отметьте сами, когда получится",
  open(){ $("scalesOpen").onclick(); $("scMode").value = "major"; $("scMode").onchange(); $("scKey").value = key; $("scKind").value = kind; $("scKind").onchange(); $("scHands").value = hands; $("scOct").value = "1"; $("scGo").onclick(); }});
const stPiece = (text, open) => ({key:"piece:" + text, text, how:"Отметьте сами, когда получится", open});
const stEasy = (title, how) => ({key:"easy:" + title, text:`Пьеса «${title}»`, how:how || "Отметится при двух звёздах и больше",
  open(){ openEasy(title); }});
const COURSE = [
  ["Знакомство с пианино", [stLesson("С чего начать: клавиатура"), stLesson("Посадка и постановка рук")]],
  ["Первые ноты правой руки", [stLesson("Нотный стан и названия нот"), stNotes("treble", "staff"), stSight(0), stEasy("Первые три ноты"), stEasy("Шаги вверх и вниз")]],
  ["Левая рука и ключи", [stLesson("Ключи"), stNotes("bass", "staff"), stSight(1), stEasy("Прыжки через ноту"), stEasy("Эхо")]],
  ["Длительности и счёт", [stLesson("Длительности и паузы"), stLesson("Ритм и счет"), stDrill("rhythm", 0), stEasy("Маленький марш"), stEasy("Пауза тоже музыка"), stEasy("Колыбельная на три")]],
  ["Такт и первая пьеса", [stLesson("Размер и такт"), stLesson("Как разучивать пьесу"), stPiece("Ода к радости: каждой рукой отдельно, потом вместе", () => $("demo").onclick()), stEasy("Горячие булочки"), stEasy("Братец Яков")]],
  ["Знаки альтерации", [stLesson("Знаки альтерации и тональность"), stDrill("keys", 0), stScale("0", "scale", "right", "Гамма до мажор правой рукой"), stEasy("Ветерок (соль мажор)"), stEasy("Тихий вечер (фа мажор)")]],
  ["Две руки вместе", [stSight(2), stScale("0", "scale", "both", "Гамма до мажор двумя руками"), stDrill("rhythm", 1), stEasy("Утро"), stEasy("Танец гнома"), stEasy("Мерцай, мерцай, звёздочка")]],
  ["Интервалы", [stLesson("Интервалы"), stDrill("intervals", 0), stEar()]],
  ["Аккорды", [stLesson("Аккорды"), stDrill("chords", 0), stScale("0", "chords", "both", "Аккорды в до мажоре"), stEasy("Прогулка"), stEasy("Мерцай, звёздочка с перебором"), stEasy("Торжественный выход")]],
  ["Оттенки и штрихи", [stLesson("Громкость (динамика)"), stLesson("Штрихи"), stSight(3), stEasy("Спокойное море"), stEasy("Грустная песенка (ля минор)")]],
  ["Тональности", [stLesson("Тональности и гаммы"), stDrill("keys", 1), stScale("1", "scale", "both", "Гамма соль мажор двумя руками")]],
  ["Педаль", [stLesson("Педаль, октавы, пальцы"), stLesson("Педаль на практике"), stPiece("Выберите спокойную пьесу и добавьте педаль", () => { stop(); $("start").hidden = false; })]],
  ["Обозначения в нотах", [stLesson("Повторы и переходы"), stLesson("Украшения"), stLesson("Темп и характер")]],
  ["Закрепление", [stSight(4), stDrill("chords", 1), stDrill("intervals", 1), stEasy("Ода к радости с перебором"), stEasy("Светлячки"), stEasy("Вальс «Ум-па-па»"), stEasy("Грусть в ля миноре"), stPiece("Выучите новую пьесу целиком по 2–4 такта", () => { stop(); $("start").hidden = false; })]]];

const stepDone = s => !!courseState[s.key] || (s.key.startsWith("easy:") && (bestOf(EASY.find(p => p.title === s.key.slice(5)) ? easyTitle(EASY.find(p => p.title === s.key.slice(5))) : "")?.stars || 0) >= 2) || (s.key.startsWith("lesson:") && (quizBest()[s.key.slice(7)] || 0) >= 80);
function showCourse(){
  stop(); closePanels(); $("course").hidden = false;
  const body = $("courseBody"); body.textContent = "";
  const all = COURSE.flatMap(d => d[1]), count = all.filter(stepDone).length;
  $("courseProgress").textContent = `Пройдено ${count} из ${all.length}. Занимайтесь в своём темпе: «день» можно растянуть на неделю.`;
  $("courseBar").style.width = Math.round(100 * count / all.length) + "%";
  let current = null;
  COURSE.forEach(([title, steps], day) => {
    const done = steps.filter(stepDone).length, box = make("section", undefined, "day");
    box.append(make("h3", `День ${day + 1}. ${title}`), make("small", `${done} из ${steps.length}`));
    for (const step of steps) {
      const row = make("div", undefined, "step"), mark = make("button", stepDone(step) ? "✓" : "", "mark"), go = make("button", step.text, "go");
      row.classList.toggle("done", stepDone(step));
      mark.setAttribute("aria-label", "Отметить пройденным"); mark.setAttribute("aria-pressed", stepDone(step));
      mark.onclick = () => { courseDone(step.key, !stepDone(step)); const top = $("course").scrollTop; showCourse(); $("course").scrollTop = top; };
      go.append(make("span", step.how)); go.onclick = () => { $("course").hidden = true; audio(); step.open(); };
      row.append(mark, go); box.append(row);
    }
    body.append(box);
    if (!current && done < steps.length) current = box;
  });
  $("course").scrollTop = 0;
  if (current && current !== body.firstChild) current.scrollIntoView({block:"start"});
}
$("courseOpen").onclick = $("courseStart").onclick = showCourse;
$("courseClose").onclick = () => $("course").hidden = true;
