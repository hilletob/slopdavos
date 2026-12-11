// The Hotel Kulm on the Wolfgang pass (Kessler's Kulm, Prättigauerstrasse, 7265 Davos Wolfgang; js/kulm.js): its
// volumes, the floors' grids, the balconies, the terraces, the new wing's timber faces with its lettering. Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D, tile 11/1759/1047 batches 3, 8, 9, 10 and 15 (the old house, the link, the low front on the
// road, the restaurant and the wing behind the old house) and tile 11/1759/1048 batch 2 (the new timber wing north of
// it with its low north block; OpenStreetMap's w1221369031 and w1221369032, which the photos show as part of the hotel:
// the timber cladding with the hotel's name). The outlines below are the surveyed walls at the ground (the roofs'
// outlines stand up to 1 m further out: the deep eaves), heights in the world frame (y = m a.s.l. − 1558). Batch 3 (a
// roof at y 77 inside the old house's outline) lies within the old house and the wing behind it and is not built.
// The ground: the road side (west) lies at y 72.0–73.0, the meadow and the railway behind (east) at 68.0.
// The look after photographs (web search; reference only): the road front from the south-west (the old house with its
// balconies and geraniums, the low front with its tin roof, the restaurant with its terrace, the timber wing beyond), the
// same from the Shell station in winter, the timber wing's west face from the road (two boxes of slats with red panels
// and rosettes, a white strip between them, a white storey on top), close-ups of its south-west face with the "K" and
// the name, and the back from the meadow by the railway (the wing's restaurant floor behind a terrace on posts, a
// balcony of geraniums over it, the old house's top floor with its glazed lookout).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const KULM = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 1746.7, z: -4168.8, r: 3 }, // 1047/9 the old house
    { x: 1749.2, z: -4167.9, r: 3 }, // 1047/3 (inside the old house)
    { x: 1752.7, z: -4163.3, r: 3 }, // 1047/10 the restaurant and the wing behind the old house
    { x: 1749.2, z: -4181.7, r: 3 }, // 1047/8 the link to the new wing
    { x: 1738.7, z: -4174.9, r: 3 }, // 1047/15 the low front on the road
    { x: 1749.6, z: -4200.1, r: 3 } // 1048/2 the new timber wing and its north block
  ],
  osm: 'w123383466',
  osmWing: 'w1221369031',
  osmNorth: 'w1221369032',
  base: 66.5, // how far down the walls reach (under the meadow behind)
  // The windows of the white walls: a bay of 1.75 m, the window 0.9 m wide from 0.9 to 2.35 m over its storey's foot
  // (a window fits where its middle lies `margin` + half its width inside its stretch of wall)
  win: { bay: 1.75, lo: 0.9, hi: 2.35, half: 0.45, margin: 0.4 },
  // The new wing's square windows in the slats: a column in the middle of each quad, a storey of 3.0 m from the slats'
  // foot, 1.25 m square
  winT: { bay: 3.4, storey: 3.0, lo: 0.75, hi: 2.0, half: 0.62 },
  // The volumes. `top`: the walls' top (a flat roof, or the eaves under a roof slab of `eaves` m overhang); `line` and
  // `storey`: the floors' grid of a part with punched windows (a floor's top at `line`, and every `storey` under it);
  // kind: 'punched' (white plaster, a window per bay), 'wing' (white plaster, the windows and the glazing placed by
  // js/kulm.js), 'timber' (the new wing's slats), 'top' (the new wing's white top storey)
  parts: [
    // the old hotel house: a tall ground floor on the road and three floors over it under deep eaves, the top storey
    // (penthouse) on its roof
    { id: 'old', kind: 'punched', top: 85.1, line: 85.1, storey: 3.1, eaves: 1.0,
      ring: [[1738.7, -4162.3], [1752.7, -4159.3], [1754.9, -4169.5], [1752.6, -4170.7], [1753.5, -4175.8], [1742.2, -4178.2]] },
    // the low front on the road before the old house: one storey under a tin roof sloping up to the old house
    { id: 'low', kind: 'punched', top: 75.4, line: 75.8, storey: 3.1, roofTop: 76.9, eaves: 1.0,
      ring: [[1740.0, -4168.2], [1735.5, -4169.2], [1738.3, -4181.4], [1742.7, -4180.4], [1742.2, -4178.2]] },
    // the link between the old house and the new wing, two floors
    { id: 'link', kind: 'punched', top: 78.25, line: 78.0, storey: 3.1, eaves: 0.3,
      ring: [[1742.3, -4178.2], [1742.7, -4180.4], [1744.1, -4186.5], [1749.6, -4185.3], [1749.8, -4186.1], [1753.4, -4186.0], [1756.1, -4185.4],
        [1754.7, -4179.1], [1750.1, -4180.1], [1749.4, -4176.7]] },
    // the wing behind the old house towards the railway: a lower floor under the terrace, the restaurant, a floor of
    // rooms behind the balcony
    { id: 'east', kind: 'wing', top: 78.5, eaves: 1.0, floors: [68.1, 71.8, 75.1],
      ring: [[1750.1, -4180.1], [1754.7, -4179.1], [1757.7, -4178.4], [1762.4, -4155.1], [1752.7, -4159.3], [1754.9, -4169.5], [1752.6, -4170.7],
        [1753.5, -4175.8], [1749.4, -4176.7]] },
    // the restaurant south of the old house: its dining room on the road's level, a floor of rooms over it
    { id: 'rest', kind: 'wing', top: 79.0, eaves: 1.0, floors: [68.7, 72.0, 75.1],
      // (its corners' little jogs straightened: the deep eaves round them)
      ring: [[1745.9, -4160.8], [1752.7, -4159.3], [1762.4, -4155.1], [1760.4, -4146.3], [1743.6, -4150.0]] },
    // the new wing: a concrete plinth, three floors clad in slats, the parapet at 84.9
    { id: 'wing', kind: 'timber', top: 84.9, timber: [75.9, 84.9], storey: 3.0,
      ring: [[1740.2, -4189.3], [1748.3, -4186.1], [1758.0, -4185.9], [1758.6, -4201.8], [1754.4, -4201.9], [1747.0, -4204.7], [1746.0, -4204.6]] },
    // its white top storey, set back over the south-west corner (a roof terrace with a glass rail there)
    { id: 'wingTop', kind: 'top', top: 87.2, floor: 84.9,
      ring: [[1747.3, -4191.7], [1750.1, -4190.6], [1748.4, -4186.1], [1757.3, -4185.9], [1757.8, -4200.6], [1754.6, -4200.7], [1747.0, -4203.6],
        [1743.6, -4194.6], [1747.8, -4193.0]] },
    // the low block north of it, one storey over the road's level
    { id: 'north', kind: 'punched', top: 76.1, line: 75.8, storey: 3.1, eaves: 0.25,
      ring: [[1746.0, -4204.6], [1747.0, -4204.7], [1754.4, -4201.9], [1758.6, -4201.8], [1759.0, -4214.3], [1751.5, -4214.6], [1748.7, -4209.0]] }
  ],
  // The old house's top storey on its roof: clad in dark boards, glazed at its south end and the lookout at the north
  // end of its east side; its flat roof with a thin overhang
  penthouse: { ring: [[1740.4, -4163.4], [1751.6, -4161.0], [1751.8, -4174.7], [1743.3, -4176.5]], y0: 85.45, top: 87.8, eaves: 0.6 },
  // The timber faces of the new wing (a on the left for someone standing before the wall). The west face on the road:
  // two boxes of slats with a white strip between them (`strip`: from, to m along it, set back); the south-west face:
  // a column of windows at its west end (`column`: m along), the "K" and the name over the rest (`k`, `name`: the
  // middle along it, y0, y1)
  faces: {
    west: { a: [1746.0, -4204.6], b: [1740.2, -4189.3], strip: [7.4, 9.2], back: 0.45 },
    k: { a: [1740.2, -4189.3], b: [1748.3, -4186.1], column: [0, 2.2], k: { s: 5.45, size: 2.0, y0: 81.85 }, name: { s: 5.45, w: 5.4, y0: 80.65, y1: 81.55 } },
    // the white face over the link, closed
    south: { a: [1748.3, -4186.1], b: [1758.0, -4185.9] }
  },
  // The old house's road front (its north part, over the low front) and its north wall: rosettes between the top floor's
  // windows, a grey frieze under them, the sgraffito animals between the first and the second floor (js/kulm.js
  // oldDecals); grey quoins at its corners
  oldWest: { a: [1742.2, -4178.2], b: [1738.7, -4162.3] },
  oldNorth: { a: [1753.5, -4175.8], b: [1742.2, -4178.2] },
  // The balconies of wooden boards with boxes of red geraniums: `wall` its outline's wall (a, b), from–to m along it,
  // `out` deep, `floors` the heights of their slabs; `posts` down to the ground at their outer edge
  balconies: [
    // the old house's stack on the road, on its three floors, round its south-west corner
    { a: [1742.2, -4178.2], b: [1738.7, -4162.3], from: 10.5, to: 16.6, out: 1.5, floors: [75.8, 78.9, 82.0], posts: true },
    // its top floor towards the railway
    { a: [1752.7, -4159.3], b: [1754.9, -4169.5], from: 0.3, to: 9.0, out: 1.3, floors: [82.0], over: 78.5 },
    // the restaurant's floor of rooms, on the road and towards the railway
    { a: [1745.9, -4160.8], b: [1743.6, -4150.0], from: 0.2, to: 10.8, out: 1.3, floors: [75.1] },
    { a: [1762.4, -4155.1], b: [1757.7, -4178.4], from: 0.2, to: 23.6, out: 1.3, floors: [75.1] },
    { a: [1760.4, -4146.3], b: [1762.4, -4155.1], from: 0, to: 9.0, out: 1.3, floors: [75.1] }
  ],
  // The terrace on the road before the old house's south end and the restaurant: a deck a step over the pavement, a
  // rail with flower boxes round it, open at its north end (the steps); under a tin canopy by the old house, a yellow
  // awning along the restaurant
  terrace: {
    ring: [[1740.0, -4168.2], [1736.8, -4168.9], [1734.8, -4159.4], [1736.4, -4148.8], [1743.6, -4150.0], [1745.9, -4160.8], [1738.7, -4162.3]],
    deck: 72.05, rail: 1.0,
    // (the opening for the steps: m along its west edge from the north)
    gap: { a: [1736.8, -4168.9], b: [1734.8, -4159.4], from: 0.4, to: 2.6 },
    // the tin canopy along the restaurant's west face by the old house (m along it, out, the heights at the wall and
    // at its edge), the awning along the rest
    canopy: { a: [1745.9, -4160.8], b: [1743.6, -4150.0], from: 0, to: 4.8, out: 4.0, y0: 75.6, y1: 74.5 },
    awning: { from: 5.0, to: 10.8, out: 2.6, y0: 74.85, y1: 74.1 }
  },
  // The terrace towards the railway: a deck on posts at the restaurant's floor along the wing's east face, steps down at
  // its south end
  // (its walls: the restaurant's east face and the wing's, south to north)
  deck: { walls: [[[1760.4, -4146.3], [1762.4, -4155.1]], [[1762.4, -4155.1], [1757.7, -4178.4]]], y: 71.8, out: 2.4, rail: 1.0 },
  // The glazed bridge between the new wing and the old house at the third floor (yellow steel trusses on its sides)
  bridge: { x: 1749.3, z0: -4185.9, z1: -4176.4, w: 3.0, y0: 82.2, y1: 85.0 },
  // The flag on the terrace (the pole's foot; the banner hangs off it)
  flag: { x: 1736.3, z: -4160.4, pole: 12.5, w: 1.3, h: 4.6 }
};

