import { HALL_TABLES, SHIFT, STATIONS, createTentShift, nextStep, shout, stepTent, taken, tableAway, walkPace, wanted } from '../../js/missions-data-spengler.js';

// tests/helpers/festzelt-bots.mjs — waiters of different skill in the Spengler Cup's tent (js/missions-data-spengler.js)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HX = 0.95, HZ = 1.3;
export const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const blocked = (x, z) => x < -10.2 || x > 13 || z < -20 || z > 18.8 || HALL_TABLES.some((t) => Math.abs(x - t.x) < HX && Math.abs(z - t.z) < HZ);
const clear = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.2); for (let i = 1; i <= n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; };
// a way round the tables: breadth first over a grid of 0.4 m, then the furthest point of it in sight
const G = 0.4, NX = 60, NZ = 100, id = (x, z) => Math.round((x + 11) / G) * NZ + Math.round((z + 20) / G), at = (i) => ({ x: Math.floor(i / NZ) * G - 11, z: (i % NZ) * G - 20 });
const wall = new Uint8Array(NX * NZ).map((_, i) => { const p = at(i); return blocked(p.x, p.z) ? 1 : 0; });
function field(to) {
  const d = new Int32Array(NX * NZ).fill(-1), q = [id(to.x, to.z)];
  d[q[0]] = 0;
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const s of [1, -1, NZ, -NZ, NZ + 1, NZ - 1, -NZ + 1, -NZ - 1]) { const j = i + s; if (j < 0 || j >= d.length || d[j] >= 0 || wall[j]) continue; d[j] = d[i] + 1; q.push(j); } }
  return d;
}
function ahead(p, to, d) {
  if (clear(p, to)) return to;
  let i = id(p.x, p.z), best = null;
  if (d[i] < 0) { let m = 1e9; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const j = i + a * NZ + b; if (d[j] >= 0 && d[j] < m) { m = d[j]; best = j; } } if (best === null) return to; return at(best); }
  for (let k = 0; k < 40 && d[i] > 0; k++) { let n = i; for (const s of [1, -1, NZ, -NZ, NZ + 1, NZ - 1, -NZ + 1, -NZ - 1]) if (d[i + s] >= 0 && d[i + s] < d[n]) n = i + s; if (n === i) break; i = n; if (best === null || clear(p, at(i))) best = i; else break; }
  return best === null ? to : at(best);
}
/**
 * `pace`: the share of the quickest walk with a loaded tray; `smooth`: m/s² it allows itself; `eyes`: whether it goes round
 * guests and shouts; `dither`: s of standing about after each errand; `idle`: does nothing at all; `single`: one order at a time
 */
export function shift({ pace = 0.8, smooth = 5, eyes = true, dither = 0.2, idle = false, seed = 7, single = false, trace = null } = {}) {
  const g = createTentShift(seeded(seed)), p = { x: -0.6, z: 12.6, heading: -Math.PI }, dt = 1 / 60;
  let v = 0, wait = 0, n = null, d = null, goal = null;
  g.peak = 0;
  // an errand is finished before the next one is thought about
  const over = () => !n || n.kind === 'wait' || (n.o && !g.orders.includes(n.o)) || (n.kind === 'take' && n.o.state !== 'wave') || (n.kind === 'serve' && !n.o.items.some((k) => g.tray.includes(k))) || (n.kind === 'load' && (!(wanted(g)[n.id] > 0) || g.tray.length >= SHIFT.tray));
  while (!g.done && g.t < SHIFT.lastS + 5) {
    if (!idle) {
      if (over()) {
        const was = n?.kind;
        n = nextStep(g);
        if (single && n.kind === 'take' && taken(g).length) n = { kind: 'wait', x: STATIONS[0].x, z: STATIONS[0].z };
        if (n.kind !== 'wait' || was !== 'wait') { if (was && was !== 'wait') wait = dither; trace?.(g, n, p); }
        goal = n.o ? [[1.35, 0], [-1.35, 0], [0, 1.75], [0, -1.75]].map(([a, b]) => ({ x: n.x + a, z: n.z + b })).filter((q) => !blocked(q.x, q.z)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] : { x: n.x, z: n.z };
        d = field(goal);
      }
      wait -= dt;
      const there = n.o ? tableAway(HALL_TABLES[n.o.table], p) < SHIFT.near - 0.3 : Math.hypot(p.x - n.x, p.z - n.z) < SHIFT.reach - 0.4;
      const c = ahead(p, goal, d), far = Math.hypot(goal.x - p.x, goal.z - p.z), dist = Math.hypot(c.x - p.x, c.z - p.z), loaded = g.tray.length > 0;
      let a = Math.atan2(c.x - p.x, c.z - p.z) - p.heading; a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2;
      let want = there || wait > 0 ? 0 : walkPace(g) * (loaded ? pace : Math.min(1, pace + 0.15)) * clamp(1.25 - Math.abs(a), 0.15, 1);
      want = Math.min(want, Math.sqrt((c === goal ? 0.02 : 2.5) + 2 * smooth * Math.max(0, (c === goal ? far - 0.8 : dist))));
      if (eyes && loaded) {
        const q = g.guests.find((o) => { const x = o.x - p.x, z = o.z - p.z, s = Math.sin(p.heading), k = Math.cos(p.heading); return o.on && Math.hypot(x, z) < 2.6 && x * s + z * k > 0.3 && Math.abs(x * k - z * s) < 0.75; });
        if (q && !shout(g)) want = Math.min(want, q.aside > 0 ? 2 : 0.85);
      }
      const turn = Math.min(2.6, loaded ? (smooth * 1.4) / Math.max(0.8, v) : 2.6);
      p.heading += clamp(a * 6, -turn, turn) * dt;
      v += clamp(want - v, -smooth * 1.4 * dt, Math.min(5.5, smooth) * dt);
      p.x = clamp(p.x + Math.sin(p.heading) * v * dt, -10.1, 13); p.z = clamp(p.z + Math.cos(p.heading) * v * dt, -20, 18.8);
      // (the tables push one out, as the game's solids do)
      for (const t of HALL_TABLES) { const ox = HX - Math.abs(p.x - t.x), oz = HZ - Math.abs(p.z - t.z); if (ox > 0 && oz > 0) { if (ox < oz) p.x += ox * Math.sign(p.x - t.x || 1); else p.z += oz * Math.sign(p.z - t.z || 1); } }
    }
    stepTent(g, p, dt); if (g.tray.length) g.peak = Math.max(g.peak, g.lean); g.events.length = 0;
  }
  return g;
}
