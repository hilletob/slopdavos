// The Mountain Plaza Hotel (at the west end of the Obere Strasse, 7270 Davos Platz; js/mountain-plaza.js): its two slabs of the 1970s,
// the low pavilion between and before them, the floors' grid, the balcony faces, the entrance under its canopy, the
// flags, the name over the east slab's roof. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D, tile 11/1743/1006 batch 12 (the west slab, the hall and the link block between the slabs,
// the two-storey front before them) and tile 11/1743/1007 batch 7 (the east slab, whose own OpenStreetMap footprint is
// w1529981150: the same hotel, its balconies, timber and lettering, in every photograph): the roofs' outlines and
// heights below are their flat roofs, each a prism down under the ground; heights in the world frame (y = m a.s.l.
// − 1558, js/davos-frame.js), the outlines' few slivers of under a metre between the parts left out. The ground climbs
// north-west up the valley's side: the drive before the entrance and the front at y 12.8–13.6, the east slab's foot at
// 14–14.5, the west slab's south-west corner at 19–20, its north side at 20–26. OpenStreetMap's footprint of the hotel
// is w127671898.
// The look after photographs of the hotel (its own and the press'): two aerial views from the south-west and the south
// at dusk and in winter, one from the south in summer, the entrance from the drive (south-east) in spring. Two slabs of
// eight balcony floors each, the balconies running along their south and east faces and stepping back with them: a
// grey concrete parapet with a dark brown rail, behind it the rooms' white-framed windows and panels of brown timber,
// white fins where the faces step; the west slab's two lowest storeys in dark red; a white stair tower in the east
// slab's south face; the roofs' edges in timber; a box on each roof, the name on a frame over the east slab's. The
// pavilion: white, its two storeys glazed in white frames, the hall's glazed storey on its terrace, the pool's glazing
// towards the garden; the entrance at its south-east corner under a white cantilevered canopy with a timber soffit,
// the name and the round "MP" on its fascia, rough white stucco with lanterns under it, the flags on the roof above.
// The north and west faces (no photograph shows them) are guessed: white plaster, a window per bay.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const MOUNTAIN_PLAZA = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles. (Batch 1 of 1006, the gabled shed
  // before the pool, and batches 0 and 12 of 1007, a slab at y 23.5 behind the west slab, are not the hotel's.)
  exclude: [{ x: -896.7, z: 303.5, r: 3 }, { x: -853.9, z: 300.2, r: 3 }],
  osm: 'w127671898',
  osmEast: 'w1529981150',
  storey: 2.85,
  bay: 3.0,
  base: 12.0, // how far down the walls reach (under the drive)
  // The volumes, each a flat roof at `top` over its outline (world x, z). `floor`: the floors' grid starts there;
  // `slab`: a slab of balcony floors (the balconies from storey `balconyFrom` on, `storeys` in all); `osm`: the footprint
  // its walls stand in for; `on`: a box on another part's roof
  parts: [
    // the west slab: ten storeys over the drive (two in dark red under eight balcony floors), its east face stepping
    // back three times towards the pavilion
    { id: 'west', osm: 'w127671898', floor: 13.42, top: 43.37, slab: true, storeys: 10, balconyFrom: 2,
      ring: [[-890.0, 288.9], [-907.5, 282.4], [-911.6, 293.6], [-922.0, 289.8], [-928.6, 307.4], [-920.6, 310.4], [-920.5, 309.8], [-910.1, 313.6], [-909.8, 312.9],
        [-902.6, 315.6], [-899.7, 307.6], [-898.4, 308.1], [-896.6, 303.2], [-895.9, 303.5], [-893.5, 296.8], [-893.0, 296.9]] },
    // the east slab: nine storeys (the ground floor on the drive's level, eight balcony floors), its east face stepping
    // back twice (the survey's floor, 13.49, is the lowest ground under it)
    { id: 'east', osm: 'w1529981150', floor: 14.1, top: 39.98, slab: true, storeys: 9, balconyFrom: 1,
      ring: [[-838.8, 297.8], [-843.0, 309.2], [-844.2, 308.8], [-847.1, 316.6], [-854.7, 313.8], [-854.9, 314.4], [-865.0, 310.7], [-865.3, 311.3], [-873.2, 308.4],
        [-866.8, 291.0], [-856.5, 294.9], [-852.3, 283.7], [-834.8, 290.2], [-837.7, 298.1]] },
    // the hall between the slabs: five storeys, its glazed one on the front's terrace
    { id: 'hall', osm: 'w127671898', floor: 13.42, top: 27.71,
      glazed: { a: [-898.9, 313.2], b: [-881.7, 319.2], y0: 19.98, y1: 22.3 },
      ring: [[-878.7, 284.7], [-884.7, 283.1], [-891.0, 286.1], [-891.8, 288.2], [-890.0, 288.9], [-893.0, 296.9], [-893.5, 296.8], [-895.9, 303.5], [-896.6, 303.2],
        [-898.4, 308.1], [-898.9, 313.2], [-881.7, 319.2], [-875.4, 316.0], [-874.1, 314.0], [-887.6, 309.1]] },
    // the link block against the east slab's west face, a storey over the hall
    { id: 'link', osm: 'w127671898', floor: 13.42, top: 32.18,
      ring: [[-865.2, 289.6], [-865.8, 291.4], [-866.8, 291.0], [-873.2, 308.4], [-872.2, 308.8], [-874.1, 314.0], [-887.6, 309.1], [-878.7, 284.7]] },
    // the front: two storeys before the hall (the lobby and the restaurant, the entrance at its east end; east of
    // x `restaurant`) and before the west slab (the pool), glazed towards the garden up to `glassTop`, the first floor's
    // slab a band across the restaurant's glazing
    { id: 'front', osm: 'w127671898', floor: 13.42, top: 19.98, front: { restaurant: -899.0, glassTop: 19.0, band: [16.2, 16.45] },
      ring: [[-913.4, 314.7], [-885.5, 324.7], [-883.3, 318.6], [-898.9, 313.2], [-898.4, 308.1], [-899.7, 307.6], [-902.6, 315.6], [-909.8, 312.9], [-910.1, 313.6],
        [-912.6, 312.7]] },
    // the boxes on the roofs (lift and plant rooms)
    { id: 'west-box', on: 'west', floor: 43.37, top: 45.88,
      ring: [[-909.4, 293.9], [-910.5, 296.7], [-912.8, 295.8], [-915.2, 302.1], [-908.4, 304.6], [-905.0, 295.5]] },
    { id: 'east-box', on: 'east', floor: 39.98, top: 42.6,
      ring: [[-853.1, 297.2], [-853.9, 299.2], [-857.9, 297.8], [-859.3, 301.4], [-851.7, 304.3], [-849.5, 298.5]] },
    { id: 'east-box-2', on: 'east', floor: 39.98, top: 42.94,
      ring: [[-856.2, 306.4], [-867.3, 302.3], [-870.0, 301.9], [-871.3, 305.5], [-857.7, 310.5]] }
  ],
  // Walls closed from top to bottom (a → b, either way round): the west slab's corner towards the pool (white, in the
  // photographs from the south), the east slab's end over the link block
  closed: [[[-899.7, 307.6], [-902.6, 315.6]], [[-873.2, 308.4], [-866.8, 291.0]]],
  // The east slab's white stair tower in its south face: the stretch (world points on the wall), standing `out` m out
  tower: { a: [-857.7, 313.4], b: [-854.9, 314.4], out: 0.35 },
  // A balcony: its parapet `out` m out of the face, `h` high over the floor, its rail on top
  balcony: { out: 0.32, h: 0.98, rail: 0.08 },
  // A window of the balcony faces: m up from its storey's foot (over the parapet), its middle `at` m off its bay's
  // middle, half its width; the timber panel beside it
  win: { lo: 1.05, hi: 2.6, at: -0.5, half: 0.75 },
  panel: { at: 0.85, half: 0.5 },
  // A window of the plaster walls (the north and west faces, the pavilion): in the middle of its bay
  punched: { lo: 0.85, hi: 2.35, half: 0.62 },
  // The entrance: the front's east face (a → b, either way round; the corner `corner` the one on the drive); the
  // canopy round that corner (its underside, top, how far out), the name on its fascia over the face, the "MP" on the
  // corner, the stucco wall with the doors and lanterns under it
  entrance: {
    a: [-885.5, 324.7], b: [-883.3, 318.6], corner: [-885.5, 324.7],
    canopy: { y0: 16.3, y1: 17.1, out: 3.4, wrap: 3.2, past: 3.0 },
    name: { w: 4.6, y0: 16.42, y1: 16.88 },
    badge: { size: 1.05, y0: 16.55 },
    stucco: { w: 6.2, y0: 13.42, y1: 16.3 }
  },
  // The flags on the front's roof over the entrance: their poles (world x, z), how high
  flags: { at: [[-887.6, 321.4], [-889.3, 320.8], [-891.0, 320.2]], h: 6.5 },
  // The name on a frame over the east slab's roof, along its south face (a → b, west to east), set back from it
  roofSign: { a: [-865.0, 310.7], b: [-854.9, 314.4], w: 10.4, back: 1.6, y0: 40.35, y1: 42.05 }
};

