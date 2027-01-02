// The Jschalp (1930 m), the Jakobshornbahn's middle station (js/jschalp.js): the top station of Sektion 1 with its red
// portal, the Restaurant Jschalp and its roof terrace, the old valley station of Sektion 2 and the long white building
// beside them. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1749/1000 batches 2, 4, 5, 6, 8, 9, 10, 11/1749/999 batch 0, 11/1750/1000
// batches 3 and 4): the roofs' outlines and heights below, each volume a prism from under the ground up to its roof (flat,
// or the planes of a pitched one); heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). OpenStreetMap's
// footprints: w117012185 (the Sektion 1 hall), w117012254 (the restaurant; its terrace block, batch 9, has no footprint of
// its own), w117012174 (the Sektion 2 station), w117012247 (the long white building). The look after an aerial photograph
// of the winter (Davos Klosters Mountains, a drone north-west of the complex, downhill, looking south-east up the
// Jakobshorn along the Sektion 1 ropes): the hall clad in grey-green metal behind a huge open portal in a thick, glossy
// red rounded frame (as the valley station, js/bergbahnen.js), the restaurant in yellow plaster with white-framed windows
// and grey shutters, a dark timber storey with a row of windows over the name, the terrace with its timber railing, the
// small pitched roof at its north-east end; the Sektion 2 station white with a timber band of small windows under its
// deep, shallow roof rising to the south-east, its high end clad in brown boards; the long building white under a timber
// band and a flat roof.
//
// The two stations stand on their ropes (js/bergbahnen-data.js "Jakobshornbahn Sektion 1", top node, and "… Sektion 2",
// valley node): their volumes are given in each rope's frame (x across the ropes, z along them towards the next support,
// metres from the node), where the survey's walls run square to the ropes. The cabins run on two tracks 10 m apart
// (js/bergbahnen.js GAUGE.cable_car), the survey's walls stood 0.5–1.5 m inside the outer cabin's flank: the halls are
// widened to keep 0.3 m clear of it (Sektion 1's south-west wall to x 7.4, Sektion 2's exit hall to ±7.3).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// --- The ropes' frames ---------------------------------------------------------------------------------------------------
// (the nodes and their next supports from js/bergbahnen-data.js, `end`: how far before the node the rope ends, js/bergbahnen.js ropeSupports; the cabins' measures from js/lift-cabins.js CABINS.jakob1 / jakob2,
// sag from SAG.cable_car: the tests check them against the lift data)
export const ROPES = {
  s1: { lift: 'Jakobshornbahn Sektion 1', node: { x: 273.9, z: 971.3, y: 384.0, ground: 373.0 }, end: 3, next: { x: 184.5, z: 915.1, y: 359.3 },
    gauge: 10, sag: 0.035, cabin: { w: 3.4, l: 7.2, drop: 9.0 } },
  s2: { lift: 'Jakobshornbahn Sektion 2', node: { x: 247.1, z: 1015.2, y: 381.7, ground: 369.6 }, end: 8, next: { x: 396.1, z: 1193.1, y: 450.2 },
    gauge: 10, sag: 0.035, cabin: { w: 3.0, l: 5.6, drop: 7.5 } }
};

/** A rope's frame: X across (to the left of someone looking out along the ropes), Z along towards the next support */
export function ropeFrame(r) {
  const dx = r.next.x - r.node.x, dz = r.next.z - r.node.z, span = Math.hypot(dx, dz);
  const Z = [dx / span, dz / span], X = [Z[1], -Z[0]];
  return {
    X, Z, span,
    world: (x, z) => [r.node.x + x * X[0] + z * Z[0], r.node.z + x * X[1] + z * Z[1]],
    local: (wx, wz) => { const px = wx - r.node.x, pz = wz - r.node.z; return [px * X[0] + pz * X[1], px * Z[0] + pz * Z[1]]; }
  };
}
/** The lowest a cabin's belly comes over the point `d` m out from the node: the cabin hangs level from its carriage on
 *  the rope, its length either side of it */
