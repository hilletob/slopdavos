// The school centre of Davos Platz on the Schulstrasse (js/schulen-platz.js): the Oberstufenschulhaus Davos (w121860619) in
// the south, the middle house (w126271049), the Primarschule Davos Platz (w225912220) in the north, and the roofs over the
// ways between them (the northern one is w1529537263). Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D for the two old schools: the Oberstufenschulhaus is batch 6 of tile 11/1745/1009 (the block of
// 35 × 35 m to its roof at 3.55, the clerestory over its middle to 5.77, the low annex on the north-east side to −7.08);
// the Primarschule is batch 8 of tile 11/1745/1010 (36 × 29 m to 0.04, the plant room on its roof to 2.59); both stand some
// 3 m lower (js/house-settle-data.js). Batches 4, 11 and 12 of that tile are the old middle house with its stair hall and
// forecourt: gone since. Heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The ground falls from the lane
// in the west (y −12 to −14.5) to the playground in the east (−14.5 to −17) and the valley's edge beyond it (−19).
//
// The middle house is the one opened in October 2024 (CURA Architekten: the slab of the 1960s wrapped and raised in
// timber): its outline and the northern roof after the cadastral survey, its heights and openings after the architects'
// published elevations and section, put to scale by that outline and by the neighbours' measured roofs, the look after
// the published photographs and swisstopo's aerial picture of 2025: green-stained boarding, a band of battens with copper
// edges under every row of windows, pale posts between the bays, timber frames with lattices beside them; towards the lane
// a roof terrace behind a wall with openings, half a storey lower than the floors towards the playground; there an open
// ground floor behind posts. Simplified: no seats and steps before the terrace, the playground as it was.
//
// The two others' look after Mapillary's street views of 2013-12-28: the Primarschule's lane side in grey-brown
// exposed-aggregate concrete with its window bands, every other bay closed by dark brown louvres; the Oberstufenschulhaus'
// brown concrete with ribbon windows. Guessed: the sides no view shows, the clerestory's glazing.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const SCHULEN = {
  // swissBUILDINGS3D's batches (their centres): left out of the streamed tiles
  excludes: [
    { x: -484.5, z: -11.0, r: 3 }, // 11/1745/1009 batch 6: the Oberstufenschulhaus
    { x: -469.4, z: -56.0, r: 3 }, // 11/1745/1010 batch 4: the building between
    { x: -433.3, z: -94.8, r: 3 }, // 11/1745/1010 batch 8: the Primarschule
    { x: -449.9, z: -78.8, r: 3 }, // 11/1745/1010 batch 11: the stair hall's floor slab (under the ground)
    { x: -459.5, z: -86.0, r: 3 } // 11/1745/1010 batch 12: the forecourt's slab on the lane (at the ground)
  ],
  base: -21.0, // how far down the walls reach (under the lowest ground, −19)
  // The schools: `skin` the wall's material (js/schulen-platz.js), `storey` the floors' height; each part a flat roof
  // at `top` over its outline (world x, z), `line` its top floor's top (the windows' grid counts down from it).
  // `windows: false` closed walls; `minWindowed`: walls shorter than that closed; `foot`: walls from there (a part on a
  // roof); `clerestory`: glazed walls; `tower`: a stair tower in white plaster
  schools: [
    {
      id: 'oss', osm: 'w121860619', name: 'Oberstufenschulhaus Davos', skin: 'oss', storey: 3.6,
      parts: [
        // the block: four floors over the lane's end (north-west, ground −12), five towards the valley (−16)
        { id: 'oss-block', top: 3.55, line: 2.75, ring: [[-477.3, 12.7], [-508.3, -4.3], [-491.6, -34.6], [-460.7, -17.7]] },
        // the annex on the north-east side: one floor over the ground at its west end, two at its east end
        { id: 'oss-annex', top: -7.08, line: -8.05, ring: [[-481.4, -34.9], [-483.9, -30.4], [-465.1, -20.1], [-462.7, -24.6]] },
        { id: 'oss-head', top: 5.77, foot: 3.35, clerestory: true, ring: [[-472.8, -17.7], [-486.4, -25.1], [-488.8, -20.8], [-475.2, -13.4]] }
      ]
    },
    {
      id: 'mid', osm: 'w126271049', name: 'Mitteltrakt', skin: 'mid', storey: 3.28,
      parts: [
        // (a north-west, b south-west, c south-east, d north-east corner; `ground`: where its walls stand at the ground,
        // the open ground floor towards the playground left out)
        { id: 'mid-house', top: 0.8, timber: true, ring: [[-469.83, -82.15], [-491.48, -42.69], [-473.25, -32.7], [-451.63, -72.1]],
          ground: [[-469.83, -82.15], [-491.48, -42.69], [-476.94, -34.73], [-455.29, -74.14]] }
      ]
    },
    {
      id: 'prim', osm: 'w225912220', name: 'Primarschule Davos Platz', skin: 'prim', storey: 3.45,
      parts: [
        // four floors over the lane (−14.1 to −15.2), five over the valley's edge in the east (−18.5)
        { id: 'prim-block', top: 0.04, line: -0.5, ring: [[-409.7, -98.5], [-442.7, -116.7], [-456.9, -91.0], [-423.9, -72.8]] },
        { id: 'prim-head', top: 2.59, foot: -0.2, windows: false, ring: [[-421.5, -98.2], [-436.6, -106.5], [-438.9, -102.2], [-423.9, -93.9]] }
      ]
    }
  ],
  // The middle house (m; heights in the world): `bays` along its long sides; `east` and `west` the rows of windows towards
  // the playground and the lane [foot, head], each over its band of battens; `part` how deep the lane's half is
  timber: {
    bays: 10, part: 8.5, post: 0.8,
    east: { rows: [[-3.92, -1.98], [-7.2, -5.1], [-10.5, -8.4]], foot: -11.6 },
    west: { rows: [[-5.7, -3.6], [-8.97, -6.95], [-12.2, -10.2]], foot: -12.9 },
    // the roof terrace on the lane: its floor, the openings in its wall [foot, head], the wall's thickness, its depth
    terrace: { floor: -2.95, open: [-1.73, 0.2], wall: 0.35, depth: 5.0 },
    roof: 0.4, // the main roof behind its parapet
    light: { from: 5.3, to: 8.3, s0: 15, s1: 29, y: 1.15 }, // the atrium's glass roof (m in from the lane's wall, along it from the north)
    solar: [10.2, 12.8, 15.4], // the rows of panels (m in from the lane's wall)
    // the windows of the ends, m in from the playground's side: of its half, of the lane's, the terrace's two openings
    ends: { east: [[1.35, 2.7], [10.1, 11.8]], west: [[14.8, 16.1], [17.1, 19.6]] },
    // the open ground floor: the deck before and under it, its posts along the bays, how far it reaches past the house
    deck: { y: -13.85, out: 1.0, posts: [0, 2, 3, 5, 7, 8, 10], rail: 1.0, from: 3 },
    awnings: [[1, 2], [2, 0], [7, 1]] // the bays with an orange blind down: [bay, row], the same on both sides
  },
  // The roofs over the ways between the houses: concrete slabs with a white edge (`rails`: the sides with a railing on them)
  canopies: [
    { id: 'north', osm: 'w1529537263', top: -11.2, thick: 0.65, ring: [[-462.35, -78.03], [-455.58, -90.36], [-443.76, -83.9], [-450.63, -71.38]], rails: [0, 2],
      posts: [[-457.3, -85.6], [-460.7, -79.4], [-446.4, -80.4], [-449.6, -74.5]] },
    { id: 'south', top: -9.5, thick: 0.35, ring: [[-491.48, -42.69], [-474.2, -33.25], [-475.15, -31.5], [-481.4, -34.9], [-483.9, -30.4], [-491.6, -34.6]], rails: [],
      posts: [[-490.9, -36.6], [-484.2, -33.6]] }
  ],
  poster: { s: 0.9, w: 1.4, y0: 1.2, y1: 2.9 } // on the Oberstufenschulhaus' wall on the lane, by the way to the playground (from its north corner)
};

