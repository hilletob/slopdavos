// tools/build-loading-map.mjs: assets/loading/map.webp, the small map on the loading screen (js/loading-scene.js). It shows the
// valley as it is being built: five layers on top of each other, one picture each in a strip from top to bottom: the
// relief, the water with the streets, the houses, the railway with the mountain lifts, the forest. All from the game's own
// data (js/davos-geodata.js, js/bergbahnen-data.js, the terrain grid), within the map's fields (js/davos-frame.js inMap).
//
//   node tools/build-loading-map.mjs        (needs cwebp)
//
// To run again when the map grows; a street moved by a few metres is not to be seen at 40 m a pixel.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAVOS_DATA as D } from '../js/davos-geodata.js';
import { BERGBAHNEN } from '../js/bergbahnen-data.js';
import { groundHeight } from '../js/terrain.js';
import { inMap } from '../js/davos-frame.js';

const OUT = fileURLToPath(new URL('../assets/loading/map.webp', import.meta.url));
const CELL = 40; // m a pixel
const FINE = 4; // (each drawn four times finer, then averaged: smooth edges)
const [X0, Z0, X1, Z1] = D.meta.bounds;
const W = Math.ceil((X1 - X0) / CELL), H = Math.ceil((Z1 - Z0) / CELL);

/** A layer's own canvas: how much of each pixel is covered by what colour */
function layer() {
  const w = W * FINE, h = H * FINE, px = new Uint8Array(w * h), m = CELL / FINE, colours = [[0, 0, 0, 0]];
  const known = new Map(), ink = (c) => { const k = c.join(); if (!known.has(k)) known.set(k, colours.push(c) - 1); return known.get(k); };
  const dot = (x, z, r, c) => {
    const cx = (x - X0) / m, cy = (z - Z0) / m, R = r / m;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(h - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(w - 1, cx + R); i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= R * R) px[j * w + i] = c;
  };
  return {
    line(pts, width, colour) {
      const c = ink(colour);
      for (let i = 2; i < pts.length; i += 2) {
        const [ax, az, bx, bz] = pts.slice(i - 2, i + 2), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / m));
        for (let k = 0; k <= n; k++) dot(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, width / 2, c);
      }
    },
    fill(rings, colour) {
      const c = ink(colour);
      let z0 = Infinity, z1 = -Infinity;
      for (const r of rings) for (let i = 1; i < r.length; i += 2) { z0 = Math.min(z0, r[i]); z1 = Math.max(z1, r[i]); }
      for (let j = Math.max(0, Math.floor((z0 - Z0) / m)); j <= Math.min(h - 1, (z1 - Z0) / m); j++) {
        const z = Z0 + (j + 0.5) * m, at = [];
        for (const r of rings) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if ((r[i + 1] > z) !== (r[k + 1] > z)) at.push(((r[k] - r[i]) * (z - r[i + 1])) / (r[k + 1] - r[i + 1]) + r[i]);
        at.sort((a, b) => a - b);
        for (let k = 0; k + 1 < at.length; k += 2) for (let i = Math.max(0, Math.round((at[k] - X0) / m)); i < Math.min(w, Math.round((at[k + 1] - X0) / m)); i++) px[j * w + i] = c;
      }
    },
    dot: (x, z, r, colour) => dot(x, z, r, ink(colour)),
    rgba() {
      const out = Buffer.alloc(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = [0, 0, 0, 0];
        for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const c = colours[px[(y * FINE + j) * w + x * FINE + i]]; s[0] += c[0] * c[3]; s[1] += c[1] * c[3]; s[2] += c[2] * c[3]; s[3] += c[3]; }
        const o = (y * W + x) * 4, on = inMap(X0 + (x + 0.5) * CELL, Z0 + (y + 0.5) * CELL);
        if (s[3] && on) { for (let k = 0; k < 3; k++) out[o + k] = Math.round(s[k] / s[3]); out[o + 3] = Math.round(s[3] / (FINE * FINE)); }
      }
      return out;
    }
  };
}

