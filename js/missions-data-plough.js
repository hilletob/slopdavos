import { msg } from './messages.js';
import { makeRoute, routePoint, projectRoute } from './missions-data-work.js';

// js/missions-data-plough.js
// The snow plough over the Wolfgang (js/missions-data.js lists it; js/missions-plough.js is its runtime): the definition
// and the pure logic, three.js-free like the other packages (tests/missions-plough.test.mjs drives it with a bot).
//
//   wolfgang-plough  Winter, before dawn, while it snows. The Kanton's plough lorry (orange, the blade in front, the salt
//                    spreader behind, two amber beacons) comes out of the Seegalerie by the Davosersee and clears the
//                    Prättigauerstrasse (Hauptstrasse 28) up to the Wolfgang Passhöhe (1631 m, by the Hotel Kulm), then
//                    turns and clears the other lane back down to the gallery: 2 x 2.14 km.
//                    A snow map along the road (s along it, d across it, + to the left going up): the blade clears a strip
//                    of its swept width and the snow slides off its trailing end into a wall beside the strip. V swings
//                    the blade (the throw side), F lifts and lowers it.
//                    Scored by points. The road falls into seven sections each way: one left clean and without a mistake
//                    scores, and the next one scores more (the chain, up to five times). Drifts lie across the road in the
//                    open: they stop a lorry that comes too slowly, at speed it breaks through in a cloud of snow. The time
//                    and the cleared share count at the end; what costs points (the reasons at PLOUGH.cost):
//                      a snow pole knocked down; a car of the traffic hit; snow thrown onto the road (the blade swung the
//                      wrong way); faster than 30 km/h with the blade down where houses stand by the road (the snow flies
//                      over the verge onto the pavement); the bridge joints of the Totalpbach bridge hit with the blade
//                      down; a side road's mouth buried under the wall.
// The road: OSM's Prättigauerstrasse (primary, 10 m) from the gallery's north portal (the gallery itself, OSM's unnamed
// tunnel along the lake, is not a road of the game) to the junction of the Stützalpstrasse at the Passhöhe. The heights
// along it (swissALTI3D): 1568 m at the portal, flat along the lake for 1 km, then up to 1631 m at the pass.
// The Werkhof itself is not in OSM (the Kanton's Strassenunterhalt has its base in Davos, but no mapped yard): the run
// starts where the work starts, at the gallery's end, the lorry having come through the gallery from Davos Dorf.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 10) * 10)} m`);
const pct = (f) => `${Math.floor(f * 100)} %`;

// The Prättigauerstrasse from the Seegalerie's north portal to the Passhöhe (OSM ways w30419868 ... w532399153, joined)
export const WOLFGANG_ROAD = [
  1248.6, -2509.1, 1324.8, -2563.1, 1368.4, -2596.6, 1371.5, -2599.2, 1374.5, -2602, 1396.1, -2623.8, 1399.1, -2627.2, 1401.9, -2630.7,
  1422.7, -2659.2, 1431.7, -2673.9, 1434.4, -2679, 1436.7, -2684.2, 1441.7, -2697.7, 1450, -2726, 1454.8, -2748.9, 1458.6, -2781,
  1460.5, -2838.9, 1462.1, -2857.5, 1466.9, -2882.4, 1500, -2989.4, 1506.8, -3010.2, 1513.7, -3031, 1520.2, -3044.7, 1523.2, -3051.2,
  1525.4, -3055.3, 1527.8, -3059.3, 1540, -3077.4, 1552.4, -3091.4, 1588.6, -3119, 1608.9, -3132.9, 1629.9, -3149.7, 1654.3, -3175.9,
  1667.5, -3193.3, 1676, -3206.4, 1728.1, -3288.3, 1736.7, -3303.5, 1749.8, -3324.8, 1792.9, -3391.3, 1794, -3392.8, 1798.8, -3400.6,
  1820.1, -3436.9, 1844.8, -3475.6, 1883, -3532.4, 1888.7, -3541.3, 1925.1, -3602.9, 1940.5, -3629, 1954.7, -3653.6, 1963.6, -3668.8,
  1970.5, -3680.4, 1974.5, -3687, 1987.9, -3709, 2017, -3756.7, 2022.5, -3766.9, 2025.3, -3772.5, 2027.3, -3776.9, 2028.9, -3781.5,
  2030.7, -3787.4, 2031.8, -3791.3, 2032.6, -3795.4, 2033.8, -3803.1, 2034.5, -3810.5, 2034.8, -3816.7, 2034.2, -3827.5, 2033.1, -3834.8,
  2031.7, -3841.7, 2027.2, -3856.3, 2024.7, -3862.7, 2018.3, -3875.1, 2011.1, -3886.1, 2004.2, -3894.7, 1997.4, -3901.5, 1887.3, -4001.6,
  1877.6, -4009.9, 1868.7, -4016.6, 1857.3, -4023.5, 1850.1, -4027.1, 1844.3, -4029.5, 1831.3, -4033.5, 1823.3, -4035.2, 1786.3, -4041.1,
  1780.8, -4042.6, 1776, -4044.1, 1771.3, -4046, 1770, -4046.6, 1763.4, -4050.1, 1760, -4052.2, 1756.3, -4054.7, 1752.7, -4057.4,
  1752, -4058, 1744.7, -4065.4, 1741, -4069.8, 1735.8, -4077.5, 1733.3, -4082, 1728.6, -4093, 1726.9, -4098.1, 1724.4, -4110,
  1722.7, -4125.1, 1722.5, -4130.2, 1722.9, -4140.5, 1724.4, -4151.1, 1725.7, -4157.2, 1733.1, -4189.8, 1735, -4196.8, 1738.4, -4206.9,
  1745.1, -4221.2
];

