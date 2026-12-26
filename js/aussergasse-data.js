// The houses of Wiesen's village centre west along the Aussergasse, the Hauptstrasse and the Schluochtwege (js/aussergasse.js),
// grouped by street: the Walser houses, the barns and the stable of the Aussergasse, the old village lane above the Hauptstrasse,
// with the chalets of today on the Riedweg above it; the village houses, chalets, houses of flats and the garages dug into the
// slope along the Hauptstrasse; the farmhouses and chalets along the Oberer and the Unterer Schluochtweg at the village's east
// end; the barns in the meadows below the village along the Rütiweg and the Büdemjiweg: the round's buildings (wd-a … wd-zp) by
// hand in one module, with the barn, the sheds and the garage in no list that stood as blank boxes beside them and the thin
// slabs of a terrace at the ground taken out. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named house or block): for
// Hauptstrasse 30 a flat for sale there (fairly sure: the listing names the address), taken for its look; for Riedweg 16 new
// chalets of larch on white feet on Wiesen's slope (not sure which house), taken for that house's look only; for Hauptstrasse
// 22, Hauptstrasse 34, Aussergasse 13, Oberer Schluochtweg 20 and Unterer Schluochtweg 8 the Hotel Bellevue, the Muchetta,
// the station, the church and other houses of Wiesen and round it. The rest is built in the style of its street: Walser houses
// (a whitewashed ground floor under dark logs), chalets of the 1950s–80s (render under larch, timber balconies), village houses
// of about 1900 (render, shutters), barns and stables of dark or grey boards on rubble feet; each one's note says what is
// guessed.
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
    // A house of 1954 at Aussergasse 15 (Einfamilienhaus in the register, one storey; three over the ground on the valley
    // side) under a saddle roof (ridge -98.1; batch 17 of 11/1694/912, 94 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under a storey of larch boards, brown shutters and
    // a timber balcony to the valley are guessed after the old houses of the Aussergasse, the village lane above the
    // Hauptstrasse (Walser houses of whitewashed stone and dark logs, about 1450 m).
    id: 'w317338765', name: 'the house at Aussergasse 15',
    exclude: [{ x: -8869, z: 10712.2, r: 3 }],
    floor: -109.65, storey: 3.01, base: -110.7, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -103.63, colour: C.larch },
    parts: [
      { ring: [[-8871.99, 10718.72], [-8861.84, 10712.42], [-8866.02, 10705.69], [-8876.13, 10712.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8872.24, -100.59, 10719.76, -8874.66, -98.08, 10714.43, -8875.29, -98.08, 10714.83],
        [-8875.29, -98.08, 10714.83, -8874.66, -98.08, 10714.43, -8877.16, -99.37, 10711.83],
        [-8874.66, -98.08, 10714.43, -8864.51, -98.08, 10708.13, -8877.16, -99.37, 10711.83],
        [-8877.16, -99.37, 10711.83, -8864.51, -98.08, 10708.13, -8865.78, -99.4, 10704.66],
        [-8865.78, -99.4, 10704.66, -8864.51, -98.08, 10708.13, -8863.87, -98.08, 10707.73],
        [-8863.87, -98.08, 10707.73, -8864.51, -98.08, 10708.13, -8860.81, -100.59, 10712.66],
        [-8864.51, -98.08, 10708.13, -8874.66, -98.08, 10714.43, -8860.81, -100.59, 10712.66],
        [-8874.66, -98.08, 10714.43, -8872.24, -100.59, 10719.76, -8860.81, -100.59, 10712.66]
      ]
    }],
    outline: [[-8871.99, 10718.72], [-8861.84, 10712.42], [-8866.02, 10705.69], [-8876.13, 10712.07]],
    balconies: [
      { on: [[-8871.99, 10718.72], [-8861.84, 10712.42]], s0: 6.75, s1: 11.25, floors: [-106.64], depth: 1.3, rail: 'timber' },
      { on: [[-8871.99, 10718.72], [-8861.84, 10712.42]], s0: 0.5, s1: 11.25, floors: [-103.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8866.02, 10705.69], [-8876.13, 10712.07]], s: 5.98, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8870.82, 10713.11, -97.18]]
  },
  {
    // Wohnhaus E of 1986 at Hauptstrasse 32 (two storeys in the register; three over the ground on the valley side) of two
    // volumes under saddle roofs (ridges -103.6 and -108.8; batches 1 and 9 of 11/1694/912, 189 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): off-white render under larch boards, brown
    // shutters and timber balconies to the valley are guessed after the houses along Wiesen's Hauptstrasse (old village
    // houses, chalets and houses of flats of the 1960s–80s).
    id: 'w317338767', name: 'the house at Hauptstrasse 32',
    exclude: [{ x: -8853.4, z: 10737, r: 3 }, { x: -8852, z: 10727.9, r: 3 }],
    floor: -119.48, storey: 2.77, base: -120.53, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -108.4, colour: C.larch },
    parts: [
      { ring: [[-8849.36, 10731.42], [-8846.53, 10736.55], [-8855.98, 10741.95], [-8860.36, 10734.01], [-8856.42, 10731.83]], roof: 0 },
      { ring: [[-8844.8, 10728.77], [-8849.13, 10721.26], [-8859.22, 10727.02], [-8854.81, 10734.59]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8848.5, -111.13, 10730.92, -8849.36, -110.77, 10731.42, -8845.18, -111.13, 10736.93],
        [-8849.36, -110.77, 10731.42, -8851.28, -108.81, 10739.26, -8845.18, -111.13, 10736.93],
        [-8845.18, -111.13, 10736.93, -8851.28, -108.81, 10739.26, -8850.8, -108.81, 10740.14],
        [-8850.8, -108.81, 10740.14, -8851.28, -108.81, 10739.26, -8856.37, -110.8, 10743.32],
        [-8856.92, -109.1, 10730.97, -8861.72, -110.8, 10733.61, -8856.42, -109.09, 10731.83],
        [-8856.42, -109.09, 10731.83, -8861.72, -110.8, 10733.61, -8854.81, -109.07, 10734.59],
        [-8861.72, -110.8, 10733.61, -8856.37, -110.8, 10743.32, -8854.81, -109.07, 10734.59],
        [-8856.37, -110.8, 10743.32, -8851.28, -108.81, 10739.26, -8854.81, -109.07, 10734.59],
        [-8854.81, -109.07, 10734.59, -8851.28, -108.81, 10739.26, -8854.09, -108.81, 10734.17],
        [-8851.28, -108.81, 10739.26, -8849.36, -110.77, 10731.42, -8854.09, -108.81, 10734.17]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8855.17, -105.66, 10735.96, -8857.01, -103.59, 10730.81, -8857.88, -103.59, 10731.31],
        [-8857.88, -103.59, 10731.31, -8857.01, -103.59, 10730.81, -8860.59, -105.64, 10726.65],
        [-8860.59, -105.64, 10726.65, -8857.01, -103.59, 10730.81, -8848.76, -105.6, 10719.9],
        [-8857.01, -103.59, 10730.81, -8846.98, -103.6, 10724.98, -8848.76, -105.6, 10719.9],
        [-8848.76, -105.6, 10719.9, -8846.98, -103.6, 10724.98, -8846.12, -103.6, 10724.47],
        [-8846.12, -103.6, 10724.47, -8846.98, -103.6, 10724.98, -8843.43, -105.66, 10729.13],
        [-8846.98, -103.6, 10724.98, -8857.01, -103.59, 10730.81, -8843.43, -105.66, 10729.13],
        [-8857.01, -103.59, 10730.81, -8855.17, -105.66, 10735.96, -8843.43, -105.66, 10729.13]
      ]
    }],
    outline: [[-8844.8, 10728.77], [-8849.13, 10721.26], [-8859.22, 10727.02], [-8856.42, 10731.83], [-8860.36, 10734.01], [-8855.98, 10741.95], [-8846.53, 10736.55], [-8849.36, 10731.42]],
    balconies: [
      { on: [[-8855.98, 10741.95], [-8846.53, 10736.55]], s0: 0.5, s1: 10.25, floors: [-116.71, -113.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8849.13, 10721.26], [-8859.22, 10727.02]], s: 5.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8851.16, 10737.62, -107.91]]
  },
  {
    // A house of 2006 at Riedweg 16 (three storeys in the register) under a saddle roof (ridge -78.7; batch 11 of
    // 11/1694/913, 180 m²). The web search for its address found new chalets of larch boards on white rendered feet on the
    // slope of Wiesen (not sure that one is this house: theirs look smaller): that look is taken, fresh larch over a white
    // ground floor, dark frames and a timber balcony to the valley, after the chalets of today on the Riedweg at the top
    // of the village.
    id: 'w317338757', name: 'the house at Riedweg 16',
    exclude: [{ x: -8850, z: 10644.4, r: 3 }],
    floor: -92.4, storey: 2.65, base: -93.45, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -89.75, colour: C.freshLarch },
    parts: [
      { ring: [[-8845.69, 10635.32], [-8839.61, 10644.25], [-8851.8, 10652.56], [-8854.64, 10648.4], [-8857.16, 10650.12], [-8860.51, 10645.19], [-8847.82, 10636.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8861.9, -82.07, 10644.93, -8853.7, -78.68, 10640.56, -8854.27, -78.68, 10639.73],
        [-8848.38, -80.96, 10635.72, -8854.27, -78.68, 10639.73, -8847.82, -80.96, 10636.55],
        [-8854.27, -78.68, 10639.73, -8853.7, -78.68, 10640.56, -8847.82, -80.96, 10636.55],
        [-8847.82, -80.96, 10636.55, -8853.7, -78.68, 10640.56, -8847.72, -80.96, 10636.7],
        [-8853.7, -78.68, 10640.56, -8847.51, -78.68, 10649.64, -8847.72, -80.96, 10636.7],
        [-8844.86, -82.07, 10634.76, -8845.69, -81.75, 10635.33, -8838.22, -82.07, 10644.52],
        [-8845.69, -81.75, 10635.33, -8847.72, -80.96, 10636.7, -8838.22, -82.07, 10644.52],
        [-8847.72, -80.96, 10636.7, -8847.51, -78.68, 10649.64, -8838.22, -82.07, 10644.52],
        [-8838.22, -82.07, 10644.52, -8847.51, -78.68, 10649.64, -8846.95, -78.68, 10650.47],
        [-8846.95, -78.68, 10650.47, -8847.51, -78.68, 10649.64, -8852.06, -80.95, 10653.95],
        [-8852.06, -80.95, 10653.95, -8847.51, -78.68, 10649.64, -8854.9, -80.95, 10649.79],
        [-8847.51, -78.68, 10649.64, -8853.7, -78.68, 10640.56, -8854.9, -80.95, 10649.79],
        [-8853.7, -78.68, 10640.56, -8861.9, -82.07, 10644.93, -8854.9, -80.95, 10649.79],
        [-8854.9, -80.95, 10649.79, -8861.9, -82.07, 10644.93, -8857.42, -82.07, 10651.51]
      ]
    }],
    outline: [[-8845.69, 10635.32], [-8839.61, 10644.25], [-8851.8, 10652.56], [-8854.64, 10648.4], [-8857.16, 10650.12], [-8860.51, 10645.19], [-8847.82, 10636.55]],
    balconies: [
      { on: [[-8851.8, 10652.56], [-8839.61, 10644.25]], s0: 0.5, s1: 14.25, floors: [-89.75, -87.1, -84.45], depth: 1.3, rail: 'timber' },
      { on: [[-8851.8, 10652.56], [-8839.61, 10644.25]], s0: 3.5, s1: 7, floors: [-81.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8847.82, 10636.55], [-8860.51, 10645.19]], s: 7.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8852.45, 10644, -77.78]]
  },
  {
    // Mehrfamilienhaus A & B of 1986 at Hauptstrasse 34 (two storeys in the register; four over the ground on the valley
    // side) under saddle roofs (ridges -119.3 and -121.3; batches 22 and 10 of 11/1694/912, 209 m²). No photograph shows
    // it for sure (Mapillary has no views here; the web search for its address found other houses): cream render under
    // larch boards, brown shutters and timber balconies to the valley are guessed after the houses along Wiesen's
    // Hauptstrasse (old village houses, chalets and houses of flats of the 1960s–80s).
    id: 'w314275525', name: 'the houses at Hauptstrasse 34',
    exclude: [{ x: -8854, z: 10756.6, r: 3 }, { x: -8844.1, z: 10758.9, r: 3 }],
    floor: -133.3, storey: 2.72, base: -134.35, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -125.14, colour: C.larch },
    parts: [
      { ring: [[-8845.95, 10756.45], [-8858.06, 10764.87], [-8863.28, 10757.26], [-8854.12, 10750.97], [-8850.78, 10750.53], [-8847.42, 10748.26], [-8843.72, 10753.65]], roof: 0 },
      { ring: [[-8843.72, 10753.65], [-8839.52, 10759.77], [-8845.53, 10764.26], [-8849.29, 10758.77]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8850.69, -119.34, 10759.74, -8855.88, -119.34, 10752.18, -8864.67, -122.36, 10757],
        [-8864.67, -122.36, 10757, -8855.88, -119.34, 10752.18, -8856.44, -119.34, 10751.35],
        [-8856.44, -119.34, 10751.35, -8855.88, -119.34, 10752.18, -8854.48, -120.05, 10750.01],
        [-8854.48, -120.05, 10750.01, -8855.88, -119.34, 10752.18, -8851.14, -120.94, 10749.57],
        [-8843.46, -122.37, 10752.26, -8847.16, -122.36, 10746.88, -8844.29, -122.07, 10752.83],
        [-8847.16, -122.36, 10746.88, -8851.14, -120.94, 10749.57, -8844.29, -122.07, 10752.83],
        [-8843.72, -122.07, 10753.65, -8844.29, -122.07, 10752.83, -8846.54, -121.05, 10755.59],
        [-8844.29, -122.07, 10752.83, -8851.14, -120.94, 10749.57, -8846.54, -121.05, 10755.59],
        [-8851.14, -120.94, 10749.57, -8855.88, -119.34, 10752.18, -8846.54, -121.05, 10755.59],
        [-8855.88, -119.34, 10752.18, -8850.69, -119.34, 10759.74, -8846.54, -121.05, 10755.59],
        [-8846.54, -121.05, 10755.59, -8850.69, -119.34, 10759.74, -8845.95, -121.05, 10756.45],
        [-8845.95, -121.05, 10756.45, -8850.69, -119.34, 10759.74, -8845.39, -121.05, 10757.28],
        [-8845.39, -121.05, 10757.28, -8850.69, -119.34, 10759.74, -8850.12, -119.34, 10760.57],
        [-8850.12, -119.34, 10760.57, -8850.69, -119.34, 10759.74, -8858.32, -122.37, 10766.26],
        [-8850.69, -119.34, 10759.74, -8864.67, -122.36, 10757, -8858.32, -122.37, 10766.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8844.29, -122.33, 10752.83, -8843.72, -122.33, 10753.65, -8843.46, -122.63, 10752.26],
        [-8843.46, -122.63, 10752.26, -8843.72, -122.33, 10753.65, -8838.16, -122.63, 10760],
        [-8843.72, -122.33, 10753.65, -8845.39, -121.32, 10757.28, -8838.16, -122.63, 10760],
        [-8845.39, -121.32, 10757.28, -8842.27, -121.32, 10761.82, -8838.16, -122.63, 10760],
        [-8838.16, -122.63, 10760, -8842.27, -121.32, 10761.82, -8841.7, -121.32, 10762.65],
        [-8841.7, -121.32, 10762.65, -8842.27, -121.32, 10761.82, -8845.77, -122.77, 10765.68],
        [-8850.11, -122.77, 10759.34, -8845.77, -122.77, 10765.68, -8849.29, -122.49, 10758.77],
        [-8845.77, -122.77, 10765.68, -8842.27, -121.32, 10761.82, -8849.29, -122.49, 10758.77],
        [-8842.27, -121.32, 10761.82, -8845.39, -121.32, 10757.28, -8849.29, -122.49, 10758.77],
        [-8849.29, -122.49, 10758.77, -8845.39, -121.32, 10757.28, -8845.95, -121.32, 10756.45],
        [-8845.39, -121.32, 10757.28, -8843.72, -122.33, 10753.65, -8845.95, -121.32, 10756.45],
        [-8843.72, -122.33, 10753.65, -8846.54, -121.32, 10755.59, -8845.95, -121.32, 10756.45]
      ]
    }],
    outline: [[-8847.42, 10748.26], [-8850.78, 10750.53], [-8854.12, 10750.97], [-8863.28, 10757.26], [-8858.06, 10764.87], [-8849.29, 10758.77], [-8845.53, 10764.26], [-8839.52, 10759.77]],
    balconies: [
      { on: [[-8858.06, 10764.87], [-8845.95, 10756.45]], s0: 1.25, s1: 10.25, floors: [-130.58], depth: 1.3, rail: 'timber' },
      { on: [[-8858.06, 10764.87], [-8845.95, 10756.45]], s0: 0.5, s1: 10.5, floors: [-127.86, -125.14], depth: 1.3, rail: 'timber' },
      { on: [[-8858.06, 10764.87], [-8845.95, 10756.45]], s0: 7, s1: 10.5, floors: [-122.42], depth: 1.3, rail: 'timber' },
      { on: [[-8845.53, 10764.26], [-8839.52, 10759.77]], s0: 0.5, s1: 7, floors: [-130.58, -127.86, -125.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8845.53, 10764.26], [-8839.52, 10759.77]], s: 3.75, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8854.97, 10755.09, -118.44]]
  },
  {
    // A house of 2006 at Riedweg 16 (the register's second entry there, three storeys) under a saddle roof (ridge -75.5;
    // batch 9 of 11/1694/913, 43 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): greige render under larch boards, dark frames and balconies of glass are guessed after the chalets of
    // today on the Riedweg at the top of the village.
    id: 'w1531561366', name: 'the house west of Riedweg 16',
    exclude: [{ x: -8848, z: 10632.7, r: 3 }],
    floor: -87.95, storey: 2.65, base: -89, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -80, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8847.72, 10636.7], [-8843.46, 10633.8], [-8846.96, 10628.66], [-8852.66, 10632.54], [-8849.26, 10637.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8842.42, -77.42, 10634, -8846.13, -75.46, 10635.63, -8845.71, -75.46, 10636.25],
        [-8845.71, -75.46, 10636.25, -8846.13, -75.46, 10635.63, -8847.29, -76.31, 10637.32],
        [-8847.29, -76.31, 10637.32, -8846.13, -75.46, 10635.63, -8847.72, -76.31, 10636.7],
        [-8847.72, -76.31, 10636.7, -8846.13, -75.46, 10635.63, -8847.82, -76.31, 10636.55],
        [-8846.13, -75.46, 10635.63, -8849.64, -75.46, 10630.49, -8847.82, -76.31, 10636.55],
        [-8849.88, -77.42, 10637.95, -8849.26, -77.08, 10637.53, -8853.7, -77.42, 10632.35],
        [-8849.26, -77.08, 10637.53, -8847.82, -76.31, 10636.55, -8853.7, -77.42, 10632.35],
        [-8847.82, -76.31, 10636.55, -8849.64, -75.46, 10630.49, -8853.7, -77.42, 10632.35],
        [-8853.7, -77.42, 10632.35, -8849.64, -75.46, 10630.49, -8850.06, -75.46, 10629.86],
        [-8850.06, -75.46, 10629.86, -8849.64, -75.46, 10630.49, -8846.77, -77.42, 10627.62],
        [-8849.64, -75.46, 10630.49, -8846.13, -75.46, 10635.63, -8846.77, -77.42, 10627.62],
        [-8846.13, -75.46, 10635.63, -8842.42, -77.42, 10634, -8846.77, -77.42, 10627.62]
      ]
    }],
    outline: [[-8847.72, 10636.7], [-8843.46, 10633.8], [-8846.96, 10628.66], [-8852.66, 10632.54], [-8849.26, 10637.53]],
    balconies: [
      { on: [[-8847.72, 10636.7], [-8843.46, 10633.8]], s0: 0.5, s1: 4.5, floors: [-82.65, -80], depth: 1.7, rail: 'glass' },
      { on: [[-8843.46, 10633.8], [-8846.96, 10628.66]], s0: 0.5, s1: 3.25, floors: [-85.3], depth: 1.7, rail: 'glass' },
      { on: [[-8843.46, 10633.8], [-8846.96, 10628.66]], s0: 0.5, s1: 5.5, floors: [-82.65, -80], depth: 1.7, rail: 'glass' }
    ],
    doors: [
      { on: [[-8846.96, 10628.66], [-8852.66, 10632.54]], s: 3.45, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house at Hauptstrasse 19 (two storeys in the register; three over the ground on the valley side) under a saddle
    // roof (ridge -130.4; batch 7 of 11/1694/911, 123 m²) with a narrow higher volume on its uphill corner (batch 10, 8
    // m², its top at -125.0 as surveyed). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the houses along Wiesen's Hauptstrasse (old village houses, chalets and houses of flats of the 1960s–80s).
    id: 'w314275523', name: 'the house at Hauptstrasse 19',
    exclude: [{ x: -8846.5, z: 10799.6, r: 3 }, { x: -8848.4, z: 10806.7, r: 3 }],
    floor: -141.53, storey: 2.95, base: -142.58, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -135.63, colour: C.logs },
    parts: [
      { ring: [[-8846.36, 10802.07], [-8844.89, 10801.02], [-8847.43, 10797.46], [-8848.9, 10798.51]], roof: 0 },
      { ring: [[-8848.9, 10798.51], [-8856.08, 10803.64], [-8848, 10814.95], [-8840.82, 10809.82]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8846.11, -125.05, 10799.31, -8847.17, -125.05, 10800.07, -8846.36, -125.84, 10802.07],
        [-8846.36, -125.84, 10802.07, -8847.17, -125.05, 10800.07, -8847.58, -125.05, 10800.36],
        [-8848.9, -125.55, 10798.51, -8847.58, -125.05, 10800.36, -8848.49, -125.55, 10798.22],
        [-8847.58, -125.05, 10800.36, -8847.17, -125.05, 10800.07, -8848.49, -125.55, 10798.22],
        [-8847.17, -125.05, 10800.07, -8846.11, -125.05, 10799.31, -8848.49, -125.55, 10798.22],
        [-8848.78, -125.66, 10797.82, -8848.49, -125.55, 10798.22, -8847.31, -125.66, 10796.77],
        [-8848.49, -125.55, 10798.22, -8846.11, -125.05, 10799.31, -8847.31, -125.66, 10796.77],
        [-8847.31, -125.66, 10796.77, -8846.11, -125.05, 10799.31, -8845.7, -125.05, 10799.02],
        [-8845.7, -125.05, 10799.02, -8846.11, -125.05, 10799.31, -8844.19, -126.03, 10801.13],
        [-8846.11, -125.05, 10799.31, -8846.36, -125.84, 10802.07, -8844.19, -126.03, 10801.13],
        [-8846.36, -125.84, 10802.07, -8846.07, -126.03, 10802.47, -8844.19, -126.03, 10801.13]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8852.88, -130.44, 10808.98, -8852.47, -130.44, 10808.69, -8856.78, -131.92, 10803.53],
        [-8848.49, -131.81, 10798.22, -8848.78, -131.92, 10797.82, -8848.9, -131.81, 10798.51],
        [-8848.78, -131.92, 10797.82, -8856.78, -131.92, 10803.53, -8848.9, -131.81, 10798.51],
        [-8848.9, -131.81, 10798.51, -8856.78, -131.92, 10803.53, -8847.58, -131.31, 10800.36],
        [-8856.78, -131.92, 10803.53, -8852.47, -130.44, 10808.69, -8847.58, -131.31, 10800.36],
        [-8852.47, -130.44, 10808.69, -8845.29, -130.44, 10803.56, -8847.58, -131.31, 10800.36],
        [-8847.58, -131.31, 10800.36, -8845.29, -130.44, 10803.56, -8847.17, -131.31, 10800.07],
        [-8847.17, -131.31, 10800.07, -8845.29, -130.44, 10803.56, -8844.89, -130.44, 10803.27],
        [-8844.89, -130.44, 10803.27, -8845.29, -130.44, 10803.56, -8840.12, -132.43, 10809.94],
        [-8840.12, -132.43, 10809.94, -8845.29, -130.44, 10803.56, -8848.12, -132.43, 10815.65],
        [-8845.29, -130.44, 10803.56, -8852.47, -130.44, 10808.69, -8848.12, -132.43, 10815.65],
        [-8852.47, -130.44, 10808.69, -8852.88, -130.44, 10808.98, -8848.12, -132.43, 10815.65]
      ]
    }],
    outline: [[-8856.08, 10803.64], [-8848, 10814.95], [-8840.82, 10809.82], [-8846.36, 10802.07], [-8844.89, 10801.02], [-8847.43, 10797.46]],
    balconies: [
      { on: [[-8848, 10814.95], [-8840.82, 10809.82]], s0: 0.5, s1: 8.25, floors: [-138.58, -135.63], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8848.9, 10798.51], [-8856.08, 10803.64]], s: 4.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8849.56, 10807.71, -129.54]]
  },
  {
    // A house of 1937 at Aussergasse 13 (Einfamilienhaus in the register, three storeys) under a saddle roof (ridge -95.2;
    // batch 21 of 11/1694/912, 76 m²). No photograph shows it for sure (Mapillary has no views here; the web search for
    // its address found other houses): white render under a storey of dark logs, green shutters and a timber balcony to
    // the valley are guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser
    // houses of whitewashed stone and dark logs, about 1450 m).
    id: 'w317338766', name: 'the house at Aussergasse 13',
    exclude: [{ x: -8843.3, z: 10696, r: 3 }],
    floor: -110.85, storey: 3.02, base: -111.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -101.79, colour: C.logs },
    parts: [
      { ring: [[-8844.08, 10701.71], [-8836.71, 10697.15], [-8840.88, 10690.2], [-8849.83, 10695.62], [-8848.2, 10698.34], [-8846.61, 10697.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8851.2, -98.97, 10695.29, -8844.81, -95.21, 10692.58, -8845.32, -95.21, 10691.72],
        [-8845.32, -95.21, 10691.72, -8844.81, -95.21, 10692.58, -8840.54, -98.01, 10688.82],
        [-8840.54, -98.01, 10688.82, -8844.81, -95.21, 10692.58, -8835.35, -98.01, 10697.48],
        [-8844.81, -95.21, 10692.58, -8840.61, -95.21, 10699.57, -8835.35, -98.01, 10697.48],
        [-8835.35, -98.01, 10697.48, -8840.61, -95.21, 10699.57, -8840.1, -95.21, 10700.42],
        [-8840.1, -95.21, 10700.42, -8840.61, -95.21, 10699.57, -8844.42, -97.99, 10703.1],
        [-8844.42, -97.99, 10703.1, -8840.61, -95.21, 10699.57, -8846.97, -97.97, 10698.78],
        [-8840.61, -95.21, 10699.57, -8844.81, -95.21, 10692.58, -8846.97, -97.97, 10698.78],
        [-8844.81, -95.21, 10692.58, -8851.2, -98.97, 10695.29, -8846.97, -97.97, 10698.78],
        [-8846.97, -97.97, 10698.78, -8851.2, -98.97, 10695.29, -8848.56, -98.97, 10699.69]
      ]
    }],
    outline: [[-8844.08, 10701.71], [-8836.71, 10697.15], [-8840.88, 10690.2], [-8849.83, 10695.62], [-8848.2, 10698.34], [-8846.61, 10697.43]],
    balconies: [
      { on: [[-8844.08, 10701.71], [-8836.71, 10697.15]], s0: 2.75, s1: 8, floors: [-107.83], depth: 1.3, rail: 'timber' },
      { on: [[-8844.08, 10701.71], [-8836.71, 10697.15]], s0: 0.5, s1: 8, floors: [-104.81, -101.79], depth: 1.3, rail: 'timber' },
      { on: [[-8844.08, 10701.71], [-8836.71, 10697.15]], s0: 2.25, s1: 6.25, floors: [-98.77], depth: 1.3, rail: 'timber' },
      { on: [[-8836.71, 10697.15], [-8840.88, 10690.2]], s0: 0.5, s1: 2.75, floors: [-107.83], depth: 1.3, rail: 'timber' },
      { on: [[-8836.71, 10697.15], [-8840.88, 10690.2]], s0: 0.5, s1: 7.5, floors: [-104.81, -101.79], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8840.88, 10690.2], [-8849.83, 10695.62]], s: 5.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8844.26, 10695.23, -94.31]]
  },
  {
    // A garage of 1989 at Riedweg 20.1 under a saddle roof (ridge -76.5; batch 7 of 11/1694/913, 25 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render, a row of small windows
    // and a garage door are guessed.
    id: 'w317338755', name: 'the garage at Riedweg 20.1',
    exclude: [{ x: -8831.8, z: 10615.5, r: 3 }],
    floor: -85.75, storey: 2.73, base: -86.8, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    timber: { from: -82, colour: C.larch },
    winUpTo: -83.02,
    parts: [
      { ring: [[-8828.28, 10615.83], [-8831.21, 10612.02], [-8835.3, 10615.38], [-8832.4, 10619.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8833.18, -76.45, 10613.64, -8830.27, -76.45, 10617.42, -8826.89, -77.41, 10615.99],
        [-8826.89, -77.41, 10615.99, -8830.27, -76.45, 10617.42, -8829.66, -76.45, 10618.22],
        [-8829.66, -76.45, 10618.22, -8830.27, -76.45, 10617.42, -8832.57, -77.48, 10620.56],
        [-8832.57, -77.48, 10620.56, -8830.27, -76.45, 10617.42, -8836.68, -77.48, 10615.22],
        [-8830.27, -76.45, 10617.42, -8833.18, -76.45, 10613.64, -8836.68, -77.48, 10615.22],
        [-8836.68, -77.48, 10615.22, -8833.18, -76.45, 10613.64, -8833.79, -76.45, 10612.84],
        [-8833.79, -76.45, 10612.84, -8833.18, -76.45, 10613.64, -8831.04, -77.41, 10610.59],
        [-8833.18, -76.45, 10613.64, -8826.89, -77.41, 10615.99, -8831.04, -77.41, 10610.59]
      ]
    }],
    outline: [[-8828.28, 10615.83], [-8831.21, 10612.02], [-8835.3, 10615.38], [-8832.4, 10619.14]],
    doors: [
      { on: [[-8831.21, 10612.02], [-8835.3, 10615.38]], s: 2.65, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A barn of 1937 at Rütiweg 11.1 under a saddle roof (ridge -229.1; batch 5 of 11/1694/909, 49 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables in the meadows below the village along the Rütiweg and the
    // Büdemjiweg (about 1230–1330 m).
    id: 'w314277424', name: 'the barn at Rütiweg 11.1',
    exclude: [{ x: -8823.7, z: 11041, r: 3 }],
    floor: -239.92, storey: 3.13, base: -240.97, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -236.79, colour: C.barn },
    winUpTo: -236.79,
    parts: [
      { ring: [[-8819.29, 11043.43], [-8822.34, 11036.26], [-8825.25, 11037.42], [-8828.06, 11038.69], [-8825.01, 11045.86]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8821.88, -230.15, 11037.34, -8825.23, -229.16, 11037.41, -8821.68, -229.2, 11044.44],
        [-8825.23, -229.16, 11037.41, -8821.96, -229.1, 11044.56, -8821.68, -229.2, 11044.44],
        [-8821.68, -229.2, 11044.44, -8821.96, -229.1, 11044.56, -8821.65, -229.1, 11045.25],
        [-8821.65, -229.1, 11045.25, -8821.96, -229.1, 11044.56, -8825.41, -230.42, 11046.84],
        [-8821.96, -229.1, 11044.56, -8825.23, -229.16, 11037.41, -8825.41, -230.42, 11046.84],
        [-8825.41, -230.42, 11046.84, -8825.23, -229.16, 11037.41, -8829.04, -230.42, 11038.31],
        [-8829.04, -230.42, 11038.31, -8825.23, -229.16, 11037.41, -8825.54, -229.17, 11036.73],
        [-8825.54, -229.17, 11036.73, -8825.23, -229.16, 11037.41, -8821.94, -230.42, 11035.29],
        [-8825.23, -229.16, 11037.41, -8821.88, -230.15, 11037.34, -8821.94, -230.42, 11035.29],
        [-8821.94, -230.42, 11035.29, -8821.88, -230.15, 11037.34, -8818.31, -230.42, 11043.82],
        [-8821.88, -230.15, 11037.34, -8821.68, -229.2, 11044.44, -8818.31, -230.42, 11043.82],
        [-8821.68, -229.2, 11044.44, -8821.65, -229.1, 11045.25, -8818.31, -230.42, 11043.82]
      ]
    }],
    outline: [[-8819.29, 11043.43], [-8822.34, 11036.26], [-8825.25, 11037.42], [-8828.06, 11038.69], [-8825.01, 11045.86]],
    doors: [
      { on: [[-8828.06, 11038.69], [-8825.01, 11045.86]], s: 3.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8819.29, 11043.43], [-8822.34, 11036.26]], s: 3.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1961 at Hauptstrasse 17 (Mehrfamilienhaus in the register, three storeys) of two volumes under
    // saddle roofs (ridges -132.4 and -133.2; batches 13 and 11 of 11/1694/911, 95 m²). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): cream render, brown shutters and timber balconies to the
    // valley are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and houses of flats of
    // the 1960s–80s).
    id: 'w314275522', name: 'the house at Hauptstrasse 17',
    exclude: [{ x: -8815.6, z: 10801.2, r: 3 }, { x: -8821.9, z: 10802.3, r: 3 }],
    floor: -145.49, storey: 2.96, base: -146.54, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8816.12, 10806.06], [-8812.29, 10802.95], [-8817.33, 10796.49], [-8819.74, 10798.44]], roof: 0 },
      { ring: [[-8816.12, 10806.06], [-8819.23, 10808.58], [-8826.34, 10799.65], [-8821.77, 10795.94], [-8818.1, 10800.46]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8815.74, -133.17, 10798.54, -8817.32, -133.17, 10799.83, -8810.9, -136.8, 10803.11],
        [-8816.9, -136.25, 10806.69, -8816.27, -136.8, 10807.46, -8816.12, -136.25, 10806.06],
        [-8816.27, -136.8, 10807.46, -8810.9, -136.8, 10803.11, -8816.12, -136.25, 10806.06],
        [-8810.9, -136.8, 10803.11, -8817.32, -133.17, 10799.83, -8816.12, -136.25, 10806.06],
        [-8819.65, -133.17, 10801.72, -8816.12, -136.25, 10806.06, -8818.1, -133.17, 10800.46],
        [-8816.12, -136.25, 10806.06, -8817.32, -133.17, 10799.83, -8818.1, -133.17, 10800.46],
        [-8818.1, -133.17, 10800.46, -8817.32, -133.17, 10799.83, -8819.73, -134.14, 10798.44],
        [-8817.32, -133.17, 10799.83, -8815.74, -133.17, 10798.54, -8819.73, -134.14, 10798.44],
        [-8820.37, -134.51, 10797.67, -8819.73, -134.14, 10798.44, -8817.17, -134.51, 10795.07],
        [-8819.73, -134.14, 10798.44, -8815.74, -133.17, 10798.54, -8817.17, -134.51, 10795.07],
        [-8817.17, -134.51, 10795.07, -8815.74, -133.17, 10798.54, -8814.96, -133.17, 10797.91],
        [-8815.74, -133.17, 10798.54, -8810.9, -136.8, 10803.11, -8814.96, -133.17, 10797.91]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8816.27, -136.8, 10807.46, -8816.9, -136.25, 10806.69, -8819.38, -136.8, 10809.99],
        [-8816.9, -136.25, 10806.69, -8823.53, -132.45, 10803.18, -8819.38, -136.8, 10809.99],
        [-8819.38, -136.8, 10809.99, -8823.53, -132.45, 10803.18, -8824.31, -132.45, 10803.81],
        [-8824.31, -132.45, 10803.81, -8823.53, -132.45, 10803.18, -8827.74, -134.29, 10799.5],
        [-8823.53, -132.45, 10803.18, -8818.92, -132.45, 10799.44, -8827.74, -134.29, 10799.5],
        [-8827.74, -134.29, 10799.5, -8818.92, -132.45, 10799.44, -8821.62, -134.29, 10794.53],
        [-8821.62, -134.29, 10794.53, -8818.92, -132.45, 10799.44, -8818.15, -132.45, 10798.81],
        [-8817.32, -133.17, 10799.83, -8818.15, -132.45, 10798.81, -8818.1, -133.17, 10800.46],
        [-8818.15, -132.45, 10798.81, -8818.92, -132.45, 10799.44, -8818.1, -133.17, 10800.46],
        [-8818.1, -133.17, 10800.46, -8818.92, -132.45, 10799.44, -8819.65, -133.17, 10801.72],
        [-8818.92, -132.45, 10799.44, -8823.53, -132.45, 10803.18, -8819.65, -133.17, 10801.72],
        [-8823.53, -132.45, 10803.18, -8816.9, -136.25, 10806.69, -8819.65, -133.17, 10801.72],
        [-8816.9, -136.25, 10806.69, -8816.12, -136.25, 10806.06, -8819.65, -133.17, 10801.72]
      ]
    }],
    outline: [[-8819.74, 10798.44], [-8821.77, 10795.94], [-8826.34, 10799.65], [-8819.23, 10808.58], [-8812.29, 10802.95], [-8817.33, 10796.49]],
    balconies: [
      { on: [[-8816.12, 10806.06], [-8812.29, 10802.95]], s0: 0.5, s1: 4.25, floors: [-142.53, -139.57], depth: 1.3, rail: 'timber' },
      { on: [[-8819.23, 10808.58], [-8816.12, 10806.06]], s0: 0.5, s1: 3.5, floors: [-142.53, -139.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8817.33, 10796.49], [-8819.74, 10798.44]], s: 1.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8821.59, 10802.76, -131.55]]
  },
  {
    // A house at Hauptstrasse 28 (four storeys in the register) under a saddle roof (ridge -107.8; batch 7 of 11/1694/912,
    // 130 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, green shutters and a carved balcony are guessed after the houses along Wiesen's
    // Hauptstrasse (old village houses, chalets and houses of flats of the 1960s–80s).
    id: 'w314334768', name: 'the house at Hauptstrasse 28',
    exclude: [{ x: -8818.1, z: 10710.7, r: 3 }],
    floor: -122.66, storey: 2.97, base: -123.71, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -116.72, colour: C.logs },
    parts: [
      { ring: [[-8810.15, 10713.49], [-8816.37, 10702.97], [-8821.75, 10706.53], [-8822.16, 10705.86], [-8826, 10708.19], [-8819.73, 10718.52], [-8814.17, 10715.28], [-8813.87, 10715.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8814.98, -107.8, 10715.75, -8814.97, -107.8, 10715.76, -8808.79, -110.78, 10713.83],
        [-8808.79, -110.78, 10713.83, -8814.97, -107.8, 10715.76, -8814.17, -107.8, 10717.09],
        [-8814.17, -107.8, 10717.09, -8814.97, -107.8, 10715.76, -8814.49, -107.81, 10716.62],
        [-8814.98, -107.8, 10715.75, -8820.92, -107.8, 10705.98, -8814.49, -107.81, 10716.62],
        [-8821.82, -107.8, 10704.48, -8827.38, -110.89, 10707.86, -8821.44, -107.8, 10705.12],
        [-8827.38, -110.89, 10707.86, -8820.08, -110.9, 10719.88, -8821.44, -107.8, 10705.12],
        [-8820.08, -110.9, 10719.88, -8814.49, -107.81, 10716.62, -8821.44, -107.8, 10705.12],
        [-8821.44, -107.8, 10705.12, -8820.92, -107.8, 10705.98, -8816.04, -110.86, 10701.55],
        [-8820.92, -107.8, 10705.98, -8814.98, -107.8, 10715.75, -8816.04, -110.86, 10701.55],
        [-8814.98, -107.8, 10715.75, -8808.79, -110.78, 10713.83, -8816.04, -110.86, 10701.55]
      ]
    }],
    outline: [[-8810.15, 10713.49], [-8816.37, 10702.97], [-8821.75, 10706.53], [-8822.16, 10705.86], [-8826, 10708.19], [-8819.73, 10718.52], [-8814.17, 10715.28], [-8813.87, 10715.74]],
    balconies: [
      { on: [[-8819.73, 10718.52], [-8814.17, 10715.28]], s0: 0.5, s1: 5.75, floors: [-119.69, -116.72, -113.75], depth: 1.1, rail: 'carved' },
      { on: [[-8813.87, 10715.74], [-8810.15, 10713.49]], s0: 0.5, s1: 3.75, floors: [-119.69, -116.72, -113.75], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8813.87, 10715.74], [-8810.15, 10713.49]], s: 2.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8816.08, 10712.21, -106.9]]
  },
  {
    // A house of flats of 1978 at Hauptstrasse 30 (Mehrfamilienhaus in the register, four storeys) under a saddle roof
    // (ridge -115.3; batch 6 of 11/1694/912, 191 m²). Web photographs of a flat for sale at Hauptstrasse 30 (fairly sure:
    // the listing names the address; a house of three storeys and a gable storey on the slope, its balconies stacked on
    // the valley side) show off-white render, brown boards in the gable, dark frames and stacked balconies of brown boards
    // on the valley side under a dark roof: built after them, the other sides in the same look.
    id: 'w314334769', name: 'the house at Hauptstrasse 30',
    exclude: [{ x: -8818.1, z: 10734.5, r: 3 }],
    floor: -132.14, storey: 2.66, base: -133.19, colour: C.offWhite, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -121.5, colour: C.larch },
    parts: [
      { ring: [[-8813.52, 10740.49], [-8817.84, 10742.36], [-8818.34, 10741.21], [-8822.46, 10743.06], [-8827.35, 10732.14], [-8823.11, 10730.24], [-8823.42, 10729.48], [-8819.07, 10727.63], [-8813.67, 10726.13], [-8808.85, 10737.24], [-8813.97, 10739.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8813.97, -118.57, 10739.44, -8813.64, -118.95, 10740.2, -8813.24, -118.58, 10739.13],
        [-8813.64, -118.95, 10740.2, -8812.73, -118.95, 10739.8, -8813.24, -118.58, 10739.13],
        [-8813.24, -118.58, 10739.13, -8812.73, -118.95, 10739.8, -8813.22, -118.58, 10739.12],
        [-8813.22, -118.58, 10739.12, -8812.73, -118.95, 10739.8, -8813.06, -118.58, 10739.05],
        [-8823.11, -118.41, 10730.24, -8825.14, -115.52, 10737.08, -8816.09, -115.52, 10733.03],
        [-8813.04, -115.3, 10739.04, -8817.77, -115.3, 10728.12, -8813.07, -115.31, 10739.05],
        [-8813.07, -115.31, 10739.05, -8817.77, -115.3, 10728.12, -8816.09, -115.52, 10733.03],
        [-8816.09, -115.52, 10733.03, -8817.77, -115.3, 10728.12, -8823.1, -118.41, 10730.24],
        [-8824, -118.95, 10730.64, -8823.11, -118.41, 10730.24, -8824.74, -118.95, 10728.95],
        [-8824.74, -118.95, 10728.95, -8823.1, -118.41, 10730.24, -8818.57, -115.3, 10726.32],
        [-8818.57, -115.3, 10726.32, -8823.1, -118.41, 10730.24, -8818.16, -115.3, 10727.21],
        [-8823.1, -118.41, 10730.24, -8817.77, -115.3, 10728.12, -8818.16, -115.3, 10727.21],
        [-8818.16, -115.3, 10727.21, -8817.77, -115.3, 10728.12, -8813.17, -118.95, 10724.77],
        [-8813.17, -118.95, 10724.77, -8817.77, -115.3, 10728.12, -8807.54, -118.95, 10737.76],
        [-8817.77, -115.3, 10728.12, -8813.04, -115.3, 10739.04, -8807.54, -118.95, 10737.76],
        [-8807.54, -118.95, 10737.76, -8813.04, -115.3, 10739.04, -8812.64, -115.3, 10739.96],
        [-8812.64, -115.3, 10739.96, -8813.04, -115.3, 10739.04, -8812.67, -115.31, 10739.97],
        [-8813.04, -115.3, 10739.04, -8813.07, -115.31, 10739.05, -8812.67, -115.31, 10739.97],
        [-8819.25, -118.95, 10741.62, -8818.36, -118.95, 10743.67, -8818.49, -118.49, 10741.28],
        [-8818.36, -118.95, 10743.67, -8812.21, -115.31, 10741.01, -8818.49, -118.49, 10741.28],
        [-8812.21, -115.31, 10741.01, -8812.67, -115.31, 10739.97, -8818.49, -118.49, 10741.28],
        [-8812.67, -115.31, 10739.97, -8813.07, -115.31, 10739.05, -8818.49, -118.49, 10741.28],
        [-8813.07, -115.31, 10739.05, -8816.09, -115.52, 10733.03, -8818.49, -118.49, 10741.28],
        [-8816.09, -115.52, 10733.03, -8825.14, -115.52, 10737.08, -8818.49, -118.49, 10741.28],
        [-8818.34, -118.49, 10741.21, -8818.49, -118.49, 10741.28, -8817.94, -118.95, 10742.13],
        [-8817.94, -118.95, 10742.13, -8818.49, -118.49, 10741.28, -8822.97, -118.95, 10744.38],
        [-8818.49, -118.49, 10741.28, -8825.14, -115.52, 10737.08, -8822.97, -118.95, 10744.38],
        [-8822.97, -118.95, 10744.38, -8825.14, -115.52, 10737.08, -8826.05, -115.52, 10737.49],
        [-8826.05, -115.52, 10737.49, -8825.14, -115.52, 10737.08, -8828.67, -118.95, 10731.63],
        [-8825.14, -115.52, 10737.08, -8823.11, -118.41, 10730.24, -8828.67, -118.95, 10731.63],
        [-8817.79, -118.28, 10728.13, -8818.28, -118.95, 10726.98, -8818.02, -118.3, 10728.21],
        [-8818.02, -118.3, 10728.21, -8818.28, -118.95, 10726.98, -8818.18, -118.33, 10728.22],
        [-8818.18, -118.33, 10728.22, -8818.28, -118.95, 10726.98, -8818.34, -118.37, 10728.2],
        [-8818.34, -118.37, 10728.2, -8818.28, -118.95, 10726.98, -8818.5, -118.42, 10728.16],
        [-8818.5, -118.42, 10728.16, -8818.28, -118.95, 10726.98, -8818.64, -118.49, 10728.09],
        [-8818.64, -118.49, 10728.09, -8818.28, -118.95, 10726.98, -8818.78, -118.56, 10728],
        [-8818.78, -118.56, 10728, -8818.28, -118.95, 10726.98, -8818.89, -118.64, 10727.9],
        [-8818.89, -118.64, 10727.9, -8818.28, -118.95, 10726.98, -8818.99, -118.72, 10727.77],
        [-8818.99, -118.72, 10727.77, -8818.28, -118.95, 10726.98, -8819.07, -118.8, 10727.63],
        [-8819.07, -118.8, 10727.63, -8818.28, -118.95, 10726.98, -8823.42, -118.85, 10729.48],
        [-8818.28, -118.95, 10726.98, -8828.67, -118.95, 10731.63, -8823.42, -118.85, 10729.48],
        [-8828.67, -118.95, 10731.63, -8823.11, -118.41, 10730.24, -8823.42, -118.85, 10729.48]
      ]
    }],
    steps: [
      [-8817.77, -115.3, 10728.12, -8813.67, -118.29, 10726.13, -8817.87, -115.36, 10728.17],
      [-8813.67, -118.29, 10726.13, -8817.78, -118.28, 10728.13, -8817.87, -115.36, 10728.17],
      [-8817.78, -118.28, 10728.13, -8817.79, -118.28, 10728.13, -8817.87, -115.36, 10728.17],
      [-8817.79, -118.28, 10728.13, -8817.87, -118.28, 10728.17, -8817.87, -115.36, 10728.17],
      [-8817.87, -115.36, 10728.17, -8817.87, -118.28, 10728.17, -8818.02, -115.44, 10728.2],
      [-8817.87, -118.28, 10728.17, -8818.02, -118.3, 10728.2, -8818.02, -115.44, 10728.2],
      [-8818.02, -115.44, 10728.2, -8818.02, -118.3, 10728.2, -8818.18, -115.52, 10728.21],
      [-8818.02, -118.3, 10728.2, -8818.18, -118.33, 10728.21, -8818.18, -115.52, 10728.21],
      [-8818.18, -115.52, 10728.21, -8818.18, -118.33, 10728.21, -8818.34, -115.6, 10728.2],
      [-8818.18, -118.33, 10728.21, -8818.34, -118.37, 10728.2, -8818.34, -115.6, 10728.2],
      [-8818.34, -115.6, 10728.2, -8818.34, -118.37, 10728.2, -8818.5, -115.67, 10728.16],
      [-8818.34, -118.37, 10728.2, -8818.5, -118.42, 10728.16, -8818.5, -115.67, 10728.16],
      [-8818.5, -115.67, 10728.16, -8818.5, -118.42, 10728.16, -8818.64, -115.73, 10728.09],
      [-8818.5, -118.42, 10728.16, -8818.64, -118.49, 10728.09, -8818.64, -115.73, 10728.09],
      [-8818.64, -115.73, 10728.09, -8818.64, -118.49, 10728.09, -8818.78, -115.77, 10728],
      [-8818.64, -118.49, 10728.09, -8818.78, -118.56, 10728, -8818.78, -115.77, 10728],
      [-8818.78, -115.77, 10728, -8818.78, -118.56, 10728, -8818.89, -115.81, 10727.9],
      [-8818.78, -118.56, 10728, -8818.89, -118.64, 10727.9, -8818.89, -115.81, 10727.9],
      [-8818.89, -115.81, 10727.9, -8818.89, -118.64, 10727.9, -8818.99, -115.83, 10727.77],
      [-8818.89, -118.64, 10727.9, -8818.99, -118.72, 10727.77, -8818.99, -115.83, 10727.77],
      [-8818.99, -115.83, 10727.77, -8818.99, -118.72, 10727.77, -8819.07, -115.84, 10727.63],
      [-8818.99, -118.72, 10727.77, -8819.07, -118.8, 10727.63, -8819.07, -115.84, 10727.63]
    ],
    outline: [[-8813.52, 10740.49], [-8817.84, 10742.36], [-8818.34, 10741.21], [-8822.46, 10743.06], [-8827.35, 10732.14], [-8823.11, 10730.24], [-8823.42, 10729.48], [-8819.07, 10727.63], [-8813.67, 10726.13], [-8808.85, 10737.24], [-8813.97, 10739.44]],
    balconies: [
      { on: [[-8813.97, 10739.44], [-8808.85, 10737.24]], s0: 0.5, s1: 5, floors: [-129.48, -126.82, -124.16, -121.5], depth: 1.5, rail: 'timber' },
      { on: [[-8813.97, 10739.44], [-8808.85, 10737.24]], s0: 0.5, s1: 2.5, floors: [-118.84], depth: 1.5, rail: 'timber' },
      { on: [[-8822.46, 10743.06], [-8818.34, 10741.21]], s0: 0.5, s1: 4, floors: [-129.48, -126.82, -124.16, -121.5], depth: 1.5, rail: 'timber' },
      { on: [[-8817.84, 10742.36], [-8813.52, 10740.49]], s0: 0.5, s1: 4, floors: [-129.48, -126.82, -124.16, -121.5], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-8817.84, 10742.36], [-8813.52, 10740.49]], s: 2.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8817.17, 10731.82, -114.4]]
  },
  {
    // A house at Aussergasse 11 (two storeys in the register; three over the ground on the valley side) under a saddle
    // roof (ridge -101.5; batch 16 of 11/1694/912, 74 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are
    // guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of
    // whitewashed stone and dark logs, about 1450 m).
    id: 'w314334772', name: 'the house at Aussergasse 11',
    exclude: [{ x: -8806.2, z: 10678.8, r: 3 }],
    floor: -112.5, storey: 2.8, base: -113.55, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -106.9, colour: C.logs },
    parts: [
      { ring: [[-8804.94, 10676.02], [-8806.01, 10673.93], [-8812.92, 10677.44], [-8809.7, 10683.78], [-8802.62, 10680.19], [-8802.08, 10681.33], [-8799.48, 10680.01], [-8802.27, 10674.53]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8805.16, -101.48, 10681.48, -8805.16, -101.48, 10681.49, -8803.09, -102.2, 10681.55],
        [-8803.09, -102.2, 10681.55, -8805.16, -101.48, 10681.49, -8804.71, -101.48, 10682.37],
        [-8804.71, -101.48, 10682.37, -8805.16, -101.48, 10681.49, -8804.74, -101.49, 10682.38],
        [-8805.16, -101.48, 10681.49, -8808.39, -101.48, 10675.14, -8804.74, -101.49, 10682.38],
        [-8810.14, -103.25, 10685.12, -8804.74, -101.49, 10682.38, -8814.27, -103.25, 10677],
        [-8814.27, -103.25, 10677, -8804.74, -101.49, 10682.38, -8808.84, -101.48, 10674.25],
        [-8808.84, -101.48, 10674.25, -8808.39, -101.48, 10675.14, -8805.57, -102.93, 10672.58],
        [-8805.57, -102.93, 10672.58, -8808.39, -101.48, 10675.14, -8804.52, -102.93, 10674.64],
        [-8808.39, -101.48, 10675.14, -8805.16, -101.48, 10681.48, -8804.52, -102.93, 10674.64],
        [-8805.16, -101.48, 10681.48, -8803.09, -102.2, 10681.55, -8804.52, -102.93, 10674.64],
        [-8801.85, -104.13, 10673.15, -8804.52, -102.93, 10674.64, -8798.14, -104.14, 10680.45],
        [-8804.52, -102.93, 10674.64, -8803.09, -102.2, 10681.55, -8798.14, -104.14, 10680.45],
        [-8798.14, -104.14, 10680.45, -8803.09, -102.2, 10681.55, -8802.54, -102.19, 10682.69],
        [-8808.39, -101.48, 10675.14, -8805.16, -101.48, 10681.49, -8805.16, -101.48, 10681.48]
      ]
    }],
    outline: [[-8804.94, 10676.02], [-8806.01, 10673.93], [-8812.92, 10677.44], [-8809.7, 10683.78], [-8802.62, 10680.19], [-8802.08, 10681.33], [-8799.48, 10680.01], [-8802.27, 10674.53]],
    balconies: [
      { on: [[-8809.7, 10683.78], [-8802.62, 10680.19]], s0: 0.75, s1: 7.25, floors: [-109.7], depth: 1.1, rail: 'carved' },
      { on: [[-8809.7, 10683.78], [-8802.62, 10680.19]], s0: 0.5, s1: 7.25, floors: [-106.9], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8806.01, 10673.93], [-8812.92, 10677.44]], s: 3.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8805.35, 10679.12, -100.58]]
  },
  {
    // A house of 1968 at Hauptstrasse 21 (Einfamilienhaus in the register, one storey; three over the ground on the valley
    // side) under a saddle roof (ridge -150.9; batch 9 of 11/1694/911, 36 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under larch boards, brown shutters and a timber
    // balcony are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and houses of flats of
    // the 1960s–80s).
    id: 'w314275518', name: 'the house at Hauptstrasse 21',
    exclude: [{ x: -8807.1, z: 10838.7, r: 3 }],
    floor: -160.14, storey: 2.65, base: -161.19, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -154.84, colour: C.larch },
    parts: [
      { ring: [[-8802.71, 10838.38], [-8806.09, 10834.58], [-8811.63, 10839.44], [-8808.49, 10842.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8801.63, -152.45, 10838.47, -8805.33, -150.89, 10840.45, -8804.83, -150.89, 10841.01],
        [-8804.83, -150.89, 10841.01, -8805.33, -150.89, 10840.45, -8808.58, -152.52, 10843.99],
        [-8805.33, -150.89, 10840.45, -8808.6, -150.89, 10836.78, -8808.58, -152.52, 10843.99],
        [-8808.58, -152.52, 10843.99, -8808.6, -150.89, 10836.78, -8812.69, -152.52, 10839.37],
        [-8812.69, -152.52, 10839.37, -8808.6, -150.89, 10836.78, -8809.1, -150.89, 10836.22],
        [-8809.1, -150.89, 10836.22, -8808.6, -150.89, 10836.78, -8806.02, -152.46, 10833.52],
        [-8808.6, -150.89, 10836.78, -8805.33, -150.89, 10840.45, -8806.02, -152.46, 10833.52],
        [-8805.33, -150.89, 10840.45, -8801.63, -152.45, 10838.47, -8806.02, -152.46, 10833.52]
      ]
    }],
    outline: [[-8802.71, 10838.38], [-8806.09, 10834.58], [-8811.63, 10839.44], [-8808.49, 10842.96]],
    balconies: [
      { on: [[-8808.49, 10842.96], [-8802.71, 10838.38]], s0: 0.5, s1: 6.75, floors: [-157.49, -154.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8806.09, 10834.58], [-8811.63, 10839.44]], s: 3.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8805.65, 10838.73, -149.99]]
  },
  {
    // A flat-roofed block of garages dug into the slope below the Hauptstrasse west of no. 26 (no address in the register;
    // OpenStreetMap's w1333456580) (batch 15 of 11/1694/912, 154 m², its roof at -125.4, about the road's height). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey render, a dark eaves
    // slab and a row of garage doors on the valley side are guessed.
    id: 'w1333456580', name: 'the garages west of Hauptstrasse 26',
    exclude: [{ x: -8803.3, z: 10723, r: 3 }],
    floor: -131.43, storey: 2.89, base: -132.48, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -128.54,
    parts: [
      { ring: [[-8804.57, 10721.26], [-8807.26, 10716.24], [-8801.88, 10713.36], [-8796.12, 10724.12], [-8795.78, 10723.94], [-8796.16, 10727.2], [-8806.46, 10732.71], [-8810.8, 10724.59]], top: -125.36 }
    ],
    roofs: [],
    outline: [[-8804.57, 10721.26], [-8807.26, 10716.24], [-8801.88, 10713.36], [-8796.12, 10724.12], [-8795.78, 10723.94], [-8796.16, 10727.2], [-8806.46, 10732.71], [-8810.8, 10724.59]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-8806.46, 10732.71], [-8796.16, 10727.2]], s: 1.95, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8806.46, 10732.71], [-8796.16, 10727.2]], s: 5.84, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8806.46, 10732.71], [-8796.16, 10727.2]], s: 9.73, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Hauptstrasse 26 (four storeys in the register) of two volumes under saddle roofs (ridges -115.3 and
    // -115.7; batches 12 and 14 of 11/1694/912, 191 m²), a village house of about 1900 by its size. No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): ochre render, green shutters and timber
    // balconies to the valley are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and
    // houses of flats of the 1960s–80s).
    id: 'w314334770', name: 'the house at Hauptstrasse 26',
    exclude: [{ x: -8789.7, z: 10714, r: 3 }, { x: -8794.3, z: 10716.4, r: 3 }],
    floor: -131.05, storey: 3.02, base: -132.1, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8787.06, 10719.47], [-8783.06, 10717.34], [-8788.73, 10706.63], [-8793.96, 10709.42]], roof: 0 },
      { ring: [[-8793.58, 10709.22], [-8793.96, 10709.42], [-8794.33, 10708.73], [-8802.13, 10712.9], [-8796.12, 10724.12], [-8790.79, 10721.27], [-8790.26, 10722.25], [-8786.52, 10720.25]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8790.79, -118.33, 10721.27, -8791.68, -118.33, 10721.74, -8790.71, -118.4, 10721.42],
        [-8791.68, -118.33, 10721.74, -8791.13, -118.83, 10722.77, -8790.71, -118.4, 10721.42],
        [-8790.71, -118.4, 10721.42, -8791.13, -118.83, 10722.77, -8790.26, -118.81, 10722.25],
        [-8790.26, -118.81, 10722.25, -8791.13, -118.83, 10722.77, -8786.52, -118.81, 10720.25],
        [-8791.13, -118.83, 10722.77, -8781.71, -118.83, 10717.75, -8786.52, -118.81, 10720.25],
        [-8786.52, -118.81, 10720.25, -8781.71, -118.83, 10717.75, -8786.91, -118.46, 10719.55],
        [-8786.91, -118.46, 10719.55, -8781.71, -118.83, 10717.75, -8787.06, -118.4, 10719.47],
        [-8787.06, -118.4, 10719.47, -8781.71, -118.83, 10717.75, -8787.62, -118.17, 10719.15],
        [-8781.71, -118.83, 10717.75, -8785.98, -115.73, 10711.83, -8787.62, -118.17, 10719.15],
        [-8787.62, -118.17, 10719.15, -8785.98, -115.73, 10711.83, -8793.58, -115.8, 10716.06],
        [-8785.98, -115.73, 10711.83, -8793.66, -115.73, 10715.92, -8793.58, -115.8, 10716.06],
        [-8793.76, -115.73, 10715.97, -8793.66, -115.73, 10715.92, -8793.75, -115.8, 10715.74],
        [-8793.66, -115.73, 10715.92, -8785.98, -115.73, 10711.83, -8793.75, -115.8, 10715.74],
        [-8793.75, -115.8, 10715.74, -8785.98, -115.73, 10711.83, -8793.58, -117.81, 10709.22],
        [-8793.96, -117.81, 10709.42, -8793.58, -117.81, 10709.22, -8794.33, -118.09, 10708.73],
        [-8797.68, -118.09, 10710.52, -8794.33, -118.09, 10708.73, -8797.79, -118.17, 10710.32],
        [-8797.79, -118.17, 10710.32, -8794.33, -118.09, 10708.73, -8788.31, -118.17, 10705.27],
        [-8794.33, -118.09, 10708.73, -8793.58, -117.81, 10709.22, -8788.31, -118.17, 10705.27],
        [-8793.58, -117.81, 10709.22, -8785.98, -115.73, 10711.83, -8788.31, -118.17, 10705.27],
        [-8788.31, -118.17, 10705.27, -8785.98, -115.73, 10711.83, -8785.09, -115.73, 10711.36],
        [-8785.98, -115.73, 10711.83, -8781.71, -118.83, 10717.75, -8785.09, -115.73, 10711.36]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8791.68, -115.31, 10721.74, -8791.66, -115.32, 10721.73, -8797.68, -115.31, 10710.52],
        [-8793.58, -117.94, 10709.21, -8797.68, -115.31, 10710.52, -8793.58, -117.94, 10709.22],
        [-8793.58, -117.94, 10709.22, -8797.68, -115.31, 10710.52, -8793.75, -115.93, 10715.74],
        [-8797.68, -115.31, 10710.52, -8791.66, -115.32, 10721.73, -8793.75, -115.93, 10715.74],
        [-8793.75, -115.93, 10715.74, -8791.66, -115.32, 10721.73, -8793.58, -115.93, 10716.06],
        [-8793.58, -115.93, 10716.06, -8791.66, -115.32, 10721.73, -8787.62, -118.3, 10719.15],
        [-8791.66, -115.32, 10721.73, -8786.92, -118.3, 10720.46, -8787.62, -118.3, 10719.15],
        [-8787.62, -118.3, 10719.15, -8786.92, -118.3, 10720.46, -8787.06, -118.53, 10719.47],
        [-8787.06, -118.53, 10719.47, -8786.92, -118.3, 10720.46, -8786.98, -118.59, 10719.43],
        [-8786.98, -118.59, 10719.43, -8786.92, -118.3, 10720.46, -8786.1, -119.26, 10718.96],
        [-8786.1, -119.26, 10718.96, -8786.92, -118.3, 10720.46, -8785.15, -119.29, 10720.65],
        [-8785.15, -119.29, 10720.65, -8786.92, -118.3, 10720.46, -8786.45, -118.3, 10721.34],
        [-8786.45, -118.3, 10721.34, -8786.92, -118.3, 10720.46, -8790.67, -115.32, 10723.6],
        [-8790.67, -115.32, 10723.6, -8786.92, -118.3, 10720.46, -8791.19, -115.32, 10722.61],
        [-8786.92, -118.3, 10720.46, -8791.66, -115.32, 10721.73, -8791.19, -115.32, 10722.61],
        [-8791.66, -115.32, 10721.73, -8791.68, -115.31, 10721.75, -8791.19, -115.32, 10722.61],
        [-8791.19, -115.32, 10722.61, -8791.68, -115.31, 10721.75, -8791.21, -115.31, 10722.63],
        [-8791.21, -115.31, 10722.63, -8791.68, -115.31, 10721.75, -8796.53, -118.74, 10725.47],
        [-8791.68, -115.31, 10721.75, -8791.68, -115.31, 10721.74, -8796.53, -118.74, 10725.47],
        [-8791.68, -115.31, 10721.74, -8797.68, -115.31, 10710.52, -8796.53, -118.74, 10725.47],
        [-8796.53, -118.74, 10725.47, -8797.68, -115.31, 10710.52, -8803.48, -118.74, 10712.49],
        [-8803.48, -118.74, 10712.49, -8797.68, -115.31, 10710.52, -8798.15, -115.31, 10709.64],
        [-8797.68, -115.31, 10710.52, -8793.58, -117.94, 10709.21, -8798.15, -115.31, 10709.64],
        [-8798.15, -115.31, 10709.64, -8793.58, -117.94, 10709.21, -8793.92, -118.3, 10707.37],
        [-8793.92, -118.3, 10707.37, -8793.58, -117.94, 10709.21, -8793.55, -118.3, 10708.07],
        [-8792.04, -119.09, 10708.39, -8792.53, -119.08, 10707.52, -8793.08, -118.3, 10708.95],
        [-8792.53, -119.08, 10707.52, -8793.55, -118.3, 10708.07, -8793.08, -118.3, 10708.95],
        [-8793.55, -118.3, 10708.07, -8793.58, -117.94, 10709.21, -8793.08, -118.3, 10708.95]
      ]
    }],
    steps: [
      [-8793.66, -115.73, 10715.92, -8793.75, -115.8, 10715.74, -8793.58, -115.8, 10716.06]
    ],
    outline: [[-8793.96, 10709.42], [-8794.33, 10708.73], [-8802.13, 10712.9], [-8796.12, 10724.12], [-8790.79, 10721.27], [-8790.26, 10722.25], [-8786.52, 10720.25], [-8787.03, 10719.45], [-8783.06, 10717.34], [-8788.73, 10706.63]],
    balconies: [
      { on: [[-8787.06, 10719.47], [-8783.06, 10717.34]], s0: 0.5, s1: 4, floors: [-128.03, -125.01, -121.99], depth: 1.3, rail: 'timber' },
      { on: [[-8796.12, 10724.12], [-8790.79, 10721.27]], s0: 0.5, s1: 5.5, floors: [-128.03, -125.01, -121.99], depth: 1.3, rail: 'timber' },
      { on: [[-8796.12, 10724.12], [-8790.79, 10721.27]], s0: 3, s1: 5.5, floors: [-118.97], depth: 1.3, rail: 'timber' },
      { on: [[-8790.26, 10722.25], [-8786.52, 10720.25]], s0: 0.5, s1: 3.5, floors: [-128.03, -125.01, -121.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8790.26, 10722.25], [-8786.52, 10720.25]], s: 2.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8792.49, 10718.29, -114.41]]
  },
  {
    // An old barn of 1800 at Rütiweg 12.1 under a saddle roof (ridge -247.5; batch 3 of 11/1694/909, 49 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a hay door are guessed after the barns and stables in the meadows below the village along the Rütiweg and
    // the Büdemjiweg (about 1230–1330 m).
    id: 'w314277425', name: 'the barn at Rütiweg 12.1',
    exclude: [{ x: -8792, z: 11052.8, r: 3 }],
    floor: -258.72, storey: 3.19, base: -259.77, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -255.53, colour: C.greyLogs },
    winUpTo: -255.53,
    parts: [
      { ring: [[-8787.03, 11052.72], [-8792.99, 11047.97], [-8796.92, 11052.97], [-8790.98, 11057.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8793.11, -249.09, 11046.92, -8794.91, -247.53, 11050.41, -8785.98, -249.06, 11052.6],
        [-8794.91, -247.53, 11050.41, -8788.91, -247.53, 11055.11, -8785.98, -249.06, 11052.6],
        [-8785.98, -249.06, 11052.6, -8788.91, -247.53, 11055.11, -8788.32, -247.53, 11055.58],
        [-8788.32, -247.53, 11055.58, -8788.91, -247.53, 11055.11, -8790.86, -249, 11058.81],
        [-8790.86, -249, 11058.81, -8788.91, -247.53, 11055.11, -8797.96, -248.96, 11053.09],
        [-8788.91, -247.53, 11055.11, -8794.91, -247.53, 11050.41, -8797.96, -248.96, 11053.09],
        [-8797.96, -248.96, 11053.09, -8794.91, -247.53, 11050.41, -8795.5, -247.53, 11049.94],
        [-8794.91, -247.53, 11050.41, -8793.11, -249.09, 11046.92, -8795.5, -247.53, 11049.94],
        [-8793.11, -249.09, 11046.92, -8793.12, -249.09, 11046.91, -8795.5, -247.53, 11049.94]
      ]
    }],
    outline: [[-8787.03, 11052.72], [-8792.99, 11047.97], [-8796.92, 11052.97], [-8790.98, 11057.75]],
    doors: [
      { on: [[-8792.99, 11047.97], [-8796.92, 11052.97]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8796.92, 11052.97], [-8790.98, 11057.75]], s: 3.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Aussergasse 16 (two storeys in the register) under a saddle roof (ridge -98.2; batch 12 of 11/1694/913,
    // 72 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, green shutters and a carved balcony are guessed after the old houses of the
    // Aussergasse, the village lane above the Hauptstrasse (Walser houses of whitewashed stone and dark logs, about 1450
    // m).
    id: 'w314824314', name: 'the house at Aussergasse 16',
    exclude: [{ x: -8786.7, z: 10648.1, r: 3 }],
    floor: -109.69, storey: 3.01, base: -110.74, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -103.67, colour: C.logs },
    parts: [
      { ring: [[-8788.45, 10653.89], [-8780.74, 10649.09], [-8784.91, 10642.39], [-8792.7, 10647.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8782.55, -98.15, 10644.76, -8783.19, -98.15, 10645.15, -8779.71, -100.66, 10649.33],
        [-8779.71, -100.66, 10649.33, -8783.19, -98.15, 10645.15, -8788.68, -100.66, 10654.92],
        [-8783.19, -98.15, 10645.15, -8790.95, -98.15, 10649.98, -8788.68, -100.66, 10654.92],
        [-8788.68, -100.66, 10654.92, -8790.95, -98.15, 10649.98, -8791.58, -98.15, 10650.38],
        [-8791.58, -98.15, 10650.38, -8790.95, -98.15, 10649.98, -8793.74, -100.04, 10647],
        [-8793.74, -100.04, 10647, -8790.95, -98.15, 10649.98, -8784.67, -100.04, 10641.36],
        [-8790.95, -98.15, 10649.98, -8783.19, -98.15, 10645.15, -8784.67, -100.04, 10641.36],
        [-8783.19, -98.15, 10645.15, -8782.55, -98.15, 10644.76, -8784.67, -100.04, 10641.36]
      ]
    }],
    outline: [[-8788.45, 10653.89], [-8780.74, 10649.09], [-8784.91, 10642.39], [-8792.7, 10647.24]],
    balconies: [
      { on: [[-8788.45, 10653.89], [-8780.74, 10649.09]], s0: 0.5, s1: 8.5, floors: [-106.68, -103.67], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8788.45, 10653.89], [-8780.74, 10649.09]], s: 4.54, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8786.19, 10645.96, -97.25]]
  },
  {
    // A house at Aussergasse 9 (two storeys in the register) under a saddle roof (ridge -101.2; batch 19 of 11/1694/912,
    // 71 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a whitewashed
    // ground floor under dark logs, brown shutters and a carved balcony are guessed after the old houses of the
    // Aussergasse, the village lane above the Hauptstrasse (Walser houses of whitewashed stone and dark logs, about 1450
    // m).
    id: 'w314334773', name: 'the house at Aussergasse 9',
    exclude: [{ x: -8784.1, z: 10667.1, r: 3 }],
    floor: -113.48, storey: 2.65, base: -114.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -105.53, colour: C.logs },
    parts: [
      { ring: [[-8778.25, 10668.84], [-8783.26, 10661.4], [-8790.04, 10665.22], [-8785.17, 10672.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8785.69, -102.94, 10672.02, -8781.61, -101.21, 10670.8, -8786.97, -101.36, 10663.49],
        [-8781.61, -101.21, 10670.8, -8786.66, -101.21, 10663.32, -8786.97, -101.36, 10663.49],
        [-8786.97, -101.36, 10663.49, -8786.66, -101.21, 10663.32, -8787.09, -101.21, 10662.69],
        [-8787.09, -101.21, 10662.69, -8786.66, -101.21, 10663.32, -8783.03, -103.23, 10660.41],
        [-8786.66, -101.21, 10663.32, -8781.61, -101.21, 10670.8, -8783.03, -103.23, 10660.41],
        [-8783.03, -103.23, 10660.41, -8781.61, -101.21, 10670.8, -8777.18, -103.23, 10669.08],
        [-8777.18, -103.23, 10669.08, -8781.61, -101.21, 10670.8, -8781.19, -101.21, 10671.42],
        [-8781.61, -101.21, 10670.8, -8785.69, -102.94, 10672.02, -8781.19, -101.21, 10671.42],
        [-8781.19, -101.21, 10671.42, -8785.69, -102.94, 10672.02, -8785.42, -103.28, 10673.83],
        [-8785.42, -103.28, 10673.83, -8785.69, -102.94, 10672.02, -8791.1, -103.28, 10664.95],
        [-8785.69, -102.94, 10672.02, -8786.97, -101.36, 10663.49, -8791.1, -103.28, 10664.95],
        [-8786.97, -101.36, 10663.49, -8787.09, -101.21, 10662.69, -8791.1, -103.28, 10664.95]
      ]
    }],
    outline: [[-8778.25, 10668.84], [-8783.26, 10661.4], [-8790.04, 10665.22], [-8785.17, 10672.83]],
    balconies: [
      { on: [[-8785.17, 10672.83], [-8778.25, 10668.84]], s0: 0.5, s1: 4.25, floors: [-110.83], depth: 1.1, rail: 'carved' },
      { on: [[-8785.17, 10672.83], [-8778.25, 10668.84]], s0: 0.5, s1: 7.25, floors: [-108.18, -105.53], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8783.26, 10661.4], [-8790.04, 10665.22]], s: 3.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8785.77, 10666.25, -100.31]]
  },
  {
    // A flat-roofed block of garages dug into the slope below the Hauptstrasse east of no. 26 (no address in the register;
    // OpenStreetMap's w1333456581) (batch 2 of 11/1694/912, 153 m², its roof at -123.1). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): grey render, a dark eaves slab and a row of garage doors
    // on the valley side are guessed.
    id: 'w1333456581', name: 'the garages east of Hauptstrasse 26',
    exclude: [{ x: -8780.6, z: 10705.1, r: 3 }],
    floor: -130.39, storey: 3.3, base: -131.44, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -127.09,
    parts: [
      { ring: [[-8773.14, 10704.32], [-8774.15, 10705.01], [-8780.65, 10695.42], [-8785.62, 10698.93], [-8782.65, 10703.15], [-8788.1, 10706.98], [-8782.51, 10714.92], [-8773.36, 10708.48]], top: -123.14 }
    ],
    roofs: [],
    outline: [[-8773.14, 10704.32], [-8774.15, 10705.01], [-8780.65, 10695.42], [-8785.62, 10698.93], [-8782.65, 10703.15], [-8788.1, 10706.98], [-8782.51, 10714.92], [-8773.36, 10708.48]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-8788.1, 10706.98], [-8782.51, 10714.92]], s: 1.62, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8788.1, 10706.98], [-8782.51, 10714.92]], s: 4.86, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8788.1, 10706.98], [-8782.51, 10714.92]], s: 8.09, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Hauptstrasse 24 (four storeys in the register; five over the ground on the valley side) under a saddle
    // roof (ridge -112.7; batch 20 of 11/1694/912, 187 m²), a village house of about 1900 by its size. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): pale pink render, green shutters and timber
    // balconies to the valley are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and
    // houses of flats of the 1960s–80s).
    id: 'w314334771', name: 'the house at Hauptstrasse 24',
    exclude: [{ x: -8771.2, z: 10695.9, r: 3 }],
    floor: -129.99, storey: 2.75, base: -131.04, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8777.84, 10692.27], [-8773.95, 10689.5], [-8773.5, 10690.14], [-8768.91, 10686.8], [-8761.74, 10696.8], [-8766.23, 10700.28], [-8765.86, 10700.8], [-8769.73, 10703.58], [-8770.49, 10702.52], [-8774.15, 10705.01], [-8780.72, 10695.32], [-8777.31, 10693.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8772.69, -115.95, 10689.55, -8773.11, -116.33, 10688.96, -8773.5, -115.94, 10690.14],
        [-8773.5, -115.94, 10690.14, -8773.11, -116.33, 10688.96, -8773.94, -116.33, 10689.52],
        [-8765.96, -116.33, 10700.66, -8765.13, -116.33, 10700.1, -8766.23, -116.12, 10700.28],
        [-8766.23, -116.12, 10700.28, -8765.13, -116.33, 10700.1, -8765.44, -116.09, 10699.67],
        [-8765.44, -112.68, 10699.67, -8772.69, -112.68, 10689.55, -8769.95, -113.02, 10694.46],
        [-8778.56, -113.02, 10700.29, -8777.73, -113.02, 10699.73, -8782.1, -116.33, 10695.05],
        [-8774.7, -116.33, 10690.04, -8782.1, -116.33, 10695.05, -8777.84, -116.29, 10692.27],
        [-8777.31, -115.81, 10693.01, -8777.84, -116.29, 10692.27, -8777.33, -115.81, 10693.02],
        [-8777.84, -116.29, 10692.27, -8782.1, -116.33, 10695.05, -8777.33, -115.81, 10693.02],
        [-8782.1, -116.33, 10695.05, -8777.73, -113.02, 10699.73, -8777.33, -115.81, 10693.02],
        [-8777.73, -113.02, 10699.73, -8769.95, -113.02, 10694.46, -8777.33, -115.81, 10693.02],
        [-8769.95, -113.02, 10694.46, -8772.69, -112.68, 10689.55, -8777.33, -115.81, 10693.02],
        [-8779.23, -116.33, 10692.03, -8778.13, -116.33, 10693.57, -8779.22, -116.32, 10692.02],
        [-8778.13, -116.33, 10693.57, -8777.33, -115.81, 10693.02, -8779.22, -116.32, 10692.02],
        [-8779.22, -116.32, 10692.02, -8777.33, -115.81, 10693.02, -8773.72, -112.68, 10688.11],
        [-8773.72, -112.68, 10688.11, -8777.33, -115.81, 10693.02, -8773.27, -112.68, 10688.74],
        [-8777.33, -115.81, 10693.02, -8772.69, -112.68, 10689.55, -8773.27, -112.68, 10688.74],
        [-8773.27, -112.68, 10688.74, -8772.69, -112.68, 10689.55, -8768.68, -116.44, 10685.4],
        [-8768.68, -116.44, 10685.4, -8772.69, -112.68, 10689.55, -8760.37, -116.44, 10696.99],
        [-8772.69, -112.68, 10689.55, -8765.44, -112.68, 10699.67, -8760.37, -116.44, 10696.99],
        [-8760.37, -116.44, 10696.99, -8765.44, -112.68, 10699.67, -8764.86, -112.68, 10700.48],
        [-8771.31, -116.33, 10703.08, -8769.96, -116.33, 10704.97, -8770.62, -115.88, 10702.62],
        [-8769.96, -116.33, 10704.97, -8764.46, -112.68, 10701.03, -8770.62, -115.88, 10702.62],
        [-8764.46, -112.68, 10701.03, -8764.86, -112.68, 10700.48, -8770.62, -115.88, 10702.62],
        [-8764.86, -112.68, 10700.48, -8765.44, -112.68, 10699.67, -8770.62, -115.88, 10702.62],
        [-8765.44, -112.68, 10699.67, -8769.95, -113.02, 10694.46, -8770.62, -115.88, 10702.62],
        [-8769.95, -113.02, 10694.46, -8777.73, -113.02, 10699.73, -8770.62, -115.88, 10702.62],
        [-8770.49, -115.88, 10702.52, -8770.62, -115.88, 10702.62, -8769.9, -116.33, 10703.34],
        [-8769.9, -116.33, 10703.34, -8770.62, -115.88, 10702.62, -8774.42, -116.33, 10706.4],
        [-8770.62, -115.88, 10702.62, -8777.73, -113.02, 10699.73, -8774.42, -116.33, 10706.4],
        [-8777.73, -113.02, 10699.73, -8778.56, -113.02, 10700.29, -8774.42, -116.33, 10706.4]
      ]
    }],
    outline: [[-8777.84, 10692.27], [-8773.95, 10689.5], [-8773.5, 10690.14], [-8768.91, 10686.8], [-8761.74, 10696.8], [-8766.23, 10700.28], [-8765.86, 10700.8], [-8769.73, 10703.58], [-8770.49, 10702.52], [-8774.15, 10705.01], [-8780.72, 10695.32], [-8777.31, 10693.01]],
    balconies: [
      { on: [[-8774.15, 10705.01], [-8770.49, 10702.52]], s0: 0.5, s1: 3.75, floors: [-127.24, -124.49, -121.74, -118.99], depth: 1.3, rail: 'timber' },
      { on: [[-8769.73, 10703.58], [-8765.86, 10700.8]], s0: 0.5, s1: 4.25, floors: [-127.24, -124.49, -121.74, -118.99], depth: 1.3, rail: 'timber' },
      { on: [[-8766.23, 10700.28], [-8761.74, 10696.8]], s0: 0.5, s1: 5, floors: [-127.24, -124.49, -121.74, -118.99], depth: 1.3, rail: 'timber' },
      { on: [[-8766.23, 10700.28], [-8761.74, 10696.8]], s0: 0.5, s1: 2.5, floors: [-116.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8766.23, 10700.28], [-8761.74, 10696.8]], s: 2.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8771.21, 10693.16, -111.78]]
  },
  {
    // A barn of 1900 at Rütiweg 8.1 under a saddle roof (ridge -194.8; batch 0 of 11/1694/910, 39 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a hay
    // door are guessed after the barns and stables in the meadows below the village along the Rütiweg and the Büdemjiweg
    // (about 1230–1330 m).
    id: 'w314275516', name: 'the barn at Rütiweg 8.1',
    exclude: [{ x: -8771.2, z: 10933.5, r: 3 }],
    floor: -206.04, storey: 3.01, base: -207.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -203.03, colour: C.barn },
    winUpTo: -203.03,
    parts: [
      { ring: [[-8774.51, 10936.55], [-8767.57, 10936.05], [-8767.97, 10930.42], [-8774.91, 10930.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8771.08, -194.82, 10937.05, -8771.13, -194.82, 10936.31, -8775.2, -197.03, 10937.35],
        [-8771.13, -194.82, 10936.31, -8771.53, -194.82, 10930.67, -8775.2, -197.03, 10937.35],
        [-8775.2, -197.03, 10937.35, -8771.53, -194.82, 10930.67, -8775.71, -197.03, 10930.22],
        [-8775.71, -197.03, 10930.22, -8771.53, -194.82, 10930.67, -8771.59, -194.82, 10929.92],
        [-8771.59, -194.82, 10929.92, -8771.53, -194.82, 10930.67, -8767.28, -197.03, 10929.61],
        [-8767.28, -197.03, 10929.61, -8771.53, -194.82, 10930.67, -8766.77, -197.03, 10936.75],
        [-8771.53, -194.82, 10930.67, -8771.13, -194.82, 10936.31, -8766.77, -197.03, 10936.75],
        [-8771.13, -194.82, 10936.31, -8771.08, -194.82, 10937.05, -8766.77, -197.03, 10936.75]
      ]
    }],
    outline: [[-8774.51, 10936.55], [-8767.57, 10936.05], [-8767.97, 10930.42], [-8774.91, 10930.91]],
    doors: [
      { on: [[-8774.51, 10936.55], [-8767.57, 10936.05]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Aussergasse 14 (four storeys in the register) under a saddle roof (ridge -98.7; batch 14 of 11/1694/913,
    // 143 m²), a farmhouse of the lane by its size. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): a whitewashed ground floor under dark logs, red shutters and a carved balcony are guessed
    // after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of whitewashed stone
    // and dark logs, about 1450 m).
    id: 'w314334775', name: 'the house at Aussergasse 14',
    exclude: [{ x: -8767.2, z: 10631, r: 3 }],
    floor: -110.64, storey: 2.78, base: -111.69, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -107.86, colour: C.logs },
    parts: [
      { ring: [[-8759.13, 10632.53], [-8762.11, 10628.42], [-8760.01, 10626.98], [-8763.08, 10622.52], [-8775.3, 10630.91], [-8769.36, 10639.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8770.32, -98.68, 10626.28, -8769.75, -98.68, 10627.1, -8762.82, -102.33, 10621.13],
        [-8758.62, -102.33, 10627.24, -8762.82, -102.33, 10621.13, -8760.7, -101.32, 10628.66],
        [-8762.82, -102.33, 10621.13, -8769.75, -98.68, 10627.1, -8760.7, -101.32, 10628.66],
        [-8769.75, -98.68, 10627.1, -8763.81, -98.68, 10635.75, -8760.7, -101.32, 10628.66],
        [-8760.7, -101.32, 10628.66, -8763.81, -98.68, 10635.75, -8757.71, -101.38, 10632.77],
        [-8757.71, -101.38, 10632.77, -8763.81, -98.68, 10635.75, -8763.25, -98.68, 10636.57],
        [-8763.25, -98.68, 10636.57, -8763.81, -98.68, 10635.75, -8769.62, -101.67, 10640.95],
        [-8763.81, -98.68, 10635.75, -8769.75, -98.68, 10627.1, -8769.62, -101.67, 10640.95],
        [-8769.62, -101.67, 10640.95, -8769.75, -98.68, 10627.1, -8776.69, -101.67, 10630.65],
        [-8769.75, -98.68, 10627.1, -8770.32, -98.68, 10626.28, -8776.69, -101.67, 10630.65]
      ]
    }],
    outline: [[-8759.13, 10632.53], [-8762.11, 10628.42], [-8760.01, 10626.98], [-8763.08, 10622.52], [-8775.3, 10630.91], [-8769.36, 10639.56]],
    balconies: [
      { on: [[-8769.36, 10639.56], [-8759.13, 10632.53]], s0: 0.5, s1: 11.75, floors: [-107.86, -105.08], depth: 1.1, rail: 'carved' },
      { on: [[-8769.36, 10639.56], [-8759.13, 10632.53]], s0: 3.75, s1: 9.5, floors: [-102.3], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8769.36, 10639.56], [-8759.13, 10632.53]], s: 6.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8768.59, 10630.39, -97.78]]
  },
  {
    // The main building at Hauptstrasse 22 (Hauptgebäude in the register, four storeys) under a saddle roof (ridge -112.7;
    // batch 18 of 11/1694/912, 257 m²), the biggest house of the row. No photograph shows it for sure (Mapillary has no
    // views here; the web search for its address found other houses): cream render, green shutters and timber balconies to
    // the valley are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and houses of flats
    // of the 1960s–80s).
    id: 'w314334774', name: 'the house at Hauptstrasse 22',
    exclude: [{ x: -8755.7, z: 10671.1, r: 3 }],
    floor: -128.32, storey: 3.08, base: -129.37, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-8751.54, 10677.81], [-8747.1, 10674.7], [-8747.77, 10673.84], [-8744.43, 10671.22], [-8751.9, 10660.43], [-8756.45, 10663.97], [-8757.62, 10662.31], [-8760.84, 10664.57], [-8759.94, 10665.85], [-8767.06, 10670.73], [-8759.48, 10681.8], [-8752.23, 10676.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8756.44, -116.05, 10662.24, -8757.27, -116.05, 10662.81, -8755.66, -115.45, 10663.35],
        [-8757.27, -116.05, 10662.81, -8756.45, -115.43, 10663.97, -8755.66, -115.45, 10663.35],
        [-8755.66, -112.73, 10663.35, -8752.41, -112.84, 10668.32, -8747.5, -112.73, 10674.97],
        [-8753.05, -116.05, 10677.39, -8751.78, -116.05, 10679.21, -8752.47, -115.66, 10676.99],
        [-8751.78, -116.05, 10679.21, -8746.92, -112.73, 10675.79, -8752.47, -115.66, 10676.99],
        [-8746.92, -112.73, 10675.79, -8747.5, -112.73, 10674.97, -8752.47, -115.66, 10676.99],
        [-8747.5, -112.73, 10674.97, -8752.41, -112.84, 10668.32, -8752.47, -115.66, 10676.99],
        [-8752.41, -112.84, 10668.32, -8763.51, -112.84, 10675.92, -8752.47, -115.66, 10676.99],
        [-8752.23, -115.66, 10676.83, -8752.47, -115.66, 10676.99, -8751.65, -116.05, 10677.64],
        [-8751.65, -116.05, 10677.64, -8752.47, -115.66, 10676.99, -8759.74, -116.05, 10683.19],
        [-8752.47, -115.66, 10676.99, -8763.51, -112.84, 10675.92, -8759.74, -116.05, 10683.19],
        [-8759.74, -116.05, 10683.19, -8763.51, -112.84, 10675.92, -8764.33, -112.84, 10676.49],
        [-8764.33, -112.84, 10676.49, -8763.51, -112.84, 10675.92, -8768.45, -116.05, 10670.47],
        [-8759.94, -115.61, 10665.85, -8760.52, -116.05, 10665.03, -8760.12, -115.61, 10665.97],
        [-8760.52, -116.05, 10665.03, -8768.45, -116.05, 10670.47, -8760.12, -115.61, 10665.97],
        [-8768.45, -116.05, 10670.47, -8763.51, -112.84, 10675.92, -8760.12, -115.61, 10665.97],
        [-8763.51, -112.84, 10675.92, -8752.41, -112.84, 10668.32, -8760.12, -115.61, 10665.97],
        [-8752.41, -112.84, 10668.32, -8755.66, -112.73, 10663.35, -8760.12, -115.61, 10665.97],
        [-8760.77, -116.05, 10666.42, -8760.12, -115.61, 10665.97, -8762.23, -116.05, 10664.33],
        [-8762.23, -116.05, 10664.33, -8760.12, -115.61, 10665.97, -8757.38, -112.73, 10660.91],
        [-8757.38, -112.73, 10660.91, -8760.12, -115.61, 10665.97, -8756.24, -112.73, 10662.53],
        [-8760.12, -115.61, 10665.97, -8755.66, -112.73, 10663.35, -8756.24, -112.73, 10662.53],
        [-8756.24, -112.73, 10662.53, -8755.66, -112.73, 10663.35, -8751.68, -115.97, 10658.99],
        [-8751.68, -115.97, 10658.99, -8755.66, -112.73, 10663.35, -8743.07, -115.91, 10671.43],
        [-8743.07, -115.91, 10671.43, -8755.66, -112.73, 10663.35, -8746.37, -113.56, 10674.02],
        [-8755.66, -112.73, 10663.35, -8747.5, -112.73, 10674.97, -8746.37, -113.56, 10674.02],
        [-8746.37, -113.56, 10674.02, -8747.5, -112.73, 10674.97, -8745.67, -113.59, 10674.91],
        [-8747.5, -112.73, 10674.97, -8746.92, -112.73, 10675.79, -8745.67, -113.59, 10674.91]
      ]
    }],
    outline: [[-8751.54, 10677.81], [-8747.1, 10674.7], [-8747.77, 10673.84], [-8744.43, 10671.22], [-8751.9, 10660.43], [-8756.45, 10663.97], [-8757.62, 10662.31], [-8760.84, 10664.57], [-8759.94, 10665.85], [-8767.06, 10670.73], [-8759.48, 10681.8], [-8752.23, 10676.83]],
    balconies: [
      { on: [[-8751.54, 10677.81], [-8747.1, 10674.7]], s0: 0.5, s1: 4.75, floors: [-125.24, -122.16, -119.08], depth: 1.3, rail: 'timber' },
      { on: [[-8747.77, 10673.84], [-8744.43, 10671.22]], s0: 0.5, s1: 3.5, floors: [-125.24, -122.16, -119.08], depth: 1.3, rail: 'timber' },
      { on: [[-8759.48, 10681.8], [-8752.23, 10676.83]], s0: 0.5, s1: 5.25, floors: [-125.24], depth: 1.3, rail: 'timber' },
      { on: [[-8759.48, 10681.8], [-8752.23, 10676.83]], s0: 0.5, s1: 8.25, floors: [-122.16, -119.08], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8744.43, 10671.22], [-8751.9, 10660.43]], s: 6.56, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8749.84, 10670.06, -111.83]]
  },
  {
    // A house of 1900 at Aussergasse 7 (Einfamilienhaus in the register, three storeys; also Aussergasse 7a) under a
    // saddle roof (ridge -101.0; batch 10 of 11/1694/913, 85 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony
    // are guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of
    // whitewashed stone and dark logs, about 1450 m).
    id: 'w314824312', name: 'the house at Aussergasse 7',
    exclude: [{ x: -8743, z: 10644.2, r: 3 }],
    floor: -115.38, storey: 2.97, base: -116.43, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -106.47, colour: C.logs },
    parts: [
      { ring: [[-8736.57, 10645.57], [-8741.76, 10637.85], [-8749.44, 10642.42], [-8743.71, 10650.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8743, -102.99, 10650.12, -8738.89, -101.19, 10641.91, -8746.78, -100.97, 10646.23],
        [-8738.89, -101.19, 10641.91, -8739.21, -100.97, 10641.4, -8746.78, -100.97, 10646.23],
        [-8746.78, -100.97, 10646.23, -8739.21, -100.97, 10641.4, -8747.06, -101.17, 10645.83],
        [-8747.06, -101.17, 10645.83, -8739.21, -100.97, 10641.4, -8742.57, -102.79, 10638.33],
        [-8741.48, -103.18, 10636.52, -8742.57, -102.79, 10638.33, -8738.37, -100.97, 10640.86],
        [-8742.57, -102.79, 10638.33, -8739.21, -100.97, 10641.4, -8738.37, -100.97, 10640.86],
        [-8739.21, -100.97, 10641.4, -8738.89, -101.19, 10641.91, -8738.37, -100.97, 10640.86],
        [-8738.37, -100.97, 10640.86, -8738.89, -101.19, 10641.91, -8735.22, -103.62, 10645.83],
        [-8738.89, -101.19, 10641.91, -8743, -102.99, 10650.12, -8735.22, -103.62, 10645.83],
        [-8735.22, -103.62, 10645.83, -8743, -102.99, 10650.12, -8743.95, -103.4, 10652.02],
        [-8743.95, -103.4, 10652.02, -8743, -102.99, 10650.12, -8747.62, -100.97, 10646.77],
        [-8743, -102.99, 10650.12, -8746.78, -100.97, 10646.23, -8747.62, -100.97, 10646.77],
        [-8746.78, -100.97, 10646.23, -8747.06, -101.17, 10645.83, -8747.62, -100.97, 10646.77],
        [-8747.62, -100.97, 10646.77, -8747.06, -101.17, 10645.83, -8750.88, -103.07, 10642.11],
        [-8747.06, -101.17, 10645.83, -8742.57, -102.79, 10638.33, -8750.88, -103.07, 10642.11],
        [-8742.57, -102.79, 10638.33, -8741.48, -103.18, 10636.52, -8750.88, -103.07, 10642.11]
      ]
    }],
    steps: [
      [-8736.57, -113.96, 10645.57, -8739.2, -113.96, 10641.42, -8736.57, -103.15, 10645.57],
      [-8736.57, -103.15, 10645.57, -8739.2, -113.96, 10641.42, -8738.89, -101.19, 10641.91],
      [-8738.89, -101.19, 10641.91, -8739.2, -113.96, 10641.42, -8739.2, -100.97, 10641.42],
      [-8739.2, -100.97, 10641.42, -8739.2, -113.96, 10641.42, -8739.21, -100.97, 10641.4],
      [-8739.21, -100.97, 10641.4, -8739.2, -113.96, 10641.42, -8741.76, -102.78, 10637.85],
      [-8739.2, -113.96, 10641.42, -8741.76, -113.96, 10637.85, -8741.76, -102.78, 10637.85]
    ],
    outline: [[-8736.57, 10645.57], [-8741.76, 10637.85], [-8749.44, 10642.42], [-8743.71, 10650.62]],
    balconies: [
      { on: [[-8743.71, 10650.62], [-8736.57, 10645.57]], s0: 0.5, s1: 7.25, floors: [-112.41], depth: 1.1, rail: 'carved' },
      { on: [[-8743.71, 10650.62], [-8736.57, 10645.57]], s0: 0.5, s1: 8, floors: [-109.44, -106.47], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8741.76, 10637.85], [-8749.44, 10642.42]], s: 4.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8742.09, 10642.17, -100.07]]
  },
  {
    // A barn of 1900 at Rütiweg 13.1 under a saddle roof (ridge -233.7; batch 1 of 11/1694/909, 20 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables in the meadows below the village along the Rütiweg and the
    // Büdemjiweg (about 1230–1330 m).
    id: 'w314277426', name: 'the barn at Rütiweg 13.1',
    exclude: [{ x: -8736.9, z: 11028.8, r: 3 }],
    floor: -244.08, storey: 3.03, base: -245.13, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -241.05, colour: C.barn },
    winUpTo: -241.05,
    parts: [
      { ring: [[-8735.9, 11031.75], [-8734.26, 11027.08], [-8737.99, 11025.83], [-8739.67, 11030.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8738.9, -235.18, 11023.94, -8736.36, -233.73, 11026.38, -8735.88, -233.73, 11024.95],
        [-8735.88, -233.73, 11024.95, -8736.36, -233.73, 11026.38, -8732.34, -235.26, 11026.14],
        [-8736.36, -233.73, 11026.38, -8737.92, -233.73, 11031.04, -8732.34, -235.26, 11026.14],
        [-8732.34, -235.26, 11026.14, -8737.92, -233.73, 11031.04, -8734.98, -235.22, 11033.66],
        [-8734.98, -235.22, 11033.66, -8737.92, -233.73, 11031.04, -8738.4, -233.73, 11032.46],
        [-8738.4, -233.73, 11032.46, -8737.92, -233.73, 11031.04, -8741.59, -235.27, 11031.34],
        [-8737.92, -233.73, 11031.04, -8736.36, -233.73, 11026.38, -8741.59, -235.27, 11031.34],
        [-8736.36, -233.73, 11026.38, -8738.9, -235.18, 11023.94, -8741.59, -235.27, 11031.34]
      ]
    }],
    outline: [[-8735.9, 11031.75], [-8734.26, 11027.08], [-8737.99, 11025.83], [-8739.67, 11030.43]],
    doors: [
      { on: [[-8739.67, 11030.43], [-8735.9, 11031.75]], s: 2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Remise und Garage of 1949 at Aussergasse 7a (two storeys in the register; also Aussergasse 7a.1 and 12) under a
    // saddle roof (ridge -102.4; batch 5 of 11/1695/913, 54 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a concrete foot under dark boards, a garage door and a hay door are guessed
    // after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of whitewashed stone
    // and dark logs, about 1450 m).
    id: 'w314824313', name: 'the Remise at Aussergasse 7a',
    exclude: [{ x: -8729.7, z: 10638.6, r: 3 }],
    floor: -113.74, storey: 2.86, base: -114.79, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -110.88, colour: C.barn },
    winUpTo: -110.88,
    parts: [
      { ring: [[-8724.39, 10637.91], [-8727.09, 10633.87], [-8728.87, 10635.2], [-8729.46, 10634.32], [-8734.65, 10637.78], [-8733.79, 10639.17], [-8735.11, 10640.05], [-8732.79, 10643.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8736.01, -104.48, 10637.48, -8731.82, -102.4, 10635.89, -8732.38, -102.4, 10635.06],
        [-8732.38, -102.4, 10635.06, -8731.82, -102.4, 10635.89, -8729.19, -104.2, 10632.93],
        [-8729.19, -104.2, 10632.93, -8731.82, -102.4, 10635.89, -8728.63, -104.2, 10633.77],
        [-8731.82, -102.4, 10635.89, -8728.6, -102.4, 10640.72, -8728.63, -104.2, 10633.77],
        [-8726.84, -105.24, 10632.44, -8728.63, -104.2, 10633.77, -8723, -105.24, 10638.19],
        [-8728.63, -104.2, 10633.77, -8728.6, -102.4, 10640.72, -8723, -105.24, 10638.19],
        [-8723, -105.24, 10638.19, -8728.6, -102.4, 10640.72, -8728.04, -102.4, 10641.55],
        [-8728.04, -102.4, 10641.55, -8728.6, -102.4, 10640.72, -8733.07, -105.28, 10644.91],
        [-8736.5, -105.28, 10639.77, -8733.07, -105.28, 10644.91, -8735.15, -104.51, 10638.87],
        [-8733.07, -105.28, 10644.91, -8728.6, -102.4, 10640.72, -8735.15, -104.51, 10638.87],
        [-8728.6, -102.4, 10640.72, -8731.82, -102.4, 10635.89, -8735.15, -104.51, 10638.87],
        [-8731.82, -102.4, 10635.89, -8736.01, -104.48, 10637.48, -8735.15, -104.51, 10638.87]
      ]
    }],
    outline: [[-8724.39, 10637.91], [-8727.09, 10633.87], [-8728.87, 10635.2], [-8729.46, 10634.32], [-8734.65, 10637.78], [-8733.79, 10639.17], [-8735.11, 10640.05], [-8732.79, 10643.52]],
    doors: [
      { on: [[-8729.46, 10634.32], [-8734.65, 10637.78]], s: 3.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8732.79, 10643.52], [-8724.39, 10637.91]], s: 5.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8729.46, 10634.32], [-8734.65, 10637.78]], s: 1.87, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Aussergasse 12 (two storeys in the register) of three volumes under saddle roofs (ridges -100.7, -101.8
    // and -103.9; batches 32, 10 and 16 of 11/1695/913, 178 m²), with the survey's thin slabs of a terrace at the ground
    // before it (batches 2, 21, 0 and 19) taken out. No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony are
    // guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of
    // whitewashed stone and dark logs, about 1450 m).
    id: 'w314824311', name: 'the house at Aussergasse 12',
    exclude: [{ x: -8737.4, z: 10626.6, r: 3 }, { x: -8724.5, z: 10621.4, r: 3 }, { x: -8728.2, z: 10623.7, r: 3 }, { x: -8737.4, z: 10620.5, r: 3 }, { x: -8730.6, z: 10629.1, r: 3 }],
    floor: -113.93, storey: 2.75, base: -114.98, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -105.68, colour: C.logs },
    parts: [
      { ring: [[-8735.88, 10620.48], [-8743.61, 10625.33], [-8738.97, 10632.73], [-8731.24, 10627.87]], roof: 0 },
      { ring: [[-8724.88, 10627.25], [-8726.34, 10624.92], [-8723.8, 10623.3], [-8727.4, 10618.55], [-8729.48, 10619.92], [-8729.92, 10619.22], [-8724.14, 10615.59], [-8719.1, 10623.63]], roof: 1 },
      { ring: [[-8723.8, 10623.3], [-8727.4, 10618.55], [-8734.4, 10623.15], [-8731.15, 10628]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8735.09, -100.66, 10630.29, -8739.36, -100.88, 10622.67, -8735.33, -100.76, 10630.44],
        [-8735.33, -100.76, 10630.44, -8739.36, -100.88, 10622.67, -8743.36, -102.56, 10625.72],
        [-8744.3, -102.77, 10625.18, -8743.36, -102.56, 10625.72, -8739.61, -100.89, 10622.23],
        [-8743.36, -102.56, 10625.72, -8739.36, -100.88, 10622.67, -8739.61, -100.89, 10622.23],
        [-8733.84, -102.44, 10622.78, -8735.72, -102.44, 10619.79, -8734, -102.37, 10622.89],
        [-8734, -102.37, 10622.89, -8735.72, -102.44, 10619.79, -8734.26, -102.27, 10623.06],
        [-8734.26, -102.27, 10623.06, -8735.72, -102.44, 10619.79, -8734.4, -102.21, 10623.15],
        [-8735.72, -102.44, 10619.79, -8739.61, -100.89, 10622.23, -8734.4, -102.21, 10623.15],
        [-8734.4, -102.21, 10623.15, -8739.61, -100.89, 10622.23, -8731.57, -102.26, 10627.37],
        [-8739.61, -100.89, 10622.23, -8739.36, -100.88, 10622.67, -8731.57, -102.26, 10627.37],
        [-8739.36, -100.88, 10622.67, -8735.09, -100.66, 10630.29, -8731.57, -102.26, 10627.37],
        [-8731.57, -102.26, 10627.37, -8735.09, -100.66, 10630.29, -8731.24, -102.27, 10627.87],
        [-8731.24, -102.27, 10627.87, -8735.09, -100.66, 10630.29, -8731.15, -102.27, 10628],
        [-8730.73, -102.44, 10627.73, -8730.87, -102.38, 10627.82, -8730.55, -102.44, 10628.03],
        [-8730.87, -102.38, 10627.82, -8731.02, -102.32, 10627.92, -8730.55, -102.44, 10628.03],
        [-8731.02, -102.32, 10627.92, -8731.15, -102.27, 10628, -8730.55, -102.44, 10628.03],
        [-8730.55, -102.44, 10628.03, -8731.15, -102.27, 10628, -8734.85, -100.65, 10630.72],
        [-8731.15, -102.27, 10628, -8735.09, -100.66, 10630.29, -8734.85, -100.65, 10630.72],
        [-8735.09, -100.66, 10630.29, -8735.33, -100.76, 10630.44, -8734.85, -100.65, 10630.72],
        [-8734.85, -100.65, 10630.72, -8735.33, -100.76, 10630.44, -8739.13, -102.77, 10633.42],
        [-8735.33, -100.76, 10630.44, -8743.36, -102.56, 10625.72, -8739.13, -102.77, 10633.42],
        [-8743.36, -102.56, 10625.72, -8744.3, -102.77, 10625.18, -8739.13, -102.77, 10633.42]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8726.34, -103.89, 10624.92, -8724.88, -103.89, 10627.25, -8725.79, -104, 10624.57],
        [-8725.79, -104, 10624.57, -8724.88, -103.89, 10627.25, -8723.8, -104.38, 10623.3],
        [-8729.48, -103.89, 10619.92, -8727.4, -104.3, 10618.55, -8729.92, -103.89, 10619.22],
        [-8729.92, -103.89, 10619.22, -8727.4, -104.3, 10618.55, -8724.14, -105, 10615.59],
        [-8727.4, -104.3, 10618.55, -8727.25, -104.3, 10618.74, -8724.14, -105, 10615.59],
        [-8727.25, -104.3, 10618.74, -8723.83, -104.38, 10623.25, -8724.14, -105, 10615.59],
        [-8724.14, -105, 10615.59, -8723.83, -104.38, 10623.25, -8719.1, -105, 10623.63],
        [-8723.83, -104.38, 10623.25, -8723.8, -104.38, 10623.3, -8719.1, -105, 10623.63],
        [-8723.8, -104.38, 10623.3, -8724.88, -103.89, 10627.25, -8719.1, -105, 10623.63]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8732.64, -101.81, 10626.16, -8732.45, -101.81, 10626.05, -8734.45, -103.33, 10623.16],
        [-8734.45, -103.33, 10623.16, -8732.45, -101.81, 10626.05, -8734.43, -103.35, 10623.1],
        [-8734.43, -103.35, 10623.1, -8732.45, -101.81, 10626.05, -8734.35, -103.41, 10622.91],
        [-8732.45, -101.81, 10626.05, -8725.08, -101.81, 10621.61, -8734.35, -103.41, 10622.91],
        [-8735.17, -104.08, 10621.6, -8735.15, -104.06, 10621.63, -8726.82, -104.08, 10616.55],
        [-8735.15, -104.06, 10621.63, -8734.35, -103.41, 10622.91, -8726.82, -104.08, 10616.55],
        [-8734.35, -103.41, 10622.91, -8725.08, -101.81, 10621.61, -8726.82, -104.08, 10616.55],
        [-8726.82, -104.08, 10616.55, -8725.08, -101.81, 10621.61, -8724.12, -101.81, 10621.03],
        [-8724.12, -101.81, 10621.03, -8725.08, -101.81, 10621.61, -8721.27, -103.87, 10625.76],
        [-8721.27, -103.87, 10625.76, -8725.08, -101.81, 10621.61, -8729.79, -103.87, 10630.89],
        [-8725.08, -101.81, 10621.61, -8732.45, -101.81, 10626.05, -8729.79, -103.87, 10630.89],
        [-8732.45, -101.81, 10626.05, -8732.64, -101.81, 10626.16, -8729.79, -103.87, 10630.89]
      ]
    }],
    outline: [[-8735.88, 10620.48], [-8743.61, 10625.33], [-8738.97, 10632.73], [-8731.24, 10627.87], [-8731.15, 10628], [-8726.34, 10624.92], [-8724.88, 10627.25], [-8719.1, 10623.63], [-8724.14, 10615.59], [-8729.92, 10619.22], [-8729.48, 10619.92], [-8734.26, 10623.06]],
    balconies: [
      { on: [[-8738.97, 10632.73], [-8731.24, 10627.87]], s0: 6, s1: 8.5, floors: [-111.18], depth: 1.1, rail: 'carved' },
      { on: [[-8738.97, 10632.73], [-8731.24, 10627.87]], s0: 0.5, s1: 8.5, floors: [-108.43, -105.68], depth: 1.1, rail: 'carved' },
      { on: [[-8724.88, 10627.25], [-8719.1, 10623.63]], s0: 0.5, s1: 6.25, floors: [-111.18, -108.43], depth: 1.1, rail: 'carved' },
      { on: [[-8731.15, 10628], [-8723.8, 10623.3]], s0: 0.5, s1: 5.5, floors: [-111.18, -108.43, -105.68], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8724.88, 10627.25], [-8719.1, 10623.63]], s: 3.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8734.09, 10630.69, -99.75]]
  },
  {
    // A house at Hauptstrasse 15 (two storeys in the register; three over the ground on the valley side) of two volumes
    // under saddle roofs (ridges -123.0 and -123.2; batches 1 and 2 of 11/1695/912, 73 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a whitewashed ground floor under dark logs,
    // brown shutters and a carved balcony are guessed after the houses along Wiesen's Hauptstrasse (old village houses,
    // chalets and houses of flats of the 1960s–80s).
    id: 'w317341685', name: 'the house at Hauptstrasse 15',
    exclude: [{ x: -8732.6, z: 10700.8, r: 3 }, { x: -8728.6, z: 10697.7, r: 3 }],
    floor: -135.57, storey: 2.65, base: -136.62, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -127.62, colour: C.logs },
    parts: [
      { ring: [[-8733.61, 10696.76], [-8736.52, 10699.41], [-8731.69, 10704.84], [-8729.24, 10702.61]], roof: 0 },
      { ring: [[-8733.61, 10696.76], [-8729.31, 10692.85], [-8724.41, 10698.24], [-8729.23, 10702.62], [-8733.37, 10698.07]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8731.76, -125.94, 10706.26, -8735.77, -123.17, 10700.25, -8736.51, -123.17, 10700.92],
        [-8736.51, -123.17, 10700.92, -8735.77, -123.17, 10700.25, -8737.92, -123.88, 10699.33],
        [-8737.92, -123.88, 10699.33, -8735.77, -123.17, 10700.25, -8735.55, -123.88, 10697.17],
        [-8735.77, -123.17, 10700.25, -8734.11, -123.17, 10698.74, -8735.55, -123.88, 10697.17],
        [-8732.87, -123.55, 10696.09, -8733.55, -123.88, 10695.35, -8733.61, -123.55, 10696.76],
        [-8733.55, -123.88, 10695.35, -8735.55, -123.88, 10697.17, -8733.61, -123.55, 10696.76],
        [-8735.55, -123.88, 10697.17, -8734.11, -123.17, 10698.74, -8733.61, -123.55, 10696.76],
        [-8732.85, -123.17, 10697.6, -8733.61, -123.55, 10696.76, -8733.37, -123.17, 10698.07],
        [-8733.61, -123.55, 10696.76, -8734.11, -123.17, 10698.74, -8733.37, -123.17, 10698.07],
        [-8733.37, -123.17, 10698.07, -8734.11, -123.17, 10698.74, -8729.24, -125.55, 10702.61],
        [-8734.11, -123.17, 10698.74, -8735.77, -123.17, 10700.25, -8729.24, -125.55, 10702.61],
        [-8735.77, -123.17, 10700.25, -8731.76, -125.94, 10706.26, -8729.24, -125.55, 10702.61],
        [-8729.24, -125.55, 10702.61, -8731.76, -125.94, 10706.26, -8729.23, -125.56, 10702.62],
        [-8727.96, -125.56, 10701.48, -8729.23, -125.56, 10702.62, -8727.31, -125.94, 10702.2],
        [-8729.23, -125.56, 10702.62, -8731.76, -125.94, 10706.26, -8727.31, -125.94, 10702.2]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8727.59, -123.01, 10694.75, -8732.41, -123.01, 10699.13, -8727.29, -125.15, 10702.22],
        [-8727.29, -125.15, 10702.22, -8732.41, -123.01, 10699.13, -8729.3, -125.14, 10704.03],
        [-8729.3, -125.14, 10704.03, -8732.41, -123.01, 10699.13, -8733.15, -123.01, 10699.8],
        [-8734.11, -123.48, 10698.74, -8733.15, -123.01, 10699.8, -8733.37, -123.48, 10698.07],
        [-8733.15, -123.01, 10699.8, -8732.41, -123.01, 10699.13, -8733.37, -123.48, 10698.07],
        [-8733.37, -123.48, 10698.07, -8732.41, -123.01, 10699.13, -8732.85, -123.48, 10697.6],
        [-8732.41, -123.01, 10699.13, -8727.59, -123.01, 10694.75, -8732.85, -123.48, 10697.6],
        [-8733.61, -123.85, 10696.76, -8732.85, -123.48, 10697.6, -8732.87, -123.85, 10696.09],
        [-8732.85, -123.48, 10697.6, -8727.59, -123.01, 10694.75, -8732.87, -123.85, 10696.09],
        [-8733.55, -124.19, 10695.35, -8732.87, -123.85, 10696.09, -8729.25, -124.19, 10691.44],
        [-8732.87, -123.85, 10696.09, -8727.59, -123.01, 10694.75, -8729.25, -124.19, 10691.44],
        [-8729.25, -124.19, 10691.44, -8727.59, -123.01, 10694.75, -8726.85, -123.01, 10694.07],
        [-8726.85, -123.01, 10694.07, -8727.59, -123.01, 10694.75, -8722.99, -125.14, 10698.31],
        [-8727.59, -123.01, 10694.75, -8727.29, -125.15, 10702.22, -8722.99, -125.14, 10698.31]
      ]
    }],
    outline: [[-8724.41, 10698.24], [-8729.31, 10692.85], [-8736.52, 10699.41], [-8731.69, 10704.84]],
    balconies: [
      { on: [[-8729.23, 10702.62], [-8724.41, 10698.24]], s0: 0.5, s1: 5.5, floors: [-132.92], depth: 1.1, rail: 'carved' },
      { on: [[-8729.23, 10702.62], [-8724.41, 10698.24]], s0: 0.5, s1: 6, floors: [-130.27, -127.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8733.61, 10696.76], [-8736.52, 10699.41]], s: 1.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8734.62, 10700.42, -122.27]]
  },
  {
    // A house at Aussergasse 5 (three storeys in the register; four over the ground on the valley side) under a saddle
    // roof (ridge -111.6; batch 35 of 11/1695/913, 57 m²). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are
    // guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses of
    // whitewashed stone and dark logs, about 1450 m).
    id: 'w314334776', name: 'the house at Aussergasse 5',
    exclude: [{ x: -8712, z: 10630.4, r: 3 }],
    floor: -125.54, storey: 2.98, base: -126.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -116.6, colour: C.logs },
    parts: [
      { ring: [[-8706.72, 10629.96], [-8712.3, 10625.13], [-8717.32, 10630.92], [-8711.73, 10635.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8708.46, -111.62, 10633.51, -8709.22, -111.62, 10632.85, -8711.63, -113.69, 10637.17],
        [-8709.22, -111.62, 10632.85, -8714.81, -111.62, 10628.02, -8711.63, -113.69, 10637.17],
        [-8711.63, -113.69, 10637.17, -8714.81, -111.62, 10628.02, -8718.73, -113.69, 10631.02],
        [-8718.73, -113.69, 10631.02, -8714.81, -111.62, 10628.02, -8715.56, -111.62, 10627.37],
        [-8715.56, -111.62, 10627.37, -8714.81, -111.62, 10628.02, -8712.4, -113.69, 10623.72],
        [-8712.4, -113.69, 10623.72, -8714.81, -111.62, 10628.02, -8705.31, -113.69, 10629.86],
        [-8714.81, -111.62, 10628.02, -8709.22, -111.62, 10632.85, -8705.31, -113.69, 10629.86],
        [-8709.22, -111.62, 10632.85, -8708.46, -111.62, 10633.51, -8705.31, -113.69, 10629.86]
      ]
    }],
    outline: [[-8706.72, 10629.96], [-8712.3, 10625.13], [-8717.32, 10630.92], [-8711.73, 10635.76]],
    balconies: [
      { on: [[-8711.73, 10635.76], [-8706.72, 10629.96]], s0: 3.25, s1: 6.25, floors: [-122.56], depth: 1.1, rail: 'carved' },
      { on: [[-8711.73, 10635.76], [-8706.72, 10629.96]], s0: 0.5, s1: 7, floors: [-119.58, -116.6], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8712.3, 10625.13], [-8717.32, 10630.92]], s: 3.83, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8710.36, 10630.68, -110.72]]
  },
  {
    // A barn of 1900 at Büdemjiweg 4.1 under a saddle roof (ridge -323.3; batch 1 of 11/1695/907, 27 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the barns and stables in the meadows below the village along the Rütiweg and the
    // Büdemjiweg (about 1230–1330 m).
    id: 'w314277430', name: 'the barn at Büdemjiweg 4.1',
    exclude: [{ x: -8706.7, z: 11252, r: 3 }],
    floor: -332.2, storey: 2.65, base: -333.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -329.55, colour: C.barn },
    winUpTo: -329.55,
    parts: [
      { ring: [[-8703.39, 11253.77], [-8704.27, 11249.13], [-8709.99, 11250.37], [-8709.23, 11254.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8707.2, -323.28, 11249.77, -8706.33, -323.29, 11254.34, -8702.51, -324.76, 11254.37],
        [-8702.51, -324.76, 11254.37, -8706.33, -323.29, 11254.34, -8706.19, -323.29, 11255.07],
        [-8706.19, -323.29, 11255.07, -8706.33, -323.29, 11254.34, -8709.84, -324.71, 11255.77],
        [-8709.84, -324.71, 11255.77, -8706.33, -323.29, 11254.34, -8710.85, -324.66, 11249.79],
        [-8706.33, -323.29, 11254.34, -8707.2, -323.28, 11249.77, -8710.85, -324.66, 11249.79],
        [-8710.85, -324.66, 11249.79, -8707.2, -323.28, 11249.77, -8707.34, -323.28, 11249.03],
        [-8707.34, -323.28, 11249.03, -8707.2, -323.28, 11249.77, -8703.68, -324.76, 11248.23],
        [-8707.2, -323.28, 11249.77, -8702.51, -324.76, 11254.37, -8703.68, -324.76, 11248.23]
      ]
    }],
    outline: [[-8703.39, 11253.77], [-8704.27, 11249.13], [-8709.99, 11250.37], [-8709.23, 11254.89]],
    doors: [
      { on: [[-8709.99, 11250.37], [-8709.23, 11254.89]], s: 2.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The stable at Aussergasse 5.1 (Stall in the register) under a saddle roof (ridge -113.1; batch 30 of 11/1695/913, 50
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // rubble foot and a hay door are guessed after the old houses of the Aussergasse, the village lane above the
    // Hauptstrasse (Walser houses of whitewashed stone and dark logs, about 1450 m).
    id: 'w314334777', name: 'the stable at Aussergasse 5.1',
    exclude: [{ x: -8696.2, z: 10609.9, r: 3 }],
    floor: -124.73, storey: 3.28, base: -125.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -121.45, colour: C.barn },
    winUpTo: -121.45,
    parts: [
      { ring: [[-8695.61, 10614.93], [-8691.32, 10608.7], [-8696.66, 10604.93], [-8701.02, 10611.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8698.89, -113.06, 10608.08, -8693.51, -113.06, 10611.88, -8690.29, -114.83, 10608.51],
        [-8690.29, -114.83, 10608.51, -8693.51, -113.06, 10611.88, -8692.9, -113.06, 10612.31],
        [-8692.9, -113.06, 10612.31, -8693.51, -113.06, 10611.88, -8695.42, -114.83, 10615.98],
        [-8695.42, -114.83, 10615.98, -8693.51, -113.06, 10611.88, -8702.07, -114.83, 10611.28],
        [-8693.51, -113.06, 10611.88, -8698.89, -113.06, 10608.08, -8702.07, -114.83, 10611.28],
        [-8702.07, -114.83, 10611.28, -8698.89, -113.06, 10608.08, -8699.5, -113.06, 10607.65],
        [-8699.5, -113.06, 10607.65, -8698.89, -113.06, 10608.08, -8696.84, -114.83, 10603.88],
        [-8698.89, -113.06, 10608.08, -8690.29, -114.83, 10608.51, -8696.84, -114.83, 10603.88]
      ]
    }],
    outline: [[-8695.61, 10614.93], [-8691.32, 10608.7], [-8696.66, 10604.93], [-8701.02, 10611.1]],
    doors: [
      { on: [[-8696.66, 10604.93], [-8701.02, 10611.1]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8695.61, 10614.93], [-8691.32, 10608.7]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Oberer Schluochtweg 22 (one storey in the register; two over the ground on the valley side) under a
    // saddle roof (ridge -135.1; batch 8 of 11/1695/913, 86 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): white render under larch boards, brown shutters and a timber balcony are
    // guessed after the houses along the Oberer and the Unterer Schluochtweg at the east end of the village (chalets of
    // the 1980s among older farmhouses).
    id: 'w314824315', name: 'the house at Oberer Schluochtweg 22',
    exclude: [{ x: -8674.9, z: 10650.8, r: 3 }],
    floor: -143.18, storey: 2.94, base: -144.23, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -140.24, colour: C.larch },
    parts: [
      { ring: [[-8673.02, 10657.05], [-8668.66, 10649.57], [-8673.23, 10646.15], [-8675.57, 10644.74], [-8681.12, 10654.27], [-8678.7, 10655.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8672.67, -135.13, 10645.32, -8673.18, -135.13, 10646.19, -8667.35, -137.26, 10649.3],
        [-8667.35, -137.26, 10649.3, -8673.18, -135.13, 10646.19, -8672.53, -137.26, 10658.19],
        [-8673.18, -135.13, 10646.19, -8678.71, -135.13, 10655.68, -8672.53, -137.26, 10658.19],
        [-8672.53, -137.26, 10658.19, -8678.71, -135.13, 10655.68, -8679.06, -135.18, 10656.63],
        [-8679.06, -135.18, 10656.63, -8678.71, -135.13, 10655.68, -8679.21, -135.13, 10656.54],
        [-8679.21, -135.13, 10656.54, -8678.71, -135.13, 10655.68, -8682.49, -136.82, 10654.64],
        [-8678.71, -135.13, 10655.68, -8673.18, -135.13, 10646.19, -8682.49, -136.82, 10654.64],
        [-8682.49, -136.82, 10654.64, -8673.18, -135.13, 10646.19, -8675.92, -136.82, 10643.37],
        [-8673.18, -135.13, 10646.19, -8672.67, -135.13, 10645.32, -8675.92, -136.82, 10643.37]
      ]
    }],
    outline: [[-8673.02, 10657.05], [-8668.66, 10649.57], [-8673.23, 10646.15], [-8675.57, 10644.74], [-8681.12, 10654.27], [-8678.7, 10655.68]],
    balconies: [
      { on: [[-8673.02, 10657.05], [-8668.66, 10649.57]], s0: 0.5, s1: 8, floors: [-140.24], depth: 1.3, rail: 'timber' },
      { on: [[-8678.7, 10655.68], [-8673.02, 10657.05]], s0: 0.5, s1: 5.25, floors: [-140.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8673.02, 10657.05], [-8668.66, 10649.57]], s: 4.33, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8675.74, 10648.79, -134.23]]
  },
  {
    // A barn of 1900 at Büdemjiweg 11.1 under a saddle roof (ridge -292.6; batch 2 of 11/1695/908, 51 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble
    // foot and a hay door are guessed after the barns and stables in the meadows below the village along the Rütiweg and
    // the Büdemjiweg (about 1230–1330 m).
    id: 'w314277427', name: 'the barn at Büdemjiweg 11.1',
    exclude: [{ x: -8657.3, z: 11098.8, r: 3 }],
    floor: -304.22, storey: 3.3, base: -305.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -300.92, colour: C.greyLogs },
    winUpTo: -300.92,
    parts: [
      { ring: [[-8656.27, 11103.81], [-8652.29, 11098.11], [-8658.31, 11093.92], [-8662.28, 11099.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8663.32, -293.9, 11099.8, -8660.31, -292.57, 11096.79, -8660.93, -292.57, 11096.36],
        [-8660.93, -292.57, 11096.36, -8660.31, -292.57, 11096.79, -8658.49, -294.12, 11092.88],
        [-8658.49, -294.12, 11092.88, -8660.31, -292.57, 11096.79, -8651.25, -294.12, 11097.93],
        [-8660.31, -292.57, 11096.79, -8654.3, -292.57, 11100.99, -8651.25, -294.12, 11097.93],
        [-8651.25, -294.12, 11097.93, -8654.3, -292.57, 11100.99, -8653.68, -292.57, 11101.42],
        [-8653.68, -292.57, 11101.42, -8654.3, -292.57, 11100.99, -8656.08, -293.9, 11104.85],
        [-8654.3, -292.57, 11100.99, -8660.31, -292.57, 11096.79, -8656.08, -293.9, 11104.85],
        [-8660.31, -292.57, 11096.79, -8663.32, -293.9, 11099.8, -8656.08, -293.9, 11104.85]
      ]
    }],
    outline: [[-8656.27, 11103.81], [-8652.29, 11098.11], [-8658.31, 11093.92], [-8662.28, 11099.62]],
    doors: [
      { on: [[-8658.31, 11093.92], [-8662.28, 11099.62]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8652.29, 11098.11], [-8658.31, 11093.92]], s: 3.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1981 at Oberer Schluochtweg 20 (Mehrfamilienhaus in the register, two storeys; three over the
    // ground on the valley side) under a saddle roof (ridge -130.5; batch 24 of 11/1695/913, 119 m²). No photograph shows
    // it for sure (Mapillary has no views here; the web search for its address found other houses): white render under
    // larch boards, brown shutters and timber balconies to the valley are guessed after the houses along the Oberer and
    // the Unterer Schluochtweg at the east end of the village (chalets of the 1980s among older farmhouses).
    id: 'w314334778', name: 'the house at Oberer Schluochtweg 20',
    exclude: [{ x: -8656.8, z: 10623.9, r: 3 }],
    floor: -142.51, storey: 3.26, base: -143.56, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -135.99, colour: C.larch },
    parts: [
      { ring: [[-8654.23, 10626.96], [-8653.52, 10627.55], [-8657.94, 10632.85], [-8664.06, 10627.75], [-8653.45, 10615.03], [-8651.21, 10616.9], [-8649.37, 10621.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8651.11, -130.51, 10617.13, -8661.65, -130.51, 10629.76, -8652.83, -132.4, 10626.83],
        [-8652.11, -132.77, 10627.43, -8652.83, -132.4, 10626.83, -8657.81, -132.76, 10634.26],
        [-8652.83, -132.4, 10626.83, -8661.65, -130.51, 10629.76, -8657.81, -132.76, 10634.26],
        [-8657.81, -132.76, 10634.26, -8661.65, -130.51, 10629.76, -8662.29, -130.52, 10630.52],
        [-8662.29, -130.52, 10630.52, -8661.65, -130.51, 10629.76, -8665.47, -131.99, 10627.87],
        [-8661.65, -130.51, 10629.76, -8651.11, -130.51, 10617.13, -8665.47, -131.99, 10627.87],
        [-8665.47, -131.99, 10627.87, -8651.11, -130.51, 10617.13, -8653.58, -131.99, 10613.62],
        [-8653.58, -131.99, 10613.62, -8651.11, -130.51, 10617.13, -8650.4, -130.51, 10616.27],
        [-8651.11, -130.51, 10617.13, -8652.83, -132.4, 10626.83, -8650.4, -130.51, 10616.27],
        [-8650.4, -130.51, 10616.27, -8652.83, -132.4, 10626.83, -8650.38, -130.53, 10616.32],
        [-8650.38, -130.53, 10616.32, -8652.83, -132.4, 10626.83, -8648.21, -132.37, 10621.16]
      ]
    }],
    outline: [[-8654.23, 10626.96], [-8653.52, 10627.55], [-8657.94, 10632.85], [-8664.06, 10627.75], [-8653.45, 10615.03], [-8651.21, 10616.9], [-8649.37, 10621.01]],
    balconies: [
      { on: [[-8657.94, 10632.85], [-8653.52, 10627.55]], s0: 0.5, s1: 6.25, floors: [-139.25, -135.99], depth: 1.3, rail: 'timber' },
      { on: [[-8654.23, 10626.96], [-8649.37, 10621.01]], s0: 0.5, s1: 7, floors: [-139.25, -135.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8654.23, 10626.96], [-8649.37, 10621.01]], s: 3.84, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8657.44, 10626.11, -129.61]]
  },
  {
    // A small house of 1994 at Unterer Schluochtweg 11 under a saddle roof (ridge -171.4; batch 0 of 11/1695/912, 42 m²).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): larch boards over a
    // rendered foot and a timber balcony are guessed after the houses along the Oberer and the Unterer Schluochtweg at the
    // east end of the village (chalets of the 1980s among older farmhouses).
    id: 'w314826878', name: 'the house at Unterer Schluochtweg 11',
    exclude: [{ x: -8610.1, z: 10698.1, r: 3 }],
    floor: -179.06, storey: 3.28, base: -180.11, colour: C.larch, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -175.78, colour: C.larch },
    parts: [
      { ring: [[-8604.67, 10698.19], [-8613.84, 10694.16], [-8615.54, 10698.04], [-8606.37, 10702.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8604.82, -171.38, 10700.4, -8605.5, -171.38, 10700.1, -8605.99, -172.41, 10703.06],
        [-8605.5, -171.38, 10700.1, -8614.68, -171.38, 10696.07, -8605.99, -172.41, 10703.06],
        [-8605.99, -172.41, 10703.06, -8614.68, -171.38, 10696.07, -8616.53, -172.41, 10698.43],
        [-8616.53, -172.41, 10698.43, -8614.68, -171.38, 10696.07, -8615.36, -171.38, 10695.77],
        [-8615.36, -171.38, 10695.77, -8614.68, -171.38, 10696.07, -8614.22, -172.41, 10693.17],
        [-8614.22, -172.41, 10693.17, -8614.68, -171.38, 10696.07, -8603.68, -172.41, 10697.81],
        [-8614.68, -171.38, 10696.07, -8605.5, -171.38, 10700.1, -8603.68, -172.41, 10697.81],
        [-8605.5, -171.38, 10700.1, -8604.82, -171.38, 10700.4, -8603.68, -172.41, 10697.81]
      ]
    }],
    outline: [[-8604.67, 10698.19], [-8613.84, 10694.16], [-8615.54, 10698.04], [-8606.37, 10702.07]],
    balconies: [
      { on: [[-8615.54, 10698.04], [-8606.37, 10702.07]], s0: 0.5, s1: 9.5, floors: [-175.78], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8613.84, 10694.16], [-8615.54, 10698.04]], s: 2.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8608.15, 10697.96, -170.48]]
  },
  {
    // A farmhouse at Unterer Schluochtweg 10 (two storeys in the register) under saddle roofs (ridges -157.0 and -160.8;
    // batches 21 and 16 of 11/1696/913, 168 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after
    // the houses along the Oberer and the Unterer Schluochtweg at the east end of the village (chalets of the 1980s among
    // older farmhouses).
    id: 'w314818122', name: 'the farmhouse at Unterer Schluochtweg 10',
    exclude: [{ x: -8562.3, z: 10635, r: 3 }, { x: -8559.1, z: 10643.3, r: 3 }],
    floor: -168.15, storey: 2.8, base: -169.2, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -162.55, colour: C.logs },
    parts: [
      { ring: [[-8561.16, 10642.93], [-8569.99, 10637.82], [-8565.5, 10630.26], [-8566.93, 10629.6], [-8565.37, 10626.92], [-8563.32, 10626.85], [-8554.6, 10632]], roof: 0 },
      { ring: [[-8562.4, 10642.2], [-8563.24, 10643.55], [-8558.05, 10646.79], [-8555, 10641.9], [-8559.03, 10639.39]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8559.2, -156.99, 10629.23, -8565.62, -156.99, 10640.34, -8558.85, -157.17, 10629.44],
        [-8558.85, -157.17, 10629.44, -8565.62, -156.99, 10640.34, -8560.6, -159.23, 10642],
        [-8560.91, -159.59, 10644.22, -8560.6, -159.23, 10642, -8566.13, -156.99, 10641.21],
        [-8560.6, -159.23, 10642, -8565.62, -156.99, 10640.34, -8566.13, -156.99, 10641.21],
        [-8566.13, -156.99, 10641.21, -8565.62, -156.99, 10640.34, -8571.36, -159.22, 10638.18],
        [-8571.36, -159.22, 10638.18, -8565.62, -156.99, 10640.34, -8570.8, -159.22, 10637.22],
        [-8570.8, -159.22, 10637.22, -8565.62, -156.99, 10640.34, -8566.93, -159.18, 10630.7],
        [-8565.62, -156.99, 10640.34, -8559.2, -156.99, 10629.23, -8566.93, -159.18, 10630.7],
        [-8568.28, -159.76, 10629.95, -8567.79, -159.53, 10630.31, -8565.96, -159.76, 10625.94],
        [-8565.96, -159.76, 10625.94, -8567.79, -159.53, 10630.31, -8565.92, -159.74, 10625.94],
        [-8567.79, -159.53, 10630.31, -8566.93, -159.18, 10630.7, -8565.92, -159.74, 10625.94],
        [-8565.92, -159.74, 10625.94, -8566.93, -159.18, 10630.7, -8563.07, -158.85, 10625.84],
        [-8566.93, -159.18, 10630.7, -8559.2, -156.99, 10629.23, -8563.07, -158.85, 10625.84],
        [-8563.07, -158.85, 10625.84, -8559.2, -156.99, 10629.23, -8558.7, -156.99, 10628.37],
        [-8559.2, -156.99, 10629.23, -8558.85, -157.17, 10629.44, -8558.7, -156.99, 10628.37],
        [-8558.7, -156.99, 10628.37, -8558.85, -157.17, 10629.44, -8553.23, -159.53, 10631.66],
        [-8558.85, -157.17, 10629.44, -8560.6, -159.23, 10642, -8553.23, -159.53, 10631.66],
        [-8560.6, -159.23, 10642, -8560.91, -159.59, 10644.22, -8553.23, -159.53, 10631.66],
        [-8560.91, -159.59, 10644.22, -8560.81, -159.65, 10644.29, -8553.23, -159.53, 10631.66]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8563.05, -161.34, 10641.83, -8564.28, -162.24, 10643.79, -8562.4, -161.32, 10642.2],
        [-8562.4, -161.32, 10642.2, -8564.28, -162.24, 10643.79, -8561.16, -161.31, 10642.93],
        [-8564.28, -162.24, 10643.79, -8557.81, -162.24, 10647.82, -8561.16, -161.31, 10642.93],
        [-8557.81, -162.24, 10647.82, -8556.51, -160.8, 10644.31, -8561.16, -161.31, 10642.93],
        [-8561.16, -161.31, 10642.93, -8556.51, -160.8, 10644.31, -8560.5, -160.8, 10641.83],
        [-8560.5, -160.8, 10641.83, -8556.51, -160.8, 10644.31, -8559.03, -161.94, 10639.39],
        [-8558.65, -162.24, 10638.75, -8559.03, -161.94, 10639.39, -8553.97, -162.24, 10641.66],
        [-8559.03, -161.94, 10639.39, -8556.51, -160.8, 10644.31, -8553.97, -162.24, 10641.66],
        [-8553.97, -162.24, 10641.66, -8556.51, -160.8, 10644.31, -8555.87, -160.8, 10644.71],
        [-8556.51, -160.8, 10644.31, -8557.81, -162.24, 10647.82, -8555.87, -160.8, 10644.71]
      ]
    }],
    outline: [[-8554.6, 10632], [-8563.32, 10626.85], [-8565.37, 10626.92], [-8566.93, 10629.6], [-8565.5, 10630.26], [-8569.99, 10637.82], [-8562.41, 10642.21], [-8563.24, 10643.55], [-8558.05, 10646.79], [-8555, 10641.9], [-8559.03, 10639.39]],
    balconies: [
      { on: [[-8569.99, 10637.82], [-8561.16, 10642.93]], s0: 0.5, s1: 8.5, floors: [-165.35, -162.55], depth: 1.1, rail: 'carved' },
      { on: [[-8563.24, 10643.55], [-8558.05, 10646.79]], s0: 0.5, s1: 5.5, floors: [-165.35], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8569.99, 10637.82], [-8561.16, 10642.93]], s: 5.1, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8562.75, 10637.17, -156.09]]
  },
  {
    // A house at Unterer Schluochtweg 12 (two storeys in the register; three over the ground on the valley side) under a
    // saddle roof (ridge -146.4; batch 9 of 11/1696/913, 83 m²). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a whitewashed ground floor under dark logs, brown shutters and a carved balcony
    // are guessed after the houses along the Oberer and the Unterer Schluochtweg at the east end of the village (chalets
    // of the 1980s among older farmhouses).
    id: 'w314818119', name: 'the house at Unterer Schluochtweg 12',
    exclude: [{ x: -8559.4, z: 10612.1, r: 3 }],
    floor: -157.36, storey: 3.09, base: -158.41, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -151.18, colour: C.logs },
    parts: [
      { ring: [[-8564.99, 10608.11], [-8565.65, 10615.04], [-8553.75, 10616.16], [-8553.1, 10609.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8552.43, -146.46, 10612.8, -8553.42, -146.46, 10612.71, -8552.85, -148.11, 10617.24],
        [-8553.42, -146.46, 10612.71, -8565.32, -146.46, 10611.58, -8552.85, -148.11, 10617.24],
        [-8552.85, -148.11, 10617.24, -8565.32, -146.46, 10611.58, -8566.74, -148.11, 10615.94],
        [-8566.74, -148.11, 10615.94, -8565.32, -146.46, 10611.58, -8566.32, -146.45, 10611.48],
        [-8566.32, -146.45, 10611.48, -8565.32, -146.46, 10611.58, -8565.9, -148.11, 10607.02],
        [-8565.9, -148.11, 10607.02, -8565.32, -146.46, 10611.58, -8552.01, -148.11, 10608.34],
        [-8565.32, -146.46, 10611.58, -8553.42, -146.46, 10612.71, -8552.01, -148.11, 10608.34],
        [-8553.42, -146.46, 10612.71, -8552.43, -146.46, 10612.8, -8552.01, -148.11, 10608.34],
        [-8552.84, -148.11, 10617.26, -8552.85, -148.11, 10617.24, -8566.74, -148.11, 10615.94]
      ]
    }],
    outline: [[-8564.99, 10608.11], [-8565.65, 10615.04], [-8553.75, 10616.16], [-8553.1, 10609.24]],
    balconies: [
      { on: [[-8565.65, 10615.04], [-8553.75, 10616.16]], s0: 0.5, s1: 11.25, floors: [-154.27, -151.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8553.1, 10609.24], [-8564.99, 10608.11]], s: 5.97, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8557.21, 10611.44, -145.55]]
  },
  {
    // A two-family house of 1980 at Unterer Schluochtweg 8 (Zweifamilienhaus in the register, three storeys; also Unterer
    // Schluochtweg 6) under a saddle roof (ridge -144.3; batch 6 of 11/1696/913, 75 m²). No photograph shows it for sure
    // (Mapillary has no views here; the web search for its address found other houses): white render under larch boards,
    // brown shutters and timber balconies to the valley are guessed after the houses along the Oberer and the Unterer
    // Schluochtweg at the east end of the village (chalets of the 1980s among older farmhouses).
    id: 'w314818115', name: 'the house at Unterer Schluochtweg 8',
    exclude: [{ x: -8535.7, z: 10621.7, r: 3 }],
    floor: -161.63, storey: 3.01, base: -162.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -149.59, colour: C.larch },
    parts: [
      { ring: [[-8531.36, 10617.31], [-8540.58, 10618], [-8540.15, 10625.74], [-8536.17, 10625.55], [-8536.14, 10626.05], [-8530.89, 10625.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8540.41, -144.31, 10621.02, -8531.18, -144.31, 10620.51, -8541.63, -146.04, 10617.08],
        [-8541.63, -146.04, 10617.08, -8531.18, -144.31, 10620.51, -8530.42, -146.14, 10616.24],
        [-8530.42, -146.14, 10616.24, -8531.18, -144.31, 10620.51, -8530.18, -144.31, 10620.46],
        [-8530.18, -144.31, 10620.46, -8531.18, -144.31, 10620.51, -8529.84, -146.6, 10626.7],
        [-8537.09, -146.6, 10627.1, -8529.84, -146.6, 10626.7, -8537.11, -146.41, 10626.6],
        [-8529.84, -146.6, 10626.7, -8531.18, -144.31, 10620.51, -8537.11, -146.41, 10626.6],
        [-8531.18, -144.31, 10620.51, -8540.41, -144.31, 10621.02, -8537.11, -146.41, 10626.6],
        [-8537.11, -146.41, 10626.6, -8540.41, -144.31, 10621.02, -8541.09, -146.4, 10626.79],
        [-8541.09, -146.4, 10626.79, -8540.41, -144.31, 10621.02, -8541.41, -144.31, 10621.07],
        [-8540.41, -144.31, 10621.02, -8541.63, -146.04, 10617.08, -8541.41, -144.31, 10621.07]
      ]
    }],
    outline: [[-8531.36, 10617.31], [-8540.58, 10618], [-8540.15, 10625.74], [-8536.17, 10625.55], [-8536.14, 10626.05], [-8530.89, 10625.76]],
    balconies: [
      { on: [[-8536.14, 10626.05], [-8530.89, 10625.76]], s0: 0.5, s1: 4.75, floors: [-158.62, -155.61, -152.6, -149.59], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8536.14, 10626.05], [-8530.89, 10625.76]], s: 2.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8534.16, 10619.77, -143.41]]
  },
  {
    // A house at Unterer Schluochtweg 6 (two storeys in the register) under a saddle roof (ridge -150.9; batch 15 of
    // 11/1696/913, 87 m²) with two flat-roofed garages before it on the slope (batches 14 and 12, 151 m², their roofs at
    // -161.1 and -160.2, which OpenStreetMap leaves out). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): cream render under larch boards, brown shutters, timber balconies and garage doors
    // are guessed after the houses along the Oberer and the Unterer Schluochtweg at the east end of the village (chalets
    // of the 1980s among older farmhouses).
    id: 'w1531560683', name: 'the house at Unterer Schluochtweg 6',
    exclude: [{ x: -8530.1, z: 10630.2, r: 3 }, { x: -8537.8, z: 10638.1, r: 3 }, { x: -8528.4, z: 10637.6, r: 3 }],
    floor: -166.98, storey: 2.81, base: -168.03, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -164.17, colour: C.larch },
    parts: [
      { ring: [[-8535.22, 10625.99], [-8534.94, 10632.22], [-8533.72, 10632.17], [-8533.59, 10635.02], [-8525.01, 10634.64], [-8525.42, 10625.38], [-8530.9, 10625.63]], roof: 0 },
      { ring: [[-8533.63, 10634.82], [-8533.67, 10633.24], [-8543.51, 10634.15], [-8542.68, 10643.12], [-8532.04, 10642.13], [-8532.12, 10641.2], [-8533.15, 10641.27]], top: -161.05, hall: true },
      { ring: [[-8525.03, 10634.19], [-8525.01, 10634.64], [-8533.59, 10635.02], [-8533.15, 10641.27], [-8523.18, 10640.54], [-8523.66, 10634.09]], top: -160.21, hall: true }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8528.34, -150.91, 10634.79, -8528.75, -150.91, 10625.53, -8530.89, -151.67, 10625.76],
        [-8530.89, -151.67, 10625.76, -8528.75, -150.91, 10625.53, -8530.9, -151.67, 10625.63],
        [-8530.94, -151.67, 10624.88, -8530.9, -151.67, 10625.63, -8528.78, -150.91, 10624.78],
        [-8530.9, -151.67, 10625.63, -8528.75, -150.91, 10625.53, -8528.78, -150.91, 10624.78],
        [-8528.78, -150.91, 10624.78, -8528.75, -150.91, 10625.53, -8524.71, -152.57, 10624.6],
        [-8528.75, -150.91, 10625.53, -8528.34, -150.91, 10634.79, -8524.71, -152.57, 10624.6],
        [-8524.71, -152.57, 10624.6, -8528.34, -150.91, 10634.79, -8524.22, -152.57, 10635.35],
        [-8524.22, -152.57, 10635.35, -8528.34, -150.91, 10634.79, -8528.3, -150.91, 10635.54],
        [-8528.3, -150.91, 10635.54, -8528.34, -150.91, 10634.79, -8534.31, -153.03, 10635.8],
        [-8534.31, -153.03, 10635.8, -8528.34, -150.91, 10634.79, -8534.43, -153.03, 10632.95],
        [-8528.34, -150.91, 10634.79, -8530.89, -151.67, 10625.76, -8534.43, -153.03, 10632.95],
        [-8530.89, -151.67, 10625.76, -8535.22, -153.19, 10625.99, -8534.43, -153.03, 10632.95],
        [-8534.43, -153.03, 10632.95, -8535.22, -153.19, 10625.99, -8535.65, -153.46, 10633],
        [-8535.22, -153.19, 10625.99, -8535.97, -153.46, 10626.03, -8535.65, -153.46, 10633]
      ]
    }],
    outline: [[-8533.67, 10633.24], [-8543.51, 10634.15], [-8542.68, 10643.12], [-8532.04, 10642.13], [-8532.12, 10641.2], [-8523.18, 10640.54], [-8523.66, 10634.09], [-8525.03, 10634.19], [-8525.42, 10625.38], [-8530.9, 10625.63], [-8535.22, 10625.99], [-8534.94, 10632.22], [-8533.72, 10632.17]],
    doors: [
      { on: [[-8525.01, 10634.64], [-8525.42, 10625.38]], s: 4.63, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-8542.68, 10643.12], [-8532.04, 10642.13]], s: 2.67, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8542.68, 10643.12], [-8532.04, 10642.13]], s: 8.01, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-8529.51, 10628.59, -150.01]]
  },
  {
    // A farmhouse at Unterer Schluochtweg 4 (two storeys in the register) under a saddle roof (ridge -152.0; batch 0 of
    // 11/1696/913, 183 m²), its house and its barn under one roof by its size. No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): a whitewashed ground floor under dark logs, green shutters and a
    // carved balcony are guessed after the houses along the Oberer and the Unterer Schluochtweg at the east end of the
    // village (chalets of the 1980s among older farmhouses).
    id: 'w314818113', name: 'the farmhouse at Unterer Schluochtweg 4',
    exclude: [{ x: -8508.5, z: 10628.3, r: 3 }],
    floor: -165.76, storey: 2.65, base: -166.81, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -157.81, colour: C.logs },
    parts: [
      { ring: [[-8506.99, 10619.1], [-8515.72, 10620.7], [-8512.39, 10637.58], [-8501.32, 10635.39], [-8503.02, 10626.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8506.57, -152, 10637.45, -8506.76, -152, 10636.47, -8513.18, -155.42, 10638.75],
        [-8506.76, -152, 10636.47, -8510.08, -152, 10619.66, -8513.18, -155.42, 10638.75],
        [-8513.18, -155.42, 10638.75, -8510.08, -152, 10619.66, -8516.9, -155.42, 10619.89],
        [-8516.9, -155.42, 10619.89, -8510.08, -152, 10619.66, -8510.27, -152, 10618.68],
        [-8510.27, -152, 10618.68, -8510.08, -152, 10619.66, -8506.44, -154.04, 10617.98],
        [-8506.44, -154.04, 10617.98, -8510.08, -152, 10619.66, -8502.06, -155.42, 10626.47],
        [-8510.08, -152, 10619.66, -8506.76, -152, 10636.47, -8502.06, -155.42, 10626.47],
        [-8502.06, -155.42, 10626.47, -8506.76, -152, 10636.47, -8500.14, -155.42, 10636.18],
        [-8506.76, -152, 10636.47, -8506.57, -152, 10637.45, -8500.14, -155.42, 10636.18]
      ]
    }],
    outline: [[-8506.99, 10619.1], [-8515.72, 10620.7], [-8512.39, 10637.58], [-8501.32, 10635.39], [-8503.02, 10626.8]],
    balconies: [
      { on: [[-8512.39, 10637.58], [-8501.32, 10635.39]], s0: 0.5, s1: 10.75, floors: [-163.11, -160.46, -157.81], depth: 1.1, rail: 'carved' },
      { on: [[-8512.39, 10637.58], [-8501.32, 10635.39]], s0: 4.5, s1: 7, floors: [-155.16], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8512.39, 10637.58], [-8501.32, 10635.39]], s: 5.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8506.98, 10630.71, -151.1]]
  },
  {
    // A house of 1986 at Unterer Schluochtweg 2 (three storeys in the register) under a saddle roof (ridge -151.4; batch 1
    // of 11/1696/913, 191 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under larch boards, brown shutters and timber balconies to the valley are guessed after the
    // houses along the Oberer and the Unterer Schluochtweg at the east end of the village (chalets of the 1980s among
    // older farmhouses).
    id: 'w314818114', name: 'the house at Unterer Schluochtweg 2',
    exclude: [{ x: -8490.1, z: 10617.4, r: 3 }],
    floor: -164.84, storey: 3.3, base: -165.89, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -158.24, colour: C.larch },
    parts: [
      { ring: [[-8482.09, 10624.27], [-8488.21, 10607.1], [-8498.1, 10610.63], [-8491.94, 10627.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8494.26, -151.38, 10621.31, -8484.4, -151.38, 10617.79, -8487.76, -154.8, 10606.14],
        [-8487.76, -154.8, 10606.14, -8484.4, -151.38, 10617.79, -8483.69, -151.38, 10617.54],
        [-8483.69, -151.38, 10617.54, -8484.4, -151.38, 10617.79, -8481.13, -153.48, 10624.73],
        [-8481.13, -153.48, 10624.73, -8484.4, -151.38, 10617.79, -8492.39, -153.48, 10628.74],
        [-8484.4, -151.38, 10617.79, -8494.26, -151.38, 10621.31, -8492.39, -153.48, 10628.74],
        [-8492.39, -153.48, 10628.74, -8494.26, -151.38, 10621.31, -8494.97, -151.38, 10621.56],
        [-8494.97, -151.38, 10621.56, -8494.26, -151.38, 10621.31, -8499.06, -154.8, 10610.17],
        [-8494.26, -151.38, 10621.31, -8487.76, -154.8, 10606.14, -8499.06, -154.8, 10610.17]
      ]
    }],
    outline: [[-8482.09, 10624.27], [-8488.21, 10607.1], [-8498.1, 10610.63], [-8491.94, 10627.78]],
    balconies: [
      { on: [[-8482.09, 10624.27], [-8488.21, 10607.1]], s0: 0.5, s1: 12.75, floors: [-161.54], depth: 1.3, rail: 'timber' },
      { on: [[-8482.09, 10624.27], [-8488.21, 10607.1]], s0: 0.5, s1: 17.5, floors: [-158.24], depth: 1.3, rail: 'timber' },
      { on: [[-8482.09, 10624.27], [-8488.21, 10607.1]], s0: 3, s1: 10.75, floors: [-154.94], depth: 1.3, rail: 'timber' },
      { on: [[-8491.94, 10627.78], [-8482.09, 10624.27]], s0: 0.5, s1: 9.75, floors: [-161.54, -158.24], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8491.94, 10627.78], [-8482.09, 10624.27]], s: 5.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8487.94, 10618.1, -150.48]]
  },
  {
    // A barn east of the house at Aussergasse 13 (OpenStreetMap's w1531577872, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 11 of 11/1694/912, 31 m², ridge -99.9). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old houses of the Aussergasse, the village lane above the Hauptstrasse (Walser houses
    // of whitewashed stone and dark logs, about 1450 m). Its west wall stands 0.5 m in from the survey's, under the eaves,
    // so that the slot between it and the house is not one a player sticks in.
    id: 'w1531577872', name: 'the barn east of Aussergasse 13',
    exclude: [{ x: -8834.3, z: 10693.2, r: 3 }],
    floor: -111.78, storey: 2.65, base: -112.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -109.13, colour: C.barn },
    winUpTo: -109.13,
    parts: [
      { ring: [[-8830.53, 10694.5], [-8833.83, 10689.32], [-8837.71, 10691.79], [-8834.42, 10696.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8832.38, -99.91, 10696.26, -8832.65, -99.91, 10695.84, -8834.99, -101.38, 10697.92],
        [-8832.65, -99.91, 10695.84, -8835.94, -99.9, 10690.66, -8834.99, -101.38, 10697.92],
        [-8834.99, -101.38, 10697.92, -8835.94, -99.9, 10690.66, -8838.82, -101.38, 10691.9],
        [-8838.82, -101.38, 10691.9, -8835.94, -99.9, 10690.66, -8836.21, -99.9, 10690.24],
        [-8836.21, -99.9, 10690.24, -8835.94, -99.9, 10690.66, -8833.67, -101.38, 10688.63],
        [-8833.67, -101.38, 10688.63, -8835.94, -99.9, 10690.66, -8829.84, -101.38, 10694.65],
        [-8835.94, -99.9, 10690.66, -8832.65, -99.91, 10695.84, -8829.84, -101.38, 10694.65],
        [-8832.65, -99.91, 10695.84, -8832.38, -99.91, 10696.26, -8829.84, -101.38, 10694.65]
      ]
    }],
    outline: [[-8830.53, 10694.5], [-8833.83, 10689.32], [-8837.71, 10691.79], [-8834.42, 10696.96]],
    doors: [
      { on: [[-8833.83, 10689.32], [-8837.71, 10691.79]], s: 2.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8830.53, 10694.5], [-8833.83, 10689.32]], s: 3.07, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed east of the house at Hauptstrasse 21 (OpenStreetMap's w314275521, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 3 of 11/1694/911, 16 m², ridge -158.6). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // door are guessed after the houses along Wiesen's Hauptstrasse (old village houses, chalets and houses of flats of
    // the 1960s–80s).
    id: 'w314275521', name: 'the shed below Hauptstrasse 21',
    exclude: [{ x: -8786.1, z: 10831.5, r: 3 }],
    floor: -165.8, storey: 2.87, base: -166.85, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -162.93, colour: C.barn },
    winUpTo: -162.93,
    parts: [
      { ring: [[-8782.92, 10831.17], [-8784.51, 10828.76], [-8789.28, 10831.92], [-8787.69, 10834.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8787.05, -158.62, 10830.44, -8785.45, -158.62, 10832.85, -8782.23, -159.87, 10831.31],
        [-8782.23, -159.87, 10831.31, -8785.45, -158.62, 10832.85, -8785.18, -158.62, 10833.26],
        [-8785.18, -158.62, 10833.26, -8785.45, -158.62, 10832.85, -8787.83, -159.87, 10835.02],
        [-8787.83, -159.87, 10835.02, -8785.45, -158.62, 10832.85, -8789.98, -159.87, 10831.77],
        [-8785.45, -158.62, 10832.85, -8787.05, -158.62, 10830.44, -8789.98, -159.87, 10831.77],
        [-8789.98, -159.87, 10831.77, -8787.05, -158.62, 10830.44, -8787.32, -158.62, 10830.02],
        [-8787.32, -158.62, 10830.02, -8787.05, -158.62, 10830.44, -8784.37, -159.87, 10828.07],
        [-8787.05, -158.62, 10830.44, -8782.23, -159.87, 10831.31, -8784.37, -159.87, 10828.07]
      ]
    }],
    outline: [[-8782.92, 10831.17], [-8784.51, 10828.76], [-8789.28, 10831.92], [-8787.69, 10834.32]],
    doors: [
      { on: [[-8787.69, 10834.32], [-8782.92, 10831.17]], s: 2.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed north-west of the barn at Büdemjiweg 11.1 (OpenStreetMap's w314277429, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 1 of 11/1695/908, 19 m², ridge -299.1). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // door are guessed after the barns and stables in the meadows below the village along the Rütiweg and the Büdemjiweg
    // (about 1230–1330 m).
    id: 'w314277429', name: 'the shed by the barn at Büdemjiweg 11.1',
    exclude: [{ x: -8670, z: 11119.8, r: 3 }],
    floor: -307.15, storey: 3.25, base: -308.2, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -303.9, colour: C.barn },
    winUpTo: -303.9,
    parts: [
      { ring: [[-8669.48, 11123.01], [-8666.93, 11120.58], [-8670.64, 11116.7], [-8673.19, 11119.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8668.32, -299.08, 11118.04, -8668.86, -299.08, 11118.56, -8665.87, -300.48, 11120.6],
        [-8668.86, -299.08, 11118.56, -8671.41, -299.08, 11121, -8665.87, -300.48, 11120.6],
        [-8665.87, -300.48, 11120.6, -8671.41, -299.08, 11121, -8669.51, -300.48, 11124.07],
        [-8669.51, -300.48, 11124.07, -8671.41, -299.08, 11121, -8671.95, -299.08, 11121.51],
        [-8671.95, -299.08, 11121.51, -8671.41, -299.08, 11121, -8674.25, -300.63, 11119.11],
        [-8674.25, -300.63, 11119.11, -8671.41, -299.08, 11121, -8670.62, -300.63, 11115.64],
        [-8671.41, -299.08, 11121, -8668.86, -299.08, 11118.56, -8670.62, -300.63, 11115.64],
        [-8668.86, -299.08, 11118.56, -8668.32, -299.08, 11118.04, -8670.62, -300.63, 11115.64]
      ]
    }],
    outline: [[-8669.48, 11123.01], [-8666.93, 11120.58], [-8670.64, 11116.7], [-8673.19, 11119.13]],
    doors: [
      { on: [[-8670.64, 11116.7], [-8673.19, 11119.13]], s: 1.76, w: 2.62, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A flat-roofed garage against the west wall of the house at Oberer Schluochtweg 20 (OpenStreetMap's w1531561363, in
    // no list of the round (under 50 m² there), its streamed volume would stand as a blank box: batch 22 of 11/1695/913,
    // 56 m², its roof at -137.3). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render, a dark eaves slab and two garage doors are guessed.
    id: 'w1531561363', name: 'the garage by Oberer Schluochtweg 20',
    exclude: [{ x: -8663.3, z: 10634.4, r: 3 }],
    floor: -142.6, storey: 2.65, base: -143.65, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -139.95,
    parts: [
      { ring: [[-8657.99, 10632.81], [-8662.57, 10628.99], [-8668.66, 10635.96], [-8664.17, 10639.89]], top: -137.33 }
    ],
    roofs: [],
    outline: [[-8657.99, 10632.81], [-8662.57, 10628.99], [-8668.66, 10635.96], [-8664.17, 10639.89]],
    cornice: { out: 0.2, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-8664.17, 10639.89], [-8657.99, 10632.81]], s: 2.35, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8664.17, 10639.89], [-8657.99, 10632.81]], s: 7.05, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A shed 20 m east of the barn at Büdemjiweg 4.1 (no OpenStreetMap building; its streamed volume would stand as a
    // blank box: batch 0 of 11/1695/907, 24 m²), the survey's flat block (top -317.6) under a saddle roof of its height.
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards
    // over a rubble foot and a door are guessed after the barns and stables in the meadows below the village along the
    // Rütiweg and the Büdemjiweg (about 1230–1330 m).
    id: null, name: 'the shed east of the barn at Büdemjiweg 4.1',
    exclude: [{ x: -8687.6, z: 11244.9, r: 3 }],
    floor: -323.31, storey: 3.3, base: -324.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -320.01, colour: C.greyLogs },
    winUpTo: -320.01,
    parts: [
      { ring: [[-8684.84, 11242.58], [-8690.81, 11243.25], [-8690.36, 11247.23], [-8684.39, 11246.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8683.95, -319.05, 11246.91, -8690.71, -319.05, 11247.67, -8690.98, -317.61, 11245.28],
        [-8683.95, -319.05, 11246.91, -8690.98, -317.61, 11245.28, -8684.22, -317.61, 11244.52],
        [-8691.25, -319.05, 11242.89, -8684.49, -319.05, 11242.14, -8684.22, -317.61, 11244.52],
        [-8691.25, -319.05, 11242.89, -8684.22, -317.61, 11244.52, -8690.98, -317.61, 11245.28]
      ]
    }],
    outline: [[-8684.84, 11242.58], [-8690.81, 11243.25], [-8690.36, 11247.23], [-8684.39, 11246.55]],
    doors: [
      { on: [[-8690.81, 11243.25], [-8690.36, 11247.23]], s: 2, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8690.36, 11247.23], [-8684.39, 11246.55]], s: 3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('aussergasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  aussergasse: [-8720, -112, 10700, -8790, -108, 10650],
  hauptstrasse: [-8760, -132, 10765, -8810, -120, 10720],
  schluochtweg: [-8550, -140, 10690, -8530, -155, 10630],
  ruetiweg: [-8760, -262, 11100, -8780, -238, 11040]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
