// The farms, barns and houses of Glaris and of the slope above it (js/hitzenbodenstrasse.js), grouped by street: the barns
// and Walser farmhouses of the Eggastutz and the Chegelplatz with the joinery; the Rinerlodge, the hall by the camping, the
// Rütihus and the houses and stables of the Landwasserstrasse; the farmhouses, houses and barns of the Riedweg with the
// railway's lineman's house; the farms of the Hitzenboden on the Hitzenbodenstrasse; the barns and stables of the
// Chummastrasse and the Chummeralpstrasse with the herdsman's hut on the Bockwaldjiweg: the round's forty-two buildings in one
// module (four of them under a neighbour's roof), with the small neighbours their batches hold, two sheds and a shed the
// survey has that OpenStreetMap lacks, and two round silos. Each its surveyed volumes, its roofs and its look. Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named building): for the
// Rinerlodge its own photographs on the camping's pages (a block of three storeys clad in pale silver-grey boards, white
// windows in pairs, a red sign by the door, no balconies); the search for the Rütihus found the hotels and houses around it,
// not the house. The rest is built in the style of its street: Walser houses (a whitewashed stone ground floor under dark
// logs, shutters), chalets of white or cream render under a timber top storey, stables and barns of dark or weathered grey
// boards on rubble feet, the stables of today of larch boards on concrete; each one's note says what is guessed.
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
  concrete: [0.3, 0.29, 0.27],
  // (the weathered silver-grey logs and boards of the alps' huts and barns)
  greyLogs: [0.15, 0.135, 0.12],
  // (the Rinerlodge's pale silver-grey boards)
  silverBoards: [0.34, 0.33, 0.31]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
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
    // A barn of 1910 at Eggastutz 2.3 under a saddle roof (ridge −73.6; batch 1 of 11/1724/955, 137 m²), standing high on
    // its rubble foot over the slope. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot with a row of small windows, a hay door and a stable door are guessed
    // after the farmhouses and barns of Glaris on the valley floor (about 1450 m).
    id: 'w285597927', name: 'the barn at Eggastutz 2.3',
    exclude: [{ x: -3824.7, z: 5931.2, r: 3 }],
    floor: -86.42, storey: 2.65, base: -87.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -83.77, colour: C.barn },
    winUpTo: -83.77,
    parts: [
      { ring: [[-3826.11, 5939.44], [-3816.4, 5930.87], [-3823.39, 5922.96], [-3833.1, 5931.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3819.19, -73.62, 5926.57, -3819.76, -73.62, 5927.07, -3815.35, -76.05, 5930.93],
        [-3815.35, -76.05, 5930.93, -3819.76, -73.62, 5927.07, -3826.18, -76.05, 5940.5],
        [-3819.76, -73.62, 5927.07, -3829.46, -73.62, 5935.65, -3826.18, -76.05, 5940.5],
        [-3826.18, -76.05, 5940.5, -3829.46, -73.62, 5935.65, -3830.03, -73.62, 5936.14],
        [-3830.03, -73.62, 5936.14, -3829.46, -73.62, 5935.65, -3834.16, -76.05, 5931.47],
        [-3829.46, -73.62, 5935.65, -3819.76, -73.62, 5927.07, -3834.16, -76.05, 5931.47],
        [-3834.16, -76.05, 5931.47, -3819.76, -73.62, 5927.07, -3823.32, -76.05, 5921.9],
        [-3819.76, -73.62, 5927.07, -3819.19, -73.62, 5926.57, -3823.32, -76.05, 5921.9]
      ]
    }],
    outline: [[-3826.11, 5939.44], [-3816.4, 5930.87], [-3823.39, 5922.96], [-3833.1, 5931.53]],
    doors: [
      { on: [[-3823.39, 5922.96], [-3833.1, 5931.53]], s: 6.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3826.11, 5939.44], [-3816.4, 5930.87]], s: 6.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable (Stall in the register; with Hitzenbodenstrasse 2.2) under a saddle roof (ridge 45.1; batch 3 of
    // 11/1725/964, 202 m²), its lower parts on the west (batches 7 and 4) and the round silo at its west corner (batch 8,
    // without an OpenStreetMap footprint of its own, built as eight closed sides of grey concrete). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a row of
    // small windows, a hay door and a stable door are guessed after the farms of the Hitzenboden on the slope above Glaris
    // (about 1585 m).
    id: 'w326970911', name: 'the stable at Hitzenbodenstrasse 2.1',
    exclude: [{ x: -3824.1, z: 4949.1, r: 3 }, { x: -3820.3, z: 4943.4, r: 3 }, { x: -3825.9, z: 4952.8, r: 3 }, { x: -3815.4, z: 4952.5, r: 3 }],
    floor: 31.62, storey: 3.05, base: 30.57, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 34.67, colour: C.barn },
    winUpTo: 34.67,
    parts: [
      { ring: [[-3814.95, 4941.84], [-3820.5, 4938.8], [-3824.2, 4945.6], [-3820.5, 4947.6]], roof: 0 },
      { ring: [[-3823.64, 4955.54], [-3828.25, 4952.95], [-3826.8, 4950.05], [-3822.99, 4952.13]], roof: 1 },
      { ring: [[-3814.95, 4941.84], [-3805.65, 4946.95], [-3813.45, 4961.25], [-3824.57, 4955.01], [-3819.11, 4945.07]], roof: 2 },
      { ring: [[-3822.67, 4948.39], [-3823.54, 4947.52], [-3824.76, 4947.52], [-3825.63, 4948.39], [-3825.63, 4949.61], [-3824.76, 4950.48], [-3823.54, 4950.48], [-3822.67, 4949.61]], top: 47.99, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3821.51, 42.21, 4937.42, -3822.81, 44.88, 4943.04, -3816.27, 42.21, 4940.3],
        [-3822.81, 44.88, 4943.04, -3819.87, 44.88, 4944.65, -3816.27, 42.21, 4940.3],
        [-3814.29, 42.55, 4942.21, -3813.95, 42.21, 4941.58, -3814.95, 42.55, 4941.84],
        [-3813.95, 42.21, 4941.58, -3816.27, 42.21, 4940.3, -3814.95, 42.55, 4941.84],
        [-3817.27, 44.88, 4946.08, -3814.95, 42.55, 4941.84, -3819.11, 44.88, 4945.07],
        [-3814.95, 42.55, 4941.84, -3816.27, 42.21, 4940.3, -3819.11, 44.88, 4945.07],
        [-3816.27, 42.21, 4940.3, -3819.87, 44.88, 4944.65, -3819.11, 44.88, 4945.07],
        [-3819.11, 44.88, 4945.07, -3819.87, 44.88, 4944.65, -3820.5, 43.25, 4947.6],
        [-3822.51, 41.99, 4949.03, -3821.57, 41.99, 4949.55, -3822.53, 42.11, 4948.79],
        [-3821.57, 41.99, 4949.55, -3820.5, 43.25, 4947.6, -3822.53, 42.11, 4948.79],
        [-3822.53, 42.11, 4948.79, -3820.5, 43.25, 4947.6, -3822.65, 42.27, 4948.4],
        [-3822.65, 42.27, 4948.4, -3820.5, 43.25, 4947.6, -3822.87, 42.38, 4948.05],
        [-3822.87, 42.38, 4948.05, -3820.5, 43.25, 4947.6, -3823.17, 42.44, 4947.76],
        [-3823.17, 42.44, 4947.76, -3820.5, 43.25, 4947.6, -3823.53, 42.44, 4947.57],
        [-3820.5, 43.25, 4947.6, -3819.87, 44.88, 4944.65, -3823.53, 42.44, 4947.57],
        [-3819.87, 44.88, 4944.65, -3822.81, 44.88, 4943.04, -3823.53, 42.44, 4947.57],
        [-3823.53, 42.44, 4947.57, -3822.81, 44.88, 4943.04, -3823.92, 42.38, 4947.46],
        [-3823.92, 42.38, 4947.46, -3822.81, 44.88, 4943.04, -3824.33, 42.27, 4947.46],
        [-3824.97, 41.99, 4947.68, -3824.73, 42.12, 4947.56, -3826.64, 41.99, 4946.77],
        [-3824.73, 42.12, 4947.56, -3824.33, 42.27, 4947.46, -3826.64, 41.99, 4946.77],
        [-3826.64, 41.99, 4946.77, -3824.33, 42.27, 4947.46, -3824.18, 44.88, 4942.28],
        [-3824.33, 42.27, 4947.46, -3822.81, 44.88, 4943.04, -3824.18, 44.88, 4942.28],
        [-3822.81, 44.88, 4943.04, -3821.51, 42.21, 4937.42, -3824.18, 44.88, 4942.28]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3829.25, 39.77, 4953.21, -3827.55, 41.1, 4951.55, -3828.15, 41.1, 4951.22],
        [-3828.15, 41.1, 4951.22, -3827.55, 41.1, 4951.55, -3826.98, 40.27, 4949.09],
        [-3825.57, 40.27, 4949.86, -3826.98, 40.27, 4949.09, -3825.53, 40.29, 4949.95],
        [-3826.98, 40.27, 4949.09, -3827.55, 41.1, 4951.55, -3825.53, 40.29, 4949.95],
        [-3825.53, 40.29, 4949.95, -3827.55, 41.1, 4951.55, -3825.27, 40.34, 4950.27],
        [-3825.27, 40.34, 4950.27, -3827.55, 41.1, 4951.55, -3824.94, 40.36, 4950.51],
        [-3822.63, 40.27, 4951.48, -3824.03, 40.27, 4950.71, -3822.99, 40.52, 4952.13],
        [-3824.03, 40.27, 4950.71, -3824.15, 40.29, 4950.72, -3822.99, 40.52, 4952.13],
        [-3824.15, 40.29, 4950.72, -3824.56, 40.34, 4950.67, -3822.99, 40.52, 4952.13],
        [-3822.99, 40.52, 4952.13, -3824.56, 40.34, 4950.67, -3823.8, 41.1, 4953.61],
        [-3824.56, 40.34, 4950.67, -3824.94, 40.36, 4950.51, -3823.8, 41.1, 4953.61],
        [-3824.94, 40.36, 4950.51, -3827.55, 41.1, 4951.55, -3823.8, 41.1, 4953.61],
        [-3823.8, 41.1, 4953.61, -3827.55, 41.1, 4951.55, -3824.57, 40.16, 4955.01],
        [-3827.55, 41.1, 4951.55, -3829.25, 39.77, 4953.21, -3824.57, 40.16, 4955.01],
        [-3822.99, 40.15, 4955.9, -3823.64, 40.16, 4955.54, -3823.31, 39.77, 4956.47],
        [-3823.64, 40.16, 4955.54, -3824.57, 40.16, 4955.01, -3823.31, 39.77, 4956.47],
        [-3824.57, 40.16, 4955.01, -3829.25, 39.77, 4953.21, -3823.31, 39.77, 4956.47]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3822.58, 44.01, 4949.57, -3820.75, 45.1, 4948.05, -3821.52, 45.1, 4947.63],
        [-3819.87, 43.45, 4944.65, -3821.52, 45.1, 4947.63, -3819.11, 43.45, 4945.07],
        [-3821.52, 45.1, 4947.63, -3820.75, 45.1, 4948.05, -3819.11, 43.45, 4945.07],
        [-3819.11, 43.45, 4945.07, -3820.75, 45.1, 4948.05, -3817.27, 43.45, 4946.08],
        [-3820.75, 45.1, 4948.05, -3809.6, 45.1, 4954.18, -3817.27, 43.45, 4946.08],
        [-3814.95, 41.13, 4941.84, -3817.27, 43.45, 4946.08, -3814.29, 41.13, 4942.21],
        [-3813.95, 40.78, 4941.58, -3814.29, 41.13, 4942.21, -3804.51, 40.78, 4946.76],
        [-3814.29, 41.13, 4942.21, -3817.27, 43.45, 4946.08, -3804.51, 40.78, 4946.76],
        [-3817.27, 43.45, 4946.08, -3809.6, 45.1, 4954.18, -3804.51, 40.78, 4946.76],
        [-3804.51, 40.78, 4946.76, -3809.6, 45.1, 4954.18, -3808.82, 45.1, 4954.61],
        [-3808.82, 45.1, 4954.61, -3809.6, 45.1, 4954.18, -3813.68, 40.12, 4963.45],
        [-3826.37, 40.12, 4956.47, -3813.68, 40.12, 4963.45, -3822.87, 43.71, 4950.1],
        [-3813.68, 40.12, 4963.45, -3809.6, 45.1, 4954.18, -3822.87, 43.71, 4950.1],
        [-3822.87, 43.71, 4950.1, -3809.6, 45.1, 4954.18, -3822.76, 43.79, 4949.97],
        [-3809.6, 45.1, 4954.18, -3820.75, 45.1, 4948.05, -3822.76, 43.79, 4949.97],
        [-3822.76, 43.79, 4949.97, -3820.75, 45.1, 4948.05, -3822.59, 43.99, 4949.6],
        [-3820.75, 45.1, 4948.05, -3822.58, 44.01, 4949.57, -3822.59, 43.99, 4949.6]
      ]
    }],
    outline: [[-3820.5, 4947.6], [-3822.99, 4952.13], [-3826.8, 4950.05], [-3828.25, 4952.95], [-3813.45, 4961.25], [-3805.65, 4946.95], [-3820.5, 4938.8], [-3824.2, 4945.6]],
    more: [{ id: 'w326970911', ring: [[-3822.67, 4948.39], [-3823.54, 4947.52], [-3824.76, 4947.52], [-3825.63, 4948.39], [-3825.63, 4949.61], [-3824.76, 4950.48], [-3823.54, 4950.48], [-3822.67, 4949.61]] }],
    doors: [
      { on: [[-3813.45, 4961.25], [-3805.65, 4946.95]], s: 8.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1970 at Hitzenbodenstrasse 3.1 under a saddle roof (ridge 36.9; batch 1 of 11/1725/964, 40 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the farms of the Hitzenboden on the
    // slope above Glaris (about 1585 m).
    id: 'w326970909', name: 'the barn at Hitzenbodenstrasse 3.1',
    exclude: [{ x: -3816.8, z: 5016.9, r: 3 }],
    floor: 27.48, storey: 2.65, base: 26.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 30.13, colour: C.barn },
    winUpTo: 30.13,
    parts: [
      { ring: [[-3812.44, 5016.12], [-3817.91, 5012.67], [-3821.18, 5017.85], [-3815.7, 5021.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3813.63, 36.87, 5018.95, -3814.06, 36.87, 5018.69, -3815.55, 35.32, 5021.99],
        [-3814.06, 36.87, 5018.69, -3819.53, 36.87, 5015.24, -3815.55, 35.32, 5021.99],
        [-3815.55, 35.32, 5021.99, -3819.53, 36.87, 5015.24, -3821.87, 35.32, 5018.01],
        [-3821.87, 35.32, 5018.01, -3819.53, 36.87, 5015.24, -3819.95, 36.87, 5014.97],
        [-3819.95, 36.87, 5014.97, -3819.53, 36.87, 5015.24, -3818.07, 35.32, 5011.98],
        [-3818.07, 35.32, 5011.98, -3819.53, 36.87, 5015.24, -3811.75, 35.32, 5015.96],
        [-3819.53, 36.87, 5015.24, -3814.06, 36.87, 5018.69, -3811.75, 35.32, 5015.96],
        [-3814.06, 36.87, 5018.69, -3813.63, 36.87, 5018.95, -3811.75, 35.32, 5015.96],
        [-3814.1, 36.83, 5018.77, -3812.44, 35.54, 5016.12, -3814.06, 36.87, 5018.69]
      ]
    }],
    outline: [[-3812.44, 5016.12], [-3817.91, 5012.67], [-3821.18, 5017.85], [-3815.7, 5021.3]],
    doors: [
      { on: [[-3817.91, 5012.67], [-3821.18, 5017.85]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3821.18, 5017.85], [-3815.7, 5021.3]], s: 3.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hitzenbodenstrasse 1 (two storeys) under a saddle roof (ridge 39.0; batch 6 of 11/1725/964, 167 m²); the
    // low roof at the ground in its notch on the west (batches 0 and 2) is taken out. No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): a Walser house is guessed after the farms of the
    // Hitzenboden on the slope above Glaris (about 1585 m): a whitewashed ground floor under dark logs, green shutters, a
    // carved balcony to the valley.
    id: 'w326970912', name: 'the farmhouse at Hitzenbodenstrasse 1',
    exclude: [{ x: -3798.7, z: 5006.1, r: 3 }, { x: -3806.8, z: 5006, r: 3 }],
    floor: 26.26, storey: 2.77, base: 25.21, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 31.8, colour: C.logs },
    parts: [
      { ring: [[-3788.46, 5008.11], [-3798.54, 4997.73], [-3808.95, 5007.84], [-3804.35, 5012.58], [-3800.5, 5008.84], [-3795.08, 5014.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3791.15, 38.95, 5011.71, -3791.67, 38.95, 5011.17, -3795.1, 36.78, 5015.47],
        [-3795.1, 36.78, 5015.47, -3791.67, 38.95, 5011.17, -3800.51, 36.78, 5009.9],
        [-3791.67, 38.95, 5011.17, -3801.72, 38.95, 5000.82, -3800.51, 36.78, 5009.9],
        [-3804.37, 34.64, 5013.64, -3800.51, 36.78, 5009.9, -3810.01, 34.64, 5007.82],
        [-3800.51, 36.78, 5009.9, -3801.72, 38.95, 5000.82, -3810.01, 34.64, 5007.82],
        [-3810.01, 34.64, 5007.82, -3801.72, 38.95, 5000.82, -3802.24, 38.95, 5000.28],
        [-3802.24, 38.95, 5000.28, -3801.72, 38.95, 5000.82, -3798.52, 36.8, 4996.67],
        [-3801.72, 38.95, 5000.82, -3791.67, 38.95, 5011.17, -3798.52, 36.8, 4996.67],
        [-3798.52, 36.8, 4996.67, -3791.67, 38.95, 5011.17, -3787.4, 36.79, 5008.14],
        [-3791.67, 38.95, 5011.17, -3791.15, 38.95, 5011.71, -3787.4, 36.79, 5008.14]
      ]
    }],
    outline: [[-3788.46, 5008.11], [-3798.54, 4997.73], [-3808.95, 5007.84], [-3804.35, 5012.58], [-3800.5, 5008.84], [-3795.08, 5014.42]],
    balconies: [
      { on: [[-3804.35, 5012.58], [-3800.5, 5008.84]], s0: 0.5, s1: 4.75, floors: [29.03, 31.8], depth: 1.1, rail: 'carved' },
      { on: [[-3795.08, 5014.42], [-3788.46, 5008.11]], s0: 0.5, s1: 8.5, floors: [29.03, 31.8, 34.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3798.54, 4997.73], [-3808.95, 5007.84]], s: 7.26, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3794.39, 5007.08, 39.85]]
  },
  {
    // The farm buildings round Hitzenbodenstrasse 3.2 (a building of 1900 of one storey in the register; the rest without
    // an address), OpenStreetMap's w326970913 with the three footprints the round's list has inside it (w1531331644,
    // w1531331645, w1531331646): the old barn under a saddle roof (ridge 36.3; batch 2 of 11/1725/963, 196 m²), its annex
    // on the north-west (batch 5, 66 m²), the long stable of today east of them under one low roof (ridge 33.3; batch 4,
    // 477 m²) and the round silo at their south-west corner (batch 6, built as eight closed sides of grey concrete); the
    // low roof at the ground between them (batches 1 and 7) is taken out. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): the old barn's dark boards over a rubble foot and the stable's larch
    // boards over concrete, hay and stable doors are guessed after the farms of the Hitzenboden on the slope above Glaris
    // (about 1585 m).
    id: 'w326970913', name: 'the farm at Hitzenbodenstrasse 3',
    exclude: [{ x: -3806.3, z: 5059.5, r: 3 }, { x: -3806.3, z: 5045.2, r: 3 }, { x: -3789.7, z: 5053.9, r: 3 }, { x: -3797.1, z: 5047.3, r: 3 }, { x: -3803.8, z: 5054.8, r: 3 }],
    floor: 23.83, storey: 2.84, base: 22.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531331644', 'w1531331645', 'w1531331646'],
    timber: { from: 26.67, colour: C.barn },
    winUpTo: 26.67,
    parts: [
      { ring: [[-3800.68, 5042.27], [-3805.48, 5038.66], [-3812, 5047.34], [-3806.04, 5051.82], [-3805.49, 5051.08], [-3806.66, 5050.22]], roof: 0 },
      { ring: [[-3788.55, 5043.95], [-3783.05, 5036.6], [-3773.35, 5043.9], [-3794.95, 5072.75], [-3805.85, 5064.6]], roof: 1, colour: C.concrete, timber: 'larch' },
      { ring: [[-3806.66, 5050.22], [-3797.2, 5037.65], [-3787.23, 5044.89], [-3796.62, 5057.69]], roof: 2 },
      { ring: [[-3804.92, 5058.99], [-3805.79, 5058.12], [-3807.01, 5058.12], [-3807.88, 5058.99], [-3807.88, 5060.21], [-3807.01, 5061.08], [-3805.79, 5061.08], [-3804.92, 5060.21]], top: 36.83, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3800.68, 34.9, 5042.27, -3805.48, 34.07, 5038.66, -3803.23, 34.9, 5045.65],
        [-3805.49, 35.1, 5051.08, -3805.99, 35.02, 5050.71, -3806.04, 35.1, 5051.82],
        [-3805.99, 35.02, 5050.71, -3806.66, 34.9, 5050.22, -3806.04, 35.1, 5051.82],
        [-3806.04, 35.1, 5051.82, -3806.66, 34.9, 5050.22, -3812, 34.07, 5047.34],
        [-3806.66, 34.9, 5050.22, -3806.11, 34.9, 5049.49, -3812, 34.07, 5047.34],
        [-3806.11, 34.9, 5049.49, -3806.08, 34.9, 5049.44, -3812, 34.07, 5047.34],
        [-3806.08, 34.9, 5049.44, -3803.23, 34.9, 5045.65, -3812, 34.07, 5047.34],
        [-3803.23, 34.9, 5045.65, -3805.48, 34.07, 5038.66, -3812, 34.07, 5047.34]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3803.57, 33.32, 5067.73, -3802.88, 33.32, 5066.82, -3807.1, 31.73, 5065.07],
        [-3807.1, 31.73, 5065.07, -3802.88, 33.32, 5066.82, -3803.1, 31.73, 5059.75],
        [-3803.87, 31.38, 5059.18, -3803.1, 31.73, 5059.75, -3803.78, 31.38, 5059.06],
        [-3803.78, 31.38, 5059.06, -3803.1, 31.73, 5059.75, -3801.51, 31.98, 5058.81],
        [-3803.1, 31.73, 5059.75, -3802.88, 33.32, 5066.82, -3801.51, 31.98, 5058.81],
        [-3802.88, 33.32, 5066.82, -3796.59, 33.32, 5058.45, -3801.51, 31.98, 5058.81],
        [-3801.51, 31.98, 5058.81, -3796.59, 33.32, 5058.45, -3801.35, 31.98, 5058.6],
        [-3803.62, 31.38, 5058.85, -3801.35, 31.98, 5058.6, -3800.55, 31.38, 5054.76],
        [-3800.55, 31.38, 5054.76, -3801.35, 31.98, 5058.6, -3799.2, 31.99, 5055.76],
        [-3799.2, 31.99, 5055.76, -3801.35, 31.98, 5058.6, -3796.62, 33.15, 5057.69],
        [-3801.35, 31.98, 5058.6, -3796.59, 33.32, 5058.45, -3796.62, 33.15, 5057.69],
        [-3796.59, 33.32, 5058.45, -3786.34, 33.32, 5044.8, -3796.62, 33.15, 5057.69],
        [-3796.62, 33.15, 5057.69, -3786.34, 33.32, 5044.8, -3787.23, 33.08, 5044.89],
        [-3787.23, 33.08, 5044.89, -3786.34, 33.32, 5044.8, -3788.54, 32.5, 5043.94],
        [-3786.34, 33.32, 5044.8, -3781.21, 33.32, 5037.98, -3788.54, 32.5, 5043.94],
        [-3788.54, 32.5, 5043.94, -3781.21, 33.32, 5037.98, -3789.14, 32.23, 5043.5],
        [-3789.14, 32.23, 5043.5, -3781.21, 33.32, 5037.98, -3789.68, 31.99, 5043.11],
        [-3791.05, 31.38, 5042.12, -3789.68, 31.99, 5043.11, -3784.85, 31.38, 5033.86],
        [-3789.68, 31.99, 5043.11, -3781.21, 33.32, 5037.98, -3784.85, 31.38, 5033.86],
        [-3784.85, 31.38, 5033.86, -3781.21, 33.32, 5037.98, -3780.55, 33.32, 5037.09],
        [-3780.55, 33.32, 5037.09, -3781.21, 33.32, 5037.98, -3772.29, 29.74, 5043.3],
        [-3781.21, 33.32, 5037.98, -3786.34, 33.32, 5044.8, -3772.29, 29.74, 5043.3],
        [-3786.34, 33.32, 5044.8, -3796.59, 33.32, 5058.45, -3772.29, 29.74, 5043.3],
        [-3772.29, 29.74, 5043.3, -3796.59, 33.32, 5058.45, -3795.31, 29.73, 5073.93],
        [-3796.59, 33.32, 5058.45, -3802.88, 33.32, 5066.82, -3795.31, 29.73, 5073.93],
        [-3802.88, 33.32, 5066.82, -3803.57, 33.32, 5067.73, -3795.31, 29.73, 5073.93]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3792.2, 36.3, 5040.4, -3792.63, 36.3, 5040.97, -3786.34, 33.76, 5044.8],
        [-3786.34, 33.76, 5044.8, -3792.63, 36.3, 5040.97, -3796.59, 33.76, 5058.45],
        [-3792.63, 36.3, 5040.97, -3802.11, 36.3, 5053.6, -3796.59, 33.76, 5058.45],
        [-3796.59, 33.76, 5058.45, -3802.11, 36.3, 5053.6, -3802.45, 36.3, 5054.05],
        [-3802.45, 36.3, 5054.05, -3802.11, 36.3, 5053.6, -3807.96, 34.2, 5049.91],
        [-3802.11, 36.3, 5053.6, -3792.63, 36.3, 5040.97, -3807.96, 34.2, 5049.91],
        [-3807.96, 34.2, 5049.91, -3792.63, 36.3, 5040.97, -3797.71, 34.2, 5036.26],
        [-3792.63, 36.3, 5040.97, -3792.2, 36.3, 5040.4, -3797.71, 34.2, 5036.26]
      ]
    }],
    outline: [[-3805.85, 5064.6], [-3794.95, 5072.75], [-3773.35, 5043.9], [-3783.05, 5036.6], [-3788.54, 5043.94], [-3797.2, 5037.65], [-3800.68, 5042.27], [-3805.48, 5038.66], [-3812, 5047.34], [-3806.04, 5051.82], [-3805.5, 5051.09], [-3798.74, 5056.11]],
    more: [{ id: 'w326970913', ring: [[-3804.92, 5058.99], [-3805.79, 5058.12], [-3807.01, 5058.12], [-3807.88, 5058.99], [-3807.88, 5060.21], [-3807.01, 5061.08], [-3805.79, 5061.08], [-3804.92, 5060.21]] }],
    doors: [
      { on: [[-3783.05, 5036.6], [-3788.55, 5043.95]], s: 4.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3794.95, 5072.75], [-3773.35, 5043.9]], s: 9.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3794.95, 5072.75], [-3773.35, 5043.9]], s: 27.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1875 at Eggastutz 2.1 under a saddle roof (ridge −78.2; batch 8 of 11/1725/955, 140 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a
    // row of small windows, a hay door and a stable door are guessed after the farmhouses and barns of Glaris on the
    // valley floor (about 1450 m).
    id: 'w221129677', name: 'the barn at Eggastutz 2.1',
    exclude: [{ x: -3756.8, z: 5915.5, r: 3 }],
    floor: -91.06, storey: 2.65, base: -92.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -88.41, colour: C.barn },
    winUpTo: -88.41,
    parts: [
      { ring: [[-3756.38, 5923.91], [-3748.53, 5913.93], [-3757.16, 5907.13], [-3765.02, 5917.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3760.79, -78.18, 5920.44, -3752.93, -78.18, 5910.46, -3757.29, -80.84, 5906.08],
        [-3757.29, -80.84, 5906.08, -3752.93, -78.18, 5910.46, -3752.47, -78.18, 5909.87],
        [-3752.47, -78.18, 5909.87, -3752.93, -78.18, 5910.46, -3747.47, -80.73, 5913.8],
        [-3752.93, -78.18, 5910.46, -3760.79, -78.18, 5920.44, -3747.47, -80.73, 5913.8],
        [-3747.47, -80.73, 5913.8, -3760.79, -78.18, 5920.44, -3756.26, -80.73, 5924.96],
        [-3756.26, -80.73, 5924.96, -3760.79, -78.18, 5920.44, -3761.25, -78.18, 5921.03],
        [-3761.25, -78.18, 5921.03, -3760.79, -78.18, 5920.44, -3766.07, -80.84, 5917.24],
        [-3760.79, -78.18, 5920.44, -3757.29, -80.84, 5906.08, -3766.07, -80.84, 5917.24]
      ]
    }],
    outline: [[-3756.38, 5923.91], [-3748.53, 5913.93], [-3757.16, 5907.13], [-3765.02, 5917.11]],
    doors: [
      { on: [[-3756.38, 5923.91], [-3748.53, 5913.93]], s: 6.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3757.16, 5907.13], [-3765.02, 5917.11]], s: 6.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1934 at Riedweg 3.1 under a saddle roof (ridge −66.1; batch 0 of 11/1725/959, 108 m²) on the slope above
    // the Riedweg. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot with a row of small windows, a hay door and a stable door are guessed after the houses and
    // barns of the Riedweg at Glaris.
    id: 'w326970896', name: 'the barn at Riedweg 3.1',
    exclude: [{ x: -3753.5, z: 5473, r: 3 }],
    floor: -78.84, storey: 2.65, base: -79.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -76.19, colour: C.barn },
    winUpTo: -76.19,
    parts: [
      { ring: [[-3753.45, 5480.35], [-3746.14, 5472.63], [-3753.51, 5465.65], [-3760.82, 5473.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3744.73, -68.2, 5472.59, -3750, -66.1, 5468.98, -3753.41, -68.2, 5481.76],
        [-3750, -66.1, 5468.98, -3757.3, -66.1, 5476.7, -3753.41, -68.2, 5481.76],
        [-3753.41, -68.2, 5481.76, -3757.3, -66.1, 5476.7, -3757.99, -66.1, 5477.43],
        [-3757.99, -66.1, 5477.43, -3757.3, -66.1, 5476.7, -3762.23, -67.98, 5473.41],
        [-3757.3, -66.1, 5476.7, -3750, -66.1, 5468.98, -3762.23, -67.98, 5473.41],
        [-3762.23, -67.98, 5473.41, -3750, -66.1, 5468.98, -3753.55, -67.98, 5464.24],
        [-3753.55, -67.98, 5464.24, -3750, -66.1, 5468.98, -3749.31, -66.1, 5468.25],
        [-3750, -66.1, 5468.98, -3744.73, -68.2, 5472.59, -3749.31, -66.1, 5468.25]
      ]
    }],
    outline: [[-3753.45, 5480.35], [-3746.14, 5472.63], [-3753.51, 5465.65], [-3760.82, 5473.37]],
    doors: [
      { on: [[-3753.45, 5480.35], [-3746.14, 5472.63]], s: 5.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Chummeralpstrasse 6.1 under a saddle roof (ridge 46.4; batch 2 of 11/1725/967, 143 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the barns and stables of the
    // Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: 'w213210190', name: 'the barn at Chummeralpstrasse 6.1',
    exclude: [{ x: -3745.8, z: 4611.7, r: 3 }],
    floor: 34.78, storey: 3.16, base: 33.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 37.94, colour: C.barn },
    winUpTo: 37.94,
    parts: [
      { ring: [[-3747.44, 4620.31], [-3737.24, 4610.31], [-3744.25, 4603.16], [-3754.45, 4613.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3740.03, 46.37, 4606.39, -3740.57, 46.37, 4606.92, -3736.18, 44.49, 4610.32],
        [-3740.57, 46.37, 4606.92, -3750.76, 46.37, 4616.92, -3736.18, 44.49, 4610.32],
        [-3736.18, 44.49, 4610.32, -3750.76, 46.37, 4616.92, -3747.45, 44.49, 4621.37],
        [-3747.45, 44.49, 4621.37, -3750.76, 46.37, 4616.92, -3751.3, 46.37, 4617.44],
        [-3751.3, 46.37, 4617.44, -3750.76, 46.37, 4616.92, -3755.51, 44.38, 4613.15],
        [-3755.51, 44.38, 4613.15, -3750.76, 46.37, 4616.92, -3744.24, 44.38, 4602.1],
        [-3750.76, 46.37, 4616.92, -3740.57, 46.37, 4606.92, -3744.24, 44.38, 4602.1],
        [-3740.57, 46.37, 4606.92, -3740.03, 46.37, 4606.39, -3744.24, 44.38, 4602.1]
      ]
    }],
    outline: [[-3747.44, 4620.31], [-3737.24, 4610.31], [-3744.25, 4603.16], [-3754.45, 4613.16]],
    doors: [
      { on: [[-3744.25, 4603.16], [-3754.45, 4613.16]], s: 7.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3747.44, 4620.31], [-3737.24, 4610.31]], s: 7.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1875 at Riedweg 1.1 under a saddle roof (ridge −97.7; batch 4 of 11/1725/956, 76 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a row
    // of small windows, a hay door and a stable door are guessed after the farmhouses and barns of Glaris on the valley
    // floor (about 1450 m).
    id: 'w221129688', name: 'the barn at Riedweg 1.1',
    exclude: [{ x: -3740.4, z: 5804.1, r: 3 }],
    floor: -108.48, storey: 2.95, base: -109.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -105.53, colour: C.barn },
    winUpTo: -105.53,
    parts: [
      { ring: [[-3742.53, 5810.01], [-3734.16, 5804.87], [-3738.23, 5798.25], [-3746.6, 5803.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3744.53, -97.68, 5806.76, -3736.16, -97.68, 5801.62, -3738.07, -99.48, 5797.56],
        [-3738.07, -99.48, 5797.56, -3736.16, -97.68, 5801.62, -3735.74, -97.68, 5801.35],
        [-3735.74, -97.68, 5801.35, -3736.16, -97.68, 5801.62, -3733.48, -99.48, 5805.03],
        [-3736.16, -97.68, 5801.62, -3744.53, -97.68, 5806.76, -3733.48, -99.48, 5805.03],
        [-3733.48, -99.48, 5805.03, -3744.53, -97.68, 5806.76, -3742.7, -99.48, 5810.7],
        [-3742.7, -99.48, 5810.7, -3744.53, -97.68, 5806.76, -3744.96, -97.68, 5807.03],
        [-3744.96, -97.68, 5807.03, -3744.53, -97.68, 5806.76, -3747.29, -99.48, 5803.24],
        [-3744.53, -97.68, 5806.76, -3738.07, -99.48, 5797.56, -3747.29, -99.48, 5803.24]
      ]
    }],
    outline: [[-3742.53, 5810.01], [-3734.16, 5804.87], [-3738.23, 5798.25], [-3746.6, 5803.4]],
    doors: [
      { on: [[-3742.53, 5810.01], [-3734.16, 5804.87]], s: 4.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3738.23, 5798.25], [-3746.6, 5803.4]], s: 4.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1900 at Eggastutz 1 (three storeys in the register) under a saddle roof (ridge −83.9; batches 5
    // and 6 of 11/1725/955, 196 m², the lower of them its annex on the west). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a Walser house is guessed after the farmhouses and barns of
    // Glaris on the valley floor (about 1450 m): a whitewashed ground floor under dark logs, green shutters, a carved
    // balcony to the valley.
    id: 'w221129679', name: 'the farmhouse at Eggastutz 1',
    exclude: [{ x: -3744.8, z: 5936.3, r: 3 }, { x: -3734.8, z: 5935.7, r: 3 }],
    floor: -95.46, storey: 3.21, base: -96.51, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -92.25, colour: C.logs },
    parts: [
      { ring: [[-3743.09, 5933.68], [-3745.13, 5932.44], [-3747.91, 5937.01], [-3742.58, 5940.26], [-3741.05, 5937.75]], roof: 0 },
      { ring: [[-3741.38, 5938.28], [-3732.27, 5943.83], [-3725.64, 5932.95], [-3732.85, 5928.56], [-3734.19, 5930.78], [-3739.39, 5927.61], [-3744.15, 5935.42]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3744.15, -84.46, 5935.42, -3744.49, -83.42, 5939.09, -3741.87, -83.42, 5934.8],
        [-3741.87, -83.42, 5934.8, -3744.49, -83.42, 5939.09, -3741.05, -84.69, 5937.75],
        [-3741.05, -84.69, 5937.75, -3744.49, -83.42, 5939.09, -3740.86, -84.97, 5938.4],
        [-3740.86, -84.97, 5938.4, -3744.49, -83.42, 5939.09, -3742.41, -84.97, 5940.95],
        [-3742.41, -84.97, 5940.95, -3744.49, -83.42, 5939.09, -3744.75, -83.42, 5939.52],
        [-3744.75, -83.42, 5939.52, -3744.49, -83.42, 5939.09, -3748.6, -86.3, 5937.18],
        [-3744.49, -83.42, 5939.09, -3744.15, -84.46, 5935.42, -3748.6, -86.3, 5937.18],
        [-3748.6, -86.3, 5937.18, -3744.15, -84.46, 5935.42, -3745.29, -86.3, 5931.75],
        [-3744.15, -84.46, 5935.42, -3743.09, -84.46, 5933.68, -3745.29, -86.3, 5931.75],
        [-3743.09, -84.46, 5933.68, -3742.83, -84.46, 5933.25, -3745.29, -86.3, 5931.75]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3741.05, -85.94, 5937.75, -3730.19, -83.9, 5940.42, -3741.87, -84.68, 5934.8],
        [-3730.19, -83.9, 5940.42, -3742.6, -83.9, 5932.86, -3741.87, -84.68, 5934.8],
        [-3741.87, -84.68, 5934.8, -3742.6, -83.9, 5932.86, -3744.15, -85.72, 5935.42],
        [-3745.2, -86.19, 5935.7, -3744.15, -85.72, 5935.42, -3743.24, -83.9, 5932.47],
        [-3744.15, -85.72, 5935.42, -3742.6, -83.9, 5932.86, -3743.24, -83.9, 5932.47],
        [-3743.24, -83.9, 5932.47, -3742.6, -83.9, 5932.86, -3739.64, -87.68, 5926.58],
        [-3739.64, -87.68, 5926.58, -3742.6, -83.9, 5932.86, -3734.44, -87.68, 5929.75],
        [-3742.6, -83.9, 5932.86, -3730.19, -83.9, 5940.42, -3734.44, -87.68, 5929.75],
        [-3733.1, -89.1, 5927.53, -3734.44, -87.68, 5929.75, -3724.61, -89.1, 5932.7],
        [-3734.44, -87.68, 5929.75, -3730.19, -83.9, 5940.42, -3724.61, -89.1, 5932.7],
        [-3724.61, -89.1, 5932.7, -3730.19, -83.9, 5940.42, -3729.55, -83.9, 5940.81],
        [-3729.55, -83.9, 5940.81, -3730.19, -83.9, 5940.42, -3732.02, -86.78, 5944.86],
        [-3730.19, -83.9, 5940.42, -3741.05, -85.94, 5937.75, -3732.02, -86.78, 5944.86],
        [-3741.05, -85.94, 5937.75, -3741.38, -86.32, 5938.28, -3732.02, -86.78, 5944.86],
        [-3741.38, -86.32, 5938.28, -3741.77, -86.78, 5938.92, -3732.02, -86.78, 5944.86]
      ]
    }],
    outline: [[-3741.37, 5938.28], [-3732.27, 5943.83], [-3725.64, 5932.95], [-3732.85, 5928.56], [-3734.19, 5930.78], [-3739.39, 5927.61], [-3743.09, 5933.68], [-3745.13, 5932.44], [-3747.91, 5937.01], [-3742.58, 5940.26]],
    balconies: [
      { on: [[-3732.27, 5943.83], [-3725.64, 5932.95]], s0: 0.5, s1: 12, floors: [-92.25], depth: 1.1, rail: 'carved' },
      { on: [[-3732.27, 5943.83], [-3725.64, 5932.95]], s0: 0.5, s1: 8.75, floors: [-89.04], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3725.64, 5932.95], [-3732.85, 5928.56]], s: 4.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3738.92, 5936.16, -83]]
  },
  {
    // A barn of 1870 at Chummeralpstrasse 2.1 under a saddle roof (ridge 26.1; batch 0 of 11/1725/967, 49 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the barns and stables of the
    // Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: 'w326970917', name: 'the barn at Chummeralpstrasse 2.1',
    exclude: [{ x: -3734.8, z: 4657.3, r: 3 }],
    floor: 16.84, storey: 2.65, base: 15.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 19.49, colour: C.barn },
    winUpTo: 19.49,
    parts: [
      { ring: [[-3729.8, 4656.68], [-3736.76, 4652.65], [-3739.8, 4657.91], [-3732.84, 4661.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3731.33, 26.06, 4659.34, -3738.3, 26.06, 4655.31, -3732.65, 24.95, 4662.62],
        [-3732.65, 24.95, 4662.62, -3738.3, 26.06, 4655.31, -3740.48, 24.95, 4658.09],
        [-3740.48, 24.95, 4658.09, -3738.3, 26.06, 4655.31, -3738.73, 26.06, 4655.06],
        [-3738.73, 26.06, 4655.06, -3738.3, 26.06, 4655.31, -3736.94, 24.73, 4651.97],
        [-3736.94, 24.73, 4651.97, -3738.3, 26.06, 4655.31, -3729.11, 24.73, 4656.49],
        [-3738.3, 26.06, 4655.31, -3731.33, 26.06, 4659.34, -3729.11, 24.73, 4656.49],
        [-3729.11, 24.73, 4656.49, -3731.33, 26.06, 4659.34, -3730.9, 26.06, 4659.59],
        [-3731.33, 26.06, 4659.34, -3732.65, 24.95, 4662.62, -3730.9, 26.06, 4659.59]
      ]
    }],
    outline: [[-3729.8, 4656.68], [-3736.76, 4652.65], [-3739.8, 4657.91], [-3732.84, 4661.93]],
    doors: [
      { on: [[-3739.8, 4657.91], [-3732.84, 4661.93]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3729.8, 4656.68], [-3736.76, 4652.65]], s: 4.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Chummeralpstrasse 16.1 high on the slope (ridge 173.2; batch 1 of 11/1725/972, 42 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over
    // a rubble foot are guessed after the barns and stables of the Chummastrasse and the Chummeralpstrasse on the slope
    // above Glaris (1540–1730 m).
    id: 'w128856419', name: 'the barn at Chummeralpstrasse 16.1',
    exclude: [{ x: -3722.4, z: 4146.8, r: 3 }],
    floor: 163.6, storey: 2.65, base: 162.55, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 166.25, colour: C.greyLogs },
    winUpTo: 166.25,
    parts: [
      { ring: [[-3717.55, 4146.98], [-3719.2, 4144.3], [-3717.76, 4143.42], [-3718.5, 4142.21], [-3727.2, 4147.36], [-3724.74, 4151.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3719.28, 173.21, 4149.22, -3719.81, 173.21, 4148.36, -3725.07, 171.11, 4152.76],
        [-3719.81, 173.21, 4148.36, -3722.22, 173.21, 4144.41, -3725.07, 171.11, 4152.76],
        [-3725.07, 171.11, 4152.76, -3722.22, 173.21, 4144.41, -3728.59, 171.11, 4147.02],
        [-3728.59, 171.11, 4147.02, -3722.22, 173.21, 4144.41, -3722.74, 173.21, 4143.56],
        [-3722.74, 173.21, 4143.56, -3722.22, 173.21, 4144.41, -3718.16, 171.66, 4140.84],
        [-3716.38, 171.66, 4143.75, -3718.16, 171.66, 4140.84, -3717.82, 172.15, 4144.63],
        [-3718.16, 171.66, 4140.84, -3722.22, 173.21, 4144.41, -3717.82, 172.15, 4144.63],
        [-3722.22, 173.21, 4144.41, -3719.81, 173.21, 4148.36, -3717.82, 172.15, 4144.63],
        [-3717.82, 172.15, 4144.63, -3719.81, 173.21, 4148.36, -3716.18, 172.15, 4147.31],
        [-3719.81, 173.21, 4148.36, -3719.28, 173.21, 4149.22, -3716.18, 172.15, 4147.31]
      ]
    }],
    outline: [[-3717.55, 4146.98], [-3719.2, 4144.3], [-3717.76, 4143.42], [-3718.5, 4142.21], [-3727.2, 4147.36], [-3724.74, 4151.38]],
    doors: [
      { on: [[-3724.74, 4151.38], [-3717.55, 4146.98]], s: 4.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3718.5, 4142.21], [-3727.2, 4147.36]], s: 5.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small barn of 1900 at Hitzenbodenstrasse 1.1 under a saddle roof (ridge 30.8; batch 5 of 11/1725/964, 28 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the farms of the Hitzenboden on the
    // slope above Glaris (about 1585 m).
    id: 'w326970915', name: 'the barn at Hitzenbodenstrasse 1.1',
    exclude: [{ x: -3718.3, z: 4966.6, r: 3 }],
    floor: 22.2, storey: 2.65, base: 21.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 24.85, colour: C.barn },
    winUpTo: 24.85,
    parts: [
      { ring: [[-3714.82, 4965.34], [-3719.43, 4963], [-3721.89, 4967.84], [-3717.28, 4970.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3721.44, 30.84, 4964.74, -3720.55, 30.84, 4965.19, -3719.87, 29.63, 4961.66],
        [-3719.87, 29.63, 4961.66, -3720.55, 30.84, 4965.19, -3713.48, 29.63, 4964.9],
        [-3720.55, 30.84, 4965.19, -3715.94, 30.84, 4967.53, -3713.48, 29.63, 4964.9],
        [-3713.48, 29.63, 4964.9, -3715.94, 30.84, 4967.53, -3715.05, 30.84, 4967.98],
        [-3715.05, 30.84, 4967.98, -3715.94, 30.84, 4967.53, -3716.84, 29.74, 4971.52],
        [-3715.94, 30.84, 4967.53, -3720.55, 30.84, 4965.19, -3716.84, 29.74, 4971.52],
        [-3716.84, 29.74, 4971.52, -3720.55, 30.84, 4965.19, -3723.23, 29.74, 4968.28],
        [-3720.55, 30.84, 4965.19, -3721.44, 30.84, 4964.74, -3723.23, 29.74, 4968.28]
      ]
    }],
    outline: [[-3714.82, 4965.34], [-3719.43, 4963], [-3721.89, 4967.84], [-3717.28, 4970.18]],
    doors: [
      { on: [[-3719.43, 4963], [-3721.89, 4967.84]], s: 2.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1900 at Chegelplatz 13 (three storeys) under a saddle roof (ridge −99.4; batch 7 of 11/1725/955,
    // 92 m²) and the flat-roofed block against its east side (batch 3, 45 m², to −102.8). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed after the farmhouses
    // and barns of Glaris on the valley floor (about 1450 m), the block of white render.
    id: 'w221129689', name: 'the farmhouse at Chegelplatz 13',
    exclude: [{ x: -3697.9, z: 5942.5, r: 3 }, { x: -3694.3, z: 5936.2, r: 3 }],
    floor: -112.48, storey: 3.3, base: -113.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -109.18, colour: C.logs },
    parts: [
      { ring: [[-3701.39, 5936.32], [-3704.68, 5944.1], [-3693.92, 5948.64], [-3691.1, 5941.32], [-3700.09, 5937.52], [-3699.86, 5936.97]], roof: 0 },
      { ring: [[-3696.74, 5931.19], [-3699.52, 5937.76], [-3691.47, 5941.16], [-3689.17, 5935.71], [-3697.34, 5933.9]], top: -102.78, colour: C.white, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3692.41, -99.39, 5944.73, -3703.05, -99.39, 5940.23, -3705.99, -102.71, 5944.63],
        [-3705.99, -102.71, 5944.63, -3703.05, -99.39, 5940.23, -3703.97, -99.39, 5939.84],
        [-3703.97, -99.39, 5939.84, -3703.05, -99.39, 5940.23, -3701.92, -102.71, 5935.01],
        [-3703.05, -99.39, 5940.23, -3699.74, -102.44, 5936.38, -3701.92, -102.71, 5935.01],
        [-3701.92, -102.71, 5935.01, -3699.74, -102.44, 5936.38, -3698.55, -102.71, 5936.43],
        [-3698.55, -102.71, 5936.43, -3699.74, -102.44, 5936.38, -3698.78, -102.33, 5936.99],
        [-3699.74, -102.44, 5936.38, -3703.05, -99.39, 5940.23, -3698.78, -102.33, 5936.99],
        [-3703.05, -99.39, 5940.23, -3692.41, -99.39, 5944.73, -3698.78, -102.33, 5936.99],
        [-3698.78, -102.33, 5936.99, -3692.41, -99.39, 5944.73, -3689.82, -102.33, 5940.78],
        [-3689.82, -102.33, 5940.78, -3692.41, -99.39, 5944.73, -3691.49, -99.39, 5945.11],
        [-3691.49, -99.39, 5945.11, -3692.41, -99.39, 5944.73, -3693.36, -102.71, 5949.97],
        [-3692.41, -99.39, 5944.73, -3705.99, -102.71, 5944.63, -3693.36, -102.71, 5949.97]
      ]
    }],
    outline: [[-3701.39, 5936.32], [-3704.68, 5944.1], [-3693.92, 5948.64], [-3691.1, 5941.32], [-3691.47, 5941.16], [-3689.17, 5935.71], [-3697.34, 5933.9], [-3696.74, 5931.19], [-3699.52, 5937.76], [-3700.09, 5937.52], [-3699.86, 5936.97]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-3693.92, 5948.64], [-3691.1, 5941.32]], s0: 0.5, s1: 7.25, floors: [-109.18, -105.88], depth: 1.1, rail: 'carved' },
      { on: [[-3693.92, 5948.64], [-3691.1, 5941.32]], s0: 3.25, s1: 5.25, floors: [-102.58], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3691.47, 5941.16], [-3689.17, 5935.71]], s: 2.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3699.95, 5942.51, -98.49]]
  },
  {
    // The joinery (Schreinerei) of 1900 at Chegelplatz 13a under saddle roofs (ridge −98.9; batch 1 of 11/1725/955, 174
    // m², which holds OpenStreetMap's w1531331625 too, the joinery's second building of the round's list). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a white rendered workshop floor with
    // a row of windows under dark boards, a wide workshop door and a door are guessed after the farmhouses and barns of
    // Glaris on the valley floor (about 1450 m).
    id: 'w221129681', name: 'the joinery at Chegelplatz 13a',
    exclude: [{ x: -3689.3, z: 5927.4, r: 3 }],
    floor: -112.08, storey: 3.26, base: -113.13, colour: C.white, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531331625'],
    timber: { from: -108.82, colour: C.barn },
    winUpTo: -108.82,
    parts: [
      { ring: [[-3697.33, 5933.88], [-3694.8, 5922.42], [-3693.35, 5922.75], [-3692.43, 5918.61], [-3681.32, 5921.06], [-3682.38, 5925.85], [-3684.61, 5925.36], [-3687, 5936.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3693, -100.81, 5917.71, -3688.26, -98.93, 5919.53, -3688.1, -98.93, 5918.8],
        [-3688.1, -98.93, 5918.8, -3688.26, -98.93, 5919.53, -3680.43, -102.24, 5920.49],
        [-3684.03, -101.28, 5926.26, -3681.81, -102.24, 5926.75, -3683.87, -101.28, 5925.52],
        [-3683.87, -101.28, 5925.52, -3681.81, -102.24, 5926.75, -3683.68, -101.28, 5924.63],
        [-3681.81, -102.24, 5926.75, -3680.43, -102.24, 5920.49, -3683.68, -101.28, 5924.63],
        [-3680.43, -102.24, 5920.49, -3688.26, -98.93, 5919.53, -3683.68, -101.28, 5924.63],
        [-3683.68, -101.28, 5924.63, -3688.26, -98.93, 5919.53, -3689.12, -98.93, 5923.43],
        [-3689.12, -98.93, 5923.43, -3688.26, -98.93, 5919.53, -3693.29, -100.53, 5922.51],
        [-3688.26, -98.93, 5919.53, -3693, -100.81, 5917.71, -3693.29, -100.53, 5922.51],
        [-3693.29, -100.53, 5922.51, -3693, -100.81, 5917.71, -3694.03, -100.81, 5922.34],
        [-3686.43, -101.36, 5937.08, -3692.06, -99.26, 5935.07, -3692.23, -99.26, 5935.8],
        [-3692.23, -99.26, 5935.8, -3692.06, -99.26, 5935.07, -3698.23, -101.47, 5934.47],
        [-3693.18, -100.66, 5922.01, -3695.37, -101.47, 5921.53, -3693.29, -100.66, 5922.51],
        [-3695.37, -101.47, 5921.53, -3698.23, -101.47, 5934.47, -3693.29, -100.66, 5922.51],
        [-3698.23, -101.47, 5934.47, -3692.06, -99.26, 5935.07, -3693.29, -100.66, 5922.51],
        [-3693.29, -100.66, 5922.51, -3692.06, -99.26, 5935.07, -3689.47, -99.26, 5923.35],
        [-3683.68, -101.36, 5924.63, -3689.47, -99.26, 5923.35, -3683.87, -101.36, 5925.52],
        [-3689.47, -99.26, 5923.35, -3692.06, -99.26, 5935.07, -3683.87, -101.36, 5925.52],
        [-3692.06, -99.26, 5935.07, -3686.43, -101.36, 5937.08, -3683.87, -101.36, 5925.52]
      ]
    }],
    steps: [
      [-3683.87, -101.36, 5925.52, -3683.87, -101.28, 5925.52, -3683.68, -101.36, 5924.63],
      [-3683.87, -101.28, 5925.52, -3683.68, -101.28, 5924.63, -3683.68, -101.36, 5924.63],
      [-3683.68, -101.28, 5924.63, -3689.12, -98.93, 5923.43, -3683.68, -101.36, 5924.63],
      [-3683.68, -101.36, 5924.63, -3689.12, -98.93, 5923.43, -3689.47, -99.26, 5923.35],
      [-3689.12, -98.93, 5923.43, -3693.29, -100.53, 5922.51, -3689.47, -99.26, 5923.35],
      [-3693.29, -100.53, 5922.51, -3693.29, -100.66, 5922.51, -3689.47, -99.26, 5923.35]
    ],
    outline: [[-3697.33, 5933.88], [-3694.8, 5922.42], [-3693.35, 5922.75], [-3692.43, 5918.61], [-3681.32, 5921.06], [-3682.38, 5925.85], [-3684.61, 5925.36], [-3687, 5936.19]],
    doors: [
      { on: [[-3687, 5936.19], [-3684.61, 5925.36]], s: 5.55, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-3687, 5936.19], [-3684.61, 5925.36]], s: 2.77, w: 2.6, colour: [0.22, 0.11, 0.05], garage: true }
    ]
  },
  {
    // A barn of 1900 at Chummastrasse 20.1 under a saddle roof (ridge 10.4; batch 1 of 11/1725/966, 49 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a
    // row of small windows, a hay door and a stable door are guessed after the barns and stables of the Chummastrasse and
    // the Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: 'w326970916', name: 'the barn at Chummastrasse 20.1',
    exclude: [{ x: -3684.3, z: 4715.2, r: 3 }],
    floor: 1.42, storey: 3.13, base: 0.37, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 4.55, colour: C.barn },
    winUpTo: 4.55,
    parts: [
      { ring: [[-3679.15, 4714.69], [-3687.11, 4710.86], [-3689.55, 4715.68], [-3681.67, 4719.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3680.95, 10.38, 4712.72, -3681.4, 10.38, 4713.61, -3677.79, 8.83, 4714.24],
        [-3677.79, 8.83, 4714.24, -3681.4, 10.38, 4713.61, -3681.23, 8.83, 4721.02],
        [-3681.4, 10.38, 4713.61, -3683.9, 10.38, 4718.55, -3681.23, 8.83, 4721.02],
        [-3681.23, 8.83, 4721.02, -3683.9, 10.38, 4718.55, -3684.35, 10.38, 4719.44],
        [-3684.35, 10.38, 4719.44, -3683.9, 10.38, 4718.55, -3690.9, 7.68, 4716.12],
        [-3690.9, 7.68, 4716.12, -3683.9, 10.38, 4718.55, -3687.56, 7.68, 4709.54],
        [-3683.9, 10.38, 4718.55, -3681.4, 10.38, 4713.61, -3687.56, 7.68, 4709.54],
        [-3681.4, 10.38, 4713.61, -3680.95, 10.38, 4712.72, -3687.56, 7.68, 4709.54]
      ]
    }],
    outline: [[-3679.15, 4714.69], [-3687.11, 4710.86], [-3689.55, 4715.68], [-3681.67, 4719.68]],
    doors: [
      { on: [[-3687.11, 4710.86], [-3689.55, 4715.68]], s: 2.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3689.55, 4715.68], [-3681.67, 4719.68]], s: 4.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hall without an address in the register south of the Rinerlodge, by the Landwasserstrasse, where OpenStreetMap
    // puts the Rinerlodge's node (most likely the camping's restaurant and reception): an L of wide halls under one low
    // saddle roof (ridge −100.3; batch 1 of 11/1725/956, 535 m²), a flat-roofed wing of two storeys along its west side
    // (batch 2, 275 m², to −103.3) and the lean-to on its south-east (batch 0, which holds OpenStreetMap's w1531331626, in
    // no quarter's list). The camping's photographs show a long building of brown boards with a terrace and big windows by
    // the lane (unsure which wall, or whether it is this hall); built after them: brown boards over a concrete foot with a
    // row of windows, wide doors to the road, the west wing of grey render.
    id: 'w1531331624', name: 'the camping restaurant south of the Rinerlodge',
    exclude: [{ x: -3671.8, z: 5844.2, r: 3 }, { x: -3665.8, z: 5839.4, r: 3 }, { x: -3663.5, z: 5857.8, r: 3 }],
    floor: -111.14, storey: 2.82, base: -112.19, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531331626'],
    timber: { from: -108.32, colour: C.larch },
    winUpTo: -108.32,
    parts: [
      { ring: [[-3673.08, 5833.77], [-3678.74, 5831.12], [-3677.5, 5828.48], [-3679.34, 5827.61], [-3678.13, 5825.01], [-3662.95, 5832.1], [-3676.02, 5860.1], [-3673.76, 5861.16], [-3674.99, 5863.78], [-3680.47, 5861.23], [-3677.98, 5855.89], [-3680.59, 5854.67], [-3674.07, 5840.7], [-3675.91, 5839.84]], top: -103.25, colour: C.lightGrey, timber: 'none' },
      { ring: [[-3677.49, 5815.42], [-3681.27, 5823.54], [-3662.95, 5832.1], [-3676.02, 5860.1], [-3667.97, 5863.86], [-3651.11, 5827.74]], roof: 0 },
      { ring: [[-3664.92, 5864.28], [-3667.59, 5863.03], [-3662.18, 5851.46], [-3659.52, 5852.7]], top: -102.86, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3659.14, -102.29, 5823.99, -3659.4, -102.52, 5823.32, -3659.61, -102.52, 5823.77],
        [-3671.94, -100.31, 5862.01, -3656.87, -100.31, 5829.73, -3662.97, -102.31, 5832.09],
        [-3656.87, -100.31, 5829.73, -3679.28, -100.31, 5819.27, -3662.97, -102.31, 5832.09],
        [-3663.16, -102.52, 5832.55, -3662.97, -102.31, 5832.09, -3681.94, -102.52, 5823.78],
        [-3662.97, -102.31, 5832.09, -3679.28, -100.31, 5819.27, -3681.94, -102.52, 5823.78],
        [-3681.94, -102.52, 5823.78, -3679.28, -100.31, 5819.27, -3679.73, -100.31, 5819.06],
        [-3679.73, -100.31, 5819.06, -3679.28, -100.31, 5819.27, -3677.73, -102.52, 5814.76],
        [-3677.73, -102.52, 5814.76, -3679.28, -100.31, 5819.27, -3659.4, -102.52, 5823.32],
        [-3679.28, -100.31, 5819.27, -3656.87, -100.31, 5829.73, -3659.4, -102.52, 5823.32],
        [-3656.87, -100.31, 5829.73, -3651.12, -102.29, 5827.73, -3659.4, -102.52, 5823.32],
        [-3659.4, -102.52, 5823.32, -3651.12, -102.29, 5827.73, -3650.45, -102.52, 5827.5],
        [-3654.66, -102.52, 5836.52, -3650.45, -102.52, 5827.5, -3654.89, -102.29, 5835.82],
        [-3650.45, -102.52, 5827.5, -3651.12, -102.29, 5827.73, -3654.89, -102.29, 5835.82],
        [-3651.12, -102.29, 5827.73, -3656.87, -100.31, 5829.73, -3654.89, -102.29, 5835.82],
        [-3656.87, -100.31, 5829.73, -3671.94, -100.31, 5862.01, -3654.89, -102.29, 5835.82],
        [-3654.89, -102.29, 5835.82, -3671.94, -100.31, 5862.01, -3654.66, -102.52, 5836.52],
        [-3654.66, -102.52, 5836.52, -3671.94, -100.31, 5862.01, -3667.73, -102.52, 5864.52],
        [-3667.73, -102.52, 5864.52, -3671.94, -100.31, 5862.01, -3672.15, -100.31, 5862.46],
        [-3672.15, -100.31, 5862.46, -3671.94, -100.31, 5862.01, -3676.69, -102.52, 5860.34],
        [-3671.94, -100.31, 5862.01, -3662.97, -102.31, 5832.09, -3676.69, -102.52, 5860.34],
        [-3676.69, -102.52, 5860.34, -3662.97, -102.31, 5832.09, -3663.4, -102.52, 5831.89],
        [-3654.89, -102.29, 5835.82, -3655.11, -102.52, 5836.31, -3654.66, -102.52, 5836.52]
      ]
    }],
    outline: [[-3677.49, 5815.42], [-3681.27, 5823.54], [-3678.13, 5825.01], [-3679.34, 5827.61], [-3677.5, 5828.48], [-3678.74, 5831.12], [-3673.08, 5833.77], [-3675.91, 5839.84], [-3674.07, 5840.7], [-3680.59, 5854.67], [-3677.98, 5855.89], [-3680.47, 5861.23], [-3674.99, 5863.78], [-3673.76, 5861.16], [-3667.97, 5863.86], [-3667.58, 5863.03], [-3664.92, 5864.28], [-3659.52, 5852.7], [-3662.18, 5851.46], [-3651.11, 5827.74]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3664.92, 5864.28], [-3659.52, 5852.7]], s: 3.19, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-3664.92, 5864.28], [-3659.52, 5852.7]], s: 9.58, w: 3.2, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The Rinerlodge (Maxon Rinerlodge in the register; three storeys), the hostel of the Rinerhorn's valley station by
    // the camping at Glaris, under a gently pitched saddle roof (ridge −95.5; batch 3 of 11/1725/956, 252 m²). Two
    // photographs of its own (the camping's pages, fairly sure: the block of three storeys by the camping's lane, its
    // size, the forest behind it) show its storeys clad in pale silver-grey boards, white windows in pairs and a red sign
    // by the door; no balconies. Built after them: the ground floor of grey render (the boards there are left out), the
    // upper storeys of grey boards.
    id: 'w221129673', name: 'the Rinerlodge at Landwasserstrasse 62',
    exclude: [{ x: -3663.8, z: 5803.6, r: 3 }],
    floor: -109.31, storey: 3.3, base: -110.36, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -106.01, colour: C.silverBoards },
    modern: true,
    parts: [
      { ring: [[-3651.99, 5802.38], [-3670.13, 5793.67], [-3675.55, 5804.96], [-3657.42, 5813.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3672.88, -95.51, 5799.38, -3654.74, -95.51, 5808.09, -3650.99, -98.94, 5802.02],
        [-3650.99, -98.94, 5802.02, -3654.74, -95.51, 5808.09, -3654.06, -95.51, 5808.42],
        [-3654.06, -95.51, 5808.42, -3654.74, -95.51, 5808.09, -3657.06, -98.83, 5814.67],
        [-3654.74, -95.51, 5808.09, -3672.88, -95.51, 5799.38, -3657.06, -98.83, 5814.67],
        [-3657.06, -98.83, 5814.67, -3672.88, -95.51, 5799.38, -3676.56, -98.83, 5805.31],
        [-3676.56, -98.83, 5805.31, -3672.88, -95.51, 5799.38, -3673.55, -95.51, 5799.06],
        [-3673.55, -95.51, 5799.06, -3672.88, -95.51, 5799.38, -3670.48, -98.94, 5792.66],
        [-3672.88, -95.51, 5799.38, -3650.99, -98.94, 5802.02, -3670.48, -98.94, 5792.66]
      ]
    }],
    outline: [[-3651.99, 5802.38], [-3670.13, 5793.67], [-3675.55, 5804.96], [-3657.42, 5813.67]],
    doors: [
      { on: [[-3651.99, 5802.38], [-3670.13, 5793.67]], s: 10.06, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A stable of 1968 at Chummastrasse 18.2 under a saddle roof (ridge 10.6; batch 7 of 11/1726/967, 127 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards, a row of windows, hay and stable doors are guessed after the farm buildings of today in the barns and
    // stables of the Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: 'w213210204', name: 'the stable at Chummastrasse 18.2',
    exclude: [{ x: -3658.7, z: 4647.2, r: 3 }],
    floor: -0.24, storey: 2.73, base: -1.29, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 2.49, colour: C.larch },
    winUpTo: 2.49,
    parts: [
      { ring: [[-3655.04, 4654.47], [-3652.57, 4642.01], [-3662.24, 4640.09], [-3664.77, 4652.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3661.38, 10.57, 4653.41, -3658.87, 10.57, 4640.76, -3663.03, 8.84, 4638.92],
        [-3663.03, 8.84, 4638.92, -3658.87, 10.57, 4640.76, -3658.68, 10.57, 4639.78],
        [-3658.68, 10.57, 4639.78, -3658.87, 10.57, 4640.76, -3651.4, 7.95, 4641.22],
        [-3651.4, 7.95, 4641.22, -3658.87, 10.57, 4640.76, -3654.25, 7.95, 4655.62],
        [-3658.87, 10.57, 4640.76, -3661.38, 10.57, 4653.41, -3654.25, 7.95, 4655.62],
        [-3654.25, 7.95, 4655.62, -3661.38, 10.57, 4653.41, -3661.57, 10.57, 4654.39],
        [-3661.57, 10.57, 4654.39, -3661.38, 10.57, 4653.41, -3665.95, 8.84, 4653.66],
        [-3661.38, 10.57, 4653.41, -3663.03, 8.84, 4638.92, -3665.95, 8.84, 4653.66]
      ]
    }],
    outline: [[-3655.04, 4654.47], [-3652.57, 4642.01], [-3662.24, 4640.09], [-3664.77, 4652.84]],
    doors: [
      { on: [[-3655.04, 4654.47], [-3652.57, 4642.01]], s: 6.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3662.24, 4640.09], [-3664.77, 4652.84]], s: 6.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1960 at Riedweg 1 (two storeys and its attic) under saddle roofs (ridges −90.8 and −91.0;
    // batches 2 and 0 of 11/1725/958, 185 m²) and the annex on its east (batch 1, which holds OpenStreetMap's w1531327336,
    // in no quarter's list). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // cream render under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after
    // the houses and barns of the Riedweg at Glaris.
    id: 'w221129686', name: 'the house of flats at Riedweg 1',
    exclude: [{ x: -3653.9, z: 5572.9, r: 3 }, { x: -3649.8, z: 5566.7, r: 3 }, { x: -3664, z: 5570.9, r: 3 }],
    floor: -104.15, storey: 2.65, base: -105.2, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1531327336'],
    timber: { from: -96.2, colour: C.larch },
    parts: [
      { ring: [[-3656.31, 5570.04], [-3655.45, 5570.54], [-3653.07, 5566.4], [-3648.1, 5569.26], [-3653.9, 5579.34], [-3659.73, 5575.99]], roof: 0 },
      { ring: [[-3652.87, 5566.52], [-3650.89, 5563.09], [-3646.08, 5565.86], [-3648.73, 5570.46]], roof: 1 },
      { ring: [[-3659.73, 5575.99], [-3660.17, 5575.74], [-3661.32, 5577.73], [-3671.85, 5572.22], [-3667.7, 5564.28], [-3656.39, 5570.19]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3656.32, -91.69, 5577.95, -3658.96, -91.69, 5576.43, -3656.7, -91.89, 5578.6],
        [-3658.96, -91.69, 5576.43, -3659.89, -91.89, 5576.76, -3656.7, -91.89, 5578.6],
        [-3659.89, -91.89, 5576.76, -3658.96, -91.69, 5576.43, -3659.52, -91.89, 5576.11],
        [-3659.89, -91.89, 5576.76, -3656.7, -90.78, 5578.6, -3658.96, -91.69, 5576.43],
        [-3656.7, -90.78, 5578.6, -3656.32, -90.78, 5577.95, -3658.96, -91.69, 5576.43],
        [-3656.32, -90.78, 5577.95, -3654.57, -90.78, 5574.9, -3658.96, -91.69, 5576.43],
        [-3654.57, -90.78, 5574.9, -3657.98, -90.78, 5572.94, -3658.96, -91.69, 5576.43],
        [-3659.89, -91.89, 5576.76, -3658.96, -91.69, 5576.43, -3660.75, -91.89, 5576.27],
        [-3660.75, -91.89, 5576.27, -3658.96, -91.69, 5576.43, -3658.63, -90.78, 5572.57],
        [-3658.96, -91.69, 5576.43, -3657.98, -90.78, 5572.94, -3658.63, -90.78, 5572.57],
        [-3655.45, -91.68, 5570.54, -3655.07, -91.89, 5569.89, -3655.51, -91.68, 5570.5],
        [-3655.07, -91.89, 5569.89, -3656.58, -91.89, 5569.02, -3655.51, -91.68, 5570.5],
        [-3656.58, -91.89, 5569.02, -3658.63, -90.78, 5572.57, -3655.51, -91.68, 5570.5],
        [-3658.63, -90.78, 5572.57, -3657.98, -90.78, 5572.94, -3655.51, -91.68, 5570.5],
        [-3657.98, -90.78, 5572.94, -3654.57, -90.78, 5574.9, -3655.51, -91.68, 5570.5],
        [-3654.57, -90.78, 5574.9, -3650.52, -90.78, 5567.87, -3655.51, -91.68, 5570.5],
        [-3655.51, -91.68, 5570.5, -3650.52, -90.78, 5567.87, -3655.59, -91.76, 5570.15],
        [-3655.51, -91.68, 5570.5, -3655.59, -91.76, 5570.15, -3656.1, -91.89, 5570.16],
        [-3656.1, -91.89, 5570.16, -3655.59, -91.76, 5570.15, -3653.35, -91.89, 5565.38],
        [-3655.59, -91.76, 5570.15, -3650.52, -90.78, 5567.87, -3653.35, -91.89, 5565.38],
        [-3653.35, -91.89, 5565.38, -3650.52, -90.78, 5567.87, -3650.15, -90.78, 5567.22],
        [-3650.15, -90.78, 5567.22, -3650.52, -90.78, 5567.87, -3647.08, -91.67, 5568.99],
        [-3650.52, -90.78, 5567.87, -3654.57, -90.78, 5574.9, -3647.08, -91.67, 5568.99],
        [-3647.08, -91.67, 5568.99, -3654.57, -90.78, 5574.9, -3653.63, -91.67, 5580.37],
        [-3654.57, -90.78, 5574.9, -3656.32, -90.78, 5577.95, -3653.63, -91.67, 5580.37],
        [-3656.32, -90.78, 5577.95, -3656.7, -90.78, 5578.6, -3653.63, -91.67, 5580.37]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3653.86, -90.78, 5567.78, -3653.07, -91.24, 5566.4, -3653.88, -90.78, 5567.78],
        [-3653.88, -90.78, 5567.78, -3653.07, -91.24, 5566.4, -3650.99, -92.44, 5562.75],
        [-3653.07, -91.24, 5566.4, -3652.92, -91.24, 5566.49, -3650.99, -92.44, 5562.75],
        [-3652.92, -91.24, 5566.49, -3652.87, -91.24, 5566.52, -3650.99, -92.44, 5562.75],
        [-3652.87, -91.24, 5566.52, -3648.1, -91.24, 5569.26, -3650.99, -92.44, 5562.75],
        [-3650.99, -92.44, 5562.75, -3648.1, -91.24, 5569.26, -3645.74, -92.44, 5565.77],
        [-3645.74, -92.44, 5565.77, -3648.1, -91.24, 5569.26, -3648.64, -90.78, 5570.8],
        [-3648.1, -91.24, 5569.26, -3648.78, -90.85, 5570.43, -3648.64, -90.78, 5570.8],
        [-3648.78, -90.85, 5570.44, -3648.9, -90.78, 5570.65, -3648.64, -90.78, 5570.8]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3656.39, -92.11, 5570.19, -3669.21, -91.03, 5567.16, -3658.02, -91.03, 5573.02],
        [-3658.02, -91.03, 5573.02, -3669.21, -91.03, 5567.16, -3659.73, -92.32, 5575.99],
        [-3656.7, -92.67, 5578.6, -3656.32, -92.38, 5577.95, -3659.89, -92.61, 5576.76],
        [-3656.32, -92.38, 5577.95, -3659.73, -92.32, 5575.99, -3659.89, -92.61, 5576.76],
        [-3659.89, -92.61, 5576.76, -3659.73, -92.32, 5575.99, -3661.03, -93.46, 5578.73],
        [-3661.03, -93.46, 5578.73, -3659.73, -92.32, 5575.99, -3672.87, -93.46, 5572.54],
        [-3659.73, -92.32, 5575.99, -3669.21, -91.03, 5567.16, -3672.87, -93.46, 5572.54],
        [-3672.87, -93.46, 5572.54, -3669.21, -91.03, 5567.16, -3669.87, -91.03, 5566.82],
        [-3669.87, -91.03, 5566.82, -3669.21, -91.03, 5567.16, -3668.02, -92.36, 5563.26],
        [-3669.21, -91.03, 5567.16, -3656.39, -92.11, 5570.19, -3668.02, -92.36, 5563.26],
        [-3656.39, -92.11, 5570.19, -3656.31, -92.16, 5570.04, -3668.02, -92.36, 5563.26],
        [-3668.02, -92.36, 5563.26, -3656.31, -92.16, 5570.04, -3655.14, -92.36, 5570],
        [-3655.14, -92.36, 5570, -3656.31, -92.16, 5570.04, -3655.45, -92.15, 5570.54]
      ]
    }],
    outline: [[-3656.39, 5570.19], [-3667.7, 5564.28], [-3671.85, 5572.22], [-3661.32, 5577.73], [-3660.17, 5575.74], [-3653.9, 5579.34], [-3648.77, 5570.42], [-3648.73, 5570.46], [-3646.08, 5565.86], [-3650.89, 5563.09], [-3652.87, 5566.52], [-3653.07, 5566.4], [-3655.45, 5570.54], [-3656.31, 5570.04]],
    balconies: [
      { on: [[-3659.73, 5575.99], [-3653.9, 5579.34]], s0: 0.5, s1: 4, floors: [-101.5], depth: 1.3, rail: 'timber' },
      { on: [[-3659.73, 5575.99], [-3653.9, 5579.34]], s0: 0.5, s1: 6, floors: [-98.85, -96.2], depth: 1.3, rail: 'timber' },
      { on: [[-3659.73, 5575.99], [-3653.9, 5579.34]], s0: 3, s1: 5, floors: [-93.55], depth: 1.3, rail: 'timber' },
      { on: [[-3671.85, 5572.22], [-3661.32, 5577.73]], s0: 0.5, s1: 11.25, floors: [-101.5, -98.85, -96.2], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3648.73, 5570.46], [-3646.08, 5565.86]], s: 2.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3653.63, 5575.07, -89.88]]
  },
  {
    // A house of 1900 at Riedweg 3 (two storeys) under a saddle roof (ridge −90.4; batch 3 of 11/1726/959, 102 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the houses and barns of the Riedweg at Glaris: a whitewashed ground floor under dark logs, green shutters, a
    // carved balcony to the valley.
    id: 'w221129676', name: 'the farmhouse at Riedweg 3',
    exclude: [{ x: -3642.8, z: 5555, r: 3 }],
    floor: -102.51, storey: 3.04, base: -103.56, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -96.43, colour: C.logs },
    parts: [
      { ring: [[-3650.23, 5554.84], [-3646, 5548.47], [-3635.59, 5553.74], [-3641.09, 5561.57], [-3645.2, 5559.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3640.8, -92.62, 5562.89, -3651.55, -93.4, 5555.01, -3645.78, -90.41, 5560.03],
        [-3636.16, -92.24, 5554.55, -3639.14, -90.41, 5551.88, -3644.77, -90.61, 5559.46],
        [-3644.77, -90.61, 5559.46, -3639.14, -90.41, 5551.88, -3645.14, -90.41, 5559.24],
        [-3645.14, -90.41, 5559.24, -3639.14, -90.41, 5551.88, -3645.84, -90.73, 5558.65],
        [-3645.84, -90.73, 5558.65, -3639.14, -90.41, 5551.88, -3646.27, -93, 5548.88],
        [-3646.34, -93.4, 5547.19, -3646.27, -93, 5548.88, -3638.49, -90.41, 5551.08],
        [-3646.27, -93, 5548.88, -3639.14, -90.41, 5551.88, -3638.49, -90.41, 5551.08],
        [-3639.14, -90.41, 5551.88, -3636.16, -92.24, 5554.55, -3638.49, -90.41, 5551.08],
        [-3638.49, -90.41, 5551.08, -3636.16, -92.24, 5554.55, -3634.12, -92.62, 5553.39],
        [-3634.12, -92.62, 5553.39, -3636.16, -92.24, 5554.55, -3640.8, -92.62, 5562.89],
        [-3636.16, -92.24, 5554.55, -3644.77, -90.61, 5559.46, -3640.8, -92.62, 5562.89],
        [-3640.8, -92.62, 5562.89, -3644.77, -90.61, 5559.46, -3645.78, -90.41, 5560.03],
        [-3644.77, -90.61, 5559.46, -3645.14, -90.41, 5559.24, -3645.78, -90.41, 5560.03],
        [-3645.14, -90.41, 5559.24, -3645.84, -90.73, 5558.65, -3645.78, -90.41, 5560.03],
        [-3645.78, -90.41, 5560.03, -3645.84, -90.73, 5558.65, -3651.55, -93.4, 5555.01],
        [-3645.84, -90.73, 5558.65, -3646.27, -93, 5548.88, -3651.55, -93.4, 5555.01],
        [-3646.27, -93, 5548.88, -3646.34, -93.4, 5547.19, -3651.55, -93.4, 5555.01]
      ]
    }],
    outline: [[-3650.23, 5554.84], [-3646, 5548.47], [-3635.59, 5553.74], [-3641.09, 5561.57], [-3645.2, 5559.21]],
    balconies: [
      { on: [[-3641.09, 5561.57], [-3635.59, 5553.74]], s0: 0.5, s1: 9, floors: [-99.47, -96.43], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3641.09, 5561.57], [-3635.59, 5553.74]], s: 4.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3642.53, 5557.47, -89.51]]
  },
  {
    // The second house of 1900 at Riedweg 3 (two storeys), against the farmhouse's south side under a lower saddle roof
    // (ridge −92.8; batch 2 of 11/1726/959, 60 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a Walser house is guessed after the houses and barns of the Riedweg at Glaris: a whitewashed
    // ground floor under dark logs, red shutters.
    id: 'w1531327337', name: 'the house at Riedweg 3, south',
    exclude: [{ x: -3641.1, z: 5546.2, r: 3 }],
    floor: -101.95, storey: 2.65, base: -103, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -96.65, colour: C.logs },
    parts: [
      { ring: [[-3645.96, 5548.49], [-3644.93, 5546.86], [-3645.14, 5546.74], [-3642.67, 5541.41], [-3635.73, 5544.64], [-3639.1, 5551.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3638.21, -94.29, 5552.36, -3634.4, -94.29, 5544.16, -3638.95, -94.03, 5551.97],
        [-3638.95, -94.03, 5551.97, -3634.4, -94.29, 5544.16, -3639.1, -93.98, 5551.9],
        [-3634.4, -94.29, 5544.16, -3639.05, -92.85, 5543.1, -3639.1, -93.98, 5551.9],
        [-3639.1, -93.98, 5551.9, -3639.05, -92.85, 5543.1, -3642.38, -92.85, 5550.27],
        [-3647.25, -94.21, 5550.35, -3646, -94.1, 5548.47, -3647.81, -94.4, 5550.09],
        [-3647.81, -94.4, 5550.09, -3646, -94.1, 5548.47, -3646.72, -94.4, 5547.76],
        [-3646.72, -94.4, 5547.76, -3646, -94.1, 5548.47, -3646.34, -94.37, 5547.19],
        [-3646, -94.1, 5548.47, -3645.96, -94.09, 5548.49, -3646.34, -94.37, 5547.19],
        [-3645.96, -94.09, 5548.49, -3642.38, -92.85, 5550.27, -3646.34, -94.37, 5547.19],
        [-3642.38, -92.85, 5550.27, -3639.05, -92.85, 5543.1, -3646.34, -94.37, 5547.19],
        [-3646.43, -94.4, 5547.13, -3646.34, -94.37, 5547.19, -3643.16, -94.4, 5540.09],
        [-3646.34, -94.37, 5547.19, -3639.05, -92.85, 5543.1, -3643.16, -94.4, 5540.09],
        [-3643.16, -94.4, 5540.09, -3639.05, -92.85, 5543.1, -3638.63, -92.85, 5542.19],
        [-3639.05, -92.85, 5543.1, -3634.4, -94.29, 5544.16, -3638.63, -92.85, 5542.19]
      ]
    }],
    outline: [[-3645.96, 5548.49], [-3644.93, 5546.86], [-3645.14, 5546.74], [-3642.67, 5541.41], [-3635.73, 5544.64], [-3639.1, 5551.9]],
    doors: [
      { on: [[-3639.1, 5551.9], [-3635.73, 5544.64]], s: 4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3640.25, 5547.82, -91.95]]
  },
  {
    // A barn of 1800 at Chummeralpstrasse 8.1 under a saddle roof (ridge 54.5; batch 1 of 11/1726/968, 69 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over
    // a rubble foot are guessed after the barns and stables of the Chummastrasse and the Chummeralpstrasse on the slope
    // above Glaris (1540–1730 m).
    id: 'w213210172', name: 'the barn at Chummeralpstrasse 8.1',
    exclude: [{ x: -3635.6, z: 4495.1, r: 3 }],
    floor: 43.69, storey: 2.65, base: 42.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 46.34, colour: C.greyLogs },
    winUpTo: 46.34,
    parts: [
      { ring: [[-3629.85, 4491.87], [-3634.36, 4489.04], [-3636.19, 4491.96], [-3637.34, 4491.23], [-3641.38, 4497.67], [-3635.71, 4501.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3633.79, 54.49, 4498.15, -3639.45, 54.49, 4494.6, -3642.41, 52.83, 4497.9],
        [-3642.41, 52.83, 4497.9, -3639.45, 54.49, 4494.6, -3640.09, 54.49, 4494.2],
        [-3640.09, 54.49, 4494.2, -3639.45, 54.49, 4494.6, -3637.58, 52.89, 4490.2],
        [-3637.58, 52.89, 4490.2, -3639.45, 54.49, 4494.6, -3636.42, 52.89, 4490.92],
        [-3639.45, 54.49, 4494.6, -3633.79, 54.49, 4498.15, -3636.42, 52.89, 4490.92],
        [-3634.59, 51.72, 4488.01, -3636.42, 52.89, 4490.92, -3628.81, 51.72, 4491.64],
        [-3636.42, 52.89, 4490.92, -3633.79, 54.49, 4498.15, -3628.81, 51.72, 4491.64],
        [-3628.81, 51.72, 4491.64, -3633.79, 54.49, 4498.15, -3633.15, 54.49, 4498.55],
        [-3633.15, 54.49, 4498.55, -3633.79, 54.49, 4498.15, -3635.48, 52.83, 4502.25],
        [-3633.79, 54.49, 4498.15, -3642.41, 52.83, 4497.9, -3635.48, 52.83, 4502.25]
      ]
    }],
    outline: [[-3629.85, 4491.87], [-3634.36, 4489.04], [-3636.19, 4491.96], [-3637.34, 4491.23], [-3641.38, 4497.67], [-3635.71, 4501.22]],
    doors: [
      { on: [[-3634.36, 4489.04], [-3636.19, 4491.96]], s: 1.72, w: 2.55, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3635.71, 4501.22], [-3629.85, 4491.87]], s: 5.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Chummastrasse 18 (two storeys) under a saddle roof (ridge 8.6; batch 2 of 11/1726/967, 126 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the barns and stables of the Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m):
    // a whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w213210212', name: 'the farmhouse at Chummastrasse 18',
    exclude: [{ x: -3635.9, z: 4626.4, r: 3 }],
    floor: -3.64, storey: 3.09, base: -4.69, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 2.54, colour: C.logs },
    parts: [
      { ring: [[-3628.07, 4625.89], [-3637.93, 4618.59], [-3643.88, 4627.19], [-3634.33, 4634.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3631.21, 8.59, 4630.09, -3640.91, 8.59, 4622.9, -3644.91, 5.6, 4627.36],
        [-3644.91, 5.6, 4627.36, -3640.91, 8.59, 4622.9, -3641.51, 8.59, 4622.45],
        [-3641.51, 8.59, 4622.45, -3640.91, 8.59, 4622.9, -3638.1, 5.6, 4617.52],
        [-3638.1, 5.6, 4617.52, -3640.91, 8.59, 4622.9, -3627.02, 5.6, 4625.73],
        [-3640.91, 8.59, 4622.9, -3631.21, 8.59, 4630.09, -3627.02, 5.6, 4625.73],
        [-3627.02, 5.6, 4625.73, -3631.21, 8.59, 4630.09, -3630.6, 8.59, 4630.53],
        [-3630.6, 8.59, 4630.53, -3631.21, 8.59, 4630.09, -3634.18, 5.6, 4635.32],
        [-3631.21, 8.59, 4630.09, -3644.91, 5.6, 4627.36, -3634.18, 5.6, 4635.32]
      ]
    }],
    outline: [[-3628.07, 4625.89], [-3637.93, 4618.59], [-3643.88, 4627.19], [-3634.33, 4634.27]],
    balconies: [
      { on: [[-3634.33, 4634.27], [-3628.07, 4625.89]], s0: 0.5, s1: 9.75, floors: [-0.55, 2.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3643.88, 4627.19], [-3634.33, 4634.27]], s: 5.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3638.23, 4626, 9.49]]
  },
  {
    // A barn without an address in the register north of the house at Riedweg 19 under a saddle roof (ridge −78.3; batch 1
    // of 11/1726/961, 47 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot with a row of small windows, a hay door and a stable door are guessed after the
    // houses and barns of the Riedweg at Glaris.
    id: 'w1531327339', name: 'the barn north of Riedweg 19',
    exclude: [{ x: -3630.7, z: 5305, r: 3 }],
    floor: -86.08, storey: 3.09, base: -87.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -82.99, colour: C.barn },
    winUpTo: -82.99,
    parts: [
      { ring: [[-3633.68, 5308.03], [-3635.2, 5307.52], [-3633.09, 5301.24], [-3626.16, 5303.58], [-3628.15, 5309.48]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3628.15, -79.52, 5309.48, -3629.2, -78.32, 5302.55, -3630.56, -78.57, 5308.67],
        [-3630.6, -78.57, 5308.79, -3630.56, -78.57, 5308.67, -3631.23, -78.32, 5308.58],
        [-3630.56, -78.57, 5308.67, -3629.2, -78.32, 5302.55, -3631.23, -78.32, 5308.58],
        [-3631.23, -78.32, 5308.58, -3629.2, -78.32, 5302.55, -3633.59, -79.06, 5307.78],
        [-3633.91, -79.06, 5308.74, -3633.68, -79.06, 5308.03, -3636.15, -79.77, 5307.99],
        [-3633.68, -79.06, 5308.03, -3633.59, -79.06, 5307.78, -3636.15, -79.77, 5307.99],
        [-3636.15, -79.77, 5307.99, -3633.59, -79.06, 5307.78, -3633.56, -79.77, 5300.29],
        [-3633.59, -79.06, 5307.78, -3629.2, -78.32, 5302.55, -3633.56, -79.77, 5300.29],
        [-3633.56, -79.77, 5300.29, -3629.2, -78.32, 5302.55, -3628.96, -78.32, 5301.84],
        [-3628.96, -78.32, 5301.84, -3629.2, -78.32, 5302.55, -3625.21, -79.8, 5303.11],
        [-3629.2, -78.32, 5302.55, -3628.15, -79.52, 5309.48, -3625.21, -79.8, 5303.11],
        [-3628.15, -79.52, 5309.48, -3627.44, -79.8, 5309.72, -3625.21, -79.8, 5303.11]
      ]
    }],
    outline: [[-3633.68, 5308.03], [-3635.2, 5307.52], [-3633.09, 5301.24], [-3626.16, 5303.58], [-3628.15, 5309.48]],
    doors: [
      { on: [[-3628.15, 5309.48], [-3626.16, 5303.58]], s: 3.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3626.16, 5303.58], [-3633.09, 5301.24]], s: 3.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Riedweg 19 (two storeys) under saddle roofs (ridge −73.9; batches 2, 0 and 5 of 11/1726/961, 262 m², the
    // lowest its annex on the east). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): off-white render under a top storey of dark logs, brown shutters and timber balconies to the valley are
    // guessed after the houses and barns of the Riedweg at Glaris.
    id: 'w221129685', name: 'the house at Riedweg 19',
    exclude: [{ x: -3619.9, z: 5318.8, r: 3 }, { x: -3628.9, z: 5318.8, r: 3 }, { x: -3632.6, z: 5312.7, r: 3 }],
    floor: -86.45, storey: 3.05, base: -87.5, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -80.35, colour: C.logs },
    parts: [
      { ring: [[-3621.36, 5314.46], [-3615.79, 5316.33], [-3618.51, 5323.07], [-3624.64, 5321.01]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3637.3, 5326.01], [-3634.77, 5317.27], [-3633.57, 5317.61], [-3630.56, 5308.67], [-3620.55, 5312.04], [-3623.2, 5319.91], [-3623.51, 5319.81], [-3625.74, 5324.83], [-3626.95, 5329.01]], roof: 1 },
      { ring: [[-3634.98, 5317.98], [-3635.21, 5317.9], [-3634.3, 5314.73], [-3635.76, 5314.23], [-3633.59, 5307.78], [-3630.6, 5308.79]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3623.72, -80.01, 5319.74, -3624.41, -80.42, 5321.08, -3623.51, -80.01, 5319.81],
        [-3623.51, -80.01, 5319.81, -3624.41, -80.42, 5321.08, -3623.2, -80.01, 5319.91],
        [-3623.2, -80.01, 5319.91, -3617.34, -79.56, 5320.17, -3622.68, -79.56, 5318.37],
        [-3622.68, -79.56, 5318.37, -3617.34, -79.56, 5320.17, -3621.36, -80.74, 5314.46],
        [-3621.2, -80.89, 5313.98, -3621.36, -80.74, 5314.46, -3615.13, -80.89, 5316.03],
        [-3621.36, -80.74, 5314.46, -3617.34, -79.56, 5320.17, -3615.13, -80.89, 5316.03],
        [-3615.13, -80.89, 5316.03, -3617.34, -79.56, 5320.17, -3616.86, -79.56, 5320.33],
        [-3616.86, -79.56, 5320.33, -3617.34, -79.56, 5320.17, -3618.22, -80.55, 5323.7],
        [-3617.34, -79.56, 5320.17, -3623.2, -80.01, 5319.91, -3618.22, -80.55, 5323.7],
        [-3623.2, -80.01, 5319.91, -3624.41, -80.42, 5321.08, -3618.22, -80.55, 5323.7],
        [-3624.41, -80.42, 5321.08, -3624.65, -80.55, 5321.53, -3618.22, -80.55, 5323.7]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3624.43, -76.24, 5320.29, -3625.51, -73.91, 5310.37, -3628.4, -73.91, 5318.95],
        [-3628.4, -73.91, 5318.95, -3625.51, -73.91, 5310.37, -3633.45, -76.82, 5317.25],
        [-3634.16, -77.23, 5317.01, -3633.45, -76.82, 5317.25, -3631.03, -77.23, 5307.72],
        [-3633.45, -76.82, 5317.25, -3625.51, -73.91, 5310.37, -3631.03, -77.23, 5307.72],
        [-3631.03, -77.23, 5307.72, -3625.51, -73.91, 5310.37, -3625.26, -73.91, 5309.66],
        [-3625.26, -73.91, 5309.66, -3625.51, -73.91, 5310.37, -3619.6, -77.23, 5311.57],
        [-3625.51, -73.91, 5310.37, -3624.43, -76.24, 5320.29, -3619.6, -77.23, 5311.57],
        [-3624.43, -76.24, 5320.29, -3622.73, -77.23, 5320.86, -3619.6, -77.23, 5311.57],
        [-3630.18, -74.95, 5323.54, -3630.34, -74.84, 5323.24, -3630.28, -74.9, 5323.52],
        [-3630.28, -74.9, 5323.52, -3630.34, -74.84, 5323.24, -3630.41, -74.84, 5323.48],
        [-3630.41, -74.84, 5323.48, -3630.34, -74.84, 5323.24, -3630.71, -74.95, 5323.39],
        [-3630.71, -74.95, 5323.39, -3636.09, -74.95, 5321.83, -3638.23, -76.94, 5326.52],
        [-3638.23, -76.94, 5326.52, -3636.09, -74.95, 5321.83, -3636.81, -74.95, 5321.62],
        [-3636.81, -74.95, 5321.62, -3636.09, -74.95, 5321.83, -3635.28, -77.27, 5316.34],
        [-3633.33, -77.27, 5316.9, -3635.28, -77.27, 5316.34, -3633.45, -77.11, 5317.25],
        [-3635.28, -77.27, 5316.34, -3636.09, -74.95, 5321.83, -3633.45, -77.11, 5317.25],
        [-3631.65, -77.08, 5317.85, -3632.4, -77.1, 5317.6, -3632.48, -75.83, 5320.7],
        [-3632.4, -77.1, 5317.6, -3633.45, -77.11, 5317.25, -3632.48, -75.83, 5320.7],
        [-3633.45, -77.11, 5317.25, -3636.09, -74.95, 5321.83, -3632.48, -75.83, 5320.7],
        [-3636.09, -74.95, 5321.83, -3630.71, -74.95, 5323.39, -3632.48, -75.83, 5320.7],
        [-3630.71, -74.95, 5323.39, -3630.34, -74.84, 5323.24, -3632.48, -75.83, 5320.7],
        [-3631.65, -75.83, 5317.85, -3632.48, -75.83, 5320.7, -3629.03, -74.84, 5318.74],
        [-3632.48, -75.83, 5320.7, -3630.34, -74.84, 5323.24, -3629.03, -74.84, 5318.74],
        [-3625.49, -76.61, 5319.93, -3629.03, -74.84, 5318.74, -3625.72, -76.61, 5320.74],
        [-3629.03, -74.84, 5318.74, -3630.34, -74.84, 5323.24, -3625.72, -76.61, 5320.74],
        [-3630.34, -74.84, 5323.24, -3630.18, -74.95, 5323.54, -3625.72, -76.61, 5320.74],
        [-3630.18, -74.95, 5323.54, -3625.74, -74.95, 5324.83, -3625.72, -76.61, 5320.74],
        [-3625.49, -76.96, 5319.93, -3625.72, -76.61, 5320.74, -3624.43, -76.94, 5320.29],
        [-3624.22, -77.26, 5319.57, -3624.43, -76.94, 5320.29, -3623.51, -77.25, 5319.81],
        [-3623.51, -77.25, 5319.81, -3624.43, -76.94, 5320.29, -3625.02, -74.95, 5325.04],
        [-3624.43, -76.94, 5320.29, -3625.72, -76.61, 5320.74, -3625.02, -74.95, 5325.04],
        [-3625.72, -76.61, 5320.74, -3625.74, -74.95, 5324.83, -3625.02, -74.95, 5325.04],
        [-3625.02, -74.95, 5325.04, -3625.74, -74.95, 5324.83, -3626.44, -76.94, 5329.94],
        [-3625.74, -74.95, 5324.83, -3630.18, -74.95, 5323.54, -3626.44, -76.94, 5329.94],
        [-3630.18, -74.95, 5323.54, -3630.28, -74.95, 5323.52, -3626.44, -76.94, 5329.94],
        [-3630.28, -74.95, 5323.52, -3630.41, -74.95, 5323.48, -3626.44, -76.94, 5329.94],
        [-3630.41, -74.95, 5323.48, -3630.71, -74.95, 5323.39, -3626.44, -76.94, 5329.94],
        [-3630.71, -74.95, 5323.39, -3638.23, -76.94, 5326.52, -3626.44, -76.94, 5329.94]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3632.06, -75.09, 5318.1, -3631.94, -75.09, 5317.76, -3632.4, -75.26, 5317.6],
        [-3629.05, -75.09, 5309.17, -3628.93, -75.09, 5308.82, -3630.56, -75.63, 5308.67],
        [-3633.57, -75.63, 5317.61, -3633.33, -75.63, 5316.9, -3634.77, -76.05, 5317.27],
        [-3635.12, -76.03, 5318.46, -3634.98, -76.04, 5317.98, -3635.83, -76.29, 5318.22],
        [-3634.98, -76.04, 5317.98, -3634.77, -76.05, 5317.27, -3635.83, -76.29, 5318.22],
        [-3635.83, -76.29, 5318.22, -3634.77, -76.05, 5317.27, -3634.91, -76.34, 5315.05],
        [-3634.77, -76.05, 5317.27, -3633.33, -75.63, 5316.9, -3634.91, -76.34, 5315.05],
        [-3633.33, -75.63, 5316.9, -3630.6, -75.63, 5308.79, -3634.91, -76.34, 5315.05],
        [-3636.4, -76.87, 5314.54, -3634.91, -76.34, 5315.05, -3633.9, -76.87, 5307.15],
        [-3634.91, -76.34, 5315.05, -3630.6, -75.63, 5308.79, -3633.9, -76.87, 5307.15],
        [-3630.6, -75.63, 5308.79, -3630.56, -75.63, 5308.67, -3633.9, -76.87, 5307.15],
        [-3630.56, -75.63, 5308.67, -3628.93, -75.09, 5308.82, -3633.9, -76.87, 5307.15]
      ]
    }],
    steps: [
      [-3630.71, -74.95, 5323.39, -3630.41, -74.95, 5323.48, -3630.41, -74.84, 5323.48],
      [-3623.2, -76.82, 5319.91, -3624.22, -76.22, 5319.57, -3623.51, -77.25, 5319.81],
      [-3623.51, -77.25, 5319.81, -3624.22, -76.22, 5319.57, -3624.22, -77.26, 5319.57],
      [-3624.22, -77.26, 5319.57, -3624.22, -76.22, 5319.57, -3624.43, -76.94, 5320.29],
      [-3624.22, -76.22, 5319.57, -3624.43, -76.24, 5320.29, -3624.43, -76.94, 5320.29],
      [-3625.72, -76.61, 5320.74, -3625.49, -76.96, 5319.93, -3625.49, -76.61, 5319.93],
      [-3625.49, -76.96, 5319.93, -3624.43, -76.94, 5320.29, -3625.49, -76.61, 5319.93],
      [-3624.43, -76.94, 5320.29, -3624.43, -76.24, 5320.29, -3625.49, -76.61, 5319.93],
      [-3624.43, -76.24, 5320.29, -3628.4, -73.91, 5318.95, -3625.49, -76.61, 5319.93],
      [-3625.49, -76.61, 5319.93, -3628.4, -73.91, 5318.95, -3629.03, -74.84, 5318.74],
      [-3629.03, -74.84, 5318.74, -3628.4, -73.91, 5318.95, -3631.65, -75.83, 5317.85],
      [-3632.48, -75.83, 5320.7, -3631.65, -75.83, 5317.85, -3631.65, -77.08, 5317.85],
      [-3631.65, -77.08, 5317.85, -3631.65, -75.83, 5317.85, -3632.4, -77.1, 5317.6],
      [-3631.65, -75.83, 5317.85, -3633.45, -76.82, 5317.25, -3632.4, -77.1, 5317.6],
      [-3632.4, -77.1, 5317.6, -3633.45, -76.82, 5317.25, -3633.45, -77.12, 5317.25],
      [-3623.51, -80.04, 5319.81, -3623.51, -77.25, 5319.81, -3623.72, -80.04, 5319.74],
      [-3623.72, -80.04, 5319.74, -3623.51, -77.25, 5319.81, -3624.41, -80.45, 5321.08],
      [-3623.51, -77.25, 5319.81, -3625.74, -74.95, 5324.83, -3624.41, -80.45, 5321.08],
      [-3625.74, -74.95, 5324.83, -3626.95, -76.64, 5329.01, -3624.64, -83.35, 5321.01]
    ],
    outline: [[-3626.95, 5329.01], [-3625.74, 5324.83], [-3624.12, 5321.18], [-3618.51, 5323.07], [-3615.79, 5316.33], [-3621.36, 5314.46], [-3620.55, 5312.04], [-3630.56, 5308.67], [-3630.6, 5308.79], [-3633.59, 5307.78], [-3635.76, 5314.23], [-3634.3, 5314.73], [-3635.21, 5317.9], [-3634.98, 5317.98], [-3637.3, 5326.01]],
    balconies: [
      { on: [[-3626.95, 5329.01], [-3625.74, 5324.83]], s0: 0.5, s1: 3.75, floors: [-83.4, -80.35], depth: 1.3, rail: 'timber' },
      { on: [[-3625.74, 5324.83], [-3623.51, 5319.81]], s0: 0.5, s1: 4, floors: [-83.4, -80.35], depth: 1.3, rail: 'timber' },
      { on: [[-3634.98, 5317.98], [-3630.6, 5308.79]], s0: 1, s1: 6.75, floors: [-80.35], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3626.95, 5329.01], [-3625.74, 5324.83]], s: 2.18, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3626.45, 5315.99, -73.01]]
  },
  {
    // A house at Riedweg 5 (two storeys; with Riedweg 5.2) under saddle roofs (ridge −81.2; batch 0 of 11/1726/959, 190
    // m², which holds OpenStreetMap's w1531327338 on its west, in no quarter's list). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): a Walser house is guessed after the houses and barns of
    // the Riedweg at Glaris: a whitewashed ground floor under dark logs, brown shutters, a carved balcony to the valley.
    id: 'w221129693', name: 'the farmhouse at Riedweg 5',
    exclude: [{ x: -3629, z: 5473.7, r: 3 }],
    floor: -92.46, storey: 3.23, base: -93.51, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1531327338'],
    timber: { from: -89.23, colour: C.logs },
    parts: [
      { ring: [[-3639.5, 5480.41], [-3638.41, 5475.97], [-3635.41, 5476.65], [-3633.2, 5466.86], [-3625.55, 5468.59], [-3624.96, 5466.01], [-3621.29, 5466.84], [-3621.87, 5469.42], [-3618.54, 5470.17], [-3621, 5481.08], [-3636.48, 5477.58], [-3637.27, 5481.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3635.49, -84.27, 5476.63, -3635.33, -84.27, 5475.9, -3636.15, -84.57, 5476.48],
        [-3635.33, -84.27, 5475.9, -3638.97, -85.93, 5475.07, -3636.15, -84.57, 5476.48],
        [-3636.15, -84.57, 5476.48, -3638.97, -85.93, 5475.07, -3636.4, -84.57, 5477.59],
        [-3638.97, -85.93, 5475.07, -3640.4, -85.97, 5480.93, -3636.4, -84.57, 5477.59],
        [-3635.74, -84.27, 5477.74, -3636.4, -84.57, 5477.59, -3636.71, -84.27, 5482.04],
        [-3636.4, -84.57, 5477.59, -3640.4, -85.97, 5480.93, -3636.71, -84.27, 5482.04],
        [-3623.07, -82.28, 5466.44, -3625.61, -83.1, 5468.61, -3624.16, -82.28, 5471.24],
        [-3625.61, -83.1, 5468.61, -3634.37, -81.17, 5472.04, -3624.16, -82.28, 5471.24],
        [-3624.16, -82.28, 5471.24, -3634.37, -81.17, 5472.04, -3619.71, -81.17, 5475.36],
        [-3636.56, -84.27, 5478.33, -3620.44, -84.27, 5481.97, -3636.4, -83.92, 5477.59],
        [-3636.4, -83.92, 5477.59, -3620.44, -84.27, 5481.97, -3636.15, -83.38, 5476.48],
        [-3620.44, -84.27, 5481.97, -3619.71, -81.17, 5475.36, -3636.15, -83.38, 5476.48],
        [-3619.71, -81.17, 5475.36, -3634.37, -81.17, 5472.04, -3636.15, -83.38, 5476.48],
        [-3636.15, -83.38, 5476.48, -3634.37, -81.17, 5472.04, -3635.11, -81.17, 5471.88],
        [-3635.11, -81.17, 5471.88, -3634.37, -81.17, 5472.04, -3633.77, -83.38, 5465.96],
        [-3625.55, -83.11, 5468.59, -3625.38, -83.38, 5467.86, -3625.63, -83.11, 5468.57],
        [-3625.38, -83.38, 5467.86, -3633.77, -83.38, 5465.96, -3625.63, -83.11, 5468.57],
        [-3633.77, -83.38, 5465.96, -3634.37, -81.17, 5472.04, -3625.63, -83.11, 5468.57],
        [-3634.37, -81.17, 5472.04, -3625.61, -83.1, 5468.61, -3625.63, -83.11, 5468.57],
        [-3625.61, -83.1, 5468.61, -3623.07, -82.28, 5466.44, -3625.63, -83.11, 5468.57],
        [-3626.28, -83.38, 5468.42, -3625.63, -83.11, 5468.57, -3625.53, -83.38, 5465.11],
        [-3625.63, -83.11, 5468.57, -3623.07, -82.28, 5466.44, -3625.53, -83.38, 5465.11],
        [-3625.53, -83.38, 5465.11, -3623.07, -82.28, 5466.44, -3622.91, -82.28, 5465.71],
        [-3622.91, -82.28, 5465.71, -3623.07, -82.28, 5466.44, -3620.39, -83.38, 5466.28],
        [-3621.14, -83.38, 5469.59, -3620.39, -83.38, 5466.28, -3621.76, -83.11, 5469.45],
        [-3620.39, -83.38, 5466.28, -3623.07, -82.28, 5466.44, -3621.76, -83.11, 5469.45],
        [-3623.07, -82.28, 5466.44, -3624.16, -82.28, 5471.24, -3621.76, -83.11, 5469.45],
        [-3624.16, -82.28, 5471.24, -3619.71, -81.17, 5475.36, -3621.76, -83.11, 5469.45],
        [-3621.87, -83.11, 5469.42, -3621.76, -83.11, 5469.45, -3621.7, -83.38, 5468.69],
        [-3621.7, -83.38, 5468.69, -3621.76, -83.11, 5469.45, -3617.64, -83.38, 5469.61],
        [-3621.76, -83.11, 5469.45, -3619.71, -81.17, 5475.36, -3617.64, -83.38, 5469.61],
        [-3617.64, -83.38, 5469.61, -3619.71, -81.17, 5475.36, -3618.98, -81.17, 5475.53],
        [-3619.71, -81.17, 5475.36, -3620.44, -84.27, 5481.97, -3618.98, -81.17, 5475.53]
      ]
    }],
    outline: [[-3639.5, 5480.41], [-3638.41, 5475.97], [-3635.41, 5476.65], [-3633.2, 5466.86], [-3625.55, 5468.59], [-3624.96, 5466.01], [-3621.29, 5466.84], [-3621.87, 5469.42], [-3618.54, 5470.17], [-3621, 5481.08], [-3636.48, 5477.58], [-3637.27, 5481.09]],
    balconies: [
      { on: [[-3636.48, 5477.58], [-3621, 5481.08]], s0: 0.5, s1: 15.25, floors: [-89.23], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3621, 5481.08], [-3618.54, 5470.17]], s: 5.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3629.66, 5474.04, -80.27]]
  },
  {
    // A house of 1992 at Landwasserstrasse 54 (one storey and its attic) under a saddle roof (ridge −93.5; batch 2 of
    // 11/1726/958, 53 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a gable of larch boards and dark frames are guessed after the houses and barns of the Riedweg at
    // Glaris.
    id: 'w221129684', name: 'the house at Landwasserstrasse 54',
    exclude: [{ x: -3623.9, z: 5603.1, r: 3 }],
    floor: -103.46, storey: 2.65, base: -104.51, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -98.16, colour: C.larch },
    parts: [
      { ring: [[-3621.21, 5607.59], [-3619.01, 5601.45], [-3626.61, 5598.72], [-3628.82, 5604.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3620.91, -95.54, 5608.23, -3624.86, -93.55, 5606.29, -3625.03, -93.55, 5606.76],
        [-3625.03, -93.55, 5606.76, -3624.86, -93.55, 5606.29, -3629.46, -95.54, 5605.17],
        [-3624.86, -93.55, 5606.29, -3622.65, -93.55, 5600.14, -3629.46, -95.54, 5605.17],
        [-3629.46, -95.54, 5605.17, -3622.65, -93.55, 5600.14, -3626.91, -95.54, 5598.08],
        [-3626.91, -95.54, 5598.08, -3622.65, -93.55, 5600.14, -3622.49, -93.55, 5599.67],
        [-3622.49, -93.55, 5599.67, -3622.65, -93.55, 5600.14, -3618.37, -95.54, 5601.15],
        [-3622.65, -93.55, 5600.14, -3624.86, -93.55, 5606.29, -3618.37, -95.54, 5601.15],
        [-3624.86, -93.55, 5606.29, -3620.91, -95.54, 5608.23, -3618.37, -95.54, 5601.15]
      ]
    }],
    outline: [[-3621.21, 5607.59], [-3619.01, 5601.45], [-3626.61, 5598.72], [-3628.82, 5604.87]],
    doors: [
      { on: [[-3628.82, 5604.87], [-3621.21, 5607.59]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3623.29, 5604.58, -92.65]]
  },
  {
    // A house of flats of 1922 at Landwasserstrasse 60 (two storeys and its attic) under a saddle roof (ridge −89.2; batch
    // 2 of 11/1726/957, 147 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): cream render under a top storey of dark logs, green shutters and timber balconies to the valley are
    // guessed after the farmhouses and barns of Glaris on the valley floor (about 1450 m).
    id: 'w116881223', name: 'the house of flats at Landwasserstrasse 60',
    exclude: [{ x: -3620.9, z: 5746, r: 3 }],
    floor: -104.18, storey: 3.28, base: -105.23, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -97.62, colour: C.logs },
    parts: [
      { ring: [[-3624.91, 5737.51], [-3626.63, 5752.9], [-3617.51, 5754.55], [-3615.31, 5739.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3616.41, -89.15, 5746.94, -3625.77, -89.15, 5745.25, -3627.45, -94.46, 5753.52],
        [-3627.45, -94.46, 5753.52, -3625.77, -89.15, 5745.25, -3626.51, -89.15, 5745.11],
        [-3626.51, -89.15, 5745.11, -3625.77, -89.15, 5745.25, -3625.56, -94.46, 5736.63],
        [-3625.56, -94.46, 5736.63, -3625.77, -89.15, 5745.25, -3614.47, -94.46, 5738.64],
        [-3625.77, -89.15, 5745.25, -3616.41, -89.15, 5746.94, -3614.47, -94.46, 5738.64],
        [-3614.47, -94.46, 5738.64, -3616.41, -89.15, 5746.94, -3615.68, -89.15, 5747.07],
        [-3615.68, -89.15, 5747.07, -3616.41, -89.15, 5746.94, -3616.88, -94.46, 5755.43],
        [-3616.41, -89.15, 5746.94, -3627.45, -94.46, 5753.52, -3616.88, -94.46, 5755.43]
      ]
    }],
    outline: [[-3624.91, 5737.51], [-3626.63, 5752.9], [-3617.51, 5754.55], [-3615.31, 5739.25]],
    balconies: [
      { on: [[-3617.51, 5754.55], [-3615.31, 5739.25]], s0: 0.5, s1: 14.75, floors: [-100.9, -97.62], depth: 1.3, rail: 'timber' },
      { on: [[-3617.51, 5754.55], [-3615.31, 5739.25]], s0: 3.5, s1: 12, floors: [-94.34], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3624.91, 5737.51], [-3626.63, 5752.9]], s: 7.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3622.88, 5746.68, -88.25]]
  },
  {
    // A barn of 1850 at Chummeralpstrasse 10.1 under a saddle roof (ridge 55.5; batch 0 of 11/1726/969, 64 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over
    // a rubble foot are guessed after the barns and stables of the Chummastrasse and the Chummeralpstrasse on the slope
    // above Glaris (1540–1730 m).
    id: 'w213210162', name: 'the barn at Chummeralpstrasse 10.1',
    exclude: [{ x: -3611, z: 4446.3, r: 3 }],
    floor: 44.53, storey: 3.06, base: 43.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 47.59, colour: C.greyLogs },
    winUpTo: 47.59,
    parts: [
      { ring: [[-3605.31, 4444.96], [-3610.25, 4440.5], [-3616.69, 4447.62], [-3611.76, 4452.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3614.77, 55.51, 4450.7, -3614.1, 55.51, 4449.96, -3618.11, 53.74, 4447.69],
        [-3618.11, 53.74, 4447.69, -3614.1, 55.51, 4449.96, -3610.32, 53.74, 4439.08],
        [-3614.1, 55.51, 4449.96, -3607.66, 55.51, 4442.84, -3610.32, 53.74, 4439.08],
        [-3610.32, 53.74, 4439.08, -3607.66, 55.51, 4442.84, -3606.98, 55.51, 4442.1],
        [-3606.98, 55.51, 4442.1, -3607.66, 55.51, 4442.84, -3603.9, 53.63, 4444.89],
        [-3603.9, 53.63, 4444.89, -3607.66, 55.51, 4442.84, -3611.69, 53.63, 4453.49],
        [-3607.66, 55.51, 4442.84, -3614.1, 55.51, 4449.96, -3611.69, 53.63, 4453.49],
        [-3614.1, 55.51, 4449.96, -3614.77, 55.51, 4450.7, -3611.69, 53.63, 4453.49]
      ]
    }],
    outline: [[-3605.31, 4444.96], [-3610.25, 4440.5], [-3616.69, 4447.62], [-3611.76, 4452.08]],
    doors: [
      { on: [[-3610.25, 4440.5], [-3616.69, 4447.62]], s: 4.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3611.76, 4452.08], [-3605.31, 4444.96]], s: 4.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house with a farm part (Wohnhaus mit Nebennutzung in the register; two storeys) at Riedweg 5a under a saddle roof
    // (ridge −82.6; batch 1 of 11/1726/959, 209 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): white render under a top storey of larch boards, green shutters and timber balconies to
    // the valley are guessed after the houses and barns of the Riedweg at Glaris.
    id: 'w221129682', name: 'the house at Riedweg 5a',
    exclude: [{ x: -3606.1, z: 5473.5, r: 3 }],
    floor: -93.29, storey: 3.3, base: -94.34, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -89.99, colour: C.larch },
    parts: [
      { ring: [[-3595.9, 5467.68], [-3603.06, 5465.13], [-3604.34, 5468.76], [-3612.92, 5465.71], [-3616.37, 5475.88], [-3600.84, 5481.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3598.47, -82.61, 5474.95, -3614.21, -82.61, 5469.36, -3617, -85.93, 5476.18],
        [-3617, -85.93, 5476.18, -3614.21, -82.61, 5469.36, -3614.68, -82.61, 5469.2],
        [-3614.68, -82.61, 5469.2, -3614.21, -82.61, 5469.36, -3613.22, -84.56, 5465.08],
        [-3613.22, -84.56, 5465.08, -3614.21, -82.61, 5469.36, -3604.65, -84.56, 5468.12],
        [-3614.21, -82.61, 5469.36, -3598.47, -82.61, 5474.95, -3604.65, -84.56, 5468.12],
        [-3603.36, -86.26, 5464.5, -3604.65, -84.56, 5468.12, -3595.26, -86.26, 5467.37],
        [-3604.65, -84.56, 5468.12, -3598.47, -82.61, 5474.95, -3595.26, -86.26, 5467.37],
        [-3595.26, -86.26, 5467.37, -3598.47, -82.61, 5474.95, -3598, -82.61, 5475.11],
        [-3598.47, -82.61, 5474.95, -3617, -85.93, 5476.18, -3598, -82.61, 5475.11],
        [-3598, -82.61, 5475.11, -3617, -85.93, 5476.18, -3600.54, -85.93, 5482.26]
      ]
    }],
    outline: [[-3595.9, 5467.68], [-3603.06, 5465.13], [-3604.34, 5468.76], [-3612.92, 5465.71], [-3616.37, 5475.88], [-3600.84, 5481.62]],
    balconies: [
      { on: [[-3616.37, 5475.88], [-3600.84, 5481.62]], s0: 0.5, s1: 16, floors: [-89.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3600.84, 5481.62], [-3595.9, 5467.68]], s: 7.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3609.14, 5472.12, -81.71]]
  },
  {
    // The Rütihus, a house of flats of 1900 at Landwasserstrasse 53 (four storeys in the register, with Landwasserstrasse
    // 53.1) under a saddle roof (ridge −93.0; batch 7 of 11/1726/956, 103 m²), its lower part on the south (batch 6) and
    // the flat-roofed annex south of it (batch 4, which holds OpenStreetMap's w1531331627, in no quarter's list); the slab
    // at the ground before its north side (batches 0 and 5) and the low roof in the slope on its east (batches 1 and 8)
    // are taken out. No photograph shows it (Mapillary has no views here; the web search for its name found other houses):
    // a tall Walser house is guessed: a whitewashed stone ground floor and first storey under dark logs, green shutters, a
    // carved balcony to the valley; the annex of white render.
    id: 'w221129690', name: 'the Rütihus at Landwasserstrasse 53',
    exclude: [{ x: -3601.1, z: 5809.1, r: 3 }, { x: -3602.5, z: 5815, r: 3 }, { x: -3603.3, z: 5818.2, r: 3 }, { x: -3593, z: 5812.1, r: 3 }, { x: -3600, z: 5803.1, r: 3 }],
    floor: -106.74, storey: 3.22, base: -107.79, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531331627'],
    timber: { from: -103.52, colour: C.logs },
    parts: [
      { ring: [[-3606.76, 5813.85], [-3607.18, 5805.01], [-3595.53, 5804.45], [-3595.1, 5813.29]], roof: 0 },
      { ring: [[-3606.49, 5813.84], [-3606.36, 5816.55], [-3598.47, 5816.18], [-3598.6, 5813.46]], roof: 1 },
      { ring: [[-3606.81, 5812.73], [-3606.99, 5812.74], [-3606.46, 5823.88], [-3599.73, 5823.56], [-3600.08, 5816.25], [-3606.36, 5816.55], [-3606.49, 5813.84], [-3606.76, 5813.85]], top: -100.72, colour: C.white, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3603.03, -93.05, 5803.81, -3602.98, -93.05, 5804.81, -3594.58, -97.2, 5803.41],
        [-3594.58, -97.2, 5803.41, -3602.98, -93.05, 5804.81, -3594.06, -97.2, 5814.24],
        [-3602.98, -93.05, 5804.81, -3602.56, -93.05, 5813.65, -3594.06, -97.2, 5814.24],
        [-3594.06, -97.2, 5814.24, -3602.56, -93.05, 5813.65, -3602.51, -93.05, 5814.65],
        [-3602.51, -93.05, 5814.65, -3602.56, -93.05, 5813.65, -3607.71, -96.03, 5814.9],
        [-3602.56, -93.05, 5813.65, -3602.98, -93.05, 5804.81, -3607.71, -96.03, 5814.9],
        [-3607.71, -96.03, 5814.9, -3602.98, -93.05, 5804.81, -3608.23, -96.03, 5804.06],
        [-3602.98, -93.05, 5804.81, -3603.03, -93.05, 5803.81, -3608.23, -96.03, 5804.06]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3598.47, -96.7, 5816.18, -3605.06, -96.26, 5815.06, -3606.36, -96.7, 5816.55],
        [-3606.36, -96.7, 5816.55, -3605.06, -96.26, 5815.06, -3606.49, -96.7, 5813.84],
        [-3606.49, -96.7, 5813.84, -3605.06, -96.26, 5815.06, -3605.12, -96.26, 5813.77],
        [-3605.06, -96.26, 5815.06, -3598.47, -96.7, 5816.18, -3598.53, -96.26, 5814.75],
        [-3598.6, -96.26, 5813.46, -3605.12, -96.26, 5813.77, -3598.53, -96.26, 5814.75],
        [-3605.12, -96.26, 5813.77, -3605.06, -96.26, 5815.06, -3598.53, -96.26, 5814.75]
      ]
    }],
    outline: [[-3595.1, 5813.29], [-3595.53, 5804.45], [-3607.18, 5805.01], [-3606.81, 5812.73], [-3606.99, 5812.74], [-3606.46, 5823.88], [-3599.73, 5823.56], [-3600.08, 5816.26], [-3598.47, 5816.18], [-3598.6, 5813.46]],
    balconies: [
      { on: [[-3607.18, 5805.01], [-3606.76, 5813.85]], s0: 0.5, s1: 8.25, floors: [-103.52, -100.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3607.18, 5805.01], [-3606.76, 5813.85]], s: 4.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3603.75, 5807.65, -92.15]]
  },
  {
    // A house of 1982 at Landwasserstrasse 53a (one storey and its attic in the register) under a saddle roof (ridge
    // −100.3; batch 0 of 11/1726/955, 133 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): white render under a gable of larch boards, dark frames and a timber balcony to the valley are
    // guessed after the farmhouses and barns of Glaris on the valley floor (about 1450 m).
    id: 'w221129687', name: 'the house at Landwasserstrasse 53a',
    exclude: [{ x: -3601.3, z: 5897.5, r: 3 }],
    floor: -109.42, storey: 3.3, base: -110.47, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -106.12, colour: C.larch },
    parts: [
      { ring: [[-3596.94, 5905.01], [-3596.69, 5890.2], [-3605.69, 5890.05], [-3605.94, 5904.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3601.33, -100.27, 5904.93, -3601.08, -100.27, 5890.13, -3606.67, -102.48, 5889.03],
        [-3606.67, -102.48, 5889.03, -3601.08, -100.27, 5890.13, -3601.07, -100.27, 5889.13],
        [-3601.07, -100.27, 5889.13, -3601.08, -100.27, 5890.13, -3595.67, -102.48, 5889.22],
        [-3595.67, -102.48, 5889.22, -3601.08, -100.27, 5890.13, -3595.96, -102.48, 5906.02],
        [-3601.08, -100.27, 5890.13, -3601.33, -100.27, 5904.93, -3595.96, -102.48, 5906.02],
        [-3595.96, -102.48, 5906.02, -3601.33, -100.27, 5904.93, -3601.35, -100.27, 5905.93],
        [-3601.35, -100.27, 5905.93, -3601.33, -100.27, 5904.93, -3606.95, -102.48, 5905.84],
        [-3601.33, -100.27, 5904.93, -3606.67, -102.48, 5889.03, -3606.95, -102.48, 5905.84]
      ]
    }],
    outline: [[-3596.94, 5905.01], [-3596.69, 5890.2], [-3605.69, 5890.05], [-3605.94, 5904.86]],
    balconies: [
      { on: [[-3605.69, 5890.05], [-3605.94, 5904.86]], s0: 0.5, s1: 14.25, floors: [-106.12], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3605.69, 5890.05], [-3605.94, 5904.86]], s: 7.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3602.07, 5895, -99.37]]
  },
  {
    // A stable of 1954 at Landwasserstrasse 51.1 under a saddle roof (ridge −91.7; batch 2 of 11/1726/956, 187 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the farmhouses and barns of Glaris
    // on the valley floor (about 1450 m).
    id: 'w116881171', name: 'the stable at Landwasserstrasse 51.1',
    exclude: [{ x: -3599, z: 5786.4, r: 3 }],
    floor: -105.8, storey: 2.65, base: -106.85, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -103.15, colour: C.barn },
    winUpTo: -103.15,
    parts: [
      { ring: [[-3603.62, 5795.09], [-3592.6, 5794.4], [-3594.29, 5777.69], [-3605.47, 5778.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3605.56, -91.7, 5786.65, -3604.56, -91.7, 5786.59, -3606.58, -95.34, 5777.46],
        [-3606.58, -95.34, 5777.46, -3604.56, -91.7, 5786.59, -3593.39, -95.34, 5776.63],
        [-3604.56, -91.7, 5786.59, -3593.46, -91.7, 5785.89, -3593.39, -95.34, 5776.63],
        [-3593.39, -95.34, 5776.63, -3593.46, -91.7, 5785.89, -3592.46, -91.7, 5785.83],
        [-3592.46, -91.7, 5785.83, -3593.46, -91.7, 5785.89, -3591.5, -95.48, 5795.33],
        [-3591.5, -95.48, 5795.33, -3593.46, -91.7, 5785.89, -3604.51, -95.48, 5796.15],
        [-3593.46, -91.7, 5785.89, -3604.56, -91.7, 5786.59, -3604.51, -95.48, 5796.15],
        [-3604.56, -91.7, 5786.59, -3605.56, -91.7, 5786.65, -3604.51, -95.48, 5796.15]
      ]
    }],
    outline: [[-3603.62, 5795.09], [-3592.6, 5794.4], [-3594.29, 5777.69], [-3605.47, 5778.39]],
    doors: [
      { on: [[-3605.47, 5778.39], [-3603.62, 5795.09]], s: 8.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The railway's lineman's house (Wärterhaus in the register; two storeys) at Landwasserstrasse 52 by the Rhaetian
    // Railway's line under a saddle roof (ridge −93.2; batch 4 of 11/1726/958, 58 m²) and its shed on the east (batch 0,
    // which holds OpenStreetMap's w1531327335, in no quarter's list). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): pale yellow render all the way up and green shutters, as the railway built
    // its lineman's houses, are guessed.
    id: 'w221129683', name: 'the lineman\'s house at Landwasserstrasse 52',
    exclude: [{ x: -3597, z: 5629.1, r: 3 }, { x: -3592.2, z: 5630, r: 3 }],
    floor: -103.28, storey: 2.65, base: -104.33, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531327335'],
    parts: [
      { ring: [[-3601.84, 5632.38], [-3596.22, 5633.42], [-3595.82, 5631.24], [-3593.08, 5631.74], [-3592.11, 5626.5], [-3600.46, 5624.95]], roof: 0 },
      { ring: [[-3594.44, 5631.49], [-3594.49, 5631.74], [-3590.69, 5632.44], [-3589.89, 5628.1], [-3592.32, 5627.65], [-3593.08, 5631.74]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3597.69, -93.2, 5624.45, -3597.87, -93.2, 5625.43, -3590.94, -95.74, 5625.7],
        [-3592.28, -95.74, 5632.91, -3590.94, -95.74, 5625.7, -3595.02, -94.71, 5632.4],
        [-3590.94, -95.74, 5625.7, -3597.87, -93.2, 5625.43, -3595.02, -94.71, 5632.4],
        [-3597.87, -93.2, 5625.43, -3599.25, -93.2, 5632.86, -3595.02, -94.71, 5632.4],
        [-3595.02, -94.71, 5632.4, -3599.25, -93.2, 5632.86, -3595.42, -94.71, 5634.58],
        [-3595.42, -94.71, 5634.58, -3599.25, -93.2, 5632.86, -3599.43, -93.2, 5633.84],
        [-3599.43, -93.2, 5633.84, -3599.25, -93.2, 5632.86, -3603.01, -94.71, 5633.18],
        [-3603.01, -94.71, 5633.18, -3599.25, -93.2, 5632.86, -3601.26, -94.71, 5623.78],
        [-3599.25, -93.2, 5632.86, -3597.87, -93.2, 5625.43, -3601.26, -94.71, 5623.78],
        [-3597.87, -93.2, 5625.43, -3597.69, -93.2, 5624.45, -3601.26, -94.71, 5623.78]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3594.44, -94.28, 5631.49, -3594.49, -94.28, 5631.74, -3593.08, -94.55, 5631.74],
        [-3592.32, -94.55, 5627.65, -3593.08, -94.55, 5631.74, -3589.89, -95.05, 5628.1],
        [-3589.89, -95.05, 5628.1, -3593.08, -94.55, 5631.74, -3590.69, -95.05, 5632.44],
        [-3593.08, -94.55, 5631.74, -3594.49, -94.28, 5631.74, -3590.69, -95.05, 5632.44]
      ]
    }],
    outline: [[-3601.84, 5632.38], [-3596.22, 5633.42], [-3595.82, 5631.24], [-3594.44, 5631.49], [-3594.49, 5631.74], [-3590.69, 5632.44], [-3589.89, 5628.1], [-3592.32, 5627.65], [-3592.11, 5626.5], [-3600.46, 5624.95]],
    doors: [
      { on: [[-3592.11, 5626.5], [-3600.46, 5624.95]], s: 4.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3599.18, 5627.57, -92.3]]
  },
  {
    // The open stable with its fodder store (Laufstall mit Futterlager in the register) at Chummastrasse 18.1: the wide
    // stable under one saddle roof (ridge 1.0; batch 3 of 11/1726/967, 1004 m²), the hay store stepping down the slope at
    // its south-east end (batch 0, 242 m²) and the tall flat-roofed fodder tower at its north-west corner (batch 1, 45 m²,
    // to −0.8). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete
    // foot under larch boards, a row of windows, hay and stable doors are guessed after the farm buildings of today in the
    // barns and stables of the Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m); the tower
    // closed, of grey concrete.
    id: 'w213210221', name: 'the open stable at Chummastrasse 18.1',
    exclude: [{ x: -3582.7, z: 4673.8, r: 3 }, { x: -3590.9, z: 4654.2, r: 3 }, { x: -3565.4, z: 4678.3, r: 3 }],
    floor: -20.31, storey: 2.83, base: -21.36, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -17.48, colour: C.larch },
    winUpTo: -17.48,
    parts: [
      { ring: [[-3587.5, 4650.49], [-3567.04, 4656.63], [-3568.92, 4662.9], [-3565.5, 4663.93], [-3573.69, 4691.21], [-3577.31, 4690.06], [-3579.49, 4697.3], [-3599.72, 4691.23], [-3591.31, 4663.21], [-3590.31, 4663.51], [-3589.14, 4659.62], [-3590.15, 4659.32]], roof: 0 },
      { ring: [[-3587.25, 4650.56], [-3591.92, 4649.16], [-3594.57, 4657.99], [-3589.9, 4659.39]], top: -0.77, closed: true, colour: C.concrete, timber: 'none' },
      { ring: [[-3573.69, 4691.21], [-3567.03, 4693.29], [-3562.24, 4677.34], [-3560.5, 4677.86], [-3557.05, 4666.36], [-3566.85, 4663.42]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3573.69, -1.79, 4691.21, -3565.5, -1.79, 4663.93, -3577.31, -0.72, 4690.06],
        [-3579.49, -0.72, 4697.3, -3577.31, -0.72, 4690.06, -3585.43, 1.04, 4695.52],
        [-3591.31, -2.98, 4663.21, -3599.72, -2.98, 4691.23, -3590.31, -2.69, 4663.51],
        [-3599.72, -2.98, 4691.23, -3585.43, 1.04, 4695.52, -3590.31, -2.69, 4663.51],
        [-3589.9, -2.91, 4659.39, -3589.14, -2.69, 4659.62, -3587.25, -2.91, 4650.56],
        [-3587.25, -2.91, 4650.56, -3589.14, -2.69, 4659.62, -3573.21, 1.04, 4654.77],
        [-3589.14, -2.69, 4659.62, -3590.31, -2.69, 4663.51, -3573.21, 1.04, 4654.77],
        [-3590.31, -2.69, 4663.51, -3585.43, 1.04, 4695.52, -3573.21, 1.04, 4654.77],
        [-3585.43, 1.04, 4695.52, -3577.31, -0.72, 4690.06, -3573.21, 1.04, 4654.77],
        [-3567.04, -0.78, 4656.63, -3573.21, 1.04, 4654.77, -3568.92, -0.78, 4662.9],
        [-3573.21, 1.04, 4654.77, -3577.31, -0.72, 4690.06, -3568.92, -0.78, 4662.9],
        [-3577.31, -0.72, 4690.06, -3565.5, -1.79, 4663.93, -3568.92, -0.78, 4662.9]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3566.87, -5.8, 4663.52, -3565.5, -6.1, 4663.93, -3566.85, -5.8, 4663.42],
        [-3566.85, -5.8, 4663.42, -3565.5, -6.1, 4663.93, -3557.06, -7.95, 4666.36],
        [-3560.5, -7.95, 4677.86, -3557.06, -7.95, 4666.36, -3562.24, -7.57, 4677.34],
        [-3557.06, -7.95, 4666.36, -3565.5, -6.1, 4663.93, -3562.24, -7.57, 4677.34],
        [-3565.5, -6.1, 4663.93, -3573.69, -6.1, 4691.21, -3562.24, -7.57, 4677.34],
        [-3573.69, -6.1, 4691.21, -3568.07, -7.34, 4692.98, -3562.24, -7.57, 4677.34],
        [-3562.24, -7.57, 4677.34, -3568.07, -7.34, 4692.98, -3567.03, -7.57, 4693.29]
      ]
    }],
    outline: [[-3589.14, 4659.62], [-3590.31, 4663.51], [-3591.31, 4663.21], [-3599.72, 4691.23], [-3579.49, 4697.3], [-3577.31, 4690.06], [-3573.69, 4691.21], [-3567.03, 4693.29], [-3562.24, 4677.34], [-3560.5, 4677.86], [-3557.05, 4666.36], [-3566.85, 4663.42], [-3566.87, 4663.52], [-3568.92, 4662.9], [-3567.04, 4656.63], [-3591.92, 4649.16], [-3594.57, 4657.99]],
    doors: [
      { on: [[-3565.5, 4663.93], [-3568.92, 4662.9]], s: 1.79, w: 2.67, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3591.31, 4663.21], [-3599.72, 4691.23]], s: 7.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3591.31, 4663.21], [-3599.72, 4691.23]], s: 21.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Lärchenweg 12.1 on the slope (ridge 78.8; batch 2 of 11/1726/970, 35 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot with a row of
    // small windows, a hay door and a stable door are guessed after the barns and stables of the Chummastrasse and the
    // Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: 'w128856438', name: 'the barn at Lärchenweg 12.1',
    exclude: [{ x: -3577.3, z: 4272.9, r: 3 }],
    floor: 68.44, storey: 2.94, base: 67.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 71.38, colour: C.barn },
    winUpTo: 71.38,
    parts: [
      { ring: [[-3573.17, 4272.01], [-3577.73, 4268.74], [-3581.39, 4273.84], [-3576.83, 4277.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3580.29, 78.85, 4270.59, -3579.48, 78.85, 4271.17, -3577.96, 77.19, 4267.34],
        [-3577.96, 77.19, 4267.34, -3579.48, 78.85, 4271.17, -3571.77, 77.19, 4271.78],
        [-3579.48, 78.85, 4271.17, -3574.91, 78.85, 4274.45, -3571.77, 77.19, 4271.78],
        [-3571.77, 77.19, 4271.78, -3574.91, 78.85, 4274.45, -3574.1, 78.85, 4275.03],
        [-3574.1, 78.85, 4275.03, -3574.91, 78.85, 4274.45, -3576.6, 77.44, 4278.51],
        [-3574.91, 78.85, 4274.45, -3579.48, 78.85, 4271.17, -3576.6, 77.44, 4278.51],
        [-3576.6, 77.44, 4278.51, -3579.48, 78.85, 4271.17, -3582.79, 77.44, 4274.07],
        [-3579.48, 78.85, 4271.17, -3580.29, 78.85, 4270.59, -3582.79, 77.44, 4274.07]
      ]
    }],
    outline: [[-3573.17, 4272.01], [-3577.73, 4268.74], [-3581.39, 4273.84], [-3576.83, 4277.11]],
    doors: [
      { on: [[-3581.39, 4273.84], [-3576.83, 4277.11]], s: 2.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3577.73, 4268.74], [-3581.39, 4273.84]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The herdsman's hut (Hirtenhütte in the register) of 1969 at Bockwaldjiweg 2 (one storey) under a saddle roof (ridge
    // −17.7; batch 0 of 11/1726/965, 36 m²) and its lean-to on the west (batch 2 of 11/1726/966, without an OpenStreetMap
    // footprint of its own). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // logs on a stone foot are guessed after the alp huts of Davos.
    id: 'w213210196', name: 'the herdsman\'s hut at Bockwaldjiweg 2',
    exclude: [{ x: -3573.4, z: 4801.8, r: 3 }, { x: -3575.4, z: 4797.5, r: 3 }],
    floor: -24.88, storey: 2.65, base: -25.93, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -22.23, colour: C.logs },
    parts: [
      { ring: [[-3577.72, 4800.85], [-3576.59, 4802.76], [-3575.56, 4802.14], [-3573.29, 4805.97], [-3569.05, 4803.45], [-3572.44, 4797.72]], roof: 0 },
      { ring: [[-3575.8, 4799.71], [-3577.28, 4797.22], [-3574.8, 4795.75], [-3573.33, 4798.24]], roof: 1, colour: C.greyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3574.82, -17.68, 4798.25, -3574.44, -17.68, 4798.9, -3572.18, -19.22, 4796.69],
        [-3572.18, -19.22, 4796.69, -3574.44, -17.68, 4798.9, -3568.02, -19.22, 4803.71],
        [-3574.44, -17.68, 4798.9, -3571.04, -17.68, 4804.63, -3568.02, -19.22, 4803.71],
        [-3568.02, -19.22, 4803.71, -3571.04, -17.68, 4804.63, -3570.66, -17.68, 4805.27],
        [-3570.66, -17.68, 4805.27, -3571.04, -17.68, 4804.63, -3573.56, -19.06, 4806.99],
        [-3573.56, -19.06, 4806.99, -3571.04, -17.68, 4804.63, -3575.82, -19.06, 4803.17],
        [-3571.04, -17.68, 4804.63, -3574.44, -17.68, 4798.9, -3575.82, -19.06, 4803.17],
        [-3576.85, -19.55, 4803.78, -3575.82, -19.06, 4803.17, -3578.75, -19.55, 4800.58],
        [-3575.82, -19.06, 4803.17, -3574.44, -17.68, 4798.9, -3578.75, -19.55, 4800.58],
        [-3574.44, -17.68, 4798.9, -3574.82, -17.68, 4798.25, -3578.75, -19.55, 4800.58]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3576.23, -17.45, 4799.96, -3575.8, -17.45, 4799.71, -3577.96, -18.15, 4797.05],
        [-3577.96, -18.15, 4797.05, -3575.8, -17.45, 4799.71, -3574.63, -18.14, 4795.07],
        [-3575.8, -17.45, 4799.71, -3573.33, -17.45, 4798.24, -3574.63, -18.14, 4795.07],
        [-3573.33, -17.45, 4798.24, -3572.9, -17.45, 4797.98, -3574.63, -18.14, 4795.07]
      ]
    }],
    outline: [[-3577.72, 4800.85], [-3576.59, 4802.76], [-3575.56, 4802.14], [-3573.29, 4805.97], [-3569.05, 4803.45], [-3572.44, 4797.72], [-3573.33, 4798.25], [-3574.8, 4795.75], [-3577.28, 4797.22], [-3575.8, 4799.71]],
    doors: [
      { on: [[-3575.56, 4802.14], [-3573.29, 4805.97]], s: 2.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3574.14, 4801.17, -16.78]]
  },
  {
    // A shed the survey has south of the barn at Chummeralpstrasse 8.1 (batch 3 of 11/1726/968) that OpenStreetMap and the
    // register lack; it stood as a blank box. No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): weathered grey boards over a rubble foot are guessed after the barns and stables of the
    // Chummastrasse and the Chummeralpstrasse on the slope above Glaris (1540–1730 m).
    id: null, name: 'the shed by the barn at Chummeralpstrasse 8.1',
    exclude: [{ x: -3631.9, z: 4498.7, r: 3 }],
    floor: 43.12, storey: 3.11, base: 42.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 46.23, colour: C.greyLogs },
    winUpTo: 46.23,
    parts: [
      { ring: [[-3635.19, 4500.39], [-3632.38, 4502.16], [-3629.03, 4496.82], [-3631.85, 4495.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3635.46, 51.15, 4500.81, -3632.22, 49.49, 4502.85, -3635.19, 51.15, 4500.39],
        [-3635.19, 51.15, 4500.39, -3632.22, 49.49, 4502.85, -3631.85, 51.15, 4495.06],
        [-3632.22, 49.49, 4502.85, -3628.34, 49.49, 4496.67, -3631.85, 51.15, 4495.06],
        [-3631.85, 51.15, 4495.06, -3628.34, 49.49, 4496.67, -3631.58, 51.15, 4494.63]
      ]
    }],
    outline: [[-3635.19, 4500.39], [-3632.38, 4502.16], [-3629.03, 4496.82], [-3631.85, 4495.06]],
    doors: [
      { on: [[-3631.85, 4495.06], [-3635.19, 4500.39]], s: 3.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3632.38, 4502.16], [-3629.03, 4496.82]], s: 3.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed without an address in the register east of the house at Riedweg 19 (OpenStreetMap's w1117784099, 43 m², in no
    // quarter's list) under a saddle roof (batch 3 of 11/1726/961); it stood as a blank box among the houses. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot with a row of small windows, a hay door and a stable door are guessed after the houses and barns of the Riedweg
    // at Glaris.
    id: 'w1117784099', name: 'the shed east of Riedweg 19',
    exclude: [{ x: -3611, z: 5321.7, r: 3 }],
    floor: -86.28, storey: 3.01, base: -87.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -83.27, colour: C.barn },
    winUpTo: -83.27,
    parts: [
      { ring: [[-3607.17, 5318.73], [-3610.1, 5326.55], [-3614.96, 5324.63], [-3611.9, 5316.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3610.1, -78.89, 5326.55, -3607.17, -79.89, 5318.73, -3614.96, -78.89, 5324.63],
        [-3614.96, -78.89, 5324.63, -3607.17, -79.89, 5318.73, -3611.9, -79.89, 5316.86]
      ]
    }],
    outline: [[-3607.17, 5318.73], [-3610.1, 5326.55], [-3614.96, 5324.63], [-3611.9, 5316.86]],
    doors: [
      { on: [[-3607.17, 5318.73], [-3611.9, 5316.86]], s: 2.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3610.1, 5326.55], [-3607.17, 5318.73]], s: 4.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed without an address in the register (OpenStreetMap's w1117784100, 24 m², in no quarter's list) under a saddle
    // roof (batch 3 of 11/1726/956); it stood as a blank box among the houses. No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot with a row of small windows, a
    // hay door and a stable door are guessed after the farmhouses and barns of Glaris on the valley floor (about 1450 m).
    id: 'w1117784100', name: 'the shed at Landwasserstrasse 51',
    exclude: [{ x: -3621.2, z: 5772.4, r: 3 }],
    floor: -104.21, storey: 3.3, base: -105.26, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -100.91, colour: C.barn },
    winUpTo: -100.91,
    parts: [
      { ring: [[-3618, 5774.6], [-3617.96, 5770.26], [-3624.46, 5770.2], [-3624.5, 5774.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3624.75, -98.35, 5774.78, -3617.75, -98.35, 5774.85, -3624.71, -99.71, 5769.95],
        [-3624.71, -99.71, 5769.95, -3617.75, -98.35, 5774.85, -3617.7, -99.71, 5770.01]
      ]
    }],
    outline: [[-3618, 5774.6], [-3617.96, 5770.26], [-3624.46, 5770.2], [-3624.5, 5774.54]],
    doors: [
      { on: [[-3618, 5774.6], [-3617.96, 5770.26]], s: 2.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3617.96, 5770.26], [-3624.46, 5770.2]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('hitzenbodenstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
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
 * OpenStreetMap does not have (js/bordweg.js gives it colliders of its own)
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
export const VIEWS = {
  glaris: [-3680, -104, 5990, -3715, -95, 5935],
  rinerlodge: [-3615, -96, 5850, -3660, -104, 5825],
  riedweg: [-3590, -91, 5525, -3630, -86, 5475],
  hitzenboden: [-3755, 37, 4995, -3800, 30, 5035],
  chummastrasse: [-3535, -2, 4625, -3580, -12, 4670]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