export const PLOUGH = {
  depth: 0.22, // m of fresh snow overnight
  residual: 0.012, // what the steel edge leaves on the asphalt
  clearAt: 0.06, // a cell this shallow counts as cleared
  cs: 1.0, cd: 0.5, // the snow map's cells: 1 m along the road, 0.5 m across
  half: 8.5, // the map reaches 8.5 m to each side of the axis: the 10 m road, the verges, the walls
  laneIn: 0.6, laneOut: 4.2, // a lane's strip that counts: 0.6 to 4.2 m off the axis (the crown and the shoulder do not)
  goal: 0.7, // of a lane's strip, cleared (steered by key taps one leaves a quarter of it)
  // the blade: a 3.9 m reversible blade (Schmidt / Kahlbacher class on a 2-axle lorry), angled 22° each way: 3.6 m swept
  bladeAhead: 3.85, bladeHalf: 1.95, bladeAngle: 0.384,
  // the wall: off the blade's trailing end, beyond the swept strip; faster, the snow is thrown further
  wallGap: 0.0, wallHalf: 0.85, wallTop: 1.05, throwFar: 0.3, throwMax: 1.8, // (m further a m/s over zoneSpeed, at most)
  maxTake: 15.5, // m/s: above this the blade rides up on the snow and leaves some
  // the snow poles (Schneestangen, orange and black, on both verges every 25 m outside the villages)
  poleD: 5.9, poleEvery: 25,
  // villages: houses and the pavement close to the road; above 30 km/h the wall lands on them
  zoneSpeed: 8.4,
  jointSpeed: 4.2, // the Totalpbach bridge's two expansion joints: crawl over them or lift the blade
  junctionHalf: 4.5, // a side road's mouth on the throw side, buried by the wall
  // points lost: a snow pole, a car hit, a second of snow on the road, a second too fast by the houses, a joint, a side road buried
  cost: { pole: 20, hit: 100, road: 10, zone: 10, joint: 80, bury: 50 },
  // the drifts: their middle, half their length, their height over the rest; the snow brakes the lorry (m/s²) by a part that
  // is always there and one that grows with the speed; slower than `stuck` in one, it has not broken through
  drifts: [{ s: 395, half: 11, h: 0.55 }, { s: 780, half: 12, h: 0.65 }, { s: 1540, half: 11, h: 0.55 }, { s: 1800, half: 13, h: 0.7 }],
  driftHold: 7.8, driftDrag: 0.022, stuck: 2.2, driftPoints: 80,
  sections: [0, 300, 610, 930, 1290, 1620, 1890, 2118], sectionShare: 0.7, sectionPoints: 40, chainMax: 5,
  clearPoints: 500, timePoints: 1000, fastS: 400, slowS: 800,
  body: { halfW: 1.25, halfL: 2.95, front: 3.0 }, // the lorry's footprint (centre, half width, half length), the blade beyond
  passS: 2118, // the Passhöhe: the lorry's centre this far up counts as there
  homeS: 16, // and back at the gallery
  startS: 9, startD: -2.4,
  timeLimitMs: 1500000
};

