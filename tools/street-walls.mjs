// tools/street-walls.mjs — the retaining walls along the streets, found in the 2 m terrain model (swissALTI3D), for
// tools/build-davos-terrain.mjs. The bare-earth model keeps a wall as a step one or two pixels wide: beside the
// carriageway the ground jumps by metres within two or three metres (the Hofstrasse's ramp down to the underpass under
// the RhB between its walls, the Tanzbühlstrasse above it, the hairpins of the Salzgäbastrasse). The 8 m grid draws such
// a step as a green bank a cell wide; the terrain tool cuts the ground there instead (two surfaces meeting at a vertical
// line, js/terrain-grid.js) and js/street-walls.js stands the wall in the cut.
//
// Along every street (the ways the terrain lays a bed for, off the bridges and tunnels) every STEP m, on both sides,
// the model is read across the verge out to REACH m beyond the kerb, and the window of WINDOW m where it changes most is
// a wall's step when it changes by MIN_HEIGHT m or more there while the ground just before and just after the window
// changes by at most LOCAL of that in the same direction (a natural slope or an embankment changes evenly, a wall at
// once). The steps along a side chain into walls (at most one sample missed, the wall's line jumping by no more than
// JUMP m), smoothed, MIN_LENGTH m or longer. Not by the houses (the model keeps their pits: a step beside a house is its
// basement more often than a wall), the railways, the rivers and lakes, the bridges and tunnels, nor in or within OTHER_CLEAR m of
// another street's carriageway on its own street's side (one beyond it, up on its top, only kept off its line); where two streets see the same wall (the ramp from below, the street from above) the longer run keeps it.
import { lonLatToWorld } from '../js/davos-frame.js';
import { isBedded, isForestRoad, streetWidth } from './road-widths.mjs';

const FOREST_HOUSE = 12; // m
export const WALLS = { STEP: 2, REACH: 9, WINDOW: 2.5, MIN_HEIGHT: 1.5, LOCAL: 0.45, MIN_LENGTH: 8, JUMP: 1.5, INTRUDE: 2, KERB: 0.4, HOUSE_CLEAR: 2.5, OTHER_CLEAR: 1.5 };
const isOn = (v) => !!v && v !== 'no';

/**
 * Segments in a spatial hash (32 m), each { ax, az, bx, bz, r } with a clearance r (and the way `id` it belongs to, s0..s1
 * m along it); near(x, z, not, pad, at) → whether within r + pad of one, leaving out way `not` — all of it, or with `at`
 * only its stretch within OWN_SPAN m along it of `at` (a hairpin's other leg counts)
 */
const OWN_SPAN = 25, KEEP_OFF = 0.3;
export function segIndex() {
  const H = 32, hash = new Map(), M = 3;
  const add = (a, b, r, id = 0, s0 = 0, s1 = 0) => {
    const s = { ax: a.x, az: a.z, bx: b.x, bz: b.z, r, id, s0, s1 };
    for (let i = Math.floor((Math.min(a.x, b.x) - r - M) / H); i <= Math.floor((Math.max(a.x, b.x) + r + M) / H); i++) {
      for (let j = Math.floor((Math.min(a.z, b.z) - r - M) / H); j <= Math.floor((Math.max(a.z, b.z) + r + M) / H); j++) {
        const k = i * 65536 + j;
        if (!hash.has(k)) hash.set(k, []);
        hash.get(k).push(s);
      }
    }
  };
  // (`out`: the wall's normal away from its street — a carriageway beyond the wall, the street up on its top, needs
  // only to keep off its line, by KEEP_OFF m)
  const near = (x, z, not = -1, pad = 0, at = null, out = null, also = null) => {
    for (const s of hash.get(Math.floor(x / H) * 65536 + Math.floor(z / H)) || []) {
      if (s.id === not && (at === null || (s.s1 > at - OWN_SPAN && s.s0 < at + OWN_SPAN))) continue;
      if (also && also.has(s.id)) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1e-9)));
      const qx = s.ax + f * dx - x, qz = s.az + f * dz - z, beyond = out && qx * out[0] + qz * out[1] > 0;
      if (Math.hypot(qx, qz) < s.r + (beyond ? KEEP_OFF : pad)) return true;
    }
    return false;
  };
  return { add, near };
}

/**
 * The walls: [{ id, way, kind ('cut': the street below, the wall holds the slope back; 'fill': the street above, the
 * wall holds it up), pts: [{ x, z, foot, top }] (the wall's line, the ground at its foot and at its top from the model,
 * world frame m a.s.l. − H0 not applied: as `model` gives them), length }], longest first.
 * `model(x, z)`: the 2 m model's height; `inHouse(x, z)`: whether in a building's footprint; `inWater(x, z)`: a lake.
 */
