// js/subways-data.js — the ways that pass under a railway, a street or a meadow where the terrain, a heightfield, knows
// only the surface above: where they run, how deep, how wide (pure data and geometry, no three.js; js/subways.js builds them).
//
// The outlines and the walls beside the mouths are the cadastral survey's («Tunnel, Unterführung, Galerie», «Mauer»,
// © Kanton Graubünden, amtliche Vermessung), the floors at the mouths and on the ramps swissSURFACE3D's of 2020, which
// sees into every cut from above. What neither shows is said at the site.
//
// A leg: `pts` [x, z, y (null: rising `grade` from the last height until it meets the ground), half width] from one end to
// the other; `roof` [[x, z], [x, z]] the two mouths on the line (null: open all along); `clear` the height inside. On either
// side of an open stretch a wall, or from `wing` m past the mouth on a grassy bank; none where another leg joins. `fixed`: the
// heights hold to the ends (else an open end stops where its floor meets the ground); `rise`: it comes up on a platform, so
// much over the ground; `portals`: at these mouths only (0: the first, 1: the second); `closed`: a wall across that end.
import { FILISUR_SUBWAY } from './filisur-station-data.js';
import { LARET_SUBWAY } from './laret-station-data.js';
export const BANK = 1.2; // (m) out for a metre up
export const COVER = 0.25; // (m) a roof's slab where the ground is lower than it