export function bellyY(r, d) {
  const L = r.cabin.l / 2;
  let lo = Infinity;
  for (let k = 0; k <= 8; k++) lo = Math.min(lo, ropeY(r, Math.max(r.end || 0, d - L + (k * 2 * L) / 8)));
  return lo - r.cabin.drop;
}
/** The rope's height `d` m out from the node (the chord less the sag, as js/bergbahnen.js ropeLine draws it) */
export function ropeY(r, d) {
  const e = r.end || 0, span = Math.hypot(r.next.x - r.node.x, r.next.z - r.node.z) - e, t = 1 - (d - e) / span;
  return r.next.y + (r.node.y - r.next.y) * t - 4 * r.sag * span * t * (1 - t);
}
export const S1 = ropeFrame(ROPES.s1), S2 = ropeFrame(ROPES.s2);

// --- Planes ----------------------------------------------------------------------------------------------------------------
/** The plane y = a·x + b·z + c through three points [x, z, y] */
export function planeThrough(p, q, r) {
  const ux = q[0] - p[0], uz = q[1] - p[1], uy = q[2] - p[2], vx = r[0] - p[0], vz = r[1] - p[1], vy = r[2] - p[2];
  const det = ux * vz - uz * vx;
  const a = (uy * vz - uz * vy) / det, b = (ux * vy - uy * vx) / det;
  return { a, b, c: p[2] - a * p[0] - b * p[1] };
}
const flat = (y) => ({ a: 0, b: 0, c: y });
/** A roof's height over (x, z): the lowest of its planes (a gable, a hip) */
export const roofAt = (planes, x, z) => Math.min(...planes.map((p) => p.a * x + p.b * z + p.c));

// (a station's points from its rope's frame to the world; a plane through three of its points [x, z, y])
const W1 = (pts) => pts.map(([x, z]) => S1.world(x, z).map((v) => Math.round(v * 100) / 100));
const W2 = (pts) => pts.map(([x, z]) => S2.world(x, z).map((v) => Math.round(v * 100) / 100));
const P1 = (...pts) => planeThrough(...pts.map(([x, z, y]) => [...S1.world(x, z), y]));
const P2 = (...pts) => planeThrough(...pts.map(([x, z, y]) => [...S2.world(x, z), y]));

// --- The volumes -------------------------------------------------------------------------------------------------------------
// Each: its walls' outline at the ground (`ring`, world [x, z]), its roof (`planes`, the lowest of them over each point;
// over `eaves` where the roof stands out past the walls), `floor` the survey's lowest ground under it, `osm` the footprint
// it belongs to. `bands`: its walls' skins from the bottom up, each to `to` (m, world): yellow and white plaster with a
// window per bay and floor (the floors' tops at `line` and every `storey` under it), timber boards with a row of windows
// from `sill` to `head`, the hall's metal (`colour`). `trim`: the colour of the roof's edge and soffit.
// The walls where a neighbour stands against them reach down only to its roof.
export const STOREY = { yellow: 2.65, white: 3.2 };
// The Sektion 1 hall's roof after a photograph (Wikimedia Commons) and SWISSIMAGE: red sheets between round shoulders in the
// walls' green metal. The shoulders follow the red portal's corners, two planes each: [x, how far under the roof] at the wall,
// a metre in and where they meet the sheets; `fall` the roof's height at the hall's two ends, `z` theirs
const RED_ROOF = [0.46, 0.02, 0.016], HALL_GREEN = [0.085, 0.105, 0.066]; // (the green darker than the walls': these sheets are not metallic)
const roundHall = (z0, y0, z1, y1) => [P1([-10.6, z0, y0], [7.4, z0, y0], [7.4, z1, y1]), ...[[-10.6, 1], [7.4, -1]].flatMap(([x, e]) => [[0, 1.5, 1, 0.4], [1, 0.4, 2.4, 0]].map(([a, da, b, db]) => (
  { ...P1([x + e * a, z0, y0 - da], [x + e * b, z0, y0 - db], [x + e * a, z1, y1 - da]), colour: HALL_GREEN })))];
