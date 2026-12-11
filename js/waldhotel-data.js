// The Waldhotel Davos (Buolstrasse 3, 7270 Davos Platz; js/waldhotel.js), the former Waldsanatorium on the slope over
// Davos Platz, rebuilt as a hotel: its three volumes, the floors' grid, the glazed top storey set back over the front,
// the loggias and the balconies towards the valley, the low glazed band before the bend, the entrance, the name standing
// on the roof. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1747/1016, batch 0, one building of 26.2 m from its lowest floor to the roof):
// the roofs' outlines and heights below are its flat roofs, each a prism down under the ground; heights in the world
// frame (y = m a.s.l. − 1558, js/davos-frame.js). The block bows towards the valley: its long front faces south-south-
// east over the forecourt (y 41.3–43.4), bends round to the east wing, whose front faces south-east over the lower
// garden (y 36.2–39); the slope behind it, on the north and the west, climbs to y 46–48. OpenStreetMap's footprint is
// w127653781 (up to 1.1 m off the surveyed walls). The look after photographs of today's hotel found on the web (the
// hotel's, travel sites'; reference only): from below the front (south-south-east), from the forecourt's far side, from
// a drone over the road south-south-east of it and from the lawn at the west end: white plaster; the front a grid of
// loggias behind white piers and slabs, each floor's rails light glass; a column of balconies at the front's west end;
// the east wing's balconies standing out of its front; the set-back glazed top storey under a thin roof; the name in
// grey letters on a frame over the roof; the low band before the bend with its awnings. An old photograph of the
// sanatorium (its steep gable) shows what was there before and is not built. The spa's pavilion before the west end
// (curved roof, rubble-stone piers) is not in the survey and is left out; the north and west sides are guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';
import { bays } from './seehof-data.js';

export const WALDHOTEL = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles
  exclude: { x: -174.9, z: -724.7, r: 3 },
  osm: 'w127653781',
  base: 34.5, // how far down the walls reach (under the lower garden)
  // The floors' grid: the hotel's floors from `first` up, `storey` each (the first at the forecourt's ground floor's
  // top); under them the ground floor (from `ground`, its glazing on the front up to `glassTop`), under that the garden
  // floor where the ground falls away on the east (from `garden`)
  storey: 3.25,
  first: 46.4,
  ground: 41.4,
  glassTop: 45.2,
  garden: 38.15,
  bay: 2.6,
  // The volumes, each a flat roof at `top` over its outline (world x, z)
  parts: [
    // the long block: four floors of loggias over the ground floor, the glazed top storey (`setback`) over them
    { id: 'main', top: 62.9,
      ring: [[-183.7, -725.9], [-184.1, -727.3], [-172.4, -735.6], [-170.4, -734.0], [-168.1, -736.8], [-160.1, -730.5], [-163.8, -725.9], [-162.3, -724.6],
        [-167.7, -718.1], [-172.3, -714.2], [-174.3, -713.4], [-195.8, -706.5], [-199.9, -719.5], [-197.1, -720.4], [-197.4, -721.5]] },
    // the east wing round the block's east end, a storey lower (its top floor under the roof a short one)
    { id: 'east', top: 58.66,
      ring: [[-171.4, -714.1], [-171.8, -714.6], [-167.7, -718.1], [-162.3, -724.6], [-163.8, -725.9], [-160.1, -730.5], [-167.1, -735.9], [-161.6, -742.7],
        [-151.6, -735.0], [-151.7, -734.7], [-149.9, -733.3], [-157.8, -723.3], [-158.3, -723.5], [-160.7, -720.3], [-162.1, -721.3], [-164.6, -718.2],
        [-164.9, -718.7], [-166.7, -716.8]] },
    // the low band before the bend: the ground floor's glazing under awnings, the garden floor under it on the east
    { id: 'band', top: 46.08, glazed: true,
      ring: [[-154.4, -727.7], [-157.8, -723.3], [-158.3, -723.5], [-160.7, -720.3], [-162.1, -721.3], [-164.6, -718.2], [-164.9, -718.7], [-166.7, -716.8],
        [-171.5, -714.1], [-171.8, -714.6], [-172.3, -714.2], [-174.3, -713.4], [-179.8, -711.6], [-178.8, -708.3], [-170.4, -711.2], [-166.0, -714.1],
        [-162.3, -717.3], [-159.2, -720.9], [-154.2, -727.5]] }
  ],
  // The glazed top storey: the main block's walls from `from` round the front to `to` (the walls' corners, as the
  // outward ring runs) set back `inset` m behind a glass rail, the others rising flush; the roof's thin slab over all
  top: { from: [-195.8, -706.5], to: [-160.1, -730.5], inset: 1.4, y0: 59.4, y1: 62.5 },
  // The fronts towards the valley (a → b, a on the left seen from outside; `from`–`to` m along it): loggias behind piers
  // and slabs, or windows with balconies standing out `out` m
  fronts: [
    // the long front: the column of balconies at its west end, the loggias from there to the bend
    { a: [-195.8, -706.5], b: [-174.3, -713.4], kind: 'balcony', from: 0, to: 3.8 },
    { a: [-195.8, -706.5], b: [-174.3, -713.4], kind: 'loggia', from: 3.8, to: 22.6 },
    // the east wing's stepped front in the bend, loggias; its long front, balconies
    { a: [-171.4, -714.1], b: [-166.7, -716.8], kind: 'loggia' },
    { a: [-166.7, -716.8], b: [-164.9, -718.7], kind: 'loggia' },
    { a: [-164.6, -718.2], b: [-162.1, -721.3], kind: 'loggia' },
    { a: [-160.7, -720.3], b: [-158.3, -723.5], kind: 'loggia' },
    { a: [-157.8, -723.3], b: [-149.9, -733.3], kind: 'balcony' }
  ],
  balcony: { half: 1.2, out: 1.3, rail: 1.05 },
  // The entrance on the long front, under a flat canopy: `s` m along it, the doors `w` wide
  entrance: { a: [-195.8, -706.5], b: [-174.3, -713.4], s: 9.2, w: 3.2, canopy: { w: 5.6, out: 2.6, y: 44.6, thick: 0.3 } },
  // The name on the roof: over the long front from `s` m along it, `w` × `h` m, `back` m behind its edge, on a frame
  name: { a: [-195.8, -706.5], b: [-174.3, -713.4], s: 1.4, w: 15.0, h: 2.0, back: 1.1, lift: 0.25 }
};