export const SUBWAYS = [
  // the footpath from the Seepromenade up to the Seehornstrasse, under the RhB (survey: 7.6 x 2.5 m)
  { id: 'see', kind: 'concrete', floor: 'path', legs: [{
    pts: [[1614.6, -2121, null], [1605.8, -2116.1, null], [1600.6, -2113.2, null], [1598.5, -2110.4, null], [1597.9, -2105.4, 1.35], [1597.5, -2101.3, 1.3], [1598.4, -2094.9, 1.4], [1598.7, -2090.6, 1.5], [1597.8, -2084.8, null], [1590.4, -2075.3, null], [1585.9, -2067.3, null]],
    half: 1.15, roof: [[1597.5, -2101.3], [1598.4, -2094.9]], clear: 2.5, wing: 3.6, grade: 0.2 }] },
  // the path at Wolfgang under the RhB (OSM's and the walls'; the survey has the walls only)
  { id: 'wolfgang', kind: 'rubble', floor: 'path', legs: [{
    pts: [[2093.8, -3855.4, null], [2097.8, -3864.5, null], [2102.4, -3870.1, null], [2105, -3871.3, 55.4], [2108.2, -3872.4, 55.9], [2112.7, -3873.7, 57], [2115.4, -3874.6, 57.3], [2121.4, -3876.5, null], [2127.6, -3884.3, null]],
    half: 1.3, roof: [[2108.2, -3872.4], [2112.7, -3873.7]], clear: 2.5, wing: 3, grade: 0.36, gradeStart: 0 }] },
  // the way under the Clavadelerstrasse (survey: 9.9 x 5 m, 3.5 m deep): the meadow itself goes down to it from either side (no path on
  // the aerial picture, a meadow in the cadastral survey), bare earth under the bridge; in winter the Loipe goes
  // through (`trail`: where it goes in and comes out, js/loipe-narrows.js)
  { id: 'clavadel', kind: 'concrete', floor: 'grass', trail: [[-1101.6, 1886.4], [-1056.5, 1875.4]], legs: [{
    pts: [[-1112, 1889, null], [-1093.5, 1884.4, -32.5], [-1088, 1883.2, -32.6], [-1078.4, 1880.9, -32.5], [-1073.5, 1879.8, -32.2], [-1060, 1876.3, null], [-1048, 1873.4, null]],
    half: 2.35, roof: [[-1088, 1883.2], [-1078.4, 1880.9]], clear: 2.85, wing: 4.5, grade: 0.12, lamps: false }] },
  // the drive under the RhB at Monstein's station: from beside the Landwasserstrasse, along the slope's wall behind the track
  { id: 'monstein', kind: 'concrete', floor: 'asphalt', legs: [{
    pts: [[-4636, 8596.5, null], [-4627.5, 8588.6, null], [-4621, 8582.9, -195.8], [-4616.6, 8579.4, -196.3], [-4612.1, 8575.7, -196.7], [-4603.9, 8582.5, -196], [-4604.7, 8586.4, -195.3], [-4607.6, 8590.6, -194.7], [-4608.6, 8594.5, -194.3], [-4609.7, 8598.7, -193.9], [-4611.4, 8603.1, -193.6], [-4613.7, 8606.4, null]],
    half: 1.45, roof: [[-4612.1, 8575.7], [-4603.9, 8582.5]], clear: 2.6, grade: 0.18, lamps: false }] },
  // the Palüdastrasse under the meadow (survey: 10.1 x 3.8 m): the ridge the slope runs on over is gone from the bare-earth model
  { id: 'palueda', kind: 'concrete', floor: 'asphalt', railing: false, mound: { a: [444.5, -1558.5], b: [461.5, -1577], y: 74.9, flat: 8.6, beyond: 0.45, beside: 0.85 }, legs: [{
    pts: [[443, -1583, 69, 2.6], [444, -1580.6, 69.1, 2.7], [445.4, -1575.9, 69.7, 3], [446.8, -1574.1, 69.95, 3], [449.65, -1570.75, 70.35, 1.9], [457.45, -1564.45, 71.15, 1.9], [462.5, -1561.8, 71.35, 3], [466.8, -1557.6, 71.65, 2.8], [470.2, -1554.2, 71.9, 2.7]],
    half: 1.9, roof: [[449.65, -1570.75], [457.45, -1564.45]], clear: 3.35, lamps: false }] },
  // the footpath under the Flüelapassstrasse at the Pischa car park (survey: 8.4 x 4 m)
  { id: 'fluela', kind: 'concrete', floor: 'path', legs: [{
    pts: [[4998.5, -867.5, null], [5012.4, -869.4, null], [5018.4, -872.4, 234.1], [5019.3, -875.7, 234.3], [5019.9, -880, 234.5], [5020.8, -888.2, 235.2], [5022.8, -890.6, 235.3], [5026.2, -891.1, 236], [5034.2, -891.7, 237.7], [5040.2, -892.1, 239], [5042.5, -892.3, 239.3]],
    half: 1.85, roof: [[5019.9, -880], [5020.8, -888.2]], clear: 2.2, grade: 0.05, lamps: false }] },
  // Davos Platz, the footway under the three tracks north of the station, its ramp along the Talstrasse
  { id: 'platz-nord', kind: 'concrete', floor: 'asphalt', legs: [{
    pts: [[-606, 411, null, 1.5], [-600.3, 401.6, null, 1.4], [-595, 396, -19.1], [-589.1, 390.6, -19.9], [-583.2, 385.2, -20.7], [-577.3, 379.8, -21.3, 1.4], [-573.9, 380.2, -21.4, 1.9], [-564.3, 386.2, -21.7, 2], [-562.2, 389.9, -21.8, 1.6], [-557.5, 400.9, -22.1], [-555.9, 404.6, -22.2], [-554.4, 408.3, -22.4]],
    half: 1.3, roof: [[-573.9, 380.2], [-564.3, 386.2]], clear: 2.7, grade: 0.1 }] },
  // Davos Platz, the station's subway: from the house platform under the tracks, on beside them to the yard in the Hofstrasse,
  // a flight and a ramp to each platform (their floor from the yard's level, the ramps' lengths and the steps as surveyed)
  { id: 'platz', kind: 'concrete', floor: 'concrete', legs: [
    { pts: [[-644.3, 480.7, -21.5, 2.4], [-632.2, 488.7, -21.5, 2.4], [-629.6, 490.5, -21.5, 1.8], [-615.5, 499.85, -21.5, 1.8]], half: 1.8, roof: [[-644.3, 480.7], [-615.5, 499.85]], clear: 2.6, closed: [1], fixed: true, noPortal: true, lamps: 3 },
    { pts: [[-617.4, 499.4, -21.5, 1.9], [-607.3, 486.9, -21.5, 2.1], [-593.6, 464.8, -21.5, 2.3], [-582.8, 449.2, -21.5, 1.8], [-579.8, 446.7, -21.5, 1.6], [-576.2, 446.2, -21.5, 1.5], [-571, 446.6, -21.5, 1.6], [-566, 447.2, -21.65, 1.7]], half: 1.9, roof: [[-617.4, 499.4], [-579.8, 446.7]], clear: 2.6, lamps: 5, portals: [1] },
    { pts: [[-642.9, 481.6, -21.5], [-644, 480.9, -21.5], [-648, 478.3, -19.7], [-649, 477.7, -19.7], [-653, 475.1, -17.86]], half: 2.35, steps: true, rise: 0.35, fixed: true },
    { pts: [[-642.8, 482.8, -21.5], [-647.3, 487.9, -21.35], [-656.6, 502.2, -19.7]], half: 1.1, rise: 0.35, fixed: true },
    { pts: [[-655.4, 503.4, -19.7], [-660, 500.3, -19.7]], half: 1.15, rise: 0.35, fixed: true, closed: [0, 1] },
    { pts: [[-659, 500.8, -19.7], [-649.6, 486.3, -17.55]], half: 1.1, rise: 0.35, fixed: true },
    { pts: [[-631.1, 489.2, -21.5], [-630.4, 488.1, -21.5], [-628.2, 484.7, -19.6], [-627.6, 483.8, -19.6], [-625.4, 480.4, -17.55]], half: 1.15, steps: true, rise: 0.35, fixed: true },
    { pts: [[-631.9, 490.2, -21.5], [-634.3, 493.9, -21.45], [-651.4, 520.3, -17.55]], half: 1.1, roof: [[-631.9, 490.2], [-635.9, 496.4]], clear: 2.6, rise: 0.35, fixed: true, portals: [1] }] },
  // Filisur, from below the Bahnhofplatz to both platforms (js/filisur-station-data.js)
  FILISUR_SUBWAY,
  // Davos Laret, between its two platforms (js/laret-station-data.js)
  LARET_SUBWAY,
  // Davos Dorf, from the car park to the station under the Talstrasse and the RhB (survey: an underground structure,
  // 19.4 x 3 m; OSM: 18 steps down under the Pischa pavilion, js/pischa-terminal.js, which stands over the flight and its
  // landing). The stairs at the east end are laid out as the aerial photograph's little roof lies
  { id: 'dorf', kind: 'concrete', floor: 'concrete', legs: [
    { pts: [[730.9, -1365.9, -5.85], [748, -1353.75, -5.85]], half: 1.4, roof: [[730.9, -1365.9], [748, -1353.75]], clear: 2.5, lamps: 3, fixed: true, noPortal: true },
    { pts: [[731.56, -1367.28, -5.85], [729.93, -1365.28, -5.85], [726.55, -1361.3, -2.72]], half: 1.6, steps: true, fixed: true, railing: false, closed: [0] },
    { pts: [[747.7, -1353.9, -5.85], [753.2, -1350, -2.95]], half: 1.4, steps: true, fixed: true, canopy: true }] },
  // the Büdemjistrasse under the RhB: the bridge itself is js/terrain.js OVERPASSES', here the street's cut to either side of it
  // (its floor as swissSURFACE3D measured it)
  { id: 'buedemji', kind: 'concrete', floor: 'asphalt', railing: false, legs: [{
    pts: [[-3767, 6330, null], [-3767.2, 6336.7, null], [-3770, 6345.2, -117], [-3770.4, 6349.5, -117.6], [-3769.4, 6352, -118.2], [-3766.6, 6354.1, -118.6], [-3763.2, 6356.4, -118.75], [-3760.3, 6359.4, -118.6], [-3758.1, 6363.2, null], [-3756.8, 6369, null]],
    half: 1.9, clear: 3.2, wing: 6, grade: 0.2, gradeEnd: 0.15 }] },
  // three ways under the Parsennbahn's upper section: right under its beam (the depth from the beam and a person's height)
  { id: 'bueschalp', kind: 'rubble', floor: 'path', railing: false, legs: [{
    pts: [[-842.9, -2993.8, null, 1.4], [-817.8, -2998.8, null], [-814.5, -3000.1, 749.65], [-812.3, -3000.9, 749.75], [-810.2, -3001.7, null], [-806, -3001.5, null], [-796, -3000.4, null]],
    half: 1.5, roof: [[-814.5, -3000.1], [-812.3, -3000.9]], clear: 2.15, wing: 1.5, grade: 0.26, gradeStart: 0, lamps: false }] },
  { id: 'parsennmitte', kind: 'rubble', floor: 'path', railing: false, legs: [{
    pts: [[-528, -2652.1, null], [-535.1, -2658.3, null], [-540.8, -2663.4, null], [-543, -2664.15, null], [-545.4, -2664.24, 661.3], [-547.8, -2664.36, 661.3], [-551.4, -2664.5, null], [-558.6, -2666.1, null], [-566, -2667.7, null]],
    half: 1, roof: [[-545.4, -2664.24], [-547.8, -2664.36]], clear: 2.15, wing: 1.5, grade: 0.22, lamps: false }] },
  { id: 'panoramaweg', kind: 'rubble', floor: 'path', railing: false, legs: [{
    pts: [[-859.9, -3037.7, null], [-845.4, -3037.8, null], [-840.8, -3039.25, 759.25], [-832.7, -3042.7, 759.35], [-831, -3042.9, null], [-824.9, -3038.2, null], [-812, -3029, null]],
    half: 1, roof: [[-840.8, -3039.25], [-832.7, -3042.7]], clear: 2.15, wing: 1.5, grade: 0.28, gradeStart: 0.16, lamps: false }] },
  // the old road through the Zügen and a path at Wiesen: short tunnels through the rock's ribs
  { id: 'zuegen-1', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-6258.3, 10432.7, -290.4], [-6266.1, 10441.8, -290.3], [-6270, 10446.4, -290.4], [-6280.8, 10463.7, -291.1], [-6284.4, 10468.5, -291.6]], half: 1.6, roof: 'auto', clear: 2.7, lamps: false }] },
  { id: 'zuegen-2', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-5513.3, 9890, -251.6], [-5515.7, 9894.5, -252.2], [-5522.1, 9908.1, -252.5], [-5542, 9958.2, -252.3], [-5544.5, 9963.7, -252.5]], half: 1.7, roof: 'auto', clear: 3, lamps: false }] },
  { id: 'zuegen-3', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-7087.9, 10814.9, -319.3], [-7105.9, 10814.3, -318.8], [-7117.8, 10810.1, -318.4], [-7134.9, 10804.3, -318]], half: 1.6, roof: 'auto', clear: 2.8, lamps: false }] },
  { id: 'zuegen-4', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-7208.5, 10767.4, -315.4], [-7219, 10761.5, -315.2], [-7245.4, 10750.7, -314.8], [-7256.9, 10747.3, -314.7]], half: 1.7, roof: 'auto', clear: 2.9, lamps: false }] },
  { id: 'zuegen-5', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-7347.1, 10756, -313.4], [-7362.8, 10764.7, -313], [-7386.2, 10768.3, -312.3], [-7404.7, 10772.2, -311.7], [-7415.1, 10779.2, -311.3], [-7421.5, 10787.8, -311], [-7425.4, 10791.4, -310.2]], half: 1.7, roof: 'auto', clear: 2.9, lamps: false }] },
  { id: 'wiesen', kind: 'rock', floor: 'path', railing: false, legs: [{
    pts: [[-7895.2, 11543.3, -182.2], [-7895.1, 11540.9, -182.1], [-7893.5, 11514.2, -181], [-7892.9, 11507.1, -180.7]], half: 0.95, roof: 'auto', clear: 2.3, lamps: false }] }
];

