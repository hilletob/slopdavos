import * as THREE from 'three/webgpu';
import { attribute, uniform } from 'three/tsl';
import { dialMax, dialSteps, dialAngle, shownKmh, revs, T3_COCKPIT, SNOWCAT_COCKPIT, RHB_COCKPIT, HELI_COCKPIT, BIKE_COCKPIT, CARGOBIKE_COCKPIT, CLUSTER_DROP } from './cockpit-specs.js';
import { FRAME } from './davos-frame.js';
import { driverScreenMesh } from './bus-signs.js';
import { buildSaloon, saloon } from './rhb-model.js';
import { ambulanceCab } from './ambulance-interior.js';

// js/cockpit.js
// The vehicles seen from the driver's seat (the camera preset 'pov', js/cameras.js): the interior around the eye — the
// dash with its instrument pod, a speedometer whose needle shows the HUD's speed, the steering wheel turning with the
// steering, the windscreen's pillars, the doors and seats, a hint of the bonnet — built the first time a kind of body
// is looked out of and hung on the vehicle only while the 'pov' camera sits in it. The numbers (where the eye sits,
// how each cabin is laid out) are js/cockpit-specs.js; the camera rides in the vehicle's frame by entity.pov.seat.
//
// Cost: a cockpit is a handful of draws (the fixed interior in one mesh, the wheel, a needle each dial), all of them
// on ONE material (cockpitMaterial: vertex colours, and a `lamp` number per vertex that makes it glow with the dials'
// backlight or a tell-tale), non-indexed, no textures (the dials' figures are strokes), no shadows cast. Nothing is
// allocated or written to the page while driving. The one exception is the line bus's screen beside its dials (the line,
// the next stop): a little matrix of dots with its own material (js/bus-signs.js), a part given as a `mesh`.
//
// Adding a vehicle (the helicopter, the groomer, the train ...): three things, all here and in the specs.
//   1. its interior:  registerCockpit('heli', (spec, kit) => ({ parts: [...] })): the parts in the vehicle's frame
//      (x to the driver's left, y up, z ahead). A part is { geometry | mesh, position?, tilt?, yaw?, axis?, angle?, parent? }:
//      the first ones without `angle` stand still; one with `angle(state)` turns about its own z (or `axis: 'y'`) by
//      what the function gives (state: { kmh, speed, top, rev, steer, entity, cm, dt }). `kit` has the Sculpt class
//      (boxes, beams, tubes and flat dial drawing into one geometry), kit.dial(), kit.needle(), kit.wheel() and
//      kit.speedMax. See buildCabin() and buildQuad(). A part with `place(aspect)` (-> { position, tilt, yaw?, scale? })
//      is set by the picture's aspect ratio.
//   2. its seat:      registerSeat('helicopter', (entity, cm) => cockpit | null, mount?): the cockpit ({ kind, key,
//      seat, ... }) of the entity of that mode right now. js/cameras.js needs entity.pov = { seat: [x, y, z] } to sit
//      there (and `anchor`, an Object3D, if the body is not entity.chassisPivot or entity.mesh; `pitch`, rad, to look
//      further down at rest, as the quad's rider does), or `camera.pov.seat` in the mode's js/vehicle-specs.js entry.
//      `mount(entity, cm)` gives { pov, povHide } once, when the cockpits are created (the modes whose entity never
//      changes its body). A cockpit's own `anchor` is what its interior hangs on, if not the camera's.
//   3. what to hide:  entity.povHide = [Object3D, ...] or a function giving them: the vehicle's own outside, hidden
//      while the interior shows (its back faces are culled from within, but its mirrors, handles and decks are not).
//      entity.cockpitShown is true meanwhile (a rider's figure is not drawn round the eye: js/gta-quads.js, the bikes
//      of js/controllers.js, the open seats of js/missions-work.js).
// The modes: the car and all it wears (the cabins and the quad, js/gta-takeover.js), the helicopter ('heli'), the snow
// groomer and the train's cab (cabins), the train's saloon for a passenger ('saloon', js/rhb-model.js), the bikes and the open work machines ('gauge'); a mission's work vehicle gets
// its cockpit from js/cockpit-specs.js workSeat().
// Lamps (the `lamp` number of a vertex; Sculpt's last argument): LAMP below. A cockpit's `beacon()` lights LAMP.BEACON.

/** What a vertex glows with: the dials' backlight at night, or a tell-tale while it is on */
export const LAMP = { NONE: 0, BACKLIGHT: 1, LEFT: 2, RIGHT: 3, HIGH_BEAM: 4, BEACON: 5, LIGHTS: 6, ALWAYS: 7, SPARE: 8 }; // (SPARE: the train's saloon under its lamps at night)
const NEAR = 0.1; // the camera's near plane in a cabin (the roof and the door are a hand's width away), m
const SALOON_LIGHT = 0.16;
const BACKLIGHT = 1.5, TELLTALE = 16; // the glow of a lit dial figure and of a tell-tale, times its own colour

// --- The one material -------------------------------------------------------------------------------------------------
const lampsA = uniform(new THREE.Vector4()), lampsB = uniform(new THREE.Vector4()); // the glow of lamps 1-4 and 5-8
const cabinLight = uniform(0.3); // the daylight that finds its way into a cabin, as a share of each colour
let material = null;
function cockpitMaterial() {
  if (material) return material;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.84, metalness: 0 });
  const colour = attribute('color', 'vec3'), id = attribute('lamp', 'float');
  const is = (k) => id.sub(k).abs().oneMinus().max(0); // (the lamp number is whole and the same over a face)
  const glow = is(1).mul(lampsA.x).add(is(2).mul(lampsA.y)).add(is(3).mul(lampsA.z)).add(is(4).mul(lampsA.w))
    .add(is(5).mul(lampsB.x)).add(is(6).mul(lampsB.y)).add(is(7).mul(lampsB.z)).add(is(8).mul(lampsB.w));
  m.colorNode = colour;
  m.emissiveNode = colour.mul(glow.add(cabinLight));
  m.name = 'Cockpit';
  return (material = m);
}

// --- Sculpt: boxes, beams and flat drawing into one non-indexed geometry -------------------------------------------------
const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const linear = (c) => (Array.isArray(c) ? c : (_c.setHex(c), [_c.r, _c.g, _c.b]));
/** The frame of a face looking back at the driver: at (x, y, z), leaning back by `tilt`; its x to the driver's right,
 *  y up the face, z out of it towards the eye */
export const faceFrame = (x, y, z, tilt = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-tilt, Math.PI, 0, 'YXZ')).setPosition(x, y, z);

// The figures' strokes on a 4 x 6 grid
const GLYPHS = {
  0: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]],
  1: [[[0.8, 4.8], [2.4, 6], [2.4, 0]]],
  2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [0, 0], [4, 0]]],
  3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3.1], [1.6, 3.1]], [[3, 3.1], [4, 2.2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  4: [[[3.1, 0], [3.1, 6], [0, 1.9], [4, 1.9]]],
  5: [[[4, 6], [0.3, 6], [0, 3.3], [3, 3.5], [4, 2.5], [4, 1], [3, 0], [1, 0], [0, 1]]],
  6: [[[3.8, 5.4], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [1, 3.5], [0, 2.6]]],
  7: [[[0, 6], [4, 6], [1.6, 0]]],
  8: [[[1, 3.2], [0, 4.1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4.1], [3, 3.2], [1, 3.2], [0, 2.2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [3, 3.2]]],
  9: [[[4, 3.4], [3, 2.5], [1, 2.5], [0, 3.5], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0.2, 0.6]]],
  '.': [[[1.7, 0], [2.3, 0], [2.3, 0.6], [1.7, 0.6], [1.7, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3.1], [3, 3.1]]],
  F: [[[4, 6], [0, 6], [0, 0]], [[0, 3.1], [3, 3.1]]],
  '-': [[[0.6, 3], [3.4, 3]]]
};

export class Sculpt {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.lamp = []; this.m = null; }
  get count() { return this.pos.length / 3; }
  /** What follows is drawn in this frame (a Matrix4; null: the vehicle's own) */
  frame(m = null) { this.m = m; return this; }
  /** A three.js geometry as it is (in the frame), in one colour (a hex number or linear [r, g, b]) */
  add(geometry, colour, lamp = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (this.m) g.applyMatrix4(this.m);
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = linear(colour);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.nor.push(n[i], n[i + 1], n[i + 2]);
      this.col.push(c[0], c[1], c[2]);
      this.lamp.push(lamp);
    }
    return this;
  }
  /** A box w (x) by h (y) by l (z), turned about x, y, z (in that order), its middle at (x, y, z) */
  box(w, h, l, x, y, z, colour, { rx = 0, ry = 0, rz = 0, lamp = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, l);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    return this.add(g.translate(x, y, z), colour, lamp);
  }
  /** A bar from a to b ([x, y, z]) with a cross-section of w by t */
  beam(a, b, w, t, colour, lamp = 0) {
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _v.length();
    const g = new THREE.BoxGeometry(w, len, t).applyQuaternion(_q.setFromUnitVectors(UP, _v.normalize()));
    return this.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), colour, lamp);
  }
  /** A round tube from a to b */
  tube(a, b, r, colour, seg = 8, lamp = 0) {
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _v.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg).applyQuaternion(_q.setFromUnitVectors(UP, _v.normalize()));
    return this.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), colour, lamp);
  }
  // --- flat drawing on the frame's face (x right, y up, at height z over it): convex outlines, counter-clockwise ---
  poly(points, z, colour, lamp = 0) {
    const c = linear(colour);
    _n.set(0, 0, 1);
    if (this.m) _n.transformDirection(this.m);
    for (let i = 1; i < points.length - 1; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) {
        _v.set(p[0], p[1], z);
        if (this.m) _v.applyMatrix4(this.m);
        this.pos.push(_v.x, _v.y, _v.z);
        this.nor.push(_n.x, _n.y, _n.z);
        this.col.push(c[0], c[1], c[2]);
        this.lamp.push(lamp);
      }
    }
    return this;
  }
  disc(cx, cy, r, z, colour, lamp = 0, seg = 28) {
    const pts = [];
    for (let i = 0; i < seg; i++) pts.push([cx + Math.cos((i / seg) * Math.PI * 2) * r, cy + Math.sin((i / seg) * Math.PI * 2) * r]);
    return this.poly(pts, z, colour, lamp);
  }
  /** A band between the radii r0 and r1 from the dial angle a0 to a1 (a0 < a1; 0: 12 o'clock, counter-clockwise) */
  arc(cx, cy, r0, r1, a0, a1, z, colour, lamp = 0, seg = 24) {
    const at = (a, r) => [cx - Math.sin(a) * r, cy + Math.cos(a) * r];
    for (let i = 0; i < seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg, b = a0 + ((a1 - a0) * (i + 1)) / seg;
      this.poly([at(a, r0), at(a, r1), at(b, r1), at(b, r0)], z, colour, lamp);
    }
    return this;
  }
  line(x0, y0, x1, y1, w, z, colour, lamp = 0) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
    return this.poly([[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]], z, colour, lamp);
  }
  /** Figures (0-9 and the point) `h` high, centred on (cx, cy) */
  text(str, cx, cy, h, z, colour, lamp = 0) {
    const u = h / 6, adv = 5.5 * u, w = str.length * adv - 1.5 * u, sw = u * 0.95;
    let x = cx - w / 2;
    for (const ch of str) {
      for (const stroke of GLYPHS[ch] || []) {
        for (let i = 0; i < stroke.length - 1; i++) {
          const a = stroke[i], b = stroke[i + 1];
          // (a little longer than the stroke, so that the corners close)
          const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ex = (dx / l) * 0.35, ey = (dy / l) * 0.35;
          this.line(x + (a[0] - ex) * u, cy - h / 2 + (a[1] - ey) * u, x + (b[0] + ex) * u, cy - h / 2 + (b[1] + ey) * u, sw, z, colour, lamp);
        }
      }
      x += adv;
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('lamp', new THREE.BufferAttribute(new Float32Array(this.lamp), 1));
    return g;
  }
}

