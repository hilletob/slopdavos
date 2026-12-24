// js/davos-lake.js — the Davosersee's bed and its level through the year. Pure data and maths (js/davos-lake-view.js draws
// it, js/terrain.js has the player stand on it, the tests use it as well).
//
// The lake is a reservoir: Repower draws it down over the winter for its power station in Klosters and has to have it full
// again by 10 June. Full it stands at 1558.74 m, in May 2025 it stood at about 1544 m, the long-run average (Südostschweiz,
// May 2025, after Repower and the municipality's agreement). So it falls with the first snow and lies 14 m lower at the end of
// the game's winter; the thaw fills it again. Between those two levels the course is the game's own.
// The bed: the national map 1:25,000's two depth contours (taken as its 20 m interval: 1540 and 1520 m) and its deepest
// place, 1505 m, traced from the map (ch.swisstopo.pixelkarte-farbe-pk25); in between it falls evenly.
import { DAVOS_DATA } from './davos-geodata.js';
import { inFlatRing } from './ring.js';
import { ringBounds, ringDistance } from './ground-geometry.js';
import { SEASON_DAYS, YEAR_DAYS, dayOfYear, minuteOfDay } from './game-clock.js';

const LAKE = DAVOS_DATA.water.find((w) => w.name === 'Davosersee');
export const LAKE_RING = LAKE.ring;
export const LAKE_BOX = ringBounds(LAKE.ring); // [minX, minZ, maxX, maxZ]
/** The surveyed surface (swissALTI3D: 1558.4 m) in the world frame, and the lowest of the winter (1544 m) */
export const FULL = 0.4, LOWEST = 1544 - 1558;

const C40 = [1520 - 1558, 1540 - 1558, 1505 - 1558]; // (the contours' and the deepest place's heights)
const OUTER = [2056.9, -3192.6, 2074.3, -3116.2, 2158.2, -3038.8, 2158.2, -2910.1, 2123.4, -2886.1, 2005.7, -2850.1, 1959.9, -2784.6, 1902.1, -2675.6, 1907.6, -2580.7, 1874.8, -2563.2, 1793.1, -2462.9, 1705.9, -2397.4, 1580.5, -2324.3, 1438.8, -2337.4, 1311.3, -2317.8, 1286.2, -2351.6, 1313.5, -2402.9, 1400.7, -2495.6, 1482.5, -2588.3, 1589.3, -2726.8, 1558.8, -2846.8, 1591.5, -2902.4, 1616.5, -3024.6, 1662.3, -3057.3, 1716.8, -3095.5, 1847.6, -3128.2, 1978.4, -3160.9];
const INNER = [1994.8, -3097.7, 2032.9, -3068.2, 2103.8, -3011.5, 2114.7, -2961.3, 2079.8, -2928.6, 1962.1, -2885.0, 1916.3, -2806.4, 1869.4, -2686.5, 1809.5, -2528.3, 1771.3, -2501.0, 1654.7, -2454.1, 1586.0, -2402.9, 1493.3, -2397.4, 1435.6, -2416.0, 1428.0, -2433.4, 1449.8, -2462.9, 1509.7, -2563.2, 1620.9, -2708.3, 1613.2, -2798.8, 1626.3, -2893.7, 1678.7, -2997.3, 1727.7, -3037.7, 1825.8, -3068.2, 1951.2, -3095.5];
const DEEPEST = [1620.9, -2635.2];
const lerp = (a, b, t) => a + (b - a) * t;
const inBox = (x, z) => x >= LAKE_BOX[0] && x <= LAKE_BOX[2] && z >= LAKE_BOX[1] && z <= LAKE_BOX[3];
export const inLake = (x, z) => inBox(x, z) && inFlatRing(LAKE_RING, x, z);

