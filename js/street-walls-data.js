// js/street-walls-data.js — the retaining walls along the streets as the terrain cuts them (pure: no three.js, for
// js/street-walls.js and the tests). tools/street-walls.mjs finds them in the 2 m model, tools/build-davos-terrain.mjs cuts
// the ground along them (js/terrain-grid.js fine.cuts: per 8 m cell a chord of the wall's line, the ground at the wall's
// foot on one side of it, the ground at its top on the other). The wall stands on the chord: its face from below the
// foot's ground up to the top's, a coping on top, its back in the ground on the top's side. Its heights are read off the
// two surfaces themselves, so the wall closes the step exactly, also where it comes down to nothing at its ends.
import { gridHeightOn } from './terrain-grid.js';

export const THICK = 0.4; // (m) the wall from its face back into the top's ground
export const COPE = 0.12; // (m) the coping over the top's ground (none on a rock face)
export const DEPTH = 0.8; // (m) the face down into the foot's ground (the foot's surface is the fine level's, a hand off the model)
export const BURY = 0.4; // (m) the back down into the top's ground
export const SAMPLE = 2; // (m) at most between the points along a wall
export const KIND = { concrete: 0, rubble: 1, rock: 2, coping: 3, steel: 4 };
/** Walls with a railing of three steel bars on them, each by a point of its line (the photographs: the two before the Grandhotel Belvédère) */
export const RAILED = [[-280.0, -492.2], [-262.0, -502.6], [-329.3, -454.1]];
export const RAIL = { bars: [0.3, 0.65, 1.0], post: 2.4, thick: 0.05 }; // m over the coping, along it
const railed = (l) => RAILED.some(([x, z]) => l.pts.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6));
/** The railings of `lines` as a few triangles: [position, s] per corner, handed to `quad` */
function railings(lines, quad) {
  for (const { pts } of lines.filter(railed)) {
    const mid = (p, y) => [p.x + p.hx * THICK / 2, p.top + COPE + y, p.z + p.hz * THICK / 2, p.s], t = RAIL.thick / 2;
    // (a bar: its two sides and its top)
    for (const y of RAIL.bars) for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], off = (p, e, h) => { const m = mid(p, y + h); return [m[0] + p.hx * e, m[1], m[2] + p.hz * e, m[3]]; };
      quad(off(a, -t, -t), off(b, -t, -t), off(b, -t, t), off(a, -t, t)); quad(off(b, t, -t), off(a, t, -t), off(a, t, t), off(b, t, t)); quad(off(a, -t, t), off(b, -t, t), off(b, t, t), off(a, t, t));
    }
    const long = pts.at(-1).s, n = Math.max(1, Math.round(long / RAIL.post));
    for (let m = 0; m <= n; m++) {
      const s = (long * m) / n, k = Math.max(1, pts.findIndex((p) => p.s >= s - 1e-6)), a = pts[k - 1], b = pts[k], f = (s - a.s) / (b.s - a.s || 1), at = { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, hx: a.hx, hz: a.hz, top: a.top + (b.top - a.top) * f, s };
      const c = (u, v, y) => { const q = mid(at, y); return [q[0] + at.hx * u - at.hz * v, q[1], q[2] + at.hz * u + at.hx * v, s]; }, w = 0.035, ring = [[-w, -w], [w, -w], [w, w], [-w, w]];
      for (let e = 0; e < 4; e++) { const [u0, v0] = ring[e], [u1, v1] = ring[(e + 1) % 4]; quad(c(u0, v0, -0.05), c(u1, v1, -0.05), c(u1, v1, 1.02), c(u0, v0, 1.02)); }
    }
  }
}

/**
 * The walls of `grid` (a parsed terrain): [{ id, kind ('concrete' | 'rubble' | 'rock'), pts: [{ x, z, foot, ground,
 * top, hx, hz, s }] }] — the points along the wall's line every SAMPLE m at most (and at every chord's ends), the ground
 * at the foot and behind the wall there, the coping's height (smoothTop), (hx, hz) the unit normal towards the top, s the
 * distance along the wall.
 */
