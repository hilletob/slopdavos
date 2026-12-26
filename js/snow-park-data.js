// js/snow-park-data.js
// The two snow parks of the Jakobshorn, there all winter (js/snow-park.js draws them, js/snow-park-ride.js has the rails'
// physics): the big air on the slope above the Bolgen, its landing running out before the Bolgen Plaza, and the slopestyle line
// in the JatzPark beside the Jatz Junior T-bar. Pure numbers, three.js-free: where everything stands, the snow it adds to the
// ground (parkSnow), the rails' lines. A park has an axis down the slope: u m from its start, v m to the left of it.

const DEG = Math.PI / 180;

/** A kicker of a park, as bigAirProfile takes it: its foot at u, v on the axis; length and height of the ramp, the table past the
 *  lip, how much height the landing loses a metre past it, on top of the slope's own */
const kicker = (u, v, length, height, width, table, drop, landing) => ({ u, v, kickerLength: length, kickerHeight: height, kickerWidth: width, table, landingDrop: drop, landingWidth: landing });

/**
 * A rail or a box: its near end at u, v; `length`, `half` the width one can stand on, `kind` 'rail' (a round steel tube) | 'box'
 * (a wide one with a plastic top), `line` [[share of the length, m over the snow], …], `ramp` the length of the snow leading up to it
 */
const rail = (id, u, v, length, kind, line, ramp = 4.5) => ({ id, u, v, length, kind, half: kind === 'box' ? 0.32 : 0.09, line, ramp });

export const BOLGEN_AIR = {
  id: 'bolgen', name: 'Bolgen',
  start: { x: -302.1, z: 769.5 }, heading: 243 * DEG, length: 172, half: 13, runIn: 65,
  kickers: [kicker(65, 0, 12, 3.9, 7, 17, 0.12, 22)], rails: []
};
export const JATZ_PARK = {
  id: 'jatz', name: 'JatzPark',
  start: { x: 1700, z: 3122 }, heading: -1.8145, length: 300, half: 12, finish: 284,
  kickers: [
    kicker(68, 0, 8, 1.7, 7, 6, 0.14, 15),
    kicker(152, 0, 11, 2.6, 7, 12, 0.11, 17),
    kicker(218, 0, 9.5, 1.9, 7, 11, 0.1, 17)
  ],
  rails: [
    rail('down-rail', 35, 3.4, 14, 'rail', [[0, 0.6], [1, 0.6]]),
    rail('wide-box', 35, -3.4, 12, 'box', [[0, 0.5], [1, 0.5]]),
    rail('kink-rail', 116, 3.4, 18, 'rail', [[0, 0.65], [0.33, 0.5], [0.66, 1.05], [1, 0.6]]),
    rail('rainbow-box', 116, -3.4, 14, 'box', [[0, 0.5], [0.25, 0.95], [0.5, 1.15], [0.75, 0.95], [1, 0.45]])
  ]
};
export const SNOW_PARKS = [BOLGEN_AIR, JATZ_PARK];

for (const p of SNOW_PARKS) {
  p.ax = Math.sin(p.heading); p.az = Math.cos(p.heading);
  for (const k of p.kickers) k.kicker = { ...placeOf(p, k.u, k.v), heading: p.heading };
}
/** (u, v) of a park in the world */
export function placeOf(p, u, v = 0) { return { x: p.start.x + p.ax * u + p.az * v, z: p.start.z + p.az * u - p.ax * v }; }
/** (x, z) in a park's own frame */
export function parkFrame(p, x, z, out = {}) {
  const dx = x - p.start.x, dz = z - p.start.z;
  out.u = dx * p.ax + dz * p.az; out.v = dx * p.az - dz * p.ax;
  return out;
}
const _f = {};
/** The park (x, z) lies in, `margin` m round it, or null */
export function parkAt(x, z, margin = 0) {
  for (const p of SNOW_PARKS) {
    if (Math.abs(x - p.start.x) + Math.abs(z - p.start.z) > 520) continue;
    parkFrame(p, x, z, _f);
    if (_f.u > -14 - margin && _f.u < p.length + margin && Math.abs(_f.v) < p.half + margin) return p;
  }
  return null;
}
/** How far (x, z) lies outside the groomed snow of a park (m; 0 inside it) */
export function offPark(x, z) {
  let best = Infinity;
  for (const p of SNOW_PARKS) {
    if (Math.abs(x - p.start.x) + Math.abs(z - p.start.z) > 520) continue;
    parkFrame(p, x, z, _f);
    best = Math.min(best, Math.hypot(Math.max(-14 - _f.u, 0, _f.u - p.length), Math.max(0, Math.abs(_f.v) - p.half)));
  }
  return best;
}
/** No tree or shrub there (js/city-grid.js) */
export const nearSnowPark = (x, z) => offPark(x, z) < 5;
/** The parks as groomed bands for js/ski-pistes.js */
export const PARK_BANDS = SNOW_PARKS.map((p) => { const a = placeOf(p, -14), b = placeOf(p, p.length); return { id: `park-${p.id}`, d: 'easy', groomed: true, w: p.half * 2, pts: [a.x, a.z, b.x, b.z] }; });