/** The bed's height at (x, z) as the map's contours have it; FULL on the shore and off the lake */
export function bedAt(x, z) {
  if (!inLake(x, z)) return FULL;
  const shore = ringDistance(LAKE_RING, x, z), outer = ringDistance(OUTER, x, z);
  if (!inFlatRing(OUTER, x, z)) { const t = shore / (shore + outer || 1); return lerp(FULL, C40[1], t * (1.25 - 0.25 * t)); } // (steeper at the very shore)
  const inner = ringDistance(INNER, x, z);
  if (!inFlatRing(INNER, x, z)) return lerp(C40[1], C40[0], outer / (outer + inner || 1));
  const deep = Math.hypot(x - DEEPEST[0], z - DEEPEST[1]);
  return lerp(C40[0], C40[2], inner / (inner + deep || 1));
}

// --- The level through the year -----------------------------------------------------------------------------------------
const SNOW = 20 * 60, MORNING = 6 * 60, FILLED = 23 * 60, FIRST = -5; // (the evening of the first snow; where the first night takes it)
/** The lake's level at the game clock's `total` minutes */
export function levelAt(total) {
  const d = dayOfYear(total), m = minuteOfDay(total), last = YEAR_DAYS - 1;
  if (d < SEASON_DAYS - 1 || (d === SEASON_DAYS - 1 && m < SNOW)) return FULL;
  if (d === SEASON_DAYS - 1 || (d === SEASON_DAYS && m < MORNING)) return lerp(FULL, FIRST, ((d === SEASON_DAYS ? 1440 : 0) + m - SNOW) / (1440 - SNOW + MORNING));
  if (d === last && m >= MORNING) return lerp(LOWEST, FULL, Math.min(1, (m - MORNING) / (FILLED - MORNING)));
  return lerp(FIRST, LOWEST, ((d - SEASON_DAYS) * 1440 + m - MORNING) / ((last - SEASON_DAYS) * 1440));
}
let level = FULL, frozen = false;
/** Sets the level now (js/main.js, with the clock); `ice`: it carries */
export function setLakeLevel(y, ice = false) { level = y; frozen = ice; }
export const lakeLevel = () => level;
/** Drawn down far enough to walk down to it */
export const lakeOut = () => level < FULL - 0.5;
export const lakeFrozen = () => frozen;

// --- The bed as the terrain draws it: its height on the terrain's nodes, and between them on the same triangles ------------
let grid = null;
/** Lays the bed on the terrain's nodes ({ minX, minZ, cell }): js/terrain.js, once */
export function layBed({ minX, minZ, cell }) {
  const i0 = Math.floor((LAKE_BOX[0] - minX) / cell) - 1, j0 = Math.floor((LAKE_BOX[1] - minZ) / cell) - 1;
  const cols = Math.ceil((LAKE_BOX[2] - LAKE_BOX[0]) / cell) + 4, rows = Math.ceil((LAKE_BOX[3] - LAKE_BOX[1]) / cell) + 4;
  grid = { minX: minX + i0 * cell, minZ: minZ + j0 * cell, cell, cols, rows, y: new Float32Array(cols * rows) };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) grid.y[j * cols + i] = bedAt(grid.minX + i * cell, grid.minZ + j * cell);
  return grid;
}
/** The bed's height between the nodes (the terrain's triangles: js/terrain-grid.js gridHeight) */
export function lakeBed(x, z) {
  if (!grid) return bedAt(x, z);
  const u = (x - grid.minX) / grid.cell, v = (z - grid.minZ) / grid.cell, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= grid.cols - 1 || j >= grid.rows - 1) return FULL;
  const fu = u - i, fv = v - j, k = j * grid.cols + i, y = grid.y, a = y[k], d = y[k + grid.cols + 1];
  return fu > fv ? a + (y[k + 1] - a) * fu + (d - y[k + 1]) * fv : a + (d - y[k + grid.cols]) * fu + (y[k + grid.cols] - a) * fv;
}
/** What one stands on in the drained lake: its bed, or the ice further down; NaN off it and while it is full */
export function lakeFloor(x, z) {
  if (!lakeOut() || !inLake(x, z)) return NaN;
  return Math.max(level, lakeBed(x, z));
}
/** On the ice (not on the bed beside it) */
export const onLakeIce = (x, z) => frozen && lakeOut() && inLake(x, z) && lakeBed(x, z) < level + 0.05;
