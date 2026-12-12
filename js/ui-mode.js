"use strict";
/* ---------- удобство: крупный интерфейс и расположение для левши ---------- */
const uiMode = () => { document.body.classList.toggle("big", $("bigUi").checked); document.body.classList.toggle("lefty", $("lefty").checked); try { window.dispatchEvent(new Event("resize")); } catch {} };
$("bigUi").addEventListener("change", uiMode); $("lefty").addEventListener("change", uiMode);
window.addEventListener("load", uiMode); uiMode();
