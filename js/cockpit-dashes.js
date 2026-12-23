import * as THREE from 'three/webgpu';
import { t3Angle } from './cockpit-specs.js';

// js/cockpit-dashes.js
// The dashboards of js/cockpit.js, one a kind of vehicle, each after photographs of the real thing: the compact car's two
// screens in one dark band, the estate's display with the free-standing screen, the taxi's, the sports car's bent display, the
// coupé's round tubes, the electric van's shelf with a number for a speedometer, the line bus's desk curved round its driver,
// the lorry's angled panel, the ambulance's van, the groomer's armrest, the train's desk, the helicopter's displays, the
// quad's and the bikes' little screens. No maker's badge is on any of them.
//
//   DASHES[look](d)    draws the dash of a cabin whose cockpit names that `look` (js/cockpit-specs.js); buildCabin() has drawn the
//                      cabin round it. `d`: the pen `S` (js/cockpit.js Sculpt), the cockpit `c`, its pod `P` in the frame `F`
//                      (x to the driver's right, y up the face, z towards the eye), its scale `k`, the seat `ex, ey, ez`,
//                      the list of moving `parts`, and the kit (dial, needle, readout, faceFrame, LAMP, speedMax).
//   t3Binnacle(d)      the VW T3's instruments (its board and shelf: js/cockpit.js).
//   heliPanel, tftPod, bikeDisplay   the same for the cockpits without a cabin.
//
// What is seen at rest lies between the bonnet and some 38° under the line of sight: the hood over the instruments, the
// screens, the vents and the trim strip under the dash's edge. A phone held upright sees no wider than the pod: the
// speed stands within it everywhere. Displays shine by themselves (LAMP.ALWAYS), dials and keys with the lights on
// (LAMP.BACKLIGHT). Everything is on the cockpits' one material and, needles and numbers aside, in one mesh.

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** A colour of a display (it shines two and a half times as bright as it is painted): deeper, or red and blue turn pale */
const lit = (hex, f = 0.42) => { const c = new THREE.Color(hex); return [c.r * f, c.g * f, c.b * f]; };

const BLACK = 0x15161a, GLOSS = 0x08090b, KEY = 0x24262b, ALU = 0x7f848a, CHROME = 0x9a9fa5, GRAPHITE = 0x55595f;
const INK = 0x04070c, WHITE = 0xd9e2ea, DIM = 0x4d5a66, TEAL = 0x2aa39b, BLUE = 0x2b6fd0, GREEN = 0x3fae58, AMBER = 0xd98a18, RED = 0xd8261c;
const LED = lit(0x3fd884, 0.55);
const TELL = { green: 0x0c3a12, blue: 0x0b1f4e, amber: 0x4a2a04, red: 0x4a0a08 };

// --- Shapes -------------------------------------------------------------------------------------------------------------------
/** A rectangle's outline with rounded corners about (x, y), counter-clockwise */
export function rounded(x, y, w, h, r, n = 4) {
  const out = [], q = Math.min(r, w / 2, h / 2);
  for (const [cx, cy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; out.push([x + cx * (w / 2 - q) + Math.cos(t) * q, y + cy * (h / 2 - q) + Math.sin(t) * q]); }
  }
  return out;
}
/** A plate with rounded corners standing `d` out of the frame's face at height z: its rim and its front */
function plate(S, x, y, w, h, d, z, colour, { r = 0.008, lamp = 0, n = 3 } = {}) {
  const o = rounded(x, y, w, h, r, n), i = rounded(x, y, w - d * 0.3, h - d * 0.3, r, n);
  S.skin([o.map(([u, v]) => [u, v, z]), o.map(([u, v]) => [u, v, z + d * 0.85]), i.map(([u, v]) => [u, v, z + d])], colour, { closed: true });
  return S.poly(i, z + d, colour, lamp);
}
/** The hood round an instrument panel w by h: a tunnel towards the driver, further out above than below, rounded, `back` deep
 *  (`outline(e)`: another shape than the rounded one, `e` wider all round) */
function hood(d, w, h, { x = 0, y = 0, r = 0.03, wall = 0.012, over = 0.07, under = 0.018, back = 0.14, inner = 0x17181b, colour = d.t.pad, outline = null } = {}) {
  const n = 6, out = (e, z) => (outline ? outline(e) : rounded(x, y, w + 2 * e, h + 2 * e, r + e, n)).map(([u, v]) => [u, v, z(v)]);
  const reach = (v) => mix(under, over, smooth(v, y - h * 0.5, y + h * 0.5));
  { const o = out(0.007, () => 0), c = [x, y]; for (let i = 0; i < o.length; i++) d.S.poly([c, o[i], o[(i + 1) % o.length]], -0.0006, inner); } // (behind the panel: no gap round it)
  d.S.skin([out(0, () => 0), out(0.001, (v) => reach(v) * 0.6), out(0.002, reach)], inner, { closed: true, flip: true });
  d.S.skin([out(0.0004, (v) => reach(v) - 0.003), out(wall * 0.5, (v) => reach(v) + 0.004), out(wall, (v) => reach(v) - 0.004)], colour, { closed: true, flip: true });
  d.S.skin([out(wall, (v) => reach(v) - 0.004), out(wall + 0.004, () => -back * 0.4), out(wall + 0.008, () => -back)], colour, { closed: true, flip: true });
}
/**
 * The board itself, from the windscreen's foot over its crest and down its face to the floor, swept from door to door.
 *   crest(x), edge(x)   the height of its top and how far ahead its near edge lies; `foot` [z, y] at the windscreen
 *   bands  [[dz, dy, colour], ...] down the face from the lip: each a strip of its own, dz ahead (+) and dy down (-) of the lip
 */
function board(d, { x0 = d.W + 0.06, x1 = -d.W - 0.06, n = 28, crest, edge, foot, lip = 0.022, bands, pad = d.t.pad, low = d.c.floor, lower = d.t.dash }) {
  const xs = span(x0, x1, n), S = d.S;
  const top = (x) => {
    const y = crest(x), z = edge(x), [fz, fy] = typeof foot === 'function' ? foot(x) : foot, back = Math.max(z + 0.05, mix(z, fz, 0.45));
    return [[x, fy, fz], [x, mix(fy, y, 0.75), mix(fz, back, 0.55)], [x, y, back], [x, y - 0.001, z + 0.03], [x, y - lip * 0.25, z + 0.008], [x, y - lip * 0.62, z], [x, y - lip, z + 0.003]];
  };
  S.skin(xs.map(top), pad);
  let from = [0.003, -lip];
  for (const [dz, dy, colour] of [...bands, [0.16, null, lower]]) {
    const a = from, to = [dz, dy];
    S.skin(xs.map((x) => { const y = crest(x), z = edge(x), y1 = to[1] === null ? low : y + to[1]; return [[x, y + a[1], z + a[0]], [x, mix(y + a[1], y1, 0.5), z + mix(a[0], to[0], 0.5)], [x, y1, z + to[0]]]; }), colour);
    from = to;
  }
}
/** An air vent w by h with `n` slats (`up`: standing ones), framed in `trim` */
function vent(S, x, y, w, h, z, { n = 3, up = false, trim = null, r = 0.007 } = {}) {
  if (trim !== null) S.poly(rounded(x, y, w + 0.006, h + 0.006, r + 0.003), z + 0.0008, trim);
  S.poly(rounded(x, y, w, h, r), z + 0.0016, 0x060708);
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n - 0.5);
    if (up) S.box(0.0035, h * 0.94, 0.008, x + t * w * 0.94, y, z + 0.004, 0x2a2c31); else S.box(w * 0.96, 0.0032, 0.008, x, y + t * h * 0.94, z + 0.004, 0x2a2c31, { rx: 0.25 });
  }
  return S.box(0.008, h * 0.5, 0.012, x, y, z + 0.005, BLACK);
}
/** A round one: its ring, the slats, the boss in the middle */
function roundVent(S, x, y, r, z, trim = ALU, slats = 3) {
  S.add(new THREE.CylinderGeometry(r + 0.004, r + 0.006, 0.03, 24, 1, true).rotateX(Math.PI / 2).translate(x, y, z - 0.004), 0x1c1e22);
  S.arc(x, y, r - 0.001, r + 0.0035, 0, Math.PI * 2, z + 0.0108, trim).disc(x, y, r, z + 0.0014, 0x060708, 0, 24);
  for (let i = 0; i < slats; i++) { const v = ((i + 0.5) / slats - 0.5) * 1.7 * r; S.box(2 * Math.sqrt(Math.max(0, r * r - v * v)), 0.004, 0.008, x, y + v, z + 0.008, 0x2a2c31, { rx: 0.3 }); }
  return S.add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, 0.012, 12).rotateX(Math.PI / 2).translate(x, y, z + 0.012), BLACK);
}
/** A row of `n` keys from x on, `w` by `h` each; `marks`: a colour a key for its lit symbol (null: none), `caps` the keys' own */
function keys(d, x, y, n, w, h, gap, z, { marks = [], caps = [], cols = n, colour = KEY, lamp = d.LAMP.BACKLIGHT } = {}) {
  for (let i = 0; i < n; i++) {
    const u = x + (i % cols) * (w + gap), v = y - Math.floor(i / cols) * (h + gap), m = marks[i % (marks.length || 1)];
    d.S.box(w, h, 0.006, u, v, z + 0.003, caps[i] ?? colour);
    if (m) { const e = Math.min(w * 0.2, 0.0055), f = Math.min(h * 0.12, 0.0022); d.S.poly([[u - e, v - f], [u + e, v - f], [u + e, v + f], [u - e, v + f]], z + 0.0065, m === WHITE ? 0xa3acb4 : m, lamp); }
  }
}
function knob(S, x, y, r, z, colour = BLACK, ring = ALU) {
  S.arc(x, y, r, r + 0.003, 0, Math.PI * 2, z + 0.001, ring, 0, 20);
  return S.add(new THREE.CylinderGeometry(r * 0.86, r, 0.016, 18).rotateX(Math.PI / 2).translate(x, y, z + 0.008), colour).box(0.0025, r * 0.7, 0.001, x, y + r * 0.4, z + 0.0165, WHITE);
}

// --- What the displays show -------------------------------------------------------------------------------------------------------
/** A display's glass with its black surround; its picture is drawn over it, in LAMP.ALWAYS */
function glass(d, x, y, w, h, z, { r = 0.006, rim = 0.006, surround = GLOSS, ink = INK } = {}) {
  d.S.poly(rounded(x, y, w + 2 * rim, h + 2 * rim, r + rim), z, surround);
  return d.S.poly(rounded(x, y, w, h, r), z + 0.0006, ink, d.LAMP.ALWAYS);
}
/** The valley on the navigation: the road along the Landwasser, the lake, the side valleys, the line to follow and where one is */
function map(d, x, y, w, h, z, { bar = true } = {}) {
  const S = d.S, A = d.LAMP.ALWAYS, at = ([u, v]) => [x + (u - 0.5) * w, y + (v - 0.5) * h];
  const way = (pts, s, colour, dz = 0) => { for (let i = 1; i < pts.length; i++) { const [p, q] = [at(pts[i - 1]), at(pts[i])]; S.line(p[0], p[1], q[0], q[1], s, z + 0.0004 + dz, colour, A); } };
  S.poly(rounded(x, y, w, h, 0.005), z + 0.0002, 0x0b1d1c, A);
  S.poly([[0.72, 0.72], [0.8, 0.7], [0.86, 0.8], [0.84, 0.92], [0.77, 0.9]].map(at), z + 0.0004, 0x174a72, A);
  way([[0.04, 0.12], [0.24, 0.3], [0.45, 0.42], [0.62, 0.6], [0.72, 0.72]], 0.0022, 0x174a72);
  for (const p of [[[0.45, 0.42], [0.62, 0.3], [0.9, 0.16]], [[0.62, 0.6], [0.8, 0.52], [0.96, 0.5]], [[0.24, 0.3], [0.34, 0.12]], [[0.45, 0.42], [0.3, 0.62], [0.16, 0.74]], [[0.52, 0.5], [0.44, 0.72], [0.3, 0.86]], [[0.1, 0.44], [0.3, 0.62], [0.5, 0.86]]]) way(p, 0.0014, 0x31544d);
  way([[0.02, 0.2], [0.22, 0.37], [0.44, 0.49], [0.6, 0.67], [0.7, 0.86], [0.74, 0.98]], 0.0036, 0x7b8a86, 0.0002);
  way([[0.22, 0.37], [0.44, 0.49], [0.6, 0.67], [0.7, 0.86]], 0.0028, 0x2f86ff, 0.0004);
  S.poly([[0.415, 0.44], [0.45, 0.47], [0.475, 0.42], [0.47, 0.55]].map(at), z + 0.001, WHITE, A);
  if (bar) { S.poly([[0.03, 0.74], [0.3, 0.74], [0.3, 0.95], [0.03, 0.95]].map(at), z + 0.001, 0x0e3a2a, A); S.text('300', ...at([0.2, 0.845]), h * 0.09, z + 0.0014, WHITE, A); const a = at([0.075, 0.79]), b = at([0.075, 0.87]); S.line(...a, ...b, 0.0022, z + 0.0014, WHITE, A).poly([[b[0] - 0.0045, b[1]], [b[0] + 0.0045, b[1]], [b[0], b[1] + 0.0065]], z + 0.0014, WHITE, A); }
}
/** A home screen: coloured tiles in rows */
function tiles(d, x, y, w, h, z, cols, rows, colours) {
  const tw = w / cols, th = h / rows, s = Math.min(tw, th) * 0.5;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const u = x + (q + 0.5 - cols / 2) * tw, v = y - (r + 0.5 - rows / 2) * th;
    d.S.poly(rounded(u, v + s * 0.16, s, s, s * 0.24, 2), z + 0.0004, lit(colours[(r * cols + q) % colours.length]), d.LAMP.ALWAYS).line(u - s * 0.4, v - s * 0.62, u + s * 0.4, v - s * 0.62, s * 0.1, z + 0.0004, DIM, d.LAMP.ALWAYS);
  }
}
/** Lines of writing too small to read, `n` from (x, y) down */
function lines(d, x, y, w, n, step, z, colour = DIM, s = 0.0022) {
  for (let i = 0; i < n; i++) d.S.line(x, y - i * step, x + w * [1, 0.7, 0.86, 0.55][i % 4], y - i * step, s, z, colour, d.LAMP.ALWAYS);
}
/** The indicators' arrows, the high beam and the lights, about (x, y) in the pod's frame */
export function tellTales(d, { x = 0, y = d.P.height / 2 - 0.02 * d.k, gap = 0.018, below = true } = {}) {
  const { S, k, LAMP } = d, g = gap;
  for (const [sx, id] of [[-1, LAMP.LEFT], [1, LAMP.RIGHT]]) {
    const tip = [[sx * (g + 0.012), 0], [sx * g, sx * 0.009], [sx * g, -sx * 0.009]], bar = [[sx * (g - 0.009), -0.004], [sx * (g + 0.001), -0.004], [sx * (g + 0.001), 0.004], [sx * (g - 0.009), 0.004]];
    for (const p of [tip.reverse(), sx > 0 ? bar : bar.reverse()]) S.poly(p.map(([u, v]) => [x + u * k, y + v * k]), 0.0022, TELL.green, id);
  }
  const at = below ? [[0, -0.02], [0, -0.036]] : [[-(g + 0.024), 0], [g + 0.024, 0]];
  S.disc(x + at[0][0] * k, y + at[0][1] * k, 0.0055 * k, 0.0022, TELL.blue, LAMP.HIGH_BEAM, 12).disc(x + at[1][0] * k, y + at[1][1] * k, 0.0045 * k, 0.0022, TELL.green, LAMP.LIGHTS, 12);
}