// Where houses stand close by the road (OSM buildings within ~12 m of the edge): Wolfgang the last
export const PLOUGH_ZONES = [
  { s0: 40, s1: 170, name: 'the houses by the lake' },
  { s0: 1100, s1: 1270, name: 'the houses at the Totalpbach' },
  { s0: 1950, s1: 2139, name: 'Wolfgang' }
];
// The Totalpbach bridge (OSM w111089510): its two joints
export const PLOUGH_JOINTS = [1080, 1089];
// The side roads whose mouths are not to be buried: s, the side (+1 left going up), the name
export const PLOUGH_JUNCTIONS = [
  { s: 232, side: -1, name: 'Meierhofstrasse' },
  { s: 672, side: 1, name: 'the old Prättigauerstrasse' },
  { s: 1132, side: 1, name: 'Totalpbachstrasse' },
  { s: 1246, side: -1, name: 'Höhwaldstrasse' },
  { s: 1405, side: 1, name: 'Herman-Burchard-Strasse' },
  { s: 2068, side: 1, name: 'the filling station' },
  { s: 2110, side: 1, name: 'the filling station' }
];
// (every OSM way joining the road: no snow pole stands in its mouth)
const MOUTHS = [[232, -1], [574, -1], [672, 1], [844, -1], [860, 1], [975, -1], [1079, 1], [1085, -1], [1132, 1], [1178, 1], [1246, -1], [1257, 1], [1405, 1], [1426, -1], [1571, 1], [2004, 1], [2040, 1], [2055, -1], [2068, 1], [2082, 1], [2095, 1], [2110, 1]];

export const driftHeight = (s, P = PLOUGH) => P.drifts.reduce((h, d) => h + d.h * Math.max(0, 1 - ((s - d.s) / d.half) ** 2), 0);
export const zoneAt = (s) => PLOUGH_ZONES.find((z) => s >= z.s0 && s <= z.s1) || null;

export function createPloughRoute() { return makeRoute(WOLFGANG_ROAD); }

/** The snow poles along both verges: [{ s, d, hit }] */
export function createPoles(route, P = PLOUGH) {
  const out = [];
  for (let s = 20; s < route.length - 10; s += P.poleEvery) {
    if (zoneAt(s)) continue;
    for (const side of [-1, 1]) {
      if (MOUTHS.some(([m, ms]) => ms === side && Math.abs(m - s) < 12)) continue;
      if (PLOUGH_JOINTS.some((j) => Math.abs(j - s) < 8)) continue;
      out.push({ s, d: side * P.poleD, side, hit: false });
    }
  }
  return out;
}

// --- The snow map: cols along the road (cs), rows across (cd), from d = -half ---------------------------------------
// mask: 0 the margin (the crown, the shoulders, the verges), 1 the lane going up (d < 0), 2 the lane coming down
export function createPloughGrid(route, P = PLOUGH) {
  const cols = Math.ceil(route.length / P.cs), rows = Math.round((2 * P.half) / P.cd);
  const n = cols * rows;
  const g = { cols, rows, cs: P.cs, cd: P.cd, half: P.half, h: new Float32Array(n), fresh: new Float32Array(n), mask: new Uint8Array(n), total: [0, 0, 0], cleared: [0, 0, 0], dirty: null, version: 0 };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i, s = (i + 0.5) * P.cs, d = (j + 0.5) * P.cd - P.half, ad = Math.abs(d);
    g.h[k] = g.fresh[k] = P.depth + driftHeight(s + d * 0.6);
    const lane = s > 4 && s < route.length - 4 && ad >= P.laneIn && ad <= P.laneOut ? (d < 0 ? 1 : 2) : 0;
    g.mask[k] = lane;
    g.total[lane]++;
  }
  return g;
}
export function resetPloughGrid(g) {
  g.h.set(g.fresh);
  g.cleared = [0, 0, 0];
  g.dirty = { i0: 0, i1: g.cols - 1, j0: 0, j1: g.rows - 1 };
  g.version++;
}
/** The share of a lane's strip (1 up, 2 down) that is cleared */
export const laneShare = (g, lane) => (g.total[lane] ? g.cleared[lane] / g.total[lane] : 0);

/** The share of a lane's strip cleared between s0 and s1 */
export function sectionShare(g, lane, s0, s1, P = PLOUGH) {
  let n = 0, ok = 0;
  for (let i = Math.max(0, Math.floor(s0 / g.cs)); i < Math.min(g.cols, Math.floor(s1 / g.cs)); i++) for (let j = 0; j < g.rows; j++) {
    const k = j * g.cols + i;
    if (g.mask[k] === lane) { n++; if (g.h[k] <= P.clearAt) ok++; }
  }
  return n ? ok / n : 0;
}

function touch(g, i, j) {
  const d = g.dirty || (g.dirty = { i0: i, i1: i, j0: j, j1: j });
  if (i < d.i0) d.i0 = i; if (i > d.i1) d.i1 = i;
  if (j < d.j0) d.j0 = j; if (j > d.j1) d.j1 = j;
}
function setCell(g, k, i, j, h, clearAt) {
  const was = g.h[k] <= clearAt, now = h <= clearAt, lane = g.mask[k];
  if (was !== now) g.cleared[lane] += now ? 1 : -1;
  g.h[k] = h;
  touch(g, i, j);
}

