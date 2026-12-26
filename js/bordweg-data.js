// The farms, barns and houses of Frauenkirch's south end towards Glaris (js/bordweg.js), grouped by street: the Hotel
// Lengmatta with its annex, the Walser farmhouses, barns, stables, chalets and newer houses up the Lengmattastrasse, the
// Bordweg's farms and houses (the Engisch Hus, the Chöpf), the farmhouse Stutz and the barns at the foot of the
// Staflerstrasse, the farms of the Landwasserstrasse 37–40 and the Sutziweg by the river, and the hay barns standing apart
// at the Höfjistrasse, the Ronewaldstrasse and the Matteliweg: fifty-four buildings by hand in one module (fifty-five of
// the round's list, two of them under a neighbour's roof, and a shed in no list; with the small neighbours their batches
// hold and two silos; and two buildings the survey has at the ground), each its surveyed volumes, its
// roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. A web search for the Hotel Lengmatta found the
// hotel's own photographs (its white base with the terraces, two storeys of larch over it, the balconies); searches for the
// house Stutz, the Chöpf and the Engisch Hus found other houses of Davos. The rest: Walser farmhouses (a whitewashed ground
// floor under dark logs), stables and barns of dark boards on rubble or concrete feet, the chalets white or cream under
// larch boards or logs, the newer houses white under larch with dark frames, all built in that style; each building's note
// says what is guessed.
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
    // A house of flats of 1922 at Lengmattastrasse 17 (two storeys) under a saddle roof (ridge −4.7; batch 7 of
    // 11/1730/972, 148 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a top storey of larch boards, green shutters and timber balconies to the valley are guessed after
    // the farms and houses up the Lengmattastrasse (about 1540–1580 m).
    id: 'w128856449', name: 'the house at Lengmattastrasse 17',
    exclude: [{ x: -2950.5, z: 4120.6, r: 3 }],
    floor: -15.29, storey: 2.65, base: -16.34, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -9.99, colour: C.larch },
    parts: [
      { ring: [[-2953.53, 4128.67], [-2942.72, 4124.17], [-2947.58, 4112.52], [-2958.39, 4117.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2948.86, -4.67, 4126.73, -2953.72, -4.67, 4115.08, -2959.7, -7.03, 4116.49],
        [-2959.7, -7.03, 4116.49, -2953.72, -4.67, 4115.08, -2954.1, -4.67, 4114.16],
        [-2954.1, -4.67, 4114.16, -2953.72, -4.67, 4115.08, -2947.04, -7.84, 4111.22],
        [-2947.04, -7.84, 4111.22, -2953.72, -4.67, 4115.08, -2941.42, -7.84, 4124.7],
        [-2953.72, -4.67, 4115.08, -2948.86, -4.67, 4126.73, -2941.42, -7.84, 4124.7],
        [-2941.42, -7.84, 4124.7, -2948.86, -4.67, 4126.73, -2948.48, -4.67, 4127.65],
        [-2948.48, -4.67, 4127.65, -2948.86, -4.67, 4126.73, -2954.07, -7.03, 4129.98],
        [-2948.86, -4.67, 4126.73, -2959.7, -7.03, 4116.49, -2954.07, -7.03, 4129.98]
      ]
    }],
    outline: [[-2953.53, 4128.67], [-2942.72, 4124.17], [-2947.58, 4112.52], [-2958.39, 4117.03]],
    balconies: [
      { on: [[-2953.53, 4128.67], [-2942.72, 4124.17]], s0: 3, s1: 6.75, floors: [-12.64], depth: 1.3, rail: 'timber' },
      { on: [[-2953.53, 4128.67], [-2942.72, 4124.17]], s0: 0.5, s1: 11, floors: [-9.99], depth: 1.3, rail: 'timber' },
      { on: [[-2942.72, 4124.17], [-2947.58, 4112.52]], s0: 0.5, s1: 10.25, floors: [-12.64], depth: 1.3, rail: 'timber' },
      { on: [[-2942.72, 4124.17], [-2947.58, 4112.52]], s0: 0.5, s1: 12, floors: [-9.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2958.39, 4117.03], [-2953.53, 4128.67]], s: 6.31, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2952.96, 4119.23, -3.77]]
  },
  {
    // A house of flats of 1959 at Lengmattastrasse 20 (two storeys) under a saddle roof (ridge 22.0; batch 3 of
    // 11/1730/973, 81 m²) and the shed north-west of it (batch 4, which holds OpenStreetMap's w1530838214, in no other
    // module). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after the farms
    // and houses up the Lengmattastrasse (about 1540–1580 m); the shed of boards.
    id: 'w128856410', name: 'the house of flats at Lengmattastrasse 20',
    exclude: [{ x: -2952, z: 3921.2, r: 3 }, { x: -2948.1, z: 3926.5, r: 3 }],
    floor: 11.15, storey: 2.93, base: 10.1, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530838214'],
    timber: { from: 17.01, colour: C.larch },
    parts: [
      { ring: [[-2954.23, 3924.87], [-2956.1, 3922.25], [-2949.74, 3917.69], [-2947.87, 3920.31]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-2954.36, 3924.97], [-2948.65, 3932.93], [-2941.93, 3928.12], [-2947.64, 3920.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2954.23, 22.61, 3924.87, -2953.95, 22.61, 3924.67, -2956.1, 21.99, 3922.25],
        [-2953.95, 22.61, 3924.67, -2953.82, 22.61, 3924.58, -2956.1, 21.99, 3922.25],
        [-2953.82, 22.61, 3924.58, -2948.27, 22.62, 3920.6, -2956.1, 21.99, 3922.25],
        [-2956.1, 21.99, 3922.25, -2948.27, 22.62, 3920.6, -2949.74, 21.99, 3917.69],
        [-2948.27, 22.62, 3920.6, -2947.87, 22.62, 3920.31, -2949.74, 21.99, 3917.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2950.95, 22, 3922.52, -2945.24, 22, 3930.49, -2940.54, 19.9, 3928.34],
        [-2940.54, 19.9, 3928.34, -2945.24, 22, 3930.49, -2944.66, 22, 3931.3],
        [-2944.66, 22, 3931.3, -2945.24, 22, 3930.49, -2948.88, 20.05, 3934.33],
        [-2945.24, 22, 3930.49, -2950.95, 22, 3922.52, -2948.88, 20.05, 3934.33],
        [-2948.88, 20.05, 3934.33, -2950.95, 22, 3922.52, -2955.76, 20.05, 3924.74],
        [-2955.76, 20.05, 3924.74, -2950.95, 22, 3922.52, -2951.53, 22, 3921.71],
        [-2951.53, 22, 3921.71, -2950.95, 22, 3922.52, -2947.41, 19.9, 3918.76],
        [-2950.95, 22, 3922.52, -2940.54, 19.9, 3928.34, -2947.41, 19.9, 3918.76]
      ]
    }],
    outline: [[-2954.36, 3924.97], [-2948.65, 3932.93], [-2941.93, 3928.12], [-2947.64, 3920.15], [-2947.87, 3920.31], [-2949.74, 3917.69], [-2956.1, 3922.25], [-2954.23, 3924.87]],
    balconies: [
      { on: [[-2948.65, 3932.93], [-2941.93, 3928.12]], s0: 0.5, s1: 7.75, floors: [14.08, 17.01], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2947.87, 3920.31], [-2949.74, 3917.69]], s: 1.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2946.33, 3927.42, 22.9]]
  },
  {
    // The Hotel Lengmatta of 1984 at Lengmattastrasse 19 (three storeys and an attic in the register) under a saddle roof
    // hipped at its gables (ridge −2.2; batch 2 of 11/1730/971, 489 m²), the flat roofs of its white base to the east and
    // the south (−11.3; batch 4), and a low part against its uphill side (batches 0 and 1). Web photographs of the Hotel
    // Lengmatta (the hotel's own, of summer and winter; sure: its name, the terrace before it, the chalet's shape on the
    // slope) show a white rendered base of two storeys, wider than the house, its flat roof a terrace, under two storeys
    // of larch boards with balconies running round them and a broad gable to the valley; built after them: white render up
    // to the terraces, two storeys of larch over them, timber balconies on the valley sides, a larch railing round the
    // terraces. The name on the gable is guessed (the photographs show none legibly).
    id: 'w128856379', name: 'Hotel Lengmatta',
    exclude: [{ x: -2937.4, z: 4146.6, r: 3 }, { x: -2943.5, z: 4147.8, r: 3 }, { x: -2943.8, z: 4135.4, r: 3 }],
    floor: -20.24, storey: 2.77, base: -21.29, colour: C.white, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: -11.93, colour: C.freshLarch },
    parts: [
      { ring: [[-2948.19, 4138.62], [-2948.56, 4137.62], [-2944.78, 4136.22], [-2945.42, 4134.49], [-2936.6, 4131.23], [-2935.02, 4135.5], [-2932.95, 4134.73], [-2926.42, 4152.38], [-2929.58, 4153.55], [-2936.68, 4134.37]], top: -11.28, railing: [0.3, 0.17, 0.08] },
      { ring: [[-2946.17, 4158.59], [-2947.44, 4159.06], [-2946.22, 4162.36], [-2939.32, 4159.81], [-2939.17, 4160.22], [-2929.98, 4156.82], [-2930.43, 4155.59], [-2945.25, 4161.07]], top: -11.28, railing: [0.3, 0.17, 0.08] },
      { ring: [[-2958.06, 4142.27], [-2936.68, 4134.37], [-2929.02, 4155.06], [-2945.25, 4161.07], [-2946.17, 4158.59], [-2951.32, 4160.5]], roof: 0 },
      { ring: [[-2938.97, 4132.1], [-2949.7, 4136.07], [-2948.69, 4138.81], [-2937.96, 4134.84]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2942, -3.03, 4145.3, -2940.52, -3.87, 4142.26, -2947.21, -2.19, 4138.26],
        [-2947.21, -2.19, 4138.26, -2940.52, -3.87, 4142.26, -2937.12, -5.89, 4134.53],
        [-2936.68, -5.88, 4134.37, -2937.12, -5.89, 4134.53, -2933.76, -3.03, 4142.25],
        [-2937.12, -5.89, 4134.53, -2940.52, -3.87, 4142.26, -2933.76, -3.03, 4142.25],
        [-2940.52, -3.87, 4142.26, -2942, -3.03, 4145.3, -2933.76, -3.03, 4142.25],
        [-2942, -3.03, 4145.3, -2938.99, -3.87, 4146.41, -2933.76, -3.03, 4142.25],
        [-2931.16, -5.88, 4149.28, -2933.76, -3.03, 4142.25, -2931.61, -5.89, 4149.45],
        [-2933.76, -3.03, 4142.25, -2938.99, -3.87, 4146.41, -2931.61, -5.89, 4149.45],
        [-2931.16, -6.05, 4149.28, -2931.61, -5.89, 4149.45, -2929.02, -6.05, 4155.06],
        [-2929.02, -6.05, 4155.06, -2931.61, -5.89, 4149.45, -2939.56, -2.19, 4158.96],
        [-2931.61, -5.89, 4149.45, -2938.99, -3.87, 4146.41, -2939.56, -2.19, 4158.96],
        [-2938.99, -3.87, 4146.41, -2942, -3.03, 4145.3, -2939.56, -2.19, 4158.96],
        [-2942, -3.03, 4145.3, -2947.21, -2.19, 4138.26, -2939.56, -2.19, 4158.96],
        [-2947.21, -2.19, 4138.26, -2946.65, -3.03, 4147.02, -2939.56, -2.19, 4158.96],
        [-2945.25, -4.22, 4161.07, -2939.56, -2.19, 4158.96, -2946.17, -4.22, 4158.6],
        [-2939.56, -2.19, 4158.96, -2946.65, -3.03, 4147.02, -2946.17, -4.22, 4158.6],
        [-2951.32, -6.05, 4160.5, -2946.17, -4.22, 4158.6, -2952.54, -6.05, 4157.19],
        [-2946.17, -4.22, 4158.6, -2946.65, -3.03, 4147.02, -2952.54, -6.05, 4157.19],
        [-2952.54, -6.05, 4157.19, -2946.65, -3.03, 4147.02, -2955.14, -3.03, 4150.16],
        [-2955.14, -3.03, 4150.16, -2946.65, -3.03, 4147.02, -2958.06, -6.05, 4142.27],
        [-2946.65, -3.03, 4147.02, -2947.21, -2.19, 4138.26, -2958.06, -6.05, 4142.27]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2938.97, -16.04, 4132.1, -2949.7, -16.04, 4136.07, -2937.96, -15.81, 4134.84],
        [-2937.96, -15.81, 4134.84, -2949.7, -16.04, 4136.07, -2948.69, -15.81, 4138.81]
      ]
    }],
    steps: [
      [-2931.61, -5.89, 4149.45, -2931.16, -6.05, 4149.28, -2931.16, -5.88, 4149.28]
    ],
    outline: [[-2951.32, 4160.5], [-2947.44, 4159.06], [-2946.22, 4162.36], [-2939.32, 4159.81], [-2939.17, 4160.22], [-2929.98, 4156.82], [-2930.43, 4155.59], [-2929.02, 4155.06], [-2929.58, 4153.55], [-2926.42, 4152.38], [-2932.95, 4134.73], [-2935.02, 4135.5], [-2936.6, 4131.23], [-2949.7, 4136.07], [-2948.69, 4138.81], [-2958.06, 4142.27]],
    balconies: [
      { on: [[-2951.32, 4160.5], [-2946.17, 4158.59]], s0: 0.5, s1: 4, floors: [-14.7, -11.93], depth: 1.5, rail: 'timberLight' },
      { on: [[-2951.32, 4160.5], [-2946.17, 4158.59]], s0: 0.5, s1: 4.75, floors: [-9.16], depth: 1.5, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-2938.97, 4132.1], [-2949.7, 4136.07]], s: 5.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A barn of 1800 at Staflerstrasse 7.1 on the slope above the Lengmattastrasse under a saddle roof (ridge 49.8; batch
    // 0 of 11/1730/975, 53 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot are guessed.
    id: 'w128856444', name: 'the barn at Staflerstrasse 7.1',
    exclude: [{ x: -2938.3, z: 3718.7, r: 3 }],
    floor: 40.33, storey: 3.3, base: 39.28, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 43.63, colour: C.barn },
    winUpTo: 43.63,
    parts: [
      { ring: [[-2933.4, 3716.02], [-2938.03, 3713.26], [-2943.31, 3721.08], [-2938.21, 3724.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2936.34, 49.79, 3721.94, -2936.77, 49.79, 3721.68, -2938.04, 48.39, 3724.79],
        [-2936.77, 49.79, 3721.68, -2941.73, 49.79, 3718.73, -2938.04, 48.39, 3724.79],
        [-2938.04, 48.39, 3724.79, -2941.73, 49.79, 3718.73, -2944.02, 48.39, 3721.23],
        [-2944.02, 48.39, 3721.23, -2941.73, 49.79, 3718.73, -2942.16, 49.79, 3718.48],
        [-2942.16, 49.79, 3718.48, -2941.73, 49.79, 3718.73, -2938.18, 47.25, 3712.59],
        [-2941.73, 49.79, 3718.73, -2936.77, 49.79, 3721.68, -2938.18, 47.25, 3712.59],
        [-2938.18, 47.25, 3712.59, -2936.77, 49.79, 3721.68, -2932.72, 47.25, 3715.84],
        [-2936.77, 49.79, 3721.68, -2936.34, 49.79, 3721.94, -2932.72, 47.25, 3715.84]
      ]
    }],
    outline: [[-2933.4, 3716.02], [-2938.03, 3713.26], [-2943.31, 3721.08], [-2938.21, 3724.11]],
    doors: [
      { on: [[-2933.4, 3716.02], [-2938.03, 3713.26]], s: 2.7, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2938.03, 3713.26], [-2943.31, 3721.08]], s: 4.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The hotel's annex of 2015 at Lengmattastrasse 19.1 east of it under a saddle roof (ridge −8.8; batch 5 of
    // 11/1730/971, 41 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under larch boards like the hotel's, dark frames, are guessed.
    id: 'w128856434', name: 'the annex of the Hotel Lengmatta (Lengmattastrasse 19.1)',
    exclude: [{ x: -2923, z: 4136.5, r: 3 }],
    floor: -18.86, storey: 2.77, base: -19.91, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -13.32, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-2918.82, 4138.36], [-2920.84, 4132.64], [-2926.39, 4134.6], [-2926.03, 4135.57], [-2927.28, 4136.01], [-2925.95, 4139.75], [-2924.74, 4139.32], [-2924.38, 4140.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2927.35, -10.01, 4134.15, -2923.58, -8.84, 4133.61, -2923.83, -8.84, 4132.9],
        [-2923.83, -8.84, 4132.9, -2923.58, -8.84, 4133.61, -2920.39, -9.9, 4131.68],
        [-2923.58, -8.84, 4133.61, -2921.55, -8.84, 4139.33, -2920.39, -9.9, 4131.68],
        [-2920.39, -9.9, 4131.68, -2921.55, -8.84, 4139.33, -2917.86, -9.9, 4138.82],
        [-2917.86, -9.9, 4138.82, -2921.55, -8.84, 4139.33, -2921.3, -8.84, 4140.03],
        [-2921.3, -8.84, 4140.03, -2921.55, -8.84, 4139.33, -2924.84, -10.01, 4141.29],
        [-2924.84, -10.01, 4141.29, -2921.55, -8.84, 4139.33, -2925.2, -10.01, 4140.27],
        [-2921.55, -8.84, 4139.33, -2923.58, -8.84, 4133.61, -2925.2, -10.01, 4140.27],
        [-2926.41, -10.41, 4140.7, -2925.2, -10.01, 4140.27, -2928.23, -10.41, 4135.55],
        [-2928.23, -10.41, 4135.55, -2925.2, -10.01, 4140.27, -2927, -10, 4135.11],
        [-2925.2, -10.01, 4140.27, -2923.58, -8.84, 4133.61, -2927, -10, 4135.11],
        [-2923.58, -8.84, 4133.61, -2927.35, -10.01, 4134.15, -2927, -10, 4135.11]
      ]
    }],
    outline: [[-2918.82, 4138.36], [-2920.84, 4132.64], [-2926.39, 4134.6], [-2926.03, 4135.57], [-2927.28, 4136.01], [-2925.95, 4139.75], [-2924.74, 4139.32], [-2924.38, 4140.33]],
    doors: [
      { on: [[-2927.28, 4136.01], [-2925.95, 4139.75]], s: 1.98, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A barn of 1900 at Lengmattastrasse 15.2 under a saddle roof (ridge −1.2; batch 4 of 11/1730/972, 75 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128856403', name: 'the barn at Lengmattastrasse 15.2',
    exclude: [{ x: -2918.3, z: 4063.3, r: 3 }],
    floor: -11.73, storey: 3.3, base: -12.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -8.43, colour: C.barn },
    winUpTo: -8.43,
    parts: [
      { ring: [[-2911.9, 4063.52], [-2915.27, 4057.67], [-2924.83, 4063.17], [-2921.46, 4069.03]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2910.53, -4.59, 4063.89, -2918.82, -1.16, 4067.51, -2918.32, -1.16, 4068.38],
        [-2918.32, -1.16, 4068.38, -2918.82, -1.16, 4067.51, -2921.82, -2.82, 4070.4],
        [-2918.82, -1.16, 4067.51, -2922.2, -1.16, 4061.65, -2921.82, -2.82, 4070.4],
        [-2921.82, -2.82, 4070.4, -2922.2, -1.16, 4061.65, -2926.2, -2.82, 4062.81],
        [-2926.2, -2.82, 4062.81, -2922.2, -1.16, 4061.65, -2922.69, -1.16, 4060.79],
        [-2922.69, -1.16, 4060.79, -2922.2, -1.16, 4061.65, -2914.91, -4.59, 4056.3],
        [-2922.2, -1.16, 4061.65, -2918.82, -1.16, 4067.51, -2914.91, -4.59, 4056.3],
        [-2918.82, -1.16, 4067.51, -2910.53, -4.59, 4063.89, -2914.91, -4.59, 4056.3]
      ]
    }],
    outline: [[-2911.9, 4063.52], [-2915.27, 4057.67], [-2924.83, 4063.17], [-2921.46, 4069.03]],
    doors: [
      { on: [[-2915.27, 4057.67], [-2924.83, 4063.17]], s: 5.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2921.46, 4069.03], [-2911.9, 4063.52]], s: 5.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Lengmattastrasse 16 (two storeys) under a saddle roof (ridge 26.6; batch 2 of 11/1730/974,
    // 123 m²), the flat-roofed annex on its south-east (17.3; batch 0) and the shed on its north-west (batch 5, which
    // holds OpenStreetMap's w1530838215, in no other module). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, green
    // shutters, a carved balcony to the valley; the shed of boards.
    id: 'w128856511', name: 'the farmhouse at Lengmattastrasse 16',
    exclude: [{ x: -2919.6, z: 3871.6, r: 3 }, { x: -2915.7, z: 3878.1, r: 3 }, { x: -2910.8, z: 3883, r: 3 }],
    floor: 11.56, storey: 3.01, base: 10.51, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530838215'],
    timber: { from: 20.59, colour: C.logs },
    parts: [
      { ring: [[-2920.61, 3875.73], [-2923.3, 3872.99], [-2918.21, 3868], [-2915.52, 3870.74]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-2923.57, 3878.64], [-2916.36, 3885.99], [-2907.8, 3877.59], [-2915.01, 3870.24]], roof: 1 },
      { ring: [[-2913.79, 3888.57], [-2916.34, 3885.97], [-2907.8, 3877.59], [-2905.24, 3880.19]], top: 17.28 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2920.96, 25.21, 3876.08, -2920.61, 25.21, 3875.73, -2924, 24.32, 3872.98],
        [-2920.61, 25.21, 3875.73, -2915.52, 25.21, 3870.74, -2924, 24.32, 3872.98],
        [-2924, 24.32, 3872.98, -2915.52, 25.21, 3870.74, -2918.21, 24.32, 3867.29],
        [-2915.52, 25.21, 3870.74, -2915.17, 25.21, 3870.39, -2918.21, 24.32, 3867.29]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2916.36, 24.04, 3886.7, -2919.98, 26.59, 3882.3, -2920.34, 26.59, 3882.65],
        [-2920.34, 26.59, 3882.65, -2919.98, 26.59, 3882.3, -2924.28, 23.71, 3878.63],
        [-2924.28, 23.71, 3878.63, -2919.98, 26.59, 3882.3, -2915.01, 23.71, 3869.53],
        [-2919.98, 26.59, 3882.3, -2911.42, 26.59, 3873.89, -2915.01, 23.71, 3869.53],
        [-2915.01, 23.71, 3869.53, -2911.42, 26.59, 3873.89, -2911.07, 26.59, 3873.54],
        [-2911.07, 26.59, 3873.54, -2911.42, 26.59, 3873.89, -2907.09, 24.04, 3877.59],
        [-2911.42, 26.59, 3873.89, -2919.98, 26.59, 3882.3, -2907.09, 24.04, 3877.59],
        [-2919.98, 26.59, 3882.3, -2916.36, 24.04, 3886.7, -2907.09, 24.04, 3877.59]
      ]
    }],
    outline: [[-2923.57, 3878.64], [-2916.36, 3885.99], [-2916.34, 3885.97], [-2913.79, 3888.57], [-2905.24, 3880.19], [-2915.01, 3870.24], [-2915.52, 3870.74], [-2918.21, 3868], [-2923.3, 3872.99], [-2920.61, 3875.73]],
    balconies: [
      { on: [[-2907.8, 3877.59], [-2915.01, 3870.24]], s0: 0.5, s1: 5, floors: [14.57], depth: 1.1, rail: 'carved' },
      { on: [[-2907.8, 3877.59], [-2915.01, 3870.24]], s0: 0.5, s1: 9.75, floors: [17.58, 20.59], depth: 1.1, rail: 'carved' },
      { on: [[-2907.8, 3877.59], [-2915.01, 3870.24]], s0: 4, s1: 6, floors: [23.6], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2916.34, 3885.97], [-2913.79, 3888.57]], s: 1.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2916.46, 3880.1, 27.49]]
  },
  {
    // A stable of 1962 at Lengmattastrasse 15.1 under a saddle roof (ridge 0.3; batch 8 of 11/1730/972, 34 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // concrete foot are guessed.
    id: 'w128856486', name: 'the stable at Lengmattastrasse 15.1',
    exclude: [{ x: -2901.1, z: 4032.8, r: 3 }],
    floor: -7.42, storey: 3.26, base: -8.47, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -4.16, colour: C.barn },
    winUpTo: -4.16,
    parts: [
      { ring: [[-2902.75, 4036.83], [-2896.79, 4032.84], [-2899.41, 4028.93], [-2905.37, 4032.93]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2897.7, 0.28, 4030.59, -2898.11, 0.28, 4030.86, -2896.09, -0.71, 4032.98],
        [-2898.11, 0.28, 4030.86, -2904.07, 0.28, 4034.86, -2896.09, -0.71, 4032.98],
        [-2896.09, -0.71, 4032.98, -2904.07, 0.28, 4034.86, -2902.89, -0.71, 4037.53],
        [-2902.89, -0.71, 4037.53, -2904.07, 0.28, 4034.86, -2904.49, 0.28, 4035.14],
        [-2904.49, 0.28, 4035.14, -2904.07, 0.28, 4034.86, -2906.06, -0.71, 4032.79],
        [-2906.06, -0.71, 4032.79, -2904.07, 0.28, 4034.86, -2899.27, -0.71, 4028.24],
        [-2904.07, 0.28, 4034.86, -2898.11, 0.28, 4030.86, -2899.27, -0.71, 4028.24],
        [-2898.11, 0.28, 4030.86, -2897.7, 0.28, 4030.59, -2899.27, -0.71, 4028.24]
      ]
    }],
    outline: [[-2902.75, 4036.83], [-2896.79, 4032.84], [-2899.41, 4028.93], [-2905.37, 4032.93]],
    doors: [
      { on: [[-2899.41, 4028.93], [-2905.37, 4032.93]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of 1900 at Lengmattastrasse 15 (two storeys) under a saddle roof (ridge 0.3; batch 3 of 11/1730/972, 93
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a Walser house is
    // guessed: a whitewashed ground floor under dark logs, green shutters, a carved balcony to the valley.
    id: 'w128856533', name: 'the farmhouse at Lengmattastrasse 15',
    exclude: [{ x: -2892.8, z: 4042.9, r: 3 }],
    floor: -10, storey: 2.76, base: -11.05, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -4.48, colour: C.logs },
    parts: [
      { ring: [[-2885.81, 4043.2], [-2895.61, 4049.41], [-2899.9, 4042.64], [-2890.1, 4036.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2889.87, -1.66, 4035.39, -2887.94, 0.33, 4039.85, -2887.3, 0.33, 4039.45],
        [-2887.3, 0.33, 4039.45, -2887.94, 0.33, 4039.85, -2884.78, -1.55, 4043.43],
        [-2884.78, -1.55, 4043.43, -2887.94, 0.33, 4039.85, -2895.84, -1.55, 4050.45],
        [-2887.94, 0.33, 4039.85, -2897.73, 0.33, 4046.06, -2895.84, -1.55, 4050.45],
        [-2895.84, -1.55, 4050.45, -2897.73, 0.33, 4046.06, -2898.36, 0.33, 4046.46],
        [-2898.36, 0.33, 4046.46, -2897.73, 0.33, 4046.06, -2900.93, -1.66, 4042.41],
        [-2897.73, 0.33, 4046.06, -2887.94, 0.33, 4039.85, -2900.93, -1.66, 4042.41],
        [-2887.94, 0.33, 4039.85, -2889.87, -1.66, 4035.39, -2900.93, -1.66, 4042.41]
      ]
    }],
    outline: [[-2885.81, 4043.2], [-2895.61, 4049.41], [-2899.9, 4042.64], [-2890.1, 4036.43]],
    balconies: [
      { on: [[-2895.61, 4049.41], [-2885.81, 4043.2]], s0: 0.5, s1: 11, floors: [-7.24, -4.48], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2890.1, 4036.43], [-2899.9, 4042.64]], s: 5.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2891.65, 4041.14, 1.23]]
  },
  {
    // A house of 1962 at Lengmattastrasse 12 (two storeys) under a saddle roof (ridge 23.4; batch 1 of 11/1730/974, 130
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a top storey of larch boards, brown shutters and timber balconies to the valley are guessed after the farms and
    // houses up the Lengmattastrasse (about 1540–1580 m).
    id: 'w128856418', name: 'the house at Lengmattastrasse 12',
    exclude: [{ x: -2884.7, z: 3825.6, r: 3 }],
    floor: 12.38, storey: 2.92, base: 11.33, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 18.22, colour: C.larch },
    parts: [
      { ring: [[-2876.47, 3821.97], [-2888.16, 3820], [-2893.14, 3825.67], [-2891.93, 3828.64], [-2877.81, 3831.01]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2877.41, 23.4, 3828.32, -2893.14, 23.4, 3825.67, -2892.65, 22.18, 3829.54],
        [-2892.65, 22.18, 3829.54, -2893.14, 23.4, 3825.67, -2894.3, 23.4, 3825.48],
        [-2894.3, 23.4, 3825.48, -2893.14, 23.4, 3825.67, -2888.55, 21.19, 3818.93],
        [-2893.14, 23.4, 3825.67, -2877.41, 23.4, 3828.32, -2888.55, 21.19, 3818.93],
        [-2888.55, 21.19, 3818.93, -2877.41, 23.4, 3828.32, -2875.34, 21.19, 3821.15],
        [-2875.34, 21.19, 3821.15, -2877.41, 23.4, 3828.32, -2876.42, 23.4, 3828.49],
        [-2876.97, 22.19, 3832.16, -2876.42, 23.4, 3828.49, -2877.81, 22.51, 3831.01],
        [-2876.42, 23.4, 3828.49, -2877.41, 23.4, 3828.32, -2877.81, 22.51, 3831.01],
        [-2877.41, 23.4, 3828.32, -2892.65, 22.18, 3829.54, -2877.81, 22.51, 3831.01],
        [-2877.81, 22.51, 3831.01, -2892.65, 22.18, 3829.54, -2876.98, 22.19, 3832.16],
        [-2876.98, 22.19, 3832.16, -2892.65, 22.18, 3829.54, -2876.97, 22.18, 3832.17]
      ]
    }],
    outline: [[-2876.47, 3821.97], [-2888.16, 3820], [-2893.14, 3825.67], [-2891.93, 3828.64], [-2877.81, 3831.01]],
    balconies: [
      { on: [[-2877.81, 3831.01], [-2876.47, 3821.97]], s0: 0.5, s1: 8.5, floors: [15.3, 18.22], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2891.93, 3828.64], [-2877.81, 3831.01]], s: 7.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2888.19, 3827.42, 24.3]]
  },
  {
    // A farmhouse at Lengmattastrasse 18 (two storeys) under two saddle roofs (ridges 8.7 and 8.9; batches 2 and 5 of
    // 11/1730/973, 218 m²), and the round silo north of it (to 9.8; batch 0, without an OpenStreetMap footprint of its
    // own, built as eight closed sides of grey concrete). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, brown
    // shutters, a carved balcony to the valley.
    id: 'w128856531', name: 'the farmhouse at Lengmattastrasse 18',
    exclude: [{ x: -2882.1, z: 3981.7, r: 3 }, { x: -2888.5, z: 3987.9, r: 3 }, { x: -2881.8, z: 3974.5, r: 3 }],
    floor: -5.03, storey: 3.27, base: -6.08, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 1.51, colour: C.logs },
    parts: [
      { ring: [[-2888.52, 3978.87], [-2884.44, 3975.13], [-2875.7, 3984.67], [-2879.79, 3988.41]], roof: 0 },
      { ring: [[-2897.04, 3987.59], [-2888.07, 3979.37], [-2879.96, 3988.23], [-2888.93, 3996.45]], roof: 1 },
      { ring: [[-2880.33, 3973.85], [-2881.25, 3972.93], [-2882.55, 3972.93], [-2883.47, 3973.85], [-2883.47, 3975.15], [-2882.55, 3976.07], [-2881.25, 3976.07], [-2880.33, 3975.15]], top: 9.8, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2880.14, 8.9, 3988.4, -2879.8, 8.9, 3988.77, -2879.96, 8.81, 3988.23],
        [-2888.25, 8.9, 3979.54, -2888.07, 8.81, 3979.37, -2888.88, 8.9, 3978.86],
        [-2888.88, 8.9, 3978.86, -2888.07, 8.81, 3979.37, -2884.42, 6.79, 3974.78],
        [-2884.42, 6.79, 3974.78, -2888.07, 8.81, 3979.37, -2875.35, 6.79, 3984.69],
        [-2888.07, 8.81, 3979.37, -2879.95, 8.81, 3988.23, -2875.35, 6.79, 3984.69],
        [-2879.95, 8.81, 3988.23, -2879.8, 8.9, 3988.77, -2875.35, 6.79, 3984.69]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2885.89, 6.71, 3993.66, -2886.53, 6.38, 3994.24, -2885.55, 6.71, 3994.03],
        [-2885.55, 6.71, 3994.03, -2886.53, 6.38, 3994.24, -2888.96, 4.94, 3997.15],
        [-2886.53, 6.38, 3994.24, -2894.64, 6.38, 3985.38, -2888.96, 4.94, 3997.15],
        [-2888.96, 4.94, 3997.15, -2894.64, 6.38, 3985.38, -2897.75, 4.94, 3987.55],
        [-2897.75, 4.94, 3987.55, -2894.64, 6.38, 3985.38, -2894.34, 6.71, 3984.43],
        [-2894.64, 6.38, 3985.38, -2894, 6.71, 3984.8, -2894.34, 6.71, 3984.43],
        [-2886.19, 6.71, 3994.61, -2883.21, 8.7, 3991.21, -2886.53, 6.71, 3994.24],
        [-2883.21, 8.7, 3991.21, -2891.33, 8.7, 3982.35, -2886.53, 6.71, 3994.24],
        [-2886.53, 6.71, 3994.24, -2891.33, 8.7, 3982.35, -2894.64, 6.71, 3985.38],
        [-2894.98, 6.71, 3985.02, -2894.64, 6.71, 3985.38, -2891.66, 8.7, 3981.98],
        [-2894.64, 6.71, 3985.38, -2891.33, 8.7, 3982.35, -2891.66, 8.7, 3981.98],
        [-2891.66, 8.7, 3981.98, -2891.33, 8.7, 3982.35, -2888.04, 6.49, 3978.66],
        [-2891.33, 8.7, 3982.35, -2883.21, 8.7, 3991.21, -2888.04, 6.49, 3978.66],
        [-2888.04, 6.49, 3978.66, -2883.21, 8.7, 3991.21, -2879.25, 6.49, 3988.26],
        [-2879.25, 6.49, 3988.26, -2883.21, 8.7, 3991.21, -2882.87, 8.7, 3991.58],
        [-2883.21, 8.7, 3991.21, -2886.19, 6.71, 3994.61, -2882.87, 8.7, 3991.58]
      ]
    }],
    outline: [[-2888.93, 3996.45], [-2879.96, 3988.23], [-2879.79, 3988.41], [-2875.7, 3984.67], [-2884.44, 3975.13], [-2888.52, 3978.87], [-2888.07, 3979.37], [-2897.04, 3987.59]],
    more: [{ id: 'w128856531', ring: [[-2880.33, 3973.85], [-2881.25, 3972.93], [-2882.55, 3972.93], [-2883.47, 3973.85], [-2883.47, 3975.15], [-2882.55, 3976.07], [-2881.25, 3976.07], [-2880.33, 3975.15]] }],
    balconies: [
      { on: [[-2879.79, 3988.41], [-2875.7, 3984.67]], s0: 0.5, s1: 5, floors: [1.51], depth: 1.1, rail: 'carved' },
      { on: [[-2879.79, 3988.41], [-2875.7, 3984.67]], s0: 0.5, s1: 4.25, floors: [4.78], depth: 1.1, rail: 'carved' },
      { on: [[-2888.93, 3996.45], [-2879.96, 3988.23]], s0: 0.5, s1: 11.5, floors: [-1.76, 1.51], depth: 1.1, rail: 'carved' },
      { on: [[-2888.93, 3996.45], [-2879.96, 3988.23]], s0: 4.5, s1: 11, floors: [4.78], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2875.7, 3984.67], [-2884.44, 3975.13]], s: 6.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2889.25, 3985.95, 9.6]]
  },
  {
    // The lower volume east of the farmhouse at Lengmattastrasse 15 (the register names both the house of 1900) under its
    // own saddle roof (ridge −1.3; batch 5 of 11/1730/972, 70 m²): its stable end, by the look of the farms here. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w1530844625', name: 'the stable end of the farmhouse at Lengmattastrasse 15',
    exclude: [{ x: -2881.6, z: 4040.5, r: 3 }],
    floor: -10.53, storey: 2.7, base: -11.58, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.83, colour: C.barn },
    winUpTo: -7.83,
    parts: [
      { ring: [[-2888.41, 4039.1], [-2881.41, 4034.65], [-2875.51, 4043.96], [-2879.36, 4046.4], [-2883.13, 4041.55], [-2885.86, 4043.12]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2887.04, -2.37, 4043.98, -2886.72, -2.6, 4044.49, -2885.81, -2.37, 4043.2],
        [-2886.72, -2.6, 4044.49, -2883.32, -2.67, 4042.53, -2885.81, -2.37, 4043.2],
        [-2885.81, -2.37, 4043.2, -2883.32, -2.67, 4042.53, -2885.86, -2.33, 4043.12],
        [-2885.86, -2.33, 4043.12, -2883.32, -2.67, 4042.53, -2887.25, -1.31, 4040.92],
        [-2883.32, -2.67, 4042.53, -2880.25, -1.31, 4036.48, -2887.25, -1.31, 4040.92],
        [-2887.25, -1.31, 4040.92, -2880.25, -1.31, 4036.48, -2888.41, -2.13, 4039.1],
        [-2888.81, -2.42, 4038.46, -2888.41, -2.13, 4039.1, -2881.18, -2.42, 4033.62],
        [-2888.41, -2.13, 4039.1, -2880.25, -1.31, 4036.48, -2881.18, -2.42, 4033.62],
        [-2881.18, -2.42, 4033.62, -2880.25, -1.31, 4036.48, -2879.62, -1.31, 4036.08],
        [-2879.62, -1.31, 4036.08, -2880.25, -1.31, 4036.48, -2874.47, -5.07, 4044.19],
        [-2880.25, -1.31, 4036.48, -2883.32, -2.67, 4042.53, -2874.47, -5.07, 4044.19],
        [-2883.32, -2.67, 4042.53, -2879.53, -5.07, 4047.4, -2874.47, -5.07, 4044.19]
      ]
    }],
    outline: [[-2888.41, 4039.1], [-2881.41, 4034.65], [-2875.51, 4043.96], [-2879.36, 4046.4], [-2883.13, 4041.55], [-2885.86, 4043.12]],
    doors: [
      { on: [[-2881.41, 4034.65], [-2888.41, 4039.1]], s: 4.15, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2875.51, 4043.96], [-2881.41, 4034.65]], s: 5.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // The second house at Lengmattastrasse 18 (two storeys) under a saddle roof (ridge 6.5; batch 1 of 11/1730/973, 129
    // m²), against the farmhouse's south-east end. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): white render under a top storey of dark logs, green shutters and timber balconies are guessed
    // after the farms and houses up the Lengmattastrasse (about 1540–1580 m).
    id: 'w1530844617', name: 'the house at Lengmattastrasse 18',
    exclude: [{ x: -2875.5, z: 3993.8, r: 3 }],
    floor: -5.02, storey: 2.72, base: -6.07, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 0.42, colour: C.logs },
    parts: [
      { ring: [[-2876.6, 3985.5], [-2867.6, 3995.33], [-2874.68, 4001.81], [-2883.85, 3991.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2866.9, 3.2, 3995.36, -2871.24, 6.52, 3998.66, -2870.9, 6.52, 3999.03],
        [-2870.9, 6.52, 3999.03, -2871.24, 6.52, 3998.66, -2874.71, 3.31, 4002.52],
        [-2884.22, 3.31, 3992.14, -2874.71, 3.31, 4002.52, -2883.85, 3.62, 3991.8],
        [-2874.71, 3.31, 4002.52, -2871.24, 6.52, 3998.66, -2883.85, 3.62, 3991.8],
        [-2883.85, 3.62, 3991.8, -2871.24, 6.52, 3998.66, -2880.41, 6.52, 3988.65],
        [-2879.96, 6.14, 3988.23, -2880.41, 6.52, 3988.65, -2879.79, 6.14, 3988.41],
        [-2880.41, 6.52, 3988.65, -2871.24, 6.52, 3998.66, -2879.79, 6.14, 3988.41],
        [-2879.79, 6.14, 3988.41, -2871.24, 6.52, 3998.66, -2876.6, 3.5, 3985.5],
        [-2871.24, 6.52, 3998.66, -2866.9, 3.2, 3995.36, -2876.6, 3.5, 3985.5],
        [-2876.6, 3.5, 3985.5, -2866.9, 3.2, 3995.36, -2876.24, 3.2, 3985.16]
      ]
    }],
    outline: [[-2876.6, 3985.5], [-2867.6, 3995.33], [-2874.68, 4001.81], [-2883.85, 3991.8]],
    balconies: [
      { on: [[-2883.85, 3991.8], [-2874.68, 4001.81]], s0: 0.5, s1: 13, floors: [-2.3, 0.42], depth: 1.3, rail: 'timber' },
      { on: [[-2874.68, 4001.81], [-2867.6, 3995.33]], s0: 0.5, s1: 9, floors: [-2.3, 0.42], depth: 1.3, rail: 'timber' },
      { on: [[-2874.68, 4001.81], [-2867.6, 3995.33]], s0: 3.25, s1: 6, floors: [3.14], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2874.68, 4001.81], [-2867.6, 3995.33]], s: 4.8, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2873.56, 3994.79, 7.42]]
  },
  {
    // A barn of 1900 at Bordweg 19.1 under a saddle roof (ridge −17.2; batch 3 of 11/1730/971, 23 m² as surveyed). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128856435', name: 'the barn at Bordweg 19.1',
    exclude: [{ x: -2864.4, z: 4173.1, r: 3 }],
    floor: -24.54, storey: 3.07, base: -25.59, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -21.47, colour: C.barn },
    winUpTo: -21.47,
    parts: [
      { ring: [[-2865.7, 4176.29], [-2861.17, 4174.2], [-2863.1, 4170.03], [-2867.62, 4172.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2862.09, -17.22, 4172.22, -2866.61, -17.22, 4174.31, -2859.84, -18.33, 4174.69],
        [-2859.84, -18.33, 4174.69, -2866.61, -17.22, 4174.31, -2866.19, -18.33, 4177.62],
        [-2866.19, -18.33, 4177.62, -2866.61, -17.22, 4174.31, -2867.52, -17.22, 4174.73],
        [-2867.52, -17.22, 4174.73, -2866.61, -17.22, 4174.31, -2868.95, -18.37, 4171.64],
        [-2868.95, -18.37, 4171.64, -2866.61, -17.22, 4174.31, -2862.61, -18.37, 4168.71],
        [-2866.61, -17.22, 4174.31, -2862.09, -17.22, 4172.22, -2862.61, -18.37, 4168.71],
        [-2862.61, -18.37, 4168.71, -2862.09, -17.22, 4172.22, -2861.18, -17.22, 4171.8],
        [-2862.09, -17.22, 4172.22, -2859.84, -18.33, 4174.69, -2861.18, -17.22, 4171.8]
      ]
    }],
    outline: [[-2865.7, 4176.29], [-2861.17, 4174.2], [-2863.1, 4170.03], [-2867.62, 4172.13]],
    doors: [
      { on: [[-2867.62, 4172.13], [-2865.7, 4176.29]], s: 2.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A workshop of 1959 at Lengmattastrasse 14.1: a long low hall under gently pitched roofs (to 0.3; batch 9 of
    // 11/1730/973, 196 m²), the higher house at its north-west end (ridge 5.4; batch 8) and the shed against that (batch
    // 6, which holds OpenStreetMap's w1530844616, in no other module). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): white render, a row of windows, three grey garage doors to the street
    // are guessed.
    id: 'w128856399', name: 'the workshop at Lengmattastrasse 14.1',
    exclude: [{ x: -2854.3, z: 3975.6, r: 3 }, { x: -2857.3, z: 3968.9, r: 3 }, { x: -2860.7, z: 3965.3, r: 3 }],
    floor: -5.71, storey: 2.65, base: -6.76, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    also: ['w1530844616'],
    winUpTo: -3.06,
    parts: [
      { ring: [[-2852.39, 3968.83], [-2865.85, 3981.69], [-2860.21, 3987.61], [-2853.4, 3981.11], [-2854.01, 3980.47], [-2847.35, 3974.1]], roof: 0 },
      { ring: [[-2851.7, 3969.56], [-2852.43, 3970.26], [-2853.45, 3969.18], [-2847.57, 3963.56], [-2842.79, 3968.57], [-2848.68, 3974.19], [-2849.36, 3973.45], [-2848.63, 3972.76]], top: -0.2 },
      { ring: [[-2857.03, 3975.1], [-2863.45, 3968.55], [-2857.59, 3962.8], [-2851.16, 3969.36]], roof: 1, colour: C.cream },
      { ring: [[-2857.59, 3962.8], [-2860.33, 3959.76], [-2866.36, 3965.67], [-2863.45, 3968.55]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2859.05, -0.08, 3975.2, -2858.36, -0.04, 3975.92, -2852.39, -0.08, 3968.83],
        [-2852.39, -0.08, 3968.83, -2858.36, -0.04, 3975.92, -2851.7, -0.04, 3969.56],
        [-2851.7, -0.04, 3969.56, -2858.36, -0.04, 3975.92, -2848.63, 0.12, 3972.76],
        [-2858.36, -0.04, 3975.92, -2854.7, 0.15, 3979.75, -2848.63, 0.12, 3972.76],
        [-2848.63, 0.12, 3972.76, -2854.7, 0.15, 3979.75, -2847.35, 0.19, 3974.1],
        [-2854.7, 0.15, 3979.75, -2854.01, 0.19, 3980.47, -2847.35, 0.19, 3974.1],
        [-2859.05, -0.3, 3975.2, -2865.85, -0.3, 3981.69, -2858.36, -0.23, 3975.92],
        [-2858.36, -0.23, 3975.92, -2865.85, -0.3, 3981.69, -2854.7, 0.12, 3979.75],
        [-2865.85, -0.3, 3981.69, -2860.21, 0.25, 3987.61, -2854.7, 0.12, 3979.75],
        [-2854.7, 0.12, 3979.75, -2860.21, 0.25, 3987.61, -2854.01, 0.19, 3980.47],
        [-2854.01, 0.19, 3980.47, -2860.21, 0.25, 3987.61, -2853.4, 0.25, 3981.11]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2860.75, 5.42, 3965.2, -2860.4, 5.42, 3965.56, -2857.58, 3.65, 3962.09],
        [-2857.58, 3.65, 3962.09, -2860.4, 5.42, 3965.56, -2850.46, 3.65, 3969.37],
        [-2860.4, 5.42, 3965.56, -2853.98, 5.42, 3972.11, -2850.46, 3.65, 3969.37],
        [-2850.46, 3.65, 3969.37, -2853.98, 5.42, 3972.11, -2853.63, 5.42, 3972.47],
        [-2853.63, 5.42, 3972.47, -2853.98, 5.42, 3972.11, -2857.04, 3.76, 3975.81],
        [-2853.98, 5.42, 3972.11, -2860.4, 5.42, 3965.56, -2857.04, 3.76, 3975.81],
        [-2857.04, 3.76, 3975.81, -2860.4, 5.42, 3965.56, -2864.16, 3.76, 3968.54],
        [-2860.4, 5.42, 3965.56, -2860.75, 5.42, 3965.2, -2864.16, 3.76, 3968.54]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2861.14, 5.24, 3970.91, -2863.45, 4.9, 3968.55, -2861.18, 5.24, 3970.95],
        [-2861.18, 5.24, 3970.95, -2863.45, 4.9, 3968.55, -2866.36, 4.48, 3965.67],
        [-2863.45, 4.9, 3968.55, -2863.14, 4.9, 3968.24, -2866.36, 4.48, 3965.67],
        [-2863.14, 4.9, 3968.24, -2857.83, 4.9, 3963.03, -2866.36, 4.48, 3965.67],
        [-2866.36, 4.48, 3965.67, -2857.83, 4.9, 3963.03, -2860.33, 4.48, 3959.76],
        [-2857.83, 4.9, 3963.03, -2857.59, 4.9, 3962.8, -2860.33, 4.48, 3959.76],
        [-2860.33, 4.48, 3959.76, -2857.59, 4.9, 3962.8, -2855.16, 5.24, 3965.05],
        [-2857.59, 4.9, 3962.8, -2855.28, 5.24, 3965.15, -2855.16, 5.24, 3965.05]
      ]
    }],
    outline: [[-2857.96, 3974.15], [-2865.85, 3981.69], [-2860.21, 3987.61], [-2853.4, 3981.11], [-2854.01, 3980.47], [-2847.35, 3974.1], [-2847.94, 3973.48], [-2842.79, 3968.57], [-2847.57, 3963.56], [-2852.36, 3968.14], [-2857.59, 3962.8], [-2860.33, 3959.76], [-2866.36, 3965.67], [-2863.45, 3968.55]],
    doors: [
      { on: [[-2854.01, 3980.47], [-2847.35, 3974.1]], s: 1.54, w: 2.47, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2854.01, 3980.47], [-2847.35, 3974.1]], s: 4.61, w: 2.47, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2854.01, 3980.47], [-2847.35, 3974.1]], s: 7.68, w: 2.47, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Lengmattastrasse 13 (three storeys) under a saddle roof (ridge 3.2; batch 7 of 11/1730/973, 141 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the farms and houses up
    // the Lengmattastrasse (about 1540–1580 m).
    id: 'w128856472', name: 'the house at Lengmattastrasse 13',
    exclude: [{ x: -2853.4, z: 4018.9, r: 3 }],
    floor: -9.74, storey: 3.3, base: -10.79, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -3.14, colour: C.larch },
    parts: [
      { ring: [[-2845.4, 4021.34], [-2851.53, 4010.73], [-2861.51, 4016.5], [-2855.38, 4027.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2850.15, 3.18, 4025.24, -2850.65, 3.18, 4024.38, -2855.75, 0.19, 4028.47],
        [-2850.65, 3.18, 4024.38, -2856.78, 3.18, 4013.76, -2855.75, 0.19, 4028.47],
        [-2855.75, 0.19, 4028.47, -2856.78, 3.18, 4013.76, -2862.88, 0.19, 4016.13],
        [-2862.88, 0.19, 4016.13, -2856.78, 3.18, 4013.76, -2857.28, 3.18, 4012.9],
        [-2857.28, 3.18, 4012.9, -2856.78, 3.18, 4013.76, -2851.16, 0.19, 4009.36],
        [-2851.16, 0.19, 4009.36, -2856.78, 3.18, 4013.76, -2844.03, 0.19, 4021.7],
        [-2856.78, 3.18, 4013.76, -2850.65, 3.18, 4024.38, -2844.03, 0.19, 4021.7],
        [-2850.65, 3.18, 4024.38, -2850.15, 3.18, 4025.24, -2844.03, 0.19, 4021.7]
      ]
    }],
    outline: [[-2845.4, 4021.34], [-2851.53, 4010.73], [-2861.51, 4016.5], [-2855.38, 4027.11]],
    balconies: [
      { on: [[-2855.38, 4027.11], [-2845.4, 4021.34]], s0: 0.5, s1: 11, floors: [-6.44, -3.14], depth: 1.3, rail: 'timber' },
      { on: [[-2855.38, 4027.11], [-2845.4, 4021.34]], s0: 4.5, s1: 6.75, floors: [0.16], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2851.53, 4010.73], [-2861.51, 4016.5]], s: 5.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2851.87, 4020.47, 4.08]]
  },
  {
    // A barn of 1800 at Lengmattastrasse 12.1 under a saddle roof (ridge 15.6; batch 3 of 11/1730/974, 143 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128856475', name: 'the barn at Lengmattastrasse 12.1',
    exclude: [{ x: -2850.5, z: 3841.2, r: 3 }],
    floor: 3.37, storey: 3.01, base: 2.32, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 6.38, colour: C.barn },
    winUpTo: 6.38,
    parts: [
      { ring: [[-2848.35, 3849.48], [-2842.58, 3838.27], [-2852.67, 3833.07], [-2858.45, 3844.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2848.51, 15.59, 3834.09, -2848.97, 15.59, 3834.98, -2841.23, 12.38, 3837.84],
        [-2848.97, 15.59, 3834.98, -2854.74, 15.59, 3846.19, -2841.23, 12.38, 3837.84],
        [-2841.23, 12.38, 3837.84, -2854.74, 15.59, 3846.19, -2847.92, 12.38, 3850.83],
        [-2847.92, 12.38, 3850.83, -2854.74, 15.59, 3846.19, -2855.2, 15.59, 3847.08],
        [-2855.2, 15.59, 3847.08, -2854.74, 15.59, 3846.19, -2859.79, 13.49, 3844.72],
        [-2854.74, 15.59, 3846.19, -2848.97, 15.59, 3834.98, -2859.79, 13.49, 3844.72],
        [-2859.79, 13.49, 3844.72, -2848.97, 15.59, 3834.98, -2853.1, 13.49, 3831.73],
        [-2848.97, 15.59, 3834.98, -2848.51, 15.59, 3834.09, -2853.1, 13.49, 3831.73]
      ]
    }],
    outline: [[-2848.35, 3849.48], [-2842.58, 3838.27], [-2852.67, 3833.07], [-2858.45, 3844.29]],
    doors: [
      { on: [[-2858.45, 3844.29], [-2848.35, 3849.48]], s: 5.68, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2852.67, 3833.07], [-2858.45, 3844.29]], s: 6.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of flats of 1965 at Lengmattastrasse 14 (two storeys) under a saddle roof (ridge 5.1; batch 6 of
    // 11/1731/973, 99 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // cream render under a top storey of larch boards, green shutters and timber balconies to the valley are guessed.
    id: 'w128856466', name: 'the house of flats at Lengmattastrasse 14',
    exclude: [{ x: -2833.5, z: 3937.5, r: 3 }],
    floor: -7.01, storey: 3.17, base: -8.06, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -0.67, colour: C.larch },
    parts: [
      { ring: [[-2826.66, 3936.69], [-2832.04, 3944.27], [-2840.41, 3938.33], [-2835.03, 3930.75], [-2831.28, 3933.42], [-2830.7, 3932.6], [-2827.65, 3934.77], [-2828.23, 3935.58]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2835.26, 2.87, 3929.36, -2837.64, 5.08, 3934.44, -2831.51, 2.87, 3932.02],
        [-2831.51, 2.87, 3932.02, -2837.64, 5.08, 3934.44, -2830.7, 2.87, 3932.6],
        [-2837.64, 5.08, 3934.44, -2829.28, 5.08, 3940.38, -2830.7, 2.87, 3932.6],
        [-2830.7, 2.87, 3932.6, -2829.28, 5.08, 3940.38, -2827.65, 2.87, 3934.77],
        [-2827.65, 2.87, 3934.77, -2829.28, 5.08, 3940.38, -2826.83, 2.87, 3935.35],
        [-2826.83, 2.87, 3935.35, -2829.28, 5.08, 3940.38, -2825.27, 2.87, 3936.45],
        [-2825.27, 2.87, 3936.45, -2829.28, 5.08, 3940.38, -2828.47, 5.08, 3940.96],
        [-2828.47, 5.08, 3940.96, -2829.28, 5.08, 3940.38, -2831.81, 2.89, 3945.66],
        [-2829.28, 5.08, 3940.38, -2837.64, 5.08, 3934.44, -2831.81, 2.89, 3945.66],
        [-2831.81, 2.89, 3945.66, -2837.64, 5.08, 3934.44, -2841.8, 2.89, 3938.56],
        [-2841.8, 2.89, 3938.56, -2837.64, 5.08, 3934.44, -2838.46, 5.08, 3933.86],
        [-2837.64, 5.08, 3934.44, -2835.26, 2.87, 3929.36, -2838.46, 5.08, 3933.86]
      ]
    }],
    outline: [[-2826.66, 3936.69], [-2832.04, 3944.27], [-2840.41, 3938.33], [-2835.03, 3930.75], [-2831.28, 3933.42], [-2830.7, 3932.6], [-2827.65, 3934.77], [-2828.23, 3935.58]],
    balconies: [
      { on: [[-2832.04, 3944.27], [-2826.66, 3936.69]], s0: 0.5, s1: 8.75, floors: [-3.84, -0.67], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2832.04, 3944.27], [-2826.66, 3936.69]], s: 4.65, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2831.45, 3937.74, 5.98]]
  },
  {
    // Its second half (1965, two storeys) under the lower saddle roof north-east of it (ridge 2.7; batch 4 of 11/1731/973,
    // 70 m², which holds OpenStreetMap's w1530844615, in no other module). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): built like the first.
    id: 'w1530844614', name: 'the second house of flats at Lengmattastrasse 14',
    exclude: [{ x: -2828.7, z: 3930.2, r: 3 }],
    floor: -6.86, storey: 3.3, base: -7.91, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530844615'],
    timber: { from: -3.56, colour: C.larch },
    parts: [
      { ring: [[-2834.24, 3931.31], [-2829.93, 3925.23], [-2823.55, 3929.76], [-2827.87, 3935.84]], roof: 0 },
      { ring: [[-2830.34, 3930.37], [-2831.51, 3932.02], [-2826.83, 3935.35], [-2825.66, 3933.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2831.51, 2.71, 3932.02, -2830.7, 2.71, 3932.6, -2830.34, 1.93, 3930.37],
        [-2830.34, 1.93, 3930.37, -2830.7, 2.71, 3932.6, -2825.66, 1.93, 3933.69],
        [-2830.7, 2.71, 3932.6, -2827.65, 2.71, 3934.77, -2825.66, 1.93, 3933.69],
        [-2827.65, 2.71, 3934.77, -2826.83, 2.71, 3935.35, -2825.66, 1.93, 3933.69],
        [-2831.28, 1.68, 3933.42, -2830.7, 1.68, 3932.6, -2831.95, 1.41, 3932.93],
        [-2830.7, 1.68, 3932.6, -2831.51, 1.35, 3932.02, -2831.95, 1.41, 3932.93],
        [-2831.95, 1.41, 3932.93, -2831.51, 1.35, 3932.02, -2834.24, 0.47, 3931.31],
        [-2830.11, 0.22, 3924.19, -2826.89, 1.71, 3927.39, -2826.46, 1.71, 3926.78],
        [-2826.46, 1.71, 3926.78, -2826.89, 1.71, 3927.39, -2822.51, 0.16, 3929.58],
        [-2828.23, 0.54, 3935.58, -2827.87, 0.4, 3935.83, -2827.65, 0.54, 3934.77],
        [-2827.65, 0.54, 3934.77, -2827.87, 0.4, 3935.83, -2826.83, 0.22, 3935.35],
        [-2827.87, 0.4, 3935.83, -2827.26, 0.16, 3936.27, -2826.83, 0.22, 3935.35],
        [-2826.83, 0.22, 3935.35, -2827.26, 0.16, 3936.27, -2825.66, 0.22, 3933.69],
        [-2827.26, 0.16, 3936.27, -2822.51, 0.16, 3929.58, -2825.66, 0.22, 3933.69],
        [-2822.51, 0.16, 3929.58, -2826.89, 1.71, 3927.39, -2825.66, 0.22, 3933.69],
        [-2825.66, 0.22, 3933.69, -2826.89, 1.71, 3927.39, -2829.46, 1.71, 3931],
        [-2829.46, 1.71, 3931, -2826.89, 1.71, 3927.39, -2830.34, 1.35, 3930.37],
        [-2826.89, 1.71, 3927.39, -2830.11, 0.22, 3924.19, -2830.34, 1.35, 3930.37],
        [-2830.11, 0.22, 3924.19, -2834.86, 0.22, 3930.87, -2830.34, 1.35, 3930.37],
        [-2834.86, 0.22, 3930.87, -2834.24, 0.47, 3931.31, -2830.34, 1.35, 3930.37],
        [-2834.24, 0.47, 3931.31, -2831.51, 1.35, 3932.02, -2830.34, 1.35, 3930.37]
      ]
    }],
    outline: [[-2827.87, 3935.84], [-2827.29, 3935.02], [-2826.83, 3935.35], [-2825.66, 3933.69], [-2826.11, 3933.37], [-2823.55, 3929.76], [-2829.93, 3925.23], [-2834.24, 3931.31]],
    balconies: [
      { on: [[-2827.87, 3935.84], [-2823.55, 3929.76]], s0: 3.25, s1: 6.75, floors: [-3.56], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2827.87, 3935.84], [-2823.55, 3929.76]], s: 3.73, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2830.39, 3933.92, 3.61]]
  },
  {
    // A hall of 1996 at Höfjistrasse 1.2 by the Landwasser under a saddle roof (ridge −57.3; batch 0 of 11/1731/970, 130
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render, a
    // row of windows and two grey doors are guessed.
    id: 'w128856476', name: 'the hall at Höfjistrasse 1.2',
    exclude: [{ x: -2817.8, z: 4340.2, r: 3 }],
    floor: -69.66, storey: 3.22, base: -70.71, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -66.44,
    parts: [
      { ring: [[-2819.43, 4348.17], [-2809.92, 4342.02], [-2816.17, 4332.36], [-2825.68, 4338.5]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2811.77, -57.27, 4337.33, -2812.61, -57.27, 4337.87, -2808.54, -59.34, 4342.32],
        [-2808.54, -59.34, 4342.32, -2812.61, -57.27, 4337.87, -2819.73, -59.34, 4349.55],
        [-2812.61, -57.27, 4337.87, -2822.12, -57.27, 4344.01, -2819.73, -59.34, 4349.55],
        [-2819.73, -59.34, 4349.55, -2822.12, -57.27, 4344.01, -2822.96, -57.27, 4344.56],
        [-2822.96, -57.27, 4344.56, -2822.12, -57.27, 4344.01, -2827.06, -60, 4338.21],
        [-2827.06, -60, 4338.21, -2822.12, -57.27, 4344.01, -2815.87, -60, 4330.98],
        [-2822.12, -57.27, 4344.01, -2812.61, -57.27, 4337.87, -2815.87, -60, 4330.98],
        [-2812.61, -57.27, 4337.87, -2811.77, -57.27, 4337.33, -2815.87, -60, 4330.98]
      ]
    }],
    outline: [[-2819.43, 4348.17], [-2809.92, 4342.02], [-2816.17, 4332.36], [-2825.68, 4338.5]],
    doors: [
      { on: [[-2816.17, 4332.36], [-2825.68, 4338.5]], s: 2.83, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2816.17, 4332.36], [-2825.68, 4338.5]], s: 8.49, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of 1962 at Bordweg 17 (two storeys) under a saddle roof (ridge −7.8; batch 2 of 11/1731/972, 117 m²) and its
    // higher part on the north-west (ridge −5.6; batch 3, OpenStreetMap's w1530844624, of the same address), with the shed
    // north of that (batch 0, OpenStreetMap's w1530844623, in no other module). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render under a top storey of larch boards, brown shutters
    // and timber balconies to the valley are guessed; the shed of boards.
    id: 'w128856386', name: 'the house at Bordweg 17',
    exclude: [{ x: -2815.1, z: 4069.2, r: 3 }, { x: -2807, z: 4075, r: 3 }, { x: -2814.9, z: 4062, r: 3 }],
    floor: -19.72, storey: 3.18, base: -20.77, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530844624', 'w1530844623'],
    timber: { from: -13.36, colour: C.larch },
    parts: [
      { ring: [[-2810.13, 4069.29], [-2813.25, 4064.15], [-2819.86, 4068.15], [-2816.09, 4074.37]], roof: 0 },
      { ring: [[-2814.09, 4073.16], [-2808.22, 4082.85], [-2800.21, 4077.99], [-2806.73, 4067.23], [-2813.11, 4071.1]], roof: 1 },
      { ring: [[-2816.82, 4066.3], [-2819.48, 4061.91], [-2813.26, 4058.14], [-2810.27, 4063.08], [-2812.93, 4064.69]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2820.55, -7.35, 4067.98, -2816.57, -5.63, 4066.15, -2816.82, -5.63, 4065.72],
        [-2816.82, -5.63, 4065.72, -2816.57, -5.63, 4066.15, -2813.09, -7.4, 4063.46],
        [-2809.71, -7.4, 4069.03, -2813.09, -7.4, 4063.46, -2810.13, -7.2, 4069.29],
        [-2813.09, -7.4, 4063.46, -2816.57, -5.63, 4066.15, -2810.13, -7.2, 4069.29],
        [-2810.13, -7.2, 4069.29, -2816.57, -5.63, 4066.15, -2813.11, -5.79, 4071.1],
        [-2816.57, -5.63, 4066.15, -2812.8, -5.63, 4072.37, -2813.11, -5.79, 4071.1],
        [-2813.11, -5.79, 4071.1, -2812.8, -5.63, 4072.37, -2812.46, -5.79, 4072.17],
        [-2812.46, -5.79, 4072.17, -2812.8, -5.63, 4072.37, -2812.2, -5.79, 4072.59],
        [-2812.2, -5.79, 4072.59, -2812.8, -5.63, 4072.37, -2812.54, -5.63, 4072.8],
        [-2812.54, -5.63, 4072.8, -2812.8, -5.63, 4072.37, -2816.26, -7.35, 4075.05],
        [-2812.8, -5.63, 4072.37, -2816.57, -5.63, 4066.15, -2816.26, -7.35, 4075.05],
        [-2816.57, -5.63, 4066.15, -2820.55, -7.35, 4067.98, -2816.26, -7.35, 4075.05]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2810.99, -7.8, 4069.81, -2804.47, -7.8, 4080.57, -2799.53, -10.01, 4078.16],
        [-2799.53, -10.01, 4078.16, -2804.47, -7.8, 4080.57, -2804.21, -7.8, 4081],
        [-2804.21, -7.8, 4081, -2804.47, -7.8, 4080.57, -2808.39, -9.86, 4083.53],
        [-2814.52, -9.86, 4073.42, -2808.39, -9.86, 4083.53, -2814.09, -9.65, 4073.16],
        [-2814.09, -9.65, 4073.16, -2808.39, -9.86, 4083.53, -2812.56, -8.89, 4072.23],
        [-2808.39, -9.86, 4083.53, -2804.47, -7.8, 4080.57, -2812.56, -8.89, 4072.23],
        [-2812.56, -8.89, 4072.23, -2804.47, -7.8, 4080.57, -2812.46, -8.85, 4072.17],
        [-2804.47, -7.8, 4080.57, -2810.99, -7.8, 4069.81, -2812.46, -8.85, 4072.17],
        [-2812.46, -8.85, 4072.17, -2810.99, -7.8, 4069.81, -2813.11, -8.85, 4071.1],
        [-2813.37, -8.85, 4070.67, -2813.11, -8.85, 4071.1, -2811.25, -7.8, 4069.38],
        [-2813.11, -8.85, 4071.1, -2810.99, -7.8, 4069.81, -2811.25, -7.8, 4069.38],
        [-2811.25, -7.8, 4069.38, -2810.99, -7.8, 4069.81, -2806.56, -10.01, 4066.55],
        [-2810.99, -7.8, 4069.81, -2799.53, -10.01, 4078.16, -2806.56, -10.01, 4066.55]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2816.35, -7.23, 4059.43, -2816.09, -7.23, 4059.86, -2813.09, -8.59, 4057.46],
        [-2812.67, -7.3, 4065.11, -2809.58, -8.59, 4063.25, -2812.93, -7.3, 4064.69],
        [-2812.93, -7.3, 4064.69, -2809.58, -8.59, 4063.25, -2813.25, -7.3, 4064.15],
        [-2809.58, -8.59, 4063.25, -2813.09, -8.59, 4057.46, -2813.25, -7.3, 4064.15],
        [-2813.09, -8.59, 4057.46, -2816.09, -7.23, 4059.86, -2813.25, -7.3, 4064.15],
        [-2813.25, -7.3, 4064.15, -2816.09, -7.23, 4059.86, -2813.43, -7.23, 4064.25],
        [-2813.43, -7.23, 4064.25, -2816.09, -7.23, 4059.86, -2816.82, -8.55, 4066.3],
        [-2817.25, -8.72, 4066.56, -2816.82, -8.55, 4066.3, -2820.16, -8.72, 4061.75],
        [-2816.82, -8.55, 4066.3, -2816.09, -7.23, 4059.86, -2820.16, -8.72, 4061.75],
        [-2816.09, -7.23, 4059.86, -2816.35, -7.23, 4059.43, -2820.16, -8.72, 4061.75]
      ]
    }],
    steps: [
      [-2816.09, -16.67, 4074.37, -2814.09, -16.67, 4073.16, -2816.09, -7.15, 4074.37],
      [-2814.09, -16.67, 4073.16, -2814.09, -6.6, 4073.16, -2816.09, -7.15, 4074.37],
      [-2816.09, -7.15, 4074.37, -2814.09, -6.6, 4073.16, -2812.91, -5.69, 4072.44],
      [-2814.09, -6.6, 4073.16, -2812.56, -5.84, 4072.23, -2812.91, -5.69, 4072.44],
      [-2812.91, -5.69, 4072.44, -2812.56, -5.84, 4072.23, -2812.8, -5.63, 4072.37],
      [-2812.56, -5.84, 4072.23, -2812.46, -5.79, 4072.17, -2812.8, -5.63, 4072.37]
    ],
    outline: [[-2814.09, 4073.16], [-2808.22, 4082.85], [-2800.21, 4077.99], [-2806.73, 4067.23], [-2810.13, 4069.29], [-2812.92, 4064.69], [-2810.27, 4063.08], [-2813.26, 4058.14], [-2819.48, 4061.91], [-2816.82, 4066.3], [-2819.86, 4068.15], [-2816.09, 4074.37], [-2813.69, 4072.33]],
    balconies: [
      { on: [[-2810.13, 4069.29], [-2813.25, 4064.15]], s0: 0.5, s1: 5.25, floors: [-13.36, -10.18], depth: 1.3, rail: 'timber' },
      { on: [[-2808.22, 4082.85], [-2800.21, 4077.99]], s0: 0.5, s1: 8.75, floors: [-16.54, -13.36], depth: 1.3, rail: 'timber' },
      { on: [[-2800.21, 4077.99], [-2806.73, 4067.23]], s0: 0.5, s1: 10.25, floors: [-16.54], depth: 1.3, rail: 'timber' },
      { on: [[-2800.21, 4077.99], [-2806.73, 4067.23]], s0: 0.5, s1: 12, floors: [-13.36], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2808.22, 4082.85], [-2800.21, 4077.99]], s: 4.68, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2805.9, 4076.47, -6.9]]
  },
  {
    // A barn of 1900 at Landwasserstrasse 37.2 under a saddle roof (ridge −57.9; batch 2 of 11/1731/970, 54 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot are guessed.
    id: 'w128856452', name: 'the barn at Landwasserstrasse 37.2',
    exclude: [{ x: -2808.6, z: 4256.5, r: 3 }],
    floor: -68.06, storey: 2.77, base: -69.11, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -65.29, colour: C.barn },
    winUpTo: -65.29,
    parts: [
      { ring: [[-2804.79, 4260.11], [-2804.96, 4252.81], [-2812.4, 4252.99], [-2812.22, 4260.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2808.57, -57.88, 4260.2, -2808.74, -57.88, 4252.9, -2812.91, -59.58, 4252.5],
        [-2812.91, -59.58, 4252.5, -2808.74, -57.88, 4252.9, -2808.76, -57.88, 4252.4],
        [-2808.76, -57.88, 4252.4, -2808.74, -57.88, 4252.9, -2804.47, -59.43, 4252.3],
        [-2808.74, -57.88, 4252.9, -2808.57, -57.88, 4260.2, -2804.47, -59.43, 4252.3],
        [-2804.47, -59.43, 4252.3, -2808.57, -57.88, 4260.2, -2804.27, -59.43, 4260.59],
        [-2804.27, -59.43, 4260.59, -2808.57, -57.88, 4260.2, -2808.56, -57.88, 4260.7],
        [-2808.56, -57.88, 4260.7, -2808.57, -57.88, 4260.2, -2812.71, -59.58, 4260.8],
        [-2808.57, -57.88, 4260.2, -2812.91, -59.58, 4252.5, -2812.71, -59.58, 4260.8]
      ]
    }],
    outline: [[-2804.79, 4260.11], [-2804.96, 4252.81], [-2812.4, 4252.99], [-2812.22, 4260.28]],
    doors: [
      { on: [[-2804.96, 4252.81], [-2812.4, 4252.99]], s: 3.72, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable of 1630 at Bordweg 19a (one storey) under a saddle roof (ridge −11.8; batch 1 of 11/1731/972, 76 m², which
    // holds OpenStreetMap's w1530844621 too, in no other module). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w1530844622', name: 'the stable at Bordweg 19a',
    exclude: [{ x: -2801.9, z: 4116, r: 3 }],
    floor: -22.55, storey: 2.74, base: -23.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1530844621'],
    timber: { from: -19.81, colour: C.barn },
    winUpTo: -19.81,
    parts: [
      { ring: [[-2810.95, 4117.31], [-2801.08, 4111.55], [-2800.87, 4111.85], [-2797.01, 4109.17], [-2792.98, 4114.99], [-2796.84, 4117.67], [-2797.34, 4116.95], [-2807.24, 4122.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2797.34, -13.83, 4116.95, -2801.08, -13.83, 4111.55, -2802.34, -11.77, 4119.98],
        [-2801.08, -13.83, 4111.55, -2806.14, -11.77, 4114.5, -2802.34, -11.77, 4119.98],
        [-2802.34, -11.77, 4119.98, -2806.14, -11.77, 4114.5, -2807.24, -13.83, 4122.94],
        [-2806.14, -11.77, 4114.5, -2810.95, -13.78, 4117.31, -2807.24, -13.83, 4122.94],
        [-2797.56, -15.96, 4117.09, -2797.06, -15.96, 4117.81, -2797.34, -16, 4116.95],
        [-2797.06, -15.96, 4117.81, -2792.98, -16.72, 4114.99, -2797.34, -16, 4116.95],
        [-2792.98, -16.72, 4114.99, -2797.01, -16.72, 4109.17, -2797.34, -16, 4116.95],
        [-2797.34, -16, 4116.95, -2797.01, -16.72, 4109.17, -2800.87, -16, 4111.85]
      ]
    }],
    outline: [[-2810.95, 4117.31], [-2801.08, 4111.55], [-2800.87, 4111.85], [-2797.01, 4109.17], [-2792.98, 4114.99], [-2796.84, 4117.67], [-2797.34, 4116.95], [-2807.24, 4122.94]],
    doors: [
      { on: [[-2801.08, 4111.55], [-2810.95, 4117.31]], s: 5.71, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2807.24, 4122.94], [-2797.34, 4116.95]], s: 5.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse at Bordweg 19 (two storeys) under a saddle roof (ridge −12.7; batch 4 of 11/1731/972, 126 m²), with its
    // stable of 1630 north of it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): a Walser house is guessed: a whitewashed ground floor under dark logs, green shutters, a carved balcony
    // to the valley.
    id: 'w128856461', name: 'the farmhouse at Bordweg 19',
    exclude: [{ x: -2799.1, z: 4124.8, r: 3 }],
    floor: -22.85, storey: 2.65, base: -23.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -17.55, colour: C.logs },
    parts: [
      { ring: [[-2797.56, 4117.09], [-2791.33, 4126.09], [-2800.66, 4132.55], [-2806.97, 4122.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2806.97, -15.06, 4122.78, -2800.66, -15.23, 4132.55, -2802.54, -12.72, 4120.1],
        [-2791.33, -15.05, 4126.09, -2797.56, -15.05, 4117.09, -2796.11, -12.72, 4129.39],
        [-2797.56, -15.05, 4117.09, -2802.54, -12.72, 4120.1, -2796.11, -12.72, 4129.39],
        [-2802.54, -12.72, 4120.1, -2800.66, -15.23, 4132.55, -2796.11, -12.72, 4129.39]
      ]
    }],
    outline: [[-2797.56, 4117.09], [-2791.33, 4126.09], [-2800.66, 4132.55], [-2806.97, 4122.78]],
    balconies: [
      { on: [[-2806.97, 4122.78], [-2800.66, 4132.55]], s0: 0.5, s1: 11, floors: [-20.2], depth: 1.1, rail: 'carved' },
      { on: [[-2806.97, 4122.78], [-2800.66, 4132.55]], s0: 0.5, s1: 3.5, floors: [-17.55], depth: 1.1, rail: 'carved' },
      { on: [[-2800.66, 4132.55], [-2791.33, 4126.09]], s0: 0.5, s1: 10.75, floors: [-20.2, -17.55], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2797.56, 4117.09], [-2806.97, 4122.78]], s: 5.5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2801.03, 4123.86, -11.82]]
  },
  {
    // A stable of 1972 at Lengmattastrasse 11.1 under a saddle roof (ridge −1.1; batch 7 of 11/1731/973, 85 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a
    // concrete foot are guessed.
    id: 'w128856440', name: 'the stable at Lengmattastrasse 11.1',
    exclude: [{ x: -2793.2, z: 3937, r: 3 }],
    floor: -11.51, storey: 2.8, base: -12.56, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -8.71, colour: C.barn },
    winUpTo: -8.71,
    parts: [
      { ring: [[-2786.61, 3934.7], [-2791.99, 3930.11], [-2799.76, 3939.54], [-2794.54, 3943.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2791.31, -1.09, 3940.21, -2796.6, -1.09, 3935.7, -2801.86, -2.64, 3939.72],
        [-2801.86, -2.64, 3939.72, -2796.6, -1.09, 3935.7, -2797.74, -1.09, 3934.72],
        [-2797.74, -1.09, 3934.72, -2796.6, -1.09, 3935.7, -2792.18, -3.08, 3927.98],
        [-2792.18, -3.08, 3927.98, -2796.6, -1.09, 3935.7, -2784.5, -3.08, 3934.53],
        [-2796.6, -1.09, 3935.7, -2791.31, -1.09, 3940.21, -2784.5, -3.08, 3934.53],
        [-2784.5, -3.08, 3934.53, -2791.31, -1.09, 3940.21, -2790.17, -1.09, 3941.18],
        [-2790.17, -1.09, 3941.18, -2791.31, -1.09, 3940.21, -2794.37, -2.64, 3946.11],
        [-2791.31, -1.09, 3940.21, -2801.86, -2.64, 3939.72, -2794.37, -2.64, 3946.11]
      ]
    }],
    outline: [[-2786.61, 3934.7], [-2791.99, 3930.11], [-2799.76, 3939.54], [-2794.54, 3943.99]],
    doors: [
      { on: [[-2794.54, 3943.99], [-2786.61, 3934.7]], s: 6.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2791.99, 3930.11], [-2799.76, 3939.54]], s: 6.11, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1930 at Landwasserstrasse 37.1 under a saddle roof (ridge −59.0; batch 3 of 11/1731/970, 61 m²) and the
    // lean-to west of it (batch 1, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128856480', name: 'the barn at Landwasserstrasse 37.1',
    exclude: [{ x: -2777.4, z: 4245.1, r: 3 }, { x: -2782.4, z: 4247.6, r: 3 }],
    floor: -67.05, storey: 3.13, base: -68.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -63.92, colour: C.barn },
    winUpTo: -63.92,
    parts: [
      { ring: [[-2780.35, 4250.15], [-2771.61, 4245.55], [-2774.47, 4240.1], [-2783.21, 4244.7]], roof: 0 },
      { ring: [[-2781.84, 4243.98], [-2781.98, 4243.7], [-2785.8, 4245.71], [-2782.77, 4251.48], [-2780.35, 4250.15], [-2783.21, 4244.7]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2770.93, -60.66, 4245.76, -2773.08, -59, 4242.76, -2780.56, -60.66, 4250.82],
        [-2773.08, -59, 4242.76, -2781.82, -59, 4247.35, -2780.56, -60.66, 4250.82],
        [-2780.56, -60.66, 4250.82, -2781.82, -59, 4247.35, -2782.26, -59, 4247.59],
        [-2782.26, -59, 4247.59, -2781.82, -59, 4247.35, -2783.89, -60.61, 4244.49],
        [-2781.82, -59, 4247.35, -2773.08, -59, 4242.76, -2783.89, -60.61, 4244.49],
        [-2783.89, -60.61, 4244.49, -2773.08, -59, 4242.76, -2774.27, -60.61, 4239.43],
        [-2774.27, -60.61, 4239.43, -2773.08, -59, 4242.76, -2772.64, -59, 4242.53],
        [-2773.08, -59, 4242.76, -2770.93, -60.66, 4245.76, -2772.64, -59, 4242.53]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2781.84, -61.17, 4243.98, -2781.98, -61.17, 4243.7, -2783.21, -61.37, 4244.7],
        [-2778.97, -61.17, 4249.43, -2780.35, -61.37, 4250.15, -2778.95, -61.17, 4249.47],
        [-2778.95, -61.17, 4249.47, -2780.35, -61.37, 4250.15, -2782.77, -61.73, 4251.48],
        [-2780.35, -61.37, 4250.15, -2780.67, -61.37, 4249.53, -2782.77, -61.73, 4251.48],
        [-2780.67, -61.37, 4249.53, -2783.01, -61.37, 4245.09, -2782.77, -61.73, 4251.48],
        [-2782.77, -61.73, 4251.48, -2783.01, -61.37, 4245.09, -2785.8, -61.73, 4245.71],
        [-2783.01, -61.37, 4245.09, -2783.21, -61.37, 4244.7, -2785.8, -61.73, 4245.71],
        [-2783.21, -61.37, 4244.7, -2781.98, -61.17, 4243.7, -2785.8, -61.73, 4245.71]
      ]
    }],
    outline: [[-2780.35, 4250.15], [-2771.61, 4245.55], [-2774.47, 4240.1], [-2781.84, 4243.98], [-2781.98, 4243.7], [-2785.8, 4245.71], [-2782.77, 4251.48]],
    doors: [
      { on: [[-2781.98, 4243.7], [-2785.8, 4245.71]], s: 2.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2774.47, 4240.1], [-2783.21, 4244.7]], s: 4.94, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2009 at Lengmattastrasse 11 (three storeys) under a saddle roof (ridge −3.9; batch 7 of 11/1731/974, 106
    // m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a top storey of larch boards, dark frames and balconies of glass to the valley are guessed after the newer houses of
    // the farms and houses of the Bordweg (about 1530–1550 m).
    id: 'w965237037', name: 'the house at Lengmattastrasse 11',
    exclude: [{ x: -2762.8, z: 3887.3, r: 3 }],
    floor: -16.02, storey: 2.65, base: -17.07, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -10.72, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-2756.09, 3887.99], [-2759.69, 3885.02], [-2757.64, 3882.53], [-2761.46, 3879.38], [-2769.5, 3889.1], [-2762.07, 3895.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2755.03, -6.79, 3887.89, -2759.04, -3.9, 3891.58, -2758.47, -3.9, 3892.05],
        [-2758.47, -3.9, 3892.05, -2759.04, -3.9, 3891.58, -2761.97, -6.67, 3896.3],
        [-2759.04, -3.9, 3891.58, -2766.47, -3.9, 3885.44, -2761.97, -6.67, 3896.3],
        [-2761.97, -6.67, 3896.3, -2766.47, -3.9, 3885.44, -2770.55, -6.67, 3889.21],
        [-2770.55, -6.67, 3889.21, -2766.47, -3.9, 3885.44, -2767.05, -3.9, 3884.96],
        [-2767.05, -3.9, 3884.96, -2766.47, -3.9, 3885.44, -2761.57, -8.51, 3878.32],
        [-2756.59, -8.51, 3882.43, -2761.57, -8.51, 3878.32, -2758.64, -6.79, 3884.92],
        [-2761.57, -8.51, 3878.32, -2766.47, -3.9, 3885.44, -2758.64, -6.79, 3884.92],
        [-2766.47, -3.9, 3885.44, -2759.04, -3.9, 3891.58, -2758.64, -6.79, 3884.92],
        [-2759.04, -3.9, 3891.58, -2755.03, -6.79, 3887.89, -2758.64, -6.79, 3884.92]
      ]
    }],
    outline: [[-2756.09, 3887.99], [-2759.69, 3885.02], [-2757.64, 3882.53], [-2761.46, 3879.38], [-2769.5, 3889.1], [-2762.07, 3895.24]],
    balconies: [
      { on: [[-2756.09, 3887.99], [-2759.69, 3885.02]], s0: 0.5, s1: 4, floors: [-13.37, -10.72], depth: 1.6, rail: 'glass' },
      { on: [[-2757.64, 3882.53], [-2761.46, 3879.38]], s0: 0.5, s1: 4.25, floors: [-10.72], depth: 1.6, rail: 'glass' },
      { on: [[-2762.07, 3895.24], [-2756.09, 3887.99]], s0: 5, s1: 8.75, floors: [-13.37], depth: 1.6, rail: 'glass' },
      { on: [[-2762.07, 3895.24], [-2756.09, 3887.99]], s0: 0.5, s1: 8.75, floors: [-10.72], depth: 1.6, rail: 'glass' },
      { on: [[-2762.07, 3895.24], [-2756.09, 3887.99]], s0: 1.5, s1: 7.75, floors: [-8.07], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-2761.46, 3879.38], [-2769.5, 3889.1]], s: 6.31, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A hay barn of 1900 at Höfjistrasse 5.1 under a saddle roof (ridge 1.4; batch 1 of 11/1731/968, 58 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed.
    id: 'w128856471', name: 'the barn at Höfjistrasse 5.1',
    exclude: [{ x: -2760.9, z: 4514.8, r: 3 }],
    floor: -8.46, storey: 2.69, base: -9.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.77, colour: C.barn },
    winUpTo: -5.77,
    parts: [
      { ring: [[-2759.72, 4519.91], [-2756, 4511.34], [-2761.6, 4509.58], [-2762.62, 4511.93], [-2763.45, 4511.57], [-2765.91, 4517.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2763.19, 1.38, 4519.22, -2762.89, 1.38, 4518.54, -2766.89, -0.25, 4517.62],
        [-2763.84, -0.25, 4510.58, -2766.89, -0.25, 4517.62, -2763.01, 0.12, 4510.95],
        [-2766.89, -0.25, 4517.62, -2762.89, 1.38, 4518.54, -2763.01, 0.12, 4510.95],
        [-2762.89, 1.38, 4518.54, -2759.32, 1.38, 4510.3, -2763.01, 0.12, 4510.95],
        [-2763.01, 0.12, 4510.95, -2759.32, 1.38, 4510.3, -2762.02, 0.12, 4508.66],
        [-2762.02, 0.12, 4508.66, -2759.32, 1.38, 4510.3, -2759.02, 1.38, 4509.6],
        [-2759.02, 1.38, 4509.6, -2759.32, 1.38, 4510.3, -2754.98, -0.33, 4510.87],
        [-2754.98, -0.33, 4510.87, -2759.32, 1.38, 4510.3, -2759.33, -0.33, 4520.9],
        [-2759.32, 1.38, 4510.3, -2762.89, 1.38, 4518.54, -2759.33, -0.33, 4520.9],
        [-2762.89, 1.38, 4518.54, -2763.19, 1.38, 4519.22, -2759.33, -0.33, 4520.9]
      ]
    }],
    outline: [[-2759.72, 4519.91], [-2756, 4511.34], [-2761.6, 4509.58], [-2762.62, 4511.93], [-2763.45, 4511.57], [-2765.91, 4517.23]],
    doors: [
      { on: [[-2763.45, 4511.57], [-2765.91, 4517.23]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2759.72, 4519.91], [-2756, 4511.34]], s: 4.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Bordweg 15.1 under a saddle roof (ridge −5.7; batch 2 of 11/1731/973, 199 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128856424', name: 'the barn at Bordweg 15.1',
    exclude: [{ x: -2759.2, z: 3983.5, r: 3 }],
    floor: -18.51, storey: 3.3, base: -19.56, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -15.21, colour: C.barn },
    winUpTo: -15.21,
    parts: [
      { ring: [[-2756.59, 3993.23], [-2749.94, 3979.77], [-2761.83, 3973.89], [-2768.48, 3987.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2762.93, -5.65, 3991.21, -2762.48, -5.65, 3990.32, -2769.82, -8.53, 3987.81],
        [-2769.82, -8.53, 3987.81, -2762.48, -5.65, 3990.32, -2762.28, -8.53, 3972.55],
        [-2762.48, -5.65, 3990.32, -2755.83, -5.65, 3976.86, -2762.28, -8.53, 3972.55],
        [-2762.28, -8.53, 3972.55, -2755.83, -5.65, 3976.86, -2755.39, -5.65, 3975.96],
        [-2755.39, -5.65, 3975.96, -2755.83, -5.65, 3976.86, -2748.6, -8.42, 3979.31],
        [-2755.83, -5.65, 3976.86, -2762.48, -5.65, 3990.32, -2748.6, -8.42, 3979.31],
        [-2748.6, -8.42, 3979.31, -2762.48, -5.65, 3990.32, -2756.14, -8.42, 3994.57],
        [-2762.48, -5.65, 3990.32, -2762.93, -5.65, 3991.21, -2756.14, -8.42, 3994.57]
      ]
    }],
    outline: [[-2756.59, 3993.23], [-2749.94, 3979.77], [-2761.83, 3973.89], [-2768.48, 3987.36]],
    doors: [
      { on: [[-2768.48, 3987.36], [-2756.59, 3993.23]], s: 6.63, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2761.83, 3973.89], [-2768.48, 3987.36]], s: 7.51, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 2009 at Bordweg 2 (two storeys) under a saddle roof (ridge −6.5; batch 9 of 11/1731/974, 109 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under larch
    // boards, dark frames and balconies of glass are guessed.
    id: 'w965237038', name: 'the house at Bordweg 2',
    exclude: [{ x: -2745.8, z: 3909.3, r: 3 }],
    floor: -19.29, storey: 2.65, base: -20.34, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -11.34, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-2743.76, 3916.36], [-2738.76, 3907.25], [-2747.95, 3902.21], [-2752.95, 3911.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2748.63, -6.46, 3914.55, -2748.27, -6.46, 3913.89, -2753.97, -8.82, 3911.62],
        [-2753.97, -8.82, 3911.62, -2748.27, -6.46, 3913.89, -2748.25, -8.82, 3901.19],
        [-2748.27, -6.46, 3913.89, -2743.27, -6.46, 3904.77, -2748.25, -8.82, 3901.19],
        [-2748.25, -8.82, 3901.19, -2743.27, -6.46, 3904.77, -2742.91, -6.46, 3904.11],
        [-2742.91, -6.46, 3904.11, -2743.27, -6.46, 3904.77, -2737.74, -8.81, 3906.95],
        [-2743.27, -6.46, 3904.77, -2748.27, -6.46, 3913.89, -2737.74, -8.81, 3906.95],
        [-2737.74, -8.81, 3906.95, -2748.27, -6.46, 3913.89, -2743.46, -8.82, 3917.38],
        [-2748.27, -6.46, 3913.89, -2748.63, -6.46, 3914.55, -2743.46, -8.82, 3917.38]
      ]
    }],
    outline: [[-2743.76, 3916.36], [-2738.76, 3907.25], [-2747.95, 3902.21], [-2752.95, 3911.32]],
    balconies: [
      { on: [[-2743.76, 3916.36], [-2738.76, 3907.25]], s0: 0.5, s1: 9.75, floors: [-16.64, -13.99, -11.34], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-2747.95, 3902.21], [-2752.95, 3911.32]], s: 5.2, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A house of 2021 at Bordweg 15a (two storeys) under a saddle roof (ridge −10.1; batch 1 of 11/1731/973, 37 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under larch
    // boards, dark frames are guessed after the newest houses of the farms and houses of the Bordweg (about 1530–1550 m).
    id: 'w128856393', name: 'the house at Bordweg 15a',
    exclude: [{ x: -2741.9, z: 3984.8, r: 3 }],
    floor: -19.56, storey: 3.3, base: -20.61, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -16.26, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-2740.18, 3988.75], [-2738.12, 3982.94], [-2743.73, 3980.95], [-2745.8, 3986.75]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2739.72, -10.14, 3989.71, -2737.16, -12.8, 3982.49, -2746.75, -10.14, 3987.21],
        [-2746.75, -10.14, 3987.21, -2737.16, -12.8, 3982.49, -2744.19, -12.8, 3979.99]
      ]
    }],
    outline: [[-2740.18, 3988.75], [-2738.12, 3982.94], [-2743.73, 3980.95], [-2745.8, 3986.75]],
    doors: [
      { on: [[-2745.8, 3986.75], [-2740.18, 3988.75]], s: 2.98, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A farmhouse of 1900 at Bordweg 15 (two storeys) under a saddle roof (ridge −8.8; batch 5 of 11/1731/973, 156 m²),
    // the lower roof along its north-east (ridge −12.3; batch 3) and the shed at its east end (batch 0, which holds
    // OpenStreetMap's w128856530, in no other module). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, brown shutters, a
    // carved balcony to the valley; the shed of boards.
    id: 'w128856529', name: 'the farmhouse at Bordweg 15',
    exclude: [{ x: -2741.5, z: 4007, r: 3 }, { x: -2736.5, z: 4001.2, r: 3 }, { x: -2727.8, z: 4006.2, r: 3 }],
    floor: -21.34, storey: 3.3, base: -22.39, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w128856530'],
    timber: { from: -14.74, colour: C.logs },
    parts: [
      { ring: [[-2738.06, 4015.28], [-2750.28, 4008.36], [-2745.06, 3998.74], [-2732.75, 4005.3]], roof: 0 },
      { ring: [[-2745.06, 3998.74], [-2743.21, 3995.34], [-2727.87, 4003.28], [-2728.97, 4003.17], [-2730.9, 4007.43], [-2732.75, 4005.3]], roof: 1, colour: C.barn, timber: 'all' },
      { ring: [[-2728.97, 4003.17], [-2724.74, 4005.09], [-2726.67, 4009.35], [-2730.9, 4007.43]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2737.76, -11.23, 4016.31, -2735.34, -8.8, 4010.17, -2751.29, -11.08, 4008.65],
        [-2735.34, -8.8, 4010.17, -2747.69, -8.8, 4003.59, -2751.29, -11.08, 4008.65],
        [-2751.29, -11.08, 4008.65, -2747.69, -8.8, 4003.59, -2748.35, -8.8, 4003.24],
        [-2748.35, -8.8, 4003.24, -2747.69, -8.8, 4003.59, -2745.36, -11.12, 3997.73],
        [-2747.69, -8.8, 4003.59, -2735.34, -8.8, 4010.17, -2745.36, -11.12, 3997.73],
        [-2745.36, -11.12, 3997.73, -2735.34, -8.8, 4010.17, -2731.73, -11.12, 4004.99],
        [-2731.73, -11.12, 4004.99, -2735.34, -8.8, 4010.17, -2734.68, -8.8, 4010.52],
        [-2735.34, -8.8, 4010.17, -2737.76, -11.23, 4016.31, -2734.68, -8.8, 4010.52]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2745.11, -12.31, 3997.38, -2744.44, -12.31, 3997.73, -2743.53, -13.52, 3994.33],
        [-2727.35, -13.14, 4003.9, -2726.86, -13.52, 4002.96, -2728.03, -13.13, 4003.59],
        [-2728.03, -13.13, 4003.59, -2726.86, -13.52, 4002.96, -2728.97, -13.11, 4003.17],
        [-2726.86, -13.52, 4002.96, -2743.53, -13.52, 3994.33, -2728.97, -13.11, 4003.17],
        [-2743.53, -13.52, 3994.33, -2744.44, -12.31, 3997.73, -2728.97, -13.11, 4003.17],
        [-2728.97, -13.11, 4003.17, -2744.44, -12.31, 3997.73, -2729.48, -12.67, 4004.31],
        [-2744.44, -12.31, 3997.73, -2729.1, -12.31, 4005.66, -2729.48, -12.67, 4004.31],
        [-2729.48, -12.67, 4004.31, -2729.1, -12.31, 4005.66, -2729.08, -12.33, 4005.61],
        [-2729.13, -12.33, 4005.7, -2729.1, -12.31, 4005.66, -2730.21, -12.67, 4005.9],
        [-2729.5, -13.47, 4008.06, -2730.9, -13.51, 4007.43, -2729.55, -13.52, 4008.16],
        [-2729.55, -13.52, 4008.16, -2730.9, -13.51, 4007.43, -2733.25, -13.52, 4006.24],
        [-2730.9, -13.51, 4007.43, -2730.6, -13.14, 4006.77, -2733.25, -13.52, 4006.24],
        [-2733.25, -13.52, 4006.24, -2730.6, -13.14, 4006.77, -2732.9, -13.14, 4005.58],
        [-2732.9, -13.14, 4005.58, -2730.6, -13.14, 4006.77, -2732.75, -12.98, 4005.3],
        [-2730.6, -13.14, 4006.77, -2730.21, -12.67, 4005.9, -2732.75, -12.98, 4005.3],
        [-2730.21, -12.67, 4005.9, -2729.1, -12.31, 4005.66, -2732.75, -12.98, 4005.3],
        [-2729.1, -12.31, 4005.66, -2744.44, -12.31, 3997.73, -2732.75, -12.98, 4005.3],
        [-2732.75, -12.98, 4005.3, -2744.44, -12.31, 3997.73, -2744.99, -12.9, 3998.78],
        [-2744.99, -12.9, 3998.78, -2744.44, -12.31, 3997.73, -2745.06, -12.9, 3998.74],
        [-2744.44, -12.31, 3997.73, -2745.11, -12.31, 3997.38, -2745.06, -12.9, 3998.74],
        [-2745.11, -12.31, 3997.38, -2746.22, -13.52, 3999.53, -2745.06, -12.9, 3998.74],
        [-2746.22, -13.52, 3999.53, -2745.65, -13.52, 3999.83, -2745.06, -12.9, 3998.74]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2730.21, -13.03, 4005.9, -2728.95, -12.22, 4008.31, -2729.13, -12.69, 4005.7],
        [-2729.13, -12.69, 4005.7, -2728.95, -12.22, 4008.31, -2729.08, -12.69, 4005.61],
        [-2728.95, -12.22, 4008.31, -2727.02, -12.22, 4004.05, -2729.08, -12.69, 4005.61],
        [-2729.08, -12.69, 4005.61, -2727.02, -12.22, 4004.05, -2729.48, -13.03, 4004.31],
        [-2729.71, -13.22, 4003.59, -2729.48, -13.03, 4004.31, -2729.21, -13.22, 4002.51],
        [-2729.48, -13.03, 4004.31, -2727.02, -12.22, 4004.05, -2729.21, -13.22, 4002.51],
        [-2729.21, -13.22, 4002.51, -2727.02, -12.22, 4004.05, -2726.81, -12.22, 4003.6],
        [-2726.81, -12.22, 4003.6, -2727.02, -12.22, 4004.05, -2724.08, -13.22, 4004.84],
        [-2727.02, -12.22, 4004.05, -2728.95, -12.22, 4008.31, -2724.08, -13.22, 4004.84],
        [-2724.08, -13.22, 4004.84, -2728.95, -12.22, 4008.31, -2726.43, -13.22, 4010.01],
        [-2726.43, -13.22, 4010.01, -2728.95, -12.22, 4008.31, -2729.16, -12.22, 4008.77],
        [-2729.16, -12.22, 4008.77, -2728.95, -12.22, 4008.31, -2731.56, -13.22, 4007.67],
        [-2728.95, -12.22, 4008.31, -2730.21, -13.03, 4005.9, -2731.56, -13.22, 4007.67],
        [-2730.21, -13.03, 4005.9, -2730.81, -13.22, 4006.02, -2731.56, -13.22, 4007.67]
      ]
    }],
    outline: [[-2750.28, 4008.36], [-2738.06, 4015.28], [-2732.75, 4005.3], [-2730.9, 4007.43], [-2726.67, 4009.35], [-2724.74, 4005.09], [-2728.97, 4003.17], [-2727.87, 4003.28], [-2743.21, 3995.34]],
    balconies: [
      { on: [[-2738.06, 4015.28], [-2732.75, 4005.3]], s0: 0.5, s1: 10.75, floors: [-18.04, -14.74], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2745.06, 3998.74], [-2750.28, 4008.36]], s: 5.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2739.92, 4001.08, -11.41]]
  },
  {
    // A house at Lengmattastrasse 9 (three storeys) under a saddle roof (ridge −4.6; batch 3 of 11/1731/974, 177 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a top
    // storey of larch boards, green shutters and timber balconies are guessed after the farms and houses of the Bordweg
    // (about 1530–1550 m).
    id: 'w128856514', name: 'the house at Lengmattastrasse 9',
    exclude: [{ x: -2738.1, z: 3855.8, r: 3 }],
    floor: -17.23, storey: 2.92, base: -18.28, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -11.39, colour: C.larch },
    parts: [
      { ring: [[-2730.75, 3849.64], [-2743.26, 3847.16], [-2745.67, 3859.3], [-2739.92, 3860.44], [-2740.45, 3863.14], [-2733.69, 3864.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2730.95, -4.62, 3855.77, -2731.93, -4.62, 3855.57, -2732.91, -8.49, 3865.65],
        [-2741.63, -8.49, 3863.92, -2732.91, -8.49, 3865.65, -2741.09, -7.44, 3861.23],
        [-2732.91, -8.49, 3865.65, -2731.93, -4.62, 3855.57, -2741.09, -7.44, 3861.23],
        [-2731.93, -4.62, 3855.57, -2744.43, -4.62, 3853.09, -2741.09, -7.44, 3861.23],
        [-2741.09, -7.44, 3861.23, -2744.43, -4.62, 3853.09, -2746.84, -7.44, 3860.09],
        [-2746.84, -7.44, 3860.09, -2744.43, -4.62, 3853.09, -2745.42, -4.62, 3852.9],
        [-2745.42, -4.62, 3852.9, -2744.43, -4.62, 3853.09, -2744.04, -7.28, 3845.98],
        [-2744.04, -7.28, 3845.98, -2744.43, -4.62, 3853.09, -2729.58, -7.28, 3848.85],
        [-2744.43, -4.62, 3853.09, -2731.93, -4.62, 3855.57, -2729.58, -7.28, 3848.85],
        [-2731.93, -4.62, 3855.57, -2730.95, -4.62, 3855.77, -2729.58, -7.28, 3848.85]
      ]
    }],
    outline: [[-2730.75, 3849.64], [-2743.26, 3847.16], [-2745.67, 3859.3], [-2739.92, 3860.44], [-2740.45, 3863.14], [-2733.69, 3864.47]],
    balconies: [
      { on: [[-2733.69, 3864.47], [-2730.75, 3849.64]], s0: 0.5, s1: 3, floors: [-14.31], depth: 1.3, rail: 'timber' },
      { on: [[-2733.69, 3864.47], [-2730.75, 3849.64]], s0: 0.5, s1: 14.5, floors: [-11.39], depth: 1.3, rail: 'timber' },
      { on: [[-2733.69, 3864.47], [-2730.75, 3849.64]], s0: 5.5, s1: 12.75, floors: [-8.47], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2743.26, 3847.16], [-2745.67, 3859.3]], s: 6.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2735.84, 3853.88, -3.72]]
  },
  {
    // A house at Bordweg 4 (three storeys) under saddle roofs over a notched plan (ridges −4.3, −5.0 and −7.2; batches 10,
    // 2 and 6 of 11/1731/974) and the flat-roofed part on its east (−12.5; batch 5); the slab at the ground before it
    // (batches 0 and 13) is a terrace, taken out. No photograph shows it (Mapillary has no views here; no web search for
    // an unnamed building): off-white render under a top storey of larch boards, green shutters, timber balconies are
    // guessed after the farms and houses of the Bordweg (about 1530–1550 m).
    id: 'w128856524', name: 'the house at Bordweg 4',
    exclude: [{ x: -2728.5, z: 3891.3, r: 3 }, { x: -2724.4, z: 3888.4, r: 3 }, { x: -2721.3, z: 3891.7, r: 3 }, { x: -2734.3, z: 3891.5, r: 3 }, { x: -2731.1, z: 3896.8, r: 3 }, { x: -2731.1, z: 3897.1, r: 3 }],
    floor: -20.44, storey: 2.78, base: -21.49, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -12.1, colour: C.larch },
    parts: [
      { ring: [[-2732.5, 3887.99], [-2736.87, 3892.89], [-2734.4, 3895.09], [-2733.52, 3894.09], [-2729.64, 3897.55], [-2724.29, 3893.56], [-2719.34, 3888.02], [-2724.55, 3883.37], [-2726.72, 3885.8], [-2727.38, 3885.21], [-2731.03, 3889.3]], roof: 0 },
      { ring: [[-2722.22, 3895.42], [-2724.29, 3893.56], [-2719.38, 3888.06], [-2717.31, 3889.91]], top: -12.47, railing: [0.3, 0.17, 0.08] }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2726.8, -6.29, 3884.38, -2727.46, -6.29, 3883.79, -2728.49, -5.36, 3886.28],
        [-2727.46, -6.29, 3883.79, -2731.11, -4.28, 3887.89, -2728.49, -5.36, 3886.28],
        [-2731.11, -4.28, 3887.89, -2730.36, -4.28, 3888.55, -2728.49, -5.36, 3886.28],
        [-2728.49, -5.36, 3886.28, -2730.36, -4.28, 3888.55, -2728.4, -5.36, 3886.35],
        [-2727.38, -5.92, 3885.21, -2728.4, -5.36, 3886.35, -2726.72, -5.92, 3885.8],
        [-2722.51, -5.92, 3889.55, -2726.72, -5.92, 3885.8, -2723.53, -5.36, 3890.7],
        [-2726.72, -5.92, 3885.8, -2728.4, -5.36, 3886.35, -2723.53, -5.36, 3890.7],
        [-2728.4, -5.36, 3886.35, -2730.36, -4.28, 3888.55, -2723.53, -5.36, 3890.7],
        [-2730.36, -4.28, 3888.55, -2725.49, -4.28, 3892.9, -2723.53, -5.36, 3890.7],
        [-2723.53, -5.36, 3890.7, -2725.49, -4.28, 3892.9, -2722.79, -5.36, 3891.37],
        [-2722.79, -5.36, 3891.37, -2725.49, -4.28, 3892.9, -2724.75, -4.28, 3893.56],
        [-2724.75, -4.28, 3893.56, -2725.49, -4.28, 3892.9, -2729.56, -6.87, 3898.96],
        [-2734.18, -6.87, 3894.84, -2733.44, -6.87, 3895.5, -2733.52, -6.51, 3894.09],
        [-2733.44, -6.87, 3895.5, -2729.56, -6.87, 3898.96, -2733.52, -6.51, 3894.09],
        [-2729.56, -6.87, 3898.96, -2725.49, -4.28, 3892.9, -2733.52, -6.51, 3894.09],
        [-2734.51, -6.51, 3893.2, -2733.52, -6.51, 3894.09, -2732.73, -5.55, 3891.21],
        [-2733.52, -6.51, 3894.09, -2725.49, -4.28, 3892.9, -2732.73, -5.55, 3891.21],
        [-2725.49, -4.28, 3892.9, -2730.36, -4.28, 3888.55, -2732.73, -5.55, 3891.21],
        [-2732.73, -5.55, 3891.21, -2730.36, -4.28, 3888.55, -2733.48, -5.55, 3890.54],
        [-2730.36, -4.28, 3888.55, -2731.11, -4.28, 3887.89, -2733.48, -5.55, 3890.54],
        [-2722.53, -7.18, 3891.59, -2722.79, -7.18, 3891.37, -2725.29, -8.08, 3892.67],
        [-2725.29, -8.08, 3892.67, -2722.79, -7.18, 3891.37, -2723.58, -7.2, 3890.75],
        [-2723.58, -7.2, 3890.75, -2722.79, -7.18, 3891.37, -2723.53, -7.18, 3890.7],
        [-2723.53, -7.18, 3890.7, -2722.79, -7.18, 3891.37, -2722.51, -7.74, 3889.55],
        [-2722.79, -7.18, 3891.37, -2722.53, -7.18, 3891.59, -2722.51, -7.74, 3889.55],
        [-2730.91, -8.42, 3888.99, -2730.82, -8.42, 3889.07, -2728.49, -7.18, 3886.28],
        [-2730.82, -8.42, 3889.07, -2728.4, -7.18, 3886.35, -2728.49, -7.18, 3886.28],
        [-2728.4, -7.18, 3886.35, -2727.38, -7.74, 3885.21, -2728.49, -7.18, 3886.28],
        [-2728.49, -7.18, 3886.28, -2727.38, -7.74, 3885.21, -2726.8, -8.11, 3884.38],
        [-2727.38, -7.74, 3885.21, -2726.72, -7.74, 3885.8, -2726.8, -8.11, 3884.38],
        [-2726.8, -8.11, 3884.38, -2726.72, -7.74, 3885.8, -2724.63, -9.31, 3881.96],
        [-2726.72, -7.74, 3885.8, -2722.51, -7.74, 3889.55, -2724.63, -9.31, 3881.96],
        [-2724.63, -9.31, 3881.96, -2722.51, -7.74, 3889.55, -2717.93, -9.31, 3887.94],
        [-2717.93, -9.31, 3887.94, -2722.51, -7.74, 3889.55, -2721.79, -7.18, 3892.26],
        [-2722.51, -7.74, 3889.55, -2722.53, -7.18, 3891.59, -2721.79, -7.18, 3892.26],
        [-2721.79, -7.18, 3892.26, -2722.53, -7.18, 3891.59, -2724.21, -8.42, 3894.97],
        [-2722.53, -7.18, 3891.59, -2725.29, -8.08, 3892.67, -2724.21, -8.42, 3894.97],
        [-2725.29, -8.08, 3892.67, -2725.95, -8.42, 3893.42, -2724.21, -8.42, 3894.97],
        [-2734.95, -4.95, 3889.23, -2734.2, -4.95, 3889.9, -2732.58, -6.76, 3886.57],
        [-2730.36, -6.76, 3888.55, -2732.58, -6.76, 3886.57, -2731.03, -6.25, 3889.3],
        [-2732.58, -6.76, 3886.57, -2734.2, -4.95, 3889.9, -2731.03, -6.25, 3889.3],
        [-2734.2, -4.95, 3889.9, -2733.48, -4.95, 3890.54, -2731.03, -6.25, 3889.3],
        [-2731.03, -6.25, 3889.3, -2733.48, -4.95, 3890.54, -2732.73, -4.95, 3891.21],
        [-2732.73, -4.95, 3891.21, -2733.48, -4.95, 3890.54, -2734.51, -5.91, 3893.2],
        [-2733.48, -4.95, 3890.54, -2734.2, -4.95, 3889.9, -2734.51, -5.91, 3893.2],
        [-2734.2, -4.95, 3889.9, -2734.95, -4.95, 3889.23, -2734.51, -5.91, 3893.2],
        [-2733.52, -5.91, 3894.09, -2734.51, -5.91, 3893.2, -2734.18, -6.26, 3894.84],
        [-2733.44, -6.26, 3895.5, -2734.18, -6.26, 3894.84, -2734.32, -6.74, 3896.5],
        [-2734.32, -6.74, 3896.5, -2734.18, -6.26, 3894.84, -2738.28, -6.74, 3892.97],
        [-2734.18, -6.26, 3894.84, -2734.51, -5.91, 3893.2, -2738.28, -6.74, 3892.97],
        [-2734.51, -5.91, 3893.2, -2734.95, -4.95, 3889.23, -2738.28, -6.74, 3892.97]
      ]
    }],
    outline: [[-2732.5, 3887.99], [-2736.87, 3892.89], [-2734.4, 3895.09], [-2733.52, 3894.09], [-2729.64, 3897.55], [-2724.29, 3893.56], [-2722.22, 3895.42], [-2717.31, 3889.91], [-2719.38, 3888.06], [-2719.34, 3888.02], [-2724.55, 3883.37], [-2726.72, 3885.8], [-2727.38, 3885.21], [-2731.03, 3889.3]],
    balconies: [
      { on: [[-2719.34, 3888.02], [-2724.55, 3883.37]], s0: 0.5, s1: 3.75, floors: [-17.66], depth: 1.3, rail: 'timber' },
      { on: [[-2719.34, 3888.02], [-2724.55, 3883.37]], s0: 0.5, s1: 6.25, floors: [-14.88, -12.1], depth: 1.3, rail: 'timber' },
      { on: [[-2722.22, 3895.42], [-2717.31, 3889.91]], s0: 2.25, s1: 6.75, floors: [-17.66], depth: 1.3, rail: 'timber' },
      { on: [[-2722.22, 3895.42], [-2717.31, 3889.91]], s0: 0.5, s1: 6.75, floors: [-14.88], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2724.55, 3883.37], [-2726.72, 3885.8]], s: 1.63, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2729.48, 3890.55, -3.38]]
  },
  {
    // A house at Lengmattastrasse 5 (two storeys) under a saddle roof (ridge −6.1; batch 1 of 11/1731/974, 91 m²) and the
    // lower part on its north (batch 4, which holds OpenStreetMap's w1530844613, in no other module). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of dark
    // logs, brown shutters are guessed.
    id: 'w128856512', name: 'the house at Lengmattastrasse 5',
    exclude: [{ x: -2723.7, z: 3824.1, r: 3 }, { x: -2724.8, z: 3829.3, r: 3 }],
    floor: -15.63, storey: 3.3, base: -16.68, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1530844613'],
    timber: { from: -12.33, colour: C.logs },
    parts: [
      { ring: [[-2717.99, 3826.49], [-2718.73, 3826.49], [-2718.74, 3825.58], [-2729.46, 3825.61], [-2729.48, 3821.79], [-2718, 3821.75]], roof: 0 },
      { ring: [[-2718.74, 3825.58], [-2718.71, 3833.12], [-2730.84, 3833.16], [-2730.86, 3825.62]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2718.73, -8.82, 3826.49, -2717.99, -8.82, 3826.49, -2718.73, -8.91, 3825.99],
        [-2718.73, -8.91, 3825.99, -2717.99, -8.82, 3826.49, -2718.74, -8.98, 3825.58],
        [-2729.46, -8.98, 3825.61, -2728.96, -8.98, 3825.61, -2729.48, -9.68, 3821.79],
        [-2728.96, -8.98, 3825.61, -2718.74, -8.98, 3825.58, -2729.48, -9.68, 3821.79],
        [-2729.48, -9.68, 3821.79, -2718.74, -8.98, 3825.58, -2718, -9.68, 3821.75],
        [-2718.74, -8.98, 3825.58, -2717.99, -8.82, 3826.49, -2718, -9.68, 3821.75]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2724.91, -6.07, 3825.6, -2724.89, -6.07, 3833.14, -2717.71, -8.72, 3834.12],
        [-2717.71, -8.72, 3834.12, -2724.89, -6.07, 3833.14, -2724.88, -6.07, 3834.14],
        [-2724.88, -6.07, 3834.14, -2724.89, -6.07, 3833.14, -2731.84, -8.72, 3834.16],
        [-2724.89, -6.07, 3833.14, -2724.91, -6.07, 3825.6, -2731.84, -8.72, 3834.16],
        [-2731.84, -8.72, 3834.16, -2724.91, -6.07, 3825.6, -2731.87, -8.72, 3824.62],
        [-2731.87, -8.72, 3824.62, -2724.91, -6.07, 3825.6, -2724.91, -6.07, 3824.6],
        [-2724.91, -6.07, 3824.6, -2724.91, -6.07, 3825.6, -2717.74, -8.72, 3824.57],
        [-2724.91, -6.07, 3825.6, -2717.71, -8.72, 3834.12, -2717.74, -8.72, 3824.57]
      ]
    }],
    outline: [[-2730.86, 3825.62], [-2730.84, 3833.16], [-2718.71, 3833.12], [-2718.74, 3826.49], [-2717.99, 3826.49], [-2718, 3821.75], [-2729.48, 3821.79], [-2729.46, 3825.61]],
    balconies: [
      { on: [[-2718.71, 3833.12], [-2718.74, 3825.58]], s0: 0.5, s1: 6.5, floors: [-12.33], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2718, 3821.75], [-2729.48, 3821.79]], s: 5.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2723.99, 3830.8, -5.17]]
  },
  {
    // A house of flats of 1900 at Staflerstrasse 1 (three storeys) under a saddle roof (ridge −4.3; batch 2 of
    // 11/1731/975, 143 m²) and its lower part on the north-west (ridge −10.0; batch 1). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): a Walser house is guessed: a whitewashed ground floor
    // under dark logs, green shutters, a carved balcony to the valley.
    id: 'w128856432', name: 'the house at Staflerstrasse 1',
    exclude: [{ x: -2714.5, z: 3741.4, r: 3 }, { x: -2720.3, z: 3738.1, r: 3 }],
    floor: -17.07, storey: 3.05, base: -18.12, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -14.02, colour: C.logs },
    parts: [
      { ring: [[-2706.96, 3737.1], [-2715.91, 3732.8], [-2722.13, 3745.75], [-2713.19, 3750.05]], roof: 0 },
      { ring: [[-2716, 3733], [-2719.92, 3731.12], [-2723.54, 3738.66], [-2722.4, 3739.21], [-2724.59, 3743.77], [-2721.82, 3745.1]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2719.88, -4.29, 3738.75, -2718.98, -4.29, 3739.19, -2716.38, -7.97, 3731.47],
        [-2716.38, -7.97, 3731.47, -2718.98, -4.29, 3739.19, -2705.63, -7.97, 3736.63],
        [-2718.98, -4.29, 3739.19, -2710.03, -4.29, 3743.49, -2705.63, -7.97, 3736.63],
        [-2705.63, -7.97, 3736.63, -2710.03, -4.29, 3743.49, -2709.13, -4.29, 3743.92],
        [-2709.13, -4.29, 3743.92, -2710.03, -4.29, 3743.49, -2712.72, -8, 3751.39],
        [-2710.03, -4.29, 3743.49, -2718.98, -4.29, 3739.19, -2712.72, -8, 3751.39],
        [-2712.72, -8, 3751.39, -2718.98, -4.29, 3739.19, -2723.47, -8, 3746.22],
        [-2718.98, -4.29, 3739.19, -2719.88, -4.29, 3738.75, -2723.47, -8, 3746.22]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2716, -10, 3733, -2719.92, -10.86, 3731.12, -2716.11, -10, 3733.23],
        [-2721.82, -10, 3745.1, -2721.71, -10, 3744.88, -2724.59, -10.61, 3743.77],
        [-2724.59, -10.61, 3743.77, -2721.71, -10, 3744.88, -2722.4, -10.61, 3739.21],
        [-2721.71, -10, 3744.88, -2716.11, -10, 3733.23, -2722.4, -10.61, 3739.21],
        [-2716.11, -10, 3733.23, -2719.92, -10.86, 3731.12, -2722.4, -10.61, 3739.21],
        [-2722.4, -10.61, 3739.21, -2719.92, -10.86, 3731.12, -2723.54, -10.86, 3738.66]
      ]
    }],
    outline: [[-2706.96, 3737.1], [-2715.91, 3732.8], [-2716, 3733], [-2719.92, 3731.12], [-2723.54, 3738.66], [-2722.4, 3739.21], [-2724.59, 3743.77], [-2721.82, 3745.1], [-2722.13, 3745.75], [-2713.19, 3750.05]],
    balconies: [
      { on: [[-2713.19, 3750.05], [-2706.96, 3737.1]], s0: 0.5, s1: 13.75, floors: [-14.02, -10.97], depth: 1.1, rail: 'carved' },
      { on: [[-2713.19, 3750.05], [-2706.96, 3737.1]], s0: 4.75, s1: 9.75, floors: [-7.92], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2713.19, 3750.05], [-2706.96, 3737.1]], s: 7.19, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2716.51, 3741.37, -3.39]]
  },
  {
    // A house at Bordweg 3 (two storeys) under a saddle roof (ridge −12.0; batch 12 of 11/1731/974, 81 m²) and the shed on
    // its west (batch 11, which holds OpenStreetMap's w1530844612, in no other module). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): white render under larch boards, green shutters and
    // timber balconies are guessed; the shed of boards.
    id: 'w128856513', name: 'the house at Bordweg 3',
    exclude: [{ x: -2693.8, z: 3860.7, r: 3 }, { x: -2700.8, z: 3857.8, r: 3 }],
    floor: -22.57, storey: 2.79, base: -23.62, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530844612'],
    timber: { from: -16.99, colour: C.larch },
    parts: [
      { ring: [[-2699.18, 3864.66], [-2690.18, 3866.34], [-2688.55, 3857.61], [-2697.53, 3855.93]], roof: 0 },
      { ring: [[-2697.39, 3855.21], [-2702.16, 3854.32], [-2703.34, 3860.59], [-2698.58, 3861.49]], roof: 1, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2699.08, -12.04, 3860.08, -2698.34, -12.04, 3860.22, -2698.77, -12.69, 3858.41],
        [-2698.77, -12.69, 3858.41, -2698.34, -12.04, 3860.22, -2698.03, -12.69, 3858.55],
        [-2698.34, -12.04, 3860.22, -2689.35, -12.04, 3861.91, -2698.03, -12.69, 3858.55],
        [-2698.14, -13.97, 3855.07, -2697.39, -13.97, 3855.21, -2698.01, -14.26, 3854.33],
        [-2698.01, -14.26, 3854.33, -2697.39, -13.97, 3855.21, -2696.52, -14.26, 3854.61],
        [-2696.52, -14.26, 3854.61, -2697.39, -13.97, 3855.21, -2696.65, -13.98, 3855.33],
        [-2697.39, -13.97, 3855.21, -2697.53, -13.7, 3855.93, -2696.65, -13.98, 3855.33],
        [-2697.53, -13.7, 3855.93, -2698.03, -12.69, 3858.55, -2696.65, -13.98, 3855.33],
        [-2698.03, -12.69, 3858.55, -2689.35, -12.04, 3861.91, -2696.65, -13.98, 3855.33],
        [-2696.65, -13.98, 3855.33, -2689.35, -12.04, 3861.91, -2687.67, -13.98, 3857.01],
        [-2687.67, -13.98, 3857.01, -2689.35, -12.04, 3861.91, -2688.61, -12.04, 3862.04],
        [-2688.61, -12.04, 3862.04, -2689.35, -12.04, 3861.91, -2689.58, -14.15, 3867.22],
        [-2689.35, -12.04, 3861.91, -2698.34, -12.04, 3860.22, -2689.58, -14.15, 3867.22],
        [-2689.58, -14.15, 3867.22, -2698.34, -12.04, 3860.22, -2700.05, -14.15, 3865.26],
        [-2698.34, -12.04, 3860.22, -2699.08, -12.04, 3860.08, -2700.05, -14.15, 3865.26]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2698.01, -12.8, 3854.33, -2702.76, -12.8, 3853.44, -2698.14, -12.52, 3855.07],
        [-2702.76, -12.8, 3853.44, -2702.79, -11.23, 3857.66, -2698.14, -12.52, 3855.07],
        [-2702.79, -11.23, 3857.66, -2698.77, -11.23, 3858.41, -2698.14, -12.52, 3855.07],
        [-2697.39, -12.52, 3855.21, -2698.14, -12.52, 3855.07, -2697.53, -12.24, 3855.93],
        [-2698.14, -12.52, 3855.07, -2698.77, -11.23, 3858.41, -2697.53, -12.24, 3855.93],
        [-2697.53, -12.24, 3855.93, -2698.77, -11.23, 3858.41, -2698.03, -11.23, 3858.55],
        [-2698.03, -11.23, 3858.55, -2698.77, -11.23, 3858.41, -2698.58, -12.49, 3861.48],
        [-2698.77, -11.23, 3858.41, -2702.79, -11.23, 3857.66, -2698.58, -12.49, 3861.48],
        [-2698.72, -12.8, 3862.22, -2698.58, -12.49, 3861.48, -2704.21, -12.8, 3861.19],
        [-2698.58, -12.49, 3861.48, -2702.79, -11.23, 3857.66, -2704.21, -12.8, 3861.19],
        [-2704.21, -12.8, 3861.19, -2702.79, -11.23, 3857.66, -2703.52, -11.23, 3857.52],
        [-2702.79, -11.23, 3857.66, -2702.76, -12.8, 3853.44, -2703.52, -11.23, 3857.52]
      ]
    }],
    outline: [[-2699.18, 3864.66], [-2690.18, 3866.34], [-2688.55, 3857.61], [-2697.53, 3855.93], [-2697.39, 3855.21], [-2702.16, 3854.32], [-2703.34, 3860.59], [-2698.58, 3861.49]],
    balconies: [
      { on: [[-2690.18, 3866.34], [-2688.55, 3857.61]], s0: 0.5, s1: 8.25, floors: [-19.78, -16.99], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2699.18, 3864.66], [-2690.18, 3866.34]], s: 4.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2695.58, 3861.65, -11.14]]
  },
  {
    // A garage of 1952 at Staflerstrasse 2.3 under a low roof (to −11.8; batch 0 of 11/1731/975, 55 m²), and the round
    // silo east of it (to −4.9; batch 11 of 11/1732/975, without an OpenStreetMap footprint of its own, built as eight
    // closed sides of grey concrete). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render and two grey garage doors to the Staflerstrasse are guessed.
    id: 'w1530833914', name: 'the garage at Staflerstrasse 2.3',
    exclude: [{ x: -2686.1, z: 3722.7, r: 3 }, { x: -2680.9, z: 3715.3, r: 3 }],
    floor: -17.04, storey: 2.65, base: -18.09, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -14.39,
    parts: [
      { ring: [[-2680.85, 3722.52], [-2685.47, 3727.91], [-2691.31, 3722.9], [-2686.69, 3717.51]], roof: 0 },
      { ring: [[-2679.57, 3714.76], [-2680.41, 3713.92], [-2681.59, 3713.92], [-2682.43, 3714.76], [-2682.43, 3715.94], [-2681.59, 3716.78], [-2680.41, 3716.78], [-2679.57, 3715.94]], top: -4.9, closed: true, colour: C.concrete, timber: 'none' }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2685.47, -11.83, 3727.91, -2680.85, -11.83, 3722.52, -2691.31, -12.17, 3722.9],
        [-2691.31, -12.17, 3722.9, -2680.85, -11.83, 3722.52, -2686.69, -12.17, 3717.51]
      ]
    }],
    outline: [[-2686.69, 3717.51], [-2691.31, 3722.9], [-2685.47, 3727.91], [-2680.85, 3722.52]],
    more: [{ id: 'w1530833914', ring: [[-2679.57, 3714.76], [-2680.41, 3713.92], [-2681.59, 3713.92], [-2682.43, 3714.76], [-2682.43, 3715.94], [-2681.59, 3716.78], [-2680.41, 3716.78], [-2679.57, 3715.94]] }],
    doors: [
      { on: [[-2686.69, 3717.51], [-2691.31, 3722.9]], s: 1.77, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-2686.69, 3717.51], [-2691.31, 3722.9]], s: 5.32, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house at Lengmattastrasse 7 (two storeys) under a saddle roof over an L-shaped plan (ridge −12.7; batch 8 of
    // 11/1731/974, 75 m²); the slab at the ground south of it (batches 0 and 3 of 11/1732/974) is a terrace, taken out. No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): pale pink render under
    // larch boards, white shutters are guessed.
    id: 'w128856515', name: 'the house at Lengmattastrasse 7',
    exclude: [{ x: -2679.9, z: 3830.7, r: 3 }, { x: -2676.3, z: 3833.9, r: 3 }],
    floor: -22.98, storey: 2.83, base: -24.03, colour: C.palePink, shutters: SHUTTERS.white, bay: 1, plinth: 0.35,
    timber: { from: -17.32, colour: C.larch },
    parts: [
      { ring: [[-2673.99, 3834.44], [-2674.09, 3826.89], [-2686.04, 3827.06], [-2685.99, 3829.92], [-2682.77, 3829.87], [-2682.71, 3834.57]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2682.76, -12.71, 3830.73, -2674.04, -12.71, 3830.61, -2683.51, -12.74, 3830.63],
        [-2686.73, -12.74, 3830.68, -2683.51, -12.74, 3830.63, -2686.8, -14.33, 3826.32],
        [-2686.8, -14.33, 3826.32, -2683.51, -12.74, 3830.63, -2673.35, -14.33, 3826.13],
        [-2673.35, -14.33, 3826.13, -2683.51, -12.74, 3830.63, -2673.29, -12.71, 3830.6],
        [-2683.51, -12.74, 3830.63, -2674.04, -12.71, 3830.61, -2673.29, -12.71, 3830.6],
        [-2673.29, -12.71, 3830.6, -2674.04, -12.71, 3830.61, -2673.23, -14.4, 3835.18],
        [-2674.04, -12.71, 3830.61, -2682.76, -12.71, 3830.73, -2673.23, -14.4, 3835.18],
        [-2673.23, -14.4, 3835.18, -2682.76, -12.71, 3830.73, -2683.45, -14.4, 3835.33],
        [-2683.45, -14.4, 3835.33, -2682.76, -12.71, 3830.73, -2683.51, -12.71, 3830.74],
        [-2682.76, -12.71, 3830.73, -2683.51, -12.74, 3830.63, -2683.51, -12.71, 3830.74]
      ]
    }],
    outline: [[-2673.99, 3834.44], [-2674.09, 3826.89], [-2686.04, 3827.06], [-2685.99, 3829.92], [-2682.77, 3829.87], [-2682.71, 3834.57]],
    balconies: [
      { on: [[-2673.99, 3834.44], [-2674.09, 3826.89]], s0: 0.5, s1: 2.5, floors: [-20.15], depth: 1.3, rail: 'timber' },
      { on: [[-2673.99, 3834.44], [-2674.09, 3826.89]], s0: 0.5, s1: 7, floors: [-17.32], depth: 1.3, rail: 'timber' },
      { on: [[-2682.71, 3834.57], [-2673.99, 3834.44]], s0: 4.5, s1: 8, floors: [-20.15], depth: 1.3, rail: 'timber' },
      { on: [[-2682.71, 3834.57], [-2673.99, 3834.44]], s0: 0.5, s1: 8, floors: [-17.32], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2682.77, 3829.87], [-2682.71, 3834.57]], s: 2.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2682.02, 3831.55, -11.81]]
  },
  {
    // The house Stutz at Staflerstrasse 2 (three storeys) under a saddle roof (ridge −10.3; batch 8 of 11/1732/975, 90
    // m²); the slab at the ground on its north (batches 3 and 5) is a terrace, taken out. No photograph shows it
    // (Mapillary has no views here; the web search for its name found other houses): a Walser house is guessed: a
    // whitewashed ground floor under dark logs, brown shutters, a carved balcony to the valley.
    id: 'w128856443', name: 'the house Stutz (Staflerstrasse 2)',
    exclude: [{ x: -2671.6, z: 3732.5, r: 3 }, { x: -2675.7, z: 3736.8, r: 3 }],
    floor: -22.67, storey: 2.65, base: -23.72, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -17.37, colour: C.logs },
    parts: [
      { ring: [[-2671.65, 3739.23], [-2664.92, 3732.2], [-2671.58, 3725.83], [-2678.31, 3732.87]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2675.74, -10.29, 3729.09, -2675.2, -10.29, 3729.61, -2671.6, -12.39, 3724.77],
        [-2671.6, -12.39, 3724.77, -2675.2, -10.29, 3729.61, -2663.86, -12.39, 3732.17],
        [-2675.2, -10.29, 3729.61, -2668.54, -10.29, 3735.98, -2663.86, -12.39, 3732.17],
        [-2663.86, -12.39, 3732.17, -2668.54, -10.29, 3735.98, -2667.99, -10.29, 3736.5],
        [-2667.99, -10.29, 3736.5, -2668.54, -10.29, 3735.98, -2671.63, -12.39, 3740.3],
        [-2668.54, -10.29, 3735.98, -2675.2, -10.29, 3729.61, -2671.63, -12.39, 3740.3],
        [-2671.63, -12.39, 3740.3, -2675.2, -10.29, 3729.61, -2679.37, -12.39, 3732.89],
        [-2675.2, -10.29, 3729.61, -2675.74, -10.29, 3729.09, -2679.37, -12.39, 3732.89]
      ]
    }],
    outline: [[-2671.65, 3739.23], [-2664.92, 3732.2], [-2671.58, 3725.83], [-2678.31, 3732.87]],
    balconies: [
      { on: [[-2671.65, 3739.23], [-2664.92, 3732.2]], s0: 0.5, s1: 9, floors: [-20.02, -17.37, -14.72], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2671.65, 3739.23], [-2664.92, 3732.2]], s: 4.87, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2673.65, 3732.33, -9.39]]
  },
  {
    // A barn of 1928 at Staflerstrasse 2.2 under a saddle roof (ridge −3.5; batch 7 of 11/1732/975, 206 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed.
    id: 'w128856467', name: 'the barn at Staflerstrasse 2.2',
    exclude: [{ x: -2670.8, z: 3708.7, r: 3 }],
    floor: -19.45, storey: 2.65, base: -20.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -16.8, colour: C.barn },
    winUpTo: -16.8,
    parts: [
      { ring: [[-2660.91, 3705.82], [-2670.94, 3698.38], [-2680.86, 3711.36], [-2671.03, 3719.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2676.62, -3.52, 3715.96, -2676.01, -3.52, 3715.17, -2682.25, -6.29, 3711.54],
        [-2682.25, -6.29, 3711.54, -2676.01, -3.52, 3715.17, -2671.13, -6.28, 3696.98],
        [-2676.01, -3.52, 3715.17, -2665.99, -3.52, 3702.05, -2671.13, -6.28, 3696.98],
        [-2671.13, -6.28, 3696.98, -2665.99, -3.52, 3702.05, -2665.38, -3.52, 3701.25],
        [-2665.38, -3.52, 3701.25, -2665.99, -3.52, 3702.05, -2659.5, -6.4, 3705.62],
        [-2659.5, -6.4, 3705.62, -2665.99, -3.52, 3702.05, -2670.85, -6.4, 3720.49],
        [-2665.99, -3.52, 3702.05, -2676.01, -3.52, 3715.17, -2670.85, -6.4, 3720.49],
        [-2676.01, -3.52, 3715.17, -2676.62, -3.52, 3715.96, -2670.85, -6.4, 3720.49]
      ]
    }],
    outline: [[-2660.91, 3705.82], [-2670.94, 3698.38], [-2680.86, 3711.36], [-2671.03, 3719.08]],
    doors: [
      { on: [[-2670.94, 3698.38], [-2680.86, 3711.36]], s: 8.17, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2671.03, 3719.08], [-2660.91, 3705.82]], s: 8.34, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Bordweg 5 (two storeys) under a saddle roof (ridge −16.8; batch 1 of 11/1732/974, 60 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of
    // dark logs, brown shutters and a timber balcony are guessed after the farms and houses of the Bordweg (about
    // 1530–1550 m).
    id: 'w128856460', name: 'the house at Bordweg 5',
    exclude: [{ x: -2669.9, z: 3873.4, r: 3 }],
    floor: -25.78, storey: 3.3, base: -26.83, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -22.48, colour: C.logs },
    parts: [
      { ring: [[-2664.68, 3871.61], [-2670.71, 3867.94], [-2675.11, 3875.18], [-2669.07, 3878.84]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2673.57, -16.81, 3871.2, -2672.93, -16.81, 3871.59, -2670.97, -18.58, 3866.91],
        [-2672.93, -16.81, 3871.59, -2666.89, -16.81, 3875.26, -2670.97, -18.58, 3866.91],
        [-2670.97, -18.58, 3866.91, -2666.89, -16.81, 3875.26, -2663.65, -18.58, 3871.36],
        [-2663.65, -18.58, 3871.36, -2666.89, -16.81, 3875.26, -2666.25, -16.81, 3875.64],
        [-2666.25, -16.81, 3875.64, -2666.89, -16.81, 3875.26, -2668.82, -18.36, 3879.87],
        [-2668.82, -18.36, 3879.87, -2666.89, -16.81, 3875.26, -2676.14, -18.36, 3875.43],
        [-2666.89, -16.81, 3875.26, -2672.93, -16.81, 3871.59, -2676.14, -18.36, 3875.43],
        [-2672.93, -16.81, 3871.59, -2673.57, -16.81, 3871.2, -2676.14, -18.36, 3875.43]
      ]
    }],
    outline: [[-2664.68, 3871.61], [-2670.71, 3867.94], [-2675.11, 3875.18], [-2669.07, 3878.84]],
    balconies: [
      { on: [[-2664.68, 3871.61], [-2670.71, 3867.94]], s0: 0.5, s1: 5.5, floors: [-22.48], depth: 1.3, rail: 'timber' },
      { on: [[-2669.07, 3878.84], [-2664.68, 3871.61]], s0: 5.5, s1: 7.75, floors: [-22.48], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2675.11, 3875.18], [-2669.07, 3878.84]], s: 3.53, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2671.47, 3873.52, -15.91]]
  },
  {
    // The house Chöpf at Bordweg 6 (three storeys) under a saddle roof (ridge −24.3; batch 2 of 11/1732/974, 91 m²) and
    // its lower annex on the north-west (ridge −29.7; batch 4). No photograph shows it (Mapillary has no views here; the
    // web search for its name found other houses): a Walser house is guessed: a whitewashed ground floor under dark logs,
    // green shutters, a carved balcony to the valley; the annex of boards.
    id: 'w128856412', name: 'the house Chöpf (Bordweg 6)',
    exclude: [{ x: -2660.4, z: 3907.4, r: 3 }, { x: -2655.7, z: 3904.8, r: 3 }],
    floor: -36.17, storey: 3.24, base: -37.22, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -29.69, colour: C.logs },
    parts: [
      { ring: [[-2657.06, 3911.45], [-2658.95, 3912.46], [-2663.79, 3903.41], [-2661.89, 3902.39]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-2657, 3911.55], [-2649.38, 3907.47], [-2654.35, 3898.18], [-2661.97, 3902.25]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2657.06, -29.72, 3911.45, -2657.11, -29.72, 3911.34, -2658.95, -30.02, 3912.46],
        [-2657.11, -29.72, 3911.34, -2657.18, -29.72, 3911.23, -2658.95, -30.02, 3912.46],
        [-2658.95, -30.02, 3912.46, -2657.18, -29.72, 3911.23, -2663.79, -30.02, 3903.41],
        [-2657.18, -29.72, 3911.23, -2661.78, -29.72, 3902.61, -2663.79, -30.02, 3903.41],
        [-2661.78, -29.72, 3902.61, -2661.84, -29.72, 3902.5, -2663.79, -30.02, 3903.41],
        [-2661.84, -29.72, 3902.5, -2661.89, -29.72, 3902.39, -2663.79, -30.02, 3903.41]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2648.7, -26.28, 3907.68, -2653.26, -24.29, 3909.55, -2653.03, -24.29, 3909.99],
        [-2653.03, -24.29, 3909.99, -2653.26, -24.29, 3909.55, -2657.21, -26.21, 3912.22],
        [-2658.47, -24.29, 3899.81, -2662.65, -26.21, 3902.05, -2658.23, -24.29, 3900.25],
        [-2658.23, -24.29, 3900.25, -2662.65, -26.21, 3902.05, -2658.14, -24.29, 3900.43],
        [-2662.65, -26.21, 3902.05, -2657.21, -26.21, 3912.22, -2658.14, -24.29, 3900.43],
        [-2657.21, -26.21, 3912.22, -2653.26, -24.29, 3909.55, -2658.14, -24.29, 3900.43],
        [-2653.26, -24.29, 3909.55, -2648.7, -26.28, 3907.68, -2658.23, -24.29, 3900.26],
        [-2648.7, -26.28, 3907.68, -2654.14, -26.28, 3897.5, -2658.23, -24.29, 3900.26],
        [-2658.23, -24.29, 3900.26, -2654.14, -26.28, 3897.5, -2658.23, -24.29, 3900.25],
        [-2654.14, -26.28, 3897.5, -2658.47, -24.29, 3899.81, -2658.23, -24.29, 3900.25]
      ]
    }],
    outline: [[-2657, 3911.55], [-2649.38, 3907.47], [-2654.35, 3898.18], [-2661.97, 3902.25], [-2661.89, 3902.39], [-2663.79, 3903.41], [-2658.95, 3912.46], [-2657.06, 3911.45]],
    balconies: [
      { on: [[-2657, 3911.55], [-2649.38, 3907.47]], s0: 0.5, s1: 8, floors: [-32.93, -29.69], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2654.35, 3898.18], [-2661.97, 3902.25]], s: 4.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2654.14, 3906, -23.39]]
  },
  {
    // The Engisch Hus at Bordweg 7 (one storey and an attic in the register) under a saddle roof (ridge −27.7; batch 5 of
    // 11/1732/974, 75 m²). No photograph shows it (Mapillary has no views here; the web search for its name found other
    // houses): a small Walser house is guessed: a whitewashed ground floor under dark logs, red shutters.
    id: 'w128856429', name: 'the Engisch Hus (Bordweg 7)',
    exclude: [{ x: -2638.3, z: 3883.8, r: 3 }],
    floor: -35.96, storey: 3.11, base: -37.01, colour: C.white, shutters: SHUTTERS.red, bay: 1, plinth: 0.35,
    timber: { from: -32.85, colour: C.logs },
    parts: [
      { ring: [[-2632.95, 3881.83], [-2637.98, 3880.63], [-2637.68, 3879.35], [-2641.65, 3878.41], [-2643.7, 3887.04], [-2634.7, 3889.18]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2644.61, -29.47, 3887.6, -2642.59, -27.7, 3882.37, -2643.32, -27.7, 3882.19],
        [-2643.32, -27.7, 3882.19, -2642.59, -27.7, 3882.37, -2642.21, -29.69, 3877.5],
        [-2636.78, -29.69, 3878.8, -2642.21, -29.69, 3877.5, -2637.08, -29.14, 3880.07],
        [-2642.21, -29.69, 3877.5, -2642.59, -27.7, 3882.37, -2637.08, -29.14, 3880.07],
        [-2642.59, -27.7, 3882.37, -2633.58, -27.7, 3884.51, -2637.08, -29.14, 3880.07],
        [-2637.08, -29.14, 3880.07, -2633.58, -27.7, 3884.51, -2632.04, -29.14, 3881.27],
        [-2632.04, -29.14, 3881.27, -2633.58, -27.7, 3884.51, -2632.86, -27.7, 3884.68],
        [-2632.86, -27.7, 3884.68, -2633.58, -27.7, 3884.51, -2634.14, -29.47, 3890.09],
        [-2633.58, -27.7, 3884.51, -2642.59, -27.7, 3882.37, -2634.14, -29.47, 3890.09],
        [-2642.59, -27.7, 3882.37, -2644.61, -29.47, 3887.6, -2634.14, -29.47, 3890.09]
      ]
    }],
    outline: [[-2632.95, 3881.83], [-2637.98, 3880.63], [-2637.68, 3879.35], [-2641.65, 3878.41], [-2643.7, 3887.04], [-2634.7, 3889.18]],
    doors: [
      { on: [[-2641.65, 3878.41], [-2643.7, 3887.04]], s: 4.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2639.87, 3883.94, -26.8]]
  },
  {
    // A barn of 1900 at Landwasserstrasse 40.1 under a saddle roof (ridge −54.1; batch 1 of 11/1732/972, 231 m²) and its
    // lean-to on the south-west (batch 2). No photograph shows it (Mapillary has no views here; no web search for an
    // unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128856537', name: 'the barn at Landwasserstrasse 40.1',
    exclude: [{ x: -2590.1, z: 4033.6, r: 3 }, { x: -2587.8, z: 4022.8, r: 3 }],
    floor: -66.37, storey: 2.75, base: -67.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -63.62, colour: C.barn },
    winUpTo: -63.62,
    parts: [
      { ring: [[-2591.43, 4030.15], [-2594.71, 4033.85], [-2590.89, 4037.22], [-2585.64, 4031.28], [-2585.87, 4031.07], [-2587.85, 4033.31]], roof: 0 },
      { ring: [[-2587.85, 4033.31], [-2576.18, 4020.12], [-2584.95, 4012.35], [-2592.38, 4020.74], [-2595.25, 4018.2], [-2599.5, 4023]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2591.43, -59.16, 4030.15, -2594.71, -59.85, 4033.85, -2590.87, -59.16, 4030.64],
        [-2590.87, -59.16, 4030.64, -2594.71, -59.85, 4033.85, -2588.18, -59.16, 4033.02],
        [-2585.87, -58.74, 4031.07, -2587.85, -59.16, 4033.31, -2585.64, -58.74, 4031.28],
        [-2585.64, -58.74, 4031.28, -2587.85, -59.16, 4033.31, -2590.89, -59.85, 4037.22],
        [-2587.85, -59.16, 4033.31, -2588.18, -59.16, 4033.02, -2590.89, -59.85, 4037.22],
        [-2588.18, -59.16, 4033.02, -2594.71, -59.85, 4033.85, -2590.89, -59.85, 4037.22]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-2593.41, -54.08, 4029.06, -2593.08, -54.08, 4028.68, -2600.2, -57.98, 4023.05],
        [-2595.29, -57.98, 4017.49, -2600.2, -57.98, 4023.05, -2592.42, -56.33, 4020.03],
        [-2600.2, -57.98, 4023.05, -2593.08, -54.08, 4028.68, -2592.42, -56.33, 4020.03],
        [-2593.08, -54.08, 4028.68, -2581.41, -54.08, 4015.49, -2592.42, -56.33, 4020.03],
        [-2592.42, -56.33, 4020.03, -2581.41, -54.08, 4015.49, -2585, -56.33, 4011.64],
        [-2585, -56.33, 4011.64, -2581.41, -54.08, 4015.49, -2581.08, -54.08, 4015.11],
        [-2581.08, -54.08, 4015.11, -2581.41, -54.08, 4015.49, -2575.47, -57.47, 4020.07],
        [-2575.47, -57.47, 4020.07, -2581.41, -54.08, 4015.49, -2587.81, -57.47, 4034.02],
        [-2581.41, -54.08, 4015.49, -2593.08, -54.08, 4028.68, -2587.81, -57.47, 4034.02],
        [-2593.08, -54.08, 4028.68, -2593.41, -54.08, 4029.06, -2587.81, -57.47, 4034.02]
      ]
    }],
    outline: [[-2585.87, 4031.07], [-2576.18, 4020.12], [-2584.95, 4012.35], [-2592.38, 4020.74], [-2595.25, 4018.2], [-2599.5, 4023], [-2591.43, 4030.15], [-2594.71, 4033.85], [-2590.89, 4037.22], [-2585.64, 4031.28]],
    doors: [
      { on: [[-2591.43, 4030.15], [-2594.71, 4033.85]], s: 2.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2587.85, 4033.31], [-2576.18, 4020.12]], s: 8.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house with a stable of 1900 at Landwasserstrasse 40 (two storeys) under a saddle roof (ridge −52.7; batch 2 of
    // 11/1732/973, 84 m²) and the small higher part on its north-west (batch 1), with the shed north-west of it (batch 0,
    // which holds OpenStreetMap's w128856488, in no other module). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, green
    // shutters, a carved balcony to the valley; the shed of boards.
    id: 'w1530844618', name: 'the farmhouse at Landwasserstrasse 40',
    exclude: [{ x: -2585.9, z: 3993.9, r: 3 }, { x: -2588.9, z: 3991, r: 3 }, { x: -2595.5, z: 4007.3, r: 3 }],
    floor: -64.55, storey: 3.01, base: -65.6, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w128856488'],
    timber: { from: -58.53, colour: C.logs },
    parts: [
      { ring: [[-2591.77, 3989.79], [-2593.32, 3991.74], [-2583.45, 3999.58], [-2578.63, 3993.5], [-2585.4, 3988.12], [-2586.47, 3989.46]], roof: 0 },
      { ring: [[-2586.47, 3989.46], [-2589.56, 3987.01], [-2591.77, 3989.79]], roof: 1 },
      { ring: [[-2595.71, 4004.32], [-2598.53, 4007.59], [-2595.24, 4010.42], [-2592.43, 4007.14]], roof: 2, colour: C.barn, timber: 'all' }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2583.37, -55.42, 4000.28, -2581.04, -52.67, 3996.54, -2588.91, -55.42, 3995.88],
        [-2591.46, -53.23, 3989.4, -2591.85, -53.23, 3989.09, -2591.77, -53.55, 3989.79],
        [-2591.85, -53.23, 3989.09, -2594.02, -55.42, 3991.82, -2591.77, -53.55, 3989.79],
        [-2591.77, -53.55, 3989.79, -2594.02, -55.42, 3991.82, -2588.78, -53.55, 3992.17],
        [-2594.02, -55.42, 3991.82, -2588.91, -55.42, 3995.88, -2588.78, -53.55, 3992.17],
        [-2588.91, -55.42, 3995.88, -2581.04, -52.67, 3996.54, -2588.78, -53.55, 3992.17],
        [-2581.04, -52.67, 3996.54, -2587.81, -52.67, 3991.16, -2588.78, -53.55, 3992.17],
        [-2588.78, -53.55, 3992.17, -2587.81, -52.67, 3991.16, -2588.76, -53.23, 3991.55],
        [-2588.76, -53.23, 3991.55, -2587.81, -52.67, 3991.16, -2588.2, -52.67, 3990.85],
        [-2588.2, -52.67, 3990.85, -2587.81, -52.67, 3991.16, -2585.48, -55.48, 3987.42],
        [-2585.48, -55.48, 3987.42, -2587.81, -52.67, 3991.16, -2577.93, -55.48, 3993.42],
        [-2587.81, -52.67, 3991.16, -2581.04, -52.67, 3996.54, -2577.93, -55.48, 3993.42],
        [-2577.93, -55.48, 3993.42, -2581.04, -52.67, 3996.54, -2580.65, -52.67, 3996.85],
        [-2581.04, -52.67, 3996.54, -2583.37, -55.42, 4000.28, -2580.65, -52.67, 3996.85]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2588.6, -52.02, 3995.49, -2588.89, -52, 3995.26, -2588.91, -52.32, 3995.88],
        [-2591.85, -50.13, 3989.09, -2591.46, -50.13, 3989.4, -2589.64, -52.18, 3986.3],
        [-2586.15, -52.18, 3989.07, -2589.64, -52.18, 3986.3, -2586.47, -51.89, 3989.46],
        [-2589.64, -52.18, 3986.3, -2591.46, -50.13, 3989.4, -2586.47, -51.89, 3989.46],
        [-2586.47, -51.89, 3989.46, -2591.46, -50.13, 3989.4, -2587.94, -50.52, 3991.32],
        [-2591.46, -50.13, 3989.4, -2588.76, -50.13, 3991.55, -2587.94, -50.52, 3991.32],
        [-2587.94, -50.52, 3991.32, -2588.76, -50.13, 3991.55, -2588.37, -50.15, 3991.86],
        [-2588.68, -50.44, 3992.25, -2588.37, -50.15, 3991.86, -2588.78, -50.44, 3992.17],
        [-2588.37, -50.15, 3991.86, -2588.76, -50.13, 3991.55, -2588.78, -50.44, 3992.17],
        [-2588.78, -50.44, 3992.17, -2588.76, -50.13, 3991.55, -2591.77, -50.44, 3989.79],
        [-2588.76, -50.13, 3991.55, -2591.46, -50.13, 3989.4, -2591.77, -50.44, 3989.79]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-2597.14, -57.8, 4005.97, -2593.84, -57.8, 4008.8, -2591.72, -58.87, 4007.09],
        [-2591.72, -58.87, 4007.09, -2593.84, -57.8, 4008.8, -2593.47, -57.8, 4009.12],
        [-2593.47, -57.8, 4009.12, -2593.84, -57.8, 4008.8, -2595.18, -58.87, 4011.12],
        [-2593.84, -57.8, 4008.8, -2597.14, -57.8, 4005.97, -2595.18, -58.87, 4011.12],
        [-2595.18, -58.87, 4011.12, -2597.14, -57.8, 4005.97, -2599.23, -58.87, 4007.65],
        [-2599.23, -58.87, 4007.65, -2597.14, -57.8, 4005.97, -2597.51, -57.8, 4005.65],
        [-2597.51, -57.8, 4005.65, -2597.14, -57.8, 4005.97, -2595.77, -58.87, 4003.61],
        [-2597.14, -57.8, 4005.97, -2591.72, -58.87, 4007.09, -2595.77, -58.87, 4003.61]
      ]
    }],
    steps: [
      [-2588.68, -53.55, 3992.25, -2587.81, -52.67, 3991.16, -2588.37, -53.25, 3991.86],
      [-2588.37, -53.25, 3991.86, -2587.81, -52.67, 3991.16, -2587.94, -53.63, 3991.32],
      [-2587.94, -53.63, 3991.32, -2587.81, -52.67, 3991.16, -2586.47, -54.99, 3989.46],
      [-2586.47, -54.99, 3989.46, -2587.81, -52.67, 3991.16, -2585.4, -55.16, 3988.12]
    ],
    outline: [[-2593.32, 3991.74], [-2583.45, 3999.58], [-2578.63, 3993.5], [-2585.4, 3988.12], [-2586.47, 3989.46], [-2589.56, 3987.01]],
    more: [{ id: 'w128856488', ring: [[-2595.71, 4004.32], [-2598.53, 4007.59], [-2595.24, 4010.42], [-2592.43, 4007.14]] }],
    balconies: [
      { on: [[-2583.45, 3999.58], [-2578.63, 3993.5]], s0: 0.5, s1: 7.25, floors: [-61.54, -58.53], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-2595.24, 4010.42], [-2592.43, 4007.14]], s: 2.16, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2586.12, 3993.65, -51.77]]
  },
  {
    // A house at Sutziweg 2 (three storeys) under one roof hipped at its ends over both of OpenStreetMap's footprints of
    // the address (w128856532 and w1530833913; ridge −32.7; batch 4 of 11/1732/975, 185 m²); the slabs at the ground on
    // its north-west (batches 2 and 6) are a terrace, taken out. No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): white render under a top storey of larch boards, green shutters and timber
    // balconies to the valley are guessed after the farms by the Landwasser at the Landwasserstrasse and the Sutziweg
    // (about 1490–1510 m).
    id: 'w128856532', name: 'the house at Sutziweg 2',
    exclude: [{ x: -2578.9, z: 3765.9, r: 3 }, { x: -2584.1, z: 3757.7, r: 3 }],
    floor: -44.82, storey: 3.1, base: -45.87, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1530833913'],
    timber: { from: -38.62, colour: C.larch },
    parts: [
      { ring: [[-2568.47, 3766.18], [-2576.32, 3774.44], [-2583.76, 3767.37], [-2584.94, 3768.61], [-2589.47, 3764.3], [-2582.94, 3757.43], [-2580.13, 3760.1], [-2577.63, 3757.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2576.32, -34.05, 3774.44, -2573.47, -32.72, 3771.44, -2583.76, -34.05, 3767.37],
        [-2584.94, -34.6, 3768.61, -2583.76, -34.05, 3767.37, -2589.47, -34.6, 3764.3],
        [-2589.47, -34.6, 3764.3, -2583.76, -34.05, 3767.37, -2585.45, -32.72, 3760.06],
        [-2583.76, -34.05, 3767.37, -2573.47, -32.72, 3771.44, -2585.45, -32.72, 3760.06],
        [-2582.94, -33.94, 3757.43, -2585.45, -32.72, 3760.06, -2580.13, -33.94, 3760.1],
        [-2585.45, -32.72, 3760.06, -2573.47, -32.72, 3771.44, -2580.13, -33.94, 3760.1],
        [-2573.47, -32.72, 3771.44, -2568.47, -35.15, 3766.18, -2580.13, -33.94, 3760.1],
        [-2568.47, -35.15, 3766.18, -2577.63, -35.15, 3757.47, -2580.13, -33.94, 3760.1]
      ]
    }],
    outline: [[-2568.47, 3766.18], [-2576.32, 3774.44], [-2583.76, 3767.37], [-2584.94, 3768.61], [-2589.47, 3764.3], [-2582.94, 3757.43], [-2580.13, 3760.1], [-2577.63, 3757.47]],
    balconies: [
      { on: [[-2576.32, 3774.44], [-2568.47, 3766.18]], s0: 0.5, s1: 10.75, floors: [-41.72, -38.62], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-2580.13, 3760.1], [-2582.94, 3757.43]], s: 1.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-2577.04, 3766.8, -31.82]]
  },
  {
    // The annex of 2017 at Landwasserstrasse 40a (two storeys) under a saddle roof (ridge −56.0; batch 3 of 11/1732/973,
    // 94 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render
    // under larch boards, dark frames are guessed.
    id: 'w128856535', name: 'the annex at Landwasserstrasse 40a',
    exclude: [{ x: -2578.2, z: 3985.3, r: 3 }],
    floor: -64.87, storey: 3.3, base: -65.92, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -61.57, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-2577.96, 3992.29], [-2571.48, 3983.68], [-2578.43, 3978.44], [-2584.92, 3987.05]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-2577.82, -58.01, 3993.34, -2581.16, -55.97, 3989.88, -2581.62, -55.97, 3990.48],
        [-2581.62, -55.97, 3990.48, -2581.16, -55.97, 3989.88, -2585.97, -58.1, 3987.19],
        [-2585.97, -58.1, 3987.19, -2581.16, -55.97, 3989.88, -2578.58, -58.1, 3977.39],
        [-2581.16, -55.97, 3989.88, -2574.68, -55.97, 3981.27, -2578.58, -58.1, 3977.39],
        [-2578.58, -58.1, 3977.39, -2574.68, -55.97, 3981.27, -2574.23, -55.97, 3980.67],
        [-2574.23, -55.97, 3980.67, -2574.68, -55.97, 3981.27, -2570.43, -58.01, 3983.54],
        [-2574.68, -55.97, 3981.27, -2581.16, -55.97, 3989.88, -2570.43, -58.01, 3983.54],
        [-2581.16, -55.97, 3989.88, -2577.82, -58.01, 3993.34, -2570.43, -58.01, 3983.54]
      ]
    }],
    outline: [[-2577.96, 3992.29], [-2571.48, 3983.68], [-2578.43, 3978.44], [-2584.92, 3987.05]],
    balconies: [
      { on: [[-2577.96, 3992.29], [-2571.48, 3983.68]], s0: 0.5, s1: 10.25, floors: [-61.57], depth: 1.6, rail: 'glass' }
    ],
    doors: [
      { on: [[-2584.92, 3987.05], [-2577.96, 3992.29]], s: 4.36, w: 1.4, colour: [0.08, 0.085, 0.09] }
    ]
  },
  {
    // A stable of 1968 at Sutziweg 3.1 under a saddle roof (ridge −34.5; batch 10 of 11/1732/975, 298 m²); the slab at the
    // ground north of it (batches 1 and 12, without an OpenStreetMap footprint) is a yard, taken out. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a concrete foot are
    // guessed.
    id: 'w128856416', name: 'the stable at Sutziweg 3.1',
    exclude: [{ x: -2552.1, z: 3750.6, r: 3 }, { x: -2547.5, z: 3732.6, r: 3 }],
    floor: -48.77, storey: 2.66, base: -49.82, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -46.11, colour: C.barn },
    winUpTo: -46.11,
    parts: [
      { ring: [[-2542.76, 3758.69], [-2545.85, 3740.1], [-2561.57, 3742.71], [-2558.51, 3761.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2542.76, -37.66, 3758.69, -2545.85, -37.66, 3740.1, -2550.55, -34.45, 3759.87],
        [-2545.85, -37.66, 3740.1, -2553.62, -34.45, 3741.39, -2550.55, -34.45, 3759.87],
        [-2550.55, -34.45, 3759.87, -2553.62, -34.45, 3741.39, -2558.51, -37.77, 3761.07],
        [-2553.62, -34.45, 3741.39, -2561.57, -37.77, 3742.71, -2558.51, -37.77, 3761.07]
      ]
    }],
    outline: [[-2542.76, 3758.69], [-2545.85, 3740.1], [-2561.57, 3742.71], [-2558.51, 3761.08]],
    doors: [
      { on: [[-2545.85, 3740.1], [-2561.57, 3742.71]], s: 7.97, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2542.76, 3758.69], [-2545.85, 3740.1]], s: 9.42, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1930 at Sutziweg 3.2 under a saddle roof (ridge −38.8; batch 9 of 11/1732/975, 94 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128856428', name: 'the barn at Sutziweg 3.2',
    exclude: [{ x: -2542.9, z: 3778.2, r: 3 }],
    floor: -50.87, storey: 3.3, base: -51.92, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -47.57, colour: C.barn },
    winUpTo: -47.57,
    parts: [
      { ring: [[-2544.6, 3785.03], [-2536.86, 3782.09], [-2541.54, 3771.49], [-2549.05, 3774.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2547.59, -38.81, 3780.43, -2546.66, -38.81, 3780.08, -2550.37, -40.87, 3773.76],
        [-2550.37, -40.87, 3773.76, -2546.66, -38.81, 3780.08, -2541.01, -40.87, 3770.22],
        [-2546.66, -38.81, 3780.08, -2539.03, -38.81, 3777.18, -2541.01, -40.87, 3770.22],
        [-2541.01, -40.87, 3770.22, -2539.03, -38.81, 3777.18, -2538.09, -38.81, 3776.83],
        [-2538.09, -38.81, 3776.83, -2539.03, -38.81, 3777.18, -2535.51, -40.51, 3782.65],
        [-2535.51, -40.51, 3782.65, -2539.03, -38.81, 3777.18, -2545.15, -40.51, 3786.31],
        [-2539.03, -38.81, 3777.18, -2546.66, -38.81, 3780.08, -2545.15, -40.51, 3786.31],
        [-2546.66, -38.81, 3780.08, -2547.59, -38.81, 3780.43, -2545.15, -40.51, 3786.31]
      ]
    }],
    outline: [[-2544.6, 3785.03], [-2536.86, 3782.09], [-2541.54, 3771.49], [-2549.05, 3774.33]],
    doors: [
      { on: [[-2541.54, 3771.49], [-2549.05, 3774.33]], s: 4.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2549.05, 3774.33], [-2544.6, 3785.03]], s: 5.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1922 at Sutziweg 1.1 under a saddle roof (ridge −38.5; batch 1 of 11/1733/975, 105 m²); the slab at the
    // ground on its north-west (batches 0 and 2) is a yard, taken out. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w128856389', name: 'the barn at Sutziweg 1.1',
    exclude: [{ x: -2479.1, z: 3719, r: 3 }, { x: -2485, z: 3714.6, r: 3 }],
    floor: -51.89, storey: 2.65, base: -52.94, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -49.24, colour: C.barn },
    winUpTo: -49.24,
    parts: [
      { ring: [[-2478.42, 3726.33], [-2471.93, 3717.69], [-2479.73, 3711.83], [-2486.22, 3720.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2479.83, -41.04, 3711.13, -2476.23, -38.49, 3714.46, -2475.93, -38.49, 3714.06],
        [-2475.93, -38.49, 3714.06, -2476.23, -38.49, 3714.46, -2471.23, -41.26, 3717.59],
        [-2471.23, -41.26, 3717.59, -2476.23, -38.49, 3714.46, -2478.32, -41.26, 3727.03],
        [-2476.23, -38.49, 3714.46, -2482.72, -38.49, 3723.1, -2478.32, -41.26, 3727.03],
        [-2478.32, -41.26, 3727.03, -2482.72, -38.49, 3723.1, -2483.02, -38.49, 3723.5],
        [-2483.02, -38.49, 3723.5, -2482.72, -38.49, 3723.1, -2486.92, -41.04, 3720.57],
        [-2482.72, -38.49, 3723.1, -2476.23, -38.49, 3714.46, -2486.92, -41.04, 3720.57],
        [-2476.23, -38.49, 3714.46, -2479.83, -41.04, 3711.13, -2486.92, -41.04, 3720.57]
      ]
    }],
    outline: [[-2478.42, 3726.33], [-2471.93, 3717.69], [-2479.73, 3711.83], [-2486.22, 3720.47]],
    doors: [
      { on: [[-2478.42, 3726.33], [-2471.93, 3717.69]], s: 5.4, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn of 1852 at Ronewaldstrasse 9.1 under a saddle roof (ridge 67.3; batch 0 of 11/1733/968, 46 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark weathered boards over
    // a rubble foot are guessed.
    id: 'w128856464', name: 'the barn at Ronewaldstrasse 9.1',
    exclude: [{ x: -2440.9, z: 4506.8, r: 3 }],
    floor: 58.35, storey: 2.65, base: 57.3, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 61, colour: C.greyLogs },
    winUpTo: 61,
    parts: [
      { ring: [[-2437.34, 4510.01], [-2437.61, 4503.36], [-2444.52, 4503.64], [-2444.25, 4510.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2440.93, 67.33, 4502.74, -2440.9, 67.33, 4503.49, -2436.89, 65.78, 4502.58],
        [-2436.89, 65.78, 4502.58, -2440.9, 67.33, 4503.49, -2436.56, 65.78, 4510.72],
        [-2440.9, 67.33, 4503.49, -2440.63, 67.33, 4510.14, -2436.56, 65.78, 4510.72],
        [-2436.56, 65.78, 4510.72, -2440.63, 67.33, 4510.14, -2440.6, 67.33, 4510.89],
        [-2440.6, 67.33, 4510.89, -2440.63, 67.33, 4510.14, -2444.97, 65.71, 4511.07],
        [-2440.63, 67.33, 4510.14, -2440.9, 67.33, 4503.49, -2444.97, 65.71, 4511.07],
        [-2444.97, 65.71, 4511.07, -2440.9, 67.33, 4503.49, -2445.3, 65.71, 4502.92],
        [-2440.9, 67.33, 4503.49, -2440.93, 67.33, 4502.74, -2445.3, 65.71, 4502.92]
      ]
    }],
    outline: [[-2437.34, 4510.01], [-2437.61, 4503.36], [-2444.52, 4503.64], [-2444.25, 4510.29]],
    doors: [
      { on: [[-2444.25, 4510.29], [-2437.34, 4510.01]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2437.61, 4503.36], [-2444.52, 4503.64]], s: 3.46, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hay barn of 1800 at Matteliweg 1.1 under a saddle roof (ridge −55.8; batch 0 of 11/1733/974, 46 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are
    // guessed.
    id: 'w128856484', name: 'the barn at Matteliweg 1.1',
    exclude: [{ x: -2368.8, z: 3877.1, r: 3 }],
    floor: -63.95, storey: 3.29, base: -65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -60.66, colour: C.barn },
    winUpTo: -60.66,
    parts: [
      { ring: [[-2369.51, 3872.41], [-2364.13, 3876.1], [-2368.11, 3881.9], [-2373.48, 3878.22]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2372.1, -55.81, 3875.31, -2374.18, -57.19, 3878.34, -2371.62, -55.81, 3875.64],
        [-2372.1, -55.81, 3875.31, -2371.69, -55.81, 3875.6, -2369.64, -57.03, 3871.72],
        [-2369.64, -57.03, 3871.72, -2371.69, -55.81, 3875.6, -2363.44, -57.03, 3875.97],
        [-2371.69, -55.81, 3875.6, -2366.31, -55.81, 3879.28, -2363.44, -57.03, 3875.97],
        [-2363.44, -57.03, 3875.97, -2366.31, -55.81, 3879.28, -2365.9, -55.81, 3879.56],
        [-2365.9, -55.81, 3879.56, -2366.31, -55.81, 3879.28, -2367.98, -57.19, 3882.59],
        [-2366.31, -55.81, 3879.28, -2371.62, -55.81, 3875.64, -2367.98, -57.19, 3882.59],
        [-2371.62, -55.81, 3875.64, -2374.18, -57.19, 3878.34, -2367.98, -57.19, 3882.59]
      ]
    }],
    outline: [[-2369.51, 3872.41], [-2364.13, 3876.1], [-2368.11, 3881.9], [-2373.48, 3878.22]],
    doors: [
      { on: [[-2368.11, 3881.9], [-2364.13, 3876.1]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-2369.51, 3872.41], [-2373.48, 3878.22]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed OpenStreetMap draws as w128856450 (47 m², in no list and no other module) under a saddle roof (batch 4 of
    // 11/1730/974). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark
    // boards over a rubble foot are guessed.
    id: 'w128856450', name: 'the shed between Lengmattastrasse 12 and 12.1',
    exclude: [{ x: -2864.7, z: 3835.3, r: 3 }],
    floor: 7.74, storey: 2.69, base: 6.69, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 10.43, colour: C.barn },
    winUpTo: 10.43,
    parts: [
      { ring: [[-2863.94, 3838.57], [-2861.55, 3834.31], [-2865.49, 3832.09], [-2867.88, 3836.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-2866.36, 17.06, 3838.36, -2865.87, 17.06, 3837.49, -2869.25, 15.8, 3836.74],
        [-2869.25, 15.8, 3836.74, -2865.87, 17.06, 3837.49, -2865.87, 15.8, 3830.73],
        [-2865.87, 17.06, 3837.49, -2863.48, 17.06, 3833.23, -2865.87, 15.8, 3830.73],
        [-2865.87, 15.8, 3830.73, -2863.48, 17.06, 3833.23, -2862.99, 17.06, 3832.35],
        [-2862.99, 17.06, 3832.35, -2863.48, 17.06, 3833.23, -2860.18, 15.8, 3833.93],
        [-2860.18, 15.8, 3833.93, -2863.48, 17.06, 3833.23, -2863.56, 15.8, 3839.93],
        [-2863.48, 17.06, 3833.23, -2865.87, 17.06, 3837.49, -2863.56, 15.8, 3839.93],
        [-2865.87, 17.06, 3837.49, -2866.36, 17.06, 3838.36, -2863.56, 15.8, 3839.93]
      ]
    }],
    outline: [[-2863.94, 3838.57], [-2861.55, 3834.31], [-2865.49, 3832.09], [-2867.88, 3836.36]],
    doors: [
      { on: [[-2867.88, 3836.36], [-2863.94, 3838.57]], s: 2.26, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('bordweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1530844619', name: 'the building east of the barn at Landwasserstrasse 40.1 (a slab at the ground in the survey)', exclude: [{ x: -2576.2, z: 4024.7, r: 3 }] },
  { id: 'w1530833912', name: 'the building south of the stable at Sutziweg 3.1 (a slab at the ground in the survey)', exclude: [{ x: -2549.7, z: 3762.7, r: 3 }] }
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
  hotel: [-2932, -12, 4192, -2943, -9, 4150], lengmatta: [-2800, 20, 3990, -2868, 0, 3988],
  bordweg: [-2700, -8, 3930, -2735, -14, 3895], landwasser: [-2545, -56, 4045, -2585, -58, 4010],
  sutziweg: [-2515, -40, 3800, -2560, -44, 3762]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
