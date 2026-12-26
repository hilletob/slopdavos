// The eastern half of the Bündastrasse in Davos Dorf (js/buenda-ost.js): eleven houses by hand in one module, from the red
// cube by the lane to the Krawattenhaus up to the Mühlestrasse's corner, each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tiles 11/1754/1019, 11/1754/1020, 11/1755/1019; the batches named at each house): the
// outlines below are its walls at the ground (or its flat roofs' outlines, the walls under them), the roofs its sloped
// triangles cleaned into planes; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south).
// The street runs east from the lane at 964/−1148 to 1054/−1139.5 and on to the Mühlestrasse's corner (1128/−1127);
// north of it stand the red cube, the white chalet, the cream house with the orange roof and the block on the Mühlestrasse,
// south of it the rest, round the Spinnelenweg. The look after Mapillary's street views (CC BY-SA, 2014 and 2025),
// each house's note saying which photographs show it and what is guessed. The quarter's style where none does: Davos
// houses of the 1900s–1970s, render in white, cream, ochre, grey or pink, timber balconies and gables, flat or low roofs.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const STOREY = 2.9;
// a window (m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- Frames --------------------------------------------------------------------------------------------------------------
/** A frame along a→b: o = a, u the unit along, n = (−u.z, u.x) (the right of someone walking a→b, z south), L */
export function frame(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const u = [dx / L, dz / L];
  return { o: a, u, n: [-u[1], u[0]], L };
}
/** World [x, z] of (t, c) in a frame */
export const at = (F, t, c) => [F.o[0] + F.u[0] * t + F.n[0] * c, F.o[1] + F.u[1] * t + F.n[1] * c];
/** (t, c) of a world point in a frame */
export const local = (F, x, z) => { const dx = x - F.o[0], dz = z - F.o[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; };
const R2 = (p) => p.map((v) => Math.round(v * 100) / 100);
const rect = (F, t0, t1, c0, c1) => [at(F, t0, c0), at(F, t1, c0), at(F, t1, c1), at(F, t0, c1)].map(R2);
const poly = (F, pts) => pts.map(([t, c]) => R2(at(F, t, c)));

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.58, 0.56, 0.51], cream: [0.58, 0.52, 0.38], ochre: [0.56, 0.44, 0.24],
  pink: [0.56, 0.14, 0.13], greige: [0.44, 0.42, 0.33], grey: [0.42, 0.42, 0.405], beige: [0.52, 0.47, 0.37],
  larch: [0.27, 0.13, 0.06], logs: [0.15, 0.078, 0.04], planks: [0.2, 0.105, 0.055]
};
const C = COLOURS;
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4 };

// --- The frames the roofs and the odd outlines are laid out in ----------------------------------------------------------
// The white chalet: along its main ridge (east-north-east), c towards the street (south-south-east)
const PB = frame([1044.8, -1155.7], [1053.8, -1161.7]);
// The cream house: along its long ridges (south-south-east), c west-south-west
const CF = frame([1078.8, -1164.4], [1089.5, -1145.5]);
// The house with the long roof: along its ridge (east-north-east), c towards south-south-east
const JF = frame([1116.8, -1095.2], [1124.7, -1101.3]);

/**
 * Each house: `id` (OpenStreetMap), `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys' grid: the
 * ground floor's foot), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour, parts?, facing?: [x, z] }: logs or planks over `from`, on its parts `parts`
 * only, on the walls facing `facing` only), `parts` ({ ring, top } flat-roofed; { ring, roofs: [i], planes: [i] } under
 * the house's pitched roofs: the highest of them over a point is the wall's top there; `closed`: no windows), `roofs`
 * ({ a, b: the ridge's ends at the verges, y: the ridge, eaves (left of a→b), eavesR (right, if other), cL, cR: how far
 * the eaves lie left and right of a→b (cR 0: a shed, its high edge on a→b), hip: [h0, h1] the ridge's ends inside the
 * eaves' outline, skin: 'roof' (dark), 'brown' or 'tiles'), `planes` (a roof's face of any outline: { ring, y0 at
 * `at`, falling `grade` m a metre along `down`, skin }), `cornice` (an eaves slab round flat roofs), `balconies`,
 * `doors`, `chimneys` ([x, z, y top]), `posts` (under a roof's eaves: [x, z]), `solar` (panels on a flat roof).
 */