// --- Instruments -------------------------------------------------------------------------------------------------------------------
/** A dial with its needle, at (cx, cy) in the pod's frame; `m` its kind (js/cockpit.js dial) and skin */
function gauge(d, cx, cy, r, m, reach = 0.9, ring = 0) {
  const angle = d.dial(d.S, cx, cy, r, m, d.speedMax);
  if (angle) d.parts.push({ geometry: d.needle(r, reach, m.skin?.needle, ring), position: new THREE.Vector3(cx, cy, 0.005 + (m.skin?.lift || 0)).applyMatrix4(d.F).toArray(), tilt: d.P.tilt, angle });
}
/** A number, `h` high, centred on (x, y) in the frame `F` (tilted by `tilt`, turned by `yaw`) */
function number(d, x, y, h, text, { colour = lit(WHITE, 0.55), slots = 3, z = 0.003, F = d.F, tilt = d.P.tilt, yaw = 0 } = {}) {
  d.parts.push({ ...d.readout({ h, slots, colour, text }), position: new THREE.Vector3(x, y, z).applyMatrix4(F).toArray(), tilt, yaw: -yaw });
}
const kmh = (st) => Math.round(st.kmh);
/** The time of the game's day, as number() */
function clock(d, x, y, h, o = {}) {
  const { F = d.F, tilt = d.P.tilt, yaw = 0, z = 0.003, colour = lit(WHITE, 0.5) } = o;
  d.parts.push({ ...d.readout({ h, slots: 5, colour, text: (st) => st.minute, show: (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }), position: new THREE.Vector3(x, y, z).applyMatrix4(F).toArray(), tilt, yaw: -yaw });
}
/** A hand that stands still (a tank, a pressure): the small gauges of the working vehicles */
function small(d, x, y, r, level, z = 0.0012, face = GLOSS) {
  const { S, LAMP } = d;
  S.arc(x, y, r, r + 0.0018, 0, Math.PI * 2, z, GRAPHITE, 0, 18).disc(x, y, r, z, face, 0, 18);
  for (let i = 0; i <= 6; i++) { const a = 2 - (i / 6) * 4, u = [x - Math.sin(a) * r, y + Math.cos(a) * r]; S.line(mix(x, u[0], 0.72), mix(y, u[1], 0.72), mix(x, u[0], 0.94), mix(y, u[1], 0.94), i % 3 ? 0.0009 : 0.0015, z + 0.0006, i ? 0xe9e7df : RED, LAMP.BACKLIGHT); }
  const a = 2 - level * 4;
  S.line(x, y, x - Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82, 0.0014, z + 0.001, 0xff4a12, LAMP.BACKLIGHT).disc(x, y, r * 0.14, z + 0.0014, BLACK, 0, 10);
}
/** The two round dials and the number between them on a dark display: how the present-day cars show it */
function digital(d, w, h, { ring = TEAL, needle = 0xff3a14, r = Math.min(0.056 * d.k, h * 0.43), at = w * 0.31, gear = 'D', rpm = 7, red = 6 } = {}) {
  const { S, k, LAMP } = d, skin = { lamp: LAMP.ALWAYS, ring, face: 0x0a1119, figure: 0x9fb0bd, needle: lit(needle), slim: true };
  glass(d, 0, 0, w, h, 0.0004, { r: 0.012 * k });
  gauge(d, -at, 0, r, { kind: 'rpm', max: rpm, red, skin }, 0.92, r * 0.34);
  gauge(d, at, 0, r, { kind: 'speed', skin }, 0.92, r * 0.34);
  number(d, 0, 0.004 * k, 0.026 * k, kmh);
  S.text('km/h', 0, -0.019 * k, 0.0075 * k, 0.0016, DIM, LAMP.ALWAYS).text(gear, 0, -h / 2 + 0.017 * k, 0.012 * k, 0.0016, ring, LAMP.ALWAYS);
  tellTales(d, { y: h / 2 - 0.013 * k, below: false, gap: 0.014 });
}
/** The screen in the middle of the dash, w by h, at the vehicle's (x, y, z), turned by `yaw` to the left (to the driver, for what stands at the right hand); back: its frame */
function screen(d, x, y, z, w, h, { tilt = 0.16, yaw = 0, thick = 0.012, rim = 0.007, colour = GLOSS, r = 0.01 } = {}) {
  const F = new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, z).multiply(d.faceFrame(0, 0, 0, tilt));
  d.S.frame(F);
  plate(d.S, 0, 0, w + 2 * rim, h + 2 * rim, thick, -thick, colour, { r: r + rim * 0.6 });
  glass(d, 0, 0, w, h, 0.0004, { rim: 0, r });
  return F;
}
/** Draw `fn` on an upright face at the vehicle's (x, y, z), leaning back by `tilt`, turned to the left by `yaw`: +x there is the driver's right */
function on(d, x, y, z, tilt, fn, yaw = 0) {
  d.S.frame(new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, z).multiply(d.faceFrame(0, 0, 0, tilt)));
  fn(d.S);
  d.S.frame();
}

// --- The passenger cars ----------------------------------------------------------------------------------------------------------------
/** The board of a car: its crest at the windscreen's foot, a little arch over the driver's instruments, falling away to the doors */
function carBoard(d, { bands, drop = 0.02, arch = 0.012, bow = 0.05, pad = d.t.pad }) {
  const { c, W, ex, ey, D } = d, y0 = Math.max(D.top + 0.03, Math.min(c.screen.y0, ey - 0.262)) - drop;
  const crest = (x) => y0 + arch * (1 - smooth(Math.abs(x - ex), 0.16, 0.34)) - 0.012 * smooth(Math.abs(x), W * 0.7, W);
  const edge = (x) => D.edge + 0.015 - bow * smooth(Math.abs(x), W * 0.55, W);
  board(d, { crest, edge, foot: [D.front, c.screen.y0 + 0.004], bands, pad });
  return { y0, crest, edge };
}
/** What all of them have on the way down: the stalks' and the lights' switch, the glovebox, the console between the seats */
function carLower(d, y, z, trim = GRAPHITE) {
  const { S, ex, t } = d;
  on(d, -ex, y - 0.17, z + 0.05, -0.3, () => { plate(S, 0, 0, 0.42, 0.15, 0.008, 0, t.panel, { r: 0.02 }); S.box(0.07, 0.012, 0.006, 0, 0.05, 0.01, trim); });
}
/** The compact: one dark band of glass from the instruments across to the screen, a pale strip, the slim vents under it */
function hatch(d) {
  const { S, P, k, D, ex } = d;
  const b = carBoard(d, { bands: [[0.018, -0.05, d.t.dash], [0.004, -0.058, ALU], [0.004, -0.082, 0x8b9097], [0.03, -0.09, BLACK], [0.03, -0.112, BLACK]], arch: 0.02 });
  S.frame(d.F);
  hood(d, P.width - 0.03 * k, P.height - 0.03 * k, { r: 0.022 * k, over: 0.05 * k, back: 0.16 });
  digital(d, P.width - 0.034 * k, P.height - 0.034 * k, { ring: 0x2f7fd8 });
  S.frame();
  // (the light's keys to the left of the instruments, in the same dark glass)
  on(d, ex + 0.262, b.crest(ex + 0.262) + 0.012, D.edge + 0.03, 0.75, () => { plate(S, 0, 0, 0.092, 0.05, 0.03, -0.024, GLOSS, { r: 0.008 }); keys(d, -0.021, 0.009, 4, 0.034, 0.014, 0.008, 0.006, { cols: 2, marks: [WHITE], colour: BLACK }); });
  screen(d, 0.045, b.y0 + 0.022, D.edge + 0.008, 0.245, 0.142, { tilt: 0.16, yaw: 0.1 });
  map(d, 0, 0.007, 0.245, 0.128, 0.0012);
  for (let i = 0; i < 6; i++) S.disc(-0.09 + i * 0.036, -0.0635, 0.0036, 0.0016, i === 2 ? RED : DIM, d.LAMP.ALWAYS, 8);
  S.frame();
  for (const x of [0.06, -0.09, -0.36, -0.52, ex + 0.26]) on(d, x, b.y0 - 0.1, D.edge + 0.044, 0, () => vent(S, 0, 0, 0.13, 0.018, 0, { n: 2, r: 0.003 }));
  carLower(d, b.y0, D.edge);
}
/** The estate: the same display under a low arch, the screen standing free over a ledge, the strip that shines, the keys under it */
function estate(d) {
  const { S, P, k, D, ex, LAMP } = d;
  const b = carBoard(d, { bands: [[0.03, -0.045, d.t.dash], [0.0, -0.053, d.t.pad], [-0.012, -0.066, ALU], [-0.012, -0.071, GLOSS], [0.02, -0.085, BLACK], [0.03, -0.12, d.t.dash]], bow: 0.03, arch: 0.016 });
  S.tube([d.W, b.y0 - 0.0705, D.edge + 0.002], [ex + 0.2, b.y0 - 0.0705, D.edge + 0.002], 0.0022, 0x1c4a70, 4, LAMP.BACKLIGHT).tube([ex - 0.2, b.y0 - 0.0705, D.edge + 0.002], [-d.W, b.y0 - 0.0705, D.edge + 0.002], 0.0022, 0x1c4a70, 4, LAMP.BACKLIGHT);
  S.frame(d.F);
  hood(d, P.width - 0.02 * k, P.height - 0.025 * k, { r: 0.045 * k, over: 0.065 * k, back: 0.15 });
  digital(d, P.width - 0.026 * k, P.height - 0.03 * k, { ring: 0x9fb3bf });
  S.frame();
  screen(d, 0.02, b.y0 + 0.028, D.edge + 0.012, 0.236, 0.136, { tilt: 0.12, yaw: 0.06 });
  if (d.police) dispatch(d); else { tiles(d, 0, 0.008, 0.216, 0.1, 0.0012, 5, 2, [0x3b7dd8, 0x7a4bc4, 0x2f9e6b, 0xc0562a, 0x2a7f96, 0x8a8f95, 0xb03a5a, 0x3f8f3a]); lines(d, -0.1, 0.0615, 0.2, 1, 0, 0.0014); }
  S.frame();
  on(d, 0.02, b.y0 - 0.098, D.edge + 0.016, 0.1, () => { keys(d, -0.105, 0.007, 7, 0.031, 0.011, 0.004, 0, { marks: [WHITE], caps: [, , , 0x7e1714] }); });
  for (const x of [0.085, -0.045]) on(d, x, b.y0 - 0.127, D.edge + 0.03, 0, () => vent(S, 0, 0, 0.12, 0.026, 0, { n: 3 }));
  for (const x of [d.W - 0.09, -d.W + 0.09]) on(d, x, b.y0 - 0.04, D.edge - 0.015, 0.1, () => vent(S, 0, 0, 0.13, 0.036, 0, { n: 4, trim: ALU }));
  carLower(d, b.y0, D.edge);
}
/** The patrol car's screen: the call, the units on the map */
function dispatch(d) {
  const { S, LAMP } = d;
  map(d, 0.05, -0.006, 0.13, 0.116, 0.0012, { bar: false });
  S.poly(rounded(0, 0.06, 0.236, 0.016, 0.003), 0.0014, 0x12488f, LAMP.ALWAYS).text('117', -0.095, 0.06, 0.009, 0.002, WHITE, LAMP.ALWAYS);
  lines(d, -0.108, 0.036, 0.075, 6, 0.0135, 0.0014, 0x7c8d9c);
  S.poly(rounded(-0.068, -0.053, 0.08, 0.017, 0.003), 0.0014, 0x1c6b3a, LAMP.ALWAYS);
}
/** The SUV: the big screen high up, the board clad in cloth, standing vents beside the instruments, three knobs under the middle */
function suv(d) {
  const { S, P, k, D, ex, LAMP } = d;
  const b = carBoard(d, { bands: [[0.026, -0.05, 0x666b74], [0.012, -0.056, ALU], [0.0, -0.064, d.t.pad], [0.03, -0.09, d.t.dash], [0.03, -0.118, BLACK]], bow: 0.02, arch: 0.02 });
  S.frame(d.F);
  hood(d, P.width - 0.03 * k, P.height - 0.02 * k, { r: 0.03 * k, wall: 0.018 * k, over: 0.06 * k, back: 0.15 });
  digital(d, P.width - 0.036 * k, P.height - 0.025 * k, { ring: 0x6a7f96, needle: 0xe8edf2 });
  S.frame();
  screen(d, 0.015, b.y0 + 0.03, D.edge + 0.01, 0.268, 0.162, { tilt: 0.12, yaw: 0.05 });
  map(d, 0.045, 0.006, 0.172, 0.14, 0.0012);
  S.poly(rounded(-0.09, 0.006, 0.076, 0.14, 0.005), 0.0014, 0x0f1220, LAMP.ALWAYS);
  for (let i = 0; i < 3; i++) S.poly(rounded(-0.09, 0.05 - i * 0.044, 0.066, 0.036, 0.004), 0.0018, [0x1c2140, 0x15303c, 0x1c2140][i], LAMP.ALWAYS).line(-0.115, 0.054 - i * 0.044, -0.075, 0.054 - i * 0.044, 0.003, 0.0024, WHITE, LAMP.ALWAYS).line(-0.115, 0.044 - i * 0.044, -0.085, 0.044 - i * 0.044, 0.0022, 0.0024, DIM, LAMP.ALWAYS);
  S.frame();
  for (const [x, z] of [[ex + 0.235, 0.012], [-d.W + 0.1, -0.004]]) for (const e of [-0.026, 0.026]) on(d, x + e, b.y0 - 0.046, D.edge + z, 0.05, () => vent(S, 0, 0, 0.026, 0.074, 0, { n: 1, up: true, trim: ALU, r: 0.012 }));
  for (const x of [0.085, -0.055]) on(d, x, b.y0 - 0.104, D.edge + 0.034, 0, () => vent(S, 0, 0, 0.12, 0.022, 0, { n: 2, trim: GRAPHITE }));
  on(d, 0.015, b.y0 - 0.15, D.edge + 0.04, 0.2, () => { plate(S, 0, 0, 0.24, 0.052, 0.008, 0, GLOSS, { r: 0.026 }); for (const x of [-0.07, 0, 0.07]) { knob(S, x, 0, 0.02, 0.008); S.arc(x, 0, 0.0235, 0.0255, -1.6, 1.2, 0.0095, x < 0 ? BLUE : x ? RED : WHITE, LAMP.BACKLIGHT, 14); } });
  carLower(d, b.y0, D.edge);
}
/** The taxi, a big saloon's: the instruments a pane standing free, the wide screen under a rail of vents, points of light in the
 *  passenger's panel, the rail in chrome all along; the taximeter comes with the taxi (js/cockpit.js) */
