import * as THREE from 'three/webgpu';
import { attribute, float, fract, fwidth, length, mix, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { DISPLAY, DOORS, DOOR_HALF, frontZ, rearZ, halfWidth } from './citaro.js';

// js/bus-signs.js
// The LED displays of the VBD buses (js/vbd.js) and the driver's little screen (js/cockpit.js, fed by the line's job,
// js/side-income-jobs.js). Everything is a matrix of dots: a small picture with one texel a dot, written with the dot
// font below (no canvas, no fonts to load, the same in the tests), and one shader that draws each texel as a round
// diode close up and as an even glow from afar.
//
// A destination sign is SIGN.cols by SIGN.rows dots, amber on black as the VBD's: the line's number, then the destination
// the way the real ones write it ("303 BahnhofPlatz", "301 Laret"; signName), one line as large as it fits. The same
// picture serves the front (behind the top of the windscreen), the side (behind the front door) and the rear, where it
// runs across the top of the pane. One texture and one material a line and destination, shared by all the buses that
// show it (signMaterial), made when a bus first shows it: 25 KB each.

/** The dots of a destination sign */
export const SIGN = { cols: 192, rows: 32 };
/** The driver's screen in dots */
export const SCREEN = { cols: 108, rows: 54 };

// --- The dot font: capitals 7 dots high, small letters 5, their tails 2 below the line --------------------------------------------------------------------------------
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01110', H: '10001 10001 10001 11111 10001 10001 10001', I: '111 010 010 010 010 010 111',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  Ä: '01010 00000 01110 10001 11111 10001 10001', Ö: '01010 00000 01110 10001 10001 10001 01110', Ü: '01010 00000 10001 10001 10001 10001 01110',
  0: '01110 10001 10001 10001 10001 10001 01110', 1: '010 110 010 010 010 010 111', 2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110',
  a: '00000 00000 01110 00001 01111 10001 01111', b: '10000 10000 11110 10001 10001 10001 11110', c: '0000 0000 0111 1000 1000 1000 0111',
  d: '00001 00001 01111 10001 10001 10001 01111', e: '00000 00000 01110 10001 11111 10000 01110', f: '0011 0100 1110 0100 0100 0100 0100',
  g: '00000 00000 01111 10001 10001 10001 01111 00001 01110', h: '10000 10000 11110 10001 10001 10001 10001', i: '1 0 1 1 1 1 1',
  j: '001 000 001 001 001 001 001 101 010', k: '1000 1000 1001 1010 1100 1010 1001', l: '10 10 10 10 10 10 01',
  m: '00000 00000 11010 10101 10101 10101 10101', n: '00000 00000 11110 10001 10001 10001 10001', o: '00000 00000 01110 10001 10001 10001 01110',
  p: '00000 00000 11110 10001 10001 10001 11110 10000 10000', q: '00000 00000 01111 10001 10001 10001 01111 00001 00001',
  r: '0000 0000 1011 1100 1000 1000 1000', s: '00000 00000 01111 10000 01110 00001 11110', t: '0100 0100 1110 0100 0100 0100 0011',
  u: '00000 00000 10001 10001 10001 10001 01111', v: '00000 00000 10001 10001 10001 01010 00100', w: '00000 00000 10001 10001 10101 10101 01010',
  x: '00000 00000 10001 01010 00100 01010 10001', y: '00000 00000 10001 10001 10001 10001 01111 00001 01110', z: '00000 00000 11111 00010 00100 01000 11111',
  ä: '01010 00000 01110 00001 01111 10001 01111', ö: '01010 00000 01110 10001 10001 10001 01110', ü: '01010 00000 10001 10001 10001 10001 01111',
  '-': '000 000 000 111 000 000 000', '.': '0 0 0 0 0 0 1', ',': '00 00 00 00 00 01 10', ':': '0 0 1 0 0 1 0', '/': '00001 00001 00010 00100 01000 10000 10000',
  '+': '00000 00100 00100 11111 00100 00100 00000', "'": '1 1 0 0 0 0 0', ' ': '000 000 000 000 000 000 000'
};
const PLAIN = { É: 'E', È: 'E', Ê: 'E', À: 'A', Â: 'A', Ç: 'C', é: 'e', è: 'e', ê: 'e', à: 'a', â: 'a', ç: 'c', '’': "'", '–': '-' };
const letters = (text) => [...String(text)].map((c) => (FONT[c] ? c : PLAIN[c] || (FONT[c.toUpperCase()] ? c.toUpperCase() : ' ')));

