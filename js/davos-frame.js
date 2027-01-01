import { wgs84ToLv95, lv95ToWgs84 } from './swiss-projection.js';

// The Davos world frame, shared by the data tools and the browser.
// 1 unit = 1 m, x = LV95 east, z = LV95 south (grid north = -z), y = height above the Davosersee (≈ 1558 m a.s.l.).
// The origin (LV95 2782500 / 1185500) lies on the Promenade between Davos Platz and the Kongresszentrum; LV95 is a
// conformal metric grid, so the frame is a plain offset.
export const FRAME = {
  name: 'Davos · Landwassertal & Dischma',
  E0: 2782500,
  N0: 1185500,
  H0: 1558,
  // LV95 extent [minE, minN, maxE, maxN] of the rectangle round the mapped area: Filisur and the Landwasser viaduct in the
  // south-west, the Parsenn down to Schifer in the north, the Flüelapass, the Schwarzhorn and the Jöriseen in the east.
  // What of it is mapped is said field by field, FIELDS below.
  lv95: [2769928, 1170856, 2793992, 1193896],
  // Grid spacing of the terrain model (tools/build-davos-terrain.mjs).
  terrainCell: 8
};

export const lv95ToWorld = (east, north) => ({ x: east - FRAME.E0, z: FRAME.N0 - north });
export const worldToLv95 = (x, z) => ({ E: FRAME.E0 + x, N: FRAME.N0 - z });
export const lonLatToWorld = (lon, lat) => { const p = wgs84ToLv95(lon, lat); return lv95ToWorld(p.E, p.N); };
export const worldToLonLat = (x, z) => { const p = worldToLv95(x, z); return lv95ToWgs84(p.E, p.N); };

// World bounds [minX, minZ, maxX, maxZ]
export const WORLD_BOUNDS = [
  FRAME.lv95[0] - FRAME.E0, FRAME.N0 - FRAME.lv95[3], FRAME.lv95[2] - FRAME.E0, FRAME.N0 - FRAME.lv95[1]
];

