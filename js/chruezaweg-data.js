// The houses of Wiesen's outer village west along the Chrüzaweg, the lower Aussergasse, the Riedweg and the Hauptstrasse
// (js/chruezaweg.js), grouped by street: the Walser farmhouses, village houses and chalets of the Chrüzaweg and the lower
// Aussergasse with the Kinderhotel Muchetta; the chalets of the 1960s to today along the Riedweg and the Oberer Riedweg above
// them; the houses of flats and village houses along the Hauptstrasse at the village's west end; the barns along the
// Hauptstrasse west of the village and on the Rütiweg: the round's buildings (wc-a … wc-zq) by hand in one module, with the
// sheds, the small houses and the garages in no list that stood as blank boxes beside them, and the slabs of terraces and the
// roofs of garages dug into the slope at the ground taken out. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house or block): for the
// Kinderhotel Muchetta its own pictures (sure): white render, dark-brown timber balconies under wide eaves, round arches on the
// ground floor; for Riedweg 7 (and again for Aussergasse 27) a new chalet of fresh larch boards on a white concrete foot with
// garage doors on Wiesen's slope (not sure which house: taken for the looks of Riedweg 7 and Aussergasse 29, the two new ones);
// for Hauptstrasse 42 a white house of flats of the 1960s with balcony bands (not sure it is this one), taken for its look; for
// Haus Al Bosco only other houses. The rest is built in the style of its street: Walser farmhouses (a whitewashed ground floor
// under dark logs), village houses of about 1900–1950 (render, shutters), chalets of the 1960s–90s (render under larch, timber
// balconies), barns and stables of dark or grey boards on rubble feet; each one's note says what is guessed.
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
    // A barn of 1900 at Hauptstrasse 37.1 under a saddle roof (ridge -171.8; batch 0 of 11/1691/907, 39 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables along the Hauptstrasse west of the village and on the Rütiweg below
    // it (dark boards on rubble feet, about 1900).
    id: 'w314279410', name: 'the barn at Hauptstrasse 37.1',
    exclude: [{ x: -9239.9, z: 11232.8, r: 3 }],
    floor: -181.29, storey: 2.65, base: -182.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -178.64, colour: C.barn },
    winUpTo: -178.64,
    parts: [
      { ring: [[-9239.99, 11237.38], [-9235.54, 11233.4], [-9240.09, 11228.34], [-9244.24, 11232.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9237.25, -171.83, 11230.37, -9237.81, -171.83, 11230.87, -9234.49, -173.35, 11233.46],
        [-9237.81, -171.83, 11230.87, -9242.11, -171.83, 11234.73, -9234.49, -173.35, 11233.46],
        [-9234.49, -173.35, 11233.46, -9242.11, -171.83, 11234.73, -9240.08, -173.35, 11238.47],
        [-9240.08, -173.35, 11238.47, -9242.11, -171.83, 11234.73, -9242.67, -171.83, 11235.23],
        [-9242.67, -171.83, 11235.23, -9242.11, -171.83, 11234.73, -9245.27, -173.35, 11231.97],
        [-9242.11, -171.83, 11234.73, -9237.81, -171.83, 11230.87, -9245.27, -173.35, 11231.97],
        [-9245.27, -173.35, 11231.97, -9237.81, -171.83, 11230.87, -9240.03, -173.35, 11227.28],
        [-9237.81, -171.83, 11230.87, -9237.25, -171.83, 11230.37, -9240.03, -173.35, 11227.28]
      ]
    }],
    outline: [[-9239.99, 11237.38], [-9235.54, 11233.4], [-9240.09, 11228.34], [-9244.24, 11232.06]],
    doors: [
      { on: [[-9240.09, 11228.34], [-9244.24, 11232.06]], s: 2.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9244.24, 11232.06], [-9239.99, 11237.38]], s: 3.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hauptstrasse 35.1 under a saddle roof (ridge -152.7; batch 1 of 11/1691/908, 42 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a hay door are guessed after the barns and stables along the Hauptstrasse west of the village and on the
    // Rütiweg below it (dark boards on rubble feet, about 1900).
    id: 'w314279411', name: 'the barn at Hauptstrasse 35.1',
    exclude: [{ x: -9234.3, z: 11163.5, r: 3 }],
    floor: -162.24, storey: 2.65, base: -163.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -159.59, colour: C.greyLogs },
    winUpTo: -159.59,
    parts: [
      { ring: [[-9232.55, 11166.2], [-9229.79, 11163.69], [-9233.21, 11159.07], [-9238.8, 11163.15], [-9235.16, 11168.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9236.08, -152.71, 11161.17, -9232.46, -152.98, 11166.12, -9235.6, -152.88, 11160.81],
        [-9235.6, -152.88, 11160.81, -9232.46, -152.98, 11166.12, -9230.26, -153.98, 11163.06],
        [-9228.45, -154.36, 11163.83, -9230.26, -153.98, 11163.06, -9231.87, -153.03, 11166.94],
        [-9230.26, -153.98, 11163.06, -9232.46, -152.98, 11166.12, -9231.87, -153.03, 11166.94],
        [-9231.87, -153.03, 11166.94, -9232.46, -152.98, 11166.12, -9235.38, -154.5, 11169.39],
        [-9232.46, -152.98, 11166.12, -9236.08, -152.71, 11161.17, -9235.38, -154.5, 11169.39],
        [-9240.2, -154.1, 11162.93, -9235.38, -154.5, 11169.39, -9236.67, -152.66, 11160.36],
        [-9235.38, -154.5, 11169.39, -9236.08, -152.71, 11161.17, -9236.67, -152.66, 11160.36],
        [-9236.08, -152.71, 11161.17, -9235.6, -152.88, 11160.81, -9236.67, -152.66, 11160.36],
        [-9236.67, -152.66, 11160.36, -9235.6, -152.88, 11160.81, -9233, -154.14, 11157.68],
        [-9235.6, -152.88, 11160.81, -9230.26, -153.98, 11163.06, -9233, -154.14, 11157.68],
        [-9230.26, -153.98, 11163.06, -9228.45, -154.36, 11163.83, -9233, -154.14, 11157.68]
      ]
    }],
    outline: [[-9232.55, 11166.2], [-9229.79, 11163.69], [-9233.21, 11159.07], [-9238.8, 11163.15], [-9235.16, 11168.02]],
    doors: [
      { on: [[-9233.21, 11159.07], [-9238.8, 11163.15]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hauptstrasse 54.2 under a saddle roof (ridge -134.5; batch 3 of 11/1692/909, 40 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables along the Hauptstrasse west of the village and on the Rütiweg below
    // it (dark boards on rubble feet, about 1900).
    id: 'w314335849', name: 'the barn at Hauptstrasse 54.2',
    exclude: [{ x: -9169.1, z: 11048.3, r: 3 }],
    floor: -148.19, storey: 3.01, base: -149.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -145.18, colour: C.barn },
    winUpTo: -145.18,
    parts: [
      { ring: [[-9168.48, 11043.94], [-9173.6, 11047.96], [-9169.5, 11052.76], [-9164.56, 11048.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9163.5, -136.05, 11048.62, -9166.92, -134.5, 11050.56, -9166.43, -134.5, 11051.13],
        [-9166.43, -134.5, 11051.13, -9166.92, -134.5, 11050.56, -9169.58, -136.05, 11053.81],
        [-9166.92, -134.5, 11050.56, -9170.93, -134.5, 11045.86, -9169.58, -136.05, 11053.81],
        [-9169.58, -136.05, 11053.81, -9170.93, -134.5, 11045.86, -9174.68, -136.05, 11047.85],
        [-9174.68, -136.05, 11047.85, -9170.93, -134.5, 11045.86, -9171.42, -134.5, 11045.29],
        [-9171.42, -134.5, 11045.29, -9170.93, -134.5, 11045.86, -9168.38, -136.05, 11042.91],
        [-9170.93, -134.5, 11045.86, -9166.92, -134.5, 11050.56, -9168.38, -136.05, 11042.91],
        [-9166.92, -134.5, 11050.56, -9163.5, -136.05, 11048.62, -9168.38, -136.05, 11042.91]
      ]
    }],
    outline: [[-9168.48, 11043.94], [-9173.6, 11047.96], [-9169.5, 11052.76], [-9164.56, 11048.54]],
    doors: [
      { on: [[-9169.5, 11052.76], [-9164.56, 11048.54]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9168.48, 11043.94], [-9173.6, 11047.96]], s: 3.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1900 at Hauptstrasse 54.1 under a saddle roof (ridge -132.1; batch 0 of 11/1692/909, 30 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a door are guessed after the barns and stables along the Hauptstrasse west of the village and on
    // the Rütiweg below it (dark boards on rubble feet, about 1900).
    id: 'w314335848', name: 'the stable at Hauptstrasse 54.1',
    exclude: [{ x: -9160.3, z: 11041.3, r: 3 }],
    floor: -142.62, storey: 2.77, base: -143.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -139.85, colour: C.greyLogs },
    winUpTo: -139.85,
    parts: [
      { ring: [[-9156.47, 11041.54], [-9159.74, 11037.44], [-9164.25, 11041.04], [-9160.98, 11045.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9159.19, -133.4, 11038.13, -9161.95, -132.2, 11039.21, -9158.27, -132.76, 11043.02],
        [-9158.27, -132.76, 11043.02, -9161.95, -132.2, 11039.21, -9158.68, -132.55, 11043.35],
        [-9158.68, -132.55, 11043.35, -9161.95, -132.2, 11039.21, -9159.11, -132.76, 11043.69],
        [-9161.95, -132.2, 11039.21, -9163.71, -133.41, 11041.72, -9159.11, -132.76, 11043.69],
        [-9159.11, -132.76, 11043.69, -9163.71, -133.41, 11041.72, -9161.14, -134.56, 11046.53],
        [-9161.14, -134.56, 11046.53, -9163.71, -133.41, 11041.72, -9165.65, -133.68, 11040.88],
        [-9165.65, -133.68, 11040.88, -9163.71, -133.41, 11041.72, -9162.57, -132.13, 11038.42],
        [-9163.71, -133.41, 11041.72, -9161.95, -132.2, 11039.21, -9162.57, -132.13, 11038.42],
        [-9161.95, -132.2, 11039.21, -9159.19, -133.4, 11038.13, -9162.57, -132.13, 11038.42],
        [-9162.57, -132.13, 11038.42, -9159.19, -133.4, 11038.13, -9159.58, -133.68, 11036.04],
        [-9159.58, -133.68, 11036.04, -9159.19, -133.4, 11038.13, -9155.07, -134.56, 11041.69],
        [-9159.19, -133.4, 11038.13, -9158.27, -132.76, 11043.02, -9155.07, -134.56, 11041.69],
        [-9155.07, -134.56, 11041.69, -9158.27, -132.76, 11043.02, -9158.06, -132.61, 11044.14],
        [-9158.27, -132.76, 11043.02, -9158.68, -132.55, 11043.35, -9158.06, -132.61, 11044.14],
        [-9158.68, -132.55, 11043.35, -9159.11, -132.76, 11043.69, -9158.06, -132.61, 11044.14],
        [-9159.11, -132.76, 11043.69, -9161.14, -134.56, 11046.53, -9158.06, -132.61, 11044.14]
      ]
    }],
    outline: [[-9156.47, 11041.54], [-9159.74, 11037.44], [-9164.25, 11041.04], [-9160.98, 11045.14]],
    doors: [
      { on: [[-9160.98, 11045.14], [-9156.47, 11041.54]], s: 2.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hauptstrasse 52.1 under a saddle roof (ridge -138.3; batch 2 of 11/1692/909, 35 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables along the Hauptstrasse west of the village and on the Rütiweg below
    // it (dark boards on rubble feet, about 1900).
    id: 'w314335850', name: 'the barn at Hauptstrasse 52.1',
    exclude: [{ x: -9134.6, z: 11034.3, r: 3 }],
    floor: -147.82, storey: 2.68, base: -148.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -145.14, colour: C.barn },
    winUpTo: -145.14,
    parts: [
      { ring: [[-9138.78, 11034.2], [-9134.91, 11038.54], [-9130.49, 11034.51], [-9134.41, 11030.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9137.1, -138.34, 11031.6, -9136.6, -138.34, 11032.16, -9134.37, -139.67, 11029.05],
        [-9134.37, -139.67, 11029.05, -9136.6, -138.34, 11032.16, -9129.44, -139.67, 11034.56],
        [-9132.2, -138.34, 11037.09, -9129.44, -139.67, 11034.56, -9132.7, -138.34, 11036.53],
        [-9129.44, -139.67, 11034.56, -9136.6, -138.34, 11032.16, -9132.7, -138.34, 11036.53],
        [-9132.2, -138.34, 11037.09, -9132.7, -138.34, 11036.53, -9134.96, -139.56, 11039.6],
        [-9134.96, -139.56, 11039.6, -9132.7, -138.34, 11036.53, -9139.83, -139.56, 11034.16],
        [-9132.7, -138.34, 11036.53, -9136.6, -138.34, 11032.16, -9139.83, -139.56, 11034.16],
        [-9136.6, -138.34, 11032.16, -9137.1, -138.34, 11031.6, -9139.83, -139.56, 11034.16]
      ]
    }],
    outline: [[-9138.78, 11034.2], [-9134.91, 11038.54], [-9130.49, 11034.51], [-9134.41, 11030.12]],
    doors: [
      { on: [[-9134.91, 11038.54], [-9130.49, 11034.51]], s: 2.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2018 at Aussergasse 29 (Einfamilienhaus in the register, three storeys) under a saddle roof (ridge -86.8;
    // batch 3 of 11/1692/911, 103 m²; the thin slab of its terrace at the ground, batches 1 and 2, taken out). A web
    // search for the address found a new chalet of fresh larch boards on a white concrete foot with garage doors on
    // Wiesen's slope (not sure it is this house), taken for the look: fresh larch boards over a white rendered foot, dark
    // frames, a timber balcony to the valley and a garage door.
    id: 'w1071401113', name: 'the house at Aussergasse 29',
    exclude: [{ x: -9108.9, z: 10868.2, r: 3 }, { x: -9111.7, z: 10875.2, r: 3 }],
    floor: -99.46, storey: 2.65, base: -100.51, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -96.81, colour: C.freshLarch },
    parts: [
      { ring: [[-9116.45, 10871.37], [-9107.37, 10860.95], [-9101.43, 10866.12], [-9108.02, 10873.67], [-9109.25, 10872.6], [-9111.74, 10875.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9107.46, -88.62, 10859.54, -9104.98, -86.83, 10863.03, -9104.32, -86.83, 10862.27],
        [-9104.32, -86.83, 10862.27, -9104.98, -86.83, 10863.03, -9100.02, -89.29, 10866.02],
        [-9107.92, -89.29, 10875.09, -9100.02, -89.29, 10866.02, -9109.15, -88.59, 10874.01],
        [-9100.02, -89.29, 10866.02, -9104.98, -86.83, 10863.03, -9109.15, -88.59, 10874.01],
        [-9104.98, -86.83, 10863.03, -9114.06, -86.83, 10873.45, -9109.15, -88.59, 10874.01],
        [-9109.15, -88.59, 10874.01, -9114.06, -86.83, 10873.45, -9111.65, -88.59, 10876.88],
        [-9111.65, -88.59, 10876.88, -9114.06, -86.83, 10873.45, -9114.72, -86.83, 10874.2],
        [-9114.72, -86.83, 10874.2, -9114.06, -86.83, 10873.45, -9117.86, -88.62, 10871.46],
        [-9114.06, -86.83, 10873.45, -9104.98, -86.83, 10863.03, -9117.86, -88.62, 10871.46],
        [-9104.98, -86.83, 10863.03, -9107.46, -88.62, 10859.54, -9117.86, -88.62, 10871.46]
      ]
    }],
    outline: [[-9116.45, 10871.37], [-9107.37, 10860.95], [-9101.43, 10866.12], [-9108.02, 10873.67], [-9109.25, 10872.6], [-9111.74, 10875.47]],
    balconies: [
      { on: [[-9108.02, 10873.67], [-9101.43, 10866.12]], s0: 0.5, s1: 8.5, floors: [-96.81], depth: 1.5, rail: 'timberLight' },
      { on: [[-9108.02, 10873.67], [-9101.43, 10866.12]], s0: 0.5, s1: 9.5, floors: [-94.16, -91.51], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-9107.37, 10860.95], [-9116.45, 10871.37]], s: 6.91, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-9107.37, 10860.95], [-9116.45, 10871.37]], s: 4.15, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-9108.64, 10865.85, -85.93]]
  },
  {
    // A barn of 1900 at Chrüzaweg 15.1 under a saddle roof (ridge -114.8; batch 0 of 11/1692/910, 47 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser
    // farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w1071401112', name: 'the barn at Chrüzaweg 15.1',
    exclude: [{ x: -9100.2, z: 10934.2, r: 3 }],
    floor: -127.7, storey: 2.77, base: -128.75, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -124.93, colour: C.barn },
    winUpTo: -124.93,
    parts: [
      { ring: [[-9095.47, 10934.4], [-9099.64, 10929.33], [-9105, 10933.97], [-9100.77, 10939.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9102.59, -114.78, 10930.56, -9101.95, -114.78, 10931.33, -9099.52, -116.61, 10927.9],
        [-9099.52, -116.61, 10927.9, -9101.95, -114.78, 10931.33, -9094.09, -116.61, 10934.51],
        [-9101.95, -114.78, 10931.33, -9097.76, -114.78, 10936.44, -9094.09, -116.61, 10934.51],
        [-9094.09, -116.61, 10934.51, -9097.76, -114.78, 10936.44, -9097.12, -114.78, 10937.21],
        [-9097.12, -114.78, 10937.21, -9097.76, -114.78, 10936.44, -9100.88, -116.61, 10940.55],
        [-9100.88, -116.61, 10940.55, -9097.76, -114.78, 10936.44, -9106.39, -116.61, 10933.85],
        [-9097.76, -114.78, 10936.44, -9101.95, -114.78, 10931.33, -9106.39, -116.61, 10933.85],
        [-9101.95, -114.78, 10931.33, -9102.59, -114.78, 10930.56, -9106.39, -116.61, 10933.85]
      ]
    }],
    outline: [[-9095.47, 10934.4], [-9099.64, 10929.33], [-9105, 10933.97], [-9100.77, 10939.11]],
    doors: [
      { on: [[-9099.64, 10929.33], [-9105, 10933.97]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9100.77, 10939.11], [-9095.47, 10934.4]], s: 3.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Haus Al Bosco at Aussergasse 27 (two storeys in the register) under a saddle roof (ridge -86.6; batches 6 and 5 of
    // 11/1692/911, 113 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its address
    // found other houses): cream render under a storey of larch boards, brown shutters and timber balconies to the valley
    // are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses
    // of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275541', name: 'Haus Al Bosco',
    exclude: [{ x: -9086.9, z: 10846.8, r: 3 }, { x: -9093.9, z: 10850.1, r: 3 }],
    floor: -100.2, storey: 2.88, base: -101.25, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -91.56, colour: C.larch },
    parts: [
      { ring: [[-9094.41, 10847.32], [-9087.02, 10839.53], [-9080.5, 10845.71], [-9088.52, 10854.17], [-9093.36, 10848.84]], roof: 0 },
      { ring: [[-9094.41, 10847.32], [-9096, 10849], [-9094.53, 10850.64], [-9095.07, 10851.17], [-9093.16, 10852.99], [-9091.34, 10851.07]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9083.71, -86.59, 10842.67, -9091.5, -86.59, 10850.89, -9079.44, -88.51, 10845.68],
        [-9079.44, -88.51, 10845.68, -9091.5, -86.59, 10850.89, -9088.53, -88.51, 10855.27],
        [-9088.53, -88.51, 10855.27, -9091.5, -86.59, 10850.89, -9092.02, -86.59, 10851.43],
        [-9092.02, -86.59, 10851.43, -9091.5, -86.59, 10850.89, -9093.88, -87.63, 10849.38],
        [-9093.88, -87.63, 10849.38, -9091.5, -86.59, 10850.89, -9093.36, -87.63, 10848.84],
        [-9093.36, -87.63, 10848.84, -9091.5, -86.59, 10850.89, -9093.1, -87.63, 10848.57],
        [-9091.5, -86.59, 10850.89, -9083.71, -86.59, 10842.67, -9093.1, -87.63, 10848.57],
        [-9094.41, -88.31, 10847.32, -9093.1, -87.63, 10848.57, -9093.89, -88.31, 10846.78],
        [-9093.1, -87.63, 10848.57, -9083.71, -86.59, 10842.67, -9093.89, -88.31, 10846.78],
        [-9094.44, -88.6, 10846.26, -9093.89, -88.31, 10846.78, -9087.05, -88.6, 10838.47],
        [-9093.89, -88.31, 10846.78, -9083.71, -86.59, 10842.67, -9087.05, -88.6, 10838.47],
        [-9087.05, -88.6, 10838.47, -9083.71, -86.59, 10842.67, -9083.2, -86.59, 10842.12],
        [-9083.71, -86.59, 10842.67, -9079.44, -88.51, 10845.68, -9083.2, -86.59, 10842.12]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9093.36, -84.92, 10848.84, -9093.88, -84.92, 10849.38, -9091.34, -85.7, 10851.07],
        [-9093.88, -84.92, 10849.38, -9094.79, -84.92, 10850.35, -9091.34, -85.7, 10851.07],
        [-9090.83, -85.89, 10851.62, -9091.34, -85.7, 10851.07, -9093.13, -85.89, 10854.05],
        [-9091.34, -85.7, 10851.07, -9094.79, -84.92, 10850.35, -9093.13, -85.89, 10854.05],
        [-9093.13, -85.89, 10854.05, -9094.79, -84.92, 10850.35, -9095.85, -84.92, 10851.46],
        [-9096.15, -85.08, 10851.18, -9095.85, -84.92, 10851.46, -9095.57, -85.07, 10850.61],
        [-9095.85, -84.92, 10851.46, -9094.79, -84.92, 10850.35, -9095.57, -85.07, 10850.61],
        [-9095.57, -85.07, 10850.61, -9094.79, -84.92, 10850.35, -9097.02, -85.89, 10848.99],
        [-9097.02, -85.89, 10848.99, -9094.79, -84.92, 10850.35, -9095.6, -85.89, 10847.49],
        [-9094.79, -84.92, 10850.35, -9093.88, -84.92, 10849.38, -9095.6, -85.89, 10847.49],
        [-9093.89, -85.6, 10846.78, -9094.44, -85.89, 10846.26, -9094.41, -85.6, 10847.32],
        [-9094.44, -85.89, 10846.26, -9095.6, -85.89, 10847.49, -9094.41, -85.6, 10847.32],
        [-9095.6, -85.89, 10847.49, -9093.88, -84.92, 10849.38, -9094.41, -85.6, 10847.32],
        [-9093.88, -84.92, 10849.38, -9093.36, -84.92, 10848.84, -9094.41, -85.6, 10847.32],
        [-9093.36, -84.92, 10848.84, -9093.1, -84.92, 10848.57, -9094.41, -85.6, 10847.32]
      ]
    }],
    outline: [[-9091.34, 10851.07], [-9088.52, 10854.17], [-9080.5, 10845.71], [-9087.02, 10839.53], [-9096, 10849], [-9094.53, 10850.64], [-9095.07, 10851.17], [-9093.16, 10852.99]],
    balconies: [
      { on: [[-9088.52, 10854.17], [-9080.5, 10845.71]], s0: 0.5, s1: 9.5, floors: [-97.32], depth: 1.3, rail: 'timber' },
      { on: [[-9088.52, 10854.17], [-9080.5, 10845.71]], s0: 0.5, s1: 11, floors: [-94.44, -91.56], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9087.02, 10839.53], [-9094.41, 10847.32]], s: 5.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9094.24, 10851.07, -84.02]]
  },
  {
    // A house at Chrüzaweg 8 (four storeys in the register) under a saddle roof (ridge -103.5; batch 4 of 11/1692/911, 117
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a storey of larch boards, green shutters and timber balconies to the valley are guessed after the old houses of the
    // Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs,
    // village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275540', name: 'the house at Chrüzaweg 8',
    exclude: [{ x: -9083.7, z: 10876.1, r: 3 }],
    floor: -116.34, storey: 3.21, base: -117.39, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -109.92, colour: C.larch },
    parts: [
      { ring: [[-9075.94, 10875.76], [-9082.4, 10868.51], [-9091.41, 10876.64], [-9084.92, 10883.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9087.43, -103.46, 10873.04, -9080.99, -103.46, 10880.26, -9074.53, -106.78, 10875.84],
        [-9074.53, -106.78, 10875.84, -9080.99, -103.46, 10880.26, -9080.33, -103.46, 10881.01],
        [-9080.33, -103.46, 10881.01, -9080.99, -103.46, 10880.26, -9084.99, -106.04, 10885.17],
        [-9080.99, -103.46, 10880.26, -9087.43, -103.46, 10873.04, -9084.99, -106.04, 10885.17],
        [-9084.99, -106.04, 10885.17, -9087.43, -103.46, 10873.04, -9092.81, -106.09, 10876.57],
        [-9092.84, -106.09, 10876.56, -9092.81, -106.09, 10876.57, -9088.1, -103.46, 10872.29],
        [-9092.81, -106.09, 10876.57, -9087.43, -103.46, 10873.04, -9088.1, -103.46, 10872.29],
        [-9088.1, -103.46, 10872.29, -9087.43, -103.46, 10873.04, -9082.33, -106.78, 10867.1],
        [-9087.43, -103.46, 10873.04, -9074.53, -106.78, 10875.84, -9082.33, -106.78, 10867.1]
      ]
    }],
    outline: [[-9075.94, 10875.76], [-9082.4, 10868.51], [-9091.41, 10876.64], [-9084.92, 10883.76]],
    balconies: [
      { on: [[-9084.92, 10883.76], [-9075.94, 10875.76]], s0: 2.25, s1: 11.5, floors: [-113.13], depth: 1.3, rail: 'timber' },
      { on: [[-9084.92, 10883.76], [-9075.94, 10875.76]], s0: 0.5, s1: 11.5, floors: [-109.92], depth: 1.3, rail: 'timber' },
      { on: [[-9084.92, 10883.76], [-9075.94, 10875.76]], s0: 3.5, s1: 7, floors: [-106.71], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9084.92, 10883.76], [-9075.94, 10875.76]], s: 6.01, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9082.38, 10877.36, -102.56]]
  },
  {
    // A house of 1982 at Aussergasse 25 (Einfamilienhaus in the register) under a saddle roof (ridge -90.7; batch 12 of
    // 11/1693/911, 90 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // off-white render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after
    // the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed
    // stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275542', name: 'the house at Aussergasse 25',
    exclude: [{ x: -9068.2, z: 10826.4, r: 3 }],
    floor: -100.55, storey: 2.65, base: -101.6, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -95.25, colour: C.larch },
    parts: [
      { ring: [[-9075.27, 10827.96], [-9070.95, 10833.1], [-9061.11, 10824.69], [-9065.51, 10819.69], [-9069.53, 10823.08], [-9070.76, 10821.67], [-9072.58, 10823.22], [-9071.4, 10824.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9073.92, -90.69, 10831.12, -9073.16, -90.69, 10830.47, -9076.69, -92.41, 10827.83],
        [-9076.69, -92.41, 10827.83, -9073.16, -90.69, 10830.47, -9072.77, -92.36, 10824.63],
        [-9070.66, -93.14, 10820.26, -9073.95, -93.14, 10823.07, -9069.42, -92.39, 10821.68],
        [-9073.95, -93.14, 10823.07, -9072.77, -92.36, 10824.63, -9069.42, -92.39, 10821.68],
        [-9072.77, -92.36, 10824.63, -9073.16, -90.69, 10830.47, -9069.42, -92.39, 10821.68],
        [-9073.16, -90.69, 10830.47, -9063.37, -90.69, 10822.12, -9069.42, -92.39, 10821.68],
        [-9069.42, -92.39, 10821.68, -9063.37, -90.69, 10822.12, -9065.4, -92.38, 10818.29],
        [-9065.4, -92.38, 10818.29, -9063.37, -90.69, 10822.12, -9062.61, -90.69, 10821.47],
        [-9062.61, -90.69, 10821.47, -9063.37, -90.69, 10822.12, -9059.69, -92.46, 10824.8],
        [-9059.69, -92.46, 10824.8, -9063.37, -90.69, 10822.12, -9071.07, -92.46, 10834.51],
        [-9063.37, -90.69, 10822.12, -9073.16, -90.69, 10830.47, -9071.07, -92.46, 10834.51],
        [-9073.16, -90.69, 10830.47, -9073.92, -90.69, 10831.12, -9071.07, -92.46, 10834.51]
      ]
    }],
    outline: [[-9075.27, 10827.96], [-9070.95, 10833.1], [-9061.11, 10824.69], [-9065.51, 10819.69], [-9069.53, 10823.08], [-9070.76, 10821.67], [-9072.58, 10823.22], [-9071.4, 10824.8]],
    balconies: [
      { on: [[-9070.95, 10833.1], [-9061.11, 10824.69]], s0: 0.5, s1: 12.25, floors: [-97.9, -95.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9065.51, 10819.69], [-9069.53, 10823.08]], s: 2.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9069.38, 10828.43, -89.79]]
  },
  {
    // A farmhouse at Aussergasse 23 (two storeys in the register) under a saddle roof (ridge -83.7; batches 6 and 1 of
    // 11/1693/911, 92 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the old houses of
    // the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs,
    // village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w317339694', name: 'the farmhouse at Aussergasse 23',
    exclude: [{ x: -9062.7, z: 10805.9, r: 3 }, { x: -9055.9, z: 10802.5, r: 3 }],
    floor: -97.02, storey: 2.67, base: -98.07, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -89.01, colour: C.logs },
    parts: [
      { ring: [[-9058.33, 10802.73], [-9059.57, 10801.33], [-9063.09, 10800.55], [-9067.06, 10804.8], [-9065.67, 10807.54], [-9061.32, 10811.1], [-9057.25, 10806.74]], roof: 0 },
      { ring: [[-9057.25, 10806.74], [-9052.78, 10801.95], [-9056.53, 10798.37], [-9059.44, 10801.48]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9066.36, -83.66, 10808.27, -9065.67, -83.66, 10807.54, -9066.54, -83.76, 10808.12],
        [-9066.54, -83.76, 10808.12, -9065.67, -83.66, 10807.54, -9068.26, -85.28, 10804.62],
        [-9068.26, -85.28, 10804.62, -9065.67, -83.66, 10807.54, -9063.44, -85.28, 10799.45],
        [-9065.67, -83.66, 10807.54, -9059.83, -83.66, 10801.27, -9063.44, -85.28, 10799.45],
        [-9059.83, -83.66, 10801.27, -9059.04, -83.66, 10800.42, -9063.44, -85.28, 10799.45],
        [-9057.2, -86.39, 10808.15, -9057.93, -85.97, 10807.47, -9061.23, -86.39, 10812.46],
        [-9066.36, -83.66, 10808.27, -9061.23, -86.39, 10812.46, -9065.67, -83.66, 10807.54],
        [-9061.23, -86.39, 10812.46, -9057.93, -85.97, 10807.47, -9065.67, -83.66, 10807.54],
        [-9059.04, -83.66, 10800.42, -9059.83, -83.66, 10801.27, -9057.65, -84.52, 10802],
        [-9057.65, -84.52, 10802, -9059.83, -83.66, 10801.27, -9058.33, -84.52, 10802.73],
        [-9058.33, -84.52, 10802.73, -9059.83, -83.66, 10801.27, -9059.83, -84.52, 10804.33],
        [-9059.83, -83.66, 10801.27, -9065.67, -83.66, 10807.54, -9059.83, -84.52, 10804.33],
        [-9065.67, -83.66, 10807.54, -9057.93, -85.97, 10807.47, -9059.83, -84.52, 10804.33],
        [-9057.93, -85.97, 10807.47, -9057.25, -85.97, 10806.74, -9059.83, -84.52, 10804.33]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9059.83, -83.61, 10804.33, -9057.25, -85.06, 10806.74, -9058.33, -83.61, 10802.73],
        [-9058.33, -83.61, 10802.73, -9057.25, -85.06, 10806.74, -9057.65, -83.61, 10802],
        [-9058.33, -83.61, 10802.73, -9057.65, -83.61, 10802, -9059.44, -84.31, 10801.48],
        [-9059.44, -84.31, 10801.48, -9057.65, -83.61, 10802, -9059.57, -84.4, 10801.33],
        [-9057.65, -83.61, 10802, -9055.33, -83.61, 10799.52, -9059.57, -84.4, 10801.33],
        [-9060.47, -84.74, 10801.13, -9059.83, -84.5, 10801.27, -9056.57, -84.74, 10796.95],
        [-9059.83, -84.5, 10801.27, -9059.57, -84.4, 10801.33, -9056.57, -84.74, 10796.95],
        [-9059.57, -84.4, 10801.33, -9055.33, -83.61, 10799.52, -9056.57, -84.74, 10796.95],
        [-9056.57, -84.74, 10796.95, -9055.33, -83.61, 10799.52, -9054.65, -83.61, 10798.79],
        [-9054.65, -83.61, 10798.79, -9055.33, -83.61, 10799.52, -9051.38, -85.48, 10801.91],
        [-9055.33, -83.61, 10799.52, -9057.65, -83.61, 10802, -9051.38, -85.48, 10801.91],
        [-9057.65, -83.61, 10802, -9057.25, -85.06, 10806.74, -9051.38, -85.48, 10801.91],
        [-9051.38, -85.48, 10801.91, -9057.25, -85.06, 10806.74, -9057.2, -85.48, 10808.15],
        [-9057.25, -85.06, 10806.74, -9057.93, -85.06, 10807.47, -9057.2, -85.48, 10808.15]
      ]
    }],
    outline: [[-9059.44, 10801.48], [-9059.57, 10801.33], [-9063.09, 10800.55], [-9067.06, 10804.8], [-9065.67, 10807.54], [-9061.32, 10811.1], [-9052.78, 10801.95], [-9056.53, 10798.37]],
    balconies: [
      { on: [[-9061.32, 10811.1], [-9057.25, 10806.74]], s0: 0.5, s1: 5, floors: [-94.35], depth: 1.1, rail: 'carved' },
      { on: [[-9061.32, 10811.1], [-9057.25, 10806.74]], s0: 0.5, s1: 5.25, floors: [-91.68, -89.01], depth: 1.1, rail: 'carved' },
      { on: [[-9057.25, 10806.74], [-9052.78, 10801.95]], s0: 0.75, s1: 5.75, floors: [-94.35], depth: 1.1, rail: 'carved' },
      { on: [[-9057.25, 10806.74], [-9052.78, 10801.95]], s0: 0.5, s1: 6, floors: [-91.68, -89.01], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9063.09, 10800.55], [-9067.06, 10804.8]], s: 2.91, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9063.14, 10806.14, -82.76]]
  },
  {
    // A house at Chrüzaweg 11 (three storeys in the register) under a saddle roof (ridge -107.2; batch 18 of 11/1693/911,
    // 98 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale yellow
    // render, green shutters and timber balconies to the valley are guessed after the old houses of the Chrüzaweg and the
    // lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of
    // about 1900–1950 with shutters, a few chalets).
    id: 'w314275539', name: 'the house at Chrüzaweg 11',
    exclude: [{ x: -9058.5, z: 10885.3, r: 3 }],
    floor: -119.62, storey: 2.91, base: -120.67, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-9051.13, 10883.42], [-9055.59, 10878.45], [-9058.08, 10880.91], [-9058.87, 10879.99], [-9065.99, 10886.37], [-9060.7, 10892.27]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9056.26, -107.24, 10890.2, -9057.26, -107.24, 10889.08, -9060.8, -109.79, 10894.4],
        [-9060.8, -109.79, 10894.4, -9057.26, -107.24, 10889.08, -9068.11, -109.79, 10886.26],
        [-9057.26, -107.24, 10889.08, -9062.5, -107.24, 10883.24, -9068.11, -109.79, 10886.26],
        [-9068.11, -109.79, 10886.26, -9062.5, -107.24, 10883.24, -9063.5, -107.24, 10882.12],
        [-9058.73, -109.76, 10877.84, -9063.5, -107.24, 10882.12, -9057.99, -109.75, 10878.71],
        [-9063.5, -107.24, 10882.12, -9062.5, -107.24, 10883.24, -9057.99, -109.75, 10878.71],
        [-9062.5, -107.24, 10883.24, -9057.26, -107.24, 10889.08, -9057.99, -109.75, 10878.71],
        [-9055.53, -111.11, 10876.28, -9057.99, -109.75, 10878.71, -9049.03, -111.11, 10883.52],
        [-9057.99, -109.75, 10878.71, -9057.26, -107.24, 10889.08, -9049.03, -111.11, 10883.52],
        [-9057.26, -107.24, 10889.08, -9056.26, -107.24, 10890.2, -9049.03, -111.11, 10883.52]
      ]
    }],
    outline: [[-9051.13, 10883.42], [-9055.59, 10878.45], [-9058.08, 10880.91], [-9058.87, 10879.99], [-9065.99, 10886.37], [-9060.7, 10892.27]],
    balconies: [
      { on: [[-9060.7, 10892.27], [-9051.13, 10883.42]], s0: 3, s1: 12.5, floors: [-116.71], depth: 1.3, rail: 'timber' },
      { on: [[-9060.7, 10892.27], [-9051.13, 10883.42]], s0: 0.5, s1: 12.5, floors: [-113.8], depth: 1.3, rail: 'timber' },
      { on: [[-9060.7, 10892.27], [-9051.13, 10883.42]], s0: 2, s1: 7.5, floors: [-110.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9055.59, 10878.45], [-9058.08, 10880.91]], s: 1.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9058.12, 10886.77, -106.34]]
  },
  {
    // A farmhouse at Chrüzaweg 6 (two storeys in the register) under a saddle roof (ridge -102.0; batch 2 of 11/1693/911,
    // 140 m², its lower annex to the west under the same batch). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony
    // are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses
    // of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275536', name: 'the farmhouse at Chrüzaweg 6',
    exclude: [{ x: -9045.2, z: 10832.4, r: 3 }],
    floor: -113.16, storey: 2.75, base: -114.21, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -107.66, colour: C.logs },
    parts: [
      { ring: [[-9040.61, 10824.48], [-9043.95, 10827.33], [-9044.21, 10827.02], [-9048.51, 10830.64], [-9049.86, 10829.18], [-9055.51, 10833.94], [-9054.43, 10835.22], [-9051.55, 10832.96], [-9045.56, 10840.24], [-9034.94, 10831.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9049.03, -102.03, 10837.2, -9048.46, -102.03, 10836.72, -9051.67, -103.59, 10834],
        [-9054.54, -103.64, 10836.26, -9051.67, -103.59, 10834, -9056.57, -104.83, 10833.85],
        [-9056.57, -104.83, 10833.85, -9051.67, -103.59, 10834, -9049.79, -104.83, 10828.14],
        [-9049.79, -104.83, 10828.14, -9051.67, -103.59, 10834, -9048.45, -104.08, 10829.61],
        [-9051.67, -103.59, 10834, -9048.46, -102.03, 10836.72, -9048.45, -104.08, 10829.61],
        [-9048.46, -102.03, 10836.72, -9037.86, -102.03, 10827.8, -9048.45, -104.08, 10829.61],
        [-9044.12, -104.08, 10825.97, -9048.45, -104.08, 10829.61, -9043.86, -103.93, 10826.27],
        [-9048.45, -104.08, 10829.61, -9037.86, -102.03, 10827.8, -9043.86, -103.93, 10826.27],
        [-9043.86, -103.93, 10826.27, -9037.86, -102.03, 10827.8, -9040.51, -103.94, 10823.42],
        [-9040.51, -103.94, 10823.42, -9037.86, -102.03, 10827.8, -9037.29, -102.03, 10827.32],
        [-9037.29, -102.03, 10827.32, -9037.86, -102.03, 10827.8, -9033.89, -104.24, 10831.41],
        [-9037.86, -102.03, 10827.8, -9048.46, -102.03, 10836.72, -9033.89, -104.24, 10831.41],
        [-9033.89, -104.24, 10831.41, -9048.46, -102.03, 10836.72, -9045.65, -104.24, 10841.31],
        [-9048.46, -102.03, 10836.72, -9049.03, -102.03, 10837.2, -9045.65, -104.24, 10841.31]
      ]
    }],
    outline: [[-9040.61, 10824.48], [-9043.95, 10827.33], [-9044.21, 10827.02], [-9048.51, 10830.64], [-9049.86, 10829.18], [-9055.51, 10833.94], [-9054.43, 10835.22], [-9051.55, 10832.96], [-9045.56, 10840.24], [-9034.94, 10831.32]],
    balconies: [
      { on: [[-9045.56, 10840.24], [-9034.94, 10831.32]], s0: 0.5, s1: 13.25, floors: [-110.41, -107.66], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9045.56, 10840.24], [-9034.94, 10831.32]], s: 6.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9044.34, 10834.43, -101.13]]
  },
  {
    // A farmhouse at Aussergasse 21 (three storeys in the register) under two saddle roofs (ridges -87.7 and -87.0;
    // batches 24 and 22 of 11/1693/911, 217 m²), house and barn under one roof line by its size. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at
    // Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with
    // shutters, a few chalets).
    id: 'w317339692', name: 'the farmhouse at Aussergasse 21',
    exclude: [{ x: -9033.5, z: 10792.1, r: 3 }, { x: -9040.3, z: 10796.9, r: 3 }],
    floor: -99.45, storey: 3.19, base: -100.5, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -93.07, colour: C.logs },
    parts: [
      { ring: [[-9040.99, 10791.77], [-9042.06, 10790.26], [-9047.73, 10794.28], [-9040.76, 10804.12], [-9036.56, 10801.21], [-9037.45, 10800], [-9030, 10794.67], [-9030.53, 10793.93], [-9026.75, 10791.36], [-9031.37, 10784.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9037.33, -89.27, 10799.91, -9036.9, -89.53, 10800.52, -9036.72, -89.27, 10799.47],
        [-9036.72, -89.27, 10799.47, -9036.9, -89.53, 10800.52, -9032.94, -89.27, 10796.77],
        [-9036.9, -89.53, 10800.52, -9028.95, -89.53, 10794.85, -9032.94, -89.27, 10796.77],
        [-9028.95, -89.53, 10794.85, -9029.47, -89.22, 10794.12, -9032.94, -89.27, 10796.77],
        [-9032.94, -89.27, 10796.77, -9029.47, -89.22, 10794.12, -9035.74, -87.65, 10792.86],
        [-9029.47, -89.22, 10794.12, -9029.08, -87.65, 10788.09, -9035.74, -87.65, 10792.86],
        [-9041.46, -89.53, 10791.1, -9041.43, -89.51, 10791.14, -9040.85, -89.53, 10790.66],
        [-9040.85, -89.53, 10790.66, -9041.43, -89.51, 10791.14, -9040.81, -89.5, 10790.72],
        [-9041.43, -89.51, 10791.14, -9041.03, -89.23, 10791.7, -9040.81, -89.5, 10790.72],
        [-9041.03, -89.23, 10791.7, -9040.99, -89.2, 10791.77, -9040.81, -89.5, 10790.72],
        [-9040.99, -89.2, 10791.77, -9038.04, -89.2, 10789.66, -9040.81, -89.5, 10790.72],
        [-9040.81, -89.5, 10790.72, -9038.04, -89.2, 10789.66, -9037.87, -89.5, 10788.61],
        [-9038.04, -89.2, 10789.66, -9035.74, -87.65, 10792.86, -9037.87, -89.5, 10788.61],
        [-9035.74, -87.65, 10792.86, -9029.08, -87.65, 10788.09, -9037.87, -89.5, 10788.61],
        [-9037.87, -89.5, 10788.61, -9029.08, -87.65, 10788.09, -9031.19, -89.5, 10783.84],
        [-9031.19, -89.5, 10783.84, -9029.08, -87.65, 10788.09, -9028.46, -87.65, 10787.66],
        [-9028.46, -87.65, 10787.66, -9029.08, -87.65, 10788.09, -9025.69, -89.26, 10791.55],
        [-9029.08, -87.65, 10788.09, -9029.47, -89.22, 10794.12, -9025.69, -89.26, 10791.55],
        [-9040.94, -89.77, 10805.16, -9044.67, -86.95, 10798.6, -9045.28, -86.95, 10799.04],
        [-9045.28, -86.95, 10799.04, -9044.67, -86.95, 10798.6, -9048.78, -89.6, 10794.11],
        [-9041.88, -89.6, 10789.22, -9048.78, -89.6, 10794.11, -9040.81, -88.79, 10790.72],
        [-9048.78, -89.6, 10794.11, -9044.67, -86.95, 10798.6, -9040.81, -88.79, 10790.72],
        [-9044.67, -86.95, 10798.6, -9036.02, -86.95, 10792.47, -9040.81, -88.79, 10790.72],
        [-9040.81, -88.79, 10790.72, -9036.02, -86.95, 10792.47, -9037.87, -88.8, 10788.61],
        [-9037.87, -88.8, 10788.61, -9036.02, -86.95, 10792.47, -9035.41, -86.95, 10792.04],
        [-9035.41, -86.95, 10792.04, -9036.02, -86.95, 10792.47, -9031.89, -89.22, 10796.94],
        [-9031.89, -89.22, 10796.94, -9036.02, -86.95, 10792.47, -9036.4, -89.22, 10800.16],
        [-9036.02, -86.95, 10792.47, -9044.67, -86.95, 10798.6, -9036.4, -89.22, 10800.16],
        [-9044.67, -86.95, 10798.6, -9040.94, -89.77, 10805.16, -9036.4, -89.22, 10800.16],
        [-9036.4, -89.22, 10800.16, -9040.94, -89.77, 10805.16, -9035.5, -89.8, 10801.39]
      ]
    }],
    outline: [[-9040.99, 10791.77], [-9042.06, 10790.26], [-9047.73, 10794.28], [-9040.76, 10804.12], [-9036.56, 10801.21], [-9037.45, 10800], [-9030, 10794.67], [-9030.53, 10793.93], [-9026.75, 10791.36], [-9031.37, 10784.89]],
    balconies: [
      { on: [[-9040.76, 10804.12], [-9036.56, 10801.21]], s0: 0.5, s1: 4.5, floors: [-96.26, -93.07], depth: 1.1, rail: 'carved' },
      { on: [[-9037.45, 10800], [-9030, 10794.67]], s0: 0.5, s1: 8.5, floors: [-96.26, -93.07], depth: 1.1, rail: 'carved' },
      { on: [[-9030.53, 10793.93], [-9026.75, 10791.36]], s0: 0.5, s1: 4, floors: [-96.26, -93.07], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9042.06, 10790.26], [-9047.73, 10794.28]], s: 3.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9041.3, 10797.32, -86.05]]
  },
  {
    // A barn of 1900 at Chrüzaweg 11.1 under a saddle roof (ridge -104.5; batch 8 of 11/1693/911, 34 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a hay door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end
    // (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275538', name: 'the barn at Chrüzaweg 11.1',
    exclude: [{ x: -9035.9, z: 10852.9, r: 3 }],
    floor: -115.46, storey: 3.1, base: -116.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -112.36, colour: C.greyLogs },
    winUpTo: -112.36,
    parts: [
      { ring: [[-9031.83, 10853], [-9035.63, 10848.87], [-9040.08, 10852.97], [-9036.28, 10857.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9037.8, -104.55, 10850.87, -9034, -104.55, 10855, -9030.77, -106.09, 10853.04],
        [-9030.77, -106.09, 10853.04, -9034, -104.55, 10855, -9033.49, -104.55, 10855.55],
        [-9033.49, -104.55, 10855.55, -9034, -104.55, 10855, -9036.32, -106.09, 10858.15],
        [-9034, -104.55, 10855, -9037.8, -104.55, 10850.87, -9036.32, -106.09, 10858.15],
        [-9036.32, -106.09, 10858.15, -9037.8, -104.55, 10850.87, -9041.14, -106.09, 10852.92],
        [-9041.14, -106.09, 10852.92, -9037.8, -104.55, 10850.87, -9038.31, -104.55, 10850.32],
        [-9038.31, -104.55, 10850.32, -9037.8, -104.55, 10850.87, -9035.59, -106.09, 10847.81],
        [-9037.8, -104.55, 10850.87, -9030.77, -106.09, 10853.04, -9035.59, -106.09, 10847.81]
      ]
    }],
    outline: [[-9031.83, 10853], [-9035.63, 10848.87], [-9040.08, 10852.97], [-9036.28, 10857.09]],
    doors: [
      { on: [[-9035.63, 10848.87], [-9040.08, 10852.97]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An outbuilding of 1981 at Aussergasse 21.1 under a saddle roof (ridge -90.5; batch 21 of 11/1693/911, 59 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a
    // concrete foot and a wide door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at
    // Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with
    // shutters, a few chalets).
    id: 'w317339693', name: 'the workshop at Aussergasse 21.1',
    exclude: [{ x: -9022.3, z: 10783, r: 3 }],
    floor: -98.56, storey: 2.7, base: -99.61, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -95.86, colour: C.larch },
    winUpTo: -95.86,
    parts: [
      { ring: [[-9027.59, 10784.44], [-9025.56, 10783.54], [-9026.66, 10781.86], [-9020.87, 10778.05], [-9016.89, 10784.11], [-9022.68, 10787.91], [-9023.12, 10787.24], [-9025.71, 10787.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9025.92, -92.05, 10783.43, -9027.96, -92.89, 10784.33, -9025.79, -92.06, 10783.64],
        [-9027.96, -92.89, 10784.33, -9025.84, -92.89, 10787.57, -9025.79, -92.06, 10783.64],
        [-9025.79, -92.06, 10783.64, -9025.84, -92.89, 10787.57, -9023.41, -92.06, 10787.25],
        [-9023.41, -92.06, 10787.25, -9025.84, -92.89, 10787.57, -9023.25, -92.05, 10787.49],
        [-9019.41, -90.5, 10786.07, -9019.55, -90.5, 10785.86, -9022.75, -92.05, 10788.26],
        [-9022.75, -92.05, 10788.26, -9019.55, -90.5, 10785.86, -9023.41, -92.05, 10787.25],
        [-9023.41, -92.05, 10787.25, -9019.55, -90.5, 10785.86, -9025.79, -92.05, 10783.64],
        [-9019.55, -90.5, 10785.86, -9023.53, -90.5, 10779.81, -9025.79, -92.05, 10783.64],
        [-9025.79, -92.05, 10783.64, -9023.53, -90.5, 10779.81, -9027, -92.05, 10781.79],
        [-9027, -92.05, 10781.79, -9023.53, -90.5, 10779.81, -9023.67, -90.5, 10779.6],
        [-9023.67, -90.5, 10779.6, -9023.53, -90.5, 10779.81, -9020.79, -91.96, 10777.71],
        [-9020.79, -91.96, 10777.71, -9023.53, -90.5, 10779.81, -9016.54, -91.96, 10784.18],
        [-9023.53, -90.5, 10779.81, -9019.55, -90.5, 10785.86, -9016.54, -91.96, 10784.18],
        [-9019.55, -90.5, 10785.86, -9019.41, -90.5, 10786.07, -9016.54, -91.96, 10784.18]
      ]
    }],
    outline: [[-9027.59, 10784.44], [-9025.56, 10783.54], [-9026.66, 10781.86], [-9020.87, 10778.05], [-9016.89, 10784.11], [-9022.68, 10787.91], [-9023.12, 10787.24], [-9025.71, 10787.31]],
    doors: [
      { on: [[-9020.87, 10778.05], [-9026.66, 10781.86]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9016.89, 10784.11], [-9020.87, 10778.05]], s: 3.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Chrüzaweg 4 (three storeys in the register) under a saddle roof (ridge -98.3; batches 13, 3, 17, 7
    // and 10 of 11/1693/911, 223 m²) with a flat-roofed annex to the east (batch 5, roof -104.7). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at
    // Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with
    // shutters, a few chalets).
    id: 'w317339691', name: 'the farmhouse at Chrüzaweg 4',
    exclude: [{ x: -9013.2, z: 10804.4, r: 3 }, { x: -9018.7, z: 10813.4, r: 3 }, { x: -9024.2, z: 10820.6, r: 3 }, { x: -9027.3, z: 10818, r: 3 }, { x: -9010, z: 10805, r: 3 }, { x: -9019, z: 10803.8, r: 3 }],
    floor: -111.74, storey: 2.65, base: -112.79, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -103.79, colour: C.logs },
    parts: [
      { ring: [[-9014.56, 10802.86], [-9013.62, 10801.93], [-9010.86, 10804.73], [-9013.21, 10807.06]], roof: 0 },
      { ring: [[-9015.94, 10804.43], [-9010.14, 10810.03], [-9021.38, 10821.67], [-9027.42, 10815.87], [-9019.14, 10807.29]], roof: 1 },
      { ring: [[-9022.18, 10820.9], [-9024.47, 10818.69], [-9026.22, 10820.34], [-9024.05, 10822.66]], roof: 2 },
      { ring: [[-9026.33, 10814.67], [-9024.47, 10818.69], [-9027.31, 10821.37], [-9030.19, 10818.31]], roof: 3 },
      { ring: [[-9010.92, 10809.27], [-9013.21, 10807.06], [-9010.86, 10804.73], [-9012.79, 10802.77], [-9011, 10800.9], [-9006.78, 10804.95]], top: -104.65 },
      { ring: [[-9018.83, 10807.58], [-9014.56, 10802.86], [-9017.94, 10799.75], [-9023.58, 10805.67], [-9020.41, 10808.6]], roof: 4 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9013.03, -100.27, 10807.24, -9010.5, -101.09, 10804.73, -9013.16, -100.27, 10807.11],
        [-9013.16, -100.27, 10807.11, -9010.5, -101.09, 10804.73, -9013.21, -100.27, 10807.06],
        [-9015.94, -100.25, 10804.43, -9013.21, -100.27, 10807.06, -9014.52, -100.73, 10802.9],
        [-9013.21, -100.27, 10807.06, -9010.5, -101.09, 10804.73, -9014.52, -100.73, 10802.9],
        [-9010.5, -101.09, 10804.73, -9013.62, -101.09, 10801.58, -9014.52, -100.73, 10802.9],
        [-9014.52, -100.73, 10802.9, -9013.62, -101.09, 10801.58, -9014.56, -100.73, 10802.86],
        [-9014.56, -100.73, 10802.86, -9013.62, -101.09, 10801.58, -9014.69, -100.73, 10802.75],
        [-9014.69, -100.73, 10802.75, -9013.62, -101.09, 10801.58, -9014.75, -100.73, 10802.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9019.87, -99.58, 10806.6, -9021.71, -98.35, 10809.95, -9019.14, -99.58, 10807.29],
        [-9019.14, -99.58, 10807.29, -9021.71, -98.35, 10809.95, -9018.83, -99.58, 10807.58],
        [-9021.71, -98.35, 10809.95, -9015.68, -98.35, 10815.78, -9018.83, -99.58, 10807.58],
        [-9015.26, -101.33, 10803.7, -9015.94, -101, 10804.43, -9008.72, -101.33, 10810.01],
        [-9015.94, -101, 10804.43, -9018.83, -99.58, 10807.58, -9008.72, -101.33, 10810.01],
        [-9018.83, -99.58, 10807.58, -9015.68, -98.35, 10815.78, -9008.72, -101.33, 10810.01],
        [-9008.72, -101.33, 10810.01, -9015.68, -98.35, 10815.78, -9014.97, -98.35, 10816.47],
        [-9014.97, -98.35, 10816.47, -9015.68, -98.35, 10815.78, -9021.35, -101.27, 10823.08],
        [-9015.68, -98.35, 10815.78, -9021.71, -98.35, 10809.95, -9021.35, -101.27, 10823.08],
        [-9021.35, -101.27, 10823.08, -9021.71, -98.35, 10809.95, -9028.83, -101.28, 10815.89],
        [-9028.83, -101.28, 10815.89, -9021.71, -98.35, 10809.95, -9022.43, -98.35, 10809.26],
        [-9021.71, -98.35, 10809.95, -9019.87, -99.58, 10806.6, -9022.43, -98.35, 10809.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9022.18, -105.57, 10820.9, -9024.47, -105.59, 10818.69, -9024.05, -105.75, 10822.66],
        [-9024.47, -105.59, 10818.69, -9026.22, -105.75, 10820.34, -9024.05, -105.75, 10822.66]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9026.3, -102.48, 10814.71, -9026.33, -102.48, 10814.67, -9027.42, -102.72, 10815.87],
        [-9026.33, -102.48, 10814.67, -9030.19, -103.26, 10818.31, -9027.42, -102.72, 10815.87],
        [-9024.47, -102.69, 10818.69, -9027.42, -102.72, 10815.87, -9027.31, -103.26, 10821.37],
        [-9027.42, -102.72, 10815.87, -9030.19, -103.26, 10818.31, -9027.31, -103.26, 10821.37]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9018.11, -95.8, 10808.26, -9016.56, -95.01, 10806.58, -9018.83, -95.8, 10807.58],
        [-9016.56, -95.01, 10806.58, -9017.29, -95.01, 10805.9, -9018.83, -95.8, 10807.58],
        [-9018.83, -95.8, 10807.58, -9017.29, -95.01, 10805.9, -9019.14, -95.8, 10807.29],
        [-9017.29, -95.01, 10805.9, -9020.76, -95.01, 10802.71, -9019.14, -95.8, 10807.29],
        [-9021.1, -96.78, 10809.32, -9020.41, -96.43, 10808.6, -9025.01, -96.78, 10805.72],
        [-9020.41, -96.43, 10808.6, -9019.14, -95.8, 10807.29, -9025.01, -96.78, 10805.72],
        [-9019.14, -95.8, 10807.29, -9020.76, -95.01, 10802.71, -9025.01, -96.78, 10805.72],
        [-9025.01, -96.78, 10805.72, -9020.76, -95.01, 10802.71, -9021.49, -95.01, 10802.03],
        [-9021.49, -95.01, 10802.03, -9020.76, -95.01, 10802.71, -9017.98, -96.67, 10798.35],
        [-9020.76, -95.01, 10802.71, -9017.29, -95.01, 10805.9, -9017.98, -96.67, 10798.35],
        [-9017.98, -96.67, 10798.35, -9017.29, -95.01, 10805.9, -9013.11, -96.67, 10802.84],
        [-9017.29, -95.01, 10805.9, -9016.56, -95.01, 10806.58, -9013.11, -96.67, 10802.84]
      ]
    }],
    outline: [[-9020.41, 10808.6], [-9026.31, 10814.72], [-9026.33, 10814.67], [-9030.19, 10818.31], [-9027.31, 10821.37], [-9026.22, 10820.34], [-9024.05, 10822.66], [-9022.18, 10820.9], [-9021.38, 10821.67], [-9010.14, 10810.03], [-9010.92, 10809.27], [-9006.78, 10804.95], [-9011, 10800.9], [-9012.79, 10802.77], [-9013.62, 10801.93], [-9014.56, 10802.86], [-9017.94, 10799.75], [-9023.58, 10805.67]],
    balconies: [
      { on: [[-9021.38, 10821.67], [-9010.14, 10810.03]], s0: 0.5, s1: 15.5, floors: [-109.09, -106.44, -103.79], depth: 1.1, rail: 'carved' },
      { on: [[-9010.92, 10809.27], [-9006.78, 10804.95]], s0: 0.5, s1: 5.25, floors: [-109.09], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-9010.92, 10809.27], [-9006.78, 10804.95]], s: 2.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9016.96, 10813.3, -97.45]]
  },
  {
    // A house of 1966 at Oberer Riedweg 2 (Einfamilienhaus in the register, three storeys) under two saddle roofs (ridges
    // -73.6 and -77.8; batches 23 and 7 of 11/1693/912, 105 m²; the slab of its terrace under the ground, batches 3 and
    // 16, taken out). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white
    // render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the
    // chalets of the 1960s to today along the Riedweg and the Oberer Riedweg above the village (render under larch boards,
    // timber balconies to the valley).
    id: 'w317338770', name: 'the house at Oberer Riedweg 2',
    exclude: [{ x: -9009.4, z: 10736.6, r: 3 }, { x: -9003.5, z: 10739.6, r: 3 }, { x: -9012.1, z: 10732.1, r: 3 }],
    floor: -87.03, storey: 2.7, base: -88.08, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -78.93, colour: C.larch },
    parts: [
      { ring: [[-9002.41, 10736.14], [-9006.4, 10730.26], [-9016.4, 10737.03], [-9012.41, 10742.92]], roof: 0 },
      { ring: [[-9002.41, 10736.14], [-9000.49, 10738.98], [-9005.1, 10742.1], [-9007.02, 10739.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9011.94, -73.63, 10733.1, -9011.51, -73.63, 10733.73, -9006.2, -76.14, 10729.22],
        [-9001.99, -75.87, 10736.76, -9001.37, -76.14, 10736.34, -9002.41, -75.87, 10736.14],
        [-9001.37, -76.14, 10736.34, -9006.2, -76.14, 10729.22, -9002.41, -75.87, 10736.14],
        [-9002.41, -75.87, 10736.14, -9006.2, -76.14, 10729.22, -9004.78, -74.83, 10737.75],
        [-9006.2, -76.14, 10729.22, -9011.51, -73.63, 10733.73, -9004.78, -74.83, 10737.75],
        [-9011.51, -73.63, 10733.73, -9007.53, -73.63, 10739.61, -9004.78, -74.83, 10737.75],
        [-9004.36, -74.83, 10738.37, -9004.78, -74.83, 10737.75, -9007.11, -73.63, 10740.23],
        [-9004.78, -74.83, 10737.75, -9007.53, -73.63, 10739.61, -9007.11, -73.63, 10740.23],
        [-9007.11, -73.63, 10740.23, -9007.53, -73.63, 10739.61, -9012.61, -76.14, 10743.96],
        [-9012.61, -76.14, 10743.96, -9007.53, -73.63, 10739.61, -9017.44, -76.14, 10736.83],
        [-9007.53, -73.63, 10739.61, -9011.51, -73.63, 10733.73, -9017.44, -76.14, 10736.83],
        [-9011.51, -73.63, 10733.73, -9011.94, -73.63, 10733.1, -9017.44, -76.14, 10736.83]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9002.44, -77.82, 10741.2, -9002.86, -77.82, 10740.58, -9005.3, -79.06, 10743.14],
        [-9007.64, -79.06, 10739.69, -9005.3, -79.06, 10743.14, -9007.02, -78.79, 10739.27],
        [-9005.3, -79.06, 10743.14, -9002.86, -77.82, 10740.58, -9007.02, -78.79, 10739.27],
        [-9002.86, -77.82, 10740.58, -9004.36, -77.82, 10738.37, -9007.02, -78.79, 10739.27],
        [-9007.02, -78.79, 10739.27, -9004.36, -77.82, 10738.37, -9004.78, -77.82, 10737.75],
        [-9002.41, -78.86, 10736.14, -9004.78, -77.82, 10737.75, -9001.99, -78.86, 10736.76],
        [-9004.78, -77.82, 10737.75, -9004.36, -77.82, 10738.37, -9001.99, -78.86, 10736.76],
        [-9004.36, -77.82, 10738.37, -9002.86, -77.82, 10740.58, -9001.99, -78.86, 10736.76],
        [-9001.37, -79.13, 10736.34, -9001.99, -78.86, 10736.76, -8999.45, -79.13, 10739.18],
        [-9001.99, -78.86, 10736.76, -9002.86, -77.82, 10740.58, -8999.45, -79.13, 10739.18],
        [-9002.86, -77.82, 10740.58, -9002.44, -77.82, 10741.2, -8999.45, -79.13, 10739.18]
      ]
    }],
    outline: [[-9006.4, 10730.26], [-9016.4, 10737.03], [-9012.41, 10742.92], [-9007.02, 10739.27], [-9005.1, 10742.1], [-9000.49, 10738.98]],
    balconies: [
      { on: [[-9012.41, 10742.92], [-9002.41, 10736.14]], s0: 0.5, s1: 6.5, floors: [-81.63, -78.93], depth: 1.3, rail: 'timber' },
      { on: [[-9005.1, 10742.1], [-9000.49, 10738.98]], s0: 0.5, s1: 5, floors: [-84.33, -81.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9006.4, 10730.26], [-9016.4, 10737.03]], s: 6.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9010.99, 10736.1, -72.73]]
  },
  {
    // A house at Chrüzaweg 9 (three storeys in the register) under a saddle roof (ridge -101.5; batches 11 and 19 of
    // 11/1693/911, 118 m²), its annex Chrüzaweg 9.1 (OpenStreetMap's w1531577878) in batch 19. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render, green shutters and timber
    // balconies to the valley are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west
    // end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275535', name: 'the house at Chrüzaweg 9',
    exclude: [{ x: -9002.3, z: 10815.2, r: 3 }, { x: -8997, z: 10817.3, r: 3 }],
    floor: -114.21, storey: 2.65, base: -115.26, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531577878'],
    parts: [
      { ring: [[-9002.4, 10819.49], [-9002.75, 10819.85], [-9006.16, 10816.49], [-9000.41, 10810.64], [-8998.2, 10812.81]], roof: 0 },
      { ring: [[-8996.19, 10810.79], [-8990.42, 10816.53], [-8997.76, 10823.95], [-9003.62, 10818.29]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8997.85, -101.86, 10812.46, -9000.41, -102.63, 10809.93, -8998.2, -101.86, 10812.81],
        [-8998.2, -101.86, 10812.81, -9000.41, -102.63, 10809.93, -8999.64, -101.86, 10814.27],
        [-9000.41, -102.63, 10809.93, -9006.87, -102.64, 10816.5, -8999.64, -101.86, 10814.27],
        [-8999.64, -101.86, 10814.27, -9006.87, -102.64, 10816.5, -9003.62, -101.86, 10818.29],
        [-9002.05, -101.38, 10819.84, -9002.4, -101.49, 10819.49, -9002.75, -101.38, 10820.56],
        [-9002.4, -101.49, 10819.49, -9003.62, -101.86, 10818.29, -9002.75, -101.38, 10820.56],
        [-9003.62, -101.86, 10818.29, -9006.87, -102.64, 10816.5, -9002.75, -101.38, 10820.56]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-9000.35, -101.46, 10813.57, -8999.64, -101.46, 10814.27, -8996.2, -103.48, 10809.37],
        [-8996.2, -103.48, 10809.37, -8999.64, -101.46, 10814.27, -8989, -103.48, 10816.53],
        [-8999.64, -101.46, 10814.27, -8993.85, -101.46, 10820.01, -8989, -103.48, 10816.53],
        [-8989, -103.48, 10816.53, -8993.85, -101.46, 10820.01, -8993.14, -101.46, 10820.71],
        [-8993.14, -101.46, 10820.71, -8993.85, -101.46, 10820.01, -8997.74, -103.87, 10825.35],
        [-8997.74, -103.87, 10825.35, -8993.85, -101.46, 10820.01, -9002.75, -103.92, 10820.56],
        [-8993.85, -101.46, 10820.01, -8999.64, -101.46, 10814.27, -9002.75, -103.92, 10820.56],
        [-9002.75, -103.92, 10820.56, -8999.64, -101.46, 10814.27, -9005.04, -103.92, 10818.3],
        [-8999.64, -101.46, 10814.27, -9000.35, -101.46, 10813.57, -9005.04, -103.92, 10818.3]
      ]
    }],
    outline: [[-9002.39, 10819.48], [-8997.76, 10823.95], [-8990.42, 10816.53], [-8996.19, 10810.79], [-8998.2, 10812.81], [-9000.41, 10810.64], [-9006.16, 10816.49], [-9002.75, 10819.85]],
    balconies: [
      { on: [[-9006.16, 10816.49], [-9002.75, 10819.85]], s0: 0.5, s1: 4.25, floors: [-108.91, -106.26], depth: 1.3, rail: 'timber' },
      { on: [[-9003.62, 10818.29], [-8997.76, 10823.95]], s0: 1.75, s1: 7.5, floors: [-108.91, -106.26], depth: 1.3, rail: 'timber' },
      { on: [[-8997.76, 10823.95], [-8990.42, 10816.53]], s0: 5.5, s1: 9.25, floors: [-111.56], depth: 1.3, rail: 'timber' },
      { on: [[-8997.76, 10823.95], [-8990.42, 10816.53]], s0: 0.5, s1: 9.75, floors: [-108.91, -106.26], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-9000.41, 10810.64], [-9006.16, 10816.49]], s: 4.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8998.46, 10816.71, -100.56]]
  },
  {
    // A house of flats of 1970 at Riedweg 1 (three storeys in the register) under a saddle roof (ridge -88.4; batch 24 of
    // 11/1693/912, 69 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its address
    // found other houses): white render under a storey of larch boards, brown shutters and timber balconies to the valley
    // are guessed after the chalets of the 1960s to today along the Riedweg and the Oberer Riedweg above the village
    // (render under larch boards, timber balconies to the valley).
    id: 'w317338769', name: 'the house at Riedweg 1',
    exclude: [{ x: -8996.5, z: 10752.5, r: 3 }],
    floor: -99.74, storey: 3.15, base: -100.79, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -93.44, colour: C.larch },
    parts: [
      { ring: [[-8997.89, 10758.47], [-8990.55, 10751.78], [-8995.24, 10746.63], [-9002.58, 10753.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8997.96, -90.35, 10759.89, -9000.18, -88.43, 10755.96, -9000.92, -88.43, 10756.64],
        [-9000.92, -88.43, 10756.64, -9000.18, -88.43, 10755.96, -9003.99, -90.35, 10753.26],
        [-9003.99, -90.35, 10753.26, -9000.18, -88.43, 10755.96, -8995.17, -90.35, 10745.22],
        [-9000.18, -88.43, 10755.96, -8992.83, -88.43, 10749.27, -8995.17, -90.35, 10745.22],
        [-8995.17, -90.35, 10745.22, -8992.83, -88.43, 10749.27, -8992.09, -88.43, 10748.6],
        [-8992.09, -88.43, 10748.6, -8992.83, -88.43, 10749.27, -8989.13, -90.35, 10751.84],
        [-8992.83, -88.43, 10749.27, -9000.18, -88.43, 10755.96, -8989.13, -90.35, 10751.84],
        [-9000.18, -88.43, 10755.96, -8997.96, -90.35, 10759.89, -8989.13, -90.35, 10751.84]
      ]
    }],
    outline: [[-8997.89, 10758.47], [-8990.55, 10751.78], [-8995.24, 10746.63], [-9002.58, 10753.33]],
    balconies: [
      { on: [[-8997.89, 10758.47], [-8990.55, 10751.78]], s0: 0.5, s1: 9.25, floors: [-96.59, -93.44], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8997.89, 10758.47], [-8990.55, 10751.78]], s: 4.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8997.22, 10754.49, -87.53]]
  },
  {
    // The houses at Chrüzaweg 2 (three storeys in the register) and Aussergasse 19 (of 1950, OpenStreetMap's w1332829753)
    // under two saddle roofs (ridges -95.5 and -98.4; batches 26 and 16 of 11/1693/911, 132 m²; batch 26 holds the north
    // half of the one and the other). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): cream render, brown shutters and timber balconies to the valley are guessed after the old houses of the
    // Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs,
    // village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w317338771', name: 'the houses at Chrüzaweg 2 and Aussergasse 19',
    exclude: [{ x: -8986.4, z: 10776.8, r: 3 }, { x: -8988.3, z: 10784.8, r: 3 }],
    floor: -108.62, storey: 2.65, base: -109.67, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1332829753'],
    parts: [
      { ring: [[-8990.49, 10781.43], [-8993.09, 10776.73], [-8983.44, 10771.42], [-8979.69, 10778.35], [-8987.27, 10782.62]], roof: 0 },
      { ring: [[-8983.65, 10780.63], [-8982.35, 10782.99], [-8991.84, 10788.22], [-8994.28, 10783.8], [-8990.37, 10781.65], [-8990.49, 10781.43]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8983.04, -98.09, 10770.06, -8989, -95.5, 10773.32, -8978.34, -98.02, 10778.73],
        [-8989, -95.5, 10773.32, -8988.51, -95.5, 10774.2, -8978.34, -98.02, 10778.73],
        [-8988.51, -95.5, 10774.2, -8984.64, -95.5, 10781.21, -8978.34, -98.02, 10778.73],
        [-8978.34, -98.02, 10778.73, -8984.64, -95.5, 10781.21, -8984.16, -95.5, 10782.08],
        [-8984.16, -95.5, 10782.08, -8984.64, -95.5, 10781.21, -8986.78, -96.77, 10783.49],
        [-8986.78, -96.77, 10783.49, -8984.64, -95.5, 10781.21, -8987.27, -96.77, 10782.62],
        [-8987.27, -96.77, 10782.62, -8984.64, -95.5, 10781.21, -8988.52, -96.77, 10780.35],
        [-8984.64, -95.5, 10781.21, -8988.51, -95.5, 10774.2, -8988.52, -96.77, 10780.35],
        [-8990.49, -97.73, 10781.43, -8988.52, -96.77, 10780.35, -8990.98, -97.73, 10780.56],
        [-8988.52, -96.77, 10780.35, -8988.51, -95.5, 10774.2, -8990.98, -97.73, 10780.56],
        [-8991.85, -98.16, 10781.04, -8990.98, -97.73, 10780.56, -8994.45, -98.16, 10776.33],
        [-8990.98, -97.73, 10780.56, -8988.51, -95.5, 10774.2, -8994.45, -98.16, 10776.33],
        [-8988.51, -95.5, 10774.2, -8989, -95.5, 10773.32, -8994.45, -98.16, 10776.33]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8988.81, -99.76, 10786.55, -8985.96, -98.37, 10784.98, -8986.78, -98.37, 10783.49],
        [-8986.78, -98.37, 10783.49, -8985.96, -98.37, 10784.98, -8984.79, -99.5, 10781.29],
        [-8982.78, -100.42, 10780.13, -8983.65, -100.02, 10780.63, -8980.99, -100.42, 10783.38],
        [-8983.65, -100.02, 10780.63, -8984.79, -99.5, 10781.29, -8980.99, -100.42, 10783.38],
        [-8984.79, -99.5, 10781.29, -8985.96, -98.37, 10784.98, -8980.99, -100.42, 10783.38],
        [-8980.99, -100.42, 10783.38, -8985.96, -98.37, 10784.98, -8985.48, -98.37, 10785.86],
        [-8988.33, -99.76, 10787.43, -8985.48, -98.37, 10785.86, -8988.33, -99.76, 10787.42],
        [-8985.48, -98.37, 10785.86, -8985.96, -98.37, 10784.98, -8988.33, -99.76, 10787.42],
        [-8985.96, -98.37, 10784.98, -8988.81, -99.76, 10786.55, -8988.33, -99.76, 10787.42],
        [-8988.33, -99.76, 10787.42, -8988.81, -99.76, 10786.55, -8992.24, -101.55, 10789.58],
        [-8988.81, -99.76, 10786.55, -8991.25, -99.76, 10782.13, -8992.24, -101.55, 10789.58],
        [-8992.24, -101.55, 10789.58, -8991.25, -99.76, 10782.13, -8995.64, -101.55, 10783.41],
        [-8995.64, -101.55, 10783.41, -8991.25, -99.76, 10782.13, -8991.73, -99.76, 10781.26],
        [-8991.85, -99.76, 10781.04, -8991.73, -99.76, 10781.26, -8990.98, -99.33, 10780.56],
        [-8990.98, -99.33, 10780.56, -8991.73, -99.76, 10781.26, -8990.49, -99.33, 10781.43],
        [-8991.73, -99.76, 10781.26, -8991.25, -99.76, 10782.13, -8990.49, -99.33, 10781.43],
        [-8988.52, -98.37, 10780.35, -8990.49, -99.33, 10781.43, -8987.27, -98.37, 10782.62],
        [-8990.49, -99.33, 10781.43, -8991.25, -99.76, 10782.13, -8987.27, -98.37, 10782.62],
        [-8991.25, -99.76, 10782.13, -8988.81, -99.76, 10786.55, -8987.27, -98.37, 10782.62],
        [-8988.81, -99.76, 10786.55, -8986.78, -98.37, 10783.49, -8987.27, -98.37, 10782.62],
        [-8986.78, -98.37, 10783.49, -8984.79, -99.5, 10781.29, -8987.27, -98.37, 10782.62]
      ]
    }],
    outline: [[-8983.76, 10780.64], [-8979.69, 10778.35], [-8983.44, 10771.42], [-8993.09, 10776.73], [-8990.37, 10781.65], [-8994.28, 10783.8], [-8991.84, 10788.22], [-8982.35, 10782.99], [-8983.65, 10780.63]],
    balconies: [
      { on: [[-8987.27, 10782.62], [-8979.69, 10778.35]], s0: 4.25, s1: 8, floors: [-105.97, -103.32, -100.67], depth: 1.3, rail: 'timber' },
      { on: [[-8991.84, 10788.22], [-8982.35, 10782.99]], s0: 0.5, s1: 10.25, floors: [-105.97], depth: 1.3, rail: 'timber' },
      { on: [[-8991.84, 10788.22], [-8982.35, 10782.99]], s0: 0.75, s1: 10.25, floors: [-103.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8987.27, 10782.62], [-8979.69, 10778.35]], s: 4.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8985.76, 10783.5, -97.47]]
  },
  {
    // A barn of 1900 at Chrüzaweg 7.1 under a saddle roof (ridge -100.4; batch 25 of 11/1693/911, 44 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser
    // farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275534', name: 'the barn at Chrüzaweg 7.1',
    exclude: [{ x: -8981.5, z: 10806.9, r: 3 }],
    floor: -111.45, storey: 3.16, base: -112.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -108.29, colour: C.barn },
    winUpTo: -108.29,
    parts: [
      { ring: [[-8976.91, 10807.65], [-8980.32, 10802.37], [-8986.16, 10806.12], [-8982.74, 10811.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8979.16, -100.41, 10810, -8979.57, -100.41, 10809.37, -8982.96, -101.84, 10812.46],
        [-8979.57, -100.41, 10809.37, -8982.99, -100.41, 10804.08, -8982.96, -101.84, 10812.46],
        [-8982.96, -101.84, 10812.46, -8982.99, -100.41, 10804.08, -8987.2, -101.84, 10805.9],
        [-8987.2, -101.84, 10805.9, -8982.99, -100.41, 10804.08, -8983.39, -100.41, 10803.45],
        [-8983.39, -100.41, 10803.45, -8982.99, -100.41, 10804.08, -8980.1, -101.79, 10801.33],
        [-8982.99, -100.41, 10804.08, -8979.57, -100.41, 10809.37, -8980.1, -101.79, 10801.33],
        [-8980.1, -101.79, 10801.33, -8979.57, -100.41, 10809.37, -8975.87, -101.79, 10807.87],
        [-8979.57, -100.41, 10809.37, -8979.16, -100.41, 10810, -8975.87, -101.79, 10807.87]
      ]
    }],
    outline: [[-8976.91, 10807.65], [-8980.32, 10802.37], [-8986.16, 10806.12], [-8982.74, 10811.42]],
    doors: [
      { on: [[-8980.32, 10802.37], [-8986.16, 10806.12]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8982.74, 10811.42], [-8976.91, 10807.65]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Aussergasse 24 (two storeys in the register) under two saddle roofs (ridges -92.8 and -90.2; batches
    // 5 and 8 of 11/1693/912, 67 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are guessed after the old
    // houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and
    // dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w317338768', name: 'the farmhouse at Aussergasse 24',
    exclude: [{ x: -8973.8, z: 10754.9, r: 3 }, { x: -8975.3, z: 10759.3, r: 3 }],
    floor: -102.88, storey: 2.67, base: -103.93, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -97.54, colour: C.logs },
    parts: [
      { ring: [[-8971, 10755.76], [-8971.33, 10753.22], [-8976.42, 10753.92], [-8976.11, 10756.29]], roof: 0 },
      { ring: [[-8974.11, 10755.98], [-8980.37, 10756.97], [-8979.39, 10762.81], [-8970.3, 10761.14], [-8971, 10755.76]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8973.13, -90.23, 10752.46, -8973.01, -90.23, 10753.45, -8970.46, -91.54, 10752.09],
        [-8970.13, -91.54, 10754.7, -8970.46, -91.54, 10752.09, -8971.13, -91.06, 10754.77],
        [-8970.46, -91.54, 10752.09, -8973.01, -90.23, 10753.45, -8971.13, -91.06, 10754.77],
        [-8973.01, -90.23, 10753.45, -8972.82, -90.24, 10754.89, -8971.13, -91.06, 10754.77],
        [-8971, -91.06, 10755.76, -8971.13, -91.06, 10754.77, -8972.69, -90.23, 10755.88],
        [-8971.13, -91.06, 10754.77, -8972.82, -90.24, 10754.89, -8972.69, -90.23, 10755.88],
        [-8972.69, -90.23, 10755.88, -8972.82, -90.24, 10754.89, -8974.11, -90.6, 10755.98],
        [-8972.82, -90.24, 10754.89, -8973.01, -90.23, 10753.45, -8974.12, -90.61, 10755.98],
        [-8977.1, -91.39, 10756.45, -8976.11, -91.13, 10756.29, -8977.54, -91.39, 10753.06],
        [-8976.11, -91.13, 10756.29, -8974.12, -90.61, 10755.98, -8977.54, -91.39, 10753.06],
        [-8974.12, -90.61, 10755.98, -8973.01, -90.23, 10753.45, -8977.54, -91.39, 10753.06],
        [-8973.01, -90.23, 10753.45, -8973.13, -90.23, 10752.46, -8977.54, -91.39, 10753.06]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8973.36, -92.8, 10761.71, -8974.11, -92.8, 10755.98, -8981.52, -94.79, 10756.14],
        [-8981.52, -94.79, 10756.14, -8974.11, -92.8, 10755.98, -8974.23, -92.8, 10754.98],
        [-8974.23, -92.8, 10754.98, -8974.11, -92.8, 10755.98, -8972.82, -93.49, 10754.89],
        [-8972.82, -93.49, 10754.89, -8974.11, -92.8, 10755.98, -8972.69, -93.49, 10755.88],
        [-8974.11, -92.8, 10755.98, -8973.36, -92.8, 10761.71, -8972.69, -93.49, 10755.88],
        [-8972.69, -93.49, 10755.88, -8973.36, -92.8, 10761.71, -8971, -94.31, 10755.76],
        [-8971.13, -94.31, 10754.77, -8971, -94.31, 10755.76, -8970.13, -94.79, 10754.7],
        [-8970.13, -94.79, 10754.7, -8971, -94.31, 10755.76, -8969.19, -94.79, 10761.96],
        [-8971, -94.31, 10755.76, -8973.36, -92.8, 10761.71, -8969.19, -94.79, 10761.96],
        [-8969.19, -94.79, 10761.96, -8973.36, -92.8, 10761.71, -8973.23, -92.8, 10762.7],
        [-8973.23, -92.8, 10762.7, -8973.36, -92.8, 10761.71, -8980.21, -94.71, 10763.97],
        [-8973.36, -92.8, 10761.71, -8981.52, -94.79, 10756.14, -8980.21, -94.71, 10763.97]
      ]
    }],
    outline: [[-8976.11, 10756.3], [-8980.37, 10756.97], [-8979.39, 10762.81], [-8970.3, 10761.14], [-8971.33, 10753.22], [-8976.42, 10753.92]],
    balconies: [
      { on: [[-8979.39, 10762.81], [-8970.3, 10761.14]], s0: 0.5, s1: 8.5, floors: [-100.21, -97.54], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8974.11, 10755.98], [-8980.37, 10756.97]], s: 3.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8973.87, 10753.77, -89.33]]
  },
  {
    // A house at Riedweg 3 (two storeys in the register) under a saddle roof (ridge -84.4; batch 22 of 11/1693/912, 117
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under
    // a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the
    // 1960s to today along the Riedweg and the Oberer Riedweg above the village (render under larch boards, timber
    // balconies to the valley).
    id: 'w317338763', name: 'the house at Riedweg 3',
    exclude: [{ x: -8972.4, z: 10720.5, r: 3 }],
    floor: -95.07, storey: 2.65, base: -96.12, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -89.77, colour: C.larch },
    parts: [
      { ring: [[-8970.4, 10712.93], [-8971.29, 10714.45], [-8973.63, 10713.14], [-8979.64, 10723.88], [-8972.1, 10728.1], [-8965.23, 10715.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8964.55, -87.18, 10715.63, -8968.63, -84.41, 10721.89, -8968.19, -84.41, 10722.13],
        [-8968.19, -84.41, 10722.13, -8968.63, -84.41, 10721.89, -8971.91, -87.18, 10728.78],
        [-8971.91, -87.18, 10728.78, -8968.63, -84.41, 10721.89, -8980.32, -87.18, 10724.07],
        [-8968.63, -84.41, 10721.89, -8976.17, -84.41, 10717.67, -8980.32, -87.18, 10724.07],
        [-8980.32, -87.18, 10724.07, -8976.17, -84.41, 10717.67, -8976.61, -84.41, 10717.43],
        [-8976.61, -84.41, 10717.43, -8976.17, -84.41, 10717.67, -8973.82, -86.53, 10712.46],
        [-8973.82, -86.53, 10712.46, -8976.17, -84.41, 10717.67, -8971.47, -86.53, 10713.77],
        [-8976.17, -84.41, 10717.67, -8968.63, -84.41, 10721.89, -8971.47, -86.53, 10713.77],
        [-8968.63, -84.41, 10721.89, -8964.55, -87.18, 10715.63, -8971.47, -86.53, 10713.77],
        [-8971.47, -86.53, 10713.77, -8964.55, -87.18, 10715.63, -8970.58, -87.18, 10712.25]
      ]
    }],
    outline: [[-8970.4, 10712.93], [-8971.29, 10714.45], [-8973.63, 10713.14], [-8979.64, 10723.88], [-8972.1, 10728.1], [-8965.23, 10715.82]],
    balconies: [
      { on: [[-8972.1, 10728.1], [-8965.23, 10715.82]], s0: 0.5, s1: 12.75, floors: [-92.42], depth: 1.3, rail: 'timber' },
      { on: [[-8972.1, 10728.1], [-8965.23, 10715.82]], s0: 0.5, s1: 13.5, floors: [-89.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8972.1, 10728.1], [-8965.23, 10715.82]], s: 7.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8970.7, 10719.7, -83.51]]
  },
  {
    // A house at Riedweg 5 (two storeys in the register) under a saddle roof (ridge -73.2; batch 6 of 11/1693/912, 131
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a storey of larch boards, green shutters and timber balconies to the valley are guessed after the chalets of the
    // 1960s to today along the Riedweg and the Oberer Riedweg above the village (render under larch boards, timber
    // balconies to the valley).
    id: 'w317338764', name: 'the house at Riedweg 5',
    exclude: [{ x: -8966.5, z: 10689.4, r: 3 }],
    floor: -84.78, storey: 2.76, base: -85.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -79.26, colour: C.larch },
    parts: [
      { ring: [[-8957.98, 10687.18], [-8964.76, 10681.32], [-8975.02, 10692.89], [-8972.14, 10695.29], [-8970.95, 10693.92], [-8966.85, 10697.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8976.45, -76.41, 10693, -8967.51, -73.24, 10684.42, -8968.29, -73.24, 10683.78],
        [-8968.29, -73.24, 10683.78, -8967.51, -73.24, 10684.42, -8964.86, -74.72, 10679.91],
        [-8967.51, -73.24, 10684.42, -8960.56, -73.24, 10690.2, -8964.86, -74.72, 10679.91],
        [-8964.86, -74.72, 10679.91, -8960.56, -73.24, 10690.2, -8956.58, -74.66, 10687.07],
        [-8956.58, -74.66, 10687.07, -8960.56, -73.24, 10690.2, -8959.79, -73.24, 10690.83],
        [-8959.79, -73.24, 10690.83, -8960.56, -73.24, 10690.2, -8966.75, -76, 10698.98],
        [-8966.75, -76, 10698.98, -8960.56, -73.24, 10690.2, -8970.86, -75.95, 10695.34],
        [-8960.56, -73.24, 10690.2, -8967.51, -73.24, 10684.42, -8970.86, -75.95, 10695.34],
        [-8967.51, -73.24, 10684.42, -8976.45, -76.41, 10693, -8970.86, -75.95, 10695.34],
        [-8970.86, -75.95, 10695.34, -8976.45, -76.41, 10693, -8972.02, -76.41, 10696.68]
      ]
    }],
    outline: [[-8957.98, 10687.18], [-8964.76, 10681.32], [-8975.02, 10692.89], [-8972.14, 10695.29], [-8970.95, 10693.92], [-8966.85, 10697.56]],
    balconies: [
      { on: [[-8966.85, 10697.56], [-8957.98, 10687.18]], s0: 0.5, s1: 13, floors: [-82.02, -79.26], depth: 1.3, rail: 'timber' },
      { on: [[-8966.85, 10697.56], [-8957.98, 10687.18]], s0: 6.75, s1: 12.25, floors: [-76.5], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8964.76, 10681.32], [-8975.02, 10692.89]], s: 7.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8965.89, 10686.94, -72.34]]
  },
  {
    // A farmhouse of 1950 at Chrüzaweg 5 (Einfamilienhaus in the register) under a saddle roof (ridge -94.9; batch 4 of
    // 11/1693/911, 160 m²), house and barn under one roof by its size. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a
    // carved balcony are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end
    // (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275533', name: 'the farmhouse at Chrüzaweg 5',
    exclude: [{ x: -8966.2, z: 10785.6, r: 3 }],
    floor: -109.85, storey: 3.13, base: -110.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -100.46, colour: C.logs },
    parts: [
      { ring: [[-8956.32, 10784.85], [-8961.16, 10777.14], [-8976.08, 10786.5], [-8971.25, 10794.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8958.12, -94.89, 10780.58, -8958.76, -94.89, 10780.97, -8955.29, -97.32, 10785.09],
        [-8955.29, -97.32, 10785.09, -8958.76, -94.89, 10780.97, -8971.49, -97.32, 10795.25],
        [-8958.76, -94.89, 10780.97, -8973.68, -94.89, 10790.34, -8971.49, -97.32, 10795.25],
        [-8971.49, -97.32, 10795.25, -8973.68, -94.89, 10790.34, -8974.32, -94.89, 10790.73],
        [-8974.32, -94.89, 10790.73, -8973.68, -94.89, 10790.34, -8977.12, -97.32, 10786.27],
        [-8973.68, -94.89, 10790.34, -8958.76, -94.89, 10780.97, -8977.12, -97.32, 10786.27],
        [-8977.12, -97.32, 10786.27, -8958.76, -94.89, 10780.97, -8960.92, -97.32, 10776.11],
        [-8958.76, -94.89, 10780.97, -8958.12, -94.89, 10780.58, -8960.92, -97.32, 10776.11]
      ]
    }],
    outline: [[-8956.32, 10784.85], [-8961.16, 10777.14], [-8976.08, 10786.5], [-8971.25, 10794.21]],
    balconies: [
      { on: [[-8971.25, 10794.21], [-8956.32, 10784.85]], s0: 0.5, s1: 7, floors: [-106.72], depth: 1.1, rail: 'carved' },
      { on: [[-8971.25, 10794.21], [-8956.32, 10784.85]], s0: 0.5, s1: 17, floors: [-103.59, -100.46], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8961.16, 10777.14], [-8976.08, 10786.5]], s: 8.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8964.27, 10783.37, -93.99]]
  },
  {
    // A house of 1990 at Aussergasse 22 (three storeys in the register) under a saddle roof (ridge -92.5; batch 18 of
    // 11/1693/912, 180 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the
    // old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone
    // and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w317338762', name: 'the house at Aussergasse 22',
    exclude: [{ x: -8945.3, z: 10722.2, r: 3 }],
    floor: -105.26, storey: 2.98, base: -106.31, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -99.3, colour: C.larch },
    parts: [
      { ring: [[-8935.92, 10722.74], [-8943.49, 10713.23], [-8949.75, 10718.33], [-8950.62, 10717.32], [-8954.78, 10720.7], [-8951.94, 10724.23], [-8953.71, 10726.17], [-8949.4, 10731.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8955.02, -94.95, 10726.12, -8949.71, -94.95, 10732.81, -8953.26, -94.03, 10724.19],
        [-8949.71, -94.95, 10732.81, -8943.57, -92.63, 10730.1, -8953.26, -94.03, 10724.19],
        [-8943.57, -92.63, 10730.1, -8943.33, -92.52, 10729.92, -8953.26, -94.03, 10724.19],
        [-8943.33, -92.52, 10729.92, -8943.95, -92.52, 10729.13, -8953.26, -94.03, 10724.19],
        [-8943.95, -92.52, 10729.13, -8952.28, -92.52, 10718.67, -8953.26, -94.03, 10724.19],
        [-8953.26, -94.03, 10724.19, -8952.28, -92.52, 10718.67, -8956.19, -94.03, 10720.55],
        [-8956.19, -94.03, 10720.55, -8952.28, -92.52, 10718.67, -8952.9, -92.52, 10717.88],
        [-8952.9, -92.52, 10717.88, -8952.28, -92.52, 10718.67, -8950.5, -93.55, 10715.93],
        [-8950.5, -93.55, 10715.93, -8952.28, -92.52, 10718.67, -8949.63, -93.57, 10716.94],
        [-8952.28, -92.52, 10718.67, -8943.95, -92.52, 10729.13, -8949.63, -93.57, 10716.94],
        [-8943.33, -96.28, 10711.82, -8949.63, -93.57, 10716.94, -8934.51, -96.28, 10722.9],
        [-8949.63, -93.57, 10716.94, -8943.95, -92.52, 10729.13, -8934.51, -96.28, 10722.9],
        [-8943.95, -92.52, 10729.13, -8943.33, -92.52, 10729.92, -8934.51, -96.28, 10722.9]
      ]
    }],
    outline: [[-8935.92, 10722.74], [-8943.49, 10713.23], [-8949.75, 10718.33], [-8950.62, 10717.32], [-8954.78, 10720.7], [-8951.94, 10724.23], [-8953.71, 10726.17], [-8949.4, 10731.58]],
    balconies: [
      { on: [[-8949.4, 10731.58], [-8935.92, 10722.74]], s0: 0.5, s1: 15.5, floors: [-102.28, -99.3], depth: 1.3, rail: 'timber' },
      { on: [[-8949.4, 10731.58], [-8935.92, 10722.74]], s0: 2.25, s1: 9.75, floors: [-96.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8943.49, 10713.23], [-8949.75, 10718.33]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8945.97, 10725.15, -91.62]]
  },
  {
    // A house of 2023 at Riedweg 7 (three storeys in the register) under a saddle roof (ridge -81.2; batch 19 of
    // 11/1693/912, 141 m²). A web search for the address found a new chalet of fresh larch boards on a white concrete foot
    // with garage doors on Wiesen's slope (not sure it is this house), taken for the look: fresh larch boards over a white
    // concrete foot with garage doors, dark frames and balconies of larch to the valley.
    id: 'w1332827047', name: 'the house at Riedweg 7',
    exclude: [{ x: -8938.3, z: 10682.9, r: 3 }],
    floor: -91.03, storey: 3.3, base: -92.08, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -87.73, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8929.79, 10682.07], [-8936.91, 10674.48], [-8946.82, 10683.79], [-8939.69, 10691.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8946.82, -83.87, 10683.79, -8939.69, -83.87, 10691.37, -8942.39, -81.16, 10679.63],
        [-8939.69, -83.87, 10691.37, -8935.26, -81.16, 10687.21, -8942.39, -81.16, 10679.63],
        [-8935.26, -81.16, 10687.21, -8929.79, -83.87, 10682.07, -8942.39, -81.16, 10679.63],
        [-8942.39, -81.16, 10679.63, -8929.79, -83.87, 10682.07, -8936.91, -83.87, 10674.48]
      ]
    }],
    outline: [[-8929.79, 10682.07], [-8936.91, 10674.48], [-8946.82, 10683.79], [-8939.69, 10691.37]],
    balconies: [
      { on: [[-8939.69, 10691.37], [-8929.79, 10682.07]], s0: 0.5, s1: 13, floors: [-87.73], depth: 1.6, rail: 'timberLight' },
      { on: [[-8939.69, 10691.37], [-8929.79, 10682.07]], s0: 4.5, s1: 8.25, floors: [-84.43], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-8939.69, 10691.37], [-8929.79, 10682.07]], s: 6.79, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[-8939.69, 10691.37], [-8929.79, 10682.07]], s: 3.4, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8939.69, 10691.37], [-8929.79, 10682.07]], s: 10.19, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // The houses of 1950 at Chrüzaweg 3 and Chrüzaweg 1 (OpenStreetMap's w1531577875) under one saddle roof (ridge -100.3;
    // batch 10 of 11/1693/912, 155 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render, green shutters and timber balconies to the valley are guessed after the old houses of the
    // Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs,
    // village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275528', name: 'the row of houses at Chrüzaweg 1 and 3',
    exclude: [{ x: -8934.2, z: 10761.2, r: 3 }],
    floor: -112.51, storey: 3.21, base: -113.56, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531577875'],
    parts: [
      { ring: [[-8931.04, 10763.05], [-8930.55, 10763.74], [-8938.27, 10770.11], [-8943.74, 10762.38], [-8936.13, 10755.84], [-8935.51, 10756.71], [-8929.26, 10752.25], [-8924.8, 10758.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8938.8, -102.82, 10758.14, -8940.14, -102.82, 10759.09, -8940.05, -102.76, 10759.22],
        [-8940.05, -100.31, 10759.22, -8934.54, -100.31, 10767.02, -8936.11, -100.93, 10762.3],
        [-8926.83, -100.93, 10755.68, -8936.11, -100.93, 10762.3, -8931.04, -102.5, 10763.05],
        [-8936.11, -100.93, 10762.3, -8934.54, -100.31, 10767.02, -8931.04, -102.5, 10763.05],
        [-8931.06, -102.5, 10763.02, -8931.04, -102.5, 10763.04, -8930.45, -102.82, 10762.58],
        [-8930.45, -102.82, 10762.58, -8931.04, -102.5, 10763.05, -8929.54, -102.82, 10763.87],
        [-8929.54, -102.82, 10763.87, -8931.04, -102.5, 10763.05, -8934.1, -100.31, 10767.64],
        [-8931.04, -102.5, 10763.05, -8934.54, -100.31, 10767.02, -8934.1, -100.31, 10767.64],
        [-8934.1, -100.31, 10767.64, -8934.54, -100.31, 10767.02, -8938.42, -102.82, 10771.2],
        [-8938.42, -102.82, 10771.2, -8934.54, -100.31, 10767.02, -8944.74, -102.82, 10762.26],
        [-8934.54, -100.31, 10767.02, -8940.05, -100.31, 10759.22, -8944.74, -102.82, 10762.26],
        [-8944.74, -102.82, 10762.26, -8940.05, -100.31, 10759.22, -8940.49, -100.31, 10758.6],
        [-8934.9, -102.82, 10756.28, -8935.99, -102.82, 10754.74, -8935.45, -102.53, 10756.67],
        [-8935.99, -102.82, 10754.74, -8940.49, -100.31, 10758.6, -8935.45, -102.53, 10756.67],
        [-8940.49, -100.31, 10758.6, -8940.05, -100.31, 10759.22, -8935.45, -102.53, 10756.67],
        [-8940.05, -100.31, 10759.22, -8936.11, -100.93, 10762.3, -8935.45, -102.53, 10756.67],
        [-8936.11, -100.93, 10762.3, -8926.83, -100.93, 10755.68, -8935.45, -102.53, 10756.67],
        [-8935.51, -102.53, 10756.71, -8935.45, -102.53, 10756.67, -8935.95, -102.82, 10756.1],
        [-8935.95, -102.82, 10756.1, -8935.45, -102.53, 10756.67, -8929.08, -102.82, 10751.2],
        [-8935.45, -102.53, 10756.67, -8926.83, -100.93, 10755.68, -8929.08, -102.82, 10751.2],
        [-8929.08, -102.82, 10751.2, -8926.83, -100.93, 10755.68, -8926.22, -100.93, 10755.24],
        [-8926.22, -100.93, 10755.24, -8926.83, -100.93, 10755.68, -8923.75, -102.82, 10758.73],
        [-8926.83, -100.93, 10755.68, -8931.04, -102.5, 10763.05, -8923.75, -102.82, 10758.73],
        [-8923.75, -102.82, 10758.73, -8931.04, -102.5, 10763.05, -8930.62, -102.82, 10763.63]
      ]
    }],
    outline: [[-8931.04, 10763.05], [-8930.55, 10763.74], [-8938.27, 10770.11], [-8943.74, 10762.38], [-8936.13, 10755.84], [-8935.51, 10756.71], [-8929.26, 10752.25], [-8924.8, 10758.55]],
    balconies: [
      { on: [[-8938.27, 10770.11], [-8930.55, 10763.74]], s0: 0.5, s1: 7, floors: [-109.3], depth: 1.3, rail: 'timber' },
      { on: [[-8938.27, 10770.11], [-8930.55, 10763.74]], s0: 0.5, s1: 9.5, floors: [-106.09], depth: 1.3, rail: 'timber' },
      { on: [[-8931.04, 10763.05], [-8924.8, 10758.55]], s0: 1.25, s1: 7, floors: [-109.3], depth: 1.3, rail: 'timber' },
      { on: [[-8931.04, 10763.05], [-8924.8, 10758.55]], s0: 0.5, s1: 7, floors: [-106.09], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8936.13, 10755.84], [-8943.74, 10762.38]], s: 5.02, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8935.6, 10763.96, -99.41]]
  },
  {
    // A house of 1934 at Aussergasse 20 (three storeys in the register) under a saddle roof (ridge -88.5; batch 14 of
    // 11/1693/912, 185 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // ochre render, green shutters and timber balconies to the valley are guessed after the old houses of the Chrüzaweg
    // and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses
    // of about 1900–1950 with shutters, a few chalets).
    id: 'w317338761', name: 'the house at Aussergasse 20',
    exclude: [{ x: -8923.5, z: 10711.2, r: 3 }],
    floor: -102.32, storey: 2.67, base: -103.37, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8921.59, 10702.34], [-8927.85, 10707.46], [-8928.6, 10706.32], [-8933, 10709.86], [-8930.42, 10713.54], [-8931.93, 10715.23], [-8927.95, 10720.37], [-8922.04, 10717.72], [-8914.1, 10711.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8934.35, -90.6, 10709.66, -8928.92, -88.47, 10706.58, -8929.54, -88.47, 10705.79],
        [-8929.54, -88.47, 10705.79, -8928.92, -88.47, 10706.58, -8928.38, -88.96, 10704.85],
        [-8928.38, -88.96, 10704.85, -8928.92, -88.47, 10706.58, -8927.63, -88.93, 10705.99],
        [-8928.92, -88.47, 10706.58, -8920.93, -88.47, 10716.9, -8927.63, -88.93, 10705.99],
        [-8921.43, -91.58, 10700.92, -8927.63, -88.93, 10705.99, -8912.68, -91.62, 10712.02],
        [-8927.63, -88.93, 10705.99, -8920.93, -88.47, 10716.9, -8912.68, -91.62, 10712.02],
        [-8912.68, -91.62, 10712.02, -8920.93, -88.47, 10716.9, -8920.32, -88.47, 10717.69],
        [-8920.32, -88.47, 10717.69, -8920.93, -88.47, 10716.9, -8921.53, -88.98, 10718.59],
        [-8933.23, -91.45, 10715.18, -8928.26, -91.45, 10721.61, -8931.7, -90.67, 10713.46],
        [-8928.26, -91.45, 10721.61, -8921.53, -88.98, 10718.59, -8931.7, -90.67, 10713.46],
        [-8921.53, -88.98, 10718.59, -8920.93, -88.47, 10716.9, -8931.7, -90.67, 10713.46],
        [-8920.93, -88.47, 10716.9, -8928.92, -88.47, 10706.58, -8931.7, -90.67, 10713.46],
        [-8928.92, -88.47, 10706.58, -8934.35, -90.6, 10709.66, -8931.7, -90.67, 10713.46]
      ]
    }],
    outline: [[-8921.59, 10702.34], [-8927.85, 10707.46], [-8928.6, 10706.32], [-8933, 10709.86], [-8930.42, 10713.54], [-8931.93, 10715.23], [-8927.95, 10720.37], [-8922.04, 10717.72], [-8914.1, 10711.83]],
    balconies: [
      { on: [[-8927.95, 10720.37], [-8922.04, 10717.72]], s0: 0.5, s1: 5.75, floors: [-96.98, -94.31], depth: 1.3, rail: 'timber' },
      { on: [[-8922.04, 10717.72], [-8914.1, 10711.83]], s0: 0.5, s1: 4, floors: [-99.65], depth: 1.3, rail: 'timber' },
      { on: [[-8922.04, 10717.72], [-8914.1, 10711.83]], s0: 0.5, s1: 9.25, floors: [-96.98, -94.31], depth: 1.3, rail: 'timber' },
      { on: [[-8922.04, 10717.72], [-8914.1, 10711.83]], s0: 0.5, s1: 3.5, floors: [-91.64], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8921.59, 10702.34], [-8927.85, 10707.46]], s: 4.04, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8927.02, 10710.51, -87.57]]
  },
  {
    // A farmhouse at Chrüzaweg 7 (three storeys in the register) under two saddle roofs (ridges -108.6 and -112.4; batch
    // 23 of 11/1693/911 and batch 4 of 11/1694/911, 180 m²), house and barn by their size. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // green shutters and a carved balcony are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at
    // Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with
    // shutters, a few chalets).
    id: 'w314275527', name: 'the farmhouse at Chrüzaweg 7',
    exclude: [{ x: -8911.5, z: 10779.1, r: 3 }, { x: -8906.2, z: 10784.6, r: 3 }],
    floor: -124.05, storey: 2.91, base: -125.1, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -118.23, colour: C.logs },
    parts: [
      { ring: [[-8913.84, 10783.02], [-8913.53, 10783.6], [-8904.27, 10778.67], [-8906.84, 10773.93], [-8911.93, 10776.7], [-8912.51, 10775.67], [-8918.84, 10779.42], [-8916.22, 10784.25]], roof: 0 },
      { ring: [[-8913.37, 10783.52], [-8909.18, 10791.38], [-8898.98, 10785.95], [-8903.23, 10777.97]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8911.74, -108.58, 10776.02, -8911.5, -108.58, 10776.46, -8906.64, -110.94, 10773.26],
        [-8911.5, -108.58, 10776.46, -8908.95, -108.58, 10781.17, -8906.64, -110.94, 10773.26],
        [-8906.64, -110.94, 10773.26, -8908.95, -108.58, 10781.17, -8903.59, -110.94, 10778.88],
        [-8903.59, -110.94, 10778.88, -8908.95, -108.58, 10781.17, -8908.71, -108.58, 10781.61],
        [-8908.71, -108.58, 10781.61, -8908.95, -108.58, 10781.17, -8913.73, -110.74, 10784.28],
        [-8913.73, -110.74, 10784.28, -8908.95, -108.58, 10781.17, -8914.05, -110.74, 10783.69],
        [-8908.95, -108.58, 10781.17, -8911.5, -108.58, 10776.46, -8914.05, -110.74, 10783.69],
        [-8916.43, -111.75, 10784.92, -8914.05, -110.74, 10783.69, -8919.51, -111.75, 10779.23],
        [-8914.05, -110.74, 10783.69, -8911.5, -108.58, 10776.46, -8919.51, -111.75, 10779.23],
        [-8911.5, -108.58, 10776.46, -8911.74, -108.58, 10776.02, -8919.51, -111.75, 10779.23],
        [-8919.51, -111.75, 10779.23, -8911.74, -108.58, 10776.02, -8912.32, -108.59, 10774.98]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8898.3, -114.64, 10786.16, -8903.49, -112.36, 10788.36, -8903.25, -112.36, 10788.8],
        [-8903.25, -112.36, 10788.8, -8903.49, -112.36, 10788.36, -8909.38, -115.15, 10792.06],
        [-8913.83, -115.03, 10783.05, -8914.1, -115.15, 10783.19, -8913.53, -115.03, 10783.6],
        [-8914.1, -115.15, 10783.19, -8909.38, -115.15, 10792.06, -8913.53, -115.03, 10783.6],
        [-8913.53, -115.03, 10783.6, -8909.38, -115.15, 10792.06, -8913.37, -114.95, 10783.52],
        [-8909.38, -115.15, 10792.06, -8903.49, -112.36, 10788.36, -8913.37, -114.95, 10783.52],
        [-8913.37, -114.95, 10783.52, -8903.49, -112.36, 10788.36, -8907.68, -112.36, 10780.49],
        [-8907.68, -112.36, 10780.49, -8903.49, -112.36, 10788.36, -8904.27, -113.93, 10778.67],
        [-8903.49, -112.36, 10788.36, -8898.3, -114.64, 10786.16, -8904.27, -113.93, 10778.67],
        [-8904.57, -113.93, 10778.12, -8904.33, -113.93, 10778.56, -8903.02, -114.64, 10777.29],
        [-8904.33, -113.93, 10778.56, -8904.27, -113.93, 10778.67, -8903.02, -114.64, 10777.29],
        [-8904.27, -113.93, 10778.67, -8898.3, -114.64, 10786.16, -8903.02, -114.64, 10777.29]
      ]
    }],
    outline: [[-8913.37, 10783.52], [-8909.18, 10791.38], [-8898.98, 10785.95], [-8903.23, 10777.97], [-8904.32, 10778.57], [-8906.84, 10773.93], [-8911.93, 10776.7], [-8912.51, 10775.67], [-8918.84, 10779.42], [-8916.22, 10784.25], [-8913.84, 10783.02], [-8913.53, 10783.6]],
    balconies: [
      { on: [[-8909.18, 10791.38], [-8898.98, 10785.95]], s0: 0.5, s1: 11, floors: [-121.14, -118.23], depth: 1.1, rail: 'carved' },
      { on: [[-8909.18, 10791.38], [-8898.98, 10785.95]], s0: 5.25, s1: 7.5, floors: [-115.32], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8906.84, 10773.93], [-8911.93, 10776.7]], s: 2.9, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8904.01, 10785.47, -111.46]]
  },
  {
    // A house of flats of 1960 at Hauptstrasse 42 (four storeys in the register) under a saddle roof (ridge -120.6; batch
    // 20 of 11/1693/911, 70 m²). A web search for the address found a white house of flats of the 1960s with balcony bands
    // of grey-brown boards on Wiesen's slope (not sure it is this one), taken for the look: white render, brown shutters,
    // timber balconies to the valley.
    id: 'w314277421', name: 'the house of flats at Hauptstrasse 42',
    exclude: [{ x: -8911.3, z: 10808.8, r: 3 }],
    floor: -133.17, storey: 2.65, base: -134.22, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8909.79, 10803.01], [-8917.41, 10809.05], [-8912.95, 10814.67], [-8905.33, 10808.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8908.35, -120.57, 10812.3, -8908.97, -120.57, 10811.52, -8913.11, -122.93, 10816.08],
        [-8908.97, -120.57, 10811.52, -8913.43, -120.57, 10805.89, -8913.11, -122.93, 10816.08],
        [-8913.11, -122.93, 10816.08, -8913.43, -120.57, 10805.89, -8918.81, -122.93, 10808.88],
        [-8918.81, -122.93, 10808.88, -8913.43, -120.57, 10805.89, -8914.05, -120.57, 10805.11],
        [-8914.05, -120.57, 10805.11, -8913.43, -120.57, 10805.89, -8909.63, -122.7, 10801.6],
        [-8909.63, -122.7, 10801.6, -8913.43, -120.57, 10805.89, -8903.92, -122.7, 10808.8],
        [-8913.43, -120.57, 10805.89, -8908.97, -120.57, 10811.52, -8903.92, -122.7, 10808.8],
        [-8908.97, -120.57, 10811.52, -8908.35, -120.57, 10812.3, -8903.92, -122.7, 10808.8]
      ]
    }],
    outline: [[-8909.79, 10803.01], [-8917.41, 10809.05], [-8912.95, 10814.67], [-8905.33, 10808.64]],
    balconies: [
      { on: [[-8912.95, 10814.67], [-8905.33, 10808.64]], s0: 0.5, s1: 9, floors: [-130.52, -127.87, -125.22], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8912.95, 10814.67], [-8905.33, 10808.64]], s: 4.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8909.64, 10809.22, -119.67]]
  },
  {
    // A house of flats of 1900 at Aussergasse 17 (three storeys in the register) under a saddle roof (ridge -95.7; batch 5
    // of 11/1694/912, 63 m²) with its lower parts to the west (batches 17 and 11 of 11/1693/912) and the annex between it
    // and the row (OpenStreetMap's w1333456578, batch 15 of 11/1693/912, its gently pitched roof at -101.3). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render, green shutters and
    // timber balconies are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end
    // (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275529', name: 'the house at Aussergasse 17',
    exclude: [{ x: -8911.9, z: 10740.4, r: 3 }, { x: -8915.1, z: 10742.5, r: 3 }, { x: -8908.5, z: 10743.8, r: 3 }, { x: -8907.1, z: 10738, r: 3 }],
    floor: -111.59, storey: 2.75, base: -112.64, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1333456578'],
    parts: [
      { ring: [[-8912.52, 10737.18], [-8914.94, 10739.21], [-8911.16, 10743.73], [-8908.82, 10741.77]], top: -95.45 },
      { ring: [[-8910.78, 10743.89], [-8912.41, 10741.7], [-8912.28, 10741.61], [-8914.24, 10739.27], [-8913.15, 10738.36], [-8913.36, 10738.09], [-8919.45, 10743.07], [-8917.88, 10745.09], [-8916.83, 10744.32], [-8914.92, 10746.91]], roof: 0 },
      { ring: [[-8912.76, 10741.03], [-8913.46, 10741.55], [-8909.53, 10746.82], [-8903.77, 10742.52], [-8904.38, 10741.7], [-8907.43, 10743.48], [-8909.13, 10741.38], [-8911.1, 10743.02]], top: -100.12 },
      { ring: [[-8901.49, 10740.02], [-8906.22, 10732.56], [-8912.73, 10736.93], [-8907.43, 10743.48]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8910.78, -101.33, 10743.89, -8910.93, -101.34, 10743.69, -8914.92, -101.49, 10746.91],
        [-8914.92, -101.49, 10746.91, -8910.93, -101.34, 10743.69, -8915.07, -101.5, 10746.7],
        [-8915.07, -101.5, 10746.7, -8910.93, -101.34, 10743.69, -8915.5, -101.52, 10746.11],
        [-8910.93, -101.34, 10743.69, -8912.41, -101.41, 10741.7, -8915.5, -101.52, 10746.11],
        [-8917.88, -101.66, 10745.09, -8917.68, -101.65, 10744.94, -8919.45, -101.76, 10743.07],
        [-8917.68, -101.65, 10744.94, -8916.83, -101.61, 10744.32, -8919.45, -101.76, 10743.07],
        [-8913.15, -101.46, 10738.36, -8913.36, -101.47, 10738.09, -8913.34, -101.47, 10738.52],
        [-8913.34, -101.47, 10738.52, -8913.36, -101.47, 10738.09, -8913.51, -101.48, 10738.66],
        [-8913.51, -101.48, 10738.66, -8913.36, -101.47, 10738.09, -8914.24, -101.51, 10739.27],
        [-8913.36, -101.47, 10738.09, -8919.45, -101.76, 10743.07, -8914.24, -101.51, 10739.27],
        [-8919.45, -101.76, 10743.07, -8916.83, -101.61, 10744.32, -8914.24, -101.51, 10739.27],
        [-8914.24, -101.51, 10739.27, -8916.83, -101.61, 10744.32, -8913.81, -101.48, 10739.78],
        [-8916.83, -101.61, 10744.32, -8915.5, -101.52, 10746.11, -8913.81, -101.48, 10739.78],
        [-8915.5, -101.52, 10746.11, -8912.41, -101.41, 10741.7, -8913.81, -101.48, 10739.78],
        [-8913.81, -101.48, 10739.78, -8912.41, -101.41, 10741.7, -8912.28, -101.41, 10741.61]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8910.07, -95.66, 10740.22, -8903.86, -95.66, 10736.28, -8906, -97.79, 10731.52],
        [-8906, -97.79, 10731.52, -8903.86, -95.66, 10736.28, -8903.23, -95.66, 10735.88],
        [-8900.46, -97.8, 10740.26, -8903.23, -95.66, 10735.88, -8900.86, -97.8, 10740.51],
        [-8903.23, -95.66, 10735.88, -8903.86, -95.66, 10736.28, -8900.86, -97.8, 10740.51],
        [-8900.86, -97.8, 10740.51, -8903.86, -95.66, 10736.28, -8907.61, -97.68, 10744.45],
        [-8903.86, -95.66, 10736.28, -8910.07, -95.66, 10740.22, -8907.61, -97.68, 10744.45],
        [-8907.61, -97.68, 10744.45, -8910.07, -95.66, 10740.22, -8910.71, -95.66, 10740.62],
        [-8910.71, -95.66, 10740.62, -8910.07, -95.66, 10740.22, -8913.83, -97.69, 10736.76],
        [-8910.07, -95.66, 10740.22, -8906, -97.79, 10731.52, -8913.83, -97.69, 10736.76],
        [-8906, -97.79, 10731.52, -8905.99, -97.8, 10731.5, -8913.83, -97.69, 10736.76]
      ]
    }],
    outline: [[-8901.49, 10740.02], [-8906.22, 10732.56], [-8912.73, 10736.93], [-8912.52, 10737.18], [-8914.94, 10739.21], [-8914.85, 10739.31], [-8919.45, 10743.07], [-8917.88, 10745.09], [-8916.83, 10744.32], [-8914.92, 10746.91], [-8911.39, 10744.33], [-8909.53, 10746.82], [-8903.77, 10742.52], [-8904.38, 10741.7]],
    balconies: [
      { on: [[-8914.92, 10746.91], [-8910.78, 10743.89]], s0: 0.5, s1: 4.25, floors: [-106.09], depth: 1.3, rail: 'timber' },
      { on: [[-8909.53, 10746.82], [-8903.77, 10742.52]], s0: 0.5, s1: 5.5, floors: [-108.84], depth: 1.3, rail: 'timber' },
      { on: [[-8909.53, 10746.82], [-8903.77, 10742.52]], s0: 0.5, s1: 6.5, floors: [-106.09, -103.34], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8906.22, 10732.56], [-8912.73, 10736.93]], s: 3.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8909.78, 10744.29, -100.43]]
  },
  {
    // The Kinderhotel Muchetta at Aussergasse 18 (of 1934, four storeys in the register) under its stepped saddle roofs
    // (ridge -83.8; batch 0 of 11/1694/912, 322 m²) with a flat-roofed link to the east (batch 4). A web search for its
    // name found its own pictures (sure): white render, dark-brown timber balconies under wide eaves, a ground floor of
    // round arches (not modelled: windows), taken for the look.
    id: 'w317338759', name: 'Kinderhotel Muchetta',
    exclude: [{ x: -8888.2, z: 10691.3, r: 3 }, { x: -8901.8, z: 10696.2, r: 3 }],
    floor: -102.33, storey: 2.76, base: -103.38, colour: C.white, shutters: SHUTTERS.none, bay: 0.95, plinth: 0.35,
    parts: [
      { ring: [[-8892.09, 10690.93], [-8887.95, 10687.92], [-8884.51, 10688.64], [-8884.39, 10688.79], [-8887.85, 10691.59], [-8886.72, 10693.01], [-8889.09, 10694.73]], top: -95.34 },
      { ring: [[-8915.52, 10696.93], [-8901.72, 10685.65], [-8899.09, 10688.91], [-8895.74, 10686.31], [-8888.17, 10695.89], [-8891.09, 10698.53], [-8905.13, 10706.96], [-8906.77, 10704.85], [-8908.29, 10706.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8902.39, -83.79, 10702.65, -8910.29, -83.79, 10692.68, -8906.16, -86.06, 10705.64],
        [-8908.45, -87.44, 10707.45, -8906.16, -86.06, 10705.64, -8916.91, -87.44, 10696.78],
        [-8906.16, -86.06, 10705.64, -8910.29, -83.79, 10692.68, -8916.91, -87.44, 10696.78],
        [-8916.91, -87.44, 10696.78, -8910.29, -83.79, 10692.68, -8910.91, -83.79, 10691.9],
        [-8905.71, -87.44, 10687.67, -8910.91, -83.79, 10691.9, -8905.09, -87.44, 10688.45],
        [-8910.91, -83.79, 10691.9, -8910.29, -83.79, 10692.68, -8905.09, -87.44, 10688.45],
        [-8905.09, -87.44, 10688.45, -8910.29, -83.79, 10692.68, -8897.14, -87.44, 10698.48],
        [-8910.29, -83.79, 10692.68, -8902.39, -83.79, 10702.65, -8897.14, -87.44, 10698.48],
        [-8900.58, -89.55, 10687.53, -8894.26, -89.61, 10695.04, -8900.6, -89.54, 10687.48],
        [-8899.64, -90.16, 10686.68, -8900.41, -89.66, 10687.32, -8898.94, -90.16, 10687.53],
        [-8900.41, -89.66, 10687.32, -8900.6, -89.54, 10687.48, -8898.94, -90.16, 10687.53],
        [-8895.57, -92.19, 10684.91, -8898.94, -90.16, 10687.53, -8886.81, -92.12, 10696.01],
        [-8886.81, -92.12, 10696.01, -8898.94, -90.16, 10687.53, -8890.59, -89.64, 10699.42],
        [-8898.94, -90.16, 10687.53, -8891.28, -89.64, 10698.59, -8890.59, -89.64, 10699.42],
        [-8890.59, -89.64, 10699.42, -8891.28, -89.64, 10698.59, -8896.14, -92.19, 10701.09],
        [-8891.28, -89.64, 10698.59, -8896.44, -92, 10700.16, -8896.14, -92.19, 10701.09],
        [-8896.14, -92.19, 10701.09, -8896.44, -92, 10700.16, -8896.75, -92.19, 10700.36],
        [-8896.75, -92.19, 10700.36, -8896.44, -92, 10700.16, -8897.84, -92.21, 10699.04],
        [-8897.84, -92.21, 10699.04, -8896.44, -92, 10700.16, -8897.14, -91.74, 10698.48],
        [-8897.14, -91.74, 10698.48, -8896.44, -92, 10700.16, -8897.12, -91.72, 10698.47],
        [-8897.12, -91.72, 10698.47, -8896.44, -92, 10700.16, -8897.03, -91.66, 10698.38],
        [-8896.44, -92, 10700.16, -8891.28, -89.64, 10698.59, -8897.03, -91.66, 10698.38],
        [-8897.03, -91.66, 10698.38, -8891.28, -89.64, 10698.59, -8893.83, -89.61, 10695.55],
        [-8891.28, -89.64, 10698.59, -8898.94, -90.16, 10687.53, -8893.82, -89.61, 10695.55],
        [-8893.82, -89.61, 10695.55, -8898.94, -90.16, 10687.53, -8894.27, -89.61, 10695.02],
        [-8898.94, -90.16, 10687.53, -8900.6, -89.54, 10687.48, -8894.27, -89.61, 10695.02],
        [-8893.83, -89.61, 10695.55, -8894.26, -89.61, 10695.04, -8897.12, -87.46, 10698.46],
        [-8894.26, -89.61, 10695.04, -8900.58, -89.55, 10687.53, -8897.12, -87.46, 10698.46],
        [-8897.12, -87.46, 10698.46, -8900.58, -89.55, 10687.53, -8897.15, -87.44, 10698.47],
        [-8897.15, -87.44, 10698.47, -8900.58, -89.55, 10687.53, -8905.09, -87.44, 10688.45],
        [-8905.71, -87.44, 10687.67, -8905.09, -87.44, 10688.45, -8901.57, -90.17, 10684.22],
        [-8905.09, -87.44, 10688.45, -8900.79, -89.68, 10686.83, -8901.57, -90.17, 10684.22],
        [-8899.64, -90.16, 10686.68, -8901.57, -90.17, 10684.22, -8900.41, -89.68, 10687.32],
        [-8901.57, -90.17, 10684.22, -8900.79, -89.68, 10686.83, -8900.41, -89.68, 10687.32],
        [-8900.41, -89.68, 10687.32, -8900.79, -89.68, 10686.83, -8900.6, -89.56, 10687.48],
        [-8900.79, -89.68, 10686.83, -8905.09, -87.44, 10688.45, -8900.6, -89.56, 10687.48],
        [-8900.6, -89.56, 10687.48, -8905.09, -87.44, 10688.45, -8900.61, -89.55, 10687.49],
        [-8906.77, -93.68, 10704.85, -8907.56, -93.68, 10705.47, -8906.16, -93.68, 10705.64],
        [-8907.56, -93.68, 10705.47, -8905.3, -93.68, 10708.37, -8906.16, -93.68, 10705.64],
        [-8897.84, -93.68, 10699.04, -8906.16, -93.68, 10705.64, -8896.75, -93.68, 10700.36],
        [-8906.16, -93.68, 10705.64, -8905.3, -93.68, 10708.37, -8896.75, -93.68, 10700.36],
        [-8905.3, -93.68, 10708.37, -8893.89, -93.68, 10699.37, -8896.75, -93.68, 10700.36],
        [-8893.89, -93.68, 10699.37, -8896.34, -93.68, 10700.11, -8896.75, -93.68, 10700.36],
        [-8893.83, -89.61, 10695.55, -8891.28, -89.64, 10698.59, -8893.82, -89.61, 10695.55],
        [-8900.6, -89.54, 10687.48, -8894.26, -89.61, 10695.04, -8894.27, -89.61, 10695.02]
      ]
    }],
    steps: [
      [-8906.16, -86.06, 10705.63, -8906.16, -93.68, 10705.63, -8902.39, -83.79, 10702.64],
      [-8893.83, -89.61, 10695.55, -8897.12, -87.46, 10698.46, -8897.03, -91.66, 10698.38],
      [-8897.03, -91.66, 10698.38, -8897.12, -87.46, 10698.46, -8897.12, -91.72, 10698.46],
      [-8897.12, -87.46, 10698.46, -8897.14, -87.44, 10698.48, -8897.12, -91.72, 10698.46],
      [-8897.12, -91.72, 10698.46, -8897.14, -87.44, 10698.48, -8897.14, -91.74, 10698.48],
      [-8897.14, -91.74, 10698.48, -8897.14, -87.44, 10698.48, -8897.84, -92.21, 10699.04],
      [-8897.14, -87.44, 10698.48, -8902.39, -83.79, 10702.64, -8897.84, -92.21, 10699.04],
      [-8902.39, -83.79, 10702.64, -8906.16, -93.68, 10705.63, -8897.84, -92.21, 10699.04],
      [-8906.16, -93.68, 10705.63, -8897.84, -93.68, 10699.04, -8897.84, -92.21, 10699.04],
      [-8897.84, -93.68, 10699.04, -8896.75, -93.68, 10700.35, -8897.84, -92.21, 10699.04],
      [-8897.84, -92.21, 10699.04, -8896.75, -93.68, 10700.35, -8896.75, -92.19, 10700.35],
      [-8896.75, -93.68, 10700.35, -8896.65, -93.68, 10700.28, -8896.75, -92.19, 10700.35],
      [-8896.75, -92.19, 10700.35, -8896.65, -93.68, 10700.28, -8896.65, -92.13, 10700.28],
      [-8896.65, -93.68, 10700.28, -8896.51, -93.68, 10700.18, -8896.65, -92.13, 10700.28],
      [-8896.65, -92.13, 10700.28, -8896.51, -93.68, 10700.18, -8896.51, -92.04, 10700.18],
      [-8896.44, -92, 10700.16, -8896.34, -93.68, 10700.11, -8896.34, -91.95, 10700.11],
      [-8896.34, -91.95, 10700.11, -8896.34, -93.68, 10700.11, -8891.28, -89.63, 10698.59],
      [-8891.28, -89.63, 10698.59, -8896.34, -93.68, 10700.11, -8891.09, -89.73, 10698.53]
    ],
    outline: [[-8908.29, 10706.05], [-8906.77, 10704.85], [-8905.13, 10706.96], [-8891.09, 10698.53], [-8888.17, 10695.89], [-8889.09, 10694.73], [-8886.72, 10693.01], [-8887.85, 10691.59], [-8884.39, 10688.79], [-8884.51, 10688.64], [-8887.95, 10687.92], [-8892.09, 10690.93], [-8895.74, 10686.31], [-8899.09, 10688.91], [-8901.72, 10685.65], [-8915.52, 10696.93]],
    balconies: [
      { on: [[-8905.13, 10706.96], [-8891.09, 10698.53]], s0: 5, s1: 8.25, floors: [-99.57], depth: 1.6, rail: 'timber' },
      { on: [[-8905.13, 10706.96], [-8891.09, 10698.53]], s0: 0.5, s1: 15.75, floors: [-96.81], depth: 1.6, rail: 'timber' },
      { on: [[-8905.13, 10706.96], [-8891.09, 10698.53]], s0: 12.25, s1: 15.75, floors: [-94.05], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-8887.85, 10691.59], [-8884.39, 10688.79]], s: 2.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8904.67, 10698.33, -82.89]]
  },
  {
    // A house at Hauptstrasse 40 (two storeys in the register) under a saddle roof (ridge -107.4; batch 13 of 11/1694/912,
    // 99 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): light grey
    // render, green shutters and timber balconies to the valley are guessed after the houses along the Hauptstrasse at the
    // village's west end (houses of flats of the 1960s, village houses with shutters).
    id: 'w314275526', name: 'the house at Hauptstrasse 40',
    exclude: [{ x: -8895.2, z: 10758, r: 3 }],
    floor: -118.73, storey: 2.96, base: -119.78, colour: C.lightGrey, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8888.13, 10758.65], [-8892.93, 10751.25], [-8902.39, 10757.3], [-8897.57, 10764.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8892.35, -107.42, 10762.57, -8892.89, -107.42, 10761.73, -8897.87, -109.85, 10766.13],
        [-8892.89, -107.42, 10761.73, -8897.7, -107.42, 10754.3, -8897.87, -109.85, 10766.13],
        [-8897.87, -109.85, 10766.13, -8897.7, -107.42, 10754.3, -8903.78, -109.85, 10757],
        [-8903.78, -109.85, 10757, -8897.7, -107.42, 10754.3, -8898.24, -107.42, 10753.46],
        [-8898.24, -107.42, 10753.46, -8897.7, -107.42, 10754.3, -8892.63, -109.85, 10749.87],
        [-8897.7, -107.42, 10754.3, -8892.89, -107.42, 10761.73, -8892.63, -109.85, 10749.87],
        [-8892.63, -109.85, 10749.87, -8892.89, -107.42, 10761.73, -8886.75, -109.85, 10758.95],
        [-8892.89, -107.42, 10761.73, -8892.35, -107.42, 10762.57, -8886.75, -109.85, 10758.95]
      ]
    }],
    outline: [[-8888.13, 10758.65], [-8892.93, 10751.25], [-8902.39, 10757.3], [-8897.57, 10764.75]],
    balconies: [
      { on: [[-8897.57, 10764.75], [-8888.13, 10758.65]], s0: 0.5, s1: 10.5, floors: [-115.77, -112.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8902.39, 10757.3], [-8897.57, 10764.75]], s: 4.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8893.66, 10758.89, -106.52]]
  },
  {
    // A barn of 1944 at Rütiweg 9.1 under a saddle roof (ridge -221.1; batch 4 of 11/1694/909, 46 m²; the thin slab before
    // it at the ground, batches 0 and 2, taken out). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): dark boards over a rubble foot and a hay door are guessed after the barns and stables
    // along the Hauptstrasse west of the village and on the Rütiweg below it (dark boards on rubble feet, about 1900).
    id: 'w314275515', name: 'the barn at Rütiweg 9.1',
    exclude: [{ x: -8893.7, z: 11041.2, r: 3 }, { x: -8889.5, z: 11043.5, r: 3 }],
    floor: -231.47, storey: 2.92, base: -232.52, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -228.55, colour: C.barn },
    winUpTo: -228.55,
    parts: [
      { ring: [[-8889.11, 11039.84], [-8894.76, 11036.59], [-8898.29, 11042.71], [-8892.64, 11045.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8896.88, -221.07, 11039.27, -8896.45, -221.07, 11039.52, -8894.95, -222.54, 11035.9],
        [-8894.95, -222.54, 11035.9, -8896.45, -221.07, 11039.52, -8888.43, -222.54, 11039.65],
        [-8896.45, -221.07, 11039.52, -8890.8, -221.07, 11042.77, -8888.43, -222.54, 11039.65],
        [-8888.43, -222.54, 11039.65, -8890.8, -221.07, 11042.77, -8890.37, -221.07, 11043.02],
        [-8890.37, -221.07, 11043.02, -8890.8, -221.07, 11042.77, -8892.46, -222.17, 11046.65],
        [-8890.8, -221.07, 11042.77, -8896.45, -221.07, 11039.52, -8892.46, -222.17, 11046.65],
        [-8892.46, -222.17, 11046.65, -8896.45, -221.07, 11039.52, -8898.97, -222.17, 11042.9],
        [-8896.45, -221.07, 11039.52, -8896.88, -221.07, 11039.27, -8898.97, -222.17, 11042.9],
        [-8890.86, -221.1, 11042.89, -8889.11, -222.35, 11039.83, -8890.8, -221.07, 11042.77]
      ]
    }],
    outline: [[-8889.11, 11039.84], [-8894.76, 11036.59], [-8898.29, 11042.71], [-8892.64, 11045.97]],
    doors: [
      { on: [[-8898.29, 11042.71], [-8892.64, 11045.97]], s: 3.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8892.64, 11045.97], [-8889.11, 11039.84]], s: 3.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn without an address east of the Kinderhotel Muchetta under a saddle roof (ridge -98.6; batch 3 of 11/1694/912,
    // 55 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a hay door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at
    // Wiesen's west end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with
    // shutters, a few chalets).
    id: 'w317338760', name: 'the barn east of the Muchetta',
    exclude: [{ x: -8882.5, z: 10691.3, r: 3 }],
    floor: -106.13, storey: 3.01, base: -107.18, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -103.12, colour: C.barn },
    winUpTo: -103.12,
    parts: [
      { ring: [[-8877.21, 10691.04], [-8881.1, 10686.13], [-8887.85, 10691.59], [-8883.89, 10696.59]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8884.39, -98.56, 10688.79, -8880.47, -98.56, 10693.75, -8876.86, -99.82, 10691.08],
        [-8876.86, -99.82, 10691.08, -8880.47, -98.56, 10693.75, -8880.31, -98.56, 10693.95],
        [-8880.31, -98.56, 10693.95, -8880.47, -98.56, 10693.75, -8883.92, -99.82, 10696.94],
        [-8883.92, -99.82, 10696.94, -8880.47, -98.56, 10693.75, -8888.2, -99.82, 10691.55],
        [-8880.47, -98.56, 10693.75, -8884.39, -98.56, 10688.79, -8888.2, -99.82, 10691.55],
        [-8888.2, -99.82, 10691.55, -8884.39, -98.56, 10688.79, -8884.55, -98.56, 10688.6],
        [-8884.55, -98.56, 10688.6, -8884.39, -98.56, 10688.79, -8881.06, -99.82, 10685.77],
        [-8884.39, -98.56, 10688.79, -8876.86, -99.82, 10691.08, -8881.06, -99.82, 10685.77]
      ]
    }],
    outline: [[-8877.21, 10691.04], [-8881.1, 10686.13], [-8887.85, 10691.59], [-8883.89, 10696.59]],
    doors: [
      { on: [[-8883.89, 10696.59], [-8877.21, 10691.04]], s: 4.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Riedweg 14 (two storeys in the register) under a saddle roof (ridge -78.1; batch 6 of 11/1694/913, 89
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the
    // 1960s to today along the Riedweg and the Oberer Riedweg above the village (render under larch boards, timber
    // balconies to the valley).
    id: 'w317338758', name: 'the house at Riedweg 14',
    exclude: [{ x: -8879.8, z: 10661.9, r: 3 }],
    floor: -93.75, storey: 2.79, base: -94.8, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -82.59, colour: C.larch },
    parts: [
      { ring: [[-8872.79, 10661.18], [-8877.08, 10655.34], [-8886.93, 10662.75], [-8882.51, 10668.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8886.13, -78.06, 10665.46, -8885.34, -78.06, 10664.85, -8888.34, -79.12, 10662.56],
        [-8885.34, -78.06, 10664.85, -8875.56, -78.06, 10657.41, -8888.34, -79.12, 10662.56],
        [-8888.34, -79.12, 10662.56, -8875.56, -78.06, 10657.41, -8876.87, -79.09, 10653.94],
        [-8876.87, -79.09, 10653.94, -8875.56, -78.06, 10657.41, -8874.76, -78.06, 10656.81],
        [-8874.76, -78.06, 10656.81, -8875.56, -78.06, 10657.41, -8871.4, -79.72, 10661.38],
        [-8875.56, -78.06, 10657.41, -8885.34, -78.06, 10664.85, -8871.4, -79.72, 10661.38],
        [-8871.4, -79.72, 10661.38, -8885.34, -78.06, 10664.85, -8882.7, -79.72, 10669.97],
        [-8885.34, -78.06, 10664.85, -8886.13, -78.06, 10665.46, -8882.7, -79.72, 10669.97]
      ]
    }],
    outline: [[-8872.79, 10661.18], [-8877.08, 10655.34], [-8886.93, 10662.75], [-8882.51, 10668.57]],
    balconies: [
      { on: [[-8882.51, 10668.57], [-8872.79, 10661.18]], s0: 1.5, s1: 9, floors: [-90.96], depth: 1.3, rail: 'timber' },
      { on: [[-8882.51, 10668.57], [-8872.79, 10661.18]], s0: 0.5, s1: 11.5, floors: [-88.17, -85.38, -82.59], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8877.08, 10655.34], [-8886.93, 10662.75]], s: 6.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8881.61, 10663.15, -77.16]]
  },
  {
    // A house at Hauptstrasse 36 (two storeys in the register) under a saddle roof (ridge -106.6; batch 8 of 11/1694/912,
    // 100 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale pink
    // render, white shutters and timber balconies to the valley are guessed after the houses along the Hauptstrasse at the
    // village's west end (houses of flats of the 1960s, village houses with shutters).
    id: 'w314275532', name: 'the house at Hauptstrasse 36',
    exclude: [{ x: -8876.5, z: 10744.1, r: 3 }],
    floor: -117.9, storey: 2.96, base: -118.95, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8869.38, 10744.42], [-8874.81, 10737.16], [-8883.66, 10743.77], [-8878.24, 10751.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8885.06, -109.03, 10743.57, -8879.24, -106.6, 10740.47, -8879.83, -106.6, 10739.66],
        [-8879.83, -106.6, 10739.66, -8879.24, -106.6, 10740.47, -8874.61, -109.03, 10735.76],
        [-8879.24, -106.6, 10740.47, -8873.81, -106.6, 10747.73, -8874.61, -109.03, 10735.76],
        [-8874.61, -109.03, 10735.76, -8873.81, -106.6, 10747.73, -8867.98, -109.03, 10744.63],
        [-8867.98, -109.03, 10744.63, -8873.81, -106.6, 10747.73, -8873.21, -106.6, 10748.53],
        [-8873.21, -106.6, 10748.53, -8873.81, -106.6, 10747.73, -8878.44, -109.03, 10752.44],
        [-8873.81, -106.6, 10747.73, -8879.24, -106.6, 10740.47, -8878.44, -109.03, 10752.44],
        [-8879.24, -106.6, 10740.47, -8885.06, -109.03, 10743.57, -8878.44, -109.03, 10752.44]
      ]
    }],
    outline: [[-8869.38, 10744.42], [-8874.81, 10737.16], [-8883.66, 10743.77], [-8878.24, 10751.04]],
    balconies: [
      { on: [[-8878.24, 10751.04], [-8869.38, 10744.42]], s0: 0.5, s1: 10.5, floors: [-114.94, -111.98], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8874.81, 10737.16], [-8883.66, 10743.77]], s: 5.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8878.23, 10743.3, -105.7]]
  },
  {
    // A house of flats at Hauptstrasse 38 (four storeys in the register) under a saddle roof (ridge -121.3; batch 1 of
    // 11/1694/911, 127 m²) with a flat-roofed garage at its east end (batch 5, roof -129.3). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): cream render, brown shutters, timber balconies
    // to the valley and a garage door are guessed after the houses along the Hauptstrasse at the village's west end
    // (houses of flats of the 1960s, village houses with shutters).
    id: 'w314275524', name: 'the house of flats at Hauptstrasse 38',
    exclude: [{ x: -8869, z: 10782.6, r: 3 }, { x: -8877.7, z: 10780.4, r: 3 }],
    floor: -134.5, storey: 2.65, base: -135.55, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8869.94, 10783.23], [-8872.24, 10779.96], [-8871.08, 10779.29], [-8871.27, 10779.01], [-8869.58, 10777.82], [-8865.39, 10783.77], [-8870.81, 10787.57], [-8872.56, 10785.08]], top: -129.25, hall: true },
      { ring: [[-8874.05, 10775.06], [-8875.09, 10775.8], [-8877.16, 10772.79], [-8885.45, 10778.66], [-8881.49, 10784.28], [-8880.77, 10783.77], [-8877.73, 10788.09], [-8874.98, 10785.79], [-8874.51, 10786.47], [-8869.94, 10783.23], [-8872.24, 10779.96], [-8871.08, 10779.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8880.31, -121.28, 10773.8, -8879.74, -121.28, 10774.62, -8876.91, -122.82, 10771.38],
        [-8876.91, -122.82, 10771.38, -8879.74, -121.28, 10774.62, -8874.84, -122.8, 10774.4],
        [-8869.63, -123.27, 10779.61, -8873.81, -123.27, 10773.67, -8870.79, -122.77, 10780.28],
        [-8873.81, -123.27, 10773.67, -8874.84, -122.8, 10774.4, -8870.79, -122.77, 10780.28],
        [-8874.84, -122.8, 10774.4, -8879.74, -121.28, 10774.62, -8870.79, -122.77, 10780.28],
        [-8879.74, -121.28, 10774.62, -8872.43, -121.28, 10785, -8870.79, -122.77, 10780.28],
        [-8870.79, -122.77, 10780.28, -8872.43, -121.28, 10785, -8868.55, -122.77, 10783.47],
        [-8868.55, -122.77, 10783.47, -8872.43, -121.28, 10785, -8871.86, -121.28, 10785.82],
        [-8874.74, -122.61, 10787.87, -8871.86, -121.28, 10785.82, -8875.17, -122.61, 10787.26],
        [-8871.86, -121.28, 10785.82, -8872.43, -121.28, 10785, -8875.17, -122.61, 10787.26],
        [-8877.92, -123.96, 10789.55, -8875.17, -122.61, 10787.26, -8881.01, -123.96, 10785.16],
        [-8875.17, -122.61, 10787.26, -8872.43, -121.28, 10785, -8881.01, -123.96, 10785.16],
        [-8872.43, -121.28, 10785, -8879.74, -121.28, 10774.62, -8881.01, -123.96, 10785.16],
        [-8881.74, -124.3, 10785.67, -8881.01, -123.96, 10785.16, -8886.84, -124.3, 10778.42],
        [-8881.01, -123.96, 10785.16, -8879.74, -121.28, 10774.62, -8886.84, -124.3, 10778.42],
        [-8879.74, -121.28, 10774.62, -8880.31, -121.28, 10773.8, -8886.84, -124.3, 10778.42]
      ]
    }],
    outline: [[-8874.05, 10775.06], [-8875.09, 10775.8], [-8877.16, 10772.79], [-8885.45, 10778.66], [-8881.49, 10784.28], [-8880.77, 10783.77], [-8877.73, 10788.09], [-8874.98, 10785.79], [-8874.51, 10786.47], [-8872.56, 10785.09], [-8870.81, 10787.57], [-8865.39, 10783.77], [-8869.58, 10777.82], [-8871.27, 10779.01]],
    doors: [
      { on: [[-8877.73, 10788.09], [-8874.98, 10785.79]], s: 1.79, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-8870.81, 10787.57], [-8865.39, 10783.77]], s: 1.65, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-8878.09, 10778.52, -120.38]]
  },
  {
    // A house at Riedweg 17 (two storeys in the register) under a saddle roof (ridge -74.0; batches 17 and 2 of
    // 11/1694/913, 157 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // off-white render under a storey of honey-coloured logs, brown shutters and timber balconies to the valley are
    // guessed after the chalets of the 1960s to today along the Riedweg and the Oberer Riedweg above the village (render
    // under larch boards, timber balconies to the valley).
    id: 'w317338756', name: 'the house at Riedweg 17',
    exclude: [{ x: -8871, z: 10615.5, r: 3 }, { x: -8866.6, z: 10612.4, r: 3 }],
    floor: -84.9, storey: 3.3, base: -85.95, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -81.6, colour: C.honeyLogs },
    parts: [
      { ring: [[-8862.7, 10615.43], [-8874.93, 10622.79], [-8879.27, 10615.39], [-8866.96, 10608.17]], roof: 0 },
      { ring: [[-8871.04, 10610.48], [-8866.4, 10607.72], [-8862.2, 10614.79], [-8866.01, 10617.05]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8878.15, -76.15, 10614.97, -8873.96, -76.15, 10622.13, -8874.5, -75.16, 10612.84],
        [-8873.96, -76.15, 10622.13, -8870.3, -75.16, 10619.98, -8874.5, -75.16, 10612.84],
        [-8870.3, -75.16, 10619.98, -8867.94, -74.03, 10618.58, -8874.5, -75.16, 10612.84],
        [-8874.5, -75.16, 10612.84, -8867.94, -74.03, 10618.58, -8872.23, -74.03, 10611.26],
        [-8869.78, -75.34, 10610.6, -8872.23, -74.03, 10611.26, -8866.38, -75.33, 10616.41],
        [-8872.23, -74.03, 10611.26, -8867.94, -74.03, 10618.58, -8866.38, -75.33, 10616.41],
        [-8866.38, -75.33, 10616.41, -8867.94, -74.03, 10618.58, -8867.56, -74.03, 10619.23],
        [-8867.94, -74.03, 10618.58, -8870.3, -75.16, 10619.98, -8867.56, -74.03, 10619.23],
        [-8867.56, -74.03, 10619.23, -8870.3, -75.16, 10619.98, -8875.2, -77.68, 10623.82],
        [-8870.3, -75.16, 10619.98, -8873.96, -76.89, 10622.13, -8875.2, -77.68, 10623.82],
        [-8873.96, -76.89, 10622.13, -8878.15, -76.89, 10614.97, -8875.2, -77.68, 10623.82],
        [-8875.2, -77.68, 10623.82, -8878.15, -76.89, 10614.97, -8880.3, -77.68, 10615.12],
        [-8878.15, -76.89, 10614.97, -8874.5, -75.16, 10612.84, -8880.3, -77.68, 10615.12],
        [-8880.3, -77.68, 10615.12, -8874.5, -75.16, 10612.84, -8872.61, -74.03, 10610.61],
        [-8874.5, -75.16, 10612.84, -8872.23, -74.03, 10611.26, -8872.61, -74.03, 10610.61],
        [-8872.23, -74.03, 10611.26, -8869.78, -75.34, 10610.6, -8872.61, -74.03, 10610.61],
        [-8872.61, -74.03, 10610.61, -8869.78, -75.34, 10610.6, -8866.69, -77.68, 10607.14],
        [-8869.78, -75.34, 10610.6, -8866.66, -77.26, 10608.75, -8866.69, -77.68, 10607.14],
        [-8866.66, -77.26, 10608.75, -8863.88, -77.28, 10613.43, -8866.69, -77.68, 10607.14],
        [-8866.69, -77.68, 10607.14, -8863.88, -77.28, 10613.43, -8861.68, -77.68, 10615.69],
        [-8863.88, -77.28, 10613.43, -8863.8, -77.28, 10613.56, -8861.68, -77.68, 10615.69],
        [-8863.8, -77.28, 10613.56, -8863.22, -77.29, 10614.53, -8861.68, -77.68, 10615.69],
        [-8863.22, -77.29, 10614.53, -8863.23, -77.28, 10614.53, -8861.68, -77.68, 10615.69],
        [-8863.23, -77.28, 10614.53, -8866.38, -75.33, 10616.41, -8861.68, -77.68, 10615.69],
        [-8866.38, -75.33, 10616.41, -8867.56, -74.03, 10619.23, -8861.68, -77.68, 10615.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8871, -75.19, 10610.54, -8870.11, -75.33, 10610.02, -8871.04, -75.19, 10610.48],
        [-8871.04, -75.19, 10610.48, -8870.11, -75.33, 10610.02, -8866.4, -75.9, 10607.72],
        [-8870.11, -75.33, 10610.02, -8869.78, -75.33, 10610.6, -8866.4, -75.9, 10607.72],
        [-8866.4, -75.9, 10607.72, -8869.78, -75.33, 10610.6, -8862.2, -75.9, 10614.79],
        [-8869.78, -75.33, 10610.6, -8866.38, -75.32, 10616.41, -8862.2, -75.9, 10614.79],
        [-8866.38, -75.32, 10616.41, -8866.01, -75.32, 10617.05, -8862.2, -75.9, 10614.79]
      ]
    }],
    steps: [
      [-8874.5, -75.16, 10612.84, -8878.15, -76.89, 10614.98, -8878.15, -76.15, 10614.98],
      [-8878.15, -76.15, 10614.98, -8878.15, -76.89, 10614.98, -8873.96, -76.15, 10622.13],
      [-8873.96, -76.15, 10622.13, -8878.15, -76.89, 10614.98, -8873.96, -76.89, 10622.13]
    ],
    outline: [[-8871, 10610.54], [-8879.27, 10615.39], [-8874.93, 10622.79], [-8862.7, 10615.43], [-8862.85, 10615.18], [-8862.2, 10614.79], [-8866.4, 10607.72], [-8871.04, 10610.48]],
    balconies: [
      { on: [[-8874.93, 10622.79], [-8862.7, 10615.43]], s0: 2, s1: 13.75, floors: [-81.6], depth: 1.3, rail: 'timber' },
      { on: [[-8874.93, 10622.79], [-8862.7, 10615.43]], s0: 2.75, s1: 11.5, floors: [-78.3], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8874.93, 10622.79], [-8862.7, 10615.43]], s: 7.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8868.55, 10615.76, -73.13]]
  },
  {
    // A shed south-west of the houses at Chrüzaweg 2 (OpenStreetMap's w1531577880, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 14 of 11/1693/911, 9 m², ridge -102.6). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a concrete foot and
    // a door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser
    // farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w1531577880', name: 'the shed south-west of Chrüzaweg 2',
    exclude: [{ x: -8992.9, z: 10790.5, r: 3 }],
    floor: -108.79, storey: 2.65, base: -109.84, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -106.14, colour: C.larch },
    winUpTo: -106.14,
    parts: [
      { ring: [[-8993.86, 10792.51], [-8990.57, 10790.22], [-8991.9, 10788.3], [-8995.2, 10790.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8992.07, -102.63, 10787.81, -8995.89, -102.63, 10790.47, -8991.84, -102.77, 10788.22],
        [-8991.49, -102.79, 10788.02, -8991.84, -102.77, 10788.22, -8989.87, -103.66, 10790.34],
        [-8989.87, -103.66, 10790.34, -8991.84, -102.77, 10788.22, -8993.98, -103.66, 10793.21],
        [-8991.84, -102.77, 10788.22, -8995.89, -102.63, 10790.47, -8993.98, -103.66, 10793.21]
      ]
    }],
    outline: [[-8993.86, 10792.51], [-8990.57, 10790.22], [-8991.9, 10788.3], [-8995.2, 10790.6]],
    doors: [
      { on: [[-8993.86, 10792.51], [-8990.57, 10790.22]], s: 2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed south-east of the farmhouse at Chrüzaweg 4 (OpenStreetMap's w314275537, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 15 of 11/1693/911, 14 m², ridge -105.2). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a door are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end
    // (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275537', name: 'the shed at the foot of Chrüzaweg 4',
    exclude: [{ x: -9009.5, z: 10822.5, r: 3 }],
    floor: -111.68, storey: 2.78, base: -112.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -108.9, colour: C.greyLogs },
    winUpTo: -108.9,
    parts: [
      { ring: [[-9010.33, 10825.23], [-9006.76, 10821.87], [-9008.77, 10819.73], [-9012.34, 10823.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-9008.74, -105.99, 10818.67, -9007.9, -105.23, 10820.65, -9007.36, -105.23, 10820.14],
        [-9007.36, -105.23, 10820.14, -9007.9, -105.23, 10820.65, -9005.7, -105.99, 10821.9],
        [-9007.9, -105.23, 10820.65, -9011.48, -105.23, 10824.01, -9005.7, -105.99, 10821.9],
        [-9005.7, -105.99, 10821.9, -9011.48, -105.23, 10824.01, -9010.36, -105.99, 10826.29],
        [-9010.36, -105.99, 10826.29, -9011.48, -105.23, 10824.01, -9012.02, -105.23, 10824.53],
        [-9012.02, -105.23, 10824.53, -9011.48, -105.23, 10824.01, -9013.4, -105.99, 10823.06],
        [-9011.48, -105.23, 10824.01, -9007.9, -105.23, 10820.65, -9013.4, -105.99, 10823.06],
        [-9007.9, -105.23, 10820.65, -9008.74, -105.99, 10818.67, -9013.4, -105.99, 10823.06]
      ]
    }],
    outline: [[-9010.33, 10825.23], [-9006.76, 10821.87], [-9008.77, 10819.73], [-9012.34, 10823.1]],
    doors: [
      { on: [[-9008.77, 10819.73], [-9012.34, 10823.1]], s: 2.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small house in the row west of Aussergasse 17 (OpenStreetMap's w314275531, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 12 of 11/1693/912, 24 m², ridge -100.0). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark
    // logs and brown shutters are guessed after the old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west
    // end (Walser farmhouses of whitewashed stone and dark logs, village houses of about 1900–1950 with shutters, a few
    // chalets).
    id: 'w314275531', name: 'the small house west of Aussergasse 17',
    exclude: [{ x: -8923, z: 10750.9, r: 3 }],
    floor: -109.33, storey: 2.73, base: -110.38, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -103.87, colour: C.logs },
    parts: [
      { ring: [[-8924.27, 10754.24], [-8919.42, 10750.9], [-8921.73, 10747.55], [-8926.58, 10750.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8920.67, -99.97, 10749.09, -8925.52, -99.97, 10752.42, -8918.73, -100.95, 10751.03],
        [-8918.73, -100.95, 10751.03, -8925.52, -99.97, 10752.42, -8924.4, -100.95, 10754.94],
        [-8924.4, -100.95, 10754.94, -8925.52, -99.97, 10752.42, -8925.93, -99.97, 10752.71],
        [-8925.93, -99.97, 10752.71, -8925.52, -99.97, 10752.42, -8927.27, -100.91, 10750.76],
        [-8927.27, -100.91, 10750.76, -8925.52, -99.97, 10752.42, -8921.6, -100.91, 10746.86],
        [-8925.52, -99.97, 10752.42, -8920.67, -99.97, 10749.09, -8921.6, -100.91, 10746.86],
        [-8921.6, -100.91, 10746.86, -8920.67, -99.97, 10749.09, -8920.26, -99.97, 10748.8],
        [-8920.67, -99.97, 10749.09, -8918.73, -100.95, 10751.03, -8920.26, -99.97, 10748.8]
      ]
    }],
    outline: [[-8924.27, 10754.24], [-8919.42, 10750.9], [-8921.73, 10747.55], [-8926.58, 10750.89]],
    doors: [
      { on: [[-8921.73, 10747.55], [-8926.58, 10750.89]], s: 2.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8923.43, 10752.08, -99.07]]
  },
  {
    // A small house in the row west of Aussergasse 17 (OpenStreetMap's w314275530, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 13 of 11/1693/912, 25 m², ridge -99.5; the slab of its
    // porch at the ground, batches 0 and 20, taken out). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs and green shutters are guessed after the
    // old houses of the Chrüzaweg and the lower Aussergasse at Wiesen's west end (Walser farmhouses of whitewashed stone
    // and dark logs, village houses of about 1900–1950 with shutters, a few chalets).
    id: 'w314275530', name: 'the small house in the row by Aussergasse 17',
    exclude: [{ x: -8917, z: 10747.8, r: 3 }, { x: -8920.8, z: 10745.4, r: 3 }],
    floor: -109.32, storey: 2.74, base: -110.37, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -103.84, colour: C.logs },
    parts: [
      { ring: [[-8920.44, 10746.97], [-8917.19, 10751.39], [-8915.66, 10750.31], [-8915.57, 10750.44], [-8915.02, 10750.03], [-8915.17, 10749.83], [-8913.59, 10748.72], [-8916.83, 10744.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8914.83, -99.54, 10746.19, -8915.23, -99.54, 10746.48, -8912.88, -100.86, 10748.84],
        [-8912.88, -100.86, 10748.84, -8915.23, -99.54, 10746.48, -8914.47, -100.84, 10749.94],
        [-8915.23, -99.54, 10746.48, -8918.84, -99.54, 10749.14, -8914.47, -100.84, 10749.94],
        [-8915.68, -100.94, 10751.13, -8914.33, -100.94, 10750.14, -8915.78, -100.87, 10751.01],
        [-8914.33, -100.94, 10750.14, -8914.47, -100.84, 10749.94, -8915.78, -100.87, 10751.01],
        [-8914.47, -100.84, 10749.94, -8918.84, -99.54, 10749.14, -8915.78, -100.87, 10751.01],
        [-8915.78, -100.87, 10751.01, -8918.84, -99.54, 10749.14, -8917.3, -100.85, 10752.08],
        [-8917.3, -100.85, 10752.08, -8918.84, -99.54, 10749.14, -8919.24, -99.54, 10749.44],
        [-8921.14, -100.94, 10746.87, -8919.24, -99.54, 10749.44, -8920.96, -100.94, 10746.74],
        [-8919.24, -99.54, 10749.44, -8918.84, -99.54, 10749.14, -8920.96, -100.94, 10746.74],
        [-8920.96, -100.94, 10746.74, -8918.84, -99.54, 10749.14, -8919.56, -100.94, 10745.7],
        [-8918.84, -99.54, 10749.14, -8915.23, -99.54, 10746.48, -8919.56, -100.94, 10745.7],
        [-8919.56, -100.94, 10745.7, -8915.23, -99.54, 10746.48, -8916.72, -100.94, 10743.62],
        [-8915.23, -99.54, 10746.48, -8914.83, -99.54, 10746.19, -8916.72, -100.94, 10743.62]
      ]
    }],
    outline: [[-8920.44, 10746.97], [-8917.19, 10751.39], [-8915.66, 10750.31], [-8915.57, 10750.44], [-8915.02, 10750.03], [-8915.17, 10749.83], [-8913.59, 10748.72], [-8916.83, 10744.31]],
    doors: [
      { on: [[-8916.83, 10744.31], [-8920.44, 10746.97]], s: 2.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8916.91, 10746.6, -98.64]]
  },
  {
    // A flat-roofed garage dug into the slope north-east of Hauptstrasse 38 (no OpenStreetMap building; its streamed
    // volume would stand as a blank box: batch 6 of 11/1694/911, 57 m², roof -130.2). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): white render and two garage doors are guessed after the
    // houses along the Hauptstrasse at the village's west end (houses of flats of the 1960s, village houses with
    // shutters).
    id: null, name: 'the garages above Hauptstrasse 38',
    exclude: [{ x: -8888.4, z: 10794.9, r: 3 }],
    floor: -134.96, storey: 2.65, base: -136.01, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -132.31,
    parts: [
      { ring: [[-8887.05, 10789.66], [-8893.86, 10794.86], [-8889.85, 10800.11], [-8883.04, 10794.9]], top: -130.2 }
    ],
    roofs: [],
    outline: [[-8887.05, 10789.66], [-8893.86, 10794.86], [-8889.85, 10800.11], [-8883.04, 10794.9]],
    doors: [
      { on: [[-8889.85, 10800.11], [-8883.04, 10794.9]], s: 2.14, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8889.85, 10800.11], [-8883.04, 10794.9]], s: 6.43, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A shed between the houses at Riedweg 5 and Aussergasse 20 (no OpenStreetMap building; its streamed volume would
    // stand as a blank box: batch 21 of 11/1693/912, 35 m²), the survey's flat block (top -88.1) under a saddle roof of
    // its height. No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot and a door are guessed after the chalets of the 1960s to today along the Riedweg and the Oberer
    // Riedweg above the village (render under larch boards, timber balconies to the valley).
    id: null, name: 'the shed between Riedweg 5 and Aussergasse 20',
    exclude: [{ x: -8957.4, z: 10706, r: 3 }],
    floor: -92.69, storey: 2.99, base: -93.74, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -89.7, colour: C.barn },
    winUpTo: -89.7,
    parts: [
      { ring: [[-8958.06, 10710.29], [-8961.64, 10707.04], [-8956.81, 10701.72], [-8953.24, 10704.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8962.21, -89.54, 10707.07, -8956.84, -89.54, 10701.15, -8954.75, -88.14, 10703.05],
        [-8962.21, -89.54, 10707.07, -8954.75, -88.14, 10703.05, -8960.12, -88.14, 10708.96],
        [-8952.67, -89.54, 10704.94, -8958.04, -89.54, 10710.86, -8960.12, -88.14, 10708.96],
        [-8952.67, -89.54, 10704.94, -8960.12, -88.14, 10708.96, -8954.75, -88.14, 10703.05]
      ]
    }],
    outline: [[-8958.06, 10710.29], [-8961.64, 10707.04], [-8956.81, 10701.72], [-8953.24, 10704.97]],
    doors: [
      { on: [[-8958.06, 10710.29], [-8953.24, 10704.97]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8956.81, 10701.72], [-8961.64, 10707.04]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('chruezaweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531577882', name: 'the terrace slab north of Haus Al Bosco', exclude: [{ x: -9084.2, z: 10840.1, r: 3 }] },
  { id: 'w1531577881', name: 'the garage roof dug into the slope east of Aussergasse 21.1', exclude: [{ x: -9012.2, z: 10781, r: 3 }] },
  { id: 'w1531577879', name: 'the garage roof dug into the slope north-west of Aussergasse 19', exclude: [{ x: -8996.6, z: 10775.3, r: 3 }] },
  { id: 'w1071415631', name: 'the garage dug into the slope north of Hauptstrasse 40', exclude: [{ x: -8908.4, z: 10768.6, r: 3 }] }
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
  chruezaweg: [-8990, -119, 10855, -9025, -102, 10812],
  muchetta: [-8885, -106, 10728, -8900, -92, 10696],
  riedweg: [-8957, -98, 10748, -8968, -86, 10706],
  hauptstrasseWest: [-9140, -150, 11072, -9160, -137, 11042]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