export const school = (id) => SCHULEN.schools.find((s) => s.id === id);
export const allParts = () => SCHULEN.schools.flatMap((s) => s.parts.map((p) => ({ ...p, school: s })));
export const partById = (id) => allParts().find((p) => p.id === id);

/**
 * Where a wall's windows begin: the foot of the lowest floor whose windows (from `lo` over its foot) clear the highest
 * ground along the wall (`hiGround`); `line` the top floor's top. Under it a closed plinth. Returns `line` if none fits.
 */
export function windowsFrom(line, storey, hiGround, lo) {
  const k = Math.floor((line - (hiGround - lo)) / storey + 1e-9);
  return k < 1 ? line : line - k * storey;
}

/** The outlines registered for the player's walls, per OSM id: the volumes standing on the ground (not the roof heads) */
export function groundOutlines(id) {
  const s = SCHULEN.schools.find((x) => x.osm === id);
  return s.parts.filter((p) => p.foot === undefined).map((p) => p.ground ?? p.ring);
}

/** The middle house's long sides and ends, each seen from outside (js/spital-data.js wallFrame) */
export function timberFrames() {
  const p = partById('mid-house'), [a, b, c, d] = p.ring, [, , q, r] = p.ground;
  return { west: wallFrame(a, b), south: wallFrame(b, c), east: wallFrame(c, d), north: wallFrame(d, a), ground: wallFrame(q, r) };
}
/** The deck of its open ground floor (world x, z) */
export function deckRing() {
  const { ground: G } = timberFrames(), E = timberFrames().east, o = SCHULEN.timber.deck.out;
  return [onWall(G, 0), onWall(G, G.len), onWall(E, E.len, o), onWall(E, 0, o)];
}

/** The part a point lies on (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of allParts()) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
