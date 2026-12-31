import * as THREE from 'three/webgpu';
import {
  Fn, attribute, cameraPosition, float, fract, int, mix, modelWorldMatrix, normalLocal, normalView, positionGeometry, positionLocal, positionViewDirection, step, uniform,
  uniformArray, uv, vec2, vec3, vec4
} from 'three/tsl';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { VEHICLE_SPECS } from './vehicle-specs.js';
import { bakeFigure } from './mission-people.js';
import { refilled } from './character/baked.js';
import { SETTER, createSetter } from './track-setter.js';
import { QUALITY } from './quality.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/snowcat.js
// The player's Pistenfahrzeug, a Loipe and piste groomer after photographs of the PistenBully 100 and 400 (built in code,
// no external model, no maker's name): a forward cab with big raked panes in black frames, a driver in it while it is
// driven, the red body with its sloping shoulders over the engine, an open load platform with its railing behind it (no
// winch), two wide tracks with aluminium cross bars round four road wheels a side, the black blade with its perforated top
// and its hinged wings on the push frame; behind, the tiller under its red hoods with the yellow finisher and side flaps,
// and on it the classic track setter: two plates on hydraulic arms (js/track-setter.js), folded up or pressing their tracks.
// +z is forward, y up, +x the driver's left, the origin on the ground under the middle of the tracks.
//
// Draw calls: the body (paint, lamps, beacons, the driver, the tiller, the setter) is ONE merged mesh whose colours,
// roughness, metalness and lamp channels are vertex attributes; the panes one more, see-through; both tracks one (the
// cross bars run along their loop in the vertex shader); the road wheels, idlers and sprockets one InstancedMesh (rolled
// by their instance matrices); plus the two beacons' glow. The contact shadow is added by the caller.
//
// What moves within the body: every vertex names its part (PART), and a part is a turn about the x axis and a shift, two
// vec4 in one uniform array (poseParts): the tiller about its hitch, the setter's carriages along their beam, arms, plates
// and rams, all riding on the tiller; the driver (scaled to nothing while nobody drives).

const FINE = !QUALITY.mobile;
// Footprint (collisions, traffic) and the lamps' places on the model
const SNOWCAT_MODEL = {
  // halfW over the tracks / blade wings / tiller, halfL blade lip to the finisher's comb, top the beacons; and its mass
  // (js/vehicle-specs.js)
  ...VEHICLE_SPECS.snowcat.box,
  beacon: [0, 3.18, 0.34], // between the two rotating beacons on the roof's rear corners (BEACON_X to either side)
  flood: [0, 3.0, 2.0], // the roof's lamp clusters
  head: [0, 1.36, 2.32] // between the two lamps in the nose
};
const BEACON_X = 0.8;
const BEACON_REV_PER_S = 1.6; // ~96 flashes a minute: one rotating reflector
// The tiller hangs on its hitch: raised (F) it turns up about the hitch's pivot, lowered its finisher lies on the snow
const TILLER_PIVOT = { y: 0.8, z: -2.3 };
const TILLER_RAISED = 0.33; // rad: the finisher's comb ~0.45 m off the snow

// --- The parts that move ------------------------------------------------------------------------------------------------
const PART = { BODY: 0, TILLER: 1, CARRIAGE: 2, ARM: 4, PLATE: 6, RAM: 8, ROD: 10, DRIVER: 12 }; // (the setter's: + 0 left, + 1 right)
const PARTS = 13;
// The setter's arm: its hinge on the carriage over the beam and the plate's joint, [y, z], as it lies down on the snow (the
// parts are built so); folded up the arm has swung by `fold` and the plate by a little more, its underside looking back
const ARM = { hinge: [0.97, -3.36], joint: [0.16, -4.14], fold: 2.2, plateFold: 2.36, ramBase: [1.06, -2.95], ramAt: 0.4 };
const ease = (t) => t * t * (3 - 2 * t);
const turn = (a, [py, pz], out) => { // about a point (y, z): { a, ty, tz } of y' = y cos a - z sin a + ty, z' = y sin a + z cos a + tz
  const c = Math.cos(a), s = Math.sin(a);
  return Object.assign(out, { a, ty: py - py * c + pz * s, tz: pz - py * s - pz * c });
};
const at = ({ a, ty, tz }, [y, z]) => { const c = Math.cos(a), s = Math.sin(a); return [y * c - z * s + ty, y * s + z * c + tz]; };
const after = (outer, inner, out) => { const [ty, tz] = at(outer, [inner.ty, inner.tz]); return Object.assign(out, { a: outer.a + inner.a, ty, tz }); };
const _lift = {}, _arm = {}, _plate = {}, _ram = {}, _out = {};

/** The parts' poses into the uniform array `values` (two Vector4 a part: cos, sin, ty, tz; dx, scale) for the tiller's
 *  lift (rad), the setter (js/track-setter.js createSetter) and whether the driver sits in the cab */
function poseParts(values, lift, setter, driver) {
  const put = (part, m, dx = 0, scale = 1) => {
    values[part * 2].set(Math.cos(m.a), Math.sin(m.a), m.ty, m.tz);
    values[part * 2 + 1].set(dx, scale, 0, 0);
  };
  const still = { a: 0, ty: 0, tz: 0 };
  put(PART.BODY, still);
  put(PART.DRIVER, still, 0, driver ? 1 : 0);
  turn(lift, [TILLER_PIVOT.y, TILLER_PIVOT.z], _lift);
  put(PART.TILLER, _lift);
  const [hy, hz] = ARM.hinge, [by, bz] = ARM.ramBase, reach = Math.hypot(ARM.joint[0] - hy, ARM.joint[1] - hz), low = Math.atan2(ARM.joint[0] - hy, ARM.joint[1] - hz);
  const on = [hy + ((ARM.joint[0] - hy) / reach) * ARM.ramAt, hz + ((ARM.joint[1] - hz) / reach) * ARM.ramAt]; // the ram's eye on the arm
  [setter.left, setter.right].forEach((p, i) => {
    const dx = -p.u, k = 1 - ease(p.s); // (the groom map's offsets run to the right, the model's x to the left)
    put(PART.CARRIAGE + i, _lift, dx);
    // (down, the arm gives way to the snow under the plate, which its two links keep level)
    const level = low + Math.PI + Math.asin(Math.max(-1, Math.min(1, (ARM.joint[0] + (p.y || 0) - hy) / reach)));
    turn(ARM.fold * k + level * (1 - k), ARM.hinge, _arm);
    put(PART.ARM + i, after(_lift, _arm, _out), dx);
    // the plate: carried by the arm's end, turned a little more than the arm
    const [jy, jz] = at(_arm, ARM.joint);
    turn(ARM.plateFold * k, ARM.joint, _plate);
    _plate.ty += jy - ARM.joint[0]; _plate.tz += jz - ARM.joint[1];
    put(PART.PLATE + i, after(_lift, _plate, _out), dx);
    // the ram: its cylinder turns about its foot towards the arm, the rod runs out of it
    const [ey, ez] = at(_arm, on), a0 = Math.atan2(on[0] - by, on[1] - bz), a1 = Math.atan2(ey - by, ez - bz);
    turn(a0 - a1, ARM.ramBase, _ram); // (a turn by a takes the angle in the (z, y) plane back by a)
    put(PART.RAM + i, after(_lift, _ram, _out), dx);
    const out = Math.hypot(ey - by, ez - bz) - Math.hypot(on[0] - by, on[1] - bz);
    _ram.ty += Math.sin(a1) * out; _ram.tz += Math.cos(a1) * out;
    put(PART.ROD + i, after(_lift, _ram, _out), dx);
  });
}

