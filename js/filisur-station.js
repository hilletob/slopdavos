// js/filisur-station.js — what stands on Filisur's platforms (js/filisur-station-data.js says where and after what): the
// timber roof over the island platform and the one west of the house, each on broad piers of light timber with a ceiling of
// boards and a thin edge of grey sheet, the waiting room, the veranda before the house's east gable, name boards, benches,
// the ticket machine, the fountain on the square. Built into the station's own buckets by js/rhb-stations.js.
import { FILISUR_ROOFS, FILISUR_ZIGZAG, FLOOR, GROUND, at } from './filisur-station-data.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { frameOf } from './rhb-stations-data.js';
import { wallFrame, onWall } from './spital-data.js';
import { QUALITY } from './quality.js';
import { inOpening } from './terrain.js';
import { upright } from './upright.js';

excludeBuildings(FILISUR_ROOFS);

const LIGHT = [0.42, 0.25, 0.115], BOARDS = [0.36, 0.215, 0.1], EDGE = [0.16, 0.165, 0.17], STEEL = [0.3, 0.31, 0.32], STONE = [0.36, 0.35, 0.32], WATER = [0.03, 0.06, 0.06], DARK = [0.055, 0.032, 0.02], WHITE = [0.62, 0.62, 0.6];
const SLAB = 0.16, PAINT = 0.19;
/** The tubes under the island's roof: m from one to the next, m from the platform's middle */
export const TUBE_EVERY = 8.6, TUBE_OFF = 2.43;

/**
 * A roof of two planes over a stretch of platform, in the frame F (s along, o across): from s0 to s1 and o0 to o1, its edges
 * `y` over the sea, `rise` higher along o = mid: sheet on top, boards beneath, the edge round it
 */
function gabled(B, F, s0, s1, o0, o1, y, rise, mid = (o0 + o1) / 2) {
  const P = (s, o, h) => { const [x, z] = onWall(F, s, o); return [x, y + h, z]; }, uv = (s, o) => [[s0, o0], [s1, o0], [s1, o], [s0, o]];
  B.quad('sheet', P(s0, mid, rise), P(s1, mid, rise), P(s1, o0, 0), P(s0, o0, 0), uv(0, mid));
  B.quad('sheet', P(s0, o1, 0), P(s1, o1, 0), P(s1, mid, rise), P(s0, mid, rise), uv(0, o1));
  B.quad('soffit', P(s0, o0, -SLAB), P(s1, o0, -SLAB), P(s1, mid, rise - SLAB), P(s0, mid, rise - SLAB));
  B.quad('soffit', P(s0, mid, rise - SLAB), P(s1, mid, rise - SLAB), P(s1, o1, -SLAB), P(s0, o1, -SLAB));
  const e = { colour: EDGE }, lo = -SLAB - 0.03, hi = 0.02;
  B.quad('trim', P(s0, o1, lo), P(s1, o1, lo), P(s1, o1, hi), P(s0, o1, hi), undefined, e);
  B.quad('trim', P(s1, o0, lo), P(s0, o0, lo), P(s0, o0, hi), P(s1, o0, hi), undefined, e);
  for (const [s, a, b] of [[s0, o0, mid], [s0, mid, o1], [s1, o1, mid], [s1, mid, o0]]) {
    const h = (o) => (o === mid ? rise : 0);
    B.quad('trim', P(s, a, h(a) + lo), P(s, b, h(b) + lo), P(s, b, h(b) + hi), P(s, a, h(a) + hi), undefined, e);
  }
}