// (`openAt(x, z)`: where the tracks and bridges do not bar a wall — the street under a rail bridge, whose abutments
// are walls along it)
export function detectStreetWalls({ osm, model, inHouse, inWater = () => false, bounds = null, debugAt = null, openAt = () => false, downhill = () => false }) {
  const debug = (x, z, ...a) => { if (debugAt && Math.hypot(x - debugAt[0], z - debugAt[1]) < debugAt[2]) console.log('[walls]', x.toFixed(1), z.toFixed(1), ...a); };
  const { STEP, REACH, WINDOW, MIN_HEIGHT, LOCAL, MIN_LENGTH, JUMP, INTRUDE, KERB, HOUSE_CLEAR, OTHER_CLEAR } = WALLS;
  // What a wall may not stand in or by
  const barred = segIndex(), carriageways = segIndex();
  const streets = [], forest = new Set(), crossing = segIndex();
  for (const e of osm.elements) {
    const t = e.tags || {};
    if (e.type !== 'way' || !e.geometry) continue;
    const pts = e.geometry.map((p) => lonLatToWorld(p.lon, p.lat));
    const carried = isOn(t.bridge) || (isOn(t.tunnel) && t.tunnel !== 'building_passage') || t.covered === 'yes';
    const below = t.location === 'underground' || (parseFloat(t.layer) || 0) < 0;
    let r = 0;
    if ((t.highway || t.railway) && (carried || below)) r = isOn(t.bridge) ? 12 : 8;
    else if (t.railway && !/^(abandoned|razed|proposed|platform|construction)$/.test(t.railway)) r = 7;
    else if (/^(river|stream|canal)$/.test(t.waterway || '')) r = t.waterway === 'stream' ? 4 : 8;
    if (r) for (let k = 1; k < pts.length; k++) barred.add(pts[k - 1], pts[k], r);
    if (/^(path|footway|steps|bridleway|cycleway|track)$/.test(t.highway || '')) for (let k = 1; k < pts.length; k++) crossing.add(pts[k - 1], pts[k], 2.5, e.id);
    if (isBedded(t) && t.area !== 'yes') {
      const half = streetWidth(t, t.highway.replace(/_link$/, '')) / 2;
      for (let k = 1, s = 0; k < pts.length; k++) {
        const L = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
        carriageways.add(pts[k - 1], pts[k], half, e.id, s, s + L);
        s += L;
      }
      if (isForestRoad(t)) forest.add(e.id);
      if (!carried && !below) streets.push({ e, pts, half });
    }
  }
  // (the same street carried on by the next way at either end: its carriageway is the wall's own street's)
  const atEnd = new Map();
  for (const { e } of streets) if (e.nodes && e.tags.name) for (const id of [e.nodes[0], e.nodes.at(-1)]) {
    if (!atEnd.has(id)) atEnd.set(id, []);
    atEnd.get(id).push(e);
  }
  const continuing = (e) => new Set([e.nodes?.[0], e.nodes?.at(-1)].flatMap((id) => (atEnd.get(id) || []).filter((o) => o !== e && o.tags.name === e.tags.name).map((o) => o.id)));
  const runs = [];
  for (const { e, pts, half } of streets) {
    if (bounds && pts.every((p) => p.x < bounds[0] || p.x > bounds[2] || p.z < bounds[1] || p.z > bounds[3])) continue;
    // samples every STEP m with the way's direction
    const S = [];
    let s = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 1e-3) continue;
      const n = Math.max(1, Math.ceil(L / STEP));
      for (let m = S.length ? 1 : 0; m <= n; m++) S.push({ x: a.x + ((b.x - a.x) * m) / n, z: a.z + ((b.z - a.z) * m) / n, s: s + (L * m) / n, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L });
      s += L;
    }
    for (const side of [-1, 1]) {
      const hits = S.map((p) => {
        const nx = -p.uz * side, nz = p.ux * side;
        const g = (o) => model(p.x + nx * o, p.z + nz * o);
        let best = null;
        for (let o = half - INTRUDE - 0.5; o + WINDOW <= half + REACH; o += 0.5) {
          const d = g(o + WINDOW) - g(o);
          if (Number.isFinite(d) && (!best || Math.abs(d) > Math.abs(best.d))) best = { o, d };
        }
        if (!best || Math.abs(best.d) < MIN_HEIGHT) { debug(p.x, p.z, e.id, side, 'low', best && best.d.toFixed(1)); return null; }
        const sign = Math.sign(best.d), before = (g(best.o) - g(best.o - 2)) * sign, after = (g(best.o + WINDOW + 2) - g(best.o + WINDOW)) * sign;
        if (!(before <= LOCAL * Math.abs(best.d)) || !(after <= LOCAL * Math.abs(best.d))) { debug(p.x, p.z, e.id, side, 'spread', best.o, best.d.toFixed(1), before.toFixed(1), after.toFixed(1)); return null; }
        // (the wall's line: the steepest metre in the window)
        let oc = best.o + WINDOW / 2, steep = -Infinity;
        for (let o = best.o; o + 1 <= best.o + WINDOW + 1e-6; o += 0.25) {
          const d = (g(o + 1) - g(o)) * sign;
          if (d > steep) { steep = d; oc = o + 0.5; }
        }
        if (oc < half - INTRUDE) { debug(p.x, p.z, e.id, side, 'close', oc); return null; }
        const lo = g(sign > 0 ? best.o : best.o + WINDOW), hi = g(sign > 0 ? best.o + WINDOW : best.o);
        return { oc: Math.max(oc, half + KERB), foot: Math.min(lo, hi), top: Math.max(lo, hi), kind: sign > 0 ? 'cut' : 'fill', nx, nz };
      });
      // chain
      let run = null, miss = 0;
      const close = () => { if (run && run.length * STEP >= MIN_LENGTH) runs.push({ way: e.id, also: continuing(e), side, half, samples: run }); run = null; };
      for (let k = 0; k < S.length; k++) {
        const h = hits[k];
        if (h && run && run[run.length - 1].kind === h.kind && Math.abs(run[run.length - 1].oc - h.oc) <= JUMP) { run.push({ ...S[k], ...h }); miss = 0; continue; }
        if (!h && run && miss < 1) { miss++; continue; }
        close();
        if (h) { run = [{ ...S[k], ...h }]; miss = 0; }
      }
      close();
    }
  }
  // The runs as lines: the wall's offset smoothed (a median of three, then a mean of three), the points barred cut out
  const lines = [];
  for (const r of runs) {
    const sm = r.samples.map((p, k, a) => {
      const w = a.slice(Math.max(0, k - 1), k + 2).map((q) => q.oc).sort((u, v) => u - v);
      return w[w.length >> 1];
    }).map((_, k, a) => a.slice(Math.max(0, k - 1), k + 2).reduce((u, v) => u + v, 0) / a.slice(Math.max(0, k - 1), k + 2).length);
    let cur = [];
    const flush = () => { if (cur.length >= 2) lines.push({ way: r.way, kind: r.samples[0].kind, pts: cur }); cur = []; };
    r.samples.forEach((p, k) => {
      const o = sm[k], x = p.x + p.nx * o, z = p.z + p.nz * o;
      const probe = [[0, 0], [-1, 0], [1, 0], [-HOUSE_CLEAR, 0], [HOUSE_CLEAR, 0], [0, 2], [0, -2], [-HOUSE_CLEAR, 2], [HOUSE_CLEAR, 2], [-HOUSE_CLEAR, -2], [HOUSE_CLEAR, -2]];
      const bad = probe.some(([a, b]) => inHouse(x + p.nx * a + p.ux * b, z + p.nz * a + p.uz * b)) || inWater(x, z) || (barred.near(x, z) && !openAt(x, z)) ||
        carriageways.near(x, z, r.way, OTHER_CLEAR, p.s, [p.nx, p.nz], r.also);
      // (a forest road's: none across a path, a ski run or a sled run, `downhill`, nor within FOREST_HOUSE m of a house)
      if (!bad && forest.has(r.way) && (downhill(x, z) || crossing.near(x, z, r.way) || [4, 8, FOREST_HOUSE].some((d) => [0, 1, 2, 3, 4, 5, 6, 7].some((q) => inHouse(x + Math.cos((q * Math.PI) / 4) * d, z + Math.sin((q * Math.PI) / 4) * d))))) { flush(); return; }
      if (bad) { debug(x, z, r.way, 'barred', inWater(x, z), barred.near(x, z), carriageways.near(x, z, r.way, OTHER_CLEAR, p.s, [p.nx, p.nz], r.also)); flush(); return; }
      cur.push({ x, z, foot: p.foot, top: p.top, nx: p.nx, nz: p.nz });
    });
    flush();
  }
  // Longest first; a line's points within 3 m of a wall already taken go (the same wall seen from the other street)
  const len = (pts) => pts.reduce((sum, p, k) => sum + (k ? Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z) : 0), 0);
  lines.sort((a, b) => len(b.pts) - len(a.pts));
  const taken = segIndex(), walls = [];
  for (const l of lines) {
    let cur = [];
    const flush = () => {
      const L = len(cur);
      if (L >= MIN_LENGTH) {
        walls.push({ way: l.way, kind: l.kind, forest: forest.has(l.way), pts: cur, length: L });
        for (let k = 1; k < cur.length; k++) taken.add(cur[k - 1], cur[k], 3);
      }
      cur = [];
    };
    for (const p of l.pts) { if (taken.near(p.x, p.z)) flush(); else cur.push(p); }
    flush();
  }
  walls.forEach((w, i) => { w.id = i; });
  return walls;
}
