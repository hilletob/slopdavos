import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { CameraShake, FX_SHARE, ParticleBatch } from './missions-fx.js';
import { Cast, OUTFITS, beanie, boxOf, neckRing, part, BONES as B } from './mission-people.js';
import { live, num, onScreen, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { tone } from './police-kit.js';
import { heliModel } from './own-heli.js';
import { hudTag, timingBar } from './hud-kit.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { el } from './dom.js';
import { GUARD, GUARD_TEXT, NAMES, POST, aimAt, createGuard, fieldAt, leadOf, pressNet, stepGuard } from './missions-data-airguard.js';

// js/missions-airguard.js
// (hud-kit)
// The runtime of js/missions-data-airguard.js (one feature, `airguard`): the post on the meadow over Frauenkirch with its mount (the
// jammer's panel and the net launcher on one turntable), the player at it and two more beside, the drones and what belongs in
// the sky besides them, the jammer's rings running out along the sight, the nets, whatever comes down on its parachute; on the screen
// the sight with the link's ring, a sign over everything that flies (a question mark until one has looked at it), the mark where to
// throw the net, arrows for what is out of the picture. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const FOV = { wide: 50, near: 20 }, BACK = 5.4, TURN = { side: -1.15, low: 1.5, ahead: 0.6 }; // (the mount: m right of the sight, under it, before the post)
const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _z = new THREE.Vector3(0, 0, 1);
const G = (run) => run.state?.game;

OUTFITS.airGuard = {
  top: 0x59614c, top2: 0x3c4338, split: 1.1, hem: 0.86, puff: 0.024, legs: 0x474e3f, hands: 0x1b1d20, shoes: 0x1c1d1f,
  gear: (h) => [neckRing(h, 0x3c4338), ...beanie(h, 0x2f352c, 0x2f352c), part(boxOf(0.055, 0.1, 0.03, 0.1, 1.31, 0.155, -0.12), 0x17181b, B.CHEST)]
};

const CSS = `
.ag-sight { position: fixed; left: 50%; top: 50%; z-index: var(--z-hud); width: 150px; height: 150px; margin: -75px; pointer-events: none; } .ag-sight[hidden], .ag-lead[hidden] { display: none; }
.ag-lead { position: fixed; left: 0; top: 0; z-index: var(--z-hud); width: 30px; height: 30px; margin: -15px; border-radius: 50%; border: 2px solid var(--taxi); pointer-events: none; } .ag-lead::after { content: ''; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: var(--taxi); }
.ag-lead.is-on { border-color: var(--ok); box-shadow: 0 0 12px var(--ok); } .ag-lead.is-on::after { background: var(--ok); }
`;

// --- What it is built of --------------------------------------------------------------------------------------------------------------------
const mat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12, ...o });
const box = (w, h, l, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, l), hex).translate(x, y, z);
const tube = (r, l, hex, x, y, z, r2 = r, seg = 14) => painted(new THREE.CylinderGeometry(r2, r, l, seg), hex).rotateX(Math.PI / 2).translate(x, y, z); // (along +z)
const post = (r, h, hex, x, y, z, r2 = r) => painted(new THREE.CylinderGeometry(r2, r, h, 10), hex).translate(x, y, z);
const merge = (parts) => { const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); for (const p of parts) p.dispose(); return g; };
const mesh = (parts, m = mat()) => { const o = new THREE.Mesh(merge(parts), m); o.castShadow = o.receiveShadow = true; return o; };