function limousine(d) {
  const { S, P, k, D, W, LAMP } = d;
  const b = carBoard(d, { bands: [[0.01, -0.03, 0x2a2c30], [0.002, -0.034, CHROME], [0.02, -0.112, 0x1b1d22], [0.004, -0.117, CHROME], [0.03, -0.13, d.t.dash]], bow: 0.09, arch: -0.004 });
  S.frame(d.F);
  const w = P.width - 0.02 * k, h = P.height - 0.02 * k;
  plate(S, 0, 0, w, h, 0.012, -0.0125, GLOSS, { r: 0.022 * k });
  S.box(w * 0.5, 0.05 * k, 0.07, 0, -h / 2 + 0.01, -0.05, BLACK);
  digital(d, w - 0.014, h - 0.014, { ring: 0x4a7fd0, needle: 0xff4a3a });
  S.frame();
  screen(d, 0.03, b.y0 - 0.04, D.edge - 0.005, 0.27, 0.155, { tilt: 0.3, yaw: 0.02 });
  map(d, 0, 0.012, 0.27, 0.13, 0.0012);
  S.poly(rounded(0, -0.0655, 0.2, 0.015, 0.006), 0.0016, 0x120e1c, LAMP.ALWAYS);
  for (let i = 0; i < 5; i++) S.disc(-0.07 + i * 0.035, -0.0655, 0.0042, 0.002, [WHITE, AMBER, WHITE, BLUE, WHITE][i], LAMP.ALWAYS, 8);
  S.frame();
  // the vents: a long slot under the pad with its slats, from the instruments to the far door; round ones at the doors
  for (const x of [-0.22, -0.4, -0.58]) on(d, x, b.y0 - 0.02, b.edge(x) + 0.004, 0, () => vent(S, 0, 0, 0.17, 0.014, 0, { n: 2, r: 0.002 }));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const x = -0.2 - i * 0.052 - (j % 2) * 0.026; if (x > -W + 0.09) on(d, x, b.y0 - 0.05 - j * 0.016, b.edge(x) + 0.004 + j * 0.0036, 0.24, () => S.disc(0, 0, 0.0018, 0.0016, 0x8d99a8, LAMP.LIGHTS, 6)); }
  on(d, W - 0.07, b.y0 - 0.07, b.edge(W - 0.07) - 0.004, 0.1, () => roundVent(S, 0, 0, 0.034, 0, CHROME));
  on(d, 0.03, b.y0 - 0.145, D.edge + 0.02, 0.2, () => { S.box(0.2, 0.008, 0.008, 0, 0, 0.004, CHROME); keys(d, -0.08, -0.014, 6, 0.028, 0.011, 0.004, 0, { marks: [WHITE], colour: BLACK }); });
  carLower(d, b.y0, D.edge, CHROME);
}
/** The sports car: one long bent display, instruments and screen in a single pane, red and blue; carbon and flat vents */
function sport(d) {
  const { S, P, k, D, ex, LAMP } = d;
  const b = carBoard(d, { bands: [[0.02, -0.044, d.t.dash], [0.002, -0.05, ALU], [0.006, -0.082, 0x1a1c20], [0.0, -0.087, ALU], [0.03, -0.118, BLACK]], bow: 0.04, arch: 0 });
  // (the carbon's weave)
  for (let i = 0; i < 46; i++) for (const j of [0, 1, 2]) { const x = -0.17 - i * 0.0135; if (x > -d.W + 0.03) on(d, x, b.y0 - 0.0565 - j * 0.0095, b.edge(x) + 0.0024 + j * 0.0012, 0.12, () => S.poly([[-0.0058, -0.004], [0.0058, -0.004], [0.0058, 0.004], [-0.0058, 0.004]], 0.0004, (i + j) % 2 ? 0x2b2e33 : 0x101114)); }
  S.frame(d.F);
  const w = P.width, h = P.height - 0.03 * k, A = LAMP.ALWAYS;
  plate(S, 0.006, 0, w + 0.004, h, 0.01, -0.0105, GLOSS, { r: 0.012 * k });
  S.box(w * 0.6, 0.05 * k, 0.08, 0, -h / 2 + 0.01, -0.055, BLACK);
  glass(d, 0, 0, w - 0.014, h - 0.014, 0.0002, { rim: 0, r: 0.008 });
  const skin = (ring) => ({ lamp: A, ring, face: 0x080d16, figure: 0xb7c3d0, needle: lit(0xff2010), slim: true }), r = h * 0.41;
  gauge(d, -w * 0.31, 0, r, { kind: 'speed', skin: skin(0x2f7fe0), label: 80 }, 0.92, r * 0.34);
  gauge(d, w * 0.31, 0, r, { kind: 'rpm', max: 8, red: 7, skin: skin(0xd8301f) }, 0.92, r * 0.34);
  number(d, 0, 0.012 * k, 0.03 * k, kmh);
  S.text('km/h', 0, -0.013 * k, 0.0075 * k, 0.0016, DIM, A).text('M', -0.009 * k, -0.036 * k, 0.012 * k, 0.0016, lit(0xe0281a), A).text('3', 0.009 * k, -0.036 * k, 0.012 * k, 0.0016, WHITE, A);
  tellTales(d, { y: h / 2 - 0.016 * k, below: false, gap: 0.014 });
  S.frame();
  screen(d, ex - w / 2 - 0.133, P.at[1] + 0.004, P.at[2] - 0.03, 0.262, h - 0.014, { tilt: P.tilt, yaw: 0.24, thick: 0.01, rim: 0.007 });
  map(d, 0.055, 0, 0.14, h - 0.03, 0.0012, { bar: false });
  for (let i = 0; i < 4; i++) S.line(-0.118, 0.038 - i * 0.024, -0.05, 0.038 - i * 0.024, 0.0026, 0.0014, i ? 0x7f8c9a : 0x2f7fe0, A).line(-0.118, 0.029 - i * 0.024, -0.118 + [0.06, 0.044, 0.052, 0.034][i], 0.029 - i * 0.024, 0.004, 0.0014, lit([0xd8301f, 0xa8281a, 0xd8301f, 0x2f7fe0][i]), A);
  S.frame();
  for (const x of [0.07, -0.075, d.W - 0.1, -d.W + 0.1]) on(d, x, b.y0 - 0.104, b.edge(x) + 0.026, 0, () => vent(S, 0, 0, 0.13, 0.026, 0, { n: 3, trim: GRAPHITE }));
  carLower(d, b.y0, D.edge, ALU);
}
/** The coupé: five round instruments in an arch, the rev counter in the middle with the speed as a number in it, the
 *  speedometer beside it; a level board with one long slat, the stop watch on top */
function gt(d) {
  const { S, k, D, LAMP } = d;
  const b = carBoard(d, { bands: [[0.02, -0.028, d.t.pad], [0.004, -0.032, ALU], [0.012, -0.06, d.t.dash], [0.004, -0.064, ALU], [0.02, -0.088, 0x0d0e10], [0.004, -0.092, ALU], [0.03, -0.125, d.t.dash]], bow: 0.0, arch: 0.01, drop: 0.035 });
  S.frame(d.F);
  const w = 0.5 * k, h = 0.142 * k, skin = { figure: 0xf1efe6, needle: 0xf4f4f0, face: 0x07080a, ring: 0x3a3d42 };
  // (one hood over all five: an arch over the middle, its shoulders sloping to the sides)
  const arch = (e) => {
    const pts = [], half = w / 2 + e, low = -0.074 * k - e, up = (x) => (0.026 + 0.05 * (1 - smooth(Math.abs(x), 0.045 * k, 0.115 * k)) - 0.022 * smooth(Math.abs(x), 0.17 * k, 0.25 * k)) * k + e;
    for (const x of span(half - 0.02 * k, -half + 0.02 * k, 48)) pts.push([x, up(x)]);
    for (const [cx, cy] of [[-half + 0.004 * k, -0.012 * k], [-half, -0.034 * k], [-half + 0.008 * k, low + 0.014 * k], [-half + 0.028 * k, low]]) pts.push([cx, cy]);
    for (const x of span(-half * 0.8, half * 0.8, 6)) pts.push([x, low]);
    for (const [cx, cy] of [[half - 0.028 * k, low], [half - 0.008 * k, low + 0.014 * k], [half, -0.034 * k], [half - 0.004 * k, -0.012 * k]]) pts.push([cx, cy]);
    return pts;
  };
  hood(d, w, h, { outline: arch, over: 0.062 * k, back: 0.13 });
  { const o = arch(0); for (let i = 0; i < 48; i++) S.poly([[o[i][0], o[i][1]], [o[i + 1][0], o[i + 1][1]], [o[i + 1][0], -0.03 * k], [o[i][0], -0.03 * k]], 0.0002, GLOSS); S.poly([[-w / 2 + 0.004 * k, -0.074 * k], [w / 2 - 0.004 * k, -0.074 * k], [w / 2 - 0.004 * k, -0.03 * k], [-w / 2 + 0.004 * k, -0.03 * k]], 0.0002, GLOSS); }
  const r = 0.066 * k, q = 0.05 * k, y = -0.015 * k;
  gauge(d, 0, 0, r, { kind: 'rpm', max: 9, red: 8, skin }, 0.92, r * 0.4);
  number(d, 0, -0.002 * k, 0.017 * k, kmh, { z: 0.0042 });
  S.text('km/h', 0, -0.018 * k, 0.006 * k, 0.0042, 0x8a8f95, LAMP.ALWAYS);
  gauge(d, -0.122 * k, y, q, { kind: 'speed', skin, label: 80 });
  small(d, -0.205 * k, y - 0.004 * k, 0.034 * k, 0.55);
  S.arc(0.122 * k, y, q, q + 0.003, 0, Math.PI * 2, 0.0006, 0x3a3d42).disc(0.122 * k, y, q, 0.0009, INK, LAMP.ALWAYS);
  S.text('SPORT', 0.122 * k, y + 0.012 * k, 0.0095 * k, 0.0016, 0xd8301f, LAMP.ALWAYS).arc(0.122 * k, y, q * 0.84, q * 0.9, 2.2, 4.1, 0.0016, GREEN, LAMP.ALWAYS);
  clock(d, 0.122 * k, y - 0.008 * k, 0.0085 * k);
  small(d, 0.205 * k, y - 0.004 * k, 0.034 * k, 0.72);
  tellTales(d, { y: -0.06 * k, below: false, gap: 0.06 });
  S.frame();
  screen(d, -0.03, b.y0 - 0.052, D.edge - 0.008, 0.25, 0.092, { tilt: 0.1, yaw: 0.04 });
  tiles(d, 0, 0, 0.22, 0.084, 0.0012, 6, 2, [0x3b7dd8, 0xb03030, 0x2f9e6b, 0x8a8f95, 0xc07a20, 0x5a4bb0]);
  S.frame();
  for (const x of [-0.25, -0.44, -0.63]) on(d, x, b.y0 - 0.076, D.edge + 0.024, 0, () => vent(S, 0, 0, 0.17, 0.018, 0, { n: 2, r: 0.003 }));
  on(d, -0.03, b.y0 - 0.116, D.edge + 0.01, 0.2, () => keys(d, -0.09, 0, 6, 0.032, 0.013, 0.004, 0, { colour: 0x33363b, marks: [WHITE] }));
  // (the stop watch in its cup, on the middle of the board)
  S.add(new THREE.CylinderGeometry(0.036, 0.044, 0.05, 20).rotateX(Math.PI / 2 - 0.3).translate(-0.03, b.y0 + 0.024, D.edge + 0.2), d.t.pad);
  on(d, -0.03, b.y0 + 0.032, D.edge + 0.174, 0.3, () => small(d, 0, 0, 0.029, 0.02, 0.001));
  carLower(d, b.y0, D.edge, ALU);
}
/** The electric van: a level shelf from door to door, a small display behind the wheel with the speed as a number and the battery
 *  beside it, the big screen to its right, an open tray, a tower under the middle */