// The relief: lit from the north-west, in pale grey on nothing, so that it stands on any picture
function relief() {
  const out = Buffer.alloc(W * H * 4), L = [-0.5, 0.7071, -0.5];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = X0 + (x + 0.5) * CELL, wz = Z0 + (y + 0.5) * CELL;
    if (!inMap(wx, wz)) continue;
    const g = (dx, dz) => (inMap(wx + dx, wz + dz) ? groundHeight(wx + dx, wz + dz) : groundHeight(wx, wz));
    const dx = (g(CELL, 0) - g(-CELL, 0)) / (2 * CELL), dz = (g(0, CELL) - g(0, -CELL)) / (2 * CELL), l = Math.hypot(dx, 1, dz);
    const shade = Math.max(0, (-dx * L[0] + L[1] - dz * L[2]) / l), high = Math.min(1, Math.max(0, (groundHeight(wx, wz) + 1558 - 1400) / 1500));
    const o = (y * W + x) * 4, v = Math.round(34 + 165 * shade ** 1.7 + 25 * high);
    out[o] = v; out[o + 1] = Math.min(255, v + 3); out[o + 2] = Math.min(255, v + 9);
    out[o + 3] = 215;
  }
  return out;
}

const YELLOW = [255, 196, 37], WHITE = [246, 245, 242], RED = [226, 52, 40], BLUE = [86, 168, 222], GREEN = [70, 124, 74];
const wide = { primary: 90, secondary: 74, tertiary: 52, residential: 40, unclassified: 36, pedestrian: 36 }; // (drawn m, not true to scale)

const streets = layer();
for (const w of D.water) streets.fill([w.ring, ...(w.holes || [])], [...BLUE, 255]);
for (const r of D.roads) if (/^(track|service)$/.test(r.kind)) streets.line(r.pts, 20, [...WHITE, 70]);
for (const kind of ['unclassified', 'residential', 'pedestrian', 'tertiary', 'secondary', 'primary']) for (const r of D.roads) if (r.kind === kind && !r.tunnel) streets.line(r.pts, wide[kind], [...YELLOW, kind === 'residential' || kind === 'unclassified' ? 190 : 255]);

const houses = layer();
for (const b of D.buildings) {
  let x = 0, z = 0;
  for (let i = 0; i < b.ring.length; i += 2) { x += b.ring[i]; z += b.ring[i + 1]; }
  houses.dot(x / (b.ring.length / 2), z / (b.ring.length / 2), 19, [...WHITE, 235]); // (each seen, a barn too)
  houses.fill([b.ring], [...WHITE, 255]);
}

const rails = layer();
for (const r of BERGBAHNEN.ropeways) { const s = r.supports.filter((p) => p.kind === 'station'), a = s[0], b = s.at(-1); if (a && b) rails.line([a.x, a.z, b.x, b.z], 30, [...WHITE, 205]); }
for (const r of D.railways) rails.line(r.pts, r.kind === 'funicular' ? 50 : 84, r.tunnel ? [...RED, 120] : [...RED, 255]);

const forest = layer();
for (const p of D.parks) if (/^(wood|forest)$/.test(p.kind)) forest.fill([p.ring, ...(p.holes || [])], [...GREEN, 255]);

const strip = Buffer.concat([relief(), streets.rgba(), houses.rgba(), rails.rgba(), forest.rgba()]);
// (a PAM, which cwebp reads with its alpha)
const tmp = path.join(os.tmpdir(), `loading-map-${process.pid}.pam`);
fs.writeFileSync(tmp, Buffer.concat([Buffer.from(`P7\nWIDTH ${W}\nHEIGHT ${H * 5}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), strip]));
try { execFileSync('cwebp', ['-quiet', '-q', '50', '-alpha_q', '40', '-m', '6', tmp, '-o', OUT]); } finally { fs.rmSync(tmp, { force: true }); }
console.log(`${path.relative(process.cwd(), OUT)}: 5 × ${W} × ${H} px, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
