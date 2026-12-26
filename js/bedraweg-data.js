// The small buildings along the Bündastrasse, the Bedraweg, the Stillistrasse and the Dischmastrasse in the east of Davos
// Dorf (js/bedraweg.js): Sunne Egg and Viglino on the Dischmastrasse, the six row houses of 1989 at Bündastrasse 3a–3f, the
// chalets and the houses of flats along the Bündastrasse, the playgroup Chinderchrattä, the Bünda ski lift's station and its
// hut, the stables by the Museumstrasse, the garages by the Seehornstrasse, the new Haus 1B on the Flüelastrasse, the old
// houses and stables of the Stilli: thirty-nine buildings OpenStreetMap has and one it lacks, by hand in one module, each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has street views of 2013–2026 along the Dischmastrasse, the Bündastrasse, the Bedraweg, the
// Seehornstrasse and the Flüelastrasse; many show the big neighbours, and each house's note says which of them shows it and
// how sure the bearing is. Web searches for the named houses (Viglino, Bündastrasse 2, Tramona Casa, Chinderchrattä, the
// Bünda ski lift, Haus 1B, Bündastrasse 8a) found other houses, the flats inside or a logo only. The quarter: chalets of
// white render under dark timber upper storeys and low roofs, row houses of the 1980s, houses of flats of today, garages and
// stables. Most buildings are built in that style, and each one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
// The atlas of the lettering on the walls and fences (js/bedraweg.js paints it, a house's `letters` put it on): the ski
// school's banner along the fence before the Bünda lift's station, the station's BÜNDA sign, the poster on the ski
// school's hut; cells [x, y, w, h] in px, each in its letters' proportions
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = { banner: [0, 0, 1024, 90], buenda: [0, 96, 192, 96], poster: [256, 96, 112, 160] };

// The Bünda ski lift's valley station (w127034496 below): the open bay in the south half of its east gable, where the
// T-bar's bullwheel and drive hang (js/bergbahnen.js BUENDA_WHEEL: keep the two together). `mouth` its opening on the
// gable from south to north, `depth` how far it reaches in (west), `top` its ceiling (world y, 4.25 m over the ground;
// the lintel over it up to the roof), `wall` the gable's line from its south to its north end, the shutters' two leaves
// (s along `wall`, and the leaf folded back inside the bay along its south wall); js/bedraweg.js builds them.
export const BUENDA_BAY = {
  wall: [[1121.71, -1352.36], [1125.17, -1361.32]], s0: 0.35, s1: 4.0, depth: 3.0, top: 2.2,
  mouth: [[1121.84, -1352.69], [1123.15, -1356.09]], back: [[1119, -1353.68], [1120.32, -1357.08]],
  leaves: { open: [4.03, 4.98], inside: [0.15, 1.1] }, leafHeight: 2.5
};
// The rough rail fences of weathered boards before the station and the ski school's hut (js/bedraweg.js), as the
// user's photographs show them: along the station's south front 2.2 m before it (the banner hangs on its west part) on
// past the gable, a gap where the lift's line crosses (the boarding), then 1.3 m before the hut's front to past its east
// end. Polylines [x, z]; posts every ~2.2 m, three boards.
export const FENCES = [
  [[1105.64, -1352.83], [1117.02, -1348.43], [1124.4, -1347.96]],
  [[1129.2, -1351.05], [1131.26, -1352.34], [1138.48, -1349.29], [1139.86, -1348.71]]
];
// The clock on its slim orange and white pole by the hut's west end [x, z, height of the dial's middle over the ground]
export const SKI_CLOCK = [1130.85, -1353.65, 3.3];

