// The houses of the upper Dischma and the alps north and east of Davos Dorf (js/dischma-oben.js), grouped by hamlet or alp:
// below the Teufi the farm at Dischmastrasse 103 with its stable, the house at 105 and the barn at Dischmaweg 28.1; the hut
// and the stable of the Lucksch Alp; at the Teufi the chalets, the Restaurant Teufi, its barns and the Ferienhaus and the
// Wohnhaus Teufi on the slope above (Dischmastrasse 80 to 117); the hut and the stable high in the Rüedisch Tälli; round the
// Gulrigenhaus and the Gulerigenhus (Dischmastrasse 82 and 119, the Rüedisch Tälliweg) their houses, barns and sheds; at
// Dürrboden the Jagdhütte, the Ferienhaus Dischma and the alp's stables; on the Flüela side the stable on the Pedrabärg,
// the barn and the Madställi on the Pedrameder and the Alphütte on the Flüelameder; the huts of the Mönchalp; the service
// building on the Pischa; the hut and the stable of the Alp Vereina: the round's buildings (yf-a … yf-zu) by hand in one
// module, but the Pischabahn's top station (the Bergrestaurant Flüelaberg, Pischa 1), which holds the rope's end
// (js/bergbahnen.js LIFT_PORTALS). Each its surveyed volumes, its roofs and its look. Pure data and frame maths, shared
// by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no views of any of them and no web search could be made this round, so every look here is
// guessed after its hamlet's or alp's style (said at each house); the shapes and heights are the survey's.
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
    // The farmhouse at Dischmastrasse 103 (before 1919, two storeys in the Swiss building register) with its stable at
    // 103.1 built on to its north-east end: the survey has both in one batch (ridge 152.3; batch 0 of 11/1770/988, 490
    // m²), which the stable's entry takes out; this is its south-west end under its own roof. No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): a whitewashed stone ground floor under dark
    // logs, green shutters and a carved balcony to the valley are guessed after the farms and chalets of the Teufi in the
    // Dischma (whitewashed ground floors under dark logs or larch boards, green or brown shutters, timber balconies to the
    // valley).
    id: 'w314876850', name: 'the farmhouse at Dischmastrasse 103',
    exclude: [],
    floor: 136.55, storey: 2.68, base: 135.5, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 139.23, colour: C.logs },
    parts: [
      { ring: [[3836.34, 2128.41], [3845.32, 2118.5], [3847.11, 2120.13], [3854.37, 2127.1], [3845.59, 2136.79]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3845.63, 145.82, 2137.5, 3842.11, 148.67, 2133.64, 3841.78, 148.67, 2134.01],
        [3841.78, 148.67, 2134.01, 3842.11, 148.67, 2133.64, 3837.93, 145.82, 2130.52],
        [3842.11, 148.67, 2133.64, 3838.26, 145.82, 2130.15, 3837.93, 145.82, 2130.52],
        [3837.93, 145.82, 2130.52, 3838.26, 145.82, 2130.15, 3835.63, 144.77, 2128.45],
        [3847.11, 145.76, 2120.13, 3847.44, 145.76, 2119.76, 3846.74, 145.59, 2119.79],
        [3847.44, 145.76, 2119.76, 3845.28, 144.77, 2117.8, 3846.74, 145.59, 2119.79],
        [3846.74, 145.59, 2119.79, 3845.28, 144.77, 2117.8, 3846.21, 145.59, 2120.38],
        [3845.28, 144.77, 2117.8, 3835.63, 144.77, 2128.45, 3846.21, 145.59, 2120.38],
        [3835.63, 144.77, 2128.45, 3838.26, 145.82, 2130.15, 3846.21, 145.59, 2120.38],
        [3846.21, 145.59, 2120.38, 3838.26, 145.82, 2130.15, 3846.71, 145.82, 2120.83],
        [3838.26, 145.82, 2130.15, 3842.11, 148.67, 2133.64, 3846.71, 145.82, 2120.83],
        [3846.71, 145.82, 2120.83, 3842.11, 148.67, 2133.64, 3850.56, 148.67, 2124.32],
        [3850.56, 148.67, 2124.32, 3842.11, 148.67, 2133.64, 3854.04, 146.09, 2127.47],
        [3842.11, 148.67, 2133.64, 3845.63, 145.82, 2137.5, 3854.04, 146.09, 2127.47],
        [3854.04, 146.09, 2127.47, 3845.63, 145.82, 2137.5, 3854.75, 145.82, 2127.43],
        [3846.21, 149.34, 2120.38, 3851.42, 152.26, 2125.09, 3846.74, 149.34, 2119.79],
        [3851.42, 152.26, 2125.09, 3865.39, 152.26, 2109.66, 3846.74, 149.34, 2119.79]
      ]
    }],
    steps: [
      [3846.74, 149.34, 2119.79, 3846.74, 145.59, 2119.79, 3846.21, 149.34, 2120.38],
      [3846.74, 145.59, 2119.79, 3846.21, 145.59, 2120.38, 3846.21, 149.34, 2120.38],
      [3846.21, 145.59, 2120.38, 3846.71, 145.82, 2120.83, 3846.21, 149.34, 2120.38],
      [3846.71, 145.82, 2120.83, 3850.56, 148.67, 2124.32, 3846.21, 149.34, 2120.38],
      [3846.21, 149.34, 2120.38, 3850.56, 148.67, 2124.32, 3851.42, 152.26, 2125.09],
      [3851.42, 152.26, 2125.09, 3850.56, 148.67, 2124.32, 3854.04, 150.79, 2127.47],
      [3850.56, 148.67, 2124.32, 3854.04, 146.09, 2127.47, 3854.04, 150.79, 2127.47]
    ],
    outline: [[3836.34, 2128.41], [3845.32, 2118.5], [3847.11, 2120.13], [3854.37, 2127.1], [3845.59, 2136.79]],
    balconies: [
      { on: [[3836.34, 2128.41], [3845.59, 2136.79]], s0: 0.5, s1: 11.75, floors: [139.23, 141.91], depth: 1.1, rail: 'carved' },
      { on: [[3836.34, 2128.41], [3845.59, 2136.79]], s0: 5, s1: 10.5, floors: [144.59], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[3836.34, 2128.41], [3845.59, 2136.79]], s: 6.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3856.98, 2120.29, 153.16]]
  },
  {
    // The long stable of 1986–90 at Dischmastrasse 103.1 built on to the farmhouse at number 103 under one line of roofs
    // (the batch holds both, see there); the survey's slabs under the ground by its north-east end (a pit) are taken out
    // with it, nothing drawn. No photograph shows it (Mapillary has no views here; no web search could be made this
    // round): dark boards over a rendered foot with a row of small stable windows and hay doors are guessed after the
    // barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w1525791673', name: 'the stable at Dischmastrasse 103.1',
    exclude: [{ x: 3854.9, z: 2119.3, r: 3 }, { x: 3870.3, z: 2104.3, r: 3 }],
    floor: 137.39, storey: 3.22, base: 136.34, colour: C.offWhite, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 140.61, colour: C.barn },
    winUpTo: 140.61,
    parts: [
      { ring: [[3847.11, 2120.13], [3863.68, 2101.83], [3873.35, 2110.59], [3856.59, 2129.1], [3854.37, 2127.1]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3854.37, 146.09, 2127.1, 3854.04, 146.09, 2127.47, 3854.75, 145.82, 2127.43],
        [3866.49, 147.4, 2118.17, 3866.86, 147.18, 2118.51, 3870.23, 147.4, 2114.04],
        [3866.86, 147.18, 2118.51, 3874.06, 147.18, 2110.56, 3870.23, 147.4, 2114.04],
        [3874.06, 147.18, 2110.56, 3868.52, 150.35, 2106.21, 3870.23, 147.4, 2114.04],
        [3870.23, 147.4, 2114.04, 3868.52, 150.35, 2106.21, 3865.39, 150.35, 2109.66],
        [3865.39, 150.35, 2109.66, 3868.52, 150.35, 2106.21, 3860.56, 147.4, 2105.28],
        [3856.81, 147.4, 2109.41, 3860.56, 147.4, 2105.28, 3856.44, 147.18, 2109.08],
        [3856.44, 147.18, 2109.08, 3860.56, 147.4, 2105.28, 3863.65, 147.18, 2101.13],
        [3860.56, 147.4, 2105.28, 3868.52, 150.35, 2106.21, 3863.65, 147.18, 2101.13],
        [3863.65, 147.18, 2101.13, 3868.52, 150.35, 2106.21, 3868.85, 150.35, 2105.84],
        [3868.52, 150.35, 2106.21, 3874.06, 147.18, 2110.56, 3868.85, 150.35, 2105.84],
        [3870.6, 149.34, 2114.38, 3870.23, 149.54, 2114.04, 3856.62, 149.34, 2129.81],
        [3856.62, 149.34, 2129.81, 3870.23, 149.54, 2114.04, 3854.04, 150.79, 2127.47],
        [3870.23, 149.54, 2114.04, 3865.39, 152.26, 2109.66, 3854.04, 150.79, 2127.47],
        [3854.04, 150.79, 2127.47, 3865.39, 152.26, 2109.66, 3851.42, 152.26, 2125.09],
        [3851.42, 152.26, 2125.09, 3865.39, 152.26, 2109.66, 3846.74, 149.34, 2119.79],
        [3865.39, 152.26, 2109.66, 3860.56, 149.54, 2105.28, 3846.74, 149.34, 2119.79],
        [3860.56, 149.54, 2105.28, 3860.19, 149.34, 2104.94, 3846.74, 149.34, 2119.79]
      ]
    }],
    steps: [
      [3865.39, 152.26, 2109.66, 3865.39, 150.35, 2109.66, 3860.56, 149.54, 2105.28],
      [3865.39, 150.35, 2109.66, 3860.56, 147.4, 2105.28, 3860.56, 149.54, 2105.28],
      [3870.23, 147.4, 2114.04, 3865.39, 150.35, 2109.66, 3870.23, 149.54, 2114.04],
      [3865.39, 150.35, 2109.66, 3865.39, 152.26, 2109.66, 3870.23, 149.54, 2114.04]
    ],
    outline: [[3847.11, 2120.13], [3863.68, 2101.83], [3873.35, 2110.59], [3856.59, 2129.1], [3854.37, 2127.1]],
    doors: [
      { on: [[3847.11, 2120.13], [3854.37, 2127.1]], s: 5.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3856.59, 2129.1], [3873.35, 2110.59]], s: 12.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1981–85 at Dischmastrasse 105 (three storeys in the Swiss building register) under a saddle roof (ridge
    // 159.8; batches 3 and 1 of 11/1771/988, 208 m², with the garage on its west the survey has apart and OpenStreetMap
    // not). No photograph shows it (Mapillary has no views here; no web search could be made this round): cream render
    // under a storey of larch boards, brown shutters, timber balconies to the valley and a garage door are guessed after
    // the farms and chalets of the Teufi in the Dischma (whitewashed ground floors under dark logs or larch boards, green
    // or brown shutters, timber balconies to the valley).
    id: 'w314876917', name: 'the house at Dischmastrasse 105',
    exclude: [{ x: 3920.9, z: 2133.1, r: 3 }, { x: 3933.2, z: 2137.7, r: 3 }],
    floor: 146.8, storey: 3.1, base: 143.3, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 153, colour: C.larch },
    parts: [
      { ring: [[3920.4, 2137.81], [3925.36, 2131.75], [3921.45, 2128.55], [3916.49, 2134.61]], top: 149.52 },
      { ring: [[3933.64, 2147.65], [3939.01, 2142.27], [3937.77, 2141.03], [3941.91, 2136.89], [3932.86, 2127.84], [3930.58, 2130.12], [3931.77, 2131.31], [3924.53, 2138.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [3938.71, 159.83, 2132.27, 3938.01, 159.83, 2132.98, 3943.33, 156.81, 2136.89],
        [3943.33, 156.81, 2136.89, 3938.01, 159.83, 2132.98, 3939.19, 156.81, 2141.03],
        [3938.01, 159.83, 2132.98, 3928.49, 159.83, 2142.51, 3939.19, 156.81, 2141.03],
        [3940.43, 156, 2142.27, 3939.19, 156.81, 2141.03, 3933.64, 156, 2149.07],
        [3939.19, 156.81, 2141.03, 3928.49, 159.83, 2142.51, 3933.64, 156, 2149.07],
        [3933.64, 156, 2149.07, 3928.49, 159.83, 2142.51, 3927.78, 159.83, 2143.22],
        [3927.78, 159.83, 2143.22, 3928.49, 159.83, 2142.51, 3923.12, 156.78, 2138.56],
        [3923.12, 156.78, 2138.56, 3928.49, 159.83, 2142.51, 3930.36, 156.78, 2131.31],
        [3928.49, 159.83, 2142.51, 3938.01, 159.83, 2132.98, 3930.36, 156.78, 2131.31],
        [3929.17, 156, 2130.12, 3930.36, 156.78, 2131.31, 3932.86, 156, 2126.43],
        [3930.36, 156.78, 2131.31, 3938.01, 159.83, 2132.98, 3932.86, 156, 2126.43],
        [3938.01, 159.83, 2132.98, 3938.71, 159.83, 2132.27, 3932.86, 156, 2126.43]
      ]
    }],
    outline: [[3933.64, 2147.65], [3939.01, 2142.27], [3937.77, 2141.03], [3941.91, 2136.89], [3932.86, 2127.84], [3930.58, 2130.12], [3931.77, 2131.31], [3924.53, 2138.56]],
    more: [{ id: 'w314876917', ring: [[3920.4, 2137.81], [3925.36, 2131.75], [3921.45, 2128.55], [3916.49, 2134.61]] }],
    balconies: [
      { on: [[3924.53, 2138.56], [3933.64, 2147.65]], s0: 0.5, s1: 12.25, floors: [149.9, 153], depth: 1.3, rail: 'timber' },
      { on: [[3924.53, 2138.56], [3933.64, 2147.65]], s0: 3, s1: 8.25, floors: [156.1], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[3916.49, 2134.61], [3920.4, 2137.81]], s: 2.53, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[3916.49, 2134.61], [3920.4, 2137.81]], s: 2.53, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ],
    chimneys: [[3934.25, 2135.47, 160.73]]
  },
  {
    // A barn of before 1919 at Dischmaweg 28.1 on the valley floor (ridge 153.6; batch 0 of 11/1771/984, 48 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): dark boards over a rubble
    // foot and a hay door are guessed after the barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w314876901', name: 'the barn at Dischmaweg 28.1',
    exclude: [{ x: 3953.8, z: 2586.9, r: 3 }],
    floor: 145.1, storey: 3.3, base: 144.05, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 148.4, colour: C.barn },
    winUpTo: 148.4,
    parts: [
      { ring: [[3951.69, 2591.44], [3958.58, 2587.94], [3955.79, 2582.45], [3948.9, 2585.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3949.31, 153.63, 2588.97, 3950.21, 153.63, 2588.52, 3947.56, 151.98, 2585.51],
        [3950.21, 153.63, 2588.52, 3957.09, 153.63, 2585.02, 3947.56, 151.98, 2585.51],
        [3947.56, 151.98, 2585.51, 3957.09, 153.63, 2585.02, 3956.22, 151.98, 2581.11],
        [3956.22, 151.98, 2581.11, 3957.09, 153.63, 2585.02, 3957.98, 153.63, 2584.56],
        [3957.98, 153.63, 2584.56, 3957.09, 153.63, 2585.02, 3959.92, 152, 2588.38],
        [3957.09, 153.63, 2585.02, 3950.21, 153.63, 2588.52, 3959.92, 152, 2588.38],
        [3959.92, 152, 2588.38, 3950.21, 153.63, 2588.52, 3951.25, 152, 2592.78],
        [3950.21, 153.63, 2588.52, 3949.31, 153.63, 2588.97, 3951.25, 152, 2592.78]
      ]
    }],
    outline: [[3951.69, 2591.44], [3958.58, 2587.94], [3955.79, 2582.45], [3948.9, 2585.95]],
    doors: [
      { on: [[3958.58, 2587.94], [3955.79, 2582.45]], s: 3.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[3951.69, 2591.44], [3958.58, 2587.94]], s: 3.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of before 1919 at Lucksch Alpweg 6 on the Lucksch Alp high above the Teufi (one storey in the Swiss
    // building register; ridge 320.5; batch 1 of 11/1771/993, 63 m²). No photograph shows it (Mapillary has no views here;
    // no web search could be made this round): grey weathered logs over a rubble ground floor and a row of small windows
    // are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w965239523', name: 'the hut at Lucksch Alpweg 6',
    exclude: [{ x: 3995.8, z: 1570.1, r: 3 }],
    floor: 312.34, storey: 3.13, base: 311.29, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 315.47, colour: C.greyLogs },
    winUpTo: 315.47,
    parts: [
      { ring: [[3993.97, 1575.49], [4001.18, 1571.75], [3997.63, 1564.9], [3990.42, 1568.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4002.19, 318.68, 1572.08, 3999.46, 320.48, 1568.42, 3993.65, 318.68, 1576.5],
        [3999.46, 320.48, 1568.42, 3992.25, 320.48, 1572.15, 3993.65, 318.68, 1576.5],
        [3993.65, 318.68, 1576.5, 3992.25, 320.48, 1572.15, 3991.58, 320.48, 1572.49],
        [3991.58, 320.48, 1572.49, 3992.25, 320.48, 1572.15, 3989.41, 318.67, 1568.31],
        [3989.41, 318.67, 1568.31, 3992.25, 320.48, 1572.15, 3997.95, 318.67, 1563.89],
        [3992.25, 320.48, 1572.15, 3999.46, 320.48, 1568.42, 3997.95, 318.67, 1563.89],
        [3997.95, 318.67, 1563.89, 3999.46, 320.48, 1568.42, 4000.12, 320.48, 1568.07],
        [3999.46, 320.48, 1568.42, 4002.19, 318.68, 1572.08, 4000.12, 320.48, 1568.07]
      ]
    }],
    outline: [[3993.97, 1575.49], [4001.18, 1571.75], [3997.63, 1564.9], [3990.42, 1568.63]],
    doors: [
      { on: [[4001.18, 1571.75], [3997.63, 1564.9]], s: 3.86, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[3994.98, 1571.74, 321.38]]
  },
  {
    // The stable of the Lucksch Alp at Lucksch Alpweg 6.1 (before 1919; ridge 319.8; batch 0 of 11/1771/993, 79 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): grey weathered boards
    // over a rubble foot and a stable door are guessed after the alp huts and stables round Davos (grey weathered logs and
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w965239522', name: 'the stable at Lucksch Alpweg 6.1',
    exclude: [{ x: 4000.5, z: 1583.4, r: 3 }],
    floor: 310.84, storey: 3.13, base: 309.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 313.97, colour: C.greyLogs },
    winUpTo: 313.97,
    parts: [
      { ring: [[4000.09, 1590.04], [4006.26, 1586.51], [4000.76, 1576.88], [3994.59, 1580.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [3999.81, 317.24, 1591.06, 3996.2, 319.78, 1583.21, 3995.54, 319.78, 1583.59],
        [3995.54, 319.78, 1583.59, 3996.2, 319.78, 1583.21, 3993.57, 318.36, 1580.13],
        [3993.57, 318.36, 1580.13, 3996.2, 319.78, 1583.21, 4001.04, 318.37, 1575.86],
        [3996.2, 319.78, 1583.21, 4002.37, 319.78, 1579.69, 4001.04, 318.37, 1575.86],
        [4001.04, 318.37, 1575.86, 4002.37, 319.78, 1579.69, 4003.02, 319.78, 1579.32],
        [4003.02, 319.78, 1579.32, 4002.37, 319.78, 1579.69, 4007.29, 317.24, 1586.79],
        [4002.37, 319.78, 1579.69, 3996.2, 319.78, 1583.21, 4007.29, 317.24, 1586.79],
        [3996.2, 319.78, 1583.21, 3999.81, 317.24, 1591.06, 4007.29, 317.24, 1586.79]
      ]
    }],
    outline: [[4000.09, 1590.04], [4006.26, 1586.51], [4000.76, 1576.88], [3994.59, 1580.41]],
    doors: [
      { on: [[4006.26, 1586.51], [4000.76, 1576.88]], s: 5.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1981–85 at Dischmastrasse 80 at the Teufi (two storeys in the Swiss building register) under a saddle
    // roof (ridge 146.2; batch 2 of 11/1771/986, 103 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round): white render under a storey of larch boards, green shutters and timber balconies
    // to the valley are guessed after the farms and chalets of the Teufi in the Dischma (whitewashed ground floors under
    // dark logs or larch boards, green or brown shutters, timber balconies to the valley).
    id: 'w1525791677', name: 'the house at Dischmastrasse 80',
    exclude: [{ x: 4011.2, z: 2393, r: 3 }],
    floor: 135.5, storey: 2.65, base: 134.45, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 140.8, colour: C.larch },
    parts: [
      { ring: [[4010.2, 2400.44], [4004.82, 2392.35], [4011.73, 2387.74], [4011.13, 2386.84], [4012.82, 2385.71], [4018.81, 2394.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4009.64, 143.25, 2403.21, 4007.64, 146.21, 2396.6, 4005.98, 146.21, 2397.7],
        [4005.98, 146.21, 2397.7, 4007.64, 146.21, 2396.6, 4002.04, 142.86, 2391.8],
        [4002.04, 142.86, 2391.8, 4007.64, 146.21, 2396.6, 4008.96, 142.86, 2387.19],
        [4007.64, 146.21, 2396.6, 4016.25, 146.21, 2390.87, 4008.96, 142.86, 2387.19],
        [4008.36, 142.35, 2386.28, 4008.96, 142.86, 2387.19, 4013.38, 142.35, 2382.94],
        [4008.96, 142.86, 2387.19, 4016.25, 146.21, 2390.87, 4013.38, 142.35, 2382.94],
        [4013.38, 142.35, 2382.94, 4016.25, 146.21, 2390.87, 4017.92, 146.21, 2389.76],
        [4017.92, 146.21, 2389.76, 4016.25, 146.21, 2390.87, 4019.15, 145.21, 2391.61],
        [4019.15, 145.21, 2391.61, 4016.25, 146.21, 2390.87, 4017.48, 145.21, 2392.71],
        [4017.48, 145.21, 2392.71, 4016.25, 146.21, 2390.87, 4014.13, 145.21, 2394.95],
        [4016.25, 146.21, 2390.87, 4007.64, 146.21, 2396.6, 4014.13, 145.21, 2394.95],
        [4007.64, 146.21, 2396.6, 4009.64, 143.25, 2403.21, 4014.13, 145.21, 2394.95],
        [4009.64, 143.25, 2403.21, 4019.67, 143.25, 2396.53, 4014.13, 145.21, 2394.95],
        [4014.13, 145.21, 2394.95, 4019.67, 143.25, 2396.53, 4017.49, 145.21, 2392.72],
        [4019.67, 143.25, 2396.53, 4020.21, 144.35, 2393.21, 4017.49, 145.21, 2392.72],
        [4017.49, 145.21, 2392.72, 4020.21, 144.35, 2393.21, 4019.15, 145.21, 2391.61]
      ]
    }],
    outline: [[4010.2, 2400.44], [4004.82, 2392.35], [4011.73, 2387.74], [4011.13, 2386.84], [4012.82, 2385.71], [4018.81, 2394.7]],
    balconies: [
      { on: [[4004.82, 2392.35], [4010.2, 2400.44]], s0: 0.5, s1: 9, floors: [138.15, 140.8], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4018.81, 2394.7], [4012.82, 2385.71]], s: 5.4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4010.66, 2395.67, 147.11]]
  },
  {
    // A house of 1981–85 at Dischmastrasse 80a beside number 80 (two storeys in the Swiss building register) under two
    // saddle roofs (ridge 146.0; batches 1 and 0 of 11/1771/986, 157 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round): off-white render under a storey of larch boards, brown shutters and
    // timber balconies to the valley are guessed after the farms and chalets of the Teufi in the Dischma (whitewashed
    // ground floors under dark logs or larch boards, green or brown shutters, timber balconies to the valley).
    id: 'w314876851', name: 'the house at Dischmastrasse 80a',
    exclude: [{ x: 4019.7, z: 2391.9, r: 3 }, { x: 4026.4, z: 2398.7, r: 3 }],
    floor: 136.19, storey: 3.3, base: 135.14, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 139.49, colour: C.larch },
    parts: [
      { ring: [[4015.57, 2389.84], [4020.73, 2386.41], [4024.18, 2391.58]], roof: 0 },
      { ring: [[4023.22, 2390.14], [4024.39, 2389.36], [4033.66, 2403.29], [4026.4, 2408.11], [4018.36, 2396.02]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4017.48, 145.77, 2392.71, 4019.15, 145.77, 2391.61, 4015.57, 143.88, 2389.84],
        [4019.15, 145.77, 2391.61, 4022.64, 145.77, 2389.28, 4015.57, 143.88, 2389.84],
        [4014.74, 143.06, 2388.59, 4015.57, 143.88, 2389.84, 4021.15, 143.06, 2384.33],
        [4015.57, 143.88, 2389.84, 4022.64, 145.77, 2389.28, 4021.15, 143.06, 2384.33],
        [4021.15, 143.06, 2384.33, 4022.64, 145.77, 2389.28, 4023.89, 145.77, 2388.45],
        [4026.44, 143.08, 2392.45, 4026.52, 143.08, 2392.4, 4026.06, 143.47, 2391.87],
        [4026.52, 143.08, 2392.4, 4023.89, 145.77, 2388.45, 4026.06, 143.47, 2391.87],
        [4026.06, 143.47, 2391.87, 4023.89, 145.77, 2388.45, 4024.18, 144.2, 2391.58],
        [4023.89, 145.77, 2388.45, 4022.64, 145.77, 2389.28, 4024.18, 144.2, 2391.58],
        [4024.18, 144.2, 2391.58, 4022.64, 145.77, 2389.28, 4021.64, 145.18, 2391.19],
        [4022.64, 145.77, 2389.28, 4019.15, 145.77, 2391.61, 4021.64, 145.18, 2391.19],
        [4021.64, 145.18, 2391.19, 4019.15, 145.77, 2391.61, 4020.19, 145.18, 2392.16],
        [4019.19, 143.08, 2397.27, 4018.86, 143.41, 2396.78, 4015.5, 143.08, 2399.72],
        [4014.2, 144.41, 2397.77, 4015.5, 143.08, 2399.72, 4015.45, 144.41, 2396.94],
        [4015.5, 143.08, 2399.72, 4018.86, 143.41, 2396.78, 4015.45, 144.41, 2396.94],
        [4015.45, 144.41, 2396.94, 4018.86, 143.41, 2396.78, 4018.81, 144.41, 2394.7],
        [4018.86, 143.41, 2396.78, 4019.25, 143.93, 2395.43, 4018.81, 144.41, 2394.7],
        [4019.25, 143.93, 2395.43, 4020.19, 145.18, 2392.16, 4018.81, 144.41, 2394.7],
        [4018.81, 144.41, 2394.7, 4020.19, 145.18, 2392.16, 4017.49, 145.77, 2392.72],
        [4020.19, 145.18, 2392.16, 4019.15, 145.77, 2391.61, 4017.49, 145.77, 2392.72],
        [4019.15, 145.77, 2391.61, 4017.48, 145.77, 2392.71, 4017.49, 145.77, 2392.72],
        [4017.48, 145.77, 2392.71, 4014.13, 145.77, 2394.95, 4017.49, 145.77, 2392.72]
      ]
    }, {
      skin: 'roof',
      tris: [
        [4018.36, 143.77, 2396.02, 4030.21, 145.97, 2405.58, 4019.25, 144.28, 2395.43],
        [4030.21, 145.97, 2405.58, 4020.94, 145.97, 2391.66, 4019.25, 144.28, 2395.43],
        [4019.25, 144.28, 2395.43, 4020.94, 145.97, 2391.66, 4020.19, 145.53, 2392.16],
        [4020.19, 145.53, 2392.16, 4020.94, 145.97, 2391.66, 4020.52, 145.97, 2391.02],
        [4020.52, 145.97, 2391.02, 4020.94, 145.97, 2391.66, 4021.64, 145.53, 2391.19],
        [4021.64, 145.53, 2391.19, 4020.94, 145.97, 2391.66, 4024.18, 144.55, 2391.58],
        [4020.94, 145.97, 2391.66, 4030.21, 145.97, 2405.58, 4024.18, 144.55, 2391.58],
        [4022.39, 143.04, 2388.89, 4022.56, 144.55, 2389.16, 4024.81, 143.04, 2387.28],
        [4022.56, 144.55, 2389.16, 4023.22, 144.55, 2390.14, 4024.81, 143.04, 2387.28],
        [4023.22, 144.55, 2390.14, 4024.18, 144.55, 2391.58, 4024.81, 143.04, 2387.28],
        [4024.81, 143.04, 2387.28, 4024.18, 144.55, 2391.58, 4035.74, 143.04, 2403.71],
        [4024.18, 144.55, 2391.58, 4030.21, 145.97, 2405.58, 4035.74, 143.04, 2403.71],
        [4035.74, 143.04, 2403.71, 4030.21, 145.97, 2405.58, 4031.04, 145.97, 2406.83],
        [4031.04, 145.97, 2406.83, 4030.21, 145.97, 2405.58, 4025.98, 143.04, 2410.19],
        [4030.21, 145.97, 2405.58, 4018.36, 143.77, 2396.02, 4025.98, 143.04, 2410.19],
        [4018.36, 143.77, 2396.02, 4017.11, 143.04, 2396.85, 4025.98, 143.04, 2410.19]
      ]
    }],
    steps: [
      [4019.25, 143.93, 2395.43, 4015.92, 143.93, 2397.64, 4018.36, 143.42, 2396.02],
      [4020.94, 145.97, 2391.66, 4021.64, 145.53, 2391.19, 4020.19, 145.53, 2392.16]
    ],
    outline: [[4018.36, 2396.02], [4026.4, 2408.11], [4033.66, 2403.29], [4024.39, 2389.36], [4023.22, 2390.14], [4020.73, 2386.41], [4015.57, 2389.84], [4022.34, 2391.21]],
    balconies: [
      { on: [[4015.57, 2389.84], [4024.18, 2391.58]], s0: 0.5, s1: 4.5, floors: [139.49], depth: 1.3, rail: 'timber' },
      { on: [[4015.57, 2389.84], [4024.18, 2391.58]], s0: 3.75, s1: 6, floors: [142.79], depth: 1.3, rail: 'timber' },
      { on: [[4018.36, 2396.02], [4026.4, 2408.11]], s0: 0.5, s1: 14, floors: [139.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4024.18, 2391.58], [4020.73, 2386.41]], s: 3.11, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4019.98, 2389.98, 146.67]]
  },
  {
    // A house of 1971–80 at Dischmastrasse 107 above the road (two storeys in the Swiss building register) under a saddle
    // roof with a lower wing on its west (ridge 180.6; batches 1 and 0 of 11/1771/987, 152 m²); the survey's flat slabs at
    // the ground on its east (a terrace over a cellar, no OpenStreetMap building) are taken out with it, nothing drawn. No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): white render under a
    // storey of dark logs, brown shutters and timber balconies to the valley are guessed after the farms and chalets of
    // the Teufi in the Dischma (whitewashed ground floors under dark logs or larch boards, green or brown shutters, timber
    // balconies to the valley).
    id: 'w314876905', name: 'the house at Dischmastrasse 107',
    exclude: [{ x: 4025.8, z: 2272.5, r: 3 }, { x: 4032.7, z: 2271.8, r: 3 }, { x: 4043.7, z: 2278.1, r: 3 }],
    floor: 165.94, storey: 2.65, base: 164.89, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 173.89, colour: C.logs },
    parts: [
      { ring: [[4025.42, 2270.3], [4022.85, 2272.69], [4027.37, 2277.55], [4029.94, 2275.16]], roof: 0 },
      { ring: [[4030.67, 2263.39], [4024.41, 2269.22], [4034.65, 2280.22], [4040.91, 2274.39]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4025.42, 176.26, 2270.3, 4025.39, 177.53, 2275.41, 4027.95, 177.53, 2273.02],
        [4027.95, 177.53, 2273.02, 4025.39, 177.53, 2275.41, 4029.94, 176.4, 2275.16],
        [4030.96, 175.83, 2276.25, 4029.94, 176.4, 2275.16, 4027.3, 175.83, 2279.67],
        [4029.94, 176.4, 2275.16, 4025.39, 177.53, 2275.41, 4027.3, 175.83, 2279.67],
        [4027.3, 175.83, 2279.67, 4025.39, 177.53, 2275.41, 4024.29, 177.53, 2276.44],
        [4024.29, 177.53, 2276.44, 4025.39, 177.53, 2275.41, 4020.73, 175.75, 2272.62],
        [4025.39, 177.53, 2275.41, 4025.42, 176.26, 2270.3, 4020.73, 175.75, 2272.62],
        [4025.42, 176.26, 2270.3, 4024.41, 175.76, 2269.22, 4020.73, 175.75, 2272.62],
        [4020.73, 175.75, 2272.62, 4024.41, 175.76, 2269.22, 4028.61, 175.75, 2265.29],
        [4028.61, 175.75, 2265.29, 4024.41, 175.76, 2269.22, 4028.62, 175.76, 2265.3]
      ]
    }, {
      skin: 'roof',
      tris: [
        [4027.23, 180.57, 2272.98, 4027.59, 180.57, 2272.64, 4023.7, 177.51, 2269.2],
        [4023.7, 177.51, 2269.2, 4027.59, 180.57, 2272.64, 4030.69, 177.52, 2262.69],
        [4027.59, 180.57, 2272.64, 4033.85, 180.57, 2266.81, 4030.69, 177.52, 2262.69],
        [4030.69, 177.52, 2262.69, 4033.85, 180.57, 2266.81, 4034.21, 180.57, 2266.47],
        [4034.21, 180.57, 2266.47, 4033.85, 180.57, 2266.81, 4041.62, 176.63, 2274.42],
        [4033.85, 180.57, 2266.81, 4027.59, 180.57, 2272.64, 4041.62, 176.63, 2274.42],
        [4041.62, 176.63, 2274.42, 4027.59, 180.57, 2272.64, 4034.63, 176.63, 2280.93],
        [4027.59, 180.57, 2272.64, 4027.23, 180.57, 2272.98, 4034.63, 176.63, 2280.93]
      ]
    }],
    outline: [[4030.67, 2263.39], [4024.41, 2269.22], [4025.42, 2270.3], [4022.85, 2272.69], [4027.37, 2277.55], [4029.94, 2275.16], [4034.65, 2280.22], [4040.91, 2274.39]],
    balconies: [
      { on: [[4022.85, 2272.69], [4027.37, 2277.55]], s0: 0.5, s1: 6, floors: [168.59, 171.24, 173.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4034.65, 2280.22], [4040.91, 2274.39]], s: 4.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4026.05, 2273.56, 178.43]]
  },
  {
    // One of the two houses of 1961–70 called Teufi at Dischmastrasse 109 (two storeys in the Swiss building register;
    // ridge 160.0; batch 3 of 11/1772/986, 91 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round): white render under a storey of dark logs, green shutters and timber balconies to the
    // valley are guessed after the farms and chalets of the Teufi in the Dischma (whitewashed ground floors under dark
    // logs or larch boards, green or brown shutters, timber balconies to the valley).
    id: 'w1525791678', name: 'the Teufi house at Dischmastrasse 109',
    exclude: [{ x: 4059.3, z: 2359.6, r: 3 }],
    floor: 150.77, storey: 2.65, base: 149.72, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 156.07, colour: C.logs },
    parts: [
      { ring: [[4060.57, 2366.94], [4057.14, 2361.3], [4055.44, 2362.32], [4052.48, 2357.37], [4059.56, 2353.13], [4066.2, 2364.2], [4064.52, 2365.21]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4056.74, 159.99, 2353.65, 4057.26, 159.99, 2354.5, 4059.9, 158.4, 2351.75],
        [4057.26, 159.99, 2354.5, 4063.17, 159.99, 2364.36, 4059.9, 158.4, 2351.75],
        [4059.9, 158.4, 2351.75, 4063.17, 159.99, 2364.36, 4067.57, 158.4, 2364.55],
        [4065.04, 159.68, 2366.07, 4067.57, 158.4, 2364.55, 4064.52, 159.68, 2365.21],
        [4064.52, 159.68, 2365.21, 4067.57, 158.4, 2364.55, 4064.24, 159.68, 2364.74],
        [4067.57, 158.4, 2364.55, 4063.17, 159.99, 2364.36, 4064.24, 159.68, 2364.74],
        [4064.24, 159.68, 2364.74, 4063.17, 159.99, 2364.36, 4063.62, 159.99, 2365.11],
        [4063.62, 159.99, 2365.11, 4063.17, 159.99, 2364.36, 4060.57, 159.13, 2366.94],
        [4059.71, 158.89, 2367.45, 4060.57, 159.13, 2366.94, 4056.81, 158.88, 2362.67],
        [4060.57, 159.13, 2366.94, 4063.17, 159.99, 2364.36, 4056.81, 158.88, 2362.67],
        [4063.17, 159.99, 2364.36, 4057.26, 159.99, 2354.5, 4056.81, 158.88, 2362.67],
        [4055.1, 158.4, 2363.69, 4056.81, 158.88, 2362.67, 4051.1, 158.4, 2357.03],
        [4056.81, 158.88, 2362.67, 4057.26, 159.99, 2354.5, 4051.1, 158.4, 2357.03],
        [4057.26, 159.99, 2354.5, 4056.74, 159.99, 2353.65, 4051.1, 158.4, 2357.03]
      ]
    }],
    outline: [[4060.57, 2366.94], [4057.14, 2361.3], [4055.44, 2362.32], [4052.48, 2357.37], [4059.56, 2353.13], [4066.2, 2364.2], [4064.52, 2365.21]],
    balconies: [
      { on: [[4052.48, 2357.37], [4055.44, 2362.32]], s0: 0.5, s1: 5.25, floors: [153.42, 156.07], depth: 1.3, rail: 'timber' },
      { on: [[4057.14, 2361.3], [4060.57, 2366.94]], s0: 0.5, s1: 6, floors: [153.42, 156.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4057.14, 2361.3], [4060.57, 2366.94]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4058.38, 2358.12, 160.89]]
  },
  {
    // The other house of 1961–70 called Teufi at Dischmastrasse 109 (two storeys in the Swiss building register; ridge
    // 161.7; batch 0 of 11/1772/986, 99 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round): cream render under a storey of dark logs, green shutters and timber balconies to the valley are
    // guessed after the farms and chalets of the Teufi in the Dischma (whitewashed ground floors under dark logs or larch
    // boards, green or brown shutters, timber balconies to the valley).
    id: 'w314876919', name: 'the second Teufi house at Dischmastrasse 109',
    exclude: [{ x: 4062.3, z: 2371.5, r: 3 }],
    floor: 150.42, storey: 3.07, base: 149.37, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 156.56, colour: C.logs },
    parts: [
      { ring: [[4069.19, 2373], [4060.36, 2378.29], [4055.41, 2370.03], [4064.24, 2364.74]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4066.71, 161.7, 2368.86, 4057.88, 161.7, 2374.15, 4060.02, 159.63, 2379.67],
        [4060.02, 159.63, 2379.67, 4057.88, 161.7, 2374.15, 4057.02, 161.7, 2374.67],
        [4057.02, 161.7, 2374.67, 4057.88, 161.7, 2374.15, 4054.03, 159.63, 2369.69],
        [4054.03, 159.63, 2369.69, 4057.88, 161.7, 2374.15, 4062.94, 159.63, 2364.35],
        [4057.88, 161.7, 2374.15, 4066.71, 161.7, 2368.86, 4062.94, 159.63, 2364.35],
        [4062.94, 159.63, 2364.35, 4066.71, 161.7, 2368.86, 4063.17, 159.67, 2364.36],
        [4063.2, 159.63, 2364.19, 4063.17, 159.67, 2364.36, 4064.58, 159.63, 2363.36],
        [4063.17, 159.67, 2364.36, 4066.71, 161.7, 2368.86, 4064.58, 159.63, 2363.36],
        [4064.58, 159.63, 2363.36, 4066.71, 161.7, 2368.86, 4067.57, 161.7, 2368.34],
        [4067.57, 161.7, 2368.34, 4066.71, 161.7, 2368.86, 4070.57, 159.63, 2373.34],
        [4066.71, 161.7, 2368.86, 4060.02, 159.63, 2379.67, 4070.57, 159.63, 2373.34]
      ]
    }],
    outline: [[4069.19, 2373], [4060.36, 2378.29], [4055.41, 2370.03], [4064.24, 2364.74]],
    balconies: [
      { on: [[4055.41, 2370.03], [4060.36, 2378.29]], s0: 0.5, s1: 9, floors: [153.49, 156.56], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4055.41, 2370.03], [4060.36, 2378.29]], s: 4.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4061.18, 2373.23, 162.6]]
  },
  {
    // A barn of before 1919 at Dischmastrasse 113.1, north of the inn's big barn (ridge 152.3; batch 4 of 11/1772/985, 52
    // m²). No photograph shows it (Mapillary has no views here; no web search could be made this round): dark boards over
    // a rubble foot and a hay door are guessed after the barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w1525791679', name: 'the barn at Dischmastrasse 113.1',
    exclude: [{ x: 4076.2, z: 2440.7, r: 3 }],
    floor: 142.48, storey: 2.65, base: 141.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 145.13, colour: C.barn },
    winUpTo: 145.13,
    parts: [
      { ring: [[4080.48, 2443.66], [4076.37, 2436.18], [4071.04, 2439.1], [4075.15, 2446.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4080.91, 150.99, 2443.42, 4073.6, 152.33, 2437.7, 4080.48, 151.17, 2443.66],
        [4080.48, 151.17, 2443.66, 4073.6, 152.33, 2437.7, 4077.7, 152.33, 2445.18],
        [4077.7, 152.33, 2445.18, 4073.6, 152.33, 2437.7, 4075.15, 150.7, 2446.58],
        [4073.83, 149.86, 2447.3, 4075.15, 150.7, 2446.58, 4069.01, 149.86, 2438.51],
        [4075.15, 150.7, 2446.58, 4073.6, 152.33, 2437.7, 4069.01, 149.86, 2438.51],
        [4069.01, 149.86, 2438.51, 4073.6, 152.33, 2437.7, 4072.88, 152.33, 2436.38],
        [4072.88, 152.33, 2436.38, 4073.6, 152.33, 2437.7, 4076.97, 150.63, 2434.14],
        [4073.6, 152.33, 2437.7, 4080.91, 150.99, 2443.42, 4076.97, 150.63, 2434.14],
        [4076.97, 150.63, 2434.14, 4080.91, 150.99, 2443.42, 4083.39, 150.63, 2445.84],
        [4083.39, 150.63, 2445.84, 4080.91, 150.99, 2443.42, 4082.51, 150.99, 2446.33]
      ]
    }],
    outline: [[4080.48, 2443.66], [4076.37, 2436.18], [4071.04, 2439.1], [4075.15, 2446.58]],
    doors: [
      { on: [[4071.04, 2439.1], [4075.15, 2446.58]], s: 4.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4080.48, 2443.66], [4076.37, 2436.18]], s: 4.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big barn of before 1919 by the Restaurant Teufi (Dischmastrasse 113.1 in the Swiss building register; ridge
    // 153.1; batch 5 of 11/1772/985, 185 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round): dark boards over a rubble foot with a row of small stable windows and hay doors are guessed after
    // the barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w314876904', name: 'the big barn of the Teufi',
    exclude: [{ x: 4075.8, z: 2452.9, r: 3 }],
    floor: 140.76, storey: 3.18, base: 139.71, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 143.94, colour: C.barn },
    winUpTo: 143.94,
    parts: [
      { ring: [[4080.91, 2443.42], [4084.91, 2450.7], [4080.35, 2453.2], [4083.29, 2458.57], [4076.37, 2462.36], [4073.43, 2457], [4070.45, 2458.64], [4066.45, 2451.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4086.26, 151.15, 2451.1, 4082.98, 153.11, 2447.19, 4081.7, 151.15, 2453.6],
        [4081.7, 151.15, 2453.6, 4082.98, 153.11, 2447.19, 4080.83, 151.15, 2454.08],
        [4082.98, 153.11, 2447.19, 4068.53, 153.1, 2455.12, 4080.83, 151.15, 2454.08],
        [4080.83, 151.15, 2454.08, 4068.53, 153.1, 2455.12, 4073.91, 151.15, 2457.88],
        [4073.91, 151.15, 2457.88, 4068.53, 153.1, 2455.12, 4073.03, 151.15, 2458.36],
        [4073.03, 151.15, 2458.36, 4068.53, 153.1, 2455.12, 4070.06, 151.15, 2459.99],
        [4070.06, 151.15, 2459.99, 4068.53, 153.1, 2455.12, 4067.65, 153.1, 2455.61],
        [4067.65, 153.1, 2455.61, 4068.53, 153.1, 2455.12, 4065.1, 151.15, 2450.95],
        [4065.1, 151.15, 2450.95, 4068.53, 153.1, 2455.12, 4081.3, 151.15, 2442.06],
        [4068.53, 153.1, 2455.12, 4082.98, 153.11, 2447.19, 4081.3, 151.15, 2442.06],
        [4081.3, 151.15, 2442.06, 4082.98, 153.11, 2447.19, 4083.86, 153.11, 2446.71],
        [4082.98, 153.11, 2447.19, 4086.26, 151.15, 2451.1, 4083.86, 153.11, 2446.71],
        [4081.7, 151.15, 2453.6, 4080.83, 151.15, 2454.08, 4084.65, 150.56, 2458.97],
        [4080.83, 151.15, 2454.08, 4073.91, 151.15, 2457.88, 4084.65, 150.56, 2458.97],
        [4084.65, 150.56, 2458.97, 4073.91, 151.15, 2457.88, 4075.98, 150.56, 2463.72],
        [4075.98, 150.56, 2463.72, 4073.91, 151.15, 2457.88, 4073.03, 151.15, 2458.36]
      ]
    }],
    outline: [[4080.91, 2443.42], [4084.91, 2450.7], [4080.35, 2453.2], [4083.29, 2458.57], [4076.37, 2462.36], [4073.43, 2457], [4070.45, 2458.64], [4066.45, 2451.35]],
    doors: [
      { on: [[4073.43, 2457], [4076.37, 2462.36]], s: 3.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4080.91, 2443.42], [4066.45, 2451.35]], s: 8.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Restaurant Teufi at Dischmastrasse 113, the inn of the hamlet (before 1919, three storeys in the Swiss building
    // register) under a saddle roof with a flat-roofed annex on its south-east (ridge 155.9; batches 6 and 2 of
    // 11/1772/985, 197 m²); js/shops.js keeps its sign. No photograph shows it (Mapillary has no views here; no web search
    // could be made this round): a whitewashed stone ground floor under two storeys of dark logs, green shutters and a
    // carved balcony to the valley are guessed after the old inns and farmhouses of the Dischma.
    id: 'w263294567', name: 'the Restaurant Teufi',
    exclude: [{ x: 4089.4, z: 2468.7, r: 3 }, { x: 4082.9, z: 2461.9, r: 3 }],
    floor: 141.7, storey: 2.82, base: 140.65, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 144.52, colour: C.logs },
    parts: [
      { ring: [[4085.64, 2465.09], [4086.2, 2466.24], [4084.21, 2467.2], [4087.81, 2474.64], [4094.52, 2471.39], [4090.36, 2462.8]], top: 153.19, colour: C.white, timber: 'none' },
      { ring: [[4084.21, 2467.2], [4079.63, 2469.42], [4075.09, 2460.06], [4086.68, 2454.45], [4090.66, 2462.66], [4090.36, 2462.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4089.29, 155.95, 2458.11, 4088.61, 155.95, 2458.44, 4091.66, 153.56, 2463.01],
        [4091.66, 153.56, 2463.01, 4088.61, 155.95, 2458.44, 4086.64, 153.56, 2465.44],
        [4088.61, 155.95, 2458.44, 4077.03, 155.95, 2464.05, 4086.64, 153.56, 2465.44],
        [4087.2, 153, 2466.59, 4086.64, 153.56, 2465.44, 4079.28, 153, 2470.43],
        [4086.64, 153.56, 2465.44, 4077.03, 155.95, 2464.05, 4079.28, 153, 2470.43],
        [4079.28, 153, 2470.43, 4077.03, 155.95, 2464.05, 4076.35, 155.95, 2464.37],
        [4076.35, 155.95, 2464.37, 4077.03, 155.95, 2464.05, 4074.09, 153, 2459.71],
        [4074.09, 153, 2459.71, 4077.03, 155.95, 2464.05, 4087.03, 153, 2453.45],
        [4077.03, 155.95, 2464.05, 4088.61, 155.95, 2458.44, 4087.03, 153, 2453.45],
        [4088.61, 155.95, 2458.44, 4089.29, 155.95, 2458.11, 4087.03, 153, 2453.45]
      ]
    }],
    steps: [
      [4085.64, 151.27, 2465.09, 4090.36, 151.27, 2462.8, 4085.64, 153.89, 2465.09],
      [4085.64, 153.89, 2465.09, 4090.36, 151.27, 2462.8, 4090.65, 153.89, 2462.66],
      [4079.63, 153.33, 2469.42, 4084.21, 151.27, 2467.2, 4086.2, 153.33, 2466.24],
      [4084.21, 151.27, 2467.2, 4086.2, 151.27, 2466.24, 4086.2, 153.33, 2466.24],
      [4086.2, 151.27, 2466.24, 4085.64, 151.27, 2465.09, 4086.2, 153.33, 2466.24],
      [4085.64, 151.27, 2465.09, 4085.64, 153.89, 2465.09, 4086.2, 153.33, 2466.24]
    ],
    outline: [[4090.36, 2462.8], [4090.66, 2462.66], [4086.68, 2454.45], [4075.09, 2460.06], [4079.63, 2469.42], [4084.21, 2467.2], [4087.81, 2474.64], [4094.52, 2471.39]],
    balconies: [
      { on: [[4084.21, 2467.2], [4087.81, 2474.64]], s0: 4.75, s1: 7.75, floors: [147.34], depth: 1.1, rail: 'carved' },
      { on: [[4084.21, 2467.2], [4087.81, 2474.64]], s0: 0.5, s1: 7.75, floors: [150.16], depth: 1.1, rail: 'carved' },
      { on: [[4075.09, 2460.06], [4079.63, 2469.42]], s0: 1, s1: 8, floors: [144.52], depth: 1.1, rail: 'carved' },
      { on: [[4075.09, 2460.06], [4079.63, 2469.42]], s0: 0.5, s1: 9.75, floors: [147.34, 150.16], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[4084.21, 2467.2], [4087.81, 2474.64]], s: 4.13, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4084.37, 2459.49, 156.85]]
  },
  {
    // A barn of 1946–60 at Dischmastrasse 117.1 (ridge 152.2; batch 3 of 11/1772/985, 120 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): dark boards over a rubble foot and a hay door
    // are guessed after the barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w1525791681', name: 'the barn at Dischmastrasse 117.1',
    exclude: [{ x: 4091.4, z: 2512.4, r: 3 }],
    floor: 142.29, storey: 2.67, base: 141.24, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 144.96, colour: C.barn },
    winUpTo: 144.96,
    parts: [
      { ring: [[4087.1, 2519.28], [4083.35, 2511.18], [4095.58, 2505.52], [4099.33, 2513.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4084.25, 152.19, 2515.5, 4085.16, 152.19, 2515.08, 4082.02, 150.34, 2510.69],
        [4085.16, 152.19, 2515.08, 4097.39, 152.19, 2509.43, 4082.02, 150.34, 2510.69],
        [4082.02, 150.34, 2510.69, 4097.39, 152.19, 2509.43, 4096.07, 150.34, 2504.2],
        [4096.07, 150.34, 2504.2, 4097.39, 152.19, 2509.43, 4098.3, 152.19, 2509.01],
        [4098.3, 152.19, 2509.01, 4097.39, 152.19, 2509.43, 4100.65, 150.34, 2514.11],
        [4100.65, 150.34, 2514.11, 4097.39, 152.19, 2509.43, 4086.61, 150.33, 2520.6],
        [4097.39, 152.19, 2509.43, 4085.16, 152.19, 2515.08, 4086.61, 150.33, 2520.6],
        [4085.16, 152.19, 2515.08, 4084.25, 152.19, 2515.5, 4086.61, 150.33, 2520.6]
      ]
    }],
    outline: [[4087.1, 2519.28], [4083.35, 2511.18], [4095.58, 2505.52], [4099.33, 2513.62]],
    doors: [
      { on: [[4083.35, 2511.18], [4087.1, 2519.28]], s: 4.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4087.1, 2519.28], [4099.33, 2513.62]], s: 6.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The farmhouse at Dischmastrasse 117a (before 1919, two storeys in the Swiss building register) and the house of
    // 1996–2000 at number 117 built on to it under one long saddle roof (ridge 155.2; batch 7 of 11/1772/985, 225 m²): the
    // survey has both in one batch, which OpenStreetMap draws as two buildings (w1525791680 too). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): a whitewashed stone ground floor under dark
    // logs, brown shutters and a carved balcony to the valley are guessed after the farms and chalets of the Teufi in the
    // Dischma (whitewashed ground floors under dark logs or larch boards, green or brown shutters, timber balconies to the
    // valley).
    id: 'w263294576', name: 'the farmhouse at Dischmastrasse 117 and 117a',
    exclude: [{ x: 4097.2, z: 2488.7, r: 3 }],
    floor: 143.31, storey: 2.83, base: 142.26, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1525791680'],
    timber: { from: 146.14, colour: C.logs },
    parts: [
      { ring: [[4106.83, 2490.77], [4100.02, 2494.62], [4101.33, 2496.95], [4096.2, 2499.85], [4087.38, 2484.25], [4099.33, 2477.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4100.37, 152.82, 2495.25, 4097.94, 153.33, 2493.08, 4098.86, 154.21, 2498.34],
        [4097.94, 153.33, 2493.08, 4095.23, 154.21, 2491.92, 4098.86, 154.21, 2498.34],
        [4095.32, 152.79, 2498.3, 4098.86, 154.21, 2498.34, 4094.73, 153.33, 2494.89],
        [4098.86, 154.21, 2498.34, 4095.23, 154.21, 2491.92, 4094.73, 153.33, 2494.89],
        [4094.73, 153.33, 2494.89, 4095.23, 154.21, 2491.92, 4091.21, 155.23, 2491.04],
        [4091.21, 155.23, 2491.04, 4095.23, 154.21, 2491.92, 4103.16, 155.24, 2484.28],
        [4095.23, 154.21, 2491.92, 4097.94, 153.33, 2493.08, 4103.16, 155.24, 2484.28],
        [4103.16, 155.24, 2484.28, 4097.94, 153.33, 2493.08, 4100.52, 152.45, 2494.34],
        [4097.94, 153.33, 2493.08, 4100.37, 152.82, 2495.25, 4100.52, 152.45, 2494.34],
        [4100.52, 152.45, 2494.34, 4100.37, 152.82, 2495.25, 4100.89, 152.2, 2494.13],
        [4100.89, 152.2, 2494.13, 4100.37, 152.82, 2495.25, 4102.69, 152.33, 2497.33],
        [4100.37, 152.82, 2495.25, 4098.86, 154.21, 2498.34, 4102.69, 152.33, 2497.33],
        [4102.69, 152.33, 2497.33, 4098.86, 154.21, 2498.34, 4099.35, 154.21, 2499.21],
        [4099.35, 154.21, 2499.21, 4098.86, 154.21, 2498.34, 4095.82, 152.33, 2501.21],
        [4098.86, 154.21, 2498.34, 4095.32, 152.79, 2498.3, 4095.82, 152.33, 2501.21],
        [4091.11, 152.49, 2490.87, 4090.24, 151.92, 2491.36, 4094.51, 152.73, 2496.86],
        [4090.24, 151.92, 2491.36, 4095.82, 152.33, 2501.21, 4094.51, 152.73, 2496.86],
        [4095.82, 152.33, 2501.21, 4095.32, 152.79, 2498.3, 4094.51, 152.73, 2496.86],
        [4095.32, 152.79, 2498.3, 4094.73, 153.33, 2494.89, 4094.51, 152.73, 2496.86],
        [4095.37, 152.07, 2498.4, 4094.51, 152.73, 2496.86, 4094.5, 152.07, 2498.89],
        [4094.5, 152.07, 2498.89, 4094.51, 152.73, 2496.86, 4090.34, 155.23, 2491.53],
        [4094.51, 152.73, 2496.86, 4094.73, 153.33, 2494.89, 4090.34, 155.23, 2491.53],
        [4094.73, 153.33, 2494.89, 4091.21, 155.23, 2491.04, 4090.34, 155.23, 2491.53],
        [4090.34, 155.23, 2491.53, 4091.21, 155.23, 2491.04, 4086.01, 151.77, 2483.87],
        [4086.01, 151.77, 2483.87, 4091.21, 155.23, 2491.04, 4099.7, 151.77, 2476.13],
        [4091.21, 155.23, 2491.04, 4103.16, 155.24, 2484.28, 4099.7, 151.77, 2476.13],
        [4099.7, 151.77, 2476.13, 4103.16, 155.24, 2484.28, 4104.03, 155.24, 2483.79],
        [4104.03, 155.24, 2483.79, 4103.16, 155.24, 2484.28, 4108.19, 152.07, 2491.15],
        [4103.16, 155.24, 2484.28, 4100.52, 152.45, 2494.34, 4108.19, 152.07, 2491.15],
        [4108.19, 152.07, 2491.15, 4100.52, 152.45, 2494.34, 4100.51, 152.07, 2495.49],
        [4100.51, 152.07, 2495.49, 4100.52, 152.45, 2494.34, 4100.02, 152.45, 2494.62]
      ]
    }],
    outline: [[4106.83, 2490.77], [4100.02, 2494.62], [4101.33, 2496.95], [4096.2, 2499.85], [4087.38, 2484.25], [4099.33, 2477.49]],
    balconies: [
      { on: [[4087.38, 2484.25], [4096.2, 2499.85]], s0: 0.5, s1: 9.75, floors: [146.14], depth: 1.1, rail: 'carved' },
      { on: [[4087.38, 2484.25], [4096.2, 2499.85]], s0: 0.5, s1: 17.25, floors: [148.97], depth: 1.1, rail: 'carved' },
      { on: [[4087.38, 2484.25], [4096.2, 2499.85]], s0: 5.5, s1: 10.25, floors: [151.8], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[4087.38, 2484.25], [4096.2, 2499.85]], s: 8.96, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4095.57, 2489.6, 156.14]]
  },
  {
    // A shed of 1946–60 at Dischmastrasse 117.1 (ridge 150.5; batch 1 of 11/1772/985, 46 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): a concrete foot under larch boards and a wide
    // door are guessed.
    id: 'w314876915', name: 'the shed at Dischmastrasse 117.1',
    exclude: [{ x: 4099.6, z: 2517.8, r: 3 }],
    floor: 142.72, storey: 3.3, base: 141.67, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 146.02, colour: C.larch },
    winUpTo: 146.02,
    parts: [
      { ring: [[4094.9, 2515.67], [4098.42, 2522.91], [4103.79, 2520.3], [4100.74, 2514.03], [4099.49, 2514.72], [4099.02, 2513.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4105.13, 149.57, 2520.76, 4101.08, 150.47, 2521.62, 4101.52, 150.47, 2522.52],
        [4101.52, 150.47, 2522.52, 4101.08, 150.47, 2521.62, 4097.96, 149.6, 2524.25],
        [4093.99, 149.6, 2516.09, 4097.96, 149.6, 2524.25, 4094.9, 149.82, 2515.67],
        [4097.96, 149.6, 2524.25, 4101.08, 150.47, 2521.62, 4094.9, 149.82, 2515.67],
        [4094.9, 149.82, 2515.67, 4101.08, 150.47, 2521.62, 4097.58, 150.47, 2514.43],
        [4097.58, 150.47, 2514.43, 4101.08, 150.47, 2521.62, 4099.02, 150.11, 2513.76],
        [4099.02, 150.11, 2513.76, 4101.08, 150.47, 2521.62, 4099.33, 150.04, 2513.62],
        [4099.03, 149.89, 2511.51, 4098.48, 150.03, 2511.78, 4099.92, 149.89, 2513.34],
        [4098.48, 150.03, 2511.78, 4099.33, 150.04, 2513.62, 4099.92, 149.89, 2513.34],
        [4099.33, 150.04, 2513.62, 4101.08, 150.47, 2521.62, 4099.92, 149.89, 2513.34],
        [4101.08, 150.47, 2521.62, 4105.13, 149.57, 2520.76, 4099.92, 149.89, 2513.34],
        [4099.92, 149.89, 2513.34, 4105.13, 149.57, 2520.76, 4101.18, 149.57, 2512.65]
      ]
    }],
    outline: [[4094.9, 2515.67], [4098.42, 2522.91], [4103.79, 2520.3], [4100.74, 2514.03], [4099.49, 2514.72], [4099.02, 2513.76]],
    doors: [
      { on: [[4094.9, 2515.67], [4098.42, 2522.91]], s: 4.03, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The Ferienhaus Teufi at Dischmastrasse 111, a holiday house of 1971–80 high on the slope above the hamlet (two
    // storeys in the Swiss building register; ridge 202.3; batch 1 of 11/1772/986, 116 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): white render under a storey of larch boards,
    // green shutters and timber balconies to the valley are guessed after the farms and chalets of the Teufi in the
    // Dischma (whitewashed ground floors under dark logs or larch boards, green or brown shutters, timber balconies to the
    // valley).
    id: 'w314876902', name: 'the Ferienhaus Teufi',
    exclude: [{ x: 4143, z: 2366, r: 3 }],
    floor: 192.47, storey: 3.3, base: 191.42, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 195.77, colour: C.larch },
    parts: [
      { ring: [[4146.08, 2372.51], [4150.97, 2368.08], [4142.89, 2359.16], [4135.13, 2366.2], [4141.36, 2373.08], [4144.26, 2370.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4137.36, 202.3, 2370.15, 4138.1, 202.3, 2369.48, 4133.71, 199.62, 2366.13],
        [4133.71, 199.62, 2366.13, 4138.1, 202.3, 2369.48, 4142.96, 199.62, 2357.75],
        [4138.1, 202.3, 2369.48, 4145.87, 202.3, 2362.45, 4142.96, 199.62, 2357.75],
        [4142.96, 199.62, 2357.75, 4145.87, 202.3, 2362.45, 4146.61, 202.3, 2361.78],
        [4146.61, 202.3, 2361.78, 4145.87, 202.3, 2362.45, 4152.38, 199.68, 2368.15],
        [4146.01, 199.68, 2373.92, 4152.38, 199.68, 2368.15, 4144.19, 200.51, 2371.91],
        [4152.38, 199.68, 2368.15, 4145.87, 202.3, 2362.45, 4144.19, 200.51, 2371.91],
        [4145.87, 202.3, 2362.45, 4138.1, 202.3, 2369.48, 4144.19, 200.51, 2371.91],
        [4144.19, 200.51, 2371.91, 4138.1, 202.3, 2369.48, 4141.28, 200.52, 2374.48],
        [4138.1, 202.3, 2369.48, 4137.36, 202.3, 2370.15, 4141.28, 200.52, 2374.48]
      ]
    }],
    outline: [[4146.08, 2372.51], [4150.97, 2368.08], [4142.89, 2359.16], [4135.13, 2366.2], [4141.36, 2373.08], [4144.26, 2370.51]],
    balconies: [
      { on: [[4135.13, 2366.2], [4141.36, 2373.08]], s0: 0.5, s1: 8.75, floors: [195.77], depth: 1.3, rail: 'timber' },
      { on: [[4135.13, 2366.2], [4141.36, 2373.08]], s0: 3, s1: 6.75, floors: [199.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4135.13, 2366.2], [4141.36, 2373.08]], s: 4.64, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4141.2, 2367.89, 203.2]]
  },
  {
    // A barn of before 1919 at Dischmastrasse 111.1 below the Ferienhaus Teufi (ridge 191.8; batch 2 of 11/1772/986, 55
    // m²). No photograph shows it (Mapillary has no views here; no web search could be made this round): dark boards over
    // a rubble foot and a hay door are guessed after the barns of the Teufi (dark boards over a rubble foot, a hay door).
    id: 'w314876863', name: 'the barn at Dischmastrasse 111.1',
    exclude: [{ x: 4148.1, z: 2398.8, r: 3 }],
    floor: 181.68, storey: 2.65, base: 180.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 184.33, colour: C.barn },
    winUpTo: 184.33,
    parts: [
      { ring: [[4153.31, 2399.21], [4148.31, 2393.56], [4142.92, 2398.33], [4147.84, 2404.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4147.77, 189.61, 2405.12, 4145.17, 191.84, 2400.94, 4144.61, 191.84, 2401.44],
        [4144.61, 191.84, 2401.44, 4145.17, 191.84, 2400.94, 4141.87, 189.59, 2398.25],
        [4145.17, 191.84, 2400.94, 4150.59, 191.84, 2396.14, 4141.87, 189.59, 2398.25],
        [4141.87, 189.59, 2398.25, 4150.59, 191.84, 2396.14, 4148.37, 189.59, 2392.5],
        [4148.37, 189.59, 2392.5, 4150.59, 191.84, 2396.14, 4151.15, 191.84, 2395.65],
        [4151.15, 191.84, 2395.65, 4150.59, 191.84, 2396.14, 4154.37, 189.61, 2399.28],
        [4150.59, 191.84, 2396.14, 4145.17, 191.84, 2400.94, 4154.37, 189.61, 2399.28],
        [4145.17, 191.84, 2400.94, 4147.77, 189.61, 2405.12, 4154.37, 189.61, 2399.28]
      ]
    }],
    outline: [[4153.31, 2399.21], [4148.31, 2393.56], [4142.92, 2398.33], [4147.84, 2404.05]],
    doors: [
      { on: [[4142.92, 2398.33], [4147.84, 2404.05]], s: 3.77, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Wohnhaus Teufi at Dischmastrasse 115, a house of 1971–80 on the slope above the hamlet (two storeys in the Swiss
    // building register; ridge 185.7; batch 0 of 11/1772/985, 73 m²). No photograph shows it (Mapillary has no views here;
    // no web search could be made this round): cream render under a storey of dark logs, brown shutters and timber
    // balconies to the valley are guessed after the farms and chalets of the Teufi in the Dischma (whitewashed ground
    // floors under dark logs or larch boards, green or brown shutters, timber balconies to the valley).
    id: 'w314876910', name: 'the Wohnhaus Teufi',
    exclude: [{ x: 4150.8, z: 2435.1, r: 3 }],
    floor: 176.59, storey: 3.3, base: 175.54, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 179.89, colour: C.logs },
    parts: [
      { ring: [[4150.25, 2441.24], [4156.74, 2436.39], [4151.32, 2429.12], [4144.83, 2433.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4146.37, 185.66, 2437.71, 4147.17, 185.66, 2437.11, 4143.43, 183.78, 2433.76],
        [4147.17, 185.66, 2437.11, 4153.66, 185.66, 2432.26, 4143.43, 183.78, 2433.76],
        [4143.43, 183.78, 2433.76, 4153.66, 185.66, 2432.26, 4151.52, 183.78, 2427.72],
        [4151.52, 183.78, 2427.72, 4153.66, 185.66, 2432.26, 4154.46, 185.66, 2431.67],
        [4154.46, 185.66, 2431.67, 4153.66, 185.66, 2432.26, 4158.14, 183.56, 2436.59],
        [4153.66, 185.66, 2432.26, 4147.17, 185.66, 2437.11, 4158.14, 183.56, 2436.59],
        [4158.14, 183.56, 2436.59, 4147.17, 185.66, 2437.11, 4150.05, 183.56, 2442.63],
        [4147.17, 185.66, 2437.11, 4146.37, 185.66, 2437.71, 4150.05, 183.56, 2442.63]
      ]
    }],
    outline: [[4150.25, 2441.24], [4156.74, 2436.39], [4151.32, 2429.12], [4144.83, 2433.97]],
    balconies: [
      { on: [[4144.83, 2433.97], [4150.25, 2441.24]], s0: 0.5, s1: 8.5, floors: [179.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4144.83, 2433.97], [4150.25, 2441.24]], s: 4.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4149.74, 2436.32, 186.56]]
  },
  {
    // An alp hut of 1991–95 at Rüedisch Tälliweg 9 high in the Rüedisch Tälli (one storey in the Swiss building register;
    // ridge 613.2; batch 1 of 11/1772/969, 78 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round): grey weathered logs over a rubble ground floor and a row of small windows are guessed
    // after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of
    // grey slabs).
    id: 'w328487384', name: 'the hut at Rüedisch Tälliweg 9',
    exclude: [{ x: 4156.1, z: 4133.5, r: 3 }],
    floor: 603.37, storey: 3.14, base: 602.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 606.51, colour: C.larch },
    winUpTo: 606.51,
    parts: [
      { ring: [[4160.57, 4138.45], [4161.08, 4128.96], [4154.07, 4128.59], [4153.81, 4133.45], [4151.26, 4133.31], [4151.01, 4137.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4161.52, 610.92, 4139.5, 4157.05, 613.24, 4138.26, 4157, 613.24, 4139.26],
        [4157, 613.24, 4139.26, 4157.05, 613.24, 4138.26, 4149.96, 609.47, 4138.88],
        [4150.32, 609.47, 4132.26, 4149.96, 609.47, 4138.88, 4152.86, 610.83, 4132.4],
        [4149.96, 609.47, 4138.88, 4157.05, 613.24, 4138.26, 4152.86, 610.83, 4132.4],
        [4157.05, 613.24, 4138.26, 4157.56, 613.24, 4128.77, 4152.86, 610.83, 4132.4],
        [4152.86, 610.83, 4132.4, 4157.56, 613.24, 4128.77, 4153.13, 610.83, 4127.53],
        [4153.13, 610.83, 4127.53, 4157.56, 613.24, 4128.77, 4157.62, 613.24, 4127.78],
        [4157.62, 613.24, 4127.78, 4157.56, 613.24, 4128.77, 4162.14, 610.92, 4128.02],
        [4157.56, 613.24, 4128.77, 4157.05, 613.24, 4138.26, 4162.14, 610.92, 4128.02],
        [4157.05, 613.24, 4138.26, 4161.52, 610.92, 4139.5, 4162.14, 610.92, 4128.02]
      ]
    }],
    outline: [[4160.57, 4138.45], [4161.08, 4128.96], [4154.07, 4128.59], [4153.81, 4133.45], [4151.26, 4133.31], [4151.01, 4137.93]],
    doors: [
      { on: [[4154.07, 4128.59], [4153.81, 4133.45]], s: 2.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4158.12, 4135.29, 614.14]]
  },
  {
    // A stable of 1919–45 at Rüedisch Tälliweg 9.1 beside the hut (ridge 609.0; batch 0 of 11/1772/969, 74 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): grey weathered boards
    // over a rubble foot and a stable door are guessed after the alp huts and stables round Davos (grey weathered logs and
    // boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328487385', name: 'the stable at Rüedisch Tälliweg 9.1',
    exclude: [{ x: 4168.9, z: 4135.1, r: 3 }],
    floor: 602.65, storey: 2.65, base: 601.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 605.3, colour: C.greyLogs },
    winUpTo: 605.3,
    parts: [
      { ring: [[4171.21, 4141.25], [4172.85, 4129.99], [4166.45, 4129.06], [4164.81, 4140.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4168.02, 608.99, 4141.55, 4168.12, 608.99, 4140.81, 4163.96, 607.65, 4140.96],
        [4168.12, 608.99, 4140.81, 4169.76, 608.99, 4129.54, 4163.96, 607.65, 4140.96],
        [4163.96, 607.65, 4140.96, 4169.76, 608.99, 4129.54, 4165.81, 607.65, 4128.21],
        [4165.81, 607.65, 4128.21, 4169.76, 608.99, 4129.54, 4169.87, 608.99, 4128.8],
        [4169.87, 608.99, 4128.8, 4169.76, 608.99, 4129.54, 4173.7, 607.65, 4129.36],
        [4173.7, 607.65, 4129.36, 4169.76, 608.99, 4129.54, 4171.85, 607.65, 4142.1],
        [4169.76, 608.99, 4129.54, 4168.12, 608.99, 4140.81, 4171.85, 607.65, 4142.1],
        [4168.12, 608.99, 4140.81, 4168.02, 608.99, 4141.55, 4171.85, 607.65, 4142.1]
      ]
    }],
    outline: [[4171.21, 4141.25], [4172.85, 4129.99], [4166.45, 4129.06], [4164.81, 4140.32]],
    doors: [
      { on: [[4166.45, 4129.06], [4164.81, 4140.32]], s: 5.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4171.21, 4141.25], [4172.85, 4129.99]], s: 5.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Rüedisch Tälliweg 2 (one storey in the Swiss building register; ridge 154.5; batch 1 of
    // 11/1773/981, 46 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // dark boards over a rubble foot and a hay door are guessed after the houses round the Gulrigenhaus and the
    // Gulerigenhus along the Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under
    // dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314876898', name: 'the barn at Rüedisch Tälliweg 2',
    exclude: [{ x: 4270.8, z: 2911.8, r: 3 }],
    floor: 146.58, storey: 3.11, base: 145.53, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 149.69, colour: C.barn },
    winUpTo: 149.69,
    parts: [
      { ring: [[4268.49, 2916.39], [4275.79, 2911.93], [4272.99, 2907.34], [4265.69, 2911.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4275.3, 154.5, 2909.21, 4274.45, 154.5, 2909.73, 4277.17, 152.63, 2912.26],
        [4277.17, 152.63, 2912.26, 4274.45, 154.5, 2909.73, 4268.16, 152.63, 2917.77],
        [4274.45, 154.5, 2909.73, 4267.14, 154.5, 2914.19, 4268.16, 152.63, 2917.77],
        [4268.16, 152.63, 2917.77, 4267.14, 154.5, 2914.19, 4266.29, 154.5, 2914.71],
        [4266.29, 154.5, 2914.71, 4267.14, 154.5, 2914.19, 4264.31, 152.88, 2911.46],
        [4264.31, 152.88, 2911.46, 4267.14, 154.5, 2914.19, 4273.32, 152.88, 2905.96],
        [4267.14, 154.5, 2914.19, 4274.45, 154.5, 2909.73, 4273.32, 152.88, 2905.96],
        [4274.45, 154.5, 2909.73, 4275.3, 154.5, 2909.21, 4273.32, 152.88, 2905.96]
      ]
    }],
    outline: [[4268.49, 2916.39], [4275.79, 2911.93], [4272.99, 2907.34], [4265.69, 2911.8]],
    doors: [
      { on: [[4268.49, 2916.39], [4275.79, 2911.93]], s: 4.28, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Gulrigenhaus at Dischmastrasse 82, a house of 1919–45 (two storeys in the Swiss building register) under a
    // saddle roof (ridge 159.0; batch 3 of 11/1773/982, 52 m²). No photograph shows it (Mapillary has no views here; no
    // web search could be made this round): a whitewashed ground floor under dark logs, green shutters and a carved
    // balcony to the valley are guessed after the houses round the Gulrigenhaus and the Gulerigenhus along the
    // Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under dark logs or larch boards,
    // shutters, dark barns on rubble feet).
    id: 'w314876892', name: 'the Gulrigenhaus',
    exclude: [{ x: 4284.2, z: 2749.2, r: 3 }],
    floor: 149.88, storey: 2.65, base: 148.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 152.53, colour: C.logs },
    parts: [
      { ring: [[4289.41, 2751.17], [4282.77, 2743.82], [4278.89, 2747.32], [4285.54, 2754.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4280.69, 159.02, 2745.69, 4287.34, 159.02, 2753.05, 4290.12, 157.45, 2751.21],
        [4290.12, 157.45, 2751.21, 4287.34, 159.02, 2753.05, 4287.67, 159.02, 2753.42],
        [4287.67, 159.02, 2753.42, 4287.34, 159.02, 2753.05, 4285.5, 157.45, 2755.38],
        [4287.34, 159.02, 2753.05, 4280.69, 159.02, 2745.69, 4285.5, 157.45, 2755.38],
        [4285.5, 157.45, 2755.38, 4280.69, 159.02, 2745.69, 4278.19, 157.45, 2747.28],
        [4278.19, 157.45, 2747.28, 4280.69, 159.02, 2745.69, 4280.36, 159.02, 2745.32],
        [4280.36, 159.02, 2745.32, 4280.69, 159.02, 2745.69, 4282.81, 157.45, 2743.11],
        [4280.69, 159.02, 2745.69, 4290.12, 157.45, 2751.21, 4282.81, 157.45, 2743.11]
      ]
    }],
    outline: [[4289.41, 2751.17], [4282.77, 2743.82], [4278.89, 2747.32], [4285.54, 2754.67]],
    balconies: [
      { on: [[4278.89, 2747.32], [4285.54, 2754.67]], s0: 0.5, s1: 9.25, floors: [152.53, 155.18], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[4289.41, 2751.17], [4282.77, 2743.82]], s: 4.95, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4285.78, 2749.98, 159.92]]
  },
  {
    // A barn of before 1919 at Rüedisch Tälliweg 1 (one storey in the Swiss building register; ridge 160.9; batch 0 of
    // 11/1773/980, 61 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // dark boards over a rubble foot and a hay door are guessed after the houses round the Gulrigenhaus and the
    // Gulerigenhus along the Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under
    // dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314876853', name: 'the barn at Rüedisch Tälliweg 1',
    exclude: [{ x: 4290.3, z: 2961.5, r: 3 }],
    floor: 151.78, storey: 3.3, base: 150.73, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 155.08, colour: C.barn },
    winUpTo: 155.08,
    parts: [
      { ring: [[4289.89, 2967.17], [4295.8, 2960.72], [4290.62, 2955.98], [4284.72, 2962.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4288.57, 160.9, 2965.96, 4294.48, 160.9, 2959.51, 4290.58, 158.99, 2954.92],
        [4290.58, 158.99, 2954.92, 4294.48, 160.9, 2959.51, 4294.98, 160.9, 2958.96],
        [4294.98, 160.9, 2958.96, 4294.48, 160.9, 2959.51, 4296.86, 158.99, 2960.67],
        [4294.48, 160.9, 2959.51, 4288.57, 160.9, 2965.96, 4296.86, 158.99, 2960.67],
        [4296.86, 158.99, 2960.67, 4288.57, 160.9, 2965.96, 4289.93, 158.99, 2968.23],
        [4289.93, 158.99, 2968.23, 4288.57, 160.9, 2965.96, 4288.06, 160.9, 2966.51],
        [4288.06, 160.9, 2966.51, 4288.57, 160.9, 2965.96, 4283.66, 158.98, 2962.47],
        [4288.57, 160.9, 2965.96, 4290.58, 158.99, 2954.92, 4283.66, 158.98, 2962.47]
      ]
    }],
    outline: [[4289.89, 2967.17], [4295.8, 2960.72], [4290.62, 2955.98], [4284.72, 2962.43]],
    doors: [
      { on: [[4290.62, 2955.98], [4284.72, 2962.43]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4289.89, 2967.17], [4295.8, 2960.72]], s: 4.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Dischmastrasse 119.1 with a higher bay at its back (ridge 164.6; batches 2 and 0 of
    // 11/1773/982, 163 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // dark boards over a rubble foot and a hay door are guessed after the houses round the Gulrigenhaus and the
    // Gulerigenhus along the Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under
    // dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314876895', name: 'the barn at Dischmastrasse 119.1',
    exclude: [{ x: 4294.4, z: 2734.9, r: 3 }, { x: 4300, z: 2730.8, r: 3 }],
    floor: 150.4, storey: 2.92, base: 149.35, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 153.32, colour: C.barn },
    winUpTo: 153.32,
    parts: [
      { ring: [[4302.91, 2733.4], [4291.81, 2743.17], [4285.92, 2736.47], [4297.02, 2726.71]], roof: 0 },
      { ring: [[4297.39, 2727.13], [4302.93, 2725.29], [4304.97, 2727.84], [4303.22, 2732.76], [4302.75, 2733.22]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4291.77, 159.36, 2743.87, 4288.55, 161.12, 2739.46, 4288.17, 161.12, 2739.79],
        [4288.17, 161.12, 2739.79, 4288.55, 161.12, 2739.46, 4285.21, 159.36, 2736.43],
        [4288.55, 161.12, 2739.46, 4299.64, 161.12, 2729.69, 4285.21, 159.36, 2736.43],
        [4285.21, 159.36, 2736.43, 4299.64, 161.12, 2729.69, 4297.06, 159.36, 2726],
        [4297.06, 159.36, 2726, 4299.64, 161.12, 2729.69, 4300.02, 161.12, 2729.36],
        [4300.02, 161.12, 2729.36, 4299.64, 161.12, 2729.69, 4303.61, 159.36, 2733.44],
        [4303.61, 159.36, 2733.44, 4299.64, 161.12, 2729.69, 4299.65, 159.36, 2736.94],
        [4299.64, 161.12, 2729.69, 4288.55, 161.12, 2739.46, 4299.65, 159.36, 2736.94],
        [4288.55, 161.12, 2739.46, 4291.77, 159.36, 2743.87, 4299.65, 159.36, 2736.94]
      ]
    }, {
      skin: 'slate',
      tris: [
        [4294.35, 163.2, 2729.06, 4296.7, 163.26, 2726.99, 4296.62, 163.2, 2726.86],
        [4296.62, 163.2, 2726.86, 4296.7, 163.26, 2726.98, 4296.98, 163.2, 2726.74],
        [4302.91, 163.34, 2733.4, 4303.2, 163.36, 2732.78, 4302.75, 163.41, 2733.22],
        [4302.75, 163.41, 2733.22, 4303.2, 163.36, 2732.78, 4301.55, 163.93, 2731.86],
        [4303.2, 163.36, 2732.78, 4304.91, 163.36, 2728, 4301.55, 163.93, 2731.86],
        [4301.55, 163.93, 2731.86, 4304.91, 163.36, 2728, 4299.98, 164.58, 2730.07],
        [4304.91, 163.36, 2728, 4302.62, 163.4, 2725.39, 4299.98, 164.58, 2730.07],
        [4299.98, 164.58, 2730.07, 4302.62, 163.4, 2725.39, 4299.61, 164.58, 2729.66],
        [4299.61, 164.58, 2729.66, 4302.62, 163.4, 2725.39, 4297.39, 163.4, 2727.13],
        [4297.39, 163.4, 2727.13, 4302.62, 163.4, 2725.39, 4297.03, 163.2, 2726.72],
        [4297.03, 163.2, 2726.72, 4302.62, 163.4, 2725.39, 4303.1, 163.2, 2724.7],
        [4302.62, 163.4, 2725.39, 4304.91, 163.36, 2728, 4303.1, 163.2, 2724.7],
        [4303.1, 163.2, 2724.7, 4304.91, 163.36, 2728, 4305.53, 163.2, 2727.74],
        [4305.53, 163.2, 2727.74, 4304.91, 163.36, 2728, 4303.66, 163.2, 2733.04],
        [4304.91, 163.36, 2728, 4303.2, 163.36, 2732.78, 4303.66, 163.2, 2733.04],
        [4303.2, 163.36, 2732.78, 4302.91, 163.34, 2733.4, 4303.66, 163.2, 2733.04],
        [4299.33, 163.63, 2736.54, 4299.65, 163.65, 2736.94, 4299.59, 163.76, 2736.32],
        [4299.59, 163.76, 2736.32, 4299.65, 163.65, 2736.94, 4299.69, 163.75, 2736.23],
        [4299.69, 163.75, 2736.23, 4299.65, 163.65, 2736.94, 4300.1, 163.7, 2735.88],
        [4300.1, 163.7, 2735.88, 4299.65, 163.65, 2736.94, 4302.42, 163.41, 2733.83],
        [4299.65, 163.65, 2736.94, 4303.66, 163.2, 2733.04, 4302.42, 163.41, 2733.83],
        [4303.66, 163.2, 2733.04, 4302.91, 163.34, 2733.4, 4302.42, 163.41, 2733.83]
      ]
    }],
    outline: [[4297.02, 2726.71], [4285.92, 2736.47], [4291.81, 2743.17], [4302.91, 2733.4], [4302.75, 2733.22], [4303.22, 2732.76], [4304.97, 2727.84], [4302.93, 2725.29], [4297.39, 2727.13]],
    doors: [
      { on: [[4285.92, 2736.47], [4291.81, 2743.17]], s: 4.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4291.81, 2743.17], [4302.91, 2733.4]], s: 7.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed of 1991–95 at Dischmastrasse 82.1 by the Gulrigenhaus (ridge 158.5; batch 1 of 11/1773/982, 34 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): a concrete foot under
    // larch boards and a wide door are guessed.
    id: 'w314876900', name: 'the shed at Dischmastrasse 82.1',
    exclude: [{ x: 4299.2, z: 2759.9, r: 3 }],
    floor: 150.13, storey: 3.22, base: 149.08, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 153.35, colour: C.larch },
    winUpTo: 153.35,
    parts: [
      { ring: [[4299.29, 2764.14], [4303.17, 2758.76], [4299.08, 2755.8], [4295.19, 2761.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4296.95, 158.48, 2763.68, 4297.53, 158.48, 2762.87, 4293.8, 156.39, 2761.4],
        [4297.53, 158.48, 2762.87, 4301.42, 158.48, 2757.49, 4293.8, 156.39, 2761.4],
        [4293.8, 156.39, 2761.4, 4301.42, 158.48, 2757.49, 4298.86, 156.39, 2754.41],
        [4298.86, 156.39, 2754.41, 4301.42, 158.48, 2757.49, 4302.01, 158.48, 2756.68],
        [4302.01, 158.48, 2756.68, 4301.42, 158.48, 2757.49, 4304.57, 156.39, 2758.53],
        [4301.42, 158.48, 2757.49, 4297.53, 158.48, 2762.87, 4304.57, 156.39, 2758.53],
        [4304.57, 156.39, 2758.53, 4297.53, 158.48, 2762.87, 4299.51, 156.39, 2765.53],
        [4297.53, 158.48, 2762.87, 4296.95, 158.48, 2763.68, 4299.51, 156.39, 2765.53]
      ]
    }],
    outline: [[4299.29, 2764.14], [4303.17, 2758.76], [4299.08, 2755.8], [4295.19, 2761.18]],
    doors: [
      { on: [[4303.17, 2758.76], [4299.08, 2755.8]], s: 2.52, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // A barn of before 1919 at Rüedisch Tälliweg 1a (one storey in the Swiss building register; ridge 157.6; batch 0 of
    // 11/1773/981, 66 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // dark boards over a rubble foot and a hay door are guessed after the houses round the Gulrigenhaus and the
    // Gulerigenhus along the Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under
    // dark logs or larch boards, shutters, dark barns on rubble feet).
    id: 'w314876872', name: 'the barn at Rüedisch Tälliweg 1a',
    exclude: [{ x: 4304.1, z: 2921.9, r: 3 }],
    floor: 147.08, storey: 2.77, base: 146.03, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 149.85, colour: C.barn },
    winUpTo: 149.85,
    parts: [
      { ring: [[4309.54, 2924.26], [4304.05, 2915.91], [4298.51, 2919.55], [4304.01, 2927.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4307.28, 157.56, 2926.94, 4306.73, 157.56, 2926.11, 4303.72, 155.22, 2929.29],
        [4306.73, 157.56, 2926.11, 4301.24, 157.56, 2917.76, 4303.72, 155.22, 2929.29],
        [4303.72, 155.22, 2929.29, 4301.24, 157.56, 2917.76, 4297.13, 155.22, 2919.26],
        [4297.13, 155.22, 2919.26, 4301.24, 157.56, 2917.76, 4300.69, 157.56, 2916.92],
        [4300.69, 157.56, 2916.92, 4301.24, 157.56, 2917.76, 4304.33, 155.22, 2914.52],
        [4304.33, 155.22, 2914.52, 4301.24, 157.56, 2917.76, 4310.93, 155.22, 2924.54],
        [4301.24, 157.56, 2917.76, 4306.73, 157.56, 2926.11, 4310.93, 155.22, 2924.54],
        [4306.73, 157.56, 2926.11, 4307.28, 157.56, 2926.94, 4310.93, 155.22, 2924.54]
      ]
    }],
    outline: [[4309.54, 2924.26], [4304.05, 2915.91], [4298.51, 2919.55], [4304.01, 2927.9]],
    doors: [
      { on: [[4304.05, 2915.91], [4298.51, 2919.55]], s: 3.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4298.51, 2919.55], [4304.01, 2927.9]], s: 5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Gulerigenhus at Dischmastrasse 119, a house of 1981–85 (three storeys in the Swiss building register) under a
    // saddle roof (ridge 161.0; batch 4 of 11/1773/982, 84 m²). No photograph shows it (Mapillary has no views here; no
    // web search could be made this round): white render under a storey of larch boards, brown shutters and timber
    // balconies to the valley are guessed after the houses round the Gulrigenhaus and the Gulerigenhus along the
    // Dischmastrasse and the Rüedisch Tälliweg above the Teufi (whitewashed ground floors under dark logs or larch boards,
    // shutters, dark barns on rubble feet).
    id: 'w314876889', name: 'the Gulerigenhus',
    exclude: [{ x: 4311.7, z: 2744.5, r: 3 }],
    floor: 150.58, storey: 2.68, base: 149.53, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 155.94, colour: C.larch },
    parts: [
      { ring: [[4312.11, 2751.06], [4318.19, 2745.59], [4311.3, 2737.93], [4305.22, 2743.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4311.37, 158.52, 2736.51, 4314.24, 161, 2741.2, 4314.99, 161, 2740.53],
        [4314.99, 161, 2740.53, 4314.24, 161, 2741.2, 4319.61, 158.75, 2745.67],
        [4314.24, 161, 2741.2, 4308.16, 161, 2746.67, 4319.61, 158.75, 2745.67],
        [4319.61, 158.75, 2745.67, 4308.16, 161, 2746.67, 4312.04, 158.75, 2752.48],
        [4312.04, 158.75, 2752.48, 4308.16, 161, 2746.67, 4307.42, 161, 2747.34],
        [4307.42, 161, 2747.34, 4308.16, 161, 2746.67, 4303.81, 158.52, 2743.32],
        [4308.16, 161, 2746.67, 4314.24, 161, 2741.2, 4303.81, 158.52, 2743.32],
        [4314.24, 161, 2741.2, 4311.37, 158.52, 2736.51, 4303.81, 158.52, 2743.32]
      ]
    }],
    outline: [[4312.11, 2751.06], [4318.19, 2745.59], [4311.3, 2737.93], [4305.22, 2743.4]],
    balconies: [
      { on: [[4305.22, 2743.4], [4312.11, 2751.06]], s0: 0.5, s1: 9.75, floors: [153.26, 155.94], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[4305.22, 2743.4], [4312.11, 2751.06]], s: 5.15, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[4311.74, 2742.24, 161.9]]
  },
  {
    // A barn of 1919–45 at Rüedisch Tälliweg 3.1 (ridge 164.0; batch 1 of 11/1773/980, 89 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): dark boards over a rubble foot and a hay door
    // are guessed after the houses round the Gulrigenhaus and the Gulerigenhus along the Dischmastrasse and the Rüedisch
    // Tälliweg above the Teufi (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on rubble
    // feet).
    id: 'w314876867', name: 'the barn at Rüedisch Tälliweg 3.1',
    exclude: [{ x: 4345.7, z: 3023.6, r: 3 }],
    floor: 153.41, storey: 2.76, base: 152.36, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 156.17, colour: C.barn },
    winUpTo: 156.17,
    parts: [
      { ring: [[4351.02, 3024.02], [4352.35, 3021.98], [4344.69, 3016.99], [4339.1, 3025.57], [4346.23, 3030.21], [4350.58, 3023.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4348.51, 164.01, 3019.48, 4342.92, 164.01, 3028.06, 4350.72, 162.08, 3024.42],
        [4350.72, 162.08, 3024.42, 4342.92, 164.01, 3028.06, 4346.37, 162.13, 3030.9],
        [4346.37, 162.13, 3030.9, 4342.92, 164.01, 3028.06, 4342.65, 164.01, 3028.48],
        [4342.65, 164.01, 3028.48, 4342.92, 164.01, 3028.06, 4338.41, 161.98, 3025.72],
        [4342.92, 164.01, 3028.06, 4348.51, 164.01, 3019.48, 4338.41, 161.98, 3025.72],
        [4338.41, 161.98, 3025.72, 4348.51, 164.01, 3019.48, 4344.54, 161.98, 3016.3],
        [4344.54, 161.98, 3016.3, 4348.51, 164.01, 3019.48, 4348.79, 164.01, 3019.06],
        [4348.79, 164.01, 3019.06, 4348.51, 164.01, 3019.48, 4353.04, 161.85, 3021.83],
        [4348.51, 164.01, 3019.48, 4350.72, 162.08, 3024.42, 4353.04, 161.85, 3021.83],
        [4350.72, 162.08, 3024.42, 4351.17, 161.85, 3024.72, 4353.04, 161.85, 3021.83]
      ]
    }],
    outline: [[4351.02, 3024.02], [4352.35, 3021.98], [4344.69, 3016.99], [4339.1, 3025.57], [4346.23, 3030.21], [4350.58, 3023.73]],
    doors: [
      { on: [[4339.1, 3025.57], [4346.23, 3030.21]], s: 4.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4344.69, 3016.99], [4339.1, 3025.57]], s: 5.12, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1946–60 at Dischmastrasse 119.3 (ridge 159.9; batch 0 of 11/1774/981, 78 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): dark boards over a rubble foot and a hay door
    // are guessed after the houses round the Gulrigenhaus and the Gulerigenhus along the Dischmastrasse and the Rüedisch
    // Tälliweg above the Teufi (whitewashed ground floors under dark logs or larch boards, shutters, dark barns on rubble
    // feet).
    id: 'w314876857', name: 'the barn at Dischmastrasse 119.3',
    exclude: [{ x: 4429.1, z: 2888.4, r: 3 }],
    floor: 151.19, storey: 3.3, base: 150.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 154.49, colour: C.barn },
    winUpTo: 154.49,
    parts: [
      { ring: [[4429.21, 2894.76], [4435.27, 2889.78], [4428.93, 2882.07], [4422.87, 2887.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4433.36, 159.87, 2886.28, 4432.78, 159.87, 2886.75, 4436.32, 158.68, 2889.89],
        [4432.78, 159.87, 2886.75, 4426.72, 159.87, 2891.73, 4436.32, 158.68, 2889.89],
        [4436.32, 158.68, 2889.89, 4426.72, 159.87, 2891.73, 4429.11, 158.68, 2895.82],
        [4426.72, 159.87, 2891.73, 4426.14, 159.87, 2892.21, 4429.11, 158.68, 2895.82],
        [4426.14, 159.87, 2892.21, 4426.72, 159.87, 2891.73, 4421.82, 158.6, 2886.95],
        [4426.72, 159.87, 2891.73, 4432.78, 159.87, 2886.75, 4421.82, 158.6, 2886.95],
        [4421.82, 158.6, 2886.95, 4432.78, 159.87, 2886.75, 4429.03, 158.6, 2881.02],
        [4429.03, 158.6, 2881.02, 4432.78, 159.87, 2886.75, 4433.36, 159.87, 2886.28]
      ]
    }],
    outline: [[4429.21, 2894.76], [4435.27, 2889.78], [4428.93, 2882.07], [4422.87, 2887.05]],
    doors: [
      { on: [[4422.87, 2887.05], [4429.21, 2894.76]], s: 4.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4435.27, 2889.78], [4428.93, 2882.07]], s: 4.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Jagdhütte, a hunters' hut of 1919–45 at Dischmastrasse 121 below Dürrboden (two storeys in the Swiss building
    // register; ridge 261.3; batch 0 of 11/1779/968, 49 m²). No photograph shows it (Mapillary has no views here; no web
    // search could be made this round): dark logs over a whitewashed rubble ground floor and two rows of small windows
    // with green shutters are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered
    // logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314873985', name: 'the Jagdhütte at Dischmastrasse 121',
    exclude: [{ x: 5365.4, z: 4227.4, r: 3 }],
    floor: 252.93, storey: 3.3, base: 251.88, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 256.23, colour: C.logs },
    winUpTo: 259.53,
    parts: [
      { ring: [[5362.52, 4231.69], [5370.35, 4228.67], [5368.27, 4223.27], [5360.44, 4226.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5368.85, 259.62, 4221.98, 5369.33, 261.29, 4226.02, 5370.26, 261.29, 4225.66],
        [5370.26, 261.29, 4225.66, 5369.33, 261.29, 4226.02, 5371.64, 259.62, 4229.25],
        [5369.33, 261.29, 4226.02, 5361.49, 261.29, 4229.03, 5371.64, 259.62, 4229.25],
        [5371.64, 259.62, 4229.25, 5361.49, 261.29, 4229.03, 5361.94, 259.62, 4232.98],
        [5361.94, 259.62, 4232.98, 5361.49, 261.29, 4229.03, 5360.56, 261.29, 4229.39],
        [5360.56, 261.29, 4229.39, 5361.49, 261.29, 4229.03, 5359.15, 259.62, 4225.72],
        [5361.49, 261.29, 4229.03, 5369.33, 261.29, 4226.02, 5359.15, 259.62, 4225.72],
        [5369.33, 261.29, 4226.02, 5368.85, 259.62, 4221.98, 5359.15, 259.62, 4225.72]
      ]
    }],
    outline: [[5362.52, 4231.69], [5370.35, 4228.67], [5368.27, 4223.27], [5360.44, 4226.29]],
    doors: [
      { on: [[5360.44, 4226.29], [5362.52, 4231.69]], s: 2.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5366.54, 4226.13, 262.19]]
  },
  {
    // The Ferienhaus Dischma at Dischmastrasse 123a at Dürrboden, an old house of before 1919 (two storeys in the Swiss
    // building register) under a saddle roof (ridge 266.1; batch 0 of 11/1779/967, 56 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): a whitewashed stone ground floor under dark
    // logs, green shutters and a carved balcony to the valley are guessed after the huts and barns of Dürrboden at the
    // head of the Dischma (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314873988', name: 'the Ferienhaus Dischma',
    exclude: [{ x: 5441, z: 4318.1, r: 3 }],
    floor: 258, storey: 3.29, base: 256.95, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 261.29, colour: C.logs },
    parts: [
      { ring: [[5439.07, 4323.5], [5446.52, 4317.38], [5442.81, 4312.86], [5435.36, 4318.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5436.38, 266.08, 4321.8, 5437.15, 266.08, 4321.16, 5433.95, 264.56, 4318.85],
        [5433.95, 264.56, 4318.85, 5437.15, 266.08, 4321.16, 5442.94, 264.57, 4311.46],
        [5437.15, 266.08, 4321.16, 5444.6, 266.08, 4315.04, 5442.94, 264.57, 4311.46],
        [5442.94, 264.57, 4311.46, 5444.6, 266.08, 4315.04, 5445.37, 266.08, 4314.4],
        [5445.37, 266.08, 4314.4, 5444.6, 266.08, 4315.04, 5447.93, 264.57, 4317.52],
        [5447.93, 264.57, 4317.52, 5444.6, 266.08, 4315.04, 5438.94, 264.56, 4324.91],
        [5444.6, 266.08, 4315.04, 5437.15, 266.08, 4321.16, 5438.94, 264.56, 4324.91],
        [5437.15, 266.08, 4321.16, 5436.38, 266.08, 4321.8, 5438.94, 264.56, 4324.91]
      ]
    }],
    outline: [[5439.07, 4323.5], [5446.52, 4317.38], [5442.81, 4312.86], [5435.36, 4318.99]],
    balconies: [
      { on: [[5435.36, 4318.99], [5439.07, 4323.5]], s0: 0.5, s1: 5.25, floors: [261.29], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[5435.36, 4318.99], [5439.07, 4323.5]], s: 2.92, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5440.1, 4319.9, 266.98]]
  },
  {
    // A barn of before 1919 at Dischmastrasse 90.1 at Dürrboden (ridge 270.6; batch 8 of 11/1780/965, 69 m²). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): dark boards over a rubble
    // foot and a hay door are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered
    // logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314873986', name: 'the barn at Dischmastrasse 90.1',
    exclude: [{ x: 5570.2, z: 4592.3, r: 3 }],
    floor: 262, storey: 3.3, base: 260.95, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 265.3, colour: C.barn },
    winUpTo: 265.3,
    parts: [
      { ring: [[5567.32, 4597.76], [5576.18, 4593.08], [5572.99, 4587.02], [5564.12, 4591.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5564.82, 270.58, 4595.16, 5565.7, 270.58, 4594.69, 5562.77, 268.56, 4591.28],
        [5562.77, 268.56, 4591.28, 5565.7, 270.58, 4594.69, 5573.41, 268.56, 4585.67],
        [5565.7, 270.58, 4594.69, 5574.57, 270.58, 4590.02, 5573.41, 268.56, 4585.67],
        [5573.41, 268.56, 4585.67, 5574.57, 270.58, 4590.02, 5575.45, 270.58, 4589.55],
        [5575.45, 270.58, 4589.55, 5574.57, 270.58, 4590.02, 5577.53, 268.56, 4593.5],
        [5574.57, 270.58, 4590.02, 5565.7, 270.58, 4594.69, 5577.53, 268.56, 4593.5],
        [5577.53, 268.56, 4593.5, 5565.7, 270.58, 4594.69, 5566.9, 268.56, 4599.11],
        [5565.7, 270.58, 4594.69, 5564.82, 270.58, 4595.16, 5566.9, 268.56, 4599.11]
      ]
    }],
    outline: [[5567.32, 4597.76], [5576.18, 4593.08], [5572.99, 4587.02], [5564.12, 4591.7]],
    doors: [
      { on: [[5567.32, 4597.76], [5576.18, 4593.08]], s: 5.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5572.99, 4587.02], [5564.12, 4591.7]], s: 5.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of before 1919 at Dischmastrasse 123 at Dürrboden (one storey in the Swiss building register; ridge 274.7;
    // batch 3 of 11/1780/965, 94 m²), with the lean-to on its north-west OpenStreetMap draws apart (w1525783078 too). No
    // photograph shows it (Mapillary has no views here; no web search could be made this round): grey weathered boards
    // over a rubble foot and a stable door are guessed after the huts and barns of Dürrboden at the head of the Dischma
    // (grey weathered logs and dark boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w314873983', name: 'the stable at Dischmastrasse 123',
    exclude: [{ x: 5609.8, z: 4543.1, r: 3 }],
    floor: 266.12, storey: 2.65, base: 265.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1525783078'],
    timber: { from: 268.77, colour: C.greyLogs },
    winUpTo: 268.77,
    parts: [
      { ring: [[5601.81, 4541.49], [5603.79, 4539.86], [5605.84, 4542.35], [5612.6, 4536.67], [5617.59, 4542.13], [5608.76, 4549.59], [5603.73, 4544.12], [5603.87, 4544]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5614.88, 274.68, 4539.16, 5606.29, 274.68, 4546.9, 5608.67, 272.56, 4550.98],
        [5608.67, 272.56, 4550.98, 5606.29, 274.68, 4546.9, 5605.58, 274.68, 4547.55],
        [5602.29, 272.33, 4544.02, 5605.58, 274.68, 4547.55, 5603.24, 272.35, 4543.22],
        [5605.58, 274.68, 4547.55, 5606.29, 274.68, 4546.9, 5603.24, 272.35, 4543.22],
        [5603.24, 272.35, 4543.22, 5606.29, 274.68, 4546.9, 5605.2, 272.39, 4541.57],
        [5606.29, 274.68, 4546.9, 5614.88, 274.68, 4539.16, 5605.2, 272.39, 4541.57],
        [5605.2, 272.39, 4541.57, 5614.88, 274.68, 4539.16, 5612.69, 272.56, 4535.29],
        [5612.69, 272.56, 4535.29, 5614.88, 274.68, 4539.16, 5615.6, 274.68, 4538.52],
        [5615.6, 274.68, 4538.52, 5614.88, 274.68, 4539.16, 5619.03, 272.36, 4542.22],
        [5614.88, 274.68, 4539.16, 5608.67, 272.56, 4550.98, 5619.03, 272.36, 4542.22],
        [5603.81, 271.97, 4543.92, 5603.24, 271.82, 4543.22, 5603.04, 271.97, 4544.56],
        [5603.04, 271.97, 4544.56, 5603.24, 271.82, 4543.22, 5600.4, 271.24, 4541.35],
        [5603.24, 271.82, 4543.22, 5605.2, 271.81, 4541.57, 5600.4, 271.24, 4541.35],
        [5600.4, 271.24, 4541.35, 5605.2, 271.81, 4541.57, 5603.93, 271.24, 4538.45],
        [5603.93, 271.24, 4538.45, 5605.2, 271.81, 4541.57, 5606.57, 271.97, 4541.66],
        [5606.57, 271.97, 4541.66, 5605.2, 271.81, 4541.57, 5605.79, 271.97, 4542.29]
      ]
    }],
    outline: [[5601.81, 4541.49], [5603.79, 4539.86], [5605.84, 4542.35], [5612.6, 4536.67], [5617.59, 4542.13], [5608.76, 4549.59], [5603.73, 4544.12], [5603.87, 4544]],
    doors: [
      { on: [[5601.81, 4541.49], [5603.87, 4544]], s: 1.62, w: 2.35, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5608.76, 4549.59], [5617.59, 4542.13]], s: 5.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The big alp stable of before 1919 at Dischmastrasse 123 at Dürrboden (one storey in the Swiss building register)
    // under a low roof on the steep slope (ridge 275.7; batch 1 of 11/1780/965, 188 m²). No photograph shows it (Mapillary
    // has no views here; no web search could be made this round): grey weathered boards over a rubble foot and hay doors
    // are guessed after the huts and barns of Dürrboden at the head of the Dischma (grey weathered logs and dark boards on
    // rubble feet, small windows, roofs of grey slabs).
    id: 'w314873979', name: 'the big stable at Dischmastrasse 123',
    exclude: [{ x: 5621.3, z: 4555.2, r: 3 }],
    floor: 264.97, storey: 3.19, base: 263.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 268.16, colour: C.greyLogs },
    winUpTo: 268.16,
    parts: [
      { ring: [[5623.23, 4545.91], [5631.15, 4556.11], [5619.36, 4564.56], [5611.34, 4554.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5631.15, 275.67, 4556.11, 5623.23, 275.67, 4545.91, 5619.36, 274.9, 4564.56],
        [5619.36, 274.9, 4564.56, 5623.23, 275.67, 4545.91, 5611.34, 274.9, 4554.28]
      ]
    }],
    outline: [[5623.23, 4545.91], [5631.15, 4556.11], [5619.36, 4564.56], [5611.34, 4554.28]],
    doors: [
      { on: [[5611.34, 4554.28], [5619.36, 4564.56]], s: 6.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[5623.23, 4545.91], [5611.34, 4554.28]], s: 7.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The long alp stable of 1919–45 at Pedrabärgweg 3 (one storey in the Swiss building register; ridge 600.3; batch 0 of
    // 11/1774/1029, 286 m²). No photograph shows it (Mapillary has no views here; no web search could be made this round):
    // grey weathered boards over a rubble foot, a row of small windows and stable doors are guessed after the alp huts and
    // stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328282310', name: 'the alp stable at Pedrabärgweg 3',
    exclude: [{ x: 4325.3, z: -2292.6, r: 3 }],
    floor: 591.3, storey: 3.2, base: 590.25, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 594.5, colour: C.greyLogs },
    winUpTo: 594.5,
    parts: [
      { ring: [[4333.95, -2280.2], [4326.36, -2307.6], [4316.66, -2304.91], [4324.25, -2277.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4321.86, 600.31, -2306.87, 4322, 600.31, -2306.39, 4326.7, 597.85, -2308.21],
        [4326.7, 597.85, -2308.21, 4322, 600.31, -2306.39, 4334.56, 597.85, -2279.85],
        [4322, 600.31, -2306.39, 4329.59, 600.31, -2278.99, 4334.56, 597.85, -2279.85],
        [4334.56, 597.85, -2279.85, 4329.59, 600.31, -2278.99, 4329.72, 600.31, -2278.51],
        [4329.72, 600.31, -2278.51, 4329.59, 600.31, -2278.99, 4323.9, 597.85, -2276.9],
        [4329.59, 600.31, -2278.99, 4322, 600.31, -2306.39, 4323.9, 597.85, -2276.9],
        [4323.9, 597.85, -2276.9, 4322, 600.31, -2306.39, 4316.04, 597.85, -2305.26],
        [4322, 600.31, -2306.39, 4321.86, 600.31, -2306.87, 4316.04, 597.85, -2305.26]
      ]
    }],
    outline: [[4333.95, -2280.2], [4326.36, -2307.6], [4316.66, -2304.91], [4324.25, -2277.51]],
    doors: [
      { on: [[4316.66, -2304.91], [4324.25, -2277.51]], s: 7.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4316.66, -2304.91], [4324.25, -2277.51]], s: 21.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4333.95, -2280.2], [4326.36, -2307.6]], s: 7.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4333.95, -2280.2], [4326.36, -2307.6]], s: 21.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of before 1919 at Pedramederweg 3.1 (ridge 249.6; batch 0 of 11/1774/1021, 79 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): dark boards over a rubble foot and a hay door
    // are guessed after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small
    // windows, roofs of grey slabs).
    id: 'w328282303', name: 'the barn at Pedramederweg 3.1',
    exclude: [{ x: 4410.5, z: -1467.7, r: 3 }],
    floor: 238.71, storey: 2.96, base: 237.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 241.67, colour: C.barn },
    winUpTo: 241.67,
    parts: [
      { ring: [[4416.7, -1467.9], [4409.62, -1473.87], [4404.14, -1467.37], [4411.23, -1461.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [4406.77, 249.55, -1470.48, 4413.85, 249.55, -1464.51, 4418.11, 247.59, -1468.02],
        [4418.11, 247.59, -1468.02, 4413.85, 249.55, -1464.51, 4414.61, 249.55, -1463.86],
        [4414.61, 249.55, -1463.86, 4413.85, 249.55, -1464.51, 4411.35, 247.59, -1459.99],
        [4413.85, 249.55, -1464.51, 4406.77, 249.55, -1470.48, 4411.35, 247.59, -1459.99],
        [4411.35, 247.59, -1459.99, 4406.77, 249.55, -1470.48, 4402.73, 247.59, -1467.25],
        [4402.73, 247.59, -1467.25, 4406.77, 249.55, -1470.48, 4406, 249.55, -1471.12],
        [4406, 249.55, -1471.12, 4406.77, 249.55, -1470.48, 4409.5, 247.59, -1475.28],
        [4406.77, 249.55, -1470.48, 4418.11, 247.59, -1468.02, 4409.5, 247.59, -1475.28]
      ]
    }],
    outline: [[4416.7, -1467.9], [4409.62, -1473.87], [4404.14, -1467.37], [4411.23, -1461.4]],
    doors: [
      { on: [[4416.7, -1467.9], [4409.62, -1473.87]], s: 4.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[4404.14, -1467.37], [4411.23, -1461.4]], s: 4.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Madställi, a hay stable of 2001–05 on the mowing meadows at Pedramederweg 12 (one storey in the Swiss building
    // register; ridge 443.2; batch 2 of 11/1775/1025, 32 m²); the survey's slabs at the ground beside it are taken out
    // with it, nothing drawn. No photograph shows it (Mapillary has no views here; no web search could be made this
    // round): a concrete foot under larch boards and a wide door are guessed.
    id: 'w328283291', name: 'the Madställi at Pedramederweg 12',
    exclude: [{ x: 4537.8, z: -1888, r: 3 }, { x: 4532.6, z: -1889.3, r: 3 }],
    floor: 436.06, storey: 2.75, base: 435.01, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 438.81, colour: C.larch },
    winUpTo: 438.81,
    parts: [
      { ring: [[4534.23, -1889.75], [4535.6, -1884.56], [4541.3, -1886.07], [4539.92, -1891.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [4538.53, 443.17, -1884.82, 4538.4, 443.17, -1885.3, 4535.25, 441.72, -1883.95],
        [4535.25, 441.72, -1883.95, 4538.4, 443.17, -1885.3, 4533.62, 441.72, -1890.1],
        [4538.4, 443.17, -1885.3, 4537.03, 443.17, -1890.49, 4533.62, 441.72, -1890.1],
        [4533.62, 441.72, -1890.1, 4537.03, 443.17, -1890.49, 4536.9, 443.17, -1890.97],
        [4536.9, 443.17, -1890.97, 4537.03, 443.17, -1890.49, 4540.28, 441.72, -1891.86],
        [4537.03, 443.17, -1890.49, 4538.4, 443.17, -1885.3, 4540.28, 441.72, -1891.86],
        [4540.28, 441.72, -1891.86, 4538.4, 443.17, -1885.3, 4541.91, 441.72, -1885.72],
        [4538.4, 443.17, -1885.3, 4538.53, 443.17, -1884.82, 4541.91, 441.72, -1885.72]
      ]
    }],
    outline: [[4534.23, -1889.75], [4535.6, -1884.56], [4541.3, -1886.07], [4539.92, -1891.25]],
    doors: [
      { on: [[4534.23, -1889.75], [4535.6, -1884.56]], s: 2.68, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // The Alphütte at Flüelamederweg 16, an alp hut of before 1919 (one storey in the Swiss building register; ridge
    // 588.9; batch 1 of 11/1781/1024, 61 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round): grey weathered logs over a rubble ground floor and a row of small windows are guessed after the
    // alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey
    // slabs).
    id: 'w328283662', name: 'the Alphütte at Flüelamederweg 16',
    exclude: [{ x: 5454.8, z: -1733.6, r: 3 }],
    floor: 578.72, storey: 2.65, base: 577.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 581.37, colour: C.greyLogs },
    winUpTo: 581.37,
    parts: [
      { ring: [[5457.39, -1728.69], [5451.14, -1731.38], [5450.92, -1730.88], [5449.33, -1731.58], [5452.38, -1738.49], [5460.19, -1735.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5452.12, 586.15, -1739.15, 5450.96, 588.9, -1735.27, 5459.71, 586.15, -1735.81],
        [5450.96, 588.9, -1735.27, 5458.78, 588.9, -1731.83, 5459.71, 586.15, -1735.81],
        [5459.71, 586.15, -1735.81, 5458.78, 588.9, -1731.83, 5460.85, 586.15, -1735.3],
        [5460.85, 586.15, -1735.3, 5458.78, 588.9, -1731.83, 5459.23, 588.9, -1731.63],
        [5459.23, 588.9, -1731.63, 5458.78, 588.9, -1731.83, 5457.65, 586.99, -1728.04],
        [5457.65, 586.99, -1728.04, 5458.78, 588.9, -1731.83, 5451.4, 586.96, -1730.72],
        [5458.78, 588.9, -1731.83, 5450.96, 588.9, -1735.27, 5451.4, 586.96, -1730.72],
        [5451.18, 586.69, -1730.23, 5451.4, 586.96, -1730.72, 5448.68, 586.69, -1731.33],
        [5451.4, 586.96, -1730.72, 5450.96, 588.9, -1735.27, 5448.68, 586.69, -1731.33],
        [5448.68, 586.69, -1731.33, 5450.96, 588.9, -1735.27, 5450.5, 588.9, -1735.48],
        [5450.96, 588.9, -1735.27, 5452.12, 586.15, -1739.15, 5450.5, 588.9, -1735.48]
      ]
    }],
    outline: [[5457.39, -1728.69], [5451.14, -1731.38], [5450.92, -1730.88], [5449.33, -1731.58], [5452.38, -1738.49], [5460.19, -1735.05]],
    doors: [
      { on: [[5452.38, -1738.49], [5449.33, -1731.58]], s: 3.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5456.54, -1733.8, 589.8]]
  },
  {
    // The Hirtenhütte, the herdsmen's hut of 1996–2000 at Mönchalpweg 6 on the Mönchalp (Klosters; one storey in the Swiss
    // building register; ridge 241.9; batch 0 of 11/1779/1046, 73 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round): larch boards over a rubble ground floor and a row of small windows
    // are guessed.
    id: 'w328277979', name: 'the Hirtenhütte on the Mönchalp',
    exclude: [{ x: 5088.7, z: -4185.1, r: 3 }],
    floor: 235.72, storey: 3.3, base: 234.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 239.02, colour: C.larch },
    winUpTo: 239.02,
    parts: [
      { ring: [[5088.56, -4179.01], [5094.69, -4186.18], [5088.82, -4191.2], [5082.68, -4184.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [5092.23, 241.89, -4188.94, 5091.91, 241.89, -4188.56, 5095.4, 239.8, -4186.23],
        [5091.91, 241.89, -4188.56, 5085.77, 241.89, -4181.39, 5095.4, 239.8, -4186.23],
        [5095.4, 239.8, -4186.23, 5085.77, 241.89, -4181.39, 5088.61, 239.8, -4178.3],
        [5088.61, 239.8, -4178.3, 5085.77, 241.89, -4181.39, 5085.45, 241.89, -4181.01],
        [5085.45, 241.89, -4181.01, 5085.77, 241.89, -4181.39, 5081.98, 239.75, -4183.98],
        [5085.77, 241.89, -4181.39, 5091.91, 241.89, -4188.56, 5081.98, 239.75, -4183.98],
        [5081.98, 239.75, -4183.98, 5091.91, 241.89, -4188.56, 5088.76, 239.75, -4191.91],
        [5091.91, 241.89, -4188.56, 5092.23, 241.89, -4188.94, 5088.76, 239.75, -4191.91]
      ]
    }],
    outline: [[5088.56, -4179.01], [5094.69, -4186.18], [5088.82, -4191.2], [5082.68, -4184.03]],
    doors: [
      { on: [[5088.82, -4191.2], [5082.68, -4184.03]], s: 4.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[5089.17, -4186.75, 242.79]]
  },
  {
    // An alp hut of 1919–45 at Mönchalpweg 8 on the Mönchalp (Klosters; one storey in the Swiss building register; ridge
    // 440.8; batch 0 of 11/1785/1037, 45 m²). No photograph shows it (Mapillary has no views here; no web search could be
    // made this round): grey weathered logs over a rubble foot and a row of small windows are guessed after the alp huts
    // and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey slabs).
    id: 'w328277992', name: 'the hut at Mönchalpweg 8',
    exclude: [{ x: 6164.6, z: -3149.5, r: 3 }],
    floor: 435.61, storey: 3.3, base: 434.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 438.91, colour: C.greyLogs },
    winUpTo: 438.91,
    parts: [
      { ring: [[6163, -3144.29], [6167.52, -3144.93], [6166.15, -3154.6], [6161.63, -3153.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [6166.36, 439.39, -3154.88, 6166.88, 440.75, -3149.48, 6167.12, 440.75, -3149.52],
        [6162.11, 440.75, -3148.81, 6162.35, 440.75, -3148.84, 6161.35, 439.39, -3154.17],
        [6162.35, 440.75, -3148.84, 6166.88, 440.75, -3149.48, 6161.35, 439.39, -3154.17],
        [6166.88, 440.75, -3149.48, 6166.36, 439.39, -3154.88, 6161.35, 439.39, -3154.17],
        [6167.12, 440.75, -3149.52, 6166.88, 440.75, -3149.48, 6167.8, 439.89, -3144.72],
        [6166.88, 440.75, -3149.48, 6162.35, 440.75, -3148.84, 6167.8, 439.89, -3144.72],
        [6167.8, 439.89, -3144.72, 6162.35, 440.75, -3148.84, 6162.79, 439.89, -3144.01],
        [6162.79, 439.89, -3144.01, 6162.35, 440.75, -3148.84, 6162.11, 440.75, -3148.81]
      ]
    }],
    outline: [[6163, -3144.29], [6167.52, -3144.93], [6166.15, -3154.6], [6161.63, -3153.96]],
    doors: [
      { on: [[6166.15, -3154.6], [6161.63, -3153.96]], s: 2.28, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[6165.24, -3150.16, 441.65]]
  },
  {
    // A hut of 1919–45 at Mönchalpweg 10 high above the Mönchalp (Klosters; one storey in the Swiss building register)
    // under a flat roof (ridge 1131.3; batch 0 of 11/1796/1036, 75 m²). No photograph shows it (Mapillary has no views
    // here; no web search could be made this round): a rubble foot under grey weathered boards and a row of small windows
    // are guessed.
    id: 'w718086799', name: 'the hut at Mönchalpweg 10',
    exclude: [{ x: 8009.8, z: -3171.6, r: 3 }],
    floor: 1126.88, storey: 3.3, base: 1125.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 1130.18, colour: C.greyLogs },
    winUpTo: 1130.18,
    parts: [
      { ring: [[8008.72, -3163.9], [8013.78, -3165], [8010.72, -3179.1], [8005.66, -3177.99]], top: 1131.32 }
    ],
    roofs: [],
    outline: [[8008.72, -3163.9], [8013.78, -3165], [8010.72, -3179.1], [8005.66, -3177.99]],
    doors: [
      { on: [[8010.72, -3179.1], [8005.66, -3177.99]], s: 2.59, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A building of 1961–70 at Pischa 4.1 east of the Pischabahn's top station under a saddle roof, with a flat-roofed
    // tower on its west the survey has apart (ridge 948.5; batches 3 and 2 of 11/1789/1023, 65 m²). No photograph shows it
    // (Mapillary has no views here; no web search could be made this round): a concrete foot under larch boards and a wide
    // door are guessed.
    id: 'w328283316', name: 'the service building at Pischa 4.1',
    exclude: [{ x: 6939.8, z: -1737.1, r: 3 }, { x: 6945.3, z: -1735.4, r: 3 }],
    floor: 935.15, storey: 2.71, base: 934.1, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 937.86, colour: C.larch },
    winUpTo: 937.86,
    parts: [
      { ring: [[6940.95, -1733.79], [6943.16, -1736.92], [6938.5, -1740.22], [6936.29, -1737.09]], top: 944.79 },
      { ring: [[6945.47, -1740.19], [6949.81, -1737.12], [6945.12, -1730.5], [6940.79, -1733.56]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [6940.09, 946.24, -1733.44, 6945.24, 946.24, -1729.8, 6945.35, 948.54, -1740.88],
        [6945.35, 948.54, -1740.88, 6945.24, 946.24, -1729.8, 6950.51, 948.54, -1737.24]
      ]
    }],
    outline: [[6940.79, -1733.56], [6945.12, -1730.5], [6949.81, -1737.12], [6945.47, -1740.19], [6943.16, -1736.92], [6938.5, -1740.22], [6936.29, -1737.09], [6940.95, -1733.79]],
    doors: [
      { on: [[6938.5, -1740.22], [6936.29, -1737.09]], s: 1.92, w: 2.6, colour: [0.2, 0.11, 0.055], garage: true }
    ]
  },
  {
    // An alp hut of before 1919 at Vereina 7 in the Vereina valley (Klosters; one storey in the Swiss building register;
    // ridge 287.5; batch 0 of 11/1812/1041, 43 m²). No photograph shows it (Mapillary has no views here; no web search
    // could be made this round): grey weathered logs over a rubble ground floor and a row of small windows are guessed
    // after the alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of
    // grey slabs).
    id: 'w328303247', name: 'the hut at Vereina 7',
    exclude: [{ x: 10699.5, z: -3825.4, r: 3 }],
    floor: 280.38, storey: 2.68, base: 279.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 283.06, colour: C.greyLogs },
    winUpTo: 283.06,
    parts: [
      { ring: [[10697.89, -3820.82], [10704.28, -3825.63], [10701.05, -3829.92], [10694.66, -3825.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [10702.99, 287.46, -3828.18, 10702.59, 287.46, -3827.88, 10704.98, 286, -3825.53],
        [10704.98, 286, -3825.53, 10702.59, 287.46, -3827.88, 10697.79, 286, -3820.12],
        [10702.59, 287.46, -3827.88, 10696.2, 287.46, -3823.07, 10697.79, 286, -3820.12],
        [10697.79, 286, -3820.12, 10696.2, 287.46, -3823.07, 10695.8, 287.46, -3822.77],
        [10695.8, 287.46, -3822.77, 10696.2, 287.46, -3823.07, 10693.96, 285.85, -3825.21],
        [10693.96, 285.85, -3825.21, 10696.2, 287.46, -3823.07, 10701.15, 285.85, -3830.62],
        [10696.2, 287.46, -3823.07, 10702.59, 287.46, -3827.88, 10701.15, 285.85, -3830.62],
        [10702.59, 287.46, -3827.88, 10702.99, 287.46, -3828.18, 10701.15, 285.85, -3830.62]
      ]
    }],
    outline: [[10697.89, -3820.82], [10704.28, -3825.63], [10701.05, -3829.92], [10694.66, -3825.12]],
    doors: [
      { on: [[10697.89, -3820.82], [10704.28, -3825.63]], s: 4, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[10699.93, -3827.01, 288.36]]
  },
  {
    // The stable of the Alp Vereina at Jöriseenweg 2 (1919–45, one storey in the Swiss building register; ridge 421.1;
    // batch 0 of 11/1816/1020, 105 m²). No photograph shows it (Mapillary has no views here; no web search could be made
    // this round): grey weathered boards over a rubble foot, a row of small windows and stable doors are guessed after the
    // alp huts and stables round Davos (grey weathered logs and boards on rubble feet, small windows, roofs of grey
    // slabs).
    id: 'w328300525', name: 'the Alp Vereina',
    exclude: [{ x: 11474.9, z: -1527.9, r: 3 }],
    floor: 413.22, storey: 3.3, base: 412.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 416.52, colour: C.greyLogs },
    winUpTo: 416.52,
    parts: [
      { ring: [[11480.92, -1530.33], [11477.02, -1531.95], [11477.84, -1534.01], [11473.73, -1535.65], [11468.8, -1523.34], [11476.84, -1520.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [11480.38, 421.12, -1526.95, 11479.68, 421.12, -1527.22, 11477.26, 417.46, -1519.15],
        [11479.68, 421.12, -1527.22, 11471.64, 421.12, -1530.44, 11477.26, 417.46, -1519.15],
        [11477.26, 417.46, -1519.15, 11471.64, 421.12, -1530.44, 11467.82, 417.46, -1522.92],
        [11467.82, 417.46, -1522.92, 11471.64, 421.12, -1530.44, 11470.95, 421.12, -1530.72],
        [11470.95, 421.12, -1530.72, 11471.64, 421.12, -1530.44, 11473.31, 417.78, -1536.63],
        [11478.82, 417.78, -1534.42, 11473.31, 417.78, -1536.63, 11477.99, 418.95, -1532.36],
        [11473.31, 417.78, -1536.63, 11471.64, 421.12, -1530.44, 11477.99, 418.95, -1532.36],
        [11471.64, 421.12, -1530.44, 11479.68, 421.12, -1527.22, 11477.99, 418.95, -1532.36],
        [11477.99, 418.95, -1532.36, 11479.68, 421.12, -1527.22, 11481.89, 418.97, -1530.74],
        [11479.68, 421.12, -1527.22, 11480.38, 421.12, -1526.95, 11481.89, 418.97, -1530.74]
      ]
    }],
    outline: [[11480.92, -1530.33], [11477.02, -1531.95], [11477.84, -1534.01], [11473.73, -1535.65], [11468.8, -1523.34], [11476.84, -1520.12]],
    doors: [
      { on: [[11476.84, -1520.12], [11480.92, -1530.33]], s: 5.5, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[11473.73, -1535.65], [11468.8, -1523.34]], s: 6.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('dischma-oben', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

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
  teufi: [4045, 143, 2505, 4085, 149, 2465],
  dischma103: [3850, 141, 2150, 3855, 142, 2118],
  gulerigen: [4265, 151, 2775, 4300, 154, 2740],
  duerrboden: [5575, 272, 4515, 5610, 269, 4550],
  pischa: [6925, 942, -1760, 6945, 940, -1735],
  luckschAlp: [4000, 314, 1600, 3998, 315, 1576]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
