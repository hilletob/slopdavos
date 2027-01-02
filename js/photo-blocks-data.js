// The larger flat-roofed houses built after photographs (js/photo-blocks.js), those the town still had as grey boxes or
// not at all. Pure data and frame maths, shared by the browser module, the tests and the tools.
//
// Sources: outlines from OpenStreetMap and, for the two sanatoria and the Davoserhof, from the surface model swissSURFACE3D
// of 2020, which gives their roofs too (heights in the world frame, y = m a.s.l. − 1558, js/davos-frame.js). What was built
// later has no measured roof: its height is its storeys' (the building register, GWR) over the ground. The roofs' kind from
// swisstopo's aerial picture (SWISSIMAGE, seen in December 2026). The looks after photographs found by a picture search:
// - the Höhenklinik (Queen Alexandra Sanatorium, 1909; Pfleghard & Haefeli): the Bündner Heimatschutz' pictures from the
//   south and from the air: ochre render, loggias with brown parapets between white slabs, arched windows at the foot;
// - the Höhenklinik Valbella: the Südostschweiz' and an urbex site's: white, open loggias with beige parapets, a stair
//   tower with dark red panels. Its back is guessed;
// - the cantonal bank's seat of 2021 (Jüngling & Hagmann): its own and the builder's pictures from all sides;
// - the Hotel Davoserhof, Berglistutz 2: Mapillary's street views of 2013 from all sides (CC BY-SA);
// - Casa Alberti (Grüenibachweg): the builder's; Edenstrasse 5: the letting agent's drawing.
// The other blocks have no photograph: render, dark window frames and balconies in the manner of their year.
import { groundHeight } from './terrain.js';
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, wallFrame, onWall, pointInRing };

const WHITE = [0.6, 0.6, 0.575], CREAM = [0.62, 0.58, 0.48], OCHRE = [0.56, 0.39, 0.19], DARK = [0.06, 0.062, 0.066], BROWN = [0.11, 0.055, 0.032];
const LARCH = [0.4, 0.25, 0.12], GREY = [0.3, 0.3, 0.29], CONCRETE = [0.36, 0.355, 0.335], PANEL = [0.36, 0.4, 0.43], TIMBER = [0.2, 0.12, 0.07];
// a row of windows: w wide, lo to hi over the storey's foot, one every `step` m
const win = (w, step, frame = DARK, lo = 0.85, hi = 2.3, more = {}) => ({ w, step, frame, lo, hi, ...more });
// the balconies of the flats of the 2020s: at both ends of a wall, or along its middle
const bars = { depth: 1.9, bay: 1.9, win: 1.5, slab: [0.45, 0.45, 0.43], rail: [0.3, 0.31, 0.31], post: [0.42, 0.42, 0.41], frame: DARK, toGround: true };
const ends = (w = 3.9) => [{ ...bars, s0: 0.3, s1: w }, { ...bars, s0: -w, s1: -0.3 }];
const along = (s0, s1, more = {}) => ({ ...bars, s0, s1, ...more });

const sun = { depth: 1.5, bay: 3.35, win: 1.9, slab: [0.58, 0.56, 0.5], parapet: [0.17, 0.065, 0.04], high: 0.85, post: [0.55, 0.5, 0.4], thick: 0.11, posts: 3.35, frame: [0.3, 0.17, 0.08] };
const TSH_WIN = win(1.25, 3.35, [0.3, 0.17, 0.08], 0.85, 2.35);
const VAL_LOGGIA = { depth: 1.7, bay: 3.5, win: 2.4, slab: [0.56, 0.55, 0.52], parapet: [0.56, 0.47, 0.34], high: 0.95, post: WHITE, thick: 0.08, posts: 3.5, frame: [0.4, 0.4, 0.39], back: [0.17, 0.165, 0.155] };
const VAL_WIN = win(2.0, 3.5, [0.5, 0.5, 0.48], 0.8, 2.4);