// --- The kit: a dial, its needle, a steering wheel -----------------------------------------------------------------------
const FACE = 0x0b0c0e, BEZEL = 0x55595f, FIGURE = 0xe9e7df, NEEDLE = 0xff4a12, RED = 0xd8261c, BLACK = 0x1d1e21, GLASS = 0x6f7f8c;

/**
 * A dial drawn on the frame's face at (cx, cy): `d` = { kind: 'speed' | 'rpm' | 'fuel' | 'charge', max, red }. Gives back the
 * needle's angle for a state (js/cockpit-specs.js dialAngle), or null for a dial whose needle stands still (drawn).
 */
function dial(S, cx, cy, r, d, speedMax) {
  const B = LAMP.BACKLIGHT;
  S.arc(cx, cy, r, r + 0.0045, 0, Math.PI * 2, 0.0006, BEZEL).disc(cx, cy, r, 0.0009, FACE);
  const at = (a, k) => [cx - Math.sin(a) * r * k, cy + Math.cos(a) * r * k];
  const tick = (a, k0, k1, w, colour = FIGURE) => { const p = at(a, k0), q = at(a, k1); S.line(p[0], p[1], q[0], q[1], w, 0.0016, colour, B); };
  if (d.kind === 'fuel' || d.kind === 'charge') {
    // the tank (or the battery): empty, half, full on a short arc; the needle stands (there is no fuel in the game)
    const half = 0.9, level = 0.72;
    for (const [v, k, w] of [[0, 0.7, 0.0026], [0.25, 0.82, 0.0014], [0.5, 0.74, 0.002], [0.75, 0.82, 0.0014], [1, 0.7, 0.0026]]) tick(dialAngle(v, 1, half), k, 0.95, w, v === 0 ? RED : FIGURE);
    const p = at(dialAngle(level, 1, half), 0.86);
    S.line(cx, cy, p[0], p[1], 0.0024, 0.0022, NEEDLE, B).disc(cx, cy, r * 0.13, 0.003, BLACK, 0, 16);
    // (E and F under the ends of the arc, and the pump's mark, or a flash: what makes it a fuel gauge)
    for (const [v, ch, colour] of [[0, 'E', RED], [1, 'F', FIGURE]]) { const q = at(dialAngle(v, 1, half), 0.5); S.text(ch, q[0], q[1] - r * 0.05, r * 0.2, 0.0016, colour, B); }
    if (d.kind === 'charge') {
      for (const f of [[[0.05, -0.3], [-0.1, -0.49], [0.01, -0.49]], [[-0.05, -0.68], [0.1, -0.47], [-0.01, -0.47]]]) S.poly(f.map(([u, v]) => [cx + r * u, cy + r * v]), 0.0016, 0x58d08a, B);
      return null;
    }
    S.poly([[cx - r * 0.1, cy - r * 0.62], [cx + r * 0.06, cy - r * 0.62], [cx + r * 0.06, cy - r * 0.34], [cx - r * 0.1, cy - r * 0.34]], 0.0016, FIGURE, B);
    S.line(cx + r * 0.06, cy - r * 0.42, cx + r * 0.15, cy - r * 0.5, r * 0.035, 0.0016, FIGURE, B).line(cx + r * 0.15, cy - r * 0.5, cx + r * 0.15, cy - r * 0.62, r * 0.035, 0.0016, FIGURE, B);
    return null;
  }
  if (d.kind === 'alt') {
    // the altimeter: 0-9 round the whole face, a turn of the long hand 1000 m; the short hand (the caller's) the thousands
    for (let i = 0; i < 50; i++) {
      const a = -(i / 50) * Math.PI * 2, major = i % 5 === 0;
      tick(a, major ? 0.8 : 0.88, 0.96, major ? 0.002 : 0.0011);
      if (major) { const q = at(a, 0.62); S.text(String(i / 5), q[0], q[1], r * 0.2, 0.0016, FIGURE, B); }
    }
    return (s) => -((s.alt % 1000) / 1000) * Math.PI * 2;
  }
  if (d.kind === 'vsi') {
    // the vertical speed: nought at 9 o'clock, climbing over the top, sinking under it; m/s
    const span = (150 * Math.PI) / 180, m = d.max || 20, a0 = Math.PI / 2;
    for (let i = -8; i <= 8; i++) {
      const v = (i / 8) * m, major = i % 2 === 0, a = a0 - (v / m) * span;
      tick(a, major ? 0.8 : 0.88, 0.96, major ? 0.002 : 0.0011);
      // (figures at the half and the full deflection, up and down)
      if (i !== 0 && i % 4 === 0) { const q = at(a, 0.6); S.text(String(Math.abs(Math.round(v))), q[0], q[1], r * 0.19, 0.0016, FIGURE, B); }
    }
    { const q = at(a0, 0.62); S.text('0', q[0], q[1], r * 0.2, 0.0016, FIGURE, B); }
    return (s) => a0 - Math.max(-1, Math.min(1, s.climb / m)) * span;
  }
  const speed = d.kind === 'speed', max = speed ? speedMax : d.max;
  const steps = speed ? dialSteps(max) : { label: 1, major: 1, minor: 0.5 };
  const n = Math.round(max / steps.minor), whole = (v, s) => Math.abs(v / s - Math.round(v / s)) < 1e-6;
  if (d.red) S.arc(cx, cy, r * 0.88, r * 0.96, dialAngle(max, max), dialAngle(d.red, max), 0.0013, RED, B);
  for (let i = 0; i <= n; i++) {
    const v = i * steps.minor, a = dialAngle(v, max), major = whole(v, steps.major);
    tick(a, major ? 0.78 : 0.87, 0.96, major ? 0.0021 : 0.0012);
    if (whole(v, steps.label)) { const p = at(a, 0.58); S.text(String(Math.round(v)), p[0], p[1], r * 0.19, 0.0016, FIGURE, B); }
  }
  return speed ? (s) => dialAngle(s.kmh, max) : (s) => dialAngle(s.rev * max, max);
}
/** A needle for a dial of radius r: turning about its own origin, pointing up at angle 0 */
function needle(r, reach = 0.9, colour = NEEDLE) {
  const S = new Sculpt(), w = reach < 0.75 ? 0.0036 : 0.0024;
  S.poly([[-w, -r * 0.2], [w, -r * 0.2], [w * 0.45, r * reach], [-w * 0.45, r * reach]], 0, colour, LAMP.BACKLIGHT);
  S.disc(0, 0, r * 0.15, 0.0012, BLACK, 0, 16);
  return S.geometry();
}
/** A steering wheel in its own plane (turning about z): `w` = { radius, spokes } */
function wheel(w) {
  const S = new Sculpt(), R = w.radius, RIM = 0x2f3136, HUB = 0x3b3e44;
  S.add(new THREE.TorusGeometry(R, 0.0165, 8, 30), RIM);
  const spoke = (a, width) => S.box(R - 0.02, width, 0.014, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, -0.012, HUB, { rz: a });
  if (w.spokes === 'bar') {
    // the T3's: a padded bar from rim to rim, broad in the middle, its pad and a plain emblem in it
    const bar = (k, half) => [[-half, -0.021 * k], [-half * 0.35, -0.045 * k], [half * 0.35, -0.045 * k], [half, -0.021 * k], [half, 0.021 * k], [half * 0.4, 0.034 * k], [-half * 0.4, 0.034 * k], [-half, 0.021 * k]];
    const slab = (points, depth, z, colour) => S.add(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }).translate(0, 0, z), colour);
    slab(bar(1, R - 0.012), 0.02, -0.024, HUB);
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) S.box(0.0035, 0.046 - i * 0.002, 0.004, sx * (0.072 + i * 0.014), -0.004, 0.0015, 0x2b2d31);
    slab([[-0.052, -0.032], [0.052, -0.032], [0.052, 0.024], [-0.052, 0.024]], 0.006, -0.002, 0x2e3035);
    S.add(new THREE.CylinderGeometry(0.03, 0.05, 0.06, 14).rotateX(Math.PI / 2).translate(0, 0, -0.052), HUB);
    S.arc(0, -0.004, 0.0165, 0.0195, 0, Math.PI * 2, 0.0088, 0x9ea4a9);
    return S.geometry();
  }
  if (w.spokes === 2) { spoke(Math.PI - 0.16, 0.05); spoke(0.16, 0.05); }
  else if (w.spokes === 4) for (const a of [0.5, Math.PI - 0.5, Math.PI + 0.5, -0.5]) spoke(a, 0.032);
  else { spoke(Math.PI, 0.04); spoke(0, 0.04); spoke(-Math.PI / 2, 0.045); }
  S.add(new THREE.CylinderGeometry(R * 0.3, R * 0.34, 0.035, 18).rotateX(Math.PI / 2).translate(0, 0, -0.012), HUB);
  S.disc(0, 0, R * 0.11, 0.0065, 0x8d9197, 0, 14); // the badge
  return S.geometry();
}