// What is left of a chord where a way runs across it (`skip`): the wall ends on either side of it
function outside(c, skip) {
  const n = Math.max(1, Math.ceil(Math.hypot(c.bx - c.ax, c.bz - c.az) / 0.25)), at = (t) => [c.ax + (c.bx - c.ax) * t, c.az + (c.bz - c.az) * t], free = Array.from({ length: n }, (_, i) => !skip(...at((i + 0.5) / n)));
  if (free.every(Boolean)) return [c];
  const out = [];
  for (let i = 0; i < n; i++) {
    if (!free[i]) continue;
    let e = i; while (e + 1 < n && free[e + 1]) e++;
    const a = i ? at(i / n) : [c.ax, c.az], b = e < n - 1 ? at((e + 1) / n) : [c.bx, c.bz];
    out.push({ ...c, ax: a[0], az: a[1], bx: b[0], bz: b[1] });
    i = e;
  }
  return out;
}

export function wallLines(grid, { blunt = () => false, skip = () => false } = {}) {
  const cuts = grid.fine?.cuts;
  if (!cuts || !cuts.size) return [];
  const byWall = new Map();
  for (const cut of cuts.values()) {
    for (const c of cut.chords.flatMap((chord) => outside(chord, skip))) {
      if (!byWall.has(c.wall)) byWall.set(c.wall, []);
      byWall.get(c.wall).push(c);
    }
  }
  const lines = [];
  for (const [id, list] of [...byWall].sort((a, b) => a[0] - b[0])) {
    list.sort((a, b) => a.seq - b.seq);
    // (a wall a level car park cleared a cell of, js/level-lots.js: its runs on either side, each a wall of its own)
    const runs = [[list[0]]];
    for (let k = 1; k < list.length; k++) {
      const p = list[k - 1], c = list[k];
      if (c.seq === p.seq + 1 && Math.hypot(c.ax - p.bx, c.az - p.bz) < 1e-3) runs[runs.length - 1].push(c);
      else runs.push([c]);
    }
    for (const run of runs) {
      const pts = [];
      let s = 0;
      run.forEach((c, k) => {
        const dx = c.bx - c.ax, dz = c.bz - c.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
        const hx = c.left ? -uz : uz, hz = c.left ? ux : -ux;
        const n = Math.max(1, Math.ceil(L / SAMPLE));
        for (let m = k ? 1 : 0; m <= n; m++) {
          const x = c.ax + (dx * m) / n, z = c.az + (dz * m) / n;
          pts.push({ x, z, hx, hz, s: s + (L * m) / n });
        }
        // (where two chords meet, the normal halfway between theirs)
        if (k) {
          const at = pts.length - n - 1, q = pts[at], nx = q.hx + hx, nz = q.hz + hz, l = Math.hypot(nx, nz) || 1;
          q.hx = nx / l; q.hz = nz / l;
        }
        s += L;
      });
      for (const p of pts) {
        const e = 0.05;
        p.foot = gridHeightOn(grid, p.x, p.z, p.x - p.hx * e, p.z - p.hz * e);
        p.ground = p.top = Math.max(p.foot, gridHeightOn(grid, p.x, p.z, p.x + p.hx * e, p.z + p.hz * e));
      }
      smoothTop(pts);
      // (its ends where it stands no higher than MIN_HEIGHT over its foot left off, but the point where it starts to:
      // there the cut is the ground's own step, and the coping would lie on the ground as a thin plate — and at an end
      // `blunt` names, a wing wall by a rail bridge's abutment, not)
      const tall = (h) => (p) => p.top - p.foot >= h;
      // (a step of the ground no higher than LOW all along: an edge of stones level with the ground behind it. With a
      // coping and a parapet it lay beside the pavement like a white plank)
      const low = !pts.some(tall(LOW)), least = low ? 0.12 : MIN_HEIGHT;
      if (low) for (const p of pts) p.top = p.ground;
      let i0 = pts.findIndex(tall(least)), i1 = pts.findLastIndex(tall(least));
      if (i0 < 0) continue;
      // (there it runs on to the cut's end, no lower than BLUNT m over its foot: the step's last metres closed behind it,
      // its end face upright)
      if (blunt(pts[0].x, pts[0].z) && pts.some(tall(BLUNT))) { for (let k = 0; k < pts.findIndex(tall(BLUNT)); k++) pts[k].top = pts[k].foot + BLUNT; i0 = 0; } else i0 = Math.max(0, i0 - 1);
      if (blunt(pts.at(-1).x, pts.at(-1).z) && pts.some(tall(BLUNT))) { for (let k = pts.length - 1; k > pts.findLastIndex(tall(BLUNT)); k--) pts[k].top = pts[k].foot + BLUNT; i1 = pts.length - 1; } else i1 = Math.min(pts.length - 1, i1 + 1);
      const kept = pts.slice(i0, i1 + 1);
      if (kept.length >= 2) lines.push({ id, kind: low && run[0].kind === 'concrete' ? 'rubble' : run[0].kind, pts: kept, low });
    }
  }
  return lines;
}

