// The neighbours of the Langlaufzentrum Dario Cologna on the Hertistrasse (js/herti.js): the Kindergarten Herti against
// the centre's south end; north-east of the centre the two yellow Heimatstil houses either side of the Hertistrasse;
// east of the centre the two blocks of flats with the balconies. Pure data and frame maths, shared by the browser module
// and the tests.
//
// Sources: swissBUILDINGS3D. The kindergarten (OSM w1033525998): tile 11/1750/1012 batch 5, a flat roof at −9.9 over a
// floor on −17.8 (its walls the roof's outline 0.6 m in; the roof's north edge meets the centre's south wall). The house
// west of the Hertistrasse (w965238319, apartments): batch 1, one flat top at −2.61 over −17.73 (the tiles' flat stand-in
// for its hipped roof). The house east of the road (w124874486): tile 11/1751/1012 batch 4, the walls with their tops
// and the real roof: the ridge along the house at 4.09, both slopes about 45° down to the eaves at −3.1 and −2.5 a metre
// out, the gables south and north, the bay on the south front 2 m forward under the ridge's end, the cross gable on the
// west with its hipped top at 2.1 (its triangles below, `tris`). The blocks east of the centre (w124874518 and
// w1528678998): batch 0 holds both, the west block's flat roof at 3.16 and the east block's at 5.80, each roof 1.2 m out
// over the walls on every side (the balconies' slabs and the roof over the top ones); batch 1 is the garage south of them
// (its deck at −11.03 against both blocks' south walls; no OSM building, kept as streamed). Heights in the world frame
// (y = m a.s.l. − 1558).
//
// The look after photographs (the cameras' positions and headings checked against the footprints; z grows southward):
// Mapillary 2015 from the Hertistrasse south of the house east of the road (292972969037084, 212259660365365,
// 559721901699252: yellow render, green shutters, white frames, the stone plinth, the deep eaves with white soffits and
// a dark fascia, the swung gable over the west cross gable with its small balcony and the balcony stack under it in dark
// green railings, the deep balconies in the recess west of the south bay, the south gable with its attic windows) and
// from the north on the Hertistrasse (2924326181129188, 2013: the same house's north gable and west side; the house west
// of the road is behind the firs on the right there). The house west of the road from the air (a web photo over the trail
// field from the west, buildings/herti/photos/web2.jpg): three floors under a cornice, a row of small attic windows in
// the knee wall over it, the hipped roof, the swung gable in the middle of the west front, balconies in its outer bays on
// the first and second floors, green shutters. The blocks: Mapillary 2015 from the Hertistrasse south of them
// (280194920496282, 3973060902716412: the west block's south front, a white ground floor, five floors of balconies with
// dark timber railings and rolled awnings, the slab of the roof over the top ones; the east block's south corner) and the
// same web photo and the centre's photo from the trail field (buildings/langlaufzentrum/photos/web8.jpg: the west block's
// pale pink west front with punched windows in light frames and roller blinds, the balconies round its south-west
// corner). The kindergarten: the web photo from the air (the same larch boards as the centre, its roof carried on posts
// over a deck along the west front with the glazing set back under it, a row of windows high under the roof). The
// kindergarten's other web photos show other kindergartens (a Herti in Zug among them) and were not used. Sides no photo
// shows are guessed: the kindergarten's south and east walls, the west house's east, north and south sides, the east
// house's east side and its north gable, the blocks' north and east sides.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';
import { LANGLAUFZENTRUM, footprint as centreFootprint, TOP as CENTRE_TOP } from './langlaufzentrum-data.js';

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing, centreFootprint };

// The walls' materials' reference grid (each house's own bay and storey are scaled to it, js/herti.js)
export const BAY = 2.8, STOREY = 3.0;

// The colours of the walls (linear; the walls' materials multiply them)
export const TINT = {
  yellow: [0.5, 0.345, 0.085], // the house east of the road: a strong yellow
  paleYellow: [0.49, 0.37, 0.12], // the house west of it, a shade paler
  blush: [0.57, 0.52, 0.49], // the west block's pale pink
  white: [0.6, 0.595, 0.57]
};

/** The bell of a swung gable: its outline from the right foot over the top to the left (x of the half width, h of the rise) */
export const SWUNG = [[1, 0], [0.93, 0.12], [0.86, 0.35], [0.78, 0.6], [0.62, 0.82], [0.42, 0.94], [0.2, 0.99], [0, 1],
  [-0.2, 0.99], [-0.42, 0.94], [-0.62, 0.82], [-0.78, 0.6], [-0.86, 0.35], [-0.93, 0.12], [-1, 0]];