/** A part by its id */
export const part = (id) => MOUNTAIN_PLAZA.parts.find((p) => p.id === id);

/** The top of a part's highest storey (the windows' grid ends there; over it a parapet or the roof's edge) */
export const topLine = (p) => p.floor + MOUNTAIN_PLAZA.storey * (p.storeys ?? Math.round((p.top - p.floor) / MOUNTAIN_PLAZA.storey - 0.25));

/** The parts that stand on the ground (not the boxes on the roofs) */
export const groundParts = () => MOUNTAIN_PLAZA.parts.filter((p) => !p.on);

/** The part of the hotel a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of MOUNTAIN_PLAZA.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** How high the other parts stand at a point ([x, z]): the highest roof there of a ground part other than `self`, or −∞ */
export function coverAt(self, x, z) {
  let top = -Infinity;
  for (const p of groundParts()) if (p !== self && pointInRing(p.ring, x, z)) top = Math.max(top, p.top);
  return top;
}

const near = (p, q, tol = 0.06) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol;
const isPair = (a, b, [c, d]) => (near(a, c) && near(b, d)) || (near(a, d) && near(b, c));
/** Is a → b (either way round) a wall closed from top to bottom? */
export const isClosed = (a, b) => MOUNTAIN_PLAZA.closed.some((w) => isPair(a, b, w));
/** Is a → b (either way round) the part's glazed wall? */
export const isGlazed = (p, a, b) => !!p.glazed && isPair(a, b, [p.glazed.a, p.glazed.b]);
/** Is a → b (either way round) the entrance's face? */
export const isEntrance = (a, b) => isPair(a, b, [MOUNTAIN_PLAZA.entrance.a, MOUNTAIN_PLAZA.entrance.b]);

