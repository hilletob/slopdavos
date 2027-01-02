// The last four of the town's generic houses rebuilt by hand in one module (js/nachzuegler.js): the house Sonnenborn at
// Flüelastrasse 6 in Davos Dorf between the railway and the Flüelastrasse, the house Larix at Börtjistrasse 7b on the
// steep slope above Dorf, the house at Mattawaldstrasse 4 and the HCD training hall by the Eisstadion in Davos Platz (the
// Hockey Club Davos' closed timber hall of 2018 over the former outdoor rink). Pure data and frame maths, shared by the
// browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground,
// the pitched roofs its own triangles as the survey has them (to 0.1 m), heights in the world frame (y = m a.s.l. − 1558,
// js/davos-frame.js; x east, z south). Names and storeys from the Swiss building register.
// Photographs: a Mapillary street view of 2019 from the railway north-west of Sonnenborn: of the four views towards it one
// shows it (the house with the snowy saddle roof behind the goods hall's low annex, its name on the west wall); two show
// the flat-roofed house with the dark timber storeys at Flüelastrasse 4 north of it (w1527421796, by their bearing), one
// the Osterwalder goods hall. The training hall from web photographs of 2018 and later (the architects', the club's, the
// timber builder's): the short south-west wall with the emblem from the hard court, the canopy's wall along the running
// track, two aerial views (the PV on the roof, the canopy to the track, the hard court before the emblem's wall), the
// walls glowing at night; the Mapillary views of 2013 still showed the open roof that stood there before. Its north-east
// and north-west walls (their doors) and the rooftop units' places are guessed. The Börtjistrasse and the
// Mattawaldstrasse have no photograph of these houses: their looks are guessed in their streets' style.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], warmCream: [0.56, 0.52, 0.42], logs: [0.15, 0.078, 0.04], larch: [0.27, 0.13, 0.06]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
const DOOR = [0.22, 0.11, 0.05];

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's batches' centres, r 3), `floor` (its storeys'
 * grid: the ground floor's foot), `storey` (its storeys' height, the window grid scaled to it), `base` (how far down its
 * walls reach), `colour` (its render), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render
 * along its foot, m over the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed,
 * `railing` round a flat roof; { ring, roof: i } under its pitched roof `roofs[i]`), `roofs` ({ tris: [x, y, z] × 3 each,
 * the survey's own, skin: 'roof' (dark) or 'brown' }), `outline` (the parts' union at the ground: the player's walls,
 * js/landmarks.js), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]), `letters` ({ on, s, w, y0, y1, key }: a name from the atlas).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // Sonnenborn (Flüelastrasse 6, four storeys) under a saddle roof whose ridge runs north–south (ridge 12.2, eaves 8.8
    // on the west and 8.5 on the east; batch 6 of 11/1754/1024). The Mapillary view of 2019 from the railway to its
    // north-west shows its west wall over the goods hall's annex and its north gable: warm cream render, brown shutters
    // folded over wide windows, the name on a small white plate under the top storey's windows, a balcony of brown boards
    // at the south end; the east wall, the south gable's balconies and the door are guessed.
    id: 'w117012238', name: 'Sonnenborn (Flüelastrasse 6)',
    exclude: [{ x: 1010.3, z: -1630.1, r: 3 }],
    floor: -1.45, storey: 2.62, base: -2.4, colour: C.warmCream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[1003.7, -1625.1], [1016.2, -1624.2], [1016.9, -1635.0], [1004.4, -1635.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [1009.8, 12.2, -1624.7, 1010.5, 12.2, -1635.4, 1003.5, 8.8, -1636.9],
        [1003.5, 8.8, -1636.9, 1010.5, 12.2, -1635.4, 1010.5, 12.2, -1636.4],
        [1010.5, 12.2, -1636.4, 1010.5, 12.2, -1635.4, 1017.9, 8.5, -1635.9],
        [1010.5, 12.2, -1635.4, 1009.8, 12.2, -1624.7, 1017.9, 8.5, -1635.9],
        [1017.9, 8.5, -1635.9, 1009.8, 12.2, -1624.7, 1017.1, 8.5, -1623.2],
        [1017.1, 8.5, -1623.2, 1009.8, 12.2, -1624.7, 1009.7, 12.2, -1623.7],
        [1009.7, 12.2, -1623.7, 1009.8, 12.2, -1624.7, 1002.6, 8.8, -1624.1],
        [1009.8, 12.2, -1624.7, 1003.5, 8.8, -1636.9, 1002.6, 8.8, -1624.1]
      ]
    }],
    outline: [[1003.7, -1625.1], [1016.2, -1624.2], [1016.9, -1635.0], [1004.4, -1635.8]],
    balconies: [
      { on: [[1003.7, -1625.1], [1016.2, -1624.2]], s0: 1.0, s1: 11.5, floors: [3.79, 6.41], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[1004.4, -1635.8], [1003.7, -1625.1]], s: 8.0, w: 1.1, colour: DOOR }
    ],
    chimneys: [[1011.2, -1627.5, 12.9]],
    letters: [
      { on: [[1004.4, -1635.8], [1003.7, -1625.1]], s: 2.7, w: 1.5, y0: 6.2, y1: 6.58, key: 'sonnenborn' }
    ]
  },
  {
    // Larix (Börtjistrasse 7b, two storeys over the lane, four down the slope) under a saddle roof along the slope's fall
    // (ridge 94.9, eaves 93.0; batch 3 of 11/1749/1020). No photograph: white render, green shutters, a top storey and
    // gables of dark logs, balconies of boards on the valley gable to the south-east and a dark roof are guessed after
    // the chalets of the Börtjistrasse.
    id: 'w118240481', name: 'Larix (Börtjistrasse 7b)',
    exclude: [{ x: 114.2, z: -1169, r: 3 }],
    floor: 82.0, storey: 2.8, base: 81.0, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.4,
    timber: { from: 90.4, colour: C.logs },
    parts: [
      { ring: [[114.7, -1161.1], [122.1, -1166.9], [114.2, -1177.0], [106.2, -1171.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [109.5, 94.9, -1175.7, 110.1, 94.9, -1174.9, 114.5, 93.0, -1178.2],
        [110.1, 94.9, -1174.9, 118.5, 94.9, -1164.0, 114.5, 93.0, -1178.2],
        [114.5, 93.0, -1178.2, 118.5, 94.9, -1164.0, 123.5, 93.0, -1166.7],
        [123.5, 93.0, -1166.7, 118.5, 94.9, -1164.0, 119.2, 94.9, -1163.3],
        [119.2, 94.9, -1163.3, 118.5, 94.9, -1164.0, 114.5, 92.9, -1159.7],
        [118.5, 94.9, -1164.0, 110.1, 94.9, -1174.9, 114.5, 92.9, -1159.7],
        [114.5, 92.9, -1159.7, 110.1, 94.9, -1174.9, 104.8, 92.9, -1172.0],
        [110.1, 94.9, -1174.9, 109.5, 94.9, -1175.7, 104.8, 92.9, -1172.0]
      ]
    }],
    outline: [[114.7, -1161.1], [122.1, -1166.9], [114.2, -1177.0], [106.2, -1171.8]],
    balconies: [
      { on: [[114.7, -1161.1], [122.1, -1166.9]], s0: 0.6, s1: 8.8, floors: [87.6, 90.4], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[114.7, -1161.1], [122.1, -1166.9]], s: 7.4, w: 1.1, colour: DOOR }
    ],
    chimneys: [[115.7, -1168.9, 95.6]]
  },
  {
    // The house at Mattawaldstrasse 4 (three storeys) under a saddle roof (ridge 8.4, eaves 4.5–5.1; batch 1 of
    // 11/1755/1018) with a cross gable over a shallow bay to the road (batch 2), a higher wing on the west under a roof
    // of its own (ridge 8.5; batch 0) and a garage dug into the slope to the north under a terrace (2.58; batch 2 of
    // 11/1755/1019, which OpenStreetMap leaves out: it touches the house and is taken in). No photograph: white render,
    // brown shutters, gables and the wing's top storey of larch boards, balconies of boards on the south-west gable and a
    // brown roof are guessed after the houses of the Mattawaldstrasse.
    id: 'w127034460', name: 'the house at Mattawaldstrasse 4',
    exclude: [{ x: 1166.8, z: -1047.3, r: 3 }, { x: 1172.5, z: -1050.6, r: 3 }, { x: 1160.4, z: -1048.1, r: 3 }, { x: 1162, z: -1056.4, r: 3 }],
    floor: -3.9, storey: 2.85, base: -4.9, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 4.65, colour: C.larch },
    parts: [
      { ring: [[1166.7, -1039.7], [1170.0, -1043.3], [1170.8, -1042.6], [1174.4, -1046.7], [1168.8, -1051.7], [1165.6, -1054.5], [1165.2, -1054.8], [1162.7, -1052.0], [1162.4, -1044.5]], roof: 0 },
      { ring: [[1168.8, -1051.7], [1174.4, -1046.7], [1175.6, -1047.9], [1169.9, -1053.0]], roof: 0 },
      { ring: [[1158.5, -1044.1], [1162.4, -1044.5], [1162.7, -1052.0], [1157.9, -1051.6]], roof: 1 },
      { ring: [[1165.6, -1054.5], [1168.0, -1057.1], [1163.5, -1061.3], [1155.9, -1053.3], [1157.9, -1051.6], [1162.7, -1052.0], [1165.2, -1054.8]], top: 2.58, railing: [0.14, 0.072, 0.038] }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        // (the main roof, batch 1)
        [1157.8, 5.8, -1048.0, 1158.3, 6.1, -1047.5, 1158.2, 5.8, -1048.5],
        [1170.0, 5.0, -1041.9, 1162.6, 8.4, -1044.3, 1166.7, 5.1, -1038.2],
        [1166.7, 5.1, -1038.2, 1162.6, 8.4, -1044.3, 1161.9, 8.4, -1043.5],
        [1158.6, 6.3, -1047.1, 1161.9, 8.4, -1043.5, 1159.5, 6.4, -1047.6],
        [1161.9, 8.4, -1043.5, 1162.6, 8.4, -1044.3, 1159.5, 6.4, -1047.6],
        [1159.5, 6.4, -1047.6, 1162.6, 8.4, -1044.3, 1162.0, 6.8, -1049.1],
        [1162.6, 8.4, -1044.3, 1169.0, 8.4, -1051.5, 1162.0, 6.8, -1049.1],
        [1162.0, 6.8, -1049.1, 1169.0, 8.4, -1051.5, 1161.9, 6.2, -1051.1],
        [1161.9, 6.2, -1051.1, 1169.0, 8.4, -1051.5, 1161.8, 5.9, -1052.0],
        [1161.3, 5.8, -1051.9, 1161.8, 5.9, -1052.0, 1165.1, 5.8, -1056.3],
        [1161.8, 5.9, -1052.0, 1169.0, 8.4, -1051.5, 1165.1, 5.8, -1056.3],
        [1165.1, 5.8, -1056.3, 1169.0, 8.4, -1051.5, 1169.7, 8.4, -1052.2],
        [1169.7, 8.4, -1052.2, 1169.0, 8.4, -1051.5, 1172.4, 6.7, -1049.8],
        [1172.4, 6.7, -1049.8, 1169.0, 8.4, -1051.5, 1171.7, 6.7, -1049.0],
        [1169.0, 8.4, -1051.5, 1162.6, 8.4, -1044.3, 1171.7, 6.7, -1049.0],
        [1162.6, 8.4, -1044.3, 1170.0, 5.0, -1041.9, 1171.7, 6.7, -1049.0],
        [1171.7, 6.7, -1049.0, 1170.0, 5.0, -1041.9, 1174.4, 5.0, -1046.7],
        [1175.1, 5.0, -1047.4, 1174.4, 5.0, -1046.7, 1175.8, 4.5, -1046.7],
        [1175.8, 4.5, -1046.7, 1174.4, 5.0, -1046.7, 1170.9, 4.5, -1041.2],
        [1174.4, 5.0, -1046.7, 1170.0, 5.0, -1041.9, 1170.9, 4.5, -1041.2],
        // (the cross gable over the bay, batch 2)
        [1175.8, 4.5, -1046.7, 1177.0, 4.5, -1048.0, 1175.1, 5.0, -1047.4],
        [1177.0, 4.5, -1048.0, 1173.6, 6.7, -1051.1, 1175.1, 5.0, -1047.4],
        [1173.6, 6.7, -1051.1, 1172.9, 6.7, -1050.3, 1175.1, 5.0, -1047.4],
        [1172.9, 6.7, -1050.3, 1172.4, 6.7, -1049.8, 1175.1, 5.0, -1047.4],
        [1175.1, 5.0, -1047.4, 1172.4, 6.7, -1049.8, 1174.4, 5.0, -1046.7],
        [1174.4, 5.0, -1046.7, 1172.4, 6.7, -1049.8, 1171.7, 6.7, -1049.0],
        [1171.7, 6.7, -1049.0, 1172.4, 6.7, -1049.8, 1168.8, 4.9, -1051.7],
        [1172.4, 6.7, -1049.8, 1172.9, 6.7, -1050.3, 1168.8, 4.9, -1051.7],
        [1172.9, 6.7, -1050.3, 1173.6, 6.7, -1051.1, 1168.8, 4.9, -1051.7],
        [1168.0, 4.5, -1052.3, 1168.8, 4.9, -1051.7, 1169.8, 4.5, -1054.4],
        [1168.8, 4.9, -1051.7, 1173.6, 6.7, -1051.1, 1169.8, 4.5, -1054.4]
      ]
    }, {
      // (the west wing, batch 0)
      skin: 'brown',
      tris: [
        [1161.9, 7.9, -1051.1, 1158.2, 8.5, -1048.8, 1162.0, 8.5, -1049.1],
        [1162.0, 8.5, -1049.1, 1158.2, 8.5, -1048.8, 1159.5, 8.2, -1047.6],
        [1163.2, 6.9, -1043.5, 1162.4, 7.2, -1044.4, 1157.6, 6.9, -1043.0],
        [1162.4, 7.2, -1044.4, 1159.5, 8.2, -1047.6, 1157.6, 6.9, -1043.0],
        [1157.6, 6.9, -1043.0, 1159.5, 8.2, -1047.6, 1157.2, 8.5, -1048.7],
        [1159.5, 8.2, -1047.6, 1158.2, 8.5, -1048.8, 1157.2, 8.5, -1048.7],
        [1157.2, 8.5, -1048.7, 1158.2, 8.5, -1048.8, 1156.8, 7.3, -1052.5],
        [1158.2, 8.5, -1048.8, 1161.9, 7.9, -1051.1, 1156.8, 7.3, -1052.5],
        [1161.9, 7.9, -1051.1, 1162.7, 7.7, -1052.0, 1156.8, 7.3, -1052.5],
        [1162.7, 7.7, -1052.0, 1163.7, 7.3, -1053.1, 1156.8, 7.3, -1052.5]
      ]
    }],
    outline: [[1158.5, -1044.1], [1162.4, -1044.5], [1166.7, -1039.7], [1170.0, -1043.3], [1170.8, -1042.6], [1174.4, -1046.7], [1175.6, -1047.9],
      [1169.9, -1053.0], [1168.8, -1051.7], [1165.6, -1054.5], [1168.0, -1057.1], [1163.5, -1061.3], [1155.9, -1053.3], [1157.9, -1051.6]],
    balconies: [
      { on: [[1162.4, -1044.5], [1166.7, -1039.7]], s0: 0.5, s1: 5.9, floors: [-1.05, 1.8], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[1175.6, -1047.9], [1169.9, -1053.0]], s: 3.8, w: 1.1, colour: DOOR },
      { on: [[1168.0, -1057.1], [1163.5, -1061.3]], s: 3.1, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  }
];
lowerHouses('nachzuegler', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

// --- The HCD training hall ------------------------------------------------------------------------------------------------
// The Hockey Club Davos' training hall by the Eisstadion (2018, timber, Fanzun / Künzli Holz; over the former outdoor rink;
// batch 3 of 11/1746/1011, about 2,900 m² at the ground): a flat box, its walls on the survey's outline at the ground
// (closed, of opal polycarbonate behind a black frame of diagonals, a continuous zig-zag of `vees` V's on each wall), the
// flat roof at −10.3 (swissSURFACE3D; the buildings' model has −7.6) on its roof outline (an overhang of a metre) behind a dark fascia `fascia` m deep, PV on
// the roof. Its walls in hallWalls()' order (outwardRing of `ground`): 0 the long south-east wall to the sports ground's
// running track, 1 the short north-east wall to the Eisstadion, 2 the long north-west wall to the Eisbahnstrasse, 3 the
// short south-west wall to the red hard court. The canopy: on wall 0 (the track's side, as the aerial photographs show it)
// the roof reaches `depth` + `over` m out of the wall on a row of posts, one under each V's top; a timber deck along the
// foot of walls 0 and 3 (`deck`); white double doors (`doors`: [wall, s]); the club's emblem high on wall 3 near its
// south end (`emblem`: its middle `below` m under the fascia's foot).
export const HALL = {
  id: 'w37221743', name: 'the HCD training hall',
  exclude: [{ x: -298.2, z: -242.4, r: 3 }],
  roof: [[-295.9, -282.8], [-337.0, -230.8], [-300.5, -201.9], [-259.3, -253.8]],
  ground: [[-300.7, -203.3], [-260.8, -253.7], [-295.7, -281.4], [-335.6, -231.0]],
  top: -10.3, fascia: 0.9,
  vees: [10, 7, 10, 7], member: 0.42, proud: 0.32,
  canopy: { wall: 0, depth: 2.9, over: 0.35, post: 0.36 },
  deck: [{ wall: 0, depth: 2.5, h: 0.42 }, { wall: 3, depth: 1.5, h: 0.42 }],
  door: { w: 2.4, h: 3.0 },
  doors: [[0, 12.9], [0, 32.2], [0, 51.4], [1, 22.3], [2, 19.3], [2, 45.0], [3, 1.9], [3, 12.7], [3, 31.9], [3, 42.7]],
  emblem: { wall: 3, s: 41.4, r: 1.55, below: 3.6 }
};
/** The training hall's walls at the ground, each a frame facing out (the order of HALL's comment) */
export function hallWalls() {
  const R = outwardRing(HALL.ground);
  return R.map((a, i) => wallFrame(a, R[(i + 1) % R.length]));
}
/** The roof's outline with the canopy: the survey's roof, its corners beyond the canopy's wall moved out to its edge */
export function hallRoof() {
  const F = hallWalls()[HALL.canopy.wall], D = HALL.canopy.depth + HALL.canopy.over;
  return outwardRing(HALL.roof).map(([x, z]) => {
    const d = (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1];
    return d > -5 ? [x + F.n[0] * (D - d), z + F.n[1] * (D - d)] : [x, z];
  });
}
/** The canopy's posts: [x, z] of each post's middle, one under each top of the canopy wall's zig-zag, from its left end */
export function hallPosts() {
  const F = hallWalls()[HALL.canopy.wall], n = HALL.vees[HALL.canopy.wall], out = [];
  for (let k = 0; k <= n; k++) out.push(onWall(F, (F.len * k) / n, HALL.canopy.depth));
  return out;
}
/** The roof's underside: the fascia's foot */
export const hallSoffit = () => HALL.top - HALL.fascia;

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
/** Parts that stand as volumes (walls and a roof) */
export const solid = (part) => !part.stack && !part.deck;
/** The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id: the parts' union */
export function groundOutlines(house) {
  return new Map([[house.id, [house.outline]]]);
}
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline];
/** Is a point inside one of the houses or the training hall, or on one of the hall's canopy posts (within a metre)? */
export const insideQuarter = (x, z) => HOUSES.some((h) => outlineRings(h).some((r) => pointInRing(r, x, z)) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)))
  || pointInRing(HALL.ground, x, z) || hallPosts().some(([px, pz]) => Math.hypot(px - x, pz - z) < 1);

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
export const VIEWS = {
  // on the railway north-west of Sonnenborn where the street view was taken, looking at its west wall and north gable
  sonnenborn: [964, 3.3, -1653, 1009, 6, -1630],
  // south-east of Sonnenborn, looking at its south gable's balconies and the east wall
  sonnenbornSouth: [1030, 0, -1606, 1010, 5, -1630],
  // on the lane below Larix, looking up the slope at its valley gable
  larix: [126.5, 82.2, -1150.6, 114, 88, -1169],
  // down the slope north-east of Larix, looking at its long north-east wall
  larixNorthEast: [140, 80.8, -1176, 114, 88, -1169],
  // on the Mattawaldstrasse north-east of Mattawaldstrasse 4, looking at the bay's door, the garage and the terrace
  mattawald: [1181, -2.2, -1060, 1166, 1, -1049],
  // south of Mattawaldstrasse 4, looking at its balconies on the south-west gable and the west wing
  mattawaldSouth: [1155, -3.1, -1030, 1165, 1, -1048],
  // on the sports ground's turf by the running track south-east of the HCD training hall, looking along the canopy
  hcdTrack: [-259, -19.6, -192, -281, -15, -228],
  // on the red hard court south-west of the training hall, looking at its short wall with the emblem
  hcdEmblem: [-325, -19.6, -178, -312, -15, -212],
  // high over the sports ground to the south-east: the roof's PV, the canopy, the Eisstadion behind
  hcdAbove: [-200, 40, -120, -298, -14, -242]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
