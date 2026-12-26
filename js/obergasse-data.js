// The houses, farms and barns along the Obergasse in Wiesen (js/obergasse.js), grouped from west to east: the farmhouses,
// stables and chalets of Obergasse 7 to 12 at the west end of the lane; the houses and barns of Obergasse 14 to 22 and of
// Obergasse 13 to 17a below and above them; the farmhouses with their barns, the houses of today and the carport of Obergasse
// 19 to 30; the Hotel Sonnenhalde with its Dependance and the farmhouses, houses, garages and stables of Obergasse 39 to 45 at
// the east end: the round's buildings (we-a … we-zq) by hand in one module, with the sheds and annexes in no list that stood
// as generic boxes among them, a ramp and a slab at the ground and the carport whose roof lies at the ground taken out. Each
// its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the Hotel
// Sonnenhalde its own photographs (sure: its name on its wall; a drone's views from the south-east and the south, summer and
// winter), taken for its look and for the Dependance's beside it (fairly sure); one hit showed another hotel with a turret,
// left out. The rest is built in the style of the Obergasse: Walser farmhouses (a whitewashed ground floor under dark logs),
// chalets and houses of flats with a timber top storey, houses of today in white render and larch, barns and stables of dark
// boards on rubble feet, stables and sheds of today of larch on concrete; each one's note says what is guessed.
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
  greyLogs: [0.15, 0.135, 0.12]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };
