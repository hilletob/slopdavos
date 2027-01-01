// js/filisur-station-data.js — Filisur's station, where the line from Davos meets the Albula line: its platforms, the
// subway, the house and where the two timber roofs stand (pure data, no three.js). js/rhb-stations-data.js takes the house,
// js/landmark-buildings-data.js the platforms, js/subways-data.js the subway, js/filisur-station.js builds the roofs.
//
// Measured in the island platform's frame: u metres along it from its roof's west end, w across it towards the village.
// The roofs' and the house's outlines are swissBUILDINGS3D's, the platforms' ends and the car park's rows SWISSIMAGE's
// (2025), the subway's run OpenStreetMap's; its depth is assumed (2.5 m clear under the tracks). The look after
// photographs on Wikimedia Commons ("Bahnhof Filisur 2022-09-25" 03 to 12): brown shingles over boards, green shutters, the
// gable's balcony over a veranda with carved posts, a tin and a light timber roof on broad timber piers.
const O = [-10896.79, 13707.96], U = [0.98394, -0.17857];
/** The world's [x, z] at (u, w) */
export const at = (u, w) => [+(O[0] + U[0] * u - U[1] * w).toFixed(2), +(O[1] + U[1] * u + U[0] * w).toFixed(2)];
const ring = (pts) => pts.flatMap(([u, w]) => at(u, w));

/** The ground there, level from end to end, and what the platforms' top stands over the sea (the world's y) */
export const GROUND = -477.95, FLOOR = GROUND + 0.37;

// (1.45 m or more from the tracks' middles, as js/landmark-buildings-data.js PLATFORMS wants them)
const ISLAND = [
  [-101, 5.35], [-99, 4.75], [-93, 3.55], [-87, 2.45], [-81, 1.62], [-75, 1.05], [-69, 0.5], [0, 0.05], [49, -0.12], [123, -0.2], [129, 0.31], [135, 0.91], [141, 1.43], [147, 2.03], [153, 2.74], [157, 3.39],
  [157, 6.72], [86, 6.84], [0, 7], [-69, 7.04], [-87, 7.14], [-101, 8]
];
const HOUSE = [
  [-45, 14.16], [50, 13.98], [105, 13.8], [159, 13.65], [159, 15.8], [85.6, 16.3], [84, 23.5], [65, 23.5], [65, 17.5], [42.4, 17.5], [42.4, 21.2], [24, 21.2], [24, 16.4], [-45, 16.4]
];
export const FILISUR_PLATFORMS = [
  { ring: ring(ISLAND), track: [...Array(15).keys(), 16, 17, 18, 19, 20], step: 24 },
  { ring: ring(HOUSE), track: [0, 1, 2], step: 24 }
];

const DEEP = -481.15;
const leg = (pts, o) => ({ pts: pts.map(([u, w, y]) => [...at(u, w), y]), ...o });
export const FILISUR_SUBWAY = { id: 'filisur', kind: 'concrete', floor: 'concrete', legs: [
  leg([[28.8, 2, DEEP], [29, 19.05, DEEP], [27.6, 33.6, DEEP]], { half: 1.5, roof: [at(28.8, 2), at(27.6, 33.6)], clear: 2.5, lamps: 6, fixed: true, closed: [0], portals: [1] }),
  // the flight up to the island platform and, the other way, its ramp
  leg([[28.2, 3.5, DEEP], [25.9, 3.5, DEEP], [20.9, 3.5, -479.35], [19.7, 3.5, -479.35], [14.6, 3.5, GROUND + 0.35]], { half: 1.1, steps: true, rise: 0.35, fixed: true }),
  leg([[29.4, 3.5, DEEP], [31.8, 3.5, DEEP], [64.5, 3.5, GROUND + 0.35]], { half: 1.1, rise: 0.35, fixed: true }),
  // the flight up to the house platform
  leg([[29.6, 19.05, DEEP], [30.9, 19.05, DEEP], [34.6, 19.05, -479.35], [35.6, 19.05, -479.35], [39.4, 19.05, GROUND + 0.35]], { half: 1.1, steps: true, rise: 0.35, fixed: true }),
  // the way from the south mouth up along the slope to the Bahnhofplatz, between the walls of the cadastral survey
  { pts: [[-10863.57, 13736.14, DEEP], [-10863.4, 13740, DEEP], [-10862, 13742.1, DEEP], [-10855, 13740.95, -480.45], [-10846, 13737.85, -479.6], [-10836, 13734.45, -478.65], [-10828.5, 13731.95, GROUND], [-10818.5, 13728.6, GROUND]], half: 1.5, fixed: true }
] };