const lerp = (a, b, t) => a + (b - a) * t;
/** The height a site's `mound` gives the ground at (x, z): a ridge from a to b, level `flat` m either side, falling off beyond */
export function moundAt({ a, b, y, flat, beyond, beside }, x, z) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, s = (x - a[0]) * ux + (z - a[1]) * uz, v = Math.abs((z - a[1]) * ux - (x - a[0]) * uz);
  return y - Math.max(0, -s, s - L) * beyond - Math.max(0, v - flat) * beside;
}
/** The distance along `pts` of the place nearest (x, z) */
function along(pts, cum, [x, z]) {
  let best = Infinity, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) { best = d; s = lerp(cum[i - 1], cum[i], t); }
  }
  return s;
}

function rockRoof(P, cum, height, leg, ground) {
  let a = null, b = null;
  for (let s = 0; s <= cum.at(-1); s += 0.5) {
    let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), x = lerp(P[i - 1][0], P[i][0], t), z = lerp(P[i - 1][1], P[i][1], t);
    if (ground(x, z) > height(s) + leg.clear + COVER + 0.3) { a ??= s; b = s; }
  }
  return a === null || b - a < 1 ? null : [a, b];
}

/**
 * A leg laid out over `ground(x, z)`: { stations, roof: [s0, s1] | null }, a station every metre or so and at every corner:
 * { s, x, z, y (the floor), half, nx, nz (to the right, lengthened at a corner), roofed, L, R } with L and R the sides:
 * { w (how far the bank reaches out, 0: a wall), g (the ground behind) }.
 */