export const part = (id) => WALDHOTEL.parts.find((p) => p.id === id);
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;

/** The part of the hotel a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of WALDHOTEL.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** How high the other parts stand before a wall of `p` at (x, z) (a point just out of it): the wall hidden up to there */
export function coveredTo(p, x, z) {
  let y = -Infinity;
  for (const q of WALDHOTEL.parts) if (q !== p && pointInRing(q.ring, x, z)) y = Math.max(y, q.top);
  return y;
}

/** The fronts on the wall a → b (either way round), as stretches [{ kind, from, to }] m along a → b */
export function frontsOn(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [];
  for (const f of WALDHOTEL.fronts) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const from = f.from ?? 0, to = Math.min(L, f.to ?? L);
    if (near(f.a, a) && near(f.b, b)) out.push({ kind: f.kind, from, to: Math.min(len, to) });
    else if (near(f.a, b) && near(f.b, a)) out.push({ kind: f.kind, from: len - to, to: len - from });
  }
  return out.sort((p, q) => p.from - q.from);
}

/** A wall cut into stretches: the fronts on it and the plain windowed wall between them [{ kind, from, to }] */
export function wallStretches(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [];
  let at = 0;
  for (const f of frontsOn(a, b)) {
    if (f.from - at > 0.05) out.push({ kind: 'plain', from: at, to: f.from });
    out.push(f);
    at = f.to;
  }
  if (len - at > 0.05) out.push({ kind: 'plain', from: at, to: len });
  return out;
}

/**
 * The main block's top storey: its outline with the walls from WALDHOTEL.top.from round to .to moved `inset` m in
 * (each wall parallel to its own, the corners where the moved walls meet), the others where they stand; its points
 * one for one with outwardRing(main). Also which of its walls are set back.
 */
export function topRing() {
  const T = WALDHOTEL.top, R = outwardRing(part('main').ring), n = R.length;
  const F = R.map((a, i) => wallFrame(a, R[(i + 1) % n]));
  const i0 = R.findIndex((q) => near(q, T.from)), i1 = R.findIndex((q) => near(q, T.to));
  const set = R.map((_, i) => ((i - i0 + n) % n) < ((i1 - i0 + n) % n));
  const d = set.map((s) => (s ? T.inset : 0));
  const ring = R.map((p, i) => {
    const j = (i - 1 + n) % n, n1 = F[j].n, n2 = F[i].n, u1 = F[j].u;
    const den = u1[0] * n2[0] + u1[1] * n2[1], dot = n1[0] * n2[0] + n1[1] * n2[1];
    if (Math.abs(den) < 0.15) return [p[0] - n1[0] * d[j] - n2[0] * d[i] * (1 - Math.abs(dot)), p[1] - n1[1] * d[j] - n2[1] * d[i] * (1 - Math.abs(dot))];
    const t = (d[j] * dot - d[i]) / den;
    return [p[0] - n1[0] * d[j] + u1[0] * t, p[1] - n1[1] * d[j] + u1[1] * t];
  });
  return { ring, set };
}

/** The first floor's foot at or over `y` on the hotel's grid (a floor's foot at WALDHOTEL.first + k·storey) */
export const floorOver = (y) => WALDHOTEL.first + Math.ceil((y - WALDHOTEL.first) / WALDHOTEL.storey - 1e-9) * WALDHOTEL.storey;

/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): the three volumes, all on the ground */
export const footprints = () => WALDHOTEL.parts.map((p) => p.ring);

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing, bays };
