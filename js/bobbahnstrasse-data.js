// The small houses on the west slope between Davos Platz and Dorf (js/bobbahnstrasse.js): up the Schatzalpstrasse, along
// the Platzstrasse, the Guggerbachstrasse, the Promenade, the Scalettastrasse, the Rossweidstrasse, the Richtstattweg and
// the Bobbahnstrasse: the last of the quarter's generic buildings, garages, annexes, small villas and chalets, a few
// houses of flats on small footprints, three small houses OpenStreetMap lacks, a car park and the mouth of an underground
// garage, by hand in one module, each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared by
// the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary's street views (CC BY-SA, 2013–2016) along the Guggerbachstrasse, the Scalettastrasse, the
// Talstrasse, Am Kurpark, the Bobbahnstrasse and the Horlaubenstrasse, and a web search for each named house (one per
// house or pair). Matched are the house Prasec and the chalet Am Kurpark 2 (sure), the Kleines Haus Semadeni, the garage
// under the car park on the Obere Strasse, the house at Guggerbachstrasse 4, the Gentiana, Bobbahnstrasse 13, the
// Rossweid at Bobbahnstrasse 5 and the Capricorn (fairly sure), the Guardamunt and the Rossweid at Bobbahnstrasse 9
// (fairly unsure). The other looks are guessed after the quarter's style; each house's note says which.
// The quarter: villas and cure houses of about 1900 up the Schatzalpstrasse under hipped or flat roofs, chalets of the
// 1950s–80s along the Bobbahnstrasse and the Richtstattweg with dark timber top storeys, small blocks of flats with
// balconies to the valley, garages. Left out: the shed over the Schatzalpbahn's track below its valley station
// (w1529973407, Obere Strasse 49a), whose volume js/bergbahnen.js carves for the funicular's hall: it stays streamed.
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
  concrete: [0.3, 0.29, 0.27],
  paleYellow: [0.6, 0.52, 0.27], blush: [0.6, 0.5, 0.45], paleCream: [0.6, 0.55, 0.42], salmon: [0.6, 0.45, 0.37], greige: [0.47, 0.45, 0.4],
  orange: [0.58, 0.3, 0.15]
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
    // The house Guardamunt (Schatzalpstrasse 20, two storeys over a basement on the steep slope up to the Schatzalp) under
    // a hipped roof (ridge 52.5, eaves 49.9–50.3; batch 2 of 11/1743/1010). A web search for its name found a photograph
    // of a villa in the snowy woods, cream render, green shutters, a dark hipped roof (fairly unsure: no name shows, but a
    // villa of its size and roof up there): its look is taken from it; the sides it does not show are guessed.
    id: 'w127653822', name: 'the house Guardamunt',
    exclude: [{ x: -788.3, z: -130.7, r: 3 }],
    floor: 41.1, storey: 2.94, base: 40.05, colour: C.paleCream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-781.36, -129.48], [-785.22, -137.04], [-795.29, -131.9], [-791.44, -124.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-785.62, 52.55, -127.31, -789.47, 52.55, -134.87, -796.64, 49.94, -132.34],
        [-796.64, 49.94, -132.34, -789.47, 52.55, -134.87, -789.93, 52.55, -135.77],
        [-789.93, 52.55, -135.77, -789.47, 52.55, -134.87, -784.79, 50.32, -138.39],
        [-789.47, 52.55, -134.87, -785.62, 52.55, -127.31, -784.79, 50.32, -138.39],
        [-784.79, 50.32, -138.39, -785.62, 52.55, -127.31, -780.02, 50.32, -129.04],
        [-780.02, 50.32, -129.04, -785.62, 52.55, -127.31, -785.16, 52.55, -126.42],
        [-785.16, 52.55, -126.42, -785.62, 52.55, -127.31, -791.87, 49.94, -123],
        [-785.62, 52.55, -127.31, -796.64, 49.94, -132.34, -791.87, 49.94, -123]
      ]
    }],
    outline: [[-781.36, -129.48], [-785.22, -137.04], [-795.29, -131.9], [-791.44, -124.34]],
    doors: [
      { on: [[-791.44, -124.34], [-781.36, -129.48]], s: 5.66, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-789.06, -132.09, 53.45]]
  },
  {
    // The houses Silvapina (Schatzalpstrasse 9 and 9a, three storeys down the slope) under one saddle roof (ridge 47.2,
    // eaves 45.1; batch 18 of 11/1744/1010, holding both halves OpenStreetMap draws apart), with the two small annexes at
    // its gable ends (w1529974857 on the west, w1529974856 on the east; batches 6 of 11/1743/1010 and 8 of 11/1744/1010,
    // which no other module takes). A web search for the name found only the chalets of that name in Klosters: white
    // render, dark logs on the top storey and gables, brown shutters, timber balconies to the valley and a brown roof are
    // guessed.
    id: 'w1529974858', name: 'the houses Silvapina',
    exclude: [{ x: -764.4, z: -116.4, r: 3 }, { x: -771.2, z: -113.2, r: 3 }, { x: -755.9, z: -115.7, r: 3 }],
    floor: 32.77, storey: 3.09, base: 31.72, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w127653823', 'w1529974857', 'w1529974856'],
    timber: { from: 42.04, colour: C.logs },
    parts: [
      { ring: [[-769.7, -111.09], [-771.32, -119.09], [-759.11, -121.56], [-757.49, -113.56]], roof: 0 },
      { ring: [[-770.66, -115.81], [-773.67, -115.2], [-772.76, -110.68], [-769.74, -111.29]], roof: 1 },
      { ring: [[-758.26, -117.35], [-754.57, -118.1], [-753.75, -114.06], [-758.02, -113.2]], roof: 2 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-757.33, 47.21, -117.79, -758.31, 47.21, -117.59, -756.31, 45.07, -112.78],
        [-756.31, 45.07, -112.78, -758.31, 47.21, -117.59, -770.49, 45.07, -109.92],
        [-758.31, 47.21, -117.59, -770.52, 47.21, -115.13, -770.49, 45.07, -109.92],
        [-770.49, 45.07, -109.92, -770.52, 47.21, -115.13, -771.5, 47.21, -114.93],
        [-771.5, 47.21, -114.93, -770.52, 47.21, -115.13, -772.5, 45.09, -119.87],
        [-770.52, 47.21, -115.13, -758.31, 47.21, -117.59, -772.5, 45.09, -119.87],
        [-772.5, 45.09, -119.87, -758.31, 47.21, -117.59, -758.32, 45.09, -122.73],
        [-758.31, 47.21, -117.59, -757.33, 47.21, -117.79, -758.32, 45.09, -122.73]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-773.8, 42.77, -112.06, -773.07, 42.77, -112.2, -774.56, 41.84, -115.79],
        [-770.81, 41.84, -116.55, -774.56, 41.84, -115.79, -770.66, 42.02, -115.81],
        [-774.56, 41.84, -115.79, -773.07, 42.77, -112.2, -770.66, 42.02, -115.81],
        [-770.66, 42.02, -115.81, -773.07, 42.77, -112.2, -770.05, 42.77, -112.81],
        [-770.05, 42.77, -112.81, -773.07, 42.77, -112.2, -769.74, 42.14, -111.29],
        [-768.06, 42.06, -111.43, -769.7, 42.06, -111.09, -767.95, 41.84, -110.89],
        [-767.95, 41.84, -110.89, -769.7, 42.06, -111.09, -773.35, 41.84, -109.8],
        [-769.7, 42.06, -111.09, -769.74, 42.14, -111.29, -773.35, 41.84, -109.8],
        [-769.74, 42.14, -111.29, -773.07, 42.77, -112.2, -773.35, 41.84, -109.8],
        [-773.07, 42.77, -112.2, -773.8, 42.77, -112.06, -773.35, 41.84, -109.8]
      ]
    }, {
      skin: 'brown',
      tris: [
        [-753.94, 44.27, -116.26, -754.18, 44.27, -116.21, -753.46, 43.55, -113.86],
        [-758.31, 43.7, -113.39, -758.21, 43.55, -112.9, -758.07, 43.7, -113.44],
        [-758.07, 43.7, -113.44, -758.21, 43.55, -112.9, -757.49, 43.7, -113.56],
        [-758.21, 43.55, -112.9, -753.46, 43.55, -113.86, -757.49, 43.7, -113.56],
        [-753.46, 43.55, -113.86, -754.18, 44.27, -116.21, -757.49, 43.7, -113.56],
        [-757.49, 43.7, -113.56, -754.18, 44.27, -116.21, -757.88, 44.27, -115.46],
        [-757.88, 44.27, -115.46, -754.18, 44.27, -116.21, -758.26, 43.59, -117.35],
        [-758.31, 43.5, -117.6, -758.26, 43.59, -117.35, -754.37, 43.5, -118.39],
        [-758.26, 43.59, -117.35, -754.18, 44.27, -116.21, -754.37, 43.5, -118.39],
        [-754.18, 44.27, -116.21, -753.94, 44.27, -116.26, -754.37, 43.5, -118.39]
      ]
    }],
    outline: [[-758.26, -117.35], [-759.11, -121.56], [-771.32, -119.09], [-770.66, -115.81], [-773.67, -115.2], [-772.76, -110.68], [-769.74, -111.29], [-769.7, -111.09], [-758.03, -113.45], [-758.02, -113.2], [-753.75, -114.06], [-754.57, -118.1]],
    balconies: [
      { on: [[-769.7, -111.09], [-757.49, -113.56]], s0: 0.5, s1: 8.25, floors: [35.86], depth: 1.3, rail: 'timber' },
      { on: [[-769.7, -111.09], [-757.49, -113.56]], s0: 0.5, s1: 11.75, floors: [38.95, 42.04], depth: 1.3, rail: 'timber' },
      { on: [[-758.02, -113.2], [-753.75, -114.06]], s0: 0.5, s1: 3.75, floors: [38.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-754.57, -118.1], [-758.26, -117.35]], s: 1.88, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-772.31, -111.44, 43.67]]
  },
  {
    // The house Primula (Schatzalpstrasse 1, three storeys down the slope) under a saddle roof (ridge 30.1, eaves 27.2;
    // batch 5 of 11/1744/1010) with a flat-roofed annex on its north (24.7; batch 2), a terrace on top. A web search for
    // its name found only hotels of that name elsewhere: pale pink render, green shutters and a dark roof are guessed.
    id: 'w127653817', name: 'the house Primula on the Schatzalpstrasse',
    exclude: [{ x: -766.7, z: -89.1, r: 3 }, { x: -766, z: -84, r: 3 }],
    floor: 18.69, storey: 2.87, base: 17.64, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-760.79, -85.95], [-761.8, -93.63], [-772.73, -92.19], [-771.71, -84.5]], roof: 0 },
      { ring: [[-770.56, -82.16], [-761.23, -83.4], [-761.56, -85.84], [-770.88, -84.61]], top: 24.73, railing: [0.45, 0.46, 0.46] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-759.66, 27.22, -85.09, -766.23, 30.12, -85.23, -766.1, 30.12, -84.23],
        [-766.1, 30.12, -84.23, -766.23, 30.12, -85.23, -772.57, 27.41, -83.38],
        [-766.23, 30.12, -85.23, -767.25, 30.12, -92.91, -772.57, 27.41, -83.38],
        [-772.57, 27.41, -83.38, -767.25, 30.12, -92.91, -773.85, 27.41, -93.05],
        [-773.85, 27.41, -93.05, -767.25, 30.12, -92.91, -767.38, 30.12, -93.9],
        [-767.38, 30.12, -93.9, -767.25, 30.12, -92.91, -760.94, 27.22, -94.75],
        [-767.25, 30.12, -92.91, -766.23, 30.12, -85.23, -760.94, 27.22, -94.75],
        [-766.23, 30.12, -85.23, -759.66, 27.22, -85.09, -760.94, 27.22, -94.75]
      ]
    }],
    outline: [[-760.79, -85.95], [-761.8, -93.63], [-772.73, -92.19], [-771.71, -84.5], [-770.88, -84.61], [-770.56, -82.16], [-761.23, -83.4], [-761.56, -85.84]],
    doors: [
      { on: [[-770.56, -82.16], [-761.23, -83.4]], s: 4.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-765.66, -87.73, 31.02]]
  },
  {
    // Three small houses in a row by the Platzstrasse under flat roofs of three heights, one batch of the survey (batch 8
    // of 11/1744/1008): the house of 1919 at Platzstrasse 9 on the south (w123385327, 17.5), the middle one (w123385337,
    // 22.8) and the one on the north (w123385332, 20.1). No photograph found: cream, ochre and broken white render, green
    // shutters and dark eaves are guessed.
    id: 'w123385337', name: 'the three houses on the Platzstrasse',
    exclude: [{ x: -753.7, z: 178, r: 3 }],
    floor: 11.28, storey: 2.95, base: 10.23, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w123385332', 'w123385327'],
    parts: [
      { ring: [[-752.24, 159.65], [-758.1, 172.4], [-750.41, 175.63], [-744.66, 163.14]], top: 17.49, colour: C.cream },
      { ring: [[-761.31, 184.84], [-762.7, 195.42], [-755.78, 196.46], [-754.27, 184.94], [-755.29, 187.37]], top: 20.05, colour: C.offWhite },
      { ring: [[-762.24, 184.45], [-755.29, 187.37], [-750.36, 175.66], [-759.07, 171.99], [-761.5, 177.76]], top: 22.77 }
    ],
    roofs: [],
    outline: [[-752.24, 159.65], [-758.1, 172.4], [-759.07, 171.99], [-761.5, 177.76], [-762.24, 184.45], [-761.31, 184.84], [-762.7, 195.42], [-755.78, 196.46], [-754.27, 184.94], [-750.36, 175.66], [-750.41, 175.64], [-744.66, 163.14]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-761.31, 184.84], [-762.7, 195.42]], s: 5.34, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house of flats of 1900 (Schatzalpstrasse 3, three storeys down the slope) under a hipped roof (to 34.0; batch 1 of
    // 11/1744/1010). No photograph found: cream render, green shutters and a dark roof are guessed after the houses of its
    // time.
    id: 'w127653841', name: 'the house at Schatzalpstrasse 3',
    exclude: [{ x: -745, z: -100, r: 3 }],
    floor: 20.58, storey: 2.7, base: 19.53, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-739.02, -101.2], [-739.71, -95.7], [-750.79, -97.09], [-749.9, -104.22], [-740.82, -103.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-745.48, 33.95, -94.91, -745.29, 33.95, -96.4, -752.47, 31.14, -95.79],
        [-752.47, 31.14, -95.79, -745.29, 33.95, -96.4, -751.2, 31.14, -105.89],
        [-745.29, 33.95, -96.4, -744.4, 33.95, -103.53, -751.2, 31.14, -105.89],
        [-751.2, 31.14, -105.89, -744.4, 33.95, -103.53, -744.21, 33.95, -105.02],
        [-740.52, 32.47, -104.18, -740.55, 32.5, -104.56, -741.61, 32.89, -104.05],
        [-740.55, 32.5, -104.56, -744.21, 33.95, -105.02, -741.61, 32.89, -104.05],
        [-741.61, 32.89, -104.05, -744.21, 33.95, -105.02, -741.68, 32.91, -103.98],
        [-744.21, 33.95, -105.02, -744.4, 33.95, -103.53, -741.68, 32.91, -103.98],
        [-741.68, 32.91, -103.98, -744.4, 33.95, -103.53, -740.82, 32.54, -103.08],
        [-744.4, 33.95, -103.53, -745.29, 33.95, -96.4, -740.82, 32.54, -103.08],
        [-740.82, 32.54, -103.08, -745.29, 33.95, -96.4, -739.02, 31.75, -101.21],
        [-739.02, 31.75, -101.21, -745.29, 33.95, -96.4, -738.53, 31.53, -100.7],
        [-737.56, 31.16, -100.76, -738.53, 31.53, -100.7, -738.4, 31.16, -94.03],
        [-738.53, 31.53, -100.7, -745.29, 33.95, -96.4, -738.4, 31.16, -94.03],
        [-745.29, 33.95, -96.4, -745.48, 33.95, -94.91, -738.4, 31.16, -94.03]
      ]
    }],
    outline: [[-739.02, -101.2], [-739.71, -95.7], [-750.79, -97.09], [-749.9, -104.22], [-740.82, -103.08]],
    doors: [
      { on: [[-750.79, -97.09], [-739.71, -95.7]], s: 5.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-744.14, -98.34, 34.85]]
  },
  {
    // The annex of 1962 (Schatzalpstrasse 3a, three storeys down the slope) under a low saddle roof (to 33.8; batch 16 of
    // 11/1744/1010), built against the house at number 3. No photograph found: broken white render, brown shutters and
    // timber balconies to the valley are guessed after the houses of the 1960s.
    id: 'w127653842', name: 'the annex at Schatzalpstrasse 3a',
    exclude: [{ x: -735.3, z: -105, r: 3 }],
    floor: 21.55, storey: 3.3, base: 20.5, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-739.09, -100.66], [-732.88, -101.05], [-732.81, -100], [-728.34, -100.27], [-728.89, -109.4], [-730.53, -109.29], [-730.58, -110.14], [-737.01, -109.76], [-736.95, -108.84], [-740.87, -108.57], [-740.52, -104.18], [-742.04, -104], [-741.99, -103.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-728.61, 33.75, -104.77, -741.68, 33.75, -103.98, -740.82, 33.37, -103.08],
        [-740.82, 33.37, -103.08, -741.68, 33.75, -103.98, -741.99, 33.46, -103.23],
        [-741.68, 33.75, -103.98, -742.03, 33.75, -103.96, -741.99, 33.46, -103.23],
        [-741.99, 33.46, -103.23, -742.03, 33.75, -103.96, -742.5, 33.5, -103.29],
        [-742.5, 33.5, -103.29, -742.03, 33.75, -103.96, -742.53, 33.75, -103.93],
        [-742.53, 33.75, -103.93, -742.03, 33.75, -103.96, -742.56, 33.59, -104.44],
        [-742.03, 33.75, -103.96, -741.68, 33.75, -103.98, -742.56, 33.59, -104.44],
        [-742.56, 33.59, -104.44, -741.68, 33.75, -103.98, -741.05, 33.56, -104.62],
        [-741.68, 33.75, -103.98, -728.61, 33.75, -104.77, -741.05, 33.56, -104.62],
        [-741.41, 32.16, -109.03, -741.05, 33.56, -104.62, -737.48, 32.14, -109.31],
        [-741.05, 33.56, -104.62, -728.61, 33.75, -104.77, -737.48, 32.14, -109.31],
        [-730.11, 31.85, -110.67, -737.54, 31.85, -110.22, -730.06, 32.12, -109.82],
        [-737.54, 31.85, -110.22, -737.48, 32.14, -109.31, -730.06, 32.12, -109.82],
        [-737.48, 32.14, -109.31, -728.61, 33.75, -104.77, -730.06, 32.12, -109.82],
        [-730.06, 32.12, -109.82, -728.61, 33.75, -104.77, -728.42, 32.12, -109.93],
        [-728.42, 32.12, -109.93, -728.61, 33.75, -104.77, -728.11, 33.75, -104.79],
        [-728.11, 33.75, -104.79, -728.61, 33.75, -104.77, -727.81, 31.76, -99.8],
        [-733.28, 31.76, -99.47, -727.81, 31.76, -99.8, -733.35, 32.18, -100.52],
        [-727.81, 31.76, -99.8, -728.61, 33.75, -104.77, -733.35, 32.18, -100.52],
        [-728.61, 33.75, -104.77, -740.82, 33.37, -103.08, -733.35, 32.18, -100.52],
        [-740.82, 33.37, -103.08, -739.02, 32.58, -101.21, -733.35, 32.18, -100.52],
        [-739.02, 32.58, -101.21, -739.09, 32.37, -100.66, -733.35, 32.18, -100.52],
        [-739.09, 32.37, -100.66, -739.15, 32.17, -100.16, -733.35, 32.18, -100.52]
      ]
    }],
    outline: [[-739.09, -100.66], [-732.88, -101.05], [-732.81, -100], [-728.34, -100.27], [-728.89, -109.4], [-730.53, -109.29], [-730.58, -110.14], [-737.01, -109.76], [-736.95, -108.84], [-740.87, -108.57], [-740.52, -104.18], [-742.04, -104], [-741.99, -103.23]],
    balconies: [
      { on: [[-739.09, -100.66], [-732.88, -101.05]], s0: 0.5, s1: 5.5, floors: [24.85, 28.15], depth: 1.3, rail: 'timber' },
      { on: [[-732.81, -100], [-728.34, -100.27]], s0: 0.5, s1: 3.75, floors: [24.85, 28.15], depth: 1.3, rail: 'timber' },
      { on: [[-728.34, -100.27], [-728.89, -109.4]], s0: 0.5, s1: 5.75, floors: [24.85], depth: 1.3, rail: 'timber' },
      { on: [[-728.34, -100.27], [-728.89, -109.4]], s0: 0.5, s1: 8.5, floors: [28.15], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-739.09, -100.66], [-732.88, -101.05]], s: 3.11, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A house (Schatzalpstrasse 7, two storeys over the road, three down the slope) under one flat roof (45.2; batch 4 of
    // 11/1744/1011). No photograph found: white render, brown shutters, timber balconies to the valley and dark eaves are
    // guessed.
    id: 'w127653824', name: 'the house at Schatzalpstrasse 7',
    exclude: [{ x: -734, z: -138.6, r: 3 }],
    floor: 33.8, storey: 2.78, base: 32.75, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-728.63, -142.54], [-732.16, -142.86], [-732.68, -143.64], [-733.84, -143.74], [-734.51, -143.07], [-738.63, -143.45], [-739.46, -134.4], [-729.47, -133.48]], top: 45.23 }
    ],
    roofs: [],
    outline: [[-728.63, -142.54], [-732.16, -142.86], [-732.68, -143.64], [-733.84, -143.74], [-734.51, -143.07], [-738.63, -143.45], [-739.46, -134.4], [-729.47, -133.48]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-739.46, -134.4], [-729.47, -133.48]], s0: 0.5, s1: 9.5, floors: [39.36, 42.14], depth: 1.3, rail: 'timber' },
      { on: [[-729.47, -133.48], [-728.63, -142.54]], s0: 0.5, s1: 8.5, floors: [36.58, 39.36, 42.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-738.63, -143.45], [-739.46, -134.4]], s: 4.54, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Primula at Schatzalpstrasse 5 (two storeys over the road, three down the slope) under one flat roof (35.7;
    // batch 11 of 11/1744/1010). No photograph found: pale pink render (as the Primula at number 1), green shutters,
    // timber balconies to the valley and dark eaves are guessed.
    id: 'w127653825', name: 'the house Primula at Schatzalpstrasse 5',
    exclude: [{ x: -719.1, z: -133.6, r: 3 }],
    floor: 26.31, storey: 3.03, base: 25.26, colour: C.palePink, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-719.76, -125.48], [-719.72, -127.63], [-714.59, -127.55], [-714.37, -141.26], [-723.68, -141.41], [-723.93, -125.55]], top: 35.69 }
    ],
    roofs: [],
    outline: [[-719.76, -125.48], [-719.72, -127.63], [-714.59, -127.55], [-714.37, -141.26], [-723.68, -141.41], [-723.93, -125.55]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-719.72, -127.63], [-714.59, -127.55]], s0: 0.5, s1: 4.5, floors: [29.34, 32.37], depth: 1.3, rail: 'timberWhite' },
      { on: [[-714.59, -127.55], [-714.37, -141.26]], s0: 0.5, s1: 13, floors: [29.34, 32.37], depth: 1.3, rail: 'timberWhite' },
      { on: [[-723.93, -125.55], [-719.76, -125.48]], s0: 0.5, s1: 3.5, floors: [32.37], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-714.59, -127.55], [-714.37, -141.26]], s: 6.86, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The house Piccola (Schatzalpstrasse 2, three storeys) under one flat roof (32.3; batch 19 of 11/1744/1010), its
    // garage with a storey over it on the west (w1529973406, 26.7–27.1; batch 9, which no other module takes). A web
    // search for its name found other houses: salmon render, white shutters, timber balconies to the south, dark eaves and
    // a grey garage are guessed.
    id: 'w127653816', name: 'the house Piccola',
    exclude: [{ x: -716.2, z: -89.6, r: 3 }, { x: -724.2, z: -87.6, r: 3 }],
    floor: 20.62, storey: 2.83, base: 19.57, colour: C.salmon, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    also: ['w1529973406'],
    parts: [
      { ring: [[-712.67, -95.17], [-722.23, -92.35], [-719.76, -83.98], [-710.2, -86.79]], top: 32.26 },
      { ring: [[-719.64, -85.36], [-719.72, -85.6], [-726.29, -88.84], [-728.2, -84.3]], top: 26.74, colour: C.lightGrey },
      { ring: [[-726.29, -88.84], [-719.72, -85.6], [-721.17, -90.55], [-724.57, -90.38]], top: 27.1, colour: C.lightGrey },
      { ring: [[-728.69, -88.26], [-728.2, -84.3], [-726.29, -88.84]], top: 27.1, colour: C.lightGrey }
    ],
    roofs: [],
    outline: [[-712.67, -95.17], [-722.23, -92.35], [-721.69, -90.52], [-724.57, -90.38], [-726.29, -88.84], [-728.69, -88.26], [-728.2, -84.3], [-720.15, -85.3], [-719.76, -83.98], [-710.2, -86.79]],
    cornice: { out: 0.5, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-719.76, -83.98], [-710.2, -86.79]], s0: 0.5, s1: 9.25, floors: [23.45, 26.28, 29.11], depth: 1.3, rail: 'timberWhite' },
      { on: [[-728.2, -84.3], [-719.64, -85.36]], s0: 0.5, s1: 8, floors: [23.45], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-712.67, -95.17], [-722.23, -92.35]], s: 4.98, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-728.69, -88.26], [-728.2, -84.3]], s: 2, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The underground garage of 2019 by Schatzalpstrasse 6: the survey has only its floor's slab (22.1; batches 2 and 5 of
    // 11/1744/1011), 17 m into the slope rising west to 29.6. Built here is its mouth at the low east end, a concrete head
    // round a grey door, the rest under the slope; guessed.
    id: 'w1529973408', name: 'the underground garage at Schatzalpstrasse 6',
    exclude: [{ x: -696.2, z: -154.9, r: 3 }],
    floor: 22.12, storey: 2.73, base: 21.07, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-687.52, -157.61], [-690, -157.64], [-690.06, -151.92], [-687.59, -151.89]], top: 25.15, closed: true }
    ],
    roofs: [],
    outline: [[-687.52, -157.61], [-690, -157.64], [-690.06, -151.92], [-687.59, -151.89]],
    doors: [
      { on: [[-687.59, -151.89], [-687.52, -157.61]], s: 2.86, w: 3, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // The house Gentiana (Promenade 53a, six storeys) under flat roofs (20.5, the stair's head 22.8; batch 4 of
    // 11/1744/1008). A web search for its name found the Restaurant Gentiana's own photographs: pale yellow render, the
    // dark green shop front of the restaurant on the ground floor, windows with green frames over it (fairly sure: the
    // name on the house); the storeys over the photographs' first floor and the back are guessed.
    id: 'w123383543', name: 'the house Gentiana',
    exclude: [{ x: -663.2, z: 88.3, r: 3 }],
    floor: 2.04, storey: 3.03, base: 0.99, colour: C.paleYellow, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-667.47, 84.97], [-669.06, 91.32], [-668.88, 93.86], [-658.26, 96.45], [-657.24, 89.12], [-659.01, 88.83], [-658.12, 81.49], [-665.66, 80.12]], top: 20.49 },
      { ring: [[-663.49, 80.67], [-663.98, 84.22], [-665.48, 84.02], [-665.69, 85.52], [-661.8, 86.05], [-661.12, 80.99]], top: 22.79 }
    ],
    roofs: [],
    outline: [[-667.47, 84.97], [-669.06, 91.32], [-668.88, 93.86], [-658.26, 96.45], [-657.24, 89.12], [-659.01, 88.83], [-658.12, 81.49], [-665.66, 80.12]],
    cornice: { out: 0.6, thick: 0.35, colour: [0.11, 0.06, 0.032] },
    doors: [
      { on: [[-667.47, 84.97], [-669.06, 91.32]], s: 3.27, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ],
    glazing: [
      { on: [[-667.47, 84.97], [-669.06, 91.32]], s0: 0.6, s1: 5.95, y0: 5.83, y1: 4.72 }
    ]
  },
  {
    // The Kleines Haus Semadeni of 1900 (Guggerbachstrasse 1, two storeys and a half down to the Guggerbach) under a flat
    // roof (3.8; batch 1 of 11/1745/1009), with the low house south-east of it which OpenStreetMap draws apart
    // (w1529620013, −0.7) in the same batch. Mapillary's two street views of 2013 from the west up the Guggerbachstrasse
    // show it on the left beyond the lane (fairly sure: its bearing and its flat roof): white render, plain windows
    // without shutters and a thin pale eaves; the low house and the back are guessed.
    id: 'w225913302', name: 'the Kleines Haus Semadeni',
    exclude: [{ x: -575.2, z: 30.2, r: 3 }],
    floor: -6.4, storey: 3.3, base: -7.45, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w1529620013'],
    parts: [
      { ring: [[-569.71, 29.32], [-567.96, 25.09], [-574.37, 22.45], [-576.11, 26.68]], top: -0.7, colour: C.greige },
      { ring: [[-580.26, 25.76], [-582.63, 31.52], [-580.51, 32.39], [-581.28, 34.26], [-572.22, 38], [-568.79, 29.7], [-578.1, 25.86], [-578.38, 26.54]], top: 3.83 }
    ],
    roofs: [],
    outline: [[-580.26, 25.76], [-582.63, 31.52], [-580.51, 32.39], [-581.28, 34.26], [-572.22, 38], [-568.79, 29.7], [-569.71, 29.32], [-567.96, 25.09], [-574.37, 22.45], [-576.11, 26.68], [-578.1, 25.86], [-578.38, 26.54]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-572.22, 38], [-568.79, 29.7]], s: 4.49, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A building without an address under the yellow block on the Promenade (w1529540820): a storey of garages and stores
    // in the slope, its flat roof (4.1; batch 16 of 11/1745/1012) a car park level with the lane above. Mapillary's street
    // views of 2013 from the south-west show the cars parked on it behind a metal railing and its pale yellow wall with
    // brown shutters (fairly sure: their bearing and the deck); the garage doors on its low side are guessed.
    id: 'w1529540820', name: 'the garage under the car park at the Obere Strasse',
    exclude: [{ x: -535.7, z: -261.5, r: 3 }],
    floor: -2.77, storey: 3.28, base: -3.82, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-542.74, -261.89], [-535.53, -255.2], [-531.75, -259.27], [-531.86, -262.42], [-528.69, -265.11], [-531.81, -268.02], [-542.5, -262.14]], top: 4.1, railing: [0.45, 0.46, 0.46] }
    ],
    roofs: [],
    outline: [[-542.74, -261.89], [-535.53, -255.2], [-531.75, -259.27], [-531.86, -262.42], [-528.69, -265.11], [-531.81, -268.02], [-542.5, -262.14]],
    doors: [
      { on: [[-542.74, -261.89], [-535.53, -255.2]], s: 2.46, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[-542.74, -261.89], [-535.53, -255.2]], s: 7.38, w: 2.6, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A small house of 1984 (Guggerbachstrasse 2c, two storeys) under a saddle roof (ridge −4.8, eaves −6.4; batch 6 of
    // 11/1745/1008). No photograph found: white render, larch boards on its top storey and gables, green shutters and a
    // brown roof are guessed.
    id: 'w965238324', name: 'the small house at Guggerbachstrasse 2c',
    exclude: [{ x: -521.9, z: 159.9, r: 3 }],
    floor: -12.77, storey: 3.16, base: -13.82, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -9.61, colour: C.larch },
    parts: [
      { ring: [[-524.99, 163.7], [-517.48, 160.13], [-519.11, 156.71], [-521.49, 155.94], [-525.86, 158.02], [-526.62, 160.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-523.73, -4.76, 157.01, -521.36, -4.76, 161.98, -518.39, -6.38, 155.89],
        [-518.39, -6.38, 155.89, -521.36, -4.76, 161.98, -516.15, -6.38, 160.61],
        [-516.15, -6.38, 160.61, -521.36, -4.76, 161.98, -520.94, -4.76, 162.88],
        [-520.94, -4.76, 162.88, -521.36, -4.76, 161.98, -525.46, -6.42, 165.03],
        [-525.46, -6.42, 165.03, -521.36, -4.76, 161.98, -527.69, -6.42, 160.34],
        [-521.36, -4.76, 161.98, -523.73, -4.76, 157.01, -527.69, -6.42, 160.34],
        [-527.69, -6.42, 160.34, -523.73, -4.76, 157.01, -526.67, -5.68, 157.29],
        [-526.67, -5.68, 157.29, -523.73, -4.76, 157.01, -524.16, -4.76, 156.1],
        [-524.16, -4.76, 156.1, -523.73, -4.76, 157.01, -521.56, -5.64, 154.87],
        [-523.73, -4.76, 157.01, -518.39, -6.38, 155.89, -521.56, -5.64, 154.87]
      ]
    }],
    outline: [[-524.99, 163.7], [-517.48, 160.13], [-519.11, 156.71], [-521.49, 155.94], [-525.86, 158.02], [-526.62, 160.28]],
    doors: [
      { on: [[-521.49, 155.94], [-525.86, 158.02]], s: 2.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house (Guggerbachstrasse 4, two storeys over the lane, three down the slope) under one flat roof (−6.1; batch 15
    // of 11/1745/1008). Mapillary's street views of 2013 from the north show a white house with a flat roof, a pale eaves
    // and a brown double door to the lane on the right of the picture (fairly sure: its bearing); the scaffolded block
    // behind it is its neighbour. The south and the windows down the slope are guessed.
    id: 'w1529628191', name: 'the house at Guggerbachstrasse 4',
    exclude: [{ x: -489.5, z: 103, r: 3 }],
    floor: -16.12, storey: 3.26, base: -17.17, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-494.01, 104.62], [-489.32, 106.24], [-490.6, 108.14], [-488.45, 108.88], [-485.16, 99.33], [-491.44, 97.17]], top: -6.05 }
    ],
    roofs: [],
    outline: [[-494.01, 104.62], [-489.32, 106.24], [-490.6, 108.14], [-488.45, 108.88], [-485.16, 99.33], [-491.44, 97.17]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[-485.16, 99.33], [-491.44, 97.17]], s: 3.32, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[-485.16, 99.33], [-491.44, 97.17]], s: 3.32, w: 2.4, colour: [0.24, 0.13, 0.06], garage: true }
    ]
  },
  {
    // A house of 1887 (Guggerbachstrasse 7, three storeys) under one flat roof (−9.0; batch 2 of 11/1745/1009). No
    // photograph found: ochre render, green shutters, a carved balcony to the south and broad dark eaves are guessed after
    // the houses of its time.
    id: 'w124795001', name: 'the house at Guggerbachstrasse 7',
    exclude: [{ x: -436.7, z: 63.8, r: 3 }],
    floor: -18.15, storey: 2.94, base: -19.2, colour: C.ochre, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-429.57, 63.79], [-439.79, 57.46], [-443.83, 63.97], [-433.61, 70.3]], top: -9.03 }
    ],
    roofs: [],
    outline: [[-429.57, 63.79], [-439.79, 57.46], [-443.83, 63.97], [-433.61, 70.3]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-443.83, 63.97], [-433.61, 70.3]], s0: 0.5, s1: 11.5, floors: [-15.21, -12.27], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[-439.79, 57.46], [-443.83, 63.97]], s: 3.83, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A paved car park (w1529540824; batches 0 and 4 of 11/1747/1012: a slab 0.3 m over the ground). Mapillary's street
    // view of 2014 from the north shows cars parked there; built as a paved deck with a kerb, without walls.
    id: 'w1529540824', name: 'the car park by the Talstrasse',
    exclude: [{ x: -165.6, z: -266.2, r: 3 }],
    floor: -20.33, storey: 2.7, base: -21.38, colour: C.concrete, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    noWalls: true,
    parts: [
      { ring: [[-171.66, -253.36], [-154.35, -274.68], [-159.55, -278.9], [-176.86, -257.58]], top: -20.13, deck: true }
    ],
    roofs: [],
    outline: [[-171.66, -253.36], [-154.35, -274.68], [-159.55, -278.9], [-176.86, -257.58]]
  },
  {
    // A chalet (Am Kurpark 2, two storeys and its gable) under a low saddle roof (ridge −2.3, eaves −4.6; batch 11 of
    // 11/1748/1015). Mapillary's street views of 2015 from the south-west show it right of the white flats with the
    // garages (sure: its bearing and its roof): white render, green shutters, a brown timber gable and eaves; the north
    // side is guessed.
    id: 'w116881266', name: 'the chalet Am Kurpark 2',
    exclude: [{ x: -102.1, z: -588.4, r: 3 }],
    floor: -13.19, storey: 2.79, base: -14.24, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -7.61, colour: C.larch },
    parts: [
      { ring: [[-110.46, -587.88], [-100.21, -592.51], [-100.25, -592.6], [-96.85, -594.13], [-93.7, -587.17], [-97.1, -585.64], [-97.22, -585.89], [-102.85, -583.34], [-103.43, -584.62], [-108.05, -582.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [-97.9, -3.49, -585.58, -95.73, -2.28, -591.67, -99.82, -2.28, -589.82],
        [-99.82, -2.28, -589.82, -95.73, -2.28, -591.67, -100.89, -3.3, -592.2],
        [-101.24, -3.64, -592.97, -100.89, -3.3, -592.2, -96.47, -3.64, -595.12],
        [-100.89, -3.3, -592.2, -95.73, -2.28, -591.67, -96.47, -3.64, -595.12],
        [-96.47, -3.64, -595.12, -95.73, -2.28, -591.67, -95.05, -2.28, -591.98],
        [-95.05, -2.28, -591.98, -95.73, -2.28, -591.67, -92.71, -3.75, -586.8],
        [-95.73, -2.28, -591.67, -97.9, -3.49, -585.58, -92.71, -3.75, -586.8],
        [-97.9, -3.49, -585.58, -97.48, -3.75, -584.64, -92.71, -3.75, -586.8],
        [-97.31, -4.27, -593.92, -97.57, -4.49, -594.52, -100.25, -4.27, -592.6],
        [-97.57, -4.49, -594.52, -111.45, -4.49, -588.25, -100.25, -4.27, -592.6],
        [-100.21, -4.24, -592.51, -100.25, -4.27, -592.6, -100.89, -4.24, -592.2],
        [-100.25, -4.27, -592.6, -111.45, -4.49, -588.25, -100.89, -4.24, -592.2],
        [-100.89, -4.24, -592.2, -101.01, -3.32, -589.13, -99.76, -3.32, -589.7],
        [-99.76, -3.32, -589.7, -101.01, -3.32, -589.13, -97.9, -4.45, -585.58],
        [-97.22, -4.45, -585.89, -97.9, -4.45, -585.58, -97.1, -4.51, -585.64],
        [-96.39, -4.51, -585.96, -97.1, -4.51, -585.64, -96.19, -4.63, -585.52],
        [-97.1, -4.51, -585.64, -97.9, -4.45, -585.58, -96.19, -4.63, -585.52],
        [-96.19, -4.63, -585.52, -97.9, -4.45, -585.58, -103.22, -4.63, -582.35],
        [-103.22, -4.63, -582.35, -97.9, -4.45, -585.58, -104.11, -4.1, -584.31],
        [-97.9, -4.45, -585.58, -101.01, -3.32, -589.13, -104.11, -4.1, -584.31],
        [-104.11, -4.1, -584.31, -101.01, -3.32, -589.13, -105.39, -3.32, -587.15],
        [-101.01, -3.32, -589.13, -100.89, -4.24, -592.2, -105.39, -3.32, -587.15],
        [-100.89, -4.24, -592.2, -111.45, -4.49, -588.25, -105.39, -3.32, -587.15],
        [-111.45, -4.49, -588.25, -109.33, -3.32, -585.37, -105.39, -3.32, -587.15],
        [-105.39, -3.32, -587.15, -109.33, -3.32, -585.37, -104.11, -4.26, -584.31],
        [-103.43, -4.26, -584.62, -104.11, -4.26, -584.31, -103.12, -4.49, -583.94],
        [-103.12, -4.49, -583.94, -104.11, -4.26, -584.31, -108.42, -4.49, -581.55],
        [-104.11, -4.26, -584.31, -109.33, -3.32, -585.37, -108.42, -4.49, -581.55],
        [-108.42, -4.49, -581.55, -109.33, -3.32, -585.37, -110.01, -3.32, -585.07],
        [-109.33, -3.32, -585.37, -111.45, -4.49, -588.25, -110.01, -3.32, -585.07]
      ]
    }],
    steps: [
      [-105.39, -3.32, -587.15, -104.11, -4.26, -584.32, -104.11, -4.1, -584.32],
      [-97.9, -4.45, -585.58, -97.9, -3.48, -585.58, -99.76, -3.32, -589.69],
      [-97.9, -3.48, -585.58, -99.82, -2.28, -589.82, -99.76, -3.32, -589.69],
      [-99.82, -2.28, -589.82, -100.89, -3.3, -592.2, -99.76, -3.32, -589.69],
      [-99.76, -3.32, -589.69, -100.89, -3.3, -592.2, -100.89, -4.24, -592.2]
    ],
    outline: [[-110.46, -587.88], [-100.21, -592.51], [-100.25, -592.6], [-96.85, -594.13], [-93.7, -587.17], [-97.1, -585.64], [-97.22, -585.89], [-102.85, -583.34], [-103.43, -584.62], [-108.05, -582.54]],
    balconies: [
      { on: [[-108.05, -582.54], [-103.43, -584.62]], s0: 0.5, s1: 4.5, floors: [-10.4, -7.61], depth: 1.2, rail: 'timber' },
      { on: [[-102.85, -583.34], [-97.22, -585.89]], s0: 0.5, s1: 5.5, floors: [-10.4, -7.61], depth: 1.2, rail: 'timber' }
    ],
    doors: [
      { on: [[-100.21, -592.51], [-110.46, -587.88]], s: 5.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-97.78, -589.76, -1.38]]
  },
  {
    // The house Prasec of 1971 (Scalettastrasse 4, three storeys down the slope) under flat roofs of 15.5 and 13.5 (batch
    // 11 of 11/1748/1016). Mapillary's street view of 2014 from the north shows it at the corner of the lane: white
    // render, a brown garage door on the north, small windows and flat roofs with a thin pale eaves (sure: its bearing and
    // its two roofs); the south is guessed.
    id: 'w127653789', name: 'the house Prasec',
    exclude: [{ x: -0.2, z: -729.6, r: 3 }],
    floor: 5.15, storey: 3.3, base: 4.1, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[3.15, -729.97], [6.54, -729.87], [6.77, -737.32], [1.57, -737.47], [-3.11, -733], [-3.09, -732.61], [3.19, -732.51]], top: 13.49 },
      { ring: [[-2.04, -721.81], [3.03, -721.74], [3.19, -732.51], [-3.09, -732.61], [-4.03, -731.51], [-4.07, -729.14], [-6.04, -729.17], [-7.25, -728.02], [-7.32, -723.36], [-2.02, -723.28]], top: 15.51 }
    ],
    roofs: [],
    outline: [[-2.04, -721.81], [3.03, -721.74], [3.15, -729.97], [6.54, -729.87], [6.77, -737.32], [1.57, -737.47], [-3.11, -733], [-3.09, -732.61], [-4.03, -731.51], [-4.07, -729.14], [-6.04, -729.17], [-7.25, -728.02], [-7.32, -723.36], [-2.02, -723.28]],
    cornice: { out: 0.4, thick: 0.25, colour: [0.55, 0.55, 0.52] },
    doors: [
      { on: [[1.57, -737.47], [-3.11, -733]], s: 3.24, w: 1.4, colour: [0.2, 0.2, 0.21] },
      { on: [[6.77, -737.32], [1.57, -737.47]], s: 2.6, w: 2.6, colour: [0.24, 0.13, 0.06], garage: true }
    ]
  },
  {
    // The house Favorita of 1927 (Scalettastrasse 11, two storeys and a mansard) under a hipped roof (to 24.3; batch 3 of
    // 11/1749/1016). Mapillary's one view from the east along the Scalettastrasse shows it too far off to read, and a web
    // search for its name found a flat-roofed house of another shape: cream render, brown shutters, a timber balcony to
    // the south and a dark roof are guessed.
    id: 'w127653791', name: 'the house Favorita',
    exclude: [{ x: 82.7, z: -785.9, r: 3 }],
    floor: 12.78, storey: 2.65, base: 11.73, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[76.08, -790.22], [79.73, -790.44], [79.75, -791.04], [80.81, -792.34], [82.4, -792.4], [83.67, -791.44], [83.78, -790.83], [87.36, -791.05], [87.48, -789.15], [88.98, -789.24], [89.28, -784.39], [87.78, -784.3], [87.89, -782.46], [84.4, -782.24], [84.57, -779.43], [80.33, -779.17], [80.13, -782.3], [76.58, -782.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [87.78, 20.79, -784.3, 89.28, 20.46, -784.39, 87.48, 20.79, -789.15],
        [89.28, 20.46, -784.39, 88.98, 20.46, -789.24, 87.48, 20.79, -789.15],
        [87.89, 24.31, -782.46, 87.36, 24.3, -791.05, 84.4, 24.31, -782.24],
        [87.36, 24.3, -791.05, 83.78, 24.3, -790.83, 84.4, 24.31, -782.24],
        [84.57, 24.32, -779.43, 84.4, 24.31, -782.24, 80.33, 24.32, -779.17],
        [80.33, 24.32, -779.17, 84.4, 24.31, -782.24, 80.13, 24.31, -782.3],
        [84.4, 24.31, -782.24, 83.78, 24.3, -790.83, 80.13, 24.31, -782.3],
        [76.58, 24.31, -782.08, 80.13, 24.31, -782.3, 76.08, 24.3, -790.22],
        [76.08, 24.3, -790.22, 80.13, 24.31, -782.3, 79.73, 24.3, -790.44],
        [80.13, 24.31, -782.3, 83.78, 24.3, -790.83, 79.73, 24.3, -790.44],
        [79.75, 24.3, -791.04, 79.73, 24.3, -790.44, 80.81, 24.3, -792.34],
        [80.81, 24.3, -792.34, 79.73, 24.3, -790.44, 82.4, 24.3, -792.4],
        [79.73, 24.3, -790.44, 83.78, 24.3, -790.83, 82.4, 24.3, -792.4],
        [83.78, 24.3, -790.83, 83.71, 24.3, -791.25, 82.4, 24.3, -792.4],
        [83.71, 24.3, -791.25, 83.67, 24.3, -791.44, 82.4, 24.3, -792.4]
      ]
    }],
    outline: [[76.08, -790.22], [79.73, -790.44], [79.75, -791.04], [80.81, -792.34], [82.4, -792.4], [83.67, -791.44], [83.78, -790.83], [87.36, -791.05], [87.48, -789.15], [88.98, -789.24], [89.28, -784.39], [87.78, -784.3], [87.89, -782.46], [84.4, -782.24], [84.57, -779.43], [80.33, -779.17], [80.13, -782.3], [76.58, -782.08]],
    balconies: [
      { on: [[80.33, -779.17], [84.57, -779.43]], s0: 0.5, s1: 3.5, floors: [15.43, 18.08, 20.73], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[87.36, -791.05], [83.78, -790.83]], s: 1.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[84.25, -785.93, 25.22]]
  },
  {
    // A long low building without an address (w127653786): four garages in a row and a storey over them under a low saddle
    // roof (to 13.0; batch 12 of 11/1749/1016). No photograph found: grey render, grey garage doors to the road and a
    // brown roof are guessed.
    id: 'w127653786', name: 'the garages on the Rossweidstrasse',
    exclude: [{ x: 90.9, z: -710, r: 3 }],
    floor: 5.55, storey: 2.74, base: 4.5, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[78.84, -707.84], [78.92, -710.76], [92.12, -710.42], [92.19, -713.17], [102.98, -712.89], [102.83, -707.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [103.42, 11.73, -710.62, 102.92, 11.73, -710.63, 103.32, 13.04, -706.71],
        [102.92, 11.73, -710.63, 92.13, 11.73, -710.91, 103.32, 13.04, -706.71],
        [103.32, 13.04, -706.71, 92.13, 11.73, -710.91, 78.33, 13.04, -707.36],
        [92.13, 11.73, -710.91, 78.43, 11.73, -711.27, 78.33, 13.04, -707.36],
        [102.85, 11.75, -708.05, 103.35, 11.75, -708.04, 102.92, 11.56, -710.63],
        [103.35, 11.75, -708.04, 103.49, 11.36, -713.37, 102.92, 11.56, -710.63],
        [102.92, 11.56, -710.63, 103.49, 11.36, -713.37, 92.13, 11.56, -710.91],
        [92.12, 11.6, -710.42, 92.13, 11.56, -710.91, 91.62, 11.6, -710.43],
        [91.62, 11.6, -710.43, 92.13, 11.56, -710.91, 91.71, 11.36, -713.68],
        [92.13, 11.56, -710.91, 103.49, 11.36, -713.37, 91.71, 11.36, -713.68]
      ]
    }],
    outline: [[78.84, -707.84], [78.92, -710.76], [92.12, -710.42], [92.19, -713.17], [102.98, -712.89], [102.83, -707.22]],
    doors: [
      { on: [[78.84, -707.84], [102.83, -707.22]], s: 3, w: 2.5, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[78.84, -707.84], [102.83, -707.22]], s: 9, w: 2.5, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[78.84, -707.84], [102.83, -707.22]], s: 15, w: 2.5, colour: [0.34, 0.35, 0.36], garage: true },
      { on: [[78.84, -707.84], [102.83, -707.22]], s: 21, w: 2.5, colour: [0.34, 0.35, 0.36], garage: true }
    ]
  },
  {
    // A house (Richtstattweg 5, three storeys) under a saddle roof (ridge 45.4, eaves 41.5; batch 3 of 11/1749/1017). No
    // photograph found: white render, dark logs on its top storey and gables, brown shutters, timber balconies to the
    // south and a brown roof are guessed after the chalets of the street.
    id: 'w127047346', name: 'the house at Richtstattweg 5',
    exclude: [{ x: 140.1, z: -909.8, r: 3 }],
    floor: 30.92, storey: 2.65, base: 29.87, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 38.87, colour: C.logs },
    parts: [
      { ring: [[134.28, -904.64], [134.94, -915.54], [145.91, -914.88], [145.25, -903.98]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [135.13, 45.43, -915.38, 134.98, 44.77, -915.54, 134.5, 45.43, -904.96],
        [134.5, 45.43, -904.96, 134.98, 44.77, -915.54, 134.29, 44.6, -904.74],
        [134.29, 44.6, -904.74, 134.98, 44.77, -915.54, 134.24, 41.51, -916.34],
        [134.98, 44.77, -915.54, 145.47, 44.77, -914.91, 134.24, 41.51, -916.34],
        [134.24, 41.51, -916.34, 145.47, 44.77, -914.91, 146.7, 41.51, -915.58],
        [145.47, 44.77, -914.91, 145.54, 43.67, -908.76, 146.7, 41.51, -915.58],
        [146.7, 41.51, -915.58, 145.54, 43.67, -908.76, 145.95, 41.51, -903.18],
        [145.95, 41.51, -903.18, 145.54, 43.67, -908.76, 145.25, 43.67, -904.09],
        [145.25, 43.67, -904.09, 145.54, 43.67, -908.76, 144.83, 44.97, -904.63],
        [144.83, 44.97, -904.63, 145.54, 43.67, -908.76, 145.22, 45.43, -914.77],
        [145.54, 43.67, -908.76, 145.47, 44.77, -914.91, 145.22, 45.43, -914.77],
        [145.47, 44.77, -914.91, 134.98, 44.77, -915.54, 145.22, 45.43, -914.77],
        [134.98, 44.77, -915.54, 135.13, 45.43, -915.38, 145.22, 45.43, -914.77],
        [134.5, 45.43, -904.96, 134.29, 44.6, -904.74, 144.59, 45.43, -904.35],
        [144.59, 45.43, -904.35, 134.29, 44.6, -904.74, 145, 44.24, -903.99],
        [145.95, 41.51, -903.18, 145, 44.24, -903.99, 133.49, 41.51, -903.94],
        [145, 44.24, -903.99, 134.29, 44.6, -904.74, 133.49, 41.51, -903.94],
        [134.29, 44.6, -904.74, 134.24, 41.51, -916.34, 133.49, 41.51, -903.94],
        [145.22, 41.51, -914.77, 144.59, 41.51, -904.35, 144.83, 41.51, -904.63],
        [144.59, 41.51, -904.35, 144.7, 41.51, -904.25, 144.83, 41.51, -904.63],
        [144.83, 41.51, -904.63, 144.7, 41.51, -904.25, 145.25, 41.51, -904.09],
        [144.7, 41.51, -904.25, 145, 41.51, -903.99, 145.25, 41.51, -904.09],
        [134.28, 41.51, -904.64, 134.94, 41.51, -915.54, 134.24, 41.51, -916.34],
        [134.24, 41.51, -916.34, 134.94, 41.51, -915.54, 146.7, 41.51, -915.58],
        [134.94, 41.51, -915.54, 145.91, 41.51, -914.88, 146.7, 41.51, -915.58],
        [145.91, 41.51, -914.88, 145.25, 41.51, -904.09, 146.7, 41.51, -915.58],
        [146.7, 41.51, -915.58, 145.25, 41.51, -904.09, 145.95, 41.51, -903.18],
        [145.25, 41.51, -904.09, 145, 41.51, -903.99, 145.95, 41.51, -903.18],
        [145.95, 41.51, -903.18, 145, 41.51, -903.99, 133.49, 41.51, -903.94],
        [145, 41.51, -903.99, 134.28, 41.51, -904.64, 133.49, 41.51, -903.94],
        [134.28, 41.51, -904.64, 134.24, 41.51, -916.34, 133.49, 41.51, -903.94],
        [145.22, 45.43, -914.77, 135.13, 45.43, -915.38, 144.59, 45.43, -904.35],
        [135.13, 45.43, -915.38, 134.5, 45.43, -904.96, 144.59, 45.43, -904.35]
      ]
    }],
    steps: [
      [144.7, 41.51, -904.25, 144.59, 45.43, -904.35, 144.76, 41.51, -904.25],
      [144.59, 45.43, -904.35, 145, 44.24, -903.99, 144.76, 41.51, -904.25],
      [144.76, 41.51, -904.25, 145, 44.24, -903.99, 145.05, 41.51, -903.99],
      [145, 41.51, -903.99, 144.7, 41.51, -904.25, 145, 44.24, -903.99],
      [144.7, 41.51, -904.25, 144.59, 41.51, -904.35, 145, 44.24, -903.99],
      [145, 44.24, -903.99, 144.59, 41.51, -904.35, 144.59, 45.43, -904.35],
      [144.59, 45.43, -904.35, 144.59, 41.51, -904.35, 145.22, 45.43, -914.77],
      [144.59, 41.51, -904.35, 145.22, 41.51, -914.77, 145.22, 45.43, -914.77],
      [145.22, 45.43, -914.77, 145.22, 41.51, -914.77, 144.83, 44.97, -904.63],
      [145.22, 41.51, -914.77, 144.83, 41.51, -904.63, 144.83, 44.97, -904.63],
      [144.83, 44.97, -904.63, 144.83, 41.51, -904.63, 145.25, 43.67, -904.09],
      [144.83, 41.51, -904.63, 145.25, 41.51, -904.09, 145.25, 43.67, -904.09]
    ],
    outline: [[134.28, -904.64], [134.94, -915.54], [145.91, -914.88], [145.25, -903.98]],
    balconies: [
      { on: [[134.28, -904.64], [145.25, -903.98]], s0: 0.5, s1: 10.25, floors: [33.57, 36.22, 38.87, 41.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[145.25, -903.98], [145.91, -914.88]], s: 5.46, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[138.86, -907.73, 46.33]]
  },
  {
    // The house Miraselva (Richtstattweg 2, three storeys) under a saddle roof (ridge 40.7, eaves 38.1; batch 2 of
    // 11/1749/1018). A web search for its name found only other chalets: cream render, dark logs on its top storey, green
    // shutters, a carved balcony to the south and a brown roof are guessed.
    id: 'w117012304', name: 'the house Miraselva',
    exclude: [{ x: 174.3, z: -917.2, r: 3 }],
    floor: 29.87, storey: 2.79, base: 28.82, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 35.45, colour: C.logs },
    parts: [
      { ring: [[179.23, -912.11], [178.57, -922.76], [169.4, -922.19], [169.98, -912.96], [172.87, -913.14], [172.96, -911.72]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [168.34, 38.29, -923.12, 174.13, 40.74, -922.48, 174.07, 40.74, -923.48],
        [174.07, 40.74, -923.48, 174.13, 40.74, -922.48, 179.5, 38.12, -923.82],
        [179.5, 38.12, -923.82, 174.13, 40.74, -922.48, 180.29, 38.12, -911.18],
        [174.13, 40.74, -922.48, 174.8, 40.74, -911.83, 180.29, 38.12, -911.18],
        [180.29, 38.12, -911.18, 174.8, 40.74, -911.83, 174.86, 40.74, -910.83],
        [174.86, 40.74, -910.83, 174.8, 40.74, -911.83, 172.02, 39.52, -910.66],
        [172.02, 39.52, -910.66, 174.8, 40.74, -911.83, 171.93, 39.52, -912.08],
        [174.8, 40.74, -911.83, 174.13, 40.74, -922.48, 171.93, 39.52, -912.08],
        [174.13, 40.74, -922.48, 168.34, 38.29, -923.12, 171.93, 39.52, -912.08],
        [171.93, 39.52, -912.08, 168.34, 38.29, -923.12, 169.05, 38.29, -911.9]
      ]
    }],
    outline: [[179.23, -912.11], [178.57, -922.76], [169.4, -922.19], [169.98, -912.96], [172.87, -913.14], [172.96, -911.72]],
    balconies: [
      { on: [[172.96, -911.72], [179.23, -912.11]], s0: 0.5, s1: 5.75, floors: [32.66, 35.45], depth: 1.2, rail: 'carved' }
    ],
    doors: [
      { on: [[169.4, -922.19], [169.98, -912.96]], s: 4.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[173.45, -919, 41.64]]
  },
  {
    // The two houses at Bobbahnstrasse 13 and 13a (two and three storeys) under one saddle roof (ridge 43.4, eaves 38.8;
    // batches 3 and 2 of 11/1750/1018; OpenStreetMap draws the halves apart). Mapillary's street views of 2013 from the
    // north-west down the Bobbahnstrasse show a pale house with a dark top storey under a low roof on the left (fairly
    // sure: their bearing), and a web search for the address found a photograph of the same kind of house (fairly unsure):
    // pale render, dark logs on the top storey, roller blinds without shutters, timber balconies to the south and a brown
    // roof.
    id: 'w117012346', name: 'the houses at Bobbahnstrasse 13 and 13a',
    exclude: [{ x: 226.5, z: -954.1, r: 3 }, { x: 219.6, z: -957.7, r: 3 }],
    floor: 31.21, storey: 2.65, base: 30.16, colour: C.blush, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w225768542'],
    timber: { from: 36.51, colour: C.logs },
    parts: [
      { ring: [[235.44, -958.66], [235.8, -950.18], [221.57, -949.57], [221.42, -952.82], [217.4, -952.65], [217.18, -957.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [228.98, 43.37, -949.14, 228.94, 43.37, -949.89, 220.86, 40.33, -948.79],
        [220.86, 40.33, -948.79, 228.94, 43.37, -949.89, 220.71, 40.32, -952.04],
        [228.94, 43.37, -949.89, 228.58, 43.37, -958.37, 220.71, 40.32, -952.04],
        [216.54, 38.81, -955.39, 216.69, 38.81, -951.87, 217.29, 39.1, -955.42],
        [216.69, 38.81, -951.87, 220.71, 40.32, -952.04, 217.29, 39.1, -955.42],
        [217.43, 39.19, -957.9, 217.18, 39.1, -957.88, 217.49, 39.19, -956.43],
        [217.18, 39.1, -957.88, 217.29, 39.1, -955.42, 217.49, 39.19, -956.43],
        [217.49, 39.19, -956.43, 217.29, 39.1, -955.42, 217.94, 39.36, -956.45],
        [217.94, 39.36, -956.45, 217.29, 39.1, -955.42, 220.25, 40.22, -956.55],
        [217.29, 39.1, -955.42, 220.71, 40.32, -952.04, 220.25, 40.22, -956.55],
        [220.71, 40.32, -952.04, 228.58, 43.37, -958.37, 220.25, 40.22, -956.55],
        [220.25, 40.22, -956.55, 228.58, 43.37, -958.37, 220.19, 40.22, -958.01],
        [220.15, 40.22, -958.76, 220.19, 40.22, -958.01, 228.55, 43.37, -959.12],
        [220.19, 40.22, -958.01, 228.58, 43.37, -958.37, 228.55, 43.37, -959.12],
        [228.55, 43.37, -959.12, 228.58, 43.37, -958.37, 236.16, 39.73, -959.44],
        [236.16, 39.73, -959.44, 228.58, 43.37, -958.37, 236.58, 39.73, -949.46],
        [228.58, 43.37, -958.37, 228.94, 43.37, -949.89, 236.58, 39.73, -949.46],
        [228.94, 43.37, -949.89, 228.98, 43.37, -949.14, 236.58, 39.73, -949.46]
      ]
    }],
    steps: [
      [217.49, 39.89, -956.43, 217.49, 32.43, -956.43, 217.94, 40.06, -956.45]
    ],
    outline: [[235.44, -958.66], [235.8, -950.18], [221.57, -949.57], [221.42, -952.82], [217.4, -952.65], [217.18, -957.88]],
    balconies: [
      { on: [[217.4, -952.65], [221.42, -952.82]], s0: 0.5, s1: 3.5, floors: [33.86, 36.51], depth: 1.4, rail: 'timber' },
      { on: [[221.57, -949.57], [235.8, -950.18]], s0: 0.5, s1: 3.5, floors: [33.86], depth: 1.4, rail: 'timber' },
      { on: [[221.57, -949.57], [235.8, -950.18]], s0: 0.5, s1: 13.5, floors: [36.51], depth: 1.4, rail: 'timber' },
      { on: [[221.57, -949.57], [235.8, -950.18]], s0: 2.75, s1: 11, floors: [39.16], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[235.44, -958.66], [217.18, -957.88]], s: 9.14, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[229.73, -952.67, 44.27]]
  },
  {
    // A house of 1945 (Rossweidstrasse 4, three storeys over the road, four down the slope) under one flat roof (27.4;
    // batch 6 of 11/1750/1017). No photograph found: salmon render, green shutters, timber balconies to the south and dark
    // eaves are guessed.
    id: 'w127653828', name: 'the house at Rossweidstrasse 4',
    exclude: [{ x: 229.7, z: -820.9, r: 3 }],
    floor: 15.25, storey: 2.97, base: 14.2, colour: C.salmon, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[234.58, -814.15], [233.7, -828.18], [224.72, -827.62], [225.6, -813.59]], top: 27.41 }
    ],
    roofs: [],
    outline: [[234.58, -814.15], [233.7, -828.18], [224.72, -827.62], [225.6, -813.59]],
    cornice: { out: 0.6, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[225.6, -813.59], [234.58, -814.15]], s0: 0.5, s1: 8.25, floors: [18.22, 21.19, 24.16], depth: 1.3, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[233.7, -828.18], [224.72, -827.62]], s: 4.5, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small building of 2000 (Richtstattweg 6.1): two garages and a room over them under a saddle roof (to 33.2; batch 7
    // of 11/1750/1017). No photograph found: grey render, timber garage doors to the road and a brown roof are guessed.
    id: 'w117012234', name: 'the garage house at Richtstattweg 6',
    exclude: [{ x: 236, z: -900.6, r: 3 }],
    floor: 25.88, storey: 2.74, base: 24.83, colour: C.lightGrey, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[239.49, -896.32], [238.91, -905.32], [232.54, -904.91], [233.11, -895.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [236.53, 33.17, -896.12, 235.96, 33.17, -905.13, 232, 31.51, -905.37],
        [232, 31.51, -905.37, 235.96, 33.17, -905.13, 235.92, 33.17, -905.63],
        [235.92, 33.17, -905.63, 235.96, 33.17, -905.13, 239.38, 31.53, -905.85],
        [235.96, 33.17, -905.13, 236.53, 33.17, -896.12, 239.38, 31.53, -905.85],
        [239.38, 31.53, -905.85, 236.53, 33.17, -896.12, 240.02, 31.53, -895.85],
        [240.02, 31.53, -895.85, 236.53, 33.17, -896.12, 236.57, 33.17, -895.63],
        [236.57, 33.17, -895.63, 236.53, 33.17, -896.12, 232.65, 31.51, -895.37],
        [236.53, 33.17, -896.12, 232, 31.51, -905.37, 232.65, 31.51, -895.37]
      ]
    }],
    outline: [[239.49, -896.32], [238.91, -905.32], [232.54, -904.91], [233.11, -895.91]],
    doors: [
      { on: [[232.54, -904.91], [233.11, -895.91]], s: 2.25, w: 2.5, colour: [0.24, 0.13, 0.06], garage: true },
      { on: [[232.54, -904.91], [233.11, -895.91]], s: 6.76, w: 2.5, colour: [0.24, 0.13, 0.06], garage: true }
    ]
  },
  {
    // The houses Rossweid at Bobbahnstrasse 9 and 9a (two storeys and the gable) under one saddle roof (ridge 38.8, eaves
    // 35.8; batch 4 of 11/1750/1017; OpenStreetMap draws the halves apart). A web search for the name found a white house
    // of flats with bands of larch balconies and broad dark eaves (fairly unsure: of the street's kind, no name shows):
    // white render, larch boards on its gables, balconies of larch to the south, no shutters and a brown roof.
    id: 'w225768541', name: 'the houses Rossweid at Bobbahnstrasse 9',
    exclude: [{ x: 256.3, z: -914.4, r: 3 }],
    floor: 26.5, storey: 3.1, base: 25.45, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    also: ['w225768543'],
    timber: { from: 32.7, colour: C.larch },
    parts: [
      { ring: [[263.74, -910.56], [263.25, -919.02], [248.85, -918.19], [249.34, -909.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [255.77, 38.83, -919.59, 255.83, 38.83, -918.59, 264.19, 35.79, -920.08],
        [264.19, 35.79, -920.08, 255.83, 38.83, -918.59, 264.79, 35.79, -909.62],
        [255.83, 38.83, -918.59, 256.32, 38.83, -910.13, 264.79, 35.79, -909.62],
        [264.79, 35.79, -909.62, 256.32, 38.83, -910.13, 256.37, 38.83, -909.14],
        [256.37, 38.83, -909.14, 256.32, 38.83, -910.13, 248.4, 35.79, -908.68],
        [256.32, 38.83, -910.13, 255.83, 38.83, -918.59, 248.4, 35.79, -908.68],
        [248.4, 35.79, -908.68, 255.83, 38.83, -918.59, 247.79, 35.79, -919.13],
        [255.83, 38.83, -918.59, 255.77, 38.83, -919.59, 247.79, 35.79, -919.13]
      ]
    }],
    outline: [[263.74, -910.56], [263.25, -919.02], [248.85, -918.19], [249.34, -909.73]],
    balconies: [
      { on: [[249.34, -909.73], [263.74, -910.56]], s0: 0.5, s1: 13.75, floors: [29.6, 32.7], depth: 1.6, rail: 'timberLight' },
      { on: [[249.34, -909.73], [263.74, -910.56]], s0: 5.5, s1: 8.5, floors: [35.8], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[263.25, -919.02], [248.85, -918.19]], s: 7.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[255.08, -915.88, 39.73]]
  },
  {
    // The house Capricorn (Horlaubenstrasse 15, three storeys) under one flat roof (41.2; batch 15 of 11/1750/1018), its
    // balconies the survey has as a thin volume round its east end (37.5; batch 4). Mapillary's street views of 2013 from
    // the west show a greige block with a flat roof and dark balconies among the firs (fairly sure: its bearing): greige
    // render, windows without shutters, the balconies of dark timber, a grey eaves; the east is guessed.
    id: 'w118240472', name: 'the house Capricorn',
    exclude: [{ x: 254.6, z: -1013, r: 3 }, { x: 259.2, z: -1012.3, r: 3 }],
    floor: 29.75, storey: 2.78, base: 28.7, colour: C.greige, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[261.1, -1017.03], [249.18, -1018.47], [248.01, -1008.85], [259.93, -1007.4]], top: 41.16 },
      { ring: [[255.92, -1008.9], [255.87, -1008.46], [261.5, -1007.78], [262.5, -1016], [256.86, -1016.69], [256.85, -1016.53], [259.98, -1016.15], [259.06, -1008.52]], top: 37.46, stack: true }
    ],
    roofs: [],
    outline: [[261.1, -1017.03], [249.18, -1018.47], [248.01, -1008.85], [259.93, -1007.4]],
    cornice: { out: 0.4, thick: 0.3, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[249.18, -1018.47], [248.01, -1008.85]], s: 4.85, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // The houses Rossweid at Bobbahnstrasse 5 and 5a (of 1952, two and three storeys) under one saddle roof (ridge 32.8,
    // eaves 29.5; batch 19 of 11/1750/1017) and the porch on the east (batch 2). Mapillary's street views of 2013 from the
    // north-west down the Bobbahnstrasse show it behind its picket fence on the right (fairly sure: their bearing): cream
    // render, a dark timber top storey, green shutters and a brown roof; the south is guessed.
    id: 'w117012204', name: 'the houses Rossweid at Bobbahnstrasse 5',
    exclude: [{ x: 323.8, z: -914.1, r: 3 }, { x: 329.1, z: -908.1, r: 3 }],
    floor: 20.38, storey: 2.98, base: 19.33, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w225768540'],
    timber: { from: 26.34, colour: C.logs },
    parts: [
      { ring: [[316.62, -909.08], [316.12, -918.17], [330.85, -918.99], [331.36, -909.9]], roof: 0 },
      { ring: [[326.71, -909.64], [326.9, -906.25], [331.4, -906.5], [331.21, -909.89]], roof: 1 }
    ],
    roofs: [{
      skin: 'brown',
      tris: [
        [324.14, 32.76, -908.99, 324.11, 32.76, -909.49, 316.15, 29.48, -908.55],
        [324.11, 32.76, -909.49, 323.6, 32.76, -918.59, 316.15, 29.48, -908.55],
        [316.15, 29.48, -908.55, 323.6, 32.76, -918.59, 315.59, 29.48, -918.64],
        [315.59, 29.48, -918.64, 323.6, 32.76, -918.59, 323.57, 32.76, -919.09],
        [323.57, 32.76, -919.09, 323.6, 32.76, -918.59, 331.33, 29.5, -919.52],
        [331.33, 29.5, -919.52, 323.6, 32.76, -918.59, 331.89, 29.5, -909.43],
        [323.6, 32.76, -918.59, 324.11, 32.76, -909.49, 331.89, 29.5, -909.43],
        [324.11, 32.76, -909.49, 324.14, 32.76, -908.99, 331.89, 29.5, -909.43]
      ]
    }, {
      skin: 'brown',
      tris: [
        [326.78, 28.07, -908.35, 326.9, 27.6, -906.25, 331.28, 28.07, -908.6],
        [331.28, 28.07, -908.6, 326.9, 27.6, -906.25, 331.4, 27.6, -906.51],
        [326.71, 28.36, -909.64, 326.71, 28.36, -909.61, 331.21, 28.36, -909.89],
        [331.21, 28.36, -909.89, 326.71, 28.36, -909.61, 331.28, 28.36, -908.6],
        [326.71, 28.36, -909.61, 326.78, 28.36, -908.35, 331.28, 28.36, -908.6]
      ]
    }],
    outline: [[331.36, -909.9], [330.85, -918.99], [316.12, -918.17], [316.62, -909.08], [326.71, -909.64], [326.9, -906.25], [331.4, -906.5], [331.21, -909.89]],
    balconies: [
      { on: [[316.62, -909.08], [331.36, -909.9]], s0: 0.5, s1: 10, floors: [23.36, 26.34], depth: 1.3, rail: 'timber' },
      { on: [[316.62, -909.08], [331.36, -909.9]], s0: 5.25, s1: 9.75, floors: [29.32], depth: 1.3, rail: 'timber' },
      { on: [[326.9, -906.25], [331.4, -906.5]], s0: 0.5, s1: 4, floors: [23.36], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[330.85, -918.99], [316.12, -918.17]], s: 7.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[324.84, -912.58, 33.66]]
  },
  {
    // A house of three storeys OpenStreetMap does not have (batch 4 of 11/1745/1009, flat roof −6.4), standing alone
    // between the Guggerbachstrasse and the Kurpark; no other module takes it. No photograph: white render, dark frames
    // and glass balconies to the south are guessed after the town's new houses.
    id: null, name: 'the house south-east of the Kurpark',
    exclude: [{ x: -461.3, z: 48.5, r: 3 }],
    floor: -16.33, storey: 3.22, base: -17.38, colour: C.white, shutters: SHUTTERS.dark, bay: 1.1, plinth: 0.35,
    parts: [
      { ring: [[-469.25, 48.53], [-457.77, 55.64], [-453.43, 48.63], [-464.9, 41.52]], top: -6.38 }
    ],
    roofs: [],
    outline: [[-469.25, 48.53], [-457.77, 55.64], [-453.43, 48.63], [-464.9, 41.52]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    balconies: [
      { on: [[-469.25, 48.53], [-457.77, 55.64]], s0: 0.5, s1: 13, floors: [-13.11, -9.89], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-464.9, 41.52], [-469.25, 48.53]], s: 4.13, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // A small house of two storeys OpenStreetMap does not have (batch 12 of 11/1747/1011, flat roof −14.9), north of the
    // car park; no other module takes it. No photograph: greige render and dark frames are guessed.
    id: null, name: 'the small house north of the car park by the Talstrasse',
    exclude: [{ x: -154.1, z: -235.5, r: 3 }],
    floor: -20.53, storey: 2.66, base: -21.58, colour: C.greige, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-155.38, -239.72], [-158.58, -235.6], [-152.84, -231.14], [-149.64, -235.26]], top: -14.92 }
    ],
    roofs: [],
    outline: [[-155.38, -239.72], [-158.58, -235.6], [-152.84, -231.14], [-149.64, -235.26]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-158.58, -235.6], [-152.84, -231.14]], s: 3.63, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  },
  {
    // Its neighbour, the same (batch 4 of 11/1747/1011, flat roof −14.2), OpenStreetMap lacking it too; guessed.
    id: null, name: 'the small house west of it',
    exclude: [{ x: -160.7, z: -241, r: 3 }],
    floor: -20.48, storey: 2.99, base: -21.53, colour: C.lightGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-162.31, -245.56], [-165.5, -241.56], [-159.04, -236.42], [-155.86, -240.42]], top: -14.2 }
    ],
    roofs: [],
    outline: [[-162.31, -245.56], [-165.5, -241.56], [-159.04, -236.42], [-155.86, -240.42]],
    cornice: { out: 0.3, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-165.5, -241.56], [-159.04, -236.42]], s: 4.13, w: 1.4, colour: [0.2, 0.2, 0.21] }
    ]
  }
];
lowerHouses('bobbahnstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
 * OpenStreetMap does not have (js/bobbahnstrasse.js gives it colliders of its own)
 */
export function groundOutlines(house) {
  if (!house.id) return new Map();
  // (a car park's slab: no walls for the player)
  if (house.noWalls) return new Map([[house.id, []]]);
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
  // (below the Schatzalpstrasse's bend to the south-east, looking north-west up the slope at the houses Primula, the
  // house at Schatzalpstrasse 3 and its annex, the Piccola and its garage, the Silvapina and the Guardamunt over them)
  schatzalpstrasse: [-700, 13.6, -60, -752, 30, -112],
  // (on the Obere Strasse east of the three houses on the Platzstrasse, looking west at their fronts)
  platzstrasse: [-722, 11, 176, -755, 16, 175],
  // (on the Scalettastrasse north of the house Prasec where the street view of 2014 was taken, looking south at its
  // garage door)
  prasec: [8, 13, -759, 0, 12, -730],
  // (on the Bobbahnstrasse north-west of the Rossweid at number 5 where the street views of 2013 were taken, looking
  // south-east down the street)
  bobbahnstrasse: [292, 28.5, -943, 324, 27, -914],
  // (south-west of the chalet Am Kurpark 2 where the street views of 2015 were taken, looking north-east at it)
  kurpark: [-141, -13, -565, -102, -6, -588],
  // (on the lane east of the garage under the car park on the Obere Strasse, looking west at its doors and the deck)
  carpark: [-515, -2, -250, -536, 1, -262]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