export const HERTI = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles. (The garage's batch, 428.5 −315.9, stays.)
  exclude: [
    { x: 377.6, z: -312.4, r: 3 }, // the kindergarten (11/1750/1012 batch 5)
    { x: 377.3, z: -372.6, r: 3 }, // the house west of the Hertistrasse (batch 1)
    { x: 410.9, z: -379.3, r: 3 }, // the house east of it (11/1751/1012 batch 4)
    { x: 428.2, z: -334, r: 3 } // both blocks east of the centre (11/1751/1012 batch 0)
  ],
  // The garage's deck south of the blocks (kept as streamed): the blocks' south walls stand on it
  garage: {
    top: -11.03,
    ring: [[437.2, -302.9], [438.4, -302.5], [444.6, -320.2], [443.8, -320.5], [443.3, -319.2], [425.4, -325.5], [425.7, -326.5], [424.8, -326.8],
      [421.7, -327.9], [421.8, -328.2], [418.6, -329.3], [412.4, -311.6], [422.4, -308.1]]
  },
  // The Kindergarten Herti: one larch-clad block of two storeys against the centre's south wall; the roof's slab over the
  // surveyed outline, carried on posts along the west where the glazed front stands back in the line of the centre's
  // west wall, over a deck that runs on from the centre's
  kindergarten: {
    id: 'kindergarten', osm: 'w1033525998', name: 'Kindergarten Herti',
    floor: -17.75, top: -9.9, soffit: -10.35, storey: 3.6,
    // the walls at the ground: the glazed front's ends (north on the centre's south wall, 5 cm off it; south), the
    // south-east and the north-east corner (the east wall runs on in the line of the centre's)
    corners: { nw: [367.72, -320.15], sw: [374.91, -300.84], se: [388.98, -306.06], ne: [381.78, -325.44] },
    // the roof's slab (the survey's roof outline, its north edge on the same line)
    roof: [[365.45, -319.3], [372.8, -299.5], [389.6, -305.8], [382.25, -325.61]],
    // the posts' line under the roof's west edge (the survey's west wall), from its north end; the posts along it
    posts: { a: [365.88, -319.46], b: [373.05, -300.15], at: [0.3, 3.5, 6.7, 9.9, 13.1, 16.3, 19.4], half: 0.11 },
    // the deck under the roof before the glazed front, from the centre's deck on
    deck: { ring: [[365.88, -319.46], [367.72, -320.15], [374.91, -300.84], [373.05, -300.15]], lift: 0.15 }
  },
  houses: [
    // The house west of the Hertistrasse: three floors of 2.95 m over a raised ground floor, the cornice, a knee wall with
    // small attic windows, the hipped roof (its eave at the walls, its ridge at the survey's top), the swung gable in the
    // middle of the west front, balconies in its outer bays
    {
      id: 'hertistrasse-west', osm: 'w965238319', name: 'the house west of the Hertistrasse', skin: 'yellow', tint: 'paleYellow',
      ring: [[368.15, -380.4], [373.53, -361.16], [386.42, -364.77], [381.04, -384.01]],
      floor: -17.73, foot: -16.9, storey: 2.95, bay: 2.85, line: -8.05, plinth: 'stone',
      cornice: { y: -8.05, h: 0.28, out: 0.14 },
      roof: { kind: 'hip', front: [[368.15, -380.4], [373.53, -361.16]], eave: -6.5, ridge: -2.61, overhang: 0.8, thick: 0.2 },
      attic: { y0: -7.72, y1: -6.98, half: 0.34 },
      gables: [{ a: [368.15, -380.4], b: [373.53, -361.16], at: 0.5, base: -6.7, half: 3.5, rise: 3.95, behind: 0.58, maxBack: 6.6,
        windows: [{ s: -0.75, y0: 0.5, y1: 1.7, half: 0.36 }, { s: 0.75, y0: 0.5, y1: 1.7, half: 0.36 }, { s: 0, y0: 2.35, y1: 3.05, half: 0.3 }] }],
      balconies: [
        { a: [368.15, -380.4], b: [373.53, -361.16], from: 2.3, to: 6.6, out: 1.1, floors: [-13.95, -11.0], rail: 'green' },
        { a: [368.15, -380.4], b: [373.53, -361.16], from: 13.4, to: 17.7, out: 1.1, floors: [-13.95, -11.0], rail: 'green' }
      ],
      doors: [{ a: [386.42, -364.77], b: [381.04, -384.01], at: 0.5, half: 0.65, h: 2.45, canopy: true }],
      chimneys: [{ s: 7.6, o: -4.2 }]
    },
    // The house east of the road: four floors of 3.25 m over the stone plinth, the roof as surveyed, the cross gable on the
    // west with the swung gable over it, the bay on the south under the ridge's end
    {
      id: 'hertistrasse-east', osm: 'w124874486', name: 'the house east of the Hertistrasse', skin: 'yellow', tint: 'yellow',
      ring: [[406.96, -370.42], [412.06, -371.86], [412.44, -369.85], [416.3, -370.94], [415.73, -372.96], [418.94, -373.86], [414.72, -388.85], [402.72, -385.48]],
      floor: -16.81, foot: -15.6, storey: 3.25, bay: 2.6, line: -2.6, plinth: 'stone',
      roof: {
        kind: 'survey', thick: 0.2,
        tris: [
          [[406.82, -0.44, -376.93], [408.56, 2.1, -380.1], [404.76, -0.44, -376.35]],
          [[408.56, 2.1, -380.1], [407.67, 2.1, -383.27], [404.76, -0.44, -376.35]],
          [[404.76, -0.44, -376.35], [407.67, 2.1, -383.27], [402.47, -0.44, -384.49]],
          [[402.47, -0.44, -384.49], [407.67, 2.1, -383.27], [404.53, -0.44, -385.07]],
          [[404.53, -0.44, -385.07], [407.67, 2.1, -383.27], [408.64, 4.09, -387.15]],
          [[407.67, 2.1, -383.27], [408.56, 2.1, -380.1], [408.64, 4.09, -387.15]],
          [[408.56, 2.1, -380.1], [413.42, 4.09, -370.13], [408.64, 4.09, -387.15]],
          [[408.64, 4.09, -387.15], [413.42, 4.09, -370.13], [416.96, 0.52, -372.26]],
          [[416.96, 0.52, -372.26], [413.42, 4.09, -370.13], [417.53, 0.52, -370.25]],
          [[417.53, 0.52, -370.25], [413.42, 4.09, -370.13], [413.69, 4.09, -369.17]],
          [[413.69, 4.09, -369.17], [413.42, 4.09, -370.13], [411.65, 1.96, -368.6]],
          [[411.65, 1.96, -368.6], [413.42, 4.09, -370.13], [411.28, 2.14, -370.6]],
          [[413.42, 4.09, -370.13], [408.56, 2.1, -380.1], [411.28, 2.14, -370.6]],
          [[408.56, 2.1, -380.1], [406.82, -0.44, -376.93], [411.28, 2.14, -370.6]],
          [[411.28, 2.14, -370.6], [406.82, -0.44, -376.93], [406.26, -3.08, -369.19]],
          [[406.82, -0.44, -376.93], [404.76, -2.59, -376.35], [406.26, -3.08, -369.19]],
          [[406.26, -3.08, -369.19], [404.76, -2.59, -376.35], [401.49, -3.08, -386.18]],
          [[404.76, -2.59, -376.35], [402.47, -2.59, -384.49], [401.49, -3.08, -386.18]],
          [[402.47, -2.59, -384.49], [404.53, -0.44, -385.07], [401.49, -3.08, -386.18]],
          [[401.49, -3.08, -386.18], [404.53, -0.44, -385.07], [408.37, 4.09, -388.11]],
          [[404.53, -0.44, -385.07], [408.64, 4.09, -387.15], [408.37, 4.09, -388.11]],
          [[408.37, 4.09, -388.11], [408.64, 4.09, -387.15], [415.41, -2.46, -390.09]],
          [[408.64, 4.09, -387.15], [416.96, 0.52, -372.26], [415.41, -2.46, -390.09]],
          [[415.41, -2.46, -390.09], [416.96, 0.52, -372.26], [420.17, -2.46, -373.16]]
        ]
      },
      // the cross gable's front on the west (0.5 m before the wall, from the eave's edge up to its own eave) and its cheeks
      // back to the slope
      crossGable: { a: [402.47, -384.49], b: [404.76, -376.35], backA: [404.53, -385.07], backB: [406.82, -376.93], y0: -2.59, y1: -0.45 },
      gables: [{ a: [402.47, -384.49], b: [404.76, -376.35], at: 0.5, base: -0.45, half: 3.8, rise: 2.9, behind: 0.53, maxBack: 6.0,
        balcony: { half: 1.2, out: 0.8, y: 0.1 },
        windows: [{ s: 0, y0: 0.1, y1: 2.0, half: 0.5, door: true }, { s: 0, y0: 2.25, y1: 2.6, half: 0.24 }] }],
      // the attic windows in the gables (`a`, `b` the wall; s along it, y absolute)
      gableWindows: [
        { a: [412.44, -369.85], b: [416.3, -370.94], s: 1.0, y0: 0.7, y1: 1.85, half: 0.42 },
        { a: [412.44, -369.85], b: [416.3, -370.94], s: 0.95, y0: -2.25, y1: -0.85, half: 0.42 },
        { a: [412.44, -369.85], b: [416.3, -370.94], s: 2.55, y0: -2.25, y1: -0.85, half: 0.42 },
        { a: [406.96, -370.42], b: [412.06, -371.86], s: 4.1, y0: -1.9, y1: -0.6, half: 0.4 },
        { a: [415.73, -372.96], b: [418.94, -373.86], s: 1.0, y0: -2.2, y1: -1.0, half: 0.38 },
        { a: [414.72, -388.85], b: [402.72, -385.48], s: 4.7, y0: -2.25, y1: -0.85, half: 0.42 },
        { a: [414.72, -388.85], b: [402.72, -385.48], s: 7.9, y0: -2.25, y1: -0.85, half: 0.42 },
        { a: [414.72, -388.85], b: [402.72, -385.48], s: 6.3, y0: 0.6, y1: 1.75, half: 0.4 }
      ],
      balconies: [
        // the recess west of the south bay, as deep as the bay stands forward
        { a: [406.96, -370.42], b: [412.06, -371.86], from: 0, to: 5.3, out: 1.95, floors: [-12.35, -9.1], rail: 'green', open: ['to'] },
        // the stack under the cross gable
        { a: [402.72, -385.48], b: [406.96, -370.42], from: 3.6, to: 6.7, out: 1.1, floors: [-12.35, -9.1, -5.85], rail: 'green' }
      ],
      doors: [{ a: [414.72, -388.85], b: [402.72, -385.48], at: 0.24, half: 0.6, h: 2.4, canopy: true }]
    },
    // The west block of flats: a white ground floor and five floors of 3.1 m, the balconies along the south and round the
    // south-west corner, the roof's slab
    {
      id: 'block-west', osm: 'w124874518', name: 'the west block of flats', skin: 'white', tint: 'blush',
      ring: [[424.78, -326.82], [429.64, -340.74], [429.01, -340.96], [429.73, -343.0], [413.11, -348.8], [407.84, -333.7], [415.44, -331.05],
        [415.82, -332.16], [422.35, -329.88], [421.7, -327.95]],
      floor: -16.75, foot: -16.55, storey: 3.1, bay: 2.7, line: 2.05, top: 3.16, plinth: 'light',
      roof: { kind: 'flat', thick: 0.9,
        ring: [[430.0, -340.6], [431.0, -343.6], [412.5, -350.1], [406.6, -333.1], [416.1, -329.8], [416.4, -330.9], [421.1, -329.3], [420.4, -327.3],
          [424.8, -325.8], [425.1, -326.7], [424.8, -326.8], [429.6, -340.7]] },
      balconies: [
        { a: [407.84, -333.7], b: [415.44, -331.05], from: -1.2, to: 8.05, out: 1.2, rail: 'timber', awnings: true, open: ['from'] },
        { a: [415.82, -332.16], b: [422.35, -329.88], from: 0, to: 6.91, out: 1.2, rail: 'timber', awnings: true },
        { a: [421.7, -327.95], b: [424.78, -326.82], from: 0, to: 3.28, out: 1.2, rail: 'timber', awnings: true },
        // (round the corner: its slab ends at the corner, which the south one's covers; its rail runs on to meet that one's)
        { a: [413.11, -348.8], b: [407.84, -333.7], from: 12.5, to: 15.99, railTo: 17.19, out: 1.2, rail: 'timber', awnings: true, open: ['to'] }
      ],
      doors: [{ a: [413.11, -348.8], b: [407.84, -333.7], at: 0.2, half: 0.8, h: 2.5, canopy: true }]
    },
    // The east block: one floor more (of 3.05 m), its ground floors under the slope on the east and under the garage's deck on the
    // south; balconies along the south and the east
    {
      id: 'block-east', osm: 'w1528678998', name: 'the east block of flats', skin: 'white', tint: 'white',
      ring: [[424.78, -326.82], [425.72, -326.49], [425.36, -325.46], [443.34, -319.19], [443.81, -320.53], [448.56, -334.14], [429.64, -340.74]],
      floor: -16.75, foot: -16.55, storey: 3.05, bay: 2.7, line: 4.8, top: 5.8, plinth: 'light',
      roof: { kind: 'flat', thick: 0.9, ring: [[429.6, -340.7], [430.0, -341.7], [449.8, -334.8], [443.9, -317.9], [424.1, -324.8], [424.8, -326.8]] },
      balconies: [
        { a: [425.36, -325.46], b: [443.34, -319.19], from: 0, to: 19.04, out: 1.2, rail: 'timber', awnings: true },
        { a: [443.81, -320.53], b: [448.56, -334.14], from: 0, to: 14.41, out: 1.2, rail: 'timber', awnings: true }
      ]
    }
  ]
};