/**
 * The coping's line along a wall (`pts` of wallLines, in place): the ground behind it on the 4 m lattice rises and falls
 * between the vertices, a wall's top runs straight — the upper envelope over TOP_SPAN m either side, averaged, never
 * under the ground (where the coping stands over it, a parapet), the two ends as they are (the wall comes down there).
 */
export const TOP_SPAN = 6;
export const LOW = 0.7; // (m) a wall nowhere higher than this is a mere edge
export const MIN_HEIGHT = 0.3, BLUNT = 0.8; // (m) a wall's ends lower than this over its foot are not drawn
// (and never more than PARAPET m over it: where the ground behind falls away — a wing wall down an embankment's slope —
// the wall comes down with it, no free-standing arch)
export const PARAPET = 0.5;
function smoothTop(pts) {
  const n = pts.length;
  if (n < 5) return;
  const env = pts.map((p, k) => {
    let m = -Infinity;
    for (let q = k; q >= 0 && p.s - pts[q].s <= TOP_SPAN; q--) m = Math.max(m, pts[q].ground);
    for (let q = k; q < n && pts[q].s - p.s <= TOP_SPAN; q++) m = Math.max(m, pts[q].ground);
    return m;
  });
  for (let k = 1; k < n - 1; k++) {
    let sum = 0, c = 0;
    for (let q = k; q >= 0 && pts[k].s - pts[q].s <= TOP_SPAN / 2; q--) { sum += env[q]; c++; }
    for (let q = k + 1; q < n && pts[q].s - pts[k].s <= TOP_SPAN / 2; q++) { sum += env[q]; c++; }
    // (towards the ends no higher than the ground rises to them: the wall comes down with it)
    const toEnd = Math.min(pts[k].s - pts[0].s, pts[n - 1].s - pts[k].s);
    const cap = toEnd < TOP_SPAN ? Math.max(pts[k].ground, Math.min(pts[0].ground, pts[n - 1].ground) + ((sum / c) - Math.min(pts[0].ground, pts[n - 1].ground)) * (toEnd / TOP_SPAN)) : Infinity;
    pts[k].top = Math.max(pts[k].ground, Math.min(sum / c, cap, pts[k].ground + PARAPET));
  }
}

/**
 * The triangles of `lines` (wallLines): { position, uv (metres along the wall, height), kind (KIND per vertex) } as flat
 * Float32Arrays, wound outwards — the face, the coping (or the rock's top), the back down into the ground, the ends.
 */