export function layLeg(leg, bare) {
  const ground = leg.rise ? (x, z) => bare(x, z) + leg.rise : bare;
  const P = leg.pts, cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const given = Array.isArray(leg.roof) ? leg.roof.map((p) => along(P, cum, p)).sort((a, b) => a - b) : null;
  const known = P.map((p, i) => (p[2] === null ? -1 : i)).filter((i) => i >= 0), k0 = known[0], k1 = known.at(-1);
  const height = (s) => {
    if (s < cum[k0]) return P[k0][2] + (leg.gradeStart ?? leg.grade ?? 0) * (cum[k0] - s);
    if (s > cum[k1]) return P[k1][2] + (leg.gradeEnd ?? leg.grade ?? 0) * (s - cum[k1]);
    for (let j = 1; j < known.length; j++) { const a = known[j - 1], b = known[j]; if (s <= cum[b]) return lerp(P[a][2], P[b][2], (s - cum[a]) / (cum[b] - cum[a] || 1)); }
    return P[k1][2];
  };
  // ('auto': under rock, from where the ground first stands over the crown to where it last does)
  const roof = leg.roof === 'auto' ? rockRoof(P, cum, height, leg, ground) : given;
  const stops = new Set([...cum, ...(roof || [])]);
  const marks = [...stops].sort((a, b) => a - b), S = [];
  for (let i = 1; i < marks.length; i++) { const n = Math.max(1, Math.round((marks[i] - marks[i - 1]) / 1.2)); for (let k = i > 1 ? 1 : 0; k <= n; k++) S.push(lerp(marks[i - 1], marks[i], k / n)); }
  const dir = P.slice(1).map((p, i) => { const L = Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) || 1; return [(p[0] - P[i][0]) / L, (p[1] - P[i][1]) / L]; });
  let st = S.map((s) => {
    let i = 1; while (i < P.length - 1 && cum[i] < s - 1e-6) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = P[i - 1], b = P[i], d = dir[i - 1], e = Math.abs(s - cum[i]) < 1e-6 && i < P.length - 1 ? dir[i] : d;
    let nx = -(d[1] + e[1]), nz = d[0] + e[0]; const L = Math.hypot(nx, nz) || 1, k = 1 / Math.max(0.5, (nx * -d[1] + nz * d[0]) / L);
    nx = (nx / L) * k; nz = (nz / L) * k;
    const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
    return { s, x, z, y: height(s), half: lerp(a[3] ?? leg.half, b[3] ?? leg.half, t), nx, nz, roofed: !!roof && s > roof[0] - 1e-6 && s < roof[1] + 1e-6 };
  });
  // (an open end goes on until its floor meets the ground: level with it there)
  const meet = (from, to, step) => { for (let i = from; i !== to; i += step) { const p = st[i], g = ground(p.x, p.z); if (!p.roofed && g <= p.y + 0.06) { p.y = g; return i; } } return null; };
  if (!leg.fixed) {
    // (from its roof outward; without one, from where it lies deepest)
    const deep = st.reduce((k, p, i) => (ground(p.x, p.z) - p.y > ground(st[k].x, st[k].z) - st[k].y ? i : k), 0), a = roof ? st.findIndex((p) => p.roofed) : deep, b = roof ? st.findLastIndex((p) => p.roofed) : deep;
    const i0 = meet(a - 1, -1, -1) ?? 0, i1 = meet(b + 1, st.length, 1) ?? st.length - 1;
    st = st.slice(a ? i0 : 0, i1 + 1);
  }
  const wing = leg.wing ?? Infinity;
  for (const p of st) for (const [side, sgn] of [['L', -1], ['R', 1]]) {
    const at = (o) => ground(p.x + p.nx * sgn * (p.half + o), p.z + p.nz * sgn * (p.half + o));
    const out = roof ? Math.max(roof[0] - p.s, p.s - roof[1]) : Infinity;
    let w = 0, g = at(0.35);
    if (!p.roofed && out > wing + 1e-6) for (let o = 0.1; o <= (leg.bank ?? 7); o += 0.1) { const h = at(o); if (h <= p.y + o / BANK) { w = o; g = Math.max(h, p.y); break; } }
    p[side] = { w, g };
  }
  return { stations: st, roof };
}