// --- The builders ---------------------------------------------------------------------------------------------------------
const BUILDERS = new Map();
/** A kind of cockpit: build(spec, kit) -> { parts: [{ geometry, position, tilt, yaw, axis, angle, parent }], paint: { part, start, count } } */
export function registerCockpit(kind, build) { BUILDERS.set(kind, build); }
const SEATS = new Map(), MOUNTS = new Map();
/** A mode's cockpit: seat(entity, cm) -> the cockpit ({ kind, key, seat, ... }, js/cockpit-specs.js) or null;
 *  mount(entity, cm) -> { pov, povHide } for the entity, once (createCockpits) */
export function registerSeat(mode, seat, mount = null) { SEATS.set(mode, seat); if (mount) MOUNTS.set(mode, mount); else MOUNTS.delete(mode); }

/** A closed cabin (js/cockpit-specs.js cabin()): everything round the driver in one mesh, the wheel, the needles */
function buildCabin(c, kit) {
  const S = new Sculpt(), t = c.trim, [ex, ey, ez] = c.seat, s = c.screen;
  const W = c.halfW, RW = c.roofHalfW, back = c.back.z, front = c.dash.front, bus = c.back.kind === 'saloon';
  const lean = Math.atan2(W - RW, c.roof - c.belt); // the side glass leaning in
  const screenZ = (y) => s.z0 + (s.z1 - s.z0) * Math.min(1, Math.max(0, (y - s.y0) / (s.y1 - s.y0)));
  const parts = [];

  // the floor, the ceiling, the rails over the side windows
  if (bus) {
    // (low floor: the saloon and the door's step down there, the driver on a platform)
    S.box(2 * W + 0.3, 0.04, front - back, 0, 0.34, (front + back) / 2, t.floor);
    S.box(W + 0.02, c.floor - 0.34, front - (ez - 0.5), W / 2 + 0.14, (c.floor + 0.34) / 2, (front + ez - 0.5) / 2, 0x2b2e32);
  } else S.box(2 * W + 0.3, 0.04, front - back, 0, c.floor - 0.02, (front + back) / 2, t.floor);
  S.box(2 * RW + 0.12, 0.05, s.z1 - back + 0.1, 0, c.roof + 0.025, (s.z1 + back) / 2 + 0.05, t.liner);
  for (const sx of [-1, 1]) S.box(0.075, 0.075, s.z1 - back, sx * (RW + 0.02), c.roof - 0.012, (s.z1 + back) / 2, t.liner);

  // the sides under the belt line: the doors' panels with their caps and armrests; the bus's glazed door on the right
  const side = (sx, z0, z1, sill = c.belt, y0 = bus ? 0.34 : c.floor) => {
    S.box(0.05, sill - y0, z1 - z0, sx * (W + 0.03), (sill + y0) / 2, (z0 + z1) / 2, t.panel);
    S.box(0.08, 0.03, z1 - z0, sx * (W + 0.025), sill, (z0 + z1) / 2, t.dash);
  };
  const post = (sx, z, w = 0.1, y0 = c.belt) => S.box(0.06, Math.hypot(W - RW, c.roof - y0) + 0.04, w, sx * ((W + RW) / 2 + 0.02), (y0 + c.roof) / 2, z, t.pillar, { rz: sx * lean });
  side(1, back, front);
  if (c.door) {
    side(-1, back, c.door[0]);
    side(-1, c.door[1], front);
    side(-1, c.door[0], c.door[1], 0.62);
    for (const z of [c.door[0], (c.door[0] + c.door[1]) / 2, c.door[1]]) post(-1, z, 0.07, 0.62);
  } else side(-1, back, front);
  for (const sx of [-1, 1]) S.box(0.06, 0.04, 0.3, sx * (W - 0.02), c.belt - 0.2, ez - 0.02, t.dash); // the armrests
  // the pillars: the windscreen's, then one at each given z (a bus: every bay to the back)
  for (const sx of [-1, 1]) {
    if (!c.extras.includes('t3')) S.beam([sx * (W + 0.02), s.y0 - 0.05, s.z0 + 0.01], [sx * (RW + 0.02), s.y1 + 0.03, s.z1], 0.058, 0.055, t.pillar);
    for (const z of c.pillars) post(sx, z, 0.085);
    if (bus) for (let z = c.pillars[0] - 1.45; z > back + 0.5; z -= 1.45) post(sx, z, 0.08);
  }
  // the windscreen's head, the sun visors, the wipers at its foot
  S.box(2 * RW + 0.12, 0.075, 0.1, 0, s.y1 + 0.02, s.z1 - 0.02, t.liner);
  for (const sx of bus ? [1] : [-1, 1]) S.box(0.36, 0.016, 0.13, sx * ex, s.y1 - 0.012, s.z1 - 0.1, t.panel, { rx: -0.1 });
  for (const x of [ex + 0.02, -ex + 0.1]) S.beam([x + 0.3, s.y0 + 0.022, s.z0 + 0.03], [x - 0.3, s.y0 + 0.034, s.z0 + 0.012], 0.014, 0.02, BLACK);

  // the rear end
  if (c.back.kind === 'window') {
    const sill = c.back.sill, head = c.back.head ?? back;
    S.box(2 * W + 0.12, sill - c.floor, 0.06, 0, (sill + c.floor) / 2, back - 0.03, t.panel);
    for (const sx of [-1, 1]) S.beam([sx * (W + 0.02), sill - 0.03, back], [sx * (RW + 0.02), c.roof, head], 0.1, 0.1, t.pillar);
    S.box(2 * RW + 0.12, 0.08, 0.1, 0, c.roof - 0.015, head - 0.02, t.liner);
  } else if (c.back.kind === 'wall') {
    // a lorry's cab: the wall behind the seats with its window
    const y0 = c.belt + 0.22, y1 = c.roof - 0.16, hw = 0.46;
    S.box(2 * W + 0.12, y0 - c.floor, 0.05, 0, (y0 + c.floor) / 2, back - 0.025, t.panel);
    S.box(2 * W + 0.12, c.roof - y1 + 0.05, 0.05, 0, (c.roof + y1) / 2 + 0.025, back - 0.025, t.liner);
    for (const sx of [-1, 1]) S.box(W - hw + 0.06, y1 - y0, 0.05, sx * (hw + (W - hw + 0.06) / 2), (y0 + y1) / 2, back - 0.025, t.liner);
  } else {
    // the bus: the screen behind the driver, the rows of seats down the saloon, the handrails, the end wall
    S.box(W - ex + 0.5, ey - 0.2 - c.floor, 0.04, (W + ex - 0.5) / 2 + 0.02, (ey - 0.2 + c.floor) / 2, ez - 0.5, t.panel);
    S.box(2 * W + 0.12, c.roof - 0.3, 0.06, 0, (c.roof + 0.34) / 2, back - 0.03, 0x1c1e21);
    const RAIL = 0xe2b310;
    let row = 0;
    for (let z = ez - 1.25; z > back + 0.7; z -= 0.78) {
      for (const sx of [-1, 1]) {
        if (sx < 0 && z > c.door[0] - 0.5) continue; // (the door's standing room)
        S.box(0.88, 0.5, 0.07, sx * 0.72, 1.16, z, t.seat, { rx: 0.1 });
        S.box(0.88, 0.09, 0.42, sx * 0.72, 0.82, z + 0.22, t.seat);
        S.box(0.84, 0.44, 0.36, sx * 0.72, 0.56, z + 0.2, 0x2b2e32);
        if (row % 2 === 0) S.tube([sx * 0.27, 1.38, z], [sx * 0.27, c.roof, z], 0.016, RAIL, 6);
      }
      row++;
    }
    for (const sx of [-1, 1]) S.tube([sx * 0.27, c.roof - 0.22, ez - 1.0], [sx * 0.27, c.roof - 0.22, back + 0.4], 0.016, RAIL, 6);
    S.tube([ex - 0.5, c.floor, ez - 0.5], [ex - 0.5, c.roof, ez - 0.5], 0.018, RAIL, 6);
  }

  // the dash: one block from the windscreen's foot back to the pod, down to the floor; its pad; the pod on it
  const D = c.dash, depth = D.front - D.edge, low = bus ? 0.34 : c.floor;
  S.box(2 * W + 0.12, D.top - low, depth, 0, (D.top + low) / 2, (D.front + D.edge) / 2, t.dash);
  S.box(2 * W + 0.12, 0.014, depth + 0.012, 0, D.top + 0.007, (D.front + D.edge) / 2 - 0.006, t.pad);
  // (a dash lower than the windscreen's foot: the wall up to it)
  if (s.y0 - D.top > 0.02 && !c.extras.includes('t3')) S.box(2 * W + 0.12, s.y0 - D.top + 0.03, D.front - s.z0, 0, (s.y0 + D.top) / 2 + 0.015, (D.front + s.z0) / 2 + 0.005, t.dash);
  const P = c.cluster, k = P.scale ?? 1, F = faceFrame(P.at[0], P.at[1], P.at[2], P.tilt);
  S.frame(F);
  S.box(P.width + 0.03 * k, P.height + 0.02 * k, 0.13 * k, 0, 0, -0.067 * k, t.dash);
  S.box(P.width + 0.05 * k, 0.016 * k, 0.185 * k, 0, P.height / 2 + 0.016 * k, -0.037 * k, t.pad); // the hood over the dials
  for (const sx of [-1, 1]) S.box(0.014 * k, P.height + 0.02 * k, 0.165 * k, sx * (P.width / 2 + 0.018 * k), 0.004 * k, -0.047 * k, t.pad);
  S.poly([[-P.width / 2, -P.height / 2], [P.width / 2, -P.height / 2], [P.width / 2, P.height / 2], [-P.width / 2, P.height / 2]], 0.0003, FACE);
  // the dials, left to right; the tell-tales between them
  const n = c.dials.length, span = c.dialsAt ? 2 * (c.dialsAt * k + P.r) : P.width - 0.03 * k, gap = n > 1 ? (span - 2 * P.r) / (n - 1) : 0;
  c.dials.forEach((d, i) => {
    const r = d.kind === 'speed' ? P.r : P.r * 0.9, cx = n > 1 ? -span / 2 + P.r + gap * i : 0, cy = -0.006 * k;
    const angle = dial(S, cx, cy, r, d, kit.speedMax);
    if (angle) {
      const at = new THREE.Vector3(cx, cy, 0.005).applyMatrix4(F);
      parts.push({ geometry: needle(r), position: at.toArray(), tilt: P.tilt, angle });
    }
  });
  const T = TELLTALES, ty = P.height / 2 - 0.02 * k, lamp = (pts, colour, id) => S.poly(pts.map(([x, y]) => [x * k, ty + y * k]), 0.0012, colour, id);
  lamp([[-0.03, 0], [-0.018, -0.009], [-0.018, 0.009]], T.green, LAMP.LEFT);
  lamp([[-0.019, -0.004], [-0.009, -0.004], [-0.009, 0.004], [-0.019, 0.004]], T.green, LAMP.LEFT);
  lamp([[0.03, 0], [0.018, 0.009], [0.018, -0.009]], T.green, LAMP.RIGHT);
  lamp([[0.009, -0.004], [0.019, -0.004], [0.019, 0.004], [0.009, 0.004]], T.green, LAMP.RIGHT);
  S.disc(0, ty - 0.02 * k, 0.0065 * k, 0.0012, T.blue, LAMP.HIGH_BEAM, 12);
  S.disc(0, ty - 0.04 * k, 0.005 * k, 0.0012, T.green, LAMP.LIGHTS, 12);
  if (c.extras.includes('t3')) t3Pod(S, P, k, c.dialsAt * k, t);
  // (the patrol car's blue light, a works vehicle's beacon)
  if (c.extras.includes('blue')) S.disc(0, -P.height / 2 + 0.016 * k, 0.0075 * k, 0.0012, T.blue, LAMP.BEACON, 12);
  if (c.extras.includes('beacon')) S.disc(0, -P.height / 2 + 0.016 * k, 0.0075 * k, 0.0012, T.amber, LAMP.BEACON, 12);
  S.frame();
  // (a pod that stands clear of the dash: its foot)
  const podLow = P.at[1] - (P.height / 2 + 0.01 * k) * Math.cos(P.tilt);
  if (podLow > D.top + 0.015) S.box(0.3 * k, podLow - D.top + 0.06, 0.12 * k, ex, (podLow + D.top) / 2 + 0.01, P.at[2] + 0.07 * k, t.dash);

  // the dash's face: the radio with its lit display, the vents, the glovebox
  const fz = D.edge - 0.004, fy = D.top - 0.075;
  if (c.extras.includes('radio')) {
    S.box(0.2, 0.06, 0.012, bus ? ex - 0.36 : 0, fy - 0.06, fz, FACE);
    S.box(0.085, 0.022, 0.006, (bus ? ex - 0.36 : 0) + 0.035, fy - 0.058, fz - 0.007, 0x2c8f9c, { lamp: LAMP.BACKLIGHT });
  }
  if (c.extras.includes('t3')) t3Dash(S, c, t, fy, fz);
  else for (const x of [0.1, -0.1, W - 0.1, -W + 0.1]) S.box(0.11, 0.04, 0.01, x, fy + 0.012, fz, FACE);
  if (!bus) S.box(0.4, 0.15, 0.008, -ex, fy - 0.14, fz, t.pad);

  // the steering column and its stalks (the wheel itself turns: a part); a train's desk has none
  const Wh = c.wheel;
  if (Wh) {
    S.frame(faceFrame(Wh.at[0], Wh.at[1], Wh.at[2], Wh.rake));
    S.add(new THREE.CylinderGeometry(0.03, 0.036, 0.42, 10).rotateX(Math.PI / 2).translate(0, 0, -0.23), t.dash);
    S.box(0.19, 0.012, 0.018, 0.13, 0.012, -0.075, BLACK, { rz: -0.12 });
    S.box(0.19, 0.012, 0.018, -0.13, 0.012, -0.075, BLACK, { rz: 0.12 });
    S.frame();
    parts.push({ geometry: wheel(Wh), position: Wh.at, tilt: Wh.rake, angle: (st) => st.steer * Wh.ratio });
  }

  // the seats: the driver's (low: one looks over it), the passenger's with its headrest, the rows behind
  const cushion = ey - 0.74;
  S.box(0.5, 0.12, 0.5, ex, cushion, ez - 0.02, t.seat);
  S.box(0.46, 0.4, 0.1, ex, ey - 0.5, ez - 0.22, t.seat);
  if (!bus && !c.single) {
    S.box(0.5, 0.12, 0.5, -ex, cushion, ez - 0.02, t.seat);
    S.box(0.46, 0.62, 0.1, -ex, ey - 0.42, ez - 0.22, t.seat, { rx: 0.08 });
    S.box(0.25, 0.17, 0.09, -ex, ey + 0.01, ez - 0.25, t.seat);
  }
  if (c.extras.includes('joysticks')) {
    // the groomer's armrests with a joystick each (the blade's and the tiller's)
    for (const sx of [-1, 1]) {
      S.box(0.11, 0.05, 0.56, ex + sx * 0.33, ey - 0.5, ez + 0.18, t.dash);
      S.tube([ex + sx * 0.33, ey - 0.48, ez + 0.38], [ex + sx * 0.33, ey - 0.37, ez + 0.4], 0.012, BLACK, 6);
      S.add(new THREE.SphereGeometry(0.026, 10, 8).translate(ex + sx * 0.33, ey - 0.36, ez + 0.4), BLACK);
    }
  }
  if (c.extras.includes('lever')) {
    // the train's power and brake lever in its gate at the right hand: forward to drive, back to brake (a part)
    const at = [ex - 0.36, D.top + 0.012, D.edge + 0.1];
    S.box(0.09, 0.012, 0.2, at[0], at[1], at[2], BLACK);
    const L = new Sculpt();
    L.tube([0, 0, 0], [0, 0.11, 0], 0.011, 0x8e9297, 6).add(new THREE.SphereGeometry(0.027, 10, 8).translate(0, 0.125, 0), RED);
    parts.push({ geometry: L.geometry(), position: at, axis: 'x', angle: (st) => ((st.cm.keys?.forward ? 1 : 0) - (st.cm.keys?.backward ? 1 : 0)) * 0.5 });
  }
  if (c.extras.includes('screen')) {
    // the desk's display beside the dial: lit lines on a dark pane
    const M = faceFrame(ex + 0.3, P.at[1] - 0.01, P.at[2] + 0.03, P.tilt);
    S.frame(M).box(0.2, 0.14, 0.03, 0, 0, -0.016, BLACK);
    S.poly([[-0.09, -0.06], [0.09, -0.06], [0.09, 0.06], [-0.09, 0.06]], 0.0006, 0x0d1a24, LAMP.ALWAYS);
    for (let i = 0; i < 4; i++) S.line(-0.075, 0.04 - i * 0.025, 0.02 + (i % 2) * 0.05, 0.04 - i * 0.025, 0.006, 0.0012, i === 0 ? 0x2c8f9c : 0x5c8a4a, LAMP.ALWAYS);
    S.frame();
  }
  if (c.extras.includes('nose')) {
    // the train's nose from within: the broad light pillars beside the windscreen, the blind rolled up over it
    for (const sx of [-1, 1]) S.beam([sx * 0.97, s.y0 - 0.08, s.z0 - 0.17], [sx * 1.09, s.y1 + 0.05, s.z1 - 0.2], 0.17, 0.05, t.liner);
    S.box(1.9, 0.06, 0.06, 0, s.y1 - 0.02, s.z1 - 0.04, BLACK);
  }
  if (c.extras.includes('line')) {
    // the line bus's screen: line, next stop, distance. On its arm at the driver's right hand, turned towards them;
    // on a phone held upright, where one sees no further than the pod, in the pod over the rev counter
    const w = 0.205, h = w / 2, A = new Sculpt();
    A.box(w + 0.02, h + 0.02, 0.026, 0, 0, -0.0145, BLACK);
    const at = [ex - 0.335, P.at[1] + 0.045, P.at[2] - 0.05], inPod = new THREE.Vector3(-P.width * 0.25, 0.006 * k, 0.03).applyMatrix4(F).toArray();
    S.tube([at[0], at[1], at[2] + 0.025], [at[0], at[1] - 0.1, at[2] + 0.13], 0.012, BLACK, 6).tube([at[0], at[1] - 0.095, at[2] + 0.13], [at[0], D.top - 0.05, at[2] + 0.14], 0.012, BLACK, 6);
    parts.push({
      geometry: A.geometry(),
      place: (aspect) => (aspect < 1.1 ? { position: inPod, tilt: P.tilt, scale: (P.width * 0.39) / w } : { position: at, tilt: P.tilt, yaw: -0.36, scale: 1 })
    });
    parts.push({ mesh: driverScreenMesh(w), parent: parts.length });
  }
  if (c.extras.includes('ambulance')) ambulanceCab(S, c, kit, parts);
  // what is seen of the vehicle itself outside the glass
  for (const o of c.outside || []) S.box(o.size[0], o.size[1], o.size[2], o.at[0], o.at[1], o.at[2], o.colour, { rx: o.rx || 0, ry: o.ry || 0 });
  for (const z of c.benches) {
    S.box(2 * W - 0.14, 0.56, 0.1, 0, ey - 0.4, z, t.seat, { rx: 0.08 });
    S.box(2 * W - 0.14, 0.12, 0.48, 0, cushion, z + 0.26, t.seat);
    for (const x of [-W * 0.55, W * 0.55]) S.box(0.25, 0.16, 0.09, x, ey - 0.03, z - 0.03, t.seat);
  }
  // between the seats: a car's console with its lever, or the long stick from the floor
  if (c.extras.includes('console')) {
    const top = cushion + 0.1;
    S.box(0.2, top - c.floor, D.edge - (ez - 0.4), 0, (top + c.floor) / 2, (D.edge + ez - 0.4) / 2, t.dash);
    S.tube([0, top, ez + 0.2], [0, top + 0.1, ez + 0.18], 0.012, BLACK, 6);
    S.add(new THREE.SphereGeometry(0.027, 10, 8).translate(0, top + 0.11, ez + 0.18), BLACK);
    S.box(0.045, 0.03, 0.2, -0.045, top + 0.022, ez - 0.12, BLACK, { rx: -0.25 });
  } else if (c.extras.includes('stick')) {
    S.tube([0.02, c.floor, ez + 0.44], [0.07, ey - 0.52, ez + 0.3], 0.011, 0x8e9297, 6);
    S.add(new THREE.SphereGeometry(0.028, 10, 8).translate(0.07, ey - 0.5, ez + 0.3), BLACK);
    if (c.extras.includes('t3')) S.add(new THREE.CylinderGeometry(0.03, 0.075, 0.12, 10).translate(0.025, c.floor + 0.05, ez + 0.43), BLACK); // (its rubber boot)
  }
  if (c.extras.includes('taximeter')) {
    // the taximeter on the dash, its fare lit
    const M = faceFrame(-0.16, D.top + 0.045, D.edge + 0.07, 0.25);
    S.frame(M).box(0.13, 0.062, 0.05, 0, 0, -0.026, BLACK);
    S.text('6.80', 0, 0, 0.026, 0.0012, 0xff3b24, LAMP.ALWAYS).frame();
  }

  // the mirrors: the inside one hanging from the windscreen's head, the door mirrors outside the side windows
  if (c.mirror) {
    const y = s.y1 - 0.085, z = screenZ(y) - 0.075;
    S.box(0.25, 0.072, 0.024, 0, y, z, BLACK);
    S.box(0.228, 0.054, 0.004, 0, y, z - 0.013, GLASS);
    S.tube([0, y + 0.03, z + 0.01], [0, s.y1 + 0.01, s.z1 + 0.03], 0.008, BLACK, 5);
  }
  const shell = c.paint || 0x1a1b1e;
  let paint = null;
  const start = S.count;
  if (c.extras.includes('t3')) t3Frames(S, c, shell);
  if (c.mirrors === 'car') {
    for (const sx of [-1, 1]) {
      const x = sx * (W + 0.19), y = c.belt + 0.04, z = s.z0 - 0.16;
      S.box(0.15, 0.095, 0.07, x, y, z, shell, { ry: sx * 0.12 });
      S.box(0.085, 0.03, 0.05, sx * (W + 0.1), y - 0.025, z, BLACK);
    }
  }
  // the bonnet: the body's own top ahead of the windscreen, in its paint
  if (c.bonnet) {
    const B = c.bonnet, cols = [-1.04, -1, -0.6, 0, 0.6, 1, 1.04];
    const P3 = B.map(([z, hw, y, crown]) => cols.map((k) => new THREE.Vector3(k * hw, Math.abs(k) > 1 ? y - 0.07 : y + crown * (1 - k * k), z)));
    const nrm = (i, j) => {
      const a = P3[Math.min(B.length - 1, i + 1)][j], b = P3[Math.max(0, i - 1)][j], l = P3[i][Math.min(cols.length - 1, j + 1)], r = P3[i][Math.max(0, j - 1)];
      return new THREE.Vector3().subVectors(a, b).cross(new THREE.Vector3().subVectors(l, r)).normalize();
    };
    const c3 = linear(shell);
    for (let i = 0; i < B.length - 1; i++) for (let j = 0; j < cols.length - 1; j++) {
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) {
        const p = P3[a][b], q = nrm(a, b);
        S.pos.push(p.x, p.y, p.z); S.nor.push(q.x, q.y, q.z); S.col.push(c3[0], c3[1], c3[2]); S.lamp.push(0);
      }
    }
  }
  if (S.count > start) paint = { part: 0, start, count: S.count - start };
  if (c.bonnet) S.box(2 * c.bonnet[0][1] - 0.1, 0.03, 0.2, 0, s.y0 - 0.012, s.z0 + 0.1, BLACK); // the scuttle under the wipers
  if (c.mirrors === 'car') for (const sx of [-1, 1]) S.box(0.125, 0.072, 0.004, sx * (W + 0.19), c.belt + 0.04, s.z0 - 0.197, GLASS, { ry: sx * 0.12 });
  if (c.extras.includes('t3')) t3Bars(S, c);
  if (c.mirrors === 'own') {
    // (where the body has them, js/vw-t3.js, js/kia-pv5.js)
    const { at: [x, y, z], size: [w, h, d], turn, arm: [from, to] } = c.mirrorAt;
    for (const sx of [-1, 1]) {
      S.box(w, h, d, sx * x, y, z, BLACK, { ry: sx * turn });
      S.box(w - 0.03, h - 0.03, 0.004, sx * (x - Math.sin(turn) * d / 2), y, z - Math.cos(turn) * (d / 2 + 0.001), GLASS, { ry: sx * turn });
      S.tube([sx * from[0], from[1], from[2]], [sx * to[0], to[1], to[2]], 0.015, BLACK, 5);
    }
  }
  if (c.mirrors === 'tall') {
    for (const sx of [-1, 1]) {
      const x = sx * (W + 0.36), y = ey + 0.02, z = s.z0 - 0.12;
      S.box(0.2, 0.42, 0.07, x, y, z, BLACK, { ry: sx * 0.14 });
      S.box(0.17, 0.37, 0.004, x, y, z - 0.038, GLASS, { ry: sx * 0.14 });
      for (const dy of [-0.16, 0.16]) S.tube([sx * (W + 0.05), y + dy, z + 0.06], [x, y + dy, z], 0.012, BLACK, 5);
    }
  }
  parts.unshift({ geometry: S.geometry() }); // (first: the parts' `parent` counts with it)
  return { parts, paint };
}
// The VW T3's own: the binnacle's face, a square well for each dial, between them the column of tell-tales and blank keys, a
// switch panel to either side
function t3Pod(S, P, k, at, t) {
  const h = P.height / 2, w = P.width / 2, r = P.r + 0.008 * k, GREY = 0x5f5f65, EDGE = 0x5c5c61;
  for (const sx of [-1, 1]) {
    for (const [bw, bh, bx, by] of [[2 * r + 0.012 * k, 0.006 * k, 0, r - 0.006 * k], [2 * r + 0.012 * k, 0.006 * k, 0, -r - 0.006 * k], [0.006 * k, 2 * r, r, -0.006 * k], [0.006 * k, 2 * r, -r, -0.006 * k]]) S.box(bw, bh, 0.012 * k, sx * at + bx, by, 0.006 * k, EDGE);
    S.poly([[sx * (at + r + w) / 2 - (w - at - r) / 2 + 0.004, -h + 0.004], [sx * (at + r + w) / 2 + (w - at - r) / 2 - 0.004, -h + 0.004], [sx * (at + r + w) / 2 + (w - at - r) / 2 - 0.004, h - 0.004], [sx * (at + r + w) / 2 - (w - at - r) / 2 + 0.004, h - 0.004]], 0.0008, GREY);
    const x = sx * (at + r + w) / 2;
    for (const y of [0.035, 0.002, -0.031]) S.box(0.026 * k, 0.02 * k, 0.008 * k, x, y * k, 0.004 * k, y === 0.002 && sx > 0 ? 0x7e1714 : BLACK).box(0.03 * k, 0.024 * k, 0.003 * k, x, y * k, 0.0014 * k, 0x26272a);
  }
  for (let i = 0; i < 3; i++) S.box(0.05 * k, 0.011 * k, 0.006 * k, 0, (-0.012 - i * 0.018) * k, 0.003 * k, GREY).box(0.042 * k, 0.003 * k, 0.002 * k, 0, (-0.012 - i * 0.018) * k, 0.0065 * k, 0x2c2d30);
  // (the hood's pale edge, its cheeks sloping down to the dash)
  S.box(P.width + 0.052 * k, 0.005 * k, 0.004 * k, 0, h + 0.014 * k, 0.057 * k, 0x77777b);
  for (const sx of [-1, 1]) S.beam([sx * (w + 0.02 * k), h + 0.012 * k, 0.05 * k], [sx * (w + 0.035 * k), -h - 0.02 * k, 0.03 * k], 0.02 * k, 0.03 * k, t.pad);
}
// The dash's shelf with the vents at the windscreen's foot, the loudspeaker's grille and the ashtray; in its face the
// heater's slides, the vents at the ends; the doors' pulls, cranks and pockets
function t3Dash(S, c, t, fy, fz) {
  const D = c.dash, s = c.screen, W = c.halfW, ez = c.seat[2], ex = c.seat[0], l = Math.hypot(s.z0 - D.edge, s.y0 - D.top), rise = Math.atan2(s.y0 - D.top, s.z0 - D.edge);
  // (the shelf climbs to the glass: what lies on it in its own frame, x to the left, z up along it from its near edge)
  S.frame(new THREE.Matrix4().makeRotationX(-rise).setPosition(0, D.top + 0.012, D.edge));
  S.box(2 * W + 0.12, 0.012, l + 0.03, 0, 0.004, l / 2, t.pad);
  for (const x of [0.62, 0.05, -0.28, -0.62]) {
    S.box(0.15, 0.004, 0.034, x, 0.0115, l - 0.07, BLACK);
    for (let i = 0; i < 6; i++) S.box(0.004, 0.005, 0.03, x - 0.0625 + i * 0.025, 0.0125, l - 0.07, t.pad);
  }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) S.box(0.006, 0.0015, 0.006, -0.24 - i * 0.016, 0.0105, 0.07 + j * 0.016, BLACK);
  S.box(0.12, 0.012, 0.055, -0.02, 0.0145, 0.085, BLACK).box(0.104, 0.004, 0.04, -0.02, 0.022, 0.082, 0x3a3b3f).frame();
  // (the shelf's thick lip along its near edge, the paler face under it)
  S.tube([W, D.top - 0.004, D.edge], [-W, D.top - 0.004, D.edge], 0.017, t.pad, 8);
  for (const i of [0, 1, 2]) S.box(0.13, 0.006, 0.004, 0.17, fy - 0.035 - i * 0.017, fz - 0.007, 0x8d9092).box(0.012, 0.014, 0.012, 0.13 + i * 0.035, fy - 0.035 - i * 0.017, fz - 0.012, BLACK);
  for (const x of [W - 0.1, -W + 0.12]) { S.box(0.15, 0.055, 0.01, x, fy - 0.012, fz, BLACK); for (let i = 0; i < 4; i++) S.box(0.136, 0.004, 0.008, x, fy - 0.03 + i * 0.012, fz - 0.005, t.pad); }
  for (const x of [-0.19, -0.24]) S.add(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12).rotateX(Math.PI / 2).translate(x, fy - 0.12, fz - 0.004), BLACK);
  for (const sx of [-1, 1]) {
    const x = sx * (W - 0.012), z = ez + 0.12;
    S.tube([x, c.belt - 0.11, z + 0.02], [x - sx * 0.04, c.belt - 0.14, z + 0.01], 0.012, BLACK, 6).tube([x - sx * 0.04, c.belt - 0.14, z + 0.01], [x - sx * 0.04, c.belt - 0.3, z - 0.05], 0.014, BLACK, 6).tube([x - sx * 0.04, c.belt - 0.3, z - 0.05], [x, c.belt - 0.33, z - 0.06], 0.012, BLACK, 6);
    S.tube([x, c.belt - 0.2, z + 0.26], [x - sx * 0.03, c.belt - 0.2, z + 0.26], 0.014, BLACK, 8).tube([x - sx * 0.03, c.belt - 0.2, z + 0.26], [x - sx * 0.035, c.belt - 0.17, z + 0.17], 0.009, BLACK, 6);
    S.box(0.02, 0.07, 0.12, x, c.belt - 0.2, z - 0.2, BLACK);
    S.box(0.07, 0.17, 0.55, x - sx * 0.02, c.floor + 0.14, z, t.dash);
    // (the seats' cloth: darker stripes across the cushions and the passenger's back)
    for (let i = 0; i < 5; i++) if (sx < 0) S.box(0.018, 0.5, 0.004, -ex - 0.16 + i * 0.08, c.seat[1] - 0.42, ez - 0.167, 0x5d5245, { rx: 0.08 });
    for (let i = 0; i < 5; i++) S.box(0.018, 0.004, 0.46, sx * ex - 0.16 + i * 0.08, c.seat[1] - 0.678, ez - 0.02, 0x5d5245);
  }
}
// The doors' window frames, the windscreen's pillars and its frame, in the body's paint as they are in there; the bars of the
// quarter lights and the black seals beside them
function t3Frames(S, c, paint) {
  const W = c.halfW, RW = c.roofHalfW, x = (y) => W + 0.012 + ((RW - W) * (y - c.belt)) / (c.roof - c.belt);
  for (const sx of [-1, 1]) {
    S.beam([sx * (x(1.28) + 0.004), 1.28, 1.93], [sx * (x(1.8) + 0.004), 1.8, 1.55], 0.04, 0.06, paint);
    S.box(0.05, 0.035, 1.25, sx * (W + 0.028), c.belt + 0.012, 1.28, paint).beam([sx * x(1.775), 1.775, 1.6], [sx * x(1.775), 1.775, 0.66], 0.045, 0.045, paint);
    S.beam([sx * x(1.29), 1.29, 0.735], [sx * x(1.78), 1.78, 0.735], 0.045, 0.07, paint);
  }
}
/** What of it is no paint: the quarter lights' bars, the windows' rubber */
function t3Bars(S, c) {
  const s = c.screen;
  S.box(2 * c.halfW - 0.02, 0.018, 0.04, 0, s.y0 + 0.004, s.z0 - 0.005, BLACK); // (the windscreen's rubber)
  const W = c.halfW, RW = c.roofHalfW, x = (y) => W + 0.018 + ((RW - W) * (y - c.belt)) / (c.roof - c.belt);
  for (const sx of [-1, 1]) {
    S.beam([sx * x(1.3), 1.3, 1.575], [sx * x(1.765), 1.765, 1.535], 0.014, 0.016, BLACK);
    S.box(0.016, 0.026, 0.03, sx * (x(1.42) - 0.012), 1.42, 1.545, BLACK);
    S.beam([sx * (x(1.312) - 0.012), 1.312, 1.88], [sx * (x(1.312) - 0.012), 1.312, 0.78], 0.014, 0.014, BLACK);
  }
}
const TELLTALES = { green: 0x0c3a12, blue: 0x0b1f4e, amber: 0x4a2a04 };
registerCockpit('cabin', buildCabin);

