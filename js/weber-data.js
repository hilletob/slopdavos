// The house of the Bäckerei-Konditorei Weber (Promenade 148, 7260 Davos Dorf, opposite the Parsennbahn; js/weber.js):
// its volumes, the floors' grid, the windows of each front, the shop wing round its foot, the loggias at the back.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1752/1021 and 11/1752/1022, batch 12 of each, meeting at the tiles' edge): the
// roofs' outlines below, each a prism down to the ground, and the block's height; heights in the world frame
// (y = m a.s.l. − 1558, js/davos-frame.js). OpenStreetMap's footprint is w117012220, up to 1.1 m off these walls.
// The look after the user's photographs, December 2026 (winter, snow):
// - weber-corner.jpg, taken on the Promenade 20 m north of the block (GPS 643.1/−1399.4), looking south at its north
//   corner (643.0/−1380.6): the block's front towards the lane to the Parsennbahn (north-north-east, left) and its
//   Promenade front (west-north-west, right). A pale pink plastered house, three floors of windows in white surrounds
//   over the shop wing, white bands with grey bakery pictograms down its corners and as a frieze under a dark brown
//   eave, "Weber" in dark script between the first and second floors' windows on the lane's front; at its foot the
//   shop wing in a darker old rose with big dark-framed windows, a copper roof edge and a grey stone plinth: flush on
//   the Promenade, standing out before the lane's front from its west corner (the old restaurant annex). Further left
//   the block's stepped east end, and the white block next door (js/talstrasse-block.js).
// - weber-pavilion.jpg, taken across the Promenade west-south-west of the wing (GPS 610.3/−1354.9), looking east-north-
//   east: the shop wing along the Promenade (its long front, west-north-west, receding to the left; its south-south-west
//   end bright on the right), one storey of about 5 m: four big dark-bronze openings, "Weber" in big dark letters over
//   the middle one, black lamps, a round sign with a baker at its north end, a 24/7 screen on the pier at its south
//   end; behind it the block's south-south-west front: a timber strip at its west end, then loggias framed in white with
//   dark timber parapets and arched doors, light louvres on the first floor. Right of it the grey five-storey block next
//   door (js/talstrasse-block.js). (Both photos' compass headings, 84° and 169°, do not fit what they show: the walls
//   were matched from the GPS positions and the outlines.)
// The photos contradict the survey in two places: the wing along the Promenade stands one storey of about 5 m (the
// survey, older than the rebuilt shop, has it at 4.47, two floors), and no part behind it rises over its roof (the
// survey's `back` and `link` at 3.85 and 3.16): all three are put at the shop's roof. The block keeps its surveyed
// height, its floors after the photo (a ground floor of 4.9 m and three of 3.75 under a frieze). The block's east
// walls and the low garage block behind (its wall against the AVIA garage's L next door, js/talstrasse-block-data.js,
// closed) are not on the photos: guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the shop wing's roof (its copper edge's foot) and the block's first floor's foot under it
const ROOF = 1.75;