function electric(d) {
  const { S, k, D, W, c, LAMP } = d, A = LAMP.ALWAYS, yb = d.ey - 0.292;
  board(d, {
    crest: () => yb, edge: () => D.edge + 0.01, foot: [D.front, c.screen.y0 + 0.012], lip: 0.012,
    bands: [[0.02, -0.02, d.t.dash], [0.075, -0.026, 0x1a1c1f], [0.075, -0.062, 0x141518], [0.0, -0.068, 0x5a6165], [-0.004, -0.09, 0x5a6165], [0.02, -0.12, d.t.dash]]
  });
  S.frame(d.F);
  const w = 0.23 * k, h = 0.132 * k;
  plate(S, 0, 0, w + 0.02, h + 0.02, 0.014, -0.0145, 0x1b1d21, { r: 0.016 });
  S.box(0.13 * k, 0.09 * k, 0.06, 0, -h / 2 - 0.004, -0.045, d.t.dash);
  glass(d, 0, 0, w, h, 0.0002, { rim: 0, r: 0.01 });
  number(d, 0, 0.012 * k, 0.046 * k, kmh);
  S.text('km/h', 0, -0.022 * k, 0.0085 * k, 0.0014, DIM, A);
  for (const [i, g] of ['P', 'R', 'N', 'D'].entries()) S.text(g, (-0.03 + i * 0.02) * k, -0.047 * k, 0.0095 * k, 0.0014, g === 'D' ? LED : DIM, A);
  // (the battery at the right, eight tenths; at the left the drawing and giving back of power, standing at rest)
  const bx = w / 2 - 0.018 * k;
  for (let i = 0; i < 10; i++) S.poly([[bx - 0.007 * k, (-0.042 + i * 0.0088) * k], [bx + 0.007 * k, (-0.042 + i * 0.0088) * k], [bx + 0.007 * k, (-0.0352 + i * 0.0088) * k], [bx - 0.007 * k, (-0.0352 + i * 0.0088) * k]], 0.0014, i < 8 ? LED : 0x1b2a26, A);
  S.text('80', bx - 0.022 * k, 0.03 * k, 0.0085 * k, 0.0014, WHITE, A);
  for (let i = 0; i < 10; i++) S.line(-bx - 0.006 * k, (-0.04 + i * 0.0088) * k, -bx + (i === 2 ? 0.01 : 0.004) * k, (-0.04 + i * 0.0088) * k, 0.0016, 0.0014, i < 2 ? 0x2f86ff : DIM, A);
  tellTales(d, { y: h / 2 - 0.012 * k, below: false, gap: 0.014 });
  S.frame();
  screen(d, 0.03, yb + 0.056, D.edge + 0.014, 0.272, 0.162, { tilt: 0.12, yaw: 0.08, rim: 0.008, colour: 0x1b1d21 });
    map(d, 0, 0.012, 0.268, 0.134, 0.0014);
  for (let i = 0; i < 8; i++) S.poly(rounded(-0.098 + i * 0.028, -0.071, 0.012, 0.012, 0.003, 2), 0.0016, lit([GREEN, BLUE, 0x7a4bc4, AMBER, RED, TEAL, WHITE, DIM][i]), A);
  S.frame();
  for (const x of [0.09, -0.03, W - 0.1, -W + 0.1, -0.42]) on(d, x, yb - 0.079, D.edge + 0.006, 0, () => vent(S, 0, 0, x < -0.4 || x > 0.4 || x === 0.09 || x === -0.03 ? 0.1 : 0.16, 0.013, 0, { n: 1, r: 0.003 }));
  on(d, 0.03, yb - 0.098, D.edge + 0.012, 0, () => S.poly([[-0.007, -0.006], [0.007, -0.006], [0, 0.007]], 0.002, RED, LAMP.BACKLIGHT));
  // the tower under the middle: keys, the open bin
  S.box(0.25, 0.34, 0.12, 0.02, yb - 0.3, D.edge + 0.1, 0x4c5257).box(0.21, 0.12, 0.03, 0.02, yb - 0.24, D.edge + 0.034, BLACK).box(0.21, 0.06, 0.03, 0.02, yb - 0.4, D.edge + 0.034, BLACK);
  on(d, 0.02, yb - 0.155, D.edge + 0.036, 0.15, () => keys(d, -0.075, 0, 5, 0.028, 0.014, 0.009, 0, { marks: [WHITE], colour: BLACK }));
}

// --- The heavy ones --------------------------------------------------------------------------------------------------------------------
/** The board of a cab with a low windscreen: high round the driver's instruments, a panel of keys at the right hand, low before the passenger */
function cabBoard(d, { hump = 0.3, high = -0.33, low = d.c.screen.y0 - d.ey + 0.03, wrap = 0.09, right = 0.56, bands, pad = d.t.pad }) {
  const { ex, ey, D, c, W } = d;
  const near = (x) => smooth(x, ex - right - 0.1, ex - right + 0.06) * (1 - 0.55 * smooth(x, ex + hump, W + 0.05));
  const crest = (x) => ey + mix(low, high, near(x)), edge = (x) => D.edge + 0.05 - wrap * smooth(ex - x, 0.2, right - 0.04) * near(x) - 0.04 * smooth(x, ex + 0.2, W);
  board(d, { crest, edge, foot: (x) => [Math.max(D.front - 0.08, edge(x) + 0.1), c.screen.y0 - 0.02], bands, pad, n: 40 });
  return { crest, edge };
}
/** Two big dials, a display between them, the small ones under it: a lorry's instruments */
function lorryDials(d, { ring = 0xb4b8bc, parted = false, face = 0x101214 } = {}) {
  const { S, P, k, LAMP } = d, w = P.width, h = P.height, skin = { ring, face, figure: 0xf1efe6, needle: 0xff3a18, wide: true };
  S.poly(rounded(0, 0, w, h, 0.02 * k), 0.0002, 0x0b0c0e);
  if (parted) for (const x of [-0.052, 0.052]) S.line(x * k, -h / 2, x * k, h / 2, 0.0012, 0.0006, 0x2a2c30);
  const r = 0.052 * k, y = 0.018 * k, at = 0.114 * k;
  gauge(d, -at, y, r, { kind: 'rpm', max: 30, red: 24, skin });
  gauge(d, at, y, r, { kind: 'speed', skin });
  for (const [x, v] of [[-at - 0.027 * k, 0.8], [-at + 0.027 * k, 0.45], [at - 0.027 * k, 0.78], [at + 0.027 * k, 0.74]]) small(d, x, -0.058 * k, 0.017 * k, v, 0.0014);
  glass(d, 0, 0.012 * k, 0.076 * k, 0.084 * k, 0.0008, { r: 0.003, rim: 0.003 });
  number(d, 0, 0.03 * k, 0.022 * k, kmh);
  S.text('km/h', 0, 0.012 * k, 0.0065 * k, 0.002, DIM, LAMP.ALWAYS).text('D', -0.014 * k, -0.012 * k, 0.012 * k, 0.002, LED, LAMP.ALWAYS).text('8', 0.012 * k, -0.012 * k, 0.012 * k, 0.002, WHITE, LAMP.ALWAYS);
  for (let i = 0; i < 4; i++) S.disc((-0.03 + i * 0.02) * k, -0.052 * k, 0.0036 * k, 0.0014, [TELL.amber, TELL.red, TELL.green, TELL.amber][i], 0, 8);
  tellTales(d, { y: h / 2 - 0.012 * k, below: false, gap: 0.016 });
}
/** The lorry's angled panel at the right hand: knobs for the heating, the block of keys with the hazard lights, the tachograph */
function lorryPanel(d, b, { x = d.ex - 0.42, multimedia = false, yaw = 0.42 } = {}) {
  const { S, LAMP } = d, y = b.crest(x) - 0.012, z = b.edge(x) - 0.012;
  on(d, x, y, z, 0.34, () => {
    plate(S, 0, -0.06, 0.27, 0.21, 0.012, -0.012, 0x24262a, { r: 0.018 });
    if (multimedia) {
      plate(S, 0, -0.014, 0.25, 0.108, 0.008, 0, GLOSS, { r: 0.012 });
      glass(d, 0, -0.008, 0.234, 0.082, 0.0082, { rim: 0, r: 0.006 });
      map(d, 0.05, -0.008, 0.13, 0.076, 0.0092, { bar: false });
      for (let i = 0; i < 3; i++) S.poly(rounded(-0.067, 0.02 - i * 0.027, 0.088, 0.022, 0.004), 0.0094, [0x1a4b7a, 0x24303c, 0x24303c][i], LAMP.ALWAYS).line(-0.1, 0.02 - i * 0.027, -0.06, 0.02 - i * 0.027, 0.0026, 0.01, WHITE, LAMP.ALWAYS);
      keys(d, -0.108, -0.082, 8, 0.0255, 0.018, 0.005, 0, { marks: [WHITE], caps: [, , , 0x9a1c14] });
      keys(d, -0.108, -0.106, 8, 0.0255, 0.018, 0.005, 0, { marks: [LED, WHITE, WHITE, AMBER] });
      keys(d, -0.108, -0.13, 8, 0.0255, 0.018, 0.005, 0, { marks: [WHITE] });
    } else {
      for (let i = 0; i < 3; i++) knob(S, -0.103, 0.014 - i * 0.052, 0.018, 0);
      keys(d, -0.052, 0.022, 10, 0.03, 0.024, 0.005, 0, { cols: 5, marks: [WHITE], caps: [0x9a1c14] });
      keys(d, -0.052, -0.044, 5, 0.03, 0.024, 0.005, 0, { marks: [LED, WHITE, AMBER, WHITE, WHITE] });
      S.box(0.18, 0.048, 0.008, 0.024, -0.09, 0.003, 0x0c0d0f).poly(rounded(0.0, -0.082, 0.085, 0.017, 0.002), 0.0078, 0x17342a, LAMP.BACKLIGHT);
      clock(d, 0, -0.082, 0.0095, { F: S.m, tilt: 0.34, yaw, z: 0.0086, colour: 0x8fe0b0 });
      S.box(0.18, 0.048, 0.008, 0.024, -0.142, 0.003, 0x0c0d0f).line(-0.056, -0.142, 0.104, -0.142, 0.002, 0.0078, GRAPHITE); // (the tachograph's slot)
    }
  }, yaw);
}
function lorryCab(d, { multimedia = false, parted = false, ring } = {}) {
  const { S, P, k, D, ex, W } = d, b = cabBoard(d, { high: P.at[1] - d.ey - 0.075 * k, bands: [[0.02, -0.05, d.t.dash], [0.012, -0.056, GRAPHITE], [0.03, -0.2, d.t.dash]] });
  S.frame(d.F);
  hood(d, P.width + 0.004, P.height + 0.004, { r: 0.03 * k, wall: 0.016 * k, over: 0.07 * k, under: 0.012, back: 0.12 });
  lorryDials(d, { parted, ring });
  S.frame();
  lorryPanel(d, b, { multimedia });
  // (the vents: at the door, at the panel's far end, before the passenger; the tray along the windscreen with its papers)
  on(d, ex + 0.27, b.crest(ex + 0.27) - 0.045, b.edge(ex + 0.27) - 0.002, 0.1, () => vent(S, 0, 0, 0.09, 0.06, 0, { n: 4 }));
  for (const x of [-0.2, -W + 0.16]) on(d, x, b.crest(x) - 0.05, b.edge(x), 0.1, () => vent(S, 0, 0, 0.16, 0.06, 0, { n: 4 }));
  S.box(0.21, 0.006, 0.29, -W * 0.42, b.crest(-W * 0.42) + 0.01, D.edge + 0.2, 0xb9bbb4, { ry: 0.3 }).box(0.13, 0.03, 0.09, -W * 0.78, b.crest(-W * 0.78) + 0.016, D.edge + 0.22, 0x31343a);
  return b;
}
const lorry = (d) => lorryCab(d);
/** The tipper: three panes over the dials, its keys in the panel */
const tipper = (d) => lorryCab(d, { parted: true, ring: 0xd9dcde });
/** The snow plough: a lorry with its screens, the spreader's desk on its foot, the plough's joystick, the radio's handset */
function plough(d) {
  const { S, D, ex, ey, ez, LAMP } = d, b = lorryCab(d, { multimedia: true });
  const x = ex - 0.74, y = ey - 0.33, z = D.edge - 0.06;
  S.tube([x, b.crest(x) - 0.04, z + 0.1], [x, y - 0.03, z + 0.03], 0.013, BLACK, 6);
  on(d, x, y, z, 0.42, () => {
    plate(S, 0, 0, 0.215, 0.135, 0.03, -0.03, 0xb7babb, { r: 0.012 });
    for (const sx of [-1, 1]) S.box(0.014, 0.14, 0.045, sx * 0.112, 0, -0.012, BLACK);
    S.poly(rounded(-0.052, 0.012, 0.092, 0.078, 0.004), 0.0006, 0x23262b);
    keys(d, -0.082, 0.036, 9, 0.02, 0.016, 0.009, 0.0006, { cols: 3, colour: 0xd6d9da, marks: [GREEN, AMBER, 0x2b6fd0, RED] });
    glass(d, 0.046, 0.014, 0.08, 0.062, 0.0006, { r: 0.002, rim: 0.004, ink: 0x6f8f6a });
    S.text('15', 0.03, 0.022, 0.02, 0.002, 0x0f1a10, 0).text('G/M', 0.063, 0.017, 0.0085, 0.002, 0x0f1a10, 0).line(0.012, -0.002, 0.08, -0.002, 0.0014, 0.002, 0x0f1a10).text('4.5 M', 0.046, -0.009, 0.0085, 0.002, 0x0f1a10, 0);
    for (const u of [-0.06, 0, 0.06]) knob(S, u, -0.047, 0.013, 0.0006, BLACK, GRAPHITE);
  }, 0.8);
  // the joystick's box beside the seat, orange keys, the beacon's lamp; the handset on the dash
  S.box(0.15, 0.09, 0.24, ex - 0.36, ey - 0.62, ez + 0.2, BLACK).tube([ex - 0.36, ey - 0.58, ez + 0.24], [ex - 0.36, ey - 0.46, ez + 0.255], 0.013, BLACK, 7).add(new THREE.SphereGeometry(0.026, 10, 8).scale(1, 1.4, 1).translate(ex - 0.36, ey - 0.44, ez + 0.257), BLACK);
  for (let i = 0; i < 4; i++) S.box(0.024, 0.008, 0.024, ex - 0.41 + (i % 2) * 0.034, ey - 0.572, ez + 0.13 + Math.floor(i / 2) * 0.034, 0xd97a16);
  S.frame(d.F).disc(0, -0.052 * d.k, 0.006 * d.k, 0.002, TELL.amber, LAMP.BEACON, 12).frame();
  handset(d, ex - 0.24, b.crest(ex - 0.24) + 0.012, b.edge(ex - 0.24) + 0.09);
}
/** A radio's handset lying on the board, its curly cord over the edge */
function handset(d, x, y, z) {
  const S = d.S;
  S.box(0.05, 0.028, 0.075, x, y + 0.012, z, BLACK, { ry: 0.4 });
  for (let i = 0; i < 4; i++) S.box(0.03, 0.002, 0.004, x + 0.003, y + 0.027, z - 0.018 + i * 0.01, GRAPHITE, { ry: 0.4 });
  let last = null;
  for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * Math.PI * 11, p = [x - 0.02 - 0.09 * t + Math.cos(a) * 0.007, y - 0.11 * t * t, z - 0.04 - 0.05 * t + Math.sin(a) * 0.007]; if (last) S.tube(last, p, 0.0028, BLACK, 4); last = p; }
}
/** The ambulance, a van's board: round vents either side of the screen in a dark panel, two dials with a display between */
function van(d) {
  const { S, P, k, D, ex, ey, W, LAMP } = d, yb = ey - 0.3;
  const crest = (x) => yb + 0.012 * (1 - smooth(Math.abs(x - ex), 0.18, 0.36)) - 0.05 * smooth(-x, W * 0.3, W), edge = (x) => D.edge + 0.012 - 0.03 * smooth(Math.abs(x), W * 0.6, W);
  board(d, { crest, edge, foot: [D.front, d.c.screen.y0 - 0.01], bands: [[0.018, -0.075, d.t.dash], [0.004, -0.08, 0x767b80], [0.002, -0.11, 0x5a5e64], [0.03, -0.13, d.t.dash]] });
  S.frame(d.F);
  hood(d, P.width - 0.01, P.height - 0.02 * k, { r: 0.055 * k, over: 0.066 * k, back: 0.15 });
  S.poly(rounded(0, 0, P.width - 0.008, P.height - 0.02 * k, 0.054 * k), 0.0002, 0x0b0c0e);
  const skin = { ring: 0x8d9297, face: 0x0c0e11, figure: 0xf1efe6, needle: 0xff3a18 }, r = 0.057 * k;
  gauge(d, -0.108 * k, -0.004, r, { kind: 'speed', skin });
  gauge(d, 0.108 * k, -0.004, r, { kind: 'rpm', max: 6, red: 5, skin });
  glass(d, 0, 0.004 * k, 0.078 * k, 0.092 * k, 0.0008, { r: 0.004, rim: 0.003, ink: 0x07152a });
  number(d, 0, 0.022 * k, 0.026 * k, kmh);
  S.text('km/h', 0, 0.002 * k, 0.0075 * k, 0.002, 0x7f93a8, LAMP.ALWAYS).text('D', 0, -0.024 * k, 0.014 * k, 0.002, WHITE, LAMP.ALWAYS);
  tellTales(d, { y: P.height / 2 - 0.024 * k, below: false, gap: 0.014 });
  S.disc(0, -P.height / 2 + 0.02 * k, 0.007 * k, 0.002, TELL.blue, LAMP.BEACON, 12);
  S.frame();
  // the panel in the middle: the screen between its two round vents
  on(d, -0.06, yb - 0.01, D.edge + 0.006, 0.2, () => {
    plate(S, 0, 0, 0.44, 0.13, 0.014, -0.014, 0x191b1f, { r: 0.045 });
    for (const x of [-0.172, 0.172]) roundVent(S, x, 0.004, 0.037, 0, ALU);
    glass(d, 0, 0.008, 0.215, 0.092, 0.0006, { rim: 0.004 });
    map(d, 0, 0.008, 0.212, 0.09, 0.0014);
    keys(d, -0.075, -0.051, 6, 0.026, 0.008, 0.004, 0.0004, { marks: [WHITE], colour: BLACK });
  });
  for (const x of [W - 0.08, -W + 0.09]) on(d, x, crest(x) - 0.052, edge(x) - 0.004, 0.1, () => roundVent(S, 0, 0, 0.035, 0, ALU));
  on(d, -0.06, yb - 0.16, D.edge + 0.026, 0, () => keys(d, -0.13, 0, 8, 0.031, 0.016, 0.005, 0, { marks: [WHITE], caps: [, , , , 0x9a1c14] }));
  carLower(d, yb, D.edge);
}
/** The line bus's desk: one curved piece round the driver from the side window to the round vent at the right, blue-green dials
 *  behind one pane, the switches in their rows, the gear keys, under them the doors' big buttons */
