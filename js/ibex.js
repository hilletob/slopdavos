import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { ball, joint, kit, limb, loft, toward } from './wild-animals.js';

// js/ibex.js
// The ibex, built in code, life size, +z ahead, the origin on the ground (js/missions-ibex.js, js/missions-hike.js):
//   createIbex({ sex, age })     one that moves: { group, head, pose(dt, { up, run, walk, lie, look }) }
//   ibexGeometry({ sex, age })   the same standing still, one geometry with its colours, for a herd drawn in instances
// A buck's age stands on its horns: about two knots a year from the second on (js/missions-data-ibex.js knotsOf), so the
// horns here have exactly as many as the animal's age asks for, and one can count them through a spotting scope.

/** Horn length in metres: a buck's about 55 cm at five years, slower later; a nanny's stay short and thin */
export const hornLength = ({ sex, age }) => (sex === 'f' ? Math.min(0.3, 0.12 + 0.03 * age) : age < 6 ? 0.02 + 0.107 * age : Math.min(0.95, 0.56 + 0.047 * (age - 5) + 0.02));
const knots = ({ sex, age }) => (sex === 'f' ? 0 : Math.max(0, 2 * (age - 1)));
const size = ({ sex, age }) => (sex === 'f' ? 0.82 : age < 3 ? 0.84 : age < 4 ? 0.9 : age < 6 ? 0.96 : 1.03);
const HORN = 0x4b4035, KNOT = 0xb39d7c, HOOF = 0x1d1915;

/** One horn: the scimitar back over the neck, the knots across its front edge. In the head's frame */
function hornParts(a, side) {
  const L = hornLength(a), n = knots(a), R = a.sex === 'f' ? 0.3 : 0.44, r0 = a.sex === 'f' ? 0.017 : 0.026 + 0.0016 * Math.min(10, a.age), parts = [], SEG = 22, RAD = 9;
  const at = (k, out) => { const f = (k * L) / R + 0.05; return out.set(side * (0.03 + 0.2 * L * k ** 1.35), 0.026 + R * Math.sin(f), -0.012 - R + R * Math.cos(f)); };
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), X = new THREE.Vector3(), pos = [], idx = [], thick = (k) => r0 * (1 - 0.78 * k ** 1.6);
  const frame = (k) => { at(k, P); at(Math.min(1, k + 0.01), Q); at(Math.max(0, k - 0.01), T); T.subVectors(Q, T).normalize(); const f = (k * L) / R + 0.05; N.set(0, Math.sin(f), Math.cos(f)); X.crossVectors(N, T).normalize(); N.crossVectors(T, X).normalize(); };
  for (let i = 0; i <= SEG; i++) {
    const k = i / SEG; frame(k);
    for (let j = 0; j <= RAD; j++) { const w = (j / RAD) * Math.PI * 2, r = thick(k), c = Math.cos(w) * r * 0.82, s = Math.sin(w) * r * 1.12; pos.push(P.x + X.x * c + N.x * s, P.y + X.y * c + N.y * s, P.z + X.z * c + N.z * s); }
    if (i) for (let j = 0; j < RAD; j++) { const p = (i - 1) * (RAD + 1) + j, q = i * (RAD + 1) + j; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  parts.push(painted(g, HORN));
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const k = 0.05 + (0.83 * (i + 0.5)) / Math.max(n, 1), r = thick(k); frame(k);
    M.makeBasis(X, N, T).setPosition(P.x + N.x * r * 0.98, P.y + N.y * r * 0.98, P.z + N.z * r * 0.98);
    parts.push(painted(new THREE.SphereGeometry(1, 8, 6).scale(r * 1.08, r * 0.62, Math.min(0.0125, (L * 0.24) / Math.max(n, 1))).applyMatrix4(M), KNOT));
  }
  return parts;
}