export function wallTriangles(lines) {
  const P = [], U = [], K = [];
  const tri = (a, b, c, ka) => {
    for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); U.push(v[3], v[1]); K.push(ka); }
  };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  for (const { kind, pts, low } of lines) {
    const face = KIND[kind] ?? 0, flat = kind === 'rock' || low, cope = flat ? 0.02 : COPE, capKind = flat ? face : KIND.coping;
    // per point: the face's foot and top, the back's top and foot (x, y, z, s)
    const prof = pts.map((p) => {
      const thick = low ? THICK / 2 : THICK, bx = p.x + p.hx * thick, bz = p.z + p.hz * thick, y = p.top + cope;
      return { f0: [p.x, p.foot - DEPTH, p.z, p.s], f1: [p.x, y, p.z, p.s], b1: [bx, y, bz, p.s], b0: [bx, p.top - BURY, bz, p.s] };
    });
    for (let k = 1; k < prof.length; k++) {
      const a = prof[k - 1], b = prof[k];
      // (the face looks away from the top's side: a's foot, b's foot, b's top, a's top turn that way when the normal
      // points to the right of a→b; else the other way round)
      const p = pts[k - 1], q = pts[k], left = (q.x - p.x) * p.hz - (q.z - p.z) * p.hx > 0;
      const Q = (w, x, y, z, kk) => (left ? quad(z, y, x, w, kk) : quad(w, x, y, z, kk));
      Q(a.f0, b.f0, b.f1, a.f1, face);
      Q(a.f1, b.f1, b.b1, a.b1, capKind);
      Q(a.b1, b.b1, b.b0, a.b0, face);
    }
    // the ends
    const end = (e, sign) => {
      const p = pts[e], q = pts[e + sign], left = (q.x - p.x) * p.hz - (q.z - p.z) * p.hx > 0, r = prof[e];
      if (left) quad(r.b0, r.b1, r.f1, r.f0, face); else quad(r.f0, r.f1, r.b1, r.b0, face);
    };
    if (pts.length >= 2) { end(0, 1); end(pts.length - 1, -1); }
  }
  // (a railing's faces either way round: thin bars, seen from both sides)
  railings(lines, (a, b, c, d) => { quad(a, b, c, d, KIND.steel); quad(d, c, b, a, KIND.steel); });
  return { position: Float32Array.from(P), uv: Float32Array.from(U), kind: Float32Array.from(K) };
}

/**
 * Solid walls for the player and the vehicles: a box per stretch of at most 4 m, from the lowest foot to the coping,
 * the wall's thickness back from its face. [{ minX, maxX, minZ, maxZ, baseY, minY, maxY, obb }] (world heights: baseY
 * set, js/terrain.js liftColliders leaves them be).
 */
export function wallColliders(lines) {
  const out = [];
  for (const line of lines) {
    const { kind, pts, low } = line, cope = (kind === 'rock' || low ? 0 : COPE) + (railed(line) ? 1 : 0);
    for (let k = 0; k + 1 < pts.length;) {
      let e = k + 1;
      while (e + 1 < pts.length && pts[e + 1].s - pts[k].s <= 4 && pts[e + 1].hx === pts[e].hx && pts[e + 1].hz === pts[e].hz) e++;
      const a = pts[k], b = pts[e], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L > 0.05) {
        const span = pts.slice(k, e + 1), lo = Math.min(...span.map((p) => p.foot)), hi = Math.max(...span.map((p) => p.top)) + cope;
        if (hi - lo > 0.3) {
          const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, hx = L / 2, hz = THICK / 2;
          const cx = (a.x + b.x) / 2 + a.hx * hz, cz = (a.z + b.z) / 2 + a.hz * hz, cs = ux, sn = -uz;
          const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
          out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: lo, minY: lo, maxY: hi, obb: { cx, cz, hx, hz, cs, sn } });
        }
      }
      k = e;
    }
  }
  return out;
}