export const part = (id) => KULM.parts.find((p) => p.id === id);

/** The part of the hotel a point lies in (the highest over it), or null; `except`: a part left out */
export function partAt(x, z, except = null) {
  let best = null;
  for (const p of KULM.parts) if (p !== except && pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/**
 * An outline moved outwards (its corners where the moved walls meet; the ring turned as outwardRing does): `d` m, or a
 * list of each wall's distance (wall i from corner i to i + 1 of the turned ring)
 */
export function offsetRing(ring, d) {
  const r = outwardRing(ring), n = r.length, out = [], D = (i) => (Array.isArray(d) ? d[(i + n) % n] : d);
  for (let i = 0; i < n; i++) {
    const p = r[(i + n - 1) % n], q = r[i], s = r[(i + 1) % n];
    const F0 = wallFrame(p, q), F1 = wallFrame(q, s), d0 = D(i - 1), d1 = D(i);
    // the two walls' lines moved out, intersected (parallel or nearly: the corner moved along the normals)
    const a0 = [p[0] + F0.n[0] * d0, p[1] + F0.n[1] * d0], a1 = [q[0] + F1.n[0] * d1, q[1] + F1.n[1] * d1];
    const den = F0.u[0] * F1.u[1] - F0.u[1] * F1.u[0];
    if (Math.abs(den) < 0.15) { out.push([q[0] + (F0.n[0] * d0 + F1.n[0] * d1) / 2, q[1] + (F0.n[1] * d0 + F1.n[1] * d1) / 2]); continue; }
    const t = ((a1[0] - a0[0]) * F1.u[1] - (a1[1] - a0[1]) * F1.u[0]) / den;
    out.push([a0[0] + F0.u[0] * t, a0[1] + F0.u[1] * t]);
  }
  return out;
}

/** What covers a wall of part `p` from outside at a point (x, z): the top of the highest other part there, or −∞ */
export function coverAt(p, x, z) {
  let top = -Infinity;
  for (const q of KULM.parts) if (q !== p && pointInRing(q.ring, x, z)) top = Math.max(top, q.top);
  return top;
}

/** A wall of part p cut where other parts stand before it: [{ from, to, cover }] (cover: the top of the highest part
 * standing there, −∞ where none) */
export function stretchesOf(p, F) {
  const n = Math.max(1, Math.round(F.len / 0.5)), step = F.len / n, out = [];
  for (let i = 0; i < n; i++) {
    const cover = coverAt(p, ...onWall(F, (i + 0.5) * step, 0.3)), last = out.at(-1);
    if (last && last.cover === cover) last.to = (i + 1) * step;
    else out.push({ from: i * step, to: (i + 1) * step, cover });
  }
  return out;
}

/** The middles of the windows in a stretch of white wall (m along the wall), laid out from its middle */
export function windowBays(from, to) {
  const W = KULM.win, half = (to - from) / 2, mid = (from + to) / 2, out = [];
  for (let k = -20; k <= 20; k++) if (Math.abs(k * W.bay) + W.half + W.margin <= half + 1e-9) out.push(mid + k * W.bay);
  return out;
}

/**
 * The old house's decals: { wall: [a, b], key, s0, s1, y0, y1, mirror } — the rosettes between the top floor's middle
 * windows and the frieze under them on the road front's north part and on the north wall (each wall's longest stretch,
 * where its windows lie), the animals between the first and the second floor's windows on the road front
 */
export function oldDecals() {
  const p = part('old'), W = KULM.win, line = p.line, st = p.storey, out = [];
  for (const wall of [KULM.oldWest, KULM.oldNorth]) {
    const F = wallFrame(wall.a, wall.b);
    const run = stretchesOf(p, F).filter((r) => r.cover < p.top).sort((x, y) => (y.to - y.from) - (x.to - x.from))[0];
    const bays = windowBays(run.from, run.to), m = Math.floor(bays.length / 2);
    const gaps = [(bays[m - 1] + bays[m]) / 2, (bays[m] + bays[m + 1]) / 2];
    for (const g of gaps) out.push({ wall: [wall.a, wall.b], key: 'rosette', s0: g - 0.3, s1: g + 0.3, y0: line - st + 1.33, y1: line - st + 1.93 });
    out.push({ wall: [wall.a, wall.b], key: 'frieze', s0: bays[0] - W.half - 0.2, s1: bays.at(-1) + W.half + 0.2, y0: line - st + 0.45, y1: line - st + 0.65 });
    if (wall === KULM.oldWest) {
      // (between the first floor's pediments, 0.43 m over its windows, and the second floor's sills)
      const y0 = line - 3 * st + W.hi + 0.47, y1 = line - 2 * st + W.lo - 0.15;
      [['ibex', bays[m - 1]], ['skier', bays[m]], ['chamois', bays[m + 1]]].forEach(([key, s], i) => out.push({ wall: [wall.a, wall.b], key, s0: s - 0.62, s1: s + 0.62, y0, y1, mirror: i === 2 }));
    }
  }
  return out;
}

/** The outlines the walls stand on at the ground, per OpenStreetMap footprint (js/landmarks.js SURVEYED_FOOTPRINTS) */
export function groundOutlines() {
  const ids = (...l) => l.map((id) => part(id).ring);
  return {
    [KULM.osm]: ids('old', 'low', 'link', 'east', 'rest'),
    [KULM.osmWing]: ids('wing'),
    [KULM.osmNorth]: ids('north')
  };
}

/** The outer edges of the terrace (those not standing against the hotel's walls): [[a, b], …] in outward order */
export function terraceEdges() {
  const r = outwardRing(KULM.terrace.ring), out = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], F = wallFrame(a, b);
    if (F.len < 0.5 || partAt(...onWall(F, F.len / 2, 0.3))) continue;
    out.push([a, b]);
  }
  return out;
}