// The names' atlas (js/house-group.js draws a house's `letters` from it): the Hotel Sonnenhalde's red letters on its roof
export const ATLAS_SIZE = [512, 128];
export const ATLAS = { hotel: [0, 0, 512, 128] };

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
    // A sheep stable with a hay loft built in 2021 at Obergasse 7.2 (Schafstall mit Heuraum in the register, two storeys)
    // under three saddle roofs stepping down the slope (ridges −110.7, −113.4 and −117.0; batches 8, 16 and 29 of
    // 11/1697/916, 259 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // concrete foot under larch boards and wide doors are guessed after the new stables round Davos.
    id: 'w1333700830', name: 'the sheep stable at Obergasse 7.2',
    exclude: [{ x: -8378.9, z: 10241, r: 3 }, { x: -8394.3, z: 10245.7, r: 3 }, { x: -8384.1, z: 10237.1, r: 3 }],
    floor: -125.09, storey: 2.93, base: -126.14, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -122.16, colour: C.larch },
    winUpTo: -122.16,
    parts: [
      { ring: [[-8385.12, 10246.9], [-8382.86, 10248.6], [-8372.73, 10235.16], [-8374.98, 10233.46]], roof: 0 },
      { ring: [[-8389.8, 10243.36], [-8395.33, 10250.69], [-8398.77, 10248.09], [-8393.25, 10240.76]], roof: 1 },
      { ring: [[-8374.98, 10233.46], [-8383.11, 10227.33], [-8393.25, 10240.76], [-8385.12, 10246.9]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8372.73, -117.75, 10235.16, -8374.98, -117.02, 10233.46, -8382.86, -117.75, 10248.6],
        [-8382.86, -117.75, 10248.6, -8374.98, -117.02, 10233.46, -8385.12, -117.03, 10246.9]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8393.25, -113.37, 10240.77, -8398.77, -113.37, 10248.09, -8389.8, -114.66, 10243.36],
        [-8389.8, -114.66, 10243.36, -8398.77, -113.37, 10248.09, -8395.33, -114.66, 10250.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8383.11, -112.3, 10227.33, -8393.25, -112.3, 10240.77, -8379.67, -110.67, 10229.93],
        [-8393.25, -112.3, 10240.77, -8389.8, -110.68, 10243.37, -8379.67, -110.67, 10229.93],
        [-8379.67, -110.67, 10229.93, -8389.8, -110.68, 10243.37, -8374.98, -113.01, 10233.46],
        [-8389.8, -110.68, 10243.37, -8385.12, -113, 10246.9, -8374.98, -113.01, 10233.46]
      ]
    }],
    outline: [[-8383.11, 10227.33], [-8398.77, 10248.09], [-8395.33, 10250.69], [-8389.8, 10243.36], [-8382.86, 10248.6], [-8372.73, 10235.16]],
    doors: [
      { on: [[-8395.33, 10250.69], [-8389.8, 10243.36]], s: 4.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8382.86, 10248.6], [-8372.73, 10235.16]], s: 8.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Obergasse 7 (two storeys in the register; three over the lowest ground) under a saddle roof (ridge
    // −118.9; batch 10 of 11/1697/916, 95 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, small windows with green shutters and a carved
    // balcony are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about
    // 1430–1510 m).
    id: 'w314831986', name: 'the farmhouse at Obergasse 7',
    exclude: [{ x: -8366.3, z: 10256.9, r: 3 }],
    floor: -131.91, storey: 2.65, base: -132.96, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -129.26, colour: C.logs },
    parts: [
      { ring: [[-8365.17, 10263.44], [-8359.38, 10255.31], [-8368.4, 10250.44], [-8373.45, 10257.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8369.83, -118.89, 10261.34, -8369.25, -118.89, 10260.53, -8374.85, -121.33, 10257.77],
        [-8374.85, -121.33, 10257.77, -8369.25, -118.89, 10260.53, -8368.7, -121.33, 10249.15],
        [-8369.25, -118.89, 10260.53, -8363.82, -118.89, 10252.91, -8368.7, -121.33, 10249.15],
        [-8368.7, -121.33, 10249.15, -8363.82, -118.89, 10252.91, -8363.24, -118.89, 10252.09],
        [-8363.24, -118.89, 10252.09, -8363.82, -118.89, 10252.91, -8357.9, -121.43, 10254.97],
        [-8357.9, -121.43, 10254.97, -8363.82, -118.89, 10252.91, -8364.93, -121.44, 10264.83],
        [-8363.82, -118.89, 10252.91, -8369.25, -118.89, 10260.53, -8364.93, -121.44, 10264.83],
        [-8364.93, -121.44, 10264.83, -8369.25, -118.89, 10260.53, -8369.83, -118.89, 10261.34]
      ]
    }],
    outline: [[-8365.17, 10263.44], [-8359.38, 10255.31], [-8368.4, 10250.44], [-8373.45, 10257.53]],
    balconies: [
      { on: [[-8365.17, 10263.44], [-8359.38, 10255.31]], s0: 0.5, s1: 9.25, floors: [-129.26, -126.61, -123.96], depth: 1.1, rail: 'carved' },
      { on: [[-8373.45, 10257.53], [-8365.17, 10263.44]], s0: 0.5, s1: 9.5, floors: [-129.26, -126.61, -123.96], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8365.17, 10263.44], [-8359.38, 10255.31]], s: 4.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8366.79, 10258.62, -117.99]]
  },
  {
    // A one-family house built in 2004 at Obergasse 11 (two storeys) under a saddle roof (ridge −104.3; batch 9 of
    // 11/1697/917, 90 m²), with two flat-roofed wings on its downhill side: a garage under a terrace on the north-east
    // (batch 2, 76 m², which OpenStreetMap does not draw) and a lower one on the west (batch 0). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of larch
    // boards, dark frames and glass balconies are guessed after the chalets of today in the Walser houses, farmhouses,
    // barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317334436', name: 'the house at Obergasse 11',
    exclude: [{ x: -8361.9, z: 10196.5, r: 3 }, { x: -8359.8, z: 10187.6, r: 3 }, { x: -8366.1, z: 10200.9, r: 3 }],
    floor: -119.41, storey: 3.11, base: -120.46, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -110.08, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8355.39, 10194.97], [-8360.43, 10203.05], [-8368.46, 10198.04], [-8363.42, 10189.96]], roof: 0 },
      { ring: [[-8356.76, 10184.58], [-8361.13, 10181.58], [-8365.21, 10187.53], [-8363.74, 10188.58], [-8365.89, 10192.03], [-8365.07, 10192.6], [-8363.42, 10189.96], [-8357.62, 10193.57], [-8353.59, 10187.69], [-8357.19, 10185.21]], top: -111.56, railing: [0.13, 0.068, 0.036] },
      { ring: [[-8367.52, 10196.53], [-8367.86, 10196.32], [-8371.38, 10202.33], [-8365.78, 10205.6], [-8364.09, 10202.71], [-8361.63, 10204.15], [-8360.84, 10202.8], [-8368.46, 10198.04]], top: -109.9 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8359.61, -104.33, 10192.33, -8364.65, -104.33, 10200.42, -8360.11, -107.06, 10204.43],
        [-8360.11, -107.06, 10204.43, -8364.65, -104.33, 10200.42, -8365.18, -104.33, 10201.27],
        [-8365.18, -104.33, 10201.27, -8364.65, -104.33, 10200.42, -8369.84, -107.01, 10198.36],
        [-8364.65, -104.33, 10200.42, -8359.61, -104.33, 10192.33, -8369.84, -107.01, 10198.36],
        [-8369.84, -107.01, 10198.36, -8359.61, -104.33, 10192.33, -8363.74, -107.01, 10188.58],
        [-8363.74, -107.01, 10188.58, -8359.61, -104.33, 10192.33, -8359.08, -104.33, 10191.49],
        [-8359.08, -104.33, 10191.49, -8359.61, -104.33, 10192.33, -8354.02, -107.06, 10194.65],
        [-8359.61, -104.33, 10192.33, -8360.11, -107.06, 10204.43, -8354.02, -107.06, 10194.65]
      ]
    }],
    outline: [[-8365.07, 10192.6], [-8367.52, 10196.53], [-8367.86, 10196.32], [-8371.38, 10202.33], [-8365.78, 10205.6], [-8364.09, 10202.71], [-8361.63, 10204.15], [-8360.84, 10202.8], [-8360.43, 10203.05], [-8355.39, 10194.97], [-8357.62, 10193.58], [-8353.59, 10187.69], [-8357.19, 10185.21], [-8356.76, 10184.58], [-8361.13, 10181.58], [-8365.21, 10187.53], [-8363.74, 10188.58], [-8365.89, 10192.03]],
    balconies: [
      { on: [[-8360.43, 10203.05], [-8355.39, 10194.97]], s0: 0.5, s1: 9, floors: [-116.3, -113.19, -110.08], depth: 1.7, rail: 'glass' },
      { on: [[-8357.62, 10193.57], [-8353.59, 10187.69]], s0: 3.75, s1: 6.5, floors: [-116.3], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8365.78, 10205.6], [-8364.09, 10202.71]], s: 1.67, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[-8357.62, 10193.57], [-8353.59, 10187.69]], s: 1.78, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A stable with a cart shed of 1900 at Obergasse 7.1 (Stall-Remise Hof in the register) under a saddle roof (ridge
    // −117.5; batch 32 of 11/1697/916, 139 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses,
    // barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831985', name: 'the stable at Obergasse 7.1',
    exclude: [{ x: -8364, z: 10247, r: 3 }],
    floor: -131.29, storey: 3.08, base: -132.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -128.21, colour: C.barn },
    winUpTo: -128.21,
    parts: [
      { ring: [[-8364.75, 10241.66], [-8369.8, 10240.11], [-8372.6, 10245.34], [-8371.5, 10245.94], [-8372.01, 10246.8], [-8358.69, 10253.98], [-8355.6, 10248.21], [-8357.11, 10247.51], [-8355.62, 10244.74], [-8364.04, 10240.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8364.11, -117.46, 10251.06, -8359.6, -117.46, 10242.65, -8364.98, -119.73, 10241.07],
        [-8364.98, -119.73, 10241.07, -8359.6, -117.46, 10242.65, -8364.35, -119.74, 10239.84],
        [-8364.25, -119.74, 10239.65, -8364.35, -119.74, 10239.84, -8359.36, -117.46, 10242.21],
        [-8364.35, -119.74, 10239.84, -8359.6, -117.46, 10242.65, -8359.36, -117.46, 10242.21],
        [-8359.36, -117.46, 10242.21, -8359.6, -117.46, 10242.65, -8354.94, -119.37, 10244.53],
        [-8354.94, -119.37, 10244.53, -8359.6, -117.46, 10242.65, -8356.42, -119.37, 10247.28],
        [-8359.6, -117.46, 10242.65, -8364.11, -117.46, 10251.06, -8356.42, -119.37, 10247.28],
        [-8354.91, -120, 10247.98, -8356.42, -119.37, 10247.28, -8358.49, -120.01, 10254.66],
        [-8356.42, -119.37, 10247.28, -8364.11, -117.46, 10251.06, -8358.49, -120.01, 10254.66],
        [-8358.49, -120.01, 10254.66, -8364.11, -117.46, 10251.06, -8364.34, -117.46, 10251.5],
        [-8364.34, -117.46, 10251.5, -8364.11, -117.46, 10251.06, -8372.7, -121.39, 10246.99],
        [-8372.7, -121.39, 10246.99, -8364.11, -117.46, 10251.06, -8372.19, -121.37, 10246.13],
        [-8364.11, -117.46, 10251.06, -8364.98, -119.73, 10241.07, -8372.19, -121.37, 10246.13],
        [-8364.98, -119.73, 10241.07, -8365.01, -119.75, 10241.06, -8372.19, -121.37, 10246.13],
        [-8373.28, -121.88, 10245.55, -8372.19, -121.37, 10246.13, -8370.04, -121.88, 10239.51],
        [-8372.19, -121.37, 10246.13, -8365.01, -119.75, 10241.06, -8370.04, -121.88, 10239.51]
      ]
    }],
    outline: [[-8364.75, 10241.66], [-8369.8, 10240.11], [-8372.6, 10245.34], [-8371.5, 10245.94], [-8372.01, 10246.8], [-8358.69, 10253.98], [-8355.6, 10248.21], [-8357.11, 10247.51], [-8355.62, 10244.74], [-8364.04, 10240.33]],
    doors: [
      { on: [[-8355.62, 10244.74], [-8364.04, 10240.33]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8372.01, 10246.8], [-8358.69, 10253.98]], s: 7.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Obergasse 9.1 (Stall Hof in the register) under a saddle roof (ridge −114.5; batch 27 of
    // 11/1697/916, 149 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses, barns and chalets
    // along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831983', name: 'the stable at Obergasse 9.1',
    exclude: [{ x: -8355.6, z: 10224.3, r: 3 }],
    floor: -129.75, storey: 3.14, base: -130.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -126.61, colour: C.barn },
    winUpTo: -126.61,
    parts: [
      { ring: [[-8363.65, 10224.85], [-8360.47, 10226.2], [-8361.45, 10228.52], [-8352.25, 10232.41], [-8347.68, 10221.62], [-8360.07, 10216.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8351.72, -117.19, 10233.72, -8351.65, -117.13, 10233.56, -8362.76, -117.19, 10229.05],
        [-8362.76, -117.19, 10229.05, -8351.65, -117.13, 10233.56, -8361.78, -116.29, 10226.73],
        [-8351.65, -117.13, 10233.56, -8349.65, -114.46, 10226.27, -8361.78, -116.29, 10226.73],
        [-8349.65, -114.46, 10226.27, -8362.03, -114.46, 10221.02, -8361.78, -116.29, 10226.73],
        [-8361.78, -116.29, 10226.73, -8362.03, -114.46, 10221.02, -8364.96, -116.29, 10225.38],
        [-8364.96, -116.29, 10225.38, -8362.03, -114.46, 10221.02, -8362.95, -114.46, 10220.63],
        [-8362.95, -114.46, 10220.63, -8362.03, -114.46, 10221.02, -8360.6, -116.96, 10215.07],
        [-8360.6, -116.96, 10215.07, -8362.03, -114.46, 10221.02, -8346.37, -116.97, 10221.09],
        [-8362.03, -114.46, 10221.02, -8349.65, -114.46, 10226.27, -8346.37, -116.97, 10221.09],
        [-8346.37, -116.97, 10221.09, -8349.65, -114.46, 10226.27, -8348.73, -114.46, 10226.66],
        [-8349.65, -114.46, 10226.27, -8351.65, -117.13, 10233.56, -8348.73, -114.46, 10226.66]
      ]
    }],
    outline: [[-8363.65, 10224.85], [-8360.47, 10226.2], [-8361.45, 10228.52], [-8352.25, 10232.41], [-8347.68, 10221.62], [-8360.07, 10216.38]],
    doors: [
      { on: [[-8352.25, 10232.41], [-8347.68, 10221.62]], s: 5.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8347.68, 10221.62], [-8360.07, 10216.38]], s: 6.73, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Obergasse 9 (one storey in the register; two over the ground and the gable) under a saddle
    // roof (ridge −118.1; batch 1 of 11/1697/916, 78 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, small windows with brown shutters and a
    // carved balcony are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen
    // (about 1430–1510 m).
    id: 'w314831984', name: 'the farmhouse at Obergasse 9',
    exclude: [{ x: -8357.6, z: 10234.4, r: 3 }],
    floor: -130.14, storey: 3.3, base: -131.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -126.84, colour: C.logs },
    parts: [
      { ring: [[-8355.87, 10240.41], [-8352.21, 10233.57], [-8351.68, 10232.34], [-8358.98, 10228.45], [-8363.46, 10236.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8364.15, -119.95, 10237.1, -8359.55, -118.1, 10238.69, -8359.18, -119.95, 10227.77],
        [-8359.55, -118.1, 10238.69, -8355.17, -118.1, 10230.47, -8359.18, -119.95, 10227.77],
        [-8359.18, -119.95, 10227.77, -8355.17, -118.1, 10230.47, -8354.94, -118.1, 10230.03],
        [-8354.94, -118.1, 10230.03, -8355.17, -118.1, 10230.47, -8351.04, -119.87, 10232.11],
        [-8351.04, -119.87, 10232.11, -8355.17, -118.1, 10230.47, -8351.71, -119.94, 10233.7],
        [-8355.17, -118.1, 10230.47, -8359.55, -118.1, 10238.69, -8351.71, -119.94, 10233.7],
        [-8351.71, -119.94, 10233.7, -8359.55, -118.1, 10238.69, -8355.65, -119.93, 10241.06],
        [-8355.65, -119.93, 10241.06, -8359.55, -118.1, 10238.69, -8359.79, -118.1, 10239.13],
        [-8359.55, -118.1, 10238.69, -8364.15, -119.95, 10237.1, -8359.79, -118.1, 10239.13]
      ]
    }],
    outline: [[-8355.87, 10240.41], [-8352.21, 10233.57], [-8351.68, 10232.34], [-8358.98, 10228.45], [-8363.46, 10236.86]],
    balconies: [
      { on: [[-8355.87, 10240.41], [-8352.21, 10233.57]], s0: 0.5, s1: 7.25, floors: [-126.84, -123.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8355.87, 10240.41], [-8352.21, 10233.57]], s: 3.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8357.43, 10232.79, -117.2]]
  },
  {
    // A house built in 2009 at Obergasse 13 (one storey in the register over a basement the slope lays open; three over
    // the lowest ground) under a saddle roof (ridge −99.7; batch 4 of 11/1697/917, 109 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of larch
    // boards, dark frames and glass balconies are guessed after the chalets of today in the Walser houses, farmhouses,
    // barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371818', name: 'the house at Obergasse 13',
    exclude: [{ x: -8344.6, z: 10112, r: 3 }],
    floor: -115.2, storey: 2.66, base: -116.25, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -104.56, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8349.83, 10118.09], [-8342.2, 10119.67], [-8339.37, 10105.97], [-8347, 10104.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8346.21, -99.68, 10119.35, -8346.11, -99.68, 10118.86, -8350.42, -101.78, 10118.48],
        [-8350.42, -101.78, 10118.48, -8346.11, -99.68, 10118.86, -8347.39, -101.78, 10103.8],
        [-8346.11, -99.68, 10118.86, -8343.28, -99.68, 10105.16, -8347.39, -101.78, 10103.8],
        [-8347.39, -101.78, 10103.8, -8343.28, -99.68, 10105.16, -8343.17, -99.68, 10104.67],
        [-8343.17, -99.68, 10104.67, -8343.28, -99.68, 10105.16, -8338.77, -101.78, 10105.58],
        [-8338.77, -101.78, 10105.58, -8343.28, -99.68, 10105.16, -8341.81, -101.78, 10120.26],
        [-8343.28, -99.68, 10105.16, -8346.11, -99.68, 10118.86, -8341.81, -101.78, 10120.26],
        [-8346.11, -99.68, 10118.86, -8346.21, -99.68, 10119.35, -8341.81, -101.78, 10120.26]
      ]
    }],
    outline: [[-8349.83, 10118.09], [-8342.2, 10119.67], [-8339.37, 10105.97], [-8347, 10104.39]],
    balconies: [
      { on: [[-8342.2, 10119.67], [-8339.37, 10105.97]], s0: 0.5, s1: 13.25, floors: [-112.54, -109.88, -107.22, -104.56], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8342.2, 10119.67], [-8339.37, 10105.97]], s: 6.99, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A chalet built in 2005 at Obergasse 12 (two storeys) under a saddle roof (ridge −118.4; batch 9 of 11/1697/916, 58
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a storey of honey-coloured logs, brown shutters and a timber balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317334438', name: 'the chalet at Obergasse 12',
    exclude: [{ x: -8344.7, z: 10232.1, r: 3 }],
    floor: -130.2, storey: 2.65, base: -131.25, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -122.25, colour: C.honeyLogs },
    parts: [
      { ring: [[-8345.24, 10226.5], [-8349.25, 10235.54], [-8343.89, 10237.86], [-8339.83, 10228.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8346.7, -118.37, 10236.64, -8346.39, -119.34, 10229.09, -8347.04, -118.49, 10236.5],
        [-8347.04, -118.49, 10236.5, -8346.39, -119.34, 10229.09, -8350.58, -119.92, 10236.05],
        [-8350.58, -119.92, 10236.05, -8346.39, -119.34, 10229.09, -8346.13, -119.7, 10226.02],
        [-8345.7, -119.7, 10225.13, -8346.13, -119.7, 10226.02, -8344.99, -119.45, 10225.4],
        [-8344.99, -119.45, 10225.4, -8346.13, -119.7, 10226.02, -8345.46, -119.44, 10226.41],
        [-8346.13, -119.7, 10226.02, -8346.39, -119.34, 10229.09, -8345.46, -119.44, 10226.41],
        [-8345.46, -119.44, 10226.41, -8346.39, -119.34, 10229.09, -8345.24, -119.37, 10226.51],
        [-8345.24, -119.37, 10226.51, -8346.39, -119.34, 10229.09, -8342.42, -118.36, 10227.77],
        [-8346.39, -119.34, 10229.09, -8346.7, -118.37, 10236.64, -8342.42, -118.36, 10227.77],
        [-8342.42, -118.36, 10227.77, -8346.7, -118.37, 10236.64, -8342.03, -118.51, 10227.95],
        [-8338.92, -119.7, 10229.34, -8339.8, -119.37, 10228.95, -8343.38, -119.81, 10239.17],
        [-8339.8, -119.37, 10228.95, -8339.83, -119.35, 10228.93, -8343.38, -119.81, 10239.17],
        [-8339.83, -119.35, 10228.93, -8342.03, -118.51, 10227.95, -8343.38, -119.81, 10239.17],
        [-8342.03, -118.51, 10227.95, -8346.7, -118.37, 10236.64, -8343.38, -119.81, 10239.17],
        [-8343.38, -119.81, 10239.17, -8346.7, -118.37, 10236.64, -8347.13, -118.37, 10237.55],
        [-8346.7, -118.37, 10236.64, -8347.04, -118.49, 10236.5, -8347.13, -118.37, 10237.55],
        [-8347.04, -118.49, 10236.5, -8350.58, -119.92, 10236.05, -8347.13, -118.37, 10237.55]
      ]
    }],
    outline: [[-8345.24, 10226.5], [-8349.25, 10235.54], [-8343.89, 10237.86], [-8339.83, 10228.93]],
    balconies: [
      { on: [[-8349.25, 10235.54], [-8343.89, 10237.86]], s0: 0.5, s1: 5.25, floors: [-127.55, -124.9, -122.25], depth: 1.3, rail: 'timber' },
      { on: [[-8343.89, 10237.86], [-8339.83, 10228.93]], s0: 0.5, s1: 9.25, floors: [-127.55, -124.9, -122.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8345.24, 10226.5], [-8349.25, 10235.54]], s: 4.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8344.88, 10230.8, -117.46]]
  },
  {
    // A house built in 2016 at Obergasse 19a (three storeys) under a saddle roof (ridge −88.5; batch 10 of 11/1697/918,
    // 103 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under a top storey of larch boards, dark frames and glass balconies are guessed after the chalets of today in the
    // Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1071406205', name: 'the house at Obergasse 19a',
    exclude: [{ x: -8339.3, z: 10004.6, r: 3 }],
    floor: -101.36, storey: 3.09, base: -102.41, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -95.18, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8345.35, 10008.34], [-8337.88, 10012.31], [-8333.59, 10004.23], [-8335.31, 10003.32], [-8333.37, 9999.66], [-8338.75, 9996.81], [-8340.69, 10000.47], [-8341.06, 10000.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8341.48, -90.58, 9998.91, -8344.09, -88.52, 10003.83, -8341.1, -90.58, 9999.11],
        [-8344.09, -88.52, 10003.83, -8343.21, -88.52, 10004.3, -8341.1, -90.58, 9999.11],
        [-8332.02, -92.1, 9999.25, -8339.16, -92.1, 9995.46, -8333.96, -90.58, 10002.9],
        [-8339.16, -92.1, 9995.46, -8341.1, -90.58, 9999.11, -8333.96, -90.58, 10002.9],
        [-8341.1, -90.58, 9999.11, -8343.21, -88.52, 10004.3, -8333.96, -90.58, 10002.9],
        [-8343.21, -88.52, 10004.3, -8335.73, -88.52, 10008.27, -8333.96, -90.58, 10002.9],
        [-8333.96, -90.58, 10002.9, -8335.73, -88.52, 10008.27, -8332.24, -90.58, 10003.82],
        [-8332.24, -90.58, 10003.82, -8335.73, -88.52, 10008.27, -8334.85, -88.52, 10008.74],
        [-8334.85, -88.52, 10008.74, -8335.73, -88.52, 10008.27, -8337.46, -91.11, 10013.66],
        [-8335.73, -88.52, 10008.27, -8343.21, -88.52, 10004.3, -8337.46, -91.11, 10013.66],
        [-8337.46, -91.11, 10013.66, -8343.21, -88.52, 10004.3, -8346.7, -91.11, 10008.75],
        [-8343.21, -88.52, 10004.3, -8344.09, -88.52, 10003.83, -8346.7, -91.11, 10008.75]
      ]
    }],
    outline: [[-8345.35, 10008.34], [-8337.88, 10012.31], [-8333.59, 10004.23], [-8335.31, 10003.32], [-8333.37, 9999.66], [-8338.75, 9996.81], [-8340.69, 10000.47], [-8341.06, 10000.27]],
    balconies: [
      { on: [[-8337.88, 10012.31], [-8333.59, 10004.23]], s0: 0.5, s1: 8.5, floors: [-98.27, -95.18], depth: 1.7, rail: 'glass' },
      { on: [[-8337.88, 10012.31], [-8333.59, 10004.23]], s0: 2.25, s1: 7.5, floors: [-92.09], depth: 1.7, rail: 'glass' },
      { on: [[-8335.31, 10003.32], [-8333.37, 9999.66]], s0: 0.5, s1: 3.5, floors: [-98.27, -95.18], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8335.31, 10003.32], [-8333.37, 9999.66]], s: 2.07, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A farmhouse at Obergasse 17 (one storey in the register; two over the ground and the gable) under a saddle roof
    // (ridge −95.6; batch 6 of 11/1697/918, 72 m²). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a whitewashed ground floor under dark logs, small windows with brown shutters and a carved
    // balcony are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about
    // 1430–1510 m).
    id: 'w317371817', name: 'the farmhouse at Obergasse 17',
    exclude: [{ x: -8337.6, z: 10050.3, r: 3 }],
    floor: -107.16, storey: 3.24, base: -108.21, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -103.92, colour: C.logs },
    parts: [
      { ring: [[-8342.81, 10053.19], [-8340.63, 10045.03], [-8332.46, 10047.2], [-8334.7, 10055.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8339.07, -95.56, 10055.34, -8333.99, -97.44, 10056.84, -8338.81, -95.56, 10054.37],
        [-8333.99, -97.44, 10056.84, -8331.24, -97.44, 10046.49, -8338.81, -95.56, 10054.37],
        [-8338.81, -95.56, 10054.37, -8331.24, -97.44, 10046.49, -8336.61, -95.56, 10046.1],
        [-8339.07, -95.56, 10055.34, -8338.81, -95.56, 10054.37, -8344.02, -97.21, 10053.87],
        [-8338.81, -95.56, 10054.37, -8336.61, -95.56, 10046.1, -8344.02, -97.21, 10053.87],
        [-8344.02, -97.21, 10053.87, -8336.61, -95.56, 10046.1, -8341.34, -97.21, 10043.8],
        [-8341.34, -97.21, 10043.8, -8336.61, -95.56, 10046.1, -8336.35, -95.56, 10045.13],
        [-8336.61, -95.56, 10046.1, -8331.24, -97.44, 10046.49, -8336.35, -95.56, 10045.13]
      ]
    }],
    outline: [[-8342.81, 10053.19], [-8340.63, 10045.03], [-8332.46, 10047.2], [-8334.7, 10055.59]],
    balconies: [
      { on: [[-8334.7, 10055.59], [-8332.46, 10047.2]], s0: 0.5, s1: 8, floors: [-103.92, -100.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8334.7, 10055.59], [-8332.46, 10047.2]], s: 4.34, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8337.25, 10052, -94.66]]
  },
  {
    // A barn without an address in the register east of the chalet at Obergasse 12 under a saddle roof (ridge −118.1;
    // batches 11 and 17 of 11/1697/916, 101 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses,
    // barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317334437', name: 'the barn east of Obergasse 12',
    exclude: [{ x: -8337.3, z: 10220.2, r: 3 }, { x: -8338.8, z: 10225.1, r: 3 }],
    floor: -131, storey: 3.2, base: -132.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -127.8, colour: C.barn },
    winUpTo: -127.8,
    parts: [
      { ring: [[-8341.25, 10219.83], [-8340.65, 10218.03], [-8333.62, 10220.39], [-8334.46, 10222.89]], roof: 0 },
      { ring: [[-8345.46, 10226.41], [-8335.4, 10230.92], [-8332.19, 10223.85], [-8337.97, 10221.4], [-8342.1, 10219.42]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8334, -120.38, 10223.08, -8332.98, -121.25, 10220.08, -8334.46, -120.4, 10222.89],
        [-8334.46, -120.4, 10222.89, -8332.98, -121.25, 10220.08, -8337.95, -120.47, 10221.41],
        [-8337.95, -120.47, 10221.41, -8332.98, -121.25, 10220.08, -8337.97, -120.47, 10221.4],
        [-8341.71, -120.61, 10219.61, -8341.25, -120.6, 10219.83, -8340.96, -121.25, 10217.39],
        [-8341.25, -120.6, 10219.83, -8337.97, -120.47, 10221.4, -8340.96, -121.25, 10217.39],
        [-8337.97, -120.47, 10221.4, -8332.98, -121.25, 10220.08, -8340.96, -121.25, 10217.39]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8331.18, -121.29, 10223.46, -8337.64, -118.08, 10220.73, -8335.03, -121.4, 10231.91],
        [-8337.64, -118.08, 10220.73, -8337.97, -118.08, 10221.4, -8335.03, -121.4, 10231.91],
        [-8337.97, -118.08, 10221.4, -8341.29, -118.08, 10228.28, -8335.03, -121.4, 10231.91],
        [-8335.03, -121.4, 10231.91, -8341.29, -118.08, 10228.28, -8341.62, -118.08, 10228.95],
        [-8341.62, -118.08, 10228.95, -8341.29, -118.08, 10228.28, -8346.45, -120.17, 10226.79],
        [-8346.45, -120.17, 10226.79, -8341.29, -118.08, 10228.28, -8345.7, -120.18, 10225.13],
        [-8345.7, -120.18, 10225.13, -8341.29, -118.08, 10228.28, -8345.68, -120.18, 10225.1],
        [-8341.29, -118.08, 10228.28, -8337.97, -118.08, 10221.4, -8345.68, -120.18, 10225.1],
        [-8345.68, -120.18, 10225.1, -8337.97, -118.08, 10221.4, -8342.45, -120.18, 10218.42],
        [-8337.97, -118.08, 10221.4, -8337.64, -118.08, 10220.73, -8342.45, -120.18, 10218.42]
      ]
    }],
    outline: [[-8345.46, 10226.41], [-8335.4, 10230.92], [-8332.19, 10223.85], [-8334.46, 10222.89], [-8333.62, 10220.39], [-8340.65, 10218.03], [-8341.25, 10219.83], [-8342.1, 10219.42]],
    doors: [
      { on: [[-8342.1, 10219.42], [-8345.46, 10226.41]], s: 3.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8345.46, 10226.41], [-8335.4, 10230.92]], s: 5.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1946 at Obergasse 12a under a saddle roof (ridge −123.8; batch 12 of 11/1697/916, 41 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a
    // storey of dark logs and green shutters are guessed after the Walser houses, farmhouses, barns and chalets along the
    // Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317334439', name: 'the house at Obergasse 12a',
    exclude: [{ x: -8339.1, z: 10242.9, r: 3 }],
    floor: -132.85, storey: 2.65, base: -133.9, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -127.55, colour: C.logs },
    parts: [
      { ring: [[-8340.37, 10238.52], [-8334.56, 10242.56], [-8337.86, 10247.3], [-8343.66, 10243.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8342.6, -123.81, 10240.41, -8344.71, -125.58, 10243.44, -8341.98, -123.81, 10240.84],
        [-8344.71, -125.58, 10243.44, -8337.67, -125.58, 10248.34, -8341.98, -123.81, 10240.84],
        [-8341.98, -123.81, 10240.84, -8337.67, -125.58, 10248.34, -8336.18, -123.81, 10244.88],
        [-8337.67, -125.58, 10248.34, -8335.56, -123.81, 10245.31, -8336.18, -123.81, 10244.88],
        [-8342.6, -123.81, 10240.41, -8341.98, -123.81, 10240.84, -8340.55, -125.58, 10237.48],
        [-8340.55, -125.58, 10237.48, -8341.98, -123.81, 10240.84, -8333.52, -125.58, 10242.38],
        [-8341.98, -123.81, 10240.84, -8336.18, -123.81, 10244.88, -8333.52, -125.58, 10242.38],
        [-8336.18, -123.81, 10244.88, -8335.56, -123.81, 10245.31, -8333.52, -125.58, 10242.38]
      ]
    }],
    outline: [[-8340.37, 10238.52], [-8334.56, 10242.56], [-8337.86, 10247.3], [-8343.66, 10243.25]],
    doors: [
      { on: [[-8340.37, 10238.52], [-8343.66, 10243.25]], s: 2.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8340.65, 10242.86, -122.91]]
  },
  {
    // A house of 1954 at Obergasse 17a (three storeys) under a saddle roof (ridge −93.8; batch 18 of 11/1697/918, 124 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a
    // storey of dark logs, green shutters and timber balconies are guessed after the houses of the 1950s round Davos.
    id: 'w1071406207', name: 'the house at Obergasse 17a',
    exclude: [{ x: -8336.3, z: 10033.4, r: 3 }],
    floor: -106.22, storey: 3.06, base: -107.27, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -100.1, colour: C.logs },
    parts: [
      { ring: [[-8329.59, 10028.77], [-8338.03, 10025.4], [-8343.09, 10038.04], [-8334.63, 10041.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8335.53, -95.54, 10041.05, -8332.92, -93.82, 10037.1, -8341.66, -94.25, 10034.33],
        [-8341.66, -94.25, 10034.33, -8332.92, -93.82, 10037.1, -8341.48, -94.06, 10033.85],
        [-8332.92, -93.82, 10037.1, -8332.58, -94.09, 10036.25, -8341.48, -94.06, 10033.85],
        [-8341.48, -94.06, 10033.85, -8332.58, -94.09, 10036.25, -8337.91, -96.69, 10025.44],
        [-8338.57, -97.01, 10024.11, -8337.91, -96.69, 10025.44, -8328.29, -97.01, 10028.21],
        [-8337.91, -96.69, 10025.44, -8332.58, -94.09, 10036.25, -8328.29, -97.01, 10028.21],
        [-8328.29, -97.01, 10028.21, -8332.58, -94.09, 10036.25, -8331.98, -93.8, 10037.46],
        [-8332.58, -94.09, 10036.25, -8332.92, -93.82, 10037.1, -8331.98, -93.8, 10037.46],
        [-8332.92, -93.82, 10037.1, -8335.53, -95.54, 10041.05, -8331.98, -93.8, 10037.46],
        [-8331.98, -93.8, 10037.46, -8335.53, -95.54, 10041.05, -8334.06, -95.84, 10042.67],
        [-8334.07, -95.86, 10042.71, -8334.06, -95.84, 10042.67, -8344.37, -95.86, 10038.6],
        [-8334.06, -95.84, 10042.67, -8335.53, -95.54, 10041.05, -8344.37, -95.86, 10038.6],
        [-8335.53, -95.54, 10041.05, -8341.66, -94.25, 10034.33, -8344.37, -95.86, 10038.6],
        [-8344.37, -95.86, 10038.6, -8341.66, -94.25, 10034.33, -8342.41, -94.09, 10033.5],
        [-8341.66, -94.25, 10034.33, -8341.48, -94.06, 10033.85, -8342.41, -94.09, 10033.5],
        [-8341.48, -94.06, 10033.85, -8337.91, -96.69, 10025.44, -8342.41, -94.09, 10033.5],
        [-8337.91, -96.69, 10025.44, -8338.57, -97.01, 10024.11, -8342.41, -94.09, 10033.5],
        [-8338.57, -97.01, 10024.11, -8338.58, -97.02, 10024.09, -8342.41, -94.09, 10033.5]
      ]
    }],
    outline: [[-8329.59, 10028.77], [-8338.03, 10025.4], [-8343.09, 10038.04], [-8334.63, 10041.41]],
    balconies: [
      { on: [[-8334.63, 10041.41], [-8329.59, 10028.77]], s0: 0.5, s1: 13, floors: [-103.16, -100.1], depth: 1.3, rail: 'timber' },
      { on: [[-8334.63, 10041.41], [-8329.59, 10028.77]], s0: 2.75, s1: 7, floors: [-97.04], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8334.63, 10041.41], [-8329.59, 10028.77]], s: 6.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8332.91, 10038.07, -92.9]]
  },
  {
    // A barn of 1900 at Obergasse 13.1 under a saddle roof (ridge −98.3; batch 29 of 11/1697/918, 145 m²) with a lean-to
    // on its north (batch 21, 24 m², OpenStreetMap's w1531558930, in no list). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed after
    // the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371819', name: 'the barn at Obergasse 13.1',
    exclude: [{ x: -8336.7, z: 10091.2, r: 3 }, { x: -8336.8, z: 10082.9, r: 3 }],
    floor: -113.25, storey: 2.99, base: -114.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531558930'],
    timber: { from: -110.26, colour: C.barn },
    winUpTo: -110.26,
    parts: [
      { ring: [[-8330.4, 10085.48], [-8332.96, 10099.1], [-8338.09, 10098.51], [-8343.14, 10097.38], [-8340.4, 10083.54]], roof: 0 },
      { ring: [[-8340.39, 10083.54], [-8339.85, 10080.46], [-8332.67, 10081.7], [-8333.25, 10085.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8342.89, -100.89, 10096.13, -8338.08, -98.67, 10098.52, -8335.76, -98.39, 10084.62],
        [-8335.76, -98.39, 10084.62, -8338.08, -98.67, 10098.52, -8335.49, -98.27, 10084.69],
        [-8335.49, -98.27, 10084.69, -8338.08, -98.67, 10098.52, -8335.2, -98.38, 10084.73],
        [-8335.2, -98.38, 10084.73, -8338.08, -98.67, 10098.52, -8332.73, -100.56, 10097.89],
        [-8332.35, -100.9, 10099.92, -8332.73, -100.56, 10097.89, -8338.22, -98.69, 10099.25],
        [-8332.73, -100.56, 10097.89, -8338.08, -98.67, 10098.52, -8338.22, -98.69, 10099.25],
        [-8338.08, -98.67, 10098.52, -8342.89, -100.89, 10096.13, -8338.22, -98.69, 10099.25],
        [-8338.22, -98.69, 10099.25, -8342.89, -100.89, 10096.13, -8344.01, -101.28, 10097.95],
        [-8344.01, -101.28, 10097.95, -8342.89, -100.89, 10096.13, -8340.98, -101.2, 10082.63],
        [-8342.89, -100.89, 10096.13, -8335.76, -98.39, 10084.62, -8340.98, -101.2, 10082.63],
        [-8340.98, -101.2, 10082.63, -8335.76, -98.39, 10084.62, -8335.35, -98.25, 10083.95],
        [-8335.76, -98.39, 10084.62, -8335.49, -98.27, 10084.69, -8335.35, -98.25, 10083.95],
        [-8335.49, -98.27, 10084.69, -8335.2, -98.38, 10084.73, -8335.35, -98.25, 10083.95],
        [-8335.35, -98.25, 10083.95, -8335.2, -98.38, 10084.73, -8329.52, -100.9, 10084.86],
        [-8335.2, -98.38, 10084.73, -8332.73, -100.56, 10097.89, -8329.52, -100.9, 10084.86],
        [-8332.73, -100.56, 10097.89, -8332.35, -100.9, 10099.92, -8329.52, -100.9, 10084.86]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8332.51, -99.85, 10085.15, -8331.8, -100.93, 10081.08, -8333.25, -99.85, 10085.04],
        [-8333.25, -99.85, 10085.04, -8331.8, -100.93, 10081.08, -8335.48, -99.84, 10084.69],
        [-8335.48, -99.84, 10084.69, -8331.8, -100.93, 10081.08, -8335.49, -99.84, 10084.69],
        [-8340.99, -99.12, 10086.54, -8340.4, -99.91, 10083.54, -8341.73, -99.12, 10086.41],
        [-8341.73, -99.12, 10086.41, -8340.4, -99.91, 10083.54, -8340.98, -100.12, 10082.63],
        [-8340.98, -100.12, 10082.63, -8340.39, -99.91, 10083.54, -8340.47, -100.93, 10079.59],
        [-8340.39, -99.91, 10083.54, -8335.49, -99.84, 10084.69, -8340.47, -100.93, 10079.59],
        [-8335.49, -99.84, 10084.69, -8331.8, -100.93, 10081.08, -8340.47, -100.93, 10079.59]
      ]
    }],
    steps: [
      [-8333.25, -101.96, 10085.04, -8335.48, -101.95, 10084.69, -8335.2, -98.38, 10084.73],
      [-8335.2, -98.38, 10084.73, -8335.48, -101.95, 10084.69, -8335.48, -98.27, 10084.69],
      [-8335.48, -101.95, 10084.69, -8335.49, -101.95, 10084.69, -8335.48, -98.27, 10084.69],
      [-8335.48, -98.27, 10084.69, -8335.49, -101.95, 10084.69, -8335.49, -98.27, 10084.69],
      [-8335.49, -98.27, 10084.69, -8335.49, -101.95, 10084.69, -8335.76, -98.39, 10084.62],
      [-8335.76, -98.39, 10084.62, -8335.49, -101.95, 10084.69, -8340.4, -100.82, 10083.54],
      [-8335.49, -101.95, 10084.69, -8340.39, -102.03, 10083.54, -8340.4, -100.82, 10083.54],
      [-8333.25, -101.96, 10085.04, -8335.2, -98.38, 10084.73, -8330.4, -100.56, 10085.48]
    ],
    outline: [[-8340.4, 10083.54], [-8343.14, 10097.38], [-8338.09, 10098.51], [-8332.96, 10099.1], [-8330.4, 10085.48], [-8333.23, 10084.93], [-8332.67, 10081.7], [-8339.85, 10080.46]],
    doors: [
      { on: [[-8332.96, 10099.1], [-8330.4, 10085.48]], s: 6.93, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8340.4, 10083.54], [-8343.14, 10097.38]], s: 7.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Obergasse 15 (two storeys) under a saddle roof (ridge −98.1; batch 14 of 11/1697/918, 105 m²)
    // with a low stable against its west wall under a roof of its own (batch 8, 77 m², which OpenStreetMap does not draw).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground
    // floor under dark logs, small windows with green shutters and a carved balcony; the stable's dark boards are guessed
    // after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1071406211', name: 'the farmhouse at Obergasse 15',
    exclude: [{ x: -8332.1, z: 10067.3, r: 3 }, { x: -8337.4, z: 10072.7, r: 3 }],
    floor: -110.28, storey: 3.13, base: -111.33, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -107.15, colour: C.logs },
    parts: [
      { ring: [[-8326.08, 10062.09], [-8333.48, 10061.21], [-8333.89, 10063.63], [-8335.64, 10063.26], [-8336.19, 10066.56], [-8337.29, 10066.27], [-8338.12, 10071.19], [-8327.43, 10073.35]], roof: 0 },
      { ring: [[-8332.53, 10068.84], [-8339.83, 10067.09], [-8342.22, 10076.82], [-8334.38, 10078.41]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8332.24, -98.07, 10073.14, -8332.12, -98.07, 10072.4, -8338.98, -100.83, 10071.78],
        [-8337.89, -100.83, 10065.34, -8338.98, -100.83, 10071.78, -8336.8, -100.38, 10065.63],
        [-8338.98, -100.83, 10071.78, -8332.12, -98.07, 10072.4, -8336.8, -100.38, 10065.63],
        [-8336.25, -100.38, 10062.36, -8336.8, -100.38, 10065.63, -8334.5, -99.66, 10062.73],
        [-8336.8, -100.38, 10065.63, -8332.12, -98.07, 10072.4, -8334.5, -99.66, 10062.73],
        [-8332.12, -98.07, 10072.4, -8330.3, -98.07, 10061.59, -8334.5, -99.66, 10062.73],
        [-8334.5, -99.66, 10062.73, -8330.3, -98.07, 10061.59, -8334.1, -99.66, 10060.38],
        [-8334.1, -99.66, 10060.38, -8330.3, -98.07, 10061.59, -8330.17, -98.07, 10060.85],
        [-8330.17, -98.07, 10060.85, -8330.3, -98.07, 10061.59, -8325.24, -99.94, 10061.44],
        [-8330.3, -98.07, 10061.59, -8332.12, -98.07, 10072.4, -8325.24, -99.94, 10061.44],
        [-8325.24, -99.94, 10061.44, -8332.12, -98.07, 10072.4, -8326.78, -100.17, 10074.23],
        [-8332.12, -98.07, 10072.4, -8332.24, -98.07, 10073.14, -8326.78, -100.17, 10074.23],
        [-8326.78, -100.17, 10074.23, -8332.24, -98.07, 10073.14, -8326.78, -100.17, 10074.25]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8341.57, -105.32, 10076.29, -8333.13, -105.51, 10069.34, -8339.83, -105.41, 10067.09],
        [-8339.83, -105.41, 10067.09, -8333.13, -105.51, 10069.34, -8332.53, -105.53, 10068.84],
        [-8332.53, -105.53, 10068.84, -8333.13, -105.51, 10069.34, -8334.38, -105.3, 10078.41],
        [-8333.13, -105.51, 10069.34, -8341.57, -105.32, 10076.29, -8334.38, -105.3, 10078.41],
        [-8334.38, -105.3, 10078.41, -8341.57, -105.32, 10076.29, -8342.22, -105.3, 10076.82],
        [-8341.57, -105.32, 10076.29, -8339.83, -105.41, 10067.09, -8342.22, -105.3, 10076.82]
      ]
    }],
    outline: [[-8326.08, 10062.09], [-8333.48, 10061.21], [-8333.89, 10063.63], [-8335.64, 10063.26], [-8336.19, 10066.56], [-8337.29, 10066.27], [-8337.52, 10067.64], [-8339.83, 10067.09], [-8342.22, 10076.82], [-8334.38, 10078.41], [-8333.18, 10072.19], [-8327.43, 10073.35]],
    balconies: [
      { on: [[-8338.12, 10071.19], [-8327.43, 10073.35]], s0: 5.25, s1: 10.25, floors: [-107.15], depth: 1.1, rail: 'carved' },
      { on: [[-8338.12, 10071.19], [-8327.43, 10073.35]], s0: 0.5, s1: 10.25, floors: [-104.02], depth: 1.1, rail: 'carved' },
      { on: [[-8327.43, 10073.35], [-8326.08, 10062.09]], s0: 0.5, s1: 10.75, floors: [-107.15, -104.02], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8327.43, 10073.35], [-8326.08, 10062.09]], s: 5.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8330.63, 10068.99, -97.17]]
  },
  {
    // A farmhouse at Obergasse 41 (two storeys) under a saddle roof (ridge −58.8; batch 26 of 11/1697/920, 90 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, small windows with brown shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371802', name: 'the farmhouse at Obergasse 41',
    exclude: [{ x: -8330.8, z: 9853.1, r: 3 }],
    floor: -72.13, storey: 2.67, base: -73.18, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -69.46, colour: C.logs },
    parts: [
      { ring: [[-8324.48, 9851.02], [-8333.61, 9846.88], [-8337.22, 9854.84], [-8328.26, 9859.38]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8327.78, -61.15, 9860.74, -8332.31, -58.83, 9857.32, -8332.72, -58.83, 9858.24],
        [-8332.72, -58.83, 9858.24, -8332.31, -58.83, 9857.32, -8338.52, -61.48, 9855.3],
        [-8332.31, -58.83, 9857.32, -8328.61, -58.83, 9849.15, -8338.52, -61.48, 9855.3],
        [-8338.52, -61.48, 9855.3, -8328.61, -58.83, 9849.15, -8334.11, -61.48, 9845.56],
        [-8334.11, -61.48, 9845.56, -8328.61, -58.83, 9849.15, -8328.19, -58.83, 9848.24],
        [-8328.19, -58.83, 9848.24, -8328.61, -58.83, 9849.15, -8323.16, -61.15, 9850.52],
        [-8328.61, -58.83, 9849.15, -8332.31, -58.83, 9857.32, -8323.16, -61.15, 9850.52],
        [-8332.31, -58.83, 9857.32, -8327.78, -61.15, 9860.74, -8323.16, -61.15, 9850.52]
      ]
    }],
    outline: [[-8324.48, 9851.02], [-8333.61, 9846.88], [-8337.22, 9854.84], [-8328.26, 9859.38]],
    balconies: [
      { on: [[-8328.26, 9859.38], [-8324.48, 9851.02]], s0: 0.5, s1: 8.5, floors: [-69.46, -66.79, -64.12], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8328.26, 9859.38], [-8324.48, 9851.02]], s: 4.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8330.31, 9855.11, -57.93]]
  },
  {
    // A farmhouse of 1900 at Obergasse 39 (two storeys) under a saddle roof (ridge −60.5; batch 20 of 11/1697/920, 77 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground
    // floor under dark logs, small windows with green shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371803', name: 'the farmhouse at Obergasse 39',
    exclude: [{ x: -8332.1, z: 9863, r: 3 }],
    floor: -72.37, storey: 3.26, base: -73.42, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -69.11, colour: C.logs },
    parts: [
      { ring: [[-8334.11, 9856.64], [-8336.85, 9866.74], [-8329.36, 9868.77], [-8327.39, 9861.5], [-8329.01, 9861.04], [-8327.81, 9858.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8333.17, -60.53, 9868.77, -8332.91, -60.53, 9867.81, -8338.08, -62.63, 9867.44],
        [-8334.96, -62.63, 9855.98, -8338.08, -62.63, 9867.44, -8333.13, -61.79, 9856.91],
        [-8338.08, -62.63, 9867.44, -8332.91, -60.53, 9867.81, -8333.13, -61.79, 9856.91],
        [-8333.13, -61.79, 9856.91, -8332.91, -60.53, 9867.81, -8330.33, -60.53, 9858.33],
        [-8327.38, -61.7, 9857.43, -8327.8, -61.62, 9858.36, -8326.41, -62.15, 9857.7],
        [-8326.41, -62.15, 9857.7, -8327.8, -61.62, 9858.36, -8327.63, -61.94, 9860.4],
        [-8327.8, -61.62, 9858.36, -8328.26, -61.54, 9859.37, -8327.63, -61.94, 9860.4],
        [-8328.26, -61.54, 9859.37, -8330.33, -60.53, 9858.33, -8327.63, -61.94, 9860.4],
        [-8330.33, -60.53, 9858.33, -8332.91, -60.53, 9867.81, -8327.63, -61.94, 9860.4],
        [-8326.16, -62.63, 9860.81, -8327.63, -61.94, 9860.4, -8328.66, -62.63, 9870],
        [-8327.63, -61.94, 9860.4, -8332.91, -60.53, 9867.81, -8328.66, -62.63, 9870],
        [-8332.91, -60.53, 9867.81, -8333.17, -60.53, 9868.77, -8328.66, -62.63, 9870]
      ]
    }],
    outline: [[-8334.11, 9856.64], [-8336.85, 9866.74], [-8329.36, 9868.77], [-8327.39, 9861.5], [-8329.01, 9861.04], [-8327.81, 9858.36]],
    balconies: [
      { on: [[-8329.36, 9868.77], [-8327.39, 9861.5]], s0: 0.5, s1: 7, floors: [-69.11, -65.85], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8329.36, 9868.77], [-8327.39, 9861.5]], s: 3.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8331.31, 9865.35, -59.63]]
  },
  {
    // A house at Obergasse 14 (three storeys) under a saddle roof (ridge −114.0; batch 1 of 11/1697/917, 110 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of dark logs, green shutters and timber balconies are guessed after the Walser houses, farmhouses, barns and
    // chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831981', name: 'the house at Obergasse 14',
    exclude: [{ x: -8331.1, z: 10201, r: 3 }],
    floor: -127.35, storey: 2.71, base: -128.4, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -119.22, colour: C.logs },
    parts: [
      { ring: [[-8326.64, 10206.83], [-8324.67, 10197.15], [-8335.73, 10195.13], [-8337.65, 10204.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8329.96, -114.02, 10195.17, -8330.16, -114.02, 10196.15, -8323.49, -116.53, 10196.35],
        [-8323.49, -116.53, 10196.35, -8330.16, -114.02, 10196.15, -8325.86, -116.53, 10208.01],
        [-8330.16, -114.02, 10196.15, -8332.1, -114.02, 10205.72, -8325.86, -116.53, 10208.01],
        [-8325.86, -116.53, 10208.01, -8332.1, -114.02, 10205.72, -8332.3, -114.02, 10206.7],
        [-8332.3, -114.02, 10206.7, -8332.1, -114.02, 10205.72, -8338.83, -116.53, 10205.37],
        [-8338.83, -116.53, 10205.37, -8332.1, -114.02, 10205.72, -8336.51, -116.53, 10193.97],
        [-8332.1, -114.02, 10205.72, -8330.16, -114.02, 10196.15, -8336.51, -116.53, 10193.97],
        [-8330.16, -114.02, 10196.15, -8329.96, -114.02, 10195.17, -8336.51, -116.53, 10193.97]
      ]
    }],
    outline: [[-8326.64, 10206.83], [-8324.67, 10197.15], [-8335.73, 10195.13], [-8337.65, 10204.59]],
    balconies: [
      { on: [[-8337.65, 10204.59], [-8326.64, 10206.83]], s0: 0.5, s1: 10.5, floors: [-124.64, -121.93, -119.22], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8335.73, 10195.13], [-8337.65, 10204.59]], s: 4.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8331.66, 10199.03, -113.12]]
  },
  {
    // A small stable of 1900 at Obergasse 12.2 under a saddle roof (ridge −123.4; batch 22 of 11/1697/916, 40 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen
    // (about 1430–1510 m).
    id: 'w317334440', name: 'the stable at Obergasse 12.2',
    exclude: [{ x: -8331, z: 10238.6, r: 3 }],
    floor: -132.43, storey: 3.07, base: -133.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -129.36, colour: C.barn },
    winUpTo: -129.36,
    parts: [
      { ring: [[-8328.78, 10243.35], [-8326, 10240.12], [-8333.21, 10233.93], [-8335.98, 10237.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8333.82, -123.42, 10239.02, -8331.04, -123.42, 10235.79, -8333.29, -124.82, 10232.87],
        [-8333.29, -124.82, 10232.87, -8331.04, -123.42, 10235.79, -8330.55, -123.42, 10235.22],
        [-8330.55, -123.42, 10235.22, -8331.04, -123.42, 10235.79, -8324.95, -126.22, 10240.04],
        [-8324.95, -126.22, 10240.04, -8331.04, -123.42, 10235.79, -8328.7, -126.22, 10244.41],
        [-8331.04, -123.42, 10235.79, -8333.82, -123.42, 10239.02, -8328.7, -126.22, 10244.41],
        [-8328.7, -126.22, 10244.41, -8333.82, -123.42, 10239.02, -8334.3, -123.42, 10239.59],
        [-8334.3, -123.42, 10239.59, -8333.82, -123.42, 10239.02, -8337.04, -124.82, 10237.23],
        [-8333.82, -123.42, 10239.02, -8333.29, -124.82, 10232.87, -8337.04, -124.82, 10237.23]
      ]
    }],
    outline: [[-8328.78, 10243.35], [-8326, 10240.12], [-8333.21, 10233.93], [-8335.98, 10237.15]],
    doors: [
      { on: [[-8333.21, 10233.93], [-8335.98, 10237.15]], s: 2.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8326, 10240.12], [-8333.21, 10233.93]], s: 4.75, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house built in 2006 at Obergasse 19b (EFH (Gartenhaus) in the register, two storeys) under a saddle roof
    // (ridge −93.1; batch 17 of 11/1697/919, 53 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): white render under a top storey of larch boards, dark frames and glass balconies are
    // guessed after the chalets of today in the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen
    // (about 1430–1510 m).
    id: 'w1071406204', name: 'the house at Obergasse 19b',
    exclude: [{ x: -8328.9, z: 9992.8, r: 3 }],
    floor: -101.39, storey: 2.65, base: -102.44, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -98.74, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8326.1, 9997.31], [-8323.86, 9991.5], [-8331.79, 9988.45], [-8334.03, 9994.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8329.74, -93.07, 9989.24, -8331.98, -93.07, 9995.05, -8322.89, -96.52, 9991.07],
        [-8322.89, -96.52, 9991.07, -8331.98, -93.07, 9995.05, -8325.67, -96.52, 9998.28],
        [-8325.67, -96.52, 9998.28, -8331.98, -93.07, 9995.05, -8332.25, -93.07, 9995.75],
        [-8332.25, -93.07, 9995.75, -8331.98, -93.07, 9995.05, -8335, -94.23, 9994.69],
        [-8335, -94.23, 9994.69, -8331.98, -93.07, 9995.05, -8332.22, -94.23, 9987.48],
        [-8331.98, -93.07, 9995.05, -8329.74, -93.07, 9989.24, -8332.22, -94.23, 9987.48],
        [-8332.22, -94.23, 9987.48, -8329.74, -93.07, 9989.24, -8329.47, -93.07, 9988.54],
        [-8329.74, -93.07, 9989.24, -8322.89, -96.52, 9991.07, -8329.47, -93.07, 9988.54]
      ]
    }],
    outline: [[-8326.1, 9997.31], [-8323.86, 9991.5], [-8331.79, 9988.45], [-8334.03, 9994.26]],
    balconies: [
      { on: [[-8326.1, 9997.31], [-8323.86, 9991.5]], s0: 0.5, s1: 5.5, floors: [-98.74], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8326.1, 9997.31], [-8323.86, 9991.5]], s: 3.11, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A big stable of 1979 at Obergasse 45.2 under two saddle roofs (ridges −51.7 and −52.7; batches 1 and 2 of
    // 11/1697/921, 314 m²) at the top of the Obergasse. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a concrete foot under larch boards and wide doors are guessed after the stables of the
    // 1970s round Davos.
    id: 'w317370088', name: 'the stable at Obergasse 45.2',
    exclude: [{ x: -8328.2, z: 9774.9, r: 3 }, { x: -8321.8, z: 9779.5, r: 3 }],
    floor: -65.77, storey: 2.89, base: -66.82, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -62.88, colour: C.larch },
    winUpTo: -62.88,
    parts: [
      { ring: [[-8321.52, 9769.14], [-8326.86, 9765.37], [-8336.83, 9779.46], [-8331.52, 9783.24]], roof: 0 },
      { ring: [[-8322, 9789.94], [-8331.53, 9783.25], [-8321.52, 9769.14], [-8312.02, 9775.87]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8319.03, -52.72, 9770.9, -8318.6, -52.72, 9770.29, -8321.52, -53.64, 9769.14],
        [-8329.01, -52.72, 9785.01, -8331.53, -53.65, 9783.25, -8329.44, -52.72, 9785.61],
        [-8329.44, -52.72, 9785.61, -8331.53, -53.65, 9783.25, -8332.57, -53.88, 9783.42],
        [-8332.57, -53.88, 9783.42, -8331.52, -53.65, 9783.24, -8337.87, -55.86, 9779.64],
        [-8331.52, -53.65, 9783.24, -8321.52, -53.64, 9769.14, -8337.87, -55.86, 9779.64],
        [-8337.87, -55.86, 9779.64, -8321.52, -53.64, 9769.14, -8327.04, -55.86, 9764.32],
        [-8321.52, -53.64, 9769.14, -8318.6, -52.72, 9770.29, -8327.04, -55.86, 9764.32]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8316.13, -51.67, 9772.04, -8316.56, -51.67, 9772.65, -8310.98, -54.11, 9775.7],
        [-8310.98, -54.11, 9775.7, -8316.56, -51.67, 9772.65, -8321.82, -54.11, 9790.98],
        [-8316.56, -51.67, 9772.65, -8326.55, -51.67, 9786.74, -8321.82, -54.11, 9790.98],
        [-8321.82, -54.11, 9790.98, -8326.55, -51.67, 9786.74, -8326.99, -51.67, 9787.35],
        [-8326.99, -51.67, 9787.35, -8326.55, -51.67, 9786.74, -8331.34, -53.57, 9784.3],
        [-8326.55, -51.67, 9786.74, -8316.56, -51.67, 9772.65, -8331.34, -53.57, 9784.3],
        [-8332.57, -54.11, 9783.43, -8331.34, -53.57, 9784.3, -8321.7, -54.11, 9768.09],
        [-8331.34, -53.57, 9784.3, -8316.56, -51.67, 9772.65, -8321.7, -54.11, 9768.09],
        [-8316.56, -51.67, 9772.65, -8316.13, -51.67, 9772.04, -8321.7, -54.11, 9768.09]
      ]
    }],
    outline: [[-8312.02, 9775.87], [-8326.86, 9765.37], [-8336.83, 9779.46], [-8331.53, 9783.25], [-8322, 9789.94]],
    doors: [
      { on: [[-8312.02, 9775.87], [-8321.52, 9769.14]], s: 5.82, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8326.86, 9765.37], [-8336.83, 9779.46]], s: 8.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A one-family house built in 2012 at Obergasse 21 (two storeys) under a saddle roof (ridge −82.0; batch 1 of
    // 11/1697/919, 73 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, dark frames and glass balconies are guessed after the chalets of
    // today in the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1071406201', name: 'the house at Obergasse 21',
    exclude: [{ x: -8325.8, z: 9954.7, r: 3 }],
    floor: -92.92, storey: 2.89, base: -93.97, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -87.14, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8323.33, 9958.34], [-8319.41, 9954.49], [-8324.89, 9948.91], [-8332.25, 9956.15], [-8327.86, 9960.61], [-8324.42, 9957.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8331.19, -82.03, 9958.65, -8330.48, -82.03, 9957.95, -8333.66, -83.33, 9956.13],
        [-8333.66, -83.33, 9956.13, -8330.48, -82.03, 9957.95, -8324.88, -83.33, 9947.5],
        [-8330.48, -82.03, 9957.95, -8323.12, -82.03, 9950.71, -8324.88, -83.33, 9947.5],
        [-8324.88, -83.33, 9947.5, -8323.12, -82.03, 9950.71, -8322.41, -82.03, 9950.01],
        [-8322.41, -82.03, 9950.01, -8323.12, -82.03, 9950.71, -8318, -84.24, 9954.5],
        [-8323.34, -84.24, 9959.75, -8318, -84.24, 9954.5, -8324.44, -83.69, 9958.64],
        [-8318, -84.24, 9954.5, -8323.12, -82.03, 9950.71, -8324.44, -83.69, 9958.64],
        [-8323.12, -82.03, 9950.71, -8330.48, -82.03, 9957.95, -8324.44, -83.69, 9958.64],
        [-8324.44, -83.69, 9958.64, -8330.48, -82.03, 9957.95, -8327.88, -83.69, 9962.02],
        [-8330.48, -82.03, 9957.95, -8331.19, -82.03, 9958.65, -8327.88, -83.69, 9962.02]
      ]
    }],
    outline: [[-8323.33, 9958.34], [-8319.41, 9954.49], [-8324.89, 9948.91], [-8332.25, 9956.15], [-8327.86, 9960.61], [-8324.42, 9957.23]],
    balconies: [
      { on: [[-8323.33, 9958.34], [-8319.41, 9954.49]], s0: 0.5, s1: 4.75, floors: [-90.03, -87.14], depth: 1.7, rail: 'glass' },
      { on: [[-8327.86, 9960.61], [-8324.42, 9957.23]], s0: 0.5, s1: 4.25, floors: [-90.03, -87.14], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8327.86, 9960.61], [-8324.42, 9957.23]], s: 2.41, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The carport built in 2016 at Obergasse 19a.2 (Carport in the register) under a roof of low pitch (−96.8; batch 7 of
    // 11/1697/918, 109 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render and three grey doors are guessed.
    id: 'w1071406206', name: 'the carport at Obergasse 19a.2',
    exclude: [{ x: -8324.7, z: 10012.5, r: 3 }],
    floor: -104.16, storey: 2.95, base: -105.21, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -101.21,
    parts: [
      { ring: [[-8321.63, 10003.62], [-8325.65, 10005.6], [-8331, 10018.93], [-8325.04, 10021.32], [-8318.44, 10004.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8321.63, -96.8, 10003.62, -8321.86, -96.75, 10003.74, -8318.44, -97.89, 10004.9],
        [-8318.44, -97.89, 10004.9, -8321.86, -96.75, 10003.74, -8325.04, -97.89, 10021.32],
        [-8325.04, -97.89, 10021.32, -8321.86, -96.75, 10003.74, -8328.38, -96.75, 10019.98],
        [-8321.86, -96.75, 10003.74, -8325.65, -97.89, 10005.6, -8328.38, -96.75, 10019.98],
        [-8328.38, -96.75, 10019.98, -8325.65, -97.89, 10005.6, -8331, -97.89, 10018.93]
      ]
    }],
    outline: [[-8321.63, 10003.62], [-8325.65, 10005.6], [-8331, 10018.93], [-8325.04, 10021.32], [-8318.44, 10004.9]],
    doors: [
      { on: [[-8325.04, 10021.32], [-8318.44, 10004.9]], s: 2.95, w: 2.8, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8325.04, 10021.32], [-8318.44, 10004.9]], s: 8.85, w: 2.8, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8325.04, 10021.32], [-8318.44, 10004.9]], s: 14.75, w: 2.8, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A farmhouse at Obergasse 18 (two storeys) under a saddle roof (ridge −110.3; batch 6 of 11/1697/917, 99 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, small windows with green shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831979', name: 'the farmhouse at Obergasse 18',
    exclude: [{ x: -8324.6, z: 10150.4, r: 3 }],
    floor: -121.44, storey: 2.86, base: -122.49, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -118.58, colour: C.logs },
    parts: [
      { ring: [[-8320.03, 10155.76], [-8319.35, 10145.72], [-8329.13, 10145.06], [-8329.81, 10155.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8324.41, -110.35, 10155.47, -8323.73, -110.35, 10145.42, -8330.88, -112.9, 10156.03],
        [-8330.88, -112.9, 10156.03, -8323.73, -110.35, 10145.42, -8330.06, -112.9, 10143.99],
        [-8330.06, -112.9, 10143.99, -8323.73, -110.35, 10145.42, -8323.66, -110.35, 10144.43],
        [-8323.66, -110.35, 10144.43, -8323.73, -110.35, 10145.42, -8318.29, -112.23, 10144.79],
        [-8323.73, -110.35, 10145.42, -8324.41, -110.35, 10155.47, -8318.29, -112.23, 10144.79],
        [-8318.29, -112.23, 10144.79, -8324.41, -110.35, 10155.47, -8319.1, -112.23, 10156.83],
        [-8319.1, -112.23, 10156.83, -8324.41, -110.35, 10155.47, -8324.47, -110.35, 10156.46],
        [-8324.41, -110.35, 10155.47, -8330.88, -112.9, 10156.03, -8324.47, -110.35, 10156.46]
      ]
    }],
    outline: [[-8320.03, 10155.76], [-8319.35, 10145.72], [-8329.13, 10145.06], [-8329.81, 10155.1]],
    balconies: [
      { on: [[-8320.03, 10155.76], [-8319.35, 10145.72]], s0: 0.5, s1: 9.5, floors: [-118.58, -115.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8329.13, 10145.06], [-8329.81, 10155.1]], s: 5.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8324.84, 10148.58, -109.45]]
  },
  {
    // A house at Obergasse 22 (three storeys) under a saddle roof (ridge −100.4; batch 15 of 11/1697/918, 119 m²) with two
    // flat-roofed annexes on its west: a garage (batch 11 of 11/1697/917, 44 m², OpenStreetMap's w1071406212, in no list)
    // and a narrow one (batch 24 of 11/1697/918). No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): white render under a storey of dark logs, brown shutters, timber balconies and a garage door
    // are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510
    // m).
    id: 'w314831976', name: 'the house at Obergasse 22',
    exclude: [{ x: -8321.1, z: 10114.5, r: 3 }, { x: -8317.4, z: 10107.2, r: 3 }, { x: -8322.9, z: 10104.1, r: 3 }],
    floor: -115.95, storey: 3.18, base: -117, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1071406212'],
    timber: { from: -106.41, colour: C.logs },
    parts: [
      { ring: [[-8318.42, 10110.84], [-8318.4, 10111.26], [-8324.72, 10111.68], [-8324.2, 10118.16], [-8317.46, 10117.62], [-8317.99, 10110.81]], top: -109.86 },
      { ring: [[-8315.88, 10110.92], [-8318.41, 10111.09], [-8318.91, 10103.54], [-8316.38, 10103.38]], top: -105.94 },
      { ring: [[-8326.58, 10111.8], [-8327.52, 10097.59], [-8319.37, 10096.56], [-8318.4, 10111.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8322.42, -100.39, 10111.53, -8323.38, -100.39, 10097.07, -8328.58, -103.48, 10096.72],
        [-8328.58, -103.48, 10096.72, -8323.38, -100.39, 10097.07, -8323.44, -100.39, 10096.07],
        [-8323.44, -100.39, 10096.07, -8323.38, -100.39, 10097.07, -8318.44, -103.48, 10095.43],
        [-8318.44, -103.48, 10095.43, -8323.38, -100.39, 10097.07, -8317.33, -103.48, 10112.19],
        [-8323.38, -100.39, 10097.07, -8322.42, -100.39, 10111.53, -8317.33, -103.48, 10112.19],
        [-8317.33, -103.48, 10112.19, -8322.42, -100.39, 10111.53, -8322.35, -100.39, 10112.52],
        [-8322.35, -100.39, 10112.52, -8322.42, -100.39, 10111.53, -8327.51, -103.48, 10112.86],
        [-8322.42, -100.39, 10111.53, -8328.58, -103.48, 10096.72, -8327.51, -103.48, 10112.86]
      ]
    }],
    outline: [[-8318.91, 10103.54], [-8319.37, 10096.56], [-8327.52, 10097.59], [-8326.58, 10111.8], [-8324.72, 10111.68], [-8324.2, 10118.16], [-8317.46, 10117.62], [-8317.97, 10111.06], [-8315.88, 10110.92], [-8316.38, 10103.38]],
    balconies: [
      { on: [[-8324.2, 10118.16], [-8317.46, 10117.62]], s0: 0.5, s1: 6.25, floors: [-112.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8327.52, 10097.59], [-8326.58, 10111.8]], s: 7.12, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-8324.72, 10111.68], [-8324.2, 10118.16]], s: 1.63, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-8323.96, 10101.89, -99.49]]
  },
  {
    // The west house at Obergasse 45 (three storeys in the register) under a roof of low pitch (−59.5; batch 15 of
    // 11/1697/920, 68 m²) with a narrow stair block on its north (batch 24). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): pale grey render under larch boards and glass balconies are
    // guessed after the houses of today in the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen
    // (about 1430–1510 m).
    id: 'w1531557420', name: 'the house at Obergasse 45 (west)',
    exclude: [{ x: -8317.5, z: 9808.2, r: 3 }, { x: -8320.5, z: 9816.4, r: 3 }],
    floor: -69.78, storey: 3.13, base: -70.83, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -63.52, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8315.09, 9807.76], [-8318.27, 9806.36], [-8318.58, 9807.02], [-8318.84, 9806.91], [-8319.91, 9809.4], [-8319.46, 9809.6], [-8319.14, 9808.86], [-8316.1, 9810.12]], top: -59.17, closed: true },
      { ring: [[-8316.1, 9810.12], [-8319.15, 9808.85], [-8324.53, 9821.78], [-8319.48, 9823.88], [-8317.25, 9818.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8315.91, -59.6, 9809.66, -8316.25, -59.52, 9809.52, -8316.1, -59.6, 9810.12],
        [-8316.25, -59.52, 9809.52, -8316.44, -59.52, 9809.98, -8316.1, -59.6, 9810.12],
        [-8316.1, -59.6, 9810.12, -8316.44, -59.52, 9809.98, -8319.32, -59.58, 9817.64],
        [-8316.44, -59.52, 9809.98, -8321.81, -59.52, 9822.91, -8319.32, -59.58, 9817.64],
        [-8322, -59.52, 9823.38, -8321.81, -59.52, 9822.91, -8325.18, -60.11, 9822.05],
        [-8321.81, -59.52, 9822.91, -8316.44, -59.52, 9809.98, -8325.18, -60.11, 9822.05],
        [-8325.18, -60.11, 9822.05, -8316.44, -59.52, 9809.98, -8319.42, -60.11, 9808.2],
        [-8319.42, -60.11, 9808.2, -8316.44, -59.52, 9809.98, -8316.25, -59.52, 9809.52],
        [-8319.32, -59.58, 9817.64, -8321.81, -59.52, 9822.91, -8317.25, -60.02, 9818.52],
        [-8316.79, -60.11, 9818.71, -8317.25, -60.02, 9818.52, -8319.21, -60.11, 9824.54],
        [-8317.25, -60.02, 9818.52, -8321.81, -59.52, 9822.91, -8319.21, -60.11, 9824.54],
        [-8321.81, -59.52, 9822.91, -8322, -59.52, 9823.38, -8319.21, -60.11, 9824.54]
      ]
    }],
    outline: [[-8319.46, 9809.6], [-8324.53, 9821.78], [-8319.48, 9823.88], [-8317.25, 9818.52], [-8316.1, 9810.12], [-8315.09, 9807.76], [-8318.27, 9806.36], [-8318.58, 9807.02], [-8318.84, 9806.91], [-8319.91, 9809.4]],
    balconies: [
      { on: [[-8319.48, 9823.88], [-8317.25, 9818.52]], s0: 0.5, s1: 5.25, floors: [-66.65, -63.52], depth: 1.7, rail: 'glass' },
      { on: [[-8317.25, 9818.52], [-8316.1, 9810.12]], s0: 4.75, s1: 7.75, floors: [-66.65], depth: 1.7, rail: 'glass' },
      { on: [[-8317.25, 9818.52], [-8316.1, 9810.12]], s0: 0.5, s1: 7.75, floors: [-63.52], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8319.48, 9823.88], [-8317.25, 9818.52]], s: 2.9, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A farmhouse of 1900 at Obergasse 24 (two storeys) under a saddle roof (ridge −96.4; batch 11 of 11/1697/918, 81 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground
    // floor under dark logs, small windows with green shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371816', name: 'the farmhouse at Obergasse 24',
    exclude: [{ x: -8318, z: 10057.6, r: 3 }],
    floor: -108.49, storey: 2.65, base: -109.54, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -105.84, colour: C.logs },
    parts: [
      { ring: [[-8313.21, 10054.57], [-8313.75, 10063.83], [-8322.68, 10063.31], [-8322.17, 10054.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8313.04, -98.07, 10064.62, -8318.19, -96.41, 10063.57, -8318.23, -96.41, 10064.32],
        [-8318.23, -96.41, 10064.32, -8318.19, -96.41, 10063.57, -8323.47, -98.07, 10064.02],
        [-8322.67, -98.06, 10050.68, -8322.7, -98.07, 10050.67, -8322.69, -97.99, 10054.59],
        [-8322.7, -98.07, 10050.67, -8323.47, -98.07, 10064.02, -8322.69, -97.99, 10054.59],
        [-8322.69, -97.99, 10054.59, -8323.47, -98.07, 10064.02, -8322.17, -97.83, 10054.59],
        [-8323.47, -98.07, 10064.02, -8318.19, -96.41, 10063.57, -8322.17, -97.83, 10054.59],
        [-8322.17, -97.83, 10054.59, -8318.19, -96.41, 10063.57, -8317.69, -96.42, 10054.58],
        [-8317.69, -96.42, 10054.58, -8318.19, -96.41, 10063.57, -8317.67, -96.41, 10054.56],
        [-8317.67, -96.41, 10054.56, -8318.19, -96.41, 10063.57, -8317.64, -96.42, 10054.58],
        [-8317.64, -96.42, 10054.58, -8318.19, -96.41, 10063.57, -8313.21, -97.83, 10054.58],
        [-8318.19, -96.41, 10063.57, -8313.04, -98.07, 10064.62, -8313.21, -97.83, 10054.58],
        [-8313.21, -97.83, 10054.58, -8313.04, -98.07, 10064.62, -8312.46, -98.07, 10054.57]
      ]
    }],
    outline: [[-8313.21, 10054.57], [-8313.75, 10063.83], [-8322.68, 10063.31], [-8322.17, 10054.59]],
    balconies: [
      { on: [[-8322.68, 10063.31], [-8313.75, 10063.83]], s0: 0.5, s1: 8.25, floors: [-105.84, -103.19, -100.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8322.17, 10054.59], [-8322.68, 10063.31]], s: 4.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8317.14, 10060.96, -95.51]]
  },
  {
    // A stable with a cart shed of 1900 at Obergasse 24.1 (Stall-Remise in the register) under a saddle roof (ridge −94.1;
    // batch 5 of 11/1697/918, 124 m²) with a narrow lean-to on its east (batch 23). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay door are guessed
    // after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371815', name: 'the stable at Obergasse 24.1',
    exclude: [{ x: -8311.2, z: 10051.4, r: 3 }, { x: -8317.2, z: 10048.8, r: 3 }],
    floor: -107.58, storey: 3.3, base: -108.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -104.28, colour: C.barn },
    winUpTo: -104.28,
    parts: [
      { ring: [[-8311.67, 10048.28], [-8311.6, 10054.57], [-8313.21, 10054.58], [-8313.22, 10054.84], [-8309.04, 10054.56], [-8309.47, 10048.13]], roof: 0 },
      { ring: [[-8322.64, 10044.8], [-8322.69, 10054.59], [-8311.6, 10054.57], [-8311.74, 10043.12], [-8321.81, 10043.14], [-8321.8, 10044.8]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8311.67, -97.96, 10048.28, -8311.67, -97.96, 10048.53, -8309.47, -98.08, 10048.13],
        [-8309.47, -98.08, 10048.13, -8311.67, -97.96, 10048.53, -8309.04, -98.08, 10054.56],
        [-8311.67, -97.96, 10048.53, -8311.6, -97.95, 10054.48, -8309.04, -98.08, 10054.56],
        [-8311.6, -97.95, 10054.48, -8311.6, -97.95, 10054.57, -8309.04, -98.08, 10054.56],
        [-8309.04, -98.08, 10054.56, -8311.6, -97.95, 10054.57, -8313.22, -97.86, 10054.84],
        [-8311.6, -97.95, 10054.57, -8313.07, -97.87, 10054.57, -8313.22, -97.86, 10054.84],
        [-8313.22, -97.86, 10054.84, -8313.07, -97.87, 10054.57, -8313.21, -97.86, 10054.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8323.17, -94.13, 10051.46, -8322.67, -94.13, 10051.46, -8323.14, -96.88, 10044.3],
        [-8323.14, -96.88, 10044.3, -8322.67, -94.13, 10051.46, -8322.31, -96.88, 10044.3],
        [-8322.67, -94.13, 10051.46, -8311.64, -94.13, 10051.44, -8322.31, -96.88, 10044.3],
        [-8322.31, -97.52, 10042.64, -8322.31, -96.88, 10044.3, -8311.24, -97.52, 10042.62],
        [-8322.31, -96.88, 10044.3, -8311.64, -94.13, 10051.44, -8311.24, -97.52, 10042.62],
        [-8311.24, -97.52, 10042.62, -8311.64, -94.13, 10051.44, -8311.14, -94.13, 10051.44],
        [-8311.14, -94.13, 10051.44, -8311.64, -94.13, 10051.44, -8311.09, -95.68, 10055.07],
        [-8311.09, -95.68, 10055.07, -8311.64, -94.13, 10051.44, -8317, -95.68, 10055.08],
        [-8317, -95.68, 10055.08, -8311.64, -94.13, 10051.44, -8317.64, -95.47, 10054.58],
        [-8317.64, -95.47, 10054.58, -8311.64, -94.13, 10051.44, -8317.67, -95.46, 10054.56],
        [-8311.64, -94.13, 10051.44, -8322.67, -94.13, 10051.46, -8317.67, -95.46, 10054.56],
        [-8317.67, -95.46, 10054.56, -8322.67, -94.13, 10051.46, -8317.69, -95.47, 10054.58],
        [-8317.69, -95.47, 10054.58, -8322.67, -94.13, 10051.46, -8318.4, -95.68, 10055.08],
        [-8318.4, -95.68, 10055.08, -8322.67, -94.13, 10051.46, -8323.19, -95.68, 10055.09],
        [-8322.67, -94.13, 10051.46, -8323.17, -94.13, 10051.46, -8323.19, -95.68, 10055.09]
      ]
    }],
    outline: [[-8322.64, 10044.8], [-8322.69, 10054.59], [-8313.21, 10054.57], [-8313.22, 10054.84], [-8309.04, 10054.56], [-8309.47, 10048.13], [-8311.67, 10048.28], [-8311.74, 10043.12], [-8321.81, 10043.14], [-8321.8, 10044.8]],
    doors: [
      { on: [[-8322.64, 10044.8], [-8322.69, 10054.59]], s: 4.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8322.69, 10054.59], [-8311.6, 10054.57]], s: 5.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 1981 at Obergasse 14.1 under a saddle roof (ridge −117.7; batch 13 of 11/1697/917, 31 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render and a grey garage door
    // are guessed.
    id: 'w314831982', name: 'the garage at Obergasse 14.1',
    exclude: [{ x: -8316.6, z: 10211, r: 3 }],
    floor: -127.28, storey: 2.71, base: -128.33, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -124.57,
    parts: [
      { ring: [[-8313.05, 10209.25], [-8314.27, 10214.33], [-8320.11, 10212.87], [-8318.9, 10207.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8315.76, -117.66, 10207.82, -8315.93, -117.66, 10208.54, -8312.15, -118.84, 10208.7],
        [-8315.93, -117.66, 10208.54, -8317.15, -117.66, 10213.61, -8312.15, -118.84, 10208.7],
        [-8312.15, -118.84, 10208.7, -8317.15, -117.66, 10213.61, -8313.72, -118.84, 10215.25],
        [-8313.72, -118.84, 10215.25, -8317.15, -117.66, 10213.61, -8317.32, -117.66, 10214.34],
        [-8317.32, -117.66, 10214.34, -8317.15, -117.66, 10213.61, -8321.01, -119.06, 10213.41],
        [-8317.15, -117.66, 10213.61, -8315.93, -117.66, 10208.55, -8321.01, -119.06, 10213.41],
        [-8321.01, -119.06, 10213.41, -8315.93, -117.66, 10208.55, -8319.45, -119.06, 10206.91],
        [-8315.93, -117.66, 10208.55, -8315.76, -117.66, 10207.82, -8319.45, -119.06, 10206.91]
      ]
    }],
    outline: [[-8313.05, 10209.25], [-8314.27, 10214.33], [-8320.11, 10212.87], [-8318.9, 10207.82]],
    doors: [
      { on: [[-8318.9, 10207.82], [-8320.11, 10212.87]], s: 2.6, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Obergasse 45 (three storeys) under a saddle roof (ridge −58.5; batch 27 of 11/1697/920, 115 m²); the slab
    // the survey has at the ground on its north-west (batches 0 and 13) taken out, nothing drawn. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under a storey of dark logs,
    // brown shutters and timber balconies are guessed after the Walser houses, farmhouses, barns and chalets along the
    // Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317370089', name: 'the house at Obergasse 45',
    exclude: [{ x: -8312.2, z: 9813.2, r: 3 }, { x: -8315.8, z: 9805.8, r: 3 }],
    floor: -70.19, storey: 2.86, base: -71.24, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -64.47, colour: C.logs },
    parts: [
      { ring: [[-8314.4, 9806.15], [-8307.55, 9808.95], [-8308.95, 9812.4], [-8306.89, 9813.35], [-8310.12, 9821.55], [-8319.32, 9817.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8307.04, -60.45, 9813.73, -8317.49, -58.46, 9813.36, -8308.39, -58.46, 9817.16],
        [-8307.91, -58.46, 9817.36, -8308.39, -58.46, 9817.16, -8310.01, -60.56, 9822.4],
        [-8308.39, -58.46, 9817.16, -8317.49, -58.46, 9813.36, -8310.01, -60.56, 9822.4],
        [-8310.01, -60.56, 9822.4, -8317.49, -58.46, 9813.36, -8320.44, -60.56, 9818.05],
        [-8320.44, -60.56, 9818.05, -8317.49, -58.46, 9813.36, -8318.34, -58.46, 9813.01],
        [-8318.34, -58.46, 9813.01, -8317.49, -58.46, 9813.36, -8316.92, -60.45, 9809.61],
        [-8316.92, -60.45, 9809.61, -8317.49, -58.46, 9813.36, -8316.04, -60.45, 9809.98],
        [-8317.49, -58.46, 9813.36, -8307.04, -60.45, 9813.73, -8316.04, -60.45, 9809.98],
        [-8307.04, -60.45, 9813.73, -8308.39, -58.46, 9817.16, -8306.5, -60.45, 9813.96],
        [-8308.39, -58.46, 9817.16, -8307.91, -58.46, 9817.36, -8306.5, -60.45, 9813.96],
        [-8306.5, -60.45, 9813.96, -8307.91, -58.46, 9817.36, -8306.49, -60.45, 9813.96],
        [-8316.94, -60.45, 9809.6, -8316.04, -60.45, 9809.98, -8314.66, -61.57, 9804.13],
        [-8314.66, -61.57, 9804.13, -8316.04, -60.45, 9809.98, -8313.14, -61.55, 9804.83],
        [-8316.04, -60.45, 9809.98, -8307.04, -60.45, 9813.73, -8313.14, -61.55, 9804.83],
        [-8313.14, -61.55, 9804.83, -8307.04, -60.45, 9813.73, -8304.09, -61.63, 9808.17],
        [-8304.09, -61.63, 9808.17, -8307.04, -60.45, 9813.73, -8306.5, -60.45, 9813.96]
      ]
    }],
    outline: [[-8314.4, 9806.15], [-8307.55, 9808.95], [-8308.95, 9812.4], [-8306.89, 9813.35], [-8310.12, 9821.55], [-8319.32, 9817.64]],
    balconies: [
      { on: [[-8310.12, 9821.55], [-8306.89, 9813.35]], s0: 0.5, s1: 8.25, floors: [-67.33, -64.47], depth: 1.3, rail: 'timber' },
      { on: [[-8310.12, 9821.55], [-8306.89, 9813.35]], s0: 3, s1: 5.75, floors: [-61.61], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8310.12, 9821.55], [-8306.89, 9813.35]], s: 4.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8311.21, 9815.01, -57.56]]
  },
  {
    // The Dependance of the Hotel Sonnenhalde at Obergasse 43, built in 1990 (two storeys in the register; four over the
    // lowest ground) under a brown saddle roof (ridge −60.4; the south-west part of batch 10 of 11/1697/920, which the
    // hotel's entry takes out, 81 m²) with a stack of timber balconies under the roof's end on its south-west gable (batch
    // 19). The hotel's photographs show it beside the hotel (fairly sure): white render, a brown roof, dark timber at the
    // gable; its windows and back are guessed.
    id: 'w1531557434', name: 'the Dependance of the Hotel Sonnenhalde (Obergasse 43)',
    exclude: [{ x: -8316.8, z: 9858.3, r: 3 }],
    floor: -73.76, storey: 2.65, base: -74.81, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -65.81, colour: C.logs },
    parts: [
      { ring: [[-8319, 9855.12], [-8312.9, 9859.3], [-8314.5, 9861.5], [-8320.7, 9857.6]], top: -60.6, stack: true, rail: 'timber' },
      { ring: [[-8319, 9855.12], [-8312.85, 9846.26], [-8305.9, 9851.62], [-8311.8, 9860.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-8315.36, -60.37, 9857.64, -8318.53, -62.84, 9854.45, -8315.79, -60.36, 9858.26],
        [-8315.79, -60.36, 9858.26, -8318.53, -62.84, 9854.45, -8320.04, -63.23, 9855.31],
        [-8313.08, -63.23, 9845.28, -8320.04, -63.23, 9855.31, -8313.21, -63.09, 9845.93],
        [-8320.04, -63.23, 9855.31, -8318.53, -62.84, 9854.45, -8313.21, -63.09, 9845.93],
        [-8313.12, -62.84, 9846.66, -8313.21, -63.09, 9845.93, -8313.26, -62.84, 9846.86],
        [-8313.21, -63.09, 9845.93, -8318.53, -62.84, 9854.45, -8313.28, -62.84, 9846.88],
        [-8313.28, -62.84, 9846.88, -8318.53, -62.84, 9854.45, -8310.22, -60.7, 9849.72],
        [-8318.53, -62.84, 9854.45, -8315.36, -60.37, 9857.64, -8310.22, -60.7, 9849.72],
        [-8310.22, -60.7, 9849.72, -8315.36, -60.37, 9857.64, -8310.21, -60.69, 9849.73],
        [-8315.36, -60.37, 9857.64, -8309.45, -60.5, 9849.28, -8310.21, -60.69, 9849.73],
        [-8309.72, -60.65, 9849.18, -8310.17, -60.69, 9849.69, -8309.66, -60.61, 9849.23],
        [-8310.17, -60.69, 9849.69, -8309.45, -60.5, 9849.28, -8309.66, -60.61, 9849.23],
        [-8309.45, -60.5, 9849.28, -8309.58, -60.61, 9849.13, -8309.66, -60.61, 9849.23],
        [-8309.29, -60.59, 9849.34, -8309.45, -60.5, 9849.28, -8309.38, -60.59, 9849.48],
        [-8305.9, -62.7, 9851.62, -8306.34, -62.7, 9852.24, -8305.34, -63.08, 9852.13],
        [-8305.34, -63.08, 9852.13, -8306.34, -62.7, 9852.24, -8311.61, -63.08, 9861.16],
        [-8306.34, -62.7, 9852.24, -8309.38, -60.59, 9849.48, -8311.61, -63.08, 9861.16],
        [-8309.38, -60.59, 9849.48, -8309.45, -60.5, 9849.28, -8311.61, -63.08, 9861.16],
        [-8309.45, -60.5, 9849.28, -8315.36, -60.37, 9857.64, -8311.61, -63.08, 9861.16],
        [-8315.36, -60.37, 9857.64, -8315.79, -60.36, 9858.26, -8311.61, -63.08, 9861.16],
        [-8310.21, -60.61, 9849.73, -8309.72, -60.61, 9849.18, -8313.28, -60.61, 9846.88],
        [-8309.72, -60.61, 9849.18, -8313.17, -60.61, 9846.73, -8313.28, -60.61, 9846.88],
        [-8313.28, -60.61, 9846.88, -8313.17, -60.61, 9846.73, -8314.34, -60.61, 9845.9],
        [-8304.83, -60.29, 9852.59, -8309.29, -60.59, 9849.34, -8306.34, -60.39, 9852.24],
        [-8306.34, -60.39, 9852.24, -8309.29, -60.59, 9849.34, -8309.38, -60.59, 9849.48],
        [-8309.29, -60.59, 9849.34, -8306.43, -60.42, 9840.28, -8309.58, -60.61, 9849.13]
      ]
    }],
    steps: [
      [-8309.38, -60.59, 9849.48, -8306.34, -62.7, 9852.24, -8306.34, -60.39, 9852.24],
      [-8309.72, -60.61, 9849.18, -8310.21, -60.61, 9849.73, -8310.17, -60.69, 9849.69],
      [-8310.21, -60.61, 9849.73, -8313.28, -60.61, 9846.88, -8310.22, -60.7, 9849.72],
      [-8310.22, -60.7, 9849.72, -8313.28, -60.61, 9846.88, -8313.28, -62.84, 9846.88]
    ],
    outline: [[-8311.8, 9860.11], [-8305.9, 9851.62], [-8312.85, 9846.26], [-8319, 9855.12], [-8320.7, 9857.6], [-8314.5, 9861.5], [-8312.92, 9859.33]],
    doors: [
      { on: [[-8312.85, 9846.26], [-8319, 9855.12]], s: 5.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8304.83, 9852.59, -59.39]]
  },
  {
    // A farmhouse at Obergasse 26 (two storeys) under two saddle roofs (ridges −89.3 and −91.4; batches 13 and 4 of
    // 11/1697/918, 132 m²) with its barn under a lower roof on the south (batch 26, 58 m², OpenStreetMap's w1531558926, in
    // no list). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, small windows with red shutters and a carved balcony on the house, dark boards on the
    // barn, are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about
    // 1430–1510 m).
    id: 'w317371814', name: 'the farmhouse at Obergasse 26',
    exclude: [{ x: -8312.8, z: 10031, r: 3 }, { x: -8310.6, z: 10016.5, r: 3 }, { x: -8311.9, z: 10024.3, r: 3 }],
    floor: -105.23, storey: 2.92, base: -106.28, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    also: ['w1531558926'],
    timber: { from: -102.31, colour: C.logs },
    parts: [
      { ring: [[-8316.78, 10027.91], [-8317.98, 10033.23], [-8308.84, 10035.48], [-8307.75, 10028.29]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-8305.99, 10014.33], [-8308.31, 10020.62], [-8315.37, 10019.07], [-8314.13, 10012.5]], roof: 1 },
      { ring: [[-8315.12, 10019.13], [-8316.86, 10028.35], [-8308.04, 10030.23], [-8306.94, 10022.62], [-8308.93, 10021.55], [-8308.56, 10020.56]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8316.46, -96.72, 10026.21, -8316.65, -96.76, 10026.17, -8316.5, -96.72, 10026.4],
        [-8316.78, -96.7, 10027.91, -8316.65, -96.76, 10026.17, -8316.86, -96.7, 10028.35],
        [-8318.28, -96.74, 10033.42, -8313.43, -95.7, 10034.35, -8316.86, -96.7, 10028.35],
        [-8316.86, -96.7, 10028.35, -8313.43, -95.7, 10034.35, -8312.22, -95.7, 10029.34],
        [-8312.22, -95.7, 10029.34, -8313.43, -95.7, 10034.35, -8308.05, -96.66, 10030.23],
        [-8307.76, -96.62, 10028.28, -8307.89, -96.64, 10029.18, -8307.47, -96.67, 10028.09],
        [-8307.47, -96.67, 10028.09, -8308.04, -96.66, 10030.23, -8308.63, -96.83, 10035.79],
        [-8308.05, -96.66, 10030.23, -8313.43, -95.7, 10034.35, -8308.63, -96.83, 10035.79],
        [-8308.63, -96.83, 10035.79, -8313.43, -95.7, 10034.35, -8313.49, -95.7, 10034.6],
        [-8313.43, -95.7, 10034.35, -8318.28, -96.74, 10033.42, -8313.49, -95.7, 10034.6],
        [-8316.5, -96.72, 10026.4, -8316.65, -96.76, 10026.17, -8316.64, -96.71, 10027.18],
        [-8316.64, -96.71, 10027.18, -8316.65, -96.76, 10026.17, -8316.78, -96.7, 10027.91],
        [-8316.65, -96.76, 10026.17, -8318.28, -96.74, 10033.42, -8316.86, -96.7, 10028.35],
        [-8307.72, -96.62, 10028.04, -8307.76, -96.62, 10028.28, -8307.47, -96.67, 10028.09],
        [-8307.89, -96.64, 10029.18, -8308.04, -96.66, 10030.23, -8307.47, -96.67, 10028.09],
        [-8308.04, -96.66, 10030.23, -8308.05, -96.66, 10030.23, -8308.63, -96.83, 10035.79]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8305.34, -91.8, 10013.96, -8310.14, -89.26, 10012.88, -8305.37, -91.8, 10014.09],
        [-8310.14, -89.26, 10012.88, -8310.23, -89.26, 10013.37, -8305.37, -91.8, 10014.09],
        [-8305.37, -91.8, 10014.09, -8310.23, -89.26, 10013.37, -8307.99, -91.14, 10021.2],
        [-8310.23, -89.26, 10013.37, -8311.46, -89.26, 10019.93, -8307.99, -91.14, 10021.2],
        [-8307.99, -91.14, 10021.2, -8311.46, -89.26, 10019.93, -8311.55, -89.26, 10020.42],
        [-8311.55, -89.26, 10020.42, -8311.46, -89.26, 10019.93, -8315.95, -91.14, 10019.46],
        [-8311.46, -89.26, 10019.93, -8310.23, -89.26, 10013.37, -8315.95, -91.14, 10019.46],
        [-8315.95, -91.14, 10019.46, -8310.23, -89.26, 10013.37, -8314.53, -91.14, 10011.9],
        [-8310.23, -89.26, 10013.37, -8310.14, -89.26, 10012.88, -8314.53, -91.14, 10011.9]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8315.12, -92.82, 10019.13, -8312.42, -91.4, 10029.3, -8311.14, -91.4, 10020],
        [-8307.51, -92.74, 10018.45, -8308.31, -92.54, 10020.62, -8306.99, -92.95, 10018.51],
        [-8306.99, -92.95, 10018.51, -8308.31, -92.54, 10020.62, -8307.99, -92.7, 10021.2],
        [-8308.31, -92.54, 10020.62, -8308.56, -92.44, 10020.56, -8307.99, -92.7, 10021.2],
        [-8308.56, -92.44, 10020.56, -8311.14, -91.4, 10020, -8307.99, -92.7, 10021.2],
        [-8311.14, -91.4, 10020, -8312.42, -91.4, 10029.3, -8307.99, -92.7, 10021.2],
        [-8307.99, -92.7, 10021.2, -8312.42, -91.4, 10029.3, -8306.12, -93.49, 10022.21],
        [-8306.12, -93.49, 10022.21, -8312.42, -91.4, 10029.3, -8307.41, -93.46, 10031.13],
        [-8307.41, -93.46, 10031.13, -8312.42, -91.4, 10029.3, -8312.52, -91.4, 10030.04],
        [-8312.52, -91.4, 10030.04, -8312.42, -91.4, 10029.3, -8317.74, -93.26, 10028.93],
        [-8312.42, -91.4, 10029.3, -8315.12, -92.82, 10019.13, -8317.74, -93.26, 10028.93],
        [-8317.74, -93.26, 10028.93, -8315.12, -92.82, 10019.13, -8315.91, -93.08, 10019.27],
        [-8315.12, -92.82, 10019.13, -8315.23, -92.86, 10019.1, -8315.91, -93.08, 10019.27],
        [-8315.27, -92.87, 10019.09, -8315.37, -92.91, 10019.07, -8315.91, -93.08, 10019.25],
        [-8315.08, -92.88, 10017.53, -8315.58, -93.05, 10017.47, -8315.28, -92.9, 10018.61],
        [-8315.58, -93.05, 10017.47, -8315.91, -93.08, 10019.25, -8315.28, -92.9, 10018.61],
        [-8315.91, -93.08, 10019.25, -8315.37, -92.91, 10019.07, -8315.28, -92.9, 10018.62]
      ]
    }],
    outline: [[-8315.12, 10019.13], [-8316.78, 10027.91], [-8317.98, 10033.23], [-8308.84, 10035.48], [-8307.76, 10028.29], [-8306.94, 10022.62], [-8308.93, 10021.55], [-8308.56, 10020.56], [-8308.31, 10020.62], [-8305.99, 10014.33], [-8314.13, 10012.5], [-8315.37, 10019.07]],
    balconies: [
      { on: [[-8314.13, 10012.5], [-8315.37, 10019.07]], s0: 0.5, s1: 6, floors: [-99.39, -96.47, -93.55], depth: 1.1, rail: 'carved' },
      { on: [[-8315.12, 10019.13], [-8316.86, 10028.35]], s0: 0.5, s1: 8.75, floors: [-102.31, -99.39, -96.47], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8316.78, 10027.91], [-8317.98, 10033.23]], s: 2.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8312.51, 10023.39, -90.5]]
  },
  {
    // A house of flats built in 1983 at Obergasse 16 (three storeys) under a saddle roof (ridge −112.5; batch 12 of
    // 11/1697/917, 116 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // beige render under a storey of larch, brown shutters and timber balconies are guessed after the houses of flats of
    // the 1980s round Davos.
    id: 'w314831980', name: 'the house of flats at Obergasse 16',
    exclude: [{ x: -8310, z: 10178, r: 3 }],
    floor: -124.88, storey: 3.3, base: -125.93, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -118.28, colour: C.larch },
    parts: [
      { ring: [[-8306.29, 10185.08], [-8305, 10178.32], [-8305.59, 10178.31], [-8304.54, 10172.79], [-8313.6, 10170.89], [-8314.66, 10176.46], [-8314.06, 10176.57], [-8315.5, 10183.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8308.68, -112.52, 10170.9, -8308.86, -112.52, 10171.88, -8303.37, -114.62, 10172.01],
        [-8303.37, -114.62, 10172.01, -8308.86, -112.52, 10171.88, -8304.39, -114.62, 10177.34],
        [-8308.86, -112.52, 10171.88, -8311.2, -112.52, 10184.15, -8304.39, -114.62, 10177.34],
        [-8303.8, -114.84, 10177.36, -8304.39, -114.62, 10177.34, -8305.49, -114.84, 10186.25],
        [-8304.39, -114.62, 10177.34, -8311.2, -112.52, 10184.15, -8305.49, -114.84, 10186.25],
        [-8305.49, -114.84, 10186.25, -8311.2, -112.52, 10184.15, -8311.39, -112.52, 10185.13],
        [-8311.39, -112.52, 10185.13, -8311.2, -112.52, 10184.15, -8316.69, -114.67, 10184.11],
        [-8316.69, -114.67, 10184.11, -8311.2, -112.52, 10184.15, -8315.25, -114.6, 10177.36],
        [-8311.2, -112.52, 10184.15, -8308.86, -112.52, 10171.88, -8315.25, -114.6, 10177.36],
        [-8315.83, -114.84, 10177.25, -8315.25, -114.6, 10177.36, -8314.39, -114.84, 10169.71],
        [-8315.25, -114.6, 10177.36, -8308.86, -112.52, 10171.88, -8314.39, -114.84, 10169.71],
        [-8308.86, -112.52, 10171.88, -8308.68, -112.52, 10170.9, -8314.39, -114.84, 10169.71]
      ]
    }],
    outline: [[-8306.29, 10185.08], [-8305, 10178.32], [-8305.59, 10178.31], [-8304.54, 10172.79], [-8313.6, 10170.89], [-8314.66, 10176.46], [-8314.06, 10176.57], [-8315.5, 10183.32]],
    balconies: [
      { on: [[-8315.5, 10183.32], [-8306.29, 10185.08]], s0: 0.5, s1: 8.75, floors: [-121.58, -118.28], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8313.6, 10170.89], [-8314.66, 10176.46]], s: 2.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8310.51, 10175.71, -111.62]]
  },
  {
    // A farmhouse at Obergasse 19 (three storeys) under a saddle roof (ridge −82.3; batch 15 of 11/1697/919, 108 m²) with
    // its barn under a lower roof on the north (batch 4, ridge −85.4, 127 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a whitewashed ground floor under dark logs, small windows with
    // green shutters and a carved balcony on the house, dark boards on the barn, are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1071406203', name: 'the farmhouse at Obergasse 19',
    exclude: [{ x: -8306.8, z: 9966.4, r: 3 }, { x: -8309.7, z: 9976.3, r: 3 }],
    floor: -99.1, storey: 2.73, base: -100.15, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -96.37, colour: C.logs },
    parts: [
      { ring: [[-8304.73, 9962.4], [-8299.32, 9965.53], [-8303.26, 9973.18], [-8314.2, 9967.27], [-8310.06, 9959.6]], roof: 0 },
      { ring: [[-8311.79, 9968.57], [-8317.16, 9977.99], [-8307.21, 9983.41], [-8302.33, 9974.82], [-8303.48, 9974.17], [-8302.51, 9972.26]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8308.68, -82.31, 9970.26, -8308.07, -82.56, 9970.58, -8304.73, -82.43, 9962.4],
        [-8308.07, -82.56, 9970.58, -8299.55, -84.75, 9965.98, -8304.73, -82.43, 9962.4],
        [-8304.73, -82.43, 9962.4, -8299.55, -84.75, 9965.98, -8304.28, -82.44, 9961.51],
        [-8304.28, -82.44, 9961.51, -8299.55, -84.75, 9965.98, -8298, -85.15, 9965.14],
        [-8298, -85.15, 9965.14, -8299.55, -84.75, 9965.98, -8302.84, -85.24, 9974.55],
        [-8299.55, -84.75, 9965.98, -8308.07, -82.56, 9970.58, -8302.84, -85.24, 9974.55],
        [-8302.84, -85.24, 9974.55, -8308.07, -82.56, 9970.58, -8309.13, -82.3, 9971.15],
        [-8308.07, -82.56, 9970.58, -8308.68, -82.31, 9970.26, -8309.13, -82.3, 9971.15],
        [-8309.13, -82.3, 9971.15, -8308.68, -82.31, 9970.26, -8315.56, -85.32, 9967.68],
        [-8308.68, -82.31, 9970.26, -8304.73, -82.43, 9962.4, -8315.56, -85.32, 9967.68],
        [-8304.73, -82.43, 9962.4, -8304.28, -82.44, 9961.51, -8315.56, -85.32, 9967.68],
        [-8315.56, -85.32, 9967.68, -8304.28, -82.44, 9961.51, -8310.47, -85.32, 9958.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8311.79, -87.44, 9968.57, -8312.28, -85.42, 9980.65, -8306.93, -85.42, 9971.2],
        [-8306.93, -85.42, 9971.2, -8312.28, -85.42, 9980.65, -8303.26, -87.14, 9973.18],
        [-8302.38, -87.11, 9971.48, -8302.73, -87.12, 9972.14, -8301.51, -87.52, 9971.97],
        [-8301.51, -87.52, 9971.97, -8302.73, -87.12, 9972.14, -8302.49, -87.56, 9973.87],
        [-8302.73, -87.12, 9972.14, -8303.26, -87.14, 9973.18, -8302.49, -87.56, 9973.87],
        [-8303.26, -87.14, 9973.18, -8312.28, -85.42, 9980.65, -8302.49, -87.56, 9973.87],
        [-8301.3, -88.12, 9974.54, -8302.49, -87.56, 9973.87, -8306.92, -88.12, 9984.42],
        [-8302.49, -87.56, 9973.87, -8312.28, -85.42, 9980.65, -8306.92, -88.12, 9984.42],
        [-8306.92, -88.12, 9984.42, -8312.28, -85.42, 9980.65, -8312.65, -85.42, 9981.3],
        [-8312.65, -85.42, 9981.3, -8312.28, -85.42, 9980.65, -8318.19, -87.72, 9978.28],
        [-8312.28, -85.42, 9980.65, -8311.79, -87.44, 9968.57, -8318.19, -87.72, 9978.28],
        [-8311.79, -87.44, 9968.57, -8312.45, -87.71, 9968.22, -8318.19, -87.72, 9978.28]
      ]
    }],
    outline: [[-8311.79, 9968.57], [-8317.16, 9977.99], [-8307.21, 9983.41], [-8302.33, 9974.82], [-8303.48, 9974.17], [-8302.51, 9972.26], [-8302.74, 9972.17], [-8299.32, 9965.53], [-8304.73, 9962.4], [-8310.06, 9959.6], [-8314.2, 9967.27]],
    balconies: [
      { on: [[-8303.26, 9973.18], [-8299.32, 9965.53]], s0: 0.5, s1: 8, floors: [-93.64, -90.91, -88.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8303.26, 9973.18], [-8299.32, 9965.53]], s: 4.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8309.64, 9970.17, -81.4]]
  },
  {
    // A small stable of 1940 at Obergasse 20.1 under two saddle roofs (ridges −106.8 and −109.2; batches 10 and 5 of
    // 11/1697/917, 43 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses, barns and chalets
    // along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831978', name: 'the stable at Obergasse 20.1',
    exclude: [{ x: -8307.6, z: 10122.5, r: 3 }, { x: -8307.4, z: 10125.8, r: 3 }],
    floor: -117.46, storey: 2.93, base: -118.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -114.53, colour: C.barn },
    winUpTo: -114.53,
    parts: [
      { ring: [[-8310.9, 10124.75], [-8310.95, 10120.62], [-8304.34, 10120.36], [-8304.29, 10124.5]], roof: 0 },
      { ring: [[-8310.65, 10124.74], [-8310.44, 10127.35], [-8304.2, 10126.85], [-8304.39, 10124.5]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8307.29, -106.84, 10120.48, -8307.25, -106.84, 10124.61, -8303.53, -108.6, 10125.22],
        [-8303.53, -108.6, 10125.22, -8307.25, -106.84, 10124.61, -8307.24, -106.84, 10125.36],
        [-8307.24, -106.84, 10125.36, -8307.25, -106.84, 10124.61, -8311.64, -108.6, 10125.53],
        [-8311.64, -108.6, 10125.53, -8307.25, -106.84, 10124.61, -8311.7, -108.6, 10119.9],
        [-8307.25, -106.84, 10124.61, -8307.29, -106.84, 10120.48, -8311.7, -108.6, 10119.9],
        [-8311.7, -108.6, 10119.9, -8307.29, -106.84, 10120.48, -8307.3, -106.84, 10119.72],
        [-8307.3, -106.84, 10119.72, -8307.29, -106.84, 10120.48, -8303.59, -108.6, 10119.58],
        [-8307.29, -106.84, 10120.48, -8303.53, -108.6, 10125.22, -8303.59, -108.6, 10119.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8310.91, -109.17, 10124, -8311.46, -109.17, 10124.04, -8310.9, -109.55, 10124.75],
        [-8304.3, -109.17, 10123.47, -8304.29, -109.69, 10124.5, -8303.72, -109.17, 10123.42],
        [-8303.72, -109.17, 10123.42, -8304.29, -109.69, 10124.5, -8303.39, -111.26, 10127.53],
        [-8304.29, -109.69, 10124.5, -8304.39, -109.69, 10124.51, -8303.39, -111.26, 10127.53],
        [-8303.39, -111.26, 10127.53, -8304.39, -109.69, 10124.51, -8311.13, -111.26, 10128.16],
        [-8304.39, -109.69, 10124.51, -8310.65, -109.55, 10124.74, -8311.13, -111.26, 10128.16],
        [-8310.65, -109.55, 10124.74, -8310.9, -109.55, 10124.75, -8311.13, -111.26, 10128.16],
        [-8310.9, -109.55, 10124.75, -8311.46, -109.17, 10124.04, -8311.13, -111.26, 10128.16]
      ]
    }],
    outline: [[-8304.29, 10124.5], [-8304.34, 10120.36], [-8310.95, 10120.62], [-8310.9, 10124.75], [-8310.65, 10124.74], [-8310.44, 10127.35], [-8304.2, 10126.85], [-8304.39, 10124.5]],
    doors: [
      { on: [[-8310.95, 10120.62], [-8310.9, 10124.75]], s: 2.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8304.34, 10120.36], [-8310.95, 10120.62]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1985 at Obergasse 45.1 under a saddle roof (ridge −62.0; batch 29 of 11/1697/920, 47 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards
    // and a wide door are guessed.
    id: 'w314930756', name: 'the shed at Obergasse 45.1',
    exclude: [{ x: -8306, z: 9796.7, r: 3 }],
    floor: -69.51, storey: 2.88, base: -70.56, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -66.63, colour: C.larch },
    winUpTo: -66.63,
    parts: [
      { ring: [[-8301.15, 9797.1], [-8305.64, 9791.85], [-8310.86, 9796.3], [-8306.37, 9801.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8308.62, -62.04, 9793.74, -8308.3, -62.04, 9794.12, -8305.58, -63.51, 9791.14],
        [-8305.58, -63.51, 9791.14, -8308.3, -62.04, 9794.12, -8300.44, -63.51, 9797.16],
        [-8308.3, -62.04, 9794.12, -8303.81, -62.04, 9799.38, -8300.44, -63.51, 9797.16],
        [-8300.44, -63.51, 9797.16, -8303.81, -62.04, 9799.38, -8303.49, -62.04, 9799.76],
        [-8303.49, -62.04, 9799.76, -8303.81, -62.04, 9799.38, -8306.42, -63.59, 9802.27],
        [-8303.81, -62.04, 9799.38, -8308.3, -62.04, 9794.12, -8306.42, -63.59, 9802.27],
        [-8306.42, -63.59, 9802.27, -8308.3, -62.04, 9794.12, -8311.56, -63.59, 9796.25],
        [-8308.3, -62.04, 9794.12, -8308.62, -62.04, 9793.74, -8311.56, -63.59, 9796.25]
      ]
    }],
    outline: [[-8301.15, 9797.1], [-8305.64, 9791.85], [-8310.86, 9796.3], [-8306.37, 9801.56]],
    doors: [
      { on: [[-8306.37, 9801.56], [-8301.15, 9797.1]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8310.86, 9796.3], [-8306.37, 9801.56]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Hotel Sonnenhalde at Obergasse 40 (four storeys in the register; five over its terrace) under a flat roof
    // (−60.3; the north-east part of batch 10 of 11/1697/920, 197 m²) with its balconies along the south-east front (batch
    // 25, a thin volume up to −61.8). Its own photographs (sure: the name on its wall, the Dependance beside it): pale
    // pink render, dark timber balconies storey over storey on the front, the red HOTEL letters on the roof; the windows'
    // rhythm and the back are guessed.
    id: 'w317371806', name: 'the Hotel Sonnenhalde (Obergasse 40)',
    exclude: [{ x: -8298.7, z: 9848, r: 3 }, { x: -8306.2, z: 9846.7, r: 3 }],
    floor: -75.59, storey: 2.93, base: -76.64, colour: C.palePink, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8304.72, 9852.69], [-8293.31, 9843.54], [-8292, 9845.1], [-8303.5, 9854.5]], top: -61.78, stack: true, rail: 'timber' },
      { ring: [[-8312.85, 9846.26], [-8313.21, 9845.93], [-8304.82, 9838.94], [-8305.76, 9837.92], [-8300.02, 9833.32], [-8296.53, 9837.87], [-8297.13, 9838.36], [-8294.54, 9841.46], [-8294.83, 9841.69], [-8293.31, 9843.54], [-8304.72, 9852.69], [-8305.9, 9851.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8312.8, -63.02, 9845.59, -8313.08, -63.23, 9845.28, -8313.21, -63.09, 9845.93],
        [-8312.85, -62.84, 9846.26, -8313.21, -63.09, 9845.93, -8313.12, -62.84, 9846.66],
        [-8304.92, -60.38, 9838.83, -8305, -60.38, 9839.09, -8297.01, -60.25, 9838.5],
        [-8297.01, -60.25, 9838.5, -8305, -60.38, 9839.09, -8294.69, -60.27, 9841.58],
        [-8294.28, -60.26, 9842.36, -8294.69, -60.27, 9841.58, -8301.31, -60.28, 9849.96],
        [-8294.69, -60.27, 9841.58, -8305, -60.38, 9839.09, -8301.31, -60.28, 9849.96],
        [-8305, -60.38, 9839.09, -8305.83, -60.38, 9839.79, -8301.31, -60.28, 9849.96],
        [-8301.31, -60.28, 9849.96, -8305.83, -60.38, 9839.79, -8301.32, -60.28, 9849.96],
        [-8301.32, -60.28, 9849.96, -8305.83, -60.38, 9839.79, -8304.83, -60.29, 9852.59],
        [-8305.83, -60.38, 9839.79, -8306.43, -60.42, 9840.28, -8304.83, -60.29, 9852.59],
        [-8304.83, -60.29, 9852.59, -8306.43, -60.42, 9840.28, -8309.29, -60.59, 9849.34],
        [-8309.29, -60.59, 9849.34, -8306.43, -60.42, 9840.28, -8309.58, -60.61, 9849.13],
        [-8309.58, -60.61, 9849.13, -8306.43, -60.42, 9840.28, -8309.72, -60.61, 9849.18],
        [-8306.43, -60.42, 9840.28, -8313.17, -60.61, 9846.73, -8309.72, -60.61, 9849.18],
        [-8313.17, -60.61, 9846.73, -8306.43, -60.42, 9840.28, -8314.34, -60.61, 9845.9],
        [-8314.34, -60.61, 9845.9, -8306.43, -60.42, 9840.28, -8305.91, -60.39, 9838.87],
        [-8306.43, -60.42, 9840.28, -8305.83, -60.38, 9839.79, -8305.91, -60.39, 9838.87],
        [-8305.83, -60.38, 9839.79, -8305, -60.38, 9839.09, -8305.91, -60.39, 9838.87],
        [-8305, -60.38, 9839.09, -8304.92, -60.38, 9838.83, -8305.91, -60.39, 9838.87],
        [-8306.85, -60.39, 9837.84, -8305.91, -60.39, 9838.87, -8299.89, -60.28, 9832.25],
        [-8305.91, -60.39, 9838.87, -8304.92, -60.38, 9838.83, -8299.89, -60.28, 9832.25],
        [-8304.92, -60.38, 9838.83, -8297.01, -60.25, 9838.5, -8299.89, -60.28, 9832.25],
        [-8295.49, -60.23, 9838, -8299.89, -60.28, 9832.25, -8296.07, -60.23, 9838.46],
        [-8299.89, -60.28, 9832.25, -8297.01, -60.25, 9838.5, -8296.07, -60.23, 9838.46],
        [-8297.01, -60.25, 9838.5, -8294.69, -60.27, 9841.58, -8296.07, -60.23, 9838.46],
        [-8293.48, -60.26, 9841.57, -8296.07, -60.23, 9838.46, -8293.77, -60.26, 9841.8],
        [-8296.07, -60.23, 9838.46, -8294.69, -60.27, 9841.58, -8293.77, -60.26, 9841.8],
        [-8294.69, -60.27, 9841.58, -8294.28, -60.26, 9842.36, -8293.77, -60.26, 9841.8],
        [-8293.77, -60.26, 9841.8, -8294.28, -60.26, 9842.36, -8292.25, -60.28, 9843.65],
        [-8294.28, -60.26, 9842.36, -8301.31, -60.28, 9849.96, -8292.25, -60.28, 9843.65],
        [-8292.25, -60.28, 9843.65, -8301.32, -60.28, 9849.96, -8304.75, -60.28, 9853.68],
        [-8301.32, -60.28, 9849.96, -8304.83, -60.29, 9852.59, -8304.75, -60.28, 9853.68],
        [-8304.75, -60.28, 9853.68, -8304.83, -60.29, 9852.59, -8306.34, -60.39, 9852.24]
      ]
    }],
    outline: [[-8305.9, 9851.62], [-8304.72, 9852.69], [-8303.5, 9854.5], [-8292, 9845.1], [-8293.31, 9843.54], [-8294.83, 9841.69], [-8294.54, 9841.46], [-8297.13, 9838.36], [-8296.53, 9837.87], [-8300.02, 9833.32], [-8305.76, 9837.92], [-8304.82, 9838.94], [-8313.21, 9845.93], [-8312.85, 9846.26]],
    doors: [
      { on: [[-8304.72, 9852.69], [-8293.31, 9843.54]], s: 7.31, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    chimneys: [[-8296.79, 9840.37, -59.33]],
    letters: [
      { on: [[-8304.72, 9852.69], [-8293.31, 9843.54]], s: 6.6, w: 5.2, y0: -60.1, y1: -58.9, o: 0.2, key: 'hotel' }
    ]
  },
  {
    // A farmhouse at Obergasse 20 (two storeys) under a saddle roof (ridge −105.0; batch 7 of 11/1697/917, 80 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, small windows with red shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831975', name: 'the farmhouse at Obergasse 20',
    exclude: [{ x: -8303.6, z: 10134.5, r: 3 }],
    floor: -118.47, storey: 2.71, base: -119.52, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -115.76, colour: C.logs },
    parts: [
      { ring: [[-8298.34, 10138.12], [-8298.53, 10130.46], [-8309, 10130.82], [-8308.5, 10138.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8303.68, -105.04, 10130.64, -8303.49, -105.04, 10138.34, -8297.32, -107.59, 10139.07],
        [-8297.32, -107.59, 10139.07, -8303.49, -105.04, 10138.34, -8303.47, -105.04, 10139.34],
        [-8303.47, -105.04, 10139.34, -8303.49, -105.04, 10138.34, -8309.43, -107.53, 10139.59],
        [-8303.49, -105.04, 10138.34, -8303.68, -105.04, 10130.64, -8309.43, -107.53, 10139.59],
        [-8309.43, -107.53, 10139.59, -8303.68, -105.04, 10130.64, -8310.06, -107.7, 10129.86],
        [-8310.06, -107.7, 10129.85, -8310.06, -107.7, 10129.86, -8303.7, -105.04, 10129.64],
        [-8310.06, -107.7, 10129.86, -8303.68, -105.04, 10130.64, -8303.7, -105.04, 10129.64],
        [-8303.7, -105.04, 10129.64, -8303.68, -105.04, 10130.64, -8297.55, -107.59, 10129.43],
        [-8303.68, -105.04, 10130.64, -8297.32, -107.59, 10139.07, -8297.55, -107.59, 10129.43]
      ]
    }],
    outline: [[-8298.34, 10138.12], [-8298.53, 10130.46], [-8309, 10130.82], [-8308.5, 10138.55]],
    balconies: [
      { on: [[-8309, 10130.82], [-8308.5, 10138.55]], s0: 0.5, s1: 7, floors: [-115.76, -113.05, -110.34], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8309, 10130.82], [-8308.5, 10138.55]], s: 3.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8302.65, 10135.92, -104.14]]
  },
  {
    // A small stable of 1900 at Obergasse 19.1 under a saddle roof (ridge −85.8; batch 7 of 11/1697/919, 33 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen
    // (about 1430–1510 m).
    id: 'w314930732', name: 'the stable at Obergasse 19.1',
    exclude: [{ x: -8301, z: 9953.7, r: 3 }],
    floor: -95.73, storey: 2.74, base: -96.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -92.99, colour: C.barn },
    winUpTo: -92.99,
    parts: [
      { ring: [[-8297.05, 9952.79], [-8301.54, 9949.67], [-8305, 9954.66], [-8300.5, 9957.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8297.76, -87.15, 9952.3, -8302.93, -86.22, 9951.68, -8298.87, -85.82, 9955.31],
        [-8302.93, -86.22, 9951.68, -8303.25, -85.98, 9952.13, -8298.87, -85.82, 9955.31],
        [-8298.87, -85.82, 9955.31, -8303.25, -85.98, 9952.13, -8299.18, -86.03, 9955.76],
        [-8303.25, -85.98, 9952.13, -8304.27, -87.11, 9955.16, -8299.18, -86.03, 9955.76],
        [-8299.18, -86.03, 9955.76, -8304.27, -87.11, 9955.16, -8300.23, -87.56, 9959.18],
        [-8300.23, -87.56, 9959.18, -8304.27, -87.11, 9955.16, -8306.39, -87.56, 9954.91],
        [-8306.39, -87.56, 9954.91, -8304.27, -87.11, 9955.16, -8304.06, -86.01, 9951.55],
        [-8304.27, -87.11, 9955.16, -8303.25, -85.98, 9952.13, -8304.06, -86.01, 9951.55],
        [-8303.25, -85.98, 9952.13, -8302.93, -86.22, 9951.68, -8304.06, -86.01, 9951.55],
        [-8304.06, -86.01, 9951.55, -8302.93, -86.22, 9951.68, -8301.79, -87.53, 9948.28],
        [-8302.93, -86.22, 9951.68, -8297.76, -87.15, 9952.3, -8301.79, -87.53, 9948.28],
        [-8301.79, -87.53, 9948.28, -8297.76, -87.15, 9952.3, -8295.63, -87.53, 9952.55],
        [-8295.63, -87.53, 9952.55, -8297.76, -87.15, 9952.3, -8298.07, -85.79, 9955.89],
        [-8297.76, -87.15, 9952.3, -8298.87, -85.82, 9955.31, -8298.07, -85.79, 9955.89],
        [-8298.87, -85.82, 9955.31, -8299.18, -86.03, 9955.76, -8298.07, -85.79, 9955.89],
        [-8299.18, -86.03, 9955.76, -8300.23, -87.56, 9959.18, -8298.07, -85.79, 9955.89]
      ]
    }],
    outline: [[-8297.05, 9952.79], [-8301.54, 9949.67], [-8305, 9954.66], [-8300.5, 9957.77]],
    doors: [
      { on: [[-8300.5, 9957.77], [-8297.05, 9952.79]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8301.54, 9949.67], [-8305, 9954.66]], s: 3.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Obergasse 28 (three storeys) under a saddle roof (ridge −88.1; batch 2 of 11/1697/919, 117 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of dark logs, green shutters and timber balconies are guessed after the Walser houses, farmhouses, barns and
    // chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1071406210', name: 'the house at Obergasse 28',
    exclude: [{ x: -8299.6, z: 9992.3, r: 3 }],
    floor: -100.84, storey: 3.3, base: -101.89, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -94.24, colour: C.logs },
    parts: [
      { ring: [[-8300.25, 9984], [-8301.55, 9989.45], [-8303, 9989.3], [-8305.32, 9998.7], [-8297.25, 10000.65], [-8296.2, 9996.8], [-8295.35, 9996.9], [-8294.35, 9992.9], [-8296.05, 9992.55], [-8294.55, 9985.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8297.75, -88.08, 9984.85, -8299.8, -88.11, 9993.45, -8298.13, -88.76, 9992.48],
        [-8295.55, -88.73, 9993.12, -8298.13, -88.76, 9992.48, -8295.82, -88.11, 9994.35],
        [-8298.13, -88.76, 9992.48, -8299.8, -88.11, 9993.45, -8295.82, -88.11, 9994.35],
        [-8296.13, -88.85, 9995.7, -8295.82, -88.11, 9994.35, -8298.58, -88.85, 9995.15],
        [-8295.82, -88.11, 9994.35, -8299.8, -88.11, 9993.45, -8298.58, -88.85, 9995.15],
        [-8298.58, -88.85, 9995.15, -8299.8, -88.11, 9993.45, -8301.38, -88.08, 9999.65],
        [-8299.8, -88.11, 9993.45, -8297.75, -88.08, 9984.85, -8301.38, -88.08, 9999.65],
        [-8297.75, -88.08, 9984.85, -8299.91, -88.11, 9993.43, -8301.38, -88.08, 9999.65],
        [-8301.38, -88.08, 9999.65, -8299.91, -88.11, 9993.43, -8301.87, -88.85, 9994.41],
        [-8304.42, -88.85, 9993.83, -8301.87, -88.85, 9994.41, -8304.11, -88.11, 9992.48],
        [-8301.87, -88.85, 9994.41, -8299.91, -88.11, 9993.43, -8304.11, -88.11, 9992.48],
        [-8303.8, -88.81, 9991.07, -8304.11, -88.11, 9992.48, -8301.07, -88.79, 9991.75],
        [-8304.11, -88.11, 9992.48, -8299.91, -88.11, 9993.43, -8301.07, -88.79, 9991.75],
        [-8299.91, -88.11, 9993.43, -8297.75, -88.08, 9984.85, -8301.07, -88.79, 9991.75],
        [-8303.8, -90.03, 9991.07, -8301.07, -88.79, 9991.75, -8302.61, -90.37, 9982.99],
        [-8301.07, -88.79, 9991.75, -8297.75, -88.08, 9984.85, -8302.61, -90.37, 9982.99],
        [-8302.61, -90.37, 9982.99, -8297.75, -88.08, 9984.85, -8297.59, -88.08, 9984.2],
        [-8297.31, -88.22, 9984.27, -8297.59, -88.08, 9984.2, -8297.4, -88.21, 9984.58],
        [-8297.59, -88.08, 9984.2, -8297.75, -88.08, 9984.85, -8297.4, -88.21, 9984.58],
        [-8297.4, -88.21, 9984.58, -8297.75, -88.08, 9984.85, -8293.71, -90.04, 9986.06],
        [-8297.75, -88.08, 9984.85, -8298.13, -88.76, 9992.48, -8293.71, -90.04, 9986.06],
        [-8298.13, -88.76, 9992.48, -8295.55, -89.99, 9993.12, -8293.71, -90.04, 9986.06],
        [-8293.71, -90.04, 9986.06, -8295.55, -89.99, 9993.12, -8292.72, -90.51, 9986.28],
        [-8292.72, -90.51, 9986.28, -8295.55, -89.99, 9993.12, -8292.7, -90.52, 9986.28],
        [-8292.7, -90.52, 9986.28, -8295.55, -89.99, 9993.12, -8295.3, -90.59, 9997.54],
        [-8295.55, -89.99, 9993.12, -8296.13, -90.01, 9995.7, -8295.3, -90.59, 9997.54],
        [-8295.3, -90.59, 9997.54, -8296.13, -90.01, 9995.7, -8295.89, -90.31, 9997.39],
        [-8296.13, -90.01, 9995.7, -8298.58, -88.85, 9995.15, -8295.89, -90.31, 9997.39],
        [-8298.58, -88.85, 9995.15, -8301.38, -88.08, 9999.65, -8295.89, -90.31, 9997.39],
        [-8295.89, -90.31, 9997.39, -8301.38, -88.08, 9999.65, -8296.91, -90.33, 10001.79],
        [-8296.91, -90.33, 10001.79, -8301.38, -88.08, 9999.65, -8301.62, -88.08, 10000.64],
        [-8301.62, -88.08, 10000.64, -8301.38, -88.08, 9999.65, -8306.52, -90.32, 9999.44],
        [-8301.38, -88.08, 9999.65, -8301.87, -88.85, 9994.41, -8306.52, -90.32, 9999.44],
        [-8301.87, -88.85, 9994.41, -8304.42, -90.01, 9993.83, -8306.52, -90.32, 9999.44],
        [-8304.42, -90.01, 9993.83, -8303.8, -90.03, 9991.07, -8306.52, -90.32, 9999.44],
        [-8303.8, -90.03, 9991.07, -8302.61, -90.37, 9982.99, -8306.52, -90.32, 9999.44],
        [-8302.61, -90.37, 9982.99, -8302.62, -90.37, 9982.98, -8306.52, -90.32, 9999.44]
      ]
    }],
    outline: [[-8300.25, 9984], [-8301.55, 9989.45], [-8303, 9989.3], [-8305.32, 9998.7], [-8297.25, 10000.65], [-8296.2, 9996.8], [-8295.35, 9996.9], [-8294.35, 9992.9], [-8296.05, 9992.55], [-8294.55, 9985.95]],
    balconies: [
      { on: [[-8300.25, 9984], [-8301.55, 9989.45]], s0: 0.5, s1: 5, floors: [-97.54, -94.24], depth: 1.3, rail: 'timber' },
      { on: [[-8303, 9989.3], [-8305.32, 9998.7]], s0: 0.5, s1: 9, floors: [-97.54, -94.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8303, 9989.3], [-8305.32, 9998.7]], s: 4.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8299.87, 9989.74, -87.18]]
  },
  {
    // A farmhouse at Obergasse 23 (three storeys) under a saddle roof (ridge −82.1; batch 10 of 11/1697/919, 104 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor
    // under dark logs, small windows with brown shutters and a carved balcony are guessed after the Walser houses,
    // farmhouses, barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314930729', name: 'the farmhouse at Obergasse 23',
    exclude: [{ x: -8297, z: 9933, r: 3 }],
    floor: -94.9, storey: 3.22, base: -95.95, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -91.68, colour: C.logs },
    parts: [
      { ring: [[-8294.67, 9940.03], [-8289.66, 9932.68], [-8299.46, 9926.09], [-8304.35, 9933.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8293.68, -82.09, 9929.98, -8298.68, -82.09, 9937.32, -8294.67, -84.01, 9940.03],
        [-8294.41, -84.41, 9941.41, -8294.67, -84.01, 9940.03, -8299.25, -82.09, 9938.15],
        [-8294.67, -84.01, 9940.03, -8298.68, -82.09, 9937.32, -8299.25, -82.09, 9938.15],
        [-8299.25, -82.09, 9938.15, -8298.68, -82.09, 9937.32, -8305.73, -85.21, 9933.76],
        [-8298.68, -82.09, 9937.32, -8293.68, -82.09, 9929.98, -8305.73, -85.21, 9933.76],
        [-8305.73, -85.21, 9933.76, -8293.68, -82.09, 9929.98, -8299.74, -85.27, 9924.7],
        [-8299.74, -85.27, 9924.7, -8293.68, -82.09, 9929.98, -8293.12, -82.09, 9929.15],
        [-8293.12, -82.09, 9929.15, -8293.68, -82.09, 9929.98, -8288.27, -84.41, 9932.42],
        [-8293.68, -82.09, 9929.98, -8294.67, -84.01, 9940.03, -8288.27, -84.41, 9932.42],
        [-8294.67, -84.01, 9940.03, -8294.41, -84.41, 9941.41, -8288.27, -84.41, 9932.42],
        [-8294.41, -84.41, 9941.41, -8294.41, -84.41, 9941.43, -8288.27, -84.41, 9932.42]
      ]
    }],
    outline: [[-8294.67, 9940.03], [-8289.66, 9932.68], [-8299.46, 9926.09], [-8304.35, 9933.49]],
    balconies: [
      { on: [[-8294.67, 9940.03], [-8289.66, 9932.68]], s0: 0.5, s1: 8.25, floors: [-91.68, -88.46], depth: 1.1, rail: 'carved' },
      { on: [[-8304.35, 9933.49], [-8294.67, 9940.03]], s0: 0.5, s1: 11, floors: [-91.68, -88.46], depth: 1.1, rail: 'carved' },
      { on: [[-8304.35, 9933.49], [-8294.67, 9940.03]], s0: 5.25, s1: 8.5, floors: [-85.24], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8294.67, 9940.03], [-8289.66, 9932.68]], s: 4.45, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8296.36, 9935.51, -81.19]]
  },
  {
    // A stable of 1900 at Obergasse 30.1 (Stall in the register) under a saddle roof (ridge −83.9; batch 14 of
    // 11/1697/919, 55 m²) with a lean-to on its north (batch 5, OpenStreetMap's w1531557428, in no list). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the Walser houses, farmhouses, barns and chalets along the Obergasse in Wiesen (about
    // 1430–1510 m).
    id: 'w1071406208', name: 'the stable at Obergasse 30.1',
    exclude: [{ x: -8295.3, z: 9974.2, r: 3 }, { x: -8294.6, z: 9967.7, r: 3 }],
    floor: -97.59, storey: 2.99, base: -98.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531557428'],
    timber: { from: -94.6, colour: C.barn },
    winUpTo: -94.6,
    parts: [
      { ring: [[-8295.41, 9979.36], [-8299.25, 9978.39], [-8297.08, 9969.31], [-8291.4, 9970.14], [-8292, 9975], [-8294.4, 9974.9]], roof: 0 },
      { ring: [[-8296.54, 9969.4], [-8295.88, 9965.59], [-8292.47, 9966.18], [-8293.12, 9969.9]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8294.24, -83.9, 9968.99, -8294.41, -83.9, 9969.72, -8290.54, -85.33, 9969.5],
        [-8294.41, -83.9, 9969.72, -8296.63, -83.9, 9979.02, -8290.54, -85.33, 9969.5],
        [-8291.7, -85.56, 9976.69, -8290.54, -85.33, 9969.5, -8292.21, -85.36, 9976.65],
        [-8292.21, -85.36, 9976.65, -8290.54, -85.33, 9969.5, -8292.35, -85.3, 9976.64],
        [-8292.35, -85.3, 9976.64, -8290.54, -85.33, 9969.5, -8292.45, -85.27, 9976.65],
        [-8292.45, -85.27, 9976.65, -8290.54, -85.33, 9969.5, -8294.75, -84.4, 9976.79],
        [-8295.61, -84.38, 9980.08, -8295.54, -84.39, 9979.84, -8296.81, -83.9, 9979.75],
        [-8295.54, -84.39, 9979.84, -8295.41, -84.39, 9979.36, -8296.81, -83.9, 9979.75],
        [-8295.41, -84.39, 9979.36, -8294.81, -84.42, 9977.23, -8296.81, -83.9, 9979.75],
        [-8294.81, -84.42, 9977.23, -8294.75, -84.4, 9976.79, -8296.81, -83.9, 9979.75],
        [-8294.75, -84.4, 9976.79, -8290.54, -85.33, 9969.5, -8296.81, -83.9, 9979.75],
        [-8290.54, -85.33, 9969.5, -8296.63, -83.9, 9979.02, -8296.81, -83.9, 9979.75],
        [-8296.81, -83.9, 9979.75, -8296.63, -83.9, 9979.02, -8300.15, -85.33, 9978.95],
        [-8300.15, -85.33, 9978.95, -8296.63, -83.9, 9979.02, -8297.65, -85.33, 9968.47],
        [-8296.63, -83.9, 9979.02, -8294.41, -83.9, 9969.72, -8297.65, -85.33, 9968.47],
        [-8294.41, -83.9, 9969.72, -8294.24, -83.9, 9968.99, -8297.65, -85.33, 9968.47]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8297.45, -84.75, 9970.87, -8297.08, -85.33, 9969.31, -8297.55, -84.75, 9970.85],
        [-8297.55, -84.75, 9970.85, -8297.08, -85.33, 9969.31, -8296.49, -87.01, 9964.72],
        [-8297.08, -85.33, 9969.31, -8296.54, -85.33, 9969.4, -8296.49, -87.01, 9964.72],
        [-8296.54, -85.33, 9969.4, -8294.4, -85.35, 9969.72, -8296.49, -87.01, 9964.72],
        [-8296.49, -87.01, 9964.72, -8294.4, -85.35, 9969.72, -8291.61, -87.01, 9965.57],
        [-8294.4, -85.35, 9969.72, -8294.35, -85.35, 9969.73, -8291.61, -87.01, 9965.57],
        [-8294.35, -85.35, 9969.73, -8293.12, -85.37, 9969.9, -8291.61, -87.01, 9965.57],
        [-8293.12, -85.37, 9969.9, -8292.37, -85.37, 9970, -8291.61, -87.01, 9965.57]
      ]
    }],
    outline: [[-8294.4, 9974.9], [-8292, 9975], [-8291.4, 9970.14], [-8293.12, 9969.89], [-8292.47, 9966.18], [-8295.88, 9965.59], [-8296.54, 9969.39], [-8297.08, 9969.31], [-8299.25, 9978.39], [-8295.41, 9979.36]],
    doors: [
      { on: [[-8297.08, 9969.31], [-8299.25, 9978.39]], s: 4.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed garage west of the house at Obergasse 13 (OpenStreetMap's w1531558929, in no list of the round (under
    // 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 3 of 11/1697/917, 36
    // m², roof at −108.8) with a narrow higher block on its west (batch 8, 10 m², −100.0). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render and a grey garage door are
    // guessed.
    id: 'w1531558929', name: 'the garage west of Obergasse 13',
    exclude: [{ x: -8350.6, z: 10120.3, r: 3 }, { x: -8347.3, z: 10119.7, r: 3 }],
    floor: -115.78, storey: 3.3, base: -116.83, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -112.48,
    parts: [
      { ring: [[-8349.82, 10118.02], [-8351.13, 10117.72], [-8352.16, 10122.4], [-8350.06, 10122.86], [-8349.04, 10118.26], [-8349.83, 10118.09]], top: -100.03, closed: true },
      { ring: [[-8351.4, 10122.31], [-8351.53, 10123.07], [-8343.81, 10124.39], [-8342.98, 10119.51], [-8349.83, 10118.09], [-8349.23, 10115.15], [-8349.71, 10115.07], [-8350.36, 10118.15], [-8349.33, 10118.38], [-8350.25, 10122.57]], top: -108.8 }
    ],
    roofs: [],
    outline: [[-8351.44, 10122.56], [-8351.53, 10123.07], [-8343.81, 10124.39], [-8342.98, 10119.51], [-8349.83, 10118.09], [-8349.23, 10115.15], [-8349.71, 10115.07], [-8350.31, 10117.91], [-8351.13, 10117.72], [-8352.16, 10122.4]],
    doors: [
      { on: [[-8343.81, 10124.39], [-8342.98, 10119.51]], s: 2.48, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A small shed east of the house at Obergasse 22 (OpenStreetMap's w314831977, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a generic box among the rebuilt houses: batch 3 of 11/1697/918, 22 m²)
    // under a saddle roof (ridge −105.3); the ramp the survey has at the ground north of it (batches 0 and 28) taken out,
    // nothing drawn. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses, barns and chalets along
    // the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w314831977', name: 'the shed east of Obergasse 22',
    exclude: [{ x: -8311.4, z: 10097.6, r: 3 }, { x: -8312.6, z: 10093.2, r: 3 }],
    floor: -113.48, storey: 3.3, base: -114.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -110.18, colour: C.barn },
    winUpTo: -110.18,
    parts: [
      { ring: [[-8313.73, 10097.32], [-8312.45, 10101.9], [-8307.92, 10100.53], [-8309.08, 10096.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8308.38, -105.27, 10097.85, -8308.59, -105.27, 10097.91, -8307.65, -106.6, 10100.73],
        [-8308.59, -105.27, 10097.91, -8313.19, -105.27, 10099.26, -8307.65, -106.6, 10100.73],
        [-8307.65, -106.6, 10100.73, -8313.19, -105.27, 10099.26, -8312.79, -106.6, 10102.23],
        [-8312.79, -106.6, 10102.23, -8313.19, -105.27, 10099.26, -8313.65, -105.27, 10099.39],
        [-8313.65, -105.27, 10099.39, -8313.19, -105.27, 10099.26, -8315.11, -107.03, 10094.62],
        [-8315.11, -107.03, 10094.62, -8313.19, -105.27, 10099.26, -8309.6, -107.02, 10093.04],
        [-8313.19, -105.27, 10099.26, -8308.59, -105.27, 10097.91, -8309.6, -107.02, 10093.04],
        [-8308.59, -105.27, 10097.91, -8308.38, -105.27, 10097.85, -8309.6, -107.02, 10093.04]
      ]
    }],
    outline: [[-8313.73, 10097.32], [-8312.45, 10101.9], [-8307.92, 10100.53], [-8309.08, 10096.04]],
    doors: [
      { on: [[-8313.73, 10097.32], [-8312.45, 10101.9]], s: 2.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small shed west of the farmhouse at Obergasse 17 (OpenStreetMap's w1333700831, in no list of the round (under 50
    // m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 9 of 11/1697/918, 12 m²)
    // under a roof of one pitch (−96.5). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses, barns and
    // chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w1333700831', name: 'the shed west of Obergasse 17',
    exclude: [{ x: -8344.7, z: 10055, r: 3 }],
    floor: -104.64, storey: 3.3, base: -105.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -101.34, colour: C.barn },
    winUpTo: -101.34,
    parts: [
      { ring: [[-8343.8, 10057.33], [-8342.78, 10053.5], [-8345.68, 10052.73], [-8346.7, 10056.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8347.01, -97.23, 10056.73, -8343.62, -96.5, 10057.63, -8345.85, -97.23, 10052.42],
        [-8345.85, -97.23, 10052.42, -8343.62, -96.5, 10057.63, -8342.47, -96.5, 10053.32]
      ]
    }],
    outline: [[-8343.8, 10057.33], [-8342.78, 10053.5], [-8345.68, 10052.73], [-8346.7, 10056.55]],
    doors: [
      { on: [[-8343.8, 10057.33], [-8342.78, 10053.5]], s: 1.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small shed against the west of the house at Obergasse 19a (OpenStreetMap's w1531558931, in no list of the round
    // (under 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 22 of
    // 11/1697/918, 16 m²) under a saddle roof (ridge −88.5). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a concrete foot under larch boards is guessed after the house it belongs to.
    id: 'w1531558931', name: 'the shed west of Obergasse 19a',
    exclude: [{ x: -8345.8, z: 10005.3, r: 3 }],
    floor: -97.71, storey: 2.65, base: -98.76, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -95.06, colour: C.larch },
    winUpTo: -95.06,
    parts: [
      { ring: [[-8343.19, 10004.27], [-8346.45, 10002.54], [-8348.49, 10006.39], [-8345.23, 10008.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8343.19, -89.53, 10004.27, -8346.45, -89.53, 10002.54, -8343.77, -88.54, 10005.35],
        [-8348.49, -90, 10006.39, -8345.23, -90, 10008.11, -8347.02, -88.54, 10003.63],
        [-8345.23, -90, 10008.11, -8343.77, -88.54, 10005.35, -8347.02, -88.54, 10003.63],
        [-8343.77, -88.54, 10005.35, -8346.45, -89.53, 10002.54, -8347.02, -88.54, 10003.63]
      ]
    }],
    outline: [[-8343.19, 10004.27], [-8346.45, 10002.54], [-8348.49, 10006.39], [-8345.23, 10008.11]],
    doors: [
      { on: [[-8345.23, 10008.11], [-8343.19, 10004.27]], s: 2.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A narrow tall block north of the farmhouse at Obergasse 26 (OpenStreetMap's w1531558927, in no list of the round
    // (under 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 19 of
    // 11/1697/918, 20 m², its flat top at −91.0, twelve metres over the ground). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): weathered boards over a rubble foot (a hay tower of the farm)
    // are guessed.
    id: 'w1531558927', name: 'the tower north of Obergasse 26',
    exclude: [{ x: -8308.9, z: 10011.9, r: 3 }],
    floor: -102.68, storey: 2.76, base: -103.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -99.92, colour: C.barn },
    winUpTo: -99.92,
    parts: [
      { ring: [[-8305.77, 10010.8], [-8306.45, 10014.22], [-8312.05, 10012.97], [-8311.4, 10009.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8306.45, -91.03, 10014.22, -8305.77, -91.29, 10010.8, -8306.93, -91.03, 10014.11],
        [-8306.93, -91.03, 10014.11, -8305.77, -91.29, 10010.8, -8311.56, -91.04, 10013.08],
        [-8305.77, -91.29, 10010.8, -8311.4, -91.29, 10009.68, -8311.56, -91.04, 10013.08],
        [-8311.56, -91.04, 10013.08, -8311.4, -91.29, 10009.68, -8312.05, -91.04, 10012.97]
      ]
    }],
    outline: [[-8305.77, 10010.8], [-8306.45, 10014.22], [-8312.05, 10012.97], [-8311.4, 10009.68]],
    doors: [
      { on: [[-8311.4, 10009.68], [-8312.05, 10012.97]], s: 1.68, w: 2.45, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house west of the Hotel Sonnenhalde across the lane (OpenStreetMap's w317371805, in no list of the round
    // (under 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 6 of
    // 11/1697/920, 27 m², ridge −62.0) with a flat-roofed annex on its north-east (batch 23, OpenStreetMap's w1531557419).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground
    // floor under dark logs, small windows with green shutters are guessed after the Walser houses, farmhouses, barns and
    // chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371805', name: 'the small house west of the Hotel Sonnenhalde',
    exclude: [{ x: -8320.7, z: 9839.8, r: 3 }, { x: -8322.7, z: 9843.8, r: 3 }],
    floor: -71.59, storey: 2.65, base: -72.64, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531557419'],
    timber: { from: -66.29, colour: C.logs },
    parts: [
      { ring: [[-8323.72, 9840.9], [-8321.9, 9836.92], [-8317.8, 9838.79], [-8319.62, 9842.78]], roof: 0 },
      { ring: [[-8324.52, 9840.54], [-8326.41, 9844.69], [-8320.95, 9847.18], [-8319.05, 9843.04]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8323.72, -65.64, 9840.9, -8323.49, -65.61, 9841.01, -8321.9, -65.64, 9836.92],
        [-8323.49, -65.61, 9841.01, -8319.85, -65.18, 9842.67, -8321.9, -65.64, 9836.92],
        [-8321.9, -65.64, 9836.92, -8319.85, -65.18, 9842.67, -8317.8, -65.16, 9838.79],
        [-8319.85, -65.18, 9842.67, -8319.62, -65.16, 9842.78, -8317.8, -65.16, 9838.79]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8319.95, -62.01, 9845, -8325.41, -62, 9842.5, -8320.7, -63.97, 9847.85],
        [-8320.7, -63.97, 9847.85, -8325.41, -62, 9842.5, -8327.08, -63.97, 9844.94],
        [-8327.08, -63.97, 9844.94, -8325.41, -62, 9842.5, -8325.87, -62, 9842.3],
        [-8325.87, -62, 9842.3, -8325.41, -62, 9842.5, -8324.76, -63.97, 9839.88],
        [-8324.76, -63.97, 9839.88, -8325.41, -62, 9842.5, -8318.39, -63.97, 9842.79],
        [-8325.41, -62, 9842.5, -8319.95, -62.01, 9845, -8318.39, -63.97, 9842.79],
        [-8318.39, -63.97, 9842.79, -8319.95, -62.01, 9845, -8319.5, -62.01, 9845.21],
        [-8319.95, -62.01, 9845, -8320.7, -63.97, 9847.85, -8319.5, -62.01, 9845.21]
      ]
    }],
    outline: [[-8324.52, 9840.54], [-8326.41, 9844.69], [-8320.95, 9847.18], [-8319.05, 9843.04], [-8319.62, 9842.78], [-8317.8, 9838.79], [-8321.9, 9836.92], [-8323.72, 9840.9]],
    doors: [
      { on: [[-8320.95, 9847.18], [-8319.05, 9843.04]], s: 2.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8324.01, 9844.14, -61.1]]
  },
  {
    // A small stable south of the farmhouse at Obergasse 39 (OpenStreetMap's w317371804, in no list of the round (under 50
    // m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 12 of 11/1697/920, 27
    // m²) under a saddle roof (ridge −66.0). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot and a hay door are guessed after the Walser houses, farmhouses,
    // barns and chalets along the Obergasse in Wiesen (about 1430–1510 m).
    id: 'w317371804', name: 'the stable south of Obergasse 39',
    exclude: [{ x: -8322, z: 9882.8, r: 3 }],
    floor: -74.42, storey: 3.3, base: -75.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -71.12, colour: C.barn },
    winUpTo: -71.12,
    parts: [
      { ring: [[-8318.39, 9882.11], [-8322.6, 9879.19], [-8325.62, 9883.54], [-8321.41, 9886.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8324.14, -65.98, 9881.4, -8319.93, -65.98, 9884.32, -8317, -67.21, 9881.86],
        [-8317, -67.21, 9881.86, -8319.93, -65.98, 9884.32, -8319.11, -65.98, 9884.89],
        [-8319.11, -65.98, 9884.89, -8319.93, -65.98, 9884.32, -8321.16, -67.09, 9887.85],
        [-8319.93, -65.98, 9884.32, -8324.14, -65.98, 9881.4, -8321.16, -67.09, 9887.85],
        [-8321.16, -67.09, 9887.85, -8324.14, -65.98, 9881.4, -8327.01, -67.09, 9883.79],
        [-8327.01, -67.09, 9883.79, -8324.14, -65.98, 9881.4, -8324.96, -65.98, 9880.83],
        [-8324.96, -65.98, 9880.83, -8324.14, -65.98, 9881.4, -8322.85, -67.21, 9877.8],
        [-8324.14, -65.98, 9881.4, -8317, -67.21, 9881.86, -8322.85, -67.21, 9877.8]
      ]
    }],
    outline: [[-8318.39, 9882.11], [-8322.6, 9879.19], [-8325.62, 9883.54], [-8321.41, 9886.46]],
    doors: [
      { on: [[-8322.6, 9879.19], [-8325.62, 9883.54]], s: 2.65, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed garage north of the houses at Obergasse 45 (OpenStreetMap's w1334190433, in no list of the round
    // (under 50 m² there), its streamed volume would stand as a generic box among the rebuilt houses: batch 5 of
    // 11/1697/920, 50 m², roofs at −64.5 and −63.6). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): white render and two grey garage doors are guessed.
    id: 'w1334190433', name: 'the garage north of Obergasse 45',
    exclude: [{ x: -8314.5, z: 9822.9, r: 3 }],
    floor: -70.47, storey: 2.77, base: -71.52, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -67.7,
    parts: [
      { ring: [[-8320.34, 9823.52], [-8320.43, 9823.72], [-8312.35, 9827.31], [-8308.74, 9819.21], [-8309.13, 9819.04], [-8310.12, 9821.55], [-8317.25, 9818.52], [-8319.48, 9823.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8320.34, -64.56, 9823.52, -8320.43, -64.56, 9823.72, -8319.48, -64.45, 9823.88],
        [-8317.25, -64.47, 9818.52, -8319.47, -64.45, 9823.87, -8310.12, -63.59, 9821.55],
        [-8309.13, -63.61, 9819.04, -8309.22, -63.61, 9819.27, -8308.74, -63.56, 9819.21],
        [-8309.22, -63.61, 9819.27, -8310.12, -63.59, 9821.55, -8308.74, -63.56, 9819.21],
        [-8308.74, -63.56, 9819.21, -8310.12, -63.59, 9821.55, -8312.35, -63.56, 9827.31],
        [-8310.12, -63.59, 9821.55, -8319.47, -64.45, 9823.87, -8312.35, -63.56, 9827.31],
        [-8319.47, -64.45, 9823.87, -8319.48, -64.45, 9823.88, -8312.35, -63.56, 9827.31],
        [-8319.48, -64.45, 9823.88, -8320.43, -64.56, 9823.72, -8312.35, -63.56, 9827.31]
      ]
    }],
    outline: [[-8320.34, 9823.52], [-8320.43, 9823.72], [-8312.35, 9827.31], [-8308.74, 9819.21], [-8309.13, 9819.04], [-8310.12, 9821.55], [-8317.25, 9818.52], [-8319.48, 9823.88]],
    doors: [
      { on: [[-8312.35, 9827.31], [-8308.74, 9819.21]], s: 2.22, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8312.35, 9827.31], [-8308.74, 9819.21]], s: 6.65, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  }
];
lowerHouses('obergasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1071402490', name: 'the carport at Obergasse 42.1 (its roof at the ground in the survey: under the level of the road)', exclude: [{ x: -8299.1, z: 9820.5, r: 3 }] }
];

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
  hotel: [-8280, -68, 9875, -8304, -67, 9846],
  westEnd: [-8330, -126, 10275, -8360, -122, 10235],
  middle: [-8326, -108, 10085, -8326, -104, 10030],
  obergasse19: [-8290, -92, 9950, -8305, -88, 9975]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