export const house = (id) => HERTI.houses.find((h) => h.id === id);
export const KG = HERTI.kindergarten;

// The kindergarten's walls, `a` on the left for someone standing before them (its north wall is the centre's)
export const KG_WALLS = {
  west: { a: KG.corners.nw, b: KG.corners.sw }, // the glazed front under the roof
  south: { a: KG.corners.sw, b: KG.corners.se },
  east: { a: KG.corners.se, b: KG.corners.ne }
};
export const kgFrame = (wall) => wallFrame(KG_WALLS[wall].a, KG_WALLS[wall].b);

// The kindergarten's openings: s0–s1 m along the wall, y0–y1 m over its floor (`deck`: from the deck's boards);
// `lights` the panes across, `kind` window, door or glazing (big panes to the deck)
const row = (len, n, bay, w, y0, y1, lights = 2) => Array.from({ length: n }, (_, k) => {
  const c = len / 2 + (k - (n - 1) / 2) * bay;
  return { kind: 'window', s0: c - w / 2, s1: c + w / 2, y0, y1, lights };
});
const UPPER = { y0: 4.6, y1: 6.3 }; // the upper storey's windows (over the floor)
export function kgOpenings(wall) {
  const len = kgFrame(wall).len;
  if (wall === 'west') return [
    ...row(len, 6, 3.2, 1.9, UPPER.y0, UPPER.y1, 3),
    { kind: 'door', s0: 2.6, s1: 4.2, y0: 0, y1: 2.6, lights: 1, deck: true },
    ...[5.0, 8.0, 11.0, 14.0, 17.0].map((s) => ({ kind: 'glazing', s0: s, s1: s + 2.5, y0: 0.45, y1: 3.2, lights: 2, deck: true }))
  ];
  // (the south and east walls guessed: windows on both floors, a side door on the east)
  if (wall === 'south') return [...row(len, 4, 3.3, 1.8, 1.0, 2.9), ...row(len, 4, 3.3, 1.8, UPPER.y0, UPPER.y1)];
  return [
    ...row(len, 5, 3.6, 1.8, UPPER.y0, UPPER.y1),
    ...[2.6, 6.2, 13.6, 17.2].map((s) => ({ kind: 'window', s0: s - 0.9, s1: s + 0.9, y0: 1.6, y1: 3.1, lights: 2 })),
    { kind: 'door', s0: 9.6, s1: 10.9, y0: 0, y1: 2.5, lights: 1, ground: true }
  ];
}

