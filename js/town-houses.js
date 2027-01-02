// The town's ordinary houses (js/swissbuildings3d.js bakeTile and createMaterial): the streamed swissBUILDINGS3D houses
// of Davos Platz and Dorf that no hand-built module replaces. Per house a render colour (white, broken white, cream,
// pale ochre, pale pink, light grey, a few stronger Davos colours; big blocks paler) and a roof colour (grey eternit,
// dark slate, brown and red tiles, a little copper; flat roofs gravel), the packing of the per-vertex style attribute,
// and the sunny sides that carry the blocks' balconies (mirrored in the shader). The side valleys keep their own look
// (js/rural-houses.js). Pure maths, no three.js (tests/town-houses.test.mjs).

import { CellLists } from './cell-lists.js';

// --- aStyle.z: the facade kind (js/gwr.js FACADE, 0–8) and flags ------------------------------------------------------
// (RURAL_FLAG 16 is js/rural-houses.js'; the flat-roof flag marks a house whose roof is mostly flat: its walls end in a
// parapet line)
export const FLAT_FLAG = 32;

/** aStyle.w: the storey height (m, 0: the kind's default, < 8) and the house's height (m, to 0.1 m) in one number */
export function packHeight(height, storeyH) {
  return Math.max(0, Math.min(4000, Math.round(height * 10))) * 8 + Math.max(0, Math.min(7.99, storeyH || 0));
}
export function unpackHeight(w) {
  const h = Math.floor(w / 8);
  return { height: h / 10, storeyH: w - h * 8 };
}

/**
 * The coordinate along a wall the shader's bays and windows count on, for a triangle's normal (nx, nz) at (x, z): the
 * position on the wall's horizontal tangent, front and back walls counting the same way. (The shader's old
 * x·|nz| + z·|nx| stood still along a wall at 45°: its windows smeared into stripes)
 */
export const alongWall = (x, z, nx, nz) => x * Math.abs(nz) - z * (nz >= 0 ? nx : -nx);

// --- Colours (sRGB 0–1 in, linear 0–1 out: the vertex colours are linear) -----------------------------------------------
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => v / 255);

// Render colours of Davos' town houses: [sRGB, weight]
export const WALL_PALETTE = Object.freeze([
  [0xe6e5e0, 0.19], // white
  [0xe2dccf, 0.18], // broken white
  [0xe4d6b8, 0.14], // cream
  [0xdcc596, 0.10], // pale ochre
  [0xe2c9be, 0.08], // pale pink
  [0xcbcbc7, 0.13], // light grey
  [0xd2a95a, 0.06], // ochre-yellow
  [0xd29579, 0.06], // salmon
  [0xb4bdab, 0.06] // pale green-grey
]);
const BROKEN_WHITE = hex(0xe2dccf);

const pick = (palette, r) => {
  const total = palette.reduce((s, [, w]) => s + w, 0);
  let t = r * total;
  for (const entry of palette) { if ((t -= entry[1]) < 0) return entry; }
  return palette[palette.length - 1];
};

/**
 * A town house's render colour (linear rgb): `r`, `s` random numbers in [0, 1) of the house; `height` (m), `area` (m²,
 * its roof from above). The bigger the block, the paler (towards broken white), and a few per cent of brightness each.
 */
export function townWallColour(r, s, { height = 10, area = 150 } = {}) {
  const base = hex(pick(WALL_PALETTE, r)[0]);
  const pale = Math.max(0, Math.min(0.65, (height - 12) / 22 + (area - 450) / 1800));
  const k = 0.95 + s * 0.08;
  return base.map((c, i) => lin(Math.min(1, (c + (BROKEN_WHITE[i] - c) * pale) * k)) * 0.86);
}

// Pitched roofs in town: [sRGB, weight]; copper only on older houses (old: a chalet, a church, a listed house)
export const ROOF_PALETTE = Object.freeze([
  [0x6c6e70, 0.36], // grey eternit
  [0x45484c, 0.25], // dark slate
  [0x74503f, 0.15], // brown tiles
  [0x8e4f37, 0.12], // red tiles
  [0x585c5f, 0.07], // dark sheet
  [0x6f9886, 0.05] // copper, weathered green
]);
const COPPER = 0x6f9886;