/** The mount: a tripod, the yoke that turns, the head that tilts with the jammer's panel and the four tubes of the net launcher */
function buildMount() {
  const root = new THREE.Group(), turn = new THREE.Group(), head = new THREE.Group(), OLIVE = 0x596350, DARK = 0x22262a;
  root.name = 'DronePost';
  const legs = [post(0.1, 0.9, DARK, 0, 0.75, 0)];
  for (let i = 0; i < 3; i++) legs.push(painted(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 8), OLIVE).rotateZ(0.72).translate(-0.4, 0.42, 0).rotateY((i / 3) * Math.PI * 2 + 0.5));
  root.add(mesh(legs));
  const yoke = [post(0.17, 0.12, DARK, 0, 1.24, 0)];
  for (const s of [-1, 1]) yoke.push(box(0.06, 0.5, 0.2, OLIVE, s * 0.36, 1.5, 0));
  yoke.push(box(0.8, 0.07, 0.2, OLIVE, 0, 1.27, 0));
  turn.add(mesh(yoke));
  head.position.y = 1.62;
  const h = [box(0.62, 0.16, 0.5, OLIVE, 0, 0, 0), box(0.6, 0.62, 0.07, 0x6b7560, -0.02, 0.42, 0.24)];
  // the panel's face: dark fields in a frame
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) h.push(box(0.165, 0.17, 0.02, 0x1a2229, -0.21 + i * 0.19, 0.23 + k * 0.19, 0.285));
  // the launcher's tubes under it, their red caps
  for (const x of [-0.24, -0.08, 0.08, 0.24]) h.push(tube(0.07, 0.9, 0x39413a, x, -0.17, 0.3), tube(0.076, 0.07, 0xc8452a, x, -0.17, 0.74));
  // the handles and the little screen before the player
  for (const s of [-1, 1]) h.push(tube(0.02, 0.3, DARK, s * 0.2, 0.02, -0.38), post(0.026, 0.16, 0x111315, s * 0.2, 0.06, -0.53));
  h.push(box(0.3, 0.2, 0.05, DARK, 0, 0.22, -0.24), box(0.25, 0.15, 0.01, 0x54c7a0, 0, 0.22, -0.268));
  head.add(mesh(h)); turn.add(head); root.add(turn);
  return { root, turn, head };
}
/** What stands about: a wall of snow blocks before the post, the mast with its aerials, boxes, a shelter with its table */
function buildPlace(y) {
  const out = [], at = (g, ahead, right, up = 0, yaw = 0) => { const p = fieldAt(ahead, right); return g.rotateY(POST.heading + yaw).translate(p.x, groundHeight(p.x, p.z) + up, p.z); };
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.21, r = 3.6;
    for (let k = 0; k < 2; k++) out.push(at(box(0.72, 0.4, 0.5, i % 2 ? 0xf1f5f9 : 0xe6edf4, 0, 0.18 + k * 0.38, 0), Math.cos(a + k * 0.1) * r, Math.sin(a + k * 0.1) * r + 0.2, 0, -a));
  }
  // the mast
  for (const [r, h, up] of [[0.06, 3, 1.5], [0.045, 3, 4.4]]) out.push(at(post(r, h, 0xb9c0c5, 0, up, 0), -2.6, 5.2));
  out.push(at(box(0.5, 0.34, 0.1, 0xe7ebee, 0, 5.4, 0.1), -2.6, 5.2), at(box(0.1, 0.9, 0.08, 0xf4f6f7, 0.3, 5.2, 0), -2.6, 5.2), at(box(0.1, 0.9, 0.08, 0xf4f6f7, -0.3, 5.2, 0), -2.6, 5.2), at(painted(new THREE.SphereGeometry(0.09, 10, 8), 0xff3b2e).translate(0, 5.98, 0), -2.6, 5.2));
  // boxes with nets, the generator
  for (const [f, r, w, h, l, c] of [[-1.2, 3.3, 1.1, 0.5, 0.6, 0x59614c], [-1.2, 3.35, 1, 0.42, 0.55, 0x6a735b], [-2.4, 3.2, 0.8, 0.6, 0.55, 0xd8902a], [-0.2, 3.7, 0.6, 0.36, 0.42, 0x3c4338]]) out.push(at(box(w, h, l, c, 0, h / 2 + (c === 0x6a735b ? 0.5 : 0), 0), f, r));
  // the shelter: four posts, a sloping roof with snow on it, a table with the screens
  for (const [f, r] of [[-3.4, -5.6], [-3.4, -2.9], [-5.4, -5.6], [-5.4, -2.9]]) out.push(at(post(0.05, 2.3, 0x7a5f42, 0, 1.15, 0), f, r));
  out.push(at(painted(new THREE.BoxGeometry(3.1, 0.06, 2.6), 0x5d6655).rotateX(0.09).translate(0, 2.36, 0), -4.4, -4.25), at(painted(new THREE.BoxGeometry(3, 0.12, 2.5), 0xf4f7fa).rotateX(0.09).translate(0, 2.44, 0), -4.4, -4.25));
  out.push(at(box(1.7, 0.05, 0.7, 0x8a6b49, 0, 0.8, 0), -3.7, -4.25), at(box(0.06, 0.8, 0.6, 0x6b5238, -0.75, 0.4, 0), -3.7, -4.25), at(box(0.06, 0.8, 0.6, 0x6b5238, 0.75, 0.4, 0), -3.7, -4.25));
  for (const x of [-0.42, 0.28]) out.push(at(box(0.52, 0.34, 0.04, 0x1a1d20, x, 1.02, 0.12), -3.7, -4.25), at(box(0.47, 0.29, 0.01, 0x3d86b8, x, 1.02, 0.095), -3.7, -4.25));
  const o = mesh(out, mat({ roughness: 0.85, metalness: 0 })); o.name = 'DronePostPlace'; o.userData.y = y;
  return o;
}
/** A multicopter, nose along +z: `n` arms `r` m long; its body in `hex`; { body, discs } */
function copter(n, r, hex, { trim = 0x15181b, belly = [], turn = Math.PI / n } = {}) {
  const body = [painted(new THREE.SphereGeometry(0.34 * r, 14, 8).scale(1, 0.5, 1.35), hex), box(0.2 * r, 0.12 * r, 0.24 * r, trim, 0, -0.16 * r, 0.3 * r), ...belly], discs = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + turn, x = Math.sin(a) * r, z = Math.cos(a) * r, R = Math.min(0.52 * r, Math.sin(Math.PI / n) * r * 0.95);
    body.push(painted(new THREE.BoxGeometry(0.09 * r, 0.07 * r, r), trim).translate(0, 0, r / 2).rotateY(a), post(0.075 * r, 0.2 * r, hex, x, 0.08 * r, z));
    discs.push(painted(new THREE.CylinderGeometry(R, R, 0.015, 20), 0xc9d3dc).translate(x, 0.2 * r, z));
  }
  for (const s of [-1, 1]) body.push(box(0.05 * r, 0.05 * r, 0.9 * r, trim, s * 0.34 * r, -0.4 * r, 0), box(0.04 * r, 0.3 * r, 0.04 * r, trim, s * 0.3 * r, -0.24 * r, 0));
  return { body: merge(body), discs: merge(discs) };
}
/** One that flies by itself: a small aeroplane with a pusher propeller */
function wing() {
  const flat = (w, l, hex, x, y, z, sweep) => { const g = new THREE.BoxGeometry(w, 0.07, l, 4, 1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - Math.abs(P.getX(i)) * sweep); return painted(g, hex).translate(x, y, z); };
  return {
    body: merge([painted(new THREE.CapsuleGeometry(0.24, 1.5, 5, 12), 0x8b9299).rotateX(Math.PI / 2), flat(4.1, 0.62, 0x6d757c, 0, 0.12, 0.1, 0.22), flat(1.3, 0.34, 0x6d757c, 0, 0.42, -1.05, 0.2), box(0.06, 0.5, 0.4, 0xc8452a, 0.5, 0.3, -1.05), box(0.06, 0.5, 0.4, 0xc8452a, -0.5, 0.3, -1.05), painted(new THREE.SphereGeometry(0.17, 10, 8), 0x14171a).translate(0, -0.1, 0.8)]),
    discs: merge([tube(0.42, 0.015, 0xc9d3dc, 0, 0, -1.2, 0.42, 20)])
  };
}
/** The golden eagle, wings spread: [inner, outer] of a wing are the same mesh, mirrored; the beat bends it (its matrix scales y) */
function eagle() {
  const v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const s of [-1, 1]) {
    const w = [[0.1, 0, 0.26], [0.1, 0, -0.24], [0.62, 0.12, -0.3], [0.62, 0.12, 0.32], [1.1, 0.24, -0.26], [1.12, 0.24, 0.1]].map(([x, y, z]) => [x * s, y, z]);
    quad(w[0], w[1], w[2], w[3]); quad(w[3], w[2], w[4], w[5]);
    for (let i = 0; i < 4; i++) v.push(...[1.05 * s, 0.24, 0.1 - i * 0.09], ...[1.05 * s, 0.24, 0.02 - i * 0.09], ...[(1.36 - i * 0.05) * s, 0.33, 0.02 - i * 0.12]); // (the fingers)
  }
  quad([-0.09, 0, -0.35], [0.09, 0, -0.35], [0.2, 0, -0.78], [-0.2, 0, -0.78]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return { body: merge([painted(g, 0x4a3522), painted(new THREE.CapsuleGeometry(0.11, 0.5, 4, 10), 0x3d2b1b).rotateX(Math.PI / 2), painted(new THREE.SphereGeometry(0.085, 10, 8), 0xb98a48).translate(0, 0.03, 0.42), painted(new THREE.ConeGeometry(0.035, 0.1, 6), 0x2a2620).rotateX(Math.PI / 2).translate(0, 0.02, 0.53)]) };
}
// (built larger than life: at 300 m nobody would see one of a metre)
const MODELS = {
  quad: { max: 8, size: 2.1, make: () => copter(4, 1, 0x3a4046) }, racer: { max: 14, size: 1.7, make: () => copter(4, 0.95, 0xd23a22, { trim: 0x111316, turn: 0.95 }) },
  auto: { max: 6, size: 1.7, make: wing }, mini: { max: 12, size: 1.25, make: () => copter(4, 1, 0xe0a41c) },
  carrier: { max: 1, size: 4.6, make: () => copter(6, 1, 0x2a2f36, { trim: 0x101215, belly: [box(0.62, 0.3, 0.9, 0x8f2a1c, 0, -0.42, 0), box(0.5, 0.1, 0.8, 0x15181b, 0, -0.6, 0), box(0.18, 0.18, 0.18, 0xd23a22, -0.2, -0.7, 0.2), box(0.18, 0.18, 0.18, 0xd23a22, 0.2, -0.7, 0.2)] }) },
  tv: { max: 2, size: 2.3, make: () => copter(8, 1, 0xf3f5f6, { trim: 0x2f6fb5, belly: [painted(new THREE.SphereGeometry(0.2, 12, 9), 0x14171a).translate(0, -0.42, 0.25), box(0.34, 0.1, 0.34, 0x2f6fb5, 0, -0.26, 0.1)] }) },
  eagle: { max: 1, size: 3.4, make: eagle }
};
const LAMP = { quad: [1, 0.22, 0.12], racer: [1, 0.3, 0.1], auto: [1, 0.75, 0.2], mini: [1, 0.6, 0.12], carrier: [1, 0.12, 0.12], tv: [0.25, 1, 0.45] };

