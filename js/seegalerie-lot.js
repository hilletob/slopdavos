// js/seegalerie-lot.js — the car park below the Seegalerie on the Davosersee (OSM w37056685) laid out by hand after the
// SWISSIMAGE aerial photo and the drone shots of it: a row of white bays along the gallery's wall, the aisle before
// them, an island of gravel pitches for campers in the middle, a second lane on the lake side and a row of gravel
// pitches beyond it. js/parking.js takes its bays from here (no lines on the pitches, campers on them) and leaves the
// island and the lake-side pitches out of the asphalt; js/vector-ground.js draws their gravel.
//
// The layout is measured in a frame along the gallery-side edge of the lot: `along` from the bend of that edge
// (LV95 2784658.75 / 1187889.75), `across` towards the lake, in metres.

export const SEEGALERIE_LOT_ID = 'w37056685';

const O = { x: 1158.75, z: -2389.75 };
const U = (() => { const dx = 38.5, dz = -54.65, L = Math.hypot(dx, dz); return { x: dx / L, z: dz / L }; })();
const N = { x: -U.z, z: U.x }; // (towards the lake)
const at = (along, across) => [O.x + U.x * along + N.x * across, O.z + U.z * along + N.z * across];
const ring = (pts) => pts.flatMap(([a, c]) => at(a, c));
const HEADING_N = Math.atan2(N.x, N.z), HEADING_U = Math.atan2(U.x, U.z);

function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// The gallery-side edge of the lot (OSM's outline), from the entrance in the south-west to its north-east end
const BACK = [[1142.3, -2348.7], [1143.6, -2359], [1155.4, -2372.5], [1158.8, -2389.7], [1197.3, -2444.4]];
const ISLAND = [[3, 14.6], [8, 11.8], [56, 11.8], [61, 14.8], [61, 17.6], [56, 20.2], [8, 20.2], [3, 17.2]];
const PITCHES = [[12, 26.8], [62, 26.8], [62, 34.4], [12, 34.4]];

/** The lowest ground its asphalt is laid on (m over the lake): the lot lies level at ~3.7 m; below, OSM's outline runs on
 *  down the ramp to the lake path, which the aerial photo shows as it is */
export const SEEGALERIE_FLOOR = 3.1;

/** The pieces left out of the lot's asphalt (flat [x, z, …] rings) */
export const SEEGALERIE_HOLES = [ring(ISLAND), ring(PITCHES)];

// The bays: [x, z, angle, width, length, occupied, kind, pitch] (angle: the car's heading, ux = sin, uz = cos; kind:
// null for a sedan or SUV by chance, 'pv5camper' (the light camper, js/kia-pv5.js) or 'camper' for the campers; pitch: gravel, no lines)
const bays = [];
// the white bays along the gallery's wall, 2.5 × 5 m, square to the edge (the car's nose to the wall or away from it)
for (let k = 0; k + 1 < BACK.length; k++) {
  const [ax, az] = BACK[k], [bx, bz] = BACK[k + 1], L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux; // (n: into the lot)
  // (clear of the bends, where the bays of two pieces would overlap)
  const first = k === 0 ? 1.6 : 3.2, last = L - (k + 2 === BACK.length ? 0.3 : 2);
  for (let s = first; s + 1.25 <= last; s += 2.5) {
    const x = ax + ux * s + nx * 2.85, z = az + uz * s + nz * 2.85;
    bays.push([+x.toFixed(2), +z.toFixed(2), +Math.atan2(nx, nz).toFixed(4), 2.5, 5, hash(bays.length * 7919 + 11) < 0.72, null, false]);
  }
}
// the campers' pitches on the island (3.6 × 7 m, the length across it) and on the lake side
const campers = [];
for (let a = 10.5; a <= 54; a += 4.5) campers.push([a, 16, HEADING_N]);
for (let a = 14.5; a <= 60; a += 4.5) campers.push([a, 30.6, HEADING_N + Math.PI]);
campers.forEach(([a, c, h], i) => {
  const [x, z] = at(a, c), r = hash(i * 104729 + 3);
  bays.push([+x.toFixed(2), +z.toFixed(2), +h.toFixed(4), 3.6, 7, r < 0.7, r < 0.32 ? 'camper' : r < 0.6 ? 'pv5camper' : null, true]);
});
export const SEEGALERIE_BAYS = bays;

// The gravel under the pitches, for js/vector-ground.js (a layer of its own, one site)
const gravel = campers.map(([a, c]) => ({ kind: 'gravel', ring: ring([[a - 1.95, c - 3.6], [a + 1.95, c - 3.6], [a + 1.95, c + 3.6], [a - 1.95, c + 3.6]]) }));
const all = gravel.flatMap((s) => s.ring);
const xs = all.filter((_, i) => i % 2 === 0), zs = all.filter((_, i) => i % 2 === 1);
export const SEEGALERIE_GROUND = {
  layer: 'seegalerie',
  sites: [{
    id: 'seegalerie-camper-pitches', name: 'Seegalerie, camper pitches', heading: HEADING_U,
    box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
    surfaces: gravel, lines: []
  }]
};
