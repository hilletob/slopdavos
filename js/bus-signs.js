import * as THREE from 'three/webgpu';
import { attribute, float, fract, fwidth, length, mix, smoothstep, step, texture, time, uv, vec2, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';

// js/bus-signs.js
// The LED displays of the VBD buses (js/vbd.js) and the driver's little screen (js/cockpit.js, fed by the line's job,
// js/side-income-jobs.js). Everything is a matrix of dots: a small picture with one texel a dot, written with the dot
// font below (no canvas, no fonts to load, the same in the tests), and one shader that draws each texel as a round
// diode close up and as an even glow from afar.
//
// A destination sign is SIGN.cols by SIGN.rows dots over the windscreen: the line's number on a field in the line's
// colour, the destination beside it in amber, as large as it fits (one line, or the place large over the stop). The same
// picture serves the side display behind the front door, and in the columns after it lies the number alone for the
// rear. One texture and one material a line and destination, shared by all the buses that show it (signMaterial), made
// when a bus first shows it: 30 KB each.

/** The dots: the front's (and the side's) picture, then the rear's columns */
export const SIGN = { cols: 176, rows: 32, rear: 64 };
const SHEET = SIGN.cols + SIGN.rear;
/** The driver's screen in dots */
export const SCREEN = { cols: 108, rows: 54 };

// --- The dot font: capitals 7 dots high --------------------------------------------------------------------------------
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
  '-': '000 000 000 111 000 000 000', '.': '0 0 0 0 0 0 1', ',': '00 00 00 00 00 01 10', ':': '0 0 1 0 0 1 0', '/': '00001 00001 00010 00100 01000 10000 10000',
  '+': '00000 00100 00100 11111 00100 00100 00000', "'": '1 1 0 0 0 0 0', ' ': '000 000 000 000 000 000 000'
};
const PLAIN = { É: 'E', È: 'E', Ê: 'E', À: 'A', Â: 'A', Ç: 'C', '’': "'", '–': '-' };
const letters = (text) => [...String(text).toUpperCase()].map((c) => (FONT[c] ? c : PLAIN[c] || ' '));

// A letter's dots at `k` times its size, the stairs of its slants rounded off (the scale2x / scale3x rule)
const glyphs = new Map();
function glyph(c, k) {
  const key = c + k;
  if (glyphs.has(key)) return glyphs.get(key);
  const rows = FONT[c].split(' ').map((r) => [...r].map(Number)), h = rows.length, w = rows[0].length;
  const at = (x, y) => (rows[y]?.[x] ?? 0);
  const out = { w: w * k, h: h * k, on: new Uint8Array(w * k * h * k) };
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
    const cx = Math.floor(x / k), cy = Math.floor(y / k), e = at(cx, cy);
    const sx = x % k === 0 ? -1 : x % k === k - 1 ? 1 : 0, sy = y % k === 0 ? -1 : y % k === k - 1 ? 1 : 0;
    let v = e;
    if (k > 1 && sx && sy) {
      // (a corner dot takes the neighbours' colour where the two beside it agree and the two opposite do not; a stem's
      // square end, as in D and B, stays square: only the step of a slant is taken off)
      const a = at(cx + sx, cy), b = at(cx, cy + sy);
      if (a === b && a !== at(cx - sx, cy) && b !== at(cx, cy - sy) && (a || at(cx + sx, cy - sy) || at(cx - sx, cy + sy))) v = a;
    }
    out.on[y * w * k + x] = v;
  }
  glyphs.set(key, out);
  return out;
}
/** The width of a text in dots at `k` times the font's size */
export function textWidth(text, k = 1) {
  let w = 0;
  for (const c of letters(text)) w += glyph(c, k).w + k;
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
    /** A text with its top left corner at (x, y); gives back the column after it */
    text(str, x, y, k, c) {
      for (const ch of letters(str)) {
        const g = glyph(ch, k);
        for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) set(x + i, y + j, c);
        x += g.w + k;
      }
      return x - k;
    }
  };
}

// --- What a sign says --------------------------------------------------------------------------------------------------
const AMBER = [255, 158, 22], WHITE = [255, 255, 255], INK = [0, 0, 0];
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const isWhite = (hex) => rgbOf(hex).every((v) => v > 230);
/** A line's colour as its diodes show it: the same hue, fuller, its brightest channel at a fixed level */
function vivid(hex) {
  const c = rgbOf(hex), top = Math.max(...c, 1);
  return c.map((v) => Math.round((v / top) ** 1.5 * (isWhite(hex) ? 200 : 148)));
}
/** The lines of a destination: 'Davos Glaris, Ortolfi' -> ['Glaris', 'Ortolfi'], 'Davos Wolfgang (Bus)' -> ['Wolfgang'] */
export const signLines = (to) => String(to).replace(/\s*\([^)]*\)\s*$/, '').replace(/^Davos (?=\S)/, '').split(/,\s*/).filter(Boolean).slice(0, 2);
/** What a bus shows off its line */
export const SERVICE = { ref: null, colour: '#FFFFFF', to: 'Dienstfahrt' };