/** The kindergarten's outline the player's walls stand on: the walls at the ground (the deck under the roof stays out) */
export const kgFootprint = () => [KG.corners.nw, KG.corners.sw, KG.corners.se, KG.corners.ne].map((q) => [...q]);

/** The outline the player's walls stand on, per house (one union each: the house's walls at the ground) */
export const outlineOf = (h) => h.ring.map((q) => [...q]);

/** All the outlines registered, by OSM id */
export const outlines = () => [[KG.osm, kgFootprint()], ...HERTI.houses.map((h) => [h.osm, outlineOf(h)])];

/** The distance of a point from a ring's walls */
export function ringDistance(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return d;
}

/** The floors' feet of a house from its line down to its ground floor's foot (the lowest first) */
export function floorFeet(h) {
  const out = [];
  for (let f = h.line - h.storey; f >= h.foot - 1e-6; f -= h.storey) out.unshift(f);
  return out;
}

/** The roof's height over a point (x, z) of a surveyed roof's triangles (the highest of those over it), or NaN */
export function roofHeightAt(tris, x, z) {
  let best = NaN;
  for (const [p, q, r] of tris) {
    const d = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
    if (Math.abs(d) < 1e-9) continue;
    const l1 = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / d;
    const l2 = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / d;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
    const y = l1 * p[1] + l2 * q[1] + l3 * r[1];
    if (!(y <= best)) best = y;
  }
  return best;
}