// A letter's dots at `kx` by `ky` times its size, the stairs of its slants rounded off (the scale2x / scale3x rule)
const glyphs = new Map();
function glyph(c, kx, ky) {
  const key = `${c}${kx}|${ky}`;
  if (glyphs.has(key)) return glyphs.get(key);
  const rows = FONT[c].split(' ').map((r) => [...r].map(Number)), h = rows.length, w = rows[0].length;
  const at = (x, y) => (rows[y]?.[x] ?? 0);
  const out = { w: w * kx, h: h * ky, on: new Uint8Array(w * kx * h * ky) };
  const edge = (i, k) => (k < 2 ? 0 : i % k === 0 ? -1 : i % k === k - 1 ? 1 : 0);
  for (let y = 0; y < h * ky; y++) for (let x = 0; x < w * kx; x++) {
    const cx = Math.floor(x / kx), cy = Math.floor(y / ky), e = at(cx, cy);
    const sx = edge(x, kx), sy = edge(y, ky);
    let v = e;
    if (sx && sy) {
      // (a corner dot takes the neighbours' colour where the two beside it agree and the two opposite do not; a stem's
      // square end, as in D and B, stays square: only the step of a slant is taken off)
      const a = at(cx + sx, cy), b = at(cx, cy + sy);
      if (a === b && a !== at(cx - sx, cy) && b !== at(cx, cy - sy) && (a || at(cx + sx, cy - sy) || at(cx - sx, cy + sy))) v = a;
    }
    out.on[y * w * kx + x] = v;
  }
  glyphs.set(key, out);
  return out;
}
/** The width of a text in dots at `k` times the font's size */
export function textWidth(text, k = 1) {
  let w = 0;
  for (const c of letters(text)) w += glyph(c, k, k).w + k;
  return Math.max(0, w - k);
}

/** A picture of dots (RGBA, the first row on top) to write into */
export function dotPicture(cols, rows) {
  const data = new Uint8Array(cols * rows * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    const i = (y * cols + x) * 4;
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
  };
  return {
    cols, rows, data,
    at: (x, y) => [...data.subarray((y * cols + x) * 4, (y * cols + x) * 4 + 3)],
    fill(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c); },
    /** A text with its top left corner at (x, y), its dots k wide and ky high; gives back the column after it */
    text(str, x, y, k, c, ky = k) {
      for (const ch of letters(str)) {
        const g = glyph(ch, k, ky);
        for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) set(x + i, y + j, c);
        x += g.w + k;
      }
      return x - k;
    }
  };
}

// --- What a sign says --------------------------------------------------------------------------------------------------
const AMBER = [255, 142, 16], WHITE = [255, 255, 255], INK = [0, 0, 0];
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const isWhite = (hex) => rgbOf(hex).every((v) => v > 230);
/** A line's colour as its diodes show it: the same hue, fuller, its brightest channel at a fixed level */
function vivid(hex) {
  const c = rgbOf(hex), top = Math.max(...c, 1);
  return c.map((v) => Math.round((v / top) ** 1.5 * (isWhite(hex) ? 200 : 148)));
}
/** A destination in its parts: 'Davos Glaris, Ortolfi' -> ['Glaris', 'Ortolfi'], 'Davos Wolfgang (Bus)' -> ['Wolfgang'] */
export const signLines = (to) => String(to).replace(/\s*\([^)]*\)\s*$/, '').replace(/^Davos (?=\S)/, '').split(/,\s*/).filter(Boolean).slice(0, 2);
/** A destination as the buses in Davos write it: the station with its place in one word ('Davos Platz, Bahnhof' ->
 *  'BahnhofPlatz'), within the town and in the Dischma the stop ('Stilli', 'Duchli', 'Teufi'), else the place
 *  ('Glaris', 'Laret', 'Sertig') */
export function signName(to) {
  const [full, stop] = signLines(to), place = full?.replace(/\/.*$/, ''); // ('Lenzerheide/Lai': its German name)
  if (!stop) return place || '';
  if (/^(Bahnhof|staziun|Post)$/.test(stop)) return /^(Platz|Dorf)$/.test(place) ? `Bahnhof${place}` : place;
  return /^(Platz|Dorf|Dischma)$/.test(place) ? stop : place;
}
/** What a bus shows off its line */
export const SERVICE = { ref: null, colour: '#FFFFFF', to: 'Dienstfahrt' };