export const BLOCK_SITES = {
  tsh: {
    name: 'Höhenklinik Grüeni', roof: [0.27, 0.23, 0.18],
    houses: [{
      ids: ['w127671920'], exclude: [{ x: -1353, z: 419, r: 28 }],
      style: { colour: OCHRE, win: TSH_WIN, plinth: [0.8, [0.33, 0.3, 0.25]] },
      parts: [
        // the two long houses that meet at an angle, their loggias to the sun; the ground falls to the valley
        { ring: [[-1397.3, 428], [-1395.7, 440.3], [-1367.5, 437], [-1367.2, 421.3], [-1380.2, 422.3], [-1379.1, 428]], top: 138.6, floor: 112.0, storey: 3.3, roof: { out: 0.9, edge: [0.5, 0.48, 0.43], thick: 0.25 }, walls: { 1: { loggia: sun } } },
        { ring: [[-1367.5, 437], [-1347.9, 440.2], [-1345.6, 421.7], [-1367.2, 421.3]], top: 137.7, floor: 112.0, storey: 3.3, roof: { out: 0.9, edge: [0.5, 0.48, 0.43], thick: 0.25 }, walls: { 0: { loggia: sun } } },
        { ring: [[-1347.9, 440.2], [-1319.2, 456], [-1310.8, 438.9], [-1345.6, 421.7]], top: 135.1, floor: 112.0, storey: 3.3, roof: { out: 0.9, edge: [0.5, 0.48, 0.43], thick: 0.25 },
          walls: { 0: { loggia: { ...sun, min: 5.2 }, win: win(1.7, 3.35, [0.3, 0.17, 0.08], 0.6, 2.5) }, 1: { loggia: { ...sun, s0: 3, s1: -3, min: 5.2 } } } },
        // the top storeys set back, of brown boards, and the lift's tower
        { above: true, ring: [[-1343.8, 434.2], [-1339.3, 428.2], [-1314.3, 441.2], [-1317.3, 449.7], [-1328.8, 444.7]], top: 138.7, floor: 135.1, storey: 3.3, style: { colour: [0.26, 0.12, 0.065], plinth: null }, roof: { out: 0.7, edge: [0.3, 0.2, 0.13], thick: 0.2 } },
        { above: true, ring: [[-1339.3, 425.7], [-1329.8, 430.2], [-1332.3, 434.7], [-1341.6, 430.2]], top: 142.3, floor: 138.7, storey: 3.3, style: { win: null, plinth: null }, roof: { out: 0.5 } },
        { above: true, ring: [[-1358.8, 420.7], [-1350.8, 421.6], [-1351.3, 428.2], [-1358.8, 427]], top: 140.6, floor: 137.7, storey: 3, style: { win: null, plinth: null } },
        // behind them the kitchens' wing, the low links, the hall and the staff's house
        { ring: [[-1382.8, 396.7], [-1371.8, 395.2], [-1368.8, 421.2], [-1380.3, 422.2]], top: 128.5, floor: 121.8, storey: 3.2 },
        { ring: [[-1369.3, 407.7], [-1355.3, 409.2], [-1356.8, 422.2], [-1367.8, 420.2]], top: 125.3, floor: 122, storey: 3.2 },
        { ring: [[-1356.4, 388.2], [-1344.8, 397.7], [-1352.8, 408.2], [-1363.3, 398.7]], top: 134.8, floor: 121.8, storey: 3.2, roof: { out: 0.8, edge: [0.4, 0.33, 0.25] } },
        { ring: [[-1344.8, 397.7], [-1322.4, 414.6], [-1325.8, 421.7], [-1337.3, 423.2], [-1346.8, 415.2], [-1344.3, 408.2], [-1349.3, 404.7]], top: 128.6, floor: 118.7, storey: 3.3 },
        { ring: [[-1314.8, 419.7], [-1307.8, 423.7], [-1310.7, 429.6], [-1306.7, 432.2], [-1310.8, 439.2], [-1322.8, 432.7]], top: 125.4, floor: 115.2, storey: 3.3 },
        { ring: [[-1332.3, 424.2], [-1323.8, 417.7], [-1316.3, 422.2], [-1322.8, 432.7], [-1326.3, 434.7]], top: 122.2, floor: 118.6, storey: 3.3 },
        // the pavilion of the approach before the bend
        { ring: [[-1373.8, 438.4], [-1367.5, 437.2], [-1355, 439.3], [-1355.3, 442.9], [-1373.3, 440.9]], top: 122.0, floor: 118.4, storey: 3.2, style: { colour: [0.3, 0.2, 0.12], win: win(2.4, 2.8, [0.35, 0.3, 0.24], 0.5, 2.5) }, roof: { out: 0.5, edge: [0.3, 0.22, 0.15] } }
      ]
    }]
  },
  valbella: {
    name: 'Höhenklinik Valbella', roof: [0.29, 0.285, 0.27],
    houses: [{
      ids: ['w127034300'], exclude: [{ x: 1222, z: -1108, r: 22 }],
      style: { colour: WHITE, win: VAL_WIN, plinth: [0.7, CONCRETE] },
      parts: [
        { ring: [[1196.6, -1154.2], [1208.9, -1138.6], [1205.3, -1133.9], [1209.6, -1129.4], [1203.1, -1122.9], [1208.3, -1115.6], [1203.3, -1109.6], [1186.3, -1126.8], [1196.3, -1138.2], [1187.9, -1147.6]], top: 34.6, floor: 11.0, storey: 3.35,
          walls: { 6: { loggia: { ...VAL_LOGGIA, floors: [2, 3, 4, 5, 6] }, win: win(2.6, 3.5, [0.5, 0.5, 0.48], 0.6, 2.5) } } },
        { ring: [[1209.6, -1129.4], [1234.9, -1107.2], [1228.3, -1099.4], [1218.1, -1108.9], [1212.6, -1102.4], [1210.1, -1099.9], [1201.7, -1107.9], [1208.3, -1115.6], [1203.1, -1122.9]], top: 37.1, floor: 11.0, storey: 3.35,
          walls: { 5: { win: null, ribbons: [{ s0: 0.8, s1: -2.6, floors: [1, 2, 3, 4, 5, 6], panel: [0.13, 0.028, 0.022] }] }, 0: { win: VAL_WIN } } },
        { ring: [[1218.1, -1108.9], [1228.3, -1099.4], [1232.1, -1104.4], [1242.1, -1094.9], [1248.1, -1091.4], [1255.8, -1084.3], [1246.2, -1073], [1243.7, -1071.4], [1212.6, -1102.3]], top: 34.0, floor: 10.6, storey: 3.35,
          walls: { 7: { loggia: { ...VAL_LOGGIA, floors: [3, 4, 5, 6] }, bands: [[14.3, 17.2, [0.52, 0.42, 0.3]]], win: win(2.9, 3.5, [0.55, 0.55, 0.53], 0.5, 2.6, { floors: [2] }) }, 5: { win: VAL_WIN } } },
        // the lift's housing, and behind the house the hall and the low links to the slope
        { above: true, ring: [[1209.6, -1122.6], [1214.8, -1118.6], [1211.8, -1115.2], [1206.8, -1119.4]], top: 39.6, floor: 37.1, storey: 3, style: { win: null, plinth: null } },
        { ring: [[1227.1, -1137.4], [1240.4, -1123.2], [1235.1, -1117.4], [1230.1, -1112.4], [1216.1, -1125.4]], top: 26.7, floor: 16.3, storey: 3.35 },
        { ring: [[1234.9, -1115.9], [1247.4, -1098.4], [1242.1, -1094.9], [1232.6, -1104.2], [1234.9, -1107.2]], top: 22.2, floor: 15.2, storey: 3.35 }
      ]
    }]
  },
  gkb: {
    name: 'Graubündner Kantonalbank', roof: [0.3, 0.3, 0.29], glass: [0.075, 0.09, 0.1],
    atlas: { size: [1024, 128], cells: { name: [0, 0, 1024, 128] }, text: { name: { say: 'Graubündner Kantonalbank', ink: '#26313c', font: 'bold 80px Helvetica, Arial, sans-serif' } } },
    houses: [{
      ids: ['w123380404', 'w1529620016'], exclude: [{ x: -586, z: -37.6, r: 3 }, { x: -568, z: -38.2, r: 3 }],
      // (OpenStreetMap's footprint holds the Arkaden's south wing too, which brings no walls of its own)
      outlines: [
        [[-586.4, -24.6], [-599, -28.2], [-592.6, -50.3], [-573, -44.6], [-554, -38.5], [-555.8, -28.4], [-576.4, -32.9]],
        [[-590.8, -49.8], [-573, -44.6], [-569.8, -57.6], [-587.3, -62.4]]
      ],
      style: { colour: [0.63, 0.63, 0.61], win: win(1.15, 3.1, DARK, 0.6, 2.35, { panes: 1 }) },
      parts: [
        { ring: [[-586.4, -24.6], [-599, -28.2], [-592.6, -50.3], [-573, -44.6], [-576.4, -32.9]], top: 15.8, floor: -1.6, first: 4.6, storey: 3.1, below: 2,
          roof: { out: 1.5, thick: 0.22, edge: [0.5, 0.51, 0.51], soffit: [0.44, 0.45, 0.45], solar: true },
          walls: {
            // the Promenade: glazed corners, the hall's tall window, the first storey a shade darker
            1: { bands: [[-9, 2.9, [0.43, 0.425, 0.405]]], win: win(1.15, 3.3, DARK, 0.6, 2.35, { panes: 1, floors: [1, 2, 3, 4] }), ribbons: [{ s0: 0.15, s1: 4.6, floors: [1, 2, 3, 4], panel: PANEL }, { s0: -4.6, s1: -0.15, floors: [1, 2, 3, 4], panel: PANEL }],
              doors: [{ s: 12.2, w: 3.4, h: 3.4, canopy: 1.1 }, { s: 18.6, w: 1.8, h: 2.5 }] },
            0: { bands: [[-9, 2.9, [0.43, 0.425, 0.405]]], ribbons: [{ s0: -4.8, s1: -0.15, floors: [1, 2, 3, 4], panel: PANEL }], letters: [{ key: 'name', s: 7.4, w: 9.4, y0: 1.65, y1: 2.8, o: 0.05 }] },
            // to the Arkadenplatz bands of windows under pale blue panels
            2: { win: null, ribbons: [{ s0: 1.2, s1: -0.2, floors: [2, 3, 4], panel: [0.45, 0.5, 0.54] }] }
          } },
        { ring: [[-573, -44.6], [-554, -38.5], [-555.8, -28.4], [-576.4, -32.9]], top: 14.7, floor: -1.6, first: 4.6, storey: 3.1, below: 2, roof: { out: 0.3, edge: [0.5, 0.51, 0.51], solar: true },
          walls: {
            0: { win: null, ribbons: [{ s0: 0.2, s1: -5, floors: [2, 3, 4], panel: [0.45, 0.5, 0.54] }] },
            2: { loggia: { ...bars, depth: 1.5, bay: 2.6, win: 2, s0: 0.3, s1: -5.5, floors: [1, 2, 3, 4], rail: null, parapet: PANEL, slab: [0.5, 0.5, 0.49], post: null } }
          } }
      ]
    }]
  },
  davoserhof: {
    name: 'Hotel Davoserhof', roof: [0.2, 0.19, 0.18],
    atlas: { size: [1024, 384], cells: { hotel: [0, 0, 1024, 256], huesli: [0, 256, 1024, 128] }, text: { huesli: { say: 'DAVOSER HÜSLI', ink: '#c9c4b6', font: 'bold 92px "Courier New", monospace' }, hotel: { say: 'Hotel Davoserhof', ink: '#e8b92c', font: 'bold 122px Georgia, "Times New Roman", serif' } } },
    houses: [{
      ids: ['w457694786'], exclude: [{ x: -598, z: 298, r: 12 }],
      style: { colour: [0.61, 0.43, 0.19], plinth: [0.9, [0.3, 0.15, 0.09]], win: win(1.05, 3.05, BROWN, 0.8, 2.25, { surround: [0.6, 0.58, 0.52] }) },
      parts: [
        // four storeys: yellow fields between white corners, a white belt under the third storey, windows in dark brown
        { ring: [[-592.1, 283.4], [-581.6, 293.9], [-599.4, 310.1], [-608.9, 300.2]], top: 7.3, floor: -4.1, storey: 2.8, below: 1, roof: { out: 0.75, thick: 0.3, edge: [0.13, 0.07, 0.045], soffit: [0.3, 0.2, 0.13] },
          style: { bands: [[1.15, 1.85, WHITE], [6.6, 7.2, [0.55, 0.42, 0.24]], [-12, 7.2, WHITE, 0, 0.85, 0.012], [-12, 7.2, WHITE, -0.85, 0, 0.012]] },
          walls: {
            3: { bands: [[1.15, 1.85, WHITE], [-12, 7.2, WHITE, 0, 0.85, 0.012], [-12, 7.2, WHITE, -0.85, 0, 0.012], [-12, 7.2, WHITE, 9.8, 14.2, 0.012]], letters: [{ key: 'hotel', s: 12, w: 7.6, y0: 7.7, y1: 9.6, o: 0.3 }] },
            2: { doors: [{ s: 4.4, w: 1.8, h: 2.2, colour: [0.16, 0.04, 0.025], frame: BROWN }] },
            1: { loggia: { depth: 1.0, bay: 2, win: 1.2, slab: BROWN, parapet: BROWN, high: 0.9, frame: BROWN, floors: [2], s0: 4, s1: 6.4 } }
          } },
        // the bar's porch on the street, white under a brown roof edge
        { ring: [[-611.6, 294.3], [-605.7, 288.6], [-604.5, 289.8], [-601.2, 286.7], [-598.4, 289.5], [-607.4, 298.7]], top: -0.5, floor: -4.0, storey: 3, style: { colour: WHITE, win: win(1.2, 2.4, BROWN, 0.85, 2.1) }, roof: { out: 0.6, thick: 0.3, edge: [0.13, 0.07, 0.045] } },
        // the glazed terrace over its rubble wall
        { ring: [[-588.3, 301.8], [-586.5, 303.6], [-595.4, 312.1], [-598.3, 309]], top: -1.6, floor: -4.4, storey: 2.6, style: { colour: [0.23, 0.17, 0.14], win: null, ribbons: [{ s0: 0.05, s1: -0.05, floors: [0], panel: [0.2, 0.19, 0.15], lo: 0.5, hi: 2.45 }] }, roof: { out: 0.15, edge: [0.2, 0.19, 0.15] } }
      ]
    }, {
      // the Davoser Hüsli below it, Berglistutz 6: dark logs and a whitewashed corner to the street, its name in the gable
      // (Mapillary 2013 shows this end only, the rest is guessed), two storeys down the slope on a white foot
      ids: ['w457694790'], exclude: [{ x: -581.3, z: 319.4, r: 4 }],
      style: { colour: [0.13, 0.068, 0.036], win: win(0.95, 2.6, WHITE, 0.95, 2.05), bands: [[-20, -10.3, WHITE]] },
      parts: [{ ring: [[-584.5, 311.4], [-572.5, 320.4], [-577.9, 327.6], [-589.9, 318.5]], top: -7.2, floor: -12.9, storey: 2.7, gable: 2.1,
        walls: { 3: { bands: [[-20, -10.3, WHITE], [-20, -7.2, WHITE, 0, 2.6]], letters: [{ key: 'huesli', s: 4.6, w: 4.2, y0: -7.0, y1: -6.45, o: 0.05 }] } } }]
    }]
  },
  alberti: {
    name: 'Casa Alberti', roof: [0.27, 0.17, 0.1],
    houses: [
      { ids: ['w1425309932'], style: { colour: CREAM, win: win(1.5, 3.0) }, parts: [{ ring: [[-1118.2, 726.4], [-1100.8, 744.8], [-1105.9, 749.7], [-1114.7, 744.9], [-1127.6, 747.3], [-1133.4, 740.9]], top: 7.2, floor: -1.9, storey: 2.9, roof: { out: 0.7, thick: 0.2 }, walls: { 2: { loggia: along(0.4, 4.4) }, 3: { loggia: ends(4.2) }, 1: { loggia: along(0.3, 4) } } }] },
      { ids: ['w1425309931'], style: { colour: CREAM, win: win(1.5, 3.0) }, parts: [{ ring: [[-1131.2, 722.3], [-1142.9, 742.4], [-1160.5, 732.3], [-1155.8, 724.2], [-1150.9, 727], [-1147, 720.2], [-1143, 722.6], [-1139.9, 717.2]], top: 13.4, floor: 1.4, storey: 2.9, roof: { out: 0.7, thick: 0.2 }, walls: { 0: { loggia: ends(4.4) }, 1: { loggia: ends(4.4) } } }] },
      { ids: ['w1425309930'], style: { colour: CREAM, win: win(1.5, 3.0) }, parts: [{ ring: [[-1166.5, 741.2], [-1161.3, 744.1], [-1160.8, 743.2], [-1151, 748.6], [-1154.7, 755.2], [-1159.8, 752.4], [-1165.3, 762.3], [-1177, 755.9], [-1170.8, 744.7], [-1169, 745.6]], top: 14.2, floor: 2.2, storey: 2.9, roof: { out: 0.7, thick: 0.2 }, walls: { 5: { loggia: along(-4.4, -0.3) }, 6: { loggia: ends(4.4) }, 3: { loggia: along(0.4, 4) } } }] },
      { ids: ['w1554233225'], style: { colour: CONCRETE }, parts: [{ ring: [[-1171.4, 785.5], [-1165.6, 788.5], [-1171.8, 800.5], [-1177.6, 797.5]], top: 6.2, floor: 3.4, storey: 2.8, walls: { 0: { doors: [{ s: 3.2, w: 4.6, h: 2.2, colour: [0.25, 0.26, 0.26] }] } } }] },
      // the four on the slope: in the register since 2025, in the aerial picture still a meadow; looks as below
      ...[['w1531361339', [[-1240.5, 821.2], [-1246.8, 833.5], [-1234.6, 839.7], [-1228.2, 827.4]], 13.2, 4], ['w1531361338', [[-1259.4, 858.3], [-1254.7, 850.8], [-1247.2, 855.5], [-1252, 863]], 15.6, 4],
        ['w1531361340', [[-1282.6, 888.2], [-1271, 875.6], [-1263.8, 882.2], [-1275.4, 894.8]], 17, 4], ['w1531361341', [[-1261.5, 903.3], [-1253.6, 891.6], [-1245.3, 897.2], [-1253.2, 908.9]], 6, 5]].map(([id, ring, floor, n]) => (
        { ids: [id], style: { colour: CREAM, win: win(1.4, 2.9) }, parts: [{ ring, top: floor + n * 2.9 + 0.4, floor, storey: 2.9, roof: { out: 0.6, thick: 0.2 }, walls: { [id === 'w1531361338' ? 2 : id === 'w1531361341' ? 2 : id === 'w1531361340' ? 2 : 2]: { loggia: ends(3.4) } } }] })),
      { ids: ['w1530262371'], style: { colour: WHITE, win: win(1.1, 2.6) }, parts: [{ ring: [[-1233.6, 905.1], [-1232.1, 897.5], [-1224.4, 900.8], [-1225.5, 905.8]], top: 3.2, floor: -0.9, storey: 2.8, roof: { edge: DARK, out: 0.4 } }] }
    ]
  },
  platz: {
    name: 'Neubauten Platz', roof: [0.27, 0.27, 0.26],
    houses: [
      // Skistrasse 10, of 2025 (the register: five storeys): five sides under a roof with its lift and stair in the middle,
      // a terrace to the north-west a storey lower, a low wing to the east. No photograph: looks as below
      { ids: ['w124795041'], exclude: [{ x: -284.2, z: 301.7, r: 3 }, { x: -292.2, z: 307.4, r: 3 }, { x: -282.5, z: 300.3, r: 3 }], style: { colour: [0.56, 0.55, 0.51], win: win(1.5, 3.1) },
        outlines: [[[-282.8, 287.8], [-276, 292.4], [-272.4, 287.8], [-259, 301.1], [-268.3, 314.9], [-271.1, 313], [-274.6, 317.3], [-278.5, 315.8], [-280.8, 318.3], [-292.9, 310.2], [-290.3, 304.7], [-295.1, 300.3]]],
        parts: [
          { ring: [[-281.5, 291.7], [-276.2, 293.3], [-265.6, 304.3], [-271.1, 313], [-274.6, 317.3], [-278.5, 315.8], [-280.8, 318.3], [-292.9, 310.2], [-290.3, 304.7]], top: -2.4, floor: -17.2, storey: 2.9, below: 1, roof: { out: 0.25, thick: 0.35 }, walls: { 6: { loggia: along(0.6, -0.6, { bay: 3.4, win: 2.6, posts: 6.5, depth: 1.9 }) }, 2: { loggia: along(0.6, -0.6, { bay: 3.4, win: 2.6, posts: 5, depth: 1.9 }) } } },
          { ring: [[-282.8, 287.8], [-276, 292.4], [-276.2, 293.3], [-281.5, 291.7], [-290.3, 304.7], [-295.1, 300.3]], top: -5.3, floor: -17.2, storey: 2.9, below: 1 },
          { ring: [[-276.2, 293.3], [-276, 292.4], [-272.4, 287.8], [-259, 301.1], [-268.3, 314.9], [-271.1, 313], [-265.6, 304.3]], top: -13.9, floor: -17.2, storey: 3.1, below: 1, style: { win: win(2.2, 3.4, DARK, 0.5, 2.4) } },
          { above: true, ring: [[-280.7, 295.8], [-275.4, 299], [-279.4, 307.1], [-285, 304.7]], top: -0.6, floor: -2.4, storey: 2.9, style: { win: null } }
        ] },
      // the hall in the contractor's yard on the Brüchweg: grey sheet metal, its gates to the yard
      { ids: ['w1528454919'], exclude: [{ x: -1268.1, z: 2273.4, r: 3 }], style: { colour: [0.34, 0.36, 0.37], plinth: [0.9, CONCRETE], win: win(1.8, 4.4, GREY, 3.9, 4.8) }, parts: [{ ring: [[-1275.5, 2267], [-1260.4, 2267.2], [-1260.6, 2280.6], [-1275.6, 2280.3]], top: -20.9, floor: -27.3, storey: 6.2, roof: { out: 0.3, edge: [0.25, 0.26, 0.27] }, walls: { 2: { win: null, doors: [{ s: 4, w: 4.4, h: 4.4, colour: [0.28, 0.29, 0.29] }, { s: 11, w: 4.4, h: 4.4, colour: [0.28, 0.29, 0.29] }] } } }] },
      // Edenstrasse 5: pale panels, loggias of larch, the east half a storey lower with its terrace
      { ids: ['w1518651861'], style: { colour: [0.5, 0.48, 0.44], win: win(1.2, 3.2, DARK, 0.3, 2.35) }, parts: [
        { ring: [[-887.7, 164.5], [-873.5, 168.8], [-878.6, 185.4], [-892.8, 181.1]], top: 38.8, floor: 26.9, storey: 2.9, roof: { out: 0.7, thick: 0.25, edge: LARCH, solar: true }, walls: { 2: { loggia: { ...bars, s0: 0.4, s1: -0.4, bay: 3.4, win: 2.6, depth: 2, back: LARCH, slab: LARCH, post: LARCH, thick: 0.14, posts: 6.5 } } } },
        { ring: [[-874.7, 172.5], [-861.4, 176.6], [-865.9, 191.1], [-882.2, 186.1], [-878.6, 185.4]], top: 35.9, floor: 26.9, storey: 2.9, walls: { 2: { loggia: { ...bars, s0: 0.4, s1: -0.4, bay: 3.4, win: 2.6, depth: 2, back: LARCH, slab: LARCH, post: LARCH, thick: 0.14, posts: 5 } } } }] },
      { ids: ['w118240587'], style: { colour: [0.58, 0.56, 0.5], win: win(1.4, 3.1) }, parts: [{ ring: [[447, -1111.4], [444.8, -1103.8], [435.3, -1106.5], [430.9, -1107.8], [433.2, -1115.4], [429.4, -1116.5], [433.4, -1130.3], [454.5, -1124.1], [452.2, -1116.3], [454.2, -1115.8], [452.6, -1110.4]], top: 20.9, floor: 9.0, storey: 2.9, roof: { out: 0.4, thick: 0.25, solar: true }, walls: { 1: { loggia: along(0.5, -0.5, { bay: 3.4 }) }, 7: { loggia: along(0.4, -0.4) } } }] },
      // the low hall of the Scalettastrasse, half in the slope, under a green roof with an oval court
      { ids: ['w1528387223'], exclude: [{ x: 343, z: -758, r: 4 }], style: { colour: CONCRETE, win: win(2.6, 3.2, DARK, 0.5, 2.6) }, parts: [{ ring: [[360.3, -752], [326.7, -749.1], [325.4, -764.2], [359, -767]], top: 11.0, floor: 7.4, storey: 3.4, below: 1, roof: { green: true, out: 0.2, edge: CONCRETE } }] },
      { ids: ['w1530507029'], style: { colour: TIMBER, plinth: [1.1, CONCRETE], win: win(1.6, 5.5, GREY, 3.2, 4.2) }, parts: [{ ring: [[-1030.5, 1530.5], [-1043.8, 1561.6], [-1061, 1554.3], [-1047.7, 1523.2]], top: -17.6, floor: -23.6, storey: 5.6, gable: 2.6, walls: { 3: { win: null, doors: [{ s: 4.8, w: 4.4, h: 4.2, colour: [0.28, 0.29, 0.29] }, { s: 13.4, w: 4.4, h: 4.2, colour: [0.28, 0.29, 0.29] }] } } }] },
      { ids: ['w1529540823'], style: { colour: [0.42, 0.43, 0.43] }, parts: [{ ring: [[-202.2, -277.8], [-186.5, -265.2], [-189.8, -261.1], [-205.5, -273.8]], top: -17.9, floor: -20.5, storey: 2.5, roof: { out: 0.4, edge: [0.55, 0.56, 0.56] }, walls: { 0: { win: win(2.2, 2.5, GREY, 0.2, 2.2) } } }] }
    ]
  },
  dorf: {
    name: 'Neubauten Dorf', roof: [0.4, 0.41, 0.42],
    houses: [
      // Mattawaldstrasse 2, rising in the aerial picture of 2025: two wings in concrete and timber, the eastern one a storey
      // lower under a terrace. No photograph of it finished: looks as below
      { ids: ['w127034491'], exclude: [{ x: 1143.5, z: -1073.8, r: 3 }, { x: 1152.5, z: -1076.3, r: 3 }], style: { colour: WHITE, win: win(1.4, 3.1) },
        outlines: [[[1148.4, -1086.3], [1163.1, -1072.6], [1156.5, -1065.5], [1152.8, -1069], [1143.7, -1059.4], [1131.1, -1071.2], [1136.4, -1076.9], [1135, -1078.2], [1141, -1084.7], [1144.2, -1081.7]]],
        parts: [
          { ring: [[1141, -1084.7], [1154.2, -1070.4], [1143.7, -1059.4], [1131.1, -1071.2], [1136.4, -1076.9], [1135, -1078.2]], top: 5.4, floor: -3.7, storey: 2.9, roof: { out: 0.4, thick: 0.3 }, walls: { 2: { loggia: along(0.5, -0.5, { bay: 3.4, win: 2.6, posts: 5.6, depth: 2, slab: LARCH, post: LARCH }) } } },
          { ring: [[1148.4, -1086.3], [1163.1, -1072.6], [1156.5, -1065.5], [1152.8, -1069], [1154.2, -1070.4], [1144.2, -1081.7]], top: 2.5, floor: -3.7, storey: 2.9 }
        ] },
      { ids: ['w1528038100'], style: { colour: WHITE, win: win(1.4, 3.1) }, parts: [{ ring: [[1067.4, -786.8], [1092.3, -784.9], [1092.6, -787.9], [1096.3, -787.6], [1097.3, -799.7], [1087.3, -800.5], [1087.4, -802.5], [1079.9, -803], [1079.7, -801.1], [1068.5, -801.9]], top: 4.4, floor: -4.7, storey: 2.9, roof: { out: 0.7, thick: 0.25 }, walls: { 0: { loggia: along(0.6, -0.6, { bay: 3.4, win: 2.6, posts: 6, depth: 2.2, slab: LARCH, post: LARCH }) } } }] },
      { ids: ['w1528038099'], style: { colour: WHITE, win: win(1.4, 3.1) }, parts: [{ ring: [[1097.3, -799.7], [1104.9, -799.2], [1105.1, -801.4], [1112.4, -800.8], [1112.3, -798.5], [1123.7, -797.7], [1122.6, -782.8], [1096.8, -784.7], [1096.3, -787.6]], top: 4.6, floor: -4.5, storey: 2.9, roof: { out: 0.7, thick: 0.25 }, walls: { 6: { loggia: along(0.6, -0.6, { bay: 3.4, win: 2.6, posts: 6, depth: 2.2, slab: LARCH, post: LARCH }) } } }] },
      { ids: ['w1527524883'], style: { colour: [0.5, 0.49, 0.46], win: win(1.3, 3) }, parts: [{ ring: [[1351.1, -776], [1358.3, -778.2], [1367, -776], [1362.9, -760.5], [1357.1, -758], [1351.2, -756.5], [1346.6, -768.1], [1346.2, -774.7]], top: 34.9, floor: 20.2, storey: 2.9, roof: { out: 0.5 }, walls: { 5: { loggia: along(0.4, -0.4, { bay: 3, win: 2.2 }) }, 3: { loggia: along(0.4, -0.4, { bay: 3, win: 2.2 }) } } }] },
      // the glazed bicycle roof of the Mattawald flats
      { ids: ['w1528041313'], style: { colour: [0.4, 0.41, 0.41], win: win(1.5, 1.8, GREY, 0.3, 2.1) }, parts: [{ ring: [[1392.7, -271.4], [1407.3, -261.8], [1405.1, -258.4], [1390.5, -268]], top: 3.9, floor: 1.4, storey: 2.4, roof: { out: 0.2 } }] }
    ]
  },
  ost: {
    name: 'Neubauten Ost', roof: [0.11, 0.115, 0.125],
    houses: [
      { ids: ['w1425311899'], style: { colour: WHITE, win: win(1.3, 3) }, parts: [{ ring: [[1579.8, -2069.9], [1558.9, -2057.3], [1553.5, -2067], [1575.1, -2078.2]], top: 13.9, floor: 5.1, storey: 2.85, gable: 3.1, walls: { 0: { loggia: ends(5.2) }, 1: { loggia: along(2, -2) } } }] },
      { ids: ['w1425311898'], style: { colour: WHITE, win: win(1.3, 3) }, parts: [{ ring: [[1528.7, -2051.3], [1536.7, -2036.8], [1523.4, -2029.4], [1515.3, -2043.9]], top: 10.7, floor: 4.9, storey: 2.85, gable: 2.8, walls: { 1: { loggia: along(1, -1) } } }] },
      { ids: ['w1526297380'], style: { colour: [0.55, 0.53, 0.47], win: win(1.2, 2.9) }, parts: [{ ring: [[1719.1, -1810.9], [1732.2, -1808.2], [1729.6, -1795.8], [1716.5, -1798.5]], top: 30.8, floor: 25.1, storey: 2.8, gable: 2.2, walls: { 2: { loggia: along(1, -1) } } }] },
      { ids: ['w1526304468'], style: { colour: TIMBER, plinth: [1.2, CONCRETE], win: win(1.6, 5.2, GREY, 3.0, 4.0) }, parts: [{ ring: [[1611.8, -1878.4], [1635.1, -1881.9], [1638.1, -1862.3], [1614.5, -1858.8]], top: 15.6, floor: 10.0, storey: 5.3, gable: 2.8, walls: { 1: { win: null, doors: [{ s: 6, w: 4.6, h: 4.2, colour: [0.28, 0.29, 0.29] }, { s: 14, w: 4.6, h: 4.2, colour: [0.28, 0.29, 0.29] }] } } }] },
      { ids: ['w1528041297'], style: { colour: [0.34, 0.35, 0.35], win: win(1.4, 3.6, GREY, 1.6, 2.6) }, parts: [{ ring: [[1678.4, -288.5], [1685, -298.3], [1692.8, -294.5], [1697.1, -290.3], [1690.5, -280.4]], top: 16.7, floor: 12.7, storey: 3.6, roof: { green: true }, walls: { 4: { win: null, doors: [{ s: 3.4, w: 3.6, h: 3, colour: [0.25, 0.26, 0.27] }, { s: 9.6, w: 3.6, h: 3, colour: [0.25, 0.26, 0.27] }] } } }] },
      { ids: ['w1528041298'], style: { colour: [0.3, 0.32, 0.3] }, parts: [{ ring: [[1710.6, -275.4], [1717, -263.8], [1711.2, -260.6], [1704.8, -272.2]], top: 14.9, floor: 11.9, storey: 2.8, walls: { 2: { doors: [{ s: 4, w: 3.4, h: 2.5, colour: [0.25, 0.26, 0.27] }] } } }] }
    ]
  },
  werk: {
    name: 'Werkplatz Islen', roof: [0.19, 0.036, 0.03],
    houses: [
      // two sheds of boards under red sheet metal round a yard (the survey has neither; heights after their shadows in the
      // aerial picture)
      { ids: ['w1528454928'], exclude: [{ x: -1524.9, z: 2486, r: 3 }, { x: -1541.6, z: 2483.6, r: 3 }], style: { colour: TIMBER, plinth: [0.5, CONCRETE], win: null }, parts: [{ ring: [[-1528.3, 2476.2], [-1514.7, 2483.2], [-1520.6, 2494.5], [-1534.2, 2487.5]], top: -23.4, floor: -27.4, storey: 3.9, gable: 1.7, walls: { 2: { doors: [{ s: 4.2, w: 4, h: 3.5, colour: [0.11, 0.06, 0.035] }, { s: 11, w: 4, h: 3.5, colour: [0.11, 0.06, 0.035] }] } } }] },
      { ids: ['w1528454927'], exclude: [{ x: -1540.2, z: 2505.1, r: 3 }, { x: -1528.4, z: 2510.9, r: 3 }], style: { colour: TIMBER, plinth: [0.5, CONCRETE], win: null }, parts: [
        { ring: [[-1546.3, 2498], [-1530.5, 2505], [-1533.9, 2512.7], [-1549.7, 2505.6]], top: -23.3, floor: -27.3, storey: 3.9, roof: { out: 0.5, thick: 0.18, edge: [0.2, 0.05, 0.04] }, walls: { 0: { doors: [3, 8.6, 14.2].map((s) => ({ s, w: 4.4, h: 3.4, colour: [0.11, 0.06, 0.035] })) } } },
        { ring: [[-1531, 2506.2], [-1522.7, 2509.9], [-1526.2, 2517.7], [-1534.6, 2514]], top: -23.0, floor: -27.0, storey: 3.9, roof: { out: 0.5, thick: 0.18, edge: [0.2, 0.05, 0.04] }, walls: { 0: { doors: [{ s: 4.6, w: 4.4, h: 3.4, colour: [0.11, 0.06, 0.035] }] } } }] }
    ]
  }
};