export const WEBER = {
  // swissBUILDINGS3D's batches (their centres): left out of the streamed tiles
  exclude: [{ x: 642.1, z: -1352.9, r: 3 }, { x: 641.9, z: -1363.3, r: 3 }],
  osm: 'w117012220',
  // the businesses in the house (js/shops-data.js), whose generic signs give way to the house's own lettering
  shops: ['n13316557620', 'n13316557621'],
  storey: 3.75,
  base: -6.5, // how far down the walls reach (under the lane at the garage)
  win: { lo: 0.85, hi: 2.95, half: 0.55 }, // a window in its storey (m up from the floor's foot), its half width
  bay: 2.6,
  roof: ROOF, // the shop wing's roof: old rose under it, the house's pink over it
  // The volumes, each a flat roof at `top` over its outline (world x, z). `line`: the top floor's top (the windows'
  // grid counts down from it); `skin`: the plaster's colour
  parts: [
    // the block: the shop's floor on the Promenade (ground at −3.4) up to 1.5, three floors of 3.75, the frieze over them
    { id: 'block', top: 13.45, line: 12.75, skin: 'pink',
      ring: [[635.4, -1369.1], [636.4, -1368.5], [642.0, -1364.7], [652.6, -1357.7], [656.8, -1363.9], [657.3, -1363.6], [659.8, -1367.4], [656.2, -1369.8],
        [656.6, -1370.5], [653.1, -1372.8], [653.6, -1373.5], [643.0, -1380.6]] },
    // the shop wing along the Promenade, one storey (its north end, which the survey runs a metre into the block, cut
    // at the block's corner)
    { id: 'wing', top: ROOF, line: ROOF, skin: 'rose',
      ring: [[635.4, -1369.1], [624.3, -1350.2], [631.8, -1345.6], [632.4, -1346.5], [638.5, -1356.9], [643.4, -1365.0], [642.6, -1365.6], [642.0, -1364.7],
        [636.4, -1368.5]] },
    // the low block behind the wing (its two roofs of 3.07 and 3.16 as one), its east-south-east wall against the AVIA
    // garage's L from 644.1/−1345.0 on
    { id: 'garage', top: 3.1, line: 2.5, skin: 'white',
      ring: [[641.0, -1340.2], [644.1, -1345.0], [655.3, -1362.5], [654.8, -1362.8], [652.4, -1359.1], [643.1, -1355.3]] },
    // the low parts between the wing and the garage, at the shop's roof
    { id: 'link', top: ROOF, line: ROOF, skin: 'rose', ring: [[643.4, -1365.0], [642.6, -1365.6], [638.2, -1358.3], [643.1, -1355.3]] },
    { id: 'back', top: ROOF, line: ROOF, skin: 'rose', ring: [[629.9, -1346.9], [635.8, -1343.3], [643.1, -1355.3], [637.1, -1358.9]] }
  ],
  // The shop fronts (a on the left for someone standing before the wall): openings [s0, s1] m along it from the plinth
  // (`foot` m over the highest ground along it, 0.45 if not given) up to `y1`, dark-bronze framed glazing; `doors`
  // [s, half] glazed doors in them. The bakery's on the block's Promenade front, its door where the mission walks to
  // (js/missions-data-local.js WEBER); the wing's long front with the lettering, the lamps and the 24/7 screen; the
  // wing's south end with one window
  fronts: [
    { id: 'bakery', a: [643.0, -1380.6], b: [635.4, -1369.1], y1: 0.3, openings: [[1.0, 4.55], [4.87, 6.37], [7.0, 9.0], [10.4, 13.0]], door: 5.62, doorHalf: 0.75,
      lamps: [[0.6, -1.2], [6.7, -1.2], [9.7, -1.2]], sign: 13.25 },
    { id: 'wing', a: [635.4, -1369.1], b: [624.3, -1350.2], y1: -0.05, openings: [[0.7, 2.7], [3.5, 6.0], [7.0, 12.4], [13.6, 18.6]], doors: [[1.7, 0.85], [11.1, 1.1], [17.2, 1.2]],
      lamps: [[1.7, 0.45], [4.75, 0.45], [6.5, 0.45], [6.5, -1.2], [13.0, -1.2], [21.2, -1.2]], letters: [8.1, 11.3, 0.15, 1.05], screen: [19.4, 20.25, -1.75, -0.35] },
    { id: 'wingEnd', a: [624.3, -1350.2], b: [631.8, -1345.6], y1: -0.2, foot: 1.6, openings: [[1.5, 3.2]] }
  ],
  // Walls without windows (a, b either way round): the low block's against the AVIA garage's L (js/talstrasse-block-data.js)
  closed: [[[644.1, -1345.0], [655.3, -1362.5]]],
  // The windows on the block's two fronts in the photo (a, b as the outward ring runs them; [s, k]: a window's middle
  // m along the wall, k > 1 a narrower one, its width over k); the other walls get one in every bay
  columns: [
    // the lane's front (north-north-east, from its east end): three wide windows and a narrow one, on every floor
    { a: [653.6, -1373.5], b: [643.0, -1380.6], at: [[3.15, 1], [5.35, 2], [6.6, 1], [9.8, 1]] },
    // the Promenade's front (west-north-west, from the corner): two
    { a: [643.0, -1380.6], b: [635.4, -1369.1], at: [[3.6, 1], [10.5, 1]] }
  ],
  // "Weber" in script on the lane's front, between the first and second floors' windows (s0, s1 m along it, y0, y1)
  lettering: { a: [653.6, -1373.5], b: [643.0, -1380.6], s0: 6.75, s1: 9.45, y0: 4.66, y1: 5.56 },
  // The white bands with the pictograms: the frieze under the eave on the pink walls (y), down the outer corners
  // (`band` m wide on each wall, from the shop's roof to the frieze); the eave's depth
  frieze: { y0: 12.25, y1: 13.05 },
  band: 0.62,
  eave: { y0: 13.05, y1: 13.55, out: 0.7 },
  // The loggias at the back: along the block's south-south-west front (a, b), a timber strip at its west end
  // (0 to `strip`), white posts from `from` to `to` up to the eave, slabs and dark timber parapets at the second and third
  // floors' feet, light louvres before the first floor's west half
  loggias: { a: [636.4, -1368.5], b: [652.6, -1357.7], strip: 1.2, from: 1.4, to: 19.3, out: 0.4, floors: [5.25, 9.0], rail: 1.0, louvres: [1.4, 7.6] },
  // The shop wing's part before the block's front towards the lane (the old restaurant annex): from `s0` m along it to
  // its west corner, `depth` m out, up to the shop's roof; its windows ([s0, s1] m along the block's front)
  annex: { s0: 5.0, depth: 3.0, windows: [[6.0, 7.4], [8.4, 9.9], [10.6, 12.1]] },
  // The mission's spots (js/missions-data-local.js WEBER): the door to the Promenade, the bike in the street
  door: { x: 639.6, z: -1376.1, r: 2.2 },
  bike: { x: 628.6, z: -1369.0 }
};

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** Is a → b (either way round) the wall `w` ({ a, b })? Returns 1 (as given), −1 (reversed) or 0 */
export function sameWall(w, a, b) {
  if (near(w.a, a) && near(w.b, b)) return 1;
  if (near(w.a, b) && near(w.b, a)) return -1;
  return 0;
}