/**
 * A sign's dots: { ref (the line; null: none), colour ('#rrggbb'), to }: the front's picture, and the number alone in the
 * rear's columns. Also gives back how it was set: { picture, size, lines, right } (`right`: the last column written)
 */
export function drawSign({ ref, colour, to }) {
  const picture = dotPicture(SHEET, SIGN.rows), R = SIGN.rows;
  let x0 = 4;
  if (ref) {
    const field = vivid(colour), ink = isWhite(colour) ? INK : WHITE, w = textWidth(ref, 3), number = (x, width) => {
      picture.fill(x, 1, width, R - 2, field);
      picture.text(ref, x + Math.round((width - w) / 2), Math.round((R - 21) / 2), 3, ink);
    };
    number(1, w + 8);
    number(SIGN.cols + 2, SIGN.rear - 3);
    x0 = w + 8 + 7;
  }
  const lines = signLines(to), room = SIGN.cols - 2 - x0;
  // (one line as large as it goes. Of two the place in the large letters, read from across a square, and its stop
  // small beneath it; where the place is too long for that, both in the middle size, the smallest only for a name
  // longer than any on the map)
  const fits = (l, k) => textWidth(l, k) <= room;
  let sizes = lines.map(() => 3);
  if (lines.length === 2 && fits(lines[0], 3) && fits(lines[1], 1)) sizes = [3, 1];
  else {
    let k = lines.length === 1 ? 3 : 2;
    while (k > 1 && !lines.every((l) => fits(l, k))) k--;
    sizes = lines.map(() => k);
  }
  const size = sizes[0], gap = 2, total = sizes.reduce((h, k) => h + 7 * k, 0) + (lines.length - 1) * gap;
  // (the block in the middle of the room it has)
  const x = x0 + Math.max(0, Math.round((room - Math.max(...lines.map((l, i) => textWidth(l, sizes[i])))) / 2));
  let right = 0, y = Math.round((R - total) / 2);
  lines.forEach((l, i) => {
    right = Math.max(right, picture.text(l, x, y, sizes[i], AMBER));
    y += 7 * sizes[i] + gap;
  });
  return { picture, size, lines, right };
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
 * anything (diodes), a dark pane between them. A vertex with uv.x < 0 is the housing round it. `signs`: the vertices
 * say in `pane` whether they bring their dark pane with them (1), or lie behind a pane of the bus (0, the windscreen):
 * then only the diodes' light is added to what is there, the glass and its reflections run on across the display.
 */
function matrixMaterial(map, cols, rows, glow, signs = false) {
  const m = new THREE.MeshBasicNodeMaterial();
  const at = uv(), cell = at.mul(vec2(cols, rows)), wide = fwidth(cell), blur = wide.x.max(wide.y);
  const dot = smoothstep(0.5, 0.36, length(fract(cell).sub(0.5)));
  // (a dot smaller than a pixel: its share of the pane, so that the sign keeps its brightness)
  const lit = mix(dot, float(0.72), smoothstep(0.3, 0.75, blur));
  const pane = vec3(0.0035, 0.0036, 0.004), diode = vec3(0.011, 0.0105, 0.0095);
  // (a little sharper than the pixels ask for: letters, not a surface)
  const night = smoothstep(0.5, 1.4, cityUniforms.uInteriorGlow), dimmed = mix(float(glow), float(glow * NIGHT_SHARE), night);
  const light = texture(map, at).bias(-0.8).rgb.mul(dimmed).mul(lit).add(diode.mul(lit).mul(night.mul(0.8).oneMinus()));
  const on = step(0, at.x);
  if (!signs) { m.colorNode = mix(vec3(0.004, 0.0042, 0.0046), light.add(pane), on); return m; }
  const own = attribute('pane', 'float');
  m.colorNode = mix(vec3(0.004, 0.0042, 0.0046), light.add(pane.mul(own)), on);
  m.opacityNode = own;
  // (added to what is behind it, or in its place)
  Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return m;
}

const SIGN_GLOW = 2.1, SCREEN_GLOW = 1.15, NIGHT_SHARE = 0.5;
const signs = new Map();
/** The material of a sign, one for each line and destination ({ ref, colour, to }) */
export function signMaterial(sign) {
  const key = `${sign.ref}|${signLines(sign.to).join('|')}`;
  let m = signs.get(key);
  if (!m) signs.set(key, m = matrixMaterial(dotTexture(drawSign(sign).picture), SHEET, SIGN.rows, SIGN_GLOW, true));
  m.name = `BusSign ${key}`;
  return m;
}

// --- The places on the bus ---------------------------------------------------------------------------------------------
/** Flat pieces of a model in one non-indexed geometry: quads given by their middle, their width and height axes */
function quads(list, extra = null) {
  const pos = [], nor = [], uvs = [], more = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (const q of list) {
    a.fromArray(q.across).multiplyScalar(q.w / 2);
    b.fromArray(q.up).normalize().multiplyScalar(q.h / 2);
    n.crossVectors(a, b).normalize();
    const [u0, v0, u1, v1] = q.uv || [-1, 0, -1, 0];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      p.fromArray(q.at).addScaledVector(a, i).addScaledVector(b, j).addScaledVector(n, q.lift || 0);
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
      uvs.push(i < 0 ? u0 : u1, j < 0 ? v0 : v1);
      if (extra) more.push(...q[extra]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(more, list[0][extra].length));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

// Measured on the Citaro model (js/vbd.js loadCitaro: z from -6 at the back to +6, its right side at -x): the top of
// the windscreen leans back from z 5.799 at 2.5 m to 5.691 at 2.9 m, where the roof's edge begins; the dark panel behind the front door lies at x
// -1.233; the rear window at z -5.963. The front's lies in the plane of the windscreen's black pane, which reaches from
// pillar to pillar (js/vbd.js createCitaroMaterial), with no housing of its own; the others in theirs, in a black frame.
const FRONT = { y0: 2.5, z0: 5.7985, y1: 2.85, z1: 5.7045 }, SIDE = { x: -1.233, y: 2.44, z: 3.15, w: 1.36 }, REAR = { x: 0.52, y: 2.56, z: -5.962, w: 0.62 };
const LIFT = 0.012, RIM = 0.024, F = SIGN.cols / SHEET, RATIO = SIGN.rows / SIGN.cols;
const panel = (at, across, up, w, uvs, framed = true) => {
  const h = w * (uvs[2] - uvs[0] < F * 0.99 ? SIGN.rows / (SIGN.rear - 1) : RATIO);
  if (!framed) return [{ at, across, up, w, h, lift: LIFT / 2, uv: uvs, pane: [0] }];
  return [{ at, across, up, w: w + 2 * RIM, h: h + 2 * RIM, lift: LIFT, pane: [1] }, { at, across, up, w, h, lift: LIFT + 0.003, uv: uvs, pane: [1] }];
};
/** The signs of a bus as one geometry: `front` (over the windscreen, and behind the front door), `rear`; `shift`: how
 *  far the car's geometry was moved along z from the 12 m model's (the two cars of an articulated bus) */
export function signGeometry({ front = true, rear = true, shift = 0 } = {}) {
  const list = [];
  if (front) {
    const up = [0, FRONT.y1 - FRONT.y0, FRONT.z1 - FRONT.z0];
    list.push(...panel([0, (FRONT.y0 + FRONT.y1) / 2, (FRONT.z0 + FRONT.z1) / 2], [1, 0, 0], up, 1.96, [0, 0, F, 1], false));
    list.push(...panel([SIDE.x, SIDE.y, SIDE.z], [0, 0, 1], [0, 1, 0], SIDE.w, [0, 0, F, 1]));
  }
  if (rear) list.push(...panel([REAR.x, REAR.y, REAR.z], [-1, 0, 0], [0, 1, 0.02], REAR.w, [(SIGN.cols + 1) / SHEET, 0, 1, 1]));
  return quads(list, 'pane').translate(0, 0, shift);
}

// The hazard lamps (blinking) and the open front door (a look into the lit saloon), on one unlit material: `lamp` is a
// colour and whether it blinks
const AMBER_LAMP = [2.6, 0.95, 0.04, 1];
/** The hazard lamps at the corners of a bus (or of one of an articulated bus's cars) */
export function hazardGeometry({ front = true, rear = true, shift = 0 } = {}) {
  const list = [];
  for (const sx of [-1, 1]) {
    if (front) {
      list.push({ at: [sx * 0.98, 1.0, 5.983], across: [1, 0, 0], up: [0, 1, 0], w: 0.16, h: 0.05, lift: LIFT, lamp: AMBER_LAMP });
      list.push({ at: [sx * 1.263, 0.92, 3.98], across: [0, 0, -sx], up: [0, 1, 0], w: 0.12, h: 0.06, lift: LIFT, lamp: AMBER_LAMP });
    }
    if (rear) list.push({ at: [sx * 1.0, 1.2, -5.985], across: [-1, 0, 0], up: [0, 1, 0], w: 0.12, h: 0.24, lift: LIFT, lamp: AMBER_LAMP });
  }
  return quads(list, 'lamp').translate(0, 0, shift);
}
/** The open front door: its two leaves folded in at the sides, the saloon behind it (the floor, the far side with its
 *  windows and seats, the light along the ceiling), the driver's screen, the yellow handrails and the step's edge */
export function doorGeometry({ shift = 0 } = {}) {
  const x = -1.264, z = 4.76, list = [], RAIL = [0.62, 0.42, 0.02], GLASS = [0.022, 0.027, 0.034];
  const piece = (dz, y0, y1, w, lamp, lift) => list.push({ at: [x, (y0 + y1) / 2, z + dz], across: [0, 0, 1], up: [0, 1, 0], w, h: y1 - y0, lift, lamp: [...lamp, 0] });
  piece(0, 0.35, 2.69, 1.34, [0.012, 0.0125, 0.0135], 0.006);
  piece(0, 0.42, 0.72, 1.24, [0.05, 0.052, 0.056], 0.009);
  piece(0, 0.72, 1.3, 1.24, [0.1, 0.1, 0.096], 0.009);
  piece(0, 1.3, 2.12, 1.24, [0.13, 0.165, 0.2], 0.009);
  piece(0, 2.12, 2.64, 1.24, [0.24, 0.235, 0.215], 0.009);
  piece(-0.12, 2.36, 2.45, 0.96, [1.0, 0.96, 0.84], 0.0105);
  for (const dz of [-0.3, 0.1]) { piece(dz, 0.72, 1.62, 0.3, [0.022, 0.05, 0.15], 0.0105); piece(dz, 1.62, 1.7, 0.3, RAIL, 0.0105); }
  piece(0.4, 0.42, 1.95, 0.3, [0.035, 0.037, 0.041], 0.012);
  piece(0, 0.37, 0.42, 1.24, [0.7, 0.47, 0.02], 0.0105);
  for (const side of [-1, 1]) {
    piece(side * 0.56, 0.42, 2.64, 0.13, GLASS, 0.0135);
    piece(side * 0.47, 0.5, 2.3, 0.03, RAIL, 0.015);
  }
  return quads(list, 'lamp').translate(0, 0, shift);
}
export function lampMaterial() {
  const m = new THREE.MeshBasicNodeMaterial();
  const lamp = attribute('lamp', 'vec4'), on = step(0.5, fract(time.mul(1.4)));
  m.colorNode = lamp.xyz.mul(mix(float(1), on.mul(0.94).add(0.06), lamp.w));
  m.name = 'BusLamps';
  return m;
}

// --- The driver's screen -----------------------------------------------------------------------------------------------
/** The driver's screen: { ref, colour, to, state, tone ('stop' | 'open' | null), stop, distance, rest } into its dots */
export function drawScreen(picture, s) {
  const { cols, rows } = picture, GREY = [120, 132, 150];
  picture.fill(0, 0, cols, rows, [4, 9, 16]);
  if (!s) return picture;
  const white = isWhite(s.colour), w = textWidth(s.ref, 2);
  picture.fill(2, 2, w + 6, 18, vivid(s.colour));
  picture.text(s.ref, 5, 4, 2, white ? INK : WHITE);
  const fit = (text, room, k) => { let t = String(text); while (t.length > 1 && textWidth(t, k) > room) t = t.slice(0, -1).trimEnd(); return t; };
  signLines(s.to).forEach((l, i, all) => picture.text(fit(l, cols - w - 14, 1), w + 12, all.length === 1 ? 7 : 2 + i * 10, 1, AMBER));
  picture.fill(0, 21, cols, 1, [40, 52, 70]);
  const tone = s.tone === 'open' ? [70, 220, 110] : s.tone === 'stop' ? AMBER : GREY;
  picture.text(fit(s.state, cols - 4, 1), 2, 23, 1, tone);
  const big = textWidth(s.stop, 2) <= cols - 4 ? 2 : 1;
  picture.text(fit(s.stop, cols - 4, big), 2, big === 2 ? 31 : 34, big, WHITE);
  picture.text(s.distance || '', 2, rows - 8, 1, WHITE);
  picture.text(s.rest || '', cols - 2 - textWidth(s.rest || '', 1), rows - 8, 1, GREY);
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
