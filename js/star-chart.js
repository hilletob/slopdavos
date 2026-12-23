// js/star-chart.js
// The night sky over Davos (46.8 N), without three.js (tests/night.test.mjs): the brightest stars where they are, so that
// Orion stands over the Jakobshorn on a winter's evening and the Plough turns round Polaris, and a scatter of faint ones,
// thicker along the Milky Way. js/night-sky.js draws them.
import { solarNoon } from './solar.js';

const RAD = Math.PI / 180;
const SIN_LAT = Math.sin(46.8 * RAD), COS_LAT = Math.cos(46.8 * RAD);

// [right ascension (h), declination (deg), magnitude, tint: -1 blue .. 1 orange] (J2000)
export const BRIGHT_STARS = [
  // Orion
  [5.919, 7.41, 0.5, 1], [5.242, -8.2, 0.13, -1], [5.419, 6.35, 1.64, -1], [5.533, -0.3, 2.23, -1], [5.604, -1.2, 1.69, -1], [5.679, -1.94, 1.77, -1], [5.796, -9.67, 2.06, -1],
  // the winter's others: Sirius, Procyon, the Twins, Capella, Aldebaran, the Pleiades
  [6.752, -16.72, -1.46, -0.6], [6.378, -17.96, 1.98, -1], [6.977, -28.97, 1.5, -1], [7.14, -26.39, 1.83, 0], [7.655, 5.22, 0.34, 0], [7.452, 8.29, 2.9, -1],
  [7.755, 28.03, 1.14, 0.7], [7.577, 31.89, 1.58, -0.3], [6.629, 16.4, 1.93, -0.3], [5.278, 46, 0.08, 0.3], [5.992, 44.95, 1.9, -0.3], [5.438, 28.61, 1.65, -1], [4.599, 16.51, 0.85, 1],
  [3.791, 24.11, 2.87, -1], [3.819, 24.05, 3.6, -1], [3.747, 24.11, 3.7, -1], [3.763, 24.37, 3.9, -1], [3.772, 23.95, 4.1, -1], [3.754, 24.47, 4.3, -1],
  // the Plough and the Little Bear
  [11.062, 61.75, 1.79, 0.6], [11.031, 56.38, 2.37, -0.3], [11.897, 53.69, 2.44, -0.3], [12.257, 57.03, 3.31, -0.3], [12.9, 55.96, 1.77, -0.3], [13.399, 54.93, 2.27, -0.3], [13.792, 49.31, 1.86, -1],
  [2.53, 89.26, 1.98, 0.2], [14.845, 74.16, 2.08, 0.8], [15.345, 71.83, 3.05, 0], [17.537, 86.59, 4.35, 0], [16.766, 82.04, 4.2, 0.3], [15.734, 77.79, 4.3, 0], [16.292, 75.76, 4.95, 0],
  // Cassiopeia, Perseus, Andromeda, Pegasus, the Ram
  [0.675, 56.54, 2.23, 0.7], [0.153, 59.15, 2.27, 0], [0.945, 60.72, 2.47, -1], [1.43, 60.24, 2.68, -0.2], [1.907, 63.67, 3.38, -1], [3.405, 49.86, 1.79, 0.1], [3.136, 40.96, 2.12, -0.8],
  [0.14, 29.09, 2.06, -0.8], [1.162, 35.62, 2.05, 0.9], [2.065, 42.33, 2.26, 0.7], [23.079, 15.21, 2.48, -0.5], [23.063, 28.08, 2.42, 0.9], [0.22, 15.18, 2.83, -1], [21.736, 9.88, 2.39, 0.8], [2.12, 23.46, 2, 0.7],
  // the summer triangle and round it
  [18.616, 38.78, 0.03, -0.5], [18.835, 33.36, 3.5, -0.8], [18.982, 32.69, 3.24, -0.8], [20.69, 45.28, 1.25, -0.4], [20.371, 40.26, 2.2, 0.1], [20.77, 33.97, 2.46, 0.6], [19.75, 45.13, 2.87, -0.7], [19.512, 27.96, 3.08, 0.8],
  [19.846, 8.87, 0.77, 0], [19.771, 10.61, 2.72, 0.8], [17.582, 12.56, 2.08, 0], [16.504, 21.49, 2.77, 0.4], [17.943, 51.49, 2.24, 0.8],
  // spring's and the southern sky's
  [14.261, 19.18, -0.05, 0.8], [14.75, 27.07, 2.37, 0.6], [15.578, 26.71, 2.23, -0.3], [13.42, -11.16, 0.98, -1], [10.139, 11.97, 1.35, -0.7], [11.818, 14.57, 2.14, -0.2], [10.333, 19.84, 2.28, 0.6], [11.235, 20.52, 2.56, -0.1],
  [16.49, -26.43, 1, 1], [16.005, -22.62, 2.32, -1], [9.46, -8.66, 1.99, 0.8], [0.726, -17.99, 2.04, 0.6], [12.263, -17.54, 2.59, -0.7], [22.961, -29.62, 1.16, 0]
];

/** The unit vector of a right ascension (h) and declination (deg), the pole along z */
export const starVector = (ra, dec) => {
  const a = ra * 15 * RAD, d = dec * RAD;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};

/** What crosses the meridian now (h): the sun's right ascension, 7.5 h in mid-July and 19.7 h in mid-January, and the hours since noon */
export function siderealTime(minute, w) {
  const lst = 7.5 + 12.2 * w + (minute - solarNoon(w)) / 60;
  return ((lst % 24) + 24) % 24;
}

/** Where the star vectors' axes point in the Davos frame (x east, y up, z south) at a sidereal time: a 3 x 3 matrix, column by column */
export function skyMatrix(lst, out = []) {
  const column = (k, hour, dec) => {
    const H = hour * 15 * RAD, d = dec * RAD;
    out[k] = -Math.cos(d) * Math.sin(H);
    out[k + 1] = SIN_LAT * Math.sin(d) + COS_LAT * Math.cos(d) * Math.cos(H);
    out[k + 2] = SIN_LAT * Math.cos(d) * Math.cos(H) - COS_LAT * Math.sin(d);
  };
  column(0, lst, 0);
  column(3, lst - 6, 0);
  column(6, 0, 90);
  return out;
}

const POLE_OF_THE_GALAXY = starVector(12.857, 27.13);
/** `n` faint stars [x, y, z, magnitude, tint], the same ones every night */
export function faintStars(n, seed = 7) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  while (out.length < n) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), v = [r * Math.cos(a), r * Math.sin(a), z];
    const b = v[0] * POLE_OF_THE_GALAXY[0] + v[1] * POLE_OF_THE_GALAXY[1] + v[2] * POLE_OF_THE_GALAXY[2]; // (0 on the Milky Way)
    if (rnd() > 0.3 + 0.7 * Math.exp(-((b / 0.22) ** 2))) continue;
    out.push([...v, 2.8 + 2.6 * Math.cbrt(rnd()), rnd() * 1.6 - 0.8]); // (three times as many a magnitude)
  }
  return out;
}