/** The hipped roof of a house in the frame of its front wall (s along it, o out of it, the house at o < 0) */
export function hipRoof(h) {
  const R = h.roof, F = wallFrame(R.front[0], R.front[1]);
  let depth = 0;
  for (const [x, z] of h.ring) depth = Math.max(depth, -((x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1]));
  const L = F.len, half = depth / 2, tan = (R.ridge - R.eave) / half, ov = R.overhang;
  return { F, L, depth, tan, edge: R.eave - ov * tan, ridge: [half, L - half], ov };
}

/** The tops of a house's walls along the wall a → b: [[s, y], …] (the roof's underside over the wall line) */
export function wallTops(h, F) {
  const R = h.roof;
  if (R.kind === 'flat') return [[0, h.top - R.thick], [F.len, h.top - R.thick]];
  if (R.kind === 'hip') return [[0, R.eave - R.thick], [F.len, R.eave - R.thick]];
  // the survey's roof: its height along the wall, with a point wherever the wall crosses a triangle's edge
  const ts = new Set([0, 1]);
  const bx = F.a[0] + F.u[0] * F.len, bz = F.a[1] + F.u[1] * F.len;
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const p = t[i], q = t[(i + 1) % 3];
    const d1x = bx - F.a[0], d1z = bz - F.a[1], d2x = q[0] - p[0], d2z = q[2] - p[2];
    const den = d1x * d2z - d1z * d2x;
    if (Math.abs(den) < 1e-9) continue;
    const s = ((p[0] - F.a[0]) * d2z - (p[2] - F.a[1]) * d2x) / den, r = ((p[0] - F.a[0]) * d1z - (p[2] - F.a[1]) * d1x) / den;
    if (s > 1e-4 && s < 1 - 1e-4 && r >= -1e-4 && r <= 1 + 1e-4) ts.add(s);
  }
  return [...ts].sort((p, q) => p - q).map((t) => {
    const [x, z] = onWall(F, t * F.len);
    return [t * F.len, roofHeightAt(R.tris, x, z) - R.thick];
  });
}