/**
 * Each house: `id` (OpenStreetMap)/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's
 * batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window
 * grid scaled to it), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i }
 * under its pitched roof `roofs[i]`; `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a
 * terrace at the ground, its slab only; `railing` round a flat roof), `roofs` ({ tris: [x, y, z] × 3 each, the survey's
 * own, skin: 'roof' (dark) or 'brown' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // A flat-roofed building of two storeys without an address in the building register beside the Dischmastrasse (top
    // -0.5), the northern half of batch 4 of 11/1753/1020, which holds its southern neighbour too (w1527441797, the next
    // house, which excludes it). Mapillary street views of 2014 from the Dischmastrasse to its west (camera at
    // 656–675/-1169, looking 100–110°: fairly sure) show a low white flat-roofed building behind the fence; white render,
    // dark frames and two garage doors to the street are taken from them and guessed. The aerial photograph shows a pale
    // flat roof.
    id: 'w1527441796', name: 'the workshop on the Dischmastrasse (w1527441796)',
    exclude: [],
    floor: -7.9, storey: 3.3, base: -8.95, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[713.55, -1168.27], [717.9, -1178.23], [728.4, -1173.23], [723.3, -1162.52]], top: -0.49 }
    ],
    roofs: [],
    outline: [[713.55, -1168.27], [717.9, -1178.23], [728.4, -1173.23], [723.3, -1162.52]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[717.9, -1178.23], [713.55, -1168.27]], s: 5.43, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[717.9, -1178.23], [713.55, -1168.27]], s: 2.72, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[717.9, -1178.23], [713.55, -1168.27]], s: 8.15, w: 2.8, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A flat-roofed building of two storeys without an address in the building register south of the one before (top -1.6,
    // the southern half of batch 4 of 11/1753/1020). Two Mapillary street views of 2014 from the west and the south show
    // it far off beside the big yellow house; greige render, dark frames and two garage doors are guessed.
    id: 'w1527441797', name: 'the workshop on the Dischmastrasse (w1527441797)',
    exclude: [{ x: 723.1, z: -1175.7, r: 3 }],
    floor: -7.89, storey: 2.98, base: -8.94, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[720.12, -1183.27], [723.25, -1188.8], [732.62, -1183.13], [727.97, -1173.43], [718.06, -1178.16]], top: -1.64 }
    ],
    roofs: [],
    outline: [[720.12, -1183.27], [723.25, -1188.8], [732.62, -1183.13], [727.97, -1173.43], [718.06, -1178.16]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[720.12, -1183.27], [718.06, -1178.16]], s: 2.75, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[720.12, -1183.27], [718.06, -1178.16]], s: 1.38, w: 2.15, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[720.12, -1183.27], [718.06, -1178.16]], s: 4.13, w: 2.15, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The small house Viglino on the Dischmastrasse under a grey saddle roof (batch 10 of 11/1753/1020, 59 m², 5.8 m high:
    // the register's three storeys are not what the survey has). Three Mapillary views of 2025 from the car park to its
    // north-west (camera at 722–726/-1299, the house at 156° where they look 147–149°: fairly sure) show a small house of
    // grey-green render under a dark grey saddle roof right of a white van; taken from them. The web search for its name
    // found other houses. Its south and east sides are guessed.
    id: 'w1527441795', name: 'Viglino (Dischmastrasse 11)',
    exclude: [{ x: 752, z: -1244.3, r: 3 }],
    floor: -7.55, storey: 2.65, base: -8.6, colour: C.sage, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[759.1, -1239.28], [760.41, -1241.95], [745.46, -1249.28], [743.66, -1245.6], [751.74, -1241.64], [752.3, -1242.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [759.1, -1.98, -1239.28, 760.41, -2.37, -1241.95, 758.66, -1.98, -1239.51],
        [758.66, -1.98, -1239.51, 760.41, -2.37, -1241.95, 752.3, -1.99, -1242.74],
        [760.41, -2.37, -1241.95, 745.46, -2.37, -1249.28, 752.3, -1.99, -1242.74],
        [751.74, -1.83, -1241.64, 751.97, -1.89, -1242.08, 743.66, -1.83, -1245.6],
        [751.97, -1.89, -1242.08, 752.3, -1.99, -1242.74, 743.66, -1.83, -1245.6],
        [752.3, -1.99, -1242.74, 745.46, -2.37, -1249.28, 743.66, -1.83, -1245.6]
      ]
    }],
    outline: [[759.1, -1239.28], [760.41, -1241.95], [745.46, -1249.28], [743.66, -1245.6], [751.74, -1241.64], [752.3, -1242.74]],
    doors: [
      { on: [[745.46, -1249.28], [743.66, -1245.6]], s: 2.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[749.31, -1243.83, -0.93]]
  },
  {
    // The house of flats Sunne Egg of 1965 (two storeys) on the corner of the Bündastrasse and the Dischmastrasse under a
    // dark saddle roof (batch 15 of 11/1753/1019). Mapillary street views of 2014 from the north-west (camera at
    // 734/-1138, the house at 131° where it looks 143°: sure) and from the north-east (camera at 803/-1134, at 240°) show
    // a white rendered house with brown shutters, a dark saddle roof under snow, a tall chimney and its name with a sun on
    // its west gable; taken from them (the name and the sun left out). The web search found the flats inside. Its south
    // side is guessed.
    id: 'w126895443', name: 'Sunne Egg (Bündastrasse 2)',
    exclude: [{ x: 766, z: -1110.5, r: 3 }],
    floor: -8.47, storey: 2.65, base: -9.52, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -0.44, colour: C.larch },
    parts: [
      { ring: [[773.81, -1109.88], [771.02, -1116.31], [762.67, -1112.69], [761.51, -1115.31], [757.97, -1113.77], [761.89, -1104.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [763.17, 2.5, -1112.91, 765.96, 2.5, -1106.47, 771.54, -0.72, -1117.63],
        [771.54, -0.72, -1117.63, 765.96, 2.5, -1106.47, 775.13, -0.72, -1109.36],
        [775.13, -0.72, -1109.36, 765.96, 2.5, -1106.47, 766.36, 2.5, -1105.56],
        [766.36, 2.5, -1105.56, 765.96, 2.5, -1106.47, 761.37, 0.83, -1103.4],
        [765.96, 2.5, -1106.47, 763.17, 2.5, -1112.91, 761.37, 0.83, -1103.4],
        [761.37, 0.83, -1103.4, 763.17, 2.5, -1112.91, 756.65, 0.83, -1114.29],
        [756.65, 0.83, -1114.29, 763.17, 2.5, -1112.91, 761.63, 2.5, -1116.45],
        [762.02, 2.36, -1116.62, 761.63, 2.5, -1116.45, 763.18, 2.35, -1114],
        [761.63, 2.5, -1116.45, 763.17, 2.5, -1112.91, 763.18, 2.35, -1114],
        [763.17, 2.5, -1112.91, 771.54, -0.72, -1117.63, 763.18, 2.35, -1114]
      ]
    }],
    outline: [[773.81, -1109.88], [771.02, -1116.31], [762.67, -1112.69], [761.51, -1115.31], [757.97, -1113.77], [761.89, -1104.71]],
    balconies: [
      { on: [[761.89, -1104.71], [773.81, -1109.88]], s0: 0.5, s1: 12.25, floors: [-5.82, -3.17], depth: 1.3, rail: 'timber' },
      { on: [[761.89, -1104.71], [773.81, -1109.88]], s0: 2.75, s1: 6, floors: [-0.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[771.02, -1116.31], [762.67, -1112.69]], s: 4.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[765.53, -1109.73, 3.4]]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the westernmost of the three under one
    // survey batch (batch 7 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025162', name: 'the row house at Bündastrasse 3a',
    exclude: [],
    floor: -7.44, storey: 2.97, base: -8.49, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.5, colour: C.logs },
    parts: [
      { ring: [[789.37, -1146.09], [797.63, -1146.24], [797.57, -1149.63], [797.29, -1156.25], [789.19, -1156.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [793.44, 3.83, -1157.68, 793.46, 3.83, -1156.18, 797.26, 1.96, -1157.75],
        [797.29, 1.82, -1156.25, 797.26, 1.82, -1157.75, 795.79, 1.16, -1156.22],
        [797.26, 1.96, -1157.75, 793.46, 3.83, -1156.18, 797.57, 1.89, -1149.63],
        [793.46, 3.83, -1156.18, 793.65, 3.83, -1146.17, 797.57, 1.89, -1149.63],
        [799.07, 1.16, -1149.66, 797.57, 1.89, -1149.63, 799.16, 1.16, -1144.77],
        [797.57, 1.89, -1149.63, 793.65, 3.83, -1146.17, 799.16, 1.16, -1144.77],
        [799.16, 1.16, -1144.77, 793.65, 3.83, -1146.17, 793.68, 3.83, -1144.67],
        [793.68, 3.83, -1144.67, 793.65, 3.83, -1146.17, 787.9, 1.15, -1144.56],
        [793.65, 3.83, -1146.17, 793.46, 3.83, -1156.18, 787.9, 1.15, -1144.56],
        [787.9, 1.15, -1144.56, 793.46, 3.83, -1156.18, 787.66, 1.16, -1157.57],
        [793.46, 3.83, -1156.18, 793.44, 3.83, -1157.68, 787.66, 1.16, -1157.57]
      ]
    }],
    outline: [[789.37, -1146.09], [797.63, -1146.24], [797.57, -1149.63], [797.29, -1156.25], [789.19, -1156.1]],
    balconies: [
      { on: [[789.37, -1146.09], [797.63, -1146.24]], s0: 0.5, s1: 7.75, floors: [-4.47, -1.5], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[797.29, -1156.25], [789.19, -1156.1]], s: 4.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the middle one of the three under one
    // survey batch (batch 7 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025164', name: 'the row house at Bündastrasse 3b',
    exclude: [{ x: 801.9, z: -1154.4, r: 3 }],
    floor: -7.76, storey: 3.07, base: -8.81, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.62, colour: C.logs },
    parts: [
      { ring: [[797.57, -1149.63], [806.21, -1149.79], [806.15, -1152.67], [805.45, -1159.57], [797.23, -1159.42], [797.29, -1156.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [801.98, 3.83, -1149.71, 801.8, 3.83, -1159.51, 797.42, 1.89, -1157.75],
        [795.79, 1.16, -1156.22, 797.26, 1.82, -1157.75, 795.7, 1.16, -1160.9],
        [797.26, 1.82, -1157.75, 797.42, 1.89, -1157.75, 795.7, 1.16, -1160.9],
        [795.7, 1.16, -1160.9, 797.42, 1.89, -1157.75, 801.77, 3.83, -1161.01],
        [797.42, 1.89, -1157.75, 801.8, 3.83, -1159.51, 801.77, 3.83, -1161.01],
        [801.77, 3.83, -1161.01, 801.8, 3.83, -1159.51, 805.42, 2.12, -1161.07],
        [805.42, 2.12, -1161.07, 801.8, 3.83, -1159.51, 805.96, 1.96, -1151.16],
        [801.8, 3.83, -1159.51, 801.98, 3.83, -1149.71, 805.96, 1.96, -1151.16],
        [806.15, 1.86, -1152.67, 806.18, 1.86, -1151.17, 807.65, 1.16, -1152.69],
        [807.65, 1.16, -1152.69, 806.18, 1.86, -1151.17, 807.73, 1.16, -1148.32],
        [806.18, 1.86, -1151.17, 805.96, 1.96, -1151.16, 807.73, 1.16, -1148.32],
        [807.73, 1.16, -1148.32, 805.96, 1.96, -1151.16, 802.01, 3.83, -1148.21],
        [805.96, 1.96, -1151.16, 801.98, 3.83, -1149.71, 802.01, 3.83, -1148.21],
        [802.01, 3.83, -1148.21, 801.98, 3.83, -1149.71, 797.6, 1.89, -1148.13],
        [797.6, 1.89, -1148.13, 801.98, 3.83, -1149.71, 797.57, 1.89, -1149.63],
        [801.98, 3.83, -1149.71, 797.42, 1.89, -1157.75, 797.57, 1.89, -1149.63],
        [797.42, 1.89, -1157.75, 797.26, 1.96, -1157.75, 797.57, 1.89, -1149.63],
        [806.18, 2.06, -1151.17, 805.78, 1.96, -1161.08, 805.96, 1.96, -1151.16],
        [805.78, 1.96, -1161.08, 805.42, 2.12, -1161.07, 805.96, 1.96, -1151.16]
      ]
    }],
    steps: [
      [805.96, 1.96, -1151.16, 806.18, 1.86, -1151.17, 806.18, 2.06, -1151.17],
      [797.26, 1.96, -1157.75, 797.42, 1.89, -1157.75, 797.26, 1.82, -1157.75]
    ],
    outline: [[797.57, -1149.63], [806.21, -1149.79], [806.15, -1152.67], [805.45, -1159.57], [797.23, -1159.42], [797.29, -1156.25]],
    balconies: [
      { on: [[797.57, -1149.63], [806.21, -1149.79]], s0: 0.5, s1: 8, floors: [-4.69, -1.62], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[805.45, -1159.57], [797.23, -1159.42]], s: 4.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house of three storeys on the Dischmastrasse under a dark saddle roof (batch 8 of 11/1753/1019), a small annex
    // under its own roof on its east (batch 19, which OpenStreetMap does not draw) and a flat-roofed porch on its north
    // (batch 7). A Mapillary view of 2014 from the north-west (camera at 750/-1126, the house at 124° where it looks 98°)
    // shows its white render and dark roof at its right edge; unsure. Green shutters and the timber balconies are guessed.
    id: 'w126895360', name: 'the house at Dischmastrasse 15',
    exclude: [{ x: 817.6, z: -1089.4, r: 3 }, { x: 807.7, z: -1088.6, r: 3 }, { x: 804, z: -1081.1, r: 3 }],
    floor: -8.85, storey: 3.3, base: -9.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 1.35, colour: C.larch },
    parts: [
      { ring: [[814.3, -1090.35], [819.05, -1092.18], [820.39, -1088.68], [815.65, -1086.86]], roof: 0 },
      { ring: [[815.69, -1086.75], [812.42, -1095.27], [799.63, -1090.36], [802.9, -1081.84]], roof: 1 },
      { ring: [[800.22, -1083.05], [802.15, -1083.79], [802.9, -1081.84], [806.71, -1083.3], [807.79, -1080.5], [802.05, -1078.3]], top: -1.17 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [815.65, -1.97, -1086.86, 819.67, -1.46, -1090.57, 814.92, -1.46, -1088.75],
        [814.92, -1.46, -1088.75, 819.67, -1.46, -1090.57, 814.3, -1.95, -1090.35],
        [814.13, -2.09, -1090.82, 814.3, -1.95, -1090.35, 819.34, -2.09, -1092.82],
        [814.3, -1.95, -1090.35, 819.67, -1.46, -1090.57, 819.34, -2.09, -1092.82],
        [819.34, -2.09, -1092.82, 819.67, -1.46, -1090.57, 820.13, -1.46, -1090.75],
        [820.13, -1.46, -1090.75, 819.67, -1.46, -1090.57, 821.04, -2.09, -1088.39],
        [819.67, -1.46, -1090.57, 815.65, -1.97, -1086.86, 821.04, -2.09, -1088.39],
        [815.65, -1.97, -1086.86, 815.69, -2, -1086.75, 821.04, -2.09, -1088.39],
        [821.04, -2.09, -1088.39, 815.69, -2, -1086.75, 814.6, -2.09, -1085.92],
        [814.6, -2.09, -1085.92, 815.69, -2, -1086.75, 814.46, -2, -1086.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [805.92, 3.74, -1092.77, 809.2, 3.74, -1084.25, 816.98, 1.16, -1086.17],
        [816.98, 1.16, -1086.17, 809.2, 3.74, -1084.25, 809.56, 3.74, -1083.32],
        [809.56, 3.74, -1083.32, 809.2, 3.74, -1084.25, 802.33, 1.06, -1080.54],
        [809.2, 3.74, -1084.25, 805.92, 3.74, -1092.77, 802.33, 1.06, -1080.54],
        [802.33, 1.06, -1080.54, 805.92, 3.74, -1092.77, 798.34, 1.06, -1090.93],
        [798.34, 1.06, -1090.93, 805.92, 3.74, -1092.77, 805.57, 3.74, -1093.71],
        [805.57, 3.74, -1093.71, 805.92, 3.74, -1092.77, 812.99, 1.16, -1096.56],
        [805.92, 3.74, -1092.77, 816.98, 1.16, -1086.17, 812.99, 1.16, -1096.56]
      ]
    }],
    outline: [[815.69, -1086.75], [815.65, -1086.86], [820.39, -1088.68], [819.05, -1092.18], [814.31, -1090.35], [812.42, -1095.27], [799.63, -1090.36], [802.15, -1083.79], [800.22, -1083.05], [802.05, -1078.3], [807.79, -1080.5], [806.71, -1083.3]],
    balconies: [
      { on: [[815.65, -1086.86], [820.39, -1088.68]], s0: 0.5, s1: 4.5, floors: [-5.55], depth: 1.3, rail: 'timber' },
      { on: [[802.9, -1081.84], [815.69, -1086.75]], s0: 4.25, s1: 13, floors: [-5.55, -2.25], depth: 1.3, rail: 'timber' },
      { on: [[802.05, -1078.3], [807.79, -1080.5]], s0: 0.5, s1: 5.5, floors: [-5.55], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[799.63, -1090.36], [802.9, -1081.84]], s: 4.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[817.07, -1088.61, -0.56]]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the easternmost of the three under one
    // survey batch (batch 7 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025161', name: 'the row house at Bündastrasse 3c',
    exclude: [],
    floor: -7.46, storey: 2.97, base: -8.51, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.52, colour: C.logs },
    parts: [
      { ring: [[806.15, -1152.67], [814.57, -1152.82], [814.38, -1162.68], [805.39, -1162.51], [805.45, -1159.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [810.14, 3.83, -1152.74, 809.96, 3.83, -1162.59, 805.78, 1.96, -1161.08],
        [805.45, 1.8, -1159.57, 805.42, 1.8, -1161.07, 803.95, 1.13, -1159.55],
        [803.95, 1.13, -1159.55, 805.42, 1.8, -1161.07, 803.87, 1.13, -1163.98],
        [805.42, 1.8, -1161.07, 805.78, 1.96, -1161.08, 803.87, 1.13, -1163.98],
        [803.87, 1.13, -1163.98, 805.78, 1.96, -1161.08, 809.93, 3.83, -1164.09],
        [805.78, 1.96, -1161.08, 809.96, 3.83, -1162.59, 809.93, 3.83, -1164.09],
        [809.93, 3.83, -1164.09, 809.96, 3.83, -1162.59, 815.86, 1.16, -1164.2],
        [815.86, 1.16, -1164.2, 809.96, 3.83, -1162.59, 816.09, 1.16, -1151.35],
        [809.96, 3.83, -1162.59, 810.14, 3.83, -1152.74, 816.09, 1.16, -1151.35],
        [816.09, 1.16, -1151.35, 810.14, 3.83, -1152.74, 810.16, 3.83, -1151.24],
        [810.16, 3.83, -1151.24, 810.14, 3.83, -1152.74, 806.18, 2.06, -1151.17],
        [810.14, 3.83, -1152.74, 805.78, 1.96, -1161.08, 806.18, 2.06, -1151.17],
        [806.18, 2.06, -1151.17, 805.78, 1.96, -1161.08, 805.96, 1.96, -1151.16],
        [805.78, 1.96, -1161.08, 805.42, 2.12, -1161.07, 805.96, 1.96, -1151.16]
      ]
    }],
    steps: [
      [805.78, 1.96, -1161.08, 805.42, 1.8, -1161.07, 805.42, 2.13, -1161.07]
    ],
    outline: [[806.15, -1152.67], [814.57, -1152.82], [814.38, -1162.68], [805.39, -1162.51], [805.45, -1159.57]],
    balconies: [
      { on: [[806.15, -1152.67], [814.57, -1152.82]], s0: 0.5, s1: 7.75, floors: [-4.49, -1.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[814.38, -1162.68], [805.39, -1162.51]], s: 4.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the westernmost of the three under one
    // survey batch (batch 3 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025163', name: 'the row house at Bündastrasse 3d',
    exclude: [],
    floor: -7.44, storey: 3.04, base: -8.49, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.36, colour: C.logs },
    parts: [
      { ring: [[826.42, -1159.05], [834.69, -1159.2], [834.62, -1162.58], [834.34, -1169.2], [826.24, -1169.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [830.52, 4.04, -1169.13, 830.7, 4.04, -1159.12, 834.62, 2.09, -1162.59],
        [836.12, 1.36, -1162.61, 834.62, 2.09, -1162.59, 836.21, 1.36, -1157.72],
        [834.62, 2.09, -1162.59, 830.7, 4.04, -1159.12, 836.21, 1.36, -1157.72],
        [836.21, 1.36, -1157.72, 830.7, 4.04, -1159.12, 830.73, 4.04, -1157.62],
        [830.73, 4.04, -1157.62, 830.7, 4.04, -1159.12, 824.95, 1.36, -1157.52],
        [830.7, 4.04, -1159.12, 830.52, 4.04, -1169.13, 824.95, 1.36, -1157.52],
        [824.95, 1.36, -1157.52, 830.52, 4.04, -1169.13, 824.71, 1.36, -1170.53],
        [824.71, 1.36, -1170.53, 830.52, 4.04, -1169.13, 830.49, 4.04, -1170.63],
        [830.49, 4.04, -1170.63, 830.52, 4.04, -1169.13, 834.32, 2.17, -1170.7],
        [830.52, 4.04, -1169.13, 834.62, 2.09, -1162.59, 834.32, 2.17, -1170.7]
      ]
    }],
    outline: [[826.42, -1159.05], [834.69, -1159.2], [834.62, -1162.58], [834.34, -1169.2], [826.24, -1169.05]],
    balconies: [
      { on: [[826.42, -1159.05], [834.69, -1159.2]], s0: 0.5, s1: 7.75, floors: [-4.4, -1.36], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[834.34, -1169.2], [826.24, -1169.05]], s: 4.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the middle one of the three under one
    // survey batch (batch 3 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025168', name: 'the row house at Bündastrasse 3e',
    exclude: [{ x: 839, z: -1167.4, r: 3 }],
    floor: -7.2, storey: 2.95, base: -8.25, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.3, colour: C.logs },
    parts: [
      { ring: [[834.62, -1162.58], [843.26, -1162.74], [843.21, -1165.62], [842.5, -1172.53], [834.28, -1172.37], [834.34, -1169.2]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [838.85, 4.04, -1172.46, 839.03, 4.04, -1162.67, 843.01, 2.17, -1164.12],
        [843.21, 2.06, -1165.62, 843.23, 2.06, -1164.12, 844.7, 1.36, -1165.65],
        [844.7, 1.36, -1165.65, 843.23, 2.06, -1164.12, 844.79, 1.36, -1161.27],
        [843.23, 2.06, -1164.12, 843.01, 2.17, -1164.12, 844.79, 1.36, -1161.27],
        [844.79, 1.36, -1161.27, 843.01, 2.17, -1164.12, 839.06, 4.04, -1161.17],
        [843.01, 2.17, -1164.12, 839.03, 4.04, -1162.67, 839.06, 4.04, -1161.17],
        [834.65, 2.09, -1161.08, 839.06, 4.04, -1161.17, 834.62, 2.09, -1162.59],
        [839.06, 4.04, -1161.17, 839.03, 4.04, -1162.67, 834.62, 2.09, -1162.59],
        [834.32, 2.17, -1170.7, 834.62, 2.09, -1162.59, 834.47, 2.1, -1170.71],
        [834.62, 2.09, -1162.59, 839.03, 4.04, -1162.67, 834.47, 2.1, -1170.71],
        [839.03, 4.04, -1162.67, 838.85, 4.04, -1172.46, 834.47, 2.1, -1170.71],
        [834.34, 2.03, -1169.2, 834.32, 2.03, -1170.7, 832.84, 1.36, -1169.18],
        [832.84, 1.36, -1169.18, 834.32, 2.03, -1170.7, 832.76, 1.36, -1173.85],
        [834.32, 2.03, -1170.7, 834.47, 2.1, -1170.71, 832.76, 1.36, -1173.85],
        [832.76, 1.36, -1173.85, 834.47, 2.1, -1170.71, 838.83, 4.04, -1173.96],
        [834.47, 2.1, -1170.71, 838.85, 4.04, -1172.46, 838.83, 4.04, -1173.96],
        [838.83, 4.04, -1173.96, 838.85, 4.04, -1172.46, 842.47, 2.33, -1174.03],
        [838.85, 4.04, -1172.46, 843.01, 2.17, -1164.12, 842.47, 2.33, -1174.03],
        [843.01, 2.17, -1164.12, 843.23, 2.27, -1164.12, 842.83, 2.17, -1174.03],
        [842.5, 2.01, -1172.53, 842.47, 2.01, -1174.03, 841, 1.34, -1172.5],
        [842.47, 2.33, -1174.03, 843.01, 2.17, -1164.12, 842.83, 2.17, -1174.03]
      ]
    }],
    steps: [
      [843.01, 2.17, -1164.12, 843.23, 2.06, -1164.12, 843.23, 2.27, -1164.12],
      [834.47, 2.09, -1170.71, 834.32, 2.03, -1170.7, 834.32, 2.17, -1170.7]
    ],
    outline: [[834.62, -1162.58], [843.26, -1162.74], [843.21, -1165.62], [842.5, -1172.53], [834.28, -1172.37], [834.34, -1169.2]],
    balconies: [
      { on: [[834.62, -1162.58], [843.26, -1162.74]], s0: 0.5, s1: 8, floors: [-4.25, -1.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[842.5, -1172.53], [834.28, -1172.37]], s: 4.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // One of the six row houses of 1989 at Bündastrasse 3a–3f (three storeys), the easternmost of the three under one
    // survey batch (batch 3 of 11/1753/1020), which the outlines along their party walls split: each its own low saddle
    // roof as surveyed, its gable to the east and the west. Mapillary street views of 2025 from the Bündastrasse to the
    // east (camera at 843–862/-1150, looking 259–267°: fairly sure) show the row from the side: white rendered ground
    // floors, the upper storeys and gables of dark timber, brown timber balconies, low brown roofs; taken from them. The
    // west and north sides are guessed.
    id: 'w127025159', name: 'the row house at Bündastrasse 3f',
    exclude: [],
    floor: -7.26, storey: 2.97, base: -8.31, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -1.32, colour: C.logs },
    parts: [
      { ring: [[843.21, -1165.62], [851.62, -1165.78], [851.44, -1175.63], [842.45, -1175.46], [842.5, -1172.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [847.22, 4.04, -1164.19, 847.19, 4.04, -1165.69, 843.23, 2.27, -1164.12],
        [842.47, 2.33, -1174.03, 843.01, 2.17, -1164.12, 842.83, 2.17, -1174.03],
        [843.23, 2.27, -1164.12, 847.19, 4.04, -1165.69, 842.83, 2.17, -1174.03],
        [847.19, 4.04, -1165.69, 847.01, 4.04, -1175.55, 842.83, 2.17, -1174.03],
        [841, 1.34, -1172.5, 842.47, 2.01, -1174.03, 840.92, 1.34, -1176.93],
        [842.47, 2.01, -1174.03, 842.83, 2.17, -1174.03, 840.92, 1.34, -1176.93],
        [840.92, 1.34, -1176.93, 842.83, 2.17, -1174.03, 846.98, 4.04, -1177.05],
        [842.83, 2.17, -1174.03, 847.01, 4.04, -1175.55, 846.98, 4.04, -1177.05],
        [846.98, 4.04, -1177.05, 847.01, 4.04, -1175.55, 852.91, 1.36, -1177.16],
        [852.91, 1.36, -1177.16, 847.01, 4.04, -1175.55, 853.15, 1.36, -1164.3],
        [847.01, 4.04, -1175.55, 847.19, 4.04, -1165.69, 853.15, 1.36, -1164.3],
        [847.19, 4.04, -1165.69, 847.22, 4.04, -1164.19, 853.15, 1.36, -1164.3]
      ]
    }],
    steps: [
      [842.83, 2.17, -1174.03, 842.47, 2.01, -1174.03, 842.47, 2.33, -1174.03]
    ],
    outline: [[843.21, -1165.62], [851.62, -1165.78], [851.44, -1175.63], [842.45, -1175.46], [842.5, -1172.53]],
    balconies: [
      { on: [[843.21, -1165.62], [851.62, -1165.78]], s0: 0.5, s1: 7.75, floors: [-4.29, -1.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[851.44, -1175.63], [842.45, -1175.46]], s: 4.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small house of two storeys on the Bündastrasse, which the survey has only as a slab at the ground (batches 0 and 5
    // of 11/1753/1019, excluded by js/buenda-west-data.js as the white house's forecourt): the aerial photograph shows a
    // grey saddle roof running north with its shadow, so it is built here on the slab's outline, its saddle roof 7.6 m
    // over the ground. Mapillary street views of 2014 from the Bündastrasse to its west (camera at 821–828/-1143, the
    // house at 92–98° where they look 76–82°: fairly sure) show a white ground floor under dark timber; taken from them.
    id: 'w127025171', name: 'the small house at Bündastrasse 6a',
    exclude: [],
    floor: -7.6, storey: 2.65, base: -8.65, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -4.95, colour: C.logs },
    parts: [
      { ring: [[861.77, -1134.49], [863.06, -1143.72], [855.42, -1144.79], [854.13, -1135.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [853.57, -2.18, -1135.13, 854.99, -2.18, -1145.35, 859.31, -0.15, -1144.75],
        [853.57, -2.18, -1135.13, 859.31, -0.15, -1144.75, 857.88, -0.15, -1134.53],
        [863.62, -2.18, -1144.15, 862.2, -2.18, -1133.93, 857.88, -0.15, -1134.53],
        [863.62, -2.18, -1144.15, 857.88, -0.15, -1134.53, 859.31, -0.15, -1144.75]
      ]
    }],
    outline: [[861.77, -1134.49], [863.06, -1143.72], [855.42, -1144.79], [854.13, -1135.56]],
    doors: [
      { on: [[863.06, -1143.72], [855.42, -1144.79]], s: 3.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[857.92, -1141.3, 0.75]]
  },
  {
    // A house of flats of 2016 (three storeys) on the Bündastrasse under a low hipped roof (batch 12 of 11/1754/1019;
    // batches 2 and 10, a slab level with the ground on its south, taken out with it). The Mapillary views of 2014 from
    // the north-east predate it (a meadow); the web search found other houses. Broken white render, a top storey of fresh
    // larch, dark frames and glass balconies are guessed.
    id: 'w965239526', name: 'the house of flats at Bündastrasse 8a',
    exclude: [{ x: 896.9, z: -1117.7, r: 3 }, { x: 894, z: -1110.3, r: 3 }],
    floor: -7.77, storey: 2.72, base: -8.82, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 0.39, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[901.85, -1111.03], [891.02, -1111.83], [891.93, -1124.2], [902.77, -1123.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [902.77, 3.45, -1123.4, 897.02, 5.13, -1117.61, 902.48, 3.45, -1119.46],
        [902.48, 3.45, -1119.46, 897.02, 5.13, -1117.61, 902.3, 3.45, -1117.03],
        [902.3, 3.45, -1117.03, 897.02, 5.13, -1117.61, 901.85, 3.45, -1111.03],
        [901.85, 3.45, -1111.03, 897.02, 5.13, -1117.61, 891.02, 3.45, -1111.83],
        [891.02, 3.45, -1111.83, 897.02, 5.13, -1117.61, 891.93, 3.45, -1124.2],
        [897.02, 5.13, -1117.61, 902.77, 3.45, -1123.4, 891.93, 3.45, -1124.2]
      ]
    }],
    outline: [[901.85, -1111.03], [891.02, -1111.83], [891.93, -1124.2], [902.77, -1123.4]],
    balconies: [
      { on: [[891.02, -1111.83], [901.85, -1111.03]], s0: 0.5, s1: 10.25, floors: [-5.05, -2.33, 0.39], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[902.77, -1123.4], [891.93, -1124.2]], s: 5.43, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The holiday house Tramona Casa on the Bündastrasse, two flat-roofed volumes side by side (tops 1.6 and 2.4; batches
    // 12 and 8 of 11/1754/1020). The Mapillary views from the east (camera at 947–962/-1150) show the red house of
    // js/buenda-ost.js in front of it; the web search for its name found other houses. Light grey render, dark frames and
    // glass balconies are guessed.
    id: 'w127025172', name: 'Tramona Casa (Bündastrasse 9)',
    exclude: [{ x: 923.3, z: -1167.3, r: 3 }, { x: 916.4, z: -1166.4, r: 3 }],
    floor: -6.9, storey: 2.73, base: -7.95, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[918.69, -1162.35], [928.06, -1161.49], [929.03, -1171.93], [917.42, -1173], [917.24, -1171.08], [920.17, -1170.55]], top: 1.58 },
      { ring: [[919.27, -1159.92], [921.33, -1171.36], [913.44, -1172.78], [911.38, -1161.35]], top: 2.37 }
    ],
    roofs: [],
    outline: [[919.69, -1162.26], [928.06, -1161.49], [929.03, -1171.93], [917.42, -1173], [917.33, -1172.08], [913.44, -1172.78], [911.38, -1161.35], [919.27, -1159.92]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[918.69, -1162.35], [928.06, -1161.49]], s0: 1, s1: 8.75, floors: [-4.17, -1.44], depth: 1.4, rail: 'glass' },
      { on: [[911.38, -1161.35], [919.27, -1159.92]], s0: 0.5, s1: 7.5, floors: [-4.17, -1.44], depth: 1.4, rail: 'glass' }
    ],
    doors: [
      { on: [[918.69, -1162.35], [928.06, -1161.49]], s: 4.7, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 1968 (three storeys; the playgroup Chinderchrattä in it) on the Bündastrasse under a dark saddle roof
    // (batch 3 of 11/1754/1020). A Mapillary view of 2014 shows it far off; the web search found the playgroup's logo
    // only. Cream render, brown shutters, a top storey of larch and timber balconies are guessed.
    id: 'w539187161', name: 'the house at Bündastrasse 15',
    exclude: [{ x: 959.4, z: -1231.8, r: 3 }],
    floor: -5.45, storey: 3.17, base: -6.5, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -2.28, colour: C.larch },
    parts: [
      { ring: [[956.58, -1239.45], [952.24, -1227.68], [962.1, -1224.05], [966.44, -1235.81]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [964.6, 4.46, -1227.91, 963.66, 4.46, -1228.26, 962.7, 3, -1222.76],
        [963.66, 4.46, -1228.26, 953.8, 4.46, -1231.89, 962.7, 3, -1222.76],
        [962.7, 3, -1222.76, 953.8, 4.46, -1231.89, 950.96, 3, -1227.09],
        [950.96, 3, -1227.09, 953.8, 4.46, -1231.89, 952.86, 4.46, -1232.24],
        [952.86, 4.46, -1232.24, 953.8, 4.46, -1231.89, 955.99, 0.85, -1240.74],
        [955.99, 0.85, -1240.74, 953.8, 4.46, -1231.89, 967.73, 0.85, -1236.41],
        [953.8, 4.46, -1231.89, 963.66, 4.46, -1228.26, 967.73, 0.85, -1236.41],
        [963.66, 4.46, -1228.26, 964.6, 4.46, -1227.91, 967.73, 0.85, -1236.41]
      ]
    }],
    outline: [[956.58, -1239.45], [952.24, -1227.68], [962.1, -1224.05], [966.44, -1235.81]],
    balconies: [
      { on: [[952.24, -1227.68], [962.1, -1224.05]], s0: 0.5, s1: 10, floors: [-2.28], depth: 1.3, rail: 'timber' },
      { on: [[962.1, -1224.05], [966.44, -1235.81]], s0: 0.5, s1: 12, floors: [-2.28], depth: 1.3, rail: 'timber' },
      { on: [[962.1, -1224.05], [966.44, -1235.81]], s0: 0.5, s1: 7.25, floors: [0.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[962.1, -1224.05], [966.44, -1235.81]], s: 6.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[960.8, -1230.27, 5.36]]
  },
  {
    // The playgroup Chinderchrattä of 1968 (one storey over a basement on the slope) south of Bündastrasse 15 under a flat
    // roof (top 1.1; batch 13 of 11/1754/1020). The low slab east of it (batches 0 and 2) and the shed w1527437009 (batch
    // 16) are left as they are. No photograph shows it: pale yellow render, green shutters and a dark eaves board are
    // guessed.
    id: 'w539187159', name: 'the playgroup Chinderchrattä (Bündastrasse 15a)',
    exclude: [{ x: 961.8, z: -1249.6, r: 3 }],
    floor: -5.59, storey: 3.2, base: -6.64, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[954.42, -1247.19], [965.74, -1243.01], [969.06, -1252.01], [957.74, -1256.19]], top: 1.1 }
    ],
    roofs: [],
    outline: [[954.42, -1247.19], [965.74, -1243.01], [969.06, -1252.01], [957.74, -1256.19]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[965.74, -1243.01], [969.06, -1252.01]], s: 4.8, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Two flat-roofed buildings east of the Bahnhof Dorf in one survey batch (batch 4 of 11/1754/1024, tops 6.1 to 13.5):
    // the one without an address in the building register on the north (OpenStreetMap's w127034246) and the house at
    // Flüelastrasse 4 on the south (w1527421796, in no other module, its tall volume the top at 13.5): one house here.
    // Mapillary street views of 2019 from the north-west (camera at 973–980/-1667, the houses at 116–132° where they look
    // 123°: fairly sure; js/nachzuegler-data.js read the same views) show a white rendered foot under a tall volume of
    // dark timber; white render, dark frames and the tall volume in dark timber are taken from them, the south and east
    // sides are guessed.
    id: 'w127034246', name: 'the house by the Bahnhof Dorf (w127034246) and Flüelastrasse 4',
    exclude: [{ x: 1011.9, z: -1655, r: 3 }],
    floor: 0.09, storey: 2.75, base: -0.96, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1527421796'],
    parts: [
      { ring: [[1011.8, -1655.2], [1011.79, -1656.05], [1012.74, -1655.68], [1015.27, -1662.32], [1017.68, -1661.49], [1017.43, -1655.28]], top: 8.33 },
      { ring: [[1011.17, -1655.19], [1011.16, -1655.67], [1004.44, -1655.61], [1004.54, -1642.18], [1009.63, -1641.39], [1009.42, -1655.16]], top: 6.28 },
      { ring: [[1015.27, -1662.32], [1016.75, -1661.81], [1019.62, -1663.11], [1016.81, -1670.27], [1010.95, -1667.83], [1011.21, -1667.16], [1016.37, -1665.19]], top: 6.07 },
      { ring: [[1003.72, -1661.45], [1005.95, -1660.6], [1005.17, -1658.57], [1012.74, -1655.68], [1016.37, -1665.19], [1006.56, -1668.93]], top: 13.5, colour: C.logs },
      { ring: [[1009.42, -1655.16], [1009.64, -1640.88], [1017.82, -1640.06], [1017.59, -1655.28]], top: 8.65 },
      { ring: [[1011.17, -1655.19], [1011.8, -1655.2], [1011.79, -1656.05], [1005.39, -1658.48], [1004.51, -1656.17], [1004.51, -1655.61], [1011.16, -1655.67]], top: 6.07 }
    ],
    roofs: [],
    outline: [[1009.63, -1641.39], [1009.64, -1640.88], [1017.82, -1640.06], [1017.59, -1655.28], [1017.43, -1655.28], [1017.68, -1661.49], [1016.75, -1661.81], [1019.62, -1663.11], [1016.81, -1670.27], [1010.95, -1667.83], [1011.21, -1667.16], [1006.56, -1668.93], [1003.72, -1661.45], [1005.95, -1660.6], [1005.17, -1658.57], [1005.39, -1658.49], [1004.51, -1656.17], [1004.51, -1655.61], [1004.44, -1655.61], [1004.54, -1642.18]],
    cornice: { out: 0.35, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[1006.56, -1668.93], [1003.72, -1661.45]], s: 4, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // An old stable of 1900 by the Museumstrasse under a grey saddle roof (batch 8 of 11/1754/1022). No photograph shows
    // it: dark boards over a rubble foot and a hay door are guessed.
    id: 'w1527437016', name: 'the stable at Museumstrasse 1.3',
    exclude: [{ x: 1020.5, z: -1441.5, r: 3 }],
    floor: -2.74, storey: 2.65, base: -3.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -0.09, colour: C.barn },
    winUpTo: -0.09,
    parts: [
      { ring: [[1024.12, -1443.79], [1017.82, -1444.95], [1016.74, -1439.1], [1023.04, -1437.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1017.27, 6.42, -1441.95, 1023.56, 6.42, -1440.79, 1025.28, 4.93, -1444.59],
        [1025.28, 4.93, -1444.59, 1023.56, 6.42, -1440.79, 1024.54, 6.42, -1440.61],
        [1024.54, 6.42, -1440.61, 1023.56, 6.42, -1440.79, 1023.84, 4.95, -1436.77],
        [1023.84, 4.95, -1436.77, 1023.56, 6.42, -1440.79, 1015.58, 4.96, -1438.3],
        [1023.56, 6.42, -1440.79, 1017.27, 6.42, -1441.95, 1015.58, 4.96, -1438.3],
        [1015.58, 4.96, -1438.3, 1017.27, 6.42, -1441.95, 1016.29, 6.42, -1442.13],
        [1016.29, 6.42, -1442.13, 1017.27, 6.42, -1441.95, 1017.02, 4.93, -1446.11],
        [1017.27, 6.42, -1441.95, 1025.28, 4.93, -1444.59, 1017.02, 4.93, -1446.11]
      ]
    }],
    outline: [[1024.12, -1443.79], [1017.82, -1444.95], [1016.74, -1439.1], [1023.04, -1437.94]],
    doors: [
      { on: [[1023.04, -1437.94], [1024.12, -1443.79]], s: 2.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1016.74, -1439.1], [1023.04, -1437.94]], s: 3.2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old barn of 1900 by the Museumstrasse under a grey saddle roof (batch 3 of 11/1754/1022). No photograph shows it:
    // dark boards over a rubble foot and a hay door are guessed.
    id: 'w116881177', name: 'the barn at Museumstrasse 1.4',
    exclude: [{ x: 1025.6, z: -1454.3, r: 3 }],
    floor: -2.91, storey: 3.17, base: -3.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 0.26, colour: C.barn },
    winUpTo: 0.26,
    parts: [
      { ring: [[1033.77, -1456.49], [1018.8, -1459.26], [1017.48, -1452.13], [1032.45, -1449.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1016.9, 3.58, -1451.73, 1018.09, 5.31, -1455.4, 1017.59, 5.31, -1455.5],
        [1017.59, 5.31, -1455.5, 1018.09, 5.31, -1455.4, 1018.4, 3.59, -1459.84],
        [1018.4, 3.59, -1459.84, 1018.09, 5.31, -1455.4, 1034.35, 3.59, -1456.89],
        [1018.09, 5.31, -1455.4, 1033.05, 5.31, -1452.64, 1034.35, 3.59, -1456.89],
        [1034.35, 3.59, -1456.89, 1033.05, 5.31, -1452.64, 1033.54, 5.31, -1452.55],
        [1033.54, 5.31, -1452.55, 1033.05, 5.31, -1452.64, 1032.85, 3.58, -1448.78],
        [1033.05, 5.31, -1452.64, 1018.09, 5.31, -1455.4, 1032.85, 3.58, -1448.78],
        [1018.09, 5.31, -1455.4, 1016.9, 3.58, -1451.73, 1032.85, 3.58, -1448.78]
      ]
    }],
    outline: [[1033.77, -1456.49], [1018.8, -1459.26], [1017.48, -1452.13], [1032.45, -1449.36]],
    doors: [
      { on: [[1018.8, -1459.26], [1017.48, -1452.13]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1017.48, -1452.13], [1032.45, -1449.36]], s: 7.61, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A family house of 2008 (two storeys) on the Bündastrasse under a low saddle roof (batch 20 of 11/1754/1019). No
    // photograph shows it: white render, a top storey of fresh larch, dark frames and a timber balcony are guessed.
    id: 'w127025170', name: 'the house at Bündastrasse 14a',
    exclude: [{ x: 1031.5, z: -1088.4, r: 3 }],
    floor: -6.07, storey: 2.84, base: -7.12, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -0.39, colour: C.freshLarch },
    parts: [
      { ring: [[1026.94, -1094.2], [1038.4, -1092.66], [1039.44, -1087.65], [1037.74, -1082.67], [1024.23, -1083.85], [1023.53, -1088.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1024.23, 3.32, -1083.85, 1030.77, 5.52, -1083.28, 1023.53, 2.81, -1088.31],
        [1023.53, 2.81, -1088.31, 1030.77, 5.52, -1083.28, 1026.94, 3.57, -1094.2],
        [1026.94, 3.57, -1094.2, 1030.77, 5.52, -1083.28, 1032.69, 5.52, -1093.43],
        [1038.4, 3.73, -1092.66, 1032.69, 5.52, -1093.43, 1039.44, 3.12, -1087.65],
        [1032.69, 5.52, -1093.43, 1030.77, 5.52, -1083.28, 1039.44, 3.12, -1087.65],
        [1030.77, 5.52, -1083.28, 1037.74, 3.35, -1082.67, 1039.44, 3.12, -1087.65]
      ]
    }],
    outline: [[1026.94, -1094.2], [1038.4, -1092.66], [1039.44, -1087.65], [1037.74, -1082.67], [1024.23, -1083.85], [1023.53, -1088.31]],
    balconies: [
      { on: [[1024.23, -1083.85], [1037.74, -1082.67]], s0: 0.5, s1: 13, floors: [-3.23, -0.39], depth: 1.3, rail: 'timber' },
      { on: [[1024.23, -1083.85], [1037.74, -1082.67]], s0: 4.75, s1: 8.5, floors: [2.45], depth: 1.3, rail: 'timber' },
      { on: [[1037.74, -1082.67], [1039.44, -1087.65]], s0: 0.5, s1: 4.75, floors: [-3.23, -0.39], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1038.4, -1092.66], [1026.94, -1094.2]], s: 5.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1032.33, -1086.67, 6.42]]
  },
  {
    // An old stable of 1799 by the Museumstrasse under a grey saddle roof (batch 6 of 11/1754/1022). No photograph shows
    // it: dark boards over a rubble foot and a hay door are guessed.
    id: 'w1527437015', name: 'the stable at Museumstrasse 1.2',
    exclude: [{ x: 1031.8, z: -1430.6, r: 3 }],
    floor: -2.58, storey: 3.3, base: -3.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 0.72, colour: C.barn },
    winUpTo: 0.72,
    parts: [
      { ring: [[1035.14, -1432.67], [1030, -1434.09], [1028.42, -1428.41], [1033.56, -1426.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1029.11, 5.66, -1430.91, 1034.25, 5.66, -1429.48, 1036.37, 4.19, -1433.36],
        [1036.37, 4.19, -1433.36, 1034.25, 5.66, -1429.48, 1035.21, 5.66, -1429.21],
        [1035.21, 5.66, -1429.21, 1034.25, 5.66, -1429.48, 1034.25, 4.45, -1425.75],
        [1034.25, 5.66, -1429.48, 1029.11, 5.66, -1430.91, 1034.25, 4.45, -1425.75],
        [1034.25, 4.45, -1425.75, 1029.11, 5.66, -1430.91, 1027.19, 4.45, -1427.72],
        [1027.19, 4.45, -1427.72, 1029.11, 5.66, -1430.91, 1028.15, 5.66, -1431.17],
        [1028.15, 5.66, -1431.17, 1029.11, 5.66, -1430.91, 1029.3, 4.19, -1435.33],
        [1029.11, 5.66, -1430.91, 1036.37, 4.19, -1433.36, 1029.3, 4.19, -1435.33]
      ]
    }],
    outline: [[1035.14, -1432.67], [1030, -1434.09], [1028.42, -1428.41], [1033.56, -1426.98]],
    doors: [
      { on: [[1033.56, -1426.98], [1035.14, -1432.67]], s: 2.95, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 1980 by the Museumstrasse under a roof of one pitch (batch 5 of 11/1754/1022). No photograph shows it:
    // white render and three grey garage doors are guessed.
    id: 'w1527437014', name: 'the garage at Museumstrasse 4.1',
    exclude: [{ x: 1047.2, z: -1391.6, r: 3 }],
    floor: -3.05, storey: 2.8, base: -4.1, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -0.25,
    parts: [
      { ring: [[1040.42, -1390.4], [1052.14, -1386.74], [1054, -1392.72], [1042.28, -1396.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1040.42, 3.25, -1390.4, 1052.14, 3.25, -1386.74, 1042.28, 2.9, -1396.37],
        [1052.14, 3.25, -1386.74, 1054, 2.9, -1392.72, 1042.28, 2.9, -1396.37]
      ]
    }],
    outline: [[1040.42, -1390.4], [1052.14, -1386.74], [1054, -1392.72], [1042.28, -1396.37]],
    doors: [
      { on: [[1042.28, -1396.37], [1040.42, -1390.4]], s: 1.04, w: 1.48, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1042.28, -1396.37], [1040.42, -1390.4]], s: 3.13, w: 1.48, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1042.28, -1396.37], [1040.42, -1390.4]], s: 5.21, w: 1.48, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed row of garages of 1967 by the Museumstrasse (top 3.5; batch 7 of 11/1755/1024). No photograph shows
    // it: light grey render, a pale coping and four brown garage doors are guessed.
    id: 'w1527421793', name: 'the garages at Museumstrasse 21.1',
    exclude: [{ x: 1067.9, z: -1598.2, r: 3 }],
    floor: -2.09, storey: 2.65, base: -3.14, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 0.56,
    parts: [
      { ring: [[1060.72, -1603.08], [1075.88, -1600.08], [1075.66, -1598.95], [1076.31, -1598.83], [1075.19, -1593.19], [1059.38, -1596.32]], top: 3.49 }
    ],
    roofs: [],
    outline: [[1060.72, -1603.08], [1075.88, -1600.08], [1075.66, -1598.95], [1076.31, -1598.83], [1075.19, -1593.19], [1059.38, -1596.32]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1059.38, -1596.32], [1075.19, -1593.19]], s: 2.01, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1059.38, -1596.32], [1075.19, -1593.19]], s: 6.04, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1059.38, -1596.32], [1075.19, -1593.19]], s: 10.07, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true },
      { on: [[1059.38, -1596.32], [1075.19, -1593.19]], s: 14.1, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The valley station of the Bünda ski lift (batch 5 of 11/1755/1021): a long, low house of one storey, white render
    // under a broad saddle roof of 24° whose ridge runs along it, a deep overhang with a dark fascia, the snow thick on it,
    // a chimney on the south slope's west half; the gable at its east end (the survey's own, its peak south of the middle,
    // its eaves over the recessed south-east corner higher than the long front's) turned to the lift's line, an open bay in
    // its south half where the T-bar's bullwheel and drive hang (js/bergbahnen.js buendaDrive), under a lintel and a ceiling
    // 4.25 m over the ground (js/bedraweg.js), its walls rendered, a dark door at its back. After the user's photographs,
    // December 2026: IMG_5208 from the nursery slope 22 m south-south-east (camera at about 1124/-1332, looking north —
    // its compass said 268, but the station's place, the hut at its right edge and IMG_5209 rule that out), the long
    // south front on the left, the east gable with the bay on the right; IMG_5209 from the same spot looking north-north-east,
    // the gable and its bay at the left edge. Measured on them with the doors (2.1 m) for scale: eaves 3.4 m over the ground
    // along the front, 4.6 m over the corner, the ridge 6 m; the survey stands the whole roof 3 m higher (6.4 m to the
    // eaves: its heights here over a ground the terrain model has 3 m lower, as at the hut beside it), so its triangles
    // are lowered by 3 m, their shape kept. Small windows in dark frames with the ski school's posters (one row, winUpTo),
    // the dark doors on the corner's side wall under the BÜNDA sign, two leaves of timber shutters at the bay (one folded
    // open on the gable, one folded back inside), the ski school's banner and the rough rail fences before the front
    // (js/bedraweg.js). The north and west sides are not in the photographs: guessed. The bay is open to the player (the
    // outline leaves it out); the wall around it a thin lining of closed parts.
    id: 'w127034496', name: 'the Bünda ski lift\'s station (Bedraweg 18)',
    exclude: [{ x: 1115.4, z: -1358.5, r: 3 }],
    floor: -1.92, storey: 3.09, base: -2.97, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35, winUpTo: 1.2,
    parts: [
      { ring: [[1123.28, -1356.42], [1125.17, -1361.32], [1113.21, -1365.95], [1111.03, -1360.29], [1108.1, -1361.4], [1105.69, -1355.17], [1116.79, -1350.88], [1117.88, -1353.7], [1118.55, -1353.47], [1120.11, -1357.52]], roof: 0 },
      // (the bay's lining: its south and north walls rendered, its back grey in the shade, all without windows)
      { ring: [[1121.71, -1352.36], [1121.84, -1352.69], [1118.67, -1353.79], [1118.55, -1353.47]], roof: 0, closed: true },
      { ring: [[1123.15, -1356.09], [1123.28, -1356.42], [1120.11, -1357.52], [1119.99, -1357.2]], roof: 0, closed: true },
      { ring: [[1119, -1353.68], [1120.32, -1357.08], [1119.99, -1357.2], [1118.67, -1353.79]], roof: 0, closed: true, colour: [0.36, 0.36, 0.35] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1126.46, 1.32, -1361.89, 1122.4, 3.95, -1354.16, 1123.34, 3.95, -1353.8],
        [1123.34, 3.95, -1353.8, 1122.4, 3.95, -1354.16, 1122.29, 2.71, -1351.1],
        [1122.29, 2.71, -1351.1, 1122.4, 3.95, -1354.16, 1118.46, 2.65, -1352.44],
        [1122.4, 3.95, -1354.16, 1107.53, 3.95, -1359.92, 1118.46, 2.65, -1352.44],
        [1117.36, 1.35, -1349.58, 1118.46, 2.65, -1352.44, 1104.4, 1.34, -1354.59],
        [1118.46, 2.65, -1352.44, 1107.53, 3.95, -1359.92, 1104.4, 1.34, -1354.59],
        [1104.4, 1.34, -1354.59, 1107.53, 3.95, -1359.92, 1106.59, 3.95, -1360.28],
        [1106.59, 3.95, -1360.28, 1107.53, 3.95, -1359.92, 1107.53, 3.17, -1362.69],
        [1107.53, 3.17, -1362.69, 1107.53, 3.95, -1359.92, 1110.45, 3.16, -1361.58],
        [1107.53, 3.95, -1359.92, 1122.4, 3.95, -1354.16, 1110.45, 3.16, -1361.58],
        [1122.4, 3.95, -1354.16, 1126.46, 1.32, -1361.89, 1110.45, 3.16, -1361.58],
        [1110.45, 3.16, -1361.58, 1126.46, 1.32, -1361.89, 1112.64, 1.32, -1367.24]
      ]
    }],
    outline: [[1123.15, -1356.09], [1125.17, -1361.32], [1113.21, -1365.95], [1111.03, -1360.29], [1108.1, -1361.4], [1105.69, -1355.17], [1116.79, -1350.88], [1117.88, -1353.7], [1121.71, -1352.36], [1121.84, -1352.69], [1119, -1353.68], [1120.32, -1357.08]],
    doors: [
      { on: [[1116.79, -1350.88], [1117.88, -1353.7]], s: 1.95, w: 0.9, colour: [0.07, 0.065, 0.06] },
      { on: [[1119, -1353.68], [1120.32, -1357.08]], s: 1.1, w: 1.0, colour: [0.06, 0.055, 0.05] }
    ],
    chimneys: [[1110.6, -1357.2, 4.3]],
    // the ski school's banner on the fence 2.2 m before the south front, the BÜNDA sign on the corner's side wall
    letters: [
      { on: [[1105.69, -1355.17], [1116.79, -1350.88]], s: 5.2, w: 8.4, o: 2.2, y0: -1.95, y1: -1.21, key: 'banner' },
      { on: [[1116.79, -1350.88], [1117.88, -1353.7]], s: 0.62, w: 0.8, y0: 0.55, y1: 0.95, key: 'buenda' }
    ]
  },
  {
    // The ski school's hut of 1994 beside the ski lift's station (batch 0 of 11/1755/1021): a small hut of dark brown logs
    // under a low grey saddle roof, the snow thick on it. After the user's photograph, December 2026 (IMG_5209, from the
    // nursery slope 23 m south-south-west, camera at about 1124/-1332 looking north-north-east, the T-bar's orange padded
    // tower right of it): its south front with a window each side of the door, their shutters of the same brown planks a
    // shade redder, the ski school's poster at its west end, logs all round, the dark eaves board. The survey stands its
    // eaves 5.7 m over the ground where the photograph shows some 3 m (the door for scale): its roof lowered by 2.65 m.
    // The clock on its orange and white pole by the hut's west end and the rail fence before it are js/bedraweg.js's
    // (SKI_CLOCK, FENCES); the other sides are guessed.
    id: 'w127034333', name: 'the ski school\'s hut at Bedraweg 17.1',
    exclude: [{ x: 1136.2, z: -1354, r: 3 }],
    floor: -1.79, storey: 2.87, base: -2.84, colour: [0.2, 0.1, 0.05], shutters: SHUTTERS.brown, bay: 1, plinth: 0.2,
    winUpTo: 1.08,
    parts: [
      { ring: [[1140.62, -1354.34], [1133.4, -1357.39], [1131.77, -1353.54], [1138.99, -1350.49]], roof: 0, timber: 'all', colour: [0.2, 0.1, 0.05] }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1131.61, 2.68, -1355.73, 1132.53, 2.68, -1355.34, 1132.87, 1.21, -1358.7],
        [1132.87, 1.21, -1358.7, 1132.53, 2.68, -1355.34, 1141.93, 1.21, -1354.88],
        [1132.53, 2.68, -1355.34, 1139.75, 2.68, -1352.29, 1141.93, 1.21, -1354.88],
        [1141.93, 1.21, -1354.88, 1139.75, 2.68, -1352.29, 1140.67, 2.68, -1351.9],
        [1140.67, 2.68, -1351.9, 1139.75, 2.68, -1352.29, 1139.52, 1.19, -1349.18],
        [1139.75, 2.68, -1352.29, 1132.53, 2.68, -1355.34, 1139.52, 1.19, -1349.18],
        [1139.52, 1.19, -1349.18, 1132.53, 2.68, -1355.34, 1130.46, 1.19, -1353.01],
        [1132.53, 2.68, -1355.34, 1131.61, 2.68, -1355.73, 1130.46, 1.19, -1353.01]
      ]
    }],
    outline: [[1140.62, -1354.34], [1133.4, -1357.39], [1131.77, -1353.54], [1138.99, -1350.49]],
    doors: [
      { on: [[1131.77, -1353.54], [1138.99, -1350.49]], s: 4.4, w: 0.95, colour: [0.15, 0.075, 0.04] }
    ],
    letters: [
      { on: [[1131.77, -1353.54], [1138.99, -1350.49]], s: 2.55, w: 0.72, y0: -0.95, y1: 0.07, key: 'poster' }
    ]
  },
  {
    // The house of flats Haus 1B of 2025 (four storeys) on the Flüelastrasse, built after the survey: the tiles have
    // nothing there (the old building stood in the streamed batch of js/flueelastrasse.js), so it is built on
    // OpenStreetMap's outline. A Mapillary view of 2025 from the east shows it in scaffolding, four storeys under a flat
    // roof; the web search found new white houses of flats nearby. White render, dark frames and glass balconies are
    // guessed.
    id: 'w1527419585', name: 'Haus 1B (Flüelastrasse 1b)',
    exclude: [],
    floor: 2.38, storey: 3, base: 1.33, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[1150.2, -1842.1], [1149.5, -1845.7], [1162.1, -1848.2], [1164.5, -1835.8], [1160.9, -1835.1], [1160.4, -1837.6], [1149.3, -1835.4], [1148.1, -1841.7]], top: 14.68 }
    ],
    roofs: [],
    outline: [[1150.2, -1842.1], [1149.5, -1845.7], [1162.1, -1848.2], [1164.5, -1835.8], [1160.9, -1835.1], [1160.4, -1837.6], [1149.3, -1835.4], [1148.1, -1841.7]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[1149.3, -1835.4], [1160.4, -1837.6]], s0: 0.5, s1: 10.75, floors: [5.38, 8.38, 11.38], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[1149.3, -1835.4], [1160.4, -1837.6]], s: 5.66, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A flat-roofed garage without an address in the building register (top 4.4; batch 10 of 11/1755/1025). No photograph
    // shows it: white render and two grey garage doors are guessed.
    id: 'w127047397', name: 'the garage south of the Seewiesenstrasse (w127047397)',
    exclude: [{ x: 1171.4, z: -1714.8, r: 3 }],
    floor: -0.3, storey: 2.65, base: -1.35, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 2.35,
    parts: [
      { ring: [[1165.89, -1714.82], [1168.48, -1709.73], [1176.96, -1714.04], [1174.01, -1719.84], [1166.48, -1716.01], [1166.84, -1715.31]], top: 4.4 }
    ],
    roofs: [],
    outline: [[1165.89, -1714.82], [1168.48, -1709.73], [1176.96, -1714.04], [1174.01, -1719.84], [1166.48, -1716.01], [1166.84, -1715.31]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1168.48, -1709.73], [1176.96, -1714.04]], s: 2.38, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1168.48, -1709.73], [1176.96, -1714.04]], s: 7.13, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed row of garages of 1965 by the Seehornstrasse (top 8.7; batch 3 of 11/1755/1025). A Mapillary view of
    // 2014 from the west shows low grey garage boxes before the blocks; light grey render and grey doors are taken from
    // it.
    id: 'w1527419583', name: 'the garages at Seehornstrasse 1.1',
    exclude: [{ x: 1195.7, z: -1793.9, r: 3 }],
    floor: 3.3, storey: 2.65, base: 2.25, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 5.95,
    parts: [
      { ring: [[1191.43, -1790.75], [1199.64, -1790.39], [1199.93, -1796.98], [1191.72, -1797.33]], top: 8.67 }
    ],
    roofs: [],
    outline: [[1191.43, -1790.75], [1199.64, -1790.39], [1199.93, -1796.98], [1191.72, -1797.33]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1199.93, -1796.98], [1191.72, -1797.33]], s: 2.05, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1199.93, -1796.98], [1191.72, -1797.33]], s: 6.16, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A flat-roofed row of garages of 1964 by the Seehornstrasse (top 9.4; batch 3 of 11/1756/1025). Mapillary views of
    // 2014 and 2016 from the west (camera at 1165–1196/-1808 to -1818, the garages at 90–104° where they look 78–91°:
    // fairly sure) show low flat garage boxes of grey render before the white blocks; taken from them.
    id: 'w1527419584', name: 'the garages at Seehornstrasse 3.1',
    exclude: [{ x: 1230.9, z: -1809.2, r: 3 }],
    floor: 3.8, storey: 2.65, base: 2.75, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 6.45,
    parts: [
      { ring: [[1235.28, -1804.61], [1235.37, -1806.72], [1240.32, -1806.51], [1240.43, -1808.94], [1239, -1809], [1239.24, -1814.61], [1234.56, -1814.81], [1234.45, -1812.29], [1228.38, -1812.55], [1228.25, -1809.66], [1221.75, -1809.94], [1221.49, -1803.79], [1228.23, -1803.5], [1228.29, -1804.91]], top: 9.37 }
    ],
    roofs: [],
    outline: [[1235.28, -1804.61], [1235.37, -1806.72], [1240.32, -1806.51], [1240.43, -1808.94], [1239, -1809], [1239.24, -1814.61], [1234.56, -1814.81], [1234.45, -1812.29], [1228.38, -1812.55], [1228.25, -1809.66], [1221.75, -1809.94], [1221.49, -1803.79], [1228.23, -1803.5], [1228.29, -1804.91]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1239.24, -1814.61], [1234.56, -1814.81]], s: 0.47, w: 0.34, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1239.24, -1814.61], [1234.56, -1814.81]], s: 1.41, w: 0.34, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1239.24, -1814.61], [1234.56, -1814.81]], s: 2.34, w: 0.34, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1239.24, -1814.61], [1234.56, -1814.81]], s: 3.28, w: 0.34, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[1239.24, -1814.61], [1234.56, -1814.81]], s: 4.22, w: 0.34, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of two storeys on the Bedraweg under a dark saddle roof (batch 1 of 11/1756/1022) with flat-roofed wings on
    // its west (batch 3 of 11/1756/1022, which OpenStreetMap does not draw) and a lean-to on its south (batches 5 and 8 of
    // 11/1756/1023; batch 8 is the small annex OpenStreetMap draws apart as w1527437010, under 50 m² and in no other
    // module: one house here). No photograph shows it: white render, a top storey of dark logs and a timber balcony are
    // guessed.
    id: 'w127034211', name: 'the house at Bedraweg 11',
    exclude: [{ x: 1311.5, z: -1489, r: 3 }, { x: 1318.2, z: -1487.3, r: 3 }, { x: 1316.4, z: -1497.1, r: 3 }, { x: 1317.1, z: -1493.4, r: 3 }],
    floor: 17.41, storey: 3.12, base: 16.36, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1527437010'],
    timber: { from: 26.77, colour: C.logs },
    parts: [
      { ring: [[1313.34, -1492.86], [1314.28, -1492.37], [1313.5, -1490.88], [1315.84, -1489.65], [1312.14, -1482.59], [1314.09, -1481.56], [1313.43, -1480.3], [1308.11, -1482.93]], top: 26.12 },
      { ring: [[1314.28, -1492.37], [1315.48, -1494.65], [1309.47, -1497.71], [1307.02, -1492.89], [1312.02, -1490.36], [1313.34, -1492.86]], top: 23.05 },
      { ring: [[1319.04, -1495.75], [1324.23, -1493.02], [1322.07, -1488.91], [1323.52, -1488.11], [1322.48, -1485.97], [1318.85, -1479.07], [1312.14, -1482.59]], roof: 0 },
      { ring: [[1323.42, -1493.45], [1323.56, -1493.73], [1310.61, -1500.32], [1309.32, -1497.78], [1315.48, -1494.65]], roof: 1 },
      { ring: [[1318.92, -1495.53], [1316.58, -1496.76], [1313.5, -1490.88], [1315.84, -1489.65]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1324.57, 30.21, -1493.13, 1321.23, 30.26, -1494.6, 1322.41, 31.21, -1489.01],
        [1322.41, 31.21, -1489.01, 1322.51, 31.76, -1486.04, 1323.85, 31.21, -1488.22],
        [1323.85, 31.21, -1488.22, 1322.51, 31.76, -1486.04, 1322.73, 31.76, -1485.92],
        [1316.39, 31.38, -1491.24, 1315.57, 31.76, -1489.68, 1316.62, 31.38, -1491.13],
        [1315.57, 31.76, -1489.68, 1315.79, 31.76, -1489.56, 1316.62, 31.38, -1491.13],
        [1316.62, 31.38, -1491.13, 1315.79, 31.76, -1489.56, 1318.37, 31.38, -1490.21],
        [1315.79, 31.76, -1489.56, 1322.51, 31.76, -1486.04, 1318.37, 31.38, -1490.21],
        [1322.51, 31.76, -1486.04, 1322.41, 31.21, -1489.01, 1318.37, 31.38, -1490.21],
        [1322.41, 31.21, -1489.01, 1321.23, 30.26, -1494.6, 1318.37, 31.38, -1490.21],
        [1321.23, 30.26, -1494.6, 1320.68, 30.31, -1494.61, 1318.37, 31.38, -1490.21],
        [1318.92, 30.31, -1495.53, 1320.68, 30.31, -1494.61, 1319.04, 30.26, -1495.75],
        [1319.04, 30.26, -1495.75, 1320.68, 30.31, -1494.61, 1321.23, 30.26, -1494.6],
        [1321.35, 30.21, -1494.82, 1321.23, 30.26, -1494.6, 1324.57, 30.21, -1493.13],
        [1322.73, 31.76, -1485.92, 1322.51, 31.76, -1486.04, 1318.95, 30.25, -1478.73],
        [1322.51, 31.76, -1486.04, 1315.79, 31.76, -1489.56, 1318.95, 30.25, -1478.73],
        [1318.95, 30.25, -1478.73, 1315.79, 31.76, -1489.56, 1311.8, 30.25, -1482.49],
        [1311.8, 30.25, -1482.49, 1315.79, 31.76, -1489.56, 1315.57, 31.76, -1489.68]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1323.87, 24.05, -1493.22, 1324.24, 23.74, -1493.94, 1323.42, 24.05, -1493.45],
        [1323.42, 24.05, -1493.45, 1324.24, 23.74, -1493.94, 1319.04, 24.03, -1495.75],
        [1318.92, 24.12, -1495.53, 1319.04, 24.03, -1495.75, 1316.58, 24.11, -1496.76],
        [1315.24, 25.22, -1494.21, 1315.48, 25.03, -1494.65, 1308.65, 25.22, -1497.57],
        [1315.48, 25.03, -1494.65, 1316.58, 24.11, -1496.76, 1308.65, 25.22, -1497.57],
        [1308.65, 25.22, -1497.57, 1316.58, 24.11, -1496.76, 1310.39, 23.74, -1500.99],
        [1316.58, 24.11, -1496.76, 1319.04, 24.03, -1495.75, 1310.39, 23.74, -1500.99],
        [1319.04, 24.03, -1495.75, 1324.24, 23.74, -1493.94, 1310.39, 23.74, -1500.99]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1313.83, 25.48, -1492.59, 1314.27, 25.48, -1492.36, 1316.37, 24.3, -1497.43],
        [1321.23, 24.36, -1494.6, 1321.35, 24.3, -1494.82, 1319.04, 24.36, -1495.75],
        [1321.35, 24.3, -1494.82, 1316.37, 24.3, -1497.43, 1319.04, 24.36, -1495.75],
        [1316.37, 24.3, -1497.43, 1314.27, 25.48, -1492.36, 1318.92, 24.41, -1495.53],
        [1314.27, 25.48, -1492.36, 1316.39, 25.48, -1491.24, 1318.92, 24.41, -1495.53],
        [1318.37, 25.48, -1490.21, 1320.68, 24.41, -1494.61, 1316.62, 25.48, -1491.12],
        [1320.68, 24.41, -1494.61, 1318.92, 24.41, -1495.53, 1316.62, 25.48, -1491.12],
        [1318.92, 24.41, -1495.53, 1316.39, 25.48, -1491.24, 1316.62, 25.48, -1491.12],
        [1316.62, 25.48, -1491.12, 1316.39, 25.48, -1491.24, 1315.84, 24.96, -1489.65],
        [1316.39, 25.48, -1491.24, 1314.27, 25.48, -1492.36, 1315.84, 24.96, -1489.65],
        [1315.61, 24.81, -1489.2, 1315.84, 24.96, -1489.65, 1312.82, 24.81, -1490.67],
        [1315.84, 24.96, -1489.65, 1314.27, 25.48, -1492.36, 1312.82, 24.81, -1490.67],
        [1314.27, 25.48, -1492.36, 1313.83, 25.48, -1492.59, 1312.82, 24.81, -1490.67],
        [1319.04, 24.36, -1495.75, 1316.37, 24.3, -1497.43, 1318.92, 24.41, -1495.53]
      ]
    }],
    outline: [[1314.09, -1481.57], [1318.85, -1479.07], [1322.48, -1485.97], [1323.52, -1488.11], [1322.07, -1488.91], [1324.23, -1493.02], [1323.42, -1493.45], [1323.56, -1493.73], [1310.61, -1500.32], [1309.32, -1497.78], [1309.47, -1497.71], [1307.02, -1492.89], [1312.02, -1490.36], [1308.11, -1482.93], [1313.43, -1480.3]],
    balconies: [
      { on: [[1308.11, -1482.93], [1313.43, -1480.3]], s0: 0.5, s1: 5.25, floors: [23.65], depth: 1.3, rail: 'timber' },
      { on: [[1312.14, -1482.59], [1318.85, -1479.07]], s0: 2.25, s1: 5, floors: [23.65], depth: 1.3, rail: 'timber' },
      { on: [[1312.14, -1482.59], [1318.85, -1479.07]], s0: 0.5, s1: 7, floors: [26.77], depth: 1.3, rail: 'timber' },
      { on: [[1318.85, -1479.07], [1322.48, -1485.97]], s0: 0.5, s1: 7.25, floors: [26.77], depth: 1.3, rail: 'timber' },
      { on: [[1322.07, -1488.91], [1324.23, -1493.02]], s0: 0.5, s1: 4, floors: [23.65, 26.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1313.34, -1492.86], [1308.11, -1482.93]], s: 5.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1320.64, -1488.03, 32.66]]
  },
  {
    // A small house of two storeys on the Bedraweg under a dark saddle roof (batch 7 of 11/1756/1023). No photograph shows
    // it: cream render, green shutters and a top storey of dark logs are guessed.
    id: 'w965240636', name: 'the house at Bedraweg 9',
    exclude: [{ x: 1339.2, z: -1511.3, r: 3 }],
    floor: 20.21, storey: 2.91, base: 19.16, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 26.03, colour: C.logs },
    parts: [
      { ring: [[1338.4, -1516.39], [1344.37, -1510.35], [1340, -1506.04], [1334.04, -1512.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1339.99, 29.1, -1504.63, 1342.96, 30.15, -1508.96, 1332.62, 29.1, -1512.09],
        [1342.96, 30.15, -1508.96, 1336.99, 30.15, -1515, 1332.62, 29.1, -1512.09],
        [1332.62, 29.1, -1512.09, 1336.99, 30.15, -1515, 1336.29, 30.15, -1515.71],
        [1336.29, 30.15, -1515.71, 1336.99, 30.15, -1515, 1338.41, 29.1, -1517.81],
        [1338.41, 29.1, -1517.81, 1336.99, 30.15, -1515, 1345.78, 29.1, -1510.34],
        [1336.99, 30.15, -1515, 1342.96, 30.15, -1508.96, 1345.78, 29.1, -1510.34],
        [1345.78, 29.1, -1510.34, 1342.96, 30.15, -1508.96, 1343.66, 30.15, -1508.25],
        [1342.96, 30.15, -1508.96, 1339.99, 29.1, -1504.63, 1343.66, 30.15, -1508.25]
      ]
    }],
    outline: [[1338.4, -1516.39], [1344.37, -1510.35], [1340, -1506.04], [1334.04, -1512.08]],
    doors: [
      { on: [[1338.4, -1516.39], [1334.04, -1512.08]], s: 3.07, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1338.23, -1512.47, 31.05]]
  },
  {
    // A stable without an address in the building register west of Stillistrasse 1 under a grey roof (batch 1 of
    // 11/1757/1027), one of the old houses and stables of the Stilli below the Flüelastrasse. No photograph shows it: dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w1526304463', name: 'the stable by Stillistrasse 1 (w1526304463)',
    exclude: [{ x: 1524.7, z: -2006.7, r: 3 }],
    floor: 5.17, storey: 2.9, base: 4.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 8.07, colour: C.barn },
    winUpTo: 8.07,
    parts: [
      { ring: [[1533.4, -2002.45], [1525.71, -2004.41], [1519.01, -2001.92], [1516.29, -2009.42], [1521.25, -2011.22], [1533.52, -2008.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1521.79, 11.45, -2011.08, 1517.56, 12.59, -2005.92, 1523.69, 12.59, -2008.06],
        [1525.75, 11.1, -2003.63, 1525.43, 11.33, -2004.31, 1518.56, 11.1, -2000.95],
        [1525.43, 11.33, -2004.31, 1523.69, 12.59, -2008.06, 1518.56, 11.1, -2000.95],
        [1523.69, 12.59, -2008.06, 1517.56, 12.59, -2005.92, 1518.56, 11.1, -2000.95],
        [1517.56, 12.59, -2005.92, 1517.23, 12.59, -2005.8, 1518.56, 11.1, -2000.95],
        [1518.56, 11.1, -2000.95, 1517.23, 12.59, -2005.8, 1516.85, 12.59, -2005.67],
        [1516.85, 12.59, -2005.67, 1517.23, 12.59, -2005.8, 1515.33, 11.1, -2009.87],
        [1515.33, 11.1, -2009.87, 1517.23, 12.59, -2005.8, 1521.21, 11.1, -2012],
        [1517.23, 12.59, -2005.8, 1517.56, 12.59, -2005.92, 1521.21, 11.1, -2012],
        [1517.56, 12.59, -2005.92, 1521.79, 11.45, -2011.08, 1521.21, 11.1, -2012],
        [1521.21, 11.1, -2012, 1521.79, 11.45, -2011.08, 1533.7, 11.1, -2008.82],
        [1521.79, 11.45, -2011.08, 1523.69, 12.59, -2008.06, 1533.7, 11.1, -2008.82],
        [1533.7, 11.1, -2008.82, 1523.69, 12.59, -2008.06, 1533.52, 11.45, -2008.09],
        [1533.52, 11.45, -2008.09, 1523.69, 12.59, -2008.06, 1532.91, 12.59, -2005.7],
        [1523.69, 12.59, -2008.06, 1525.43, 11.33, -2004.31, 1532.91, 12.59, -2005.7],
        [1525.43, 11.33, -2004.31, 1525.75, 11.1, -2003.63, 1532.91, 12.59, -2005.7],
        [1532.91, 12.59, -2005.7, 1525.75, 11.1, -2003.63, 1532.16, 11.39, -2002.77],
        [1534.12, 11.39, -2002.27, 1533.4, 11.39, -2002.45, 1533.94, 11.1, -2001.54],
        [1533.4, 11.39, -2002.45, 1532.16, 11.39, -2002.77, 1533.94, 11.1, -2001.54],
        [1532.16, 11.39, -2002.77, 1525.75, 11.1, -2003.63, 1533.94, 11.1, -2001.54]
      ]
    }],
    outline: [[1533.4, -2002.45], [1525.71, -2004.41], [1519.01, -2001.92], [1516.29, -2009.42], [1521.25, -2011.22], [1533.52, -2008.09]],
    doors: [
      { on: [[1519.01, -2001.92], [1525.71, -2004.41]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1533.52, -2008.09], [1521.25, -2011.22]], s: 6.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1977 by the Bedraweg under a grey saddle roof (batch 5 of 11/1757/1024). No photograph shows it: boards
    // over a rendered foot and doors are guessed.
    id: 'w127047339', name: 'the stable at Bedraweg 6.1',
    exclude: [{ x: 1534.1, z: -1675.9, r: 3 }],
    floor: 10, storey: 2.66, base: 8.95, colour: C.stoneGrey, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 12.66, colour: C.barn },
    winUpTo: 12.66,
    parts: [
      { ring: [[1528.93, -1668.9], [1542.51, -1674.29], [1539.12, -1682.82], [1525.55, -1677.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1539.68, 15.29, -1684.11, 1540.67, 17.37, -1678.91, 1541.6, 17.37, -1679.28],
        [1541.6, 17.37, -1679.28, 1540.67, 17.37, -1678.91, 1543.8, 15.68, -1673.73],
        [1540.67, 17.37, -1678.91, 1527.1, 17.37, -1673.52, 1543.8, 15.68, -1673.73],
        [1543.8, 15.68, -1673.73, 1527.1, 17.37, -1673.52, 1528.37, 15.68, -1667.6],
        [1528.37, 15.68, -1667.6, 1527.1, 17.37, -1673.52, 1526.17, 17.37, -1673.15],
        [1526.17, 17.37, -1673.15, 1527.1, 17.37, -1673.52, 1524.25, 15.29, -1677.98],
        [1527.1, 17.37, -1673.52, 1540.67, 17.37, -1678.91, 1524.25, 15.29, -1677.98],
        [1540.67, 17.37, -1678.91, 1539.68, 15.29, -1684.11, 1524.25, 15.29, -1677.98]
      ]
    }],
    outline: [[1528.93, -1668.9], [1542.51, -1674.29], [1539.12, -1682.82], [1525.55, -1677.42]],
    doors: [
      { on: [[1528.93, -1668.9], [1542.51, -1674.29]], s: 7.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old family house of 1900 (two storeys) on the Stillistrasse under a dark saddle roof (batch 0 of 11/1757/1027)
    // and a small annex on its east (batch 1 of 11/1758/1027), one of the old houses and stables of the Stilli below the
    // Flüelastrasse. No photograph shows it: broken white render, green shutters, a top storey of dark logs and a timber
    // balcony are guessed.
    id: 'w127047404', name: 'the house at Stillistrasse 1',
    exclude: [{ x: 1538.2, z: -2008.3, r: 3 }, { x: 1543.6, z: -2006.4, r: 3 }],
    floor: 5.38, storey: 3.3, base: 4.33, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 8.68, colour: C.logs },
    parts: [
      { ring: [[1544.13, -2013.73], [1535.52, -2015.93], [1532.16, -2002.77], [1540.78, -2000.57]], roof: 0 },
      { ring: [[1541.66, -2004.03], [1544.08, -2003.41], [1545.42, -2008.67], [1543, -2009.28]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1539.89, 14.77, -2015.58, 1539.7, 14.77, -2014.86, 1545.05, 12.43, -2014.27],
        [1545.05, 12.43, -2014.27, 1539.7, 14.77, -2014.86, 1541.32, 12.43, -1999.66],
        [1539.7, 14.77, -2014.86, 1536.35, 14.77, -2001.7, 1541.32, 12.43, -1999.66],
        [1541.32, 12.43, -1999.66, 1536.35, 14.77, -2001.7, 1536.16, 14.77, -2000.97],
        [1536.16, 14.77, -2000.97, 1536.35, 14.77, -2001.7, 1531.25, 13.16, -2002.23],
        [1531.25, 13.16, -2002.23, 1536.35, 14.77, -2001.7, 1534.97, 13.16, -2016.84],
        [1536.35, 14.77, -2001.7, 1539.7, 14.77, -2014.86, 1534.97, 13.16, -2016.84],
        [1539.7, 14.77, -2014.86, 1539.89, 14.77, -2015.58, 1534.97, 13.16, -2016.84]
      ]
    }, {
      skin: 'roof',
      tris: [
        [1541.66, 12.25, -2004.03, 1544.08, 11.79, -2003.41, 1541.72, 12.25, -2004.27],
        [1544.08, 11.79, -2003.41, 1545.42, 11.79, -2008.67, 1541.72, 12.25, -2004.27],
        [1541.72, 12.25, -2004.27, 1545.42, 11.79, -2008.67, 1542.94, 12.25, -2009.04],
        [1542.94, 12.25, -2009.04, 1545.42, 11.79, -2008.67, 1543, 12.25, -2009.28]
      ]
    }],
    outline: [[1544.13, -2013.73], [1535.52, -2015.93], [1532.16, -2002.77], [1540.78, -2000.57], [1541.66, -2004.03], [1544.08, -2003.41], [1545.42, -2008.67], [1543, -2009.28]],
    balconies: [
      { on: [[1532.16, -2002.77], [1540.78, -2000.57]], s0: 0.5, s1: 8.25, floors: [8.68], depth: 1.3, rail: 'timber' },
      { on: [[1544.08, -2003.41], [1545.42, -2008.67]], s0: 0.5, s1: 4.75, floors: [8.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1544.08, -2003.41], [1545.42, -2008.67]], s: 2.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1537.71, -2010.69, 15.67]]
  },
  {
    // A house of three storeys on the Stillistrasse under dark saddle roofs (batch 2 of 11/1758/1027, which also holds its
    // lower eastern wing, OpenStreetMap's w1526304467, in no other module: one house here). No photograph shows it: white
    // render, brown shutters, a top storey of dark logs and timber balconies are guessed.
    id: 'w127047410', name: 'the house at Stillistrasse 3',
    exclude: [{ x: 1560.7, z: -2024.2, r: 3 }],
    floor: 5.48, storey: 2.77, base: 4.43, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1526304467'],
    timber: { from: 11.02, colour: C.logs },
    parts: [
      { ring: [[1550.32, -2021.9], [1553.43, -2031.05], [1563.49, -2027.64], [1563.43, -2027.47], [1571.18, -2025.91], [1569.64, -2018.27], [1560.89, -2020.03], [1559.86, -2017.02], [1554.9, -2018.7], [1555.4, -2020.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1560.89, 14.14, -2020.03, 1560.56, 13.76, -2019.07, 1561.88, 14.14, -2019.83],
        [1560.56, 13.76, -2019.07, 1570.42, 13.76, -2017.09, 1561.88, 14.14, -2019.83],
        [1570.42, 13.76, -2017.09, 1570.54, 15.88, -2022.75, 1561.88, 14.14, -2019.83],
        [1561.88, 14.14, -2019.83, 1570.54, 15.88, -2022.75, 1563.36, 15.88, -2024.19],
        [1563.36, 15.88, -2024.19, 1570.54, 15.88, -2022.75, 1564.4, 14.65, -2027.27],
        [1563.43, 14.65, -2027.47, 1564.4, 14.65, -2027.27, 1563.49, 14.58, -2027.64],
        [1560.87, 14.44, -2028.53, 1563.49, 14.58, -2027.64, 1560.96, 14.27, -2028.98],
        [1560.96, 14.27, -2028.98, 1563.49, 14.58, -2027.64, 1572.35, 14.27, -2026.69],
        [1563.49, 14.58, -2027.64, 1564.4, 14.65, -2027.27, 1572.35, 14.27, -2026.69],
        [1564.4, 14.65, -2027.27, 1570.54, 15.88, -2022.75, 1572.35, 14.27, -2026.69],
        [1572.35, 14.27, -2026.69, 1570.54, 15.88, -2022.75, 1571.52, 15.88, -2022.55],
        [1570.54, 15.88, -2022.75, 1570.42, 13.76, -2017.09, 1571.52, 15.88, -2022.55],
        [1549.05, 15.3, -2021.28, 1551.97, 18.24, -2026.74, 1551.02, 18.24, -2027.07],
        [1551.02, 18.24, -2027.07, 1551.97, 18.24, -2026.74, 1552.8, 14.83, -2032.32],
        [1564.74, 14.83, -2028.27, 1552.8, 14.83, -2032.32, 1564.4, 15.48, -2027.27],
        [1552.8, 14.83, -2032.32, 1551.97, 18.24, -2026.74, 1564.4, 15.48, -2027.27],
        [1564.4, 15.48, -2027.27, 1551.97, 18.24, -2026.74, 1562.96, 18.24, -2023.01],
        [1553.63, 14.55, -2018.08, 1560.49, 14.55, -2015.75, 1554.13, 15.29, -2019.54],
        [1560.49, 14.55, -2015.75, 1561.88, 16.62, -2019.83, 1554.13, 15.29, -2019.54],
        [1561.88, 16.62, -2019.83, 1562.96, 18.24, -2023.01, 1554.13, 15.29, -2019.54],
        [1562.96, 18.24, -2023.01, 1551.97, 18.24, -2026.74, 1554.13, 15.29, -2019.54],
        [1551.97, 18.24, -2026.74, 1549.05, 15.3, -2021.28, 1554.13, 15.29, -2019.54]
      ]
    }],
    steps: [
      [1564.4, 14.65, -2027.27, 1564.4, 15.48, -2027.27, 1563.36, 15.88, -2024.2],
      [1564.4, 15.48, -2027.27, 1562.96, 18.24, -2023.01, 1563.36, 15.88, -2024.2],
      [1562.96, 18.24, -2023.01, 1561.88, 16.62, -2019.83, 1563.36, 15.88, -2024.2],
      [1563.36, 15.88, -2024.2, 1561.88, 16.62, -2019.83, 1561.88, 14.14, -2019.83]
    ],
    outline: [[1550.32, -2021.9], [1553.43, -2031.05], [1563.49, -2027.64], [1563.43, -2027.47], [1571.18, -2025.91], [1569.64, -2018.27], [1560.89, -2020.03], [1559.86, -2017.02], [1554.9, -2018.7], [1555.4, -2020.17]],
    balconies: [
      { on: [[1554.9, -2018.7], [1559.86, -2017.02]], s0: 0.5, s1: 4.5, floors: [8.25, 11.02], depth: 1.3, rail: 'timber' },
      { on: [[1560.89, -2020.03], [1569.64, -2018.27]], s0: 0.5, s1: 8.25, floors: [8.25, 11.02], depth: 1.3, rail: 'timber' },
      { on: [[1569.64, -2018.27], [1571.18, -2025.91]], s0: 0.5, s1: 7.25, floors: [8.25, 11.02], depth: 1.3, rail: 'timber' },
      { on: [[1550.32, -2021.9], [1555.4, -2020.17]], s0: 0.5, s1: 4.75, floors: [8.25, 11.02], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1560.89, -2020.03], [1569.64, -2018.27]], s: 4.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1554.91, -2024.8, 19.14]]
  },
  {
    // A barn of 1935 by the Bedraweg under a grey saddle roof (batch 12 of 11/1758/1025). No photograph shows it: dark
    // boards over a rubble foot and a hay door are guessed.
    id: 'w127047344', name: 'the barn at Bedraweg 4.2',
    exclude: [{ x: 1562, z: -1717.2, r: 3 }],
    floor: 10.49, storey: 2.65, base: 9.44, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.14, colour: C.barn },
    winUpTo: 13.14,
    parts: [
      { ring: [[1559.14, -1713.24], [1565.76, -1714.15], [1564.81, -1721.13], [1558.19, -1720.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1558.19, 19.57, -1716.54, 1558.68, 19.57, -1716.61, 1557.63, 18.27, -1720.66],
        [1557.63, 18.27, -1720.66, 1558.68, 19.57, -1716.61, 1565.24, 18.27, -1721.7],
        [1558.68, 19.57, -1716.61, 1565.3, 19.57, -1717.51, 1565.24, 18.27, -1721.7],
        [1565.24, 18.27, -1721.7, 1565.3, 19.57, -1717.51, 1565.8, 19.57, -1717.58],
        [1565.8, 19.57, -1717.58, 1565.3, 19.57, -1717.51, 1566.32, 18.06, -1713.72],
        [1566.32, 18.06, -1713.72, 1565.3, 19.57, -1717.51, 1558.71, 18.06, -1712.68],
        [1565.3, 19.57, -1717.51, 1558.68, 19.57, -1716.61, 1558.71, 18.06, -1712.68],
        [1558.68, 19.57, -1716.61, 1558.19, 19.57, -1716.54, 1558.71, 18.06, -1712.68]
      ]
    }],
    outline: [[1559.14, -1713.24], [1565.76, -1714.15], [1564.81, -1721.13], [1558.19, -1720.23]],
    doors: [
      { on: [[1559.14, -1713.24], [1565.76, -1714.15]], s: 3.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[1558.19, -1720.23], [1559.14, -1713.24]], s: 3.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An old family house of 1915 (two storeys) on the Stillistrasse under a dark saddle roof (batch 4 of 11/1758/1026),
    // one of the old houses and stables of the Stilli below the Flüelastrasse. No photograph shows it: broken white
    // render, green shutters, a top storey of dark logs and a timber balcony are guessed.
    id: 'w127047361', name: 'the house at Stillistrasse 4',
    exclude: [{ x: 1607.6, z: -1911.4, r: 3 }],
    floor: 8.92, storey: 3.19, base: 7.87, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 15.3, colour: C.logs },
    parts: [
      { ring: [[1613.06, -1914.86], [1603.31, -1916.27], [1602.11, -1907.93], [1611.85, -1906.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [1613.4, 20.92, -1910.25, 1612.41, 20.92, -1910.39, 1612.7, 18.45, -1905.39],
        [1612.41, 20.92, -1910.39, 1602.67, 20.92, -1911.8, 1612.7, 18.45, -1905.39],
        [1612.7, 18.45, -1905.39, 1602.67, 20.92, -1911.8, 1600.98, 18.44, -1907.09],
        [1600.98, 18.44, -1907.09, 1602.67, 20.92, -1911.8, 1601.68, 20.92, -1911.95],
        [1601.68, 20.92, -1911.95, 1602.67, 20.92, -1911.8, 1602.47, 18.4, -1917.4],
        [1602.47, 18.4, -1917.4, 1602.67, 20.92, -1911.8, 1614.19, 18.4, -1915.7],
        [1602.67, 20.92, -1911.8, 1612.41, 20.92, -1910.39, 1614.19, 18.4, -1915.7],
        [1612.41, 20.92, -1910.39, 1613.4, 20.92, -1910.25, 1614.19, 18.4, -1915.7]
      ]
    }],
    outline: [[1613.06, -1914.86], [1603.31, -1916.27], [1602.11, -1907.93], [1611.85, -1906.53]],
    balconies: [
      { on: [[1602.11, -1907.93], [1611.85, -1906.53]], s0: 0.5, s1: 9.25, floors: [12.11, 15.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1603.31, -1916.27], [1602.11, -1907.93]], s: 4.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1609.43, -1911.74, 21.82]]
  },
  {
    // Two stables of 1995 by the Stillistrasse under grey saddle roofs (batches 3 and 2 of 11/1758/1026). Mapillary street
    // views of 2021 from the Flüelastrasse above them to the east (camera at 1658–1668/-1835, the stables at 280° where
    // they look 276–281°: fairly sure) show low dark timber buildings under grey roofs; taken from them.
    id: 'w127047383', name: 'the stables at Stillistrasse 2.2',
    exclude: [{ x: 1615, z: -1841.2, r: 3 }, { x: 1620.5, z: -1844.7, r: 3 }],
    floor: 10.77, storey: 3.17, base: 9.72, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 13.94, colour: C.barn },
    winUpTo: 13.94,
    parts: [
      { ring: [[1618.16, -1839.37], [1612.68, -1838.27], [1611.73, -1843.04], [1617.13, -1844.13]], roof: 0 },
      { ring: [[1618.04, -1839.99], [1624.5, -1841.29], [1622.89, -1849.3], [1616.36, -1847.99]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1617.04, 19.7, -1844.62, 1611.14, 19.7, -1843.43, 1617.13, 19.57, -1844.13],
        [1617.13, 19.57, -1844.13, 1611.14, 19.7, -1843.43, 1617.48, 19.1, -1842.43],
        [1618.03, 19.1, -1842.54, 1617.54, 19.1, -1842.45, 1618.75, 18.12, -1838.98],
        [1617.54, 19.1, -1842.45, 1617.48, 19.1, -1842.43, 1618.75, 18.12, -1838.98],
        [1618.75, 18.12, -1838.98, 1617.48, 19.1, -1842.43, 1612.29, 18.12, -1837.68],
        [1617.48, 19.1, -1842.43, 1611.14, 19.7, -1843.43, 1612.29, 18.12, -1837.68]
      ]
    }, {
      skin: 'slate',
      tris: [
        [1623.71, 19.77, -1845.24, 1617.18, 19.77, -1843.92, 1617.54, 18.9, -1842.45],
        [1617.54, 18.9, -1842.45, 1617.18, 19.77, -1843.92, 1617.48, 18.9, -1842.43],
        [1616.74, 18.9, -1842.29, 1617.48, 18.9, -1842.43, 1616.44, 19.77, -1843.77],
        [1617.48, 18.9, -1842.43, 1617.18, 19.77, -1843.92, 1616.44, 19.77, -1843.77],
        [1616.44, 19.77, -1843.77, 1617.18, 19.77, -1843.92, 1615.48, 17.94, -1848.57],
        [1615.48, 17.94, -1848.57, 1617.18, 19.77, -1843.92, 1623.48, 17.94, -1850.18],
        [1617.18, 19.77, -1843.92, 1623.71, 19.77, -1845.24, 1623.48, 17.94, -1850.18],
        [1623.48, 17.94, -1850.18, 1623.71, 19.77, -1845.24, 1624.44, 19.77, -1845.38],
        [1624.44, 19.77, -1845.38, 1623.71, 19.77, -1845.24, 1625.38, 17.04, -1840.7],
        [1623.71, 19.77, -1845.24, 1617.54, 18.9, -1842.45, 1625.38, 17.04, -1840.7],
        [1617.54, 18.9, -1842.45, 1618.04, 17.47, -1839.99, 1625.38, 17.04, -1840.7],
        [1618.04, 17.47, -1839.99, 1618.16, 17.11, -1839.37, 1625.38, 17.04, -1840.7],
        [1625.38, 17.04, -1840.7, 1618.16, 17.11, -1839.37, 1617.38, 17.04, -1839.09],
        [1617.38, 17.04, -1839.09, 1618.16, 17.11, -1839.37, 1617.36, 17.11, -1839.21]
      ]
    }],
    outline: [[1618.04, -1839.99], [1624.5, -1841.29], [1622.89, -1849.3], [1616.36, -1847.99]],
    more: [{ id: 'w127047383', ring: [[1617.13, -1844.13], [1611.73, -1843.04], [1612.68, -1838.27], [1618.16, -1839.37]] }],
    doors: [
      { on: [[1624.5, -1841.29], [1622.89, -1849.3]], s: 4.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1983 by the Stillistrasse under a grey saddle roof (batch 6 of 11/1758/1025). Mapillary views of 2021
    // and 2025 from the Flüelastrasse (camera at 1636/-1791, the stable at 330° where it looks 348°: fairly sure) show
    // dark timber buildings under grey roofs below the road; taken from them.
    id: 'w127047374', name: 'the stable at Stillistrasse 2.4',
    exclude: [{ x: 1627.2, z: -1804.9, r: 3 }],
    floor: 12.13, storey: 2.87, base: 11.08, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 15, colour: C.barn },
    winUpTo: 15,
    parts: [
      { ring: [[1624.75, -1798.26], [1631.46, -1799.29], [1629.61, -1811.45], [1622.9, -1810.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1623.09, 20.34, -1804.18, 1623.83, 20.34, -1804.29, 1622.04, 17.98, -1811.06],
        [1623.83, 20.34, -1804.29, 1630.54, 20.34, -1805.32, 1622.04, 17.98, -1811.06],
        [1622.04, 17.98, -1811.06, 1630.54, 20.34, -1805.32, 1630.24, 17.98, -1812.31],
        [1630.24, 17.98, -1812.31, 1630.54, 20.34, -1805.32, 1631.29, 20.34, -1805.43],
        [1631.29, 20.34, -1805.43, 1630.54, 20.34, -1805.32, 1632.32, 18.29, -1798.66],
        [1630.54, 20.34, -1805.32, 1623.83, 20.34, -1804.29, 1632.32, 18.29, -1798.66],
        [1632.32, 18.29, -1798.66, 1623.83, 20.34, -1804.29, 1624.12, 18.29, -1797.41],
        [1623.83, 20.34, -1804.29, 1623.09, 20.34, -1804.18, 1624.12, 18.29, -1797.41]
      ]
    }],
    outline: [[1624.75, -1798.26], [1631.46, -1799.29], [1629.61, -1811.45], [1622.9, -1810.43]],
    doors: [
      { on: [[1622.9, -1810.43], [1624.75, -1798.26]], s: 6.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house OpenStreetMap lacks south-east of Stillistrasse 3 under a pale saddle roof (batch 3 of 11/1758/1028): it
    // stood as a blank box. No photograph shows it: white render, dark frames and a larch gable are guessed.
    id: null, name: 'the house south of Stillistrasse 3',
    exclude: [{ x: 1576.2, z: -2047, r: 3 }],
    floor: 5.26, storey: 3.3, base: 4.21, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 12.42, colour: C.larch },
    parts: [
      { ring: [[1580.89, -2051.84], [1579.99, -2041.34], [1571.45, -2042.07], [1572.35, -2052.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [1581.43, 12.19, -2052.3, 1580.44, 15.63, -2046.54, 1580.93, 15.63, -2046.5],
        [1580.93, 15.63, -2046.5, 1580.44, 15.63, -2046.54, 1580.45, 12.47, -2040.8],
        [1580.45, 12.47, -2040.8, 1580.44, 15.63, -2046.54, 1570.91, 12.47, -2041.61],
        [1580.44, 15.63, -2046.54, 1571.9, 15.63, -2047.27, 1570.91, 12.47, -2041.61],
        [1570.91, 12.47, -2041.61, 1571.9, 15.63, -2047.27, 1571.4, 15.63, -2047.31],
        [1571.4, 15.63, -2047.31, 1571.9, 15.63, -2047.27, 1571.89, 12.19, -2053.11],
        [1571.9, 15.63, -2047.27, 1580.44, 15.63, -2046.54, 1571.89, 12.19, -2053.11],
        [1580.44, 15.63, -2046.54, 1581.43, 12.19, -2052.3, 1571.89, 12.19, -2053.11]
      ]
    }],
    outline: [[1580.89, -2051.84], [1579.99, -2041.34], [1571.45, -2042.07], [1572.35, -2052.57]],
    doors: [
      { on: [[1579.99, -2041.34], [1580.89, -2051.84]], s: 5.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[1577.67, -2047.68, 16.53]]
  }
];
lowerHouses('bedraweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn; none here
 */