/** Calls fn(k, i, j, along, across) for the cells whose centre lies in the box centred at (cs, cd) in (s, d), ±halfL
 *  along the unit direction (fu, fv), ±halfW across it */
export function forCellsInBox(g, cs, cd, fu, fv, halfL, halfW, fn) {
  const es = Math.abs(fu) * halfL + Math.abs(fv) * halfW, ed = Math.abs(fv) * halfL + Math.abs(fu) * halfW;
  const i0 = Math.max(0, Math.floor((cs - es) / g.cs)), i1 = Math.min(g.cols - 1, Math.floor((cs + es) / g.cs));
  const j0 = Math.max(0, Math.floor((cd + g.half - ed) / g.cd)), j1 = Math.min(g.rows - 1, Math.floor((cd + g.half + ed) / g.cd));
  for (let j = j0; j <= j1; j++) {
    const pd = (j + 0.5) * g.cd - g.half - cd;
    for (let i = i0; i <= i1; i++) {
      const ps = (i + 0.5) * g.cs - cs;
      const along = ps * fu + pd * fv, across = pd * fu - ps * fv;
      if (Math.abs(along) <= halfL && Math.abs(across) <= halfW) fn(j * g.cols + i, i, j, along, across);
    }
  }
}

/** The blade in (s, d) for the lorry at p = { s, d } facing a off the road's direction, throwing to `side` (+1 the
 *  lorry's left): its middle, the trailing end (where the snow leaves it) and the leading end */
export function bladeGeometry(p, a, side, P = PLOUGH) {
  const fu = Math.cos(a), fv = Math.sin(a), lu = -fv, lv = fu; // forward and left in (s, d)
  const c = { s: p.s + fu * P.bladeAhead, d: p.d + fv * P.bladeAhead };
  const across = P.bladeHalf * Math.cos(P.bladeAngle), back = P.bladeHalf * Math.sin(P.bladeAngle);
  const trail = { s: c.s + lu * side * across - fu * back, d: c.d + lv * side * across - fv * back };
  const lead = { s: c.s - lu * side * across + fu * back, d: c.d - lv * side * across + fv * back };
  return { c, trail, lead, fu, fv, lu, lv, across };
}

/**
 * One step of the plough: the lorry at p = { s, d } (its centre), facing a off the road, `speed` m/s (forward +), the
 * blade `lowered`, throwing to `side`; dt s. Clears the strip the blade swept since the last step and builds the wall
 * beside it. Returns { vol (m³ moved), onRoad (m³ that landed on the carriageway), far (m the wall went out further), wall { s, d } }
 */
export function stepPlough(g, p, a, speed, lowered, side, dt, P = PLOUGH) {
  const out = { vol: 0, onRoad: 0, far: 0, wall: null };
  if (!lowered || speed < 0.3) return out;
  const b = bladeGeometry(p, a, side, P);
  const travel = speed * dt;
  const take = speed <= P.maxTake ? 1 : Math.max(0.5, 1 - (speed - P.maxTake) / 6);
  const area = g.cs * g.cd;
  const keep = P.residual;
  forCellsInBox(g, b.c.s - b.fu * travel * 0.5, b.c.d - b.fv * travel * 0.5, b.fu, b.fv, 0.3 + travel * 0.5, b.across, (k, i, j) => {
    const h = g.h[k];
    if (h <= keep) return;
    const left = keep + (h - keep) * (1 - take);
    out.vol += (h - left) * area;
    setCell(g, k, i, j, left, P.clearAt);
  });
  if (out.vol <= 0) return out;
  // the wall: beside the swept strip on the throw side, a little behind the blade's trailing end
  out.far = Math.min(P.throwMax, Math.max(0, speed - P.zoneSpeed) * P.throwFar);
  const off = b.across + P.wallGap + P.wallHalf + out.far;
  const ws = b.c.s - b.fu * (travel * 0.5 + 0.6) + b.lu * side * off, wd = b.c.d - b.fv * (travel * 0.5 + 0.6) + b.lv * side * off;
  out.wall = { s: ws, d: wd };
  const cells = [];
  let wsum = 0;
  forCellsInBox(g, ws, wd, b.fu, b.fv, travel * 0.5 + 0.5, P.wallHalf, (k, i, j, along, across) => {
    const w = 1 - Math.abs(across) / (P.wallHalf + 0.05);
    cells.push(k, i, j, w);
    wsum += w;
  });
  if (!wsum) return out;
  for (let q = 0; q < cells.length; q += 4) {
    const k = cells[q], add = (out.vol * cells[q + 3]) / wsum;
    if (Math.abs((cells[q + 2] + 0.5) * g.cd - g.half) < P.laneOut) out.onRoad += add; // (the lanes and the crown between them)
    let j = cells[q + 2], h = g.h[k] + add / area, at = k;
    // (a wall stands no higher than so: what is too much slides down its outer side, row by row)
    const outer = (j + 0.5) * g.cd - g.half < 0 ? -1 : 1;
    while (h > P.wallTop && j + outer >= 0 && j + outer < g.rows) { setCell(g, at, cells[q + 1], j, P.wallTop, P.clearAt); const more = h - P.wallTop; j += outer; at += outer * g.cols; h = g.h[at] + more; }
    setCell(g, at, cells[q + 1], j, Math.min(h, P.wallTop * 1.4), P.clearAt);
  }
  return out;
}