/** The distance of a point from the segment a → b */
export function segmentDistance(a, b, x, z) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/** Is the point on the east slab's stair tower (within its stretch of the south face)? */
export function onTower(x, z) {
  const T = MOUNTAIN_PLAZA.tower;
  return segmentDistance(T.a, T.b, x, z) < 0.15;
}

/**
 * What a slab's face carries: 'balcony' (the faces towards the south and east, the valley's side, from 4 m long),
 * 'closed' (the short steps between them, the closed walls), 'plaster' (the north and west faces: a window per bay)
 */
export function faceKind(p, a, b) {
  const F = wallFrame(a, b);
  if (isClosed(a, b)) return 'closed';
  if (!p.slab) return 'plaster';
  if (F.len < 4) return 'closed';
  return F.n[1] > 0.5 || F.n[0] > 0.5 ? 'balcony' : 'plaster';
}

/**
 * A wall cut into the bays of its windows (from its middle, `bay` m apart; the end ones as far as the wall goes):
 * [{ s0, s1, mid }] m along it
 */
export function wallBays(len, bay = MOUNTAIN_PLAZA.bay) {
  const mid = len / 2, out = [];
  const k0 = Math.ceil((-mid - bay / 2) / bay), k1 = Math.floor((mid + bay / 2) / bay);
  for (let k = k0; k <= k1; k++) {
    const s0 = Math.max(0, mid + k * bay - bay / 2), s1 = Math.min(len, mid + k * bay + bay / 2);
    if (s1 - s0 > 0.01) out.push({ s0, s1, mid: (s0 + s1) / 2 });
  }
  return out;
}

/** The entrance's face as wallFrame wants it (the outside on its right turned), and how far along it the corner lies */
export function entranceFrame() {
  const E = MOUNTAIN_PLAZA.entrance, ring = outwardRing(part('front').ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (isEntrance(a, b)) { const F = wallFrame(a, b); return { F, corner: near(a, E.corner) ? 0 : F.len }; }
  }
  return null;
}

/** The front's south face (the one meeting the entrance's at its corner), as wallFrame wants it */
export function frontFrame() {
  const E = MOUNTAIN_PLAZA.entrance, ring = outwardRing(part('front').ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (!isEntrance(a, b) && (near(a, E.corner) || near(b, E.corner))) { const F = wallFrame(a, b); return { F, corner: near(a, E.corner) ? 0 : F.len }; }
  }
  return null;
}

/** The roof sign's frame: along the east slab's south face, its middle s m along it */
export function roofSignFrame() {
  const R = MOUNTAIN_PLAZA.roofSign, F = wallFrame(R.a, R.b);
  return { F, s: F.len / 2 };
}

/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OSM id: every ground part */
export function groundOutlines() {
  const out = new Map();
  for (const p of groundParts()) {
    if (!out.has(p.osm)) out.set(p.osm, []);
    out.get(p.osm).push(p.ring);
  }
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