// The house: the surveyed walls (east to west along the track, back along the road) and roofs
const W = [[-10832.75, 13713], [-10838.95, 13714.1], [-10839.25, 13713.5], [-10842.15, 13714.05], [-10842.3, 13714.7], [-10852.35, 13716.55], [-10851.15, 13722.55], [-10846.4, 13721.65], [-10845.95, 13723.9], [-10836.04, 13721.91], [-10836.45, 13719.8], [-10831.58, 13718.78]];
const wall = (i) => [W[i], W[(i + 1) % W.length]];
const ROOF = [
  [-10831.44, -473.18, 13710.66, -10832.21, -470.61, 13715.68, -10830.53, -470.61, 13715.35], [-10830.53, -470.61, 13715.35, -10832.21, -470.61, 13715.68, -10829.76, -472.38, 13719.35],
  [-10836.29, -472.38, 13720.61, -10829.76, -472.38, 13719.35, -10836.34, -472.27, 13720.37], [-10829.76, -472.38, 13719.35, -10832.21, -470.61, 13715.68, -10836.34, -472.27, 13720.37],
  [-10836.34, -472.27, 13720.37, -10832.21, -470.61, 13715.68, -10839.39, -471.1, 13718.22], [-10832.21, -470.61, 13715.68, -10851.77, -470.61, 13719.45, -10839.39, -471.1, 13718.22],
  [-10839.39, -471.1, 13718.22, -10851.77, -470.61, 13719.45, -10842.12, -472.47, 13721.95], [-10837.06, -472.96, 13722.12, -10841.9, -472.97, 13723.09, -10836.96, -473.18, 13722.62],
  [-10836.96, -473.18, 13722.62, -10841.9, -472.97, 13723.09, -10851.91, -473.18, 13725.51], [-10841.9, -472.97, 13723.09, -10842.12, -472.47, 13721.95, -10851.91, -473.18, 13725.51],
  [-10842.12, -472.47, 13721.95, -10851.77, -470.61, 13719.45, -10851.91, -473.18, 13725.51], [-10851.91, -473.18, 13725.51, -10851.77, -470.61, 13719.45, -10853.03, -470.61, 13719.7],
  [-10853.03, -470.61, 13719.7, -10851.77, -470.61, 13719.45, -10853.93, -473.18, 13715], [-10851.77, -470.61, 13719.45, -10832.21, -470.61, 13715.68, -10853.93, -473.18, 13715],
  [-10832.21, -470.61, 13715.68, -10831.44, -473.18, 13710.66, -10853.93, -473.18, 13715]
];
// (the gable over the road, with an upper storey of its own)
const GABLE = [
  [-10841.9, -472.38, 13723.09, -10838.58, -471.02, 13722.42, -10842.12, -472.38, 13721.95], [-10842.12, -472.38, 13721.95, -10838.58, -471.02, 13722.42, -10839.39, -471.02, 13718.22],
  [-10839.39, -471.02, 13718.22, -10838.58, -471.02, 13722.42, -10836.34, -472.19, 13720.37], [-10836.45, -472.19, 13719.8, -10836.34, -472.19, 13720.37, -10836.02, -472.38, 13719.71],
  [-10836.02, -472.38, 13719.71, -10836.34, -472.19, 13720.37, -10835.51, -472.38, 13722.34], [-10836.34, -472.19, 13720.37, -10838.58, -471.02, 13722.42, -10835.51, -472.38, 13722.34],
  [-10835.51, -472.38, 13722.34, -10838.58, -471.02, 13722.42, -10838.49, -471.02, 13722.92], [-10838.58, -471.02, 13722.42, -10841.9, -472.38, 13723.09, -10838.49, -471.02, 13722.92],
  [-10841.9, -472.38, 13723.09, -10841.81, -472.38, 13723.56, -10838.49, -471.02, 13722.92]
];
const SHUTTER = [0.03, 0.3, 0.15], up = { y0: 3.35, y1: 4.45 };
export const filisurHouse = (tris) => ({
  id: 'filisur', name: 'Filisur', osm: 'w212363134',
  exclude: [{ x: -10838.8, z: 13720.8, r: 1 }, { x: -10841.8, z: 13718.1, r: 1 }],
  floor: FLOOR, plinth: 0.32, skin: 'shingle', shutter: SHUTTER, roofOf: 'tiles', own: true,
  parts: [{ id: 'house', ring: W, roof: tris([...ROOF, ...GABLE]) }],
  walls: { nEast: wall(0), bay: wall(2), nShed: wall(4), w: wall(5), sShed: wall(6), jut: wall(7), s: wall(8), back: wall(9), sEast: wall(10), e: wall(11) },
  openings: [
    // along the track: the waiting room's door, the office's glass bay, the small window, a door and the goods shed's gate
    { wall: 'nEast', s: 2.3, w: 1.5, y0: 0.05, y1: 2.35, door: 'boards' },
    { wall: 'bay', s: 0.78, w: 1.15, y0: 0.95, y1: 2.45 }, { wall: 'bay', s: 2.15, w: 1.15, y0: 0.95, y1: 2.45 }, { wall: 'nEast', s: 5.1, w: 0.95, y0: 3.7, y1: 4.55, sh: 'open' },
    { wall: 'nShed', s: 2.3, w: 0.75, y0: 1.2, y1: 2.3 }, { wall: 'nShed', s: 4.1, w: 0.95, y0: 0.05, y1: 2.25, door: 'boards' }, { wall: 'nShed', s: 6.9, w: 2.3, y0: 0.35, y1: 2.6, door: 'boards' },
    // the east gable: the veranda's windows and door, the balcony's above
    { wall: 'e', s: 1.15, w: 0.9, y0: 0.8, y1: 2.3 }, { wall: 'e', s: 2.95, w: 1.1, y0: 0.05, y1: 2.35, door: 'dark' }, { wall: 'e', s: 4.75, w: 0.9, y0: 0.8, y1: 2.3 },
    { wall: 'e', s: 1.75, w: 0.85, y0: 3.95, y1: 5.1, sh: 'open' }, { wall: 'e', s: 4.1, w: 0.85, y0: 3.85, y1: 5.1, sh: 'open' },
    // the road's side: two doors in the blank shed, the gable with its window below and three above, the door behind it
    { wall: 's', s: 1.1, w: 0.85, y0: 0, y1: 2.05, door: 'boards' }, { wall: 's', s: 2.3, w: 0.85, y0: 0, y1: 2.05, door: 'boards' },
    { wall: 's', s: 5.6, w: 0.95, y0: 0.75, y1: 2, sh: 'open' }, { wall: 's', s: 4.7, w: 0.85, ...up }, { wall: 's', s: 7.1, w: 0.8, ...up, sh: 'open' },
    { wall: 'sShed', s: 2.5, w: 2.6, y0: 0.3, y1: 2.9, door: 'boards' }, { wall: 'sEast', s: 1, w: 0.9, y0: 0, y1: 2.2, door: 'dark' }, { wall: 'sEast', s: 3.3, w: 0.9, y0: 0.8, y1: 2.1 },
    { wall: 'sEast', s: 2.5, w: 1.2, y0: 3.5, y1: 4.55, sh: 'open' },
    // the west gable, over the new roof
    { wall: 'w', s: 2.1, w: 0.75, y0: 4, y1: 5.1, sh: 'open' }, { wall: 'w', s: 4, w: 0.75, y0: 4, y1: 5.1, sh: 'open' }
  ],
  balconies: [{ wall: 'e', s0: 0, s1: 5.9, y: 3.62, out: 1.05, rail: 0.95, band: null, flowers: false }],
  timber: [0.34, 0.2, 0.09],
  brackets: [...[0.5, 3.6].map((s) => ({ wall: 'nEast', s, y0: 3.6, out: 1.6 })), ...[0.5, 3.4, 6.5, 9.7].map((s) => ({ wall: 'nShed', s, y0: 3.3, out: 1.5 }))],
  signs: [
    { wall: 'bay', key: 'rhbFilisur', s0: 0.35, s1: 2.6, y0: 2.68, y1: 3.1, out: 0.06 }, { wall: 'e', key: 'rhbFilisur', s0: 3.2, s1: 5.7, y0: 3.72, y1: 4.2, out: 1.09 },
    { wall: 'nEast', key: 'clock', s0: 4.2, s1: 4.75, y0: 2.2, y1: 2.75, out: 0.12 }, { wall: 'nEast', key: 'poster', s0: 3.5, s1: 4.1, y0: 1, y1: 1.9 }, { wall: 'nShed', key: 'timetable', s0: 0.6, s1: 1.3, y0: 1, y1: 2 }
  ],
  benches: [{ wall: 'nShed', s0: 0.5, s1: 2.1, out: 0.3 }],
  machines: []
});
/** The survey's bodies of the two platform roofs, drawn here by hand */
export const FILISUR_ROOFS = [{ x: -10859.2, z: 13719, r: 1 }, { x: -10853.9, z: 13703.8, r: 1 }];
/** The post bus's yellow zigzag on the asphalt */
export const FILISUR_ZIGZAG = [[-10870.4, 13726.2], [-10870.2, 13728.4], [-10866.8, 13725.4], [-10862.8, 13727.1], [-10859.5, 13724], [-10855.6, 13725.8], [-10855.8, 13723.1]];
// The rows of bays in its and the village's car parks, as on the aerial picture: [x, z, dx, dz, angle (out onto the aisle), w, l, which are taken]
const row = (u0, u1, w, out, l, taken) => {
  const a = at(u0, w), b = at(u1, w), n = taken.length - 1, dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n;
  return [...a, +dx.toFixed(3), +dz.toFixed(3), +Math.atan2(-U[1] * out, U[0] * out).toFixed(4), +Math.hypot(dx, dz).toFixed(2), l, taken];
};
export const FILISUR_LOTS = {
  w37222047: [row(87.4, 135.2, 18.95, 1, 4.9, '11111011110111111')],
  w831683636: [row(97, 133, 28.85, -1, 4.9, '1110111110111')],
  // (the Bahnhofplatz: one behind the other along its southern edge)
  w831683639: [[-10869.6, 13734.9, 5.55, -1.03, 1.754, 2.1, 5.2, '11101101']],
  // (ten vans of a builder's yard, on gravel)
  w238120444: [[-10860.75, 13921.25, 2.917, -1.306, 3.045, 2.7, 5.5, '1111111111']],
  // by the Landwasser below the village, at the bridge, in the village's street and at its upper end
  w813129556: [[-11697.9, 13679, -0.5, 2.76, 1.45, 2.65, 4.8, '111011111'], [-11681.4, 13680.4, -0.47, 2.88, -1.47, 2.75, 4.8, '111111']],
  w863576291: [[-10401.5, 14234.1, 1.62, 2.52, -1.03, 2.9, 5, '1111111111']],
  w37222043: [[-10690.3, 13901.8, 2.35, -0.22, -2.785, 2.28, 4.9, '11011011011']],
  w212304475: [[-10165, 14236.8, 0.57, 2.62, 1.772, 2.6, 4.8, '11111101'], [-10154.6, 14237, 0.7, 2.65, -1.37, 2.65, 4.8, '1101101']]
};
