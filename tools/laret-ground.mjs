// tools/laret-ground.mjs — the ground of the station Davos Laret as it is being rebuilt (js/laret-station-data.js), a place of
// tools/part-streets.mjs: swisstopo's model still has the old one. Level under the tracks, the platforms, the street and the
// turning place; cut into the slope before the high wall and round the turning place, held up by walls over the valley.
import { ASPHALT, HILL, HOUSE, TRACKS, VALE, GROUND, at, along } from '../js/laret-station-data.js';

const inRing = (r, x, z) => { let s = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) if ((r[a][1] > z) !== (r[b][1] > z) && x < ((r[b][0] - r[a][0]) * (z - r[a][1])) / (r[b][1] - r[a][1]) + r[a][0]) s = !s; return s; };
const toLine = (r, x, z, closed) => { let d = Infinity; for (let i = closed ? 0 : 1; i < r.length; i++) { const [ax, az] = r[(i || r.length) - 1], [bx, bz] = r[i], q = (bx - ax) ** 2 + (bz - az) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / q)); d = Math.min(d, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z)); } return d; };

// All between the hill platform's outer edge and the street's far side, the valley wall at its end
const street = ASPHALT[0], BETWEEN = [[3043.2, -5862.6], [3060, -5886], [3075, -5903.5], at(-9, -5.2), at(-0.4, -0.3), at(77.5, 0.1), at(86.8, -2.9), at(90, -1), [3200, -5975], [3233, -5987.2], [3241, -5988.2], [3246.5, -5975], [3246, -5970], [3239, -5962.8], [3212.8, -5955.4], [3191.5, -5944.8], [3188.5, -5942.5], [3173.9, -5938.7], [3156.9, -5925.2], [3134.9, -5913.2], [3123, -5901.5], [3113.6, -5886], [3108.6, -5885.8], [3089.4, -5900.4], [3081, -5892.1], [3074, -5884.6], [3066.9, -5876.6], [3058.2, -5865.6], [3050.4, -5853.9]];
const LEVEL = [BETWEEN, street, ASPHALT[1], ASPHALT[2], HILL, VALE, HOUSE];
const RAILS = Object.entries(TRACKS).filter(([id]) => id !== '30404275').map(([, l]) => l), BED = 2.3;
// (the bed's height where it comes down into the station, as it lay)
const FALL = [[2990, -35.35], [3005, -35.5], [3020, -35.75], [3032, -36.05], [3045, GROUND]];
const bed = (x) => { const k = FALL.findIndex((p) => p[0] > x); if (k < 0) return GROUND; if (!k) return FALL[0][1]; const [a, b] = [FALL[k - 1], FALL[k]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
const level = (x, z) => LEVEL.some((r) => inRing(r, x, z)) || RAILS.some((l) => toLine(l, x, z) < BED);
const off = (x, z) => (level(x, z) ? 0 : Math.min(...LEVEL.map((r) => toLine(r, x, z, true)), ...RAILS.map((l) => toLine(l, x, z) - BED)));

// Behind the high wall: what was dug out filled in again up to its top, an even line which the slope 4.5 m behind it says; on behind
// that the slope as it is
const BEHIND = 4.5, WALL = [-8, 78], SIGMA = 6, face = (u) => -0.45 - Math.max(0, 1.35 - u) * 0.469; // (the corner on the grid's line x = 3096)
const middle = (ring, n) => ring.slice(0, n).map(([x, z]) => { let best = null; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; if (Math.hypot(a[0] - x, a[1] - z) < 0.2 || Math.hypot(b[0] - x, b[1] - z) < 0.2) continue; const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L2)), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot(q[0] - x, q[1] - z); if (!best || d < best.d) best = { d, q }; } return [(x + best.q[0]) / 2, (z + best.q[1]) / 2]; });
export { middle, level, off };