/** How deep the snow lies right before the blade (m, over the ordinary depth): a drift, or 0 */
export function driftAhead(g, b, P = PLOUGH) {
  let sum = 0, n = 0;
  forCellsInBox(g, b.c.s + b.fu * 1.1, b.c.d + b.fv * 1.1, b.fu, b.fv, 0.9, b.across, (k) => { sum += g.h[k]; n++; });
  return n ? Math.max(0, sum / n - P.depth - 0.06) : 0;
}
/** What a drift `deep` m over the ordinary snow takes off the speed in dt (never backwards) */
export const throughDrift = (speed, deep, dt, P = PLOUGH) => (speed <= 0 || deep <= 0 ? speed : Math.max(0, speed - deep * (P.driftHold + P.driftDrag * speed * speed) * dt));

/** Points lost so far */
export const ploughCost = (st, C = PLOUGH.cost) => Math.round(st.poles * C.pole + st.hits * C.hit + st.roadSec * C.road + st.zoneSec * C.zone + st.joints * C.joint + st.buried * C.bury);
/**
 * The sections and the drifts as the lorry comes along: `bs` the blade's s, `up` the way, `speed`. Returns what happened:
 * null, or { kind: 'clean' | 'section' | 'drift' | 'stuck', got, chain }
 */
export function stepRun(st, g, bs, up, speed, P = PLOUGH) {
  let out = null;
  const cost = ploughCost(st), E = P.sections;
  if (cost > st.costSeen) { st.costSeen = cost; st.marred = true; st.chain = 0; }
  // the drifts: into one, through it, or stuck in it
  const dr = P.drifts.findIndex((d) => Math.abs(bs - d.s) < d.half), key = dr < 0 ? null : `${dr}${up ? 'u' : 'd'}`;
  if (key) {
    if (st.drift !== key) { st.drift = key; st.slowed = false; }
    if (speed < P.stuck && st.lowered && !st.slowed) { st.slowed = true; if (!st.through[key]) out = { kind: 'stuck' }; }
  } else if (st.drift) {
    const d = P.drifts[parseInt(st.drift, 10)], passed = (bs - d.s) * (up ? 1 : -1) > 0;
    if (passed && !st.slowed && !st.through[st.drift] && st.lowered) { st.points += P.driftPoints; st.broken++; out = { kind: 'drift', got: P.driftPoints }; }
    if (passed) st.through[st.drift] = true;
    st.drift = null;
  }
  // the sections: judged as the blade leaves one in the way of travel
  let i = 0;
  while (i < E.length - 2 && bs >= E[i + 1]) i++;
  if (st.section < 0) { st.section = i; return out; }
  if (i === st.section) return out;
  const was = st.section, on = up ? i === was + 1 : i === was - 1, id = `${was}${up ? 'u' : 'd'}`;
  st.section = i;
  if (!on || st.judged[id]) return out;
  return judge(st, g, was, up, P) || out;
}
function judge(st, g, i, up, P) {
  const id = `${i}${up ? 'u' : 'd'}`;
  if (st.judged[id]) return null;
  st.judged[id] = true;
  const share = sectionShare(g, up ? 1 : 2, P.sections[i] + 5, P.sections[i + 1] - 5), clean = !st.marred && share >= P.sectionShare;
  st.marred = false;
  if (!clean) { st.chain = 0; return { kind: 'section', share }; }
  st.chain = Math.min(P.chainMax, st.chain + 1); st.bestChain = Math.max(st.bestChain, st.chain); st.clean++;
  const got = P.sectionPoints * st.chain;
  st.points += got;
  return { kind: 'clean', got, chain: st.chain };
}
/** The last section of a way, which nothing comes after: judged at the pass and back at the gallery */
export const endOfWay = (st, g, up, P = PLOUGH) => judge(st, g, up ? P.sections.length - 2 : 0, up, P);
export const ploughTimePoints = (s, P = PLOUGH) => Math.round(P.timePoints * clamp((P.slowS - s) / (P.slowS - P.fastS), 0, 1));
export const ploughClearPoints = (st, P = PLOUGH) => Math.round((P.clearPoints * (clamp((st.north - 0.6) / 0.35, 0, 1) + clamp((st.south - 0.6) / 0.35, 0, 1))) / 2);
/** (the time counts once both lanes are done) */
export const ploughScore = (st) => Math.max(0, Math.round(st.points + ploughClearPoints(st) + (st.home ? ploughTimePoints(st.t) : 0) - ploughCost(st)));
/** What comes next on the way (js/missions-snowhud.js roadbook): [{ d (m ahead of the blade), kind, side (+1 left, -1 right of the driver) }] */
export function ploughAhead(st, bs, up, side, reach = 130, P = PLOUGH) {
  const dir = up ? 1 : -1, out = [], add = (s0, s1, kind, sd = 0, r = reach) => { const d = ((up ? s0 : s1) - bs) * dir; if (((up ? s1 : s0) - bs) * dir > 0 && d < r) out.push({ d: Math.max(0, d), kind, side: sd }); };
  for (const z of PLOUGH_ZONES) add(z.s0, z.s1, 'houses');
  add(PLOUGH_JOINTS[0] - 1, PLOUGH_JOINTS[1] + 1, 'joint');
  for (const w of P.drifts) add(w.s - w.half, w.s + w.half, 'drift', 0, reach + 40);
  for (const j of PLOUGH_JUNCTIONS) if (j.side * dir === side) add(j.s - P.junctionHalf, j.s + P.junctionHalf, 'mouth', side);
  return out.sort((a, b) => a.d - b.d);
}

