// The houses, farms, barns and works of Glaris south towards Monstein (js/ortolfistrasse.js), grouped by hamlet: the hut
// and the barn of Rüti and the Alphütte Rüti above Glaris; the farms, the stable with its silo and the sheds of the
// Sädelstrasse; Wohnhaus Ardüs and the farms of the Zügenwaldstrasse towards Monstein; in Glaris the church of St. Nikolaus
// and its churchyard wall, the old farmhouses, Haus Altein and the new houses of flats along the Ortolfistrasse; the power
// station of Glaris, its buildings and the farms by the Landwasser at the Landwasserstrasse; the Alte Mühle and the farms of
// the Büdemjistrasse; the farms of the Rotschstrasse: the round's buildings (gd-a … gd-zp) by hand in one module, with the
// shed, the barn's shed and the churchyard wall in no list that stood as blank boxes beside them, and the two underground
// garages taken out. Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser
// module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the church of
// St. Nikolaus at Glaris photographs of the church itself (sure: the white tower east of the nave, its green bell-cast spire,
// the grey metal roof, the porch on the west gable, the churchyard wall), taken for its look; for the power station of Glaris
// an aerial view and a winter view of a white flat-roofed hall by the river (not sure), taken for its colours; for Haus
// Altein, the Alte Mühle and Wohnhaus Ardüs holiday flats, other mills and other houses that cannot be matched to them. The
// rest is built in the style of its hamlet: Walser farmhouses (a whitewashed stone ground floor under dark logs), chalets of
// white or cream render under a timber top storey, the new houses of flats in white render under larch, barns and stables of
// dark boards on rubble or concrete feet, a hut of weathered grey logs; each one's note says what is guessed.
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
    // A hut of 1973 at Sädelstrasse 10 (one storey) under a saddle roof (ridge 118.5; batch 2 of 11/1721/948, 32 m²), the
    // highest of the round. No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // weathered grey logs on a rubble foot are guessed after the huts and barns of Rüti above Glaris (about 1640–1670 m).
    id: 'w1117784103', name: 'the hut at Sädelstrasse 10',
    exclude: [{ x: -4430.5, z: 6679.1, r: 3 }],
    floor: 111.63, storey: 2.68, base: 110.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 114.31, colour: C.greyLogs },
    parts: [
      { ring: [[-4426.44, 6678.84], [-4430.08, 6675.15], [-4434.51, 6679.52], [-4430.87, 6683.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4432.37, 118.52, 6677.41, -4428.73, 118.52, 6681.1, -4425.03, 116.99, 6678.85],
        [-4425.03, 116.99, 6678.85, -4428.73, 118.52, 6681.1, -4428.03, 118.52, 6681.81],
        [-4428.03, 118.52, 6681.81, -4428.73, 118.52, 6681.1, -4430.88, 116.99, 6684.62],
        [-4428.73, 118.52, 6681.1, -4432.37, 118.52, 6677.41, -4430.88, 116.99, 6684.62],
        [-4430.88, 116.99, 6684.62, -4432.37, 118.52, 6677.41, -4435.93, 116.99, 6679.51],
        [-4435.93, 116.99, 6679.51, -4432.37, 118.52, 6677.41, -4433.07, 118.52, 6676.7],
        [-4433.07, 118.52, 6676.7, -4432.37, 118.52, 6677.41, -4430.07, 116.99, 6673.74],
        [-4432.37, 118.52, 6677.41, -4425.03, 116.99, 6678.85, -4430.07, 116.99, 6673.74]
      ]
    }],
    outline: [[-4426.44, 6678.84], [-4430.08, 6675.15], [-4434.51, 6679.52], [-4430.87, 6683.21]],
    doors: [
      { on: [[-4430.08, 6675.15], [-4434.51, 6679.52]], s: 3.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A barn of 1870 at Sädelstrasse 8.1 and 8.2 under a saddle roof (ridge 89.4; batch 1 of 11/1721/948, 153 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot, hay doors are guessed after the huts and barns of Rüti above Glaris (about 1640–1670 m).
    id: 'w965237044', name: 'the barn at Sädelstrasse 8.1',
    exclude: [{ x: -4351, z: 6695, r: 3 }],
    floor: 78.99, storey: 2.65, base: 77.94, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 81.64, colour: C.barn },
    winUpTo: 81.64,
    parts: [
      { ring: [[-4342.35, 6692.06], [-4347.18, 6687.91], [-4349.89, 6685.81], [-4359.77, 6698.55], [-4352.42, 6704.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4343.15, 87.21, 6693.02, -4347.16, 89.36, 6687.92, -4356.79, 89.26, 6700.86],
        [-4356.79, 89.26, 6700.86, -4347.16, 89.36, 6687.92, -4357.04, 89.36, 6700.67],
        [-4357.04, 89.36, 6700.67, -4347.16, 89.36, 6687.92, -4350.02, 87.82, 6684.76],
        [-4350.02, 87.82, 6684.76, -4347.16, 89.36, 6687.92, -4346.7, 89.36, 6687.33],
        [-4347.16, 89.36, 6687.92, -4343.15, 87.21, 6693.02, -4346.7, 89.36, 6687.33],
        [-4346.7, 89.36, 6687.33, -4343.15, 87.21, 6693.02, -4341.3, 86.93, 6691.97],
        [-4341.3, 86.93, 6691.97, -4343.15, 87.21, 6693.02, -4352.3, 86.93, 6705.29],
        [-4343.15, 87.21, 6693.02, -4356.79, 89.26, 6700.86, -4352.3, 86.93, 6705.29],
        [-4352.3, 86.93, 6705.29, -4356.79, 89.26, 6700.86, -4357.5, 89.36, 6701.26],
        [-4356.79, 89.26, 6700.86, -4357.04, 89.36, 6700.67, -4357.5, 89.36, 6701.26],
        [-4357.5, 89.36, 6701.26, -4357.04, 89.36, 6700.67, -4360.82, 87.81, 6698.68],
        [-4357.04, 89.36, 6700.67, -4350.02, 87.82, 6684.76, -4360.82, 87.81, 6698.68]
      ]
    }],
    steps: [
      [-4341.3, 86.93, 6691.97, -4346.7, 89.36, 6687.33, -4350.02, 87.82, 6684.76]
    ],
    outline: [[-4342.35, 6692.06], [-4347.18, 6687.91], [-4349.89, 6685.81], [-4359.77, 6698.55], [-4352.42, 6704.25]],
    doors: [
      { on: [[-4342.35, 6692.06], [-4347.18, 6687.91]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4349.89, 6685.81], [-4359.77, 6698.55]], s: 8.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alphütte Rüti of 1900 at Sädelstrasse 7 (one storey over the slope) under a saddle roof (ridge 88.8; batch 0 of
    // 11/1721/948, 117 m²). No photograph shows it (Mapillary has no views here; the web search for its name found nothing
    // to match): a Walser hut is guessed, a whitewashed stone foot under dark logs, brown shutters, a carved balcony to
    // the valley.
    id: 'w965237043', name: 'the Alphütte Rüti',
    exclude: [{ x: -4321.7, z: 6656.3, r: 3 }],
    floor: 77.44, storey: 2.69, base: 76.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 82.82, colour: C.logs },
    parts: [
      { ring: [[-4321.75, 6650.86], [-4324.59, 6649.36], [-4329.1, 6657.84], [-4318.78, 6663.33], [-4314.27, 6654.85], [-4319.2, 6652.22], [-4318.44, 6650.78], [-4320.99, 6649.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4316.53, 88.85, 6659.1, -4326.85, 88.85, 6653.61, -4318.47, 86.27, 6664.34],
        [-4318.47, 86.27, 6664.34, -4326.85, 88.85, 6653.61, -4330.11, 86.27, 6658.15],
        [-4330.11, 86.27, 6658.15, -4326.85, 88.85, 6653.61, -4327.51, 88.85, 6653.26],
        [-4327.51, 88.85, 6653.26, -4326.85, 88.85, 6653.61, -4324.9, 86.29, 6648.34],
        [-4324.9, 86.29, 6648.34, -4326.85, 88.85, 6653.61, -4322.06, 86.29, 6649.85],
        [-4317.42, 85.53, 6650.47, -4321.3, 85.53, 6648.41, -4318.19, 86.29, 6651.91],
        [-4321.3, 85.53, 6648.41, -4322.06, 86.29, 6649.85, -4318.19, 86.29, 6651.91],
        [-4322.06, 86.29, 6649.85, -4326.85, 88.85, 6653.61, -4318.19, 86.29, 6651.91],
        [-4326.85, 88.85, 6653.61, -4316.53, 88.85, 6659.1, -4318.19, 86.29, 6651.91],
        [-4318.19, 86.29, 6651.91, -4316.53, 88.85, 6659.1, -4313.25, 86.29, 6654.54],
        [-4313.25, 86.29, 6654.54, -4316.53, 88.85, 6659.1, -4315.87, 88.85, 6659.46],
        [-4316.53, 88.85, 6659.1, -4318.47, 86.27, 6664.34, -4315.87, 88.85, 6659.46]
      ]
    }],
    outline: [[-4321.75, 6650.86], [-4324.59, 6649.36], [-4329.1, 6657.84], [-4318.78, 6663.33], [-4314.27, 6654.85], [-4319.2, 6652.22], [-4318.44, 6650.78], [-4320.99, 6649.42]],
    balconies: [
      { on: [[-4318.78, 6663.33], [-4314.27, 6654.85]], s0: 0.5, s1: 9, floors: [80.13, 82.82], depth: 1.1, rail: 'carved' },
      { on: [[-4318.78, 6663.33], [-4314.27, 6654.85]], s0: 3, s1: 6.5, floors: [85.51], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4324.59, 6649.36], [-4329.1, 6657.84]], s: 4.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4323.86, 6656.22, 89.75]]
  },
  {
    // A barn of 1850 at Sädelstrasse 3.1 under a saddle roof over a notched plan (ridge −46.8; batch 0 of 11/1722/945, 70
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot are guessed after the farms of the Sädelstrasse on the slope west of Glaris (about 1490–1510 m).
    id: 'w796845057', name: 'the barn at Sädelstrasse 3.1',
    exclude: [{ x: -4250.7, z: 7013.6, r: 3 }],
    floor: -57.84, storey: 2.93, base: -58.89, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.91, colour: C.barn },
    winUpTo: -54.91,
    parts: [
      { ring: [[-4256.38, 7012.21], [-4253.66, 7010.87], [-4253.85, 7010.48], [-4248.76, 7007.96], [-4247.46, 7010.09], [-4245, 7014.81], [-4252.47, 7019.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4253.45, -48.1, 7012.99, -4254.33, -48.1, 7011.2, -4255.4, -48.61, 7013.95],
        [-4254.08, -48.57, 7016.32, -4255.4, -48.61, 7013.95, -4254.75, -48.75, 7016.65],
        [-4254.75, -48.75, 7016.65, -4255.4, -48.61, 7013.95, -4257.42, -48.82, 7011.89],
        [-4255.4, -48.61, 7013.95, -4254.33, -48.1, 7011.2, -4257.42, -48.82, 7011.89],
        [-4254.33, -48.1, 7011.2, -4254.66, -48.1, 7010.53, -4257.42, -48.82, 7011.89],
        [-4246.81, -47.37, 7009.71, -4248.48, -48.26, 7006.99, -4247.49, -47.37, 7010.05],
        [-4253.45, -47.37, 7012.99, -4247.49, -47.37, 7010.05, -4254.33, -47.93, 7011.2],
        [-4247.49, -47.37, 7010.05, -4248.48, -48.26, 7006.99, -4254.33, -47.93, 7011.2],
        [-4254.33, -47.93, 7011.2, -4248.48, -48.26, 7006.99, -4254.86, -48.26, 7010.13],
        [-4246.81, -46.83, 7009.71, -4247.49, -46.83, 7010.05, -4244, -48.7, 7015.1],
        [-4244, -48.7, 7015.1, -4247.49, -46.83, 7010.05, -4252.75, -48.93, 7020.21],
        [-4247.49, -46.83, 7010.05, -4255.4, -46.83, 7013.95, -4252.75, -48.93, 7020.21],
        [-4255.4, -46.83, 7013.95, -4256.08, -46.83, 7014.28, -4252.75, -48.93, 7020.21]
      ]
    }],
    steps: [
      [-4254.33, -48.1, 7011.2, -4253.45, -48.1, 7012.99, -4254.33, -47.93, 7011.2],
      [-4254.33, -47.93, 7011.2, -4253.45, -48.1, 7012.99, -4253.45, -47.37, 7012.99],
      [-4253.45, -48.1, 7012.99, -4255.4, -48.61, 7013.95, -4253.45, -47.37, 7012.99],
      [-4255.4, -48.61, 7013.95, -4255.4, -46.83, 7013.95, -4253.45, -47.37, 7012.99],
      [-4255.4, -46.83, 7013.95, -4247.49, -46.83, 7010.05, -4253.45, -47.37, 7012.99],
      [-4247.49, -46.83, 7010.05, -4247.49, -47.37, 7010.05, -4253.45, -47.37, 7012.99]
    ],
    outline: [[-4256.38, 7012.21], [-4253.66, 7010.87], [-4253.85, 7010.48], [-4248.76, 7007.96], [-4247.46, 7010.09], [-4245, 7014.81], [-4252.47, 7019.17]],
    doors: [
      { on: [[-4252.47, 7019.17], [-4245, 7014.81]], s: 4.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1991 at Sädelstrasse 5.1 under a saddle roof (ridge −45.5; batch 0 of 11/1722/947, 45 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards
    // and a wide door are guessed.
    id: 'w532042361', name: 'the shed at Sädelstrasse 5.1',
    exclude: [{ x: -4148.1, z: 6858.8, r: 3 }],
    floor: -53.13, storey: 2.98, base: -54.18, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -50.15, colour: C.larch },
    winUpTo: -50.15,
    parts: [
      { ring: [[-4144.34, 6855.9], [-4150.54, 6854.77], [-4151.81, 6861.81], [-4145.61, 6862.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4143.75, -46.97, 6855.49, -4144.89, -45.53, 6858.93, -4144.39, -45.53, 6859.02],
        [-4144.39, -45.53, 6859.02, -4144.89, -45.53, 6858.93, -4145.21, -46.97, 6863.51],
        [-4144.89, -45.53, 6858.93, -4151.09, -45.53, 6857.81, -4145.21, -46.97, 6863.51],
        [-4145.21, -46.97, 6863.51, -4151.09, -45.53, 6857.81, -4152.39, -46.97, 6862.21],
        [-4152.39, -46.97, 6862.21, -4151.09, -45.53, 6857.81, -4151.58, -45.53, 6857.72],
        [-4151.58, -45.53, 6857.72, -4151.09, -45.53, 6857.81, -4150.94, -46.97, 6854.19],
        [-4151.09, -45.53, 6857.81, -4144.89, -45.53, 6858.93, -4150.94, -46.97, 6854.19],
        [-4144.89, -45.53, 6858.93, -4143.75, -46.97, 6855.49, -4150.94, -46.97, 6854.19]
      ]
    }],
    outline: [[-4144.34, 6855.9], [-4150.54, 6854.77], [-4151.81, 6861.81], [-4145.61, 6862.93]],
    doors: [
      { on: [[-4145.61, 6862.93], [-4144.34, 6855.9]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4150.54, 6854.77], [-4151.81, 6861.81]], s: 3.58, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn without an address in the register north of Wohnhaus Ardüs under two saddle roofs (ridges −106.2 and −100.7;
    // batches 1 and 0 of 11/1722/944, 94 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot are guessed.
    id: 'w1531360691', name: 'the barn by Wohnhaus Ardüs',
    exclude: [{ x: -4144.8, z: 7167.2, r: 3 }, { x: -4151.1, z: 7163.2, r: 3 }],
    floor: -117.4, storey: 3.1, base: -118.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -114.3, colour: C.barn },
    winUpTo: -114.3,
    parts: [
      { ring: [[-4142.98, 7163.19], [-4138.55, 7165.19], [-4141.87, 7172.54], [-4151.09, 7168.37], [-4150.5, 7167.06]], roof: 0 },
      { ring: [[-4147.51, 7161.23], [-4150.32, 7167.15], [-4154.34, 7165.24], [-4151.27, 7158.79]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4150.95, -107.2, 7166.85, -4151.75, -107.94, 7168.62, -4150.5, -107.2, 7167.06],
        [-4150.5, -107.2, 7167.06, -4151.75, -107.94, 7168.62, -4150.32, -107.2, 7167.15],
        [-4151.75, -107.94, 7168.62, -4141.62, -107.94, 7173.2, -4150.32, -107.2, 7167.15],
        [-4141.62, -107.94, 7173.2, -4140.2, -106.2, 7168.86, -4150.32, -107.2, 7167.15],
        [-4150.32, -107.2, 7167.15, -4140.2, -106.2, 7168.86, -4149.2, -106.2, 7164.8],
        [-4147.51, -107.72, 7161.23, -4149.2, -106.2, 7164.8, -4143.42, -107.44, 7163.88],
        [-4149.2, -106.2, 7164.8, -4140.2, -106.2, 7168.86, -4143.42, -107.44, 7163.88],
        [-4142.7, -107.94, 7162.77, -4142.98, -107.75, 7163.19, -4137.89, -107.94, 7164.94],
        [-4142.98, -107.75, 7163.19, -4143.42, -107.44, 7163.88, -4137.89, -107.94, 7164.94],
        [-4143.42, -107.44, 7163.88, -4140.2, -106.2, 7168.86, -4137.89, -107.94, 7164.94],
        [-4137.89, -107.94, 7164.94, -4140.2, -106.2, 7168.86, -4139.75, -106.2, 7169.07],
        [-4140.2, -106.2, 7168.86, -4141.62, -107.94, 7173.2, -4139.75, -106.2, 7169.07]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4149.97, -101.9, 7168.15, -4152.43, -100.72, 7166.15, -4152.75, -100.72, 7166.82],
        [-4152.75, -100.72, 7166.82, -4152.43, -100.72, 7166.15, -4155.34, -101.9, 7165.59],
        [-4151.9, -101.9, 7158.38, -4155.34, -101.9, 7165.59, -4151.27, -101.59, 7158.79],
        [-4155.34, -101.9, 7165.59, -4152.43, -100.72, 7166.15, -4151.27, -101.59, 7158.79],
        [-4151.27, -101.59, 7158.79, -4152.43, -100.72, 7166.15, -4149.48, -100.72, 7159.95],
        [-4149.48, -100.72, 7159.95, -4152.43, -100.72, 7166.15, -4147.51, -101.61, 7161.23],
        [-4152.43, -100.72, 7166.15, -4149.97, -101.9, 7168.15, -4147.51, -101.61, 7161.23],
        [-4147.51, -101.61, 7161.23, -4149.97, -101.9, 7168.15, -4146.87, -101.9, 7161.64]
      ]
    }],
    outline: [[-4150.5, 7167.06], [-4151.09, 7168.37], [-4141.87, 7172.54], [-4138.55, 7165.19], [-4142.98, 7163.19], [-4150.21, 7166.91], [-4147.51, 7161.23], [-4151.27, 7158.79], [-4154.34, 7165.24]],
    doors: [
      { on: [[-4141.87, 7172.54], [-4138.55, 7165.19]], s: 4.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4151.09, 7168.37], [-4141.87, 7172.54]], s: 5.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Wohnhaus Ardüs of 1900 at Zügenwaldstrasse 4 (two storeys) under a saddle roof (ridge −101.5; batch 2 of
    // 11/1722/944, 245 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // found other houses): a Walser farmhouse is guessed after the farms of the Zügenwaldstrasse towards Monstein (about
    // 1430–1440 m): a whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w796845058', name: 'Wohnhaus Ardüs',
    exclude: [{ x: -4144.9, z: 7153.1, r: 3 }],
    floor: -116.52, storey: 2.69, base: -117.57, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -108.45, colour: C.logs },
    parts: [
      { ring: [[-4140.46, 7159.32], [-4139.88, 7159.69], [-4134.08, 7150.75], [-4147.04, 7142.34], [-4155.8, 7155.85], [-4143.42, 7163.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4138.96, -101.55, 7146.99, -4139.23, -101.55, 7147.41, -4133.39, -104.64, 7150.6],
        [-4139.74, -104.64, 7160.39, -4133.39, -104.64, 7150.6, -4140.31, -104.32, 7160.01],
        [-4133.39, -104.64, 7150.6, -4139.23, -101.55, 7147.41, -4140.31, -104.32, 7160.01],
        [-4139.23, -101.55, 7147.41, -4147.99, -101.55, 7160.91, -4140.31, -104.32, 7160.01],
        [-4140.31, -104.32, 7160.01, -4147.99, -101.55, 7160.91, -4143.27, -104.32, 7164.57],
        [-4143.27, -104.32, 7164.57, -4147.99, -101.55, 7160.91, -4148.27, -101.55, 7161.33],
        [-4148.27, -101.55, 7161.33, -4147.99, -101.55, 7160.91, -4156.5, -105.61, 7156],
        [-4156.5, -105.61, 7156, -4147.99, -101.55, 7160.91, -4147.19, -105.61, 7141.65],
        [-4147.99, -101.55, 7160.91, -4139.23, -101.55, 7147.41, -4147.19, -105.61, 7141.65],
        [-4139.23, -101.55, 7147.41, -4138.96, -101.55, 7146.99, -4147.19, -105.61, 7141.65]
      ]
    }],
    outline: [[-4140.46, 7159.32], [-4139.88, 7159.69], [-4134.08, 7150.75], [-4147.04, 7142.34], [-4155.8, 7155.85], [-4143.42, 7163.88]],
    balconies: [
      { on: [[-4139.88, 7159.69], [-4134.08, 7150.75]], s0: 0.5, s1: 10, floors: [-113.83, -111.14, -108.45], depth: 1.1, rail: 'carved' },
      { on: [[-4143.42, 7163.88], [-4140.46, 7159.32]], s0: 0.5, s1: 4.75, floors: [-113.83, -111.14, -108.45], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4139.88, 7159.69], [-4134.08, 7150.75]], s: 5.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4142.97, 7151.52, -100.65]]
  },
  {
    // A farmhouse at Zügenwaldstrasse 2 (two storeys) under a saddle roof (ridge −113.7; batch 0 of 11/1722/943, 118 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is
    // guessed: a whitewashed ground floor under dark logs, brown shutters, a carved balcony.
    id: 'w221134797', name: 'the farmhouse at Zügenwaldstrasse 2',
    exclude: [{ x: -4140.8, z: 7192.5, r: 3 }],
    floor: -125.28, storey: 3.12, base: -126.33, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -119.04, colour: C.logs },
    parts: [
      { ring: [[-4133.26, 7191.21], [-4143.15, 7185.2], [-4148.43, 7193.89], [-4138.57, 7199.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4146.66, -113.71, 7189.04, -4145.8, -113.71, 7189.57, -4143.48, -115.9, 7183.82],
        [-4145.8, -113.71, 7189.57, -4135.93, -113.71, 7195.57, -4143.48, -115.9, 7183.82],
        [-4143.48, -115.9, 7183.82, -4135.93, -113.71, 7195.57, -4131.88, -115.9, 7190.88],
        [-4131.88, -115.9, 7190.88, -4135.93, -113.71, 7195.57, -4135.08, -113.71, 7196.09],
        [-4135.08, -113.71, 7196.09, -4135.93, -113.71, 7195.57, -4138.24, -115.91, 7201.26],
        [-4135.93, -113.71, 7195.57, -4145.8, -113.71, 7189.57, -4138.24, -115.91, 7201.26],
        [-4138.24, -115.91, 7201.26, -4145.8, -113.71, 7189.57, -4149.81, -115.91, 7194.22],
        [-4145.8, -113.71, 7189.57, -4146.66, -113.71, 7189.04, -4149.81, -115.91, 7194.22]
      ]
    }],
    outline: [[-4133.26, 7191.21], [-4143.15, 7185.2], [-4148.43, 7193.89], [-4138.57, 7199.89]],
    balconies: [
      { on: [[-4138.57, 7199.89], [-4133.26, 7191.21]], s0: 0.5, s1: 4.5, floors: [-122.16], depth: 1.1, rail: 'carved' },
      { on: [[-4138.57, 7199.89], [-4133.26, 7191.21]], s0: 0.5, s1: 9.5, floors: [-119.04], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4138.57, 7199.89], [-4133.26, 7191.21]], s: 5.09, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4143.08, 7192.28, -112.81]]
  },
  {
    // A stable of 1850 at Sädelstrasse 4.1 and 4.2 under a wide saddle roof (ridge −44.2; batch 1 of 11/1722/946, 210 m²)
    // and the round silo of 3.2 m on its west (to −47.5; batch 0, which OpenStreetMap lacks). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot, hay and stable
    // doors and a silo of grey concrete are guessed after the farms of the Sädelstrasse on the slope west of Glaris (about
    // 1490–1510 m).
    id: 'w532042360', name: 'the stable at Sädelstrasse 4.1 and its silo',
    exclude: [{ x: -4128.5, z: 6866.3, r: 3 }, { x: -4136.5, z: 6870.6, r: 3 }],
    floor: -58.09, storey: 3.3, base: -59.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.79, colour: C.barn },
    winUpTo: -54.79,
    parts: [
      { ring: [[-4125.47, 6876.26], [-4119.12, 6862.91], [-4132.85, 6856.38], [-4138.02, 6867.26], [-4133.02, 6869.63], [-4134.19, 6872.11]], roof: 0 },
      { ring: [[-4135.02, 6870.09], [-4135.89, 6869.22], [-4137.11, 6869.22], [-4137.98, 6870.09], [-4137.98, 6871.31], [-4137.11, 6872.18], [-4135.89, 6872.18], [-4135.02, 6871.31]], top: -45.5, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4123.26, -44.2, 6860.11, -4123.59, -44.2, 6860.79, -4118.12, -45.97, 6862.56],
        [-4123.59, -44.2, 6860.79, -4129.93, -44.2, 6874.14, -4118.12, -45.97, 6862.56],
        [-4118.12, -45.97, 6862.56, -4129.93, -44.2, 6874.14, -4125.12, -45.97, 6877.26],
        [-4125.12, -45.97, 6877.26, -4129.93, -44.2, 6874.14, -4130.26, -44.2, 6874.82],
        [-4130.26, -44.2, 6874.82, -4129.93, -44.2, 6874.14, -4135.2, -46.01, 6872.47],
        [-4135.2, -46.01, 6872.47, -4129.93, -44.2, 6874.14, -4134.02, -46.01, 6869.99],
        [-4129.93, -44.2, 6874.14, -4123.59, -44.2, 6860.79, -4134.02, -46.01, 6869.99],
        [-4139.02, -47.85, 6867.61, -4134.02, -46.01, 6869.99, -4133.21, -47.85, 6855.38],
        [-4134.02, -46.01, 6869.99, -4123.59, -44.2, 6860.79, -4133.21, -47.85, 6855.38],
        [-4123.59, -44.2, 6860.79, -4123.26, -44.2, 6860.11, -4133.21, -47.85, 6855.38]
      ]
    }],
    outline: [[-4125.47, 6876.26], [-4119.12, 6862.91], [-4132.85, 6856.38], [-4138.02, 6867.26], [-4133.02, 6869.63], [-4134.19, 6872.11]],
    more: [{ id: 'w532042360', ring: [[-4135.02, 6870.09], [-4135.89, 6869.22], [-4137.11, 6869.22], [-4137.98, 6870.09], [-4137.98, 6871.31], [-4137.11, 6872.18], [-4135.89, 6872.18], [-4135.02, 6871.31]] }],
    doors: [
      { on: [[-4132.85, 6856.38], [-4138.02, 6867.26]], s: 6.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4119.12, 6862.91], [-4132.85, 6856.38]], s: 7.6, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 2006 at Zügenwaldstrasse 2.1 under a saddle roof (ridge −123.0; batch 1 of 11/1722/943, 36 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render and a grey
    // door are guessed.
    id: 'w221134806', name: 'the garage at Zügenwaldstrasse 2.1',
    exclude: [{ x: -4128.5, z: 7204.1, r: 3 }],
    floor: -130.71, storey: 2.95, base: -131.76, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -127.76,
    parts: [
      { ring: [[-4124.41, 7203.07], [-4129.53, 7200.01], [-4132.64, 7205.22], [-4127.52, 7208.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4123.38, -124.12, 7202.81, -4126.04, -122.96, 7205.79, -4125.39, -122.96, 7206.17],
        [-4125.39, -122.96, 7206.17, -4126.04, -122.96, 7205.79, -4127.27, -124.84, 7209.31],
        [-4127.27, -124.84, 7209.31, -4126.04, -122.96, 7205.79, -4133.67, -124.84, 7205.48],
        [-4126.04, -122.96, 7205.79, -4131.16, -122.96, 7202.73, -4133.67, -124.84, 7205.48],
        [-4133.67, -124.84, 7205.48, -4131.16, -122.96, 7202.73, -4131.8, -122.96, 7202.35],
        [-4131.8, -122.96, 7202.35, -4131.16, -122.96, 7202.73, -4129.79, -124.12, 7198.98],
        [-4131.16, -122.96, 7202.73, -4126.04, -122.96, 7205.79, -4129.79, -124.12, 7198.98],
        [-4126.04, -122.96, 7205.79, -4123.38, -124.12, 7202.81, -4129.79, -124.12, 7198.98]
      ]
    }],
    outline: [[-4124.41, 7203.07], [-4129.53, 7200.01], [-4132.64, 7205.22], [-4127.52, 7208.28]],
    doors: [
      { on: [[-4129.53, 7200.01], [-4132.64, 7205.22]], s: 3.03, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A farmhouse at Sädelstrasse 1 (two storeys) under a saddle roof (ridge −60.2; batch 2 of 11/1723/947, 143 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed
    // after the farms of the Sädelstrasse on the slope west of Glaris (about 1490–1510 m): a whitewashed ground floor
    // under dark logs, green shutters, a carved balcony to the valley.
    id: 'w532042359', name: 'the farmhouse at Sädelstrasse 1',
    exclude: [{ x: -4084.2, z: 6834.2, r: 3 }],
    floor: -72.19, storey: 3.22, base: -73.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -65.75, colour: C.logs },
    parts: [
      { ring: [[-4075.58, 6832.77], [-4089.07, 6826.91], [-4092.93, 6835.8], [-4079.44, 6841.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4090.97, -60.24, 6831.29, -4077.48, -60.24, 6837.15, -4089.33, -62.35, 6826.25],
        [-4089.33, -62.35, 6826.25, -4077.48, -60.24, 6837.15, -4074.92, -62.35, 6832.51],
        [-4074.92, -62.35, 6832.51, -4077.48, -60.24, 6837.15, -4077.02, -60.24, 6837.35],
        [-4077.02, -60.24, 6837.35, -4077.48, -60.24, 6837.15, -4079.18, -62.35, 6842.31],
        [-4079.18, -62.35, 6842.31, -4077.48, -60.24, 6837.15, -4093.59, -62.35, 6836.06],
        [-4077.48, -60.24, 6837.15, -4090.97, -60.24, 6831.29, -4093.59, -62.35, 6836.06],
        [-4093.59, -62.35, 6836.06, -4090.97, -60.24, 6831.29, -4091.43, -60.24, 6831.09],
        [-4090.97, -60.24, 6831.29, -4089.33, -62.35, 6826.25, -4091.43, -60.24, 6831.09]
      ]
    }],
    outline: [[-4075.58, 6832.77], [-4089.07, 6826.91], [-4092.93, 6835.8], [-4079.44, 6841.66]],
    balconies: [
      { on: [[-4079.44, 6841.66], [-4075.58, 6832.77]], s0: 0.5, s1: 9, floors: [-68.97, -65.75], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-4079.44, 6841.66], [-4075.58, 6832.77]], s: 4.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4081.7, 6834.33, -59.34]]
  },
  {
    // A barn of 1951 at Sädelstrasse 1.1 under a saddle roof (ridge −66.4; batch 3 of 11/1723/947, 40 m²); the low slab
    // the survey has against it (batches 0 and 1, 0.4 m over the ground) is taken out. No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w532042358', name: 'the barn at Sädelstrasse 1.1',
    exclude: [{ x: -4050.6, z: 6772.7, r: 3 }, { x: -4047, z: 6775.1, r: 3 }],
    floor: -75.95, storey: 2.65, base: -77, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -73.3, colour: C.barn },
    winUpTo: -73.3,
    parts: [
      { ring: [[-4049.61, 6777.1], [-4046.29, 6771.5], [-4051.64, 6768.33], [-4054.95, 6773.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4047.66, -66.39, 6773.81, -4053.01, -66.39, 6770.64, -4049.43, -68.16, 6777.79],
        [-4049.43, -68.16, 6777.79, -4053.01, -66.39, 6770.64, -4055.64, -68.16, 6774.11],
        [-4055.64, -68.16, 6774.11, -4053.01, -66.39, 6770.64, -4053.44, -66.39, 6770.39],
        [-4053.44, -66.39, 6770.39, -4053.01, -66.39, 6770.64, -4051.81, -68.16, 6767.65],
        [-4053.01, -66.39, 6770.64, -4047.66, -66.39, 6773.81, -4051.81, -68.16, 6767.65],
        [-4051.81, -68.16, 6767.65, -4047.66, -66.39, 6773.81, -4045.61, -68.16, 6771.33],
        [-4045.61, -68.16, 6771.33, -4047.66, -66.39, 6773.81, -4047.23, -66.39, 6774.07],
        [-4047.66, -66.39, 6773.81, -4049.43, -68.16, 6777.79, -4047.23, -66.39, 6774.07]
      ]
    }],
    outline: [[-4049.61, 6777.1], [-4046.29, 6771.5], [-4051.64, 6768.33], [-4054.95, 6773.93]],
    doors: [
      { on: [[-4051.64, 6768.33], [-4054.95, 6773.93]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4049.61, 6777.1], [-4046.29, 6771.5]], s: 3.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1969 at Landwasserstrasse 70.5 under a saddle roof (ridge −142.5; batch 2 of 11/1723/943, 60 m²); the slab
    // the survey has against its east side (batches 0 and 1, under the ground) is taken out. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards are
    // guessed.
    id: 'w599970599', name: 'the shed at Landwasserstrasse 70.5',
    exclude: [{ x: -4002.6, z: 7230.8, r: 3 }, { x: -3998.6, z: 7226, r: 3 }],
    floor: -150.71, storey: 3.16, base: -151.76, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -147.55, colour: C.larch },
    winUpTo: -147.55,
    parts: [
      { ring: [[-3997.09, 7230.76], [-4001.78, 7225.5], [-4008.25, 7230.73], [-4003.81, 7236.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3998.88, -142.54, 7227.62, -3999.46, -142.54, 7228.09, -3996.01, -144.34, 7230.84],
        [-3996.01, -144.34, 7230.84, -3999.46, -142.54, 7228.09, -4003.92, -144.34, 7237.26],
        [-3999.46, -142.54, 7228.09, -4006.05, -142.54, 7233.44, -4003.92, -144.34, 7237.26],
        [-4003.92, -144.34, 7237.26, -4006.05, -142.54, 7233.44, -4006.63, -142.54, 7233.91],
        [-4006.63, -142.54, 7233.91, -4006.05, -142.54, 7233.44, -4009.3, -144.34, 7230.62],
        [-4009.3, -144.34, 7230.62, -4006.05, -142.54, 7233.44, -4003.59, -144.34, 7225.99],
        [-4006.05, -142.54, 7233.44, -3999.46, -142.54, 7228.09, -4003.59, -144.34, 7225.99],
        [-4003.59, -144.34, 7225.99, -3999.46, -142.54, 7228.09, -4001.69, -144.33, 7224.48],
        [-3999.46, -142.54, 7228.09, -3998.88, -142.54, 7227.62, -4001.69, -144.33, 7224.48]
      ]
    }],
    outline: [[-3997.09, 7230.76], [-4001.78, 7225.5], [-4008.25, 7230.73], [-4003.81, 7236.21]],
    doors: [
      { on: [[-4008.25, 7230.73], [-4003.81, 7236.21]], s: 3.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4003.81, 7236.21], [-3997.09, 7230.76]], s: 4.33, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2012 at Ortolfistrasse 18b (two storeys over the slope) under a saddle roof (ridge −80.6; batch 2 of
    // 11/1723/952, 139 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards, dark frames and glass balconies are guessed after the new houses of flats of
    // 2009–2020 at the Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221132565', name: 'the house at Ortolfistrasse 18b',
    exclude: [{ x: -3980.8, z: 6241.6, r: 3 }],
    floor: -94.5, storey: 2.86, base: -95.55, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -85.92, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3973.02, 6244.32], [-3979.27, 6233.69], [-3988.02, 6238.84], [-3986.93, 6240.69], [-3988.64, 6241.69], [-3985.17, 6247.59], [-3983.46, 6246.58], [-3981.77, 6249.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3976.93, -80.63, 6247.78, -3977.44, -80.63, 6246.92, -3982.12, -82.4, 6250.84],
        [-3982.12, -82.4, 6250.84, -3977.44, -80.63, 6246.92, -3983.82, -82.4, 6247.95],
        [-3977.44, -80.63, 6246.92, -3983.69, -80.63, 6236.29, -3983.82, -82.4, 6247.95],
        [-3990.01, -82.99, 6241.34, -3985.53, -82.99, 6248.96, -3988.3, -82.4, 6240.33],
        [-3985.53, -82.99, 6248.96, -3983.82, -82.4, 6247.95, -3988.3, -82.4, 6240.33],
        [-3983.82, -82.4, 6247.95, -3983.69, -80.63, 6236.29, -3988.3, -82.4, 6240.33],
        [-3988.3, -82.4, 6240.33, -3983.69, -80.63, 6236.29, -3989.39, -82.4, 6238.48],
        [-3989.39, -82.4, 6238.48, -3983.69, -80.63, 6236.29, -3984.19, -80.63, 6235.43],
        [-3984.19, -80.63, 6235.43, -3983.69, -80.63, 6236.29, -3978.91, -82.62, 6232.33],
        [-3983.69, -80.63, 6236.29, -3977.44, -80.63, 6246.92, -3978.91, -82.62, 6232.33],
        [-3978.91, -82.62, 6232.33, -3977.44, -80.63, 6246.92, -3971.65, -82.62, 6244.68],
        [-3977.44, -80.63, 6246.92, -3976.93, -80.63, 6247.78, -3971.65, -82.62, 6244.68]
      ]
    }],
    outline: [[-3973.02, 6244.32], [-3979.27, 6233.69], [-3988.02, 6238.84], [-3986.93, 6240.69], [-3988.64, 6241.69], [-3985.17, 6247.59], [-3983.46, 6246.58], [-3981.77, 6249.47]],
    balconies: [
      { on: [[-3973.02, 6244.32], [-3979.27, 6233.69]], s0: 0.5, s1: 11, floors: [-91.64], depth: 1.7, rail: 'glass' },
      { on: [[-3973.02, 6244.32], [-3979.27, 6233.69]], s0: 0.5, s1: 11.75, floors: [-88.78, -85.92], depth: 1.7, rail: 'glass' },
      { on: [[-3981.77, 6249.47], [-3973.02, 6244.32]], s0: 0.5, s1: 9.5, floors: [-91.64, -88.78, -85.92], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3983.46, 6246.58], [-3981.77, 6249.47]], s: 1.67, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house at Ortolfistrasse 20 (three storeys) under a saddle roof (ridge −77.1; batch 3 of 11/1723/953, 99 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the houses of Glaris
    // along the Ortolfistrasse.
    id: 'w221131320', name: 'the house at Ortolfistrasse 20',
    exclude: [{ x: -3981.7, z: 6196.5, r: 3 }],
    floor: -89.63, storey: 2.65, base: -90.68, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -81.68, colour: C.larch },
    parts: [
      { ring: [[-3974.8, 6194.5], [-3981.6, 6189.39], [-3988.57, 6198.66], [-3981.77, 6203.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3986.38, -77.1, 6193.26, -3985.18, -77.1, 6194.16, -3981.9, -79.42, 6187.29],
        [-3981.9, -79.42, 6187.29, -3985.18, -77.1, 6194.16, -3972.7, -79.42, 6194.2],
        [-3985.18, -77.1, 6194.16, -3978.38, -77.1, 6199.27, -3972.7, -79.42, 6194.2],
        [-3972.7, -79.42, 6194.2, -3978.38, -77.1, 6199.27, -3977.18, -77.1, 6200.17],
        [-3977.18, -77.1, 6200.17, -3978.38, -77.1, 6199.27, -3981.47, -79.42, 6205.87],
        [-3981.47, -79.42, 6205.87, -3978.38, -77.1, 6199.27, -3990.67, -79.42, 6198.96],
        [-3978.38, -77.1, 6199.27, -3985.18, -77.1, 6194.16, -3990.67, -79.42, 6198.96],
        [-3985.18, -77.1, 6194.16, -3986.38, -77.1, 6193.26, -3990.67, -79.42, 6198.96]
      ]
    }],
    outline: [[-3974.8, 6194.5], [-3981.6, 6189.39], [-3988.57, 6198.66], [-3981.77, 6203.77]],
    balconies: [
      { on: [[-3981.77, 6203.77], [-3974.8, 6194.5]], s0: 7.5, s1: 11, floors: [-86.98], depth: 1.3, rail: 'timber' },
      { on: [[-3981.77, 6203.77], [-3974.8, 6194.5]], s0: 0.5, s1: 11, floors: [-84.33, -81.68], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3981.6, 6189.39], [-3988.57, 6198.66]], s: 5.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3983.7, 6196.4, -76.2]]
  },
  {
    // A house of 2012 at Ortolfistrasse 18c (three storeys) under a saddle roof (ridge −77.9; batch 5 of 11/1723/952, 125
    // m²) and the flat-roofed entrance on its east (−85.5; batch 3, 23 m²). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): greige render under larch boards, dark frames and glass balconies are
    // guessed after the new houses of flats of 2009–2020 at the Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221132557', name: 'the house at Ortolfistrasse 18c',
    exclude: [{ x: -3983.1, z: 6220.9, r: 3 }, { x: -3980.8, z: 6223.8, r: 3 }],
    floor: -91.05, storey: 3.2, base: -92.1, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -84.65, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3984.02, 6227.97], [-3989.46, 6227.32], [-3987.73, 6213.86], [-3976.87, 6214.78], [-3976.61, 6215.09], [-3977.38, 6219.38], [-3977.59, 6219.54]], roof: 0 },
      { ring: [[-3977.59, 6219.54], [-3982.68, 6223.15], [-3983.45, 6228.04], [-3984.02, 6227.97], [-3983.37, 6228.2], [-3977.82, 6223.63]], top: -85.49, colour: C.white }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3976.83, -80.38, 6214.82, -3987.73, -78.47, 6213.86, -3979.66, -78.44, 6221],
        [-3979.66, -78.44, 6221, -3987.73, -78.47, 6213.86, -3981.11, -77.93, 6222.03],
        [-3987.73, -78.47, 6213.86, -3987.76, -78.54, 6214.12, -3981.11, -77.93, 6222.03],
        [-3981.11, -77.93, 6222.03, -3987.76, -78.54, 6214.12, -3982.29, -78.54, 6222.87],
        [-3982.85, -78.91, 6224.27, -3982.29, -78.54, 6222.87, -3988.97, -80.98, 6227.38],
        [-3982.29, -78.54, 6222.87, -3987.76, -78.54, 6214.12, -3988.97, -80.98, 6227.38],
        [-3988.97, -80.98, 6227.38, -3987.76, -78.54, 6214.12, -3990.58, -81.52, 6228.19],
        [-3990.58, -81.52, 6228.19, -3987.76, -78.54, 6214.12, -3988.6, -78.54, 6212.78],
        [-3987.76, -78.54, 6214.12, -3987.73, -78.47, 6213.86, -3988.6, -78.54, 6212.78],
        [-3988.6, -78.54, 6212.78, -3987.73, -78.47, 6213.86, -3976.37, -80.69, 6213.82],
        [-3987.73, -78.47, 6213.86, -3976.83, -80.38, 6214.82, -3976.37, -80.69, 6213.82],
        [-3975.54, -80.69, 6214.8, -3976.37, -80.69, 6213.82, -3976.46, -79.7, 6219.96],
        [-3976.37, -80.69, 6213.82, -3976.83, -80.38, 6214.82, -3976.46, -79.7, 6219.96],
        [-3976.83, -80.38, 6214.82, -3979.66, -78.44, 6221, -3976.46, -79.7, 6219.96],
        [-3976.46, -79.7, 6219.96, -3979.66, -78.44, 6221, -3980.48, -77.87, 6222.81],
        [-3979.66, -78.44, 6221, -3981.11, -77.93, 6222.03, -3980.48, -77.87, 6222.81],
        [-3980.48, -77.87, 6222.81, -3981.11, -77.93, 6222.03, -3981.76, -78.54, 6223.72],
        [-3981.11, -77.93, 6222.03, -3982.29, -78.54, 6222.87, -3981.76, -78.54, 6223.72],
        [-3982.29, -78.54, 6222.87, -3982.85, -78.91, 6224.27, -3981.76, -78.54, 6223.72],
        [-3981.76, -78.54, 6223.72, -3982.85, -78.91, 6224.27, -3982.61, -81.02, 6229.15],
        [-3982.85, -78.91, 6224.27, -3988.97, -80.98, 6227.38, -3982.61, -81.02, 6229.15],
        [-3988.97, -80.98, 6227.38, -3990.58, -81.52, 6228.19, -3982.61, -81.02, 6229.15]
      ]
    }],
    steps: [
      [-3982.68, -78.68, 6223.15, -3982.68, -85.44, 6223.15, -3982.29, -78.54, 6222.87],
      [-3981.11, -77.93, 6222.03, -3982.29, -78.54, 6222.87, -3979.66, -78.44, 6221],
      [-3982.29, -78.54, 6222.87, -3982.68, -85.44, 6223.15, -3979.66, -78.44, 6221],
      [-3982.68, -85.44, 6223.15, -3977.59, -85.44, 6219.54, -3979.66, -78.44, 6221],
      [-3979.66, -78.44, 6221, -3977.59, -85.44, 6219.54, -3977.38, -79.48, 6219.38],
      [-3988.97, -80.98, 6227.38, -3984.02, -85.44, 6227.97, -3983.45, -80.63, 6228.04],
      [-3984.02, -85.44, 6227.97, -3983.45, -85.44, 6228.04, -3983.45, -80.63, 6228.04],
      [-3983.45, -85.44, 6228.04, -3982.77, -85.44, 6223.75, -3983.45, -80.63, 6228.04],
      [-3983.45, -80.63, 6228.04, -3982.77, -85.44, 6223.75, -3982.85, -78.91, 6224.27],
      [-3982.77, -85.44, 6223.75, -3982.77, -85.44, 6223.71, -3982.85, -78.91, 6224.27],
      [-3982.85, -78.91, 6224.27, -3982.77, -85.44, 6223.71, -3982.77, -78.8, 6223.71],
      [-3982.77, -85.44, 6223.71, -3982.68, -85.44, 6223.15, -3982.77, -78.8, 6223.71],
      [-3982.68, -85.44, 6223.15, -3982.68, -78.68, 6223.15, -3982.77, -78.8, 6223.71]
    ],
    outline: [[-3977.59, 6219.54], [-3977.38, 6219.38], [-3976.61, 6215.09], [-3976.87, 6214.78], [-3987.73, 6213.86], [-3989.46, 6227.32], [-3984.02, 6227.97], [-3983.37, 6228.2], [-3977.82, 6223.63]],
    cornice: { out: 0.25, thick: 0.22, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-3977.38, 6219.38], [-3976.61, 6215.09]], s0: 0.5, s1: 3.75, floors: [-87.85, -84.65], depth: 1.7, rail: 'glass' },
      { on: [[-3989.46, 6227.32], [-3984.02, 6227.97]], s0: 0.5, s1: 4.75, floors: [-87.85, -84.65], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3987.73, 6213.86], [-3989.46, 6227.32]], s: 6.79, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 2012 at Ortolfistrasse 18a (three storeys) under a saddle roof (ridge −83.8; batch 1 of 11/1723/952, 121
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white render
    // under larch boards, dark frames and glass balconies are guessed after the new houses of flats of 2009–2020 at the
    // Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221132558', name: 'the house at Ortolfistrasse 18a',
    exclude: [{ x: -3966.1, z: 6229.6, r: 3 }],
    floor: -96.19, storey: 2.65, base: -97.24, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -88.24, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3958.3, 6230.63], [-3966.4, 6221.83], [-3973.85, 6228.69], [-3965.75, 6237.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3975.26, -85.71, 6228.63, -3970.11, -83.83, 6225.25, -3970.79, -83.83, 6224.51],
        [-3970.79, -83.83, 6224.51, -3970.11, -83.83, 6225.25, -3966.34, -85.71, 6220.42],
        [-3966.34, -85.71, 6220.42, -3970.11, -83.83, 6225.25, -3956.89, -85.71, 6230.69],
        [-3970.11, -83.83, 6225.25, -3962.02, -83.83, 6234.05, -3956.89, -85.71, 6230.69],
        [-3956.89, -85.71, 6230.69, -3962.02, -83.83, 6234.05, -3961.34, -83.83, 6234.79],
        [-3961.34, -83.83, 6234.79, -3962.02, -83.83, 6234.05, -3965.81, -85.71, 6238.9],
        [-3962.02, -83.83, 6234.05, -3970.11, -83.83, 6225.25, -3965.81, -85.71, 6238.9],
        [-3970.11, -83.83, 6225.25, -3975.26, -85.71, 6228.63, -3965.81, -85.71, 6238.9]
      ]
    }],
    outline: [[-3958.3, 6230.63], [-3966.4, 6221.83], [-3973.85, 6228.69], [-3965.75, 6237.49]],
    balconies: [
      { on: [[-3965.75, 6237.49], [-3958.3, 6230.63]], s0: 0.5, s1: 9.5, floors: [-93.54, -90.89, -88.24], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3965.75, 6237.49], [-3958.3, 6230.63]], s: 5.06, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 2009 at Ortolfistrasse 18 (three storeys) under a saddle roof (ridge −81.8; batch 5 of
    // 11/1724/952, 89 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, dark frames and glass balconies are guessed after the new houses of
    // flats of 2009–2020 at the Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221132554', name: 'the house of flats at Ortolfistrasse 18',
    exclude: [{ x: -3958.1, z: 6213.6, r: 3 }],
    floor: -94.57, storey: 2.65, base: -95.62, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -86.62, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3951.52, 6214.54], [-3958.4, 6206.99], [-3964.81, 6212.82], [-3957.93, 6220.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3954.2, -81.83, 6218.33, -3954.87, -81.83, 6217.59, -3958, -84.49, 6221.79],
        [-3958, -84.49, 6221.79, -3954.87, -81.83, 6217.59, -3966.22, -84.49, 6212.76],
        [-3954.87, -81.83, 6217.59, -3961.75, -81.83, 6210.04, -3966.22, -84.49, 6212.76],
        [-3966.22, -84.49, 6212.76, -3961.75, -81.83, 6210.04, -3962.42, -81.83, 6209.3],
        [-3962.42, -81.83, 6209.3, -3961.75, -81.83, 6210.04, -3958.33, -84.49, 6205.58],
        [-3958.33, -84.49, 6205.58, -3961.75, -81.83, 6210.04, -3950.11, -84.49, 6214.61],
        [-3961.75, -81.83, 6210.04, -3954.87, -81.83, 6217.59, -3950.11, -84.49, 6214.61],
        [-3954.87, -81.83, 6217.59, -3954.2, -81.83, 6218.33, -3950.11, -84.49, 6214.61]
      ]
    }],
    outline: [[-3951.52, 6214.54], [-3958.4, 6206.99], [-3964.81, 6212.82], [-3957.93, 6220.37]],
    balconies: [
      { on: [[-3951.52, 6214.54], [-3958.4, 6206.99]], s0: 0.5, s1: 4.75, floors: [-91.92], depth: 1.7, rail: 'glass' },
      { on: [[-3951.52, 6214.54], [-3958.4, 6206.99]], s0: 0.5, s1: 9.5, floors: [-89.27, -86.62], depth: 1.7, rail: 'glass' },
      { on: [[-3957.93, 6220.37], [-3951.52, 6214.54]], s0: 4.25, s1: 8, floors: [-91.92], depth: 1.7, rail: 'glass' },
      { on: [[-3957.93, 6220.37], [-3951.52, 6214.54]], s0: 0.5, s1: 8, floors: [-89.27, -86.62], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3957.93, 6220.37], [-3951.52, 6214.54]], s: 4.33, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A farmhouse at Landwasserstrasse 70 (three storeys) under saddle roofs (ridges −120.2 and −119.5; batches 1 and 0 of
    // 11/1723/948, 199 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed after the farms and the works by the Landwasser at the Landwasserstrasse south of Glaris: a
    // whitewashed ground floor under dark logs, green shutters, a carved balcony.
    id: 'w221134813', name: 'the farmhouse at Landwasserstrasse 70',
    exclude: [{ x: -3950.4, z: 6740.7, r: 3 }, { x: -3957.5, z: 6746.2, r: 3 }],
    floor: -130.88, storey: 3.29, base: -131.93, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -127.59, colour: C.logs },
    parts: [
      { ring: [[-3957.32, 6742.74], [-3952.45, 6732.16], [-3946.43, 6734.92], [-3947.79, 6737.88], [-3943.47, 6739.87], [-3947.78, 6749.24], [-3952.43, 6747.11]], roof: 0 },
      { ring: [[-3956.38, 6740.71], [-3957.84, 6740.04], [-3961.96, 6749.02], [-3954.82, 6752.3], [-3952.31, 6746.83]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3942.48, -122.82, 6739.5, -3945.62, -120.19, 6744.56, -3944.94, -120.19, 6744.87],
        [-3944.94, -120.19, 6744.87, -3945.62, -120.19, 6744.56, -3947.41, -122.73, 6750.24],
        [-3952.75, -122.73, 6747.79, -3947.41, -122.73, 6750.24, -3952.43, -122.41, 6747.11],
        [-3952.43, -122.41, 6747.11, -3947.41, -122.73, 6750.24, -3952.31, -122.28, 6746.83],
        [-3947.41, -122.73, 6750.24, -3945.62, -120.19, 6744.56, -3952.31, -122.28, 6746.83],
        [-3952.31, -122.28, 6746.83, -3945.62, -120.19, 6744.56, -3954.02, -120.62, 6741.8],
        [-3945.62, -120.19, 6744.56, -3955.97, -120.19, 6739.8, -3954.02, -120.62, 6741.8],
        [-3954.02, -120.62, 6741.8, -3955.97, -120.19, 6739.8, -3954.41, -120.62, 6741.62],
        [-3954.41, -120.62, 6741.62, -3955.97, -120.19, 6739.8, -3957.32, -121.58, 6742.74],
        [-3958.32, -121.91, 6743.13, -3957.32, -121.58, 6742.74, -3956.65, -120.19, 6739.49],
        [-3957.32, -121.58, 6742.74, -3955.97, -120.19, 6739.8, -3956.65, -120.19, 6739.49],
        [-3956.65, -120.19, 6739.49, -3955.97, -120.19, 6739.8, -3952.82, -124.28, 6731.16],
        [-3945.44, -124.28, 6734.55, -3952.82, -124.28, 6731.16, -3946.8, -122.82, 6737.51],
        [-3952.82, -124.28, 6731.16, -3955.97, -120.19, 6739.8, -3946.8, -122.82, 6737.51],
        [-3955.97, -120.19, 6739.8, -3945.62, -120.19, 6744.56, -3946.8, -122.82, 6737.51],
        [-3945.62, -120.19, 6744.56, -3942.48, -122.82, 6739.5, -3946.8, -122.82, 6737.51]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3958.34, -119.49, 6750.69, -3954.21, -119.49, 6741.71, -3957.32, -120.55, 6742.74],
        [-3957.32, -120.55, 6742.74, -3954.21, -119.49, 6741.71, -3954.41, -119.59, 6741.62],
        [-3954.41, -119.59, 6741.62, -3954.21, -119.49, 6741.71, -3954.12, -119.49, 6741.51],
        [-3954.12, -119.49, 6741.51, -3954.21, -119.49, 6741.71, -3954.02, -119.59, 6741.8],
        [-3954.02, -119.59, 6741.8, -3954.21, -119.49, 6741.71, -3952.31, -121.25, 6746.83],
        [-3954.21, -119.49, 6741.71, -3958.34, -119.49, 6750.69, -3952.31, -121.25, 6746.83],
        [-3952.31, -121.25, 6746.83, -3958.34, -119.49, 6750.69, -3952.17, -121.38, 6747.23],
        [-3951.52, -121.7, 6747.52, -3952.17, -121.38, 6747.23, -3954.33, -121.7, 6753.63],
        [-3952.17, -121.38, 6747.23, -3958.34, -119.49, 6750.69, -3954.33, -121.7, 6753.63],
        [-3954.33, -121.7, 6753.63, -3958.34, -119.49, 6750.69, -3958.76, -119.49, 6751.6],
        [-3958.76, -119.49, 6751.6, -3958.34, -119.49, 6750.69, -3963.29, -121.7, 6749.51],
        [-3958.34, -119.49, 6750.69, -3957.32, -120.55, 6742.74, -3963.29, -121.7, 6749.51],
        [-3963.29, -121.7, 6749.51, -3957.32, -120.55, 6742.74, -3958.33, -121.7, 6738.72],
        [-3957.32, -120.55, 6742.74, -3956.38, -120.55, 6740.71, -3958.33, -121.7, 6738.72],
        [-3956.38, -120.55, 6740.71, -3955.97, -120.55, 6739.81, -3958.33, -121.7, 6738.72]
      ]
    }],
    steps: [
      [-3954.21, -119.49, 6741.71, -3954.02, -119.59, 6741.8, -3954.41, -119.59, 6741.62]
    ],
    outline: [[-3952.43, 6747.11], [-3947.78, 6749.24], [-3943.47, 6739.87], [-3947.79, 6737.88], [-3946.43, 6734.92], [-3952.45, 6732.16], [-3956.38, 6740.71], [-3957.84, 6740.04], [-3961.96, 6749.02], [-3954.82, 6752.3]],
    balconies: [
      { on: [[-3947.78, 6749.24], [-3943.47, 6739.87]], s0: 0.5, s1: 9.75, floors: [-127.59], depth: 1.1, rail: 'carved' },
      { on: [[-3947.78, 6749.24], [-3943.47, 6739.87]], s0: 1.5, s1: 8.75, floors: [-124.3], depth: 1.1, rail: 'carved' },
      { on: [[-3954.82, 6752.3], [-3952.31, 6746.83]], s0: 0.5, s1: 5.5, floors: [-127.59, -124.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3947.78, 6749.24], [-3943.47, 6739.87]], s: 5.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3948.66, 6742.17, -119.29]]
  },
  {
    // A house of 2020 at Ortolfistrasse 14a (three storeys) under a saddle roof (ridge −78.6; batch 22 of 11/1724/953, 190
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // larch boards, dark frames and glass balconies are guessed after the new houses of flats of 2009–2020 at the
    // Ortolfistrasse (white render, larch, glass balconies).
    id: 'w1117784101', name: 'the house at Ortolfistrasse 14a',
    exclude: [{ x: -3944.8, z: 6198.3, r: 3 }],
    floor: -94.09, storey: 3.01, base: -95.14, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -85.06, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3935.04, 6199.57], [-3945.29, 6188.52], [-3954.55, 6197.1], [-3944.3, 6208.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3935.04, -81.68, 6199.57, -3945.29, -81.68, 6188.52, -3939.82, -78.58, 6203.99],
        [-3945.29, -81.68, 6188.52, -3950.07, -78.58, 6192.94, -3939.82, -78.58, 6203.99],
        [-3950.07, -78.58, 6192.94, -3954.55, -81.68, 6197.1, -3939.82, -78.58, 6203.99],
        [-3939.82, -78.58, 6203.99, -3954.55, -81.68, 6197.1, -3944.3, -81.68, 6208.15]
      ]
    }],
    outline: [[-3935.04, 6199.57], [-3945.29, 6188.52], [-3954.55, 6197.1], [-3944.3, 6208.15]],
    balconies: [
      { on: [[-3944.3, 6208.15], [-3935.04, 6199.57]], s0: 0.5, s1: 12, floors: [-91.08, -88.07, -85.06], depth: 1.7, rail: 'glass' },
      { on: [[-3944.3, 6208.15], [-3935.04, 6199.57]], s0: 4.25, s1: 8, floors: [-82.05], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3944.3, 6208.15], [-3935.04, 6199.57]], s: 6.31, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1850 at Landwasserstrasse 70.3 under a saddle roof (ridge −124.4; batch 1 of 11/1724/947, 184 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms and the works by the Landwasser at the Landwasserstrasse south of Glaris.
    id: 'w221134821', name: 'the barn at Landwasserstrasse 70.3',
    exclude: [{ x: -3943.5, z: 6790.7, r: 3 }],
    floor: -138.64, storey: 2.83, base: -139.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -135.81, colour: C.barn },
    winUpTo: -135.81,
    parts: [
      { ring: [[-3935.53, 6784.86], [-3942.4, 6800.89], [-3950.12, 6797.57], [-3949.32, 6795.7], [-3951.55, 6794.75], [-3945.47, 6780.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3947.5, -124.44, 6799.24, -3947.3, -124.44, 6798.78, -3950.78, -126.09, 6797.84],
        [-3950.78, -126.09, 6797.84, -3947.3, -124.44, 6798.78, -3949.98, -126.09, 6795.97],
        [-3947.3, -124.44, 6798.78, -3940.42, -124.44, 6782.76, -3949.98, -126.09, 6795.97],
        [-3952.2, -127.2, 6795.01, -3949.98, -126.09, 6795.97, -3945.74, -127.2, 6779.93],
        [-3949.98, -126.09, 6795.97, -3940.42, -124.44, 6782.76, -3945.74, -127.2, 6779.93],
        [-3945.74, -127.2, 6779.93, -3940.42, -124.44, 6782.76, -3940.23, -124.44, 6782.3],
        [-3940.23, -124.44, 6782.3, -3940.42, -124.44, 6782.76, -3934.87, -126.65, 6784.6],
        [-3940.42, -124.44, 6782.76, -3947.3, -124.44, 6798.78, -3934.87, -126.65, 6784.6],
        [-3934.87, -126.65, 6784.6, -3947.3, -124.44, 6798.78, -3942.14, -126.65, 6801.54],
        [-3947.3, -124.44, 6798.78, -3947.5, -124.44, 6799.24, -3942.14, -126.65, 6801.54]
      ]
    }],
    outline: [[-3935.53, 6784.86], [-3942.4, 6800.89], [-3950.12, 6797.57], [-3949.32, 6795.7], [-3951.55, 6794.75], [-3945.47, 6780.59]],
    doors: [
      { on: [[-3945.47, 6780.59], [-3951.55, 6794.75]], s: 7.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3942.4, 6800.89], [-3935.53, 6784.86]], s: 8.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 2012 at Ortolfistrasse 16a (two storeys over a garage storey) under a saddle roof (ridge −86.4;
    // batch 1 of 11/1724/952, 249 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): light grey render under larch boards, dark frames and glass balconies are guessed after the new houses of
    // flats of 2009–2020 at the Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221132563', name: 'the house of flats at Ortolfistrasse 16a',
    exclude: [{ x: -3928.4, z: 6215.1, r: 3 }],
    floor: -98.37, storey: 2.83, base: -99.42, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -92.71, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3919.31, 6220.27], [-3919.32, 6207.21], [-3933.93, 6207.22], [-3933.81, 6211.15], [-3937.56, 6211.15], [-3937.55, 6220.06], [-3933.36, 6220.06], [-3933.36, 6223.14], [-3924.28, 6223.13], [-3924.29, 6220.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3923.52, -88.15, 6223.88, -3928.85, -86.44, 6223.14, -3928.85, -86.44, 6223.88],
        [-3928.85, -86.44, 6223.88, -3928.85, -86.44, 6223.14, -3934.11, -88.04, 6223.89],
        [-3934.11, -88.04, 6223.89, -3928.85, -86.44, 6223.14, -3934.11, -88.04, 6220.81],
        [-3938.31, -89.31, 6210.4, -3938.3, -89.31, 6220.81, -3934.59, -88.18, 6210.39],
        [-3938.3, -89.31, 6220.81, -3934.11, -88.04, 6220.81, -3934.59, -88.18, 6210.39],
        [-3934.11, -88.04, 6220.81, -3928.85, -86.44, 6223.14, -3934.59, -88.18, 6210.39],
        [-3928.85, -86.44, 6223.14, -3928.86, -86.44, 6207.22, -3934.59, -88.18, 6210.39],
        [-3934.59, -88.18, 6210.39, -3928.86, -86.44, 6207.22, -3934.7, -88.21, 6206.47],
        [-3934.7, -88.21, 6206.47, -3928.86, -86.44, 6207.22, -3928.86, -86.44, 6206.47],
        [-3928.86, -86.44, 6206.47, -3928.86, -86.44, 6207.22, -3918.57, -89.75, 6206.47],
        [-3918.56, -89.75, 6221.02, -3918.57, -89.75, 6206.47, -3923.54, -88.15, 6221.02],
        [-3918.57, -89.75, 6206.47, -3928.86, -86.44, 6207.22, -3923.54, -88.15, 6221.02],
        [-3928.86, -86.44, 6207.22, -3928.85, -86.44, 6223.14, -3923.54, -88.15, 6221.02],
        [-3928.85, -86.44, 6223.14, -3923.52, -88.15, 6223.88, -3923.54, -88.15, 6221.02]
      ]
    }],
    outline: [[-3919.31, 6220.27], [-3919.32, 6207.21], [-3933.93, 6207.22], [-3933.81, 6211.15], [-3937.56, 6211.15], [-3937.55, 6220.06], [-3933.36, 6220.06], [-3933.36, 6223.14], [-3924.28, 6223.13], [-3924.29, 6220.27]],
    balconies: [
      { on: [[-3937.55, 6220.06], [-3933.36, 6220.06]], s0: 0.5, s1: 3.5, floors: [-95.54, -92.71], depth: 1.7, rail: 'glass' },
      { on: [[-3933.36, 6223.14], [-3924.28, 6223.13]], s0: 0.5, s1: 8.5, floors: [-95.54, -92.71], depth: 1.7, rail: 'glass' },
      { on: [[-3933.36, 6223.14], [-3924.28, 6223.13]], s0: 1.5, s1: 7.5, floors: [-89.88], depth: 1.7, rail: 'glass' },
      { on: [[-3924.29, 6220.27], [-3919.31, 6220.27]], s0: 0.5, s1: 4.25, floors: [-92.71], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3924.29, 6220.27], [-3919.31, 6220.27]], s: 2.49, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[-3924.29, 6220.27], [-3919.31, 6220.27]], s: 1.25, w: 1.89, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-3924.29, 6220.27], [-3919.31, 6220.27]], s: 3.74, w: 1.89, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A stable of 1951 at Landwasserstrasse 70.1 under a wide saddle roof (ridge −121.7; batch 1 of 11/1724/948, 252 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // dark boards, hay and stable doors are guessed.
    id: 'w221134808', name: 'the stable at Landwasserstrasse 70.1',
    exclude: [{ x: -3926.7, z: 6717.3, r: 3 }],
    floor: -135.61, storey: 2.98, base: -136.66, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -132.63, colour: C.barn },
    winUpTo: -132.63,
    parts: [
      { ring: [[-3916.17, 6711.39], [-3929.34, 6705.89], [-3937.13, 6724.54], [-3926.85, 6728.83], [-3922.32, 6717.98], [-3919.43, 6719.19]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3926.45, -125.05, 6729.81, -3932.05, -121.72, 6726.66, -3932.33, -121.72, 6727.35],
        [-3932.33, -121.72, 6727.35, -3932.05, -121.72, 6726.66, -3938.11, -125.03, 6724.94],
        [-3932.05, -121.72, 6726.66, -3924.26, -121.72, 6708.01, -3938.11, -125.03, 6724.94],
        [-3938.11, -125.03, 6724.94, -3924.26, -121.72, 6708.01, -3929.75, -125.03, 6704.91],
        [-3929.75, -125.03, 6704.91, -3924.26, -121.72, 6708.01, -3923.97, -121.72, 6707.32],
        [-3923.97, -121.72, 6707.32, -3924.26, -121.72, 6708.01, -3915.19, -126.69, 6710.99],
        [-3919.03, -126.69, 6720.17, -3915.19, -126.69, 6710.99, -3921.92, -125.05, 6718.96],
        [-3915.19, -126.69, 6710.99, -3924.26, -121.72, 6708.01, -3921.92, -125.05, 6718.96],
        [-3924.26, -121.72, 6708.01, -3932.05, -121.72, 6726.66, -3921.92, -125.05, 6718.96],
        [-3932.05, -121.72, 6726.66, -3926.45, -125.05, 6729.81, -3921.92, -125.05, 6718.96]
      ]
    }],
    outline: [[-3916.17, 6711.39], [-3929.34, 6705.89], [-3937.13, 6724.54], [-3926.85, 6728.83], [-3922.32, 6717.98], [-3919.43, 6719.19]],
    doors: [
      { on: [[-3919.43, 6719.19], [-3916.17, 6711.39]], s: 4.23, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3929.34, 6705.89], [-3937.13, 6724.54]], s: 10.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Landwasserstrasse 70.2 under a saddle roof (ridge −122.1; batch 0 of 11/1724/949, 34 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w599970600', name: 'the barn at Landwasserstrasse 70.2',
    exclude: [{ x: -3913.1, z: 6534.3, r: 3 }],
    floor: -131.22, storey: 2.65, base: -132.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -128.57, colour: C.barn },
    winUpTo: -128.57,
    parts: [
      { ring: [[-3910.29, 6531.46], [-3916.21, 6531.39], [-3915.88, 6537.29], [-3910.32, 6537.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3909.56, -122.09, 6534.5, -3910.3, -122.09, 6534.49, -3909.58, -123.5, 6538.12],
        [-3909.58, -123.5, 6538.12, -3910.3, -122.09, 6534.49, -3916.59, -123.5, 6538.04],
        [-3910.3, -122.09, 6534.49, -3916.04, -122.09, 6534.42, -3916.59, -123.5, 6538.04],
        [-3916.59, -123.5, 6538.04, -3916.04, -122.09, 6534.42, -3916.79, -122.09, 6534.41],
        [-3916.79, -122.09, 6534.41, -3916.04, -122.09, 6534.42, -3917, -123.5, 6530.63],
        [-3917, -123.5, 6530.63, -3916.04, -122.09, 6534.42, -3909.54, -123.5, 6530.72],
        [-3916.04, -122.09, 6534.42, -3910.3, -122.09, 6534.49, -3909.54, -123.5, 6530.72],
        [-3910.3, -122.09, 6534.49, -3909.56, -122.09, 6534.5, -3909.54, -123.5, 6530.72]
      ]
    }],
    outline: [[-3910.29, 6531.46], [-3916.21, 6531.39], [-3915.88, 6537.29], [-3910.32, 6537.36]],
    doors: [
      { on: [[-3915.88, 6537.29], [-3910.32, 6537.36]], s: 2.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Ortolfistrasse 14 (two storeys) under a saddle roof (ridge −80.8; batch 6 of 11/1724/953, 138
    // m²) and its stable under the lower roof on the south-west (batch 2, 83 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a Walser house is guessed after the houses of Glaris along the
    // Ortolfistrasse: a whitewashed ground floor under dark logs, green shutters, a carved balcony; the stable of dark
    // boards over a rubble foot.
    id: 'w221131315', name: 'the farmhouse at Ortolfistrasse 14',
    exclude: [{ x: -3916.5, z: 6186.5, r: 3 }, { x: -3911.2, z: 6192.8, r: 3 }],
    floor: -95.42, storey: 3.01, base: -96.47, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -86.39, colour: C.logs },
    parts: [
      { ring: [[-3924.68, 6188.06], [-3917.24, 6178.19], [-3908.33, 6184.91], [-3915.77, 6194.78]], roof: 0 },
      { ring: [[-3909.39, 6186.32], [-3904.42, 6190.07], [-3910.95, 6198.73], [-3918.13, 6193.32], [-3917.97, 6193.12]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3906.93, -83.34, 6184.72, -3912.61, -80.82, 6190.59, -3911.81, -80.82, 6191.19],
        [-3911.81, -80.82, 6191.19, -3912.61, -80.82, 6190.59, -3915.58, -82.48, 6196.18],
        [-3915.58, -82.48, 6196.18, -3912.61, -80.82, 6190.59, -3926.09, -82.48, 6188.25],
        [-3912.61, -80.82, 6190.59, -3921.52, -80.82, 6183.87, -3926.09, -82.48, 6188.25],
        [-3926.09, -82.48, 6188.25, -3921.52, -80.82, 6183.87, -3922.32, -80.82, 6183.26],
        [-3922.32, -80.82, 6183.26, -3921.52, -80.82, 6183.87, -3917.43, -83.34, 6176.79],
        [-3921.52, -80.82, 6183.87, -3912.61, -80.82, 6190.59, -3917.43, -83.34, 6176.79],
        [-3912.61, -80.82, 6190.59, -3906.93, -83.34, 6184.72, -3917.43, -83.34, 6176.79]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3908.94, -85.52, 6185.72, -3909.39, -85.22, 6186.32, -3903.37, -85.52, 6189.93],
        [-3909.39, -85.22, 6186.32, -3907.64, -83.08, 6194.34, -3903.37, -85.52, 6189.93],
        [-3903.37, -85.52, 6189.93, -3907.64, -83.08, 6194.34, -3907.04, -83.08, 6194.79],
        [-3907.04, -83.08, 6194.79, -3907.64, -83.08, 6194.34, -3910.81, -84.85, 6199.78],
        [-3918.57, -84.57, 6192.67, -3919.18, -84.85, 6193.47, -3917.97, -84.57, 6193.12],
        [-3917.97, -84.57, 6193.12, -3919.18, -84.85, 6193.47, -3915.77, -84.57, 6194.78],
        [-3919.18, -84.85, 6193.47, -3910.81, -84.85, 6199.78, -3915.77, -84.57, 6194.78],
        [-3910.81, -84.85, 6199.78, -3907.64, -83.08, 6194.34, -3915.77, -84.57, 6194.78],
        [-3915.77, -84.57, 6194.78, -3907.64, -83.08, 6194.34, -3912.61, -83.08, 6190.59],
        [-3907.64, -83.08, 6194.34, -3909.39, -85.22, 6186.32, -3912.61, -83.08, 6190.59]
      ]
    }],
    outline: [[-3909.39, 6186.32], [-3908.33, 6184.91], [-3917.24, 6178.19], [-3924.68, 6188.06], [-3917.97, 6193.12], [-3918.13, 6193.32], [-3910.95, 6198.73], [-3904.42, 6190.07]],
    doors: [
      { on: [[-3910.95, 6198.73], [-3904.42, 6190.07]], s: 5.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3908.45, 6192.6, -82.18]]
  },
  {
    // A house of flats of 2011 at Ortolfistrasse 16 (two storeys over the slope) under saddle roofs (ridges −88.6 and
    // −87.4; batches 4 and 0 of 11/1724/952, 223 m²). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): off-white render under larch boards, dark frames and glass balconies are guessed after the
    // new houses of flats of 2009–2020 at the Ortolfistrasse (white render, larch, glass balconies).
    id: 'w221131322', name: 'the house of flats at Ortolfistrasse 16',
    exclude: [{ x: -3902.4, z: 6229.4, r: 3 }, { x: -3902.5, z: 6221.1, r: 3 }],
    floor: -101.86, storey: 3.3, base: -102.91, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -95.26, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-3907.83, 6221], [-3912.09, 6227.24], [-3907.91, 6230.09], [-3909.83, 6232.91], [-3902.16, 6238.14], [-3900.29, 6235.4], [-3896.5, 6237.99], [-3892.61, 6232.29], [-3899.94, 6226.33]], roof: 0 },
      { ring: [[-3908.03, 6220.85], [-3905.08, 6216.52], [-3897, 6222.03], [-3899.94, 6226.33]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3903.92, -90.07, 6223.66, -3903.76, -89.84, 6224.68, -3903.33, -89.84, 6224.06],
        [-3903.76, -89.84, 6224.68, -3900.06, -88.61, 6226.24, -3903.33, -89.84, 6224.06],
        [-3903.33, -89.84, 6224.06, -3900.06, -88.61, 6226.24, -3903.3, -89.84, 6224.02],
        [-3902.74, -89.84, 6223.19, -3903.3, -89.84, 6224.02, -3899.49, -88.61, 6225.41],
        [-3903.3, -89.84, 6224.02, -3900.06, -88.61, 6226.24, -3899.49, -88.61, 6225.41],
        [-3899.49, -88.61, 6225.41, -3900.06, -88.61, 6226.24, -3891.26, -91.9, 6232.09],
        [-3896.24, -91.9, 6239.38, -3891.26, -91.9, 6232.09, -3900.03, -90.47, 6236.79],
        [-3891.26, -91.9, 6232.09, -3900.06, -88.61, 6226.24, -3900.03, -90.47, 6236.79],
        [-3900.06, -88.61, 6226.24, -3906.27, -88.61, 6235.34, -3900.03, -90.47, 6236.79],
        [-3900.03, -90.47, 6236.79, -3906.27, -88.61, 6235.34, -3901.9, -90.47, 6239.53],
        [-3901.9, -90.47, 6239.53, -3906.27, -88.61, 6235.34, -3906.83, -88.61, 6236.16],
        [-3906.83, -88.61, 6236.16, -3906.27, -88.61, 6235.34, -3911.22, -90.27, 6233.17],
        [-3911.22, -90.27, 6233.17, -3906.27, -88.61, 6235.34, -3909.3, -90.28, 6230.35],
        [-3906.27, -88.61, 6235.34, -3900.06, -88.61, 6226.24, -3909.3, -90.28, 6230.35],
        [-3900.06, -88.61, 6226.24, -3903.76, -89.84, 6224.68, -3909.3, -90.28, 6230.35],
        [-3903.76, -89.84, 6224.68, -3903.77, -89.85, 6224.67, -3909.3, -90.28, 6230.35],
        [-3909.3, -90.28, 6230.35, -3903.77, -89.85, 6224.67, -3913.48, -91.86, 6227.5],
        [-3903.77, -89.85, 6224.67, -3903.92, -90.07, 6223.66, -3913.48, -91.86, 6227.5],
        [-3913.48, -91.86, 6227.5, -3903.92, -90.07, 6223.66, -3908.06, -91.86, 6219.56],
        [-3904.16, -90.38, 6222.22, -3908.06, -91.86, 6219.56, -3903.94, -90.08, 6223.59],
        [-3908.06, -91.86, 6219.56, -3903.92, -90.07, 6223.66, -3903.94, -90.08, 6223.59]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3899.36, -89.42, 6226.81, -3895.96, -89.39, 6221.83, -3899.79, -89.19, 6226.46],
        [-3904.16, -87.92, 6222.22, -3902.74, -87.38, 6223.19, -3900.38, -87.38, 6219.73],
        [-3899.79, -89.19, 6226.46, -3900.38, -87.38, 6219.73, -3899.94, -89.11, 6226.33],
        [-3899.94, -89.11, 6226.33, -3900.38, -87.38, 6219.73, -3900.06, -89.04, 6226.23],
        [-3900.06, -89.04, 6226.23, -3900.38, -87.38, 6219.73, -3900.09, -89.03, 6226.21],
        [-3900.38, -87.38, 6219.73, -3902.74, -87.38, 6223.19, -3900.09, -89.03, 6226.21],
        [-3900.09, -89.03, 6226.21, -3902.74, -87.38, 6223.19, -3903.3, -87.38, 6224.02],
        [-3903.33, -87.38, 6224.06, -3903.3, -87.38, 6224.02, -3903.92, -87.61, 6223.66],
        [-3903.92, -87.61, 6223.66, -3903.3, -87.38, 6224.02, -3903.94, -87.62, 6223.59],
        [-3903.3, -87.38, 6224.02, -3902.74, -87.38, 6223.19, -3903.94, -87.62, 6223.59],
        [-3902.74, -87.38, 6223.19, -3904.16, -87.92, 6222.22, -3903.94, -87.62, 6223.59],
        [-3903.94, -87.62, 6223.59, -3904.16, -87.92, 6222.22, -3907.8, -89.1, 6220.95],
        [-3908.25, -89.11, 6221.62, -3907.85, -89.1, 6221.02, -3909.08, -89.43, 6221.05],
        [-3907.85, -89.1, 6221.02, -3907.83, -89.1, 6221, -3909.08, -89.43, 6221.05],
        [-3907.83, -89.1, 6221, -3907.8, -89.1, 6220.95, -3909.08, -89.43, 6221.05],
        [-3909.08, -89.43, 6221.05, -3907.8, -89.1, 6220.95, -3905.27, -89.39, 6215.48],
        [-3907.8, -89.1, 6220.95, -3904.16, -87.92, 6222.22, -3905.27, -89.39, 6215.48],
        [-3904.16, -87.92, 6222.22, -3900.38, -87.38, 6219.73, -3905.27, -89.39, 6215.48],
        [-3905.27, -89.39, 6215.48, -3900.38, -87.38, 6219.73, -3899.95, -87.38, 6219.11],
        [-3900.38, -87.38, 6219.73, -3899.79, -89.19, 6226.46, -3899.95, -87.38, 6219.11],
        [-3899.79, -89.19, 6226.46, -3895.96, -89.39, 6221.83, -3899.95, -87.38, 6219.11]
      ]
    }],
    outline: [[-3907.83, 6221], [-3912.09, 6227.24], [-3907.91, 6230.09], [-3909.83, 6232.91], [-3902.16, 6238.14], [-3900.29, 6235.4], [-3896.5, 6237.99], [-3892.61, 6232.29], [-3899.94, 6226.33], [-3897, 6222.03], [-3905.08, 6216.52], [-3908.03, 6220.85]],
    balconies: [
      { on: [[-3912.09, 6227.24], [-3907.91, 6230.09]], s0: 0.5, s1: 4.5, floors: [-95.26], depth: 1.7, rail: 'glass' },
      { on: [[-3909.83, 6232.91], [-3902.16, 6238.14]], s0: 0.5, s1: 8.75, floors: [-98.56, -95.26], depth: 1.7, rail: 'glass' },
      { on: [[-3909.83, 6232.91], [-3902.16, 6238.14]], s0: 1.5, s1: 7, floors: [-91.96], depth: 1.7, rail: 'glass' },
      { on: [[-3900.29, 6235.4], [-3896.5, 6237.99]], s0: 0.5, s1: 4, floors: [-98.56, -95.26], depth: 1.7, rail: 'glass' },
      { on: [[-3896.5, 6237.99], [-3892.61, 6232.29]], s0: 0.5, s1: 6.25, floors: [-98.56, -95.26], depth: 1.7, rail: 'glass' },
      { on: [[-3899.94, 6226.33], [-3897, 6222.03]], s0: 0.5, s1: 4.5, floors: [-95.26, -91.96], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-3912.09, 6227.24], [-3907.91, 6230.09]], s: 2.53, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The power station of Glaris (Kraftwerk Glaris, Landwasserstrasse 68; three storeys in the register): the flat-roofed
    // machine hall by the Landwasser (to −125.6; batch 3 of 11/1724/948, 290 m², 12 m high). Web photographs from
    // searching for it (not sure: an aerial view of a white flat-roofed hall with a switchyard by the river and the road,
    // and a winter view of a hall with a row of tall windows by a basin) suggest the look: off-white render, two rows of
    // tall windows, a grey eaves slab and a wide door for the machines. The rest is guessed.
    id: 'w221134810', name: 'the power station of Glaris (Kraftwerk Glaris, Landwasserstrasse 68)',
    exclude: [{ x: -3897.3, z: 6739.8, r: 3 }],
    floor: -137.84, storey: 5.6, base: -138.89, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1.25, plinth: 0.35,
    parts: [
      { ring: [[-3895.47, 6748.23], [-3897.65, 6752.43], [-3907.61, 6747.26], [-3897.23, 6727.27], [-3887.27, 6732.44], [-3889.46, 6736.66], [-3886.9, 6737.99], [-3892.91, 6749.56]], top: -125.56 }
    ],
    roofs: [],
    outline: [[-3895.47, 6748.23], [-3897.65, 6752.43], [-3907.61, 6747.26], [-3897.23, 6727.27], [-3887.27, 6732.44], [-3889.46, 6736.66], [-3886.9, 6737.99], [-3892.91, 6749.56]],
    cornice: { out: 0.35, thick: 0.35, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3897.23, 6727.27], [-3907.61, 6747.26]], s: 11.26, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-3897.23, 6727.27], [-3907.61, 6747.26]], s: 18.02, w: 3.4, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Ortolfistrasse 8 (three storeys) under a saddle roof (ridge −88.7; batch 8 of 11/1724/953, 53 m²) and the
    // wider part under the lower roof on its east (ridge −91.3; batch 18, 128 m²). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): white render under a top storey of dark logs, green shutters
    // and timber balconies are guessed after the houses of Glaris along the Ortolfistrasse.
    id: 'w221131305', name: 'the house at Ortolfistrasse 8',
    exclude: [{ x: -3880.1, z: 6206.9, r: 3 }, { x: -3889.7, z: 6205.8, r: 3 }],
    floor: -101.73, storey: 2.76, base: -102.78, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -96.21, colour: C.logs },
    parts: [
      { ring: [[-3886.34, 6200.31], [-3886.16, 6199.85], [-3872.96, 6205.01], [-3876.5, 6214.07], [-3887.64, 6209.72]], roof: 0 },
      { ring: [[-3886.34, 6200.31], [-3888.82, 6199.34], [-3893.16, 6210.43], [-3888.61, 6212.21], [-3885.82, 6205.08]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3874.22, -91.26, 6209.62, -3874.69, -91.26, 6209.43, -3876.22, -93.26, 6214.72],
        [-3874.69, -91.26, 6209.43, -3884.89, -91.26, 6205.44, -3876.22, -93.26, 6214.72],
        [-3887.82, -93.26, 6210.18, -3876.22, -93.26, 6214.72, -3887.64, -93.07, 6209.72],
        [-3876.22, -93.26, 6214.72, -3884.89, -91.26, 6205.44, -3887.64, -93.07, 6209.72],
        [-3887.64, -93.07, 6209.72, -3884.89, -91.26, 6205.44, -3885.82, -91.26, 6205.08],
        [-3887.89, -91.26, 6204.27, -3885.82, -91.26, 6205.08, -3886.34, -92.88, 6200.31],
        [-3886.8, -92.88, 6200.13, -3886.34, -92.88, 6200.31, -3886.44, -93.26, 6199.2],
        [-3886.44, -93.26, 6199.2, -3886.34, -92.88, 6200.31, -3882.98, -93.26, 6200.55],
        [-3886.34, -92.88, 6200.31, -3885.82, -91.26, 6205.08, -3882.98, -93.26, 6200.55],
        [-3885.82, -91.26, 6205.08, -3884.89, -91.26, 6205.44, -3882.98, -93.26, 6200.55],
        [-3884.89, -91.26, 6205.44, -3874.69, -91.26, 6209.43, -3882.98, -93.26, 6200.55],
        [-3882.98, -93.26, 6200.55, -3874.69, -91.26, 6209.43, -3872.31, -93.26, 6204.72],
        [-3874.69, -91.26, 6209.43, -3874.22, -91.26, 6209.62, -3872.31, -93.26, 6204.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3886.44, -91.43, 6199.2, -3889.39, -91.43, 6198.05, -3886.8, -91.05, 6200.13],
        [-3886.34, -91.05, 6200.31, -3886.8, -91.05, 6200.13, -3887.89, -89.43, 6204.27],
        [-3886.8, -91.05, 6200.13, -3889.39, -91.43, 6198.05, -3887.89, -89.43, 6204.27],
        [-3889.39, -91.43, 6198.05, -3892.03, -88.67, 6204.81, -3887.89, -89.43, 6204.27],
        [-3892.03, -88.67, 6204.81, -3891.1, -88.67, 6205.17, -3887.89, -89.43, 6204.27],
        [-3891.1, -88.67, 6205.17, -3886.55, -88.67, 6206.95, -3887.89, -89.43, 6204.27],
        [-3887.89, -89.43, 6204.27, -3886.55, -88.67, 6206.95, -3885.82, -89.43, 6205.08],
        [-3884.89, -89.43, 6205.44, -3885.82, -89.43, 6205.08, -3885.62, -88.67, 6207.31],
        [-3885.82, -89.43, 6205.08, -3886.55, -88.67, 6206.95, -3885.62, -88.67, 6207.31],
        [-3885.62, -88.67, 6207.31, -3886.55, -88.67, 6206.95, -3888.04, -90.99, 6213.5],
        [-3888.04, -90.99, 6213.5, -3886.55, -88.67, 6206.95, -3894.46, -90.99, 6211],
        [-3886.55, -88.67, 6206.95, -3891.1, -88.67, 6205.17, -3894.46, -90.99, 6211],
        [-3891.1, -88.67, 6205.17, -3892.03, -88.67, 6204.81, -3894.46, -90.99, 6211]
      ]
    }],
    outline: [[-3887.64, 6209.72], [-3876.5, 6214.07], [-3872.96, 6205.01], [-3886.16, 6199.85], [-3886.34, 6200.31], [-3888.82, 6199.34], [-3893.16, 6210.43], [-3888.61, 6212.21]],
    balconies: [
      { on: [[-3876.5, 6214.07], [-3872.96, 6205.01]], s0: 0.5, s1: 9, floors: [-98.97, -96.21], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3876.5, 6214.07], [-3872.96, 6205.01]], s: 4.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3878.68, 6206.91, -90.36]]
  },
  {
    // Haus Altein at Ortolfistrasse 6 (four storeys) under a saddle roof (ridge −91.5; batch 3 of 11/1724/952, 146 m²) and
    // the entrance's annex on its west (batch 2, 16 m²). No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name found other houses): off-white render under a top storey of larch boards, brown shutters and
    // timber balconies storey by storey to the valley are guessed after the houses of Glaris along the Ortolfistrasse.
    id: 'w221131296', name: 'Haus Altein',
    exclude: [{ x: -3880.8, z: 6240, r: 3 }, { x: -3884.8, z: 6233.3, r: 3 }],
    floor: -104.92, storey: 2.65, base: -105.97, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -96.97, colour: C.larch },
    parts: [
      { ring: [[-3883.38, 6231.87], [-3873.11, 6236.27], [-3878.24, 6248.27], [-3888.52, 6243.87]], roof: 0 },
      { ring: [[-3883.38, 6231.87], [-3886.36, 6230.6], [-3888.35, 6235.23], [-3885.36, 6236.5]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3875.94, -91.55, 6242.89, -3886.21, -91.55, 6238.49, -3877.72, -94.31, 6249.58],
        [-3877.72, -94.31, 6249.58, -3886.21, -91.55, 6238.49, -3889.83, -94.31, 6244.39],
        [-3889.83, -94.31, 6244.39, -3886.21, -91.55, 6238.49, -3887.13, -91.55, 6238.09],
        [-3887.13, -91.55, 6238.09, -3886.21, -91.55, 6238.49, -3883.91, -94.76, 6230.56],
        [-3883.91, -94.76, 6230.56, -3886.21, -91.55, 6238.49, -3871.79, -94.76, 6235.75],
        [-3886.21, -91.55, 6238.49, -3875.94, -91.55, 6242.89, -3871.79, -94.76, 6235.75],
        [-3871.79, -94.76, 6235.75, -3875.94, -91.55, 6242.89, -3875.02, -91.55, 6243.28],
        [-3875.94, -91.55, 6242.89, -3877.72, -94.31, 6249.58, -3875.02, -91.55, 6243.28]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3884.58, -93.37, 6234.68, -3887.57, -93.37, 6233.41, -3885.36, -94.47, 6236.5],
        [-3885.76, -95.03, 6237.42, -3885.36, -94.47, 6236.5, -3889.66, -95.03, 6235.75],
        [-3885.36, -94.47, 6236.5, -3887.57, -93.37, 6233.41, -3889.66, -95.03, 6235.75],
        [-3889.66, -95.03, 6235.75, -3887.57, -93.37, 6233.41, -3888.48, -93.37, 6233.01],
        [-3888.48, -93.37, 6233.01, -3887.57, -93.37, 6233.41, -3886.89, -95.03, 6229.28],
        [-3880.34, -94.62, 6233.18, -3879.94, -95.03, 6232.26, -3883.38, -94.62, 6231.87],
        [-3879.94, -95.03, 6232.26, -3886.89, -95.03, 6229.28, -3883.38, -94.62, 6231.87],
        [-3886.89, -95.03, 6229.28, -3887.57, -93.37, 6233.41, -3883.38, -94.62, 6231.87],
        [-3887.57, -93.37, 6233.41, -3884.58, -93.37, 6234.68, -3883.38, -94.62, 6231.87]
      ]
    }],
    outline: [[-3888.52, 6243.87], [-3878.24, 6248.27], [-3873.11, 6236.27], [-3886.36, 6230.6], [-3888.35, 6235.23], [-3885.36, 6236.5]],
    balconies: [
      { on: [[-3878.24, 6248.27], [-3873.11, 6236.27]], s0: 0.5, s1: 12.5, floors: [-102.27, -99.62, -96.97], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3878.24, 6248.27], [-3873.11, 6236.27]], s: 6.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3885.59, 6233.27, -92.47]]
  },
  {
    // A flat-roofed building of 1985 at Landwasserstrasse 68a (two storeys) beside the power station (to −129.3; batch 0
    // of 11/1724/948, 153 m², which holds the power station's east corner). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): light grey render, dark frames and a grey eaves slab like the power
    // station's are guessed.
    id: 'w1531360694', name: 'the house at Landwasserstrasse 68a',
    exclude: [{ x: -3883.6, z: 6740, r: 3 }],
    floor: -138.19, storey: 2.86, base: -139.24, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3882.51, 6743.42], [-3888.64, 6740.24], [-3887.58, 6738.2], [-3890.14, 6736.87], [-3887.95, 6732.65], [-3892.85, 6730.11], [-3892.62, 6729.67], [-3874.73, 6738.96], [-3875.76, 6750.35], [-3882.99, 6749.64]], top: -129.32 }
    ],
    roofs: [],
    outline: [[-3882.51, 6743.42], [-3888.64, 6740.24], [-3887.58, 6738.2], [-3890.14, 6736.87], [-3887.95, 6732.65], [-3892.85, 6730.11], [-3892.62, 6729.67], [-3874.73, 6738.96], [-3875.76, 6750.35], [-3882.99, 6749.64]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3874.73, 6738.96], [-3892.62, 6729.67]], s: 10.08, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A flat-roofed hall without an address in the register south of the power station (to −129.8; batch 2 of 11/1724/948,
    // 122 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white
    // render, a row of windows, a wide door and a grey eaves slab like the power station's are guessed.
    id: 'w1531360693', name: 'the power station\'s low hall (no address)',
    exclude: [{ x: -3880.4, z: 6730, r: 3 }],
    floor: -138.22, storey: 2.72, base: -139.27, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-3873.94, 6731.98], [-3877.19, 6738.24], [-3886.73, 6733.29], [-3880.7, 6721.68], [-3874.36, 6724.97], [-3875.92, 6727.97], [-3874.87, 6728.51], [-3876.09, 6730.86]], top: -129.75 }
    ],
    roofs: [],
    outline: [[-3873.94, 6731.98], [-3877.19, 6738.24], [-3886.73, 6733.29], [-3880.7, 6721.68], [-3874.36, 6724.97], [-3875.92, 6727.97], [-3874.87, 6728.51], [-3876.09, 6730.86]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-3880.7, 6721.68], [-3886.73, 6733.29]], s: 2.62, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-3880.7, 6721.68], [-3886.73, 6733.29]], s: 6.54, w: 3.4, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The church of St. Nikolaus at Glaris (Ortolfistrasse 4; its tower's foot of about 1300): the nave under a saddle
    // roof (ridge −88.0; batch 12 of 11/1724/953, 86 m²) and the tower on its east (batch 27, its spire to −75.8); the
    // survey's slab before the west gable (batches 1 and 5, 0.8 m over the ground: the forecourt) is taken out. Web
    // photographs of the church of Glaris (searching for St. Nikolaus Glaris; sure: the white tower east of the nave with
    // its clock and the green bell-cast spire, the nave's grey metal roof, the porch on the west gable, the white
    // churchyard wall with its grey capping) show it: white render, a few tall windows, the door in the west, the spire of
    // green copper (an extra mesh of js/ortolfistrasse.js over the surveyed spire), the belfry's louvres dark. Taken from
    // them; the porch, the clock and the windows' exact places are left out.
    id: 'w221132561', name: 'the church of St. Nikolaus at Glaris (Ortolfistrasse 4)',
    exclude: [{ x: -3849.4, z: 6195.6, r: 3 }, { x: -3856.2, z: 6195.8, r: 3 }, { x: -3863.5, z: 6195.6, r: 3 }],
    floor: -102.84, storey: 5.2, base: -103.89, colour: C.white, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    parts: [
      { ring: [[-3846.89, 6198.7], [-3850.82, 6199.36], [-3853.35, 6196.29], [-3851.96, 6192.56], [-3848.03, 6191.9], [-3845.5, 6194.97]], roof: 0, closed: true, timber: 'none' },
      { ring: [[-3851.5, 6191.26], [-3861.39, 6191.71], [-3861, 6200.4], [-3851.11, 6199.95]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3845.5, -85.2, 6194.97, -3849.43, -75.83, 6195.63, -3846.89, -85.2, 6198.7],
        [-3846.89, -85.2, 6198.7, -3849.43, -75.83, 6195.63, -3850.82, -85.2, 6199.36],
        [-3850.82, -85.2, 6199.36, -3849.43, -75.83, 6195.63, -3853.35, -85.2, 6196.29],
        [-3853.35, -85.2, 6196.29, -3849.43, -75.83, 6195.63, -3851.96, -85.2, 6192.56],
        [-3851.96, -85.2, 6192.56, -3849.43, -75.83, 6195.63, -3848.03, -85.21, 6191.9],
        [-3849.43, -75.83, 6195.63, -3845.5, -85.2, 6194.97, -3848.03, -85.21, 6191.9],
        [-3845.5, -85.2, 6194.97, -3846.89, -85.2, 6198.7, -3844.93, -86.56, 6194.87],
        [-3844.93, -86.56, 6194.87, -3846.89, -85.2, 6198.7, -3846.52, -86.56, 6199.14],
        [-3846.89, -85.2, 6198.7, -3850.82, -85.2, 6199.36, -3846.52, -86.56, 6199.14],
        [-3846.52, -86.56, 6199.14, -3850.82, -85.2, 6199.36, -3851.02, -86.56, 6199.9],
        [-3851.02, -86.56, 6199.9, -3850.82, -85.2, 6199.36, -3853.92, -86.56, 6196.38],
        [-3850.82, -85.2, 6199.36, -3853.35, -85.2, 6196.29, -3853.92, -86.56, 6196.38],
        [-3853.92, -86.56, 6196.38, -3853.35, -85.2, 6196.29, -3852.33, -86.56, 6192.11],
        [-3853.35, -85.2, 6196.29, -3851.96, -85.2, 6192.56, -3852.33, -86.56, 6192.11],
        [-3851.96, -85.2, 6192.56, -3848.03, -85.21, 6191.9, -3852.33, -86.56, 6192.11],
        [-3852.33, -86.56, 6192.11, -3848.03, -85.21, 6191.9, -3847.83, -86.56, 6191.36],
        [-3848.03, -85.21, 6191.9, -3845.5, -85.2, 6194.97, -3847.83, -86.56, 6191.36],
        [-3845.5, -85.2, 6194.97, -3844.93, -86.56, 6194.87, -3847.83, -86.56, 6191.36]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3861.71, -91.87, 6201.19, -3861.19, -87.99, 6196.04, -3861.94, -87.99, 6196.07],
        [-3861.94, -87.99, 6196.07, -3861.19, -87.99, 6196.04, -3862.17, -91.87, 6190.99],
        [-3850.7, -90.44, 6192.35, -3850.79, -91.87, 6190.48, -3851.45, -90.37, 6192.47],
        [-3851.45, -90.37, 6192.47, -3850.79, -91.87, 6190.48, -3851.96, -90.33, 6192.56],
        [-3850.79, -91.87, 6190.48, -3862.17, -91.87, 6190.99, -3851.96, -90.33, 6192.56],
        [-3862.17, -91.87, 6190.99, -3861.19, -87.99, 6196.04, -3851.96, -90.33, 6192.56],
        [-3851.96, -90.33, 6192.56, -3861.19, -87.99, 6196.04, -3853.12, -87.99, 6195.67],
        [-3853.12, -87.99, 6195.67, -3861.19, -87.99, 6196.04, -3853.35, -88.45, 6196.29],
        [-3861.19, -87.99, 6196.04, -3861.71, -91.87, 6201.19, -3853.35, -88.45, 6196.29],
        [-3853.35, -88.45, 6196.29, -3861.71, -91.87, 6201.19, -3851.61, -90.11, 6198.4],
        [-3851.61, -90.11, 6198.4, -3861.71, -91.87, 6201.19, -3851.15, -90.54, 6198.95],
        [-3861.71, -91.87, 6201.19, -3850.32, -91.87, 6200.67, -3851.15, -90.54, 6198.95],
        [-3851.15, -90.54, 6198.95, -3850.32, -91.87, 6200.67, -3850.82, -90.86, 6199.36],
        [-3850.82, -90.86, 6199.36, -3850.32, -91.87, 6200.67, -3850.39, -90.82, 6199.29]
      ]
    }],
    outline: [[-3851.5, 6191.26], [-3861.39, 6191.71], [-3861, 6200.4], [-3851.11, 6199.95], [-3851.15, 6198.95], [-3850.82, 6199.36], [-3846.89, 6198.7], [-3845.5, 6194.97], [-3848.03, 6191.9], [-3851.45, 6192.47]],
    doors: [
      { on: [[-3861.39, 6191.71], [-3861, 6200.4]], s: 4.35, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A barn of 1850 at Landwasserstrasse 66.6 under a saddle roof (ridge −124.2; batch 1 of 11/1724/949, 68 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w221134803', name: 'the barn at Landwasserstrasse 66.6',
    exclude: [{ x: -3846.5, z: 6616.8, r: 3 }],
    floor: -133.42, storey: 2.65, base: -134.47, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -130.77, colour: C.barn },
    winUpTo: -130.77,
    parts: [
      { ring: [[-3851.9, 6613.24], [-3851.83, 6619.57], [-3841.05, 6620.5], [-3841.17, 6614.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3840.61, -124.19, 6616.97, -3841.11, -124.19, 6616.93, -3840.54, -125.85, 6621.04],
        [-3840.54, -125.85, 6621.04, -3841.11, -124.19, 6616.93, -3852.33, -125.85, 6620.02],
        [-3841.11, -124.19, 6616.93, -3851.87, -124.19, 6616, -3852.33, -125.85, 6620.02],
        [-3852.33, -125.85, 6620.02, -3851.87, -124.19, 6616, -3852.37, -124.19, 6615.96],
        [-3852.37, -124.19, 6615.96, -3851.87, -124.19, 6616, -3852.41, -125.85, 6612.69],
        [-3852.41, -125.85, 6612.69, -3851.87, -124.19, 6616, -3840.67, -125.85, 6613.7],
        [-3851.87, -124.19, 6616, -3841.11, -124.19, 6616.93, -3840.67, -125.85, 6613.7],
        [-3841.11, -124.19, 6616.93, -3840.61, -124.19, 6616.97, -3840.67, -125.85, 6613.7]
      ]
    }],
    outline: [[-3851.9, 6613.24], [-3851.83, 6619.57], [-3841.05, 6620.5], [-3841.17, 6614.16]],
    doors: [
      { on: [[-3841.05, 6620.5], [-3841.17, 6614.16]], s: 3.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3851.83, 6619.57], [-3841.05, 6620.5]], s: 5.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house of 1983 at Landwasserstrasse 66c and 66.3 under a saddle roof (ridge −115.2; batch 5 of 11/1724/951,
    // 62 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under larch boards, brown shutters and a timber balcony to the valley are guessed after the farms of the
    // Büdemjistrasse east of the Landwasser.
    id: 'w599970617', name: 'the house at Landwasserstrasse 66c',
    exclude: [{ x: -3804.5, z: 6332.8, r: 3 }],
    floor: -123.38, storey: 2.94, base: -124.43, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -120.44, colour: C.larch },
    parts: [
      { ring: [[-3799.41, 6330.38], [-3808.03, 6326.02], [-3809.89, 6329.69], [-3804.45, 6332.45], [-3807.3, 6338.08], [-3804.12, 6339.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3800.87, -115.2, 6335.48, -3801.76, -115.2, 6335.03, -3803.68, -117.52, 6341.03],
        [-3801.76, -115.2, 6335.03, -3804.94, -115.2, 6333.42, -3803.68, -117.52, 6341.03],
        [-3803.68, -117.52, 6341.03, -3804.94, -115.2, 6333.42, -3808.65, -117.52, 6338.52],
        [-3808.65, -117.52, 6338.52, -3804.94, -115.2, 6333.42, -3805.84, -115.2, 6332.97],
        [-3805.84, -115.2, 6332.97, -3804.94, -115.2, 6333.42, -3805.8, -115.23, 6332.89],
        [-3804.94, -115.2, 6333.42, -3801.76, -115.2, 6335.03, -3805.8, -115.23, 6332.89],
        [-3801.76, -115.2, 6335.03, -3800.87, -115.2, 6335.48, -3805.8, -115.23, 6332.89],
        [-3811.24, -115.23, 6330.14, -3805.8, -115.23, 6332.89, -3808.47, -117.3, 6324.68],
        [-3808.47, -117.3, 6324.68, -3805.8, -115.23, 6332.89, -3798.07, -117.3, 6329.94],
        [-3805.8, -115.23, 6332.89, -3800.87, -115.2, 6335.48, -3798.07, -117.3, 6329.94]
      ]
    }],
    outline: [[-3799.41, 6330.38], [-3808.03, 6326.02], [-3809.89, 6329.69], [-3804.45, 6332.45], [-3807.3, 6338.08], [-3804.12, 6339.69]],
    balconies: [
      { on: [[-3808.03, 6326.02], [-3809.89, 6329.69]], s0: 0.5, s1: 3.5, floors: [-120.44], depth: 1.3, rail: 'timber' },
      { on: [[-3809.89, 6329.69], [-3804.45, 6332.45]], s0: 0.5, s1: 4.25, floors: [-120.44], depth: 1.3, rail: 'timber' },
      { on: [[-3804.45, 6332.45], [-3807.3, 6338.08]], s0: 2.75, s1: 5.75, floors: [-120.44], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3804.12, 6339.69], [-3799.41, 6330.38]], s: 5.22, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3804.09, 6332.81, -114.3]]
  },
  {
    // The Alte Mühle, the old mill at Büdemjistrasse 2 (two storeys) under two saddle roofs (ridges −105.3 and −104.1;
    // batches 4 and 1 of 11/1724/951, 183 m²) and the lean-to on its east (batch 1 of 11/1725/951, 26 m², which
    // OpenStreetMap lacks). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // found other houses): (a Gasthaus Mühle of white render and green shutters among them, not this one): white render
    // with green shutters under larch gables, a lean-to of dark boards, are guessed.
    id: 'w221132556', name: 'the Alte Mühle (Büdemjistrasse 2)',
    exclude: [{ x: -3790.6, z: 6408, r: 3 }, { x: -3794.8, z: 6418, r: 3 }, { x: -3785.5, z: 6402.3, r: 3 }],
    floor: -116.15, storey: 2.77, base: -117.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -107.54, colour: C.larch },
    parts: [
      { ring: [[-3796.88, 6411.49], [-3795.72, 6410.17], [-3796.02, 6409.91], [-3793.98, 6407.57], [-3794.95, 6406.72], [-3789.92, 6400.96], [-3783.7, 6406.39], [-3791.92, 6415.82]], roof: 0 },
      { ring: [[-3787.82, 6419.4], [-3792.48, 6424.74], [-3801.73, 6416.67], [-3797.07, 6411.33]], roof: 1 },
      { ring: [[-3781.7, 6403.21], [-3784.14, 6406.01], [-3789.42, 6401.4], [-3786.98, 6398.61]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3791.17, -107.05, 6416.47, -3782.29, -107.05, 6406.29, -3791.92, -106.65, 6415.82],
        [-3782.29, -107.05, 6406.29, -3786.26, -105.28, 6404.15, -3791.92, -106.65, 6415.82],
        [-3786.26, -105.28, 6404.15, -3794.42, -105.28, 6413.5, -3791.92, -106.65, 6415.82],
        [-3791.92, -106.65, 6415.82, -3794.42, -105.28, 6413.5, -3794.49, -105.28, 6413.58],
        [-3794.49, -105.28, 6413.58, -3794.42, -105.28, 6413.5, -3796.88, -106.71, 6411.49],
        [-3798.22, -106.83, 6412.65, -3797.07, -106.83, 6411.33, -3798.79, -107.17, 6412.16],
        [-3798.79, -107.17, 6412.16, -3797.07, -106.83, 6411.33, -3797.14, -107.17, 6410.27],
        [-3797.07, -106.83, 6411.33, -3796.88, -106.71, 6411.49, -3797.14, -107.17, 6410.27],
        [-3797.44, -107.34, 6410.01, -3797.14, -107.17, 6410.27, -3795.39, -107.34, 6407.66],
        [-3797.14, -107.17, 6410.27, -3796.88, -106.71, 6411.49, -3795.39, -107.34, 6407.66],
        [-3796.88, -106.71, 6411.49, -3794.42, -105.28, 6413.5, -3795.39, -107.34, 6407.66],
        [-3794.42, -105.28, 6413.5, -3786.26, -105.28, 6404.15, -3795.39, -107.34, 6407.66],
        [-3796.36, -107.93, 6406.81, -3795.39, -107.34, 6407.66, -3790.02, -107.93, 6399.55],
        [-3795.39, -107.34, 6407.66, -3786.26, -105.28, 6404.15, -3790.02, -107.93, 6399.55],
        [-3790.02, -107.93, 6399.55, -3786.26, -105.28, 6404.15, -3785.61, -105.28, 6403.4],
        [-3786.26, -105.28, 6404.15, -3782.29, -107.05, 6406.29, -3785.61, -105.28, 6403.4]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3790.08, -104.07, 6421.98, -3799.33, -104.07, 6413.92, -3802.79, -105.51, 6416.75],
        [-3802.79, -105.51, 6416.75, -3799.33, -104.07, 6413.92, -3799.89, -104.07, 6413.42],
        [-3799.89, -104.07, 6413.42, -3799.33, -104.07, 6413.92, -3797.14, -105.51, 6410.27],
        [-3794.36, -105.51, 6412.69, -3797.14, -105.51, 6410.27, -3794.42, -105.29, 6413.5],
        [-3797.14, -105.51, 6410.27, -3799.33, -104.07, 6413.92, -3794.42, -105.29, 6413.5],
        [-3799.33, -104.07, 6413.92, -3790.08, -104.07, 6421.98, -3794.42, -105.29, 6413.5],
        [-3794.42, -105.29, 6413.5, -3790.08, -104.07, 6421.98, -3793.58, -105.51, 6413.38],
        [-3793.58, -105.51, 6413.38, -3790.08, -104.07, 6421.98, -3786.76, -105.51, 6419.32],
        [-3786.76, -105.51, 6419.32, -3790.08, -104.07, 6421.98, -3789.51, -104.07, 6422.48],
        [-3789.51, -104.07, 6422.48, -3790.08, -104.07, 6421.98, -3792.41, -105.51, 6425.8],
        [-3790.08, -104.07, 6421.98, -3802.79, -105.51, 6416.75, -3792.41, -105.51, 6425.8]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3784.14, -109.76, 6406.01, -3781.7, -110.25, 6403.21, -3789.42, -109.76, 6401.4],
        [-3781.7, -110.25, 6403.21, -3786.98, -110.25, 6398.61, -3789.42, -109.76, 6401.4]
      ]
    }],
    outline: [[-3791.92, 6415.82], [-3783.7, 6406.39], [-3784.14, 6406.01], [-3781.7, 6403.21], [-3786.98, 6398.61], [-3789.42, 6401.4], [-3789.92, 6400.96], [-3794.95, 6406.72], [-3793.98, 6407.57], [-3796.02, 6409.91], [-3795.72, 6410.17], [-3796.88, 6411.49], [-3797.07, 6411.33], [-3801.73, 6416.67], [-3792.48, 6424.74], [-3787.82, 6419.4]],
    balconies: [
      { on: [[-3789.92, 6400.96], [-3794.95, 6406.72]], s0: 0.5, s1: 7, floors: [-113.38, -110.61], depth: 1.3, rail: 'timber' },
      { on: [[-3797.07, 6411.33], [-3801.73, 6416.67]], s0: 0.5, s1: 6.5, floors: [-113.38, -110.61, -107.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3793.98, 6407.57], [-3796.02, 6409.91]], s: 1.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3790.7, 6410.61, -104.38]]
  },
  {
    // A barn of 1900 at Büdemjistrasse 2.1 under a saddle roof (ridge −103.8; batch 7 of 11/1725/950, 47 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed after the farms of the Büdemjistrasse east of the Landwasser.
    id: 'w965237042', name: 'the barn at Büdemjistrasse 2.1',
    exclude: [{ x: -3779.3, z: 6436.2, r: 3 }],
    floor: -111.1, storey: 2.77, base: -112.15, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -108.33, colour: C.barn },
    winUpTo: -108.33,
    parts: [
      { ring: [[-3776.36, 6441.17], [-3775.18, 6434.46], [-3778.95, 6431.27], [-3783.39, 6436.52], [-3777.68, 6441.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3781.7, -103.83, 6433.75, -3781.32, -103.83, 6434.08, -3779.01, -105.38, 6430.57],
        [-3779.01, -105.38, 6430.57, -3781.32, -103.83, 6434.08, -3774.64, -105.38, 6434.26],
        [-3781.32, -103.83, 6434.08, -3775.88, -103.83, 6438.67, -3774.64, -105.38, 6434.26],
        [-3774.64, -105.38, 6434.26, -3775.88, -103.83, 6438.67, -3775.43, -103.83, 6439.04],
        [-3775.43, -103.83, 6439.04, -3775.88, -103.83, 6438.67, -3775.94, -104.79, 6441.62],
        [-3775.94, -104.79, 6441.62, -3775.88, -103.83, 6438.67, -3777.84, -105.38, 6441.86],
        [-3777.84, -105.38, 6441.86, -3775.88, -103.83, 6438.67, -3784.09, -105.38, 6436.58],
        [-3775.88, -103.83, 6438.67, -3781.32, -103.83, 6434.08, -3784.09, -105.38, 6436.58],
        [-3781.32, -103.83, 6434.08, -3781.7, -103.83, 6433.75, -3784.09, -105.38, 6436.58]
      ]
    }],
    outline: [[-3776.36, 6441.17], [-3775.18, 6434.46], [-3778.95, 6431.27], [-3783.39, 6436.52], [-3777.68, 6441.34]],
    doors: [
      { on: [[-3776.36, 6441.17], [-3775.18, 6434.46]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3783.39, 6436.52], [-3777.68, 6441.34]], s: 3.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Büdemjistrasse 1 (two storeys) and its barn (Büdemjistrasse 1.1) under one long saddle roof stepped
    // over the slope (ridge −87.2; batch 0 of 11/1725/949, 243 m²); the low slab the survey has at its east corner
    // (batches 0 and 1 of 11/1725/950, at the ground) is taken out. No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a Walser farm is guessed: a whitewashed ground floor under dark logs, green
    // shutters, a carved balcony.
    id: 'w221132564', name: 'the farm at Büdemjistrasse 1',
    exclude: [{ x: -3780.1, z: 6530.6, r: 3 }, { x: -3767.6, z: 6525, r: 3 }],
    floor: -99.39, storey: 3.1, base: -100.44, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -93.19, colour: C.logs },
    parts: [
      { ring: [[-3769.97, 6522.73], [-3773.43, 6524.21], [-3774.19, 6522.44], [-3793.75, 6529.96], [-3790.32, 6538.87], [-3780.93, 6535.08], [-3780.4, 6536.37], [-3766.57, 6530.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3780.63, -89.63, 6535.81, -3773.89, -89.58, 6533.48, -3780.75, -89.52, 6535.52],
        [-3791.84, -87.37, 6534.93, -3782.93, -89.29, 6535.88, -3791.99, -87.19, 6534.54],
        [-3791.99, -87.19, 6534.54, -3782.93, -89.29, 6535.88, -3769.11, -87.19, 6524.74],
        [-3782.93, -89.29, 6535.88, -3780.75, -89.52, 6535.52, -3769.11, -87.19, 6524.74],
        [-3769.11, -87.19, 6524.74, -3780.75, -89.52, 6535.52, -3769, -87.3, 6524.97],
        [-3780.75, -89.52, 6535.52, -3773.89, -89.58, 6533.48, -3769, -87.3, 6524.97],
        [-3780.63, -89.63, 6535.81, -3780.75, -89.52, 6535.52, -3781.34, -89.64, 6536.05],
        [-3780.75, -89.52, 6535.52, -3782.93, -89.29, 6535.88, -3781.34, -89.64, 6536.05],
        [-3781.34, -89.64, 6536.05, -3782.93, -89.29, 6535.88, -3790.75, -90.02, 6539.85],
        [-3782.93, -89.29, 6535.88, -3791.84, -87.37, 6534.93, -3790.75, -90.02, 6539.85],
        [-3790.75, -90.02, 6539.85, -3791.84, -87.37, 6534.93, -3792.68, -87.19, 6534.84],
        [-3791.84, -87.37, 6534.93, -3791.99, -87.19, 6534.54, -3792.68, -87.19, 6534.84],
        [-3792.68, -87.19, 6534.84, -3791.99, -87.19, 6534.54, -3794.72, -89.38, 6529.53],
        [-3773.79, -89.05, 6521.48, -3794.72, -89.38, 6529.53, -3773.04, -88.32, 6523.23],
        [-3794.72, -89.38, 6529.53, -3791.99, -87.19, 6534.54, -3773.04, -88.32, 6523.23],
        [-3791.99, -87.19, 6534.54, -3769.11, -87.19, 6524.74, -3773.04, -88.32, 6523.23],
        [-3773.04, -88.32, 6523.23, -3769.11, -87.19, 6524.74, -3769.58, -88.32, 6521.75],
        [-3769.58, -88.32, 6521.75, -3769.11, -87.19, 6524.74, -3768.42, -87.19, 6524.44],
        [-3769.11, -87.19, 6524.74, -3769, -87.3, 6524.97, -3768.42, -87.19, 6524.44],
        [-3768.42, -87.19, 6524.44, -3769, -87.3, 6524.97, -3765.57, -89.51, 6530.61],
        [-3769, -87.3, 6524.97, -3773.89, -89.58, 6533.48, -3765.57, -89.51, 6530.61],
        [-3773.89, -89.58, 6533.48, -3780.4, -99.37, 6536.37, -3773.88, -89.58, 6533.48],
        [-3773.89, -89.58, 6533.48, -3780.63, -89.63, 6535.81, -3780.81, -89.9, 6537.37],
        [-3780.81, -89.9, 6537.37, -3780.63, -89.63, 6535.81, -3781.34, -89.64, 6536.05],
        [-3773.89, -89.58, 6533.48, -3780.81, -89.9, 6537.37, -3765.57, -89.51, 6530.61]
      ]
    }],
    outline: [[-3769.97, 6522.73], [-3773.43, 6524.21], [-3774.19, 6522.44], [-3793.75, 6529.96], [-3790.32, 6538.87], [-3780.93, 6535.08], [-3780.4, 6536.37], [-3766.57, 6530.24]],
    balconies: [
      { on: [[-3793.75, 6529.96], [-3790.32, 6538.87]], s0: 0.5, s1: 9, floors: [-96.29, -93.19], depth: 1.1, rail: 'carved' },
      { on: [[-3790.32, 6538.87], [-3780.93, 6535.08]], s0: 0.5, s1: 9.5, floors: [-96.29, -93.19], depth: 1.1, rail: 'carved' },
      { on: [[-3780.4, 6536.37], [-3766.57, 6530.24]], s0: 0.5, s1: 14.5, floors: [-93.19], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3790.32, 6538.87], [-3780.93, 6535.08]], s: 5.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3783.83, 6532.03, -86.29]]
  },
  {
    // A barn of 1900 at Rotschstrasse 2.1 under a saddle roof over a notched plan (ridge −53.2; batch 5 of 11/1725/950,
    // 116 m²); the low lean-to the survey has against its north-west corner (batches 4 and 8, under 3 m, which
    // OpenStreetMap lacks) is taken out. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot are guessed.
    id: 'w285597924', name: 'the barn at Rotschstrasse 2.1',
    exclude: [{ x: -3638.4, z: 6435.5, r: 3 }, { x: -3642, z: 6443.1, r: 3 }],
    floor: -64.17, storey: 2.79, base: -65.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -61.38, colour: C.barn },
    winUpTo: -61.38,
    parts: [
      { ring: [[-3644.52, 6441.06], [-3635.61, 6443.19], [-3632.27, 6429.22], [-3638.19, 6427.81], [-3639.36, 6432.69], [-3642.34, 6431.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3644.34, -55.44, 6440.32, -3644.38, -55.45, 6440.34, -3645.72, -55.81, 6441.8],
        [-3644.38, -55.45, 6440.34, -3644.38, -55.46, 6440.24, -3645.72, -55.81, 6441.8],
        [-3645.72, -55.81, 6441.8, -3644.38, -55.46, 6440.24, -3643.08, -55.81, 6430.77],
        [-3644.38, -55.46, 6440.24, -3644.32, -55.44, 6440.24, -3643.08, -55.81, 6430.77],
        [-3644.32, -55.44, 6440.24, -3644.22, -55.4, 6440.25, -3643.08, -55.81, 6430.77],
        [-3643.08, -55.81, 6430.77, -3644.22, -55.4, 6440.25, -3640.1, -54.67, 6431.48],
        [-3644.22, -55.4, 6440.25, -3638.54, -53.16, 6442.49, -3640.1, -54.67, 6431.48],
        [-3638.54, -53.16, 6442.49, -3635.2, -53.16, 6428.52, -3640.1, -54.67, 6431.48],
        [-3640.1, -54.67, 6431.48, -3635.2, -53.16, 6428.52, -3638.93, -54.67, 6426.6],
        [-3638.93, -54.67, 6426.6, -3635.2, -53.16, 6428.52, -3634.97, -53.16, 6427.55],
        [-3634.97, -53.16, 6427.55, -3635.2, -53.16, 6428.52, -3631.06, -54.57, 6428.48],
        [-3631.06, -54.57, 6428.48, -3635.2, -53.16, 6428.52, -3634.87, -54.57, 6444.4],
        [-3635.2, -53.16, 6428.52, -3638.54, -53.16, 6442.49, -3634.87, -54.57, 6444.4],
        [-3634.87, -54.57, 6444.4, -3638.54, -53.16, 6442.49, -3638.78, -53.16, 6443.46],
        [-3638.54, -53.16, 6442.49, -3644.22, -55.4, 6440.25, -3638.78, -53.16, 6443.46],
        [-3644.22, -55.4, 6440.25, -3644.34, -55.44, 6440.32, -3638.78, -53.16, 6443.46],
        [-3644.34, -55.44, 6440.32, -3645.72, -55.81, 6441.8, -3638.78, -53.16, 6443.46]
      ]
    }],
    steps: [
      [-3644.38, -61.26, 6440.5, -3644.38, -61.09, 6440.34, -3644.38, -61.14, 6440.24]
    ],
    outline: [[-3644.52, 6441.06], [-3635.61, 6443.19], [-3632.27, 6429.22], [-3638.19, 6427.81], [-3639.36, 6432.69], [-3642.34, 6431.97]],
    doors: [
      { on: [[-3635.61, 6443.19], [-3632.27, 6429.22]], s: 7.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Rotschstrasse 2 (two storeys) under a saddle roof (ridge −54.8; batch 2 of 11/1725/951, 131
    // m²) and the lower part on its south-west (batch 0, 71 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a Walser house is guessed after the farms of the Rotschstrasse on the slope
    // east of Glaris (about 1490–1500 m): a whitewashed ground floor under dark logs, brown shutters, a carved balcony.
    id: 'w285597925', name: 'the farmhouse at Rotschstrasse 2',
    exclude: [{ x: -3631.3, z: 6416.6, r: 3 }, { x: -3630.9, z: 6411, r: 3 }],
    floor: -65.59, storey: 2.95, base: -66.64, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -59.69, colour: C.logs },
    parts: [
      { ring: [[-3622.14, 6416.5], [-3625.35, 6423.58], [-3640.42, 6417.3], [-3637, 6409.75]], roof: 0 },
      { ring: [[-3636.64, 6412.72], [-3633.42, 6405.64], [-3625.11, 6409.41], [-3628.33, 6416.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3635.95, -55.3, 6413.03, -3638.6, -54.75, 6413.29, -3628.33, -55.3, 6416.49],
        [-3638.6, -54.75, 6413.29, -3623.74, -54.75, 6420.04, -3628.33, -55.3, 6416.49],
        [-3629.01, -55.3, 6416.18, -3628.33, -55.3, 6416.49, -3627.96, -56.36, 6413.86],
        [-3627.65, -56.67, 6413.17, -3627.96, -56.36, 6413.86, -3621.15, -56.67, 6416.13],
        [-3627.96, -56.36, 6413.86, -3628.33, -55.3, 6416.49, -3621.15, -56.67, 6416.13],
        [-3628.33, -55.3, 6416.49, -3623.74, -54.75, 6420.04, -3621.15, -56.67, 6416.13],
        [-3621.15, -56.67, 6416.13, -3623.74, -54.75, 6420.04, -3623.06, -54.75, 6420.35],
        [-3623.06, -54.75, 6420.35, -3623.74, -54.75, 6420.04, -3624.97, -56.46, 6424.55],
        [-3623.74, -54.75, 6420.04, -3638.6, -54.75, 6413.29, -3624.97, -56.46, 6424.55],
        [-3624.97, -56.46, 6424.55, -3638.6, -54.75, 6413.29, -3641.43, -56.67, 6417.69],
        [-3641.43, -56.67, 6417.69, -3638.6, -54.75, 6413.29, -3639.29, -54.75, 6412.98],
        [-3639.29, -54.75, 6412.98, -3638.6, -54.75, 6413.29, -3637.37, -56.67, 6408.76],
        [-3638.6, -54.75, 6413.29, -3635.95, -55.3, 6413.03, -3637.37, -56.67, 6408.76],
        [-3635.95, -55.3, 6413.03, -3634.9, -56.36, 6410.7, -3637.37, -56.67, 6408.76],
        [-3634.9, -56.36, 6410.7, -3634.59, -56.67, 6410.02, -3637.37, -56.67, 6408.76]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3636.64, -54.85, 6412.72, -3635.95, -54.85, 6413.03, -3633.42, -55.48, 6405.64],
        [-3633.42, -55.48, 6405.64, -3635.95, -54.85, 6413.03, -3625.11, -55.48, 6409.41],
        [-3635.95, -54.85, 6413.03, -3628.33, -54.85, 6416.49, -3625.11, -55.48, 6409.41]
      ]
    }],
    outline: [[-3637, 6409.75], [-3640.42, 6417.3], [-3625.35, 6423.58], [-3622.14, 6416.5], [-3627.27, 6414.17], [-3625.11, 6409.41], [-3633.42, 6405.64], [-3635.58, 6410.39]],
    balconies: [
      { on: [[-3637, 6409.75], [-3640.42, 6417.3]], s0: 0.5, s1: 7.75, floors: [-62.64, -59.69], depth: 1.1, rail: 'carved' },
      { on: [[-3633.42, 6405.64], [-3636.64, 6412.72]], s0: 0.5, s1: 5, floors: [-62.64, -59.69], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3625.35, 6423.58], [-3622.14, 6416.5]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3628.37, 6416.95, -53.85]]
  },
  {
    // A barn of 1900 at Rotschstrasse 1.1 under a saddle roof (ridge −58.3; batch 0 of 11/1726/952, 79 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed after the farms of the Rotschstrasse on the slope east of Glaris (about 1490–1500 m).
    id: 'w285597926', name: 'the barn at Rotschstrasse 1.1',
    exclude: [{ x: -3615.8, z: 6261.4, r: 3 }],
    floor: -71.06, storey: 2.69, base: -72.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -68.37, colour: C.barn },
    winUpTo: -68.37,
    parts: [
      { ring: [[-3609.68, 6259.23], [-3619.89, 6256.43], [-3621.94, 6263.59], [-3611.77, 6266.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3621.62, -58.32, 6259.75, -3620.9, -58.32, 6259.96, -3620.41, -60.18, 6255.51],
        [-3620.9, -58.32, 6259.96, -3610.73, -58.32, 6262.88, -3620.41, -60.18, 6255.51],
        [-3620.41, -60.18, 6255.51, -3610.73, -58.32, 6262.88, -3608.75, -60.24, 6258.71],
        [-3608.75, -60.24, 6258.71, -3610.73, -58.32, 6262.88, -3610.01, -58.32, 6263.09],
        [-3610.01, -58.32, 6263.09, -3610.73, -58.32, 6262.88, -3611.26, -60.24, 6267.44],
        [-3610.73, -58.32, 6262.88, -3620.9, -58.32, 6259.96, -3611.26, -60.24, 6267.44],
        [-3611.26, -60.24, 6267.44, -3620.9, -58.32, 6259.96, -3622.87, -60.24, 6264.1],
        [-3620.9, -58.32, 6259.96, -3621.62, -58.32, 6259.75, -3622.87, -60.24, 6264.1]
      ]
    }],
    outline: [[-3609.68, 6259.23], [-3619.89, 6256.43], [-3621.94, 6263.59], [-3611.77, 6266.51]],
    doors: [
      { on: [[-3619.89, 6256.43], [-3621.94, 6263.59]], s: 3.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3609.68, 6259.23], [-3619.89, 6256.43]], s: 5.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small shed north-west of Zügenwaldstrasse 2 that OpenStreetMap lacks (batch 2 of 11/1722/943, 12 m², 6.4 m high):
    // no other module excluded it, so it stood as a blank box. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): dark boards over a rubble foot and a door are guessed.
    id: null, name: 'the shed by Zügenwaldstrasse 2 (OpenStreetMap lacks it)',
    exclude: [{ x: -4152.2, z: 7203.5, r: 3 }],
    floor: -121.86, storey: 2.65, base: -122.91, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -119.21, colour: C.barn },
    winUpTo: -119.21,
    parts: [
      { ring: [[-4151.82, 7205.97], [-4149.78, 7203.11], [-4152.59, 7201.1], [-4154.62, 7203.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4154.62, -116.22, 7203.94, -4152.24, -115.47, 7203.46, -4152.6, -116.22, 7201.11],
        [-4152.6, -116.22, 7201.11, -4152.24, -115.47, 7203.46, -4149.79, -116.22, 7203.11],
        [-4149.78, -116.23, 7203.11, -4149.79, -116.22, 7203.11, -4151.82, -116.23, 7205.97],
        [-4149.79, -116.22, 7203.11, -4152.24, -115.47, 7203.46, -4151.82, -116.23, 7205.97],
        [-4152.24, -115.47, 7203.46, -4154.62, -116.22, 7203.94, -4151.82, -116.23, 7205.97],
        [-4151.82, -116.23, 7205.97, -4154.62, -116.22, 7203.94, -4154.98, -116.33, 7204.02],
        [-4154.98, -116.33, 7204.02, -4154.62, -116.22, 7203.94, -4152.65, -116.33, 7200.75],
        [-4154.62, -116.22, 7203.94, -4152.6, -116.22, 7201.11, -4152.65, -116.33, 7200.75],
        [-4152.6, -116.22, 7201.11, -4149.79, -116.22, 7203.11, -4152.65, -116.33, 7200.75],
        [-4152.65, -116.33, 7200.75, -4149.79, -116.22, 7203.11, -4149.43, -116.33, 7203.06],
        [-4149.78, -116.23, 7203.11, -4151.82, -116.23, 7205.97, -4149.43, -116.33, 7203.06],
        [-4149.43, -116.33, 7203.06, -4151.82, -116.23, 7205.97, -4151.76, -116.33, 7206.32],
        [-4151.82, -116.23, 7205.97, -4154.98, -116.33, 7204.02, -4151.76, -116.33, 7206.32]
      ]
    }],
    outline: [[-4151.82, 7205.97], [-4149.78, 7203.11], [-4152.59, 7201.1], [-4154.62, 7203.94]],
    doors: [
      { on: [[-4151.82, 7205.97], [-4149.78, 7203.11]], s: 1.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A small shed south-west of the barn at Landwasserstrasse 70.3 that OpenStreetMap lacks (batch 0 of 11/1724/947, 20
    // m², 10 m high on its downhill side): no other module excluded it, so it stood as a blank box. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a door are
    // guessed.
    id: null, name: 'the shed by Landwasserstrasse 70.3 (OpenStreetMap lacks it)',
    exclude: [{ x: -3941.4, z: 6780.2, r: 3 }],
    floor: -137.09, storey: 2.9, base: -138.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -134.19, colour: C.barn },
    winUpTo: -134.19,
    parts: [
      { ring: [[-3944.96, 6780.81], [-3943.63, 6777.71], [-3938.18, 6780.05], [-3939.51, 6783.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3945.42, -127.09, 6780.61, -3944.96, -127.09, 6780.81, -3943.89, -128.17, 6777.06],
        [-3943.89, -128.17, 6777.06, -3944.96, -127.09, 6780.81, -3937.52, -128.17, 6779.79],
        [-3944.96, -127.09, 6780.81, -3939.51, -127.09, 6783.15, -3937.52, -128.17, 6779.79],
        [-3939.51, -127.09, 6783.15, -3939.05, -127.09, 6783.35, -3937.52, -128.17, 6779.79]
      ]
    }],
    outline: [[-3944.96, 6780.81], [-3943.63, 6777.71], [-3938.18, 6780.05], [-3939.51, 6783.15]],
    doors: [
      { on: [[-3943.63, 6777.71], [-3944.96, 6780.81]], s: 1.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // The churchyard wall round the church of Glaris, a thin wall the survey has as a building (batch 9 of 11/1724/953, to
    // −102.5, standing up to 9 m over the slope on its downhill side, where it holds up the churchyard): no other module
    // excluded it and OpenStreetMap lacks it, so it stood as the town's windowed box. Web photographs of the church of
    // Glaris (searching for St. Nikolaus Glaris; sure: the white tower east of the nave with its clock and the green
    // bell-cast spire, the nave's grey metal roof, the porch on the west gable, the white churchyard wall with its grey
    // capping) show it white, under grey capping: closed walls of white render, the capping the survey's own top.
    id: null, name: 'the churchyard wall of St. Nikolaus (OpenStreetMap lacks it)',
    exclude: [{ x: -3851, z: 6204.9, r: 3 }],
    floor: -111.14, storey: 3, base: -112.19, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.2,
    parts: [
      { ring: [[-3850.05, 6187.62], [-3835.81, 6189.12], [-3833.79, 6192.63], [-3836.52, 6221.91], [-3866.41, 6218.73], [-3868.59, 6208.52], [-3867.05, 6202.53], [-3866.15, 6202.75], [-3867.55, 6208.59], [-3865.53, 6217.69], [-3837.21, 6220.94], [-3834.8, 6192.88], [-3836.79, 6190.23], [-3850.19, 6188.62], [-3857.73, 6189.05], [-3864.89, 6189.59], [-3864.92, 6192.86], [-3865.48, 6200.09], [-3866.49, 6199.99], [-3865.77, 6188.59]], roof: 0, closed: true }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3850.05, -104.62, 6187.62, -3836.79, -105.87, 6190.23, -3835.81, -106.26, 6189.12],
        [-3836.79, -105.87, 6190.23, -3834.8, -106.06, 6192.88, -3835.81, -106.26, 6189.12],
        [-3834.8, -106.06, 6192.88, -3837.21, -106.26, 6220.94, -3833.79, -106.26, 6192.63],
        [-3865.48, -102.86, 6200.09, -3864.92, -102.6, 6192.85, -3866.49, -102.79, 6199.99],
        [-3866.49, -102.79, 6199.99, -3864.92, -102.6, 6192.85, -3865.77, -102.53, 6188.59],
        [-3864.92, -102.6, 6192.85, -3864.89, -102.6, 6189.59, -3865.77, -102.53, 6188.59],
        [-3865.77, -102.53, 6188.59, -3864.89, -102.6, 6189.59, -3858.24, -103.5, 6187.79],
        [-3858.24, -103.5, 6187.79, -3864.89, -102.6, 6189.59, -3857.67, -103.58, 6187.73],
        [-3864.89, -102.6, 6189.59, -3857.73, -103.38, 6189.05, -3857.67, -103.58, 6187.73],
        [-3857.73, -103.38, 6189.05, -3850.19, -104.49, 6188.62, -3857.67, -103.58, 6187.73],
        [-3857.67, -103.58, 6187.73, -3850.19, -104.49, 6188.62, -3856.63, -103.72, 6187.71],
        [-3856.63, -103.72, 6187.71, -3850.19, -104.49, 6188.62, -3850.05, -104.62, 6187.62],
        [-3850.19, -104.49, 6188.62, -3836.79, -105.87, 6190.23, -3850.05, -104.62, 6187.62],
        [-3835.81, -106.26, 6189.12, -3834.8, -106.06, 6192.88, -3833.79, -106.26, 6192.63],
        [-3833.79, -106.26, 6192.63, -3837.21, -106.26, 6220.94, -3836.52, -106.26, 6221.91],
        [-3837.21, -106.26, 6220.94, -3839.37, -106.08, 6220.7, -3836.52, -106.26, 6221.91],
        [-3836.52, -106.26, 6221.91, -3839.37, -106.08, 6220.7, -3852.64, -104.95, 6220.2],
        [-3839.37, -106.08, 6220.7, -3865.53, -103.97, 6217.69, -3852.64, -104.95, 6220.2],
        [-3852.64, -104.95, 6220.2, -3865.53, -103.97, 6217.69, -3866.41, -103.84, 6218.73],
        [-3866.41, -103.84, 6218.73, -3865.53, -103.97, 6217.69, -3868.59, -103.05, 6208.52],
        [-3865.53, -103.97, 6217.69, -3867.55, -103.19, 6208.59, -3868.59, -103.05, 6208.52],
        [-3868.59, -103.05, 6208.52, -3867.55, -103.19, 6208.59, -3867.05, -103.05, 6202.53],
        [-3867.55, -103.19, 6208.59, -3866.15, -103.05, 6202.75, -3867.05, -103.05, 6202.53]
      ]
    }],
    outline: [[-3850.05, 6187.62], [-3835.81, 6189.12], [-3833.79, 6192.63], [-3836.52, 6221.91], [-3866.41, 6218.73], [-3868.59, 6208.52], [-3867.05, 6202.53], [-3866.15, 6202.75], [-3867.55, 6208.59], [-3865.53, 6217.69], [-3837.21, 6220.94], [-3834.8, 6192.88], [-3836.79, 6190.23], [-3850.19, 6188.62], [-3857.73, 6189.05], [-3864.89, 6189.59], [-3864.92, 6192.86], [-3865.48, 6200.09], [-3866.49, 6199.99], [-3865.77, 6188.59]],
    doors: [
      { on: [[-3850.05, 6187.62], [-3865.77, 6188.59]], s: 7.87, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  }
];
lowerHouses('ortolfistrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531360705', name: 'the underground garage by the Ortolfistrasse (gd-zj of the round; no address in the register), with the two slabs north of it', exclude: [{ x: -3785.9, z: 6185.3, r: 3 }, { x: -3791, z: 6207.2, r: 3 }, { x: -3788.4, z: 6200.2, r: 3 }] },
  { id: 'w1030567739', name: 'the underground garage by the Rotschstrasse (gd-zo of the round; no address in the register)', exclude: [{ x: -3623.7, z: 6436, r: 3 }] }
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
  church: [-3818, -101.5, 6242, -3853, -92, 6198],
  ortolfistrasse: [-3930, -95.5, 6265, -3955, -88, 6215],
  kraftwerk: [-3850, -129, 6700, -3895, -130, 6738],
  saedelstrasse: [-4100, -63, 6850, -4136, -50, 6868],
  zuegenwaldstrasse: [-4160, -100, 7120, -4145, -110, 7170]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