/** The two voices one hears all the time: the nearest drone's hum, the jammer's warble */
class Hum {
  constructor(audio) { this.audio = audio; this.v = null; }
  get ok() { const a = this.audio; return !!(a?.enabled && a.context?.state === 'running' && a.mix); }
  set(near, pitch, jam) {
    if (!this.ok) { this.stop(); return; }
    const c = this.audio.context, now = c.currentTime;
    if (!this.v) {
      const make = (type, hz, cut) => { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; o.connect(f).connect(g).connect(this.audio.mix); o.start(); return { o, f, g }; };
      const lfo = c.createOscillator(), depth = c.createGain(), jamV = make('triangle', 520, 1600);
      lfo.frequency.value = 11; depth.gain.value = 70; lfo.connect(depth).connect(jamV.o.frequency); lfo.start();
      this.v = { hum: make('sawtooth', 160, 900), jam: jamV, lfo, depth };
    }
    this.v.hum.g.gain.setTargetAtTime(0.03 * near, now, 0.1); this.v.hum.o.frequency.setTargetAtTime(130 + pitch * 130, now, 0.1);
    this.v.jam.g.gain.setTargetAtTime(jam ? 0.028 : 0, now, 0.04); if (jam) this.v.jam.o.frequency.setTargetAtTime(420 + 420 * jam, now, 0.06);
  }
  stop() {
    const v = this.v;
    if (!v) return;
    this.v = null;
    for (const o of [v.hum.o, v.jam.o, v.lfo]) { try { o.stop(); } catch { /* (its context is gone) */ } }
    for (const o of [v.hum.o, v.hum.f, v.hum.g, v.jam.o, v.jam.f, v.jam.g, v.lfo, v.depth]) o.disconnect();
  }
}

const RINGS = 7, NETS = 4, FALLEN = 14, TAGS = 12;
const KEYS = new Set(['Space', 'KeyE', 'KeyF', 'KeyC', 'KeyQ']);