export const HOUSES = [
  {
    // The red cube (batch 9 of 11/1754/1020): a flat roof at 2.35, three storeys on the lane's corner, the street side
    // stepped. 2025 from the street east of it (797950063396503, 1137765624500666, 1313635157048295, 1399188197818690,
    // 1527076247683914 the same; 1808164523383469, 1917335455505578): bright pink-red render, tall windows in grey
    // frames, a thin grey edge to the roof, a balcony with a steel and glass railing in the step on the street side,
    // solar panels on the roof; 2014 from the west (304508191167582, 765979587392593) the same red behind the trees.
    // Its north and west sides are guessed.
    id: 'w127025175', name: 'the red cube',
    exclude: [{ x: 952.5, z: -1163.6, r: 3 }],
    floor: -6.3, base: -6.9, colour: C.pink, shutters: SHUTTERS.none, bay: 1.15, plinth: 0.3,
    parts: [{ ring: [[945.8, -1169.6], [956.2, -1168.9], [956.0, -1167.5], [959.8, -1167.4], [959.8, -1157.5], [953.4, -1157.5], [953.5, -1159.9], [945.1, -1161.1]], top: 2.35 }],
    cornice: { out: 0.12, thick: 0.28, colour: [0.24, 0.245, 0.25] },
    balconies: [{ on: [[945.1, -1161.1], [953.5, -1159.9]], s0: 2.6, s1: 8.2, floors: [-3.4], depth: 1.4, rail: 'glass' }],
    doors: [{ on: [[953.4, -1157.5], [959.8, -1157.5]], s: 1.6, w: 1.1, colour: [0.12, 0.125, 0.13] }],
    solar: { at: [952.0, -1165.0], rows: 2, cols: 4, y: 2.35 }
  },
  {
    // The white chalet north of the street (batch 6 of 11/1754/1020): its main saddle roof (ridge 8.9, eaves 5.4 and 5.1)
    // running east-north-east with a gable on the west-south-west, a narrower end under a lower roof (8.4) on the
    // east-north-east. 2025 from the street (1114887103939373, 744447128215865, 1240686754476800): white render, the
    // top storey and the gables in dark timber, brown shutters, a timber balcony on the street side, a brown roof
    // with a chimney; 2014 (739701686697328) the same under snow. The views from the north (1907950723316993 and the
    // others from x 1088) show the big house w127025174 in front of it, not this one. Its north side is guessed.
    id: 'w127025148', name: 'the white chalet',
    exclude: [{ x: 1049.7, z: -1158.4, r: 3 }],
    floor: -5.3, base: -6.3, colour: C.white, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    timber: { from: 3.4, colour: C.logs },
    parts: [
      { ring: poly(PB, [[0, -7.37], [8.8, -7.37], [8.8, 6.3], [2.4, 8.2], [0.9, 8.2], [0, 6.5]]), roofs: [0] },
      { ring: rect(PB, 8.8, 13.27, -5.3, 4.78), roofs: [0, 1] }
    ],
    roofs: [
      { a: at(PB, -0.7, 0), b: at(PB, 10.8, 0), y: 8.88, eaves: 5.4, eavesR: 5.1, cL: 8.1, cR: 9.0, skin: 'brown' },
      { a: at(PB, 10.0, -1.07), b: at(PB, 14.0, -1.07), y: 8.4, eaves: 5.9, eavesR: 5.8, cL: 4.9, cR: 6.6, skin: 'brown' }
    ],
    balconies: [{ on: [at(PB, 8.8, 4.78), at(PB, 13.27, 4.78)], s0: 0.3, s1: 4.2, floors: [0.5], depth: 1.2, rail: 'timber' }],
    doors: [{ on: [at(PB, 2.4, 8.2), at(PB, 8.8, 6.3)], s: 3.2, w: 1.1, colour: [0.2, 0.1, 0.05] }],
    chimneys: [[...at(PB, 5.5, -2.0), 9.9]]
  },
  {
    // The cream house with the orange roof between the lane to the Krawattenhaus and the Mühlestrasse (batch 5 of
    // 11/1755/1019): a long body running south-south-east under one big saddle roof across it (ridge 7.5 over its
    // middle, eaves 2.7 at both ends: its east front one wide gable), two lower ridges (6.2) along its west side.
    // 2025 from the Mühlestrasse (1938768166912224, 617293431444782, 1270733914831537 at 60 m; 4143096885944089 of the
    // tall house's sheet, close): cream render, white windows, orange-red tiles, the gables' edges white; from the
    // street (1192350956263795, 1807985963475571) its south end: white with the gable in orange larch boards and grey
    // blinds. The white garage the northern views show before it is not part of it. Its west side is guessed.
    id: 'w127025176', name: 'the cream house',
    exclude: [{ x: 1087.4, z: -1157.6, r: 3 }],
    floor: -5.3, base: -6.4, colour: C.cream, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.35,
    timber: { from: 3.0, colour: C.larch, facing: CF.u },
    parts: [
      { ring: rect(CF, -1.75, 23.2, -9.45, -2.8), roofs: [0] },
      { ring: rect(CF, 0.35, 21.3, -2.8, 2.95), roofs: [0, 1, 2] }
    ],
    roofs: [
      // (the big roof across: its ridge along c at t 11, falling north and south)
      { a: at(CF, 11, 3.95), b: at(CF, 11, -10.45), y: 7.5, eaves: 2.7, eavesR: 2.85, cL: 13.8, cR: 13.2, skin: 'tiles' },
      { a: at(CF, -0.4, 0), b: at(CF, 8.0, 0), y: 6.2, eaves: 5.13, eavesR: 4.87, cL: 2.9, cR: 3.6, skin: 'tiles' },
      { a: at(CF, 14.0, 0), b: at(CF, 22.0, 0), y: 6.2, eaves: 5.13, eavesR: 4.87, cL: 2.9, cR: 3.6, skin: 'tiles' }
    ],
    doors: [{ on: [at(CF, 21.3, 2.95), at(CF, 0.35, 2.95)], s: 10.5, w: 1.2, colour: [0.3, 0.16, 0.07] }],
    chimneys: [[...at(CF, 11.0, -5.0), 8.4]]
  },
  {
    // The block on the Mühlestrasse (batch 9 of 11/1755/1019): five storeys under a flat roof (10.2) set diagonally,
    // lower wings (6.4) along its north-east side and at its north corner, dug into the slope there. No photograph
    // shows it: a block of the 1970s as the quarter has them, beige render, brown timber balconies along its
    // south-west front, a dark eaves slab, terraces on the wings. Guessed.
    id: 'w127034373', name: 'the block on the Mühlestrasse',
    exclude: [{ x: 1134.2, z: -1146.5, r: 3 }],
    floor: -4.0, base: -4.8, colour: C.beige, shutters: SHUTTERS.none, bay: 1.0, plinth: 0.4,
    parts: [
      { ring: [[1139.3, -1138.1], [1143.7, -1143.1], [1140.3, -1146.1], [1142.3, -1148.3], [1133.5, -1156.5], [1131.7, -1154.4], [1128.7, -1157.0], [1121.3, -1149.1], [1133.5, -1137.7], [1136.3, -1140.8]], top: 10.21 },
      { ring: [[1131.7, -1154.4], [1133.5, -1156.5], [1130.7, -1159.2], [1128.7, -1157.0]], top: 6.41, railing: [0.12, 0.065, 0.035] },
      { ring: [[1133.5, -1137.7], [1137.7, -1133.7], [1147.1, -1143.8], [1142.3, -1148.3], [1140.3, -1146.1], [1143.7, -1143.1], [1139.3, -1138.1], [1136.3, -1140.8]], top: 6.41, railing: [0.12, 0.065, 0.035] }
    ],
    cornice: { out: 0.45, thick: 0.32, colour: [0.11, 0.065, 0.035], parts: [0] },
    balconies: [{ on: [[1121.3, -1149.1], [1133.5, -1137.7]], s0: 1.2, s1: 15.5, floors: [-1.1, 1.8, 4.7, 7.6], depth: 1.5, rail: 'timber' }],
    doors: [{ on: [[1121.3, -1149.1], [1128.7, -1157.0]], s: 4.0, w: 1.5, colour: [0.2, 0.11, 0.05] }]
  },
  {
    // The chalet south of the street by the lane (batches 24, 22 and 17 of 11/1754/1019): a saddle roof (ridge 6.1,
    // eaves 2.6) running north with its gable on the street, a two-storey flat-roofed wing at its south-east corner
    // (1.7) and a porch on the street (ridge −0.4). 2025 from the street east of it (797950063396503 and the red
    // cube's others, its north gable and east side at the left): white render, the top storey and the gable in dark
    // timber, dark red shutters, a brown roof; 2014 from the east (213054377247791, 552174835777792, 467328824495812)
    // the same under snow. The west views (480142309805404, 304508191167582, 765979587392593) show the house w117012289
    // before it. Its south and west sides are guessed.
    id: 'w127025169', name: 'the chalet by the lane',
    exclude: [{ x: 950.2, z: -1134.4, r: 3 }, { x: 957.4, z: -1132.6, r: 3 }, { x: 946.8, z: -1140.9, r: 3 }],
    floor: -6.6, base: -7.0, colour: C.white, shutters: SHUTTERS.red, bay: 1.0, plinth: 0.35,
    timber: { from: -0.8, colour: C.logs, parts: [0] },
    parts: [
      { ring: [[943.6, -1140.3], [957.8, -1138.8], [956.7, -1128.5], [942.5, -1130.0]], roofs: [0] },
      { ring: [[953.5, -1127.8], [953.6, -1128.8], [956.7, -1128.5], [957.7, -1138.2], [961.2, -1137.8], [960.1, -1127.1]], top: 1.7 },
      { ring: [[944.5, -1140.2], [944.8, -1143.2], [949.3, -1142.8], [949.0, -1139.7]], roofs: [1], closed: true }
    ],
    roofs: [
      { a: [949.5, -1128.2], b: [950.8, -1140.5], y: 6.1, eaves: 2.6, cL: 8.05, cR: 8.14, skin: 'brown' },
      { a: [946.77, -1139.6], b: [947.2, -1144.0], y: -0.4, eaves: -1.3, cL: 3.3, cR: 3.2, skin: 'brown' }
    ],
    cornice: { out: 0.3, thick: 0.25, colour: [0.1, 0.055, 0.03], parts: [1] },
    balconies: [{ on: [[953.6, -1128.8], [942.5, -1130.0]], s0: 1.5, s1: 9.5, floors: [-3.7], depth: 1.2, rail: 'timber' }],
    doors: [{ on: [[944.8, -1143.2], [949.3, -1142.8]], s: 2.25, w: 1.2, colour: [0.2, 0.1, 0.05] }],
    chimneys: [[950.3, -1135.5, 7.0]]
  },
  {
    // The greige house on the lane south (batch 9 of 11/1754/1019): a saddle roof (ridge 5.6, eaves 2.6 and 2.3) running
    // north, three storeys. 2014 from the street east of it (464369521339404, at 42 m, at the left; the tall house's
    // 2977737665830927 and 250434593482859 behind it the same): greyish olive render, dark brown shutters, a chimney;
    // 2025 (1107919067966976, 669285475564827, at 67 m) its roof between the trees. Its south and west sides are guessed.
    id: 'w127025166', name: 'the greige house',
    exclude: [{ x: 1032, z: -1129.4, r: 3 }],
    floor: -5.9, base: -6.6, colour: C.greige, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.4,
    parts: [{ ring: [[1037.6, -1128.0], [1038.3, -1133.4], [1031.6, -1134.2], [1026.8, -1134.8], [1025.6, -1125.1], [1030.5, -1124.5], [1036.0, -1123.9], [1036.5, -1128.1]], roofs: [0] }],
    roofs: [{ a: [1030.3, -1123.5], b: [1031.7, -1135.2], y: 5.6, eaves: 2.45, eavesR: 2.45, cL: 6.2, cR: 7.4, skin: 'roof' }],
    doors: [{ on: [[1031.6, -1134.2], [1038.3, -1133.4]], s: 3.6, w: 1.1, colour: [0.18, 0.09, 0.045] }],
    chimneys: [[1029.2, -1128.5, 6.4]]
  },
  {
    // The white house on the Spinnelenweg's corner (batches 5 and 19 of 11/1754/1019): a saddle roof (ridge 6.9) running
    // north-north-west, its west slope long (eaves 2.8), the east one short (4.5); a flat-roofed wing (−0.65) on the
    // south. 2014 from the street (464369521339404 of the greige house's sheet, at the left; 754149978801243 from the
    // east): white render, an arched door on the street, dark eaves, brown shutters, dark timber in the gable; 2025
    // from the corner (1090718513201012, 2310927729327933) its north gable beyond the tall house. Its south side is guessed.
    id: 'w127025154', name: 'the white house on the corner',
    exclude: [{ x: 1056.9, z: -1126.2, r: 3 }, { x: 1052.4, z: -1121, r: 3 }],
    floor: -6.2, base: -7.6, colour: C.white, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.4,
    timber: { from: 4.6, colour: C.logs, parts: [0] },
    parts: [
      { ring: [[1051.2, -1132.5], [1060.3, -1132.2], [1065.0, -1130.8], [1061.3, -1119.9], [1056.0, -1121.4], [1049.4, -1123.2], [1048.7, -1123.4]], roofs: [0] },
      { ring: [[1048.7, -1120.4], [1049.4, -1123.2], [1056.0, -1121.4], [1055.3, -1118.6]], top: -0.65 }
    ],
    roofs: [{ a: [1056.9, -1120.1], b: [1060.5, -1133.2], y: 6.9, eaves: 2.8, eavesR: 4.5, cL: 9.85, cR: 6.0, skin: 'roof' }],
    cornice: { out: 0.3, thick: 0.25, colour: [0.1, 0.055, 0.03], parts: [1] },
    doors: [{ on: [[1051.2, -1132.5], [1060.3, -1132.2]], s: 4.4, w: 1.4, colour: [0.22, 0.11, 0.05], arch: true }],
    chimneys: [[1057.6, -1127.0, 7.7]]
  },
  {
    // The tall house south of the lane (batches 14 and 3 of 11/1754/1019): four storeys under a saddle roof (ridge 10.2,
    // eaves 5.9 and 5.5) running north, a flat-roofed stair block (0.7) on its north side. Its sheet's views from the
    // street (2977737665830927, 250434593482859, 464369521339404) show the greige house before it: light grey render,
    // green shutters, timber balconies on the south and dark boards in the gables are guessed in the quarter's style.
    id: 'w127025158', name: 'the tall house',
    exclude: [{ x: 1000.6, z: -1111, r: 3 }, { x: 999.1, z: -1120.6, r: 3 }],
    floor: -6.2, base: -6.9, colour: C.grey, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.4,
    timber: { from: 5.4, colour: C.planks, parts: [0] },
    parts: [
      { ring: [[990.1, -1117.9], [996.5, -1117.4], [1001.2, -1117.0], [1012.1, -1116.2], [1011.1, -1104.1], [1000.0, -1105.0], [989.1, -1105.8]], roofs: [0] },
      { ring: [[1001.2, -1117.0], [996.5, -1117.4], [997.0, -1124.2], [1001.8, -1123.8]], top: 0.71 }
    ],
    roofs: [{ a: [999.9, -1103.5], b: [1001.1, -1118.5], y: 10.2, eaves: 5.9, eavesR: 5.5, cL: 12.44, cR: 12.64, skin: 'brown' }],
    cornice: { out: 0.3, thick: 0.25, colour: [0.25, 0.25, 0.24], parts: [1] },
    balconies: [
      { on: [[989.1, -1105.8], [1000.0, -1105.0]], s0: 2.0, s1: 8.5, floors: [-3.3, -0.4, 2.5], depth: 1.4, rail: 'timber' },
      { on: [[1000.0, -1105.0], [1011.1, -1104.1]], s0: 2.6, s1: 9.1, floors: [-3.3, -0.4, 2.5], depth: 1.4, rail: 'timber' }
    ],
    doors: [{ on: [[997.0, -1124.2], [1001.8, -1123.8]], s: 2.4, w: 1.2, colour: [0.16, 0.2, 0.14] }],
    chimneys: [[1002.5, -1111.0, 11.0]]
  },
  {
    // The big white house on the Spinnelenweg (batches 4, 10 and 1 of 11/1755/1019): four storeys under one wide saddle
    // roof (ridge 11.9, eaves 7.2) running north, its gables on the street and on the south; a recess in the north front.
    // 2025 from the corner of the Mühlestrasse (795536659633767, 1512420373259760): its north gable, white render,
    // brown windows, timber balconies stacked in the recess, dark boards under the gable's eaves; 2025 and 2014 from the
    // east (1192350956263795 of the cream house's sheet; 754149978801243 of the corner house's): the arched door with its
    // lamps on the north front. Its south and west sides (the balconies there) are guessed.
    id: 'w127025160', name: 'the big white house',
    exclude: [{ x: 1088, z: -1116.3, r: 3 }, { x: 1095.4, z: -1121.4, r: 3 }, { x: 1080.1, z: -1123.4, r: 3 }],
    floor: -5.0, base: -6.1, colour: [0.62, 0.62, 0.6], shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.4,
    timber: { from: 6.7, colour: C.logs },
    parts: [{ ring: [[1075.2, -1111.3], [1100.5, -1109.2], [1101.7, -1124.6], [1088.9, -1125.7], [1088.7, -1123.2], [1084.2, -1123.6], [1084.4, -1126.4], [1076.5, -1127.1]], roofs: [0] }],
    roofs: [{ a: [1088.0, -1108.3], b: [1089.5, -1127.9], y: 11.93, eaves: 6.85, eavesR: 7.2, cL: 13.7, cR: 13.2, skin: 'brown' }],
    balconies: [
      { on: [[1088.7, -1123.2], [1084.2, -1123.6]], s0: 0.15, s1: 4.35, floors: [-2.1, 0.8, 3.7], depth: 1.3, rail: 'timber' },
      { on: [[1075.2, -1111.3], [1100.5, -1109.2]], s0: 3.5, s1: 9.5, floors: [-2.1, 0.8, 3.7], depth: 1.4, rail: 'timber' },
      { on: [[1075.2, -1111.3], [1100.5, -1109.2]], s0: 15.8, s1: 21.8, floors: [-2.1, 0.8, 3.7], depth: 1.4, rail: 'timber' }
    ],
    doors: [{ on: [[1101.7, -1124.6], [1088.9, -1125.7]], s: 5.0, w: 1.4, colour: [0.3, 0.16, 0.07], arch: true }],
    chimneys: [[1092.6, -1114.0, 12.6], [1084.8, -1119.5, 12.2]]
  },
  {
    // The house with the long roof at the Mattawaldstrasse (batches 6 and 0 of 11/1755/1019): a low house under a big
    // brown roof, its ridge (8.7) running east-north-east, hipped on the east; a lower gable (7.4) on the west and on its
    // north a wing under the roof's long slope, which reaches out to 1.2 over a car port. 2025 from the corner of the
    // Mühlestrasse (1194261046076002, 1314631556721017, 721438370896898): the brown metal roof with its chimneys over
    // a cream ground floor, dark timber under the eaves, the porch on posts before an arched door; the low roof at the
    // left of 795536659633767 is its. Its east and south sides are guessed.
    id: 'w127034279', name: 'the house with the long roof',
    exclude: [{ x: 1120, z: -1105.8, r: 3 }, { x: 1120.4, z: -1092.7, r: 3 }],
    floor: -4.4, base: -5.4, colour: C.cream, shutters: SHUTTERS.green, bay: 1.0, plinth: 0.35,
    timber: { from: 1.4, colour: C.logs },
    parts: [
      { ring: [[1116.32, -1095.82], [1120.2, -1098.8], [1119.1, -1100.1], [1124.3, -1104.1], [1127.2, -1100.2], [1130.2, -1098.8], [1131.5, -1098.5], [1131.0, -1097.3], [1129.4, -1094.2], [1126.6, -1091.5], [1122.2, -1088.2]], roofs: [0] },
      { ring: [[1114.5, -1094.4], [1116.32, -1095.82], [1122.2, -1088.2], [1120.4, -1086.8]], roofs: [1] },
      { ring: [[1119.1, -1100.1], [1114.3, -1106.4], [1113.8, -1109.8], [1115.0, -1110.7], [1113.0, -1113.3], [1117.4, -1116.8], [1118.2, -1115.8], [1119.9, -1117.2], [1121.4, -1115.2], [1122.7, -1115.3], [1124.3, -1104.1]], planes: [0] }
    ],
    roofs: [
      { a: at(JF, -0.4, 0), b: at(JF, 14.4, 0), y: 8.7, eaves: 7.45, eavesR: 4.0, cL: 2.6, cR: 9.6, hip: [0, 5.3], skin: 'roof' },
      { a: at(JF, -2.9, 4.52), b: at(JF, 0.3, 4.52), y: 7.4, eaves: 5.49, eavesR: 4.93, cL: 6.0, cR: 5.0, skin: 'roof' }
    ],
    planes: [
      // (the long slope over the north wing: 7.5 at its top, falling 0.32 m a metre to north-north-west)
      { ring: [[1118.36, -1099.19], [1125.56, -1104.79], [1124.0, -1115.3], [1117.6, -1123.6], [1107.6, -1115.9], [1111.8, -1107.7]], y0: 7.5, at: [1119.1, -1100.1], down: [-JF.n[0], -JF.n[1]], grade: 0.323, skin: 'roof' }
    ],
    doors: [{ on: [[1116.32, -1095.82], [1120.2, -1098.8]], s: 2.4, w: 1.1, colour: [0.25, 0.12, 0.05], arch: true }],
    // the porch's posts under the eaves before the door, the car port's along the long slope's foot
    posts: [at(JF, 0.3, -2.3), at(JF, 4.55, -2.3), at(JF, 6.4, -21.2), at(JF, 12.0, -21.2), at(JF, 17.3, -21.2)],
    chimneys: [[...at(JF, 4.2, 1.4), 9.6], [...at(JF, 8.0, -0.8), 9.6]]
  },
  {
    // The house on the Spinnelenweg's south end (batches 15 and 8 of 11/1754/1019): three storeys under a saddle roof
    // (ridge 6.2, eaves 3.7 on the south, 4.2 on the north) running east, a flat-roofed wing (1.8) round its west end.
    // Its sheet's views (2310927729327933, 1090718513201012, 795536659633767, 65 m off) show the corner house and the
    // big white house before it: pale ochre render, brown shutters, timber balconies on the south front and dark boards
    // in the gables are guessed in the quarter's style.
    id: 'w127025152', name: 'the ochre house',
    exclude: [{ x: 1052, z: -1101.6, r: 3 }, { x: 1047.8, z: -1103.4, r: 3 }],
    floor: -5.7, base: -6.4, colour: C.ochre, shutters: SHUTTERS.brown, bay: 1.0, plinth: 0.35,
    timber: { from: 3.2, colour: C.planks, parts: [0] },
    parts: [
      { ring: [[1047.6, -1097.5], [1054.9, -1096.2], [1055.7, -1100.7], [1056.5, -1104.7], [1054.4, -1105.1], [1054.6, -1106.0], [1051.1, -1106.7], [1049.3, -1107.0], [1047.8, -1098.6]], roofs: [0] },
      { ring: [[1047.8, -1098.6], [1049.3, -1107.0], [1051.1, -1106.7], [1052.0, -1106.5], [1052.3, -1107.7], [1045.2, -1108.9], [1043.3, -1098.4], [1047.6, -1097.6]], top: 1.78, colour: C.offWhite }
    ],
    roofs: [{ a: [1047.5, -1102.3], b: [1056.7, -1100.7], y: 6.2, eaves: 4.2, eavesR: 3.7, cL: 5.88, cR: 5.69, skin: 'roof' }],
    cornice: { out: 0.3, thick: 0.25, colour: [0.1, 0.055, 0.03], parts: [1] },
    balconies: [{ on: [[1047.6, -1097.5], [1054.9, -1096.2]], s0: 0.8, s1: 6.6, floors: [-2.8, 0.1], depth: 1.3, rail: 'timber' }],
    doors: [{ on: [[1054.9, -1096.2], [1055.7, -1100.7]], s: 2.3, w: 1.1, colour: [0.2, 0.1, 0.05] }]
  }
];
lowerHouses('buenda-ost', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// --- Roofs -----------------------------------------------------------------------------------------------------------------
/** The roof's frame (a→b), its length */
export const roofFrame = (R) => frame(R.a, R.b);
/** The ridge's ends inside the eaves' outline: [h0, h1] */
export function hips(R) {
  const L = roofFrame(R).L;
  return R.hip === 'pyramid' ? [L / 2, L / 2] : R.hip || [0, 0];
}
/** A roof's height (its upper face) over a world point, or null outside its outline */
export function roofY(R, x, z) {
  const F = roofFrame(R), [t, c] = local(F, x, z);
  if (t < -1e-6 || t > F.L + 1e-6 || c < -R.cL - 1e-6 || c > R.cR + 1e-6) return null;
  const eR = R.eavesR ?? R.eaves;
  let y = c >= 0 ? (R.cR > 0 ? R.y - ((R.y - eR) * c) / R.cR : R.y) : R.y - ((R.y - R.eaves) * -c) / R.cL;
  const [h0, h1] = hips(R), drop = R.y - Math.min(R.eaves, eR);
  if (h0 > 0 && t < h0) y = Math.min(y, R.y - (drop * (h0 - t)) / h0);
  if (h1 > 0 && t > F.L - h1) y = Math.min(y, R.y - (drop * (t - (F.L - h1))) / h1);
  return y;
}
/** A roof's outline (world x, z) */
export function roofRing(R) {
  const F = roofFrame(R);
  return [at(F, 0, -R.cL), at(F, F.L, -R.cL), at(F, F.L, R.cR), at(F, 0, R.cR)];
}
/** A plane's height over a world point (inside its ring or not) */
export const planeAt = (P, x, z) => P.y0 - P.grade * ((x - P.at[0]) * P.down[0] + (z - P.at[1]) * P.down[1]);
/** A plane's height over a world point, or null outside its ring */
export const planeY = (P, x, z) => (pointInRing(P.ring, x, z) ? planeAt(P, x, z) : null);

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roofs' highest a step under them */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  let y = -Infinity;
  for (const i of part.roofs || []) { const r = roofY(house.roofs[i], x, z); if (r !== null) y = Math.max(y, r - 0.06); }
  for (const i of part.planes || []) { const r = planeY(house.planes[i], x, z); if (r !== null) y = Math.max(y, r - 0.06); }
  if (Number.isFinite(y)) return y;
  return Math.min(...(part.roofs || []).map((i) => house.roofs[i].eaves), ...(part.planes || []).map((i) => house.planes[i].y0 - 3));
}
/** The parts' outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS): every part reaches the ground */
export const groundOutlines = (house) => house.parts.map((p) => p.ring);
/** Is a point inside one of the quarter's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => groundOutlines(h).some((r) => pointInRing(r, x, z)));

/**
 * A wall's frame from a segment (a, b) on a house's outline, turned so that it faces out of the house (its n leaving
 * the parts)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), [x, z] = onWall(F, F.len / 2, 0.4);
  return house.parts.some((p) => pointInRing(p.ring, x, z)) ? wallFrame(b, a) : F;
}

/** The camera spots for a look along the street (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  // where the 2025 photographs of the red cube were taken, looking west along the street: the cube, the chalet by the lane
  redCube: [975, -4.4, -1149, 952, -3.0, -1162],
  // the street past the Spinnelenweg looking west: the white chalet, the white house on the corner, the greige house
  spinnelenweg: [1085, -3.4, -1141, 1050, -1.5, -1152],
  // the Mühlestrasse's corner looking south-west, where 795536659633767 was taken: the big white house, the long roof
  muehlestrasse: [1106, -3.0, -1140, 1090, 1.0, -1118],
  // up the Mühlestrasse looking south (617293431444782): the cream house's north end, the block on the right
  north: [1093, -2.3, -1188, 1086, -1.0, -1152]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
