// The houses along the Skistrasse in Davos Platz, by the Bolgen ski jump's old hill and the Landwasser (js/skistrasse.js):
// from the block at the foot of the Bolgen piste down the Skistrasse and its lane to the Sport Hotel Bolgenschanze, the
// house of 1914 and its barn by the river: sixteen houses and a garage by hand in one module, each its surveyed volumes,
// its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (where a flat roof stands out over them, its eaves are the cornice), the pitched roofs its own triangles as the survey
// has them, heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys
// from the Swiss building register. Mapillary has few street views here (CC BY-SA, 2013–2019, most from the river path
// and from a window north-west of the quarter); the Bolgenschanze's and the Süesswichel's own photographs on the web; each
// house's note says which and what is guessed. Where nothing shows a house, the quarter's style: blocks of flats of the
// 1970s with balcony bands, white, cream, ochre or pale pink render under dark or grey eaves.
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
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], sand: [0.55, 0.46, 0.27],
  orange: [0.6, 0.33, 0.085], roughcast: [0.6, 0.6, 0.58], red: [0.3, 0.05, 0.038], barn: [0.12, 0.075, 0.045],
  freshLarch: [0.44, 0.3, 0.16], concrete: [0.36, 0.35, 0.33], paleGrey: [0.5, 0.5, 0.48]
};
const EAVES = { dark: [0.11, 0.06, 0.032], grey: [0.2, 0.2, 0.21] };
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

// The après-ski mission's door at the Bolgenschanze (js/missions-data-fun.js BOLGEN_DOOR): on the east part's east wall
export const BOLGEN_DOOR = { x: -338.4, z: 273 };
// The shop sign js/shops-data.js hangs on the Bolgenschanze: its name is drawn on the house instead
export const BOLGEN_SHOP = 'n321757376';

// The lettering: one canvas atlas (cells [x, y, w, h] px)
export const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  hotel: [0, 0, 1024, 80], restaurant: [0, 80, 1024, 56], restaurantShort: [0, 136, 512, 56], suesswichel: [512, 136, 512, 64]
};

