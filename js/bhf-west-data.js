// The ochre block with its stair tower on the west side of the Bahnhofstrasse in Davos Platz, across the street from
// the Coop (js/post-coop.js), between the Promenade and the Talstrasse, and its low annex to the west (js/bhf-west.js):
// the volumes, the floors' grids, the stair tower on the north-east face, the low garage wing before it with the house
// door, the annex's garage doors. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1744/1006, batches 7, 4 and 8): the roofs' outlines and heights below are its flat
// roofs, each a prism down under the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). Batch
// 7 is the tall part (roof 17.0): the northern block on the lane to the street and an arm reaching south out of the
// lower part's roof; batch 4 the lower part (roof 12.2) round it, which stands 4–5 m further out towards the street
// south of z 371, and a narrow strip along the tall part's west side; batch 8 the annex (roof 1.2, its floor at −5.9),
// OpenStreetMap's w1416686971. The survey's tall part is a whole block of 300 m² (surveyed in 2022, the photographs are
// of 2013/14), not the narrow shaft the photographs show: the volumes follow the survey, the stair tower is a shaft of a
// third of its north-east face standing a little out of it and a storey over its roof, as in the photographs. The low
// white garage wing before that face is in no survey nor in OpenStreetMap: built after the photographs, on the lane
// between the face and the footway along it, wrapping round the street corner.
// The Bahnhofstrasse falls along the east front from −2.5 (z 357) to −4.8 (z 387); the lane along the north side lies
// at −1.6 to −2.7, the yard on the west at −3.3 to −5.5, the annex's lane on the south at −5.5 to −6.3.
// The look after Mapillary's street views (2013/14, winter, CC BY-SA), all taken on the Bahnhofstrasse north-east of
// the building looking south-west: its north-east corner (the street front receding, the north-east face with the stair
// tower a bay in from the corner, rising a storey over the roof): ochre-yellow plaster over a grey stone plinth, square
// windows in light frames, no shutters, a dark eave round the flat roofs, the stair's windows one per landing, half a
// floor off the rooms'; before the face the single-storey white garage wing under an overhanging slab, with a panel
// of glass bricks and a white roller door. The south and west sides, the annex (hidden behind the building and six
// metres under the street) and the house door's place are guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

const STOREY = 3.2;

export const BHF_WEST = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [{ x: -705.9, z: 365.5, r: 3 }, { x: -705.5, z: 375.1, r: 3 }, { x: -722.4, z: 380.8, r: 3 }],
  osm: 'w99094506',
  annexOsm: 'w1416686971',
  storey: STOREY,
  bay: 2.7,
  base: -9, // how far down the walls reach (under the annex's lane)
  // The volumes, each a flat roof at `top` over its outline (world x, z). `line`: the top floor's top (the windows'
  // grid counts down from it, the wall over it a parapet under the eave); `foot`: the lowest floor's foot; `over`: the
  // part whose roof the walls of this one rise out of (a wall standing over that part's outline begins at its roof)
  parts: [
    // the lower part: five floors over the Bahnhofstrasse (the ring closes through the tall part, which stands in it)
    { id: 'south', top: 12.22, line: 11.6, foot: 11.6 - 5 * STOREY,
      ring: [[-714.6, 361.5], [-715.1, 361.3], [-717.6, 365.7], [-709.8, 372.5], [-715.3, 382.0], [-702.7, 389.3], [-693.7, 373.5], [-697.9, 371.1],
        [-698.6, 372.3], [-702.7, 369.9], [-706.0, 365.0]] },
    // the tall part: six floors over the lane on the north, its floors half a storey off the lower part's
    { id: 'north', top: 17.02, line: 16.4, foot: 16.4 - 6 * STOREY, over: 'south',
      ring: [[-705.4, 351.1], [-713.3, 358.1], [-716.6, 363.8], [-707.6, 369.0], [-711.4, 375.4], [-703.6, 379.9], [-699.1, 372.0], [-702.3, 370.2], [-695.6, 358.6]] }
  ],
  // The stair tower: a shaft standing `out` m before the tall part's north-east face (a → b, a the street corner), from
  // `s0` to `s1` m along it (a third of the face, a bay in from the corner), `back` m into the block, `head` m over the
  // roof; its windows one per landing, half a floor under the rooms'
  tower: { a: [-695.6, 358.6], b: [-705.4, 351.1], s0: 2.6, s1: 7.0, out: 0.3, back: 1.2, head: 3.6 },
  // The garage wing before the north-east face, in the tower's frame: from `s0` (past the street corner) to `s1` along
  // the face, `depth` m out of it (to the footway); its flat roof `height` m over the ground at the street end, the slab
  // overhanging by `eave`. Along its front (from its street end, m): the glass bricks, the house door (under the
  // tower), the roller door; `door`: the house door's width and height
  garage: { s0: -3.0, s1: 10.0, depth: 4.0, height: 3.2, eave: 0.7, bricks: [0.6, 3.4], house: 7.8, roller: [9.2, 12.2], door: { w: 1.32, h: 2.1 } },
  // The annex west of the lower part, its floor six metres under the street: a flat roof over two floors' height,
  // concrete, closed but for a row of small windows under its roof; two garage doors on its lane (`garage.a → b`)
  annex: {
    top: 1.21, floor: -5.89,
    // (the survey's outline, cut where it reaches into the lower part: its east walls stand on the lower part's)
    ring: [[-713.56, 379.0], [-726.9, 371.1], [-735.2, 385.6], [-726.4, 390.7], [-722.1, 383.3], [-711.9, 389.2], [-709.63, 385.29], [-715.3, 382.0]],
    garage: { a: [-722.1, 383.3], b: [-711.9, 389.2], at: [3.2, 7.0], w: 2.6, h: 2.25 },
    windows: { y0: -1.6, y1: -0.6, half: 0.55, bay: 3.4 }
  }
};