/** Returns the colliders of what stands on the platforms */
export function buildFilisurPlatforms(B, house, { C, beam, bench, machine }) {
  const F = wallFrame(at(0, 0), at(86, 0)), colliders = [], y = FLOOR;
  const solid = (s0, s1, o0, o1, y0, y1) => { const o = (o0 + o1) / 2; colliders.push(upright(onWall(F, s0, o), onWall(F, s1, o), o1 - o0, y0, y1)); };
  const box = (s0, s1, o0, o1, y0, y1, colour) => B.box('trim', F, s0, s1, o0, o1, y0, y1, colour);
  const pier = (s0, s1, o0, o1, top) => { box(s0, s1, o0, o1, y - 0.1, top, LIGHT); solid(s0, s1, o0, o1, y, top); };

  // the island platform's roof: pairs of piers either side of the flight and the ramp, a beam along each row and one across
  const eave = y + 3.5, top = eave - SLAB, rows = [2.02, 4.98];
  gabled(B, F, 0.1, 85.7, 0.02, 6.84, eave, 0.28);
  for (let k = 0; k < 10; k++) {
    const s = 4.2 + k * 8.6;
    for (const o of rows) pier(s - 0.55, s + 0.55, o - 0.11, o + 0.11, top - 0.1);
    box(s - 0.11, s + 0.11, 0.5, 6.4, top - 0.24, top + 0.01, LIGHT);
  }
  for (const o of rows) box(0.5, 85.3, o - 0.09, o + 0.09, top - 0.14, top + 0.16, LIGHT);
  // lights under it: two tubes between two beams, at night their light on the platform
  const tube = (...a) => B.box('light', F, ...a), lit = (s0, s1, o0, o1, first, every, mid) => {
    if (QUALITY.simpleMaterials) return;
    const P = (s, o) => { const [x, z] = onWall(F, s, o); return [x, y + 0.03, z]; }, n = Math.ceil((s1 - s0) / 1.4), m = 4, S = (i) => s0 + ((s1 - s0) * i) / n, O = (j) => o0 + ((o1 - o0) * j) / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      if (inOpening(...onWall(F, S(i + 0.5), O(j + 0.5)), 0.7)) continue;
      const q = [[S(i), O(j + 1)], [S(i + 1), O(j + 1)], [S(i + 1), O(j)], [S(i), O(j)]];
      B.quad('pool', ...q.map(([s, o]) => P(s, o)), q.map(([s, o]) => [((s - first) / every) * TUBE_EVERY, o - mid]));
    }
  };
  lit(0.2, 85.6, 0.3, 6.7, 8.5, TUBE_EVERY, 3.43);
  for (let k = 0; k < 9; k++) for (const o of [0.95, 5.8]) tube(7.6 + k * TUBE_EVERY, 9.4 + k * TUBE_EVERY, o, o + 0.13, top - 0.05, top + 0.02);
  // the waiting room: glass between timber posts, open towards the village's side by a door's width
  {
    const [s0, s1, o0, o1, h] = [67.2, 72.4, 2.1, 4.9, 2.55];
    const glass = (a, b) => { const G = wallFrame(onWall(F, ...a), onWall(F, ...b)), P = (s, h1, o) => { const [x, z] = onWall(G, s, o); return [x, h1, z]; };
      for (const [p, q, o] of [[0, G.len, 0.01], [G.len, 0, -0.01]]) B.quad('glass', P(p, y + 0.25, o), P(q, y + 0.25, o), P(q, y + h, o), P(p, y + h, o), [[0, 0], [G.len, 0], [G.len, h], [0, h]]);
      B.box('trim', G, 0, G.len, -0.04, 0.04, y - 0.05, y + 0.25, BOARDS); colliders.push(upright(onWall(F, ...a), onWall(F, ...b), 0.1, y, y + h)); };
    glass([s0, o1], [s0 + 3.6, o1]); glass([s1, o1], [s1, o0]); glass([s1, o0], [s0, o0]); glass([s0, o0], [s0, o1]);
    for (const [s, o] of [[s0, o0], [s1, o0], [s0, o1], [s1, o1], [s0 + 3.6, o1], [(s0 + s1) / 2, o0]]) box(s - 0.06, s + 0.06, o - 0.06, o + 0.06, y - 0.05, y + h, LIGHT);
    box(s0 - 0.1, s1 + 0.1, o0 - 0.1, o1 + 0.1, y + h, y + h + 0.1, LIGHT);
    box(s0 + 0.3, s1 - 0.3, o0 + 0.15, o0 + 0.55, y + 0.42, y + 0.47, C.bench);
  }

  // the roof west of the house, over the flight from the subway: broad piers along the track and along the yard
  const low = y + 3.25;
  gabled(B, F, 24.7, 44.9, 14.8, 20.95, low, 0.22);
  for (const [a, b] of [[25.6, 27], [32.4, 33.9], [39.9, 41.4]]) { pier(a, b, 16.15, 16.5, low - SLAB); pier(a, b, 20.3, 20.65, low - SLAB); }
  for (const o of [16.32, 20.48]) box(25, 44.6, o - 0.1, o + 0.1, low - SLAB - 0.2, low - SLAB + 0.12, LIGHT);
  for (const s of [29, 36.5]) tube(s, s + 1.8, 17.9, 18.03, low - SLAB + 0.02, low - SLAB + 0.1);
  lit(24.8, 42.3, 15, 21, 29.9, 7.5, 18 - TUBE_OFF);

  // the veranda before the east gable: a low tin roof, turned posts with braces, a fence of boards; flowers hang between
  {
    const E = frameOf(house, 'e'), hi = y + 3.3, out = 3.55, lo = y + 2.72, a = -0.75, b = 6.35, P = (s, o, h) => { const [x, z] = onWall(E, s, o); return [x, h, z]; };
    B.quad('sheet', P(a, out, lo), P(b, out, lo), P(b, 0, hi), P(a, 0, hi), [[a, 0], [b, 0], [b, out], [a, out]]);
    B.quad('trim', P(a, 0, hi - 0.12), P(b, 0, hi - 0.12), P(b, out, lo - 0.12), P(a, out, lo - 0.12), undefined, { colour: DARK });
    B.box('trim', E, a, b, out - 0.03, out + 0.03, lo - 0.2, lo + 0.03, DARK);
    for (const s of [a, b - 0.05]) beam(E, s, s + 0.05, [0, hi - 0.06], [out, lo - 0.06], 0.2, DARK);
    B.box('trim', E, a + 0.2, b - 0.2, out - 0.55, out - 0.4, lo - 0.28, lo - 0.1, DARK);
    for (const s of [-0.3, 1.9, 4, 5.9]) {
      B.box('trim', E, s - 0.08, s + 0.08, out - 0.56, out - 0.4, y - 0.05, lo - 0.25, DARK);
      for (const d of [-1, 1]) if (s + d * 0.7 > a && s + d * 0.7 < b) beamAlong(B, P, s + d * 0.07, s + d * 0.62, out - 0.48, lo - 0.85, lo - 0.3);
      const [x, z] = onWall(E, s, out - 0.48); colliders.push({ minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.12, maxZ: z + 0.12, baseY: y, minY: y, maxY: lo });
    }
    for (const [s0, s1] of [[-0.2, 1.8], [4.1, 5.8]]) {
      B.box('trim', E, s0, s1, out - 0.52, out - 0.44, y + 0.1, y + 0.8, [0.09, 0.05, 0.03]);
      colliders.push(upright(onWall(E, s0, out - 0.48), onWall(E, s1, out - 0.48), 0.12, y, y + 0.9));
      B.decal(E, s0 + 0.3, s1 - 0.3, out - 0.42, y + 0.68, y + 1.05, 'flowers');
    }
    for (const s of [0.8, 2.95, 4.95]) for (const o of [out - 0.47, out - 0.49]) B.decal(E, s - 0.3, s + 0.3, o, lo - 0.75, lo - 0.35, 'flowers');
  }

  // name boards on posts, seen from either side; benches
  for (const [u, w] of [[-58, 3.6], [-22, 3.5], [104, 3.3], [134, 4.2], [4, 15.9], [112, 15.3]]) {
    const o = w; box(u - 0.06, u + 0.06, o - 0.06, o + 0.06, y - 0.1, y + 3.3, STEEL); solid(u - 0.06, u + 0.06, o - 0.06, o + 0.06, y, y + 3);
    box(u - 1.25, u + 1.25, o - 0.1, o + 0.1, y + 2.75, y + 3.25, WHITE);
    B.decal(F, u - 1.22, u + 1.22, o + 0.11, y + 2.78, y + 3.22, 'rhbFilisur');
    const back = wallFrame(onWall(F, u + 1.25, o), onWall(F, u - 1.25, o)); B.decal(back, 0.03, 2.47, 0.11, y + 2.78, y + 3.22, 'rhbFilisur');
  }
  for (const [u, w] of [[-40, 3], [-8, 3], [76, 3.2], [80.5, 3.2], [95, 3.1], [67, 21.8], [75.7, 21.4], [20, 15.9]]) { bench(F, u, u + 1.8, w, y); solid(u, u + 1.8, w, w + 0.45, y, y + 0.5); }
  // the ticket machine before a pier, its face to the track's side of the roof
  { const M = wallFrame(at(41.2, 16.9), at(40, 16.9)); machine(M, 0.6, 0.45, y); const [x, z] = onWall(M, 0.6, 0.65); colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35, baseY: y, minY: y, maxY: y + 1.8 }); }
  // the fountain: a stone trough and its column
  {
    const s = 76, o = 17;
    box(s, s + 2.3, o, o + 1, y - 0.1, y + 0.55, STONE); box(s + 0.1, s + 2.2, o + 0.1, o + 0.9, y + 0.5, y + 0.555, WATER);
    box(s + 2.3, s + 2.65, o + 0.33, o + 0.68, y - 0.1, y + 1.35, STONE); box(s + 2.33, s + 2.62, o + 0.36, o + 0.65, y + 1.35, y + 1.6, STONE);
    box(s + 1.95, s + 2.32, o + 0.48, o + 0.52, y + 0.95, y + 0.99, STEEL); solid(s, s + 2.65, o, o + 1, y, y + 0.7);
  }
  // the post bus's zigzag: bands 0.14 m wide, a centimetre over the asphalt
  for (let i = 1; i < FILISUR_ZIGZAG.length; i++) {
    const Z = wallFrame(FILISUR_ZIGZAG[i - 1], FILISUR_ZIGZAG[i]), P = (q, o) => { const [x, z] = onWall(Z, q, o); return [x, GROUND + PAINT, z]; };
    B.quad('trim', P(0, 0.07), P(Z.len, 0.07), P(Z.len, -0.07), P(0, -0.07), undefined, { colour: [0.62, 0.4, 0.03] });
  }
  // the two chimneys
  for (const [x, z, w, h] of [[-10845.3, 13715.9, 0.42, -469.5], [-10837, 13717.9, 0.3, -469.7]]) {
    const K = wallFrame([x - w, z], [x + w, z]);
    B.box('trim', K, 0, 2 * w, -w, w, -471.9, h, [0.5, 0.48, 0.44]); B.box('trim', K, -0.06, 2 * w + 0.06, -w - 0.06, w + 0.06, h, h + 0.08, STEEL);
  }
  return colliders;
}

/** A brace in the plane of a row of posts: from (s0, y0) up to (s1, y1), `o` out of the wall */
function beamAlong(B, P, s0, s1, o, y0, y1) {
  const t = 0.05, opt = { colour: DARK }, [l, r] = s0 < s1 ? [[s0, y0], [s1, y1]] : [[s1, y1], [s0, y0]], n = 0.07;
  B.quad('trim', P(l[0], o + t, l[1] - n), P(r[0], o + t, r[1] - n), P(r[0], o + t, r[1] + n), P(l[0], o + t, l[1] + n), undefined, opt);
  B.quad('trim', P(r[0], o - t, r[1] - n), P(l[0], o - t, l[1] - n), P(l[0], o - t, l[1] + n), P(r[0], o - t, r[1] + n), undefined, opt);
  B.quad('trim', P(l[0], o - t, l[1] - n), P(r[0], o - t, r[1] - n), P(r[0], o + t, r[1] - n), P(l[0], o + t, l[1] - n), undefined, opt);
}