/**
 * Each house: `id` (OpenStreetMap; null for the garage it does not have), `name`, `exclude` (swissBUILDINGS3D's batches'
 * centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window grid
 * scaled to it), `base` (how far down its walls reach), `colour` (its render), `shutters`, `bay` (its bays' spacing as a
 * share of BAY), `plinth` (the render along its foot, m over the ground; `plinthColour`), `modern` (a plinth of grey stone,
 * frames of today), `winUpTo` (one row of windows: a barn, a garage), `parts` ({ ring, top } flat-roofed, `eaves` how far
 * its roof stands out over its walls; { ring, roof: i } under its pitched roof `roofs[i]`; `colour`, `timber: 'all'` a
 * part all in boards), `roofs` ({ tris: [x, y, z] × 3 each, skin: 'roof' (dark), 'tiles' or 'slate' }), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `also` (the houses OpenStreetMap draws apart that a
 * house's batches hold: their walls are the house's), `cornice` (an eaves slab round flat roofs: { out, thick, colour,
 * parts? }), `pent` (a narrow roof round the walls at `y`, `out` m), `balconies` ({ on: a stretch of a wall, s0, s1,
 * floors, depth, rail }), `doors` ({ on, s, w, colour, garage?, barn? }), `canopies` ({ on, s, w, depth, key: its
 * lettering }), `stairs` ({ on, s, w }: a staircase's strip of glass up the wall), `gallery` (the Bolgenschanze's: its
 * front line, the wall it runs along, its floors, rail, posts' colour), `letters` ({ on, s, w, y0, y1, key }).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // A block of flats of five storeys under a flat roof (−10.49; batch 4 of 11/1745/1004) at the foot of the Bolgen
    // piste, where the Skistrasse ends at the meadow; the building register names no address for it. Mapillary's street
    // views show it (2013 from the road north of it, 70 m off; 2015 from a window north-west of it, the bearings fit):
    // white render, dark window frames without shutters, the dark eaves of its flat roof, balconies with brown boards
    // on its south-west corner. Sure for its north and north-west walls; the balconies on its south-east wall and the
    // rest of the south-west are guessed.
    id: 'w124794966', name: 'the block at the foot of the Bolgen piste',
    exclude: [{ x: -454.7, z: 510.6, r: 3 }],
    floor: -25.78, storey: 2.95, base: -26.83, colour: C.white, shutters: 5, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-455.3, 521.4], [-463, 517.7], [-462.1, 515.9], [-465, 514.5], [-465.9, 516.3], [-469.6, 514.5], [-470.8, 511.1], [-464, 497], [-438.6, 509.2], [-445.6, 523.7], [-448.9, 524.4], [-452.5, 522.7], [-451.6, 520.9], [-454.5, 519.5]], top: -10.49 }
    ],
    roofs: [],
    outline: [[-438.6, 509.2], [-445.6, 523.7], [-448.3, 524.3], [-448.9, 524.4], [-452.5, 522.7], [-451.6, 520.9], [-454.5, 519.5], [-455.3, 521.4], [-463, 517.7], [-462.1, 515.9], [-465, 514.5], [-465.9, 516.3], [-468.25, 515.15], [-469.6, 514.5], [-470.8, 511.1], [-464, 497]],
    cornice: { out: 0.6, thick: 0.35, colour: EAVES.dark },
    balconies: [
      { on: [[-455.3, 521.4], [-463, 517.7]], s0: 0.5, s1: 8.04, floors: [-22.83, -19.88, -16.93, -13.98], depth: 1.5, rail: 'timber' },
      { on: [[-438.6, 509.2], [-445.6, 523.7]], s0: 8.25, s1: 15.25, floors: [-22.83, -19.88, -16.93, -13.98], depth: 1.5, rail: 'timber' },
      { on: [[-448.9, 524.4], [-452.5, 522.7]], s0: 0.4, s1: 3.58, floors: [-22.83, -19.88, -16.93, -13.98], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-464, 497], [-438.6, 509.2]], s: 14.1, w: 1.4, colour: [0.12, 0.08, 0.05] }
    ]
  },
  {
    // The Ricoda (Skistrasse 16, 1972; five storeys over the road, six down the slope to the north-east), the north-
    // west half of batch 4 of 11/1746/1005 (−5.57), which it shares with the Etrusca. No street view shows it;
    // photographs of holiday flats on the web that came up for its name (a white block with balconies of brown boards;
    // not sure they are this house) give its look: white render, timber balconies on its south-west wall, dark eaves.
    // The rest is guessed.
    id: 'w124795052', name: 'the Ricoda',
    exclude: [],
    floor: -25.21, storey: 3.1, base: -26.26, colour: C.offWhite, shutters: 0, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-373.1, 396.3], [-374, 398.3], [-378.1, 396.4], [-383.8, 408.2], [-380.1, 410], [-380.8, 411.4], [-399.9, 402.1], [-397.3, 396.7], [-398.7, 396], [-395.7, 389.9], [-394.2, 390.6], [-392.4, 387]], top: -5.57 }
    ],
    roofs: [],
    outline: [[-373.1, 396.3], [-374, 398.3], [-378.1, 396.4], [-383.8, 408.2], [-380.1, 410], [-380.8, 411.4], [-397.55, 403.25], [-399.9, 402.1], [-397.3, 396.7], [-398.7, 396], [-395.7, 389.9], [-394.2, 390.6], [-392.4, 387]],
    cornice: { out: 0.5, thick: 0.35, colour: EAVES.dark },
    balconies: [
      { on: [[-380.8, 411.4], [-399.9, 402.1]], s0: 1, s1: 20.24, floors: [-19.01, -15.91, -12.81, -9.71], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-392.4, 387], [-373.1, 396.3]], s: 10.7, w: 1.4, colour: [0.16, 0.09, 0.05] }
    ]
  },
  {
    // Skistrasse 12a (2000, also Skistrasse 14; the register counts one storey), batch 6 of 11/1746/1006: its walls
    // stand 1.2 m in from the survey's flat roof (−18.42), which reads as its eaves. Mapillary's 2013 view from the
    // river path south-west of it (the camera's axis meets the house 40 m off; fairly sure) shows a chalet in light
    // larch boards behind a fir, its gable to the west with rows of windows and a narrow roof over the ground floor.
    // The saddle roof (its ridge 3.6 m over the eaves) is added after that photograph; the east and south walls are
    // guessed.
    id: 'w124794987', name: 'the larch chalet at Skistrasse 12a',
    exclude: [{ x: -387.1, z: 347.9, r: 3 }],
    floor: -24.8, storey: 2.9, base: -25.85, colour: C.freshLarch, shutters: 5, bay: 1, plinth: 0.45, modern: true,
    parts: [
      { ring: [[-376.6, 349.5], [-394.8, 340.7], [-397.6, 346.5], [-379.4, 355.2]], roof: 0, timber: 'all', colour: C.freshLarch }
    ],
    roofs: [
      { skin: 'roof', tris: [[-374.9, -19.78, 348.99, -395.45, -19.78, 339.06, -397.37, -14.82, 343.04], [-374.9, -19.78, 348.99, -397.37, -14.82, 343.04, -376.83, -14.82, 352.91], [-399.29, -19.78, 347.02, -378.76, -19.78, 356.84, -376.83, -14.82, 352.91], [-399.29, -19.78, 347.02, -376.83, -14.82, 352.91, -397.37, -14.82, 343.04]] }
    ],
    outline: [[-376.6, 349.5], [-379.4, 355.2], [-397.15, 346.75], [-397.6, 346.5], [-394.8, 340.7]],
    pent: { y: -21.9, out: 0.9 },
    doors: [
      { on: [[-379.4, 355.2], [-376.6, 349.5]], s: 4.5, w: 1.2, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Etrusca (Skistrasse 16a, 1972; six storeys over the road, seven down the slope), the south-east half of batch
    // 4 of 11/1746/1005 (−3.07). No street view shows it; a photograph on the web that came up for its name shows a
    // block of that time with long balconies of brown boards on white slabs (not sure it is this one): white render,
    // balcony bands on its south-west wall, dark eaves. The rest is guessed.
    id: 'w965237016', name: 'the Etrusca',
    exclude: [{ x: -378.8, z: 403.8, r: 3 }],
    floor: -24.76, storey: 2.95, base: -25.81, colour: C.white, shutters: 0, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-365.1, 420.7], [-381.4, 412.7], [-380.1, 410], [-383.8, 408.2], [-378.1, 396.4], [-357.7, 406.2], [-359.9, 410.6], [-358.4, 411.4], [-360.8, 416.4], [-360.9, 416.3], [-362.6, 415.5]], top: -3.07 }
    ],
    roofs: [],
    outline: [[-378.1, 396.4], [-357.7, 406.2], [-359.9, 410.6], [-358.4, 411.4], [-360.8, 416.4], [-362.6, 415.5], [-364.2, 418.8], [-365.1, 420.7], [-381.4, 412.7], [-380.1, 410], [-383.8, 408.2]],
    cornice: { out: 0.5, thick: 0.35, colour: EAVES.dark },
    balconies: [
      { on: [[-365.1, 420.7], [-381.4, 412.7]], s0: 0.6, s1: 17.56, floors: [-18.86, -15.91, -12.96, -10.01, -7.06], depth: 1.7, rail: 'timberWhite' }
    ],
    doors: [
      { on: [[-378.1, 396.4], [-357.7, 406.2]], s: 6, w: 1.4, colour: [0.16, 0.09, 0.05] }
    ]
  },
  {
    // Skistrasse 4 (three storeys; batch 7 of 11/1746/1006, its flat roof −14.13 over its walls by 0.6 m) with its two-
    // storey wing on the east (−17.58), the house OpenStreetMap draws apart east of that (w784634479, −15.5; both batch
    // 19) and a two-storey annex on that one's south which OpenStreetMap does not have (batch 14, −18.68; it would
    // stand as a blank box), its garage door to the east. Mapillary's 2013 view from the Skistrasse south-west of it
    // shows its west corner close by: beige render over a dark brown plinth band, white frames, no shutters. The
    // balconies on its south wall, the grey of the east house and of the annex are guessed.
    id: 'w124795049', name: 'the house at Skistrasse 4',
    exclude: [{ x: -353.7, z: 295.7, r: 3 }, { x: -369.3, z: 295.8, r: 3 }, { x: -354.5, z: 307.6, r: 3 }],
    floor: -24.55, storey: 3, base: -25.6, colour: C.beige, shutters: 0, bay: 1, plinth: 1, plinthColour:
    [0.16, 0.1, 0.06],
    parts: [
      { ring: [[-370.17, 285.57], [-378.1, 301.87], [-369.51, 306.05], [-363.32, 293.34], [-363.95, 287.05]], top: -14.13, eaves: 0.6 },
      { ring: [[-350.5, 290.6], [-352.1, 289.9], [-363.8, 286.6], [-363.95, 287.05], [-363.32, 293.34], [-359.5, 295.6], [-360.9, 298.1], [-355.3, 300.6]], top: -17.58 },
      { ring: [[-343.7, 293.5], [-350.3, 290.3], [-355.9, 301.9], [-349.4, 305.1]], top: -15.5, colour: C.lightGrey },
      { ring: [[-354.44, 302.64], [-351.05, 304.28], [-354.55, 311.43], [-357.98, 309.87]], top: -18.68, colour: C.lightGrey, eaves: 0.9 }
    ],
    roofs: [],
    outline: [[-378.1, 301.87], [-370.45, 286.07], [-370.17, 285.57], [-364.2, 287.02], [-363.95, 287.05], [-363.8, 286.6], [-352.1, 289.9], [-350.5, 290.6], [-350.3, 290.3], [-343.7, 293.5], [-349.4, 305.1], [-351.05, 304.28], [-354.55, 311.43], [-357.98, 309.87], [-354.44, 302.64], [-355.9, 301.9], [-355.3, 300.6], [-360.9, 298.1], [-359.5, 295.6], [-363.32, 293.34], [-369.51, 306.05]],
    also: [
      'w784634479'
    ],
    cornice: { out: 0.35, thick: 0.3, colour: EAVES.dark },
    balconies: [
      { on: [[-378.1, 301.87], [-369.51, 306.05]], s0: 0.6, s1: 8.95, floors: [-21.55, -18.55], depth: 1.4, rail: 'timber' }
    ],
    doors: [
      { on: [[-370.17, 285.57], [-378.1, 301.87]], s: 9, w: 1.2, colour: [0.55, 0.12, 0.05] },
      { on: [[-343.7, 293.5], [-350.3, 290.3]], s: 3.6, w: 1.2, colour: [0.2, 0.2, 0.21] },
      { on: [[-351.05, 304.28], [-354.55, 311.43]], s: 4, w: 2.6, colour: C.paleGrey, garage: true }
    ]
  },
  {
    // A block of five storeys down the slope (−6.18; batch 3 of 11/1746/1005) on the east of the Skistrasse's lane; the
    // register names no address for it and no photograph shows it: pale pink render, green shutters, balconies with
    // light bars on its west wall are guessed.
    id: 'w124794995', name: 'the block on the Skistrasse\'s lane',
    exclude: [{ x: -354.6, z: 432.8, r: 3 }],
    floor: -21.9, storey: 2.95, base: -22.95, colour: C.palePink, shutters: 1, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-346.1, 423.1], [-354.3, 445.8], [-363.2, 442.7], [-355.1, 419.9]], top: -6.18 }
    ],
    roofs: [],
    outline: [[-363.2, 442.7], [-355.1, 419.9], [-346.1, 423.1], [-346.25, 423.6], [-354.3, 445.8]],
    cornice: { out: 0.45, thick: 0.3, colour: EAVES.grey },
    balconies: [
      { on: [[-363.2, 442.7], [-355.1, 419.9]], s0: 1.5, s1: 22.7, floors: [-18.95, -16, -13.05, -10.1], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-355.1, 419.9], [-346.1, 423.1]], s: 4.8, w: 1.3, colour: EAVES.grey }
    ]
  },
  {
    // The Sport Hotel Bolgenschanze (Skistrasse 1; its bar is the après-ski mission's), after its own photographs on
    // the web and Mapillary's 2013 view from the river path south-west of it (sure: its name on the gable and on the
    // restaurant): the house of four storeys under a saddle roof of brown tiles (ridge −6.97; batch 6 of 11/1746/1007),
    // its gable to the river, in sand render with white frames and its name on a white band across that gable; along
    // its south side a gallery of dark boards on red posts under the lower roof the survey has there (to −11.16),
    // standing on the red restaurant block of two storeys (−16.08; batch 23) with its name along the top; the flat-roofed
    // east part of four storeys (−11.07; batch 14), the door the mission uses on its east wall. The dormers and the
    // gallery in the roof are left out; the north and east walls are guessed.
    id: 'w124795021', name: 'the Sport Hotel Bolgenschanze',
    exclude: [{ x: -353.3, z: 276.5, r: 3 }, { x: -343.5, z: 270.6, r: 3 }, { x: -352.6, z: 269.6, r: 3 }],
    floor: -24.1, storey: 3.45, base: -25.15, colour: C.sand, shutters: 0, bay: 1, plinth: 0.4,
    parts: [
      { ring: [[-358.9, 259.98], [-347.35, 264.04], [-349.4, 273.5], [-361.9, 268.2]], roof: 0 },
      { ring: [[-361.9, 268.2], [-349.4, 273.5], [-349.8, 274.6], [-341.28, 277.6], [-343.87, 285], [-365.25, 277.49]], top: -16.08, colour: C.red },
      { ring: [[-347.35, 264.04], [-346.61, 264.25], [-346.39, 263.63], [-337.33, 266.81], [-341.02, 277.69], [-341.28, 277.6], [-349.8, 274.6], [-349.4, 273.5]], top: -11.07 }
    ],
    roofs: [
      { skin: 'tiles', tris: [[-362.06, -10.3, 269, -349.36, -10.3, 273.46, -360.72, -6.97, 265.18], [-349.36, -10.3, 273.46, -348, -6.97, 269.65, -360.72, -6.97, 265.18], [-360.72, -6.97, 265.18, -348, -6.97, 269.65, -359.22, -10.3, 260.89], [-359.22, -10.3, 260.89, -348, -6.97, 269.65, -346.49, -10.3, 265.36], [-346.02, -10.3, 265.52, -346.49, -10.3, 265.36, -347.53, -6.97, 269.82], [-346.49, -10.3, 265.36, -348, -6.97, 269.65, -347.53, -6.97, 269.82], [-348.87, -10.3, 273.63, -347.53, -6.97, 269.82, -348.91, -10.3, 273.62], [-347.53, -6.97, 269.82, -348, -6.97, 269.65, -348.91, -10.3, 273.62], [-348, -6.97, 269.65, -349.36, -10.3, 273.46, -348.91, -10.3, 273.62], [-348.91, -10.3, 273.62, -349.36, -10.3, 273.46, -349.3, -10.56, 274.62], [-341.28, -10.57, 277.49, -349.3, -10.56, 274.62, -342.1, -11.16, 279.84], [-342.1, -11.16, 279.84, -349.3, -10.56, 274.62, -363.73, -11.16, 272.24], [-349.3, -10.56, 274.62, -349.36, -10.3, 273.46, -363.73, -11.16, 272.24], [-349.36, -10.3, 273.46, -362.06, -10.3, 269, -363.73, -11.16, 272.24], [-363.73, -11.16, 272.24, -362.06, -10.3, 269, -362.54, -10.3, 268.83], [-362.54, -10.3, 268.83, -362.06, -10.3, 269, -361.2, -6.97, 265.02], [-362.06, -10.3, 269, -360.72, -6.97, 265.18, -361.2, -6.97, 265.02], [-361.2, -6.97, 265.02, -360.72, -6.97, 265.18, -359.69, -10.3, 260.72], [-360.72, -6.97, 265.18, -359.22, -10.3, 260.89, -359.69, -10.3, 260.72], [-359.69, -10.3, 260.72, -359.22, -10.3, 260.89, -359.21, -11.24, 259.35], [-359.21, -11.24, 259.35, -359.22, -10.3, 260.89, -346.46, -11.24, 263.82], [-346.46, -11.24, 263.82, -359.22, -10.3, 260.89, -346.48, -11.19, 263.89], [-359.22, -10.3, 260.89, -346.49, -10.3, 265.36, -346.48, -11.19, 263.89], [-346.48, -11.19, 263.89, -346.49, -10.3, 265.36, -345.56, -11.19, 264.21], [-346.49, -10.3, 265.36, -346.02, -10.3, 265.52, -345.56, -11.19, 264.21]] }
    ],
    outline: [[-365.25, 277.49], [-358.9, 259.98], [-347.35, 264.04], [-346.61, 264.25], [-346.39, 263.63], [-337.75, 266.63], [-337.33, 266.81], [-341.02, 277.69], [-341.28, 277.6], [-343.87, 285]],
    cornice: { out: 0.35, thick: 0.4, colour: [0.24, 0.05, 0.035], parts: [1, 2] },
    doors: [
      { on: [[-337.33, 266.81], [-341.02, 277.69]], s: 5.28, w: 1.4, colour: [0.2, 0.04, 0.03] },
      { on: [[-343.87, 285], [-365.25, 277.49]], s: 11.4, w: 1.8, colour: [0.12, 0.03, 0.02] }
    ],
    // the gallery: its front along the lower roof's edge (0.35 m in), the lower walk on the restaurant's roof, the upper
    // one a slab on the fourth storey's foot; red posts every ~3.2 m up to the roof
    gallery: { front: [[-363.2, 271.93], [-342.38, 279.47]], wall: [[-361.9, 268.2], [-349.4, 273.5], [-349.8, 274.6], [-341.28, 277.6]], floors: [-16.08, -13.75], rail: 'carved', post: [0.3, 0.05, 0.035] },
    letters: [
      { on: [[-358.9, 259.98], [-361.9, 268.2]], s: 4.38, w: 7.4, y0: -17.8, y1: -17.05, key: 'hotel' },
      { on: [[-343.87, 285], [-365.25, 277.49]], s: 11.33, w: 15.4, y0: -17.55, y1: -16.75, key: 'restaurant' },
      { on: [[-365.25, 277.49], [-361.9, 268.2]], s: 4.94, w: 6.0, y0: -17.55, y1: -16.75, key: 'restaurantShort' }
    ]
  },
  {
    // Skistrasse 8a (four storeys over the lane, five down the slope; batch 5 of 11/1746/1006, −8.3). No photograph
    // shows it: ochre render, brown shutters, balconies with light bars on its south wall are guessed.
    id: 'w124795018', name: 'the block at Skistrasse 8a',
    exclude: [{ x: -341, z: 319.7, r: 3 }],
    floor: -24.7, storey: 3, base: -25.75, colour: C.ochre, shutters: 3, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-331.4, 313.6], [-344.6, 311], [-348.4, 319.1], [-349.9, 318.4], [-350.8, 320.4], [-334.2, 328.3], [-333.3, 326.5], [-335, 325.5], [-333.4, 322.3]], top: -8.3 }
    ],
    roofs: [],
    outline: [[-334.2, 328.3], [-350.8, 320.4], [-349.9, 318.4], [-348.4, 319.1], [-345.35, 312.65], [-344.6, 311], [-331.4, 313.6], [-333.4, 322.3], [-335, 325.5], [-333.3, 326.5]],
    cornice: { out: 0.45, thick: 0.3, colour: EAVES.dark },
    balconies: [
      { on: [[-350.8, 320.4], [-334.2, 328.3]], s0: 0.8, s1: 17.58, floors: [-21.7, -18.7, -15.7, -12.7], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-333.4, 322.3], [-331.4, 313.6]], s: 4.4, w: 1.3, colour: [0.16, 0.09, 0.05] }
    ]
  },
  {
    // The Süesswichel (Skistrasse 10b, 2003; four storeys up the slope, six at its foot; batch 2 of 11/1746/1006,
    // −3.9), after a photograph on the web with its name by the entrance (sure of the house, not of the wall): orange-
    // ochre render, windows in grey frames, the thin green fascia of its flat roof, a concrete canopy over the door
    // with the name. The door and the canopy are put on its west wall by the lane; the other walls are guessed after
    // the photographed one, no balconies.
    id: 'w124794981', name: 'the Süesswichel',
    exclude: [{ x: -331, z: 384.8, r: 3 }],
    floor: -22.14, storey: 2.95, base: -23.19, colour: C.orange, shutters: 5, bay: 1, plinth: 0.3, modern:
    true,
    parts: [
      { ring: [[-339.6, 371.8], [-345.7, 390.3], [-322.3, 398], [-316.2, 379.5]], top: -3.9 }
    ],
    roofs: [],
    outline: [[-316.2, 379.5], [-322.3, 398], [-345.7, 390.3], [-339.6, 371.8]],
    cornice: { out: 0.25, thick: 0.45, colour: [0.09, 0.2, 0.17] },
    doors: [
      { on: [[-339.6, 371.8], [-345.7, 390.3]], s: 7.05, w: 1.4, colour: EAVES.grey }
    ],
    canopies: [
      { on: [[-339.6, 371.8], [-345.7, 390.3]], s: 7.05, w: 3, depth: 1.3, key: 'suesswichel' }
    ]
  },
  {
    // Skistrasse 5 (1973, five storeys; the west half of batch 5 of 11/1746/1007, −4.79) and the west half of the low
    // link of two storeys along its south (−17.29), which it shares with Skistrasse 7. Mapillary's views from the
    // north-west (2019) catch only its top behind the barn: cream render, brown shutters and balconies with brown
    // boards on its west wall are guessed after its neighbour at Skistrasse 11.
    id: 'w124795017', name: 'the block at Skistrasse 5',
    exclude: [{ x: -316.7, z: 283.4, r: 3 }],
    floor: -23.8, storey: 3, base: -24.85, colour: C.cream, shutters: 3, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-313.2, 274.7], [-313.7, 276.6], [-315.1, 276.3], [-318.7, 290.7], [-326.4, 288.8], [-325.8, 286.7], [-328.3, 286.1], [-328.8, 288.1], [-334.8, 286.6], [-330.6, 270.3]], top: -4.79 },
      { ring: [[-326.2, 291.4], [-325.6, 289], [-318.7, 290.7], [-319.2, 292.4], [-319.5, 293.1]], top: -17.29 }
    ],
    roofs: [],
    outline: [[-313.2, 274.7], [-313.7, 276.6], [-315.1, 276.3], [-318.7, 290.7], [-319.5, 293.1], [-326.2, 291.4], [-325.6, 289], [-326.4, 288.8], [-325.8, 286.7], [-328.3, 286.1], [-328.8, 288.1], [-330.3, 287.7], [-334.8, 286.6], [-330.6, 270.3]],
    cornice: { out: 0.45, thick: 0.35, colour: EAVES.dark },
    balconies: [
      { on: [[-334.8, 286.6], [-330.6, 270.3]], s0: 1.2, s1: 15.63, floors: [-20.8, -17.8, -14.8, -11.8, -8.8], depth: 1.5, rail: 'timber' }
    ],
    doors: [
      { on: [[-330.6, 270.3], [-313.2, 274.7]], s: 9, w: 1.4, colour: [0.16, 0.09, 0.05] }
    ]
  },
  {
    // Skistrasse 3 (1914, four storeys and an attic; batch 10 of 11/1746/1007, −7.2) with the lower block on its east
    // (−13.77; the survey's sloping roof over that one's ground floor taken flat). Mapillary's 2013 view from the river
    // path south-west of it shows its west corner close by: white roughcast over a plinth of grey stone, dark frames
    // without shutters, a stack of balconies with dark boards at its south-west corner; the 2019 views from the north-
    // west show the flat roof and dark eaves. The east block's look is guessed.
    id: 'w124795037', name: 'the house at Skistrasse 3',
    exclude: [{ x: -320.7, z: 232, r: 3 }],
    floor: -23.8, storey: 3.2, base: -24.85, colour: C.roughcast, shutters: 0, bay: 1, plinth: 1.2, plinthColour:
    [0.3, 0.3, 0.29],
    parts: [
      { ring: [[-330.2, 233.7], [-330.7, 234.6], [-336.3, 231.3], [-329.9, 220.3], [-315.98, 228.43], [-311.4, 231.1], [-317.8, 242.1], [-323.1, 239.1], [-322.5, 238.1]], top: -7.2 },
      { ring: [[-311.62, 243.73], [-316.93, 240.61], [-311.4, 231.1], [-315.98, 228.43], [-305.47, 232.32], [-305.07, 232.56]], top: -13.77, colour: C.white }
    ],
    roofs: [],
    outline: [[-305.07, 232.56], [-311.62, 243.73], [-316.93, 240.61], [-317.8, 242.1], [-323.1, 239.1], [-322.5, 238.1], [-330.2, 233.7], [-330.7, 234.6], [-334.35, 232.45], [-336.3, 231.3], [-329.9, 220.3], [-315.98, 228.43], [-305.47, 232.32]],
    cornice: { out: 0.5, thick: 0.3, colour: EAVES.dark },
    balconies: [
      { on: [[-330.7, 234.6], [-336.3, 231.3]], s0: 0.4, s1: 6.1, floors: [-20.6, -17.4, -14.2, -11], depth: 1.5, rail: 'carved' }
    ],
    doors: [
      { on: [[-317.8, 242.1], [-323.1, 239.1]], s: 2.6, w: 1.3, colour: [0.14, 0.08, 0.045] }
    ]
  },
  {
    // The barn of Skistrasse 3 (1929; batch 12 of 11/1746/1007, its saddle roof's ridge −12.64), after Mapillary's 2013
    // view along the river path (sure) and the 2019 views from the north-west: dark brown boards all round, big double
    // doors on its south and west walls, a grey roof. Its few small windows are guessed.
    id: 'w124794994', name: 'the barn at Skistrasse 3',
    exclude: [{ x: -313.8, z: 208.1, r: 3 }],
    floor: -24.43, storey: 3.1, base: -25.48, colour: C.barn, shutters: 0, bay: 1.6, plinth: 0.3, winUpTo:
    true,
    parts: [
      { ring: [[-323.6, 201.9], [-303.7, 202.6], [-304.1, 214.4], [-324, 213.7]], roof: 0, timber: 'all', colour: C.barn }
    ],
    roofs: [
      { skin: 'slate', tris: [[-324.81, -12.64, 207.68, -323.81, -12.64, 207.72, -324.56, -15.29, 200.83], [-324.56, -15.29, 200.83, -323.81, -12.64, 207.72, -302.68, -15.29, 201.62], [-323.81, -12.64, 207.72, -303.92, -12.64, 208.43, -302.68, -15.29, 201.62], [-302.68, -15.29, 201.62, -303.92, -12.64, 208.43, -302.92, -12.64, 208.47], [-302.92, -12.64, 208.47, -303.92, -12.64, 208.43, -303.18, -15.17, 215.47], [-303.92, -12.64, 208.43, -323.81, -12.64, 207.72, -303.18, -15.17, 215.47], [-303.18, -15.17, 215.47, -323.81, -12.64, 207.72, -325.06, -15.17, 214.68], [-323.81, -12.64, 207.72, -324.81, -12.64, 207.68, -325.06, -15.17, 214.68]] }
    ],
    outline: [[-323.6, 201.9], [-303.7, 202.6], [-304.1, 214.4], [-324, 213.7]],
    doors: [
      { on: [[-304.1, 214.4], [-324, 213.7]], s: 10, w: 3, colour: [0.1, 0.06, 0.035], barn: true, garage: true },
      { on: [[-324, 213.7], [-323.6, 201.9]], s: 5.9, w: 2.6, colour: [0.1, 0.06, 0.035], barn: true, garage: true }
    ]
  },
  {
    // Skistrasse 7 (five storeys; the east half of batch 5 of 11/1746/1007, −3.71) and the east half of the low link
    // along its south (−17.29). No photograph shows it: light grey render, balconies with light bars on its east wall
    // and grey eaves are guessed.
    id: 'w124795009', name: 'the block at Skistrasse 7',
    exclude: [],
    floor: -23.72, storey: 3.1, base: -24.77, colour: C.lightGrey, shutters: 0, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-311, 292.4], [-311.5, 294.3], [-319.2, 292.4], [-315.1, 276.3], [-298.7, 280.4], [-302.8, 296.6], [-308.8, 295], [-308.3, 293.1]], top: -3.71 },
      { ring: [[-319.2, 292.4], [-311.5, 294.3], [-311, 292.4], [-310.9, 292.5], [-311.9, 296.4], [-320.2, 295.5], [-319.5, 293.1]], top: -17.29 }
    ],
    roofs: [],
    outline: [[-320.2, 295.5], [-319.2, 292.4], [-315.1, 276.3], [-298.7, 280.4], [-299, 281.55], [-302.8, 296.6], [-308.8, 295], [-308.3, 293.1], [-310.9, 292.5], [-311.9, 296.4]],
    cornice: { out: 0.45, thick: 0.35, colour: EAVES.grey },
    balconies: [
      { on: [[-298.7, 280.4], [-302.8, 296.6]], s0: 0.8, s1: 15.91, floors: [-20.62, -17.52, -14.42, -11.32, -8.22], depth: 1.5, rail: 'metal' }
    ],
    doors: [
      { on: [[-315.1, 276.3], [-298.7, 280.4]], s: 8, w: 1.4, colour: EAVES.grey }
    ]
  },
  {
    // The blocks east of the Skistrasse's lane (no address in the register; batch 8 of 11/1746/1006): three flat-roofed
    // parts of five and six storeys (−7.94, −6.56, −5.08). No photograph shows them: off-white and pale grey render,
    // balconies with light bars on the south-west and the east, grey eaves are guessed.
    id: 'w124794964', name: 'the blocks by the Skistrasse\'s lane',
    exclude: [{ x: -311.1, z: 335.2, r: 3 }],
    floor: -23.79, storey: 2.85, base: -24.84, colour: C.offWhite, shutters: 0, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-310.7, 320.4], [-312.1, 322.6], [-313.8, 321.5], [-318.8, 329.1], [-317.7, 329.8], [-322, 336.3], [-324.8, 334.4], [-325.9, 330.4], [-324, 327.5], [-323, 328.1], [-315.7, 317]], top: -7.94 },
      { ring: [[-303.8, 331.6], [-304.1, 331.5], [-309.6, 339.8], [-308.6, 340.5], [-312.6, 346.6], [-322.4, 340.1], [-322.6, 339], [-322.2, 338.5], [-323.1, 337.9], [-317.7, 329.8], [-318.8, 329.1], [-313.8, 321.5], [-310.5, 323.7], [-311, 324.4], [-309.7, 325.3], [-310.8, 327]], top: -6.56 },
      { ring: [[-300.7, 333.8], [-304.1, 331.5], [-309.6, 339.8], [-308.6, 340.5], [-313.5, 348], [-312.5, 348.6], [-312.8, 350.2], [-307.8, 353.5], [-306.4, 353.4], [-305.7, 352.4], [-304.7, 353], [-296.4, 340.3], [-301.1, 337.1], [-299.9, 335.3], [-301.2, 334.5]], top: -5.08, colour: C.paleGrey }
    ],
    roofs: [],
    outline: [[-315.7, 317], [-310.7, 320.4], [-312.1, 322.6], [-310.5, 323.7], [-311, 324.4], [-309.7, 325.3], [-310.8, 327], [-300.7, 333.8], [-301.2, 334.5], [-299.9, 335.3], [-301.1, 337.1], [-296.4, 340.3], [-304.7, 353], [-305.7, 352.4], [-306.4, 353.4], [-307.8, 353.5], [-312.8, 350.2], [-312.5, 348.6], [-313.5, 348], [-312.6, 346.6], [-322.4, 340.1], [-322.6, 339], [-322.2, 338.5], [-323.1, 337.9], [-322, 336.3], [-324.8, 334.4], [-324.9, 334.15], [-325.9, 330.4], [-324, 327.5], [-323, 328.1]],
    cornice: { out: 0.45, thick: 0.35, colour: EAVES.grey },
    balconies: [
      { on: [[-312.6, 346.6], [-322.4, 340.1]], s0: 0.8, s1: 10.96, floors: [-18.09, -15.24, -12.39, -9.54], depth: 1.6, rail: 'metal' },
      { on: [[-312.8, 350.2], [-307.8, 353.5]], s0: 0.6, s1: 5.39, floors: [-18.09, -15.24, -12.39, -9.54, -6.69], depth: 1.6, rail: 'metal' },
      { on: [[-304.7, 353], [-296.4, 340.3]], s0: 1, s1: 14.17, floors: [-18.09, -15.24, -12.39, -9.54, -6.69], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[-315.7, 317], [-310.7, 320.4]], s: 3, w: 1.4, colour: EAVES.grey }
    ]
  },
  {
    // Skistrasse 11 (five storeys up the slope, six at its foot; batch 13 of 11/1746/1007, its flat roof −4.05 over its
    // walls by 0.6 m). Mapillary's views from the north-west (2013, 2015; 63–74 m off, the bearings fit) show its north
    // and west walls: cream render, brown panels beside the windows (drawn as brown shutters), the staircase's tall
    // strip of glass on its north wall, grey eaves. The balconies with brown boards on its south wall are guessed. The
    // slab at the ground between it and Skistrasse 9 (batches 0 and 4) stays as it is.
    id: 'w124794983', name: 'the block at Skistrasse 11',
    exclude: [{ x: -279.4, z: 229.1, r: 3 }],
    floor: -23.77, storey: 3, base: -24.82, colour: C.cream, shutters: 3, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-268.7, 224.8], [-274.5, 239.6], [-290.1, 233.5], [-284.3, 218.7]], top: -4.05, eaves: 0.6 }
    ],
    roofs: [],
    outline: [[-290.1, 233.5], [-284.3, 218.7], [-268.7, 224.8], [-274.5, 239.6]],
    cornice: { out: 0.6, thick: 0.35, colour: EAVES.grey },
    balconies: [
      { on: [[-274.5, 239.6], [-290.1, 233.5]], s0: 1.2, s1: 15.55, floors: [-17.77, -14.77, -11.77, -8.77, -5.77], depth: 1.6, rail: 'timber' }
    ],
    doors: [
      { on: [[-284.3, 218.7], [-268.7, 224.8]], s: 8.38, w: 1.4, colour: [0.16, 0.09, 0.05] }
    ],
    stairs: [
      { on: [[-284.3, 218.7], [-268.7, 224.8]], s: 8.38, w: 1.2 }
    ]
  },
  {
    // Skistrasse 9 (five storeys up the slope, six at its foot; batch 22 of 11/1746/1007, −3.98, its roof 0.7 m over
    // its walls), the twin of Skistrasse 11 next door. No photograph shows it: white render, dark frames, the
    // staircase's glass on its north wall as at its twin, balconies with light bars on its south wall are guessed.
    id: 'w1530312554', name: 'the block at Skistrasse 9',
    exclude: [{ x: -282, z: 262.7, r: 3 }],
    floor: -23.82, storey: 3, base: -24.87, colour: C.white, shutters: 5, bay: 1, plinth: 0.35,
    parts: [
      { ring: [[-271.59, 258.79], [-274.37, 265.68], [-277.4, 273.09], [-292.42, 267.04], [-286.65, 252.73]], top: -3.98, eaves: 0.7 }
    ],
    roofs: [],
    outline: [[-286.65, 252.73], [-271.59, 258.79], [-277.4, 273.09], [-292.42, 267.04]],
    cornice: { out: 0.7, thick: 0.35, colour: EAVES.grey },
    balconies: [
      { on: [[-277.4, 273.09], [-292.42, 267.04]], s0: 1, s1: 15.19, floors: [-20.82, -17.82, -14.82, -11.82, -8.82, -5.82], depth: 1.6, rail: 'metal' }
    ],
    doors: [
      { on: [[-286.65, 252.73], [-271.59, 258.79]], s: 8.12, w: 1.4, colour: EAVES.grey }
    ],
    stairs: [
      { on: [[-286.65, 252.73], [-271.59, 258.79]], s: 8.12, w: 1.2 }
    ]
  },
  {
    // A garage of one high storey (batch 10 of 11/1746/1006, −16.77) between Skistrasse 7 and the blocks east of the
    // lane, which OpenStreetMap does not have; with its neighbours left out of the streamed tiles it would stand there
    // as a blank box. Grey render, two garage doors to the west and a row of small windows are guessed.
    id: null, name: 'the garage between the Skistrasse 7 and its lane',
    exclude: [{ x: -299.9, z: 312.7, r: 3 }],
    floor: -21.94, storey: 2.6, base: -22.99, colour: C.concrete, shutters: 0, bay: 1, plinth: 0.3, winUpTo:
    true,
    parts: [
      { ring: [[-299.1, 306.4], [-299.3, 306.2], [-304.7, 311.1], [-297.1, 319.2], [-295, 317.3], [-302.3, 309.5]], top: -16.77 }
    ],
    roofs: [],
    outline: [[-297.1, 319.2], [-304.7, 311.1], [-299.3, 306.2], [-299.1, 306.4], [-302.3, 309.5], [-295, 317.3]],
    cornice: { out: 0.25, thick: 0.25, colour: EAVES.grey },
    doors: [
      { on: [[-304.7, 311.1], [-297.1, 319.2]], s: 3.2, w: 2.5, colour: [0.45, 0.46, 0.46], garage: true },
      { on: [[-304.7, 311.1], [-297.1, 319.2]], s: 7.2, w: 2.5, colour: [0.45, 0.46, 0.46], garage: true }
    ]
  }
];
lowerHouses('skistrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id: the parts' union at
 * the ground; the houses OpenStreetMap draws apart within it none of their own
 */
