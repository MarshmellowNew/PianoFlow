"use strict";
/* ---------- проверка после урока: вопросы строятся из самих примеров ---------- */
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const quizBest = () => { try { return JSON.parse(store("quiz")) || {}; } catch { return {}; } };
let quiz = null;
// в уроке про темп примеров нет: спрашиваем значения самих слов
const TERMS = [["Largo","очень медленно, широко"],["Adagio","медленно"],["Andante","спокойно, шагом"],["Moderato","умеренно"],["Allegretto","оживленно"],
  ["Allegro","быстро"],["Vivace","живо"],["Presto","очень быстро"],["ritardando","замедляя"],["accelerando","ускоряя"],["a tempo","в прежнем темпе"],
  ["dolce","нежно"],["cantabile","певуче"],["con moto","с движением"]];
function questionsFor(lesson){
  if (lesson.questions) return shuffle(lesson.questions).slice(0, 8).map(({ask, answer, wrong}) => ({ask, answer, options:shuffle([answer, ...wrong])}));
  const pictured = lesson.items.filter(i => i[2]);
  if (!pictured.length) return shuffle(TERMS).slice(0, 8).map(([term, meaning]) => ({
    ask:`Что значит «${term}»?`, answer:meaning, options:shuffle([meaning, ...shuffle(TERMS.map(t => t[1]).filter(m => m !== meaning)).slice(0, 3)])}));
  return shuffle(pictured).slice(0, 8).map(([name, why, data]) => ({
    ask:"Что здесь показано?", data, why, answer:name, options:shuffle([name, ...shuffle(pictured.map(i => i[0]).filter(n => n !== name)).slice(0, 3)])}));
}
function startQuiz(index){
  quiz = {index, list:questionsFor(LESSONS[index]), at:0, right:0};
  $("lessonTitle").textContent = "Проверка"; showQuestion();
}
function showQuestion(){
  const body = $("lessonBody"), q = quiz.list[quiz.at]; body.textContent = "";
  body.append(make("small", `Вопрос ${quiz.at + 1} из ${quiz.list.length}`), make("h3", q.ask));
  if (q.data) { const paper = make("div", undefined, "example"); engrave(paper, q.data); body.append(paper); }
  const box = make("div", undefined, "answers");
  let answered = false;
  for (const option of q.options) {
    const b = make("button", option, "piece");
    b.onclick = () => {
      if (answered) return; answered = true;
      if (option === q.answer) { quiz.right++; b.classList.add("good"); }
      else { b.classList.add("miss"); [...box.children].find(o => o.textContent === q.answer).classList.add("good"); }
      const next = make("button", quiz.at + 1 < quiz.list.length ? "Дальше" : "Результат", "listen");
      next.onclick = () => ++quiz.at < quiz.list.length ? showQuestion() : showResult();
      if (q.why) body.append(make("p", q.why, "why"));
      body.append(next); next.scrollIntoView({block:"nearest"});
    };
    box.append(b);
  }
  body.append(box); body.scrollTop = 0;
}
function showResult(){
  const body = $("lessonBody"), total = quiz.list.length, percent = Math.round(100 * quiz.right / total), title = LESSONS[quiz.index].title;
  const best = quizBest(); best[title] = Math.max(percent, best[title] || 0); store("quiz", JSON.stringify(best));
  body.textContent = "";
  body.append(make("h3", `Верно ${quiz.right} из ${total}`), make("p", `Лучший результат по этому уроку: ${best[title]}%.`));
  const act = (icon, title, note, fn) => { const b = make("button", undefined, "choice"); b.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"/></svg><span><b></b><span></span></span>`;
    b.querySelector("b").textContent = title; b.querySelector("span span").textContent = note; b.onclick = fn; body.append(b); };
  act("i-target", "Пройти проверку ещё раз", "Новая попытка", () => startQuiz(quiz.index));
  act("i-cap", "Прочитать урок ещё раз", "Объяснения и примеры этой темы", () => openLesson(quiz.index));
  act("i-library", "Другая тема", "Вернуться к списку теории", () => showLessons());
}
