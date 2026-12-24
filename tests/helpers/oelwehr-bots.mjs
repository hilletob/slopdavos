import { OIL, createLake, stepLake } from '../../js/missions-data-oelwehr.js';

// Players for the oil on the lake: `skill` 0..1 (how close and how steadily they lay the boom, how well they find the thick film)
const DT = 1 / 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export function lakeBot(g, skill = 1) {
  let way = null, i = 0, goal = null, think = 0;
  const live = () => g.blobs.filter((b) => b.on && !b.lost);
  const to = (x, z, v) => { const a = wrap(Math.atan2(x - g.x, z - g.z) - g.h); return { gas: Math.abs(a) > 1.6 ? 0.35 : clamp((v - g.v) * 0.8 + v / 8, -0.4, 1), steer: clamp(a * 2, -1, 1) }; };
  /** The way round: the slick's hull (without its outermost bits), a margin outside it; a poor hand draws a circle */
  const round = () => {
    const L = live(); let x = 0, z = 0; for (const b of L) { x += b.x / L.length; z += b.z / L.length; }
    const N = 28, out = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), far = L.map((b) => (b.x - x) * s + (b.z - z) * c).sort((p, q) => p - q);
      out.push({ s, c, d: skill > 0.55 ? far[Math.floor(far.length * (0.93 + 0.05 * skill))] + 3.6 + (1 - skill) * 3 : 24 });
    }
    // (the support lines' corners)
    return { x, z, pts: out.map((p, k) => { const q = out[(k + 1) % N], det = p.s * q.c - p.c * q.s; return { x: (p.d * q.c - q.d * p.c) / det, z: (p.s * q.d - q.s * p.d) / det }; }) };
  };
  return () => {
    const inp = { gas: 0, steer: 0, act: false, horn: false, x: 0, z: 0, pump: false };
    if (g.phase === 'boat' || g.phase === 'tow') {
      const w = OIL.wind;
      if (!way) { way = round(); way.t = g.t; let m = 1e9; way.pts.forEach((p, k) => { const d = Math.hypot(way.x + p.x - g.x, way.z + p.z - g.z); if (d < m) { m = d; i = k; } }); }
      const T = g.t - way.t, at = (k) => { const p = way.pts[(k + 28) % 28]; return { x: way.x + p.x + w.x * T, z: way.z + p.z + w.z * T }; }; // (the slick goes on drifting)
      if (skill > 0.5 && g.ducks.some((d) => !d.oiled && Math.hypot(d.x - g.x, d.z - g.z) < 32) && !g.safe) inp.horn = true;
      const p = at(i);
      if (g.phase === 'boat') {
        if (Math.hypot(p.x - g.x, p.z - g.z) < 4.5 && !g.acted) { inp.act = true; i++; way.n = 0; return inp; }
        return { ...inp, ...to(p.x, p.z, 6) };
      }
      const buoy = g.boom[0];
      if (g.paid > 24 && Math.hypot(g.x - buoy.x, g.z - buoy.z) < OIL.boom.hook) { inp.act = !g.acted; return { ...inp, ...to(buoy.x, buoy.z, 1.5) }; }
      if (way.n >= 25 || g.tension > 0) return { ...inp, ...to(buoy.x, buoy.z, g.tension > 0 ? 1.4 : 3) };
      if (Math.hypot(p.x - g.x, p.z - g.z) < 4) { i++; way.n++; }
      return { ...inp, ...to(p.x, p.z, g.slipping && skill > 0.4 ? 1.8 : 4) };
    }
    if ((think -= DT) <= 0 || !goal) {
      think = 0.4 + (1 - skill) * 1.6;
      const L = g.blobs.filter((b) => b.on && b.in); let best = -1;
      for (const b of L) { let n = 0; for (const o of L) if (Math.abs(o.x - b.x) < 3 && Math.hypot(o.x - b.x, o.z - b.z) < OIL.skim.reach) n++; const q = n - Math.hypot(b.x - g.skim.x, b.z - g.skim.z) * (0.25 + 0.4 * (1 - skill)); if (q > best || !goal) { best = q; goal = b; } }
      if (skill < 0.5 && L.length) goal = L[Math.floor(((g.t * 13.7) % 1) * L.length)];
    }
    if (goal) { const dx = goal.x - g.skim.x, dz = goal.z - g.skim.z, d = Math.hypot(dx, dz); if (d > 0.4) { inp.x = (dx / d) * Math.min(1, d / 2); inp.z = (dz / d) * Math.min(1, d / 2); } }
    inp.pump = g.density > 0.1 + 0.2 * skill;
    if (skill < 0.4) inp.pump = true;
    return inp;
  };
}
export function playLake(skill = 1, { seed = 4711, limit = 500 } = {}) {
  const g = createLake(seed), bot = lakeBot(g, skill), log = {};
  while (g.phase !== 'done' && g.t < limit && g.lost < OIL.n * 0.45) { stepLake(g, DT, bot()); for (const e of g.events) log[e.kind] = (log[e.kind] || 0) + 1; g.events.length = 0; }
  return { g, log };
}
