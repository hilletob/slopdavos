// The Panorama Hotel (Promenade 80, 7270 Davos Platz; js/panorama-hotel.js): its volumes, the floors' grid, the
// loggias with their painted balcony fronts, the café pavilion on the Promenade, the terrace and the garage under it, the
// signs and the entrance. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1746/1013, batch 5, one building of 34 m from its lowest floor to the slab's roof):
// the roofs' outlines and heights below are its flat roofs, each a prism down to the ground; heights in the world frame
// (y = m a.s.l. − 1558, js/davos-frame.js). The Promenade runs along the north-west fronts at y −4.6; the ground falls
// to −11 … −15 on the valley side (south-east). OpenStreetMap's footprint is w123382376. The plan is turned 48° off the
// grid: its long axes run north-east (x +0.666, z −0.746) and south-east (x +0.746, z +0.666).
//
// The look after photographs: Mapillary's street views of 2014 from the ramp south-west of the hotel (the slab's
// south-west front with its loggias, the pavilion before it with the terrace and the garage under it, the ochre
// south-east end) and from the street south of it (the garage's concrete wall with its red louvres and the railing on
// top), and web photos of the long front in summer (red balcony fronts, a share of them painted in abstract patches of
// yellow, red, blue and orange, in a staircase from the north-west end), of the pavilion on the Promenade ("PANORAMA
// CAFE RESTAURANT" on a yellow fascia over red walls, rubble stone and the café's windows), of the terrace under the
// striped awning and of the hotel's entrance (a red "PANORAMA hotel" sign over a timber canopy on a red Y-shaped post).
// No photo shows the slab's north-east faces nor the wings' north-east walls: they are guessed (ochre, a window per
// bay).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// The slab's corners, named for the walls between them (see the comment on `slab`)
const A = [-321.8, -412.4], Bk = [-329.8, -403.5], Cn = [-332.3, -405.8], G = [-340.7, -412.4], H = [-349.0, -403.1],
  I = [-331.8, -387.8], J = [-325.3, -395.0], K = [-323.3, -393.2], L = [-313.1, -404.6];
// The pavilion's corners on the Promenade and towards the valley
const P1 = [-368.4, -381.9], P2 = [-354.0, -369.0], P3 = [-344.0, -380.1], P4 = [-340.1, -376.6], P5 = [-330.5, -387.3];