// The mapped area's outline: fields of 512 m (64 cells of the terrain grid, a chunk of js/terrain.js), rows from north to
// south, '#' mapped. Beyond them lies the relief of js/surroundings.js.
export const FIELD = 512;
export const FIELDS = [
  '...............................................',
  '...................####........................',
  '..................#####........................',
  '..................########.....................',
  '.................##########....................',
  '.................#############.................',
  '.................#############.................',
  '.................#############.................',
  '.................##############................',
  '.................###############.........#.....',
  '.................##########################....',
  '.................###########################...',
  '...............#############################...',
  '..............##############################...',
  '..............##############################...',
  '..............###############################..',
  '..............###############################..',
  '..............################################.',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '.............##################################',
  '............###################################',
  '............###################################',
  '............###################################',
  '...........####################################',
  '........#######################################',
  '.........######################################',
  '......#########################################',
  '.....##########################################',
  '......#########################################',
  '......########################....#############',
  '.....################....####......######......',
  '....#################..........................',
  '...#################...........................',
  '.#######.......................................',
  '.######........................................',
  '.#####.........................................',
  '.#####.........................................',
  '..###..........................................'
];
/** Whether (x, z) lies in the mapped area */
export const inMap = (x, z) => FIELDS[Math.floor((z - WORLD_BOUNDS[1]) / FIELD)]?.[Math.floor((x - WORLD_BOUNDS[0]) / FIELD)] === '#';
/** Whether (x, z) lies in the mapped area, `inset` m and more from its edge */
export const wellInMap = (x, z, inset) => inMap(x - inset, z - inset) && inMap(x + inset, z - inset) && inMap(x - inset, z + inset) && inMap(x + inset, z + inset);
/** Whether a field lies within `reach` m of (x, z) */
export function nearMap(x, z, reach) {
  for (let j = Math.floor((z - reach - WORLD_BOUNDS[1]) / FIELD); j <= Math.floor((z + reach - WORLD_BOUNDS[1]) / FIELD); j++) {
    for (let i = Math.floor((x - reach - WORLD_BOUNDS[0]) / FIELD); i <= Math.floor((x + reach - WORLD_BOUNDS[0]) / FIELD); i++) {
      if (FIELDS[j]?.[i] !== '#') continue;
      const ox = WORLD_BOUNDS[0] + i * FIELD, oz = WORLD_BOUNDS[1] + j * FIELD;
      if (x >= ox - reach && x <= ox + FIELD + reach && z >= oz - reach && z <= oz + FIELD + reach) return true;
    }
  }
  return false;
}
const on = (i, j) => FIELDS[j]?.[i] === '#';
/** The place in the mapped area nearest (x, z), `inset` m inside its edge; or with a negative one (x, z) itself up to that far outside it */
export function clampToMap(x, z, inset = 0) {
  const m = Math.max(0, inset);
  if (m ? wellInMap(x, z, m) : inMap(x, z)) return { x, z };
  let best = null, bd = Infinity;
  for (let j = 0; j < FIELDS.length; j++) for (let i = 0; i < FIELDS[j].length; i++) {
    if (!on(i, j)) continue;
    // (a field, drawn in where its neighbour is off the map)
    const x0 = WORLD_BOUNDS[0] + i * FIELD, z0 = WORLD_BOUNDS[1] + j * FIELD, e = 1e-3;
    const px = Math.max(x0 + (on(i - 1, j) ? 0 : m + e), Math.min(x0 + FIELD - (on(i + 1, j) ? 0 : m + e), x)), pz = Math.max(z0 + (on(i, j - 1) ? 0 : m + e), Math.min(z0 + FIELD - (on(i, j + 1) ? 0 : m + e), z));
    const d = Math.hypot(px - x, pz - z);
    if (d < bd) { bd = d; best = { x: px, z: pz }; }
  }
  if (inset >= 0) return best;
  return bd <= -inset ? { x, z } : { x: best.x + ((x - best.x) * -inset) / bd, z: best.z + ((z - best.z) * -inset) / bd };
}
/** Near the mapped area's edge, within `reach` m, or off it: the heading (atan2(x, z)) back to the middle of what of it lies round (x, z); else null */
export function wayBackToMap(x, z, reach) {
  const i0 = Math.floor((x - reach - WORLD_BOUNDS[0]) / FIELD), i1 = Math.floor((x + reach - WORLD_BOUNDS[0]) / FIELD), j0 = Math.floor((z - reach - WORLD_BOUNDS[1]) / FIELD), j1 = Math.floor((z + reach - WORLD_BOUNDS[1]) / FIELD);
  let whole = true;
  for (let j = j0; j <= j1 && whole; j++) for (let i = i0; i <= i1; i++) if (!on(i, j)) { whole = false; break; }
  if (whole) return null;
  let sx = 0, sz = 0;
  for (let far = 6; far <= 48 && !sx && !sz; far *= 2) {
    const ci = Math.floor((x - WORLD_BOUNDS[0]) / FIELD), cj = Math.floor((z - WORLD_BOUNDS[1]) / FIELD);
    for (let j = cj - far; j <= cj + far; j++) for (let i = ci - far; i <= ci + far; i++) if (on(i, j)) { sx += WORLD_BOUNDS[0] + (i + 0.5) * FIELD - x; sz += WORLD_BOUNDS[1] + (j + 0.5) * FIELD - z; }
  }
  return Math.atan2(sx, sz);
}
/** The mapped area's outline: closed rings, flat [x, z, …], the area on their right seen with north up */
export function mapOutline() {
  const next = new Map(), key = (i, j) => `${i},${j}`, add = (a, b) => { const k = key(...a); next.set(k, [...(next.get(k) || []), b]); }, rings = [];
  for (let j = 0; j < FIELDS.length; j++) for (let i = 0; i < FIELDS[j].length; i++) {
    if (!on(i, j)) continue;
    if (!on(i, j - 1)) add([i, j], [i + 1, j]);
    if (!on(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
    if (!on(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
    if (!on(i - 1, j)) add([i, j + 1], [i, j]);
  }
  for (const [k] of next) {
    while (next.get(k)?.length) {
      const ring = [];
      let at = k.split(',').map(Number), dir = null;
      do {
        const list = next.get(key(...at)), to = list.length > 1 && dir ? list.splice(list.findIndex((b) => b[0] - at[0] === -dir[1] && b[1] - at[1] === dir[0]), 1)[0] : list.shift(), d = [to[0] - at[0], to[1] - at[1]];
        if (!dir || d[0] !== dir[0] || d[1] !== dir[1]) ring.push(WORLD_BOUNDS[0] + at[0] * FIELD, WORLD_BOUNDS[1] + at[1] * FIELD);
        at = to; dir = d;
      } while (key(...at) !== k);
      rings.push(ring);
    }
  }
  return rings;
}