/** Is the point (s, d) within `pad` of the box centred at c, ±halfL along (fu, fv), ±halfW across? */
function inBox(s, d, cs, cd, fu, fv, halfL, halfW, pad = 0) {
  const ps = s - cs, pd = d - cd;
  return Math.abs(ps * fu + pd * fv) <= halfL + pad && Math.abs(pd * fu - ps * fv) <= halfW + pad;
}

/** The poles the lorry (its body or its blade, lowered or not) knocks down at p facing a: marks and returns them */
export function poleHits(poles, p, a, side, travel = 0, P = PLOUGH) {
  const hits = [];
  const b = bladeGeometry(p, a, side, P);
  for (const pole of poles) {
    if (pole.hit || Math.abs(pole.s - p.s) > 9) continue;
    const body = inBox(pole.s, pole.d, p.s, p.d, b.fu, b.fv, P.body.halfL, P.body.halfW, 0.05);
    const blade = inBox(pole.s, pole.d, b.c.s - b.fu * travel * 0.5, b.c.d - b.fv * travel * 0.5, b.fu, b.fv, 0.35 + travel * 0.5, b.across + 0.05);
    if (body || blade) { pole.hit = true; hits.push(pole); }
  }
  return hits;
}

/** Did the blade (lowered) cross one of the bridge joints between the blade's s `from` and `to`? Returns the joint or null */
export function jointCrossed(from, to, joints = PLOUGH_JOINTS) {
  const a = Math.min(from, to), b = Math.max(from, to);
  for (const j of joints) if (j > a && j <= b) return j;
  return null;
}

/** A side road's mouth the wall at (s, d) buries (the wall on its side, within its half width), or null */
export function buriedJunction(wall, junctions = PLOUGH_JUNCTIONS, P = PLOUGH) {
  if (!wall) return null;
  for (const j of junctions) if (Math.abs(wall.s - j.s) <= P.junctionHalf && Math.sign(wall.d) === j.side && Math.abs(wall.d) > P.laneOut) return j;
  return null;
}

/** Do two boxes (x, z, heading, halfW, halfL) in the world overlap? (separating axes) */
export function boxesOverlap(A, B) {
  const axes = [[Math.sin(A.h), Math.cos(A.h)], [Math.cos(A.h), -Math.sin(A.h)], [Math.sin(B.h), Math.cos(B.h)], [Math.cos(B.h), -Math.sin(B.h)]];
  const dx = B.x - A.x, dz = B.z - A.z;
  const ext = (o, ax, az) => o.halfL * Math.abs(Math.sin(o.h) * ax + Math.cos(o.h) * az) + o.halfW * Math.abs(Math.cos(o.h) * ax - Math.sin(o.h) * az);
  for (const [ax, az] of axes) if (Math.abs(dx * ax + dz * az) > ext(A, ax, az) + ext(B, ax, az)) return false;
  return true;
}

/** Where on the road the lorry is: { s, d, a (its heading off the road's way up, -π..π), up (going up the pass) } */
export function roadPose(route, x, z, heading, out = {}) {
  const pr = projectRoute(route, x, z, out);
  let a = heading - Math.atan2(pr.tx, pr.tz);
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  out.a = a;
  out.up = Math.cos(a) >= 0;
  return out;
}