/** Footprints of OpenStreetMap with nothing standing over them (underground garages; a barn, a shed and a terrace gone or
 *  never a house by the aerial picture): no walls, no box */
export const NOTHING_THERE = ['w116881232', 'w1530312551', 'w127671958', 'w122816767', 'w110590699', 'w329953523',
  // (a house north-east of the Casa Clavado, pulled down, a garden today; a slab in a clearing of the woods above Islen)
  'w121588146', 'w1416927608'];
/** Pulled down since the survey: the house and its shed opposite Promenade 138 (the user, December 2026; SWISSIMAGE shows the
 *  bare plot) */
export const DEMOLISHED = [{ x: 569, z: -1228, r: 10 }, { x: 550.6, z: -1228, r: 6 }, { x: -990.3, z: 3140.7, r: 3 }, { x: -984.9, z: 3134.3, r: 3 }];
/** Footprints whose house another module already builds: their walls stay, the grey box over them goes */
export const BUILT_ELSEWHERE = ['w1526297381', 'w1527419587', 'w1526378516', 'w1528041324', 'w1528682845', 'w1528045595', 'w1528038076'];

/** A part's storeys: { y: the foot, k: 0 the ground floor, below it −1 … } */
export function feetOf(part) {
  const out = [], top = part.top - 0.1;
  for (let k = -(part.below || 0); ; k++) {
    const y = k <= 0 ? part.floor + k * part.storey : part.floor + (part.first ?? part.storey) + (k - 1) * part.storey;
    if (y + 2.5 > top) return out;
    out.push({ y, k });
  }
}
/** A part's walls, each with its frame looking out and the index of its edge in the ring */
export function blockWalls(part) {
  return part.ring.map((a, i) => {
    const b = part.ring[(i + 1) % part.ring.length], F = wallFrame(a, b), [x, z] = onWall(F, F.len / 2, 0.08);
    return { i, F: pointInRing(part.ring, x, z) ? wallFrame(b, a) : F };
  }).filter(({ F }) => F.len > 0.05);
}
/** The highest roof of the house's other parts over a point */
export function topOver(h, part, x, z) {
  let y = -Infinity;
  for (const p of h.parts) if (p !== part && pointInRing(p.ring, x, z) && !(p.above && groundHeight(x, z) < p.floor && !part.above)) y = Math.max(y, p.top);
  return y;
}
/** The ring `d` m further out (mitred) */
export function offsetRing(ring, d) {
  const R = outwardRing(ring), n = R.length;
  return R.map((q, i) => {
    const f = wallFrame(R[(i + n - 1) % n], q), g = wallFrame(q, R[(i + 1) % n]), k = d / Math.max(0.35, 1 + f.n[0] * g.n[0] + f.n[1] * g.n[1]);
    return [q[0] + (f.n[0] + g.n[0]) * k, q[1] + (f.n[1] + g.n[1]) * k];
  });
}
