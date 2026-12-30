// js/lamp-map.js
// The street lamps' light on the ground as a map, without three.js (tests/night.test.mjs): only the nearest few dozen of
// the ~4700 lamps are real lights (js/street-details.js), so from 115 m on the streets used to lie in the dark, and on a
// phone, which has no real lights at all, everywhere. The map holds what each lamp gives the ground round it, computed
// once; js/town-lamps.js adds it to whatever stands there.
//
// The lamps stand along the streets of a 17 x 16 km map, so it is kept in cells of LAMP_CELL m, and only the cells with
// light in them have a tile in the atlas (~400 of 4000). `pages` says for each cell which tile is its own, and the heights
// the tile's heights lie between. A tile has a border of one texel, its neighbours' values, for the filtering.
//
// Channels (0..255): 0 the masts' light on level ground, 1 the candelabras', 2 the height of the lamps' feet between the
// page's lowest and highest, 3 the soft light the lit street throws back onto the walls and trees beside it.

export const LAMP_CELL = 256; // m
export const TILE_COLUMNS = 32;
export const REACH = 26; // m: how far from its foot a lamp is in the map
/** The masts' decay: far less than the 2 of a bare point, or a white van's roof 6 m under the lamp burns out over a dark street */
export const LAMP_DECAY = 0.5;
/** The masts' cone (rad from its middle): wide, for one row lights the whole street and the next lamp stands ~35 m on */
export const LAMP_ANGLE = 1.2;
export const LIGHT_FULL = 0.8; // the ground's light at 255, per candela of the lamp
export const SOFT_FULL = 0.33;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A spot or point light's strength at distance d, as three.js' getDistanceAttenuation has it */
export function falloff(d, reach, decay) {
  const w = Math.min(1, Math.max(0, 1 - (d / reach) ** 4));
  return w * w / Math.max(d ** decay, 0.01);
}

/**
 * What a lamp gives level ground at (dx, dz) from its head, per candela: `lamp` { y: the head's height over the foot,
 * ax, az: how far off its plumb line the beam meets the ground, warm: a candelabra's point light, reach }
 */
export function groundLight(lamp, dx, dz) {
  const d = Math.hypot(dx, dz, lamp.y), cos = lamp.y / d;
  if (lamp.warm) return lamp.share * cos * falloff(d, lamp.reach, 1.35);
  const l = Math.hypot(lamp.ax, lamp.az, lamp.y), along = (dx * lamp.ax + dz * lamp.az + lamp.y * lamp.y) / (d * l);
  return cos * falloff(d, 34, LAMP_DECAY) * smooth(Math.cos(LAMP_ANGLE), Math.cos(LAMP_ANGLE * 0.1), along);
}

/** The light the street under a lamp throws back round it, at d m from its foot, per candela */
export const softLight = (d) => 0.13 * Math.exp(-((d / 11) ** 2)) * smooth(REACH, REACH * 0.7, d);

/** The cells lit by `lamps` [{ x, z }]: the map's origin and size, the pages' and the atlas' measures at `texels` a side */
export function layOutLamps(lamps, texels) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const l of lamps) { x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z); }
  if (!lamps.length) x0 = z0 = x1 = z1 = 0;
  const ox = Math.floor((x0 - REACH) / LAMP_CELL) * LAMP_CELL, oz = Math.floor((z0 - REACH) / LAMP_CELL) * LAMP_CELL;
  const cols = Math.floor((x1 + REACH - ox) / LAMP_CELL) + 1, rows = Math.floor((z1 + REACH - oz) / LAMP_CELL) + 1;
  const tiles = [], byCell = new Map(), pad = REACH + LAMP_CELL / texels; // (the border's texels are the neighbours' too)
  for (const l of lamps) {
    for (let j = Math.floor((l.z - pad - oz) / LAMP_CELL); j <= Math.floor((l.z + pad - oz) / LAMP_CELL); j++) {
      for (let i = Math.floor((l.x - pad - ox) / LAMP_CELL); i <= Math.floor((l.x + pad - ox) / LAMP_CELL); i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const cell = j * cols + i;
        let tile = byCell.get(cell);
        if (!tile) { byCell.set(cell, tile = { index: tiles.length, i, j, lamps: [] }); tiles.push(tile); }
        tile.lamps.push(l);
      }
    }
  }
  const side = texels + 2, across = Math.min(TILE_COLUMNS, Math.max(1, tiles.length));
  return { ox, oz, cols, rows, tiles, texels, side, width: across * side, height: Math.max(1, Math.ceil(tiles.length / TILE_COLUMNS)) * side };
}