/** The place, given the ground as it lies before (`was`: (x, z) → y) */
export function laret(was) {
  const tops = new Map();
  const top = (u) => { const k = Math.round(Math.max(WALL[0], Math.min(WALL[1], u))); if (!tops.has(k)) { let s = 0, w = 0; for (let d = -2 * SIGMA; d <= 2 * SIGMA; d++) { const g = Math.exp((-d * d) / (2 * SIGMA * SIGMA)), v = Math.max(WALL[0], Math.min(74, k + d)); s += g * was(...at(v, face(v) - BEHIND)); w += g; } tops.set(k, s / w); } return tops.get(k); };
  const natural = (x, z) => {
    let [u, w] = along(x, z);
    // (a point before the wall seen from behind it: the ground at the wall)
    if (u > 1.35 && u < 79 && w > -0.6 && w < 12) [x, z] = at(u, w = -0.6);
    // (behind the turning place's wall, 3.3 m high, the slope dug off at 40 degrees)
    const back = behindTurn(x, z, 8), y = Math.min(was(x, z), back ? GROUND + 3.3 + back * 0.84 : Infinity), behind = face(u) - w;
    if (!(u > -9 && u < 80 && w < 1 && behind < BEHIND + 5)) return y;
    const t = Math.max(0, Math.min(1, (behind - BEHIND + 0.5) / 5)), ends = Math.min(1, (u + 9) / 3);
    return y + (top(u) - Math.max(0, u - 72) * 0.35 - y) * (1 - t * t * (3 - 2 * t)) * ends;
  };
  return {
    name: 'Davos Laret', ease: 5, area: null, bars: [], lots: {}, box: [2975, 3262, -6008, -5796],
    share: (x, z) => { const [u, w] = along(x, z); if (u > -9 && u < 79 && w < 0.5 && w > face(u) - BEHIND - 5) return 1; return Math.max(0, 1 - off(x, z) / 5); },
    // (`from`: the side of a wall the ground is asked on)
    plan: (x, z, from) => (level(from.x, from.z) || (along(from.x, from.z)[1] > -0.4 && off(from.x, from.z) < 2.5 && !behindTurn(from.x, from.z)) ? bed(x) : natural(x, z)),
    walls: [
      { id: 'hill', kind: 'rubble', top: 'right', pts: [at(-7.5, -4.6), at(1.35, -0.45), at(40, -0.45), at(77.5, -0.1), at(86.8, -3.1)].flat() },
      { id: 'turning', kind: 'concrete', top: 'left', pts: TURN.flat() },
      { id: 'valley', kind: 'concrete', top: 'left', pts: [...LINE.slice(0, -1), ...VALLEY].flat() },
      { id: 'branch', kind: 'concrete', top: 'left', pts: BRANCH.flat() }
    ]
  };
}
// (its corners on the lines of the fine grid, 4 m: a cell holds no more than two walls)
const TURN = [[3156.7, -5921.2], [3180, -5922.7], [3184, -5924.1], [3187.9, -5928], [3189.4, -5932], [3189.5, -5936], [3188.9, -5939.6]];
/** How far behind the turning place's wall (x, z) lies on the slope's side, within `reach` m (false: not there) */
function behindTurn(x, z, reach) {
  let best = Infinity, side = 0;
  for (let i = 1; i < TURN.length; i++) {
    const [ax, az] = TURN[i - 1], [bx, bz] = TURN[i], dx = bx - ax, dz = bz - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (t >= -0.1 && t <= 1.1 && d < best) { best = d; side = dx * (z - az) - dz * (x - ax); }
  }
  return best < (reach || 3) && side > 0 && best + 1e-9;
}
const VALLEY = [[3050.4, -5853.9], [3058.2, -5865.6], [3066.9, -5876.6], [3074, -5884.6], [3081, -5892.1], [3088.9, -5900]];
// (from the valley platform back to the street; its own line: a cell of the grid holds a corner as two walls only)
const BRANCH = [[3089.9, -5900], [3108.5, -5885.8]];
const LINE = [[2999, -5807.9], [3007.4, -5812.8], [3017, -5819.4], [3026.7, -5827.4], [3034.3, -5834.7], [3041, -5842.2], [3044.3, -5847], [3050.4, -5853.9]];
