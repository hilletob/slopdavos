import * as THREE from 'three/webgpu';
import { cameraPosition, clamp as tclamp, cos, float, mix, sin, smoothstep, texture, time, uv, vec2, vec3, vec4, positionWorld } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE, SlideSound } from './missions-fx.js';
import { BONES as B, Cast, OUTFITS, POSES, boxOf, neckRing, part, waveElbow, waveTarget } from './mission-people.js';
import { Hose, live, num, rescueHud, walkerBack } from './missions-blaulicht.js';
import { buildFireEngine } from './fire-engine.js';
import { chosenFigure } from './player-figure.js';
import { OIL, POINTS, lakePoints, stepLake } from './missions-data-oelwehr.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';

// js/missions-oelwehr.js
// The runtime of the oil on the Davosersee (js/missions-data-oelwehr.js has the rules): the workboat with the player at its
// wheel and a mate at the reel, the boom as a chain of floats, the film as one sheet on the water whose colours come out of
// how thick it lies (a small density map, thin: the colours of a rainbow, thick: brown), the skimmer on its hose, the ducks,
// the engine up on the lakeside path. Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Euler();
const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08, ...o });
const box = (w, h, l, hex, x, y, z, rx = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).translate(x, y, z);
const cyl = (r, h, hex, x, y, z, seg = 14, r2 = r) => painted(new THREE.CylinderGeometry(r2, r, h, seg), hex).translate(x, y, z);
const mesh = (parts, mat) => { const o = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), mat); for (const g of parts) g.dispose(); o.castShadow = o.receiveShadow = true; return o; };

OUTFITS.boatCrew = {
  top: 0x20242e, hem: 0.86, puff: 0.02, legs: 0x20242e, hands: 0x2b2d31, shoes: 0x14151a, band: 0xe6f03a, bands: [9, 9, 9, 9], legBands: true,
  gear: (h) => [neckRing(h, 0xf0641a, { y0: 1.43, y1: 1.54, wide: 0.03 }), part(boxOf(0.13, 0.36, 0.09, 0.1, 1.24, 0.13, -0.05), 0xf0641a, B.CHEST), part(boxOf(0.13, 0.36, 0.09, -0.1, 1.24, 0.13, -0.05), 0xf0641a, B.CHEST), part(boxOf(0.34, 0.4, 0.08, 0, 1.24, -0.16), 0xf0641a, B.CHEST),
    part(boxOf(0.37, 0.04, 0.36, 0, 1.12, -0.01), 0x15171b, B.CHEST), part(boxOf(0.34, 0.03, 0.02, 0, 1.33, -0.205), 0xe6f03a, B.CHEST)]
};

// --- The boat -------------------------------------------------------------------------------------------------------------------
/** An open workboat 6.4 m long: the hull through its frames, a fat rubber collar in red, the wheel's console, the reel for the
 *  boom behind it, the outboard. Its frame: z ahead, the origin on the waterline */
