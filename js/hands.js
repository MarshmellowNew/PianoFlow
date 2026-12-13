// Умное деление на руки: не по границе До4, а так, чтобы каждой руке хватало пяти пальцев,
// аккорд помещался в руку, а положение руки менялось как можно меньше.
// Обе руки могут играть высоко или низко; если нот больше, чем пальцев, лишние уходят другой руке.
function smartHands(list){
  const sorted = list.map((e, i) => i).sort((a, b) => list[a].start - list[b].start || list[a].n - list[b].n);
  const clusters = [];
  for (const i of sorted) {
    const c = clusters[clusters.length - 1];
    if (c && list[i].start - c.t < .06) c.ids.push(i); else clusters.push({t:list[i].start, ids:[i]});
  }
  const cost = (ns, right) => { // ns: высоты нот одной руки, по возрастанию
    if (!ns.length) return 0;
    let c = 0; const span = ns[ns.length - 1] - ns[0];
    if (ns.length > 5) c += 40 * (ns.length - 5);
    if (span > 7 && span <= 9) c += (span - 7) * .25;
    if (span > 14) c += 40 + (span - 14) * 4; else if (span > 12) c += 5; else if (span > 9) c += (span - 9) * .5;
    for (const n of ns) c += right ? .03 * Math.max(0, 60 - n) : .03 * Math.max(0, n - 60);
    return c;
  };
  const centre = ns => ns.length ? (ns[0] + ns[ns.length - 1]) / 2 : null;
  const move = (now, prev, dt) => now === null || prev === null ? 0 : .08 * Math.max(0, Math.abs(now - prev) - 4) / (.2 + dt);
  let layer = null;
  const back = [];
  clusters.forEach((cl, ci) => {
    const ns = cl.ids.map(i => list[i].n).sort((a, b) => a - b), m = ns.length;
    const ks = []; if (m <= 10) for (let k = 0; k <= m; k++) ks.push(k); else ks.push(Math.max(0, ns.findIndex(n => n >= 60)), Math.floor(m / 2));
    const next = ks.map(k => {
      const L = ns.slice(0, k), R = ns.slice(k), base = cost(L, false) + cost(R, true);
      const cl_ = centre(L), cr = centre(R);
      if (!layer) return {k, cost:base, cL:cl_, cR:cr, from:-1};
      let best = null;
      layer.forEach((p, pi) => {
        const dt = cl.t - clusters[ci - 1].t;
        const total = p.cost + base + move(cl_, p.cL, dt) + move(cr, p.cR, dt);
        if (!best || total < best.cost) best = {k, cost:total, cL:cl_ ?? p.cL, cR:cr ?? p.cR, from:pi};
      });
      return best;
    });
    back.push({ks, next, ns}); layer = next;
  });
  let at = layer ? layer.reduce((b, p, i) => p.cost < layer[b].cost ? i : b, 0) : 0;
  for (let ci = clusters.length - 1; ci >= 0; ci--) {
    const {next, ns} = back[ci], p = next[at], cl = clusters[ci];
    const ids = cl.ids.slice().sort((a, b) => list[a].n - list[b].n);
    ids.forEach((id, j) => list[id].right = j >= p.k);
    at = p.from;
  }
  return list;
}