export const PANORAMA_HOTEL = {
  // swissBUILDINGS3D's building (its centre): left out of the streamed tiles (the batch holds the slab, the pavilion,
  // the terrace, the low wing and the garage deck; nothing of the neighbours)
  exclude: { x: -329.4, z: -378.8, r: 3 },
  osm: 'w123382376',
  storey: 2.9,
  // The top floor's ceiling: the floors' grid counts down from it (seven floors to the Promenade's level, three more
  // under it on the valley side); a deep roof edge from it to the roof
  line: 15.8,
  base: -19, // how far down the walls reach (under the garage's foot)
  promenade: -4.6, // the Promenade's level: the lobby's and the café's floor
  // The hotel's slab: a west block 23 m along its south-west front with the loggias, an east block (the stair, rooms
  // towards the valley) set back by 14 m on the Promenade's side. Walls (a on the left seen from outside):
  // A → Bk the east block's north-west front, Bk → Cn → G the west block's north-east wall, G → H its north-west end on
  // the Promenade (the entrance), H → I the south-west front (loggias), I → J the ochre south-east end (the sign),
  // J → K a step, K → L the east block's south-east front (loggias), L → A its north-east end
  slab: { top: 17.31, ring: [A, Bk, Cn, G, H, I, J, K, L] },
  // The café pavilion before the slab's south-west front: one floor on the Promenade, a hipped roof from the fascia
  // (its eaves at `eave`) up to the surveyed top; the bulge towards the valley (P3 → P4 → P5) flat at the eaves
  pavilion: {
    top: 2.87, eave: -0.1, fascia: [-1.0, -0.1], overhang: 0.55,
    ring: [H, P1, P2, P3, P4, P5, I],
    // the hipped roof's rectangle: its north-west eave from the slab's corner to the Promenade's corner, its south-east
    // eave P2 → P3 continued to the slab
    hip: { nw: [H, P1], se: P2 },
    // The fronts, cut into stretches [from, to, kind] along the wall a → b: `red` wall with windows, `entrance`
    // (glazed doors in yellow frames), `stone` (rubble), `cafe` (the café's windows), `pier` (a red pier with a lit sign)
    street: { a: H, b: P1, parts: [[0, 6.6, 'red'], [6.6, 10.4, 'entrance'], [10.4, 15.4, 'stone'], [15.4, 21.6, 'cafe'], [21.6, 23.2, 'pier'], [23.2, 26.4, 'stone'], [26.4, 28.9, 'cafe']],
      // the lettering on the fascia (m along the front)
      name: [3.4, 13.8] },
    west: { a: P1, b: P2, parts: [[0, 4.8, 'stone'], [4.8, 19.3, 'cafe']] },
    south: { a: P2, b: P3, parts: [[0, 14.95, 'cafe']] }
  },
  // The terrace before the café's windows (south-west and south-east of the pavilion), on the café's floor over the
  // garage's gate, under a striped awning whose front edge is the surveyed roof (y −1.64)
  terrace: { deck: -4.6, awning: [-1.0, -1.64], rail: 1.05,
    ring: [P3, P2, [-359.3, -373.7], [-361.0, -371.8], [-352.8, -364.4], [-341.1, -377.4]],
    // the garage's gate in its south-east wall (m along it from its south-west end), its width and height
    gate: { a: [-352.8, -364.4], b: [-341.1, -377.4], at: 10.5, w: 5.6, h: 2.7 } },
  // The garage's deck south of the pavilion and the slab: concrete walls, its top a car park behind a railing. Its
  // south-east wall is moved 4 m in from the survey (which has it at (−314.9, −345.2) → (−302.6, −361.4)) so that the
  // pedestrian's first start on the forecourt (js/controllers.js PERSON_START, (−312, −352)) stays outside it
  deck: { top: -9.7, rail: 1.1,
    ring: [[-342.2, -367.0], [-317.9, -347.9], [-303.7, -366.5], [-304.2, -366.9], [-296.5, -377.3], [-305.9, -385.8], [-308.7, -382.3], [-322.2, -394.4], K, J, I, P5, [-333.2, -384.2], [-330.5, -381.9]],
    // the red louvres in its south-east wall (a → b along it, at m from a, w wide, y0–y1)
    louvres: { a: [-317.9, -347.9], b: [-303.7, -366.5], at: [6.5, 17.0], w: 2.6, y0: -13.5, y1: -11.5 } },
  // The low wing towards the valley, east of the deck: the terrace before the east block (wing-b, on the deck's level),
  // the wing with the hotel's pool and rooms (wing-a, wing-c); concrete up to the deck, ochre with windows over it
  wings: [
    { id: 'wing-b', top: -9.43, terrace: true, ring: [[-320.5, -396.3], [-313.4, -404.2], [-306.1, -397.5], [-313.1, -389.7]] },
    { id: 'wing-a', top: -6.63,
      ring: [[-322.2, -394.4], [-320.5, -396.3], [-313.1, -389.7], [-306.1, -397.5], [-301.7, -393.8], [-305.3, -389.9], [-303.5, -388.4], [-305.9, -385.8], [-308.7, -382.3]] },
    { id: 'wing-c', top: -5.44, ring: [[-305.9, -385.8], [-303.5, -388.4], [-305.3, -389.9], [-301.7, -393.8], [-290.6, -383.9], [-296.5, -377.3]] }
  ],
  // The loggias: along the wall a → b, `bays` equal bays between cross walls, `depth` m deep (the survey's wall is
  // the balcony fronts' line), on the floors from `from` up to the top floor. `painted[i]`: how many fronts of the
  // i-th floor (from the lowest) are painted, counted from the wall's left end (the south-west front's staircase of
  // colour from its north-west end)
  depth: 1.4,
  loggias: [
    { id: 'south-west', a: H, b: I, bays: 6, from: 1.3, painted: [1, 2, 3, 4, 5] },
    { id: 'south-east', a: K, b: L, bays: 4, from: -4.5, painted: [] }
  ],
  // The slab's walls without windows ([a, b, [[from, to], …]] the stretches kept closed, m along a → b): the ochre
  // south-east end with the sign; the north-west end on the Promenade but for its window column at the north-east
  closed: [[I, J, [[0, 9.8]]], [G, H, [[5.6, 12.6]]]],
  // The signs: "PANORAMA hotel" in red on the ochre south-east end under the roof edge and over the entrance
  signs: [
    { a: I, b: J, at: 1.2, w: 7.3, y0: 12.7, y1: 15.2 },
    { a: G, b: H, at: 6.4, w: 5.6, y0: -0.75, y1: 1.15 }
  ],
  // The entrance on the Promenade, in the slab's north-west end: the doors, the timber canopy over them out to the
  // pavement on the red Y-shaped post
  entrance: { a: G, b: H, doors: [7.0, 11.4], canopy: { from: 6.2, to: 12.0, out: 3.0, y0: -1.75, y1: -1.05 }, post: { s: 9.1, o: 2.55, fork: -2.9, spread: 1.6 } }
};

