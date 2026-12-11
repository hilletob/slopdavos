// The Sporthalle Färbi (Clavadelerstrasse 5, 7270 Davos Platz; js/faerbi.js), the tennis and sports hall by the
// Landwasser: its volumes, the hall's cladding and its bands of polycarbonate, the white office block along its west
// side with the entrance, the terrace over it and the lettering. Pure data and frame maths, shared by the browser module
// and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1741/997, batches 0 and 1): the roofs' outlines and heights below are its flat
// roofs, each a prism down to the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The hall's
// floor lies at −33.5 by the river (east) and the car park (south); the meadow west of it rises to −25.8, so the white
// block is dug into the slope: 2.3 m of wall over the meadow at its north end, two floors at the entrance. The survey's
// roof over the white block had a hole of some 150 m² between its outer wall and the hall (the aerial photographs show
// one roof there, with two rows of skylights): filled. Its sliver north of the hall's north-west corner (0.8 m wide)
// is left out, so that corner stands free as the photographs show it. OpenStreetMap's footprint is w110598078.
//
// The look after aerial photographs found on the web (the operator's, the municipality's, the press'): from over the car
// park in the south-south-west (the white block's end with the entrance, the terrace and the name; the hall's south
// front, dark brown over a band of polycarbonate panels), from over the meadow in the west-south-west (the long white
// wall with the name, the skylights, the raised corner at the north end), from the north-west across the main road (the
// hall's north front, brown over polycarbonate) and from over the Landwasser in the east (the long brown front along
// the river, its panels leaning, no glazing; the north front's panels stepping up with the ground).

import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const FAERBI = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [{ x: -1210.1, z: 1383.7, r: 3 }, { x: -1171.2, z: 1371.7, r: 3 }],
  osm: 'w110598078',
  base: -36.5, // how far down the walls reach (under the river's bank)
  // The hall: 13 m from its floor to the flat roof. Its ring as surveyed, with a point where the white block's end
  // meets its west wall (the stub south of it stands free in the entrance's corner)
  hall: {
    top: -20.55, floor: -33.5,
    ring: [[-1167.4, 1333.3], [-1170.7, 1338.7], [-1187.3, 1341.9], [-1193.4, 1351.0], [-1181.8, 1358.7], [-1201.2, 1387.8], [-1202.4, 1389.6],
      [-1171.4, 1410.2], [-1134.7, 1355.0]],
    // The polycarbonate's top and the bays (posts) of the fronts glazed under it: the band starts over the highest
    // ground in each bay, brown cladding above it, the concrete plinth below
    glazeTop: -24.0, bay: 4.2, minGlaze: 1.6,
    // Walls in white plaster (the raised corner at the north-west, the west wall over the white block's roof and its
    // stub in the entrance's corner) and the walls of plain brown cladding with the leaning panels (along the river);
    // the rest brown over polycarbonate. Each as [a, b], either way round
    white: [[[-1187.3, 1341.9], [-1193.4, 1351.0]], [[-1193.4, 1351.0], [-1181.8, 1358.7]], [[-1181.8, 1358.7], [-1201.2, 1387.8]], [[-1201.2, 1387.8], [-1202.4, 1389.6]]],
    plain: [[[-1171.4, 1410.2], [-1134.7, 1355.0]]],
    lean: 0.12 // the leaning panels' joints: m along the wall per m up
  },
  // The white block along the hall's west side: two floors at the entrance, its roof of gravel inside a parapet
  office: {
    top: -23.46, roof: -23.86,
    ring: [[-1193.4, 1351.0], [-1194.0, 1350.5], [-1199.9, 1359.4], [-1199.4, 1362.2], [-1207.2, 1374.0], [-1206.4, 1377.8], [-1208.0, 1380.4],
      [-1207.3, 1383.7], [-1206.0, 1384.6], [-1201.2, 1387.8], [-1181.8, 1358.7]],
    upper: -26.0, // the upper floor's (and the terrace's) level
    // the skylights: two rows along the hall's west wall (m out of it), every 5.2 m
    skylights: { rows: [4.6, 10.0], from: 7.5, every: 5.2, n: 6, half: [0.7, 0.5], h: 0.35 }
  },
  // The low box before the block's end (batch 1): a terrace on it, a parapet round it. Its east side set on the block's
  // wall (the survey left a 0.8 m slot there)
  annex: { top: -24.96, ring: [[-1208.0, 1380.4], [-1212.6, 1381.1], [-1211.3, 1387.3], [-1207.6, 1386.5], [-1207.3, 1383.7]], parapet: 0.25 },
  // The machine room on the hall's roof at its north-west corner
  tower: {
    top: -17.75,
    ring: [[-1177.8, 1343.8], [-1183.9, 1345.0], [-1182.7, 1350.8], [-1179.5, 1352.9], [-1177.5, 1349.2], [-1176.3, 1348.9], [-1175.6, 1347.6],
      [-1175.7, 1346.5], [-1176.5, 1345.8], [-1177.5, 1345.6]]
  },
  // The terrace's slab over the entrance, from the annex to the hall's corner, at the upper floor's level; a rail along
  // its front (a → b, seen from the car park: a on the left)
  canopy: {
    ring: [[-1207.6, 1386.5], [-1207.3, 1383.7], [-1206.0, 1384.6], [-1201.2, 1387.8], [-1202.4, 1389.6]],
    thick: 0.35, front: { a: [-1207.6, 1386.5], b: [-1202.4, 1389.6] }, rail: 1.05
  },
  // The block's end towards the car park (a on the left seen from outside): the entrance's glass under the slab, the
  // door onto the terrace and the name over it
  end: {
    a: [-1206.0, 1384.6], b: [-1201.2, 1387.8],
    entrance: { from: 0.35, to: 4.5, y1: -28.3, doors: [1.1, 2.7] },
    door: { from: 0.4, to: 1.4, y1: -23.95 },
    name: { from: 1.75, to: 5.6, y0: -24.85, y1: -23.7 }
  },
  // The block's short face towards the west over the terrace: one window
  terraceWall: { a: [-1208.0, 1380.4], b: [-1207.3, 1383.7], window: { from: 0.7, to: 2.7, y0: -25.5, y1: -24.2 } },
  // The long white wall over the meadow: the name and, after it, the town's
  longWall: { a: [-1199.4, 1362.2], b: [-1207.2, 1374.0], name: { from: 1.3, to: 11.7, y0: -25.35, y1: -24.05 }, town: { from: 12.0, to: 13.8, y0: -25.75, y1: -24.95 } }
};