/** The quads ([x, z] corners) between a leg's stations: { a, b (stations), ring, roofed, cut (is the terrain open there) } */
export function legCells({ stations }, leg, ground) {
  const out = [];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i], roofed = a.roofed && b.roofed, pad = 0.02;
    const e = (p, sgn, side) => { const o = sgn * (p.half + (roofed || !a[side].w || !b[side].w ? 0 : p[side].w) + pad); return [p.x + p.nx * o, p.z + p.nz * o]; };
    const ring = [e(a, -1, 'L'), e(b, -1, 'L'), e(b, 1, 'R'), e(a, 1, 'R')];
    let low = Infinity;
    for (const p of [a, b]) for (const f of [-1, -0.5, 0, 0.5, 1]) low = Math.min(low, ground(p.x + p.nx * f * p.half, p.z + p.nz * f * p.half) - p.y);
    // (a roof the ground does not cover is a slab over the way, and the terrain open under it)
    out.push({ a, b, ring, convex: convexParts(ring), roofed, clear: leg.clear, lid: roofed && low < leg.clear + COVER, cut: !roofed || low < leg.clear + COVER });
  }
  return out;
}

/** A quad as it is, or in two triangles where a bend bows it in */
function convexParts(q) {
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), t = q.map((p, i) => turn(p, q[(i + 1) % 4], q[(i + 2) % 4]));
  if (t.every((v) => v > 1e-6) || t.every((v) => v < -1e-6)) return [q];
  const sum = t.reduce((a, b) => a + b, 0), i = t.findIndex((v) => v * sum < 0), k = i < 0 ? 0 : (i + 1) % 4; // (split at the corner that bows in)
  return [[q[k], q[(k + 1) % 4], q[(k + 2) % 4]], [q[k], q[(k + 2) % 4], q[(k + 3) % 4]]].filter((r) => Math.abs(turn(...r)) > 1e-4);
}

export function inQuad(ring, x, z, eps = 1e-3) {
  let sign = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (Math.abs(c) / L < eps) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
}
/** The floor of a cell at (x, z): the way, or the bank beside it */
export function floorIn({ a, b }, x, z) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)), v = ((z - a.z) * dx - (x - a.x) * dz) / L;
  const over = Math.abs(v) - lerp(a.half, b.half, t);
  return lerp(a.y, b.y, t) + (over > 0 && (v < 0 ? a.L.w + b.L.w : a.R.w + b.R.w) ? over / BANK : 0);
}