function bus(d) {
  const { S, P, k, D, ex, ey, W, LAMP } = d, B = LAMP.BACKLIGHT, yb = ey - 0.31;
  const x0 = Math.min(W + 0.04, ex + 0.47), x1 = ex - 0.62;
  // (its near edge comes round to the driver on both sides)
  const edge = (x) => D.edge + 0.05 - 0.17 * smooth(Math.abs(x - ex + 0.06), 0.2, 0.56), crest = (x) => yb - 0.05 * smooth(ex - x, 0.36, 0.64);
  board(d, { x0, x1, n: 36, crest, edge, foot: (x) => [edge(x) + 0.34, yb - 0.16], lip: 0.02, bands: [[-0.02, -0.075, 0x33363b], [-0.055, -0.13, 0x33363b], [-0.062, -0.14, 0x8f949a], [-0.03, -0.17, 0x8f949a]], pad: 0x2b2d31, low: yb - 0.36, lower: 0x7d8288 });
  S.box(x0 - x1 - 0.1, 0.5, 0.2, (x0 + x1) / 2, yb - 0.55, D.edge + 0.22, 0x7d8288);
  // (the low shelf from there to the door's side of the windscreen)
  S.box(x1 + W + 0.1, 0.05, D.front - D.edge, (x1 - W) / 2, d.c.screen.y0 - 0.02, (D.front + D.edge) / 2, d.t.dash).box(x1 + W + 0.1, d.c.screen.y0 - 0.34, 0.06, (x1 - W) / 2, (d.c.screen.y0 + 0.34) / 2, D.edge + 0.3, d.t.panel);
  S.frame(d.F);
  hood(d, P.width + 0.01, P.height - 0.004, { r: 0.05 * k, wall: 0.02, over: 0.06 * k, back: 0.13, colour: 0x2b2d31 });
  S.poly(rounded(0, 0, P.width + 0.012, P.height - 0.004, 0.05 * k), 0.0002, 0x0d2a30);
  const skin = { ring: 0x4d8f96, face: 0x0f3138, figure: 0xe6f2f2, needle: 0xff4a12 }, r = 0.06 * k;
  gauge(d, -0.112 * k, 0, r, { kind: 'speed', skin });
  gauge(d, 0.112 * k, 0, r, { kind: 'rpm', max: 3, red: 2.5, skin });
  glass(d, 0, 0.006 * k, 0.076 * k, 0.086 * k, 0.0008, { r: 0.003, rim: 0.003, ink: 0x0a1f24 });
  number(d, 0, 0.026 * k, 0.024 * k, kmh, { colour: 0xe6f2f2 });
  S.text('km/h', 0, 0.007 * k, 0.007 * k, 0.002, 0x6fa3a8, LAMP.ALWAYS).line(-0.03 * k, -0.004 * k, 0.03 * k, -0.004 * k, 0.001, 0.002, 0x2f6a70, LAMP.ALWAYS);
  for (const [i, v] of [0.8, 0.86].entries()) S.poly([[-0.03 * k, (-0.014 - i * 0.012) * k], [(-0.03 + 0.06 * v) * k, (-0.014 - i * 0.012) * k], [(-0.03 + 0.06 * v) * k, (-0.0075 - i * 0.012) * k], [-0.03 * k, (-0.0075 - i * 0.012) * k]], 0.002, LED, LAMP.ALWAYS);
  tellTales(d, { y: P.height / 2 - 0.016 * k, below: false, gap: 0.014 });
  S.frame();
  // the switches: beside the dials at the right in two rows, at the left by the window; the vents at both ends
  const face = (x, dy, dz, tilt, fn) => on(d, x, crest(x) + dy, edge(x) + dz, tilt, fn, Math.atan2(edge(x + 0.02) - edge(x - 0.02), 0.04));
  face(ex - 0.3, -0.05, -0.014, 0.1, () => { keys(d, -0.075, 0.018, 7, 0.021, 0.034, 0.004, 0, { marks: [WHITE, LED, WHITE], colour: BLACK }); });
  face(ex - 0.3, -0.092, -0.036, 0.4, () => { S.box(0.1, 0.022, 0.006, -0.02, 0, 0.002, BLACK); for (const [i, g] of ['D', 'N', 'R'].entries()) S.text(g, -0.05 + i * 0.03, 0, 0.011, 0.0062, i ? 0x9fb0bd : LED, B); });
  face(ex - 0.5, -0.062, -0.02, 0.3, () => roundVent(S, 0, 0, 0.044, 0, BLACK, 5));
  face(ex + 0.3, -0.05, -0.014, 0.1, () => { keys(d, -0.05, 0.016, 4, 0.021, 0.034, 0.004, 0, { marks: [WHITE], colour: BLACK }); });
  face(ex + 0.42, -0.06, -0.02, 0.2, () => roundVent(S, 0, 0, 0.036, 0, BLACK, 4));
  // (the ledge at the right hand: the hazard lights' red key among black ones, the round buttons of the three doors, the stop's)
  face(ex - 0.36, -0.125, -0.066, 0.75, () => {
    keys(d, -0.1, 0.022, 8, 0.024, 0.026, 0.004, 0, { marks: [WHITE], caps: [, , 0xb3201a], colour: BLACK });
    for (const [i, h] of [0x2b2e33, 0xb3201a, 0x2b2e33, 0xc98a12, 0xc98a12, 0xc98a12].entries()) S.arc(-0.09 + i * 0.036, -0.016, 0.0125, 0.0148, 0, Math.PI * 2, 0.001, BLACK, 0, 16).add(new THREE.CylinderGeometry(0.0118, 0.0125, 0.01, 16).rotateX(Math.PI / 2).translate(-0.09 + i * 0.036, -0.016, 0.005), h, i > 2 ? B : 0);
  });
  // (the microphone on its neck at the side window)
  S.tube([ex + 0.38, yb, edge(ex + 0.38) + 0.06], [ex + 0.36, yb + 0.17, edge(ex + 0.38) + 0.02], 0.005, BLACK, 6).tube([ex + 0.36, yb + 0.16, edge(ex + 0.38) + 0.022], [ex + 0.345, yb + 0.2, edge(ex + 0.38)], 0.012, BLACK, 8);
}

/** The VW T3's binnacle, black, its corners round: a square well for each dial and a column between them. Left the speedometer, its
 *  scale from 20 to 180 with 100 at the top and the orange mark at 50, the two counters; right the rev counter with its green and
 *  its red field, under it the temperature and the tank; in the column the tell-tales in their rows, two blank ones, the clock */