/** A town house's roof colour (linear rgb): pitched from ROOF_PALETTE, flat gravel grey; `old` allows copper */
export function townRoofColour(r, s, pitched, old = false) {
  if (!pitched) { const g = 0.4 + s * 0.08; return [g, g * 0.985, g * 0.95].map((c) => lin(c) * 0.9); }
  let entry = pick(ROOF_PALETTE, r);
  if (entry[0] === COPPER && !old) entry = ROOF_PALETTE[0];
  const k = 0.92 + s * 0.14;
  return hex(entry[0]).map((c) => lin(Math.min(1, c * k)));
}

// --- Balconies --------------------------------------------------------------------------------------------------------
/** How much a wall facing (nx, nz) (world: x east, z south) is a sunny side for balconies: south and west, 0–1 */
export function balconySide(nx, nz) {
  const ss = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  return Math.max(ss(0.3, 0.6, nz), ss(0.3, 0.6, -nx));
}

/** Whether a town house gets balcony bands: a block of flats (FACADE townhouse or plain) of 3+ storeys, most of them */
export function hasBalconies(kind, storeys, r) {
  return (kind === 3 || kind === 4) && storeys >= 3 && r < (kind === 3 ? 0.75 : 0.35);
}

// --- Walls, entrances, garages, ground (round two) ---------------------------------------------------------------------
// aStyle.z, read flat (unblended) in the shader: the facade kind and flags (low 8 bits: kind 0–15, RURAL_FLAG, FLAT_FLAG,
// DOOR_FLAG on the triangles of the house's entrance wall, GARAGE_FLAG on its downhill wall's), the wall's length (in
// 0.5 m, 10 bits; 0: no measured wall, the shader's bays then run as before) and the entrance's bay (6 bits)
export const DOOR_FLAG = 64;
export const GARAGE_FLAG = 128;
export function packWall(kindFlags, length = 0, doorBay = 0) {
  const lq = Math.max(0, Math.min(1023, Math.round(length * 2)));
  return kindFlags + 256 * (lq + 1024 * Math.max(0, Math.min(63, doorBay | 0)));
}
export function unpackWall(z) {
  const hi = Math.floor(z / 256);
  return { kindFlags: z - hi * 256, length: (hi % 1024) / 2, doorBay: Math.floor(hi / 1024) };
}

// The local ground under a town wall's vertex, relative to the house's base (m): in the vertex colour's alpha (0–254 in
// 0.1 m steps round 127; 255 stays the roofs' mark)
export const encodeGround = (g) => Math.max(0, Math.min(254, Math.round(g * 10) + 127));
export const decodeGround = (a) => (a - 127) / 10;

// aStyle.x of a town house: its random number to 1/512 and the height of its storeys' origin over its base (the ground at
// its entrance, -10–30 m in 0.1 m steps) in one integer (10 added: the side valleys' houses keep their plain r in [-1, 1))
export const ORIGIN_PACKED = 10;
export function packOrigin(r, origin) {
  const rq = Math.max(0, Math.min(1023, Math.round((r + 1) * 512)));
  const oq = Math.max(0, Math.min(400, Math.round((origin + 10) * 10)));
  return ORIGIN_PACKED + rq + 1024 * oq;
}
export function unpackOrigin(x) {
  if (x < ORIGIN_PACKED - 5) return { r: x, origin: 0 };
  const i = x - ORIGIN_PACKED, oq = Math.floor(i / 1024);
  return { r: (i - oq * 1024) / 512 - 1, origin: oq / 10 - 10 };
}

/** The width of a house's bays (m) from its random number (the shader's mix(2.7, 3.4, fract(r * 7.31))) */
export const bayWidth = (r) => { const f = r * 7.31 - Math.floor(r * 7.31); return 2.7 + 0.7 * f; };

/** A wall of length L (m) in whole bays of width w, centred: their count and the margin left at each corner */
export function bayLayout(L, w) {
  const n = Math.max(1, Math.floor(L / w));
  return { n, margin: (L - n * w) / 2 };
}
/** The bay (index, may be -1 or n in the margins) at `a` m along such a wall */
export function bayAt(a, L, w) {
  const { margin } = bayLayout(L, w);
  return Math.floor((a - margin) / w);
}
/** The entrance's bay: the one nearest `a` m along the wall, not a corner bay where there are three or more */
export function doorBayAt(a, L, w) {
  const { n } = bayLayout(L, w);
  const i = Math.max(0, Math.min(n - 1, bayAt(a, L, w)));
  return n >= 3 ? Math.max(1, Math.min(n - 2, i)) : i;
}