export const JSCHALP = {
  osm: 'w117012254', // the restaurant (the module's own id); every footprint it rebuilds: FOOTPRINTS
  name: 'Jschalp',
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 243.5, z: 1011.4, r: 3 }, { x: 246.2, z: 987.4, r: 3 }, { x: 273, z: 974.2, r: 3 }, { x: 253.4, z: 1009.6, r: 3 },
    { x: 270.1, z: 965.9, r: 3 }, { x: 254.7, z: 975.9, r: 3 }, { x: 233.3, z: 1018, r: 3 }, { x: 253.2, z: 1023.3, r: 3 },
    { x: 304.9, z: 962.1, r: 3 }, { x: 283.8, z: 945, r: 3 }, { x: 303.1, z: 947.2, r: 3 }
  ],
  parts: [
    // The Sektion 1 hall (batches 5 and 8): the front block over the portal, all but flat at 386.5, the rear falling to 382.5
    // towards the south-east (the halls' roofs, too, at swissSURFACE3D's heights: swissBUILDINGS3D has them 2 to 8 m over it), grey-green metal on a concrete plinth. Its north-west face is the red frame (js/jschalp.js).
    { id: 's1-front', osm: 'w117012185', floor: 367.6, portal: true, roof: RED_ROOF,
      ring: W1([[-10.6, 8.9], [7.4, 8.9], [7.4, 17.1], [-10.6, 17.1]]), planes: roundHall(8.9, 386.5, 17.1, 386.05),
      bands: [{ skin: 'metal', to: 370.2, colour: [0.2, 0.2, 0.19] }, { skin: 'metal', to: Infinity, colour: [0.19, 0.23, 0.15] }], trim: [0.19, 0.23, 0.15] },
    { id: 's1-rear', osm: 'w117012185', floor: 367.6, roof: RED_ROOF,
      ring: W1([[-10.6, -5.8], [7.4, -5.8], [7.4, 8.9], [-10.6, 8.9]]), planes: [...roundHall(8.9, 386.5, 1, 385.3), ...roundHall(1, 385.3, -5.0, 382.5)],
      bands: [{ skin: 'metal', to: 374.4, colour: [0.2, 0.2, 0.19] }, { skin: 'metal', to: Infinity, colour: [0.19, 0.23, 0.15] }], trim: [0.19, 0.23, 0.15] },
    // The restaurant (batch 4): yellow plaster, three floors under a dark timber storey, the gable roof's ridge across
    // the middle (382.6), its eaves to the north-west (379.3) and the south-east (378.6): at swissSURFACE3D's heights (2020), as
    // the terrace and the annex (swissBUILDINGS3D's bodies, standing 3 m in the ground, had been set on it)
    { id: 'restaurant', osm: 'w117012254', floor: 366.2,
      ring: [[250.0, 967.5], [264.3, 976.7], [259.4, 984.3], [245.1, 975.1]],
      eaves: [[249.8, 966.5], [265.3, 976.5], [259.6, 985.4], [244.1, 975.3]],
      planes: [planeThrough([244.1, 975.3, 379.3], [249.8, 966.5, 379.3], [257.3, 971.3, 382.6]), planeThrough([265.3, 976.5, 378.6], [259.6, 985.4, 378.6], [252.0, 979.5, 382.6])],
      bands: [{ skin: 'yellow', to: 374.1, line: 374.1 }, { skin: 'timber', to: Infinity, sill: 374.8, head: 376.5 }], trim: [0.2, 0.1, 0.045] },
    // The terrace block before it (batch 9): two floors of yellow, the timber fascia with the name, the restaurant's
    // window storey, the deck (the surface's 378.1 is the railing's top)
    { id: 'terrace', osm: 'w117012254', floor: 366.9, deck: 376.9, rail: 378.1,
      ring: [[235.3, 992.0], [245.9, 975.6], [257.1, 982.8], [246.5, 999.2]], planes: [flat(376.9)],
      bands: [{ skin: 'yellow', to: 371.4, line: 371.4 }, { skin: 'timber', to: Infinity, sill: 373.2, head: 375.3 }], trim: [0.2, 0.1, 0.045] },
    // The Sektion 2 station (batches 10, 6, 2 and 999/0). Its main block under one roof rising from 379.6 (north-west)
    // to 386.8 (south-east): white, the timber band of small windows under the eaves
    { id: 's2-main', osm: 'w117012174', floor: 364.7,
      ring: W2([[-6.75, -15.3], [5.65, -15.6], [5.8, -8.46], [5.8, 4.7], [-7.3, 4.7], [-7.3, -3.6], [-6.5, -3.6], [-6.63, -12.33]]),
      eaves: W2([[-7.8, -16.3], [6.6, -16.6], [7.2, 4.9], [-7.8, 4.9]]),
      planes: [P2([-7.76, -16.28, 376.55], [6.62, -16.63, 376.45], [7.19, 5.89, 383.85])],
      bands: [{ skin: 'white', to: 372.5, line: 372.5 }, { skin: 'timber', to: 376.8, sill: 373.2, head: 374.8 }, { skin: 'white', to: Infinity, line: 372.5, closed: true }],
      trim: [0.2, 0.1, 0.045] },
    // the block north-east of it, under a hipped roof (378.5)
    { id: 's2-tower', osm: 'w117012174', floor: 369.7,
      ring: W2([[5.8, -8.46], [6.97, -8.64], [7.92, -8.37], [10.17, -7.0], [11.65, -4.72], [14.56, 2.55], [7.3, 5.16], [7.3, 4.7], [5.8, 4.7]]),
      planes: [P2([7.27, -4.48, 378.5], [11.21, 3.91, 378.5], [15.52, 2.96, 376.4]), P2([7.27, -4.48, 378.5], [11.21, 3.91, 378.5], [5.41, 6.62, 377.0]),
        P2([7.27, -4.48, 378.5], [5.78, -9.24, 376.4], [10.76, -7.55, 376.4])],
      bands: [{ skin: 'white', to: 373.7, line: 373.7 }, { skin: 'timber', to: Infinity, sill: 374.3, head: 375.5 }], trim: [0.55, 0.55, 0.53] },
    // the exit hall the ropes leave by, its roof rising to 387 over the opening on the south-east, clad in red-brown
    // corrugated sheet over a foot painted dark pink (photographs of 2021, during its re-cladding)
    { id: 's2-exit', osm: 'w117012174', floor: 368.7, exit: true,
      ring: W2([[-7.3, 4.7], [7.3, 4.7], [7.3, 15.6], [-7.3, 15.6]]),
      planes: [P2([-6.75, 4.78, 383.5], [5.44, 4.56, 383.45], [5.7, 15.47, 387.05])],
      bands: [{ skin: 'metal', to: 374.6, colour: [0.305, 0.045, 0.07] }, { skin: 'metal', to: Infinity, colour: [0.3, 0.115, 0.072] }], trim: [0.24, 0.06, 0.05] },
    // the low annex to the south-west, its roof falling away from the main block
    { id: 's2-annex', osm: 'w117012174', floor: 364.5,
      ring: W2([[-6.5, -0.8], [-16.18, -0.77], [-16.27, -5.02], [-16.98, -4.96], [-17.11, -12.12], [-6.6, -12.3]]),
      eaves: W2([[-6.5, -13.8], [-6.5, -3.6], [-7.4, -3.6], [-7.4, 0.6], [-17.6, 0.78], [-18.66, -13.54]]),
      planes: [P2([-6.69, -13.82, 375.1], [-6.35, 0.42, 375.1], [-17.61, 0.78, 372.7])],
      bands: [{ skin: 'white', to: 370.9, line: 370.9 }, { skin: 'timber', to: Infinity, sill: 999, head: 1000 }], trim: [0.2, 0.1, 0.045] },
    // The long white building north-east of the hall (11/1750 batch 3): two parts with flat roofs, white under a timber band (the
    // roofs at swissSURFACE3D's heights, 2020)
    { id: 'long-west', osm: 'w117012247', floor: 367.1,
      ring: [[270.6, 944.7], [277.0, 932.4], [291.9, 940.2], [288.4, 946.7], [285.7, 945.3], [282.6, 951.2]], planes: [flat(378.9)], overhang: 0.45,
      bands: [{ skin: 'white', to: 376.5, line: 376.5 }, { skin: 'timber', to: Infinity, sill: 999, head: 1000 }], trim: [0.2, 0.1, 0.045] },
    { id: 'long-east', osm: 'w117012247', floor: 367.1,
      ring: [[285.7, 945.3], [288.4, 946.7], [287.7, 948.1], [297.2, 953.2], [294.9, 957.6], [282.6, 951.2]], planes: [flat(382.6)], overhang: 0.45,
      bands: [{ skin: 'white', to: 380.2, line: 380.2 }, { skin: 'timber', to: Infinity, sill: 999, head: 1000 }], trim: [0.2, 0.1, 0.045] },
    // and the big hall against them (batch 0, until 2027 a streamed house with rows of windows), its white roof a low slope to
    // the north-east: outline and heights from swissSURFACE3D and the cadastral map. (Batch 4 beside it, which stood here as a
    // house too, is the cover of the Bräma Jet's valley station: js/lift-stations.js draws it.) Its walls are guessed: plain
    // and white as the others
    { id: 'hall', osm: 'w117012247', floor: 371.4, roof: [0.66, 0.66, 0.64],
      ring: [[287.7, 948.0], [311.1, 960.5], [319.2, 945.3], [295.8, 932.8]], planes: [planeThrough([287.8, 947.8, 383.25], [311.2, 960.3, 383.25], [309.8, 940.3, 382.35])], overhang: 0.3,
      bands: [{ skin: 'white', to: Infinity, line: 381, closed: true }], trim: [0.5, 0.5, 0.48] }
  ],
  // The red portal on the Sektion 1 hall's north-west face, in the rope's frame: the frame's outline and the opening
  // (x across, y up), the collar's depth before the face (z), the reveals' depth into the hall
  portal: { outer: { x0: -11.2, x1: 8.2, y0: 364.8, y1: 386.35, r: 4.0 }, hole: { x0: -8.4, x1: 7.05, y0: 366.0, y1: 383.4, r: 2.0 },
    z0: 16.9, z1: 18.3, reveal: 15.0 },
  // The opening the Sektion 2 ropes leave by, in the exit hall's south-east face (in its rope's frame)
  exit: { z: 15.6, x0: -6.95, x1: 6.95, y0: 374.8, y1: 384.6 },
  // The lettering on the terrace's timber fascia (north-west face), the station's sign on the Sektion 2 block
  name: { part: 'terrace', y0: 371.45, y1: 372.45, w: 9.6 },
  sign: { part: 's2-main', y0: 369.9, y1: 371.1, w: 4.2 }
};