// =====================================================================================================================
const ID = 'wolfgang-plough';
const route = createPloughRoute();
const PASS = routePoint(route, route.length);
const HOME = routePoint(route, 0);

function laneText(state, lane, where, dist) {
  return msg('To the {where}: {d} · lane cleared {a} of {b}', 'Bis zur {where}: {d} · Spur geräumt: {a} von {b}',
    { where, d: fmtDist(dist), a: pct(lane === 1 ? state.north : state.south), b: pct(PLOUGH.goal) });
}
// (a side road's name in German: the two that are not a street's name)
const junctionDe = (n) => ({ 'the old Prättigauerstrasse': 'alte Prättigauerstrasse', 'the filling station': 'Tankstelle' }[n] || n);
/** The toast of a side road's mouth buried by the wall (js/missions-plough.js) */
export const buriedText = (name) => msg('You buried the mouth of {n}!', (p) => `Einmündung ${junctionDe(p.n)} zugeschüttet!`, { n: name });
function hintFor(ctx, state, lane) {
  if (ctx.mode !== 'car') return 'Back into the plough';
  if (state.roadThrow) return 'You are throwing the snow onto the road: V swings the blade';
  if (state.zoneFast) return `Houses by the road: below 30 km/h, or the snow flies onto the pavement`;
  if (state.stuckNow) return 'Stuck in the drift: back off and take a run at it';
  if (state.jointAhead) return 'Bridge joints ahead: F lifts the blade (or crawl over them)';
  if (state.junctionAhead) return msg('{n} ahead on your throw side: F lifts the blade past it', (p) => `Einmündung ${junctionDe(p.n)} voraus auf der Wurfseite: F hebt die Pflugschar`, { n: state.junctionAhead });
  if (!state.lowered && state.moving) return 'The blade is up: F lowers it';
  if (state.offLane && state.lowered && state.moving) return lane === 1 ? 'Keep to the right lane: the blade clears 3.6 m' : 'Keep to the right lane on the way down';
  return null;
}