/** The quad's instrument: a round pod on the bars' clamp, turning with the bars; its needle */
function buildQuad(c, kit) {
  const S = new Sculpt(), F = faceFrame(c.at[0], c.at[1], c.at[2], c.tilt), r = c.r;
  S.tube([0, 0.02, 0.02], [c.at[0], c.at[1] - 0.03, c.at[2] + 0.02], 0.014, BLACK, 6);
  S.frame(F);
  S.add(new THREE.CylinderGeometry(r + 0.012, r + 0.004, 0.045, 24).rotateX(Math.PI / 2).translate(0, 0, -0.023), 0x1b1c1f);
  const angle = dial(S, 0, 0, r, { kind: 'speed' }, kit.speedMax);
  S.disc(-0.016, -r * 0.5, 0.0045, 0.0012, TELLTALES.green, LAMP.LEFT, 10).disc(0.016, -r * 0.5, 0.0045, 0.0012, TELLTALES.green, LAMP.RIGHT, 10);
  S.disc(0, -r * 0.66, 0.0045, 0.0012, TELLTALES.blue, LAMP.HIGH_BEAM, 10);
  S.frame();
  const at = new THREE.Vector3(0, 0, 0.005).applyMatrix4(F);
  return {
    parts: [
      { geometry: S.geometry(), position: c.pivot, axis: 'y', angle: (st) => st.steer },
      { geometry: needle(r), position: at.toArray(), tilt: c.tilt, angle, parent: 0 }
    ]
  };
}
registerCockpit('quad', buildQuad);

