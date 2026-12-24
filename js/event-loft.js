import * as THREE from 'three/webgpu';

// js/event-loft.js
// The Loft 23 in the Kurpark opposite the ice stadium (js/event-spengler.js, js/event-wef.js put it up): a timber house of two
// storeys that is built up every winter since 2023, where the Eisdome stood before. The Spengler Cup rents it for its guests, the
// WEF after it. After the pictures of spenglercup.ch and the tournament's films: a front of upright larch slats whose edge
// runs in waves, a white arch over the entrance with a glass wall far behind it, broad wooden steps, a concrete ramp to the
// left, the sides in dark sheet metal and clear panels. Where it stands and how wide it is, is taken from the films (no plan).

/** Its front's middle in the frame of the Kurgartenstrasse (x across the street, z along it), and its size */
export const LOFT = { x: 26, z: 11, w: 36, d: 54, h: 8.6, base: 1.1 };
const ARCH = { x: 1.5, w: 14, h: 5.4 };

/** `s`: the street's frame (js/event-spengler.js), the house on its +x side looking back at it */
export function loft23(s, { flags = null, open = true } = {}) {
  const { w, d, h, base } = LOFT, a = w / 2, larch = [0xc07a42, 0xb46f3a, 0xca864c], dark = 0x2b2f34;
  const f = s.at(LOFT.x, LOFT.z, -Math.PI / 2), set = f.set;
  // (it stands level, on the highest ground under it)
  let top = f.y;
  for (let i = 0; i <= 8; i++) for (let k = 0; k <= 12; k++) { const [x, z] = f.world(-a + w * i / 8, -d * k / 12); top = Math.max(top, set.ground(x, z)); }
  f.y = Math.min(top, f.y + 1.2);
  const H = base + h;
  f.box(w, base + 2.5, d, 0, -2.5, -d / 2, 0x6d6f70);
  // the sides: sheet metal below, a band of clear panels between the posts, the flat roof
  for (const q of [-1, 1]) {
    f.box(0.2, h, d - 0.4, q * (a - 0.1), base, -d / 2, dark);
    for (let i = 0; i < 11; i++) { const z = -4.5 - i * 4.6; if (i % 3 === 2) continue; for (const y of [0.9, 4.9]) f.box(0.08, 2.5, 4, q * (a + 0.02), base + y, z, 0x8fa9b5, { glow: open ? 0.9 : 0 }); }
    for (let i = 0; i <= 27; i++) f.box(0.12, h, 0.08, q * (a + 0.05), base, -0.6 - i * 2, 0x3b4046);
  }
  f.box(w - 0.2, h, 0.2, 0, base, -d + 0.1, dark);
  f.box(w - 0.1, 0.3, d - 0.2, 0, H - 0.15, -d / 2, set.winter ? 0xf2f5f8 : 0x4a4e52); f.box(w + 0.1, 0.35, d + 0.05, 0, H - 0.4, -d / 2, dark);
  for (const [x, z] of [[-9, -20], [4, -34], [10, -15]]) f.box(3.2, 1.2, 2.2, x, H + 0.1, z, 0xa9afb3);
  // the slats: every one a board on edge, its outer edge in a wave of its own; over the entrance they end at the arch
  const wave = (x, y) => { const u = x / w, v = y / h; return 0.75 + 0.5 * Math.sin(u * 9 + v * 3.2 + 0.6) * Math.sin(v * 3.1 + 0.4) + 0.42 * Math.sin(u * 17 - v * 4.4) * v + 0.25 * v; };
  const archY = (x) => { const u = (x - ARCH.x) / (ARCH.w / 2); return Math.abs(u) >= 1 ? 0 : ARCH.h * Math.sqrt(1 - u * u); };
  const N = Math.round(w / 0.3), ROWS = 13;
  for (let i = 0; i <= N; i++) {
    const x = -a + 0.05 + i * (w - 0.1) / N, y0 = archY(x), pos = [], t = 0.055;
    for (let k = 0; k < ROWS; k++) {
      const ya = y0 + (h - y0) * k / ROWS, yb = y0 + (h - y0) * (k + 1) / ROWS, za = wave(x, ya), zb = wave(x, yb);
      const quad = (p, q, r, o) => pos.push(...p, ...q, ...r, ...p, ...r, ...o);
      quad([x - t, ya, za], [x + t, ya, za], [x + t, yb, zb], [x - t, yb, zb]);
      quad([x + t, ya, za], [x + t, ya, 0], [x + t, yb, 0], [x + t, yb, zb]);
      quad([x - t, ya, 0], [x - t, ya, za], [x - t, yb, zb], [x - t, yb, 0]);
    }
    const zt = wave(x, h); pos.push(x - t, h, zt, x + t, h, zt, x + t, h, 0, x - t, h, zt, x + t, h, 0, x - t, h, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    f.put(g, larch[(i * 7) % 3], 0, base, 0, { glow: 0.12 });
  }
  // behind the slats: the wall, open at the arch; in it the vestibule with its glass and its timber
  const n = 24;
  for (let i = 0; i < n; i++) { const x0 = -a + w * i / n, x1 = x0 + w / n, y0 = Math.max(archY(x0), archY(x1)); f.box(w / n, h - y0, 0.12, (x0 + x1) / 2, base + y0, -0.06, 0x4e3322); }
  const rim = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const u = Math.PI * (1 - i / 24); return new THREE.Vector3(ARCH.x + Math.cos(u) * ARCH.w / 2, Math.sin(u) * ARCH.h, 0); }));
  f.put(new THREE.TubeGeometry(rim, 40, 0.24, 8), 0xf3f3f0, 0, base, 1.15, { glow: 0.35 }).put(new THREE.TubeGeometry(rim, 40, 0.24, 8), 0xf3f3f0, 0, base, 0.8, { glow: 0.35 });
  const D = 5.5;
  f.box(ARCH.w, 0.1, D + 2.4, ARCH.x, base - 0.04, -D / 2 + 1.2, 0x9a6a42); f.box(ARCH.w, ARCH.h, 0.1, ARCH.x, base, -D, 0xcfe0e6, { glow: open ? 1.1 : 0.1 });
  for (let i = 0; i <= 7; i++) f.box(0.16, ARCH.h, 0.2, ARCH.x - ARCH.w / 2 + i * ARCH.w / 7, base, -D + 0.12, 0xa9713f);
  for (const y of [2.6, 5.2]) f.box(ARCH.w, 0.18, 0.22, ARCH.x, base + y, -D + 0.12, 0xa9713f);
  for (const q of [-1, 1]) f.box(0.12, ARCH.h, D, ARCH.x + q * ARCH.w / 2, base, -D / 2, 0xb98552, { glow: 0.3 });
  f.box(ARCH.w, 0.12, D, ARCH.x, base + ARCH.h, -D / 2, 0xb98552, { glow: 0.3 });
  // the broad steps down to the square and the ramp to the left
  const down = Math.max(2, Math.ceil((base + 0.35) / 0.17));
  for (let i = 0; i < down; i++) f.box(ARCH.w - 1, 0.17 + 2, 0.36, ARCH.x, base - 0.17 * (i + 1) - 2, 2.55 + i * 0.36, i % 2 ? 0xa06d44 : 0xae7a4e);
  f.box(9.5, 0.9 + 2, 2.2, ARCH.x + ARCH.w / 2 + 5, -2, 2.6, 0x8b8d8e);
  for (let i = 0; i <= 5; i++) f.rod([ARCH.x + ARCH.w / 2 + 0.4 + i * 1.85, 0.9, 3.6], [ARCH.x + ARCH.w / 2 + 0.4 + i * 1.85, 1.95, 3.6], 0.025, 0xaeb4b8);
  f.rod([ARCH.x + ARCH.w / 2 + 0.4, 1.95, 3.6], [ARCH.x + ARCH.w / 2 + 9.65, 1.95, 3.6], 0.03, 0xaeb4b8);
  // LOFT 23, white on the slats; the little firs in their sacks
  f.sign(3.6, 3.7, -a + 5.2, base + h - 2.6, 1.95, flags || { key: 'loft23', ppm: 80, draw(g, W, H) { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#8a5128' : '#bb763f'; g.fillRect(i * W / 12, 0, W / 12 + 1, H); } g.fillStyle = '#f4f3ef'; g.font = `600 ${H * 0.2}px Helvetica, Arial`; g.letterSpacing = `${W * 0.05}px`; g.fillText('LOFT', W / 2, H * 0.17); g.letterSpacing = '0px'; g.font = `900 ${H * 0.68}px Helvetica, Arial`; g.fillText('23', W / 2, H * 0.62); } }, { glow: 0.9 });
  for (const x of [-12.5, -8.6, 10.4, 14]) { const y = set.ground(...f.world(x, 5.4)) - f.y; f.cyl(0.36, 0.42, 0.55, x, y, 5.4, 0xa98e62); for (let i = 0; i < 4; i++) f.cyl(0.85 - i * 0.18, 0.05, 0.85, x, y + 0.5 + i * 0.5, 5.4, 0x29452f, { seg: 9 }); }
  // solid: the house with the vestibule left open
  const L = ARCH.x - ARCH.w / 2, R = ARCH.x + ARCH.w / 2, S = (x0, x1, z0, z1, y1 = H) => f.solid(x1 - x0, y1, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2);
  S(-a, L, -d, 0.9); S(R, a, -d, 0.9); S(L, R, -d, -D); S(R + 0.3, R + 9.8, 1.5, 3.7, 1);
  f.solid(ARCH.w, 0.12, D + 2.4, ARCH.x, -D / 2 + 1.2, { y: base - 0.1 });
  return f;
}