/** A part by its id */
export const part = (id) => JSCHALP.parts.find((p) => p.id === id);
/** The roof's outline of a part: its eaves, or its walls stood out by `overhang` */
export function eavesOf(p) {
  if (p.eaves) return p.eaves;
  if (!p.overhang) return p.ring;
  return offsetRing(p.ring, p.overhang);
}
/** A ring moved out by `d` at every wall (mitred corners) */
export function offsetRing(ring, d) {
  const R = outwardRing(ring), n = R.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = wallFrame(R[(i + n - 1) % n], R[i]), b = wallFrame(R[i], R[(i + 1) % n]);
    const mx = a.n[0] + b.n[0], mz = a.n[1] + b.n[1], dot = (mx * b.n[0] + mz * b.n[1]) || 1;
    out.push([R[i][0] + (mx * d) / dot, R[i][1] + (mz * d) / dot]);
  }
  return out;
}
/** The roof over a point of a part */
export const topAt = (p, x, z) => roofAt(p.planes, x, z);
/** The part a point lies in under the highest roof, or null */
export function partAt(x, z) {
  let best = null, top = -Infinity;
  for (const p of JSCHALP.parts) if (pointInRing(p.ring, x, z)) { const t = topAt(p, x, z); if (t > top) { best = p; top = t; } }
  return best;
}
/** The wall a part turns towards a direction [dx, dz] (the longest of those facing within 30° of it) */
export function wallFacing(p, dir) {
  const R = outwardRing(p.ring), l = Math.hypot(dir[0], dir[1]);
  let best = null;
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if ((F.n[0] * dir[0] + F.n[1] * dir[1]) / l > 0.86 && (!best || F.len > best.len)) best = F;
  }
  return best;
}

/** The outlines the player's walls stand on, per OpenStreetMap footprint (js/landmarks.js SURVEYED_FOOTPRINTS): the parts'
 *  walls at the ground; the Sektion 1 hall's with the red frame's collar standing before its face */
export function groundOutlines() {
  const out = new Map();
  const P = JSCHALP.portal.outer, z0 = JSCHALP.portal.z0, z1 = JSCHALP.portal.z1;
  for (const p of JSCHALP.parts) {
    if (p.id === 's1-front' || p.id === 's1-rear') continue;
    if (!out.has(p.osm)) out.set(p.osm, []);
    out.get(p.osm).push(p.ring);
  }
  out.set('w117012185', [W1([[-10.6, -5.8], [7.4, -5.8], [7.4, z0], [P.x1, z0], [P.x1, z1], [P.x0, z1], [P.x0, z0], [-10.6, z0]])]);
  return out;
}
export const FOOTPRINTS = ['w117012185', 'w117012254', 'w117012174', 'w117012247'];

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
