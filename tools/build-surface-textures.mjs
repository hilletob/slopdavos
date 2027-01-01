// tools/build-surface-textures.mjs — the grain of asphalt, plaster, wood and rock (assets/textures/*.webp, js/surface-textures.js) from
// photographed surfaces of Poly Haven (CC0): asphalt_04, painted_plaster_wall, oak_veneer_01, each its _diff_1k.jpg and _nor_gl_1k.jpg,
// and marble_cliff_06 (its 2k ones), which the phone gets too, at half the size (rock-small.webp).
// Red: the brightness beside its surroundings' (0.5 the mean, so that a wall keeps its own colour); green, blue: the relief (x, y).
// usage: node tools/build-surface-textures.mjs <folder with <name>_diff.jpg and <name>_nor_gl.jpg> [out]   (what has no picture in the folder is left as it is)
import { existsSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const [from, out = 'assets/textures'] = process.argv.slice(2), N = 1024;
// `keep`: how much of the broad blotches stays (they are what shows a tile repeating); `turn`: the grain along the boards; `gain`: contrast
const SURFACES = { asphalt: { of: 'asphalt_04', keep: 0.25, gain: 1 }, plaster: { of: 'painted_plaster_wall', keep: 0.55, gain: 1.5 }, wood: { of: 'oak_veneer_01', keep: 0.5, gain: 1, turn: true }, rock: { of: 'marble_cliff_06', keep: 0.6, gain: 1, small: 512 } };
const read = async (file) => (await sharp(file).resize(N, N).removeAlpha().raw().toBuffer({ resolveWithObject: true }));

/** A box blur that goes on over the edges, as the tile does */
function blur(a, r) {
  const pass = (src, step, line) => {
    const dst = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[j * line + ((i + N) % N) * step];
      for (let i = 0; i < N; i++) { dst[j * line + i * step] = sum / (2 * r + 1); sum += src[j * line + ((i + r + 1) % N) * step] - src[j * line + ((i - r + N) % N) * step]; }
    }
    return dst;
  };
  for (let k = 0; k < 2; k++) a = pass(pass(a, 1, N), N, 1);
  return a;
}

mkdirSync(out, { recursive: true });
for (const [name, { of, keep, gain, turn, small }] of Object.entries(SURFACES)) {
  if (!existsSync(`${from}/${of}_diff.jpg`)) continue;
  const [c, n] = await Promise.all([read(`${from}/${of}_diff.jpg`), read(`${from}/${of}_nor_gl.jpg`)]), ch = c.info.channels, nh = n.info.channels;
  const lum = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) lum[i] = 0.3 * c.data[i * ch] + 0.59 * c.data[i * ch + 1] + 0.11 * c.data[i * ch + 2];
  const mean = lum.reduce((a, b) => a + b) / lum.length, broad = blur(lum, 60), px = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, o = (turn ? x * N + (N - 1 - y) : i) * 3;
    const v = lum[i] / broad[i] - 1 + keep * (broad[i] / mean - 1), nx = n.data[i * nh], ny = n.data[i * nh + 1];
    px[o] = Math.max(0, Math.min(255, 127.5 + v * gain * 127.5));
    [px[o + 1], px[o + 2]] = turn ? [ny, 255 - nx] : [nx, ny]; // (a quarter turn turns the slope with it)
  }
  const info = await sharp(px, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 82, smartSubsample: true }).toFile(`${out}/${name}.webp`);
  console.log(`${name}.webp ${(info.size / 1024).toFixed(0)} KB`);
  if (small) await sharp(px, { raw: { width: N, height: N, channels: 3 } }).resize(small, small).webp({ quality: 82, smartSubsample: true }).toFile(`${out}/${name}-small.webp`);
}