/** Is a → b (either way round) one of the closed walls? */
export const isClosed = (a, b) => WEBER.closed.some(([p, q]) => sameWall({ a: p, b: q }, a, b) !== 0);

/** The windows' columns on the wall a → b as given ([s, k], s from a), or null (a window in every bay) */
export function columnsOn(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const c of WEBER.columns) {
    const way = sameWall(c, a, b);
    if (way === 1) return c.at;
    if (way === -1) return c.at.map(([s, k]) => [len - s, k]).reverse();
  }
  return null;
}

/** The half width of a column's stretch: the window's surround and its sill with a margin */
export const columnHalf = (k) => (WEBER.win.half + 0.2) / k;

/**
 * A wall cut into its stretches: [{ from, to, windows, k }] (k: the window's narrowing; a stretch of a listed wall
 * holds one window at its middle, `one`; a closed wall all of it without)
 */
export function wallStretches(a, b, windows = true) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!windows || isClosed(a, b)) return [{ from: 0, to: len, windows: false, k: 1 }];
  const cols = columnsOn(a, b);
  if (!cols) return [{ from: 0, to: len, windows: true, k: 1 }];
  const out = [];
  let at = 0;
  for (const [s, k] of cols) {
    const h = columnHalf(k);
    if (s - h - at > 0.01) out.push({ from: at, to: s - h, windows: false, k: 1 });
    out.push({ from: s - h, to: s + h, windows: true, k, one: true });
    at = s + h;
  }
  if (len - at > 0.01) out.push({ from: at, to: len, windows: false, k: 1 });
  return out;
}

/** The shop front on the wall a → b (as given, a on the left), or null */
export const frontOn = (a, b) => WEBER.fronts.find((f) => sameWall(f, a, b) === 1) || null;

/** The block's walls facing the back (south-south-west): white, with the loggias */
export const facesBack = (F) => F.n[0] * -0.56 + F.n[1] * 0.83 > 0.9;

/** The annex's outline (world x, z): before the block's front towards the lane from s0 to its west corner, `depth` out */
export function annexRing() {
  const F = wallFrame(WEBER.lettering.a, WEBER.lettering.b), A = WEBER.annex;
  return [onWall(F, F.len, 0), onWall(F, A.s0, 0), onWall(F, A.s0, A.depth), onWall(F, F.len, A.depth)];
}

/** The part of the house a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of WEBER.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): the volumes' at the ground (the
 *  annex brings its own colliders, js/weber.js) */
export const groundOutlines = () => WEBER.parts.map((p) => p.ring);

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