export const PLOUGH_MISSION = {
  id: ID,
  board: 'wolfgang-plough-2', // (points instead of time, a new list: supabase/migrations/20261224130000_snow_work_2.sql)
  rules: 2,
  title: 'Snow plough over the Wolfgang',
  intro: 'Five in the morning, and it has snowed twenty centimetres since midnight. The Kanton\'s plough lorry comes out of the Seegalerie by the Davosersee: clear the Prättigauerstrasse up to the Wolfgang Passhöhe (1631 m) on the right lane, turn at the pass and clear the other lane back down to the gallery, before the first post bus. Every section left clean and without a mistake scores more than the one before. In the open the wind has laid drifts across the road: take a run at them. By the houses stay below 30 km/h, or the snow lands on the pavement. V swings the blade to the other side, F lifts it: over the joints of the Totalpbach bridge and past the side roads, whose mouths the wall must not bury.',
  mode: 'car',
  season: 'winter',
  time: 'predawn',
  features: ['workVehicle', 'plough'],
  props: [],
  vehicle: 'plough',
  colour: '#f07d1a',
  icon: 'plough',
  scoreMode: true,
  scoreUnit: 'pts',
  // (the bot of tests/missions-plough.test.mjs, clean all the way in 6:50, makes about 4600; three broken chains and two
  // drifts not taken still 3000)
  medals: { gold: 3200, silver: 2200, bronze: 1200 },
  timeLimitMs: PLOUGH.timeLimitMs,
  finish: 'The Prättigauerstrasse is black from the Davosersee to the Wolfgang, the walls stand along the verges, and the first post bus to Klosters comes over the pass on time.',
  get start() { const p = routePoint(route, PLOUGH.startS, PLOUGH.startD); return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), heading: p.heading }; },
  pin: { x: +HOME.x.toFixed(1), z: +HOME.z.toFixed(1) },
  createState() {
    return {
      north: 0, south: 0, s: PLOUGH.startS, d: PLOUGH.startD, up: true, lowered: true, side: -1, moving: false, offLane: false,
      poles: 0, hits: 0, roadSec: 0, zoneSec: 0, joints: 0, buried: 0, points: 0, chain: 0, bestChain: 0, clean: 0, broken: 0, costSeen: 0, marred: false,
      section: -1, judged: {}, drift: null, slowed: false, stuckNow: false, through: {}, t: 0, home: false,
      roadThrow: false, zoneFast: false, jointAhead: false, junctionAhead: null, atPass: false
    };
  },
  update(ctx, state) { state.t = ctx.t / 1000; },
  score: ploughScore,
  objectives: [
    {
      id: 'up',
      title: 'Clear the lane up to the Wolfgang Passhöhe',
      check(ctx, state) {
        if (ctx.t > PLOUGH.timeLimitMs) return { done: false, fail: 'The morning traffic is stuck in the snow on the Wolfgang: too slow.', text: '', progress: state.north, target: null, hint: null };
        if (state.s >= PLOUGH.passS) state.atPass = true;
        const done = state.atPass && state.north >= PLOUGH.goal;
        const dist = route.length - state.s;
        const hint = state.atPass && state.north < PLOUGH.goal ? 'Too much snow left on the lane: go back and clear it' : hintFor(ctx, state, 1);
        return { done, progress: Math.min(state.north / PLOUGH.goal, state.s / PLOUGH.passS), text: laneText(state, 1, 'Passhöhe', dist), target: { x: PASS.x, z: PASS.z, r: 9 }, hint };
      }
    },
    {
      id: 'down',
      title: 'Turn at the pass, clear the other lane back down',
      check(ctx, state) {
        if (ctx.t > PLOUGH.timeLimitMs) return { done: false, fail: 'The morning traffic is stuck in the snow on the Wolfgang: too slow.', text: '', progress: state.south, target: null, hint: null };
        const home = state.s <= PLOUGH.homeS;
        const done = home && state.south >= PLOUGH.goal && state.north >= PLOUGH.goal;
        state.home = done;
        let hint = hintFor(ctx, state, 2);
        if (state.north < PLOUGH.goal) hint = 'Snow thrown back onto the lane you cleared: it needs clearing again';
        else if (home && state.south < PLOUGH.goal) hint = 'Too much snow left on the lane: go back and clear it';
        else if (!hint && state.up && state.s > PLOUGH.passS - 40) hint = 'Turn round: the lane down is on the other side';
        return { done, progress: state.south / PLOUGH.goal, text: laneText(state, 2, 'Seegalerie', state.s), target: { x: HOME.x, z: HOME.z, r: 9 }, hint };
      }
    }
  ],
  summary(state) {
    const C = PLOUGH.cost;
    const lines = [
      msg('Up {a} · down {b} cleared', 'Hinauf {a} · hinunter {b} geräumt', { a: pct(state.north), b: pct(state.south) }),
      msg('{c} of {n} sections clean, chain ×{m} · {d} drifts broken through', (p) => `${p.c} von ${p.n} Abschnitten sauber, Serie ×${p.m} · ${p.d} ${p.d === 1 ? 'Schneewehe' : 'Schneewehen'} durchbrochen`, { c: state.clean, n: 2 * (PLOUGH.sections.length - 1), m: Math.max(1, state.bestChain), d: state.broken })
    ];
    const pen = [];
    // (each loss in both languages: n the count, p the points it cost, de its German with the word for one or more)
    const count = (n, p, en, one, many, de) => msg(en, (q) => de.replace('{w}', q.n === 1 ? one : many).replace('{n}', q.n).replace('{p}', q.p), { n, s1: n === 1 ? '' : 's', p });
    if (state.poles) pen.push(count(state.poles, state.poles * C.pole, '{n} snow pole{s1} (−{p})', 'Schneestange', 'Schneestangen', '{n} {w} (−{p})'));
    if (state.hits) pen.push(count(state.hits, state.hits * C.hit, '{n} car{s1} hit (−{p})', 'Auto', 'Autos', '{n} {w} angefahren (−{p})'));
    if (state.joints) pen.push(count(state.joints, state.joints * C.joint, '{n} bridge joint{s1} (−{p})', 'Brückenfuge', 'Brückenfugen', '{n} {w} (−{p})'));
    if (state.buried) pen.push(count(state.buried, state.buried * C.bury, '{n} side road{s1} buried (−{p})', 'Einmündung', 'Einmündungen', '{n} {w} zugeschüttet (−{p})'));
    if (state.roadSec >= 0.5) pen.push(msg('snow on the road {a} s (−{p})', 'Schnee auf der Fahrbahn {a} s (−{p})', { a: Math.round(state.roadSec), p: Math.round(state.roadSec * C.road) }));
    if (state.zoneSec >= 0.5) pen.push(msg('too fast by the houses {a} s (−{p})', 'zu schnell bei den Häusern {a} s (−{p})', { a: Math.round(state.zoneSec), p: Math.round(state.zoneSec * C.zone) }));
    // (the list as one text, its German of the parts' Germans; a single part is its own text)
    lines.push(pen.length > 1 ? msg('{list}', (p, tr) => p.parts.map(tr).join(' · '), { list: pen.join(' · '), parts: pen }) : pen[0] || 'A clean run: no penalties');
    return lines;
  }
};

export const PLOUGH_MISSIONS = [PLOUGH_MISSION];