/** A round instrument on its stem (the bikes' bars, an open machine's console): the pod, its needle */
function buildGauge(c, kit) {
  const S = new Sculpt(), F = faceFrame(c.at[0], c.at[1], c.at[2], c.tilt), r = c.r;
  S.tube([c.at[0], c.at[1] - 0.07, c.at[2] - 0.045], [c.at[0], c.at[1] - 0.01, c.at[2] + 0.012], 0.011, BLACK, 6);
  S.frame(F);
  S.add(new THREE.CylinderGeometry(r + 0.01, r + 0.003, 0.04, 24).rotateX(Math.PI / 2).translate(0, 0, -0.02), 0x1b1c1f);
  const angle = dial(S, 0, 0, r, { kind: 'speed' }, kit.speedMax);
  S.frame();
  return { parts: [{ geometry: S.geometry() }, { geometry: needle(r), position: new THREE.Vector3(0, 0, 0.005).applyMatrix4(F).toArray(), tilt: c.tilt, angle }] };
}
registerCockpit('gauge', buildGauge);

/** The helicopter's cockpit from the right-hand seat (js/cockpit-specs.js HELI_COCKPIT) */
function buildHeli(c, kit) {
  const S = new Sculpt(), [ex, ey, ez] = c.seat, W = c.halfW, P = c.panel, parts = [];
  const DARK = 0x2b2e33, PAD = 0x3a3d43, LINER = 0x8f9399, FLOOR = 0x3a3d42, SEAT = 0x4a4f58, POST = 0x1f2125;
  // the floor under the seats and on up the middle to the nose (beside it the chin windows: the ground shows)
  S.box(2 * W, 0.04, 2.3 - c.back, 0, c.floor - 0.02, (2.3 + c.back) / 2, FLOOR);
  S.box(0.44, 0.04, 0.75, 0, c.floor - 0.02, 2.65, FLOOR);
  // the bulkhead behind, the roof with its overhead panel, the doors under their windows, the door posts
  S.box(2 * W + 0.1, c.roof - c.floor, 0.05, 0, (c.roof + c.floor) / 2, c.back - 0.025, LINER);
  S.box(2 * W - 0.1, 0.05, c.post - c.back + 0.1, 0, c.roof + 0.025, (c.post + c.back) / 2 + 0.05, LINER);
  S.box(0.3, 0.06, 0.42, 0, c.roof - 0.03, c.post - 0.24, DARK);
  S.box(2 * W - 0.1, 0.05, 0.06, 0, c.roof, c.post, POST);
  for (const sx of [-1, 1]) {
    S.box(0.04, c.sill - c.floor, c.post - c.back, sx * (W + 0.02), (c.sill + c.floor) / 2, (c.post + c.back) / 2, DARK);
    S.box(0.06, 0.03, c.post - c.back, sx * (W + 0.01), c.sill, (c.post + c.back) / 2, PAD);
    S.beam([sx * (W + 0.02), c.sill - 0.05, c.post + 0.03], [sx * (W - 0.08), c.roof + 0.02, c.post - 0.03], 0.06, 0.06, POST);
    // (the windscreen's lower rim running round the nose)
    S.beam([sx * (W + 0.02), c.sill, c.post], [sx * 0.44, 1.14, 2.98], 0.05, 0.04, POST);
  }
  S.box(0.92, 0.05, 0.05, 0, 1.14, 3.0, POST);
  // the canopy's centre post along its top line
  for (let i = 0; i < c.canopy.length - 1; i++) S.beam([0, c.canopy[i][1], c.canopy[i][0]], [0, c.canopy[i + 1][1], c.canopy[i + 1][0]], 0.045, 0.03, POST);
  // the seats (the pilot's low: one looks over it), the console between them, the collective at the left hand
  for (const x of [ex, -ex]) {
    S.box(0.46, 0.1, 0.46, x, ey - 0.72, ez - 0.02, SEAT);
    S.box(0.44, 0.62, 0.09, x, ey - 0.4, ez - 0.24, SEAT, { rx: 0.1 });
  }
  S.box(0.22, 0.16, 0.08, -ex, ey + 0.02, ez - 0.27, SEAT);
  S.box(0.24, 0.3, 0.75, 0, c.floor + 0.15, ez + 0.2, DARK);
  S.tube([ex + 0.3, c.floor + 0.3, ez - 0.18], [ex + 0.3, c.floor + 0.42, ez + 0.2], 0.014, DARK, 6);
  S.add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8).rotateX(Math.PI / 2 - 0.3).translate(ex + 0.3, c.floor + 0.435, ez + 0.24), BLACK);
  // the instrument panel: the board across both seats under its glare shield, on the pedestal
  const cy = ey - P.ahead * Math.tan(CLUSTER_DROP), pz = ez + P.ahead, F = faceFrame(ex, cy, pz, CLUSTER_DROP);
  S.box(0.26, cy - c.floor, 0.14, 0, (cy + c.floor) / 2 - 0.05, pz + 0.11, DARK);
  S.frame(F);
  // (in the face's frame x runs to the pilot's right: the board's middle, the aircraft's, lies at x = ex)
  S.box(2 * P.halfW, P.height, 0.1, ex, 0, -0.052, DARK);
  S.box(2 * P.halfW + 0.05, 0.02, 0.22, ex, P.height / 2 + 0.012, -0.03, PAD);
  S.poly([[ex - P.halfW + 0.01, -P.height / 2 + 0.01], [ex + P.halfW - 0.01, -P.height / 2 + 0.01], [ex + P.halfW - 0.01, P.height / 2 - 0.01], [ex - P.halfW + 0.01, P.height / 2 - 0.01]], 0.0003, FACE);
  const hands = [
    [-P.gap, dial(S, -P.gap, 0, P.r, { kind: 'speed' }, kit.speedMax), 0.9, 0.005],
    [0, dial(S, 0, 0, P.r, { kind: 'alt' }), 0.9, 0.006],
    [0, (st) => -(st.alt / 10000) * Math.PI * 2, 0.55, 0.004], // (the short hand: the thousands)
    [P.gap, dial(S, P.gap, 0, P.r, { kind: 'vsi', max: c.climbMax }), 0.9, 0.005]
  ];
  // the two displays: the middle one, and the left-hand seat's
  for (const x of [ex, ex - 0.36]) {
    S.poly([[x - 0.085, -0.075], [x + 0.085, -0.075], [x + 0.085, 0.075], [x - 0.085, 0.075]], 0.0008, 0x0d1a24, LAMP.ALWAYS);
    S.line(x - 0.07, 0.01, x + 0.07, 0.01, 0.004, 0.0014, 0x2c8f9c, LAMP.ALWAYS);
    for (let i = 0; i < 3; i++) S.line(x - 0.07, -0.025 - i * 0.017, x - 0.01 + i * 0.02, -0.025 - i * 0.017, 0.005, 0.0014, 0x5c8a4a, LAMP.ALWAYS);
    S.line(x - 0.05, 0.045, x + 0.05, 0.045, 0.012, 0.0014, 0x20506e, LAMP.ALWAYS);
  }
  S.frame();
  for (const [x, angle, reach, z] of hands) {
    parts.push({ geometry: needle(P.r, reach, reach < 0.75 ? FIGURE : NEEDLE), position: new THREE.Vector3(x, 0, z).applyMatrix4(F).toArray(), tilt: CLUSTER_DROP, angle });
  }
  // the cyclic between the knees, leaning with the bank (a part)
  const stick = new Sculpt();
  stick.tube([0, 0, 0], [0, 0.52, -0.04], 0.012, DARK, 6).box(0.042, 0.12, 0.048, 0, 0.58, -0.05, BLACK, { rx: -0.2 });
  parts.push({ geometry: stick.geometry(), position: [ex, c.floor, ez + 0.47], angle: (st) => (st.entity.rollAngle || 0) * 1.2 });
  parts.unshift({ geometry: S.geometry() });
  return { parts };
}
registerCockpit('heli', buildHeli);

