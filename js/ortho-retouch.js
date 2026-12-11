// Blemishes in the SWISSIMAGE orthophoto that read wrong once draped on the terrain, painted out of the images
// (tools/retouch-swissimage.mjs; run by tools/fetch-swissimage.mjs after each fetch, for both profiles).
// The three snow fences on the Parsennbahn's west side below the Höhenweg stand in the photo as pure black bars (the
// fence and its shadow, ~20 m by 2.5 m): draped flat on the slope they looked like black slabs floating over the grass
// from the air. They are built in 3D instead (js/hoehenweg.js SNOW_FENCES), standing in the light like everything else.
// Each blemish: a segment a→b in world x, z and its half width `r` (metres); the pixels within are filled from the
// ring of pixels around them.
export const ORTHO_RETOUCH = [
  { id: 'snow fence 1', a: [-729.6, -2872.7], b: [-708.2, -2863.8], r: 3.2 },
  { id: 'snow fence 2', a: [-697.8, -2839.2], b: [-677.4, -2829.3], r: 3.2 },
  { id: 'snow fence 3', a: [-637.6, -2778.1], b: [-622.4, -2775.0], r: 3.2 }
];

/** Distance from (x, z) to the segment a→b */
export function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/** The blemishes that reach into an image's extent { x0, z0, x1, z1 } */
export function blemishesIn(tile, list = ORTHO_RETOUCH) {
  return list.filter((m) => Math.min(m.a[0], m.b[0]) - m.r < tile.x1 && Math.max(m.a[0], m.b[0]) + m.r > tile.x0
    && Math.min(m.a[1], m.b[1]) - m.r < tile.z1 && Math.max(m.a[1], m.b[1]) + m.r > tile.z0);
}

/**
 * Paints the blemishes out of `px` (RGB or RGBA bytes, `channels` per pixel, `w` × `h`, the image of `tile`'s extent,
 * north up: row 0 at z0) in place: every pixel within a blemish takes the mean of its already known neighbours, filled
 * from the edge inwards (a few rings of onion peeling), then a light noise from the ring around keeps the grass' grain.
 * Returns the number of pixels changed.
 */
export function retouch(px, w, h, channels, tile, list = ORTHO_RETOUCH) {
  const hit = blemishesIn(tile, list);
  if (!hit.length) return 0;
  const sx = (tile.x1 - tile.x0) / w, sz = (tile.z1 - tile.z0) / h;
  const mask = new Uint8Array(w * h);
  let n = 0;
  for (const m of hit) {
    const i0 = Math.max(0, Math.floor((Math.min(m.a[0], m.b[0]) - m.r - tile.x0) / sx)), i1 = Math.min(w - 1, Math.ceil((Math.max(m.a[0], m.b[0]) + m.r - tile.x0) / sx));
    const j0 = Math.max(0, Math.floor((Math.min(m.a[1], m.b[1]) - m.r - tile.z0) / sz)), j1 = Math.min(h - 1, Math.ceil((Math.max(m.a[1], m.b[1]) + m.r - tile.z0) / sz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (mask[j * w + i]) continue;
      if (segmentDistance(tile.x0 + (i + 0.5) * sx, tile.z0 + (j + 0.5) * sz, m.a, m.b) <= m.r) { mask[j * w + i] = 1; n++; }
    }
  }
  // onion peeling: each round fills the masked pixels that touch a known one with the mean of their known neighbours
  let left = n;
  const next = [];
  while (left > 0) {
    next.length = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!mask[j * w + i]) continue;
      const sum = [0, 0, 0, 0];
      let k = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if ((di || dj) && ii >= 0 && jj >= 0 && ii < w && jj < h && !mask[jj * w + ii]) {
          for (let c = 0; c < channels; c++) sum[c] += px[(jj * w + ii) * channels + c];
          k++;
        }
      }
      if (k) next.push([j * w + i, sum.map((s) => s / k)]);
    }
    if (!next.length) break; // (a blemish covering the whole image: nothing to fill from)
    for (const [p, c] of next) {
      // (a little of the grain back: ±3 levels by a hash of the pixel)
      const grain = (((p * 2654435761) >>> 0) % 7) - 3;
      for (let ch = 0; ch < channels; ch++) px[p * channels + ch] = Math.max(0, Math.min(255, Math.round(c[ch] + (ch < 3 ? grain : 0))));
      mask[p] = 0;
      left--;
    }
  }
  return n;
}