/**
 * Whether bay i of n carries a balcony (mirrored in the shader): on a wall of four bays or more never the corner bays (a
 * closed strip of wall at each corner), and along the rest groups of 1–3 bays with a bay of wall between (a shorter wall,
 * most of the town's stepped footprints: one balcony across it), the group size and phase from the house's
 * random number. `measured`: the wall's length is known (else every bay, as round one)
 */
export function balconyBay(i, n, r, measured = true) {
  if (!measured) return true;
  if (i < 0 || i > n - 1) return false;
  if (n < 4) return true; // (a short wall: one balcony across its bays)
  if (i < 1 || i > n - 2) return false;
  const fr = (x) => x - Math.floor(x);
  const size = 1 + Math.floor(fr(r * 4.1) * 3), period = size + 1, phase = Math.floor(fr(r * 6.3) * period);
  return (((i - 1 + phase) % period) + period) % period < size;
}

/**
 * Groups a house's wall triangles into planes: `tris` [{ nx, nz, d }] (the unit horizontal normal, the offset d = x·nx +
 * z·nz of its centroid); returns each triangle's plane index and the planes [{ nx, nz, d }] (the first triangle's)
 */
export function groupWalls(tris, { cos = 0.998, gap = 0.3 } = {}) {
  const planes = [], of = new Int32Array(tris.length);
  tris.forEach((t, i) => {
    let k = planes.findIndex((p) => p.nx * t.nx + p.nz * t.nz > cos && Math.abs(p.d - t.d) < gap);
    if (k < 0) { k = planes.length; planes.push({ nx: t.nx, nz: t.nz, d: t.d }); }
    of[i] = k;
  });
  return { of, planes };
}

/**
 * The entrance wall: of `walls` [{ nx, nz, x, z (its middle), length }] the one that faces the road point (rx, rz) best
 * and lies nearest it (a wall under 2.5 m none); -1 if none faces it
 */
export function entranceWall(walls, rx, rz) {
  let best = -1, score = -Infinity;
  walls.forEach((w, i) => {
    if (w.length < 2.5) return;
    const dx = rx - w.x, dz = rz - w.z, d = Math.hypot(dx, dz) || 1;
    const facing = (dx * w.nx + dz * w.nz) / d;
    if (facing < 0.2) return;
    const s = facing - d / 40 + Math.min(w.length, 12) / 60;
    if (s > score) { score = s; best = i; }
  });
  return best;
}

// The roads an entrance faces (OSM kinds; not paths and tracks)
export const ENTRANCE_ROADS = new Set(['residential', 'service', 'tertiary', 'secondary', 'primary', 'unclassified', 'living_street', 'pedestrian', 'footway', 'steps']);
/** A nearest-point lookup over road polylines ([{ kind, pts: [x0, z0, x1, z1, ...] }]) on a grid of `cell` m */
export function roadIndex(roads, cell = 40) {
  const own = roads.filter((r) => ENTRANCE_ROADS.has(r.kind) && !r.tunnel && r.pts), PTS = 65536; // (a segment: its road's number * PTS + where in `pts` it begins)
  const grid = new CellLists((put) => own.forEach((r, n) => {
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const s = [r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3]];
      const x0 = Math.floor(Math.min(s[0], s[2]) / cell), x1 = Math.floor(Math.max(s[0], s[2]) / cell);
      const z0 = Math.floor(Math.min(s[1], s[3]) / cell), z1 = Math.floor(Math.max(s[1], s[3]) / cell);
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
        put(ix * 65536 + iz, n * PTS + i);
      }
    }
  }));
  /** the nearest road point within `max` m of (x, z): [x, z, distance] or null */
  return (x, z, max = 80) => {
    let bx = 0, bz = 0, bd = max;
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell), reach = Math.ceil(max / cell);
    for (let ix = cx - reach; ix <= cx + reach; ix++) for (let iz = cz - reach; iz <= cz + reach; iz++) {
      const list = grid.slot(ix * 65536 + iz);
      if (list >= 0) for (let k = grid.start[list]; k < grid.start[list + 1]; k++) {
        const s = grid.values[k], p = own[Math.floor(s / PTS)].pts, i = s % PTS, ax = p[i], az = p[i + 1], qx = p[i + 2], qz = p[i + 3];
        const dx = qx - ax, dz = qz - az, l = dx * dx + dz * dz;
        const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
        const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
        if (d < bd) { bd = d; bx = px; bz = pz; }
      }
    }
    return bd < max ? [bx, bz, bd] : null;
  };
}