// Vertex "paints": colour, roughness, metalness and the lamp channel
// (0 none, 1 lamps & LEDs, 2 tail lamps, 3 beacon domes, 4 amber markers, 5 the cab's screen)
const P = {
  red: { c: 0xc9141b, r: 0.34, m: 0.12 },
  redDark: { c: 0x8f1015, r: 0.45, m: 0.12 },
  black: { c: 0x17191b, r: 0.55, m: 0.15 },
  frame: { c: 0x0c0d0e, r: 0.3, m: 0.2 }, // the panes' frames
  dark: { c: 0x24272a, r: 0.8, m: 0.05 }, // inside the cab
  rubber: { c: 0x101112, r: 0.9, m: 0 },
  steel: { c: 0x9ba2a8, r: 0.34, m: 0.75 },
  alu: { c: 0xc3c8cc, r: 0.42, m: 0.6 },
  tread: { c: 0xa6acb1, r: 0.55, m: 0.5 }, // chequer plate
  chrome: { c: 0xd5dadf, r: 0.16, m: 0.95 },
  grey: { c: 0x53585d, r: 0.5, m: 0.4 },
  rim: { c: 0x73797e, r: 0.45, m: 0.35 },
  yellow: { c: 0xf2ab05, r: 0.5, m: 0 },
  yellowDark: { c: 0xc98804, r: 0.55, m: 0 },
  plate: { c: 0x1c2229, r: 0.32, m: 0.1 }, // the setter's plates: black plastic, polished by the snow
  lens: { c: 0xe9eef2, r: 0.12, m: 0.2, ch: 1 },
  tail: { c: 0x8a0d0d, r: 0.3, m: 0, ch: 2 },
  beacon: { c: 0xff8a00, r: 0.2, m: 0, ch: 3 },
  amber: { c: 0xd87400, r: 0.3, m: 0, ch: 4 },
  screen: { c: 0x1c3a46, r: 0.2, m: 0, ch: 5 },
  // (the panes: roughness as such, the metalness their opacity)
  glass: { c: 0x16232b, r: 0.05, m: 0.24 },
  perspex: { c: 0x9fb0ba, r: 0.2, m: 0.3 }
};

// One geometry with the shared attribute set (position, normal, tint, surf: roughness, metalness, channel, part), non-indexed
function painted(geometry, paint, part = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
  const n = g.attributes.position.count, c = new THREE.Color(paint.c);
  const tint = new Float32Array(n * 3), surf = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    tint.set([c.r, c.g, c.b], i * 3);
    surf.set([paint.r, paint.m, paint.ch || 0, part], i * 4);
  }
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  g.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 4));
  return g;
}

// A profile in the side view ([z, y] points) extruded across x from x0 to x1 (rotated, not mirrored: faces stay outward)
function prismGeometry(points, x0, x1) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false, curveSegments: 6 });
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}

// A box along the segment a -> b (thickness w x h), e.g. arms, pillars, booms
function beamGeometry(a, b, w, h = w) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  // (h stays as upright as the beam allows)
  const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), Math.abs(d.y) > 0.98 * len ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0));
  return new THREE.BoxGeometry(w, h, len).applyMatrix4(m).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

// A cylinder along the segment a -> b (hydraulic rams, rails, poles)
function rodGeometry(a, b, r, segments = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), segments);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

