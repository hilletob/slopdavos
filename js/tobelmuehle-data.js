// The Turnhalle Tobelmühle (the double gym by the Primarschule Davos Platz, 7270 Davos Platz; js/tobelmuehle.js): its
// two volumes, the ribbon of glazing round its foot under the zig-zag of the concrete band, the piers, the concrete
// frame round the sports field on its roof, the head at its north end with its milky upper storey, the entrance and
// the name, the two spiral stairs up to the roof. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1746/1010, batch 15, the whole hall): the gym's box of 46.8 × 28.4 m to its roof
// at y −9.70 (the sports field) and the head of 8.2 × 28.4 m on its north end to −5.43 (the frame round the field ends
// level with it), the floor on −19.25; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js).
// OpenStreetMap's footprint is w225912216 (within 1.1 m of the survey). The ground: the school's playground on the
// west at −17.2, the south end −16.6 to −17.4 (−18.1 at its east corner), the lane on the east at −19.1, the north end
// from −17.3 (west) down to −19.5 (east): the hall is sunk some two metres into the playground.
// The look after photographs found on the web (architects', press and municipal pages; reference only): the south end
// straight on from the snowy playground, twice (the zig-zag band on two tapered piers, the fence in four bays of the
// frame over it, the spiral stair before its east corner), the south end and the east side from over the south-east
// corner (the stair, the taller glazing along the lane on the east), the head's north front and its north-west corner
// (the entrance's double door, the name on the glass, the milky upper storey in four bays), and an aerial view from
// the north-north-east down the hall's axis towards St. Johann (the red field with its white lines, the head's gravel
// roof, a second spiral stair beside the west side near the head). Fair-faced concrete with the formwork's panel
// joints. Guessed: the piers' places on the long sides (three each), the west side's lintel (as the east's), the
// field's markings, the head's ends (closed concrete over the glazing), the door from the head onto the field.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const TOBELMUEHLE = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles
  exclude: { x: -416.3, z: -45.6, r: 3 },
  osm: 'w225912216',
  floor: -19.25, // the gym's floor (the survey's lowest)
  base: -20.5, // how far down the walls reach (under the lowest ground, −19.5)
  // The two volumes, each a flat roof at `top` over its outline (world x, z)
  hall: { top: -9.7, ring: [[-441.9, -28.2], [-417.0, -14.6], [-394.6, -55.7], [-419.5, -69.3]] },
  head: { top: -5.43, ring: [[-419.5, -69.3], [-394.6, -55.7], [-390.6, -62.9], [-415.6, -76.5]] },
  // The band over the glazing: its foot at the corners and between the piers (`lintel`) and down at the piers (`dip`),
  // its top round the field (`parapet`); the frame's beam from `beam` up to the head's roof
  lintel: -13.3, dip: -14.1, parapet: -9.4, beam: -5.95,
  post: 0.45, // the frame's posts and beam (square)
  recess: 0.2, // the glazing behind the band's face
  pier: { top: 0.95, foot: 0.7, out: 0.25 }, // half their width at the band and at the ground, how far they stand out
  // The outer walls (a on the left for someone standing before the wall). `piers` m along it; `upper` what stands over
  // the band: the fence in the frame (`bays` of it), the milky storey in the head's frame, or closed concrete
  walls: [
    { id: 'south', a: [-441.9, -28.2], b: [-417.0, -14.6], piers: [6.5, 21.9], upper: 'fence', bays: 4 },
    { id: 'east', a: [-417.0, -14.6], b: [-394.6, -55.7], piers: [11.7, 23.4, 35.1], upper: 'fence', bays: 6 },
    { id: 'west', a: [-419.5, -69.3], b: [-441.9, -28.2], piers: [11.7, 23.4, 35.1], upper: 'fence', bays: 6 },
    { id: 'north', a: [-390.6, -62.9], b: [-415.6, -76.5], piers: [14.25], upper: 'milk', bays: 4 },
    { id: 'head-east', a: [-394.6, -55.7], b: [-390.6, -62.9], piers: [], upper: 'closed' },
    { id: 'head-west', a: [-415.6, -76.5], b: [-419.5, -69.3], piers: [], upper: 'closed' }
  ],
  // The head's wall over the field (seen from the field: a on the left), its door onto the field (m from its middle)
  fieldWall: { a: [-419.5, -69.3], b: [-394.6, -55.7], door: { s: 0, half: 0.65, h: 2.2 } },
  // The entrance in the north front (m along it from its east end, from the glazing's foot) and the name on the glass
  entrance: { s0: 20.4, s1: 22.4, h: 2.45 },
  name: { s0: 22.9, s1: 27.1, y0: 1.25, y1: 2.35 },
  // The spiral stairs from the ground up to the field's parapet: on their wall, m along it and m out of it (the column's
  // axis); `r` the treads' outer radius, `rise` a step's
  stairs: [
    { id: 'south-east', wall: 'south', s: 26.4, out: 2.3 }, // before the south end's east corner
    { id: 'west', wall: 'west', s: 10.0, out: 2.3 } // beside the west side, near the head
  ],
  stair: { r: 1.85, column: 0.2, rise: 0.19, perTurn: 16, rail: 1.0 },
  // The field's markings: inset from the hall's walls (m along its length, across it)
  field: { inLong: 2.2, inAcross: 2.0 }
};

