// The farms, barns, huts and houses between Frauenkirch and Clavadel (js/junkerbodenstrasse.js), grouped by hamlet: the
// farms, stables and houses of the Landwasserstrasse 23–34 at Islen and the Matteliweg; the Walser farmhouses, barns and
// houses of Junkerboden on the Junkerbodenstrasse; the alp huts and the hunting lodge of the Waldalpen high above
// Frauenkirch; the hay barns at the Rinerhorn's foot and the Sertig valley's entrance and the Hubelhütte in the Rinerhorn's
// ski area; the chalets, houses of flats and the new white houses of Clavadel on the Clavadelerstrasse: fifty-two buildings
// of the round's list by hand in one module (with five more of the list under a neighbour's roof), and five sheds and huts
// in no list; with the small neighbours their batches hold and a silo; and a slab the survey has at the ground. Each its
// surveyed volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named building): for the
// Hubelhütte its own photographs (its name on the gable, weathered grey timber, the terrace on posts); for Chalet Biäsch two
// photographs of a holiday-rental listing (a white ground floor under dark logs, a balcony to the valley); for the houses of
// Clavadelerstrasse 14 the builder's rendering of the new houses of Clavadel (white cubes with flat roofs and glass
// balconies stepping down the slope); for the Casa Clavado the architects' rendering (grey render, glazed balconies at its
// corners). The searches for Haus Schönegg, the Stütz Huus, Haus Christina and the Alphütte Waldalpen found other houses.
// The rest is built in the style of its hamlet: Walser houses (a whitewashed stone ground floor under dark logs), chalets of
// white or cream render under a timber top storey, stables and barns of dark boards on rubble or concrete feet, alp huts of
// logs on stone feet; each one's note says what is guessed.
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
    // Farm buildings without an address in the register (so no dwelling) north of the road: the stable at the west end
    // under a saddle roof (ridge −37.4; batch 15 of 11/1734/979, 160 m²), the long barn east of it (batch 18, 189 m²,
    // which holds OpenStreetMap's w1530755031 of the round's list), the lower lean-to along its north side (batch 10) and
    // the flat-roofed annex on its north-west (batch 6); and the round silo standing apart to the west (batch 7, without
    // an OpenStreetMap footprint of its own, built as eight closed sides of grey concrete). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot, hay doors, the
    // annex of grey concrete are guessed after the farms and houses of the Landwasserstrasse at Islen, below Frauenkirch
    // (about 1500 m).
    id: 'w128029410', name: 'the farm buildings by the Landwasserstrasse west of Landwasserstrasse 29',
    exclude: [{ x: -2279.9, z: 3285.2, r: 3 }, { x: -2296.4, z: 3297.5, r: 3 }, { x: -2288.8, z: 3284.3, r: 3 }, { x: -2299.1, z: 3284.6, r: 3 }, { x: -2327.5, z: 3298.5, r: 3 }],
    floor: -50.99, storey: 2.91, base: -52.04, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530755031'],
    timber: { from: -48.08, colour: C.barn },
    winUpTo: -48.08,
    parts: [
      { ring: [[-2289.2, 3297.62], [-2265.8, 3280.7], [-2271.13, 3273.34], [-2281.35, 3280.73]], roof: 0 },
      { ring: [[-2287.63, 3299.5], [-2297.62, 3306.14], [-2305.14, 3294.82], [-2295.49, 3288.41]], roof: 1 },
      { ring: [[-2280.57, 3281.01], [-2282.81, 3277.58], [-2297.09, 3286.88], [-2295.91, 3288.68], [-2295.79, 3288.61], [-2294.26, 3290.98]], roof: 2 },
      { ring: [[-2292.26, 3284.33], [-2296.73, 3277.37], [-2306.03, 3283.34], [-2300.6, 3291.8], [-2295.49, 3288.41], [-2296.39, 3287.02]], top: -42.06, colour: C.concrete, timber: 'none' },
      { ring: [[-2326.11, 3298.03], [-2326.93, 3297.21], [-2328.07, 3297.21], [-2328.89, 3298.03], [-2328.89, 3299.17], [-2328.07, 3299.99], [-2326.93, 3299.99], [-2326.11, 3299.17]], top: -39.5, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2288.77, -42.1, 3297.78, -2268.59, -39.13, 3276.84, -2289.2, -41.89, 3297.62],
        [-2268.59, -39.13, 3276.84, -2294.35, -39.13, 3295.47, -2289.2, -41.89, 3297.62],
        [-2289.2, -41.89, 3297.62, -2294.35, -39.13, 3295.47, -2294.03, -39.44, 3295.91],
        [-2294.03, -39.44, 3295.91, -2294.35, -39.13, 3295.47, -2294.65, -39.13, 3295.68],
        [-2294.65, -39.13, 3295.68, -2294.35, -39.13, 3295.47, -2294.61, -39.41, 3295.11],
        [-2294.27, -41.76, 3290.28, -2294.32, -41.4, 3291.02, -2293.96, -41.4, 3290.76],
        [-2294.32, -41.4, 3291.02, -2294.61, -39.41, 3295.11, -2293.96, -41.4, 3290.76],
        [-2294.61, -39.41, 3295.11, -2294.35, -39.13, 3295.47, -2293.96, -41.4, 3290.76],
        [-2293.96, -41.4, 3290.76, -2294.35, -39.13, 3295.47, -2280.98, -41.43, 3281.31],
        [-2294.35, -39.13, 3295.47, -2268.59, -39.13, 3276.84, -2280.98, -41.43, 3281.31],
        [-2281.62, -42.18, 3280.32, -2281.35, -41.86, 3280.73, -2271.01, -42.18, 3272.64],
        [-2281.35, -41.86, 3280.73, -2280.98, -41.43, 3281.31, -2271.01, -42.18, 3272.64],
        [-2280.98, -41.43, 3281.31, -2268.59, -39.13, 3276.84, -2271.01, -42.18, 3272.64],
        [-2271.01, -42.18, 3272.64, -2268.59, -39.13, 3276.84, -2268.19, -39.13, 3276.54],
        [-2268.19, -39.13, 3276.54, -2268.59, -39.13, 3276.84, -2265.1, -42.18, 3280.81],
        [-2268.59, -39.13, 3276.84, -2288.77, -42.1, 3297.78, -2265.1, -42.18, 3280.81],
        [-2265.1, -42.18, 3280.81, -2288.77, -42.1, 3297.78, -2288.7, -42.18, 3297.88]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2292.78, -37.4, 3302.92, -2300.3, -37.4, 3291.6, -2306.53, -43.1, 3294.54],
        [-2306.53, -43.1, 3294.54, -2300.3, -37.4, 3291.6, -2300.85, -37.4, 3290.77],
        [-2296.04, -42, 3287.57, -2300.85, -37.4, 3290.77, -2295.49, -41.99, 3288.41],
        [-2300.85, -37.4, 3290.77, -2300.3, -37.4, 3291.6, -2295.49, -41.99, 3288.41],
        [-2294.27, -41.98, 3290.28, -2295.49, -41.99, 3288.41, -2294.32, -41.62, 3291.02],
        [-2295.49, -41.99, 3288.41, -2300.3, -37.4, 3291.6, -2294.32, -41.62, 3291.02],
        [-2294.32, -41.62, 3291.02, -2300.3, -37.4, 3291.6, -2294.61, -39.63, 3295.11],
        [-2300.3, -37.4, 3291.6, -2292.78, -37.4, 3302.92, -2294.61, -39.63, 3295.11],
        [-2294.61, -39.63, 3295.11, -2292.78, -37.4, 3302.92, -2294.03, -39.66, 3295.91],
        [-2294.03, -39.66, 3295.91, -2292.78, -37.4, 3302.92, -2289.2, -42.1, 3297.62],
        [-2288.17, -43.12, 3296.88, -2288.98, -42.32, 3297.46, -2286.24, -43.12, 3299.78],
        [-2288.98, -42.32, 3297.46, -2289.2, -42.1, 3297.62, -2286.24, -43.12, 3299.78],
        [-2286.24, -43.12, 3299.78, -2289.2, -42.1, 3297.62, -2292.23, -37.4, 3303.76],
        [-2289.2, -42.1, 3297.62, -2292.78, -37.4, 3302.92, -2292.23, -37.4, 3303.76],
        [-2292.23, -37.4, 3303.76, -2292.78, -37.4, 3302.92, -2297.9, -43.1, 3307.53],
        [-2292.78, -37.4, 3302.92, -2306.53, -43.1, 3294.54, -2297.9, -43.1, 3307.53]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2280.57, -39.03, 3281.01, -2282.81, -39.16, 3277.58, -2280.73, -39.03, 3281.13],
        [-2280.73, -39.03, 3281.13, -2282.81, -39.16, 3277.58, -2280.98, -39.03, 3281.31],
        [-2294.32, -39, 3291.02, -2294.26, -39, 3290.98, -2295.79, -39.09, 3288.61],
        [-2294.26, -39, 3290.98, -2293.96, -39, 3290.76, -2295.79, -39.09, 3288.61],
        [-2293.96, -39, 3290.76, -2280.98, -39.03, 3281.31, -2295.79, -39.09, 3288.61],
        [-2280.98, -39.03, 3281.31, -2282.81, -39.16, 3277.58, -2295.79, -39.09, 3288.61],
        [-2295.91, -39.09, 3288.68, -2295.79, -39.09, 3288.61, -2297.09, -39.16, 3286.88],
        [-2295.79, -39.09, 3288.61, -2282.81, -39.16, 3277.58, -2297.09, -39.16, 3286.88]
      ]
    }],
    steps: [
      [-2294.35, -39.13, 3295.47, -2294.61, -39.41, 3295.11, -2294.03, -39.44, 3295.91]
    ],
    outline: [[-2289.04, 3297.51], [-2265.8, 3280.7], [-2271.13, 3273.34], [-2280.94, 3280.44], [-2282.81, 3277.58], [-2292.53, 3283.91], [-2296.73, 3277.37], [-2306.03, 3283.34], [-2300.6, 3291.8], [-2305.14, 3294.82], [-2297.62, 3306.14], [-2287.63, 3299.5]],
    more: [{ id: 'w128029410', ring: [[-2326.11, 3298.03], [-2326.93, 3297.21], [-2328.07, 3297.21], [-2328.89, 3298.03], [-2328.89, 3299.17], [-2328.07, 3299.99], [-2326.93, 3299.99], [-2326.11, 3299.17]] }],
    doors: [
      { on: [[-2306.03, 3283.34], [-2300.6, 3291.8]], s: 5.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2289.2, 3297.62], [-2265.8, 3280.7]], s: 7.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2289.2, 3297.62], [-2265.8, 3280.7]], s: 21.66, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A long barn without an address in the register by the railway under a saddle roof (ridge −41.4; batch 1 of
    // 11/1734/977, 534 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // dark boards over a rubble foot, hay doors are guessed.
    id: 'w125418211', name: 'the barn by the railway at Islen',
    exclude: [{ x: -2280.5, z: 3484.9, r: 3 }],
    floor: -53.65, storey: 2.71, base: -54.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -50.94, colour: C.barn },
    winUpTo: -50.94,
    parts: [
      { ring: [[-2276.61, 3503.21], [-2276.79, 3503.61], [-2291.42, 3500.82], [-2284.71, 3466.27], [-2269.56, 3469.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2292.3, -45.21, 3501.42, -2276.34, -41.44, 3504.46, -2280.87, -45.29, 3502.83],
        [-2280.87, -45.29, 3502.83, -2276.34, -41.44, 3504.46, -2276.79, -44.33, 3503.61],
        [-2276.34, -41.44, 3504.46, -2275.89, -45.33, 3503.45, -2276.79, -44.33, 3503.61],
        [-2276.79, -44.33, 3503.61, -2275.89, -45.33, 3503.45, -2276.67, -45.32, 3503.35],
        [-2268.9, -41.44, 3468.8, -2285.3, -45.33, 3465.38, -2276.34, -41.44, 3504.46],
        [-2276.34, -41.44, 3504.46, -2285.3, -45.33, 3465.38, -2292.3, -45.21, 3501.42]
      ]
    }],
    steps: [
      [-2268.67, -45.33, 3468.85, -2268.9, -41.44, 3468.8, -2275.89, -45.33, 3503.45]
    ],
    outline: [[-2276.61, 3503.21], [-2276.79, 3503.61], [-2291.42, 3500.82], [-2284.71, 3466.27], [-2269.56, 3469.43]],
    doors: [
      { on: [[-2276.61, 3503.21], [-2269.56, 3469.43]], s: 8.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2276.61, 3503.21], [-2269.56, 3469.43]], s: 25.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2284.71, 3466.27], [-2291.42, 3500.82]], s: 8.8, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2284.71, 3466.27], [-2291.42, 3500.82]], s: 26.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Stöckli at Landwasserstrasse 33 (three storeys in the register) under a saddle roof (ridge −45.6; batch 1 of
    // 11/1734/976, 129 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of dark logs, green shutters and timber balconies to the valley are guessed after
    // the farms and houses of the Landwasserstrasse at Islen, below Frauenkirch (about 1500 m).
    id: 'w128856426', name: 'the Stöckli at Landwasserstrasse 33',
    exclude: [{ x: -2275.6, z: 3582, r: 3 }],
    floor: -59.35, storey: 2.77, base: -60.4, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -51.04, colour: C.logs },
    parts: [
      { ring: [[-2267.72, 3583.46], [-2273.64, 3574.25], [-2283.52, 3580.6], [-2277.59, 3589.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2272.03, -45.65, 3587.43, -2272.58, -45.65, 3586.59, -2277.89, -48.27, 3591.2],
        [-2277.89, -48.27, 3591.2, -2272.58, -45.65, 3586.59, -2284.91, -48.27, 3580.3],
        [-2272.58, -45.65, 3586.59, -2278.5, -45.65, 3577.38, -2284.91, -48.27, 3580.3],
        [-2284.91, -48.27, 3580.3, -2278.5, -45.65, 3577.38, -2279.05, -45.65, 3576.53],
        [-2279.05, -45.65, 3576.53, -2278.5, -45.65, 3577.38, -2273.34, -48.3, 3572.87],
        [-2278.5, -45.65, 3577.38, -2272.58, -45.65, 3586.59, -2273.34, -48.3, 3572.87],
        [-2273.34, -48.3, 3572.87, -2272.58, -45.65, 3586.59, -2266.33, -48.3, 3583.76],
        [-2272.58, -45.65, 3586.59, -2272.03, -45.65, 3587.43, -2266.33, -48.3, 3583.76]
      ]
    }],
    outline: [[-2267.72, 3583.46], [-2273.64, 3574.25], [-2283.52, 3580.6], [-2277.59, 3589.82]],
    balconies: [
      { on: [[-2267.72, 3583.46], [-2273.64, 3574.25]], s0: 0.5, s1: 7, floors: [-56.58], depth: 1.3, rail: 'timber' },
      { on: [[-2267.72, 3583.46], [-2273.64, 3574.25]], s0: 0.5, s1: 10.25, floors: [-53.81, -51.04], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2273.64, 3574.25], [-2283.52, 3580.6]], s: 5.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2273.73, 3583.13, -44.75]]
  },
  {
    // A barn of 1900 at Landwasserstrasse 33.1 under a saddle roof (ridge −49.5; batch 0 of 11/1734/977, 68 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128856446', name: 'the barn at Landwasserstrasse 33.1',
    exclude: [{ x: -2258.7, z: 3540.7, r: 3 }],
    floor: -57.78, storey: 3.3, base: -58.83, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.48, colour: C.barn },
    winUpTo: -54.48,
    parts: [
      { ring: [[-2252.66, 3544.54], [-2251.71, 3539.52], [-2264.81, 3537.02], [-2265.77, 3542.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2259.59, -49.55, 3537.51, -2259.68, -49.55, 3538, -2251.12, -53.31, 3539.12],
        [-2251.12, -53.31, 3539.12, -2259.68, -49.55, 3538, -2252.26, -53.31, 3545.13],
        [-2259.68, -49.55, 3538, -2260.64, -49.55, 3543.03, -2252.26, -53.31, 3545.13],
        [-2252.26, -53.31, 3545.13, -2260.64, -49.55, 3543.03, -2260.73, -49.55, 3543.52],
        [-2260.73, -49.55, 3543.52, -2260.64, -49.55, 3543.03, -2266.35, -51.88, 3542.45],
        [-2266.35, -51.88, 3542.45, -2260.64, -49.55, 3543.03, -2265.21, -51.88, 3536.44],
        [-2260.64, -49.55, 3543.03, -2259.68, -49.55, 3538, -2265.21, -51.88, 3536.44],
        [-2259.68, -49.55, 3538, -2259.59, -49.55, 3537.51, -2265.21, -51.88, 3536.44]
      ]
    }],
    outline: [[-2252.66, 3544.54], [-2251.71, 3539.52], [-2264.81, 3537.02], [-2265.77, 3542.05]],
    doors: [
      { on: [[-2251.71, 3539.52], [-2264.81, 3537.02]], s: 6.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2265.77, 3542.05], [-2252.66, 3544.54]], s: 6.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage of 1973 at Landwasserstrasse 34.1 under a flat roof (−44.4; batch 13 of 11/1734/979, 92 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render, a row of windows, two
    // grey doors to the road are guessed.
    id: 'w128029415', name: 'the garage at Landwasserstrasse 34.1',
    exclude: [{ x: -2257.6, z: 3269.4, r: 3 }],
    floor: -50.15, storey: 2.71, base: -51.2, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -47.44,
    parts: [
      { ring: [[-2254.39, 3262.69], [-2265.05, 3270.61], [-2260.9, 3276.2], [-2250.24, 3268.29]], top: -44.43 }
    ],
    roofs: [],
    outline: [[-2254.39, 3262.69], [-2265.05, 3270.61], [-2260.9, 3276.2], [-2250.24, 3268.29]],
    cornice: { out: 0.2, thick: 0.25, colour: [0.2, 0.2, 0.21] },
    doors: [
      { on: [[-2260.9, 3276.2], [-2250.24, 3268.29]], s: 3.32, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2260.9, 3276.2], [-2250.24, 3268.29]], s: 9.96, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Landwasserstrasse 29 (three storeys) under a saddle roof (ridge −40.8; batch 5 of 11/1734/979, 160 m²)
    // and the shed against its west corner (batch 0, which holds OpenStreetMap's w1530752002, in no other module). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed; the shed of dark boards.
    id: 'w128029553', name: 'the house at Landwasserstrasse 29',
    exclude: [{ x: -2250.6, z: 3304.6, r: 3 }, { x: -2262.4, z: 3305.4, r: 3 }],
    floor: -53.77, storey: 2.65, base: -54.82, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530752002'],
    timber: { from: -48.47, colour: C.larch },
    parts: [
      { ring: [[-2255.09, 3313.38], [-2240.91, 3303.73], [-2246.19, 3295.98], [-2260.33, 3305.67]], roof: 0 },
      { ring: [[-2259.04, 3304.79], [-2260.87, 3302.1], [-2265.38, 3305.17], [-2262.93, 3308.78], [-2259.71, 3306.59]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2255.48, -40.82, 3301.14, -2254.92, -40.82, 3301.96, -2245.92, -46.63, 3294.59],
        [-2245.92, -46.63, 3294.59, -2254.92, -40.82, 3301.96, -2239.52, -46.63, 3304],
        [-2254.92, -40.82, 3301.96, -2249.66, -40.82, 3309.69, -2239.52, -46.63, 3304],
        [-2239.52, -46.63, 3304, -2249.66, -40.82, 3309.69, -2249.1, -40.82, 3310.51],
        [-2249.1, -40.82, 3310.51, -2249.66, -40.82, 3309.69, -2255.35, -45.12, 3314.77],
        [-2255.35, -45.12, 3314.77, -2249.66, -40.82, 3309.69, -2261.31, -45.12, 3306],
        [-2249.66, -40.82, 3309.69, -2254.92, -40.82, 3301.96, -2261.31, -45.12, 3306],
        [-2261.31, -45.12, 3306, -2254.92, -40.82, 3301.96, -2261.3, -45.08, 3305.89],
        [-2254.92, -40.82, 3301.96, -2255.48, -40.82, 3301.14, -2261.3, -45.08, 3305.89],
        [-2261.44, -45.12, 3305.82, -2261.3, -45.08, 3305.89, -2261.72, -45.12, 3305.41],
        [-2261.3, -45.08, 3305.89, -2255.48, -40.82, 3301.14, -2261.72, -45.12, 3305.41]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2259.25, -44.91, 3304.49, -2259.54, -45.08, 3304.06, -2261.3, -44.91, 3305.89],
        [-2261.26, -45.66, 3307.64, -2261.3, -44.91, 3305.89, -2263.75, -44.91, 3307.56],
        [-2263.75, -44.91, 3307.56, -2261.3, -44.91, 3305.89, -2264.62, -45.84, 3304.65],
        [-2261.3, -44.91, 3305.89, -2259.54, -45.08, 3304.06, -2264.62, -45.84, 3304.65],
        [-2264.62, -45.84, 3304.65, -2259.54, -45.08, 3304.06, -2260.6, -46.36, 3300.71],
        [-2260.6, -46.36, 3300.71, -2259.54, -45.08, 3304.06, -2258.42, -44.91, 3303.93],
        [-2259.54, -45.08, 3304.06, -2259.25, -44.91, 3304.49, -2258.42, -44.91, 3303.93],
        [-2259.25, -44.91, 3304.49, -2259.06, -45.08, 3304.76, -2258.42, -44.91, 3303.93],
        [-2258.42, -44.91, 3303.93, -2259.06, -45.08, 3304.76, -2258.22, -45.12, 3304.22],
        [-2258.22, -45.12, 3304.22, -2259.06, -45.08, 3304.76, -2259.04, -45.1, 3304.79],
        [-2259.06, -45.08, 3304.76, -2259.25, -44.91, 3304.49, -2259.12, -45.1, 3304.84],
        [-2259.12, -45.1, 3304.84, -2259.25, -44.91, 3304.49, -2260.33, -45.1, 3305.67],
        [-2259.25, -44.91, 3304.49, -2261.3, -44.91, 3305.89, -2260.33, -45.1, 3305.67],
        [-2260.33, -45.1, 3305.67, -2261.3, -44.91, 3305.89, -2260.06, -45.34, 3306.07],
        [-2261.3, -44.91, 3305.89, -2261.26, -45.66, 3307.64, -2260.06, -45.34, 3306.07],
        [-2260.06, -45.34, 3306.07, -2261.26, -45.66, 3307.64, -2259.71, -45.71, 3306.59],
        [-2259.71, -45.71, 3306.59, -2261.26, -45.66, 3307.64, -2259.14, -46.29, 3307.41],
        [-2259.14, -46.29, 3307.41, -2261.26, -45.66, 3307.64, -2263.19, -46.16, 3310.16],
        [-2261.26, -45.66, 3307.64, -2263.75, -44.91, 3307.56, -2263.19, -46.16, 3310.16],
        [-2263.19, -46.16, 3310.16, -2263.75, -44.91, 3307.56, -2264.58, -44.91, 3308.12],
        [-2263.75, -44.91, 3307.56, -2264.62, -45.84, 3304.65, -2264.58, -44.91, 3308.12],
        [-2264.58, -44.91, 3308.12, -2264.62, -45.84, 3304.65, -2266.77, -46.16, 3304.9],
        [-2264.62, -45.84, 3304.65, -2260.6, -46.36, 3300.71, -2266.77, -46.16, 3304.9]
      ]
    }],
    outline: [[-2255.09, 3313.38], [-2240.91, 3303.73], [-2246.19, 3295.98], [-2259.04, 3304.79], [-2260.87, 3302.1], [-2265.38, 3305.17], [-2262.93, 3308.78], [-2259.71, 3306.59]],
    balconies: [
      { on: [[-2255.09, 3313.38], [-2240.91, 3303.73]], s0: 0.5, s1: 16.5, floors: [-51.12, -48.47], depth: 1.3, rail: 'timber' },
      { on: [[-2255.09, 3313.38], [-2240.91, 3303.73]], s0: 2.25, s1: 11.5, floors: [-45.82], depth: 1.3, rail: 'timber' },
      { on: [[-2260.33, 3305.67], [-2255.09, 3313.38]], s0: 1.25, s1: 8.75, floors: [-51.12, -48.47], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2246.19, 3295.98], [-2260.33, 3305.67]], s: 8.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2261.08, 3304.65, -44.01]]
  },
  {
    // The register names a house of 2026 at Landwasserstrasse 27 (three storeys) on OpenStreetMap's footprint w1530752003
    // (300 m²); the survey (of about 2014) still has the farm that stood there before: the house under a saddle roof
    // (batch 1 of 11/1734/979), its wing along the road (batch 4), where OpenStreetMap's footway runs today, the low part
    // between them (batch 2) and the shed to the south-east (batch 14). Those are taken out and the new house is built on
    // OpenStreetMap's footprint: three storeys over the lowest ground under a flat roof (to −43.8, guessed); the small
    // house east of the old wing (batch 9, without an OpenStreetMap footprint of its own) stays as surveyed. No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render, dark frames and glass
    // balconies to the valley are guessed after the new houses of Davos.
    id: 'w1530752003', name: 'the house at Landwasserstrasse 27',
    exclude: [{ x: -2225.1, z: 3289.7, r: 3 }, { x: -2227.2, z: 3273.1, r: 3 }, { x: -2233.7, z: 3276.4, r: 3 }, { x: -2237.3, z: 3286.5, r: 3 }, { x: -2242.8, z: 3283.3, r: 3 }],
    floor: -53.21, storey: 3.04, base: -54.26, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-2229.32, 3277.78], [-2229.26, 3277.87], [-2224.08, 3274.31], [-2228.06, 3268.54], [-2230.43, 3270.18], [-2226.53, 3275.85]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-2247.4, 3286.1], [-2234.1, 3276.6], [-2223.4, 3291.6], [-2236.7, 3301.1]], top: -43.8 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2229.32, -39.43, 3277.78, -2229.26, -39.43, 3277.87, -2226.53, -39.85, 3275.85],
        [-2230.43, -39.85, 3270.18, -2230.01, -39.85, 3270.8, -2228.06, -40.2, 3268.54],
        [-2230.01, -39.85, 3270.8, -2226.89, -39.85, 3275.33, -2228.06, -40.2, 3268.54],
        [-2228.06, -40.2, 3268.54, -2226.89, -39.85, 3275.33, -2224.08, -40.2, 3274.31],
        [-2226.89, -39.85, 3275.33, -2226.53, -39.85, 3275.85, -2224.08, -40.2, 3274.31],
        [-2226.53, -39.85, 3275.85, -2229.26, -39.43, 3277.87, -2224.08, -40.2, 3274.31]
      ]
    }],
    outline: [[-2236.7, 3301.1], [-2223.4, 3291.6], [-2234.1, 3276.6], [-2247.4, 3286.1]],
    more: [{ id: 'w1530752003', ring: [[-2229.32, 3277.78], [-2229.26, 3277.87], [-2224.08, 3274.31], [-2228.06, 3268.54], [-2230.43, 3270.18], [-2226.53, 3275.85]] }],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-2236.7, 3301.1], [-2223.4, 3291.6]], s0: 0.5, s1: 15.75, floors: [-50.17, -47.13], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-2234.1, 3276.6], [-2247.4, 3286.1]], s: 8.17, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A big stable of 1982 at Landwasserstrasse 31.1 under one wide roof (to −39.3; batch 0 of 11/1734/978, 1330 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards, hay and stable doors are guessed.
    id: 'w125418209', name: 'the stable at Landwasserstrasse 31.1',
    exclude: [{ x: -2230.6, z: 3446.2, r: 3 }],
    floor: -57.85, storey: 3.19, base: -58.9, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.66, colour: C.larch },
    winUpTo: -54.66,
    parts: [
      { ring: [[-2228, 3482.51], [-2214.55, 3413.63], [-2233.15, 3409.99], [-2246.6, 3478.88]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2247.78, -39.29, 3479.67, -2227.21, -44.99, 3483.68, -2233.94, -39.28, 3408.82],
        [-2233.94, -39.28, 3408.82, -2227.21, -44.99, 3483.68, -2213.38, -44.99, 3412.84]
      ]
    }],
    outline: [[-2228, 3482.51], [-2214.55, 3413.63], [-2233.15, 3409.99], [-2246.6, 3478.88]],
    doors: [
      { on: [[-2233.15, 3409.99], [-2246.6, 3478.88]], s: 7.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2233.15, 3409.99], [-2246.6, 3478.88]], s: 21.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2233.15, 3409.99], [-2246.6, 3478.88]], s: 35.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2233.15, 3409.99], [-2246.6, 3478.88]], s: 49.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2233.15, 3409.99], [-2246.6, 3478.88]], s: 63.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 2010 at Matteliweg 3.1 under a saddle roof (ridge −52.9; batch 0 of 11/1734/975, 64 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards
    // are guessed.
    id: 'w302205872', name: 'the stable at Matteliweg 3.1',
    exclude: [{ x: -2183.5, z: 3765.3, r: 3 }],
    floor: -60.42, storey: 2.82, base: -61.47, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -57.6, colour: C.larch },
    winUpTo: -57.6,
    parts: [
      { ring: [[-2178.87, 3761.91], [-2185.66, 3760.04], [-2188.08, 3768.81], [-2181.29, 3770.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2184.7, -52.92, 3770.78, -2184.43, -52.92, 3769.82, -2189.31, -54.81, 3769.51],
        [-2189.31, -54.81, 3769.51, -2184.43, -52.92, 3769.82, -2186.36, -54.81, 3758.81],
        [-2184.43, -52.92, 3769.82, -2182.01, -52.92, 3761.04, -2186.36, -54.81, 3758.81],
        [-2186.36, -54.81, 3758.81, -2182.01, -52.92, 3761.04, -2181.75, -52.92, 3760.08],
        [-2181.75, -52.92, 3760.08, -2182.01, -52.92, 3761.04, -2177.64, -54.81, 3761.21],
        [-2177.64, -54.81, 3761.21, -2182.01, -52.92, 3761.04, -2180.59, -54.81, 3771.91],
        [-2182.01, -52.92, 3761.04, -2184.43, -52.92, 3769.82, -2180.59, -54.81, 3771.91],
        [-2184.43, -52.92, 3769.82, -2184.7, -52.92, 3770.78, -2180.59, -54.81, 3771.91]
      ]
    }],
    outline: [[-2178.87, 3761.91], [-2185.66, 3760.04], [-2188.08, 3768.81], [-2181.29, 3770.68]],
    doors: [
      { on: [[-2185.66, 3760.04], [-2188.08, 3768.81]], s: 4.55, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1850 at Landwasserstrasse 32 (two storeys; Einfamilienhaus in the register) under a saddle roof (ridge
    // −35.3; batch 4 of 11/1735/980, 115 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, green shutters, a carved
    // balcony to the valley.
    id: 'w128029458', name: 'the farmhouse at Landwasserstrasse 32',
    exclude: [{ x: -2130.6, z: 3143.8, r: 3 }],
    floor: -46.54, storey: 3.3, base: -47.59, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -43.24, colour: C.logs },
    parts: [
      { ring: [[-2139.07, 3140.36], [-2137.85, 3138.79], [-2135.54, 3140.6], [-2135.31, 3138.61], [-2130.95, 3136.98], [-2122.21, 3143.81], [-2127.34, 3150.37], [-2130.93, 3147.56], [-2131.92, 3148.82], [-2135.01, 3146.41], [-2133.93, 3145.04], [-2135.9, 3143.61], [-2135.81, 3142.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2135.54, -38.09, 3140.6, -2135.4, -38.31, 3139.44, -2136.46, -38.5, 3139.88],
        [-2135.4, -38.31, 3139.44, -2138.02, -39.47, 3137.39, -2136.46, -38.5, 3139.88],
        [-2138.02, -39.47, 3137.39, -2140.48, -39.47, 3140.53, -2136.46, -38.5, 3139.88],
        [-2136.46, -38.5, 3139.88, -2140.48, -39.47, 3140.53, -2136.74, -38.08, 3142.18],
        [-2135.81, -37.68, 3142.9, -2136.74, -38.08, 3142.18, -2135.9, -37.55, 3143.61],
        [-2136.74, -38.08, 3142.18, -2140.48, -39.47, 3140.53, -2135.9, -37.55, 3143.61],
        [-2135, -37.16, 3144.26, -2135.9, -37.55, 3143.61, -2135.27, -37.16, 3144.6],
        [-2135.9, -37.55, 3143.61, -2140.48, -39.47, 3140.53, -2135.27, -37.16, 3144.6],
        [-2120.81, -37.62, 3143.64, -2124.65, -35.26, 3146.93, -2123.86, -35.26, 3147.55],
        [-2123.86, -35.26, 3147.55, -2124.65, -35.26, 3146.93, -2127.17, -37.52, 3151.78],
        [-2127.17, -37.52, 3151.78, -2124.65, -35.26, 3146.93, -2130.76, -37.52, 3148.96],
        [-2131.74, -38.19, 3150.23, -2130.76, -37.52, 3148.96, -2136.41, -38.19, 3146.58],
        [-2136.41, -38.19, 3146.58, -2130.76, -37.52, 3148.96, -2135.36, -37.47, 3145.24],
        [-2130.76, -37.52, 3148.96, -2124.65, -35.26, 3146.93, -2135.36, -37.47, 3145.24],
        [-2124.65, -35.26, 3146.93, -2135.3, -35.26, 3138.61, -2135.36, -37.47, 3145.24],
        [-2136.96, -37.5, 3144.08, -2135.36, -37.47, 3145.24, -2136.74, -36.82, 3142.18],
        [-2135.36, -37.47, 3145.24, -2135.3, -35.26, 3138.61, -2136.74, -36.82, 3142.18],
        [-2136.74, -36.82, 3142.18, -2135.3, -35.26, 3138.61, -2136.46, -35.98, 3139.88],
        [-2136.46, -35.98, 3139.88, -2135.3, -35.26, 3138.61, -2136.23, -35.26, 3137.89],
        [-2136.23, -35.26, 3137.89, -2135.3, -35.26, 3138.61, -2130.77, -37.62, 3135.85],
        [-2135.3, -35.26, 3138.61, -2124.65, -35.26, 3146.93, -2130.77, -37.62, 3135.85],
        [-2124.65, -35.26, 3146.93, -2120.81, -37.62, 3143.64, -2130.77, -37.62, 3135.85]
      ]
    }],
    outline: [[-2139.07, 3140.36], [-2137.85, 3138.79], [-2135.54, 3140.6], [-2135.31, 3138.61], [-2130.95, 3136.98], [-2122.21, 3143.81], [-2127.34, 3150.37], [-2130.93, 3147.56], [-2131.92, 3148.82], [-2135.01, 3146.41], [-2133.93, 3145.04], [-2135.9, 3143.61], [-2135.81, 3142.91]],
    balconies: [
      { on: [[-2127.34, 3150.37], [-2122.21, 3143.81]], s0: 0.5, s1: 7.75, floors: [-43.24, -39.94], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2127.34, 3150.37], [-2122.21, 3143.81]], s: 4.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2127.64, 3143.46, -34.36]]
  },
  {
    // A stable of 1985 at Landwasserstrasse 32.1 (Stall in the register) under two saddle roofs (ridges −34.4 and −40.7;
    // batches 1 and 0 of 11/1735/980, 649 m²) and the lean-to at its south-west corner (batch 2). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under dark boards, hay and
    // stable doors are guessed.
    id: 'w128029413', name: 'the stable at Landwasserstrasse 32.1',
    exclude: [{ x: -2113.4, z: 3178.4, r: 3 }, { x: -2106.9, z: 3162.7, r: 3 }, { x: -2102.5, z: 3169.2, r: 3 }],
    floor: -51.5, storey: 2.89, base: -52.55, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -48.61, colour: C.barn },
    winUpTo: -48.61,
    parts: [
      { ring: [[-2111.76, 3181.4], [-2116.63, 3179.45], [-2115.08, 3175.57]], roof: 0 },
      { ring: [[-2117.89, 3174.44], [-2106.79, 3146.73], [-2096.04, 3151.04], [-2107.14, 3178.75]], roof: 1 },
      { ring: [[-2110.21, 3177.52], [-2113.32, 3185.28], [-2106.42, 3188.04], [-2104.3, 3182.74], [-2101.32, 3183.94], [-2094.14, 3166], [-2096.34, 3165.12], [-2091.68, 3153.46], [-2096.27, 3151.62]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2115.08, -39.77, 3175.57, -2116.63, -39.77, 3179.45, -2110.21, -38.49, 3177.52],
        [-2110.21, -38.49, 3177.52, -2116.63, -39.77, 3179.45, -2111.76, -38.49, 3181.4]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2112.5, -34.38, 3177.68, -2112.13, -34.38, 3176.75, -2119.19, -37.09, 3175],
        [-2112.13, -34.38, 3176.75, -2101.03, -34.38, 3149.04, -2119.19, -37.09, 3175],
        [-2119.19, -37.09, 3175, -2101.03, -34.38, 3149.04, -2107.35, -37.09, 3145.43],
        [-2107.35, -37.09, 3145.43, -2101.03, -34.38, 3149.04, -2100.66, -34.38, 3148.11],
        [-2100.66, -34.38, 3148.11, -2101.03, -34.38, 3149.04, -2094.74, -36.93, 3150.48],
        [-2101.03, -34.38, 3149.04, -2112.13, -34.38, 3176.75, -2094.74, -36.93, 3150.48],
        [-2094.74, -36.93, 3150.48, -2112.13, -34.38, 3176.75, -2106.58, -36.93, 3180.05],
        [-2112.13, -34.38, 3176.75, -2112.5, -34.38, 3177.68, -2106.58, -36.93, 3180.05]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2111.14, -40.72, 3177.15, -2114.62, -40.72, 3185.83, -2110.21, -41, 3177.52],
        [-2110.21, -41, 3177.52, -2114.62, -40.72, 3185.83, -2107.14, -41.93, 3178.75],
        [-2100.04, -40.72, 3149.43, -2096.04, -41.93, 3151.04, -2099.9, -40.72, 3149.09],
        [-2099.9, -40.72, 3149.09, -2096.04, -41.93, 3151.04, -2090.38, -43.59, 3152.9],
        [-2096.04, -41.93, 3151.04, -2096.27, -41.93, 3151.62, -2090.38, -43.59, 3152.9],
        [-2090.38, -43.59, 3152.9, -2096.27, -41.93, 3151.62, -2095.04, -43.59, 3164.56],
        [-2096.27, -41.93, 3151.62, -2107.14, -41.93, 3178.75, -2095.04, -43.59, 3164.56],
        [-2095.04, -43.59, 3164.56, -2107.14, -41.93, 3178.75, -2092.84, -44.25, 3165.44],
        [-2092.84, -44.25, 3165.44, -2107.14, -41.93, 3178.75, -2100.77, -44.25, 3185.24],
        [-2100.77, -44.25, 3185.24, -2107.14, -41.93, 3178.75, -2103.75, -43.36, 3184.04],
        [-2107.14, -41.93, 3178.75, -2114.62, -40.72, 3185.83, -2103.75, -43.36, 3184.04],
        [-2103.75, -43.36, 3184.04, -2114.62, -40.72, 3185.83, -2105.87, -43.36, 3189.34]
      ]
    }],
    outline: [[-2096.27, 3151.62], [-2096.04, 3151.04], [-2106.79, 3146.73], [-2117.89, 3174.44], [-2110.21, 3177.52], [-2111.76, 3181.39], [-2115.08, 3175.57], [-2116.63, 3179.45], [-2111.76, 3181.4], [-2113.32, 3185.28], [-2106.42, 3188.04], [-2104.3, 3182.74], [-2101.32, 3183.94], [-2094.14, 3166], [-2096.34, 3165.12], [-2091.68, 3153.46]],
    doors: [
      { on: [[-2110.21, 3177.52], [-2113.32, 3185.28]], s: 4.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2106.79, 3146.73], [-2117.89, 3174.44]], s: 7.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2106.79, 3146.73], [-2117.89, 3174.44]], s: 22.39, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Landwasserstrasse 23.1 (the register names Landwasserstrasse 23 too) that the survey has as a
    // block to −38.2 (batch 3 of 11/1735/980, 143 m²), built under a saddle roof with its ridge at the block's top. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w1530752013', name: 'the barn at Landwasserstrasse 23.1',
    exclude: [{ x: -2098.9, z: 3142.3, r: 3 }],
    floor: -50.53, storey: 3.18, base: -51.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -47.35, colour: C.barn },
    winUpTo: -47.35,
    parts: [
      { ring: [[-2101.12, 3133.96], [-2106.31, 3146.92], [-2096.79, 3150.74], [-2091.6, 3137.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2090.95, -40.86, 3137.5, -2096.51, -40.86, 3151.39, -2101.74, -38.23, 3149.29],
        [-2090.95, -40.86, 3137.5, -2101.74, -38.23, 3149.29, -2096.17, -38.23, 3135.41],
        [-2106.96, -40.86, 3147.2, -2101.4, -40.86, 3133.31, -2096.17, -38.23, 3135.41],
        [-2106.96, -40.86, 3147.2, -2096.17, -38.23, 3135.41, -2101.74, -38.23, 3149.29]
      ]
    }],
    outline: [[-2101.12, 3133.96], [-2106.31, 3146.92], [-2096.79, 3150.74], [-2091.6, 3137.78]],
    doors: [
      { on: [[-2101.12, 3133.96], [-2106.31, 3146.92]], s: 6.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Junkerbodenstrasse 9 (two storeys) under two saddle roofs (ridges −3.3 and −7.0; batches 1 and 3 of
    // 11/1736/976, 278 m²) and the shed at its south-east corner (batch 0, which holds OpenStreetMap's w1530752017, in no
    // other module). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white
    // render under a top storey of dark logs, green shutters and timber balconies to the valley are guessed after the
    // farms and houses of Junkerboden on the Junkerbodenstrasse (about 1545 m); the shed of dark boards.
    id: 'w532042376', name: 'the house at Junkerbodenstrasse 9',
    exclude: [{ x: -1995, z: 3643.8, r: 3 }, { x: -1986.3, z: 3652.5, r: 3 }, { x: -1983.5, z: 3660.1, r: 3 }],
    floor: -16.85, storey: 3.3, base: -17.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530752017'],
    timber: { from: -10.25, colour: C.logs },
    parts: [
      { ring: [[-1992.27, 3651.75], [-2003.46, 3644.3], [-1998.2, 3636.41], [-1987.02, 3643.87]], roof: 0 },
      { ring: [[-1977.96, 3649.6], [-1986.88, 3643.66], [-1994.68, 3655.37], [-1985.77, 3661.31]], roof: 1 },
      { ring: [[-1987.82, 3659.94], [-1988.24, 3660.57], [-1983.29, 3663.87], [-1978.91, 3658.76], [-1982.47, 3656.38], [-1985.77, 3661.31]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1987.02, -9.28, 3643.87, -2001.76, -6.98, 3641.75, -1990.57, -6.98, 3649.21],
        [-1990.57, -6.98, 3649.21, -2001.76, -6.98, 3641.75, -1992.27, -8.15, 3651.75],
        [-1992.83, -8.53, 3652.59, -1992.27, -8.15, 3651.75, -2004.84, -8.53, 3644.58],
        [-1992.27, -8.15, 3651.75, -2001.76, -6.98, 3641.75, -2004.84, -8.53, 3644.58],
        [-2004.84, -8.53, 3644.58, -2001.76, -6.98, 3641.75, -2002.59, -6.98, 3641.2],
        [-2002.59, -6.98, 3641.2, -2001.76, -6.98, 3641.75, -1998.48, -9.64, 3635.03],
        [-2001.76, -6.98, 3641.75, -1987.02, -9.28, 3643.87, -1998.48, -9.64, 3635.03],
        [-1987.02, -9.28, 3643.87, -1986.88, -9.37, 3643.66, -1998.48, -9.64, 3635.03],
        [-1998.48, -9.64, 3635.03, -1986.88, -9.37, 3643.66, -1985.12, -9.64, 3643.93],
        [-1985.12, -9.64, 3643.93, -1986.88, -9.37, 3643.66, -1985.54, -9.37, 3644.55]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1991.55, -3.34, 3649.33, -1990.93, -3.34, 3649.74, -1987.09, -6.22, 3642.62],
        [-1987.09, -6.22, 3642.62, -1990.93, -3.34, 3649.74, -1976.92, -6.22, 3649.39],
        [-1990.93, -3.34, 3649.74, -1982.01, -3.34, 3655.69, -1976.92, -6.22, 3649.39],
        [-1976.92, -6.22, 3649.39, -1982.01, -3.34, 3655.69, -1981.39, -3.34, 3656.1],
        [-1981.39, -3.34, 3656.1, -1982.01, -3.34, 3655.69, -1985.56, -6.77, 3662.35],
        [-1985.56, -6.77, 3662.35, -1982.01, -3.34, 3655.69, -1988.24, -6.77, 3660.57],
        [-1982.01, -3.34, 3655.69, -1990.93, -3.34, 3649.74, -1988.24, -6.77, 3660.57],
        [-1988.24, -6.77, 3660.57, -1990.93, -3.34, 3649.74, -1995.72, -6.77, 3655.58],
        [-1990.93, -3.34, 3649.74, -1991.55, -3.34, 3649.33, -1995.72, -6.77, 3655.58]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1987.82, -5.19, 3659.94, -1988.24, -5.19, 3660.57, -1985.77, -5.6, 3661.31],
        [-1988.24, -5.19, 3660.57, -1983.29, -6.17, 3663.87, -1985.77, -5.6, 3661.31],
        [-1985.77, -5.6, 3661.31, -1983.29, -6.17, 3663.87, -1982.89, -5.6, 3657],
        [-1982.47, -5.6, 3656.38, -1982.89, -5.6, 3657, -1978.91, -6.3, 3658.76],
        [-1982.89, -5.6, 3657, -1983.29, -6.17, 3663.87, -1978.91, -6.3, 3658.76]
      ]
    }],
    outline: [[-1977.96, 3649.6], [-1986.88, 3643.66], [-1987.02, 3643.87], [-1998.2, 3636.41], [-2003.46, 3644.3], [-1992.27, 3651.75], [-1994.68, 3655.37], [-1987.82, 3659.94], [-1988.24, 3660.57], [-1983.29, 3663.87], [-1978.91, 3658.76], [-1982.47, 3656.38]],
    balconies: [
      { on: [[-1998.2, 3636.41], [-2003.46, 3644.3]], s0: 0.5, s1: 8.75, floors: [-13.55], depth: 1.3, rail: 'timber' },
      { on: [[-1998.2, 3636.41], [-2003.46, 3644.3]], s0: 4.25, s1: 8.5, floors: [-10.25], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1998.2, 3636.41], [-2003.46, 3644.3]], s: 4.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1994.28, 3645.66, -6.08]]
  },
  {
    // A house at Junkerbodenstrasse 2 (two storeys) under a saddle roof (ridge −32.6; batch 2 of 11/1736/980, 160 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed:
    // a whitewashed ground floor under dark logs, brown shutters, a carved balcony to the valley.
    id: 'w128029518', name: 'the farmhouse at Junkerbodenstrasse 2',
    exclude: [{ x: -1961.8, z: 3180.9, r: 3 }],
    floor: -43.22, storey: 2.65, base: -44.27, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -37.92, colour: C.logs },
    parts: [
      { ring: [[-1970.6, 3181.19], [-1967.77, 3172.66], [-1953.13, 3177.52], [-1957.02, 3189.24], [-1963.05, 3187.23], [-1962, 3184.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1971.86, -35.47, 3181.83, -1969.19, -33.36, 3176.94, -1970.14, -33.36, 3176.63],
        [-1970.14, -33.36, 3176.63, -1969.19, -33.36, 3176.94, -1968.4, -35.65, 3171.4],
        [-1956.67, -35.65, 3175.29, -1956.99, -35.23, 3176.24, -1951.87, -35.65, 3176.89],
        [-1956.99, -35.23, 3176.24, -1958.41, -33.36, 3180.52, -1951.87, -35.65, 3176.89],
        [-1958.41, -33.36, 3180.52, -1955.16, -32.56, 3183.64, -1951.87, -35.65, 3176.89],
        [-1951.87, -35.65, 3176.89, -1955.16, -32.56, 3183.64, -1954.21, -32.56, 3183.95],
        [-1954.21, -32.56, 3183.95, -1955.16, -32.56, 3183.64, -1956.38, -35.29, 3190.5],
        [-1964.32, -35.29, 3187.87, -1956.38, -35.29, 3190.5, -1962.95, -33.57, 3183.73],
        [-1956.38, -35.29, 3190.5, -1955.16, -32.56, 3183.64, -1962.95, -33.57, 3183.73],
        [-1962.95, -33.57, 3183.73, -1955.16, -32.56, 3183.64, -1962.15, -32.56, 3181.32],
        [-1955.16, -32.56, 3183.64, -1958.41, -33.36, 3180.52, -1962.15, -32.56, 3181.32],
        [-1962.15, -32.56, 3181.32, -1958.41, -33.36, 3180.52, -1961.54, -33.36, 3179.48],
        [-1958.41, -33.36, 3180.52, -1956.99, -35.23, 3176.24, -1961.54, -33.36, 3179.48],
        [-1956.99, -35.23, 3176.24, -1956.67, -35.65, 3175.29, -1961.54, -33.36, 3179.48],
        [-1956.67, -35.65, 3175.29, -1968.4, -35.65, 3171.4, -1961.54, -33.36, 3179.48],
        [-1968.4, -35.65, 3171.4, -1969.19, -33.36, 3176.94, -1961.54, -33.36, 3179.48],
        [-1961.54, -33.36, 3179.48, -1969.19, -33.36, 3176.94, -1962.95, -35.09, 3183.73],
        [-1969.19, -33.36, 3176.94, -1971.86, -35.47, 3181.83, -1962.95, -35.09, 3183.73],
        [-1962, -35.09, 3184.05, -1962.95, -35.09, 3183.73, -1962.31, -35.47, 3185],
        [-1962.95, -35.09, 3183.73, -1971.86, -35.47, 3181.83, -1962.31, -35.47, 3185]
      ]
    }],
    steps: [
      [-1961.54, -33.36, 3179.48, -1962.95, -35.09, 3183.73, -1962.15, -32.56, 3181.32],
      [-1962.15, -32.56, 3181.32, -1962.95, -35.09, 3183.73, -1962.95, -33.57, 3183.73]
    ],
    outline: [[-1970.6, 3181.19], [-1967.77, 3172.66], [-1953.13, 3177.52], [-1957.02, 3189.24], [-1963.05, 3187.23], [-1962, 3184.05]],
    balconies: [
      { on: [[-1953.13, 3177.52], [-1967.77, 3172.66]], s0: 0.5, s1: 14.75, floors: [-40.57, -37.92], depth: 1.1, rail: 'carved' },
      { on: [[-1967.77, 3172.66], [-1970.6, 3181.19]], s0: 0.5, s1: 8.25, floors: [-40.57, -37.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1957.02, 3189.24], [-1953.13, 3177.52]], s: 6.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1956.71, 3182.18, -31.66]]
  },
  {
    // The alp hut of 1900 at Waldalpaweg 18 (one storey; Alphütte in the register) under a saddle roof (ridge 277.9; batch
    // 3 of 11/1736/966, 114 m²) and its lean-to on the west (batch 2, without an OpenStreetMap footprint of its own). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): logs on a stone foot are
    // guessed after the alp huts of Davos (logs on a stone foot, grey slab roofs; web photographs of other huts).
    id: 'w117138688', name: 'the alp hut at Waldalpaweg 18',
    exclude: [{ x: -1951.3, z: 4696, r: 3 }, { x: -1957.9, z: 4695.5, r: 3 }],
    floor: 267.08, storey: 3.3, base: 266.03, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 270.38, colour: C.logs },
    parts: [
      { ring: [[-1957.48, 4700.22], [-1947.42, 4703.16], [-1945.07, 4695.15], [-1947.45, 4694.45], [-1946.56, 4691.4], [-1954.14, 4688.82]], roof: 0 },
      { ring: [[-1957.37, 4699.85], [-1960.5, 4698.94], [-1958.29, 4691.38], [-1955.15, 4692.29]], roof: 1, colour: C.greyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1958.1, 276.16, 4700.56, -1956.31, 277.85, 4696.23, -1956.79, 277.85, 4696.09],
        [-1956.79, 277.85, 4696.09, -1956.31, 277.85, 4696.23, -1954.47, 274.32, 4688.18],
        [-1945.94, 274.48, 4691.08, -1954.47, 274.32, 4688.18, -1946.83, 275.84, 4694.11],
        [-1954.47, 274.32, 4688.18, -1956.31, 277.85, 4696.23, -1946.83, 275.84, 4694.11],
        [-1956.31, 277.85, 4696.23, -1946.26, 277.85, 4699.18, -1946.83, 275.84, 4694.11],
        [-1946.83, 275.84, 4694.11, -1946.26, 277.85, 4699.18, -1944.45, 275.84, 4694.81],
        [-1944.45, 275.84, 4694.81, -1946.26, 277.85, 4699.18, -1945.78, 277.85, 4699.32],
        [-1945.78, 277.85, 4699.32, -1946.26, 277.85, 4699.18, -1947.08, 276.16, 4703.78],
        [-1946.26, 277.85, 4699.18, -1956.31, 277.85, 4696.23, -1947.08, 276.16, 4703.78],
        [-1956.31, 277.85, 4696.23, -1958.1, 276.16, 4700.56, -1947.08, 276.16, 4703.78]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1957.44, 274.3, 4700.09, -1957.38, 274.3, 4699.88, -1960.81, 273.3, 4699.11],
        [-1957.38, 274.3, 4699.88, -1957.37, 274.3, 4699.85, -1960.81, 273.3, 4699.11],
        [-1960.81, 273.3, 4699.11, -1957.37, 274.3, 4699.85, -1958.45, 273.3, 4691.07],
        [-1957.37, 274.3, 4699.85, -1955.15, 274.3, 4692.29, -1958.45, 273.3, 4691.07],
        [-1955.15, 274.3, 4692.29, -1955.08, 274.3, 4692.05, -1958.45, 273.3, 4691.07]
      ]
    }],
    outline: [[-1957.48, 4700.22], [-1947.42, 4703.16], [-1945.07, 4695.15], [-1947.45, 4694.45], [-1946.56, 4691.4], [-1954.14, 4688.82], [-1955.16, 4692.29], [-1958.29, 4691.38], [-1960.5, 4698.94], [-1957.37, 4699.85]],
    doors: [
      { on: [[-1947.42, 4703.16], [-1945.07, 4695.15]], s: 4.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1953.19, 4698.08, 278.75]]
  },
  {
    // A shed (Remise) of 2017 at Junkerbodenstrasse 1.3 under a roof of one pitch (to −35.0; batch 5 of 11/1736/980, 227
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot
    // under larch boards, wide doors are guessed.
    id: 'w965237029', name: 'the shed at Junkerbodenstrasse 1.3',
    exclude: [{ x: -1935.1, z: 3167.8, r: 3 }],
    floor: -43.52, storey: 3.03, base: -44.57, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -40.49, colour: C.freshLarch },
    winUpTo: -40.49,
    parts: [
      { ring: [[-1937.52, 3156.23], [-1943.04, 3176.58], [-1932.63, 3179.4], [-1927.11, 3159.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1937.52, -35.03, 3156.23, -1943.04, -35.03, 3176.58, -1927.11, -37.1, 3159.06],
        [-1927.11, -37.1, 3159.06, -1943.04, -35.03, 3176.58, -1932.63, -37.1, 3179.4]
      ]
    }],
    outline: [[-1937.52, 3156.23], [-1943.04, 3176.58], [-1932.63, 3179.4], [-1927.11, 3159.06]],
    doors: [
      { on: [[-1937.52, 3156.23], [-1943.04, 3176.58]], s: 10.54, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The hunting lodge of 1965 at Waldalpaweg 16 (one storey; Jagdhütte in the register, which names Waldalpaweg 14.1
    // too) under a saddle roof (ridge 282.9; batch 0 of 11/1736/966, 39 m²). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): logs on a stone foot are guessed after the alp huts of Davos
    // (logs on a stone foot, grey slab roofs; web photographs of other huts).
    id: 'w117138577', name: 'the hunting lodge at Waldalpaweg 16',
    exclude: [{ x: -1925.8, z: 4699.6, r: 3 }],
    floor: 274.97, storey: 2.99, base: 273.92, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 277.96, colour: C.logs },
    parts: [
      { ring: [[-1921.72, 4697.21], [-1925.87, 4695.85], [-1926.21, 4696.86], [-1928.17, 4696.22], [-1929.85, 4701.34], [-1923.74, 4703.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1920.78, 280.99, 4696.73, -1922.88, 282.91, 4700.71, -1922.16, 282.91, 4700.95],
        [-1922.16, 282.91, 4700.95, -1922.88, 282.91, 4700.71, -1923.26, 281.28, 4704.3],
        [-1922.88, 282.91, 4700.71, -1928.99, 282.91, 4698.71, -1923.26, 281.28, 4704.3],
        [-1923.26, 281.28, 4704.3, -1928.99, 282.91, 4698.71, -1930.8, 281.28, 4701.82],
        [-1930.8, 281.28, 4701.82, -1928.99, 282.91, 4698.71, -1929.7, 282.91, 4698.47],
        [-1929.7, 282.91, 4698.47, -1928.99, 282.91, 4698.71, -1928.65, 281.45, 4695.27],
        [-1928.65, 281.45, 4695.27, -1928.99, 282.91, 4698.71, -1926.69, 281.45, 4695.92],
        [-1928.99, 282.91, 4698.71, -1922.88, 282.91, 4700.71, -1926.69, 281.45, 4695.92],
        [-1922.88, 282.91, 4700.71, -1920.78, 280.99, 4696.73, -1926.69, 281.45, 4695.92],
        [-1926.69, 281.45, 4695.92, -1920.78, 280.99, 4696.73, -1926.35, 280.99, 4694.9]
      ]
    }],
    outline: [[-1921.72, 4697.21], [-1925.87, 4695.85], [-1926.21, 4696.86], [-1928.17, 4696.22], [-1929.85, 4701.34], [-1923.74, 4703.35]],
    doors: [
      { on: [[-1923.74, 4703.35], [-1921.72, 4697.21]], s: 3.23, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1924.52, 4699.23, 283.81]]
  },
  {
    // Farm buildings without an address in the register (so no dwelling) by the Junkerbodenstrasse's foot: the higher
    // stables at the west end under two saddle roofs (ridges −33.5 and −34.7; batches 1 and 0 of 11/1736/980) with a low
    // annex (batch 7), the long barns east and south of them (batches 3, 4, 8 and 6, 1381 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot, a row of small
    // windows, hay doors are guessed after the farms and houses of Junkerboden on the Junkerbodenstrasse (about 1545 m).
    id: 'w128029411', name: 'the farm buildings at the foot of the Junkerbodenstrasse',
    exclude: [{ x: -1911.6, z: 3159.3, r: 3 }, { x: -1933.8, z: 3143, r: 3 }, { x: -1905.1, z: 3163.2, r: 3 }, { x: -1883.8, z: 3140.9, r: 3 }, { x: -1907, z: 3139.1, r: 3 }, { x: -1922.6, z: 3138.6, r: 3 }, { x: -1929.8, z: 3139.4, r: 3 }],
    floor: -45.12, storey: 3.22, base: -46.17, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -41.9, colour: C.barn },
    winUpTo: -41.9,
    parts: [
      { ring: [[-1904.69, 3147.12], [-1918.79, 3145.98], [-1920.87, 3171.68], [-1907.95, 3172.73], [-1906.5, 3156.71], [-1903.03, 3156.99], [-1902.36, 3148.73]], roof: 0 },
      { ring: [[-1932.49, 3140.09], [-1934.56, 3139.92], [-1935.65, 3142.38], [-1935.93, 3145.79], [-1931.68, 3146.13], [-1931.64, 3145.63], [-1932.93, 3145.53]], top: -36.82 },
      { ring: [[-1902.75, 3153.55], [-1903.03, 3156.99], [-1906.5, 3156.71], [-1907.92, 3172.43], [-1903.97, 3172.75], [-1902.42, 3153.57]], roof: 1 },
      { ring: [[-1899.47, 3148.96], [-1899.51, 3149.46], [-1869.77, 3151.87], [-1868.2, 3132.5], [-1897.94, 3130.09], [-1897.98, 3130.59], [-1895.57, 3130.78], [-1897.06, 3149.15]], roof: 2 },
      { ring: [[-1896.6, 3149.69], [-1905.53, 3148.97], [-1904.69, 3147.12], [-1918.79, 3145.98], [-1918.84, 3146.6], [-1919.09, 3146.58], [-1917.62, 3128.49], [-1895.03, 3130.32]], roof: 3 },
      { ring: [[-1918.85, 3146.67], [-1927.36, 3145.98], [-1926.12, 3130.71], [-1917.36, 3131.42]], roof: 4 },
      { ring: [[-1927.36, 3145.98], [-1932.93, 3145.53], [-1931.89, 3132.74], [-1926.32, 3133.19]], roof: 5 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1904.47, -30.87, 3146.64, -1912.39, -27.91, 3146, -1904.69, -30.81, 3147.12],
        [-1904.69, -30.81, 3147.12, -1912.39, -27.91, 3146, -1905.31, -30.62, 3148.48],
        [-1912.39, -27.91, 3146, -1912.43, -27.91, 3146.5, -1905.31, -30.62, 3148.48],
        [-1901.86, -31.91, 3148.76, -1902.36, -31.72, 3148.73, -1902.57, -31.91, 3157.53],
        [-1902.57, -31.91, 3157.53, -1902.36, -31.72, 3148.73, -1906.05, -30.61, 3157.24],
        [-1902.36, -31.72, 3148.73, -1905.31, -30.62, 3148.48, -1906.05, -30.61, 3157.24],
        [-1905.31, -30.62, 3148.48, -1912.43, -27.91, 3146.5, -1906.05, -30.61, 3157.24],
        [-1912.43, -27.91, 3146.5, -1914.51, -27.91, 3172.19, -1906.05, -30.61, 3157.24],
        [-1906.05, -30.61, 3157.24, -1914.51, -27.91, 3172.19, -1907.49, -30.55, 3173.26],
        [-1907.49, -30.55, 3173.26, -1914.51, -27.91, 3172.19, -1914.55, -27.91, 3172.69],
        [-1914.55, -27.91, 3172.69, -1914.51, -27.91, 3172.19, -1921.41, -30.78, 3172.14],
        [-1921.41, -30.78, 3172.14, -1914.51, -27.91, 3172.19, -1919.25, -30.78, 3145.44],
        [-1914.51, -27.91, 3172.19, -1912.43, -27.91, 3146.5, -1919.25, -30.78, 3145.44],
        [-1912.43, -27.91, 3146.5, -1912.39, -27.91, 3146, -1919.25, -30.78, 3145.44]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1902.75, -34.46, 3153.55, -1903.03, -34.46, 3156.99, -1902.42, -34.5, 3153.57],
        [-1902.42, -34.5, 3153.57, -1903.03, -34.46, 3156.99, -1903.97, -34.5, 3172.75],
        [-1903.97, -34.5, 3172.75, -1903.03, -34.46, 3156.99, -1907.92, -34.03, 3172.43],
        [-1903.03, -34.46, 3156.99, -1906.5, -34.05, 3156.71, -1907.92, -34.03, 3172.43]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1899.47, -31.7, 3148.96, -1899.51, -31.61, 3149.46, -1898.97, -31.7, 3149],
        [-1898.97, -31.7, 3149, -1899.51, -31.61, 3149.46, -1897.06, -31.7, 3149.15],
        [-1899.51, -31.61, 3149.46, -1869.77, -31.61, 3151.87, -1897.06, -31.7, 3149.15],
        [-1897.98, -35.01, 3130.59, -1897.48, -35.01, 3130.63, -1897.94, -35.1, 3130.09],
        [-1897.48, -35.01, 3130.63, -1895.57, -35.01, 3130.78, -1897.94, -35.1, 3130.09],
        [-1897.94, -35.1, 3130.09, -1895.57, -35.01, 3130.78, -1868.2, -35.1, 3132.5],
        [-1895.57, -35.01, 3130.78, -1897.06, -31.7, 3149.15, -1868.2, -35.1, 3132.5],
        [-1897.06, -31.7, 3149.15, -1869.77, -31.61, 3151.87, -1868.2, -35.1, 3132.5]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1905.53, -32.41, 3148.97, -1896.6, -32.41, 3149.69, -1905.5, -32.42, 3148.89],
        [-1905.5, -32.42, 3148.89, -1896.6, -32.41, 3149.69, -1904.69, -32.67, 3147.12],
        [-1896.6, -32.41, 3149.69, -1895.03, -35.04, 3130.32, -1904.69, -32.67, 3147.12],
        [-1918.84, -32.58, 3146.6, -1918.79, -32.67, 3145.98, -1919.09, -32.58, 3146.58],
        [-1919.09, -32.58, 3146.58, -1918.79, -32.67, 3145.98, -1917.62, -35.04, 3128.49],
        [-1918.79, -32.67, 3145.98, -1918.54, -32.67, 3146, -1917.62, -35.04, 3128.49],
        [-1918.54, -32.67, 3146, -1904.69, -32.67, 3147.12, -1917.62, -35.04, 3128.49],
        [-1904.69, -32.67, 3147.12, -1895.03, -35.04, 3130.32, -1917.62, -35.04, 3128.49]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1918.89, -37.02, 3147.17, -1918.85, -36.7, 3146.67, -1927.9, -37.02, 3146.44],
        [-1918.85, -36.7, 3146.67, -1918.79, -36.25, 3145.98, -1927.9, -37.02, 3146.44],
        [-1918.79, -36.25, 3145.98, -1926.96, -33.48, 3141.05, -1927.9, -37.02, 3146.44],
        [-1927.9, -37.02, 3146.44, -1926.96, -33.48, 3141.05, -1927.46, -33.48, 3141.01],
        [-1927.46, -33.48, 3141.01, -1926.96, -33.48, 3141.05, -1926.58, -39.04, 3130.17],
        [-1917.32, -39.04, 3130.92, -1926.58, -39.04, 3130.17, -1917.36, -38.78, 3131.42],
        [-1926.58, -39.04, 3130.17, -1926.96, -33.48, 3141.05, -1917.36, -38.78, 3131.42],
        [-1917.36, -38.78, 3131.42, -1926.96, -33.48, 3141.05, -1918.19, -33.48, 3141.76],
        [-1926.96, -33.48, 3141.05, -1918.79, -36.25, 3145.98, -1918.19, -33.48, 3141.76],
        [-1918.19, -33.48, 3141.76, -1918.79, -36.25, 3145.98, -1918.54, -36.25, 3146]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1933.02, -34.68, 3140.56, -1932.53, -34.68, 3140.6, -1932.35, -38.53, 3132.2],
        [-1926.28, -38.53, 3132.69, -1932.35, -38.53, 3132.2, -1926.32, -38.3, 3133.19],
        [-1932.35, -38.53, 3132.2, -1932.53, -34.68, 3140.6, -1926.32, -38.3, 3133.19],
        [-1926.32, -38.3, 3133.19, -1932.53, -34.68, 3140.6, -1926.96, -34.68, 3141.05],
        [-1926.01, -37.05, 3146.09, -1927.36, -37.05, 3145.98, -1926.05, -37.3, 3146.59],
        [-1926.05, -37.3, 3146.59, -1927.36, -37.05, 3145.98, -1931.68, -37.3, 3146.13],
        [-1927.36, -37.05, 3145.98, -1926.96, -34.68, 3141.05, -1931.68, -37.3, 3146.13],
        [-1926.96, -34.68, 3141.05, -1932.53, -34.68, 3140.6, -1931.68, -37.3, 3146.13],
        [-1931.68, -37.3, 3146.13, -1932.53, -34.68, 3140.6, -1933.47, -37.3, 3145.99],
        [-1932.53, -34.68, 3140.6, -1933.02, -34.68, 3140.56, -1933.47, -37.3, 3145.99]
      ]
    }],
    outline: [[-1869.77, 3151.87], [-1868.2, 3132.5], [-1917.62, 3128.49], [-1917.85, 3131.38], [-1926.12, 3130.71], [-1926.32, 3133.19], [-1931.89, 3132.74], [-1932.49, 3140.09], [-1934.56, 3139.92], [-1935.65, 3142.38], [-1935.93, 3145.79], [-1931.68, 3146.13], [-1931.64, 3145.63], [-1918.85, 3146.67], [-1920.87, 3171.68], [-1907.95, 3172.73], [-1907.92, 3172.43], [-1903.97, 3172.75], [-1902.42, 3153.57], [-1902.75, 3153.55], [-1902.4, 3149.22]],
    doors: [
      { on: [[-1935.65, 3142.38], [-1935.93, 3145.79]], s: 1.71, w: 2.52, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1899.51, 3149.46], [-1869.77, 3151.87]], s: 7.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1899.51, 3149.46], [-1869.77, 3151.87]], s: 22.38, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The Alphütte Waldalpen of 1981 at Waldalpaweg 12 under a saddle roof (ridge 282.3; batch 1 of 11/1736/967, 116 m²).
    // No photograph shows it (Mapillary has no views here; the web search for its name found other houses): logs on a
    // stone foot are guessed after the alp huts of Davos (logs on a stone foot, grey slab roofs; web photographs of other
    // huts).
    id: 'w117138584', name: 'the alp hut Waldalpen at Waldalpaweg 12',
    exclude: [{ x: -1908.7, z: 4602.1, r: 3 }],
    floor: 272.08, storey: 2.69, base: 271.03, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 277.46, colour: C.logs },
    parts: [
      { ring: [[-1904.21, 4608.78], [-1900.85, 4600.76], [-1913.19, 4595.6], [-1916.55, 4603.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1901.8, 282.31, 4604.98, -1902.49, 282.31, 4604.69, -1903.81, 280.27, 4609.76],
        [-1902.49, 282.31, 4604.69, -1914.84, 282.31, 4599.52, -1903.81, 280.27, 4609.76],
        [-1903.81, 280.27, 4609.76, -1914.84, 282.31, 4599.52, -1917.53, 280.27, 4604.01],
        [-1917.53, 280.27, 4604.01, -1914.84, 282.31, 4599.52, -1915.53, 282.31, 4599.23],
        [-1915.53, 282.31, 4599.23, -1914.84, 282.31, 4599.52, -1913.6, 280.2, 4594.61],
        [-1913.6, 280.2, 4594.61, -1914.84, 282.31, 4599.52, -1899.87, 280.2, 4600.36],
        [-1914.84, 282.31, 4599.52, -1902.49, 282.31, 4604.69, -1899.87, 280.2, 4600.36],
        [-1902.49, 282.31, 4604.69, -1901.8, 282.31, 4604.98, -1899.87, 280.2, 4600.36]
      ]
    }],
    outline: [[-1904.21, 4608.78], [-1900.85, 4600.76], [-1913.19, 4595.6], [-1916.55, 4603.61]],
    doors: [
      { on: [[-1900.85, 4600.76], [-1913.19, 4595.6]], s: 6.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1906.26, 4602.14, 283.21]]
  },
  {
    // A house of 1984 at Junkerbodenstrasse 7 (two storeys) under a saddle roof (ridge −2.1; batch 1 of 11/1736/977, 139
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under
    // a top storey of larch boards, brown shutters and timber balconies to the valley are guessed.
    id: 'w128029520', name: 'the house at Junkerbodenstrasse 7',
    exclude: [{ x: -1865.7, z: 3508.7, r: 3 }],
    floor: -14.02, storey: 3.22, base: -15.07, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -7.58, colour: C.larch },
    parts: [
      { ring: [[-1865.83, 3514.79], [-1857.34, 3512.34], [-1860.46, 3502.58], [-1874.15, 3506.53], [-1871.72, 3514.99], [-1866.23, 3513.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1872.91, -2.11, 3510.84, -1859.09, -2.11, 3506.86, -1859.8, -3.99, 3501.35],
        [-1859.8, -3.99, 3501.35, -1859.09, -2.11, 3506.86, -1858.13, -2.11, 3506.58],
        [-1858.13, -2.11, 3506.58, -1859.09, -2.11, 3506.86, -1856.08, -4.33, 3513.02],
        [-1866.51, -4.33, 3516.03, -1856.08, -4.33, 3513.02, -1866.91, -3.86, 3514.65],
        [-1856.08, -4.33, 3513.02, -1859.09, -2.11, 3506.86, -1866.91, -3.86, 3514.65],
        [-1859.09, -2.11, 3506.86, -1872.91, -2.11, 3510.84, -1866.91, -3.86, 3514.65],
        [-1866.91, -3.86, 3514.65, -1872.91, -2.11, 3510.84, -1872.4, -3.86, 3516.23],
        [-1872.4, -3.86, 3516.23, -1872.91, -2.11, 3510.84, -1873.87, -2.11, 3511.12],
        [-1873.87, -2.11, 3511.12, -1872.91, -2.11, 3510.84, -1875.39, -3.99, 3505.85],
        [-1872.91, -2.11, 3510.84, -1859.8, -3.99, 3501.35, -1875.39, -3.99, 3505.85]
      ]
    }],
    outline: [[-1865.83, 3514.79], [-1857.34, 3512.34], [-1860.46, 3502.58], [-1874.15, 3506.53], [-1871.72, 3514.99], [-1866.23, 3513.41]],
    balconies: [
      { on: [[-1860.46, 3502.58], [-1874.15, 3506.53]], s0: 0.5, s1: 13.5, floors: [-10.8, -7.58], depth: 1.3, rail: 'timber' },
      { on: [[-1874.15, 3506.53], [-1871.72, 3514.99]], s0: 0.5, s1: 8.25, floors: [-10.8, -7.58], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1860.46, 3502.58], [-1874.15, 3506.53]], s: 7.12, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1863.89, 3507.3, -1.21]]
  },
  {
    // A barn of 1850 at Junkerbodenstrasse 7.2 under a saddle roof (ridge −2.3; batch 0 of 11/1736/977, 256 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128029442', name: 'the barn at Junkerbodenstrasse 7.2',
    exclude: [{ x: -1856.9, z: 3538.9, r: 3 }],
    floor: -14.17, storey: 2.73, base: -15.22, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -11.44, colour: C.barn },
    winUpTo: -11.44,
    parts: [
      { ring: [[-1857.67, 3549.99], [-1851.75, 3541.92], [-1849.66, 3543.46], [-1845.19, 3537.37], [-1858.16, 3527.86], [-1868.54, 3542.02]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1863.1, -2.28, 3546.63, -1862.81, -2.28, 3546.22, -1869.24, -4.83, 3542.12],
        [-1869.24, -4.83, 3542.12, -1862.81, -2.28, 3546.22, -1858.26, -4.83, 3527.17],
        [-1862.81, -2.28, 3546.22, -1852.42, -2.28, 3532.07, -1858.26, -4.83, 3527.17],
        [-1858.26, -4.83, 3527.17, -1852.42, -2.28, 3532.07, -1852.13, -2.28, 3531.67],
        [-1852.13, -2.28, 3531.67, -1852.42, -2.28, 3532.07, -1844.49, -5.82, 3537.27],
        [-1849.55, -5.82, 3544.16, -1844.49, -5.82, 3537.27, -1851.64, -4.85, 3542.62],
        [-1844.49, -5.82, 3537.27, -1852.42, -2.28, 3532.07, -1851.64, -4.85, 3542.62],
        [-1852.42, -2.28, 3532.07, -1862.81, -2.28, 3546.22, -1851.64, -4.85, 3542.62],
        [-1851.64, -4.85, 3542.62, -1862.81, -2.28, 3546.22, -1857.56, -4.85, 3550.69],
        [-1857.56, -4.85, 3550.69, -1862.81, -2.28, 3546.22, -1863.1, -2.28, 3546.63]
      ]
    }],
    outline: [[-1857.67, 3549.99], [-1851.75, 3541.92], [-1849.66, 3543.46], [-1845.19, 3537.37], [-1858.16, 3527.86], [-1868.54, 3542.02]],
    doors: [
      { on: [[-1849.66, 3543.46], [-1845.19, 3537.37]], s: 3.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1858.16, 3527.86], [-1868.54, 3542.02]], s: 8.78, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Junkerbodenstrasse 5 (two storeys) under a saddle roof with a lower part on its north side (ridge −1.4;
    // batch 2 of 11/1736/977, 158 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a Walser house is guessed: a whitewashed ground floor under dark logs, green shutters, a carved balcony
    // to the valley.
    id: 'w128029479', name: 'the farmhouse at Junkerbodenstrasse 5',
    exclude: [{ x: -1845.8, z: 3489.2, r: 3 }],
    floor: -12.78, storey: 2.72, base: -13.83, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -7.34, colour: C.logs },
    parts: [
      { ring: [[-1853.29, 3495.73], [-1837.94, 3495.23], [-1838.25, 3485.83], [-1844.76, 3485.63], [-1844.83, 3483.7], [-1849.18, 3483.19], [-1849.68, 3486.28], [-1853.6, 3486.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1838.1, -1.39, 3490.36, -1838.24, -3.02, 3486.01, -1853.45, -1.4, 3490.87],
        [-1838.24, -3.02, 3486.01, -1853.59, -3.02, 3486.52, -1853.45, -1.4, 3490.87],
        [-1853.45, -1.4, 3490.87, -1853.59, -3.02, 3486.52, -1854.2, -1.4, 3490.9],
        [-1854.2, -1.4, 3490.9, -1853.59, -3.02, 3486.52, -1854.34, -3.02, 3486.55],
        [-1854.34, -3.02, 3486.55, -1853.59, -3.02, 3486.52, -1854.37, -3.29, 3485.74],
        [-1854.37, -3.29, 3485.74, -1853.59, -3.02, 3486.52, -1850.32, -3.31, 3485.56],
        [-1853.59, -3.02, 3486.52, -1838.24, -3.02, 3486.01, -1850.32, -3.31, 3485.56],
        [-1844.1, -4.09, 3483.03, -1849.81, -4.39, 3482.36, -1844.03, -3.46, 3484.91],
        [-1849.81, -4.39, 3482.36, -1850.32, -3.31, 3485.56, -1844.03, -3.46, 3484.91],
        [-1850.32, -3.31, 3485.56, -1838.24, -3.02, 3486.01, -1844.03, -3.46, 3484.91],
        [-1844.03, -3.46, 3484.91, -1838.24, -3.02, 3486.01, -1837.52, -3.32, 3485.1],
        [-1837.52, -3.32, 3485.1, -1838.24, -3.02, 3486.01, -1837.49, -3.02, 3485.99],
        [-1837.49, -3.02, 3485.99, -1838.24, -3.02, 3486.01, -1837.35, -1.39, 3490.34],
        [-1838.24, -3.02, 3486.01, -1838.1, -1.39, 3490.36, -1837.35, -1.39, 3490.34],
        [-1837.35, -1.39, 3490.34, -1838.1, -1.39, 3490.36, -1837.16, -4.71, 3495.95],
        [-1837.16, -4.71, 3495.95, -1838.1, -1.39, 3490.36, -1854.01, -4.71, 3496.51],
        [-1838.1, -1.39, 3490.36, -1853.45, -1.4, 3490.87, -1854.01, -4.71, 3496.51],
        [-1853.45, -1.4, 3490.87, -1854.2, -1.4, 3490.9, -1854.01, -4.71, 3496.51]
      ]
    }],
    outline: [[-1853.29, 3495.73], [-1837.94, 3495.23], [-1838.25, 3485.83], [-1844.76, 3485.63], [-1844.83, 3483.7], [-1849.18, 3483.19], [-1849.68, 3486.28], [-1853.6, 3486.46]],
    balconies: [
      { on: [[-1853.6, 3486.46], [-1853.29, 3495.73]], s0: 0.5, s1: 8.75, floors: [-10.06, -7.34], depth: 1.1, rail: 'carved' },
      { on: [[-1853.6, 3486.46], [-1853.29, 3495.73]], s0: 2.5, s1: 5.5, floors: [-4.62], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1849.18, 3483.19], [-1849.68, 3486.28]], s: 1.57, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1848.27, 3491.6, -0.49]]
  },
  {
    // A house of flats of 1900 at Junkerbodenstrasse 3 (three storeys) under a saddle roof (ridge −0.8; batch 3 of
    // 11/1737/977, 145 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of dark logs, green shutters and timber balconies to the valley are guessed after
    // the farms and houses of Junkerboden on the Junkerbodenstrasse (about 1545 m).
    id: 'w128029477', name: 'the house of flats at Junkerbodenstrasse 3',
    exclude: [{ x: -1833.9, z: 3477.1, r: 3 }],
    floor: -11.74, storey: 2.71, base: -12.79, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -6.32, colour: C.logs },
    parts: [
      { ring: [[-1842.39, 3478.9], [-1836.18, 3468.84], [-1825.44, 3475.49], [-1828.45, 3480.36], [-1829.48, 3479.73], [-1832.97, 3485.38], [-1837.46, 3482.6], [-1837.17, 3482.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1839.35, -0.8, 3473.97, -1829.63, -0.8, 3479.97, -1831.72, -1.62, 3476.13],
        [-1825.09, -3.47, 3474.52, -1827.46, -1.62, 3478.76, -1824.06, -3.47, 3475.16],
        [-1824.06, -3.47, 3475.16, -1827.46, -1.62, 3478.76, -1826.61, -1.62, 3479.29],
        [-1829.48, -2.83, 3479.73, -1829.6, -2.98, 3479.93, -1828.63, -2.83, 3480.25],
        [-1829.6, -2.98, 3479.93, -1830, -3.47, 3480.58, -1828.63, -2.83, 3480.25],
        [-1830, -3.47, 3480.58, -1828.12, -3.47, 3481.74, -1828.63, -2.83, 3480.25],
        [-1828.12, -3.47, 3481.74, -1826.61, -1.62, 3479.29, -1828.63, -2.83, 3480.25],
        [-1826.61, -1.62, 3479.29, -1827.46, -1.62, 3478.76, -1828.63, -2.83, 3480.25],
        [-1828.63, -2.83, 3480.25, -1827.46, -1.62, 3478.76, -1827.64, -1.62, 3478.65],
        [-1827.46, -1.62, 3478.76, -1825.09, -3.47, 3474.52, -1827.64, -1.62, 3478.65],
        [-1825.09, -3.47, 3474.52, -1829.69, -3.09, 3472.86, -1827.64, -1.62, 3478.65],
        [-1829.69, -3.09, 3472.86, -1831.72, -1.62, 3476.13, -1827.64, -1.62, 3478.65],
        [-1831.72, -1.62, 3476.13, -1829.63, -0.8, 3479.97, -1827.64, -1.62, 3478.65],
        [-1827.64, -1.62, 3478.65, -1829.63, -0.8, 3479.97, -1828.63, -0.91, 3480.25],
        [-1828.63, -0.91, 3480.25, -1829.63, -0.8, 3479.97, -1828.78, -0.8, 3480.5],
        [-1828.78, -0.8, 3480.5, -1829.63, -0.8, 3479.97, -1832.65, -3.65, 3486.76],
        [-1838.84, -3.65, 3482.93, -1832.65, -3.65, 3486.76, -1838.54, -3.43, 3482.45],
        [-1832.65, -3.65, 3486.76, -1829.63, -0.8, 3479.97, -1838.54, -3.43, 3482.45],
        [-1829.63, -0.8, 3479.97, -1839.35, -0.8, 3473.97, -1838.54, -3.43, 3482.45],
        [-1838.54, -3.43, 3482.45, -1839.35, -0.8, 3473.97, -1843.77, -3.43, 3479.22],
        [-1843.77, -3.43, 3479.22, -1839.35, -0.8, 3473.97, -1840.2, -0.8, 3473.44],
        [-1840.2, -0.8, 3473.44, -1839.35, -0.8, 3473.97, -1836.51, -3.47, 3467.47],
        [-1839.35, -0.8, 3473.97, -1831.72, -1.62, 3476.13, -1836.51, -3.47, 3467.47],
        [-1831.72, -1.62, 3476.13, -1829.69, -3.09, 3472.86, -1836.51, -3.47, 3467.47],
        [-1836.51, -3.47, 3467.47, -1829.69, -3.09, 3472.86, -1829.16, -3.47, 3472.01],
        [-1829.69, -3.09, 3472.86, -1825.09, -3.47, 3474.52, -1829.16, -3.47, 3472.01]
      ]
    }],
    steps: [
      [-1827.64, -1.62, 3478.65, -1828.63, -0.91, 3480.25, -1828.63, -2.83, 3480.25]
    ],
    outline: [[-1842.39, 3478.9], [-1836.18, 3468.84], [-1825.44, 3475.49], [-1828.45, 3480.36], [-1829.48, 3479.73], [-1832.97, 3485.38], [-1837.46, 3482.6], [-1837.17, 3482.12]],
    balconies: [
      { on: [[-1836.18, 3468.84], [-1842.39, 3478.9]], s0: 0.5, s1: 11.25, floors: [-9.03, -6.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1825.44, 3475.49], [-1836.18, 3468.84]], s: 6.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1832.3, 3477.26, 0.1]]
  },
  {
    // A house at Junkerbodenstrasse 1 (two storeys) under a long saddle roof (ridge −1.0; batch 0 of 11/1737/978, 324 m²,
    // which holds OpenStreetMap's w1530752016 of the round's list: the stable end on its north-east) and the lower part on
    // its west (batch 1). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // Walser house is guessed: a whitewashed ground floor under dark logs, brown shutters, a carved balcony; the stable
    // end and the west part of dark boards.
    id: 'w128029545', name: 'the farmhouse at Junkerbodenstrasse 1',
    exclude: [{ x: -1838.1, z: 3454.2, r: 3 }, { x: -1824, z: 3450.2, r: 3 }],
    floor: -12.53, storey: 2.98, base: -13.58, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530752016'],
    timber: { from: -9.55, colour: C.logs },
    parts: [
      { ring: [[-1836.99, 3451.37], [-1838.05, 3452.42], [-1838.53, 3451.93], [-1843.44, 3456.76], [-1841.03, 3459.2], [-1839, 3458.5], [-1837.17, 3456.83], [-1833.93, 3460.13], [-1833.35, 3459.56], [-1834.1, 3458.79], [-1831.93, 3456.64]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-1837.26, 3451.09], [-1823.95, 3438.25], [-1815.71, 3446.82], [-1815.21, 3446.34], [-1810.8, 3450.93], [-1813.74, 3453.75], [-1814.24, 3454.33], [-1819.33, 3459.23], [-1821, 3457.49], [-1826.02, 3462.32], [-1828.02, 3460.23], [-1828.26, 3460.46]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1841.3, -4.78, 3460.35, -1839.77, -4.49, 3459.83, -1844.85, -6.91, 3456.75],
        [-1839.77, -4.49, 3459.83, -1836.95, -4.49, 3457.06, -1844.85, -6.91, 3456.75],
        [-1838.52, -6.91, 3450.52, -1844.85, -6.91, 3456.75, -1838.04, -6.62, 3451.01],
        [-1844.85, -6.91, 3456.75, -1836.95, -4.49, 3457.06, -1838.04, -6.62, 3451.01],
        [-1833.15, -6.34, 3447.13, -1833.6, -6.61, 3446.67, -1837.26, -6.37, 3451.09],
        [-1833.6, -6.61, 3446.67, -1838.04, -6.62, 3451.01, -1837.26, -6.37, 3451.09],
        [-1837.26, -6.37, 3451.09, -1838.04, -6.62, 3451.01, -1836.99, -6.2, 3451.37],
        [-1838.04, -6.62, 3451.01, -1836.95, -4.49, 3457.06, -1836.99, -6.2, 3451.37],
        [-1836.99, -6.2, 3451.37, -1836.95, -4.49, 3457.06, -1834.17, -4.49, 3454.31],
        [-1834.17, -4.49, 3454.31, -1836.95, -4.49, 3457.06, -1831.93, -5.64, 3456.64],
        [-1831.24, -5.99, 3457.36, -1831.93, -5.64, 3456.64, -1832.69, -6, 3458.8],
        [-1831.93, -5.64, 3456.64, -1836.95, -4.49, 3457.06, -1832.69, -6, 3458.8],
        [-1831.93, -6.38, 3459.57, -1832.69, -6, 3458.8, -1833.94, -6.38, 3461.55],
        [-1833.94, -6.38, 3461.55, -1832.69, -6, 3458.8, -1837.21, -4.72, 3458.22],
        [-1832.69, -6, 3458.8, -1836.95, -4.49, 3457.06, -1837.21, -4.72, 3458.22],
        [-1836.95, -4.49, 3457.06, -1839.77, -4.49, 3459.83, -1837.21, -4.72, 3458.22],
        [-1837.21, -4.72, 3458.22, -1839.77, -4.49, 3459.83, -1838.47, -4.7, 3459.38]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1834.44, -1.04, 3455.11, -1833.9, -1.04, 3454.59, -1838.32, -3.75, 3451.06],
        [-1826.94, -3.75, 3440.13, -1838.32, -3.75, 3451.06, -1826.45, -3.41, 3440.65],
        [-1838.32, -3.75, 3451.06, -1833.9, -1.04, 3454.59, -1826.45, -3.41, 3440.65],
        [-1826.45, -3.41, 3440.65, -1833.9, -1.04, 3454.59, -1823.06, -1.04, 3444.17],
        [-1816.9, -4.12, 3450.59, -1823.06, -1.04, 3444.17, -1827.5, -4.12, 3460.78],
        [-1823.06, -1.04, 3444.17, -1833.9, -1.04, 3454.59, -1827.5, -4.12, 3460.78],
        [-1827.5, -4.12, 3460.78, -1833.9, -1.04, 3454.59, -1828.28, -4.12, 3461.53],
        [-1833.9, -1.04, 3454.59, -1834.44, -1.04, 3455.11, -1828.28, -4.12, 3461.53],
        [-1818.57, -6.12, 3448.73, -1813.74, -6.12, 3453.75, -1816.12, -6.2, 3446.38],
        [-1816.23, -6.2, 3446.28, -1816.12, -6.2, 3446.38, -1815.19, -6.23, 3445.28],
        [-1815.19, -6.23, 3445.28, -1816.12, -6.2, 3446.38, -1809.74, -6.23, 3450.95],
        [-1816.12, -6.2, 3446.38, -1813.74, -6.12, 3453.75, -1809.74, -6.23, 3450.95],
        [-1816.56, -6.03, 3456.56, -1816.09, -6.03, 3457.04, -1814.24, -6.1, 3454.33],
        [-1816.09, -6.03, 3457.04, -1809.74, -6.23, 3450.95, -1814.24, -6.1, 3454.33],
        [-1809.74, -6.23, 3450.95, -1813.74, -6.12, 3453.75, -1814.24, -6.1, 3454.33],
        [-1813.74, -6.12, 3453.75, -1814.29, -6.1, 3454.28, -1814.24, -6.1, 3454.33],
        [-1831.69, -4.93, 3456.89, -1831.99, -4.93, 3457.19, -1828.26, -5.11, 3460.46],
        [-1831.99, -4.93, 3457.19, -1826.04, -5.25, 3463.38, -1828.26, -5.11, 3460.46],
        [-1828.02, -5.11, 3460.23, -1828.26, -5.11, 3460.46, -1827.5, -5.14, 3460.78],
        [-1828.26, -5.11, 3460.46, -1826.04, -5.25, 3463.38, -1827.5, -5.14, 3460.78],
        [-1826.04, -5.25, 3463.38, -1821.02, -5.25, 3458.55, -1827.5, -5.14, 3460.78],
        [-1827.5, -5.14, 3460.78, -1821.02, -5.25, 3458.55, -1816.9, -5.14, 3450.59],
        [-1820.84, -4.93, 3446.48, -1816.9, -5.14, 3450.59, -1820.78, -4.93, 3446.43],
        [-1820.78, -4.93, 3446.43, -1816.9, -5.14, 3450.59, -1813.74, -5.31, 3453.75],
        [-1816.9, -5.14, 3450.59, -1821.02, -5.25, 3458.55, -1813.74, -5.31, 3453.75],
        [-1821.02, -5.25, 3458.55, -1819.36, -5.34, 3460.29, -1813.74, -5.31, 3453.75],
        [-1813.74, -5.31, 3453.75, -1819.36, -5.34, 3460.29, -1813.17, -5.34, 3454.35],
        [-1829.38, -5.11, 3443.52, -1829.4, -5.11, 3443.49, -1829.92, -5.05, 3444.03],
        [-1829.92, -5.05, 3444.03, -1829.4, -5.11, 3443.49, -1830.46, -5.05, 3443.47],
        [-1829.4, -5.11, 3443.49, -1826.45, -5.44, 3440.65, -1830.46, -5.05, 3443.47],
        [-1830.46, -5.05, 3443.47, -1826.45, -5.44, 3440.65, -1823.92, -5.77, 3437.19],
        [-1818.57, -5.44, 3448.73, -1816.12, -5.71, 3446.38, -1820.78, -5.44, 3446.43],
        [-1816.12, -5.71, 3446.38, -1815.59, -5.77, 3445.87, -1820.78, -5.44, 3446.43],
        [-1815.59, -5.77, 3445.87, -1823.92, -5.77, 3437.19, -1820.78, -5.44, 3446.43],
        [-1823.92, -5.77, 3437.19, -1826.45, -5.44, 3440.65, -1820.78, -5.44, 3446.43],
        [-1820.78, -5.44, 3446.43, -1826.45, -5.44, 3440.65, -1820.84, -5.44, 3446.48]
      ]
    }],
    steps: [
      [-1827.5, -4.12, 3460.78, -1827.5, -5.14, 3460.78, -1816.9, -4.12, 3450.59],
      [-1827.5, -5.14, 3460.78, -1816.9, -5.14, 3450.59, -1816.9, -4.12, 3450.59],
      [-1816.9, -5.14, 3450.59, -1820.84, -4.93, 3446.48, -1816.9, -4.12, 3450.59],
      [-1816.9, -4.12, 3450.59, -1820.84, -4.93, 3446.48, -1823.06, -1.04, 3444.18],
      [-1826.45, -3.41, 3440.65, -1823.06, -1.04, 3444.18, -1826.45, -5.44, 3440.65],
      [-1823.06, -1.04, 3444.18, -1820.84, -4.93, 3446.48, -1826.45, -5.44, 3440.65],
      [-1826.45, -5.44, 3440.65, -1820.84, -4.93, 3446.48, -1820.84, -5.44, 3446.48],
      [-1820.84, -4.93, 3446.48, -1820.78, -4.93, 3446.43, -1820.84, -5.44, 3446.48],
      [-1820.84, -5.44, 3446.48, -1820.78, -4.93, 3446.43, -1820.78, -5.44, 3446.43],
      [-1820.78, -5.44, 3446.43, -1820.78, -4.93, 3446.43, -1818.57, -5.44, 3448.73],
      [-1820.78, -4.93, 3446.43, -1813.74, -5.31, 3453.75, -1818.57, -5.44, 3448.73],
      [-1813.74, -5.31, 3453.75, -1813.74, -6.12, 3453.75, -1818.57, -5.44, 3448.73],
      [-1813.74, -6.12, 3453.75, -1818.57, -6.12, 3448.73, -1818.57, -5.44, 3448.73],
      [-1818.57, -5.44, 3448.73, -1818.57, -6.12, 3448.73, -1816.12, -5.71, 3446.38],
      [-1818.57, -6.12, 3448.73, -1816.12, -6.2, 3446.38, -1816.12, -5.71, 3446.38]
    ],
    outline: [[-1828.26, 3460.46], [-1828.02, 3460.23], [-1826.02, 3462.32], [-1821, 3457.49], [-1819.33, 3459.23], [-1814.24, 3454.33], [-1813.74, 3453.75], [-1810.8, 3450.93], [-1815.21, 3446.34], [-1815.71, 3446.82], [-1823.95, 3438.25], [-1837.26, 3451.09], [-1836.99, 3451.37], [-1838.05, 3452.42], [-1838.53, 3451.93], [-1843.44, 3456.76], [-1841.03, 3459.2], [-1839, 3458.5], [-1837.17, 3456.83], [-1833.93, 3460.13], [-1833.35, 3459.56], [-1834.1, 3458.79], [-1831.93, 3456.64]],
    balconies: [
      { on: [[-1823.95, 3438.25], [-1837.26, 3451.09]], s0: 0.5, s1: 17.75, floors: [-9.55], depth: 1.1, rail: 'carved' },
      { on: [[-1823.95, 3438.25], [-1837.26, 3451.09]], s0: 3.5, s1: 17.75, floors: [-6.57], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-1843.44, 3456.76], [-1841.03, 3459.2]], s: 1.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1829.83, 3451.93, -0.14]]
  },
  {
    // A barn of 1900 at Junkerbodenstrasse 1.4 under a saddle roof (ridge 0.1; batch 1 of 11/1737/977, 126 m²) and its
    // lower lean-to on the east (batch 2). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128029539', name: 'the barn at Junkerbodenstrasse 1.4',
    exclude: [{ x: -1806, z: 3472.7, r: 3 }, { x: -1812.5, z: 3468, r: 3 }],
    floor: -10.58, storey: 2.65, base: -11.63, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.93, colour: C.barn },
    winUpTo: -7.93,
    parts: [
      { ring: [[-1804.29, 3469.84], [-1800.89, 3472.71], [-1805.25, 3477.88], [-1811.2, 3472.86]], roof: 0 },
      { ring: [[-1811.65, 3472.37], [-1813.89, 3475.02], [-1820.91, 3469.1], [-1814.06, 3460.97], [-1803.98, 3469.47], [-1808.6, 3474.94]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1806.9, -2.2, 3466.98, -1803.98, -1.55, 3469.48, -1803.4, -1.43, 3469.94],
        [-1811.53, -2.2, 3472.47, -1811.91, -2.2, 3472.92, -1811.15, -2.12, 3472.79],
        [-1811.15, -2.12, 3472.79, -1811.91, -2.2, 3472.92, -1808.6, -1.55, 3474.94],
        [-1811.91, -2.2, 3472.92, -1808.4, -1.43, 3475.88, -1808.6, -1.55, 3474.94],
        [-1808.4, -1.43, 3475.88, -1808.08, -1.43, 3475.49, -1808.6, -1.55, 3474.94],
        [-1808.6, -1.55, 3474.94, -1808.08, -1.43, 3475.49, -1806.24, -1.55, 3472.15],
        [-1808.08, -1.43, 3475.49, -1803.72, -1.43, 3470.33, -1806.24, -1.55, 3472.15],
        [-1806.24, -1.55, 3472.15, -1803.72, -1.43, 3470.33, -1804.29, -1.55, 3469.84],
        [-1804.29, -1.55, 3469.84, -1803.72, -1.43, 3470.33, -1803.98, -1.55, 3469.48],
        [-1806.92, -2.2, 3467, -1803.98, -1.55, 3469.48, -1806.9, -2.2, 3466.98],
        [-1803.98, -1.55, 3469.48, -1803.72, -1.43, 3470.33, -1803.4, -1.43, 3469.94],
        [-1803.4, -1.43, 3469.94, -1803.72, -1.43, 3470.33, -1800.18, -2.2, 3472.65],
        [-1800.18, -2.2, 3472.65, -1803.72, -1.43, 3470.33, -1805.19, -2.2, 3478.59],
        [-1803.72, -1.43, 3470.33, -1808.08, -1.43, 3475.49, -1805.19, -2.2, 3478.59],
        [-1808.08, -1.43, 3475.49, -1808.4, -1.43, 3475.88, -1805.19, -2.2, 3478.59]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1816.82, 0.14, 3463.09, -1816.25, 0.14, 3463.57, -1814.15, -1.87, 3459.92],
        [-1814.15, -1.87, 3459.92, -1816.25, 0.14, 3463.57, -1802.93, -1.87, 3469.39],
        [-1816.25, 0.14, 3463.57, -1806.17, 0.14, 3472.07, -1802.93, -1.87, 3469.39],
        [-1802.93, -1.87, 3469.39, -1806.17, 0.14, 3472.07, -1805.6, 0.14, 3472.56],
        [-1805.6, 0.14, 3472.56, -1806.17, 0.14, 3472.07, -1808.51, -1.59, 3476],
        [-1808.51, -1.59, 3476, -1806.17, 0.14, 3472.07, -1811.56, -1.59, 3473.43],
        [-1806.17, 0.14, 3472.07, -1816.25, 0.14, 3463.57, -1811.56, -1.59, 3473.43],
        [-1813.8, -2.92, 3476.08, -1811.56, -1.59, 3473.43, -1821.97, -2.92, 3469.19],
        [-1811.56, -1.59, 3473.43, -1816.25, 0.14, 3463.57, -1821.97, -2.92, 3469.19],
        [-1816.25, 0.14, 3463.57, -1816.82, 0.14, 3463.09, -1821.97, -2.92, 3469.19]
      ]
    }],
    outline: [[-1804.29, 3469.84], [-1803.98, 3469.47], [-1814.06, 3460.97], [-1820.91, 3469.1], [-1813.89, 3475.02], [-1811.65, 3472.37], [-1811.11, 3472.82], [-1811.2, 3472.86], [-1805.25, 3477.88], [-1800.89, 3472.71]],
    doors: [
      { on: [[-1811.2, 3472.86], [-1805.25, 3477.88]], s: 3.89, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1803.98, 3469.47], [-1814.06, 3460.97]], s: 6.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A second barn of 1900 under the address Junkerbodenstrasse 1.4, south-east of the first, under a saddle roof (ridge
    // −2.3; batch 0 of 11/1737/977, 68 m²). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128029512', name: 'the stable at Junkerbodenstrasse 1.4',
    exclude: [{ x: -1802.2, z: 3483, r: 3 }],
    floor: -9.59, storey: 3.14, base: -10.64, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -6.45, colour: C.barn },
    winUpTo: -6.45,
    parts: [
      { ring: [[-1796.12, 3485.15], [-1803.86, 3476.73], [-1808.23, 3480.75], [-1800.49, 3489.17]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1808.94, -3.09, 3480.72, -1806.35, -2.28, 3479.02, -1806.69, -2.28, 3478.65],
        [-1798.27, -2.28, 3487.8, -1798.6, -2.28, 3487.44, -1800.52, -3.09, 3489.88],
        [-1798.6, -2.28, 3487.44, -1806.35, -2.28, 3479.02, -1800.52, -3.09, 3489.88],
        [-1806.35, -2.28, 3479.02, -1808.94, -3.09, 3480.72, -1800.52, -3.09, 3489.88],
        [-1806.69, -2.28, 3478.65, -1806.35, -2.28, 3479.02, -1805.56, -2.58, 3477.62],
        [-1805.56, -2.58, 3477.62, -1806.35, -2.28, 3479.02, -1805.25, -2.59, 3477.88],
        [-1806.35, -2.28, 3479.02, -1798.6, -2.28, 3487.44, -1805.25, -2.59, 3477.88],
        [-1803.75, -3.04, 3476.11, -1805.25, -2.59, 3477.88, -1795.41, -3.04, 3485.18],
        [-1805.25, -2.59, 3477.88, -1798.6, -2.28, 3487.44, -1795.41, -3.04, 3485.18],
        [-1795.41, -3.04, 3485.18, -1798.6, -2.28, 3487.44, -1798.27, -2.28, 3487.8]
      ]
    }],
    outline: [[-1796.12, 3485.15], [-1803.86, 3476.73], [-1808.23, 3480.75], [-1800.49, 3489.17]],
    doors: [
      { on: [[-1808.23, 3480.75], [-1800.49, 3489.17]], s: 5.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1796.12, 3485.15], [-1803.86, 3476.73]], s: 5.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn of 1900 at Rinerhornstrasse 27.1 under a saddle roof (ridge 431.8; batch 0 of 11/1738/965, 21 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards over
    // a rubble foot are guessed.
    id: 'w331003306', name: 'the hay barn at Rinerhornstrasse 27.1',
    exclude: [{ x: -1548.1, z: 4784.6, r: 3 }],
    floor: 423.37, storey: 3.3, base: 422.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 426.67, colour: C.greyLogs },
    winUpTo: 426.67,
    parts: [
      { ring: [[-1545.74, 4787.28], [-1544.56, 4784.1], [-1550.37, 4781.95], [-1551.62, 4785.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1547.79, 431.76, 4781.31, -1548.31, 431.76, 4782.71, -1542.64, 429.99, 4783.21],
        [-1542.64, 429.99, 4783.21, -1548.31, 431.76, 4782.71, -1544.85, 429.99, 4789.21],
        [-1548.31, 431.76, 4782.71, -1549.48, 431.76, 4785.9, -1544.85, 429.99, 4789.21],
        [-1544.85, 429.99, 4789.21, -1549.48, 431.76, 4785.9, -1550, 431.76, 4787.31],
        [-1550, 431.76, 4787.31, -1549.48, 431.76, 4785.9, -1553.58, 430.33, 4785.99],
        [-1553.58, 430.33, 4785.99, -1549.48, 431.76, 4785.9, -1551.23, 430.38, 4780.04],
        [-1549.48, 431.76, 4785.9, -1548.31, 431.76, 4782.71, -1551.23, 430.38, 4780.04],
        [-1548.31, 431.76, 4782.71, -1547.79, 431.76, 4781.31, -1551.23, 430.38, 4780.04]
      ]
    }],
    outline: [[-1545.74, 4787.28], [-1544.56, 4784.1], [-1550.37, 4781.95], [-1551.62, 4785.11]],
    doors: [
      { on: [[-1551.62, 4785.11], [-1545.74, 4787.28]], s: 3.13, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Alte Sertigerstrasse 8.1 under a saddle roof (ridge 3.2; batch 1 of 11/1739/980, 55 m²) and its
    // lean-to on the west (batch 0). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot are guessed.
    id: 'w128029488', name: 'the barn at Alte Sertigerstrasse 8.1',
    exclude: [{ x: -1358.2, z: 3161.2, r: 3 }, { x: -1361.4, z: 3162.6, r: 3 }],
    floor: -8.94, storey: 3.3, base: -9.99, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.64, colour: C.barn },
    winUpTo: -5.64,
    parts: [
      { ring: [[-1360.65, 3165.93], [-1353.99, 3164.4], [-1355.8, 3156.53], [-1362.45, 3158.06]], roof: 0 },
      { ring: [[-1360.72, 3165.64], [-1363.42, 3166.26], [-1364.95, 3159.6], [-1362.24, 3158.98]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1358.2, 1.56, 3165.06, -1358.03, 1.61, 3164.92, -1361.49, 3.19, 3162.26],
        [-1358.03, 1.61, 3164.92, -1354.83, 3.19, 3160.74, -1361.49, 3.19, 3162.26],
        [-1361.98, 3.19, 3162.37, -1361.49, 3.19, 3162.26, -1363.05, 1.37, 3157.68],
        [-1361.49, 3.19, 3162.26, -1354.83, 3.19, 3160.74, -1363.05, 1.37, 3157.68],
        [-1363.05, 1.37, 3157.68, -1354.83, 3.19, 3160.74, -1355.42, 1.37, 3155.93],
        [-1355.42, 1.37, 3155.93, -1354.83, 3.19, 3160.74, -1354.35, 3.19, 3160.63],
        [-1354.35, 3.19, 3160.63, -1354.83, 3.19, 3160.74, -1353.4, 1.19, 3164.78],
        [-1354.83, 3.19, 3160.74, -1358.03, 1.61, 3164.92, -1353.4, 1.19, 3164.78],
        [-1358.03, 1.61, 3164.92, -1358.01, 1.56, 3165.02, -1353.4, 1.19, 3164.78],
        [-1353.4, 1.19, 3164.78, -1358.01, 1.56, 3165.02, -1361.03, 1.19, 3166.53],
        [-1358.01, 1.56, 3165.02, -1358.2, 1.56, 3165.06, -1361.03, 1.19, 3166.53],
        [-1358.2, 1.56, 3165.06, -1361.49, 3.19, 3162.26, -1361.03, 1.19, 3166.53],
        [-1361.49, 3.19, 3162.26, -1361.98, 3.19, 3162.37, -1361.03, 1.19, 3166.53]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-1362.35, -0.28, 3158.49, -1365.55, -1.06, 3159.22, -1362.24, -0.28, 3158.98],
        [-1365.55, -1.06, 3159.22, -1363.8, -1.06, 3166.86, -1362.24, -0.28, 3158.98],
        [-1362.24, -0.28, 3158.98, -1363.8, -1.06, 3166.86, -1360.72, -0.28, 3165.64],
        [-1360.72, -0.28, 3165.64, -1363.8, -1.06, 3166.86, -1360.65, -0.28, 3165.93],
        [-1357.6, 0.5, 3164.56, -1358.03, 0.38, 3164.92, -1357.41, 0.5, 3165.4],
        [-1358.03, 0.38, 3164.92, -1358.2, 0.33, 3165.06, -1357.41, 0.5, 3165.4],
        [-1358.2, 0.33, 3165.06, -1358.7, 0.19, 3165.48, -1357.41, 0.5, 3165.4],
        [-1358.7, 0.19, 3165.48, -1360.65, -0.28, 3165.93, -1357.41, 0.5, 3165.4],
        [-1360.65, -0.28, 3165.93, -1363.8, -1.06, 3166.86, -1357.41, 0.5, 3165.4]
      ]
    }],
    outline: [[-1360.65, 3165.93], [-1353.99, 3164.4], [-1355.8, 3156.53], [-1362.45, 3158.06], [-1362.24, 3158.98], [-1364.95, 3159.6], [-1363.42, 3166.26], [-1360.72, 3165.64]],
    doors: [
      { on: [[-1364.95, 3159.6], [-1363.42, 3166.26]], s: 3.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1353.99, 3164.4], [-1355.8, 3156.53]], s: 4.04, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Clavadelerstrasse 12 (three storeys) under a saddle roof (ridge 107.4; batch 8 of 11/1741/980, 135 m²),
    // the flat-roofed annex on its south (batch 7) and the lower part on its east (batch 1, without an OpenStreetMap
    // footprint of its own). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of dark logs, green shutters and timber balconies to the valley are guessed after
    // the chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588120', name: 'the house at Clavadelerstrasse 12',
    exclude: [{ x: -1125.5, z: 3156.1, r: 3 }, { x: -1124.9, z: 3162.6, r: 3 }, { x: -1116.4, z: 3155.3, r: 3 }],
    floor: 92.59, storey: 3.01, base: 91.54, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 101.62, colour: C.logs },
    parts: [
      { ring: [[-1116.35, 3158.6], [-1124.06, 3148.72], [-1134.68, 3157.02], [-1129.5, 3163.66], [-1123, 3158.59], [-1120.48, 3161.82]], roof: 0 },
      { ring: [[-1126.92, 3166.75], [-1129.39, 3163.58], [-1123, 3158.59], [-1120.53, 3161.76]], top: 101.08 },
      { ring: [[-1115.75, 3157.47], [-1116.7, 3158.14], [-1120.03, 3153.88], [-1115.65, 3150.99], [-1110.5, 3156.03]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1123, 105.14, 3158.59, -1123.79, 104.6, 3159.21, -1122.95, 105.13, 3158.67],
        [-1122.88, 105.37, 3158.07, -1122.47, 106.32, 3155.54, -1132.04, 107.43, 3160.41],
        [-1132.04, 107.43, 3160.41, -1122.47, 106.32, 3155.54, -1121.41, 107.44, 3152.11],
        [-1121.41, 107.44, 3152.11, -1122.47, 106.32, 3155.54, -1119.63, 105.37, 3155.53],
        [-1118.34, 106.14, 3160.16, -1119.63, 105.37, 3155.53, -1118.67, 106.32, 3160.41],
        [-1119.63, 105.37, 3155.53, -1122.47, 106.32, 3155.54, -1118.67, 106.32, 3160.41],
        [-1122.47, 106.32, 3155.54, -1122.88, 105.37, 3158.07, -1118.67, 106.32, 3160.41],
        [-1118.67, 106.32, 3160.41, -1122.88, 105.37, 3158.07, -1118.94, 106.14, 3160.62],
        [-1118.94, 106.14, 3160.62, -1122.88, 105.37, 3158.07, -1122.95, 105.13, 3158.67],
        [-1122.88, 105.37, 3158.07, -1132.04, 107.43, 3160.41, -1122.95, 105.13, 3158.67],
        [-1122.39, 104.64, 3159.38, -1122.95, 105.13, 3158.67, -1129.67, 104.64, 3165.07],
        [-1122.95, 105.13, 3158.67, -1132.04, 107.43, 3160.41, -1129.67, 104.64, 3165.07],
        [-1129.67, 104.64, 3165.07, -1132.04, 107.43, 3160.41, -1132.83, 107.43, 3161.02],
        [-1132.83, 107.43, 3161.02, -1132.04, 107.43, 3160.41, -1136.09, 104.65, 3156.84],
        [-1132.04, 107.43, 3160.41, -1121.41, 107.44, 3152.11, -1136.09, 104.65, 3156.84],
        [-1136.09, 104.65, 3156.84, -1121.41, 107.44, 3152.11, -1123.89, 104.65, 3147.32],
        [-1123.89, 104.65, 3147.32, -1121.41, 107.44, 3152.11, -1120.63, 107.44, 3151.49],
        [-1121.41, 107.44, 3152.11, -1119.63, 105.37, 3155.53, -1120.63, 107.44, 3151.49],
        [-1118.25, 104.64, 3156.15, -1117.47, 104.64, 3155.54, -1118.71, 105.04, 3155.57],
        [-1117.47, 104.64, 3155.54, -1120.63, 107.44, 3151.49, -1118.71, 105.04, 3155.57],
        [-1120.63, 107.44, 3151.49, -1119.63, 105.37, 3155.53, -1118.71, 105.04, 3155.57],
        [-1119.63, 105.37, 3155.53, -1118.34, 106.14, 3160.16, -1118.71, 105.04, 3155.57],
        [-1121.62, 105.07, 3151.84, -1120.13, 105.07, 3153.75, -1120.84, 104.65, 3151.22],
        [-1120.13, 105.07, 3153.75, -1118.71, 105.04, 3155.57, -1120.84, 104.65, 3151.22],
        [-1120.84, 104.65, 3151.22, -1118.71, 105.04, 3155.57, -1114.94, 104.54, 3158.77],
        [-1118.71, 105.04, 3155.57, -1118.34, 106.14, 3160.16, -1114.94, 104.54, 3158.77],
        [-1114.94, 104.54, 3158.77, -1118.34, 106.14, 3160.16, -1118.05, 106.32, 3161.2],
        [-1118.34, 106.14, 3160.16, -1118.67, 106.32, 3160.41, -1118.05, 106.32, 3161.2],
        [-1118.67, 106.32, 3160.41, -1118.94, 106.14, 3160.62, -1118.05, 106.32, 3161.2],
        [-1118.05, 106.32, 3161.2, -1118.94, 106.14, 3160.62, -1120.65, 104.54, 3163.23],
        [-1118.94, 106.14, 3160.62, -1122.95, 105.13, 3158.67, -1120.65, 104.54, 3163.23],
        [-1122.95, 105.13, 3158.67, -1123.79, 104.6, 3159.21, -1120.65, 104.54, 3163.23]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-1116.7, 105.43, 3158.14, -1115.75, 105.43, 3157.47, -1117.26, 105.34, 3157.43],
        [-1120.03, 104.84, 3153.88, -1119.86, 104.86, 3154.09, -1115.65, 104.82, 3150.99],
        [-1119.86, 104.86, 3154.09, -1117.26, 105.34, 3157.43, -1115.65, 104.82, 3150.99],
        [-1117.26, 105.34, 3157.43, -1115.75, 105.43, 3157.47, -1115.65, 104.82, 3150.99],
        [-1115.75, 105.43, 3157.47, -1110.5, 105.43, 3156.03, -1115.65, 104.82, 3150.99]
      ]
    }],
    outline: [[-1116.35, 3158.6], [-1116.71, 3158.14], [-1115.75, 3157.47], [-1110.5, 3156.03], [-1115.65, 3150.99], [-1120.03, 3153.88], [-1124.06, 3148.72], [-1134.68, 3157.02], [-1129.5, 3163.66], [-1129.39, 3163.58], [-1126.92, 3166.75], [-1120.53, 3161.76], [-1120.48, 3161.82]],
    balconies: [
      { on: [[-1134.68, 3157.02], [-1129.5, 3163.66]], s0: 0.5, s1: 7.75, floors: [95.6, 98.61, 101.62], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1110.5, 3156.03], [-1115.65, 3150.99]], s: 3.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1128.01, 3158.39, 108.34]]
  },
  {
    // Haus Schönegg at Clavadelerstrasse 10 (two storeys) under a saddle roof (ridge 106.7; batch 4 of 11/1741/980, 183
    // m²). No photograph shows it (Mapillary has no views here; the web search for its name found other houses): white
    // render under a top storey of larch boards, green shutters and timber balconies to the valley are guessed after the
    // chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588168', name: 'Haus Schönegg at Clavadelerstrasse 10',
    exclude: [{ x: -1116.5, z: 3131.7, r: 3 }],
    floor: 95.79, storey: 2.66, base: 94.74, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 101.11, colour: C.larch },
    parts: [
      { ring: [[-1116.64, 3140.6], [-1106.68, 3133.13], [-1111.37, 3126.88], [-1120.05, 3122.85], [-1126.39, 3127.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-1122.04, 106.67, 3134.65, -1121.44, 106.67, 3134.2, -1127.44, 103.89, 3127.46],
        [-1127.44, 103.89, 3127.46, -1121.44, 106.67, 3134.2, -1120.14, 103.89, 3121.98],
        [-1121.44, 106.67, 3134.2, -1111.56, 106.67, 3126.79, -1120.14, 103.89, 3121.98],
        [-1120.14, 103.89, 3121.98, -1111.56, 106.67, 3126.79, -1110.88, 106.67, 3126.28],
        [-1110.88, 106.67, 3126.28, -1111.56, 106.67, 3126.79, -1105.63, 103.93, 3133.28],
        [-1105.63, 103.93, 3133.28, -1111.56, 106.67, 3126.79, -1116.79, 103.93, 3141.65],
        [-1111.56, 106.67, 3126.79, -1121.44, 106.67, 3134.2, -1116.79, 103.93, 3141.65],
        [-1121.44, 106.67, 3134.2, -1122.04, 106.67, 3134.65, -1116.79, 103.93, 3141.65]
      ]
    }],
    outline: [[-1116.64, 3140.6], [-1106.68, 3133.13], [-1111.37, 3126.88], [-1120.05, 3122.85], [-1126.39, 3127.61]],
    balconies: [
      { on: [[-1126.39, 3127.61], [-1116.64, 3140.6]], s0: 0.5, s1: 15.5, floors: [98.45, 101.11], depth: 1.3, rail: 'timber' },
      { on: [[-1126.39, 3127.61], [-1116.64, 3140.6]], s0: 7, s1: 9.5, floors: [103.77], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-1111.37, 3126.88], [-1120.05, 3122.85]], s: 4.78, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-1117.59, 3132.44, 107.57]]
  },
  {
    // The house of 2023 at Clavadelerstrasse 14g (three storeys; the register names Clavadelerstrasse 14.1 too) under a
    // flat roof (110.5; batch 2 of 11/1741/980, 128 m²). A web photograph (the builder's rendering of the "Überbauung
    // Mehrfamilienhäuser Clavadel", fairly sure: the slope, the stepped white houses, the valley behind) shows white cubes
    // with flat roofs stepping down the slope, storey-high glazing and glass balconies to the valley; built after it.
    id: 'w1237902142', name: 'the house at Clavadelerstrasse 14g',
    exclude: [{ x: -1089.5, z: 3165.6, r: 3 }],
    floor: 92.16, storey: 3, base: 91.11, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-1094.02, 3158.8], [-1097.46, 3167.8], [-1085.1, 3172.53], [-1081.66, 3163.52]], top: 110.48 }
    ],
    roofs: [],
    outline: [[-1094.02, 3158.8], [-1097.46, 3167.8], [-1085.1, 3172.53], [-1081.66, 3163.52]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1097.46, 3167.8], [-1085.1, 3172.53]], s0: 0.5, s1: 12.5, floors: [95.16, 98.16, 101.16, 104.16, 107.16], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1094.02, 3158.8], [-1097.46, 3167.8]], s: 4.82, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The double house of 2023 at Clavadelerstrasse 14a and 14b (two storeys over the slope; OpenStreetMap's w1530749992
    // and w1530749993, the latter of the round's list) under one flat roof (110.4; batch 11 of 11/1741/980, 218 m²). A web
    // photograph (the builder's rendering of the "Überbauung Mehrfamilienhäuser Clavadel", fairly sure: the slope, the
    // stepped white houses, the valley behind) shows white cubes with flat roofs stepping down the slope, storey-high
    // glazing and glass balconies to the valley; built after it.
    id: 'w1530749992', name: 'the double house at Clavadelerstrasse 14a and 14b',
    exclude: [{ x: -1086.1, z: 3145.3, r: 3 }],
    floor: 96.45, storey: 2.74, base: 95.4, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1530749993'],
    modern: true,
    parts: [
      { ring: [[-1092.81, 3136.55], [-1096.98, 3147.45], [-1079.49, 3154.13], [-1075.33, 3143.24]], top: 110.44 }
    ],
    roofs: [],
    outline: [[-1092.81, 3136.55], [-1096.98, 3147.45], [-1079.49, 3154.13], [-1075.33, 3143.24]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1096.98, 3147.45], [-1079.49, 3154.13]], s0: 9.75, s1: 18, floors: [99.19], depth: 1.8, rail: 'glass' },
      { on: [[-1096.98, 3147.45], [-1079.49, 3154.13]], s0: 0.5, s1: 18, floors: [101.93, 104.67, 107.41], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1075.33, 3143.24], [-1092.81, 3136.55]], s: 9.36, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house of 2023 at Clavadelerstrasse 14h (three storeys) under a flat roof (109.8; batch 10 of 11/1741/980, 127
    // m²). A web photograph (the builder's rendering of the "Überbauung Mehrfamilienhäuser Clavadel", fairly sure: the
    // slope, the stepped white houses, the valley behind) shows white cubes with flat roofs stepping down the slope,
    // storey-high glazing and glass balconies to the valley; built after it.
    id: 'w1237902143', name: 'the house at Clavadelerstrasse 14h',
    exclude: [{ x: -1069.8, z: 3173.3, r: 3 }],
    floor: 95.06, storey: 2.88, base: 94.01, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-1074.19, 3166.43], [-1077.66, 3175.5], [-1065.42, 3180.17], [-1061.95, 3171.11]], top: 109.76 }
    ],
    roofs: [],
    outline: [[-1074.19, 3166.43], [-1077.66, 3175.5], [-1065.42, 3180.17], [-1061.95, 3171.11]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1077.66, 3175.5], [-1065.42, 3180.17]], s0: 0.5, s1: 10.75, floors: [97.94], depth: 1.8, rail: 'glass' },
      { on: [[-1077.66, 3175.5], [-1065.42, 3180.17]], s0: 0.5, s1: 12.5, floors: [100.82, 103.7, 106.58], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1061.95, 3171.11], [-1074.19, 3166.43]], s: 6.55, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1900 at Clavadelerstrasse 16.1 under a saddle roof (ridge 94.2; batch 0 of 11/1741/979, 50 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w121588098', name: 'the barn at Clavadelerstrasse 16.1',
    exclude: [{ x: -1064.8, z: 3245.1, r: 3 }],
    floor: 83.17, storey: 3.12, base: 82.12, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 86.29, colour: C.barn },
    winUpTo: 86.29,
    parts: [
      { ring: [[-1068.71, 3248.56], [-1060.26, 3247.6], [-1060.92, 3241.75], [-1069.37, 3242.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1069.1, 94.19, 3245.07, -1060.65, 94.19, 3244.11, -1060.04, 92.53, 3240.65],
        [-1060.04, 92.53, 3240.65, -1060.65, 94.19, 3244.11, -1059.66, 94.19, 3244],
        [-1059.66, 94.19, 3244, -1060.65, 94.19, 3244.11, -1059.15, 92.53, 3248.48],
        [-1060.65, 94.19, 3244.11, -1069.1, 94.19, 3245.07, -1059.15, 92.53, 3248.48],
        [-1059.15, 92.53, 3248.48, -1069.1, 94.19, 3245.07, -1069.59, 92.53, 3249.66],
        [-1069.59, 92.53, 3249.66, -1069.1, 94.19, 3245.07, -1070.1, 94.19, 3245.18],
        [-1070.1, 94.19, 3245.18, -1069.1, 94.19, 3245.07, -1070.48, 92.53, 3241.82],
        [-1069.1, 94.19, 3245.07, -1060.04, 92.53, 3240.65, -1070.48, 92.53, 3241.82]
      ]
    }],
    outline: [[-1068.71, 3248.56], [-1060.26, 3247.6], [-1060.92, 3241.75], [-1069.37, 3242.71]],
    doors: [
      { on: [[-1060.92, 3241.75], [-1069.37, 3242.71]], s: 4.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-1068.71, 3248.56], [-1060.26, 3247.6]], s: 4.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The double house of 2023 at Clavadelerstrasse 14c and 14d (OpenStreetMap's w1237902145 and w1530749994, the latter
    // of the round's list) under one flat roof (109.6; batch 6 of 11/1741/980, 220 m²). A web photograph (the builder's
    // rendering of the "Überbauung Mehrfamilienhäuser Clavadel", fairly sure: the slope, the stepped white houses, the
    // valley behind) shows white cubes with flat roofs stepping down the slope, storey-high glazing and glass balconies to
    // the valley; built after it.
    id: 'w1237902145', name: 'the double house at Clavadelerstrasse 14c and 14d',
    exclude: [{ x: -1064.8, z: 3153.4, r: 3 }],
    floor: 99.09, storey: 2.65, base: 98.04, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1530749994'],
    modern: true,
    parts: [
      { ring: [[-1071.44, 3144.56], [-1075.65, 3155.56], [-1058.2, 3162.23], [-1053.99, 3151.23]], top: 109.64 }
    ],
    roofs: [],
    outline: [[-1071.44, 3144.56], [-1075.65, 3155.56], [-1058.2, 3162.23], [-1053.99, 3151.23]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1071.44, 3144.56], [-1075.65, 3155.56]], s0: 6.25, s1: 11.25, floors: [101.74], depth: 1.8, rail: 'glass' },
      { on: [[-1071.44, 3144.56], [-1075.65, 3155.56]], s0: 0.5, s1: 11.25, floors: [104.39, 107.04], depth: 1.8, rail: 'glass' },
      { on: [[-1075.65, 3155.56], [-1058.2, 3162.23]], s0: 0.5, s1: 5.5, floors: [101.74], depth: 1.8, rail: 'glass' },
      { on: [[-1075.65, 3155.56], [-1058.2, 3162.23]], s0: 0.5, s1: 18, floors: [104.39, 107.04], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1053.99, 3151.23], [-1071.44, 3144.56]], s: 9.34, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The house of 2023 at Clavadelerstrasse 14i (three storeys) under a flat roof (110.8; batch 0 of 11/1741/980, 137
    // m²). A web photograph (the builder's rendering of the "Überbauung Mehrfamilienhäuser Clavadel", fairly sure: the
    // slope, the stepped white houses, the valley behind) shows white cubes with flat roofs stepping down the slope,
    // storey-high glazing and glass balconies to the valley; built after it.
    id: 'w1237902144', name: 'the house at Clavadelerstrasse 14i',
    exclude: [{ x: -1050.4, z: 3182.1, r: 3 }],
    floor: 97.74, storey: 3.2, base: 96.69, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-1054.84, 3175.01], [-1058.5, 3184.59], [-1046.05, 3189.35], [-1042.39, 3179.77]], top: 110.85 }
    ],
    roofs: [],
    outline: [[-1054.84, 3175.01], [-1058.5, 3184.59], [-1046.05, 3189.35], [-1042.39, 3179.77]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1058.5, 3184.59], [-1046.05, 3189.35]], s0: 0.5, s1: 12.75, floors: [100.94, 104.14, 107.34], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1046.05, 3189.35], [-1042.39, 3179.77]], s: 5.13, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The double house of 2023 at Clavadelerstrasse 14e and 14f (OpenStreetMap's w1530749995 and w1530749996, the latter
    // of the round's list) under one flat roof (113.3; batch 3 of 11/1741/980, 279 m²). A web photograph (the builder's
    // rendering of the "Überbauung Mehrfamilienhäuser Clavadel", fairly sure: the slope, the stepped white houses, the
    // valley behind) shows white cubes with flat roofs stepping down the slope, storey-high glazing and glass balconies to
    // the valley; built after it.
    id: 'w1530749995', name: 'the double house at Clavadelerstrasse 14e and 14f',
    exclude: [{ x: -1043.5, z: 3161.6, r: 3 }],
    floor: 102.28, storey: 2.68, base: 101.23, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1530749996'],
    modern: true,
    parts: [
      { ring: [[-1050.75, 3151.7], [-1055.5, 3164.39], [-1036.2, 3171.62], [-1031.45, 3158.93]], top: 113.28 }
    ],
    roofs: [],
    outline: [[-1050.75, 3151.7], [-1055.5, 3164.39], [-1036.2, 3171.62], [-1031.45, 3158.93]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1055.5, 3164.39], [-1036.2, 3171.62]], s0: 0.5, s1: 15.5, floors: [104.96], depth: 1.8, rail: 'glass' },
      { on: [[-1055.5, 3164.39], [-1036.2, 3171.62]], s0: 0.5, s1: 20, floors: [107.64, 110.32], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-1036.2, 3171.62], [-1031.45, 3158.93]], s: 6.77, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1900 at Sertigerstrasse 3.11 under a saddle roof (ridge 48.6; batch 1 of 11/1741/978, 77 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w121588178', name: 'the barn at Sertigerstrasse 3.11',
    exclude: [{ x: -1009.7, z: 3339, r: 3 }],
    floor: 38.38, storey: 3.3, base: 37.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 41.68, colour: C.barn },
    winUpTo: 41.68,
    parts: [
      { ring: [[-1005.75, 3343.94], [-1003.97, 3336.38], [-1013.66, 3334.11], [-1015.44, 3341.67]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1016.04, 45.51, 3342.04, -1010.41, 48.59, 3342.85, -1014.03, 45.51, 3333.51],
        [-1010.41, 48.59, 3342.85, -1008.63, 48.6, 3335.29, -1014.03, 45.51, 3333.51],
        [-1014.03, 45.51, 3333.51, -1008.63, 48.6, 3335.29, -1008.52, 48.6, 3334.8],
        [-1008.52, 48.6, 3334.8, -1008.63, 48.6, 3335.29, -1003.37, 45.14, 3336.01],
        [-1008.63, 48.6, 3335.29, -1010.41, 48.59, 3342.85, -1003.37, 45.14, 3336.01],
        [-1003.37, 45.14, 3336.01, -1010.41, 48.59, 3342.85, -1005.37, 45.14, 3344.54],
        [-1005.37, 45.14, 3344.54, -1010.41, 48.59, 3342.85, -1010.52, 48.59, 3343.33],
        [-1010.41, 48.59, 3342.85, -1016.04, 45.51, 3342.04, -1010.52, 48.59, 3343.33]
      ]
    }],
    outline: [[-1005.75, 3343.94], [-1003.97, 3336.38], [-1013.66, 3334.11], [-1015.44, 3341.67]],
    doors: [
      { on: [[-1015.44, 3341.67], [-1005.75, 3343.94]], s: 4.98, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The house of flats Casa Clavado of 2023 at Clavadelerstrasse 16 (three storeys in the register) that the survey has
    // as a block of two storeys to 111.2 (batch 9 of 11/1741/980, 488 m²; built as surveyed). The architects' rendering
    // found on the web (fairly sure: its name) shows grey render with stacks of glazed balconies at its corners; built
    // after it: grey render, glass balconies. The block holds OpenStreetMap's w1530749997 on its west end too (in no other
    // module).
    id: 'w121588136', name: 'the Casa Clavado at Clavadelerstrasse 16',
    exclude: [{ x: -1010.5, z: 3165.5, r: 3 }],
    floor: 105.15, storey: 2.85, base: 104.1, colour: C.stoneGrey, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    also: ['w1530749997'],
    modern: true,
    parts: [
      { ring: [[-1020.37, 3152.5], [-1026.47, 3169.22], [-1000.7, 3178.63], [-994.59, 3161.91]], top: 111.15 }
    ],
    roofs: [],
    outline: [[-1020.37, 3152.5], [-1026.47, 3169.22], [-1000.7, 3178.63], [-994.59, 3161.91]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-1026.47, 3169.22], [-1000.7, 3178.63]], s0: 0.5, s1: 26.75, floors: [108], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-994.59, 3161.91], [-1020.37, 3152.5]], s: 13.72, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // The Hubelhütte of 1950 at Rinerhoraweg 4, a mountain restaurant in the Rinerhorn's ski area, under a long saddle
    // roof (ridge 730.2, eaves 728.7; batch 5 of 11/1741/959, 129 m², built as one saddle along its length); the low roofs
    // before its south side (batches 0, 1, 2, 4, 6, 7, at the ground) are its terraces, taken out. Web photographs of the
    // hut (sure: its name on the gable) show weathered grey timber all round, a low roof and a terrace on posts before it;
    // built after them: grey logs from the foot; the front rooms and the terrace: js/bergbeizen.js.
    id: 'w328675087', name: 'the Hubelhütte at Rinerhoraweg 4',
    exclude: [{ x: -997.2, z: 5401.5, r: 3 }, { x: -992.1, z: 5406.8, r: 3 }, { x: -996, z: 5405.9, r: 3 }, { x: -999, z: 5406, r: 3 }, { x: -992, z: 5408.2, r: 3 }, { x: -999, z: 5406.9, r: 3 }, { x: -996.4, z: 5406.8, r: 3 }],
    floor: 717.94, storey: 2.65, base: 716.89, colour: C.greyLogs, shutters: SHUTTERS.none, bay: 1, plinth: 0.35, hand: 'hubel', extra: true,
    timber: { from: 725.89, colour: C.greyLogs },
    parts: [
      { ring: [[-1007.75, 5402.5], [-1006.33, 5396.25], [-986.71, 5400.7], [-988.13, 5406.96]], roof: 0, colour: C.greyLogs, timber: 'all' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1006.78, 728.42, 5395.53, -985.99, 728.42, 5400.25, -986.83, 730.2, 5403.96],
        [-1006.78, 728.42, 5395.53, -986.83, 730.2, 5403.96, -1007.63, 730.2, 5399.24],
        [-987.68, 728.42, 5407.67, -1008.47, 728.42, 5402.96, -1007.63, 730.2, 5399.24],
        [-987.68, 728.42, 5407.67, -1007.63, 730.2, 5399.24, -986.83, 730.2, 5403.96]
      ]
    }],
    outline: [[-1007.75, 5402.5], [-1006.33, 5396.25], [-986.71, 5400.7], [-988.13, 5406.96]],
    doors: [
      { on: [[-988.13, 5406.96], [-986.71, 5400.7]], s: 3.21, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A house without an address in the register on the Clavadelerstrasse under a flat roof (117.7; batch 11 of
    // 11/1742/980, 187 m²) and the small block north-east of it (batch 7, without an OpenStreetMap footprint of its own).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): built like the new
    // houses beside it.
    id: 'w121588146', name: 'the house north-east of the Casa Clavado',
    exclude: [{ x: -990.3, z: 3140.7, r: 3 }, { x: -984.9, z: 3134.3, r: 3 }],
    floor: 106.55, storey: 2.71, base: 105.5, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    modern: true,
    parts: [
      { ring: [[-982.19, 3135.05], [-993.28, 3131.31], [-998.38, 3146.45], [-987.3, 3150.19]], top: 117.67 },
      { ring: [[-983.51, 3136.76], [-983.79, 3136.66], [-983.46, 3135.68], [-987.53, 3134.31], [-986.69, 3131.83], [-982.34, 3133.29]], top: 114.76 }
    ],
    roofs: [],
    outline: [[-982.19, 3135.05], [-982.86, 3134.82], [-982.34, 3133.29], [-986.69, 3131.83], [-987.21, 3133.36], [-993.28, 3131.31], [-998.38, 3146.45], [-987.3, 3150.19]],
    cornice: { out: 0.25, thick: 0.3, colour: [0.55, 0.55, 0.52] },
    balconies: [
      { on: [[-998.38, 3146.45], [-987.3, 3150.19]], s0: 0.5, s1: 11, floors: [109.26, 111.97, 114.68], depth: 1.8, rail: 'glass' },
      { on: [[-987.3, 3150.19], [-982.19, 3135.05]], s0: 0.5, s1: 15.25, floors: [109.26, 111.97, 114.68], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-982.19, 3135.05], [-993.28, 3131.31]], s: 5.85, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 1900 at Clavadelerstrasse 19 (two storeys; the register names 19.1 too) that the survey has as
    // two blocks to 116.6 and 117.3 (batch 5 of 11/1742/980, 134 m²; the notch in its north-west corner filled), each
    // built under a saddle roof with its ridge at the block's top. No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): cream render under a top storey of larch boards, green shutters and timber
    // balconies are guessed after the chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588112', name: 'the house of flats at Clavadelerstrasse 19',
    exclude: [{ x: -960.5, z: 3142.5, r: 3 }],
    floor: 106.65, storey: 2.65, base: 105.6, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 111.95, colour: C.larch },
    parts: [
      { ring: [[-952.11, 3138.15], [-957.27, 3133.62], [-960.11, 3136.86], [-954.95, 3141.39]], roof: 0 },
      { ring: [[-954.95, 3141.39], [-960.11, 3136.86], [-969.03, 3147.01], [-963.88, 3151.54]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-954.91, 113.67, 3142.09, -960.82, 113.67, 3136.9, -959.07, 116.63, 3134.91],
        [-954.91, 113.67, 3142.09, -959.07, 116.63, 3134.91, -953.15, 116.63, 3140.1],
        [-957.31, 113.67, 3132.92, -951.4, 113.67, 3138.11, -953.15, 116.63, 3140.1],
        [-957.31, 113.67, 3132.92, -953.15, 116.63, 3140.1, -959.07, 116.63, 3134.91]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-954.25, 114.52, 3141.35, -963.83, 114.52, 3152.25, -966.78, 117.27, 3149.65],
        [-954.25, 114.52, 3141.35, -966.78, 117.27, 3149.65, -957.2, 117.27, 3138.75],
        [-969.74, 114.52, 3147.05, -960.16, 114.52, 3136.15, -957.2, 117.27, 3138.75],
        [-969.74, 114.52, 3147.05, -957.2, 117.27, 3138.75, -966.78, 117.27, 3149.65]
      ]
    }],
    outline: [[-969.03, 3147.01], [-963.88, 3151.54], [-952.11, 3138.15], [-957.27, 3133.62]],
    balconies: [
      { on: [[-969.03, 3147.01], [-963.88, 3151.54]], s0: 0.5, s1: 6.25, floors: [109.3, 111.95], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-963.88, 3151.54], [-954.95, 3141.39]], s: 6.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-957.59, 3137.4, 117.53]]
  },
  {
    // A house at Clavadelerstrasse 21 (two storeys; the register names 19 too) under a saddle roof (ridge 117.3; batch 9
    // of 11/1742/980, 124 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a top storey of dark logs, brown shutters and timber balconies to the valley are
    // guessed after the chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588127', name: 'the house at Clavadelerstrasse 21',
    exclude: [{ x: -946.5, z: 3154.2, r: 3 }],
    floor: 106.66, storey: 2.65, base: 105.61, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 111.96, colour: C.logs },
    parts: [
      { ring: [[-945.78, 3146.31], [-950.12, 3151.28], [-950.76, 3150.72], [-951.77, 3151.91], [-952.4, 3151.36], [-953.31, 3152.42], [-951.95, 3153.58], [-954.22, 3156.23], [-947.22, 3162.21], [-938.76, 3152.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-942.34, 117.25, 3149.24, -950.8, 117.25, 3159.14, -947.11, 114.85, 3163.61],
        [-947.11, 114.85, 3163.61, -950.8, 117.25, 3159.14, -951.45, 117.25, 3159.9],
        [-951.45, 117.25, 3159.9, -950.8, 117.25, 3159.14, -955.63, 115.09, 3156.34],
        [-955.63, 115.09, 3156.34, -950.8, 117.25, 3159.14, -953.36, 115.09, 3153.69],
        [-952.52, 114.39, 3149.96, -954.72, 114.39, 3152.53, -951.88, 114.72, 3150.5],
        [-954.72, 114.39, 3152.53, -953.36, 115.09, 3153.69, -951.88, 114.72, 3150.5],
        [-950.87, 114.72, 3149.32, -951.88, 114.72, 3150.5, -950.23, 115.05, 3149.87],
        [-951.88, 114.72, 3150.5, -953.36, 115.09, 3153.69, -950.23, 115.05, 3149.87],
        [-953.36, 115.09, 3153.69, -950.8, 117.25, 3159.14, -950.23, 115.05, 3149.87],
        [-950.8, 117.25, 3159.14, -942.34, 117.25, 3149.24, -950.23, 115.05, 3149.87],
        [-950.23, 115.05, 3149.87, -942.34, 117.25, 3149.24, -945.88, 115.08, 3144.9],
        [-945.88, 115.08, 3144.9, -942.34, 117.25, 3149.24, -941.69, 117.25, 3148.48],
        [-941.69, 117.25, 3148.48, -942.34, 117.25, 3149.24, -937.35, 114.86, 3152.19],
        [-942.34, 117.25, 3149.24, -947.11, 114.85, 3163.61, -937.35, 114.86, 3152.19]
      ]
    }],
    outline: [[-945.78, 3146.31], [-950.12, 3151.28], [-950.76, 3150.72], [-951.77, 3151.91], [-952.4, 3151.36], [-953.31, 3152.42], [-951.95, 3153.58], [-954.22, 3156.23], [-947.22, 3162.21], [-938.76, 3152.3]],
    balconies: [
      { on: [[-954.22, 3156.23], [-947.22, 3162.21]], s0: 0.5, s1: 8.5, floors: [109.31, 111.96], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-951.95, 3153.58], [-954.22, 3156.23]], s: 1.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-947.35, 3156.49, 118.15]]
  },
  {
    // A garage of 1930 at Clavadelerstrasse 18.1 under a roof of one pitch (to 112.8; batch 6 of 11/1742/980, 54 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render and a brown
    // door are guessed.
    id: 'w121588110', name: 'the garage at Clavadelerstrasse 18.1',
    exclude: [{ x: -944.7, z: 3182.3, r: 3 }],
    floor: 106.31, storey: 2.65, base: 105.26, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: 108.96,
    parts: [
      { ring: [[-944.38, 3187.53], [-949.95, 3182.1], [-945.07, 3177.09], [-939.49, 3182.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-949.95, 111.37, 3182.1, -944.38, 111.37, 3187.53, -945.07, 112.76, 3177.09],
        [-945.07, 112.76, 3177.09, -944.38, 111.37, 3187.53, -939.49, 112.76, 3182.52]
      ]
    }],
    outline: [[-944.38, 3187.53], [-949.95, 3182.1], [-945.07, 3177.09], [-939.49, 3182.52]],
    doors: [
      { on: [[-939.49, 3182.52], [-945.07, 3177.09]], s: 3.89, w: 2.6, colour: [0.2, 0.1, 0.05], garage: true }
    ]
  },
  {
    // The Stütz Huus at Clavadelerstrasse 23 (two storeys) under a saddle roof (ridge 127.5; batch 14 of 11/1742/980, 145
    // m²). No photograph shows it (Mapillary has no views here; the web search for its name found other houses): white
    // render under storeys of dark logs, green shutters and timber balconies to the valley are guessed after the chalets
    // and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588116', name: 'the Stütz Huus at Clavadelerstrasse 23',
    exclude: [{ x: -928, z: 3127.6, r: 3 }],
    floor: 111.39, storey: 3.3, base: 110.34, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 114.69, colour: C.logs },
    parts: [
      { ring: [[-936.63, 3129.25], [-927.69, 3124.48], [-929.19, 3121.67], [-923.39, 3118.58], [-919.4, 3121.35], [-921.49, 3127.9], [-925.69, 3130.14], [-924.62, 3132.14], [-932.77, 3136.49]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-927.69, 121.79, 3124.48, -928.39, 121.13, 3123.16, -929.01, 121.79, 3125.19],
        [-928.39, 121.13, 3123.16, -938.66, 121.13, 3128.63, -929.01, 121.79, 3125.19],
        [-938.66, 121.13, 3128.63, -934.85, 123.45, 3132.59, -929.01, 121.79, 3125.19],
        [-929.01, 121.79, 3125.19, -934.85, 123.45, 3132.59, -927.23, 123.45, 3128.53],
        [-927.23, 123.45, 3128.53, -934.85, 123.45, 3132.59, -925.52, 122.02, 3131.74],
        [-925.69, 122.61, 3130.14, -924.98, 122.02, 3131.46, -924.37, 122.61, 3129.43],
        [-924.37, 122.61, 3129.43, -924.98, 122.02, 3131.46, -922.59, 121.13, 3132.76],
        [-924.98, 122.02, 3131.46, -925.52, 122.02, 3131.74, -922.59, 121.13, 3132.76],
        [-922.59, 121.13, 3132.76, -925.52, 122.02, 3131.74, -933.39, 121.13, 3138.52],
        [-925.52, 122.02, 3131.74, -934.85, 123.45, 3132.59, -933.39, 121.13, 3138.52],
        [-933.39, 121.13, 3138.52, -934.85, 123.45, 3132.59, -936.17, 123.45, 3133.29],
        [-934.85, 123.45, 3132.59, -938.66, 121.13, 3128.63, -936.17, 123.45, 3133.29],
        [-917.63, 127.46, 3120.75, -919.53, 127.46, 3121.76, -920.25, 124.5, 3128.94],
        [-925.52, 124.5, 3131.74, -924.98, 124.5, 3131.46, -928.34, 127.46, 3126.46],
        [-924.98, 124.5, 3131.46, -920.25, 124.5, 3128.94, -928.34, 127.46, 3126.46],
        [-920.25, 124.5, 3128.94, -919.53, 127.46, 3121.76, -928.34, 127.46, 3126.46],
        [-928.34, 127.46, 3126.46, -919.53, 127.46, 3121.76, -929.01, 126.76, 3125.19],
        [-931.22, 124.5, 3121.05, -929.01, 126.76, 3125.19, -923.29, 124.5, 3116.83],
        [-929.01, 126.76, 3125.19, -919.53, 127.46, 3121.76, -923.29, 124.5, 3116.83],
        [-919.53, 127.46, 3121.76, -917.63, 127.46, 3120.75, -923.29, 124.5, 3116.83]
      ]
    }],
    steps: [
      [-924.98, 122.02, 3131.46, -924.98, 124.5, 3131.46, -925.52, 122.02, 3131.74],
      [-924.98, 124.5, 3131.46, -925.52, 124.5, 3131.74, -925.52, 122.02, 3131.74],
      [-925.52, 122.02, 3131.74, -925.52, 124.5, 3131.74, -927.23, 123.45, 3128.53],
      [-925.52, 124.5, 3131.74, -928.34, 127.46, 3126.46, -927.23, 123.45, 3128.53],
      [-928.34, 127.46, 3126.46, -929.01, 126.76, 3125.19, -927.23, 123.45, 3128.53],
      [-927.23, 123.45, 3128.53, -929.01, 126.76, 3125.19, -929.01, 121.79, 3125.19]
    ],
    outline: [[-936.63, 3129.25], [-927.69, 3124.48], [-929.19, 3121.67], [-923.39, 3118.58], [-919.4, 3121.35], [-921.49, 3127.9], [-925.69, 3130.14], [-924.62, 3132.14], [-932.77, 3136.49]],
    balconies: [
      { on: [[-932.77, 3136.49], [-924.62, 3132.14]], s0: 0.5, s1: 8.5, floors: [114.69, 117.99], depth: 1.3, rail: 'timber' },
      { on: [[-925.69, 3130.14], [-921.49, 3127.9]], s0: 0.5, s1: 4.25, floors: [117.99, 121.29], depth: 1.3, rail: 'timber' },
      { on: [[-936.63, 3129.25], [-932.77, 3136.49]], s0: 0.5, s1: 7.5, floors: [114.69, 117.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-925.69, 3130.14], [-921.49, 3127.9]], s: 2.38, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-921.8, 3121.95, 128.36]]
  },
  {
    // A house of flats of 2015 at Clavadelerstrasse 21a (three storeys) under a flat roof (121.3; batch 3 of 11/1742/980,
    // 187 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render,
    // dark frames and glass balconies to the valley are guessed.
    id: 'w121588125', name: 'the house of flats at Clavadelerstrasse 21a',
    exclude: [{ x: -926.1, z: 3167.5, r: 3 }],
    floor: 106.57, storey: 2.89, base: 105.52, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 118.13, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-930.64, 3171.62], [-935.66, 3166.49], [-926.82, 3157.84], [-916.58, 3168.3], [-922.97, 3177.26]], top: 121.34 }
    ],
    roofs: [],
    outline: [[-930.64, 3171.62], [-935.66, 3166.49], [-926.82, 3157.84], [-916.58, 3168.3], [-922.97, 3177.26]],
    cornice: { out: 0.3, thick: 0.3, colour: [0.11, 0.06, 0.032] },
    balconies: [
      { on: [[-935.66, 3166.49], [-930.64, 3171.62]], s0: 0.5, s1: 6.5, floors: [109.46, 112.35, 115.24, 118.13], depth: 1.8, rail: 'glass' },
      { on: [[-930.64, 3171.62], [-922.97, 3177.26]], s0: 0.5, s1: 9, floors: [109.46, 112.35, 115.24, 118.13], depth: 1.8, rail: 'glass' }
    ],
    doors: [
      { on: [[-926.82, 3157.84], [-935.66, 3166.49]], s: 6.18, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 1994 at Clavadelerstrasse 20 (three storeys) under a saddle roof (ridge 119.0; batch 2 of 11/1742/980,
    // 244 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render
    // under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed.
    id: 'w121588135', name: 'the house at Clavadelerstrasse 20',
    exclude: [{ x: -922.3, z: 3207.3, r: 3 }],
    floor: 103.86, storey: 2.65, base: 102.81, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 111.81, colour: C.larch },
    parts: [
      { ring: [[-916.49, 3203.11], [-924.63, 3197.22], [-926.77, 3200.09], [-927.87, 3199.29], [-929.87, 3202.15], [-930.47, 3201.71], [-934.05, 3206.65], [-929.46, 3209.98], [-930.05, 3210.8], [-925.22, 3214.29], [-924.43, 3213.19], [-920.72, 3215.88], [-919.88, 3214.72], [-916.27, 3217.33], [-910.59, 3209.47], [-917.46, 3204.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-925, 118.18, 3215.69, -924.2, 118.18, 3214.59, -926.65, 119.03, 3214.5],
        [-924.2, 118.18, 3214.59, -926.07, 119.03, 3213.68, -926.65, 119.03, 3214.5],
        [-926.65, 119.03, 3214.5, -926.07, 119.03, 3213.68, -931.45, 117.02, 3211.02],
        [-931.45, 117.02, 3211.02, -926.07, 119.03, 3213.68, -930.85, 117.02, 3210.21],
        [-926.07, 119.03, 3213.68, -917.75, 119.03, 3202.19, -930.85, 117.02, 3210.21],
        [-930.69, 115.08, 3200.31, -935.45, 115.08, 3206.88, -930.11, 115.33, 3200.74],
        [-935.45, 115.08, 3206.88, -930.85, 117.02, 3210.21, -930.11, 115.33, 3200.74],
        [-928.11, 115.31, 3197.89, -930.11, 115.33, 3200.74, -926.98, 115.78, 3198.7],
        [-930.11, 115.33, 3200.74, -930.85, 117.02, 3210.21, -926.98, 115.78, 3198.7],
        [-930.85, 117.02, 3210.21, -917.75, 119.03, 3202.19, -926.98, 115.78, 3198.7],
        [-926.98, 115.78, 3198.7, -917.75, 119.03, 3202.19, -924.84, 115.8, 3195.83],
        [-924.84, 115.8, 3195.83, -917.75, 119.03, 3202.19, -917.16, 119.03, 3201.39],
        [-917.16, 119.03, 3201.39, -917.75, 119.03, 3202.19, -915.11, 117.98, 3202.87],
        [-915.11, 117.98, 3202.87, -917.75, 119.03, 3202.19, -916.08, 117.96, 3204.26],
        [-917.75, 119.03, 3202.19, -926.07, 119.03, 3213.68, -916.08, 117.96, 3204.26],
        [-926.07, 119.03, 3213.68, -924.2, 118.18, 3214.59, -916.08, 117.96, 3204.26],
        [-916.05, 114.42, 3218.72, -909.19, 114.42, 3209.25, -919.65, 116.28, 3216.12],
        [-909.19, 114.42, 3209.25, -916.08, 117.96, 3204.26, -919.65, 116.28, 3216.12],
        [-916.08, 117.96, 3204.26, -924.2, 118.18, 3214.59, -919.65, 116.28, 3216.12],
        [-924.2, 118.18, 3214.59, -920.49, 116.28, 3217.27, -919.65, 116.28, 3216.12]
      ]
    }],
    outline: [[-916.49, 3203.11], [-924.63, 3197.22], [-926.77, 3200.09], [-927.87, 3199.29], [-929.87, 3202.15], [-930.47, 3201.71], [-934.05, 3206.65], [-929.46, 3209.98], [-930.05, 3210.8], [-925.22, 3214.29], [-924.43, 3213.19], [-920.72, 3215.88], [-919.88, 3214.72], [-916.27, 3217.33], [-910.59, 3209.47], [-917.46, 3204.5]],
    balconies: [
      { on: [[-916.27, 3217.33], [-910.59, 3209.47]], s0: 0.5, s1: 3, floors: [106.51], depth: 1.3, rail: 'timber' },
      { on: [[-916.27, 3217.33], [-910.59, 3209.47]], s0: 0.5, s1: 9, floors: [109.16, 111.81], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-930.47, 3201.71], [-934.05, 3206.65]], s: 3.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-922.6, 3210.44, 119.93]]
  },
  {
    // A house of 2003 at Clavadelerstrasse 25 (three storeys) under a saddle roof (ridge 126.7; batch 10 of 11/1742/980,
    // 120 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under a top storey of larch boards and timber balconies to the valley are guessed.
    id: 'w121588157', name: 'the house at Clavadelerstrasse 25',
    exclude: [{ x: -906.2, z: 3134, r: 3 }],
    floor: 114.25, storey: 3.3, base: 113.2, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 120.85, colour: C.larch },
    parts: [
      { ring: [[-899.54, 3130.25], [-907.65, 3126.65], [-912.88, 3138.43], [-902.48, 3141.54]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-901.76, 124.35, 3142.68, -907.85, 124.29, 3140.85, -908.58, 126.65, 3141.43],
        [-907.85, 124.29, 3140.85, -914.2, 124.26, 3138.94, -908.58, 126.65, 3141.43],
        [-902.95, 126.65, 3128.73, -908.16, 126.65, 3140.49, -900.5, 125.01, 3134.98],
        [-908.58, 126.65, 3141.43, -901.65, 124.32, 3142.72, -901.76, 124.35, 3142.68],
        [-901.64, 124.32, 3142.71, -900.5, 125.01, 3134.98, -901.76, 124.35, 3142.68],
        [-901.76, 124.35, 3142.68, -900.5, 125.01, 3134.98, -908.58, 126.65, 3141.43],
        [-900.5, 125.01, 3134.98, -908.16, 126.65, 3140.49, -908.58, 126.65, 3141.43],
        [-908.58, 126.65, 3141.43, -908.16, 126.65, 3140.49, -914.2, 124.26, 3138.94],
        [-914.2, 124.26, 3138.94, -908.16, 126.65, 3140.49, -908.16, 124.26, 3125.33],
        [-908.16, 126.65, 3140.49, -902.95, 126.65, 3128.73, -908.16, 124.26, 3125.33],
        [-908.16, 124.26, 3125.33, -902.95, 126.65, 3128.73, -902.54, 126.65, 3127.82],
        [-902.95, 126.65, 3128.73, -900.5, 125.01, 3134.98, -902.54, 126.65, 3127.82],
        [-902.54, 126.65, 3127.82, -900.5, 125.01, 3134.98, -898.22, 125.02, 3129.73]
      ]
    }],
    outline: [[-899.54, 3130.25], [-907.65, 3126.65], [-912.88, 3138.43], [-902.48, 3141.54]],
    balconies: [
      { on: [[-912.88, 3138.43], [-902.48, 3141.54]], s0: 0.5, s1: 10.25, floors: [117.55, 120.85], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-912.88, 3138.43], [-902.48, 3141.54]], s: 5.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-905.64, 3137.03, 127.55]]
  },
  {
    // A house of flats of 2019 at Clavadelerstrasse 27 (two storeys) under saddle roofs (ridges 125.8 and 130.6; batches
    // 13, 8 and 1 of 11/1742/980) over the walls between them (batch 12); the slab at the ground before it (batches 0 and
    // 4, 246 m²) is its garage under the forecourt, taken out. No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): white render under larch boards, dark frames and glass balconies are guessed. Its
    // outline is OpenStreetMap's footprint 0.8 m in (its notch on the north between the roofs closed), under the roofs of
    // all four batches (the survey's walls close round only part of them).
    id: 'w121588119', name: 'the house of flats at Clavadelerstrasse 27',
    exclude: [{ x: -892.2, z: 3146.9, r: 3 }, { x: -874.8, z: 3156.7, r: 3 }, { x: -881.2, z: 3152.1, r: 3 }, { x: -886.6, z: 3147.3, r: 3 }, { x: -887.2, z: 3160.9, r: 3 }],
    floor: 116.64, storey: 3.3, base: 115.59, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: 119.94, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-886.3, 3142.9], [-888.6, 3143], [-889.9, 3142.4], [-892.18, 3141.02], [-897.49, 3149.16], [-890.95, 3153.39], [-891.54, 3154.19], [-878.44, 3162.6], [-870.61, 3150.44], [-885.22, 3141.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-896.09, 124.7, 3147.71, -892, 125.84, 3146.64, -892.75, 124.7, 3142.48],
        [-886.08, 123.33, 3143.53, -892.16, 124.3, 3141.57, -886.62, 123.93, 3144.38],
        [-886.62, 123.93, 3144.38, -892.16, 124.3, 3141.57, -886.95, 124.3, 3144.9],
        [-892.16, 124.3, 3141.57, -892.75, 124.7, 3142.48, -886.95, 124.3, 3144.9],
        [-892.75, 124.7, 3142.48, -892, 125.84, 3146.64, -886.95, 124.3, 3144.9],
        [-886.95, 124.3, 3144.9, -892, 125.84, 3146.64, -889.21, 125.84, 3148.43],
        [-889.21, 125.84, 3148.43, -892, 125.84, 3146.64, -889.6, 125.57, 3149.04],
        [-889.6, 125.57, 3149.04, -892, 125.84, 3146.64, -889.66, 125.53, 3149.13],
        [-892, 125.84, 3146.64, -896.09, 124.7, 3147.71, -889.66, 125.53, 3149.13],
        [-896.09, 124.7, 3147.71, -896.68, 124.3, 3148.62, -889.66, 125.53, 3149.13],
        [-888.37, 125.53, 3149.94, -889.66, 125.53, 3149.13, -889.31, 124.89, 3151.44],
        [-889.31, 124.89, 3151.44, -889.66, 125.53, 3149.13, -890.16, 124.3, 3152.79],
        [-889.66, 125.53, 3149.13, -896.68, 124.3, 3148.62, -890.16, 124.3, 3152.79],
        [-890.16, 124.3, 3152.79, -896.68, 124.3, 3148.62, -890.49, 123.93, 3153.31],
        [-890.49, 123.93, 3153.31, -896.68, 124.3, 3148.62, -891.03, 123.33, 3154.16],
        [-891.03, 123.33, 3154.16, -896.68, 124.3, 3148.62, -898.39, 123.33, 3149.44],
        [-898.39, 123.33, 3149.44, -896.68, 124.3, 3148.62, -897.52, 124.3, 3148.08],
        [-896.68, 124.3, 3148.62, -896.09, 124.7, 3147.71, -897.52, 124.3, 3148.08],
        [-897.52, 124.3, 3148.08, -896.09, 124.7, 3147.71, -893, 124.3, 3141.03],
        [-896.09, 124.7, 3147.71, -892.75, 124.7, 3142.48, -893, 124.3, 3141.03],
        [-892.75, 124.7, 3142.48, -892.16, 124.3, 3141.57, -893, 124.3, 3141.03],
        [-893, 124.3, 3141.03, -892.16, 124.3, 3141.57, -892.13, 123.33, 3139.66],
        [-892.16, 124.3, 3141.57, -886.08, 123.33, 3143.53, -892.13, 123.33, 3139.66],
        [-878.59, 127.92, 3162.23, -877.74, 127.92, 3162.76, -878.52, 127.95, 3162.12],
        [-878.52, 127.95, 3162.12, -877.74, 127.92, 3162.76, -878.19, 128.11, 3161.59],
        [-878.19, 128.11, 3161.59, -877.74, 127.92, 3162.76, -878.06, 128.17, 3161.38],
        [-878.06, 128.17, 3161.38, -877.74, 127.92, 3162.76, -878, 128.2, 3161.3],
        [-877.74, 127.92, 3162.76, -874.12, 129.61, 3157.02, -878, 128.2, 3161.3],
        [-874.12, 129.61, 3157.02, -874.97, 129.61, 3156.49, -878, 128.2, 3161.3],
        [-878, 128.2, 3161.3, -874.97, 129.61, 3156.49, -879.35, 129.61, 3153.73],
        [-879.35, 129.61, 3153.73, -874.97, 129.61, 3156.49, -871.93, 128.2, 3151.67],
        [-874.97, 129.61, 3156.49, -874.12, 129.61, 3157.02, -871.93, 128.2, 3151.67],
        [-874.12, 129.61, 3157.02, -870.5, 127.93, 3151.27, -871.93, 128.2, 3151.67],
        [-871.93, 128.2, 3151.67, -870.5, 127.93, 3151.27, -871.88, 128.17, 3151.59],
        [-871.88, 128.17, 3151.59, -870.5, 127.93, 3151.27, -871.75, 128.11, 3151.38],
        [-870.5, 127.93, 3151.27, -871.34, 127.92, 3150.74, -871.75, 128.11, 3151.38],
        [-873.38, 128.2, 3153.98, -872.02, 127.93, 3153.68, -872.64, 128.2, 3152.79],
        [-872.64, 128.2, 3152.79, -872.02, 127.93, 3153.68, -871.93, 128.2, 3151.67],
        [-872.02, 127.93, 3153.68, -870.5, 127.93, 3151.27, -871.93, 128.2, 3151.67],
        [-870.5, 127.93, 3151.27, -869.82, 127.93, 3150.19, -871.93, 128.2, 3151.67],
        [-871.93, 128.2, 3151.67, -878.66, 130.6, 3145.8, -879.35, 129.61, 3153.73],
        [-878.66, 130.6, 3145.8, -886.22, 130.6, 3157.79, -879.35, 129.61, 3153.73],
        [-879.35, 129.61, 3153.73, -886.22, 130.6, 3157.79, -878, 128.2, 3161.3],
        [-876.41, 128.2, 3158.78, -877.2, 128.2, 3160.02, -876.14, 127.93, 3160.22],
        [-877.2, 128.2, 3160.02, -878, 128.2, 3161.3, -876.14, 127.93, 3160.22],
        [-876.14, 127.93, 3160.22, -878, 128.2, 3161.3, -877.74, 127.93, 3162.76],
        [-877.74, 127.93, 3162.76, -878, 128.2, 3161.3, -878.45, 127.93, 3163.87],
        [-878.45, 127.93, 3163.87, -878, 128.2, 3161.3, -886.75, 130.6, 3158.63],
        [-878, 128.2, 3161.3, -886.22, 130.6, 3157.79, -886.75, 130.6, 3158.63],
        [-886.75, 130.6, 3158.63, -886.22, 130.6, 3157.79, -892.68, 128.39, 3154.9],
        [-888.76, 128.7, 3150.56, -889.75, 128.39, 3150.26, -889.31, 128.7, 3151.44],
        [-889.31, 128.7, 3151.44, -889.75, 128.39, 3150.26, -889.7, 128.7, 3152.05],
        [-889.75, 128.39, 3150.26, -892.68, 128.39, 3154.9, -889.7, 128.7, 3152.05],
        [-892.68, 128.39, 3154.9, -886.22, 130.6, 3157.79, -889.7, 128.7, 3152.05],
        [-889.7, 128.7, 3152.05, -886.22, 130.6, 3157.79, -888.42, 128.99, 3151.72],
        [-888.42, 128.99, 3151.72, -886.22, 130.6, 3157.79, -886.23, 129.48, 3151.15],
        [-886.23, 129.48, 3151.15, -886.22, 130.6, 3157.79, -886.22, 129.48, 3151.14],
        [-886.22, 129.48, 3151.14, -886.22, 130.6, 3157.79, -883.27, 130.24, 3150.96],
        [-886.22, 130.6, 3157.79, -878.66, 130.6, 3145.8, -883.27, 130.24, 3150.96],
        [-883.27, 130.24, 3150.96, -878.66, 130.6, 3145.8, -882.86, 130.24, 3150.33],
        [-882.86, 130.24, 3150.33, -878.66, 130.6, 3145.8, -883.95, 129.48, 3147.55],
        [-883.95, 129.48, 3147.55, -878.66, 130.6, 3145.8, -884.5, 128.84, 3144.6],
        [-884.5, 128.84, 3144.6, -878.66, 130.6, 3145.8, -884.54, 128.79, 3144.41],
        [-885.85, 128.24, 3143.17, -885.02, 128.24, 3141.87, -886.21, 127.93, 3141.91],
        [-886.21, 127.93, 3141.91, -885.02, 128.24, 3141.87, -885.28, 127.93, 3140.44],
        [-885.28, 127.93, 3140.44, -885.02, 128.24, 3141.87, -878.13, 130.6, 3144.95],
        [-885.02, 128.24, 3141.87, -885.01, 128.24, 3141.88, -878.13, 130.6, 3144.95],
        [-885.01, 128.24, 3141.88, -884.72, 128.58, 3143.45, -878.13, 130.6, 3144.95],
        [-884.72, 128.59, 3143.45, -884.57, 128.76, 3144.27, -878.13, 130.6, 3144.95],
        [-884.57, 128.76, 3144.27, -884.56, 128.77, 3144.31, -878.13, 130.6, 3144.95],
        [-884.56, 128.77, 3144.31, -884.54, 128.79, 3144.41, -878.13, 130.6, 3144.95],
        [-884.54, 128.79, 3144.41, -878.66, 130.6, 3145.8, -878.13, 130.6, 3144.95],
        [-878.66, 130.6, 3145.8, -871.93, 128.2, 3151.67, -878.13, 130.6, 3144.95],
        [-871.93, 128.2, 3151.67, -869.82, 127.93, 3150.19, -878.13, 130.6, 3144.95],
        [-887.29, 131.28, 3145.42, -887.77, 131.67, 3146.17, -887.26, 132.21, 3147.95],
        [-887.77, 131.67, 3146.17, -889.09, 131.67, 3148.25, -887.26, 132.21, 3147.95],
        [-889.09, 131.67, 3148.25, -889.57, 131.28, 3149, -887.26, 132.21, 3147.95],
        [-882.63, 132.21, 3150.92, -883.06, 132.21, 3150.64, -883.27, 132.04, 3150.96],
        [-883.27, 132.04, 3150.96, -883.06, 132.21, 3150.64, -886.22, 131.28, 3151.14],
        [-883.06, 132.21, 3150.64, -887.26, 132.21, 3147.95, -886.22, 131.28, 3151.14],
        [-887.26, 132.21, 3147.95, -889.57, 131.28, 3149, -886.22, 131.28, 3151.14],
        [-886.85, 130.92, 3152.2, -886.23, 131.28, 3151.15, -888.42, 130.79, 3151.72],
        [-886.23, 131.28, 3151.15, -889.57, 131.28, 3149, -888.42, 130.79, 3151.72],
        [-891.1, 129.73, 3154.28, -889.7, 130.51, 3152.05, -891.95, 129.73, 3153.75],
        [-891.95, 129.73, 3153.75, -889.7, 130.51, 3152.05, -889.75, 130.94, 3150.26],
        [-889.7, 130.51, 3152.05, -888.42, 130.79, 3151.72, -889.75, 130.94, 3150.26],
        [-888.42, 130.79, 3151.72, -889.57, 131.28, 3149, -889.75, 130.94, 3150.26],
        [-889.75, 130.94, 3150.26, -889.57, 131.28, 3149, -891.04, 130.94, 3149.44],
        [-891.04, 130.94, 3149.44, -889.57, 131.28, 3149, -890.42, 131.28, 3148.46],
        [-889.57, 131.28, 3149, -889.09, 131.67, 3148.25, -890.42, 131.28, 3148.46],
        [-889.09, 131.67, 3148.25, -887.77, 131.67, 3146.17, -890.42, 131.28, 3148.46],
        [-890.42, 131.28, 3148.46, -887.77, 131.67, 3146.17, -888.13, 131.28, 3144.88],
        [-887.77, 131.67, 3146.17, -887.29, 131.28, 3145.42, -888.13, 131.28, 3144.88],
        [-881.22, 130.01, 3144.18, -881.68, 129.73, 3142.74, -884.97, 130.02, 3141.82],
        [-881.68, 129.73, 3142.74, -885.28, 129.73, 3140.44, -884.97, 130.02, 3141.82],
        [-884.97, 130.02, 3141.82, -885.28, 129.73, 3140.44, -885.01, 130.04, 3141.88],
        [-885.28, 129.73, 3140.44, -888.13, 131.28, 3144.88, -885.01, 130.04, 3141.88],
        [-885.01, 130.04, 3141.88, -888.13, 131.28, 3144.88, -884.72, 130.39, 3143.45],
        [-888.13, 131.28, 3144.88, -887.29, 131.28, 3145.42, -884.72, 130.39, 3143.45],
        [-884.52, 130.52, 3144.12, -884.72, 130.39, 3143.45, -884.54, 130.6, 3144.41],
        [-884.72, 130.39, 3143.45, -887.29, 131.28, 3145.42, -884.54, 130.6, 3144.41],
        [-884.54, 130.6, 3144.41, -887.29, 131.28, 3145.42, -883.95, 131.28, 3147.55],
        [-887.29, 131.28, 3145.42, -887.26, 132.21, 3147.95, -883.95, 131.28, 3147.55],
        [-887.26, 132.21, 3147.95, -883.06, 132.21, 3150.64, -883.95, 131.28, 3147.55],
        [-883.95, 131.28, 3147.55, -883.06, 132.21, 3150.64, -882.86, 132.04, 3150.33],
        [-883.06, 132.21, 3150.64, -882.63, 132.21, 3150.92, -882.86, 132.04, 3150.33],
        [-886.22, 131.28, 3151.14, -889.57, 131.28, 3149, -886.23, 131.28, 3151.15]
      ]
    }],
    steps: [
      [-871.93, 128.2, 3151.67, -874.97, 129.61, 3156.49, -872.64, 128.2, 3152.79],
      [-878, 128.2, 3161.3, -877.2, 128.2, 3160.02, -875.03, 129.58, 3156.59],
      [-884.72, 128.58, 3143.45, -884.72, 128.59, 3143.45, -878.13, 130.6, 3144.95],
      [-888.42, 128.99, 3151.72, -886.85, 129.49, 3152.2, -886.85, 129.12, 3152.2],
      [-886.85, 129.49, 3152.2, -886.23, 129.48, 3151.15, -886.85, 129.12, 3152.2],
      [-884.52, 128.75, 3144.12, -884.72, 128.59, 3143.45, -884.52, 128.72, 3144.12],
      [-883.06, 132.21, 3150.64, -883.27, 132.04, 3150.96, -882.86, 132.04, 3150.33]
    ],
    outline: [[-886.3, 3142.9], [-888.6, 3143], [-889.9, 3142.4], [-892.18, 3141.02], [-897.49, 3149.16], [-890.95, 3153.39], [-891.54, 3154.19], [-878.44, 3162.6], [-870.61, 3150.44], [-885.22, 3141.13]],
    balconies: [
      { on: [[-897.49, 3149.16], [-890.95, 3153.39]], s0: 0.5, s1: 7.25, floors: [119.94], depth: 1.6, rail: 'glass' },
      { on: [[-891.54, 3154.19], [-878.44, 3162.6]], s0: 0.5, s1: 15, floors: [119.94, 123.24], depth: 1.6, rail: 'glass' },
      { on: [[-891.54, 3154.19], [-878.44, 3162.6]], s0: 1.5, s1: 12.25, floors: [126.54], depth: 1.6, rail: 'glass' },
      { on: [[-878.44, 3162.6], [-870.61, 3150.44]], s0: 0.5, s1: 13.75, floors: [119.94, 123.24], depth: 1.6, rail: 'glass' },
      { on: [[-878.44, 3162.6], [-870.61, 3150.44]], s0: 4.75, s1: 9.25, floors: [126.54], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-878.44, 3162.6], [-870.61, 3150.44]], s: 7.23, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of flats of 1900 at Clavadelerstrasse 22 (three storeys) under a saddle roof (ridge 112.7; batch 1 of
    // 11/1742/979, 212 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of dark logs, green shutters and timber balconies to the valley are guessed after
    // the chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121588174', name: 'the house of flats at Clavadelerstrasse 22',
    exclude: [{ x: -878.9, z: 3239.7, r: 3 }],
    floor: 96.4, storey: 3.12, base: 95.35, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 105.76, colour: C.logs },
    parts: [
      { ring: [[-874.45, 3235.51], [-882.61, 3231.24], [-884.12, 3234.04], [-885.75, 3233.18], [-890.16, 3241.61], [-881.11, 3246.34], [-880.58, 3245.33], [-876.44, 3247.49], [-875.45, 3245.97], [-871.4, 3248.09], [-867.53, 3240.69], [-875.1, 3236.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-881.62, 112.65, 3247.77, -880.39, 112.65, 3245.43, -892.19, 108.75, 3242.24],
        [-886.38, 108.75, 3231.15, -892.19, 108.75, 3242.24, -884.74, 109.36, 3232.02],
        [-892.19, 108.75, 3242.24, -880.39, 112.65, 3245.43, -884.74, 109.36, 3232.02],
        [-880.39, 112.65, 3245.43, -875.04, 112.65, 3235.21, -884.74, 109.36, 3232.02],
        [-884.74, 109.36, 3232.02, -875.04, 112.65, 3235.21, -883.23, 109.37, 3229.23],
        [-883.23, 109.37, 3229.23, -875.04, 112.65, 3235.21, -874.34, 112.65, 3233.88],
        [-872.42, 111.86, 3234.88, -874.34, 112.65, 3233.88, -873.07, 111.86, 3236.1],
        [-874.34, 112.65, 3233.88, -875.04, 112.65, 3235.21, -873.07, 111.86, 3236.1],
        [-875.04, 112.65, 3235.21, -880.39, 112.65, 3245.43, -873.07, 111.86, 3236.1],
        [-870.77, 108.75, 3250.12, -865.5, 108.75, 3240.06, -874.93, 110.47, 3247.94],
        [-865.5, 108.75, 3240.06, -873.07, 111.86, 3236.1, -874.93, 110.47, 3247.94],
        [-873.07, 111.86, 3236.1, -880.39, 112.65, 3245.43, -874.93, 110.47, 3247.94],
        [-875.92, 110.53, 3249.46, -874.93, 110.47, 3247.94, -879.94, 112.18, 3247.35],
        [-874.93, 110.47, 3247.94, -880.39, 112.65, 3245.43, -879.94, 112.18, 3247.35],
        [-880.39, 112.65, 3245.43, -881.62, 112.65, 3247.77, -879.94, 112.18, 3247.35],
        [-879.94, 112.18, 3247.35, -881.62, 112.65, 3247.77, -880.48, 112.18, 3248.37]
      ]
    }],
    outline: [[-874.45, 3235.51], [-882.61, 3231.24], [-884.12, 3234.04], [-885.75, 3233.18], [-890.16, 3241.61], [-881.11, 3246.34], [-880.58, 3245.33], [-876.44, 3247.49], [-875.45, 3245.97], [-871.4, 3248.09], [-867.53, 3240.69], [-875.1, 3236.73]],
    balconies: [
      { on: [[-890.16, 3241.61], [-881.11, 3246.34]], s0: 0.5, s1: 9.5, floors: [99.52, 102.64, 105.76], depth: 1.3, rail: 'timber' },
      { on: [[-890.16, 3241.61], [-881.11, 3246.34]], s0: 6.5, s1: 9.5, floors: [108.88], depth: 1.3, rail: 'timber' },
      { on: [[-880.58, 3245.33], [-876.44, 3247.49]], s0: 0.5, s1: 4, floors: [99.52, 102.64, 105.76], depth: 1.3, rail: 'timber' },
      { on: [[-880.58, 3245.33], [-876.44, 3247.49]], s0: 0.5, s1: 3.75, floors: [108.88], depth: 1.3, rail: 'timber' },
      { on: [[-875.45, 3245.97], [-871.4, 3248.09]], s0: 0.5, s1: 4, floors: [99.52, 102.64, 105.76], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-874.45, 3235.51], [-882.61, 3231.24]], s: 4.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-878.27, 3243.33, 113.55]]
  },
  {
    // Haus Christina at Clavadelerstrasse 29 (four storeys) under a saddle roof (ridge 124.3; batch 15 of 11/1742/980, 248
    // m²). No photograph shows it (Mapillary has no views here; the web search for its name found other houses): cream
    // render under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after the
    // chalets and houses of Clavadel on the Clavadelerstrasse (about 1660 m).
    id: 'w121575228', name: 'Haus Christina at Clavadelerstrasse 29',
    exclude: [{ x: -867.7, z: 3192, r: 3 }],
    floor: 109.06, storey: 2.91, base: 108.01, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 117.79, colour: C.larch },
    parts: [
      { ring: [[-865.67, 3203.01], [-856.68, 3190.75], [-869.84, 3181.11], [-878.83, 3193.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-872.3, 124.32, 3198.15, -863.31, 124.32, 3185.89, -870.17, 120.45, 3179.01],
        [-870.17, 120.45, 3179.01, -863.31, 124.32, 3185.89, -862.43, 124.32, 3184.68],
        [-862.43, 124.32, 3184.68, -863.31, 124.32, 3185.89, -854.59, 120.64, 3190.43],
        [-863.31, 124.32, 3185.89, -872.3, 124.32, 3198.15, -854.59, 120.64, 3190.43],
        [-854.59, 120.64, 3190.43, -872.3, 124.32, 3198.15, -865.35, 120.64, 3205.11],
        [-865.35, 120.64, 3205.11, -872.3, 124.32, 3198.15, -873.19, 124.32, 3199.36],
        [-873.19, 124.32, 3199.36, -872.3, 124.32, 3198.15, -880.93, 120.45, 3193.69],
        [-872.3, 124.32, 3198.15, -870.17, 120.45, 3179.01, -880.93, 120.45, 3193.69]
      ]
    }],
    outline: [[-865.67, 3203.01], [-856.68, 3190.75], [-869.84, 3181.11], [-878.83, 3193.37]],
    balconies: [
      { on: [[-878.83, 3193.37], [-865.67, 3203.01]], s0: 0.5, s1: 15.75, floors: [111.97, 114.88, 117.79], depth: 1.3, rail: 'timber' },
      { on: [[-878.83, 3193.37], [-865.67, 3203.01]], s0: 5.25, s1: 11, floors: [120.7], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-869.84, 3181.11], [-878.83, 3193.37]], s: 7.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-866.92, 3189.29, 125.22]]
  },
  {
    // Chalet Biäsch at Clavadelerstrasse 31 (four storeys) under a saddle roof (ridge 116.8; batch 0 of 11/1742/979, 98
    // m²). Two photographs of a holiday-rental listing found by the web search for its name (fairly sure: the chalet on
    // the slope by the road, its size) show a white rendered ground floor under storeys of dark logs, a balcony to the
    // valley and a saddle roof; built after them.
    id: 'w121588101', name: 'Chalet Biäsch at Clavadelerstrasse 31',
    exclude: [{ x: -860.5, z: 3215.4, r: 3 }],
    floor: 102.82, storey: 2.65, base: 101.77, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 108.12, colour: C.logs },
    parts: [
      { ring: [[-854.84, 3220.12], [-854.2, 3211.63], [-866.71, 3210.68], [-866.98, 3214.17], [-865.27, 3214.3], [-865.65, 3219.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-859.51, 116.8, 3209.72, -859.62, 116.8, 3211.22, -852.59, 113.15, 3210.25],
        [-852.59, 113.15, 3210.25, -859.62, 116.8, 3211.22, -853.46, 113.15, 3221.73],
        [-859.62, 116.8, 3211.22, -860.26, 116.79, 3219.71, -853.46, 113.15, 3221.73],
        [-853.46, 113.15, 3221.73, -860.26, 116.79, 3219.71, -860.38, 116.79, 3221.2],
        [-860.38, 116.79, 3221.2, -860.26, 116.79, 3219.71, -867.26, 113.58, 3220.68],
        [-867.26, 113.58, 3220.68, -860.26, 116.79, 3219.71, -866.88, 113.58, 3215.69],
        [-860.26, 116.79, 3219.71, -859.62, 116.8, 3211.22, -866.88, 113.58, 3215.69],
        [-868.59, 112.79, 3215.56, -866.88, 113.58, 3215.69, -868.1, 112.79, 3209.07],
        [-866.88, 113.58, 3215.69, -859.62, 116.8, 3211.22, -868.1, 112.79, 3209.07],
        [-859.62, 116.8, 3211.22, -859.51, 116.8, 3209.72, -868.1, 112.79, 3209.07]
      ]
    }],
    outline: [[-854.84, 3220.12], [-854.2, 3211.63], [-866.71, 3210.68], [-866.98, 3214.17], [-865.27, 3214.3], [-865.65, 3219.3]],
    balconies: [
      { on: [[-865.65, 3219.3], [-854.84, 3220.12]], s0: 0.5, s1: 10.25, floors: [105.47, 108.12, 110.77], depth: 1.3, rail: 'timber' },
      { on: [[-865.65, 3219.3], [-854.84, 3220.12]], s0: 3.5, s1: 7, floors: [113.42], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-865.65, 3219.3], [-854.84, 3220.12]], s: 5.42, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-860.71, 3213.67, 117.7]]
  },
  {
    // A shed in no list of the round (OpenStreetMap's w532042375, 49 m²) under a saddle roof (ridge −9.6; batch 2 of
    // 11/1736/976). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot are guessed.
    id: 'w532042375', name: 'the shed north-east of Junkerbodenstrasse 9',
    exclude: [{ x: -1977.4, z: 3633.3, r: 3 }],
    floor: -16.75, storey: 2.87, base: -17.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -13.88, colour: C.barn },
    winUpTo: -13.88,
    parts: [
      { ring: [[-1977.27, 3636.88], [-1973.92, 3632.67], [-1977.56, 3629.78], [-1980.9, 3633.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1974.86, -9.58, 3635.45, -1975.64, -9.58, 3634.83, -1977.11, -11.02, 3638.28],
        [-1975.64, -9.58, 3634.83, -1979.27, -9.58, 3631.94, -1977.11, -11.02, 3638.28],
        [-1977.11, -11.02, 3638.28, -1979.27, -9.58, 3631.94, -1982.31, -11.02, 3634.15],
        [-1982.31, -11.02, 3634.15, -1979.27, -9.58, 3631.94, -1980.06, -9.58, 3631.32],
        [-1980.06, -9.58, 3631.32, -1979.27, -9.58, 3631.94, -1977.72, -11.05, 3628.38],
        [-1977.72, -11.05, 3628.38, -1979.27, -9.58, 3631.94, -1972.52, -11.05, 3632.51],
        [-1979.27, -9.58, 3631.94, -1975.64, -9.58, 3634.83, -1972.52, -11.05, 3632.51],
        [-1975.64, -9.58, 3634.83, -1974.86, -9.58, 3635.45, -1972.52, -11.05, 3632.51]
      ]
    }],
    outline: [[-1977.27, 3636.88], [-1973.92, 3632.67], [-1977.56, 3629.78], [-1980.9, 3633.99]],
    doors: [
      { on: [[-1977.56, 3629.78], [-1980.9, 3633.99]], s: 2.69, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut in no list of the round (OpenStreetMap's w117138601, 22 m²) under a saddle roof (to 285.0; batch 1 of
    // 11/1736/966). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered
    // grey boards over a stone foot are guessed.
    id: 'w117138601', name: 'the shed east of Waldalpaweg 18',
    exclude: [{ x: -1915.8, z: 4693.1, r: 3 }],
    floor: 278.13, storey: 2.93, base: 277.08, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 281.06, colour: C.greyLogs },
    winUpTo: 281.06,
    parts: [
      { ring: [[-1914.04, 4691.69], [-1916.69, 4691.06], [-1917.54, 4694.64], [-1914.89, 4695.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1917.16, 284.99, 4693.04, -1914.51, 284.99, 4693.66, -1913.14, 284.1, 4691.13],
        [-1913.14, 284.1, 4691.13, -1914.51, 284.99, 4693.66, -1913.78, 284.99, 4693.84],
        [-1913.78, 284.99, 4693.84, -1914.51, 284.99, 4693.66, -1914.34, 284.1, 4696.17],
        [-1914.51, 284.99, 4693.66, -1917.16, 284.99, 4693.04, -1914.34, 284.1, 4696.17],
        [-1914.34, 284.1, 4696.17, -1917.16, 284.99, 4693.04, -1918.44, 284.1, 4695.19],
        [-1918.44, 284.1, 4695.19, -1917.16, 284.99, 4693.04, -1917.89, 284.99, 4692.86],
        [-1917.89, 284.99, 4692.86, -1917.16, 284.99, 4693.04, -1917.25, 284.1, 4690.15],
        [-1917.16, 284.99, 4693.04, -1913.14, 284.1, 4691.13, -1917.25, 284.1, 4690.15]
      ]
    }],
    outline: [[-1914.04, 4691.69], [-1916.69, 4691.06], [-1917.54, 4694.64], [-1914.89, 4695.26]],
    doors: [
      { on: [[-1914.89, 4695.26], [-1914.04, 4691.69]], s: 1.83, w: 2.77, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed in no list of the round (OpenStreetMap's w1530838204) under a saddle roof (to 279.9; batch 0 of 11/1736/967).
    // No photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered grey boards
    // over a stone foot are guessed; a plank door on its south-west side.
    id: 'w1530838204', name: 'the shed by the alp hut Waldalpen',
    exclude: [{ x: -1912.7, z: 4606.9, r: 3 }],
    floor: 272.72, storey: 2.89, base: 271.67, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 275.61, colour: C.greyLogs },
    winUpTo: 275.61,
    parts: [
      { ring: [[-1910.75, 4606.04], [-1911.8, 4608.53], [-1914.55, 4607.38], [-1913.5, 4604.89]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1913.96, 279.88, 4604.69, -1915.2, 278.66, 4607.65, -1913.5, 279.88, 4604.89],
        [-1913.5, 279.88, 4604.89, -1915.2, 278.66, 4607.65, -1910.75, 279.88, 4606.04],
        [-1915.2, 278.66, 4607.65, -1911.53, 278.66, 4609.19, -1910.75, 279.88, 4606.04],
        [-1910.75, 279.88, 4606.04, -1911.53, 278.66, 4609.19, -1910.29, 279.88, 4606.23]
      ]
    }],
    outline: [[-1910.75, 4606.04], [-1911.8, 4608.53], [-1914.55, 4607.38], [-1913.5, 4604.89]],
    doors: [
      { on: [[-1911.8, 4608.53], [-1914.55, 4607.38]], s: 1.49, w: 0.9, colour: [0.16, 0.085, 0.045] }
    ]
  },
  {
    // A barn in no list of the round (OpenStreetMap's w121588159, 43 m²) under a saddle roof (to 94.5; batch 5 of
    // 11/1741/980). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot are guessed.
    id: 'w121588159', name: 'the barn south-west of Clavadelerstrasse 12',
    exclude: [{ x: -1135.9, z: 3187.1, r: 3 }],
    floor: 85.59, storey: 2.65, base: 84.54, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 88.24, colour: C.barn },
    winUpTo: 88.24,
    parts: [
      { ring: [[-1133.67, 3190.04], [-1133.55, 3184.36], [-1138.26, 3184.26], [-1138.38, 3189.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-1136.19, 94.55, 3189.98, -1136.07, 94.55, 3184.3, -1139.24, 93.22, 3183.23],
        [-1139.24, 93.22, 3183.23, -1136.07, 94.55, 3184.3, -1136.05, 94.55, 3183.3],
        [-1136.05, 94.55, 3183.3, -1136.07, 94.55, 3184.3, -1132.53, 93.16, 3183.38],
        [-1136.07, 94.55, 3184.3, -1136.19, 94.55, 3189.98, -1132.53, 93.16, 3183.38],
        [-1132.53, 93.16, 3183.38, -1136.19, 94.55, 3189.98, -1132.69, 93.16, 3191.06],
        [-1132.69, 93.16, 3191.06, -1136.19, 94.55, 3189.98, -1136.22, 94.55, 3190.99],
        [-1136.22, 94.55, 3190.99, -1136.19, 94.55, 3189.98, -1139.4, 93.22, 3190.92],
        [-1136.19, 94.55, 3189.98, -1139.24, 93.22, 3183.23, -1139.4, 93.22, 3190.92]
      ]
    }],
    outline: [[-1133.67, 3190.04], [-1133.55, 3184.36], [-1138.26, 3184.26], [-1138.38, 3189.94]],
    doors: [
      { on: [[-1133.55, 3184.36], [-1138.26, 3184.26]], s: 2.36, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed in no list of the round (OpenStreetMap's w328675088, 48 m²) under a saddle roof (to 732.0; batch 3 of
    // 11/1741/959). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): weathered
    // grey boards over a stone foot are guessed.
    id: 'w328675088', name: 'the shed east of the Hubelhütte',
    exclude: [{ x: -969.6, z: 5403.2, r: 3 }],
    floor: 722.86, storey: 2.65, base: 721.81, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 725.51, colour: C.greyLogs },
    winUpTo: 725.51,
    parts: [
      { ring: [[-966.37, 5405.39], [-966.79, 5400.55], [-972.81, 5401.07], [-972.38, 5405.91]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-972.6, 731.98, 5403.43, -966.59, 731.98, 5402.9, -966.34, 730.46, 5400],
        [-966.34, 730.46, 5400, -966.59, 731.98, 5402.9, -966.09, 731.98, 5402.86],
        [-966.09, 731.98, 5402.86, -966.59, 731.98, 5402.9, -965.83, 730.46, 5405.84],
        [-966.59, 731.98, 5402.9, -972.6, 731.98, 5403.43, -965.83, 730.46, 5405.84],
        [-965.83, 730.46, 5405.84, -972.6, 731.98, 5403.43, -972.84, 730.46, 5406.45],
        [-972.84, 730.46, 5406.45, -972.6, 731.98, 5403.43, -973.1, 731.98, 5403.47],
        [-973.1, 731.98, 5403.47, -972.6, 731.98, 5403.43, -973.35, 730.46, 5400.62],
        [-972.6, 731.98, 5403.43, -966.34, 730.46, 5400, -973.35, 730.46, 5400.62]
      ]
    }],
    outline: [[-966.37, 5405.39], [-966.79, 5400.55], [-972.81, 5401.07], [-972.38, 5405.91]],
    doors: [
      { on: [[-966.79, 5400.55], [-972.81, 5401.07]], s: 3.02, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('junkerbodenstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w128856487', name: 'the slab at the ground south-west of the Matteliweg (fg-a of the round; no address in the register)', exclude: [{ x: -2296.3, z: 3681.1, r: 3 }] }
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
  islen: [-2215, -38, 3330, -2265, -48, 3285],
  junkerboden: [-1795, -2, 3520, -1835, -8, 3470],
  waldalpen: [-1890, 285, 4640, -1915, 276, 4610],
  clavadel: [-1080, 112, 3215, -1040, 104, 3165],
  clavadelerstrasse: [-850, 122, 3185, -905, 114, 3165]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