const airguard = {
  ownControls: () => true,
  setup(run) {
    styleOnce('airguard-css', CSS);
    const cm = run.hooks.controllerManager, w = run.guard = { yaw: POST.heading, elev: 0.12, push: 0, zoom: 0, near: false, keyJam: false, touchJam: false, t: 0, kick: 0, flies: {}, rings: 0, hum: new Hum(run.hooks.audio), y: groundHeight(POST.x, POST.z) };
    run.cleanups.push(() => w.hum.stop());
    w.batch = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 260 : 600 });
    run.storage(w.batch.mesh); run.cleanups.push(() => w.batch.dispose());
    w.shake = new CameraShake();
    w.mount = buildMount();
    run.group.add(w.mount.root, buildPlace(w.y));
    // what flies: a draw a kind and one for its rotors
    const disc = new THREE.MeshBasicNodeMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }), hull = mat({ side: THREE.DoubleSide, roughness: 0.5 });
    const many = (g, m, n, name) => { const o = run.storage(new THREE.InstancedMesh(g, m, n)); o.frustumCulled = false; o.count = 0; o.name = name; run.group.add(o); return o; };
    for (const [kind, M] of Object.entries(MODELS)) { const p = M.make(); w.flies[kind] = { body: many(p.body, hull, M.max, `Drone_${kind}`), discs: p.discs ? many(p.discs, disc, M.max, `Rotors_${kind}`) : null, n: 0 }; w.flies[kind].body.castShadow = true; }
    // (its parts are shared with the other helicopters: not in the run's group, whose geometries go with it)
    w.rega = heliModel('red'); w.rega.group.visible = false; run.scene.add(w.rega.group); run.cleanups.push(() => w.rega.group.removeFromParent());
    // the nets: in the air a round of mesh, round what they caught a ball of it; the parachutes
    const cord = new THREE.LineBasicNodeMaterial({ color: 0xf2efe2, transparent: true, opacity: 0.9 }), web = [];
    for (let i = -4; i <= 4; i++) { const k = i / 4, h = Math.sqrt(Math.max(0, 1 - k * k)); web.push(k, -h, 0, k, h, 0, -h, k, 0, h, k, 0); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2; web.push(Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0); }
    const round = new THREE.BufferGeometry(); round.setAttribute('position', new THREE.Float32BufferAttribute(web, 3));
    w.nets = Array.from({ length: NETS }, () => { const o = new THREE.LineSegments(round, cord); o.visible = false; o.frustumCulled = false; run.group.add(o); return o; });
    w.balls = many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicNodeMaterial({ color: 0xf2efe2, wireframe: true }), FALLEN, 'NetsRound');
    w.chutes = many(merge([painted(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, 1.25).scale(1, 0.8, 1), 0xf07a1c)]), mat({ side: THREE.DoubleSide, roughness: 0.9 }), FALLEN, 'Parachutes');
    // the jammer: rings running out along the sight
    const wave = new THREE.TorusGeometry(1, 0.035, 6, 40);
    w.waves = Array.from({ length: RINGS }, () => { const o = new THREE.Mesh(wave, new THREE.MeshBasicNodeMaterial({ color: 0x6fd3ff, transparent: true, opacity: 0.6, depthWrite: false, fog: false })); o.visible = false; o.frustumCulled = false; run.group.add(o); return o; });
    // the people: the player at the mount, one with the field glasses, one at the screens
    const cast = w.cast = new Cast(run, 3);
    w.me = cast.add({ model: chosenFigure(), me: true, outfit: 'airGuard', seed: 0.3 });
    w.mates = [cast.add({ model: 'm02', outfit: 'airGuard', seed: 0.7, tall: 1.02 }), cast.add({ model: 'f04', outfit: 'airGuard', seed: 0.4, female: true })];
    // the display
    w.hud = rescueHud(run, [{ id: 'power', label: 'Battery', tone: 'info' }, { id: 'sky', label: 'Airspace', tone: 'ok' }]);
    w.load = timingBar(run);
    w.sight = el('canvas', 'ag-sight'); w.sight.width = w.sight.height = 300; w.sight.hidden = true;
    w.lead = el('div', 'ag-lead'); w.lead.hidden = true;
    document.body.append(w.sight, w.lead);
    run.cleanups.push(() => { w.sight.remove(); w.lead.remove(); });
    w.tags = Array.from({ length: TAGS }, () => hudTag(run));
    run.button('up', null);
    run.actions([
      { id: 'ag-jam', role: 'act', kind: 'hold', label: 'Jammer', icon: 'i-radio', keyboard: false, run: (on) => { w.touchJam = !!on; } },
      { id: 'ag-net', role: 'second', label: 'Net', icon: 'i-hook', keyboard: false, run: () => airguard.net(run) },
      { id: 'ag-look', role: 'look', kind: 'toggle', label: 'Field glasses', icon: 'i-search', keyboard: false, state: () => w.near, run: () => airguard.look(run) },
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D', 'Drag'], label: 'aim' }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.keyJam = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.keyJam = w.touchJam = false; });
    run.vehiclePanel({ mode: 'person', label: 'Drone post', speed: false, at: () => cm.entities.person.position, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  reset(run) {
    const w = run.guard, cm = run.hooks.controllerManager, cs = run.hooks.cameraSystem;
    run.state.game = createGuard(groundHeight, 1 + Math.floor(Math.random() * 1e6));
    Object.assign(w, { yaw: POST.heading, elev: 0.12, push: 0, near: false, zoom: 0, keyJam: false, touchJam: false, kick: 0 });
    w.batch.clear(); w.shake.clear(); w.hud.root.hidden = false; w.hud.clear(); w.load.hide(); w.hum.stop();
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => { const p = cm.entities.person; p.position.set(POST.x, w.y, POST.z); p.speed = 0; p.verticalVel = 0; };
    cm.personPoser = (_dt, p) => { p.rig.placed = true; };
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    for (const f of [w.me, ...w.mates]) f.shown = false;
  },
  key(run, e) {
    if (run.phase === 'intro' || !KEYS.has(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (e.code === 'Space') { run.guard.keyJam = true; return; }
    if (e.repeat) return;
    if (e.code === 'KeyC' || e.code === 'KeyQ') airguard.look(run); else airguard.net(run);
  },
  look(run) { if (!live(run)) return; run.guard.near = !run.guard.near; run.hooks.actions?.notify(); },
  net(run) { const g = G(run), w = run.guard; if (!live(run) || !g) return; pressNet(g, w.yaw, w.elev); airguard.events(run, g); },
  /** The sight moved by dragging, the stick or the keys: finer through the glasses, slower on what it is just passing over */
  aim(run, dt, cm) {
    const w = run.guard, cs = run.hooks.cameraSystem, k = cm.keys, fine = w.near ? 0.42 : 1, calm = w.close ? 0.7 : 1;
    const dy = cs.orbitYawOffset || 0, dp = cs.orbitPitchOffset || 0;
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    const x = num(k.left) - num(k.right), y = num(k.forward) - num(k.backward);
    w.push = x || y ? Math.min(1, w.push + dt * 1.9) : 0.22;
    w.yaw += (dy * 0.5 + x * 1.35 * w.push * calm * dt) * fine;
    w.elev = clamp(w.elev - dp * 0.5 * fine + y * 0.8 * w.push * calm * fine * dt, GUARD.elev[0], GUARD.elev[1]);
    w.yaw = POST.heading + clamp(wrap(w.yaw - POST.heading), -GUARD.yaw, GUARD.yaw);
  },
  update(run, _ctx, dt, cm) {
    const w = run.guard, g = G(run);
    if (!g || !live(run)) return;
    if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; } // (the first wave does not wait for a key)
    airguard.aim(run, dt, cm);
    stepGuard(g, Math.min(dt, 0.1), { yaw: w.yaw, elev: w.elev, jam: w.keyJam || w.touchJam, zoom: w.near });
    airguard.events(run, g);
  },
  events(run, g) {
    const w = run.guard, H = w.hud, X = GUARD_TEXT;
    for (const e of g.events.splice(0)) {
      const d = e.drone;
      if (e.kind === 'wave') { H.flash(X.wave(e), e.id === 'boss' ? 'is-bad' : '', 3); tone(run, [[520, 0, 0.12], [780, 0.15, 0.2]]); }
      else if (e.kind === 'throw') { w.kick = 1; run.audio?.thump?.(0.5); airguard.puff(run); }
      else if (e.kind === 'perfect') { H.flash('Loaded at once: a wide net!', 'is-gold', 1.1); tone(run, [[880, 0, 0.07], [1320, 0.07, 0.12]]); }
      else if (e.kind === 'late') { H.flash('Missed the green moment', '', 0.9); tone(run, [[240, 0, 0.14, 180]], { type: 'square', level: 0.04 }); }
      else if (e.kind === 'loaded') tone(run, [[600, 0, 0.06]], { level: 0.06 });
      else if (e.kind === 'dry') { H.flash('The battery is empty', 'is-bad', 1.6); tone(run, [[330, 0, 0.2, 160]], { type: 'sawtooth', level: 0.04 }); }
      else if (e.kind === 'known') { if (d.K.friend) { tone(run, [[700, 0, 0.08], [560, 0.09, 0.12]], { level: 0.07 }); } else tone(run, [[980, 0, 0.05]], { level: 0.05 }); }
      else if (e.kind === 'deaf') H.flash('It does not hear the jammer: it flies by itself. The net!', '', 2.2);
      else if (e.kind === 'shrug') { H.flash('The net slips off: stun it first', '', 1.8); tone(run, [[300, 0, 0.1]], { level: 0.08 }); }
      else if (e.kind === 'stun') { H.flash('Stunned: throw the nets!', 'is-gold', 2); airguard.sparks(run, d, 26); tone(run, [[1200, 0, 0.3, 300]], { type: 'square', level: 0.045 }); }
      else if (e.kind === 'awake') H.flash('It comes to and sends out two more', 'is-bad', 2);
      else if (e.kind === 'bossHit') { H.flash(X.bossHit(e), 'is-gold', 1.8); airguard.sparks(run, d, 20); run.audio?.thump?.(0.7); }
      else if (e.kind === 'down') {
        airguard.sparks(run, d, e.boss ? 60 : 12); H.flash(X.down(e), e.boss || e.mult > 2 ? 'is-gold' : 'is-good', e.boss ? 3 : 1.4);
        tone(run, [[660, 0, 0.08], [990, 0.08, 0.14]], { level: 0.09 });
        if (e.boss) { run.audio?.boom?.(d.d || 200, 0.5); w.shake.kick(0.5, { seconds: 1 }); }
      } else if (e.kind === 'many') H.flash(X.many(e), 'is-gold', 2);
      else if (e.kind === 'miss') H.flash('The net went past', '', 1);
      else if (e.kind === 'friend') { H.flash(X.friend(e), 'is-bad', 3); tone(run, [[220, 0, 0.3], [180, 0.3, 0.4]], { type: 'square', level: 0.05 }); }
      else if (e.kind === 'through') { H.flash(X.through(e), 'is-bad', 2.6); tone(run, [[440, 0, 0.18], [330, 0.2, 0.3]], { type: 'square', level: 0.05 }); w.shake.kick(0.25, { seconds: 0.5 }); }
      else if (e.kind === 'clean') { H.flash(X.clean(e), 'is-gold', 2); tone(run, [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.22]], { level: 0.09 }); }
      else if (e.kind === 'over') { w.near = false; w.keyJam = w.touchJam = false; H.flash(e.why === 'held' ? 'The airspace held!' : e.why === 'time' ? 'Your shift is over' : 'The post is relieved', e.why === 'held' ? 'is-gold' : 'is-bad', 3); }
    }
  },
  sparks(run, d, n) {
    const b = run.guard.batch;
    for (let i = 0; i < n * FX_SHARE; i++) { const v = 3 + Math.random() * 9, a = Math.random() * 6.28, u = Math.random() * 2 - 1, c = Math.sqrt(1 - u * u); b.spawn({ x: d.x, y: d.y, z: d.z, vx: d.vx * 0.4 + Math.cos(a) * c * v, vy: u * v + 2, vz: d.vz * 0.4 + Math.sin(a) * c * v, gravity: 6, drag: 0.6, life: 0.5 + Math.random() * 0.7, size0: 0.9, size1: 0.2, alpha: 0.95, r: 1, g: 0.8 - Math.random() * 0.4, b: 0.3 }); }
    for (let i = 0; i < 6 * FX_SHARE; i++) b.spawn({ x: d.x, y: d.y, z: d.z, vx: d.vx * 0.3 + (Math.random() - 0.5) * 3, vy: Math.random() * 2, vz: d.vz * 0.3 + (Math.random() - 0.5) * 3, life: 1.4, size0: 1.2, size1: 5, alpha: 0.4, r: 0.75, g: 0.77, b: 0.8 });
  },
  puff(run) {
    const w = run.guard, m = airguard.muzzle(w, _p);
    for (let i = 0; i < 10 * FX_SHARE; i++) { const v = 3 + Math.random() * 9; w.batch.spawn({ x: m.x, y: m.y, z: m.z, vx: _a.x * v + Math.random() - 0.5, vy: _a.y * v + Math.random() - 0.3, vz: _a.z * v + Math.random() - 0.5, drag: 2, life: 0.6 + Math.random() * 0.5, size0: 0.2, size1: 1.5, alpha: 0.5, r: 0.94, g: 0.96, b: 1 }); }
  },
  /** The launcher's mouth in the world; the sight's direction is left in _a */
  muzzle(w, out) {
    const c = Math.cos(w.elev), s = Math.sin(w.yaw), k = Math.cos(w.yaw);
    _a.set(s * c, Math.sin(w.elev), k * c);
    return out.set(POST.x + s * TURN.ahead - k * -TURN.side + _a.x * 0.8, w.y + 1.5 + _a.y * 0.8, POST.z + k * TURN.ahead + s * -TURN.side + _a.z * 0.8);
  },
  after(run, ctx, dt) {
    const w = run.guard, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    if (run.phase !== 'intro') airguard.camera(run, ctx.camera, dt);
    airguard.post(run, g, dt);
    airguard.sky(run, g, dt);
    w.batch.update(dt, ctx.camera);
    airguard.overlay(run, g, ctx.camera, dt);
  },
  camera(run, cam, dt) {
    const w = run.guard, c = Math.cos(w.elev), dx = Math.sin(w.yaw) * c, dy = Math.sin(w.elev), dz = Math.cos(w.yaw) * c;
    w.zoom += ((w.near ? 1 : 0) - w.zoom) * (1 - Math.exp(-dt * 11));
    // (on the sight's own line, so that the picture's middle is where it points)
    const back = BACK * (1 - w.zoom) + 0.3 * w.zoom, ex = POST.x, ey = w.y + POST.eye, ez = POST.z;
    cam.position.set(ex - dx * back, Math.max(ey - dy * back, groundHeight(ex - dx * back, ez - dz * back) + 1.1), ez - dz * back);
    cam.lookAt(ex + dx * 400, ey + dy * 400, ez + dz * 400);
    const fov = FOV.wide + (FOV.near - FOV.wide) * w.zoom;
    if (w.fov0 === undefined) { w.fov0 = cam.fov; run.cleanups.push(() => { cam.fov = w.fov0; cam.updateProjectionMatrix(); }); }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    w.shake.apply(cam, dt);
  },
  /** The mount, the player at it, the two others */
  post(run, g, dt) {
    const w = run.guard, { root, turn, head } = w.mount, s = Math.sin(w.yaw), c = Math.cos(w.yaw), floor = (_o, x, z) => groundHeight(x, z);
    // (it stands to the right of the sight and turns about the post with it, so that it never hides what one aims at)
    const bx = POST.x + s * TURN.ahead + c * TURN.side, bz = POST.z + c * TURN.ahead - s * TURN.side;
    w.kick = Math.max(0, w.kick - dt * 4);
    root.position.set(bx, w.y - 0.05, bz); root.rotation.y = 0; turn.rotation.y = w.yaw; head.rotation.x = -w.elev; head.position.z = -0.1 * w.kick;
    root.visible = w.zoom < 0.6;
    const at = (r, f) => ({ x: bx + c * r + s * f, z: bz - s * r + c * f }), p = at(0, -0.95), { me, mates } = w;
    if (!me.shown) { me.shown = true; me.place(p.x, p.z, w.yaw, floor); for (const f of mates) f.shown = true; const a = fieldAt(0.4, -3.1), b = fieldAt(-4.5, -4.25); mates[0].place(a.x, a.z, POST.heading, floor); mates[1].place(b.x, b.z, POST.heading, floor); }
    me.step(dt, p.x, p.z, w.yaw, floor);
    for (const i of [0, 1]) { const q = at(i ? -0.2 : 0.2, -0.5); me.reach(i, _p.set(q.x, w.y + 1.62 - Math.sin(w.elev) * 0.5, q.z), _b.set(-s * 0.3 + (i ? -c : c) * 0.4, -1, -c * 0.3 + (i ? s : -s) * 0.4)); }
    const near = g.drones.filter((d) => d.state === 'in' && !d.K.friend).sort((a, b) => a.ahead - b.ahead)[0] || g.drones[0];
    const see = near ? _p.set(near.x, near.y, near.z).clone() : null;
    me.look(dt, see || _p.set(POST.x + s * 200, w.y + 40, POST.z + c * 200));
    // the first with the glasses at the eyes, turning after what comes; the second at the table with the screens
    const m = mates[0], o = fieldAt(0.4, -3.1), yaw = see ? Math.atan2(see.x - o.x, see.z - o.z) : POST.heading, S = Math.sin(m.rig.yaw), C = Math.cos(m.rig.yaw);
    m.step(dt, o.x, o.z, m.rig.yaw + wrap(yaw - m.rig.yaw) * Math.min(1, dt * 3), floor);
    if (see) m.look(dt, see);
    for (const i of [0, 1]) m.reach(i, _p.set(o.x + S * 0.2 + (i ? -C : C) * 0.05, m.rig.pelvisY + 0.72, o.z + C * 0.2 + (i ? S : -S) * 0.05), _b.set((i ? -C : C), -0.8, (i ? S : -S)));
    const b = fieldAt(-4.5, -4.25), t = mates[1];
    t.step(dt, b.x, b.z, POST.heading, floor);
    for (const i of [0, 1]) { const q = fieldAt(-4.0, -4.25 + (i ? 0.18 : -0.18)); t.reach(i, _p.set(q.x, groundHeight(q.x, q.z) + 0.88 + 0.02 * Math.sin(w.t * 9 + i * 2), q.z), _b.set(0, -1, 0)); }
    w.cast.flush();
  },
  /** The drones, the birds, the nets, the rings */
  sky(run, g, dt) {
    const w = run.guard;
    for (const f of Object.values(w.flies)) f.n = 0;
    let balls = 0, chutes = 0, rega = null, loud = 0, pitch = 0;
    for (const d of g.drones) {
      if (d.kind === 'rega') { rega = d; continue; }
      const f = w.flies[d.kind], M = MODELS[d.kind];
      if (f.n >= M.max) continue;
      const v = Math.hypot(d.vx, d.vz), down = d.state === 'down', lies = down && d.lies > 0, dist = Math.hypot(d.x - POST.x, d.y - w.y, d.z - POST.z);
      if (v > 0.5 && !down) d.face = Math.atan2(d.vx, d.vz);
      const turn = down && !lies && d.how === 'jam' ? (d.spin = (d.spin || 0) + dt * 5) : d.spin || 0, shake = d.stun > 0 ? Math.sin(w.t * 34) * 0.12 : 0;
      _e.set(down ? 0.35 * Math.sin(w.t * 2 + d.id) * (lies ? 0 : 1) + (lies ? 0.25 : 0) : clamp(v / 90, 0, 0.45), (d.face ?? POST.heading + Math.PI) + turn, d.kind === 'eagle' ? 0.18 * Math.sin(w.t * 0.8) : 0.16 * Math.sin(d.t * d.K.weave[1] * 2 + d.phase) + shake, 'YXZ');
      _q.setFromEuler(_e);
      const beat = d.kind === 'eagle' ? (Math.sin(w.t * 0.9) > 0.45 ? Math.sin(w.t * 7) * 1.7 : 0.8) : 1;
      _m.compose(_p.set(d.x, d.y, d.z), _q, _s.set(M.size, M.size * beat, M.size));
      f.body.setMatrixAt(f.n, _m); if (f.discs) f.discs.setMatrixAt(f.n, down ? _m.scale(_s.set(1, 1, 1).multiplyScalar(lies ? 0.001 : 1)) : _m);
      f.n++;
      // its lamp: blinking, green for the one that is allowed
      const L = LAMP[d.kind], lit = d.kind === 'tv' ? Math.sin(w.t * 6) > -0.2 : Math.sin(w.t * 9 + d.id * 2) > 0;
      if (L && lit && !lies) w.batch.spawn({ x: d.x, y: d.y - 0.25 * M.size, z: d.z, life: 0.05, size0: clamp(dist / 150, 0.5, 3.4), size1: clamp(dist / 150, 0.5, 3.4), alpha: 0.9, r: L[0], g: L[1], b: L[2] });
      if (d.stun > 0 && Math.random() < dt * 24) airguard.sparks(run, d, 2);
      if (d === g.target && d.link > 0 && Math.random() < dt * 30) w.batch.spawn({ x: d.x + (Math.random() - 0.5) * 4, y: d.y + (Math.random() - 0.5) * 3, z: d.z + (Math.random() - 0.5) * 4, life: 0.25, size0: 0.8, size1: 0.2, alpha: 0.9, r: 0.5, g: 0.85, b: 1 });
      if (down && d.how === 'jam' && !lies && Math.random() < dt * 14) w.batch.spawn({ x: d.x, y: d.y, z: d.z, vy: 0.8, life: 1.6, size0: 0.6, size1: 2.6, alpha: 0.35, r: 0.6, g: 0.62, b: 0.66 });
      if (((down && d.how === 'net') || d.hits > 0) && balls < FALLEN) w.balls.setMatrixAt(balls++, _m.compose(_p, _q, _s.setScalar(M.size * (d.K.boss ? 0.8 : 1.15))));
      if (down && d.how === 'net' && !lies && chutes < FALLEN) { const k = M.size * Math.min(1, (d.open = (d.open || 0) + dt) * 1.4); w.chutes.setMatrixAt(chutes++, _m.compose(_p.set(d.x, d.y + M.size * 2.6, d.z), _q.identity(), _s.set(k * 1.4, k * 1.4, k * 1.4))); }
      if (!down && d.kind !== 'eagle') { const n = clamp(1 - dist / 380, 0, 1) ** 1.6; if (n > loud) { loud = n; pitch = d.K.v / 41; } }
    }
    for (const f of Object.values(w.flies)) for (const o of [f.body, f.discs]) if (o) { o.count = f.n; o.instanceMatrix.needsUpdate = true; }
    w.balls.count = balls; w.balls.instanceMatrix.needsUpdate = true; w.chutes.count = chutes; w.chutes.instanceMatrix.needsUpdate = true;
    const R = w.rega;
    R.group.visible = !!rega;
    if (rega) {
      R.group.position.set(rega.x, rega.y - 1.5, rega.z); R.group.rotation.set(0.1, Math.atan2(rega.vx, rega.vz), 0.05 * Math.sin(w.t), 'YXZ'); R.group.scale.setScalar(1.25);
      R.blades.rotation.y += dt * 24; R.tail.rotation.x += dt * 32; R.group.updateMatrixWorld(true);
    }
    // the nets: open up as they fly, out of the launcher into the sight's line
    w.nets.forEach((o, i) => {
      const n = g.nets[i];
      o.visible = !!n;
      if (!n) return;
      const k = clamp(n.t / 0.35, 0, 1), e = Math.exp(-n.t * 5), m = airguard.muzzle(w, _b);
      o.position.set(n.x + (m.x - g.eye.x) * e, n.y + (m.y - g.eye.y) * e, n.z + (m.z - g.eye.z) * e);
      o.quaternion.setFromUnitVectors(_z, _a.set(n.vx, n.vy, n.vz).normalize()); o.rotateZ(n.t * 2.2);
      o.scale.setScalar(0.25 + (n.r - 0.25) * k);
    });
    // the rings: as wide as the beam where they are
    w.rings = (w.rings + dt * 1.6) % 1;
    const c = Math.cos(w.elev), x = Math.sin(w.yaw) * c, y = Math.sin(w.elev), z = Math.cos(w.yaw) * c, to = g.target?.d || 420;
    w.waves.forEach((o, i) => {
      o.visible = g.beam;
      if (!g.beam) return;
      const k = ((i + w.rings) / RINGS), D = 10 + (to - 10) * k * k;
      o.position.set(g.eye.x + x * D, g.eye.y + y * D, g.eye.z + z * D); o.quaternion.setFromUnitVectors(_z, _a.set(x, y, z)); o.scale.setScalar(D * GUARD.cone);
      o.material.opacity = 0.65 * Math.sin(Math.PI * k); o.material.color.setHex(g.target?.K.friend ? 0xff5a48 : g.target ? 0x8dffb4 : 0x6fd3ff);
    });
    const on = run.phase === 'running' && !g.over && !document.hidden;
    if (on) w.hum.set(loud, pitch, g.beam ? 0.3 + 0.7 * (g.target?.link || 0) : 0); else w.hum.stop();
  },
  /** The sight, the signs over what flies, where the net has to go, the panel */
  overlay(run, g, cam, dt) {
    const w = run.guard, on = live(run) && !g.over, W = globalThis.innerWidth || 1280, H = globalThis.innerHeight || 720;
    if (w.sight.hidden === on) w.sight.hidden = !on;
    if (on) airguard.draw(w, g);
    // the signs, the nearest first
    const list = on ? g.drones.filter((d) => d.state === 'in').sort((a, b) => a.ahead - b.ahead) : [];
    w.close = false;
    let lead = null, best = 0.3;
    const turned = { left: false, right: false };
    w.tags.forEach((tag, i) => {
      const d = list[i];
      if (!d) { tag.hide(); return; }
      const q = aimAt(g, d), a = Math.hypot(wrap(q.yaw - w.yaw), q.elev - w.elev);
      if (a < 0.06) w.close = true;
      if (d.known && !d.K.friend && a < best && (!d.K.boss || d.stun > 0)) { const p = leadOf(g, d); if (p) { best = a; lead = p; } }
      const seen = onScreen(_a.set(d.x, d.y + MODELS_UP(d), d.z), cam, 0.94), friend = d.known && d.K.friend;
      if (friend && !seen) { tag.hide(); return; }
      if (seen) {
        tag.set({ big: d.known ? (friend ? '✓' : `${Math.round(q.d / 10) * 10} m`) : '?', text: d.known && (friend || a < 0.12) ? NAMES[d.kind] : '', tone: !d.known ? 'warn' : friend ? 'ok' : d.K.jam === null ? 'gold' : 'bad', share: d.link > 0.02 ? d.link : null, pulse: d.known && !friend && d.ahead < 170 });
        tag.at((_a.x + 1) / 2 * W, (1 - _a.y) / 2 * H);
      } else { // (out of the picture: at its edge, on the side to turn to)
        const left = wrap(q.yaw - w.yaw) > 0, side = left ? 'left' : 'right';
        if (turned[side]) { tag.hide(); return; } // (one a side, for the nearest)
        turned[side] = true;
        tag.set({ big: left ? '◀' : '▶', text: '', tone: d.known ? 'bad' : 'warn', share: null, pulse: d.ahead < 200 });
        tag.edge(side, H * (left ? 0.58 : 0.42)); // (under the panel on the left, over the thumb's buttons on the right)
      }
    });
    const show = !!lead && g.loaded && onScreen(_a.set(lead.x, lead.y, lead.z), cam);
    if (w.lead.hidden === show) w.lead.hidden = !show;
    if (show) { const q = aimAt(g, lead); w.lead.style.transform = `translate(${((_a.x + 1) / 2 * W).toFixed(1)}px, ${((1 - _a.y) / 2 * H).toFixed(1)}px)`; w.lead.classList.toggle('is-on', Math.hypot(wrap(q.yaw - w.yaw), q.elev - w.elev) * q.d < GUARD.net.r); }
    // the net being loaded
    const l = g.load;
    if (on && !g.loaded) w.load.show({ label: l.tried ? 'Loading the net' : 'Loading: press in the green!', band: [l.from, l.from + GUARD.net.green], at: clamp(l.s / l.of, 0, 1), tone: l.tried ? '' : undefined }); else w.load.hide();
    if (run.phase === 'intro') return;
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: {
      power: { f: g.power, text: `${Math.round(g.power * 100)} %`, tone: g.dry ? 'bad' : g.power < 0.3 ? 'warn' : 'info', low: g.dry },
      sky: { f: g.shields / GUARD.shields, text: `${g.shields}/${GUARD.shields}`, tone: g.shields <= 2 ? 'bad' : g.shields <= 4 ? 'warn' : 'ok', low: g.shields <= 1 }
    } });
  },
  /** The cross in the picture's middle, round it the link of what the jammer holds; drawn when it changes */
  draw(w, g) {
    const link = g.target && !g.target.K.friend ? g.target.link : 0, wrong = !!g.target?.K.friend, key = `${Math.round(link * 50)}|${g.beam}|${wrong}|${g.loaded}|${g.wide}|${!!g.target}`;
    if (key === w.drawn) return;
    w.drawn = key;
    const x = w.sight.getContext('2d'), C = 150, T = (w.inks ||= Object.fromEntries(['bad', 'ok', 'taxi', 'text'].map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(`--${k}`).trim()]))), ink = wrong ? T.bad : g.target ? T.ok : T.text;
    x.clearRect(0, 0, 300, 300);
    x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 6; x.lineCap = 'round'; x.strokeStyle = x.fillStyle = ink; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); x.beginPath(); x.moveTo(C + c * 22, C + s * 22); x.lineTo(C + c * 44, C + s * 44); x.stroke(); }
    x.beginPath(); x.arc(C, C, 3.5, 0, 7); x.fill();
    x.lineWidth = 5; x.globalAlpha = g.beam ? 0.5 : 0.22; x.beginPath(); x.arc(C, C, 76, 0, 7); x.stroke(); x.globalAlpha = 1;
    if (link > 0) { x.lineWidth = 11; x.strokeStyle = T.ok; x.beginPath(); x.arc(C, C, 76, -Math.PI / 2, -Math.PI / 2 + link * Math.PI * 2); x.stroke(); }
    if (g.loaded) { x.lineWidth = g.wide ? 5 : 3; x.strokeStyle = g.wide ? T.taxi : T.text; x.setLineDash([9, 10]); x.beginPath(); x.arc(C, C, g.wide ? 112 : 100, 0, 7); x.stroke(); x.setLineDash([]); }
  },
  teardown(run) {
    const cs = run.hooks.cameraSystem;
    run.guard?.hum.stop();
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0.09; // (js/cameras.js: the chase camera's own)
  }
};
/** How far over a thing its sign stands */
const MODELS_UP = (d) => (d.kind === 'rega' ? 6 : MODELS[d.kind].size * 1.5);

export const AIRGUARD_FEATURES = { airguard };