export function t3Binnacle(d) {
  const { S, P, k, t, LAMP } = d, B = LAMP.BACKLIGHT, w = P.width, h = P.height, SHELL = 0x1d1e21, INKY = 0x0b0c0f, PALE = 0xe4e2da, ORANGE = 0xf0641c, r = P.r, at = d.c.dialsAt * k, cy = -0.005 * k;
  hood(d, w, h, { r: 0.034 * k, wall: 0.014 * k, over: 0.075 * k, under: 0.012, back: 0.12, inner: 0x141518, colour: t.pad });
  S.poly(rounded(0, 0, w, h, 0.034 * k), 0.0002, SHELL);
  const pos = (x, a, q) => [x - Math.sin(a) * r * q, cy + Math.cos(a) * r * q];
  const tick = (x, a, q0, q1, s, colour = PALE) => S.line(...pos(x, a, q0), ...pos(x, a, q1), s * k, 0.0024, colour, B);
  for (const x of [-at, at]) { // (the wells: their sunk panes, the walls round them)
    const e = r + 0.006 * k;
    S.poly([[x - e, cy - e], [x + e, cy - e], [x + e, cy + e], [x - e, cy + e]], 0.0006, 0x08090b).disc(x, cy, r, 0.001, INKY, 0, 40);
    for (const s1 of [-1, 1]) S.box(0.005 * k, 2 * e + 0.005 * k, 0.016 * k, x + s1 * (e + 0.0025 * k), cy, 0.008 * k, 0x26272b).box(2 * e + 0.005 * k, 0.005 * k, 0.016 * k, x, cy + s1 * (e + 0.0025 * k), 0.008 * k, 0x26272b);
  }
  // the speedometer
  for (let v = 20; v <= 180; v += 10) tick(-at, t3Angle(v), v % 20 ? 0.88 : 0.84, 0.97, v % 20 ? 0.0011 : 0.0024);
  tick(-at, t3Angle(50), 0.82, 0.97, 0.0036, ORANGE);
  for (let v = 20; v <= 180; v += 20) { const q = pos(-at, t3Angle(v), v === 100 ? 0.7 : 0.67); S.text(String(v), q[0], q[1], r * 0.125, 0.0024, PALE, B); }
  const drums = (n, y, figures) => { for (let i = 0; i < n; i++) { const x = -at + (i - (n - 1) / 2) * r * 0.125, last = i === n - 1; S.poly(rounded(x, y, r * 0.108, r * 0.15, 0.0008, 1), 0.0016, last ? 0xcfcabf : 0x202227).text(figures[i], x, y, r * 0.1, 0.0024, last ? 0xb3201a : PALE, B); } };
  drums(6, cy + r * 0.3, '284617'); drums(4, cy - r * 0.32, '0428');
  S.text('km/h', -at, cy - r * 0.56, r * 0.085, 0.0024, PALE, B);
  S.disc(-at, cy - r * 0.8, r * 0.06, 0.004, 0x24262a, 0, 14);
  // the rev counter: its fields first, their hatched edges, the scale over them
  const rev = (v) => ((3 - v) / 3) * 1.8, sector = (v0, v1, colour) => S.arc(at, cy, r * 0.12, r * 0.86, rev(v1), rev(v0), 0.0014, colour, 0, Math.ceil((v1 - v0) * 10));
  sector(1.9, 3.7, 0x14733a); sector(4.75, 6, 0xd8431a);
  for (let i = 0; i < 9; i++) for (const [v, colour, dir] of [[1.9, 0x14733a, -1], [3.7, 0x14733a, 1], [4.75, 0xd8431a, -1]]) { const a = rev(v + dir * (0.03 + i * 0.055)); S.line(...pos(at, a, 0.3 + i * 0.03), ...pos(at, a, 0.86), 0.0011 * k * (1 - i * 0.07), 0.0014, colour); }
  for (let i = 0; i <= 30; i++) tick(at, rev(i / 5), i % 5 ? 0.88 : 0.84, 0.97, i % 5 ? 0.0009 : 0.0026);
  for (let v = 0; v <= 6; v++) { const q = pos(at, rev(v), 0.7); S.text(String(v), q[0], q[1], r * 0.14, 0.0024, PALE, B); }
  S.text('1/min X1000', at, cy - r * 0.27, r * 0.082, 0.0024, PALE, B);
  // (in its foot the temperature and the tank, a short arc each; the hands stand)
  for (const [sx, level] of [[-1, 0.5], [1, 0.72]]) {
    const x = at + sx * r * 0.36, y = cy - r * 0.52, a = (v) => (sx < 0 ? 2.9 - v * 1.5 : -1.4 - v * 1.5), q = (v, f) => [x - Math.sin(a(v)) * r * f, y + Math.cos(a(v)) * r * f];
    for (const v of [0, 0.25, 0.5, 0.75, 1]) S.line(...q(v, 0.27), ...q(v, 0.36), (v % 1 ? 0.0009 : 0.002) * k, 0.0024, v === (sx < 0 ? 0 : 1) ? ORANGE : PALE, B);
    S.line(x, y, ...q(level, 0.3), 0.0014 * k, 0.003, PALE, B).disc(x, y, r * 0.045, 0.0034, 0x24262a, 0, 10);
  }
  { const x = at + r * 0.36, y = cy - r * 0.42; S.box(r * 0.07, r * 0.1, 0.0006, x, y + r * 0.03, 0.0022, PALE, { lamp: B }); S.line(at - r * 0.36, cy - r * 0.44, at - r * 0.36, cy - r * 0.33, 0.0014 * k, 0.0024, PALE, B).line(at - r * 0.42, cy - r * 0.44, at - r * 0.3, cy - r * 0.44, 0.0012 * k, 0.0024, PALE, B); }
  S.arc(-at, cy, r * 0.985, r, 0, Math.PI * 2, 0.0026, 0x3a3c41, 0, 40).arc(at, cy, r * 0.985, r, 0, Math.PI * 2, 0.0026, 0x3a3c41, 0, 40);
  const hand = (x, angle) => { const N = new d.Sculpt(); N.poly([[-0.0016, -r * 0.2], [0.0016, -r * 0.2], [0.0008, r * 0.88], [-0.0008, r * 0.88]], 0.001, 0xefe9d8, B).disc(0, 0, r * 0.12, 0, 0x1a1b1f, 0, 16); d.parts.push({ geometry: N.geometry(), position: new THREE.Vector3(x, cy, 0.0045).applyMatrix4(d.F).toArray(), tilt: P.tilt, angle }); };
  hand(-at, (st) => t3Angle(st.kmh)); hand(at, (st) => rev(st.rev * 6));
  // the column: a lamp at each end of a row, its symbols between
  const cw = 2 * (at - r) - 0.024 * k, row = (i) => h / 2 - (0.02 + i * 0.0168) * k;
  plate(S, 0, 0, cw, h - 0.012 * k, 0.01 * k, 0.0004, 0x2a2c30, { r: 0.004 * k });
  const z = 0.0106 * k, lamps = [[TELL.green, LAMP.LEFT, TELL.blue, LAMP.HIGH_BEAM], [TELL.green, LAMP.RIGHT, TELL.green, LAMP.LIGHTS], [TELL.red, 0, TELL.red, 0], [0x17181b, 0, 0x17181b, 0], [0x17181b, 0, 0x17181b, 0]];
  lamps.forEach(([a, la, b, lb], i) => {
    const y = row(i), e = cw / 2 - 0.0085 * k;
    S.poly(rounded(0, y, cw - 0.006 * k, 0.0128 * k, 0.001), z, 0x121316);
    for (const [x, c, l] of [[-e, a, la], [e, b, lb]]) S.poly(rounded(x, y, 0.0085 * k, 0.0085 * k, 0.001, 2), z + 0.0008, c, l);
  });
  const u = 0.0032 * k, mark = (pts) => pts.forEach(([x0, y0, x1, y1]) => S.line(x0 * u, y0 * u, x1 * u, y1 * u, 0.0008 * k, z + 0.0012, PALE, B)), Y = (i) => row(i) / u;
  mark([[-2.6, Y(0), -0.6, Y(0)], [-2.6, Y(0), -1.8, Y(0) + 0.8], [-2.6, Y(0), -1.8, Y(0) - 0.8], [0.6, Y(0) + 0.9, 2.4, Y(0) + 0.9], [0.6, Y(0), 2.4, Y(0)], [0.6, Y(0) - 0.9, 2.4, Y(0) - 0.9]]);
  mark([[-2.6, Y(1), -0.6, Y(1)], [-0.6, Y(1), -1.4, Y(1) + 0.8], [-0.6, Y(1), -1.4, Y(1) - 0.8], [0.7, Y(1) + 0.7, 2.3, Y(1) - 0.7], [0.7, Y(1) - 0.7, 2.3, Y(1) + 0.7]]);
  mark([[-2.6, Y(2) - 0.9, -0.6, Y(2) - 0.9], [-2.6, Y(2) + 0.6, -0.6, Y(2) + 0.6], [-2.6, Y(2) - 0.9, -2.6, Y(2) + 0.6], [-0.6, Y(2) - 0.9, -0.6, Y(2) + 0.6], [0.6, Y(2), 1.8, Y(2) + 0.2], [0.6, Y(2) - 0.8, 1.8, Y(2) - 0.8], [1.8, Y(2) + 0.2, 2.5, Y(2) + 0.9]]);
  const ly = -h / 2 + 0.027 * k;
  S.poly(rounded(0, ly, cw - 0.004 * k, 0.03 * k, 0.002), z, 0x121316).poly(rounded(0, ly, cw - 0.014 * k, 0.018 * k, 0.001), z + 0.0008, 0x7f8a80, B);
  clock(d, 0, ly, 0.0092 * k, { colour: 0x101411, z: z + 0.0016 });
  // the switches at both ends: slides and keys at the left, three keys at the right, the hazard lights' the red one
  const sw = (w / 2 + at + r + 0.012 * k) / 2, bw = 0.026 * k;
  for (const sx of [-1, 1]) for (const [y, bh, c] of sx < 0 ? [[0.03, 0.009, 0x0c0d0f], [0.012, 0.009, 0x0c0d0f], [-0.014, 0.02, 0x141518], [-0.04, 0.009, 0x0c0d0f]] : [[0.026, 0.02, 0x141518], [-0.002, 0.02, 0x8a1712], [-0.03, 0.02, 0x141518]]) {
    S.poly(rounded(sx * sw, y * k, bw + 0.003 * k, bh * k + 0.003 * k, 0.001, 1), 0.0008, 0x060708).box(bw, bh * k, 0.007 * k, sx * sw, y * k, 0.004 * k, c);
    if (bh > 0.01) S.line(sx * sw - 0.004 * k, y * k, sx * sw + 0.004 * k, y * k, 0.0012 * k, 0.0078 * k, PALE, B);
  }
}

// --- On the snow and on the rails ----------------------------------------------------------------------------------------------------------
/** The groomer: next to no board, a small desk behind the half wheel; at the right hand the armrest with the joystick's hand grip, its
 *  field of coloured keys, and the two screens over it: the snow's depth, and the machine with its gauges */
function groomer(d) {
  const { S, P, k, D, ex, ey, ez, LAMP } = d, A = LAMP.ALWAYS, yb = ey - 0.56;
  board(d, { crest: (x) => yb - 0.06 * smooth(Math.abs(x), 0.3, 0.7), edge: () => D.edge + 0.06, foot: [D.front - 0.04, d.c.screen.y0 - 0.02], bands: [[0.03, -0.12, d.t.dash]], pad: 0x2a2c30 });
  S.box(0.2, 0.26, 0.1, ex, yb + 0.1, P.at[2] + 0.075, 0x26282c);
  S.frame(d.F);
  const w = 0.27 * k, h = 0.13 * k;
  plate(S, 0, 0, w + 0.03, h + 0.026, 0.05, -0.05, 0x1d1f23, { r: 0.03 });
  S.poly(rounded(0, 0, w + 0.008, h + 0.006, 0.02), 0.0004, GLOSS);
  gauge(d, -0.074 * k, 0, 0.054 * k, { kind: 'rpm', max: 25, red: 21, skin: { ring: 0xb4b8bc, face: 0x0c0e11, figure: 0xf1efe6, needle: 0xff3a18 } });
  gauge(d, 0.074 * k, 0, 0.054 * k, { kind: 'speed', skin: { ring: 0xb4b8bc, face: 0x0c0e11, figure: 0xf1efe6, needle: 0xff3a18 } });
  tellTales(d, { y: h / 2 - 0.006 * k, below: false, gap: 0.0125 });
  S.disc(0, -h / 2 + 0.012 * k, 0.0065 * k, 0.002, TELL.amber, LAMP.BEACON, 12);
  S.frame();
  // the screens on their arms
  const view = (x, y, z, sw, sh, yaw, fn) => { S.tube([x, y - sh / 2, z + 0.02], [x + 0.02, yb - 0.05, z + 0.12], 0.014, BLACK, 7); screen(d, x, y, z, sw, sh, { tilt: 0.24, yaw, thick: 0.03, rim: 0.012, colour: 0x1a1c1f }); fn(); S.frame(); };
  view(ex - 0.34, ey - 0.17, ez + 0.6, 0.19, 0.135, 0.42, () => {
    S.poly(rounded(0, 0, 0.19, 0.135, 0.008), 0.0014, lit(0x9da097), A);
    S.poly([[-0.05, -0.06], [0.03, -0.06], [0.06, 0.0], [0.02, 0.05], [-0.03, 0.04], [-0.06, 0.0]], 0.002, lit(0x1f3fc0), A).poly([[-0.03, -0.012], [0.03, -0.02], [0.02, 0.05], [-0.02, 0.045]], 0.0026, lit(0x2fae4a), A).poly([[0.0, -0.05], [0.05, -0.05], [0.055, -0.01], [0.02, -0.02]], 0.0026, lit(0xe9c51c), A);
    S.poly([[-0.005, -0.012], [0.007, -0.012], [0.007, 0.008], [-0.005, 0.008]], 0.0032, lit(RED), A).poly(rounded(0, 0.06, 0.19, 0.015, 0.003), 0.002, 0x0a0b0d, A).text('78', -0.075, 0.06, 0.009, 0.0026, WHITE, A).text('CM', -0.055, 0.06, 0.007, 0.0026, DIM, A);
  });
  view(ex - 0.56, ey - 0.22, ez + 0.42, 0.235, 0.165, 0.72, () => {
    S.poly(rounded(0, 0.02, 0.235, 0.125, 0.008), 0.0014, lit(0x55768c), A).poly(rounded(0, -0.0615, 0.235, 0.042, 0.004), 0.0018, 0x0a0b0d, A);
    // (the machine from above and behind: its tracks, the blade ahead, the tiller)
    const at = (pts, colour, z) => S.poly(pts.map(([u, v]) => [0.045 + u * 0.9 - v * 0.35, 0.028 + v * 0.9 + u * 0.3]), z, colour, A);
    at([[-0.03, -0.03], [-0.018, -0.03], [-0.018, 0.03], [-0.03, 0.03]], 0x15171a, 0.0022); at([[0.018, -0.03], [0.03, -0.03], [0.03, 0.03], [0.018, 0.03]], 0x15171a, 0.0022);
    at([[-0.018, -0.024], [0.018, -0.024], [0.018, 0.024], [-0.018, 0.024]], lit(RED), 0.0028); at([[-0.012, 0.002], [0.012, 0.002], [0.012, 0.018], [-0.012, 0.018]], 0x18242e, 0.0034);
    at([[-0.042, 0.037], [0.042, 0.037], [0.042, 0.043], [-0.042, 0.043]], lit(0xd8dcdf), 0.0028); at([[-0.042, -0.044], [0.042, -0.044], [0.042, -0.036], [-0.042, -0.036]], lit(0xe0b51c), 0.0028);
    S.arc(-0.07, 0.024, 0.03, 0.036, 0, Math.PI * 2, 0.0022, lit(WHITE, 0.6), A).disc(-0.07, 0.024, 0.03, 0.0022, 0x0a0b0d, A).arc(-0.07, 0.024, 0.024, 0.028, -2.1, -1.3, 0.0028, lit(RED), A, 8);
    for (let i = 0; i < 6; i++) S.poly([[0.0 + i * 0.018, -0.078], [0.009 + i * 0.018, -0.078], [0.009 + i * 0.018, -0.078 + [0.02, 0.027, 0.014, 0.024, 0.03, 0.018][i]], [0.0 + i * 0.018, -0.078 + [0.02, 0.027, 0.014, 0.024, 0.03, 0.018][i]]], 0.0024, i === 4 ? lit(BLUE) : 0x6f808d, A);
    number(d, -0.07, 0.024, 0.016, kmh, { F: S.m, tilt: 0.24, yaw: 0.72, z: 0.0036 });
  });
  // the armrest: the grip leaning forward, the ball beside it, the keys in their coloured rings
  const ax = ex - 0.36, ay = ey - 0.5;
  S.box(0.17, 0.09, 0.62, ax, ay - 0.05, ez + 0.14, 0x26282c).box(0.11, 0.03, 0.26, ax + 0.02, ay + 0.012, ez - 0.02, 0x1b1c1f);
  S.tube([ax + 0.02, ay, ez + 0.34], [ax + 0.02, ay + 0.06, ez + 0.36], 0.022, BLACK, 8);
  S.skin(span(0, 1, 7).map((q) => { const a = q * 1.5 - 0.2, r = 0.019 + 0.008 * Math.sin(q * Math.PI), cx = ax + 0.02, cy = ay + 0.06 + 0.13 * Math.sin(a), cz = ez + 0.33 + 0.07 * Math.cos(a * 1.4); return Array.from({ length: 10 }, (_, i) => [cx + Math.cos(i * 0.628) * r, cy, cz + Math.sin(i * 0.628) * r]); }), 0x8f9499, { closed: true, flip: true });
  for (let i = 0; i < 8; i++) S.box(0.012, 0.012, 0.006, ax + 0.012 + (i % 2) * 0.017, ay + 0.08 + Math.floor(i / 2) * 0.024, ez + 0.375 - Math.floor(i / 2) * 0.008, BLACK);
  S.frame(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI, 0, 'YXZ')).setPosition(ax - 0.05, ay + 0.0, ez + 0.2));
  plate(S, 0, 0, 0.12, 0.34, 0.012, -0.004, 0x30343a, { r: 0.02 });
  for (let i = 0; i < 24; i++) { const u = -0.036 + (i % 3) * 0.036, v = 0.14 - Math.floor(i / 3) * 0.038, q = [0xc9a21a, 0x2f7fae, 0xa8322a, 0x7d848a][(i * 7) % 4]; S.arc(u, v, 0.0105, 0.0135, 0, Math.PI * 2, 0.0086, q, LAMP.BACKLIGHT, 12).disc(u, v, 0.0105, 0.009, 0xb9bdc1, 0, 12); }
  S.frame();
}
/** The train's desk: a U of grey sheet, its back leaning towards the driver: the speedometer and six small gauges in the middle,
 *  the radio with its blue keys and the handset at the left, the display in its ring of keys at the right */