// The car and every body it wears (js/gta-takeover.js sets car.cockpit with the body; none: the VW T3's; a mission's
// work vehicle: js/missions-work.js, js/cockpit-specs.js workSeat)
registerSeat('car', (entity) => {
  if (entity.cockpit !== undefined && entity.cockpit !== null) return entity.cockpit || null;
  T3_COCKPIT.paint = entity.van?.colour || null; // (its window frames are in the body's paint)
  return T3_COCKPIT;
});
// The helicopter: the eye and the interior ride in the airframe's tilt; the fuselage goes with what is modelled on it
// (the skids, the tail and its rotor, the lamps' housings), named once here: the main rotor stays (its blades pass
// overhead, the blur faintly through the glass above), so do the strobes, the winch over the right-hand door and
// whatever a mission hangs on the airframe later
registerSeat('helicopter', () => HELI_COCKPIT, (e) => ({
  pov: { seat: HELI_COCKPIT.seat, anchor: e.tiltPivot },
  povHide: e.tiltPivot.children.filter((o) => (o.isMesh && !(e.strobes || []).includes(o)) || o === e.tailRotorPivot)
}));
// The snow groomer: its body and its panes are a mesh each (the tracks and wheels stay); the wheel follows its turning
const GROOMER = { ...SNOWCAT_COCKPIT, steer: (e) => e.turnRate || 0, beacon: (e) => !!e.beaconOn };
registerSeat('snowcat', () => GROOMER, (e) => ({ pov: { seat: GROOMER.seat }, povHide: [e.model?.body, e.model?.glass].filter(Boolean) }));
// The train: the driver's desk; riding along as a passenger (js/gta.js) a seat in the saloon of the car they are in
// (js/rhb-model.js buildSaloon), on the slope the car stands on
registerCockpit('saloon', buildSaloon);
const saloons = new Map(); // the car's type and way round -> its spec
function passengerSaloon(e, cm) {
  const at = cm.rhbPassenger ? cm.railway?.seat?.(cm.rhbPassenger) : null;
  if (!at?.car) return null;
  const key = `${at.car}|${at.turned}`;
  if (!saloons.has(key)) saloons.set(key, { ...saloon(at.car, at.turned), anchor: e.railTilt });
  e.railTilt.rotation.x = -at.climb;
  const spec = saloons.get(key);
  spec.dark = at.tunnel; // (its lamps lit in a tunnel too)
  return spec;
}
registerSeat('rhb', (e, cm) => (cm.rhbPassenger ? passengerSaloon(e, cm) : RHB_COCKPIT), (e, cm) => {
  e.railTilt = new THREE.Group();
  e.mesh.add(e.railTilt);
  return {
    pov: {
      get seat() { return cm.rhbPassenger ? passengerSaloon(e, cm)?.seat ?? null : RHB_COCKPIT.seat; },
      get anchor() { return cm.rhbPassenger ? e.railTilt : null; },
      forward: 0.6, eye: 2.75
    },
    povHide: []
  };
});
// The bikes: the instrument on the bars (the cargo bike's turn: it hangs on them), which lean with the bike; the eye
// leans half as far (`povEye`, a frame of its own on the bike: a rider's head stays more upright than the frame, and the
// horizon with it)
const bikeSeat = (spec, anchor) => [
  (e) => (e.barsCockpit ||= { ...spec, anchor: anchor(e), tick: () => { e.povEye.rotation.z = e.leanPivot.rotation.z * 0.5; } }),
  (e) => {
    e.povEye = new THREE.Group();
    e.mesh.add(e.povEye);
    return { pov: { seat: spec.seat, pitch: spec.pitch, anchor: e.povEye }, povHide: [] };
  }
];
registerSeat('cyclist', ...bikeSeat(BIKE_COCKPIT, (e) => e.handlebarPivot || e.leanPivot)); // (js/controllers.js poseBike turns it with the bars, in the bike's own frame)
registerSeat('cargobike', ...bikeSeat(CARGOBIKE_COCKPIT, (e) => e.handlebarPivot));