/** Is a → b (either way round) one of the listed walls ([[a, b], …])? */
export function listed(list, a, b) {
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
  return list.some(([p, q]) => (near(p, a) && near(q, b)) || (near(p, b) && near(q, a)));
}
/** How a wall of the hall looks: 'white', 'plain' (cladding all the way up) or 'glazed' */
export const hallKind = (a, b) => (listed(FAERBI.hall.white, a, b) ? 'white' : listed(FAERBI.hall.plain, a, b) ? 'plain' : 'glazed');

/** The hall's wall a → b cut into its bays: [{ from, to }] (m along it), about `bay` m each */
export function hallBays(len, bay = FAERBI.hall.bay) {
  const n = Math.max(1, Math.round(len / bay)), w = len / n;
  return Array.from({ length: n }, (_, i) => ({ from: i * w, to: (i + 1) * w }));
}

/** A ring set in by `d` m (its corners where the walls' parallels meet): the parapets' inner faces */
export function insetRing(ring, d) {
  const r = outwardRing(ring), n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const F0 = wallFrame(r[(i + n - 1) % n], r[i]), F1 = wallFrame(r[i], r[(i + 1) % n]);
    // the corner moves inwards along both normals: p − d·(n0 + n1)/(1 + n0·n1)
    const dot = F0.n[0] * F1.n[0] + F0.n[1] * F1.n[1], k = d / Math.max(0.2, 1 + dot);
    out.push([r[i][0] - (F0.n[0] + F1.n[0]) * k, r[i][1] - (F0.n[1] + F1.n[1]) * k]);
  }
  return out;
}

/** The skylights' centres on the white block's roof (world [x, z]) and the frame of the hall's west wall they lie in
 *  rows along (u towards the north-north-east, n into the hall: the rows lie at −o) */
export function skylights() {
  const S = FAERBI.office.skylights;
  const F = wallFrame([-1201.2, 1387.8], [-1181.8, 1358.7]);
  const out = [];
  for (const o of S.rows) for (let k = 0; k < S.n; k++) out.push(onWall(F, S.from + k * S.every, -o));
  return { F, at: out };
}

/** The outlines the player's walls stand on: the hall, the white block and the annex (the slab over the entrance
 *  stands on them, the machine room on the roof) */
export const groundOutlines = () => [FAERBI.hall.ring, FAERBI.office.ring, FAERBI.annex.ring];

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
