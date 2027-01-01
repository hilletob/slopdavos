// js/scree.js — stones, worked out once into a small picture that repeats every TILE metres: what lies on the bare ground of the high
// mountains in summer close by (js/season.js mountainGround). Each stone is a broken one: a few straight sides, a flat top, lit from
// one side and dark on the other; they lie on each other as they fell. Red: the stones' light and dark (0.5: as the ground), green:
// tussocks of short turf. Worked out for each pixel in the shader the same cost 5 ms a picture
import * as THREE from 'three/webgpu';

export const TILE = 5.2;

/** The picture's bytes (RGBA), the same every time */
export function screePixels(size = 512) {
  let seed = 20270101;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const n = size, height = new Float32Array(n * n), tone = new Float32Array(n * n).fill(0.42), px = n / TILE, wrap = (v) => ((v % n) + n) % n;
  // from the small to the large, in drifts: [how many, smallest, largest radius in m]
  for (const [many, from, to] of [[5200, 0.018, 0.045], [1500, 0.04, 0.1], [190, 0.09, 0.2], [14, 0.2, 0.36]]) {
    for (let k = 0; k < many; k++) {
      const cx = rnd() * n, cy = rnd() * n, r = (from + (to - from) * rnd() ** 2) * px, sides = 5 + Math.floor(rnd() * 3), turn = rnd() * 6.283, own = 0.34 + rnd() * 0.3, flat = 0.3 + rnd() * 0.35, base = height[Math.floor(cy) * n + Math.floor(cx)] * 0.35;
      const nx = [], ny = [], far = [];
      for (let s = 0; s < sides; s++) { const a = turn + ((s + rnd() * 0.7) / sides) * 6.283; nx.push(Math.cos(a)); ny.push(Math.sin(a)); far.push(r * (0.6 + rnd() * 0.4)); }
      const reach = Math.ceil(r * 1.4);
      for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
        let h = r * flat;
        for (let s = 0; s < sides && h > 0; s++) h = Math.min(h, (far[s] - nx[s] * x - ny[s] * y) * 1.1);
        if (h <= 0) continue;
        const i = wrap(Math.floor(cy) + y) * n + wrap(Math.floor(cx) + x);
        if (h + base > height[i]) { height[i] = h + base; tone[i] = own; }
      }
    }
  }
  const noise = (cells) => {
    const v = Float32Array.from({ length: cells * cells }, rnd), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => { const u = (x / n) * cells, w = (y / n) * cells, a = Math.floor(u), b = Math.floor(w), f = s(u - a), g = s(w - b), at = (i, j) => v[(j % cells) * cells + (i % cells)]; return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g; };
  };
  const grit = noise(200), tuft = noise(26), blade = noise(90), out = new Uint8Array(n * n * 4), by = Math.max(1, Math.round(0.014 * px));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, lit = (height[i] - height[wrap(y + by) * n + wrap(x - by)]) / px;
    const shade = (height[wrap(y + by * 3) * n + wrap(x - by * 3)] - height[i]) / px; // (in the lee of a taller one)
    const v = tone[i] + Math.max(-0.3, Math.min(0.26, lit * 9)) - Math.max(0, Math.min(0.2, (shade - 0.02) * 4)) + (grit(x, y) - 0.5) * 0.16;
    out[i * 4] = Math.max(0, Math.min(255, v * 255)); out[i * 4 + 1] = Math.max(0, Math.min(255, (tuft(x, y) * 0.55 + blade(x, y) * 0.45) * 255)); out[i * 4 + 2] = 0; out[i * 4 + 3] = 255;
  }
  return out;
}

let made = null;
/** `size`: pixels a side (the phone: 256) */
export function screeTexture(size) {
  if (made) return made;
  made = new THREE.DataTexture(screePixels(size), size, size);
  made.wrapS = made.wrapT = THREE.RepeatWrapping; made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true;
  return made;
}