function buildBoat() {
  const g = new THREE.Group(), pos = [], idx = [], N = 14, frames = [];
  for (let i = 0; i <= N; i++) { const k = i / N, z = -3.0 + 6.3 * k, w = 1.06 * Math.sqrt(Math.max(0, 1 - Math.max(0, (k - 0.55) / 0.45) ** 2.4)) + 0.02, rise = 0.32 * Math.max(0, (k - 0.6) / 0.4) ** 2; frames.push({ z, w, rise }); }
  for (const f of frames) for (const [x, y] of [[-1, 0.5], [-0.93, 0.08], [0, -0.32], [0.93, 0.08], [1, 0.5]]) pos.push(x * f.w, y + f.rise * (y < 0.2 ? 1.6 : 1), f.z);
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
  hull.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const collar = new THREE.CatmullRomCurve3([...frames.map((f) => new THREE.Vector3(-f.w, 0.5 + f.rise, f.z)), ...frames.slice(0, -1).reverse().map((f) => new THREE.Vector3(f.w, 0.5 + f.rise, f.z))]);
  const parts = [painted(hull, 0xc3c9ce), painted(new THREE.TubeGeometry(collar, 70, 0.19, 10), 0xc4161c), box(1.9, 0.05, 5.0, 0x6f777d, 0, 0.2, -0.5), box(1.96, 0.62, 0.12, 0xb7bdc2, 0, 0.28, -3.0)];
  // the console with its screen and wheel
  parts.push(box(0.8, 0.86, 0.5, 0xe9ecee, 0, 0.66, 0.72), box(0.84, 0.05, 0.56, 0x23272c, 0, 1.11, 0.7, 0.22), box(0.78, 0.5, 0.025, 0x35424a, 0, 1.4, 0.94, -0.35), box(0.62, 0.09, 0.02, 0xf4f6f7, 0, 0.72, 0.985));
  parts.push(painted(new THREE.TorusGeometry(0.17, 0.018, 8, 22), 0x15171b).rotateX(-0.9).translate(0, 1.22, 0.42));
  // the arch with the lamp, the outboard, the box forward
  for (const s of [-1, 1]) parts.push(cyl(0.03, 1.7, 0xd9dde1, s * 0.95, 1.35, -2.5));
  parts.push(painted(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8), 0xd9dde1).rotateZ(Math.PI / 2).translate(0, 2.2, -2.5), box(0.42, 0.62, 0.5, 0x1d2126, 0, 0.92, -3.3), box(0.2, 0.9, 0.24, 0x1d2126, 0, 0.2, -3.28), box(1.1, 0.42, 0.7, 0xd23b2a, 0, 0.42, 1.9));
  g.add(mesh(parts, vertexMat()));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.15, 12).translate(0, 2.3, -2.5), new THREE.MeshBasicMaterial({ color: 0x0a2a6a }));
  // the reel: what is still on it
  const drum = mesh([painted(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 14), 0x8d949b).rotateZ(Math.PI / 2), ...[-1, 1].map((s) => painted(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 22), 0xdfe51c).rotateZ(Math.PI / 2).translate(s * 0.56, 0, 0))], vertexMat());
  const roll = mesh([painted(new THREE.CylinderGeometry(0.46, 0.46, 1.06, 20), 0xf06a14).rotateZ(Math.PI / 2)], vertexMat({ roughness: 0.85 }));
  const reel = new THREE.Group();
  reel.position.set(0, 0.78, -1.55); reel.add(drum, roll);
  g.add(lamp, reel);
  g.name = 'WorkBoat';
  return { group: g, lamp, reel, roll };
}
function buildSkimmer() {
  const g = new THREE.Group(), list = [cyl(0.42, 0.1, 0xb9bec3, 0, 0.06, 0, 20), cyl(0.2, 0.34, 0x2b3036, 0, 0.26, 0, 14), cyl(0.09, 0.2, 0xd9dde1, 0, 0.5, 0, 10)];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; list.push(painted(new THREE.SphereGeometry(0.27, 14, 10), 0xf06a14).scale(1, 0.7, 1).translate(Math.sin(a) * 0.86, 0.06, Math.cos(a) * 0.86), painted(new THREE.BoxGeometry(0.06, 0.05, 0.7), 0xd9dde1).rotateY(a).translate(Math.sin(a) * 0.5, 0.17, Math.cos(a) * 0.5)); }
  g.add(mesh(list, vertexMat()));
  return g;
}
function duckGeometry() {
  const ball = (r, hex, x, y, z, sx, sy, sz) => painted(new THREE.SphereGeometry(r, 10, 8), hex).scale(sx, sy, sz).translate(x, y, z);
  const list = [ball(0.16, 0x8a7a66, 0, 0.07, 0, 0.8, 0.62, 1.45), ball(0.1, 0x5b3a26, 0, 0.1, 0.17, 0.8, 0.9, 1), ball(0.075, 0x1d5b3c, 0, 0.27, 0.22, 0.9, 1, 1.05), painted(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8), 0x1d5b3c).rotateX(0.3).translate(0, 0.19, 0.19), painted(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 8), 0xf1f1ec).rotateX(0.3).translate(0, 0.145, 0.175), painted(new THREE.BoxGeometry(0.05, 0.018, 0.085), 0xe0b02a).translate(0, 0.25, 0.315), painted(new THREE.ConeGeometry(0.07, 0.14, 6), 0xe9e6df).rotateX(-1.9).translate(0, 0.12, -0.25)];
  const g = mergeGeometries(list);
  for (const q of list) q.dispose();
  return g;
}