/**
 * A sign's dots: { ref (the line; null: none), to }: the number at the left, the destination after it, in one line; only
 * a name too long for that in two. Also gives back how it was set: { picture, size: [across, up], lines, left, right }
 * (`left`, `right`: the first and the last column of the destination)
 */
export function drawSign({ ref, to }) {
  const picture = dotPicture(SIGN.cols, SIGN.rows), EDGE = 4, UP = 3;
  const middle = (n, ky) => Math.round((SIGN.rows - n * 7 * ky - (n - 1) * 2) / 2);
  let x0 = EDGE;
  if (ref) x0 = picture.text(ref, EDGE, middle(1, UP), 2, AMBER, UP) + 9;
  const room = SIGN.cols - EDGE - x0, fits = (l, k) => textWidth(l, k) <= room;
  let lines = [signName(to)], size = [3, UP];
  if (!fits(lines[0], 3)) size = [2, UP];
  if (!fits(lines[0], 2)) {
    // (at the gap nearest its middle; without one, narrow in one line)
    const words = lines[0].split(' '), halves = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    const best = halves.sort((a, b) => Math.max(...a.map((l) => textWidth(l))) - Math.max(...b.map((l) => textWidth(l))))[0];
    if (best) { lines = best; size = best.every((l) => fits(l, 2)) ? [2, 2] : [1, 2]; } else size = [1, UP];
  }
  // (a short name stands off from the number, nearer to it than to the end; without a number in the middle)
  const wide = Math.max(...lines.map((l) => textWidth(l, size[0]))), left = x0 + Math.max(0, Math.round((room - wide) * (ref ? 0.35 : 0.5)));
  let y = middle(lines.length, size[1]), right = 0;
  for (const l of lines) {
    right = Math.max(right, picture.text(l, left, y, size[0], AMBER, size[1]));
    y += 7 * size[1] + 2;
  }
  return { picture, size, lines, left, right };
}