/** The floors' tops (a floor's foot) from `from` up to the top floor */
export function floorsFrom(from) {
  const S = PANORAMA_HOTEL.storey, out = [];
  for (let y = PANORAMA_HOTEL.line - S; y >= from - 0.01; y -= S) out.unshift(Math.round(y * 100) / 100);
  return out;
}

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
/** The stretches of the slab's wall a → b kept free of windows (either way round) */
export function clearStretches(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [];
  for (const [p, q, list] of PANORAMA_HOTEL.closed) {
    for (const [c0, c1] of list) {
      if (near(p, a) && near(q, b)) out.push([Math.min(len, c0), Math.min(len, c1)]);
      else if (near(p, b) && near(q, a)) out.push([Math.max(0, len - c1), Math.max(0, len - c0)]);
    }
  }
  return out.sort((x, y) => x[0] - y[0]);
}

/** A wall cut into its stretches: [{ from, to, windows }] */
export function wallStretches(a, b, windows = true) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!windows) return [{ from: 0, to: len, windows: false }];
  const out = [];
  let at = 0;
  for (const [c0, c1] of clearStretches(a, b)) {
    const from = Math.max(at, c0), to = Math.max(from, c1);
    if (from - at > 0.01) out.push({ from: at, to: from, windows: true });
    if (to - from > 0.01) out.push({ from, to, windows: false });
    at = to;
  }
  if (len - at > 0.01) out.push({ from: at, to: len, windows: true });
  return out;
}

/** Is a → b (either way round) the loggias' wall? The loggia, or null */
export function loggiaOn(a, b) {
  return PANORAMA_HOTEL.loggias.find((l) => (near(l.a, a) && near(l.b, b)) || (near(l.a, b) && near(l.b, a))) || null;
}

/** The volumes standing on the ground, each { id, top, ring }: the slab, the pavilion, the terrace, the deck, the wings */
export function volumes() {
  const P = PANORAMA_HOTEL;
  return [
    { id: 'slab', top: P.slab.top, ring: P.slab.ring },
    { id: 'pavilion', top: P.pavilion.top, ring: P.pavilion.ring },
    { id: 'terrace', top: P.terrace.deck, ring: P.terrace.ring },
    { id: 'deck', top: P.deck.top, ring: P.deck.ring },
    ...P.wings
  ];
}

/** The volume a point lies in (the highest over it), or null */
export function volumeAt(x, z) {
  let best = null;
  for (const v of volumes()) if (pointInRing(v.ring, x, z) && (!best || v.top > best.top)) best = v;
  return best;
}

/** Does the wall a → b of volume `id` stand against another volume as high or higher (a step out of its middle lands
 *  in one), which hides it? (The pavilion's café front over the terrace stands free: the terrace is lower) */
export function inner(id, a, b) {
  const own = volumes().find((v) => v.id === id), F = wallFrame(a, b), [x, z] = onWall(F, F.len / 2, 0.35);
  return volumes().some((v) => v.id !== id && v.top >= own.top - 0.5 && pointInRing(v.ring, x, z));
}

/** The outlines the player's walls stand on at the ground (js/landmarks.js SURVEYED_FOOTPRINTS): the slab, the
 *  pavilion and the wings, which OpenStreetMap's footprint holds; the terrace and the deck stand outside it and bring
 *  their own colliders (js/panorama-hotel.js) */
export const groundOutlines = () => [PANORAMA_HOTEL.slab.ring, PANORAMA_HOTEL.pavilion.ring, ...PANORAMA_HOTEL.wings.map((w) => w.ring)];

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
