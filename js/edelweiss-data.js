// The Hotel Edelweiss (Rossweidstrasse, Davos Platz, above the Herz-Jesu-Kirche; js/edelweiss.js): its volumes, the floors' grid, the
// balconies on the long front towards the valley, the entrance with its double outside stair, the arched windows of
// the ground floor, the annexes on the back. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1750/1017, batches 13, 8 and 18): the roofs' outlines and heights below are their
// flat roofs, each a prism down to the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js).
// The main block (batch 13) is 33.6 by 17.9 m, its long fronts facing south (the valley, the car park on the
// Rossweidstrasse, ground at y 15.8–17.3) and north (the slope, y 17.0–19.6); on its roof the timber-clad box over the
// north wall (y 37.24). Batch 8 and batch 18 are the annexes on its back, at the east end: batch 18 a tall part
// (y 31.85) with a timber attic and a low one (y 23.25) reaching 2 m past the block's east wall. OpenStreetMap's footprint is
// w127653809; the low buildings west of it (batches 9 and 10, a garage under a parking deck in the hotel's own photo
// from the air) are not the hotel's and stay as they are streamed.
// The look after photographs found on the web (the hotel's own and travel sites; no camera positions): the south front
// from the car park (winter, two of them: the stone plinth, the raised ground floor with its row of wide arched
// windows, the white entrance bay with three round arches on stone columns, the name over the door, a curved balcony
// over it, three floors of continuous balconies with light railings and slim posts before a recessed cream wall, the
// roof's wide eave, banners on poles), the entrance close up (the double stair, the terrace), the south and west sides
// from the air (the west wall plain, its pier closing the balconies), the back from the north-east garden (grey-beige
// plaster, plain windows, the annexes with their timber attic and timber box, the arched windows of the low one). The
// east wall and most of the north wall west of the annexes are on no photograph: their windows are guessed.
import { onWall, outwardRing, pointInRing, ringArea2, wallFrame } from './spital-data.js';

const SW = [304.7, -855.0], SE = [338.2, -857.0], NE = [337.2, -874.7], NW = [303.7, -872.8];

export const EDELWEISS = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 321, z: -864.9, r: 3 }, // the main block
    { x: 323.8, z: -875.4, r: 3 }, // the west annex on the back
    { x: 334, z: -875.9, r: 3 } // the east annex (tall and low)
  ],
  osm: 'w127653809',
  base: 14.5, // how far down the walls reach (under the car park)
  // The main block's floors: the stone plinth up to the raised ground floor, the ground floor up to the first balcony,
  // three floors of `storey` over it, the eave's band from the top floor's ceiling to the roof
  floor0: 18.4, floor1: 22.6, storey: 3.6, ceiling: 33.4, top: 35.2,
  corners: { SW, SE, NE, NW },
  // The upper floors' front stands `recess` m back behind the balconies, from `pier` m east of the south-west corner
  // (the west end's pier, full depth, closes them) to the east end (glazed screens close them there)
  recess: 1.8, pier: 1.2,
  // The balconies: a slab at each floor over the ground floor (the first is the ground floor's roof), its rail at the
  // front, posts every bay from the pier to the east end, a red awning's box under each slab
  balconies: { floors: [22.6, 26.2, 29.8], rail: 1.0, bays: 8, slab: 0.22 },
  // The eave: `over` m out round the block, from the band's foot to the roof
  eave: { over: 0.7, south: 0.75, y0: 34.4 },
  // The ground floor's front (along the south wall, s m from its west end): the wide arched windows west and east of
  // the entrance bay (their middles), each `w` wide, the sill, the spring of the segmental arch, its crown
  arches: { at: [3.3, 7.6, 20.6, 24.2, 27.8, 31.2], w: 2.9, sill: 19.35, spring: 20.95, crown: 21.75 },
  // The entrance bay: white, a little proud of the wall, three round arches (window, door, window) on stone columns;
  // the name over them; the curved balcony over it; the terrace before it at the ground floor's level, the landing and
  // the two flights down to the car park, one each way along the wall
  entrance: {
    s0: 11.0, s1: 18.6, mid: 14.8, top: 22.25, proud: 0.12,
    arches: [12.6, 14.8, 17.0], archW: 1.5, archSpring: 20.6,
    columns: [11.65, 13.7, 15.9, 17.95], column: 0.42, columnTop: 20.55,
    name: { w: 3.2, y0: 21.5, y1: 22.08 },
    bulge: { out: 1.4, y0: 22.25 }, // (its top is the first balcony's floor)
    terrace: { s0: 10.6, s1: 19.0, out: 1.6, slab: 0.25 },
    landing: { s0: 13.6, s1: 16.0, out: 2.95 },
    flight: { run: 3.3, tread: 0.3, w: 1.25 }
  },
  // Basement windows in the stone plinth (s along the south wall), where the car park lies low enough under them
  basement: { at: [5.5, 9.0, 20.6, 24.2, 27.8, 31.2], half: 0.55, y0: 16.7, y1: 17.85 },
  // The banners on poles before the front (s along the south wall, `out` m before it), east of the entrance as in the
  // photograph from the car park (clear of the stair's foot)
  banners: { at: [21.2, 23.0, 24.8], out: 5.0, pole: 8.0, w: 1.0, y0: 3.0, y1: 7.4, kinds: ['bannerY', 'bannerG', 'bannerY'] },
  // The flag on the roof's east end (s along the south wall, m in from it)
  flag: { s: 31.0, in: 8.5, pole: 6.0, w: 1.6 },
  // The volumes besides the main block, each a flat roof at `top` over its outline (world x, z). `plaster`: where the
  // plaster ends (timber over it to the roof), `line` a plaster floor's top and `storey` its floors (the windows' grid);
  // `timberLine`: the timber floor's top
  parts: [
    // the timber-clad box on the main roof, over the north wall
    { id: 'roof-box', floor: 35.2, top: 37.24, plaster: 35.2, timberLine: 38.0,
      ring: [[316.0, -872.9], [316.4, -867.2], [329.2, -868.0], [328.9, -873.6]] },
    // the west annex on the back: plaster to its roof
    { id: 'annex-west', floor: 18.24, top: 31.34, plaster: 31.34, line: 31.0, storey: 3.6,
      ring: [[327.8, -877.5], [328.0, -873.2], [320.3, -872.7], [319.8, -872.7], [319.5, -877.5], [327.7, -878.0]] },
    // the east annex's tall part: plaster floors, the timber attic on them (its sliver into the main block left out)
    { id: 'annex-east', floor: 16.67, top: 31.85, plaster: 28.6, line: 28.6, storey: 3.0, timberLine: 31.5,
      ring: [[336.1, -879.1], [334.9, -879.0], [334.9, -880.6], [329.6, -880.3], [329.7, -878.4], [327.7, -878.2], [328.0, -873.2], [336.3, -873.7]] },
    // the east annex's low part: a plaster floor with arched windows, the timber box on it
    { id: 'annex-low', floor: 16.67, top: 23.25, plaster: 20.4, line: 20.4, storey: 3.0, timberLine: 23.3,
      ring: [[334.9, -879.0], [336.1, -879.1], [336.4, -875.0], [340.1, -875.2], [339.8, -881.2], [333.2, -880.8], [333.2, -880.5], [334.9, -880.6]] }
  ]
};