// --- The dots on the GPU -----------------------------------------------------------------------------------------------
/** A picture as a texture (its first row on top): hard texels close up, mipmaps from afar */
function dotTexture(picture) {
  const { cols, rows, data } = picture;
  const t = new THREE.DataTexture(new Uint8Array(data.length), cols, rows, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  upload(t, picture);
  return t;
}
function upload(t, { cols, rows, data }) {
  for (let y = 0; y < rows; y++) t.image.data.set(data.subarray(y * cols * 4, (y + 1) * cols * 4), (rows - 1 - y) * cols * 4);
  t.needsUpdate = true;
}
/**
 * The matrix's material: `glow` times the dots' colours (by day; dimmed at night, as the real ones are), not lit by
 * anything (diodes), a dark pane between them. `behindGlass`: it lies behind a pane of the bus (js/citaro.js): only the
 * diodes' light is added to what is there, the glass and its reflections run on across the display.
 */
function matrixMaterial(map, cols, rows, glow, behindGlass = false) {
  const m = new THREE.MeshBasicNodeMaterial();
  const at = uv(), cell = at.mul(vec2(cols, rows)), wide = fwidth(cell), blur = wide.x.max(wide.y);
  const dot = smoothstep(0.5, 0.36, length(fract(cell).sub(0.5)));
  // (a dot smaller than a pixel: its share of the pane, so that the sign keeps its brightness)
  const lit = mix(dot, float(0.72), smoothstep(0.3, 0.75, blur));
  const pane = vec3(0.0035, 0.0036, 0.004), diode = vec3(0.011, 0.0105, 0.0095);
  // (a little sharper than the pixels ask for: letters, not a surface)
  const night = smoothstep(0.5, 1.4, cityUniforms.uInteriorGlow), dimmed = mix(float(glow), float(glow * NIGHT_SHARE), night);
  const light = texture(map, at).bias(-0.8).rgb.mul(dimmed).mul(lit).add(diode.mul(lit).mul(night.mul(0.8).oneMinus()));
  if (!behindGlass) { m.colorNode = light.add(pane); return m; }
  m.colorNode = light;
  m.opacityNode = float(0);
  // (added to what is behind it)
  Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return m;
}

const SIGN_GLOW = 2.1, SCREEN_GLOW = 1.15, NIGHT_SHARE = 0.5;
const signs = new Map();
/** The material of a sign, one for each line and destination ({ ref, to }) */
export function signMaterial(sign) {
  const key = `${sign.ref}|${signName(sign.to)}`;
  let m = signs.get(key);
  if (!m) signs.set(key, m = matrixMaterial(dotTexture(drawSign(sign).picture), SIGN.cols, SIGN.rows, SIGN_GLOW, true));
  m.name = `BusSign ${key}`;
  return m;
}

// --- The places on the bus ---------------------------------------------------------------------------------------------
/** Flat pieces of a model in one non-indexed geometry: quads given by their middle, their width and height axes */
function quads(list) {
  const pos = [], nor = [], lamp = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (const q of list) {
    a.fromArray(q.across).multiplyScalar(q.w / 2);
    b.fromArray(q.up).normalize().multiplyScalar(q.h / 2);
    n.crossVectors(a, b).normalize();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      p.fromArray(q.at).addScaledVector(a, i).addScaledVector(b, j).addScaledVector(n, q.lift || 0);
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
      lamp.push(...q.lamp);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(lamp, 3));
  return g;
}

// The displays follow the skin of the bus (js/citaro.js frontZ, rearZ, halfWidth), LIFT before it: a strip bowed with
// the windscreen, one across the top of the rear pane, a flat one behind the front door
const LIFT = 0.012, CITARO = { frontZ, rearZ, halfWidth, display: DISPLAY, doors: DOORS };
/** The signs of a bus as one geometry: `front` (over the windscreen, and behind the front door), `rear`; `shift`: how
 *  far the car's geometry was moved along z from the 12 m bus's (the two cars of an articulated bus); `bus`: another
 *  model's outline (js/postauto.js MODELS) */
export function signGeometry({ front = true, rear = true, shift = 0, bus = CITARO } = {}) {
  const { frontZ, rearZ, halfWidth } = bus;
  const pos = [], uvs = [], strip = (place, w, y, n, m) => {
    const h = (w * SIGN.rows) / SIGN.cols;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const u = (i + di) / n, v = (j + dj) / m;
      pos.push(...place((u - 0.5) * w, y + (v - 0.5) * h)); uvs.push(u, v);
    }
  };
  const { front: F, rear: R, side: S } = bus.display;
  if (front) {
    strip((u, y) => [u, y, frontZ(u, y) + LIFT], F.w, F.y, 24, 2);
    strip((u, y) => [-halfWidth(y) - LIFT, y, S.z + u], S.w, S.y, 1, 1);
  }
  if (rear) strip((u, y) => [R.x * -1 - u, y, rearZ(R.x * -1 - u, y) - LIFT], R.w, R.y, 10, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g.translate(0, 0, shift);
}

/** The doors standing open (`doors`: which of js/citaro.js DOORS, or of `bus`), unlit: the leaves folded in at the sides, the lit
 *  saloon behind (the floor, the far side with its windows and seats, the light along the ceiling), the handrails and the
 *  step's edge; behind the front one the driver's screen */
export function doorGeometry({ doors = null, shift = 0, bus = CITARO } = {}) {
  const { halfWidth } = bus;
  const list = [], RAIL = [0.34, 0.35, 0.36], SEAT = [0.02, 0.04, 0.105], GLASS = [0.022, 0.027, 0.034], WHITE = [0.8, 0.82, 0.82];
  for (const k of doors || bus.doors.keys()) {
    const { z, top, half = DOOR_HALF } = bus.doors[k], w = half * 2 - 0.05, y1 = top - 0.05, near = half / DOOR_HALF;
    // (a little before the skin all the way up: it leans in over the belt)
    const piece = (dz, a, b, width, lamp, lift) => list.push({ at: [-halfWidth(0) + 0.002, (a + b) / 2, z + dz], across: [0, 0, 1], up: [0, 1, 0], w: width, h: b - a, lift, lamp });
    piece(0, 0.35, y1, w, [0.012, 0.0125, 0.0135], 0.006);
    piece(0, 0.42, 0.72, w - 0.1, [0.05, 0.052, 0.056], 0.009);
    piece(0, 0.72, 1.3, w - 0.1, [0.1, 0.1, 0.096], 0.009);
    piece(0, 1.3, 2.0, w - 0.1, [0.13, 0.165, 0.2], 0.009);
    piece(0, 2.0, y1 - 0.05, w - 0.1, [0.24, 0.235, 0.215], 0.009);
    piece(-0.12 * near, y1 - 0.2, y1 - 0.12, 0.96 * near, [1.0, 0.96, 0.84], 0.0105);
    for (const dz of k ? [-0.36, 0.02, 0.38] : [-0.3, 0.1]) { piece(dz * near, 0.72, 1.62, 0.3 * near, SEAT, 0.0105); piece(dz * near, 1.62, 1.66, 0.3 * near, RAIL, 0.0105); }
    if (k === 0) piece(0.4 * near, 0.42, 1.95, 0.3 * near, [0.035, 0.037, 0.041], 0.012);
    piece(0, 0.385, 0.42, w - 0.1, [0.7, 0.47, 0.02], 0.0105);
    for (const side of [-1, 1]) {
      piece(side * (half - 0.11), 0.42, y1, 0.14, GLASS, 0.0135);
      if (k && bus === CITARO) piece(side * 0.63, 0.42, y1, 0.045, WHITE, 0.0145);
      piece(side * (half - 0.2), 0.6, 2.1, 0.025, RAIL, 0.015);
    }
  }
  return quads(list).translate(0, 0, shift);
}
export function doorMaterial() {
  const m = new THREE.MeshBasicNodeMaterial();
  // (by day the saloon is dim against the street, at night its light stands in the door)
  m.colorNode = attribute('lamp', 'vec3').mul(smoothstep(0.5, 1.4, cityUniforms.uInteriorGlow).mul(0.5).add(0.5));
  m.name = 'BusDoors';
  return m;
}

// --- The driver's screen -----------------------------------------------------------------------------------------------
/** The driver's screen: { ref, colour, to, state, tone ('stop' | 'open' | null), stop, distance, rest } into its dots */
export function drawScreen(picture, s) {
  const { cols, rows } = picture, GREY = [120, 132, 150], capitals = (text) => String(text).toUpperCase();
  picture.fill(0, 0, cols, rows, [4, 9, 16]);
  if (!s) return picture;
  const white = isWhite(s.colour), w = textWidth(s.ref, 2);
  picture.fill(2, 2, w + 6, 18, vivid(s.colour));
  picture.text(s.ref, 5, 4, 2, white ? INK : WHITE);
  const fit = (text, room, k) => { let t = capitals(text); while (t.length > 1 && textWidth(t, k) > room) t = t.slice(0, -1).trimEnd(); return t; };
  signLines(s.to).forEach((l, i, all) => picture.text(fit(l, cols - w - 14, 1), w + 12, all.length === 1 ? 7 : 2 + i * 10, 1, AMBER));
  picture.fill(0, 21, cols, 1, [40, 52, 70]);
  const tone = s.tone === 'open' ? [70, 220, 110] : s.tone === 'stop' ? AMBER : GREY;
  picture.text(fit(s.state, cols - 4, 1), 2, 23, 1, tone);
  const big = textWidth(capitals(s.stop), 2) <= cols - 4 ? 2 : 1;
  picture.text(fit(s.stop, cols - 4, big), 2, big === 2 ? 31 : 34, big, WHITE);
  picture.text(capitals(s.distance || ''), 2, rows - 8, 1, WHITE);
  picture.text(capitals(s.rest || ''), cols - 2 - textWidth(capitals(s.rest || ''), 1), rows - 8, 1, GREY);
  return picture;
}
let screen = null;
function screenOf() {
  if (screen) return screen;
  const picture = drawScreen(dotPicture(SCREEN.cols, SCREEN.rows), null), map = dotTexture(picture);
  return (screen = { picture, map, material: null, key: '' });
}
/** What the driver's screen shows (null: nothing); written only when it changes */
export function setDriverScreen(s) {
  if (!s && !screen) return;
  const own = screenOf(), key = s ? [s.ref, s.to, s.state, s.tone, s.stop, s.distance, s.rest].join('|') : '';
  if (key === own.key) return;
  own.key = key;
  upload(own.map, drawScreen(own.picture, s));
}
/** The driver's screen, `width` m wide, as a part of a cockpit (js/cockpit.js); all of them show the same picture */
export function driverScreenMesh(width) {
  const own = screenOf();
  own.material ||= matrixMaterial(own.map, SCREEN.cols, SCREEN.rows, SCREEN_GLOW);
  own.material.name = 'DriverScreen';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * SCREEN.rows) / SCREEN.cols).toNonIndexed(), own.material);
  mesh.name = 'DriverScreen';
  return mesh;
}