export const BURIED = [];

// --- Storeys ---------------------------------------------------------------------------------------------------------------
/** A house's storey height */
export const storeyOf = (house) => house.storey || STOREY;
/** A house's windows in metres: { lo, hi } over a storey's foot */
export const winOf = (house) => { const k = storeyOf(house) / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// (a triangle's height over a plan point by its plane, and whether the point lies in it)
function triAt(t, x, z) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
  return { y: l1 * ay + l2 * by + l3 * cy, inside: Math.min(l1, l2, l3) > -1e-6, worst: Math.min(l1, l2, l3) };
}
/** A pitched roof's height over a world point (its highest triangle there), or null outside it */
export function roofY(R, x, z) {
  let y = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && r.inside && (y === null || r.y > y)) y = r.y; }
  return y;
}
/** A pitched roof's height over a point by the nearest of its triangles' planes (inside it or just off its edge) */
export function roofNear(R, x, z) {
  let best = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && (!best || r.worst > best.worst + 1e-6 || (Math.abs(r.worst - best.worst) < 1e-6 && r.y > best.y))) best = r; }
  return best ? best.y : null;
}
/** A roof's triangles' outline edges (the edges no other of its triangles shares), [[x, y, z], [x, y, z]] each */
export function roofEdges(R) {
  const key = (x, z) => `${Math.round(x * 20)} ${Math.round(z * 20)}`;
  const count = new Map(), list = [];
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const a = t.slice(i * 3, i * 3 + 3), b = t.slice(((i + 1) % 3) * 3, ((i + 1) % 3) * 3 + 3);
    const ka = key(a[0], a[2]), kb = key(b[0], b[2]), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    count.set(k, (count.get(k) || 0) + 1);
    list.push([k, a, b]);
  }
  return list.filter(([k]) => count.get(k) === 1).map(([, a, b]) => [a, b]);
}

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roof a step under it */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  const R = house.roofs[part.roof];
  const y = roofY(R, x, z) ?? roofNear(R, x, z);
  return y - 0.06;
}
/** Parts that stand as volumes (walls and a roof): not the balcony stacks and the decks */
export const solid = (part) => !part.stack && !part.deck;
/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id: the parts' union at
 * the ground, its loops apart (a house's annex, a neighbour the batch holds) under their own id; none for a house
 * OpenStreetMap does not have (js/bedraweg.js gives it colliders of its own)
 */
export function groundOutlines(house) {
  if (!house.id) return new Map();
  const out = new Map([[house.id, [house.outline]]]);
  for (const id of house.also || []) out.set(id, []);
  for (const m of house.more || []) out.get(m.id).push(m.ring);
  return out;
}
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline, ...(house.more || []).map((m) => m.ring)];
/** Is a point inside one of the street's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => outlineRings(h).some((r) => pointInRing(r, x, z)) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of that part (its n leaving it:
 * over a lower part before it too)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4), i = onWall(F, F.len / 2, -0.4);
  const near = (r, p) => r.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.05);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const own = house.parts.filter((p) => solid(p) && near(p.ring, a) && near(p.ring, b)).sort((p, q) => partTop(house, q, ...m) - partTop(house, p, ...m));
  // (it faces out of the highest part it belongs to: that part not before it, a solid part behind it)
  const all = house.parts.filter(solid), top = own.length ? own[0] : null;
  const ahead = top ? pointInRing(top.ring, ...o) : false, behind = all.some((p) => pointInRing(p.ring, ...i));
  if (top && pointInRing(top.ring, ...i) && !ahead) return F;
  if (top && ahead && !pointInRing(top.ring, ...i)) return wallFrame(b, a);
  return behind && !ahead && !all.some((p) => p !== top && pointInRing(p.ring, ...o) && !pointInRing(p.ring, ...i) && partTop(house, p, ...o) > partTop(house, top || p, ...m)) ? F : wallFrame(b, a);
}

/** The camera spots for a look at the houses (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = { buendastrasse: [866, -5.6, -1150, 810, -3.5, -1158], dischmastrasse: [734, -5.5, -1138, 764, -4, -1111], bedraweg: [1123, 0, -1396, 1115, 0, -1358], buendaLift: [1124, -0.3, -1332.5, 1119, 0.3, -1356], buendaBay: [1131.5, -0.35, -1350.5, 1121.5, 0.3, -1355], stilli: [1636, 15.5, -1791, 1620, 13.5, -1843], stillistrasse: [1530, 6.5, -2045, 1550, 9, -2015] };

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