const E = EDELWEISS;
/** The main block's outline (the ground floor's, the survey's) */
export const mainRing = () => [SW, SE, NE, NW];
/** The south front's frame: s from the west end, out towards the valley */
export const southFrame = () => wallFrame(SW, SE);
/** The upper floors' outline: the south front recessed behind the balconies from the pier to the east end */
export function upperRing() {
  const F = southFrame();
  return [NW, SW, onWall(F, E.pier, 0), onWall(F, E.pier, -E.recess), onWall(F, F.len, -E.recess), NE];
}
/** The eave's outline: the main block's, `over` m out (the south side further, over the balconies) */
export function eaveRing() {
  const ring = outwardRing(mainRing());
  const out = ring.map((p, i) => {
    const F = wallFrame(p, ring[(i + 1) % ring.length]);
    return { F, o: F.n[1] > 0.8 ? E.eave.south : E.eave.over };
  });
  // each corner where two offset walls meet
  return ring.map((p, i) => {
    const A = out[(i + ring.length - 1) % ring.length], B = out[i];
    const pa = onWall(A.F, 0, A.o), pb = onWall(B.F, 0, B.o);
    const [ax, az] = A.F.u, [bx, bz] = B.F.u;
    // pa + t·uA = pb + k·uB
    const det = ax * -bz - az * -bx;
    const t = ((pb[0] - pa[0]) * -bz - (pb[1] - pa[1]) * -bx) / det;
    return [pa[0] + t * ax, pa[1] + t * az];
  });
}
/** The posts' places along the south front (s): the pier's edge, every bay to the east end */
export function postStations() {
  const F = southFrame(), n = E.balconies.bays, step = (F.len - E.pier) / n;
  return Array.from({ length: n + 1 }, (_, i) => E.pier + i * step);
}
/** The curved balcony's edge over the entrance: points (s, o) of a half ellipse from s0 to s1, `out` deep */
export function bulgeEdge(n = 10) {
  const N = E.entrance, a = (N.s1 - N.s0) / 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = Math.PI * (1 - i / n);
    return [N.mid + a * Math.cos(t), N.bulge.out * Math.sin(t)];
  });
}
/** The stairs' flights: { from, to, dir } along the south wall (s), from the landing down outwards */
export function flights() {
  const L = E.entrance.landing, run = E.entrance.flight.run;
  return [{ top: L.s0, bottom: L.s0 - run, dir: -1 }, { top: L.s1, bottom: L.s1 + run, dir: 1 }];
}
/** The outlines the walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS): the main block, the annexes */
export function groundOutlines() {
  return [mainRing(), ...E.parts.filter((p) => p.id !== 'roof-box').map((p) => p.ring)];
}
/** The part of the hotel a point lies on (the highest roof over it: { id, top }), or null */
export function partAt(x, z) {
  let best = pointInRing(mainRing(), x, z) ? { id: 'main', top: E.top } : null;
  for (const p of E.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { onWall, outwardRing, pointInRing, ringArea2, wallFrame };
