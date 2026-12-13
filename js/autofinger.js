"use strict";
/* ---------- подбор пальцев: у каждой руки свой путь с наименьшим «неудобством» ---------- */
// Положение пальца в руке растёт вместе с высотой звука: у правой это сам палец, у левой 6 − палец.
function fingerPlan(sorted, right){
  // sorted — группы нот по времени: [{t, ns:[высоты по возрастанию]}]
  const black = n => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
  const combos = k => { const out = []; const rec = (from, cur) => { if (cur.length === k) return out.push(cur.slice()); for (let p = from; p <= 5; p++) { cur.push(p); rec(p + 1, cur); cur.pop(); } }; rec(1, []); return out; };
  const range = a => a <= 2 ? [1, 1] : a === 3 ? [1, 2] : a === 4 ? [2, 2] : a === 5 ? [2, 3] : a <= 7 ? [3, 4] : [4, 4]; // на сколько пальцев сдвигается рука при шаге на a полутонов
  const inner = (ns, ps) => { // удобство самой группы: ширина аккорда и чёрные клавиши под большим пальцем
    let c = 0; for (let i = 0; i < ns.length; i++) { const f = right ? ps[i] : 6 - ps[i]; if (f === 1 && black(ns[i])) c += .9; if (f === 5 && black(ns[i])) c += .3; }
    if (ns.length > 1) { const span = ns[ns.length - 1] - ns[0], dp = ps[ps.length - 1] - ps[0], reach = dp * 1.8 + .5; c += Math.abs(span - reach) * .35 + Math.max(0, span - reach - 1.5) * .8;
      for (let i = 1; i < ns.length - 1; i++) c += .3 * Math.abs(ps[0] + (ns[i] - ns[0]) / span * dp - ps[i]); }
    return c;
  };
  const step = (a, an, b, bn) => { // переход между соседними группами
    const ma = an.reduce((s, x) => s + x, 0) / an.length, mb = bn.reduce((s, x) => s + x, 0) / bn.length, pa = a.reduce((s, x) => s + x, 0) / a.length, pb = b.reduce((s, x) => s + x, 0) / b.length;
    const d = mb - ma, df = pb - pa;
    if (an.length === 1 && bn.length === 1 && d === 0) return df === 0 ? .4 : 1.2;
    if (Math.abs(d) < .5) return Math.abs(df) * .8;
    const [lo, hi] = range(Math.abs(d)), ad = Math.abs(df); let c = (ad < lo ? lo - ad : ad > hi ? ad - hi : 0) * .9 + (Math.sign(df) === Math.sign(d) || df === 0 ? 0 : 0);
    const cross = Math.sign(df) !== Math.sign(d) && df !== 0; // палец идёт против движения звука: подкладывание большого или перекладывание
    if (cross) { const th = right ? 1 : 5, ok = an.length === 1 && bn.length === 1 && Math.abs(d) <= 4 && ((pb === th && Math.abs(pa - th) >= 2) || (pa === th && Math.abs(pb - th) >= 2)); c = ok ? 1.3 + Math.abs(d) * .25 : c + 4; }
    if (df === 0 && Math.abs(d) > 2) c += 1 + Math.abs(d) * .5; // та же клавиша-палец на другой высоте: рука должна прыгнуть
    const avail = Math.abs(df) * 1.9 + 1; if (!cross) c += Math.max(0, Math.abs(d) - avail) * .7;
    return c;
  };
  let layer = null; const back = [];
  sorted.forEach((g, gi) => {
    const k = Math.min(5, g.ns.length), ns = g.ns.slice(0, 5), opts = combos(k);
    const cur = opts.map(ps => {
      const own = inner(ns, ps);
      if (!layer) return {ps, cost:own, from:-1};
      let best = null; layer.forEach((p, pi) => { const c = p.cost + own + step(p.ps, sorted[gi - 1].ns.slice(0, 5), ps, ns); if (!best || c < best.cost) best = {ps, cost:c, from:pi}; });
      return best;
    });
    back.push(cur); layer = cur;
  });
  const out = new Array(sorted.length); if (!layer) return out;
  let at = layer.reduce((b, p, i) => p.cost < layer[b].cost ? i : b, 0);
  for (let gi = sorted.length - 1; gi >= 0; gi--) { const p = back[gi][at]; out[gi] = p.ps.map(x => right ? x : 6 - x); at = p.from; }
  return out;
}
function autoFinger(list){
  let count = 0;
  for (const right of [true, false]) {
    const hand = list.filter(e => !!e.right === right).sort((a, b) => a.start - b.start || a.n - b.n), groups = [];
    for (const e of hand) { const g = groups[groups.length - 1]; if (g && e.start - g.t < .06) g.items.push(e); else groups.push({t:e.start, items:[e], ns:[]}); }
    groups.forEach(g => { g.items.sort((a, b) => a.n - b.n); g.ns = g.items.map(e => e.n); });
    const plan = fingerPlan(groups, right);
    groups.forEach((g, i) => g.items.forEach((e, j) => { // у аккорда в левой руке самый низкий звук — мизинец, поэтому порядок зеркальный
      const f = plan[i][Math.min(j, plan[i].length - 1)]; e.finger = right ? f : f; count++; }));
  }
  return count;
}
$("autoFinger").onclick = () => {
  if (!notes.length) return status("Сначала выберите пьесу.");
  const n = autoFinger(notes); $("fingers").checked = true; $("fingers").dispatchEvent(new Event("change"));
  status(`Пальцы подобраны для ${n} нот. Они видны на падающих нотах; это совет, а не правило.`);
};