/** The stretches of the terrace's rail ([a, b, from, to] m along its outer edges): the steps' opening left out */
export function terraceRails() {
  const g = KULM.terrace.gap, near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06, out = [];
  for (const [a, b] of terraceEdges()) {
    const len = wallFrame(a, b).len;
    if (near(a, g.a) && near(b, g.b)) { out.push([a, b, 0, g.from], [a, b, g.to, len]); } else out.push([a, b, 0, len]);
  }
  return out;
}

/** The posts standing free: { x, z, r, top } (the old house's balconies up to its eaves, the canopy's, the flag's pole) */
export function freePosts() {
  const out = [];
  const Bc = KULM.balconies[0], F = wallFrame(Bc.a, Bc.b);
  for (const s of [Bc.from + 0.1, (Bc.from + Bc.to) / 2, Bc.to - 0.1]) { const [x, z] = onWall(F, s, Bc.out - 0.1); out.push({ x, z, r: 0.11, top: part('old').top }); }
  const C = KULM.terrace.canopy, G = wallFrame(C.a, C.b);
  for (const s of [C.from + 0.25, C.to - 0.25]) { const [x, z] = onWall(G, s, C.out - 0.25); out.push({ x, z, r: 0.09, top: C.y1 }); }
  out.push({ x: KULM.flag.x, z: KULM.flag.z, r: 0.08, top: null });
  return out;
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
export function frameCollider(F, s0, s1, o0, o1, y0, y1) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * The colliders of what stands free of the registered outlines (`ground(x, z)` the terrain's height): the terrace's
 * rail, the outer edge of the deck towards the railway and its north end, the free posts
 */
export function kulmColliders(ground) {
  const out = [];
  const low = (F, s0, s1, o) => { let y = Infinity; for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / 8)) y = Math.min(y, ground(...onWall(F, Math.min(s, s1), o))); return y; };
  const T = KULM.terrace;
  for (const [a, b, s0, s1] of terraceRails()) {
    const F = wallFrame(a, b);
    if (s1 - s0 > 0.2) out.push(frameCollider(F, s0, s1, -0.15, 0.1, low(F, s0, s1, 0) - 0.3, T.deck + T.rail));
  }
  const D = KULM.deck;
  D.walls.forEach(([a, b], i) => {
    const F = wallFrame(a, b);
    out.push(frameCollider(F, 0, F.len, D.out - 0.15, D.out + 0.05, low(F, 0, F.len, D.out) - 0.3, D.y + D.rail));
    if (i === D.walls.length - 1) out.push(frameCollider(F, F.len - 0.1, F.len + 0.1, 0, D.out, low(F, F.len, F.len, D.out / 2) - 0.3, D.y + D.rail));
  });
  for (const p of freePosts()) {
    const F = { a: [p.x, p.z], u: [1, 0], n: [0, 1], len: 0 }, y = ground(p.x, p.z);
    out.push(frameCollider(F, -p.r, p.r, -p.r, p.r, y - 0.3, p.top ?? y + KULM.flag.pole));
  }
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
