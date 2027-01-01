// js/laret-station.js — what stands on the platforms of Davos Laret (js/laret-station-data.js says where and after what): the
// two roofs, each on black steel frames on the walls of the ramps, two or three beams of glued timber on them, a slab of light
// boards out to the track; the service house, name boards, benches, the ticket machine, railings where the platform ends over
// the slope. Built into the station's own buckets by js/rhb-stations.js.
import { FLOOR, GROUND, HOUSE, LARET_EXCLUDED, ROOFS, TRACKS, along, at } from './laret-station-data.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { wallFrame, onWall } from './spital-data.js';
import { TUBE_EVERY, TUBE_OFF } from './filisur-station.js';
import { QUALITY } from './quality.js';
import { inOpening } from './terrain.js';
import { upright } from './upright.js';

excludeBuildings(LARET_EXCLUDED);

const STEEL = [0.022, 0.023, 0.025], GLULAM = [0.47, 0.3, 0.15], EDGE = [0.14, 0.145, 0.15], POST = [0.3, 0.31, 0.32], WHITE = [0.62, 0.62, 0.6];
const CONCRETE = [0.3, 0.295, 0.28], BOARDS = [0.3, 0.19, 0.1], BOARDS_DARK = [0.24, 0.15, 0.08], PANE = [0.03, 0.036, 0.04];
const GRAVEL = [0.15, 0.143, 0.134], BALLASTED = [-64, 120]; // (along the platforms)
const SLAB = 0.14, BEAM = 0.44, CLEAR = 2.62;

