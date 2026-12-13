"use strict";
const $ = id => document.getElementById(id);
const NAMES = ["До","До♯","Ре","Ре♯","Ми","Фа","Фа♯","Соль","Соль♯","Ля","Ля♯","Си"];
const LOW = 21, HIGH = 108, LEAD = 3;
const isBlack = n => [1,3,6,8,10].includes(n % 12);
const octave = n => Math.floor(n / 12) - 1;
let statusTimer = 0;
// сообщение само исчезает через 3 секунды, чтобы не закрывать ноты
const status = t => { const el = $("status"); el.textContent = t; clearTimeout(statusTimer); if (t) statusTimer = setTimeout(() => { el.textContent = ""; }, 3000); };
function setButton(id, icon, label){
  const b = $(id); b.querySelector("use").setAttribute("href", "#i-" + icon);
  b.querySelector(".t").textContent = label; if (b.getAttribute("aria-label")) b.setAttribute("aria-label", label);
}

let notes = [], duration = 0, pos = 0, playing = false, waitMode = false;
let loopA = null, loopB = null, access = null, ac = null, master, wet;
let recording = null, recorded = [], pedalDown = false, pedalSpans = [];
const held = new Map(), fresh = new Set(), sounding = new Map();
const mineVoices = new Map(), sustained = new Set();
