// The town's ordinary houses (js/swissbuildings3d.js bakeTile and createMaterial): the streamed swissBUILDINGS3D houses
// of Davos Platz and Dorf that no hand-built module replaces. Per house a render colour (white, broken white, cream,
// pale ochre, pale pink, light grey, a few stronger Davos colours; big blocks paler) and a roof colour (grey eternit,
// dark slate, brown and red tiles, a little copper; flat roofs gravel), the packing of the per-vertex style attribute,
// and the sunny sides that carry the blocks' balconies (mirrored in the shader). The side valleys keep their own look
// (js/rural-houses.js). Pure maths, no three.js (tests/town-houses.test.mjs).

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
