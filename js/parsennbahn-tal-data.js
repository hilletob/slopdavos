// The Parsennbahn's valley station in Davos Dorf (Promenade 157, 7260 Davos Dorf; OSM w219434717, the station node
// n286674751 at its north-west corner; js/parsennbahn-tal.js): its volumes, the floors' grid, the shop front and the
// entrance, the bands, the lettering and the flags. Pure data and frame maths, shared by the browser module, the tests
// and js/landmark-buildings-data.js (PARSENN, the outlines as the older tests read them).
//
// Sources: swissBUILDINGS3D (tile 11/1752/1022, batch 11, its floor at y −3.07): the roofs' outlines and heights below,
// each a prism down to the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The station
// stands on the slope at the foot of the Parsenn: the Promenade before its east-south-east front at y −3.1 to −2.1, the
// ground climbing to +5 along its north side and to +18 behind its west end. Its parts: the main block along the
// Promenade (flat roof 11.99), the low wing round its north-east end and along its back (6.34; at the north-east end the
// entrance pavilion), the funicular's hall behind them (its roof falling towards the Promenade, a height per corner),
// the west block up the slope (14.57) and its sloping west end. The track runs in under the hall from the west, all in
// the cut below the ground (js/funicular-track.js; the station's platform is the mission's, js/missions-parsenn.js).
//
// The look after the user's photographs, December 2026 (winter, snow): one straight across the Promenade at the long
// front (from x 676/z −1432, looking west-north-west), one from the Promenade north-east of the station (by the Seehof's
// pavilion, looking south-west down the street) at the north-east end, the pavilion and the ramp. White over the ground
// floor, the floors above in grey concrete, the windows in orange-red frames joined into ribbons, most blinds down; the
// dark timber fascia along the roof's edge with a red post at every bay; the painted band of pale blue, white and yellow
// stripes over the first floor (flat on the wall at the south end, on the cantilevered band over the shops further on,
// dipping before the north end); the stair bay left of the middle, a little proud of the front, its gable over the roof
// with a painted picture (a train before the mountains) and a 3 × 3 window grid in red under it, slits below; on the
// ground floor the ski school ("SCHWEIZER SCHNEESPORTSCHULE DAVOS") in a grey timber frame, a red door under the bay,
// the sports shop ("INTERSPORT ANDRIST & BÜNDA"), and the deep entrance under the overhang at the north end, continued by
// the pavilion's front with "parsenn" and its star over it; a large advertising banner on the pavilion's north-east face;
// four blue PARSENN flags on poles on the roof behind the front, a bare pole by the south end, two more behind the
// north-east end. The camera's compass of the second photograph (160°) disagrees with what it shows (the station to the
// south-west): taken by the picture. The west block, the hall's back and the wing's north side stay guessed.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const PARSENNBAHN_TAL = {
  osm: 'w219434717',
  // the shop layer's signs its own lettering stands in for (js/shops.js): the Intersport on the Promenade front
  shops: ['n6184879772'],
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles
  exclude: { x: 647.1, z: -1444.9, r: 3 },
  floor: -3.07, // the survey's floor (the lowest ground under the building)
  // The floors of the main block: the shop's floor on the Promenade, then three floors of `storey`, the top floor's top
  // at `line` (its windows' grid counts down from it); the dark band from `line` to over the roof
  storey: 3.0,
  line: 11.2,
  shopTop: 2.2, // the shop's ceiling (the first floor's foot)
  band: { y0: 11.2, y1: 12.35, out: 0.18 },
  // The volumes. `ring`: [x, z] or, for a sloping roof, [x, z, roof height]; `top` a flat roof's height. `skin`:
  // 'windowed' (the floors' windows), 'closed' (plain white walls: the hall's, the wing's)
  parts: [
    { id: 'main', kind: 'main', top: 11.99, skin: 'windowed',
      ring: [[644.3, -1427.0], [654.5, -1419.5], [675.9, -1448.9], [666.1, -1456.1], [654.9, -1440.6], [649.8, -1444.3], [645.7, -1438.7], [650.4, -1435.3]] },
    { id: 'wing', kind: 'wing', top: 6.34, skin: 'closed',
      ring: [[644.6, -1448.5], [654.9, -1440.7], [666.1, -1456.1], [674.2, -1450.2], [677.4, -1454.4], [669.7, -1459.5], [661.3, -1460.9], [655.2, -1464.9],
        [653.5, -1465.3], [650.2, -1465.4], [647.9, -1463.7], [653.5, -1459.6]] },
    // (the survey's outline doubles back on itself between 649.8/−1444.3 and 654.9/−1440.7: the spike is left out)
    { id: 'hall', kind: 'hall', skin: 'closed',
      ring: [[626.2, -1441.3, 12.4], [644.6, -1427.4, 7.2], [650.4, -1435.4, 7.2], [645.7, -1438.8, 8.5], [649.8, -1444.3, 8.5], [644.6, -1448.5, 10.1],
        [653.5, -1459.6, 10.0], [647.9, -1463.7, 11.5], [629.1, -1440.1, 11.7]] },
    { id: 'west', kind: 'west', top: 14.57, skin: 'windowed', line: 14.3,
      ring: [[621.4, -1446.3], [629.1, -1440.1], [647.9, -1463.7], [648.3, -1464.2], [640.6, -1470.3], [635.3, -1463.6], [628.1, -1454.6]] },
    { id: 'west-end', kind: 'west', skin: 'closed',
      ring: [[616.1, -1457.5, 15.6], [624.3, -1449.9, 12.8], [627.4, -1453.8, 12.9], [619.4, -1461.1, 15.6]] }
  ],
  // The walls named below, a on the left for someone standing before them (wallFrame: the outside on (−u.z, u.x))
  // The Promenade front (facing east-south-east): its ground floor from the south end (m along it): the ski school's
  // shop in its timber frame, the red door under the stair bay, the sports shop, the deep entrance under the overhang
  // (open to `deep` m behind the front, up to `top`, the pavilion's front continuing it beyond the north-east end)
  shop: { a: [654.5, -1419.5], b: [675.9, -1448.9], glass: [-1.9, 1.85],
    school: { s: [0.7, 9.4], glass: 0.5, sign: [0.75, 1.95] },
    door: { s: [10.6, 12.2], top: 0.0 },
    sport: { s: [14.0, 26.4], glass: 0.0, sign: [0.15, 0.75] },
    hole: { s: [27.0, 36.4], top: 1.6, deep: 2.0 } },
  // The cantilevered band over the shops (from `from` m along the front to its north end): its face from `y` to `top`,
  // `out` m before the front; the painted stripes along it and, flat on the wall, along the front's south end
  balcony: { y: 4.5, top: 5.9, out: 1.5, from: 13.6 },
  // The blue stripe at the top floor's foot, round the Promenade front and the north-east end
  stripe: 8.2,
  // The stair bay left of the front's middle: `s` m along it, `out` proud of it, its gable's peak over the roof's band;
  // the red window grid of the top floor, the picture in the gable, the slits of the floors under it
  bay: { s: [9.8, 13.6], out: 0.35, peak: 13.5, grid: [8.95, 10.6], picture: [11.15, 13.05], slits: [[2.8, 4.4], [5.9, 7.5]] },
  // The pavilion's front on the Promenade (facing east-south-east): the entrance open under "parsenn" and its star
  entrance: { a: [674.2, -1450.2], b: [677.4, -1454.4], doors: [0.3, 4.9], doorTop: 1.6, sign: { s: [0.35, 4.95], y: [2.4, 3.9] } },
  // The main block's north-east end (facing north-east, over the pavilion)
  end: { a: [675.9, -1448.9], b: [666.1, -1456.1] },
  // The pavilion's north-east face: the advertising banner, nearly the whole face
  panel: { a: [677.4, -1454.4], b: [669.7, -1459.5], s: [0.35, 7.0], y: [-1.1, 5.4] },
  // The flags: poles on the main block's roof `in` m behind the front (s m along it; `bare` without a flag) and behind
  // the north-east end (s m along it); `pole` m over the roof's band, the flag `w` wide and `h` long
  flags: { front: [8.0, 19.1, 26.8, 34.8], bare: [3.4], end: [4.4, 8.4], in: 1.2, pole: 6.4, w: 1.15, h: 3.6 }
};