// --- The cockpits at run time -----------------------------------------------------------------------------------------------
const kit = { Sculpt, dial, needle, wheel, faceFrame, LAMP, CLUSTER_DROP, speedMax: 160 };

/**
 * The cockpits: update(dt) every frame after the camera and the vehicles are placed and before the moving roots'
 * matrices are set (js/main.js); release() takes the interior away at once (js/gta-takeover.js calls it through
 * entity.cockpitView before it changes the car's body).
 */
export function createCockpits({ controllerManager: cm, cameraSystem, lights = null }) {
  // (`lights`: the sun and the sky. A cabin takes its light from them alone: the street lamps and headlamps round the
  // car, real lights on the desktop, would shine on the dash as if the car had no roof)
  if (lights) cockpitMaterial().lightsNode = new THREE.LightsNode().setLights(lights);
  const views = new Map(); // key -> { root, moving: [{ object, axis, angle, last }], paint, tint }
  const state = { kmh: 0, speed: 0, top: 36, rev: 0.13, steer: 0, alt: 0, climb: 0, entity: null, cm, dt: 0 };
  let shown = null; // { view, spec, entity, hidden: [Object3D], near }

  function build(spec, speedMax) {
    const made = BUILDERS.get(spec.kind)({ ...spec }, { ...kit, speedMax });
    const root = new THREE.Group();
    root.name = `Cockpit_${spec.key}`;
    const moving = [], objects = [], placed = [];
    for (const p of made.parts) {
      const mesh = p.mesh || new THREE.Mesh(p.geometry, cockpitMaterial());
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData.keepCpu = true; // (js/gpu-memory.js: the bonnet is repainted with the body)
      mesh.rotation.order = 'YXZ';
      if (p.position) mesh.position.fromArray(p.position);
      if (p.tilt !== undefined) mesh.rotation.set(-p.tilt, Math.PI, 0);
      if (p.yaw) mesh.rotation.y += p.yaw;
      (p.parent === undefined ? root : objects[p.parent]).add(mesh);
      objects.push(mesh);
      if (p.place) placed.push({ object: mesh, place: p.place });
      if (p.angle) moving.push({ object: mesh, axis: p.axis || 'z', angle: p.angle, last: NaN });
    }
    const paint = made.paint ? { ...made.paint, attribute: objects[made.paint.part].geometry.attributes.color } : null;
    if (paint) paint.attribute.setUsage(THREE.DynamicDrawUsage);
    return { root, moving, placed, aspect: 0, paint, tint: null };
  }
  // the bonnet and the mirrors in the body's paint (linear [r, g, b]): the shading of each vertex is kept
  function tint(view, rgb) {
    if (!view.paint || !rgb || (view.tint && view.tint[0] === rgb[0] && view.tint[1] === rgb[1] && view.tint[2] === rgb[2])) return;
    const a = view.paint.attribute.array, end = (view.paint.start + view.paint.count) * 3;
    for (let i = view.paint.start * 3; i < end; i += 3) { a[i] = rgb[0]; a[i + 1] = rgb[1]; a[i + 2] = rgb[2]; }
    view.paint.attribute.needsUpdate = true;
    view.tint = [rgb[0], rgb[1], rgb[2]];
  }

  function release() {
    if (!shown) return;
    shown.view.root.removeFromParent();
    shown.entity.cockpitShown = false;
    for (const o of shown.hidden) o.visible = true;
    const camera = cameraSystem.camera;
    if (camera.near === NEAR) { camera.near = shown.near; camera.updateProjectionMatrix(); }
    shown = null;
  }
  function show(spec, entity) {
    const speedMax = dialMax(spec.topKmh ?? (entity.drive?.speed ?? state.top) * 3.6);
    const key = `${spec.kind}|${spec.key}|${speedMax}`;
    let view = views.get(key);
    if (!view) views.set(key, view = build(spec, speedMax));
    tint(view, spec.paint);
    (spec.anchor || entity.pov?.anchor || entity.chassisPivot || entity.mesh).add(view.root);
    entity.cockpitShown = true; // (a rider's own figure is not drawn round the eye meanwhile)
    // (nothing said: the meshes of the body itself, as the T3's before js/gta-takeover.js has named them)
    const list = typeof entity.povHide === 'function' ? entity.povHide(entity) : entity.povHide === undefined ? (entity.chassisPivot || entity.mesh).children.filter((o) => o.isMesh) : entity.povHide;
    const hidden = (list || []).filter((o) => o && o.visible && o !== view.root);
    for (const o of hidden) o.visible = false;
    const camera = cameraSystem.camera, near = camera.near;
    if (near > NEAR) { camera.near = NEAR; camera.updateProjectionMatrix(); }
    for (const p of view.moving) p.last = NaN;
    shown = { view, spec, entity, hidden, near };
  }

  /** The cockpit to show now: the active vehicle's, while the 'pov' camera sits in its seat */
  function wanted(entity) {
    if (cameraSystem.activePresetId !== 'pov' || !cameraSystem.seated || cameraSystem.xr?.presenting) return null;
    if (!entity?.mesh || entity.hidden) return null;
    // (a mission that holds the camera itself has moved it off the seat)
    if (cameraSystem.camera.position.distanceToSquared(cameraSystem.currentPos) > 1e-4) return null;
    const spec = SEATS.get(cm.activeMode)?.(entity, cm) || null;
    if (!spec || (spec.ready && !spec.ready())) return null; // (a model still loading: what it hides is not there yet)
    // (what the interior hangs on has to be drawn: a mission's vehicle is its own model, the car's mesh hidden under
    // it — `anchor`; a vehicle put away is not there at all)
    for (let o = spec.anchor || entity.mesh; o; o = o.parent) if (!o.visible) return null;
    return spec;
  }

  function update(dt) {
    const entity = cm.getActiveEntity(), spec = wanted(entity);
    if (shown && (shown.spec !== spec || shown.entity !== entity)) release();
    if (!spec) return;
    if (!shown) show(spec, entity);
    // (what stands elsewhere on a screen held upright)
    const aspect = cameraSystem.camera.aspect;
    if (shown.view.placed.length && shown.view.aspect !== aspect) {
      shown.view.aspect = aspect;
      for (const p of shown.view.placed) {
        const q = p.place(aspect);
        p.object.position.fromArray(q.position);
        p.object.rotation.set(-q.tilt, Math.PI + (q.yaw || 0), 0);
        p.object.scale.setScalar(q.scale || 1);
      }
    }
    // the instruments
    const top = spec.topKmh ? spec.topKmh / 3.6 : entity.drive?.speed ?? 36;
    state.entity = entity; state.dt = dt; state.top = top;
    state.speed = entity.speed || 0;
    state.kmh = shownKmh(entity.speed);
    state.steer = spec.steer ? spec.steer(entity) : entity.steerAngle || 0;
    spec.tick?.(entity);
    state.alt = entity.position.y + FRAME.H0; // (metres above the sea: the HUD's altitude, js/main.js)
    state.climb = entity.verticalSpeed || 0;
    state.rev += (revs(entity.speed, top) - state.rev) * Math.min(1, dt * 7);
    for (const p of shown.view.moving) {
      const a = p.angle(state);
      if (a !== p.last) { p.object.rotation[p.axis] = a; p.last = a; }
    }
    // the lamps: the dials lit from dusk on, the tell-tales
    const night = Math.min(1, cm.beamScale || 0), s = entity.carState?.value;
    lampsA.value.set(night * BACKLIGHT, (s?.y || 0) * TELLTALE, (s?.z || 0) * TELLTALE, cm.highBeam && night > 0.01 ? TELLTALE : 0);
    lampsB.value.set(spec.beacon?.(entity) ? TELLTALE : 0, night > 0.01 ? TELLTALE * 0.5 : 0, 2.2, (spec.dark ? 1 : night) * SALOON_LIGHT);
    cabinLight.value = 0.3 - 0.26 * (spec.dark ? 1 : night);
  }

  const api = { update, release, get shown() { return shown ? shown.spec : null; }, views };
  for (const entity of Object.values(cm.entities)) entity.cockpitView = api;
  // (the modes whose entity keeps its body: where the eye sits and what goes out of its way)
  for (const [mode, mount] of MOUNTS) {
    const entity = cm.entities[mode], m = entity && mount(entity, cm);
    if (m?.pov) entity.pov = m.pov;
    if (m && m.povHide !== undefined) entity.povHide = m.povHide;
  }
  cameraSystem.cockpits = api;
  return api;
}