// --- The film -----------------------------------------------------------------------------------------------------------------------
const SIZE = 230, CELLS = 160, MID = { x: 1592, z: -2345 };
class Film {
  constructor(run, y) {
    this.density = new Float32Array(CELLS * CELLS);
    this.data = new Uint8Array(CELLS * CELLS * 4);
    this.tex = new THREE.DataTexture(this.data, CELLS, CELLS);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const w = positionWorld.xz, wob = vec2(sin(w.y.mul(0.9).add(time.mul(0.5))), cos(w.x.mul(0.8).sub(time.mul(0.4)))).mul(0.0028), at = uv().add(wob), d = texture(this.tex, at).r;
    // (the colours of a thin film run with its thickness, broken into streaks along the wind; only where it lies thick is it brown)
    const wave = sin(w.y.mul(0.31).add(w.x.mul(0.12))).mul(2.4), streak = sin(w.x.mul(1.15).add(wave)).mul(0.5).add(sin(w.x.mul(2.7).sub(w.y.mul(0.55)).add(wave.mul(1.7))).mul(0.3)).add(sin(w.y.mul(1.9).add(w.x.mul(0.8))).mul(0.2)), body = smoothstep(0.03, 0.2, d);
    // (seen flat over the water the colours show, from above hardly more than a dull shine)
    const flat = float(1).sub(tclamp(cameraPosition.sub(positionWorld).normalize().y, 0, 1)).pow(2.6);
    const bow = vec3(0, 0.33, 0.67).add(d.mul(1.5)).add(streak.mul(0.14)).mul(6.2832).cos().mul(0.5).add(0.5), sheen = mix(vec3(0.36, 0.4, 0.44), bow.mul(vec3(0.52, 0.5, 0.56)).add(0.06), flat.mul(0.34).add(0.07)), thick = smoothstep(0.42, 0.88, d.add(streak.mul(0.09)));
    m.colorNode = vec4(mix(sheen, vec3(0.07, 0.043, 0.024), thick), tclamp(body.mul(mix(streak.mul(0.09).add(0.2).add(flat.mul(0.3)), float(0.9), thick)), 0, 1));
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), m);
    this.mesh.position.set(MID.x, y, MID.z); this.mesh.renderOrder = 2; this.mesh.name = 'OilFilm';
    run.group.add(this.mesh); run.cleanups.push(() => this.tex.dispose());
    this.wait = 0;
  }
  draw(dt, blobs) {
    if ((this.wait -= dt) > 0) return;
    this.wait = QUALITY.mobile ? 0.09 : 0.045;
    const D = this.density, k = CELLS / SIZE, x0 = MID.x - SIZE / 2, z0 = MID.z - SIZE / 2, R = 3;
    D.fill(0);
    for (const b of blobs) {
      if (!b.on) continue;
      const u = (b.x - x0) * k - 0.5, v = (b.z - z0) * k - 0.5, i0 = Math.round(u), j0 = Math.round(v), a = b.lost ? 0.26 : 0.19;
      for (let j = Math.max(0, j0 - R); j <= Math.min(CELLS - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(CELLS - 1, i0 + R); i++) { const q = (i - u) ** 2 + (j - v) ** 2; if (q < 9) D[j * CELLS + i] += a * (1 - q / 9) ** 2; }
    }
    // (the plane's uv runs up from its far edge: the rows of the map the other way round)
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const o = ((CELLS - 1 - j) * CELLS + i) * 4, p = this.data[o], w = Math.min(255, D[j * CELLS + i] * 255); this.data[o] = p + (w - p) * 0.4; this.data[o + 3] = 255; }
    this.tex.needsUpdate = true;
  }
}

