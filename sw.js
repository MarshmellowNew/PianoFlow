// Свои файлы берём из сети (чтобы приходили обновления), без интернета из кэша.
// Движок нот и звуки инструментов не меняются: после первой загрузки берутся из кэша.
const CACHE = "piano-flow-82";
const SHELL = ["./", "index.html", "css/style.css", "manifest.webmanifest", "icons/icon.svg", "js/state.js", "js/verify.js","js/musicxml.js","js/zoom.js", "js/library.js", "js/sound.js", "js/input.js", "js/midi-file.js", "js/player.js", "js/score.js", "js/editor.js", "js/draw.js", "js/ui.js", "js/history.js", "js/main.js", "js/lessons.js","js/lessons-more.js","js/weak.js","js/trainer.js","js/quiz.js","js/scales.js","js/progress.js","js/take.js","js/device.js","js/drills.js","js/metronome.js","js/sight.js","js/course.js","js/chords-audio.js","js/accomp.js","js/notate.js","js/rec.js","js/fingers.js","js/audio-clean.js","js/game.js","js/jam.js","js/remind.js","js/transpose.js","js/welcome.js","js/beginner.js", "js/nav.js", "js/ui-mode.js", "js/autofinger.js", "js/hands.js", "js/omr.js", "js/photo.js","js/guide.js","docs/guide/g1-menu.png","docs/guide/g2-pages.png","docs/guide/g3-new.png","docs/guide/g4-rest.png","docs/guide/g5-note.png","docs/guide/g7-over.png", "docs/guide/g8-bar.png", "docs/guide/g9-verify.png","docs/guide/g6-chord.png","js/help.js","vendor/pdf.min.js","vendor/pdf.worker.min.js", "js/practice.js","vendor/fonts/golos-text-cyrillic-400-normal.woff2","vendor/fonts/golos-text-latin-400-normal.woff2","vendor/fonts/golos-text-cyrillic-500-normal.woff2","vendor/fonts/golos-text-latin-500-normal.woff2","vendor/fonts/golos-text-cyrillic-600-normal.woff2","vendor/fonts/golos-text-latin-600-normal.woff2","vendor/fonts/golos-text-cyrillic-700-normal.woff2","vendor/fonts/golos-text-latin-700-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("piano-flow-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const own = new URL(e.request.url).origin === location.origin;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(e.request);
    if (saved && !own) return saved;
    try { const fresh = await fetch(e.request, own ? {cache:"no-cache"} : undefined); if (fresh.ok) cache.put(e.request, fresh.clone()); return fresh; }
    catch (error) { if (saved) return saved; throw error; }
  }));
});