/** A part's roof height at the ring's point i (a flat roof's `top`, or the point's own) */
export const cornerTop = (part, i) => (part.top ?? part.ring[i][2]);
/** The highest roof of a part (a flat roof's `top`) */
export const partTop = (part) => part.top ?? Math.max(...part.ring.map((q) => q[2]));
/** The plan of a part's ring ([[x, z], …]) */
export const plan = (part) => part.ring.map((q) => [q[0], q[1]]);

/** Is a → b (or b → a) the wall w ({ a, b })? */
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
export const isWall = (w, a, b) => (near(w.a, a) && near(w.b, b)) || (near(w.a, b) && near(w.b, a));

/** The stretches of the wall a → b kept free of windows ([from, to] m along it): none since the photographs of 2026 */
export const clearStretches = () => [];

/** A wall cut into its stretches: [{ from, to, windows }] */
export function wallStretches(a, b, windows = true) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!windows) return [{ from: 0, to: len, windows: false }];
  const out = [];
  let at = 0;
  for (const [c0, c1] of clearStretches(a, b)) {
    if (c0 - at > 0.01) out.push({ from: at, to: c0, windows: true });
    if (c1 - c0 > 0.01) out.push({ from: c0, to: c1, windows: false });
    at = c1;
  }
  if (len - at > 0.01) out.push({ from: at, to: len, windows: true });
  return out;
}

/** The parts a point lies in */
export const partsAt = (x, z) => PARSENNBAHN_TAL.parts.filter((p) => pointInRing(plan(p), x, z));

/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): every part stands on the ground; the
 * main block's with the deep entrance cut out of its north end (the front's corner there is open under the overhang)
 */
export function groundOutlines() {
  const { shop } = PARSENNBAHN_TAL, H = shop.hole, F = wallFrame(shop.a, shop.b);
  return PARSENNBAHN_TAL.parts.map((p) => {
    const r = plan(p);
    if (p.id !== 'main') return r;
    const i = r.findIndex((q) => near(q, shop.a)), j = r.findIndex((q) => near(q, shop.b));
    const cut = [onWall(F, H.s[0]), onWall(F, H.s[0], -H.deep), onWall(F, F.len, -H.deep)];
    return j === i + 1 ? [...r.slice(0, i + 1), ...cut, ...r.slice(j + 1)] : r;
  });
}

// The parts as js/landmark-buildings-data.js had them (flat rings, heights over the survey's floor, a sloping roof's per
// corner) and the street fronts' outward normals, for the tests that read the landmarks' outlines
export const PARSENN = {
  parts: PARSENNBAHN_TAL.parts.map((p) => ({
    kind: p.kind, h: partTop(p) - PARSENNBAHN_TAL.floor, ring: p.ring.flatMap((q) => [q[0], q[1]]),
    ...(p.top === undefined ? { roof: p.ring.map((q) => q[2] - PARSENNBAHN_TAL.floor) } : {})
  })),
  fronts: [[0.81, 0.59], [0.58, -0.81]],
  exclude: [PARSENNBAHN_TAL.exclude]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
