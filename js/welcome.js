"use strict";
/* ---------- знакомство при первом запуске: три коротких шага ---------- */
const WELCOME = [
  {icon:"i-piano", title:"Подключите пианино", text:"Кабелем USB или по Bluetooth. Нажмите большую кнопку вверху меню. Без пианино можно играть на экранной клавиатуре."},
  {icon:"i-library", title:"Выберите пьесу", text:"Новичкам: «Пьесы» → «Для начинающих» или «Курс с нуля». Ноты падают на клавиатуру: нажимайте клавишу, когда нота дойдёт до неё."},
  {icon:"i-wait", title:"Не успеваете? Ждать меня", text:"Кнопка «Ждать меня» останавливает ноты, пока вы не найдёте нужную клавишу. А значок «?» у любого пункта меню объяснит, что это."}];
let welStep = 0;
function welShow(){
  const s = WELCOME[welStep], last = welStep === WELCOME.length - 1;
  $("welPic").innerHTML = `<svg aria-hidden="true"><use href="#${document.getElementById(s.icon) ? s.icon : "i-library"}"/></svg>`;
  $("welTitle").textContent = s.title; $("welText").textContent = s.text;
  $("welDots").innerHTML = WELCOME.map((_, i) => `<i class="${i === welStep ? "on" : ""}"></i>`).join("");
  $("welNext").textContent = last ? "Начать" : "Дальше"; $("welSkip").hidden = last;
}
function welcomeOpen(){ welStep = 0; welShow(); $("welcome").hidden = false; }
function welcomeClose(){ $("welcome").hidden = true; store("welcome", "1"); }
$("welNext").onclick = () => { if (welStep < WELCOME.length - 1) { welStep++; welShow(); } else welcomeClose(); };
$("welSkip").onclick = welcomeClose;
$("welcomeAgain")?.addEventListener("click", () => { $("settings").hidden = true; welcomeOpen(); });
if (store("welcome") === null && !store("course") ) setTimeout(welcomeOpen, 600);