/** Returns { colliders } */
export function buildLaret(B, { bench, machine }) {
  const F = wallFrame(at(0, 0), at(100, 0)), colliders = [], y = FLOOR;
  const box = (s0, s1, o0, o1, y0, y1, colour, bucket = 'trim') => B.box(bucket, F, s0, s1, o0, o1, y0, y1, colour);
  const solid = (s0, s1, o0, o1, y0, y1) => { const o = (o0 + o1) / 2; colliders.push(upright(onWall(F, s0, o), onWall(F, s1, o), o1 - o0, y0, y1)); };
  const P = (s, o, h) => { const [x, z] = onWall(F, s, o); return [x, h, z]; };

  for (const R of ROOFS) {
    const [s0, s1] = R.u, [o0, o1] = R.w, [p0, p1] = [R.posts[0], R.posts.at(-1)], crown = y + CLEAR + 0.16, under = crown + BEAM, top = under + SLAB;
    // the slab: sheet on top, boards beneath, its light edge under a strip of sheet
    B.quad('sheet', P(s0, o1, top), P(s1, o1, top), P(s1, o0, top), P(s0, o0, top), [[s0, o1], [s1, o1], [s1, o0], [s0, o0]]);
    B.quad('soffit', P(s0, o0, under), P(s1, o0, under), P(s1, o1, under), P(s0, o1, under));
    for (const [a, b] of [[[s0, o1], [s1, o1]], [[s1, o1], [s1, o0]], [[s1, o0], [s0, o0]], [[s0, o0], [s0, o1]]]) {
      const side = (lo, hi, colour) => B.quad('trim', P(...a, lo), P(...b, lo), P(...b, hi), P(...a, hi), undefined, { colour });
      side(under, top - 0.05, GLULAM); side(top - 0.05, top + 0.02, EDGE);
    }
    // the beams along it over each row of posts, the frames every five metres or so
    for (const o of R.posts) box(s0 + 0.35, s1 - 0.35, o - 0.1, o + 0.1, crown, under + 0.01, GLULAM);
    for (let k = 0; k < R.frames; k++) {
      const s = s0 + 1.5 + (k * (s1 - s0 - 3)) / (R.frames - 1);
      box(s - 0.07, s + 0.07, p0 - 0.07, p1 + 0.07, crown - 0.16, crown, STEEL);
      for (const o of R.posts) {
        if (inOpening(...onWall(F, s, o), 0.02)) continue; // (none in a flight or a ramp)
        box(s - 0.06, s + 0.06, o - 0.06, o + 0.06, y - 0.05, crown - 0.15, STEEL); solid(s - 0.07, s + 0.07, o - 0.07, o + 0.07, y, crown);
      }
    }
    // a row of tubes over the platform, at night their light on it
    const lane = R.side === 'hill' ? 5.3 : 15.2, n = Math.floor((s1 - s0 - 4) / TUBE_EVERY), first = (s0 + s1) / 2 - (n * TUBE_EVERY) / 2;
    for (let k = 0; k <= n; k++) { const s = first + k * TUBE_EVERY; B.box('light', F, s - 0.9, s + 0.9, lane - 0.065, lane + 0.065, under - 0.07, under + 0.01); }
    if (QUALITY.simpleMaterials) continue;
    const a0 = R.side === 'hill' ? 3.9 : 14, a1 = R.side === 'hill' ? 6.9 : 16.5, mid = lane - TUBE_OFF, m = Math.ceil((s1 - s0) / 1.4);
    for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) {
      const S = (q) => s0 + ((s1 - s0) * q) / m, O = (q) => a0 + ((a1 - a0) * q) / 2;
      const q = [[S(i), O(j + 1)], [S(i + 1), O(j + 1)], [S(i + 1), O(j)], [S(i), O(j)]];
      B.quad('pool', ...q.map(([s, o]) => P(s, o, y + 0.03)), q.map(([s, o]) => [s - first, o - mid]));
    }
  }

  // ballast over the whole bed between the platforms (the track bed's own strips leave the middle and the edges open)
  {
    const [hill, vale] = [134885956, 1046491902].map((id) => TRACKS[id].map(([x, z]) => along(x, z))), off = (l, u) => { const i = Math.max(1, l.findIndex((q) => q[0] >= u)), [a, b] = [l[i - 1], l[i]]; return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]); };
    for (let u = BALLASTED[0]; u < BALLASTED[1]; u += 4) {
      const [a, b] = [u, u + 4].map((t) => { const p = off(hill, t), q = off(vale, t); return [Math.min(p, q) - 1.45, Math.max(p, q) + 1.45]; });
      B.quad('trim', P(u, a[1], GROUND + 0.018), P(u + 4, b[1], GROUND + 0.018), P(u + 4, b[0], GROUND + 0.018), P(u, a[0], GROUND + 0.018), undefined, { colour: GRAVEL });
    }
  }

  // the service house (its outline the survey's): concrete below, upright boards, a flat roof, a door and a band of windows
  {
    const n = HOUSE.length, lo = GROUND - 0.4, base = GROUND + 0.55, hi = GROUND + 3.5;
    const area = HOUSE.reduce((t, [x, z], i) => { const [a, b] = HOUSE[(i + 1) % n]; return t + x * b - a * z; }, 0), ring = area > 0 ? HOUSE.slice().reverse() : HOUSE;
    for (let i = 0; i < n; i++) {
      const W = wallFrame(ring[i], ring[(i + 1) % n]), wall = (s0, s1, o0, o1, y0, y1, colour) => B.box('trim', W, s0, s1, o0, o1, y0, y1, colour);
      wall(0, W.len, -0.2, 0, lo, base, CONCRETE);
      const boards = Math.max(1, Math.round(W.len / 0.42));
      for (let k = 0; k < boards; k++) wall((k * W.len) / boards, ((k + 1) * W.len) / boards, -0.2, 0.03 + (k % 2) * 0.012, base, hi, k % 2 ? BOARDS : BOARDS_DARK);
      wall(-0.25, W.len + 0.25, -0.3, 0.25, hi, hi + 0.24, EDGE);
      colliders.push(upright(...[0, W.len].map((s) => onWall(W, s, -0.1)), 0.24, lo, hi));
      if (W.len > 12) { for (const [a, b] of [[2, 3.1], [9.4, 11.6]]) { wall(a - 0.08, b + 0.08, 0, 0.06, GROUND, GROUND + 2.3, EDGE); wall(a, b, 0, 0.075, GROUND + 0.04, GROUND + 2.2, STEEL); } for (const a of [4.3, 5.9, 7.5]) { wall(a - 0.06, a + 1.26, 0, 0.055, GROUND + 1.5, GROUND + 2.35, EDGE); wall(a, a + 1.2, 0, 0.065, GROUND + 1.56, GROUND + 2.29, PANE); } }
    }
    // (the roof over it: the outline is an L, two quads)
    for (const q of ROOF_QUADS) { const v = q.map((i) => [HOUSE[i][0], hi + 0.2, HOUSE[i][1]]), up = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) < 0; B.quad('sheet', ...(up ? v : v.reverse()), v.map(([x, , z]) => [x - 3000, z + 5900])); }
  }

  // name boards on posts, seen from either side
  for (const [u, w] of [[-34, 15.3], [6, 2.2], [88, 5.2], [124, 7.3], [-28, 23.2], [6, 15.9], [66, 15.9], [112, 16.2]]) {
    for (const d of [-1.1, 1.1]) { box(u + d - 0.04, u + d + 0.04, w - 0.04, w + 0.04, y - 0.1, y + 2.9, POST); solid(u + d - 0.05, u + d + 0.05, w - 0.05, w + 0.05, y, y + 2.9); }
    box(u - 1.3, u + 1.3, w - 0.06, w + 0.06, y + 2.38, y + 2.86, WHITE);
    B.decal(F, u - 1.27, u + 1.27, w + 0.07, y + 2.41, y + 2.83, 'rhbLaret');
    B.decal(wallFrame(onWall(F, u + 1.3, w), onWall(F, u - 1.3, w)), 0.03, 2.57, 0.07, y + 2.41, y + 2.83, 'rhbLaret');
  }
  // benches against the troughs' walls, facing the track; the ticket machine and the timetable
  for (const [u, w] of [[36, 4.1], [46, 4.1], [56, 4.1], [9.6, 0.9], [84, 2.2]]) { bench(F, u, u + 1.8, w, y); solid(u, u + 1.8, w, w + 0.45, y, y + 0.9); }
  const back = wallFrame(onWall(F, 100, 16.35), onWall(F, 0, 16.35));
  for (const u of [34, 41, 54, 60]) { bench(back, 100 - u, 101.8 - u, 0, y); solid(u - 1.8, u, 15.9, 16.35, y, y + 0.9); }
  for (const [G, s, o, u] of [[F, 20.6, 4.05, 20.6], [back, 75.5, 0.05, 24.5]]) {
    machine(G, s, o, y); const w = G === F ? o + 0.2 : 16.1; solid(u - 0.35, u + 0.35, w - 0.25, w + 0.25, y, y + 1.8);
    G === F ? B.box('trim', F, s + 0.9, s + 1.8, o, o + 0.06, y + 0.75, y + 2.05, POST) : B.box('trim', back, s + 0.9, s + 1.8, o, o + 0.06, y + 0.75, y + 2.05, POST);
    B.decal(G, s + 0.95, s + 1.75, o + 0.07, y + 0.8, y + 2, 'timetable');
  }
  // the railing along the valley platform's back, where it ends over the wall
  for (let i = 1; i < RAIL.length; i++) {
    const W = wallFrame(RAIL[i - 1], RAIL[i]), bar = (s0, s1, y0, y1) => B.box('trim', W, s0, s1, -0.025, 0.025, y0, y1, POST), n = Math.max(1, Math.round(W.len / 1.8));
    for (const h of [0.35, 0.7, 1.02]) bar(0, W.len, y + h, y + h + 0.045);
    for (let k = 0; k <= n; k++) bar((k * W.len) / n - 0.025, (k * W.len) / n + 0.025, y - 0.1, y + 1.05);
    colliders.push(upright(RAIL[i - 1], RAIL[i], 0.12, y, y + 1.1));
  }
  return { colliders };
}
const ROOF_QUADS = [[0, 1, 2, 3], [0, 3, 4, 5]];
// (0.2 m in from the outline's back edge, from its south-west end to where the street comes alongside)
const RAIL = [[-73.1, 43.7], [-71.9, 45.4], [-54.9, 36], [-47.4, 32.1], [-41.6, 29.4], [-38.6, 28.1], [-32.5, 25.7], [-29.4, 24.6], [-23.2, 22.5], [-16.9, 20.8], [-12.8, 19.8]].map(([u, w]) => at(u, w));