function rail(d) {
  const { S, P, k, D, ex, ey, W, LAMP } = d, A = LAMP.ALWAYS, B = LAMP.BACKLIGHT, GREY = 0x5a5f65, DARK = 0x3f4449, table = ey - 0.5, z0 = D.edge - 0.22;
  // the table, cut away before the seat, the front under it
  S.box(2 * W + 0.1, 0.035, D.front - D.edge + 0.02, 0, table, (D.front + D.edge) / 2, GREY);
  for (const sx of [-1, 1]) S.box(W - 0.3, 0.035, 0.34, sx * (W + 0.36) / 2, table, D.edge - 0.16, GREY).box(W - 0.32, table - d.c.floor, 0.05, sx * (W + 0.38) / 2, (table + d.c.floor) / 2, D.edge - 0.28, DARK);
  S.box(2 * W, table - d.c.floor, 0.05, 0, (table + d.c.floor) / 2, D.edge + 0.12, DARK);
  // the back: the middle panel, the wings turned in, the ledge on top of all three
  const pw = 0.74, ph = 0.2, top = P.at[1] + 0.09;
  S.frame(d.F);
  plate(S, 0, -0.03, pw, ph + 0.06, 0.02, -0.0205, GREY, { r: 0.006 });
  plate(S, 0, 0.0, 0.156, 0.156, 0.006, -0.0002, 0x2d3034, { r: 0.008 });
  gauge(d, 0, 0, 0.064 * k, { kind: 'speed', skin: { ring: 0x9aa0a5, face: 0x0b0c0e, figure: 0xf1efe6, needle: 0xf4f4f0, lift: 0.006 } }, 0.9);
  for (let i = 0; i < 6; i++) { const x = 0.125 + (i % 3) * 0.062, y = 0.034 - Math.floor(i / 3) * 0.066; plate(S, x, y, 0.056, 0.056, 0.004, 0, 0x26292d, { r: 0.004 }); small(d, x, y, 0.021, [0.7, 0.62, 0.8, 0.3, 0.66, 0.5][i], 0.0046); }
  // (the timetable in its clip, the row of lamps)
  S.poly([[-0.235, -0.085], [-0.115, -0.085], [-0.115, 0.075], [-0.235, 0.075]], 0.001, 0xc9cbc6).box(0.05, 0.012, 0.006, -0.175, 0.072, 0.003, ALU);
  for (let i = 0; i < 9; i++) S.line(-0.226, 0.052 - i * 0.0145, -0.226 + [0.09, 0.07, 0.1, 0.06][i % 4], 0.052 - i * 0.0145, 0.0028, 0.0016, i ? 0x4d5257 : 0xb3201a);
  for (let i = 0; i < 5; i++) S.box(0.024, 0.014, 0.004, -0.33 + (i % 2) * 0.034, 0.05 - Math.floor(i / 2) * 0.026, 0.002, [0x2a5a34, 0x5a4412, 0x5a1c18, 0x2d3034, 0x2d3034][i], { lamp: i < 1 ? A : 0 });
  S.frame().box(pw + 0.04, 0.02, 0.1, ex, top + 0.012, P.at[2] + 0.02, DARK);
  const wing = (sx, fn) => {
    const x = ex + sx * 0.58, z = P.at[2] - 0.12, yaw = sx * -0.62;
    on(d, x, P.at[1] - 0.012, z, P.tilt, () => { plate(S, 0, -0.03, 0.47, ph + 0.05, 0.02, -0.0205, GREY, { r: 0.006 }); S.box(0.47, 0.02, 0.09, 0, ph / 2 + 0.012, -0.02, DARK); fn(); }, yaw);
  };
  wing(-1, () => { // (the right: the display, keys above and below, the block of keys beside it)
    plate(S, -0.075, 0, 0.27, 0.19, 0.012, -0.001, 0x24272b, { r: 0.008 });
    glass(d, -0.075, 0, 0.19, 0.13, 0.0112, { rim: 0, r: 0.004, ink: 0x0a1a20 });
    S.poly(rounded(-0.075, 0.055, 0.19, 0.018, 0.002), 0.0122, 0x1b4a8a, A).text('R 1846', -0.12, 0.055, 0.009, 0.0128, WHITE, A);
    clock(d, -0.005, 0.055, 0.009, { F: S.m, tilt: P.tilt, yaw: 0.62, z: 0.0134 });
    for (const [i, q] of ['DAVOS PLATZ', 'FRAUENKIRCH', 'GLARIS', 'FILISUR'].entries()) S.text(q, -0.095, 0.03 - i * 0.02, 0.0085, 0.0122, i ? 0x7f93a0 : WHITE, A).disc(-0.158, 0.03 - i * 0.02, 0.0034, 0.0122, i ? DIM : LED, A, 8);
    S.line(-0.158, 0.03, -0.158, -0.03, 0.0012, 0.0118, DIM, A);
    keys(d, -0.165, 0.083, 7, 0.018, 0.011, 0.012, 0.011, { colour: 0x4d5257, marks: [WHITE] }); keys(d, -0.165, -0.083, 7, 0.018, 0.011, 0.012, 0.011, { colour: 0x4d5257, marks: [WHITE] });
    keys(d, 0.09, 0.055, 16, 0.024, 0.024, 0.005, 0, { cols: 4, caps: [0xc46a1c, 0x3a3f45, 0x3a3f45, 0x3a3f45, , , , , 0x2d62a8, , , 0x2d62a8, 0xb3201a, , , 0x2d62a8], colour: 0x3a3f45, marks: [WHITE] });
    S.frame();
  });
  wing(1, () => { // (the left: the radio, the block of blue keys, the emergency brake's red knob)
    plate(S, 0.04, 0.012, 0.22, 0.13, 0.01, -0.001, 0x2d3136, { r: 0.006 });
    glass(d, 0.075, 0.03, 0.12, 0.062, 0.0092, { rim: 0.003, r: 0.003, ink: 0x0f1c16 });
    S.text('GSM-R', 0.06, 0.044, 0.009, 0.0104, 0x9fd8b0, A); lines(d, 0.024, 0.028, 0.09, 2, 0.013, 0.0104, 0x5f9a78);
    keys(d, -0.052, 0.058, 12, 0.017, 0.015, 0.005, 0.009, { cols: 3, colour: 0x2f62a4, marks: [WHITE] }); keys(d, 0.024, -0.022, 5, 0.018, 0.014, 0.006, 0.009, { colour: 0x4d5257, marks: [WHITE] });
    S.disc(-0.16, -0.03, 0.036, 0.001, 0xd9b51c, 0, 24).add(new THREE.CylinderGeometry(0.026, 0.022, 0.03, 18).rotateX(Math.PI / 2).translate(-0.16, -0.03, 0.016), 0xb3121b);
    S.frame();
  });
  // on the table: the handset in its cradle, coloured keys, a lever in its gate at the left hand (the right one is a part)
  S.box(0.055, 0.03, 0.2, ex + 0.62, table + 0.036, D.edge - 0.1, BLACK, { ry: -0.5 });
  for (const e of [-0.08, 0.08]) S.box(0.062, 0.045, 0.05, ex + 0.62 + Math.sin(-0.5) * e, table + 0.044, D.edge - 0.1 + Math.cos(-0.5) * e, BLACK, { ry: -0.5 });
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) S.box(0.026, 0.014, 0.02, ex + sx * (0.47 + i * 0.036), table + 0.024, z0 + 0.03, [0xb3201a, 0xc46a1c, 0xd0d3d5, 0x2d62a8, 0xd9b51c][i], { lamp: i === 4 ? B : 0 });
  S.box(0.1, 0.02, 0.24, ex + 0.36, table + 0.022, D.edge - 0.1, BLACK).tube([ex + 0.36, table + 0.03, D.edge - 0.1], [ex + 0.36, table + 0.12, D.edge - 0.115], 0.01, 0x8e9297, 6).box(0.06, 0.03, 0.03, ex + 0.36, table + 0.13, D.edge - 0.117, BLACK);
  S.box(0.21, 0.012, 0.28, ex - 0.02, table + 0.024, D.edge + 0.07, 0xd6d8d4, { ry: 0.06 }).box(0.2, 0.004, 0.13, ex - 0.03, table + 0.032, D.edge + 0.13, 0xd9632a, { ry: 0.06 });
  d.lever = [ex - 0.36, table + 0.022, D.edge - 0.1];
}

/** The dashboards by the `look` of a cockpit */
export const DASHES = { hatch, estate, suv, limousine, sport, gt, electric, lorry, tipper, plough, van, bus, groomer, rail };

/** The patrol car's own: the panel for the blue light on the board beside the screen, the handset */
export function patrol(d) {
  const { S, D, ey, LAMP } = d, y = ey - 0.262;
  on(d, -0.205, y, D.edge + 0.05, 0.36, () => {
    plate(S, 0, 0, 0.13, 0.078, 0.022, -0.022, BLACK, { r: 0.008 });
    for (let i = 0; i < 6; i++) { const u = -0.041 + (i % 3) * 0.041, v = 0.017 - Math.floor(i / 3) * 0.034; S.box(0.034, 0.026, 0.006, u, v, 0.003, 0x33373d).poly(rounded(u, v, 0.02, 0.013, 0.003, 2), 0.0066, [0x0b2a7a, 0x0b2a7a, 0x4a2a04, 0x8a8f95, 0x7a2a22, 0x3f7a4a][i], i < 3 ? LAMP.BEACON : LAMP.BACKLIGHT); }
  }, 0.3);
  handset(d, -0.33, y - 0.01, D.edge + 0.13);
}

// --- Without a cabin ---------------------------------------------------------------------------------------------------------------------
/**
 * The helicopter's panel (the pilot at the right; `m`: where the aircraft's middle lies in the panel's frame): a deep hood over three
 * upright displays, the engines' in the middle, the standby instrument between; before the pilot the horizon that
 * rolls, the airspeed and the height as numbers, the compass, the hand of the vertical speed.
 */