/** A wall of the hall by its id, with its frame */
export function wall(id) {
  const w = TOBELMUEHLE.walls.find((x) => x.id === id);
  return { ...w, F: wallFrame(w.a, w.b) };
}

/**
 * The band's foot along a wall: [[s, y], …] from 0 to its length; flat over each pier's head, at `lintel` at the
 * corners and half way between the piers, at `dip` at the piers (the zig-zag of the south end)
 */
export function lintelProfile(w) {
  const T = TOBELMUEHLE, len = wallFrame(w.a, w.b).len, h = T.pier.top;
  const out = [[0, T.lintel]];
  const piers = [...w.piers].sort((p, q) => p - q);
  piers.forEach((p, i) => {
    if (i > 0) out.push([(piers[i - 1] + p) / 2, T.lintel]);
    out.push([p - h, T.dip], [p + h, T.dip]);
  });
  out.push([len, T.lintel]);
  return out;
}

/** The band's foot at `s` m along a wall */
export function lintelAt(w, s) {
  const k = lintelProfile(w);
  for (let i = 0; i < k.length - 1; i++) {
    const [s0, y0] = k[i], [s1, y1] = k[i + 1];
    if (s <= s1 + 1e-9) return s1 - s0 < 1e-9 ? y1 : y0 + ((y1 - y0) * (s - s0)) / (s1 - s0);
  }
  return k[k.length - 1][1];
}

/** The glazing's bays along a wall: [[from, to], …] split at the piers */
export function glazingBays(w) {
  const len = wallFrame(w.a, w.b).len, cuts = [0, ...[...w.piers].sort((p, q) => p - q), len];
  return cuts.slice(0, -1).map((s, i) => [s, cuts[i + 1]]);
}

/** The frame's posts along a wall (m along it, their left edge): k × bay; the west side leaves its first to the head */
export function framePosts(w) {
  const len = wallFrame(w.a, w.b).len, bay = len / w.bays, out = [];
  for (let k = w.id === 'west' ? 1 : 0; k < w.bays; k++) out.push(k === 0 ? 0 : k * bay - TOBELMUEHLE.post / 2);
  if (w.upper === 'milk') out.push(len - TOBELMUEHLE.post);
  return out;
}

/**
 * The bays of the frame's fence (or the head's milky panes) along a wall: [[from, to], …] between the posts; the east
 * side's last and the west side's first end at the head's wall, the south and the west side's last at the next side's
 * corner post
 */
export function frameSpans(w) {
  const len = wallFrame(w.a, w.b).len, p = TOBELMUEHLE.post;
  const solid = framePosts(w).map((s) => [s, s + p]);
  if (w.id === 'west') solid.unshift([0, 0]);
  if (w.id === 'east') solid.push([len, len]);
  else if (w.upper === 'fence') solid.push([len - p, len]);
  solid.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (let i = 0; i < solid.length - 1; i++) if (solid[i + 1][0] - solid[i][1] > 0.5) out.push([solid[i][1], solid[i + 1][0]]);
  return out;
}

/**
 * How far the glazing stops short of each end of a wall ([start, end] m): the recess at a corner (the panes of the two
 * sides meet there), none where the wall runs on straight into the next (the long sides into the head's ends)
 */
export function cornerInset(w) {
  const F = wallFrame(w.a, w.b), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
  const straight = (end) => TOBELMUEHLE.walls.some((x) => {
    if (x.id === w.id || !(near(end, x.a) || near(end, x.b))) return false;
    const G = wallFrame(x.a, x.b);
    return Math.abs(F.u[0] * G.u[0] + F.u[1] * G.u[1]) > 0.99;
  });
  return [straight(w.a) ? 0 : TOBELMUEHLE.recess, straight(w.b) ? 0 : TOBELMUEHLE.recess];
}

/** A stair's column (world x, z), its wall's frame */
export function stairAt(st) {
  const F = wall(st.wall).F;
  const [x, z] = onWall(F, st.s, st.out);
  return { x, z, F };
}

/** The outlines registered for the player's walls: the two volumes on the ground */
export const groundOutlines = () => [TOBELMUEHLE.hall.ring, TOBELMUEHLE.head.ring];

/** The part of the hall a point lies in (the higher roof over it), or null */
export function partAt(x, z) {
  if (pointInRing(TOBELMUEHLE.head.ring, x, z)) return 'head';
  if (pointInRing(TOBELMUEHLE.hall.ring, x, z)) return 'hall';
  return null;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