/** How high something else covers a wall from the ground up (the other houses, the garage's deck, the centre): the lowest
 *  of the tops over three points `out` m before it, −Infinity where nothing stands */
export function coveredHeight(h, F, out = 0.6) {
  const others = [
    ...HERTI.houses.filter((o) => o.id !== h.id).map((o) => ({ ring: o.ring, top: o.top ?? o.roof.ridge ?? 0 })),
    { ring: HERTI.garage.ring, top: HERTI.garage.top },
    { ring: centreFootprint(), top: CENTRE_TOP },
    { ring: kgFootprint(), top: KG.top }
  ];
  let low = Infinity;
  for (const t of [0.15, 0.5, 0.85]) {
    const [x, z] = onWall(F, F.len * t, out);
    let top = -Infinity;
    for (const o of others) if (pointInRing(o.ring, x, z)) top = Math.max(top, o.top);
    low = Math.min(low, top);
  }
  return low;
}

const near = (p, q, e = 0.06) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
/** Is a → b (either way round) a wall of the ring? */
export const isWall = (ring, a, b) => ring.some((q, i) => { const r = ring[(i + 1) % ring.length]; return (near(q, a) && near(r, b)) || (near(q, b) && near(r, a)); });

/** The floors a balcony runs on: its own list, or every floor from the first clear of what stands under it (2.2 m) to the
 *  top one */
export function balconyFloors(h, bal, groundHi) {
  if (bal.floors) return bal.floors;
  return floorFeet(h).filter((f) => f > groundHi + 2.2 && f + 1.2 < h.line);
}

export { LANGLAUFZENTRUM };