// --- The snow built up --------------------------------------------------------------------------------------------------
const side = (v, half, edge) => { const a = Math.abs(v); return a <= half ? 1 : a >= half + edge ? 0 : 0.5 + 0.5 * Math.cos(((a - half) / edge) * Math.PI); };
/** How far past the kicker's foot its landing ends */
export const kickerEnd = (k) => k.kickerLength + k.table + (k.kickerHeight * 0.75) / k.landingDrop + 4;

/**
 * The extra snow of a kicker, its table and the landing hill over the terrain at (x, z) (m, 0 elsewhere):
 * along the axis u (from the kicker's foot), across it v
 */
export function bigAirProfile(x, z, park = BIG_AIR) {
  const k = park.kicker, ax = Math.sin(k.heading), az = Math.cos(k.heading), dx = x - k.x, dz = z - k.z;
  const u = dx * ax + dz * az, v = dx * az - dz * ax, L = park.kickerLength, H = park.kickerHeight;
  if (u < 0 || u > kickerEnd(park)) return 0;
  const R = (L * L + H * H) / (2 * H); // the transition's radius through the foot and the lip
  if (u <= L) return (R - Math.sqrt(Math.max(0, R * R - u * u))) * side(v, park.kickerWidth / 2, 1.5);
  // the gap down to the table, then the table, then the landing falling away
  const tableH = H * 0.75, w = side(v, park.landingWidth / 2, 4);
  if (u <= L + 1.5) return Math.max(tableH, H - (u - L) * 0.5) * Math.max(w, side(v, park.kickerWidth / 2, 1.5));
  if (u <= L + park.table) return tableH * w;
  return Math.max(0, tableH - (u - L - park.table) * park.landingDrop) * w;
}
/** Along a kicker's axis: u of (x, z) from its foot (the lip at kickerLength) */
export function bigAirU(x, z, park = BIG_AIR) {
  const k = park.kicker;
  return (x - k.x) * Math.sin(k.heading) + (z - k.z) * Math.cos(k.heading);
}

/** All the snow a park adds to the ground at (x, z): its kickers and the ramps up to its rails */
export function parkSnow(x, z, only = null) {
  const p = only || parkAt(x, z, 4);
  if (!p) return 0;
  const { u, v } = parkFrame(p, x, z);
  let h = 0;
  for (const k of p.kickers) if (u > k.u && u < k.u + kickerEnd(k)) h = Math.max(h, bigAirProfile(x, z, k));
  for (const r of p.rails) {
    const t = (u - r.u + r.ramp) / r.ramp; // (0 at the ramp's foot, 1 at the rail's end)
    if (t > 0 && t <= 1) h = Math.max(h, (r.line[0][1] - 0.06) * t * t * (3 - 2 * t) * side(v - r.v, 1.1, 0.7));
  }
  return h;
}

/** A rail's top over the snow at `t` 0..1 of its length */
export function railRise(r, t) {
  const L = r.line;
  for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return L[i - 1][1] + ((L[i][1] - L[i - 1][1]) * (t - L[i - 1][0])) / (L[i][0] - L[i - 1][0]);
  return L[L.length - 1][1];
}
/** The rail in the world over the ground `height`: { a, b (its ends on the ground, { x, y, z }), y(s) its top at s m along } */
export function railLine(p, r, height) {
  const a = placeOf(p, r.u, r.v), b = placeOf(p, r.u + r.length, r.v);
  a.y = height(a.x, a.z); b.y = height(b.x, b.z);
  return { a, b, y: (s) => { const t = Math.max(0, Math.min(1, s / r.length)); return a.y + (b.y - a.y) * t + railRise(r, t); } };
}

// --- The big air, as its mission has it (js/missions-data-snow.js) ----------------------------------------------------------
export const BIG_AIR = { start: BOLGEN_AIR.start, ...BOLGEN_AIR.kickers[0], place: BOLGEN_AIR };