/** A part by its id */
export const part = (id) => BHF_WEST.parts.find((p) => p.id === id);

/** The stair tower's frame (the tall part's north-east face) and its outline (outward) */
export function towerFrame() {
  return wallFrame(BHF_WEST.tower.a, BHF_WEST.tower.b);
}
export function towerRing() {
  const T = BHF_WEST.tower, F = towerFrame();
  return [onWall(F, T.s0, -T.back), onWall(F, T.s0, T.out), onWall(F, T.s1, T.out), onWall(F, T.s1, -T.back)].map(([x, z]) => [x, z]);
}

/** The garage wing's outline (outward) and its front's frame (a its street end) */
export function garageRing() {
  const G = BHF_WEST.garage, F = towerFrame();
  return [onWall(F, G.s0, 0), onWall(F, G.s0, G.depth), onWall(F, G.s1, G.depth), onWall(F, G.s1, 0)];
}
export function garageFront() {
  const G = BHF_WEST.garage, F = towerFrame();
  return wallFrame(onWall(F, G.s0, G.depth), onWall(F, G.s1, G.depth));
}

/** The house door's middle on the ground before the garage wing's front (world x, z, 0.6 m out) */
export function doorSpot() {
  const [x, z] = onWall(garageFront(), BHF_WEST.garage.house, 0.6);
  return { x, z };
}

/**
 * The outline the player's walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS): the two parts' union,
 * with the garage wing before the north-east face (`garage` false: the block alone). Outward (wallFrame's order)
 */
export function footprint({ garage = true } = {}) {
  const T = BHF_WEST.tower, g = garageRing();
  const corner = garage ? [T.a, ...g] : [T.a];
  return [...corner, T.b, [-713.3, 358.1], [-715.1, 361.3], [-717.6, 365.7], [-709.8, 372.5], [-715.3, 382.0], [-702.7, 389.3], [-693.7, 373.5],
    [-697.9, 371.1], [-698.6, 372.3], [-702.3, 370.2]].map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
}

/** Whether a wall a → b of a part stands over another part's outline (sampled a step inside it, along its length) */
export function wallOver(other, a, b) {
  const F = wallFrame(a, b);
  return [0.2, 0.5, 0.8].every((f) => pointInRing(other.ring, ...onWall(F, F.len * f, -0.1)));
}

/** The highest part over a point, or null */
export function partAt(x, z) {
  let best = null;
  for (const p of BHF_WEST.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