export function groundOutlines(house) {
  const out = new Map([[house.id, [house.outline]]]);
  for (const id of house.also || []) out.set(id, []);
  return out;
}
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline];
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
  // the river path south-west of the Bolgenschanze, where the 2013 street view was taken: its gable with the name, the
  // gallery and the red restaurant, Skistrasse 4 at the right
  bolgen: [-382, -22.6, 296, -352, -16, 272],
  // over the meadow north-west of the barn, from about the window the 2019 views were taken from: the barn, the house of
  // 1914 and the Bolgenschanze beyond
  barn: [-371, -12, 178, -318, -18, 222],
  // the Skistrasse's lane north of Skistrasse 8a, looking south-east along it: Skistrasse 5 and 7, the blocks east of the
  // lane, the Süesswichel at the end
  lane: [-327, -21.8, 300, -318, -14, 345],
  // north-west of Skistrasse 11 and 9 by the road, where the 2013 and 2015 views were taken
  twins: [-304, -20.5, 180, -281, -10, 240],
  // the road north of the block at the foot of the Bolgen piste (the 2013 view), the Ricoda and the Etrusca off to the left
  piste: [-451, -23.6, 452, -455, -16, 508],
  // above the Skistrasse's lane east of the Etrusca, looking west at it and the Ricoda, the larch chalet beyond
  etrusca: [-338, -10, 425, -378, -12, 402]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