const oilBoom = {
  setup(run) {
    const cm = run.hooks.controllerManager, y = groundHeight(OIL.at.x, OIL.at.z) + 0.045;
    const w = run.oil = { y, t: 0, key: {}, btn: {}, cam: null, wash: 0, motor: new SlideSound(run.audio?.audio, 'auger'), pumpSound: new SlideSound(run.audio?.audio, 'scoop'), chug: 0 };
    w.film = new Film(run, y + 0.012);
    w.boat = buildBoat();
    w.skimmer = buildSkimmer();
    const n = Math.ceil(OIL.boom.length / OIL.boom.seg) + 4;
    w.boom = run.storage(new THREE.InstancedMesh(mergeGeometries([painted(new THREE.CapsuleGeometry(0.15, 1.42, 4, 9), 0xf06a14).rotateX(Math.PI / 2).translate(0, 0.07, 0), painted(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), 0xf2d21c).rotateX(Math.PI / 2).translate(0, 0.02, 0)]), vertexMat({ roughness: 0.75 }), n));
    w.boom.frustumCulled = false; w.boom.count = 0; w.boom.castShadow = true;
    w.buoy = mesh([painted(new THREE.SphereGeometry(0.36, 16, 12), 0xf2d21c).translate(0, 0.2, 0), cyl(0.03, 1.2, 0x23272c, 0, 0.9, 0), box(0.5, 0.32, 0.02, 0xd22a1c, 0.26, 1.35, 0)], vertexMat());
    w.ring = new THREE.Mesh(new THREE.RingGeometry(OIL.boom.hook - 0.3, OIL.boom.hook, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    w.ring.renderOrder = 4;
    w.hose = new Hose(run, 26, 0x23272c, 0.05);
    w.ducks = run.storage(new THREE.InstancedMesh(duckGeometry(), vertexMat({ roughness: 0.8 }), OIL.ducks.n));
    w.ducks.frustumCulled = false; w.ducks.castShadow = true;
    // the engine up on the path by the boathouse, its lamps on
    w.engine = buildFireEngine();
    const E = { x: 1686.4, z: -2324, a: Math.atan2(2.2, -12) };
    w.engine.group.position.set(E.x, groundHeight(E.x, E.z) + 0.06, E.z); w.engine.group.rotation.y = E.a; w.engine.blue = true;
    run.group.add(w.boat.group, w.skimmer, w.boom, w.buoy, w.ring, w.ducks, w.engine.group);
    const cast = w.cast = new Cast(run, 2);
    w.me = cast.add({ model: chosenFigure(), outfit: 'boatCrew', seed: 0.3 });
    w.mate = cast.add({ model: 'm02', outfit: 'boatCrew', seed: 0.7, tall: 1.02 });
    w.hud = rescueHud(run, [{ id: 'boom', label: 'Boom', colour: '#f5963c' }, { id: 'film', label: 'Film', colour: '#c9a26b' }, { id: 'tank', label: 'Tank', colour: '#5fb4ff' }, { id: 'shore', label: 'Ashore', colour: '#ff7a6b' }], { mult: false });
    const G = () => run.state?.game;
    const skims = () => G()?.phase === 'skim';
    run.actions([{ kind: 'hint', kbd: ['W', 'S'], label: 'throttle', when: () => !skims() }, { kind: 'hint', kbd: ['A', 'D'], label: 'steer', when: () => !skims() }, { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'steer the skimmer', when: skims }], { replace: true });
    run.actions([
      { id: 'oil-act', primary: true, label: () => (G()?.phase === 'tow' ? 'Hook on' : 'Set the buoy'), icon: 'i-hook', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'a', when: () => { const g = G(); return !!g && (g.phase === 'boat' || (g.phase === 'tow' && !!w.canHook)); }, run: () => { w.act = true; } },
      { id: 'oil-pump', kind: 'hold', primary: true, label: 'Pump', icon: 'i-chute', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => G()?.phase === 'skim', run: (on) => { w.btn.pump = on; } },
      { id: 'oil-horn', label: 'Horn', icon: 'i-horn', keys: ['KeyH'], kbd: ['H'], keyboard: false, pad: 'x', when: () => G()?.phase !== 'skim', run: () => { w.horn = true; } }
    ], { replace: false });
    run.button('up', null); run.button('use', null);
    run.listen(window, 'keyup', (e) => { w.key[e.code] = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn = {}; });
    run.cleanups.push(() => { walkerBack(run); run.audio?.siren(false); });
    cm.setEntityHidden?.('person', true);
  },
  reset(run) {
    const w = run.oil, cm = run.hooks.controllerManager;
    Object.assign(w, { cam: null, act: false, horn: false, key: {}, btn: {}, canHook: false, wash: 0, ending: 0 });
    w.hud.root.hidden = false; w.hud.clear();
    w.hose.lay([]); w.boom.count = 0; run.workParticles?.clear();
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => oilBoom.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading; };
    run.vehiclePanel({ mode: 'person', label: 'Workboat', speed: () => Math.abs(run.state.game.v), topSpeedKmh: 32, camera: false });
    oilBoom.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    const cs = run.hooks.cameraSystem; cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    run.hooks.actions?.notify();
  },
  key(run, e) {
    const w = run.oil;
    if (run.phase === 'intro' || !['KeyE', 'Space', 'KeyH', 'KeyF'].includes(e.code)) return;
    if (!e.repeat) { if (e.code === 'KeyE') w.act = true; if (e.code === 'KeyH') w.horn = true; }
    w.key[e.code] = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  /** The game's walker goes along unseen in the boat */
  hold(run) {
    const g = run.state?.game, p = run.hooks.controllerManager.entities.person;
    if (!g) return;
    p.position.set(g.x, run.oil.y + 0.2, g.z); p.heading = g.h; p.speed = Math.abs(g.v); p.verticalVel = 0;
  },
  update(run, ctx, dt, cm) {
    const w = run.oil, g = run.state.game;
    if (!live(run)) return;
    if (run.phase !== 'running') return;
    const inp = oilBoom.read(run, cm);
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60); stepLake(g, s, inp); inp.act = inp.horn = false; g.acted = false; left -= s; }
    w.act = w.horn = false;
    for (const e of g.events) oilBoom.event(run, e);
    g.events.length = 0;
    oilBoom.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    const hook = g.phase === 'tow' && Math.hypot(g.x - g.boom[0].x, g.z - g.boom[0].z) < (g.paid > 24 ? OIL.boom.hook : 14), sig = `${g.phase}${hook}`;
    w.canHook = hook;
    if (sig !== w.sig) { w.sig = sig; run.hooks.actions?.notify(); }
  },
  read(run, cm) {
    const w = run.oil, k = cm.keys, f = num(k.forward) - num(k.backward), r = num(k.right) - num(k.left), a = w.cam ? w.cam.a : 0, s = Math.sin(a), c = Math.cos(a);
    return { gas: f, steer: -r, act: !!w.act, horn: !!w.horn, x: f * s - r * c, z: f * c + r * s, pump: !!(w.key.Space || w.btn.pump) };
  },
  event(run, e) {
    const w = run.oil, H = w.hud, g = run.state.game;
    if (e.kind === 'buoy') { H.flash('Buoy set: now round the oil', 'is-good', 1.8); run.audio?.thump?.(0.25); }
    else if (e.kind === 'back') H.flash('The buoy is in again', '', 1.4);
    else if (e.kind === 'closed') { H.flash(msg('Ring closed: {p} % of the oil is held', 'Ring zu: {p} % des Öls sind drin', { p: Math.round(e.share * 100) }), e.share > 0.7 ? 'is-gold' : 'is-good', 2.8); run.audio?.thump?.(0.4); }
    else if (e.kind === 'empty') H.flash('Hardly any oil in the ring: once more', 'is-bad', 2.4);
    else if (e.kind === 'slip') { H.flash('The oil slips under: slower!', 'is-bad', 1.4); run.audio?.thump?.(0.2); }
    else if (e.kind === 'horn') { H.flash('Tuuut!', '', 0.8); oilBoom.toot(run); }
    else if (e.kind === 'ducksSafe') H.flash(msg('The ducks are out of the way +{n}', 'Die Enten sind in Sicherheit +{n}', { n: POINTS.ducks }), 'is-gold', 2);
    else if (e.kind === 'duck') H.flash('A duck has got into the oil!', 'is-bad', 1.8);
    else if (e.kind === 'ashore' && (e.n === 5 || e.n % 40 === 0)) H.flash('Oil is washing ashore!', 'is-bad', 1.8);
    else if (e.kind === 'quarter') H.flash(msg('{n} % of it is in the tank', '{n} % davon sind im Tank', { n: e.n }), 'is-good', 1.4);
    else if (e.kind === 'full') H.flash('The tank is full', 'is-bad', 2.4);
    else if (e.kind === 'done') { H.flash(g.taken > OIL.n * 0.8 ? 'The lake is clean!' : 'That is all there is in the ring', 'is-gold', 3); w.ending = 1; }
    else if (e.kind === 'shore') run.audio?.thump?.(0.5);
  },
  /** The boat's horn: two reeds a third apart */
  toot(run) {
    const A = run.audio;
    if (!A?.live) return;
    const ctx = A.audio.context, now = ctx.currentTime, out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.13, now + 0.04); out.gain.setValueAtTime(0.13, now + 0.7); out.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);
    for (const f of [311, 392]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(out); o.start(now); o.stop(now + 1); }
    out.connect(A.audio.mix);
  },

  after(run, ctx, dt) {
    const w = run.oil, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera;
    if (run.phase !== 'intro') oilBoom.camera(run, cam, dt);
    w.film.draw(dt, g.blobs);
    oilBoom.water(run, cam, dt);
    oilBoom.crew(run, dt);
    w.engine.pose(null, null, dt);
    if (run.phase !== 'intro') {
      const n = OIL.n, skim = g.phase === 'skim' || g.phase === 'done';
      w.hud.update(dt, { points: Math.max(0, lakePoints(g)), rows: {
        boom: { hidden: skim, f: 1 - g.paid / OIL.boom.length, text: `${Math.round(OIL.boom.length - g.paid)} m`, low: g.phase === 'tow' && g.paid > OIL.boom.length * 0.8, colour: g.slipping ? '#ff7a6b' : '#f5963c' },
        film: { hidden: !skim, f: g.density, text: `${Math.round(g.density * 100)} %`, colour: g.density > 0.5 ? '#4ade80' : g.density > 0.22 ? '#ffc83d' : '#ff7a6b' },
        tank: { hidden: !skim, f: g.tank / OIL.skim.tank, text: `${Math.round((100 * g.tank) / OIL.skim.tank)} %`, low: g.tank > OIL.skim.tank * 0.85 },
        shore: { f: g.lost / n, text: `${Math.round((100 * g.lost) / n)} %`, hidden: skim && !g.lost }
      } });
    }
    run.workParticles?.update(dt, cam);
  },
  camera(run, cam, dt) {
    const w = run.oil, g = run.state.game, cs = run.hooks.cameraSystem, skim = g.phase === 'skim' || (g.phase === 'done' && g.skim), first = !w.cam;
    const C = w.cam || (w.cam = { a: g.h, x: g.x, z: g.z, back: 12, up: 6.5, k: 0 }), k = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
    // (at the skimmer: from the boat's side across the ring, standing still, so that the keys keep their way)
    const at = skim ? g.skim : g, S = skim ? (w.skimYaw ??= Math.atan2(g.skim.x - g.x, g.skim.z - g.z)) : (w.skimYaw = null, g.h);
    let da = S - C.a; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    C.a += da * k(skim ? 1.4 : 2.1); C.x += (at.x - C.x) * k(skim ? 3 : 7); C.z += (at.z - C.z) * k(skim ? 3 : 7);
    const [b, u] = skim ? [11.5, 9.5] : g.phase === 'tow' ? [15, 11] : [12.5, 7];
    C.back += (b - C.back) * k(1.2); C.up += (u - C.up) * k(1.2);
    const a = C.a + (cs.orbitYawOffset || 0), s = Math.sin(a), c = Math.cos(a), high = C.up * (1 + clamp(cs.orbitPitchOffset || 0, -0.4, 0.9));
    cs.orbitYawOffset *= Math.exp(-dt * 0.8); cs.orbitPitchOffset *= Math.exp(-dt * 0.8);
    cam.position.set(C.x - s * C.back, w.y + high, C.z - c * C.back);
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 1.8);
    const ahead = skim ? 1.5 : 7;
    cam.lookAt(C.x + s * ahead, w.y + 0.6, C.z + c * ahead);
    cam.updateMatrixWorld();
  },
  /** What floats: the boat and its wash, the boom, the buoy, the skimmer on its hose, the ducks */
  water(run, cam, dt) {
    const w = run.oil, g = run.state.game, bob = (x, z, k = 1) => w.y + 0.035 * k * (Math.sin(w.t * 1.7 + x * 0.6) + Math.sin(w.t * 1.25 + z * 0.8)), G = w.boat.group;
    G.position.set(g.x, bob(g.x, g.z), g.z);
    w.lean = (w.lean || 0) + (-g.yaw * Math.min(5, Math.abs(g.v)) * 0.05 - (w.lean || 0)) * Math.min(1, dt * 4);
    G.rotation.set(-0.012 * Math.max(0, g.v) + 0.014 * Math.sin(w.t * 1.4), g.h, w.lean + 0.018 * Math.sin(w.t * 1.1), 'YXZ');
    const q = (w.t * 1.5) % 1, lit = q < 0.12 || (q > 0.2 && q < 0.32);
    w.boat.lamp.material.color.setHex(lit ? 0x6fa8ff : 0x0a2a6a); if (lit) w.boat.lamp.material.color.multiplyScalar(3);
    const left = g.closed ? 0.03 : 1 - g.paid / OIL.boom.length, r = 0.42 + 0.58 * Math.sqrt(left);
    w.boat.roll.scale.set(1, r, r); w.boat.reel.rotation.x = -g.paid / 0.4;
    G.updateMatrixWorld(true);
    // the boom's floats, the last one up to the reel
    let n = 0;
    const pts = g.boom, lay = (ax, ay, az, bx, by, bz) => { if (n >= w.boom.instanceMatrix.count) return; _a.set(bx - ax, by - ay, bz - az); const l = _a.length(); if (l < 0.05) return; _q.setFromUnitVectors(_b.set(0, 0, 1), _a.divideScalar(l)); w.boom.setMatrixAt(n++, _m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s.set(1, 1, Math.min(1.15, l / OIL.boom.seg)))); };
    for (let i = 1; i < pts.length; i++) lay(pts[i - 1].x, bob(pts[i - 1].x, pts[i - 1].z), pts[i - 1].z, pts[i].x, bob(pts[i].x, pts[i].z), pts[i].z);
    if (g.phase === 'tow' && g.tail && pts.length) { const l = pts[pts.length - 1]; lay(l.x, bob(l.x, l.z), l.z, g.tail.x + Math.sin(g.h) * 0.2, w.y + 0.7, g.tail.z + Math.cos(g.h) * 0.2); }
    w.boom.count = n; w.boom.instanceMatrix.needsUpdate = true;
    const B0 = pts[0];
    w.buoy.visible = !!B0;
    if (B0) { w.buoy.position.set(B0.x, bob(B0.x, B0.z), B0.z); w.buoy.rotation.set(0.12 * Math.sin(w.t * 1.6), 0.6, 0.1 * Math.sin(w.t * 1.9)); }
    w.ring.visible = g.phase === 'tow' && g.paid > 24 && live(run);
    if (w.ring.visible) { w.ring.position.set(B0.x, w.y + 0.06, B0.z); w.ring.material.opacity = 0.55 + 0.3 * Math.sin(w.t * 4); }
    // the skimmer, its hose in a loose bend back to the boat
    w.skimmer.visible = !!g.skim;
    if (g.skim) {
      const S = g.skim, y = bob(S.x, S.z, 0.6);
      w.skimmer.position.set(S.x, y, S.z); w.skimmer.rotation.y += dt * (g.pumping ? 0.7 : 0.1);
      const from = _c.set(0.7, 0.75, -0.2).applyMatrix4(G.matrixWorld).clone(), list = [];
      for (let i = 0; i <= 22; i++) { const k = i / 22, dx = S.x - from.x, dz = S.z - from.z, L = Math.hypot(dx, dz) || 1, side = Math.sin(k * Math.PI) * Math.sin(k * 5 + w.t * 0.3) * Math.min(2.2, L * 0.12); list.push({ x: from.x + dx * k - (dz / L) * side, y: i === 22 ? y + 0.55 : Math.max(w.y + 0.05, from.y + (w.y - from.y) * Math.min(1, k * 7)), z: from.z + dz * k + (dx / L) * side }); }
      w.hose.lay(list);
      if (g.pumping && live(run) && Math.random() < dt * 22 * FX_SHARE) { const a = Math.random() * 6.3; particles(run).spawn({ x: S.x + Math.cos(a) * 0.5, y: w.y + 0.1, z: S.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 0.5, vy: 0.9 + Math.random() * 0.6, vz: Math.sin(a) * 0.5, gravity: 7, life: 0.4, size0: 0.08, size1: 0.2, alpha: 0.6, r: g.density > 0.4 ? 0.22 : 0.8, g: g.density > 0.4 ? 0.14 : 0.86, b: g.density > 0.4 ? 0.07 : 0.92, kind: 'lump' }); }
    }
    w.pumpSound.set(g.pumping && live(run) ? 0.4 : 0, 0.45 + 0.25 * (1 - g.density));
    w.motor.set(live(run) ? 0.06 + 0.045 * Math.abs(g.v) : 0, 0.7 + 0.1 * Math.abs(g.v));
    // the wash
    w.wash += Math.abs(g.v) * 5 * FX_SHARE * dt;
    while (w.wash >= 1) {
      w.wash--;
      const back = -2.9 - Math.random() * 0.5, side = (Math.random() - 0.5) * 1.6, s = Math.sin(g.h), c = Math.cos(g.h);
      particles(run).spawn({ x: g.x + s * back + c * side, y: w.y + 0.08, z: g.z + c * back - s * side, vx: c * side * 0.5, vy: 0.25 + Math.random() * 0.12 * Math.abs(g.v), vz: -s * side * 0.5, gravity: 2.5, drag: 0.8, life: 0.7 + Math.random() * 0.8, size0: 0.3, size1: 1.1, alpha: 0.42, r: 0.92, g: 0.96, b: 1, kind: 'lump' });
    }
    g.ducks.forEach((d, i) => {
      _q.setFromEuler(_e.set(0.05 * Math.sin(w.t * 2 + i), d.h, 0.06 * Math.sin(w.t * 1.6 + i * 2)));
      w.ducks.setMatrixAt(i, _m.compose(_p.set(d.x, bob(d.x, d.z) + 0.02, d.z), _q, _s.setScalar(1.25)));
      if (d.v > 1 && Math.random() < dt * 8 * FX_SHARE) particles(run).spawn({ x: d.x, y: w.y + 0.05, z: d.z, vx: 0, vy: 0.6, vz: 0, gravity: 4, life: 0.5, size0: 0.1, size1: 0.4, alpha: 0.5, r: 0.95, g: 0.97, b: 1, kind: 'lump' });
    });
    _s.setScalar(1);
    w.ducks.instanceMatrix.needsUpdate = true;
  },
  /** The player at the wheel, the mate at the reel; at the skimmer the player at the rail with the lever */
  crew(run, dt) {
    const w = run.oil, g = run.state.game, M = w.boat.group.matrixWorld, on = run.phase !== 'intro', deck = 0.225;
    _q.setFromRotationMatrix(M);
    const at = (x, y, z, out) => out.set(x, y, z).applyMatrix4(M), skim = g.phase === 'skim' || g.phase === 'done';
    w.me.shown = w.mate.shown = true;
    at(0, deck, -0.12, _a);
    const turn = clamp(-g.yaw, -1, 1) * 0.12;
    w.me.strike({ ...POSES.stand, hipR: [0.06, 0, 0], feet: [[0.17, 0.08, 0.02], [-0.17, 0.08, -0.04]] }, _a.x, _a.y, _a.z, _q, { hold: [at(0.17, 1.22 + turn, 0.4, _b), at(-0.17, 1.22 - turn, 0.4, _c)] });
    w.me.look(dt, skim && g.skim ? _p.set(g.skim.x, w.y, g.skim.z) : on && g.phase === 'tow' && g.paid > 60 ? _p.set(g.boom[0].x, w.y + 0.5, g.boom[0].z) : null, 0.8);
    // the mate faces the reel and what runs off it; at the ring he hauls the line, at the end he waves
    _q2.copy(_q).multiply(new THREE.Quaternion().setFromAxisAngle(UP, skim ? (w.mateTurn ??= 0) : Math.PI));
    at(0.62, deck, skim ? -0.6 : -0.75, _a);
    if (g.skim) { const l = Math.atan2(g.skim.x - g.x, g.skim.z - g.z) - g.h; w.mateTurn = l; }
    const pull = skim && g.phase !== 'done' ? Math.sin(w.t * 2.6) * 0.14 : 0, near = _a.clone();
    w.mate.strike(skim ? POSES.carry : { ...POSES.stand, hipR: [0.22, 0, 0], spine: [0.2, 0, 0] }, near.x, near.y, near.z, _q2, skim ? {} : { hold: [at(0.38, 1.2, -1.42, _b), at(0.7, 1.12, -1.4, _c)] });
    if (skim && g.phase !== 'done') { const f = Math.sin(g.h + w.mateTurn), c = Math.cos(g.h + w.mateTurn); for (const i of [0, 1]) w.mate.reach(i, _b.set(near.x + f * (0.36 + pull * (i ? 1 : -1)), near.y + 1.02, near.z + c * (0.36 + pull * (i ? 1 : -1))), _c.set(0, -1, 0), 1); }
    w.mate.look(dt, skim && g.skim ? _p.set(g.skim.x, w.y, g.skim.z) : g.tail ? _p.set(g.tail.x, w.y, g.tail.z) : null, 0.8);
    if (g.phase === 'done') { w.mate.x = near.x; w.mate.z = near.z; w.mate.reach(1, waveTarget(_b, w.mate, near.y, w.t), waveElbow(_c, w.mate), 1); }
    w.cast.flush();
  }
};
export const OELWEHR_FEATURES = { oilBoom };