/** The parts by joint: what hangs on what, for the one that moves and for the still one */
function pieces(a) {
  const buck = a.sex === 'm', old = buck && a.age > 5, FUR = buck ? (old ? 0x4a3a2c : 0x5d4a38) : 0x8a7256, BACK = buck ? (old ? 0x37291f : 0x48382a) : 0x735d45, PALE = buck ? 0x9c8a72 : 0xb7a58a, BELLY = 0xe4dccb, LEG = buck ? 0x2b211a : 0x4d3d2f;
  const m = buck ? 1 : 0.86, coat = (_k, s) => (s > 0.62 ? BACK : s > -0.72 ? FUR : BELLY);
  const body = [
    loft([[-0.53, 0.7, 0.05, 0.08], [-0.5, 0.7, 0.115 * m, 0.15], [-0.37, 0.7, 0.165 * m, 0.2], [-0.12, 0.665, 0.18 * m, 0.215], [0.14, 0.66, 0.182 * m, 0.228], [0.31, 0.7, 0.165 * m, 0.215], [0.43, 0.745, 0.11 * m, 0.145]], coat, 18),
    ball(0.075, BELLY, 0, 0.66, -0.475, 1.1, 1.3, 0.75), painted(new THREE.ConeGeometry(0.035, 0.13, 8).rotateX(2.5).translate(0, 0.77, -0.56), BACK),
    ball(0.13, FUR, 0, 0.72, 0.27, 1.22 * m, 1.35, 1)
  ];
  const neck = [loft([[-0.12, 0.0, 0.05 * m, 0.07], [-0.07, 0.0, 0.112 * m, 0.145], [0.02, 0, 0.122 * m, 0.17], [0.14, 0.0, 0.102 * m, 0.138], [0.26, 0.0, 0.084 * m, 0.108], [0.33, 0.0, 0.072, 0.086], [0.375, 0.0, 0.045, 0.055]], (_k, s) => (s > 0.4 ? BACK : s > -0.5 ? FUR : PALE), 14).rotateX(-Math.PI / 2 + 0.62)];
  const head = [
    loft([[-0.075, 0.0, 0.045, 0.05], [-0.03, 0.012, 0.066, 0.07], [0.05, 0.004, 0.058, 0.06], [0.13, -0.02, 0.043, 0.045], [0.2, -0.036, 0.037, 0.036], [0.235, -0.04, 0.02, 0.022]], (k, s) => (k > 0.9 ? 0x2a211b : s > 0.35 ? BACK : k > 0.62 ? PALE : FUR), 14),
    ...[1, -1].flatMap((s) => [ball(0.0135, 0x0d0a07, s * 0.056, 0.022, 0.035), painted(new THREE.SphereGeometry(0.03, 9, 7).scale(1.75, 0.8, 0.42).rotateZ(s * 0.25).translate(s * 0.098, 0.03, -0.045), FUR), ball(0.006, 0x14100d, s * 0.017, -0.03, 0.232)]),
    ...(buck ? [painted(new THREE.ConeGeometry(0.026, 0.05 + 0.012 * Math.min(a.age, 8), 7).rotateX(Math.PI - 0.12).translate(0, -0.105, 0.12), BACK)] : []),
    ...hornParts(a, 1), ...hornParts(a, -1)
  ];
  const leg = (f) => {
    const U = f ? 0.27 : 0.3, back = f ? 0 : -0.055, low = limb(0.03, 0.022, f ? 0.27 : 0.265, LEG).rotateX(f ? 0 : 0.1).translate(0, -U, back), len = f ? 0.575 : 0.595;
    return [ball(f ? 0.085 : 0.12, FUR, 0, -0.03, 0.005, 0.72, 1.45, 1.1), limb(f ? 0.056 : 0.075, 0.031, U + 0.02, FUR).rotateX(f ? 0 : 0.18), low, painted(new THREE.CylinderGeometry(0.024, 0.034, 0.05, 8).scale(1, 1, 1.3).translate(0, -len + 0.026, f ? 0.008 : -0.075), HOOF)];
  };
  return { body, neck, head, leg, scale: size(a) };
}
const NECK = [0, 0.775, 0.36], HEAD = [0, 0.285, 0.195], LEGS = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([s, f]) => ({ s, f, at: [s * (f ? 0.1 : 0.105), f ? 0.575 : 0.595, f ? 0.27 : -0.36] }));