/** One tile of the atlas anew: `lamps` with their feet's height `h`; those that are `off` are left out */
export function bakeTile(map, tile, atlas, pages) {
  const { texels, side, width, ox, oz, cols } = map, step = LAMP_CELL / texels;
  let low = Infinity, high = -Infinity;
  for (const l of tile.lamps) { low = Math.min(low, l.h); high = Math.max(high, l.h); }
  const range = Math.max(1, high - low), p = (tile.j * cols + tile.i) * 4;
  pages[p] = tile.index + 1; pages[p + 1] = low; pages[p + 2] = range;
  const n = side * side, cool = new Float32Array(n), warm = new Float32Array(n), soft = new Float32Array(n), feet = new Float32Array(n), weight = new Float32Array(n);
  const x0 = ox + tile.i * LAMP_CELL - step / 2, z0 = oz + tile.j * LAMP_CELL - step / 2; // (the border texel's middle)
  for (const l of tile.lamps) {
    const i0 = Math.max(0, Math.ceil((l.x - REACH - x0) / step)), i1 = Math.min(side - 1, Math.floor((l.x + REACH - x0) / step));
    const j0 = Math.max(0, Math.ceil((l.z - REACH - z0) / step)), j1 = Math.min(side - 1, Math.floor((l.z + REACH - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + i * step - l.x, dz = z0 + j * step - l.z, d = Math.hypot(dx, dz), k = j * side + i;
      const w = 1 / (4 + d * d);
      feet[k] += l.h * w; weight[k] += w;
      if (l.off || d > REACH) continue;
      if (l.warm) warm[k] += groundLight(l, dx, dz); else cool[k] += groundLight(l, dx, dz);
      soft[k] += softLight(d) * (l.warm ? l.share : 1);
    }
  }
  const at = (Math.floor(tile.index / TILE_COLUMNS) * side * width + (tile.index % TILE_COLUMNS) * side) * 4;
  const byte = (v) => Math.min(255, Math.round(v * 255));
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const k = j * side + i, o = at + (j * width + i) * 4;
    atlas[o] = byte(cool[k] / LIGHT_FULL);
    atlas[o + 1] = byte(warm[k] / LIGHT_FULL);
    atlas[o + 2] = weight[k] ? byte((feet[k] / weight[k] - low) / range) : 0;
    atlas[o + 3] = byte(soft[k] / SOFT_FULL);
  }
}

/** What the shader reads at (x, z), nearest texel: { cool, warm, soft, h } (the tests) */
export function readLamps(map, atlas, pages, x, z) {
  const u = (x - map.ox) / LAMP_CELL, v = (z - map.oz) / LAMP_CELL, i = Math.floor(u), j = Math.floor(v);
  const p = i < 0 || j < 0 || i >= map.cols || j >= map.rows ? -1 : (j * map.cols + i) * 4;
  if (p < 0 || !pages[p]) return { cool: 0, warm: 0, soft: 0, h: 0 };
  const t = pages[p] - 1, tx = (t % TILE_COLUMNS) * map.side + 1 + Math.floor((u - i) * map.texels), ty = Math.floor(t / TILE_COLUMNS) * map.side + 1 + Math.floor((v - j) * map.texels);
  const o = (ty * map.width + tx) * 4;
  return { cool: atlas[o] / 255 * LIGHT_FULL, warm: atlas[o + 1] / 255 * LIGHT_FULL, h: pages[p + 1] + atlas[o + 2] / 255 * pages[p + 2], soft: atlas[o + 3] / 255 * SOFT_FULL };
}