// A round tube through points (railings, hoses, the mirrors' brackets)
function tubeGeometry(points, r, { along = 0, round = 4, bend = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', bend);
  return new THREE.TubeGeometry(curve, along || (points.length - 1) * (FINE ? 3 : 2), r, FINE ? round : 3);
}

// --- The tracks -----------------------------------------------------------------------------------------------------------
// Per side the belts run round the drive sprocket (rear, raised), the idler (front) and four road wheels; [z, y, radius]
const TRACK = { x: 1.48, width: 1.24, belt: 0.04, bar: 0.05, pitch: 0.16 };
const TRACK_WHEELS = [
  [-1.98, 0.56, 0.28, 'sprocket'], [1.98, 0.52, 0.26, 'idler'],
  [-1.2, 0.43, 0.34], [-0.4, 0.43, 0.34], [0.4, 0.43, 0.34], [1.2, 0.43, 0.34]
];

// The belt's outer face in the side view: the convex hull round the wheels (plus the belt's thickness), running clockwise
// (along the ground from the front to the back): { length, at(s): { z, y, nz, ny } at the arc length s }
function beltLoop() {
  const pts = [];
  for (const [z, y, r] of TRACK_WHEELS) {
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      pts.push([z + (r + TRACK.belt) * Math.cos(a), y + (r + TRACK.belt) * Math.sin(a)]);
    }
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const hull = half(pts).concat(half(pts.slice().reverse())).reverse(); // counter-clockwise -> clockwise
  const starts = [0];
  for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; starts.push(starts[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const length = starts[hull.length];
  const point = (s) => {
    s = ((s % length) + length) % length;
    let i = 0;
    while (starts[i + 1] < s) i++;
    const a = hull[i], b = hull[(i + 1) % hull.length], t = (s - starts[i]) / (starts[i + 1] - starts[i] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  return {
    length,
    at(s) {
      const [z, y] = point(s), a = point(s - 0.03), b = point(s + 0.03), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { z, y, nz: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l };
    }
  };
}

// Both tracks as one geometry: per side three rubber belts, which look the same wherever they have run to, and the
// aluminium cross bars, each with its place now and one pitch farther on (`next`, `nextNormal`): the vertex shader slides
// the bars between the two by the track's phase, so that they stay put on the snow while the groomer drives
function buildTrackGeometry() {
  const loop = beltLoop();
  const bars = Math.round(loop.length / TRACK.pitch), pitch = loop.length / bars;
  const pos = [], nor = [], pos2 = [], nor2 = [], kind = [];
  const quad = (a, b, c, d, n, a2, b2, c2, d2, m, k) => {
    // (wound to face n)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    const order = f < 0 ? [[a, a2], [c, c2], [b, b2], [a, a2], [d, d2], [c, c2]] : [[a, a2], [b, b2], [c, c2], [a, a2], [c, c2], [d, d2]];
    for (const [p, q] of order) { pos.push(...p); pos2.push(...q); nor.push(...n); nor2.push(...m); kind.push(k); }
  };
  const same = (a, b, c, d, n) => quad(a, b, c, d, n, a, b, c, d, n, 0);
  // the belts
  const steps = FINE ? 36 : 28, rim = Array.from({ length: steps }, (_, i) => loop.at((i / steps) * loop.length));
  for (const side of [-1, 1]) for (const o of [-0.44, 0, 0.44]) {
    const x0 = side * TRACK.x + o - 0.1, x1 = x0 + 0.2;
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % steps], t = TRACK.belt, n = [0, (p.ny + q.ny) / 2, (p.nz + q.nz) / 2];
      const O = (x, r) => [x, r.y, r.z], I = (x, r) => [x, r.y - r.ny * t, r.z - r.nz * t];
      same(O(x0, p), O(x1, p), O(x1, q), O(x0, q), n);
      same(I(x0, p), I(x1, p), I(x1, q), I(x0, q), [0, -n[1], -n[2]]);
      if (Math.abs(o) > 0.4) { const x = o < 0 ? x0 : x1; same(O(x, p), O(x, q), I(x, q), I(x, p), [Math.sign(o), 0, 0]); }
    });
  }
  // the bars: a flat foot across the belts and the upright web that bites the snow, notched; [x0, x1, t0, t1 (along), h0, h1]
  const w = TRACK.width / 2, foot = [-w, w, -0.036, 0.036, 0, 0.016];
  const webs = FINE ? [[-w, -0.25], [-0.17, 0.17], [0.25, w]] : [[-w, w]];
  const boxes = [foot, ...webs.map(([a, b]) => [a, b, -0.009, 0.009, 0.016, TRACK.bar])];
  for (const side of [-1, 1]) for (let i = 0; i < bars; i++) {
    const A = loop.at(i * pitch), B = loop.at((i + 1) * pitch);
    const place = (f, x, t, h) => [side * TRACK.x + x, f.y + f.ny * h - f.nz * t, f.z + f.nz * h + f.ny * t]; // (along the loop: (ny, -nz) in (z, y))
    const dir = (f, x, t, h) => [x, f.ny * h - f.nz * t, f.nz * h + f.ny * t];
    for (const [x0, x1, t0, t1, h0, h1] of boxes) {
      const face = (c, n) => quad(...c.map((p) => place(A, ...p)), dir(A, ...n), ...c.map((p) => place(B, ...p)), dir(B, ...n), 1);
      face([[x0, t0, h1], [x1, t0, h1], [x1, t1, h1], [x0, t1, h1]], [0, 0, 1]);
      face([[x0, t0, h0], [x1, t0, h0], [x1, t0, h1], [x0, t0, h1]], [0, -1, 0]);
      face([[x0, t1, h0], [x1, t1, h0], [x1, t1, h1], [x0, t1, h1]], [0, 1, 0]);
      if (h1 > 0.02) for (const [x, s] of [[x0, -1], [x1, 1]]) face([[x, t0, h0], [x, t1, h0], [x, t1, h1], [x, t0, h1]], [s, 0, 0]);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['next', pos2, 3], ['nextNormal', nor2, 3], ['bar', kind, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return { geometry: g, pitch };
}

function createTrackMaterial(phaseLeft, phaseRight, pitch) {
  const m = new THREE.MeshStandardNodeMaterial();
  // (the phase falls as the groomer drives on: js/controllers.js trackPhases; the one of the side at -x is the first)
  const run = fract(mix(phaseLeft, phaseRight, step(0, positionGeometry.x)).div(pitch).negate());
  m.positionNode = Fn(() => {
    normalLocal.assign(mix(normalLocal, attribute('nextNormal', 'vec3'), run).normalize());
    return mix(positionLocal, attribute('next', 'vec3'), run);
  })();
  const bar = attribute('bar', 'float');
  m.colorNode = mix(vec3(0.014, 0.015, 0.016), vec3(0.4, 0.42, 0.44), bar);
  m.roughnessNode = mix(float(0.9), float(0.45), bar);
  m.metalnessNode = mix(float(0), float(0.65), bar);
  return m;
}

// --- The materials ---------------------------------------------------------------------------------------------------------
/** A moving part's vertex: its turn, its shift, its scale (poseParts) */
function movePart(parts) {
  return Fn(() => {
    const id = int(attribute('surf', 'vec4').w.mul(2).add(0.5)).toVar();
    const a = parts.element(id).toVar(), b = parts.element(id.add(1)).toVar();
    const p = positionLocal.mul(b.y).toVar(), n = normalLocal.toVar();
    normalLocal.assign(vec3(n.x, n.y.mul(a.x).sub(n.z.mul(a.y)), n.y.mul(a.y).add(n.z.mul(a.x))));
    return vec3(p.x.add(b.x), p.y.mul(a.x).sub(p.z.mul(a.y)).add(a.z), p.y.mul(a.y).add(p.z.mul(a.x)).add(a.w));
  })();
}

// The body's material: everything comes from the vertex attributes; the lamp channels glow with lampGlow (0 by day,
// 1 at night while driven), the beacons' domes with a bright lobe that turns with beamDir (their reflectors)
function createBodyMaterial({ lampGlow, beaconOn, beamDir }, parts = null) {
  const m = vehicleMaterial();
  if (parts) m.positionNode = movePart(parts);
  const surf = attribute('surf', 'vec4'), ch = surf.z;
  const channel = (k) => float(1).sub(ch.sub(k).abs().min(1));
  const [, , bz] = SNOWCAT_MODEL.beacon;
  // (from whichever dome's middle; the two turn half a turn apart)
  const side = step(0, positionGeometry.x).mul(2).sub(1);
  const toVertex = vec2(positionGeometry.x.sub(side.mul(BEACON_X)), positionGeometry.z.sub(bz)).add(vec2(1e-4, 0));
  const lobe = toVertex.normalize().dot(beamDir.mul(side)).max(0).pow(6);
  m.colorNode = attribute('tint', 'vec3');
  m.roughnessNode = surf.x;
  m.metalnessNode = surf.y;
  mirrorsSurround(m);
  m.emissiveNode = vec3(0.93, 0.96, 1).mul(channel(1)).mul(lampGlow.mul(6).add(0.05))
    .add(vec3(1, 0.04, 0.03).mul(channel(2)).mul(lampGlow.min(1).mul(2.2).add(0.03)))
    .add(vec3(1, 0.42, 0).mul(channel(3)).mul(beaconOn.mul(lobe.mul(16).add(0.9)).add(0.05)))
    .add(vec3(1, 0.5, 0).mul(channel(4)).mul(0.3))
    .add(vec3(0.25, 0.6, 0.75).mul(channel(5)).mul(0.35));
  return m;
}

// The panes: see-through, a little more like a mirror towards their edges
function createGlassMaterial(parts) {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, metalness: 0 });
  m.positionNode = movePart(parts);
  const surf = attribute('surf', 'vec4');
  m.colorNode = attribute('tint', 'vec3');
  m.roughnessNode = surf.x;
  const grazing = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(3);
  m.opacityNode = mix(surf.y, float(0.8), grazing);
  return m;
}

// --- The body --------------------------------------------------------------------------------------------------------------
// The cab: half its width at the belt line and under the roof, the walls' z, the heights of the floor, the windscreen's
// foot and the roof's underside; the windscreen raked from z1 at its foot to zTop, bowed forward in the middle
const CAB = { x: 0.97, xTop: 0.89, z0: 0.14, z1: 2.16, zTop: 1.86, y0: 1.16, yBelt: 1.5, yTop: 2.8, bow: 0.1 };
const DRIVE_POSE = { // (in the figure's frame: the soles on the cab's floor, the hip on the seat, the hands on the wheel and the stick)
  hip: [0, 0.4, 0], hipR: [-0.16, 0, 0], spine: [0.1, 0, 0], head: [0.06, 0, 0], hands: [[0.14, 0.63, 0.43], [-0.33, 0.55, 0.3]],
  elbows: [[0.7, -0.7, -0.2], [-0.8, -0.6, -0.3]], feet: [[0.13, 0.1, 0.66], [-0.13, 0.1, 0.66]], feetR: [[-0.25, 0.1, 0], [-0.25, -0.1, 0]], knees: [[0.25, 1, 0.3], [-0.25, 1, 0.3]]
};
const DRIVER_ROLES = [0xd9dc22, 0x22304a, 0x23272e, 0xd3a184, 0x1a1c20, 0x9a9da3, 0x2b2e33]; // jacket, trousers, accent, skin, dark, metal, lens

function buildBody() {
  const parts = [], panes = [];
  let part = PART.BODY; // set for the parts that move
  const add = (geometry, paint, list = parts) => list.push(painted(geometry, paint, part));
  const euler = (g, rx, ry, rz) => (rx || ry || rz ? g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))) : g);
  const box = (w, h, d, x, y, z, paint, rx = 0, ry = 0, rz = 0) => add(euler(new THREE.BoxGeometry(w, h, d), rx, ry, rz).translate(x, y, z), paint);
  const soft = (w, h, d, r, x, y, z, paint, rx = 0, ry = 0, rz = 0, big = false) => (FINE ? add(euler(new RoundedBoxGeometry(w, h, d, big ? 2 : 1, r), rx, ry, rz).translate(x, y, z), paint) : box(w, h, d, x, y, z, paint, rx, ry, rz));
  const cyl = (rt, rb, h, x, y, z, paint, axis = 'y', seg = FINE ? 14 : 8) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    add(g.translate(x, y, z), paint);
  };
  const rod = (a, b, r, paint, seg = FINE ? 7 : 5) => add(rodGeometry(a, b, r, seg), paint);
  const beam = (a, b, w, h, paint) => add(beamGeometry(a, b, w, h), paint);
  const tube = (points, r, paint, o) => add(tubeGeometry(points, r, o), paint);
  const both = (fn) => { fn(-1); fn(1); };
  const flat = (points, paint, list = parts) => { // a flat face, seen from the side its corners run round counter-clockwise
    const pos = [];
    for (let i = 1; i < points.length - 1; i++) pos.push(...points[0], ...points[i], ...points[i + 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    add(g, paint, list);
  };
  const leaf = (points, paint) => { flat(points, paint); flat(points.slice().reverse(), paint); }; // (seen from both sides)
  // (the cab narrows towards its roof, the engine's hood towards its top: x scaled by the height)
  const narrow = (g, y0, y1, k) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - (1 - k) * Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0)))));
    g.deleteAttribute('normal');
    return g;
  };
  const cabK = CAB.xTop / CAB.x;
  const wide = (y) => CAB.x + (CAB.xTop - CAB.x) * Math.max(0, Math.min(1, (y - CAB.yBelt) / (CAB.yTop - CAB.yBelt)));
  const cabPart = (points, x0, x1, paint) => add(toCreasedNormals(narrow(prismGeometry(points, x0, x1), CAB.yBelt, CAB.yTop, cabK), 0.6), paint);

  // --- Chassis: the black frame between the tracks, the wheels' axles
  box(1.62, 0.5, 4.3, 0, 0.78, -0.06, P.black);
  box(1.3, 0.2, 4.0, 0, 0.45, 0, P.black);
  both((s) => {
    for (const [z, y] of TRACK_WHEELS) box(0.75, 0.09, 0.09, s * 1.16, y, z, P.black);
    box(0.09, 0.14, 3.1, s * 0.9, 0.43, 0, P.black);
  });

  // --- The cab's lower half: the red band sweeping down from the shoulder to the nose, black below it, the nose with its
  // black grille and two lamps under the windscreen
  const { z0, z1, zTop, y0, yBelt, yTop } = CAB;
  cabPart([[z0, 1.02], [1.86, 1.02], [2.02, 1.12], [z0, 1.12]], -0.9, 0.9, P.black); // the sill
  both((s) => {
    const [a, b] = s < 0 ? [-CAB.x, -CAB.x + 0.06] : [CAB.x - 0.06, CAB.x];
    const band = [[z0, 1.12], [2.0, 1.12], [2.17, 1.27], [z1 + 0.01, 1.42], [1.1, 1.47], [0.68, 1.6], [0.5, 1.84], [0.44, 2.2], [0.42, yTop], [z0, yTop]];
    cabPart(band, a, b, P.red); // the band and the pillar behind the door, lined dark inside
    cabPart(band.map(([z, y]) => [Math.min(z, 2.1), y]), ...(s < 0 ? [-CAB.x + 0.062, -CAB.x + 0.066] : [CAB.x - 0.066, CAB.x - 0.062]), P.dark);
    const x = s * (CAB.x + 0.004);
    // the pillar's black louvres
    if (FINE) for (let k = 0; k < 9; k++) box(0.02, 0.035, 0.1, s * (wide(1.75 + k * 0.1) + 0.004), 1.75 + k * 0.1, 0.235, P.frame);
    box(0.02, 0.035, 0.2, x, 1.38, 0.86, P.frame); // the door's handle
  });
  cabPart([[z0, 1.12], [z0 + 0.06, 1.12], [z0 + 0.06, 1.98], [z0, 1.98]], -CAB.x + 0.05, CAB.x - 0.05, P.red); // the rear wall under its window
  cabPart([[z0, 2.68], [z0 + 0.06, 2.68], [z0 + 0.06, yTop], [z0, yTop]], -CAB.x + 0.05, CAB.x - 0.05, P.red);
  both((s) => { const [a, b] = s < 0 ? [-CAB.x + 0.05, -0.74] : [0.74, CAB.x - 0.05]; cabPart([[z0, 1.98], [z0 + 0.06, 1.98], [z0 + 0.06, 2.68], [z0, 2.68]], a, b, P.red); });
  leaf([[-0.88, 1.16, z0 + 0.066], [0.88, 1.16, z0 + 0.066], [0.88, 1.97, z0 + 0.066], [-0.88, 1.97, z0 + 0.066]], P.dark);
  box(1.7, 0.012, 1.66, 0, yTop - 0.008, 1.02, P.dark); // the lining under the roof
  // The bowed front: strips across x, each [z, y] of their edges, bowed forward in the middle
  const bow = (x) => CAB.bow * (1 - (x / CAB.x) ** 2);
  const SEG = FINE ? 8 : 4;
  const front = (from, to, x0, x1, paint, list) => {
    for (let k = 0; k < SEG; k++) {
      const xa = x0 + ((x1 - x0) * k) / SEG, xb = x0 + ((x1 - x0) * (k + 1)) / SEG;
      const p = (x, [z, y]) => [x * (wide(y) / CAB.x), y, z + bow(x)];
      flat([p(xa, from), p(xb, from), p(xb, to), p(xa, to)], paint, list);
    }
  };
  front([1.98, 1.1], [2.17, 1.27], -CAB.x, CAB.x, P.black);
  front([2.17, 1.27], [z1 + 0.01, yBelt - 0.04], -CAB.x, -0.6, P.red);
  front([2.17, 1.27], [z1 + 0.01, yBelt - 0.04], 0.6, CAB.x, P.red);
  front([2.17, 1.27], [z1 + 0.01, yBelt - 0.04], -0.6, 0.6, P.black);
  for (let k = 0; k < 3; k++) box(0.66, 0.018, 0.02, 0, 1.315 + k * 0.05, 2.17 + CAB.bow - 0.004, P.grey);
  both((s) => { cyl(0.062, 0.062, 0.05, s * 0.45, 1.365, 2.225, P.lens, 'z', 10); cyl(0.078, 0.078, 0.04, s * 0.45, 1.365, 2.218, P.grey, 'z', 10); });

  // --- The panes and their black frames
  const zf = (y) => z1 + ((zTop - z1) * (y - yBelt)) / (yTop - yBelt); // the windscreen's plane
  front([zf(yBelt), yBelt], [zf(yTop), yTop], -CAB.x + 0.02, CAB.x - 0.02, P.glass, panes);
  front([zf(yBelt - 0.05) + 0.012, yBelt - 0.05], [zf(yBelt + 0.05) + 0.012, yBelt + 0.05], -CAB.x, CAB.x, P.frame);
  front([zf(yTop - 0.09) + 0.012, yTop - 0.09], [zf(yTop) + 0.012, yTop + 0.02], -CAB.x, CAB.x, P.frame);
  front([zf(yTop - 0.09), yTop - 0.09], [zf(yTop + 0.02), yTop + 0.02], CAB.x - 0.02, -CAB.x + 0.02, P.dark); // (its inside)
  both((s) => {
    const a = (y, o = 0) => [s * (wide(y) - 0.03), y, zf(y) + o];
    beam(a(yBelt - 0.06, -0.02), a(yTop, -0.02), 0.075, 0.1, P.frame); // the windscreen's pillar
    // the door: its frame round one tall pane that reaches down to the band, a bar across it
    const d = (z, y) => [s * (wide(y) - 0.012), y, z];
    const ring = [d(z1 - 0.12, 1.45), d(zf(yTop) - 0.1, yTop - 0.03), d(0.47, yTop - 0.03), d(0.52, 1.92), d(0.72, 1.62), d(1.12, 1.5)];
    const pane = ring.map((p) => [p[0] - s * 0.012, p[1], p[2]]);
    flat(s > 0 ? pane.slice().reverse() : pane, P.glass, panes);
    for (let i = 0; i < ring.length; i++) beam(ring[i], ring[(i + 1) % ring.length], 0.035, 0.055, P.frame);
    beam(d(0.53, 1.93), d(zf(1.93) - 0.09, 1.93), 0.03, 0.035, P.frame);
    // the wipers: two long arms from the windscreen's foot
    const wy = 2.44, w0 = [s * 0.5, yBelt + 0.01, z1 + bow(0.5) + 0.03], w1 = [s * 0.2, wy, zf(wy) + bow(0.2) + 0.03];
    beam(w0, w1, 0.022, 0.02, P.black);
    beam([w1[0] + s * 0.03, wy - 0.36, zf(wy - 0.36) + bow(0.2) + 0.015], [w1[0] - s * 0.02, wy + 0.16, zf(wy + 0.16) + bow(0.2) + 0.015], 0.014, 0.03, P.rubber);
    cyl(0.035, 0.035, 0.06, ...w0, P.black, 'z', 8);
    // the mirrors on their loop of tube: a tall one, a round one below, a small work lamp at its foot
    const X = s * 1.32;
    tube([[s * 0.92, 2.7, 1.88], [s * 1.18, 2.73, 2.02], [X, 2.6, 2.08], [X, 2.06, 2.12], [s * 1.2, 1.78, 2.12], [s * 0.96, 1.76, 2.05]], 0.016, P.black, { along: FINE ? 12 : 8 });
    soft(0.2, 0.36, 0.09, 0.03, X, 2.42, 2.1, P.black, 0, -s * 0.15);
    box(0.165, 0.32, 0.006, X - s * 0.006, 2.42, 2.052, P.chrome, 0, -s * 0.15);
    soft(0.17, 0.16, 0.08, 0.03, X, 2.03, 2.11, P.black, 0, -s * 0.15);
    box(0.14, 0.13, 0.006, X - s * 0.006, 2.03, 2.067, P.chrome, 0, -s * 0.15);
    box(0.09, 0.09, 0.06, s * 1.02, 1.8, 2.13, P.black); box(0.074, 0.074, 0.01, s * 1.02, 1.8, 2.164, P.lens);
    // the step up to the door
    box(0.2, 0.03, 0.42, s * 1.06, 1.13, 1.3, P.tread);
  });
  // the rear window, its corners cut, in its frame
  const rw = [[-0.7, 2.0], [0.7, 2.0], [0.74, 2.05], [0.7, 2.62], [0.64, 2.67], [-0.64, 2.67], [-0.7, 2.62], [-0.74, 2.05]].map(([x, y]) => [x, y, z0 - 0.004]);
  flat(rw.slice().reverse(), P.glass, panes);
  rw.forEach((p, i) => beam(p, rw[(i + 1) % rw.length], 0.05, 0.03, P.frame));

  // --- The roof: red with a round edge, black at its sides and over the windscreen, the lamp clusters in its front corners,
  // work lamps to the rear, the two beacons, an aerial
  soft(1.84, 0.17, 1.86, 0.075, 0, yTop + 0.1, 1.0, P.red, 0, 0, 0, true);
  soft(1.0, 0.04, 1.0, 0.018, 0, yTop + 0.2, 1.0, P.frame); // the hatch
  both((s) => {
    soft(0.1, 0.13, 1.8, 0.04, s * 0.9, yTop + 0.06, 1.02, P.frame);
    soft(0.56, 0.17, 0.34, 0.06, s * 0.58, yTop + 0.13, zTop + 0.03, P.frame, 0.06, s * 0.14);
    for (let k = 0; k < 3; k++) {
      const x = s * (0.4 + k * 0.17), z = zTop + 0.228 - k * 0.025;
      cyl(0.062, 0.062, 0.03, x, yTop + 0.135, z, P.lens, 'z', 9);
      cyl(0.074, 0.074, 0.02, x, yTop + 0.135, z - 0.004, P.grey, 'z', 9);
    }
    box(0.12, 0.05, 0.04, s * 0.9, yTop + 0.09, zTop - 0.04, P.amber); // the indicators
    // rear: a work lamp on its foot, the round tail lamp on the pillar
    box(0.03, 0.1, 0.03, s * 0.58, yTop + 0.22, 0.14, P.black);
    soft(0.16, 0.13, 0.08, 0.02, s * 0.58, yTop + 0.31, 0.12, P.black); box(0.134, 0.104, 0.012, s * 0.58, yTop + 0.31, 0.076, P.lens);
    cyl(0.05, 0.05, 0.03, s * 0.83, 2.58, z0 - 0.012, P.tail, 'z', 8); cyl(0.05, 0.05, 0.03, s * 0.83, 2.45, z0 - 0.012, P.amber, 'z', 8);
    // the beacons
    const [, by, bz] = SNOWCAT_MODEL.beacon, bx = s * BEACON_X;
    cyl(0.035, 0.045, 0.14, bx, by - 0.2, bz, P.black, 'y', 8);
    cyl(0.085, 0.095, 0.04, bx, by - 0.115, bz, P.black, 'y');
    cyl(0.07, 0.08, 0.15, bx, by - 0.02, bz, P.beacon, 'y');
    add(new THREE.SphereGeometry(0.07, FINE ? 14 : 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(bx, by + 0.055, bz), P.beacon);
  });
  soft(0.2, 0.11, 0.08, 0.02, 0, yTop + 0.25, 0.13, P.black); box(0.17, 0.085, 0.012, 0, yTop + 0.25, 0.086, P.lens);
  rod([0.35, yTop + 0.18, 0.5], [0.33, yTop + 0.75, 0.3], 0.006, P.black, 4);

  // --- Inside: the floor, the dash with its screen, the seat with its armrests, the little wheel and the joystick
  box(1.8, 0.05, 1.9, 0, y0 - 0.01, 1.1, P.dark);
  cabPart([[1.66, y0], [2.04, y0], [2.12, 1.5], [1.94, 1.56], [1.74, 1.46]], -0.86, 0.86, P.dark);
  const seat = { z: 0.86, y: 1.5 };
  box(0.36, 0.2, 0.4, 0, 1.25, seat.z + 0.02, P.dark);
  soft(0.52, 0.14, 0.54, 0.05, 0, seat.y - 0.08, seat.z + 0.05, P.black);
  soft(0.5, 0.66, 0.13, 0.05, 0, seat.y + 0.29, seat.z - 0.24, P.black, -0.12);
  soft(0.28, 0.2, 0.1, 0.04, 0, seat.y + 0.72, seat.z - 0.3, P.black, -0.12);
  both((s) => soft(0.09, 0.06, 0.42, 0.025, s * 0.34, seat.y + 0.18, seat.z + 0.1, P.dark));
  cyl(0.018, 0.022, 0.14, -0.34, seat.y + 0.27, seat.z + 0.28, P.black, 'y', 8);
  soft(0.05, 0.07, 0.05, 0.02, -0.34, seat.y + 0.36, seat.z + 0.28, P.grey);
  const wheel = new THREE.Vector3(0, 1.78, 1.36);
  rod([0, 1.5, 1.72], [wheel.x, wheel.y, wheel.z], 0.025, P.black);
  add(new THREE.TorusGeometry(0.16, 0.014, 5, FINE ? 20 : 10).rotateX(-0.85).translate(wheel.x, wheel.y, wheel.z), P.black);
  both((s) => rod([wheel.x, wheel.y, wheel.z], [s * 0.155, wheel.y - 0.02, wheel.z - 0.02], 0.012, P.grey, 5));
  box(0.3, 0.2, 0.03, -0.5, 1.78, 1.78, P.black, -0.2, 0.35); box(0.27, 0.17, 0.006, -0.506, 1.78, 1.763, P.screen, -0.2, 0.35);

  // --- Behind the cab: the engine under its red hood with the sloping shoulders, black grilles, the exhaust and its guard
  const hood = [[z0 + 0.02, 1.12], [z0 + 0.02, 2.02], [-0.12, 1.98], [-0.42, 1.72], [-0.52, 1.4], [-0.5, 1.12]];
  add(toCreasedNormals(narrow(prismGeometry(hood, -1.02, 1.02), 1.5, 2.02, 0.84), 0.5), P.red);
  both((s) => {
    // the black vents in the shoulders, the black corner below them
    const v = [[-0.02, 1.16], [-0.02, 1.52], [-0.1, 1.56], [-0.44, 1.5], [-0.47, 1.16]];
    add(prismGeometry(v, s < 0 ? -1.045 : 1.015, s < 0 ? -1.015 : 1.045), P.black);
    for (let k = 0; k < 3; k++) box(0.03, 0.045, 0.3 - k * 0.04, s * (0.985 - k * 0.022), 1.62 + k * 0.095, -0.13 + k * 0.03, P.frame, -0.12);
    if (FINE) for (let k = 0; k < 4; k++) box(0.02, 0.02, 0.32, s * 1.05, 1.22 + k * 0.075, -0.24, P.grey, -0.12);
  });
  box(1.24, 0.3, 0.03, 0, 1.56, -0.486, P.frame, -0.3);
  for (let k = 0; k < 4; k++) box(1.2, 0.016, 0.02, 0, 1.46 + k * 0.065, -0.522 + k * 0.021, P.grey, -0.3);
  both((s) => box(0.075, 0.11, 0.006, s * 0.74, 1.8, -0.338, P.yellow, -0.85)); // two warning labels
  cyl(0.115, 0.115, 0.62, -0.72, 2.24, 0.0, P.steel, 'y'); // the guard round the silencer
  if (FINE) for (let k = 0; k < 6; k++) cyl(0.118, 0.118, 0.012, -0.72, 2.0 + k * 0.1, 0.0, P.grey, 'y');
  tube([[-0.72, 2.5, 0.0], [-0.72, 2.9, 0.0], [-0.74, 3.05, -0.05], [-0.78, 3.1, -0.18]], 0.045, P.black, { along: FINE ? 8 : 4, round: 8 });

  // --- The load platform: chequer plate on a black frame, the railing round it, a tool box
  box(2.06, 0.1, 1.86, 0, 1.12, -1.42, P.black);
  box(2.0, 0.02, 1.8, 0, 1.18, -1.42, P.tread);
  if (FINE) for (let k = 0; k < 8; k++) box(1.96, 0.008, 0.02, 0, 1.193, -2.2 + k * 0.22, P.alu); // the plate's ribs
  const rail = 1.52;
  both((s) => {
    tube([[s * 0.98, 1.18, -0.62], [s * 0.98, rail - 0.05, -0.64], [s * 0.98, rail, -0.74], [s * 0.98, rail, -1.9], [s * 0.97, rail, -2.22], [s * 0.86, rail, -2.3], [s * 0.3, rail, -2.3], [s * 0.24, rail - 0.06, -2.3], [s * 0.24, 1.18, -2.3]], 0.017, P.alu, { along: FINE ? 24 : 12, bend: 0.25 });
    for (const z of [-1.2, -1.75]) rod([s * 0.98, 1.18, z], [s * 0.98, rail, z], 0.013, P.alu, 5);
    rod([s * 0.9, 1.18, -2.29], [s * 0.9, rail, -2.29], 0.013, P.alu, 5);
    rod([s * 0.98, 1.35, -0.64], [s * 0.98, 1.35, -2.2], 0.01, P.alu, 5);
  });
  box(1.02, 0.4, 0.5, 0.3, 1.395, -0.86, P.tread); box(1.05, 0.03, 0.53, 0.3, 1.605, -0.86, P.alu);
  both((s) => box(0.05, 0.08, 0.015, 0.3 + s * 0.32, 1.57, -1.128, P.black));
  // the black guards over the tracks' rear end
  both((s) => add(prismGeometry([[-1.5, 1.05], [-1.5, 1.075], [-2.1, 1.075], [-2.42, 0.94], [-2.52, 0.66], [-2.495, 0.66], [-2.395, 0.92], [-2.09, 1.05]], s < 0 ? -2.1 : 0.9, s < 0 ? -0.9 : 2.1), P.rubber));

  // --- The push frame and the blade: black, its upper edge a grille the driver looks through, its lower edge toothed; two
  // wings on hinges swung forward
  const BLADE = { z: 3.1, half: 1.12, wing: 1.0, angle: 0.4, solid: 0.8, top: 1.1, tip: 0.94 };
  const boardZ = (t) => BLADE.z + 0.5 * (t - 0.45) ** 2; // the moldboard's curve, t 0 at the snow … 1 at its solid top
  const board = [];
  for (let k = 0; k <= (FINE ? 7 : 4); k++) { const t = k / (FINE ? 7 : 4); board.push([boardZ(t) + 0.02, 0.05 + (BLADE.solid - 0.05) * t]); }
  const profile = board.concat(board.slice().reverse().map(([z, y]) => [z - 0.045, y]));
  // (a section of the blade from its hinge at x = 0 outwards to `length`, its top falling from h0 to h1; s: which way)
  const section = (length, h0, h1, s, put) => {
    const X = (v) => s * v, zTopEdge = boardZ(1);
    put(prismGeometry(profile, Math.min(0, X(length)), Math.max(0, X(length))), P.black);
    put(new THREE.BoxGeometry(length, 0.035, 0.05).translate(X(length / 2), BLADE.solid * 0.62, boardZ(0.6) + 0.02), P.grey); // the pressed bead
    const h = (v) => h0 + ((h1 - h0) * v) / length;
    put(beamGeometry([X(0), h0, zTopEdge + 0.04], [X(length), h1, zTopEdge + 0.04], 0.045, 0.04), P.black);
    const n = FINE ? Math.round(length / 0.1) : 4;
    for (let k = 0; k <= n; k++) { const v = (length * k) / n, y = h(v); put(new THREE.BoxGeometry(k % n ? 0.02 : 0.045, y - BLADE.solid + 0.02, 0.02).translate(X(v), (y + BLADE.solid) / 2 - 0.01, zTopEdge + 0.03), P.black); }
    for (const f of FINE ? [0.36, 0.68] : [0.5]) put(beamGeometry([X(0), BLADE.solid + (h0 - BLADE.solid) * f, zTopEdge + 0.03], [X(length), BLADE.solid + (h1 - BLADE.solid) * f, zTopEdge + 0.03], 0.016, 0.02), P.black);
    const teeth = Math.round(length / 0.125);
    for (let k = 0; k < teeth; k++) put(new THREE.ConeGeometry(0.052, 0.1, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI).scale(1, 1, 0.4).translate(X(((k + 0.5) * length) / teeth), 0.045, boardZ(0) + 0.0), P.steel);
  };
  both((s) => {
    section(BLADE.half, BLADE.top, BLADE.top, s, add);
    section(BLADE.wing, BLADE.top, BLADE.tip, s, (g, paint) => add(g.translate(0, 0, -BLADE.z).rotateY(-s * BLADE.angle).translate(s * BLADE.half, 0, BLADE.z), paint));
    rod([s * BLADE.half, 0.1, BLADE.z - 0.04], [s * BLADE.half, 0.86, BLADE.z - 0.02], 0.045, P.black, 8); // the hinge
    // the push arms, the lift rams above them, the wings' rams, their hoses
    beam([s * 0.62, 0.62, 1.9], [s * 0.66, 0.38, BLADE.z - 0.12], 0.13, 0.17, P.black);
    beam([s * 0.3, 0.92, 2.05], [s * 0.34, 0.68, BLADE.z - 0.1], 0.08, 0.08, P.black);
    rod([s * 0.48, 1.0, 2.0], [s * 0.5, 0.72, 2.62], 0.05, P.black);
    rod([s * 0.5, 0.72, 2.62], [s * 0.51, 0.52, BLADE.z - 0.1], 0.027, P.chrome);
    rod([s * 0.45, 0.62, BLADE.z - 0.17], [s * 1.0, 0.62, BLADE.z - 0.17], 0.045, P.black);
    rod([s * 1.0, 0.62, BLADE.z - 0.17], [s * 1.5, 0.62, BLADE.z + 0.07], 0.025, P.chrome);
    tube([[s * 0.36, 1.06, 2.08], [s * 0.42, 1.2, 2.4], [s * 0.5, 1.02, 2.75], [s * 0.62, 0.68, BLADE.z - 0.16]], 0.017, P.rubber);
    tube([[s * 0.2, 1.06, 2.08], [s * 0.24, 1.14, 2.45], [s * 0.3, 0.9, 2.8], [s * 0.42, 0.66, BLADE.z - 0.16]], 0.017, P.rubber);
    for (const x of [0.25, 0.8]) box(0.05, 0.62, 0.1, s * x, 0.44, BLADE.z - 0.06, P.black);
    // the marker rods on the wings' tips
    const tipX = s * (BLADE.half + BLADE.wing * Math.cos(BLADE.angle)), tipZ = BLADE.z + BLADE.wing * Math.sin(BLADE.angle) + 0.02;
    rod([tipX, 0.75, tipZ], [tipX, 1.42, tipZ], 0.011, P.black, 5);
    rod([tipX, 1.42, tipZ], [tipX, 1.5, tipZ], 0.02, P.amber, 6);
  });
  box(1.5, 0.13, 0.13, 0, 0.42, BLADE.z - 0.14, P.black); box(1.2, 0.1, 0.1, 0, 0.72, BLADE.z - 0.1, P.black);
  box(1.5, 0.22, 0.12, 0, 0.92, 2.06, P.black);

  // --- The tiller: the hitch, two red hoods over the shaft with its teeth, the silver bows holding them, the yellow finisher
  // with its toothed comb, the yellow side flaps, see-through guards against the tracks' snow, the hoses
  part = PART.TILLER;
  const T = { z: -2.98, y: 0.36, r: 0.36, half: 2.15 };
  both((s) => {
    beam([s * 0.42, 0.8, -2.25], [s * 0.46, 0.78, -2.75], 0.11, 0.15, P.black);
    rod([s * 0.2, 1.05, -2.2], [s * 0.2, 0.95, -2.55], 0.045, P.black); rod([s * 0.2, 0.95, -2.55], [s * 0.2, 0.88, -2.8], 0.026, P.chrome);
  });
  soft(0.62, 0.24, 0.42, 0.07, 0, 0.88, -2.9, P.black); // the hydraulic motors under their cover
  soft(0.44, 0.12, 0.3, 0.05, 0, 1.03, -2.92, P.black);
  both((s) => {
    const [a, b] = s < 0 ? [-2.04, -0.02] : [0.02, 2.04], hoodP = [];
    const n = FINE ? 9 : 5;
    for (let k = 0; k <= n; k++) { const t = 0.12 + (k / n) * 0.98 * Math.PI; hoodP.push([T.z + T.r * 0.94 * Math.cos(t), T.y + T.r * Math.sin(t)]); }
    const inner = hoodP.slice().reverse().map(([z, y]) => [T.z + (z - T.z) * 0.93, T.y + (y - T.y) * 0.93]);
    add(toCreasedNormals(prismGeometry(hoodP.concat(inner), a, b), 0.6), P.red);
    box(2.0, 0.04, 0.05, s * 1.03, 0.36, T.z - T.r - 0.0, P.alu); // the rail along the hood's rear edge
    box(0.05, 0.6, 0.72, s * 2.07, 0.4, T.z, P.redDark); // the end plates
    // the silver bows over the hoods
    tube([[s * 0.34, 0.98, -2.82], [s * 0.7, 0.98, -2.86], [s * 1.0, 0.95, -3.0], [s * 1.12, 0.78, -3.24], [s * 1.12, 0.42, -3.4]], 0.042, P.alu, { along: FINE ? 14 : 6, round: 7 });
    // the finisher: hinged arms on the mat, the clamping rail with its black clips
    for (const x of [0.45, 1.12, 1.75]) { beam([s * x, 0.36, T.z - T.r], [s * x, 0.13, -3.56], 0.05, 0.05, P.alu); cyl(0.03, 0.03, 0.09, s * x, 0.34, T.z - T.r - 0.02, P.grey, 'x', 6); }
    for (const x of [0.2, 0.78, 1.42, 1.98]) box(0.12, 0.035, 0.06, s * x, 0.135, -3.56, P.black);
  });
  box(4.0, 0.022, 0.07, 0, 0.115, -3.56, P.alu, -0.25);
  const mat = [[-3.28, 0.31], [-3.36, 0.21], [-3.5, 0.115], [-3.66, 0.065], [-3.82, 0.045]];
  add(toCreasedNormals(prismGeometry(mat.concat(mat.slice().reverse().map(([z, y]) => [z, y - 0.018])), -T.half, T.half), 0.5), P.yellow);
  if (FINE) for (let k = 0; k < 13; k++) box(0.012, 0.01, 0.2, -2.04 + k * 0.34, 0.064, -3.72, P.yellowDark, -0.12); // its ribs
  { // the comb: a zigzag edge, both faces
    const n = FINE ? 72 : 36, w = (T.half * 2) / n, pos = [];
    for (let k = 0; k < n; k++) { const x = -T.half + k * w, a = [x, 0.045, -3.82], b = [x + w, 0.045, -3.82], c = [x + w / 2, 0.035, -3.9]; pos.push(...a, ...b, ...c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    add(g, P.yellow);
  }
  both((s) => {
    // the mat's end turned up, the flap standing beside the hood with its ribs, the low wing ahead of it by the track
    leaf([[s * 2.15, 0.045, -3.82], [s * 2.15, 0.21, -3.36], [s * 2.36, 0.26, -3.3], [s * 2.34, 0.12, -3.74]], P.yellow);
    const flap = (g) => add(g.rotateZ(-s * 0.1).translate(s * 0.09, 0, 0), P.yellow);
    flap(prismGeometry([[-3.34, 0.22], [-2.68, 0.2], [-2.6, 0.5], [-2.86, 1.16], [-3.0, 1.2], [-3.26, 0.66]], s < 0 ? -2.16 : 2.13, s < 0 ? -2.13 : 2.16));
    if (FINE) for (let k = 0; k < 4; k++) flap(beamGeometry([s * 2.165, 0.3 + k * 0.2, -3.26 + k * 0.075], [s * 2.165, 0.36 + k * 0.2, -2.7 - Math.max(0, k - 1) * 0.075], 0.02, 0.03));
    add(prismGeometry([[-2.62, 0.14], [-2.26, 0.2], [-2.2, 0.34], [-2.3, 0.4], [-2.62, 0.42]], s < 0 ? -2.2 : 2.16, s < 0 ? -2.16 : 2.2), P.yellow);
    // the see-through guards on their black tubes
    const gx = [s * 0.5, s * 1.86], g = [[gx[0], 0.78, -2.62], [gx[1], 0.74, -2.62], [gx[1], 1.18, -2.6], [gx[0], 1.24, -2.6]];
    flat(g, P.perspex, panes); flat(g.slice().reverse(), P.perspex, panes);
    tube([[s * 0.36, 0.92, -2.7], [s * 0.62, 1.1, -2.63], [s * 1.7, 1.04, -2.63], [s * 1.76, 0.92, -2.63], [s * 1.7, 0.84, -2.63], [s * 0.62, 0.86, -2.65]], 0.014, P.black);
    // the hoses: from the platform's rear edge in arcs to the motors and out to the setter's rams
    for (const [x, h] of [[0.1, 1.42], [0.2, 1.3], [0.3, 1.2]]) tube([[s * x, 1.02, -2.32], [s * (x + 0.02), h, -2.52], [s * (x + 0.06), h - 0.06, -2.78], [s * (x + 0.04), 1.02, -2.94]], 0.02, P.rubber, { along: 5 });
    tube([[s * 0.24, 1.0, -3.0], [s * 0.5, 1.16, -3.06], [s * 0.86, 1.05, -3.12], [s * 1.1, 1.0, -3.2]], 0.016, P.rubber);
    if (FINE) for (let k = 0; k < 14; k++) add(new THREE.ConeGeometry(0.035, 0.1, 3, 1, true).translate(0, 0.25, 0).rotateX((k * 2.4) % (Math.PI * 2)).translate(s * (0.1 + k * 0.142), 0.31, T.z), P.steel); // the shaft's teeth
  });
  cyl(0.2, 0.2, 4.0, 0, 0.31, T.z, P.grey, 'x', 8);
  // the setter's beam, on two brackets over the hoods
  const beamY = 0.86, beamZ = -3.34;
  box(3.9, 0.09, 0.09, 0, beamY, beamZ, P.alu);
  both((s) => { beam([s * 0.55, beamY, beamZ], [s * 0.5, 0.86, -2.98], 0.07, 0.1, P.steel); beam([s * 1.5, beamY, beamZ], [s * 1.5, 0.58, -3.22], 0.05, 0.09, P.steel); box(0.05, 0.12, 0.12, s * 1.96, beamY, beamZ, P.grey); });

  // --- The track setter, twice; built at x = 0 lying on the snow (poseParts slides, swings and folds it)
  [1, -1].forEach((s, i) => {
    const [hy, hz] = ARM.hinge, [jy, jz] = ARM.joint;
    part = PART.CARRIAGE + i; // the carriage round the beam, its cheeks for the hinge, the slide's inner tube, the ram's foot
    box(0.24, 0.15, 0.15, 0, beamY, beamZ, P.steel);
    both((q) => box(0.025, 0.26, 0.16, q * 0.085, 0.95, hz + 0.01, P.steel));
    cyl(0.03, 0.03, 0.24, 0, hy, hz, P.grey, 'x', 8);
    box(1.15, 0.05, 0.05, -s * 0.57, beamY, beamZ + 0.072, P.chrome);
    beam([0, 0.93, -3.28], [0, ARM.ramBase[0] - 0.02, ARM.ramBase[1]], 0.1, 0.07, P.steel);
    cyl(0.04, 0.04, 0.12, 0, ...ARM.ramBase, P.grey, 'x', 8);
    part = PART.ARM + i; // two parallel links
    both((q) => beam([q * 0.055, hy, hz], [q * 0.055, jy + 0.02, jz + 0.01], 0.03, 0.075, P.alu));
    beam([0, hy + 0.09, hz - 0.06], [0, jy + 0.12, jz - 0.07], 0.045, 0.045, P.alu);
    part = PART.PLATE + i;
    const plate = [[jz + 0.52, 0.17], [jz + 0.46, 0.09], [jz + 0.36, 0.035], [jz + 0.24, 0.012], [jz - 0.36, 0.012]]; // its lip turned up ahead
    add(toCreasedNormals(prismGeometry(plate.concat(plate.slice().reverse().map(([z, y]) => [z, y + 0.014])), -SETTER.half, SETTER.half), 0.6), P.plate);
    both((q) => {
      box(0.02, 0.07, 0.56, q * (SETTER.half - 0.01), 0.045, jz - 0.08, P.alu); // the edges' runners
      // the moulds under it, one a groove: pointed ahead, their steel cutters before them
      const w = SETTER.groove / 2, x = (q * SETTER.spacing) / 2, under = 0.012, low = -SETTER.depth;
      const tip = [x, under, jz + 0.2], top = (k, z) => [x + k * w, under, z], foot = (k, z) => [x + k * w * 0.8, low, z], f = jz - 0.02, b = jz - 0.38;
      for (const face of [[tip, foot(-1, f), top(-1, f)], [tip, foot(1, f), top(1, f)], [tip, foot(-1, f), foot(1, f)], [foot(-1, f), foot(1, f), foot(1, b), foot(-1, b)],
        [top(-1, f), foot(-1, f), foot(-1, b), top(-1, b)], [top(1, f), foot(1, f), foot(1, b), top(1, b)], [top(-1, b), foot(-1, b), foot(1, b), top(1, b)]]) leaf(face, P.black);
      box(0.05, 0.05, 0.1, x, 0.015, jz + 0.25, P.steel, 0.5);
      beam([q * 0.3, 0.05, jz + 0.02], [q * 0.05, 0.13, jz], 0.03, 0.05, P.alu); // the bracket's legs
      // the yellow combs beside the plate, closing the snow over its edge
      leaf([[q * 0.38, 0.03, jz - 0.3], [q * 0.38, 0.03, jz + 0.1], [q * 0.5, 0.045, jz + 0.06], [q * 0.52, 0.03, jz - 0.36]], P.yellow);
    });
    box(0.62, 0.03, 0.06, 0, 0.045, jz + 0.12, P.alu); box(0.62, 0.03, 0.06, 0, 0.045, jz - 0.2, P.alu);
    box(0.16, 0.1, 0.16, 0, 0.1, jz, P.steel);
    tube([[-0.2, 0.06, jz + 0.12], [-0.12, 0.16, jz + 0.04], [0.12, 0.16, jz + 0.04], [0.2, 0.06, jz + 0.12]], 0.017, P.alu);
    // the ram: from its foot to the eye on the arm
    const [by, bz] = ARM.ramBase, L = Math.hypot(jy - hy, jz - hz), e = [hy + ((jy - hy) / L) * ARM.ramAt, hz + ((jz - hz) / L) * ARM.ramAt];
    const len = Math.hypot(e[0] - by, e[1] - bz), along = (t) => [0, by + ((e[0] - by) * t) / len, bz + ((e[1] - bz) * t) / len];
    part = PART.RAM + i; rod(along(0), along(0.36), 0.035, P.black);
    part = PART.ROD + i; rod(along(0.1), along(len), 0.018, P.chrome); cyl(0.032, 0.032, 0.09, ...along(len), P.grey, 'x', 8);
  });

  // --- The driver
  part = PART.DRIVER;
  {
    const f = bakeFigure('marshal', DRIVE_POSE, { detail: FINE ? 1 : 0, low: true }), byRole = DRIVER_ROLES.map(() => [[], []]);
    for (let i = 0; i < f.count; i += 3) {
      // (what the dash and the seat hide is left out: the shoes, the shins)
      if (Math.max(f.position[i * 3 + 1], f.position[i * 3 + 4], f.position[i * 3 + 7]) < 0.42) continue;
      const [pos, nor] = byRole[f.role[i]];
      pos.push(...f.position.slice(i * 3, i * 3 + 9)); nor.push(...f.normal.slice(i * 3, i * 3 + 9));
    }
    byRole.forEach(([pos, nor], role) => {
      if (!pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      add(g.translate(0, y0 + 0.02, seat.z), { c: DRIVER_ROLES[role], r: 0.85, m: 0 });
    });
  }
  return { body: mergeGeometries(parts), glass: mergeGeometries(panes) };
}

// One road wheel (radius & width 1, axle along x, its face at +x): a solid tyre round a dished steel disc with its bolts, so
// that its turning shows
function buildWheelGeometry() {
  const seg = FINE ? 14 : 10, lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const parts = [
    painted(lathe([[0.001, -0.42], [0.95, -0.5], [1.0, -0.36], [1.0, 0.36], [0.95, 0.5], [0.74, 0.5]]).rotateZ(-Math.PI / 2), P.rubber),
    painted(lathe([[0.74, 0.5], [0.68, 0.34], [0.36, 0.32], [0.3, 0.46], [0.001, 0.46]]).rotateZ(-Math.PI / 2), P.rim)
  ];
  for (let k = 0; k < 5; k++) parts.push(painted(new THREE.BoxGeometry(0.1, 0.2, 0.12).translate(0.35, 0.52, 0).rotateX((k / 5) * Math.PI * 2), k ? P.black : P.steel));
  return mergeGeometries(parts);
}

// Builds the model: { group, body, trackPhases [left, right], lampGlow, beacon: { on, dir, world }, tillerLift, setter, ... }
function buildSnowcatModel() {
  const group = new THREE.Group();
  const lampGlow = uniform(0);
  const beaconOn = uniform(1);
  const beamDir = uniform(new THREE.Vector2(0, 1)); // the reflector's direction in the model frame (x, z)
  const beamWorld = uniform(new THREE.Vector3(0, 0, 1)); // ... and in the world (for the glow)
  const tillerLift = { value: 0 }; // rad, 0 lowered ... TILLER_RAISED
  const setter = createSetter(); // (js/track-setter.js)
  const newParts = () => Array.from({ length: PARTS * 2 }, () => new THREE.Vector4(1, 0, 0, 0));
  const values = newParts(), partsNode = uniformArray(values, 'vec4');

  const geometry = buildBody();
  refilled(geometry.body, () => { const g = buildBody(); g.glass.dispose(); return g.body; }); // (the driver)
  const lamps = { lampGlow, beaconOn, beamDir };
  const body = new THREE.Mesh(geometry.body, createBodyMaterial(lamps, partsNode));
  body.name = 'SnowcatBody';
  body.frustumCulled = false; // (the plates and the raised tiller leave its box; the group is one vehicle)
  const glass = new THREE.Mesh(geometry.glass, createGlassMaterial(partsNode));
  glass.name = 'SnowcatGlass';
  glass.renderOrder = 3;
  group.add(body, glass);

  const trackPhases = [uniform(0), uniform(0)];
  const track = buildTrackGeometry();
  const belts = new THREE.Mesh(track.geometry, createTrackMaterial(trackPhases[0], trackPhases[1], track.pitch));
  belts.name = 'SnowcatTracks';
  group.add(belts);

  // Wheels: four road wheels, the idler and the sprocket per side
  const wheelSlots = [];
  for (const side of [-1, 1]) for (const [z, y, r, kind] of TRACK_WHEELS) wheelSlots.push({ side, x: side * TRACK.x, y, z, r, w: kind ? 0.62 : 0.86 });
  const wheels = new THREE.InstancedMesh(buildWheelGeometry(), createBodyMaterial(lamps), wheelSlots.length);
  wheels.name = 'SnowcatWheels';
  wheels.frustumCulled = false; // the instances stay within the group's footprint
  group.add(wheels);
  const m = new THREE.Matrix4(), rot = new THREE.Matrix4(), about = new THREE.Matrix4().makeRotationY(Math.PI);
  const rollWheels = (phaseLeft, phaseRight) => {
    wheelSlots.forEach((w, i) => {
      // Rolling forward (phase falling) turns the wheels' tops forward
      rot.makeRotationX(-(w.side < 0 ? phaseLeft : phaseRight) / w.r);
      m.makeScale(w.w, w.r, w.r);
      if (w.side < 0) m.premultiply(about); // (its face outwards)
      m.premultiply(rot).setPosition(w.x, w.y, w.z);
      wheels.setMatrixAt(i, m);
    });
    wheels.instanceMatrix.needsUpdate = true;
  };
  rollWheels(0, 0);

  // The beacons' glow: additive sprites that flare whenever a reflector sweeps past the camera
  const glowOf = (side) => {
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const center = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
    const facing = beamWorld.mul(side).dot(cameraPosition.sub(center).normalize()).max(0).pow(12);
    const radial = float(1).sub(uv().sub(0.5).length().mul(2)).max(0);
    material.colorNode = vec3(1.0, 0.5, 0.1);
    material.opacityNode = radial.pow(2.2).mul(beaconOn).mul(facing.mul(1.6).add(0.12));
    const glow = new THREE.Sprite(material);
    glow.name = 'SnowcatBeaconGlow';
    glow.position.set(side * BEACON_X, SNOWCAT_MODEL.beacon[1], SNOWCAT_MODEL.beacon[2]);
    glow.scale.set(1.2, 1.2, 1);
    glow.renderOrder = 999;
    group.add(glow);
    return glow;
  };
  const glows = [glowOf(1), glowOf(-1)];

  // The parts as the tiller, the setter and the driver are now (written only when something changed)
  const last = [NaN];
  const pose = (driver) => {
    const now = [tillerLift.value, setter.left.u, setter.left.s, setter.left.y, setter.right.u, setter.right.s, setter.right.y, driver ? 1 : 0];
    if (now.every((v, i) => v === last[i])) return;
    now.forEach((v, i) => { last[i] = v; });
    poseParts(values, tillerLift.value, setter, driver);
  };
  pose(false);

  // A parked copy of the group (js/gta.js) shares the geometries, but stands with its tiller down, the setter folded up,
  // nobody in it and its lamps dark, whatever the driven one does
  const parkedMaterials = () => {
    const rest = newParts();
    poseParts(rest, 0, createSetter(), false);
    const node = uniformArray(rest, 'vec4');
    return { SnowcatBody: createBodyMaterial({ lampGlow: uniform(0), beaconOn, beamDir }, node), SnowcatGlass: createGlassMaterial(node) };
  };
  const park = (copy) => {
    const materials = parkedMaterials();
    copy.traverse((o) => { if (materials[o.name]) o.material = materials[o.name]; });
    return copy;
  };

  return { group, body, glass, belts, wheels, glows, trackPhases, lampGlow, beacon: { on: beaconOn, dir: beamDir, world: beamWorld }, tillerLift, setter, pose, park, rollWheels };
}

export { buildSnowcatModel, poseParts, PART, PARTS, ARM, SNOWCAT_MODEL, BEACON_REV_PER_S, BEACON_X, TILLER_RAISED };