export function createIbex(a) {
  const add = kit(), P = pieces(a), root = new THREE.Group(), body = joint(root, 0, 0, 0), neck = joint(body, ...NECK), head = joint(neck, ...HEAD);
  root.name = 'Ibex'; root.scale.setScalar(P.scale);
  add(P.body, body); add(P.neck, neck).castShadow = false; add(P.head, head);
  const legs = LEGS.map((l, i) => { const g = joint(body, ...l.at); add(P.leg(l.f), g).castShadow = false; return { ...l, g, i }; });
  let up = 1, run = 0, walk = 0, lie = 0, phase = (a.age * 1.7) % 6, t = phase, look = 0;
  return {
    group: root, head, scale: P.scale,
    /** { up: head high (else grazing), run, walk: m/s, lie: 0..1, look: rad to the left, slope: rad the ground falls ahead } */
    pose(dt, s) {
      t += dt; up = toward(up, s.up || s.run > 0 || s.lie ? 1 : 0, dt, 3.6); run = toward(run, s.run > 0 ? 1 : 0, dt, 6); walk = toward(walk, s.walk > 0.05 && !(s.run > 0) ? 1 : 0, dt, 6); lie = toward(lie, s.lie ? 1 : 0, dt, 2.4); look = toward(look, s.look || 0, dt, 3.5);
      phase += dt * (s.run > 0 ? 11 : 2.4 + 5 * (s.walk || 0));
      const arc = Math.max(0, Math.sin(phase)), c = Math.cos(phase);
      const tilt = Math.max(-0.65, Math.min(0.65, s.slope || 0));
      body.position.y = 0.22 * arc * run - 0.43 * lie; body.rotation.x = -0.17 * c * run + tilt * (0.5 + 0.5 * Math.max(run, lie));
      neck.rotation.x = 1.62 * (1 - up) + 0.04 + 0.35 * run + 0.03 * Math.sin(t * 4) * (1 - up); neck.rotation.y = look * 0.5 * up; head.rotation.y = look * 0.6 * up + 0.12 * Math.sin(t * 0.5) * up;
      head.rotation.x = 0.2 * up - 0.75 * (1 - up) - 0.2 * run + 0.05 * Math.sin(t * (up > 0.5 ? 7 : 5)) * (1 - run) * (lie > 0.5 || up < 0.5 ? 1 : 0);
      for (const l of legs) {
        // (on a slope the body leans half as far as the ground, the legs stand upright: longer downhill, shorter uphill)
        const z = l.at[2], reach = z * (Math.tan(tilt) - Math.sin(tilt * 0.5)) / 0.58;
        const q = l.f ? c : -c, step = Math.sin(phase + (l.i === 0 || l.i === 3 ? 0 : Math.PI));
        l.g.rotation.x = run * -0.95 * q + 0.42 * step * walk * (1 - run) + lie * (l.f ? -1.45 : 1.2) - tilt * 0.5 * (1 - run) * (1 - lie); l.g.rotation.z = l.s * 0.1 * lie; l.g.scale.y = (1 - (l.f ? 0.42 : 0.5) * lie) * (1 + reach * (1 - run) * (1 - lie));
      }
    }
  };
}

/** Standing, the head up or down (`graze`): one geometry with vertex colours */
export function ibexGeometry(a, { graze = 0 } = {}) {
  const P = pieces(a), all = [], M = new THREE.Matrix4(), H = new THREE.Matrix4(), E = new THREE.Euler();
  const put = (parts, m) => { for (const g of parts) all.push(g.index ? g.toNonIndexed().applyMatrix4(m) : g.applyMatrix4(m)); };
  put(P.body, M.identity());
  M.makeRotationFromEuler(E.set(1.62 * graze + 0.04, 0, 0)).setPosition(...NECK); put(P.neck, M);
  H.makeRotationFromEuler(E.set(0.2 - 0.95 * graze, 0.15, 0)).setPosition(...HEAD); put(P.head, M.clone().multiply(H));
  for (const l of LEGS) put(P.leg(l.f), M.makeTranslation(...l.at));
  const g = mergeGeometries(all.map((q) => { for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
  for (const q of all) q.dispose();
  return g.scale(P.scale, P.scale, P.scale);
}