export function heliPanel(d, m, half, h) {
  const { S, LAMP } = d, A = LAMP.ALWAYS, w = 0.162, vh = h - 0.036, SKY = 0x1f6fc0, EARTH = 0x7a4a1c;
  hood(d, 2 * half - 0.02, h - 0.004, { x: m, r: 0.05, wall: 0.01, over: 0.15, under: 0.012, back: 0.12, inner: 0x111214, colour: 0x1d1f23 });
  S.poly(rounded(m, 0, 2 * half - 0.018, h - 0.004, 0.05), 0.0002, 0x15171a);
  const display = (x) => {
    plate(S, x, 0, w + 0.03, vh + 0.022, 0.008, 0.0002, 0x101113, { r: 0.006 });
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) S.box(0.007, 0.011, 0.003, x + sx * (w / 2 + 0.0075), (i - 2.5) * 0.03, 0.0095, 0x3a3d42).line(x + sx * (w / 2 + 0.0055), (i - 2.5) * 0.03, x + sx * (w / 2 + 0.0095), (i - 2.5) * 0.03, 0.0012, 0.0112, 0x9fb0bd, LAMP.BACKLIGHT);
    return S.poly(rounded(x, 0, w, vh, 0.003), 0.0084, INK, A);
  };
  const z = 0.009, compass = (x, y, r) => { S.arc(x, y, r - 0.0015, r, 0, Math.PI * 2, z, WHITE, A, 28); S.poly([[x - 0.004, y - 0.009], [x + 0.004, y - 0.009], [x, y + 0.012]], z + 0.001, 0xe0c020, A); };
  const horizon = (x, y, r) => { const top = [], low = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; top.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); low.push([x - Math.cos(a) * r, y - Math.sin(a) * r]); } S.poly(top, z, SKY, A).poly(low, z, EARTH, A).line(x - r, y, x + r, y, 0.0014, z + 0.0004, WHITE, A); };
  // before the pilot
  display(0);
  const hy = 0.045, r = 0.036;
  { // (the ball: a part, turning against the bank; the ladder on it)
    const B = new d.Sculpt(), top = [], low = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; top.push([Math.cos(a) * r, Math.sin(a) * r]); low.push([-Math.cos(a) * r, -Math.sin(a) * r]); }
    B.poly(top, 0, SKY, A).poly(low, 0, EARTH, A).line(-r, 0, r, 0, 0.0016, 0.0004, WHITE, A);
    for (const v of [-2, -1, 1, 2]) B.line(-0.006 * (3 - Math.abs(v)), v * 0.01, 0.006 * (3 - Math.abs(v)), v * 0.01, 0.0011, 0.0004, WHITE, A);
    d.parts.push({ geometry: B.geometry(), position: new THREE.Vector3(0, hy, z).applyMatrix4(d.F).toArray(), tilt: d.P.tilt, angle: (st) => st.entity.rollAngle || 0 });
  }
  S.line(-0.022, hy, -0.008, hy, 0.0026, z + 0.0014, 0xe0c020, A).line(0.008, hy, 0.022, hy, 0.0026, z + 0.0014, 0xe0c020, A).disc(0, hy, 0.0018, z + 0.0014, 0xe0c020, A, 8);
  for (const sx of [-1, 1]) {
    // (the tapes at both sides: the airspeed left, the height right)
    S.poly([[sx * 0.06 - 0.017, hy - 0.04], [sx * 0.06 + 0.017, hy - 0.04], [sx * 0.06 + 0.017, hy + 0.04], [sx * 0.06 - 0.017, hy + 0.04]], z, 0x18222c, A);
    for (let i = 0; i < 9; i++) S.line(sx * 0.043, hy - 0.036 + i * 0.009, sx * (i % 2 ? 0.047 : 0.05), hy - 0.036 + i * 0.009, 0.001, z + 0.0004, WHITE, A);
    S.poly(rounded(sx * 0.06, hy, 0.036, 0.017, 0.002, 2), z + 0.0008, 0x000000, A);
  }
  number(d, -0.06, hy, 0.0115, kmh, { colour: 0x9fe8b8, z: z + 0.0014 });
  number(d, 0.06, hy, 0.0095, (st) => Math.round(st.alt), { colour: LED, slots: 4, z: z + 0.0014 });
  S.text('km/h', -0.06, hy + 0.047, 0.0055, z, DIM, A).text('M', 0.06, hy + 0.047, 0.0055, z, DIM, A);
  compass(-0.018, -0.047, 0.036);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; S.line(-0.018 + Math.sin(a) * 0.029, -0.047 + Math.cos(a) * 0.029, -0.018 + Math.sin(a) * 0.0335, -0.047 + Math.cos(a) * 0.0335, i % 3 ? 0.0009 : 0.0016, z, WHITE, A); }
  gauge(d, 0.054, -0.047, 0.024, { kind: 'vsi', max: d.c.climbMax, skin: { lamp: A, ring: 0x2a3a48, face: 0x0a1119, figure: WHITE, needle: LED, slim: true, lift: z } });
  // the middle: the engines, the fuel; the other pilot's: the map; the standby instrument between them
  const mx = m + 0.06;
  display(mx);
  for (let i = 0; i < 4; i++) { const x = mx - 0.04 + (i % 2) * 0.08, y = 0.07 - Math.floor(i / 2) * 0.05; S.arc(x, y, 0.017, 0.019, -1.2, 2.1, z, LED, A, 16).arc(x, y, 0.017, 0.019, -2.1, -1.2, z, i % 3 ? AMBER : RED, A, 8).line(x, y, x - 0.012, y + 0.01, 0.0014, z + 0.0004, WHITE, A); }
  for (let i = 0; i < 4; i++) S.poly([[mx - 0.064 + i * 0.034, -0.032], [mx - 0.038 + i * 0.034, -0.032], [mx - 0.038 + i * 0.034, -0.02], [mx - 0.064 + i * 0.034, -0.02]], z, 0x18222c, A).text(['98', '72', '71', '99'][i], mx - 0.051 + i * 0.034, -0.026, 0.007, z + 0.0006, LED, A);
  S.poly(rounded(mx - 0.03, -0.062, 0.06, 0.02, 0.004), z, 0x1f5fae, A).text('480', mx - 0.03, -0.062, 0.009, z + 0.0006, WHITE, A).arc(mx + 0.042, -0.064, 0.02, 0.022, -2, 2, z, WHITE, A, 14).line(mx + 0.042, -0.064, mx + 0.054, -0.054, 0.0014, z + 0.0004, WHITE, A);
  const lx = m - (half - w / 2 - 0.035);
  display(lx);
  map(d, lx, 0.045, w - 0.012, 0.086, z - 0.0004, { bar: false });
  compass(lx, -0.05, 0.034);
  const sx = (lx + mx) / 2;
  plate(S, sx, 0.03, 0.082, 0.1, 0.007, 0.0002, 0x101113, { r: 0.005 });
  horizon(sx, 0.036, 0.026);
  keys(d, sx - 0.028, -0.052, 6, 0.022, 0.014, 0.006, 0.0004, { cols: 3, marks: [LED, WHITE, AMBER] });
  // (the red warnings over the middle)
  for (let i = 0; i < 3; i++) S.box(0.026, 0.009, 0.004, m + (i - 1) * 0.034 + 0.06, h / 2 - 0.0085, 0.006, 0x3a0c0a);
  return [mx, lx];
}
/** The quad's display on the bars: a wide pane in a dark housing, the speed as a hand and as a number, the tank, the drive */
export function tftPod(d, r) {
  const { S, LAMP } = d, A = LAMP.ALWAYS, w = 0.21, h = 0.128;
  hood(d, w + 0.006, h + 0.006, { r: 0.016, wall: 0.012, over: 0.028, under: 0.006, back: 0.045, inner: 0x101113, colour: 0x1c1e22 });
  S.poly(rounded(0, 0, w + 0.05, h + 0.046, 0.03), -0.044, 0x1c1e22);
  glass(d, 0, 0, w, h, 0.0004, { r: 0.008, rim: 0.004 });
  const x = -0.036;
  gauge(d, x, 0, r, { kind: 'speed', skin: { lamp: A, ring: 0xd9731a, face: 0x0a0d12, figure: 0xc2ccd4, needle: 0xff5a1a, slim: true } }, 0.92, r * 0.42);
  number(d, x, 0.002, 0.02, kmh, { z: 0.0045 });
  S.text('km/h', x, -0.0155, 0.0055, 0.0045, DIM, A);
  for (let i = 0; i < 8; i++) S.poly([[0.083, -0.045 + i * 0.0105], [0.095, -0.045 + i * 0.0105], [0.095, -0.037 + i * 0.0105], [0.083, -0.037 + i * 0.0105]], 0.0014, i < 6 ? 0x9fb0bd : 0x1b2430, A);
  S.text('F', 0.089, 0.05, 0.0085, 0.0014, WHITE, A).text('E', 0.089, -0.054, 0.0085, 0.0014, RED, A);
  S.text('H', 0.053, 0.03, 0.022, 0.0014, WHITE, A).text('4X4', 0.053, -0.002, 0.0095, 0.0014, 0xd9731a, A).text('78', 0.053, -0.026, 0.009, 0.0014, DIM, A);
  S.disc(0.034, 0.052, 0.0042, 0.0022, TELL.green, LAMP.LEFT, 10).disc(0.07, 0.052, 0.0042, 0.0022, TELL.green, LAMP.RIGHT, 10).disc(0.052, 0.052, 0.0042, 0.0022, TELL.blue, LAMP.HIGH_BEAM, 10);
}
/** An e-bike's: a small upright pane before the stem, the speed in a ring, the battery, the assistance */
export function bikeDisplay(d) {
  const { S, LAMP } = d, A = LAMP.ALWAYS, w = 0.074, h = 0.1;
  plate(S, 0, 0, w + 0.012, h + 0.012, 0.014, -0.0142, 0x121316, { r: 0.012 });
  glass(d, 0, 0.004, w, h - 0.008, 0.0002, { rim: 0, r: 0.006 });
  S.arc(0, 0.006, 0.0275, 0.0305, -2.3, 2.3, 0.0012, 0x231c33, A, 24);
  number(d, 0, 0.007, 0.0215, kmh, { slots: 2 });
  S.text('km/h', 0, -0.0125, 0.0048, 0.0014, DIM, A).text('TOUR', 0.0145, 0.0425, 0.0062, 0.0014, 0x9a7be0, A).text('82', -0.022, 0.0425, 0.0062, 0.0014, WHITE, A);
  for (let i = 0; i < 5; i++) S.poly([[-0.027 + i * 0.0112, -0.036], [-0.018 + i * 0.0112, -0.036], [-0.018 + i * 0.0112, -0.031], [-0.027 + i * 0.0112, -0.031]], 0.0014, i < 4 ? LED : 0x1b2430, A);
}

// --- The steering wheels --------------------------------------------------------------------------------------------------------------------
/** The rim's line at angle `a` (0 at the right, counter-clockwise) for a radius R: round, or flat at the bottom (and the top) */
const RIMS = {
  round: (a, R) => [Math.cos(a) * R, Math.sin(a) * R],
  flat: (a, R) => { const y = Math.sin(a) * R; return [Math.cos(a) * R, y < -0.8 * R ? -0.8 * R + (y + 0.8 * R) * 0.45 : y]; },
  box: (a, R) => { const c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 2.7) + Math.pow(Math.abs(s), 2.7), -1 / 2.7); return [c * q * R, s * q * R * 0.94]; }
};
/** A wheel in its own plane, turning about z (x to the driver's right, z towards the eye): `w` = { form, radius } */
export function steeringWheel(S, w) {
  const R = w.radius, RIM = 0x212327, HUB = 0x282a2e, SILVER = 0x83888e, half = w.form === 'half';
  const line = RIMS[w.form === 'electric' ? 'box' : ['car', 'suv', 'sport'].includes(w.form) ? 'flat' : 'round'];
  const tube = (a0, a1, n, r, colour) => S.skin(span(a0, a1, n).map((a) => { const [x, y] = line(a, R), l = Math.hypot(x, y); return Array.from({ length: 8 }, (_, i) => { const q = (i / 8) * Math.PI * 2, o = 1 + (Math.cos(q) * r) / l; return [x * o, y * o, Math.sin(q) * r]; }); }), colour, { closed: true });
  const thick = { lorry: 0.0165, half: 0.019, sport: 0.0185 }[w.form] || 0.017;
  if (half) tube(-0.5, Math.PI + 0.5, 26, thick, RIM); else tube(0, Math.PI * 2, 40, thick, RIM);
  // (a spoke from the hub to the rim: a flat arm, its inlay)
  const arm = (a, r0, wide, inlay = null, z = -0.012) => {
    const [x, y] = line(a, R), l = Math.hypot(x, y), m = (r0 + l) / 2;
    S.box(l - r0, wide, 0.016, Math.cos(a) * m, Math.sin(a) * m, z, HUB, { rz: a });
    if (inlay !== null) S.box((l - r0) * 0.84, wide * 0.22, 0.004, Math.cos(a) * m + Math.sin(a) * wide * 0.42, Math.sin(a) * m - Math.cos(a) * wide * 0.42, z + 0.009, inlay, { rz: a });
  };
  const pad = (pw, ph, r, colour = HUB, y = 0) => plate(S, 0, y, pw, ph, 0.03, -0.02, colour, { r, n: 5 });
  const buttons = (x) => { plate(S, x, 0.008, 0.052, 0.036, 0.006, -0.004, GLOSS, { r: 0.008 }); for (const e of [-0.014, 0, 0.014]) S.box(0.009, 0.009, 0.003, x + e, 0.008, 0.0035, 0x6d747b); };
  if (w.form === 'lorry') { // (four broad arms, a big keystone of a hub)
    for (const a of [0.28, Math.PI - 0.28, -0.72, Math.PI + 0.72]) arm(a, 0.07, 0.045);
    pad(0.17, 0.15, 0.04); plate(S, 0, 0.012, 0.13, 0.08, 0.006, 0.008, 0x303237, { r: 0.03 });
    for (const x of [-0.115, 0.115]) buttons(x);
  } else if (w.form === 'electric') { // (a cushion of a hub, two arms)
    for (const a of [0.02, Math.PI - 0.02]) arm(a, 0.06, 0.055);
    pad(0.15, 0.12, 0.022, 0x3a3e43); plate(S, 0, -0.068, 0.07, 0.022, 0.012, -0.012, 0x2b2e33, { r: 0.006 });
    for (const x of [-0.108, 0.108]) buttons(x);
  } else if (half) {
    for (const a of [0.1, Math.PI - 0.1]) arm(a, 0.03, 0.04);
    pad(0.1, 0.08, 0.02);
  } else if (w.form === 'gt') { // (a small round hub, two arms and a split one down)
    for (const a of [0.12, Math.PI - 0.12]) arm(a, 0.05, 0.034, SILVER);
    for (const e of [-0.13, 0.13]) arm(-Math.PI / 2 + e, 0.05, 0.014, SILVER);
    S.add(new THREE.CylinderGeometry(0.052, 0.062, 0.034, 28).rotateX(Math.PI / 2).translate(0, 0, -0.006), HUB).arc(0, 0, 0.049, 0.052, 0, Math.PI * 2, 0.0114, SILVER);
    for (const x of [-0.1, 0.1]) buttons(x);
    S.add(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 14).rotateX(Math.PI / 2).translate(0.078, -0.056, 0), 0x8a1a14);
  } else if (w.form === 'twin') { // (the big saloon's: round hub, silver arms swept down)
    for (const a of [0.1, Math.PI - 0.1]) { arm(a, 0.05, 0.042, SILVER); arm(a > 1 ? a + 0.18 : a - 0.18, 0.06, 0.012, SILVER); }
    for (const e of [-0.2, 0.2]) arm(-Math.PI / 2 + e, 0.05, 0.016, SILVER);
    S.add(new THREE.CylinderGeometry(0.056, 0.068, 0.036, 28).rotateX(Math.PI / 2).translate(0, 0, -0.006), HUB).arc(0, 0, 0.02, 0.023, 0, Math.PI * 2, 0.0124, SILVER);
    for (const x of [-0.106, 0.106]) buttons(x);
  } else { // (the compact's, the estate's, the SUV's and the sports car's)
    const s = w.form === 'sport';
    for (const a of [0.06, Math.PI - 0.06]) arm(a, 0.05, 0.044, SILVER);
    for (const e of [-0.32, 0.32]) arm(-Math.PI / 2 + e, 0.055, s ? 0.024 : 0.016, SILVER);
    if (s) S.add(new THREE.CylinderGeometry(0.054, 0.064, 0.034, 28).rotateX(Math.PI / 2).translate(0, 0, -0.006), HUB); else pad(0.122, 0.098, 0.036);
    for (const x of [-0.102, 0.102]) buttons(x);
    if (s) { tube(Math.PI / 2 - 0.05, Math.PI / 2 + 0.05, 4, thick + 0.0012, 0xc01a14); for (const x of [-0.07, 0.07]) S.box(0.03, 0.013, 0.012, x, 0.052, -0.004, 0xb3201a, { rz: x < 0 ? 0.5 : -0.5 }); }
  }
  if (!half && w.form !== 'twin') S.disc(0, 0.004, 0.0135, 0.0165, SILVER, 0, 18).disc(0, 0.004, 0.0105, 0.017, 0x3a3d42, 0, 18); // (a plain disc where the badge would be)
}
