import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight, surfaceHeight } from './terrain.js';
import { BODY_SPECS, LAMPS_OUT, buildCarGeometry, createLoftedCarMaterial } from './actor-models.js';
import { CHUTE } from './snow-blower-model.js';
import { BLOWER, BLOWER_CARS, MASK_TARGET, blowerHitsCar, projectRoute, routePoint, createBlowerRoute } from './missions-data-work.js';
import {
  BLOWER_GAME, BLOWER_ZONES, SHOVEL_GAME, blowerAhead, chargeOf, createBlowerField, hitParkedCar, multiplier, stepBlowerGame, stepShovelGame, throwLanding
} from './missions-data-snowwork.js';
import { GridMesh, lump, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound } from './missions-fx.js';
import { Cast, Poser } from './mission-people.js';
import { painted } from './missions-props.js';
import { snowHud } from './missions-snowhud.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';

// js/missions-snowwork.js
// (hud-kit)
// The runtime of the snow shovel and the rotary snow blower (js/missions-data-snowwork.js has the rules):
//   shovel      the path's snow as a mesh (js/missions-kit.js GridMesh); the player in his own figure, both hands on the
//               scoop, walked by the game's own rules and seen from the garden side; the ring where the throw will land, the
//               snowman growing, the neighbour's child, the roof's snow coming down.
//   snowBlower  the Bündastrasse with its drifts; the chute's stream and where it lands, the stretches beside the road
//               that must stay clean, people and parked cars there; the snow holding the machine back.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const num = (v) => (v === true ? 1 : +v || 0);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const mat = (color, o = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.75, ...o });
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Vector3();
const SNOW = new THREE.Color(0.93, 0.94, 0.97), GRAVEL = new THREE.Color(0.27, 0.26, 0.25), ASPHALT = new THREE.Color(0.13, 0.135, 0.145);
const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; m.frustumCulled = false; return m; };
const ring = (r0, r1, color, opacity = 0.9) => flat(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), color, opacity);
const OK = 0x4ade80, BAD = 0xff4a3a, GOLD = 0xffc83d;
/** A strip over the ground along points { x, y, z } left and right */
function ribbon(rows) {
  const pos = [], idx = [];
  rows.forEach(([a, b], i) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// =====================================================================================================================
// 1. The snow shovel
/** The scoop: a curved blue blade 84 cm wide, the ash shaft, the grip; the snow on it */
function buildScoop() {
  const W = SHOVEL_GAME.scoopHalfW * 2, group = new THREE.Group();
  group.name = 'SnowScoop';
  const blade = new THREE.Group();
  // (its profile from the cutting edge back and up, a hand's breadth rolled forward at the top)
  const prof = [[0.17, 0.0], [0.06, 0.012], [-0.03, 0.05], [-0.095, 0.12], [-0.12, 0.21], [-0.1, 0.31], [-0.05, 0.36]], half = W / 2, pos = [], idx = [];
  prof.forEach(([z, y], i) => { pos.push(-half, y, z, half, y, z); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } });
  for (const x of [-half, half]) { const c = pos.length / 3; pos.push(x, 0.12, -0.02); prof.slice(1, 6).forEach(([z, y], i) => { pos.push(x, y, z); if (i) idx.push(c, c + i, c + i + 1); }); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const shell = new THREE.Mesh(sg, mat(0x1f63c4, { roughness: 0.4, side: THREE.DoubleSide }));
  const edge = new THREE.Mesh(new THREE.BoxGeometry(W, 0.01, 0.05).translate(0, 0.004, 0.165), mat(0xb9c0c7, { roughness: 0.35, metalness: 0.7 }));
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf2f5fa, { roughness: 0.95 }));
  heap.position.set(0, 0.03, 0.03);
  blade.add(shell, edge, heap);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1, 8).translate(0, 0.5, 0), mat(0xb08a55, { roughness: 0.6 }));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 8).rotateZ(Math.PI / 2), mat(0x1d1f22));
  group.add(blade, shaft, grip);
  for (const m of [shell, shaft, heap]) m.castShadow = true;
  return { group, blade, shaft, grip, heap };
}
function buildSnowman() {
  const g = new THREE.Group(), white = mat(0xf4f7fb, { roughness: 0.95 }), balls = [[0.46, 0.4], [0.33, 1.02], [0.23, 1.48]].map(([r, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), white); m.position.y = y; m.castShadow = true; g.add(m); return m; });
  const bits = new THREE.Mesh(mergeGeometries([
    painted(new THREE.CylinderGeometry(0.15, 0.17, 0.2, 14), 0x1b1d22).translate(0, 1.8, 0), painted(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 16), 0x1b1d22).translate(0, 1.7, 0),
    painted(new THREE.ConeGeometry(0.035, 0.22, 8), 0xf07d1a).rotateX(Math.PI / 2).translate(0, 1.48, 0.3),
    ...[-0.08, 0.08].map((x) => painted(new THREE.SphereGeometry(0.024, 8, 6), 0x15171b).translate(x, 1.54, 0.205)),
    ...[0.9, 1.05, 1.2].map((y) => painted(new THREE.SphereGeometry(0.024, 8, 6), 0x15171b).translate(0, y, 0.32 - Math.abs(y - 1.02) * 0.2)),
    painted(new THREE.TorusGeometry(0.2, 0.05, 6, 16), 0xc8202a).rotateX(Math.PI / 2).translate(0, 1.29, 0)
  ]), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8 }));
  g.add(bits);
  g.name = 'Snowman';
  return { group: g, balls, bits };
}

const VIEW = { a: -0.8, back: 5.3, up: 6.6, ahead: 1.2 }; // (the camera: over the garden, looking along the path and at the house; a as the game's h)
const shovel = {
  setup(run) {
    const cm = run.hooks.controllerManager, S = SHOVEL_GAME, F = S.frame, at = (u, v) => { const p = F.toWorld(u, v); return { x: p.x, y: surfaceHeight(p.x, p.z), z: p.z }; };
    const grid = run.state?.game?.grid || run.def.createState().game.grid;
    const w = run.work = { grid, at, cam: null, key: false, btn: false, shake: new CameraShake(), sound: new SlideSound(run.audio?.audio, 'scoop'), poser: new Poser(), swing: 0, wind: 0, lie: 0, acc: 0, happy: 0, manT: 0 };
    w.mesh = new GridMesh(grid, {
      toWorld: (u, v) => F.toWorld(u, v), base: (x, z) => surfaceHeight(x, z), name: 'ShovelSnow',
      // (out to the map's rim it eases down to the snow of the garden round it)
      height: (h, k) => { const i = k % grid.cols, j = (k - i) / grid.cols, rim = Math.min(i, j, grid.cols - 1 - i, grid.rows - 1 - j); return Math.max(0, h) * Math.min(1, (rim + 0.4) / 5); },
      colour: (h, k, out) => (grid.mask[k] === MASK_TARGET && h < 0.07 ? out.copy(GRAVEL).lerp(SNOW, clamp(h / 0.07, 0, 1)) : out.copy(SNOW)).multiplyScalar(0.94 + 0.06 * hash(k))
    });
    run.group.add(w.mesh.mesh);
    w.scoop = buildScoop();
    run.group.add(w.scoop.group);
    // where a throw comes down, the snowman's mark, the strips under the roof
    w.ring = ring(0.62, 0.78, OK); w.dot = ring(0, 0.16, OK, 0.9);
    const man = at(S.snowman.u, S.snowman.v);
    w.mark = ring(S.snowman.r - 0.12, S.snowman.r, GOLD, 0.95); w.mark.position.set(man.x, man.y + S.depth + 0.06, man.z);
    w.man = buildSnowman(); w.man.group.position.set(man.x, man.y + S.depth * 0.6, man.z);
    w.danger = S.slides.map(({ box: b }) => {
      const rows = [];
      for (let u = b.u0; u <= b.u1 + 0.01; u += 0.5) { const p = at(u, b.v0), q = at(u, b.v1); p.y += S.depth + 0.1; q.y += S.depth + 0.1; rows.push([p, q]); }
      const m = flat(ribbon(rows), BAD, 0.4); m.visible = false; run.group.add(m); return m;
    });
    run.group.add(w.ring, w.dot, w.mark, w.man.group);
    // the path's edges: snow poles with a cord along the garden side
    const P = S.path, stakes = [], along = [];
    for (let u = P.u0; u <= P.u1 + 0.01; u += (P.u1 - P.u0) / 5) along.push(at(u, P.v1 + 0.12));
    for (const q of along) for (let i = 0; i < 5; i++) stakes.push(painted(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), i % 2 ? 0x17181a : 0xf07d1a).translate(q.x, q.y + 0.09 + i * 0.18, q.z));
    along.forEach((q, i) => { if (!i) return; const o = along[i - 1], L = Math.hypot(q.x - o.x, q.z - o.z); stakes.push(painted(new THREE.BoxGeometry(0.012, 0.012, L), 0xc8202a).rotateY(Math.atan2(q.x - o.x, q.z - o.z)).translate((q.x + o.x) / 2, (q.y + o.y) / 2 + 0.78, (q.z + o.z) / 2)); });
    const fence = new THREE.Mesh(mergeGeometries(stakes), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }));
    fence.castShadow = true; fence.name = 'PathStakes'; run.group.add(fence);
    // the neighbour's child, waiting for his snowman
    w.cast = new Cast(run, 1);
    w.child = w.cast.add({ model: QUALITY.mobile ? null : 'm02', seed: 0.62, tall: 0.7 });
    w.childAt = at(S.snowman.u + 1.7, S.snowman.v + 0.6);
    w.ground = (_o, x, z) => surfaceHeight(x, z) + (Math.hypot(x - w.childAt.x, z - w.childAt.z) < 3 ? S.depth * 0.55 : 0);
    w.childYaw = Math.atan2(man.x - w.childAt.x, man.z - w.childAt.z);
    w.child.place(w.childAt.x, w.childAt.z, w.childYaw, w.ground);
    w.hud = snowHud(run, { gauge: { label: 'Scoop', green: [S.full, 1.001], max: 1.0 } });
    run.hints([[['W', 'A', 'S', 'D'], 'walk: the scoop fills'], [['Space'], 'throw (hold: further)']]);
    run.button('up', null);
    run.actions([{ id: 'work-hold', kind: 'hold', primary: true, label: 'Throw', icon: 'i-shovel', keys: ['Space', 'KeyE'], kbd: ['Space'], keyboard: false, hint: false, pad: 'a', run: (on) => { w.btn = on; } }], { replace: false });
    const up = (e) => { if (!e.code || e.code === 'Space' || e.code === 'KeyE') w.key = false; };
    run.listen(window, 'keyup', up, { capture: true });
    run.listen(window, 'blur', () => { w.key = w.btn = false; });
    run.vehiclePanel({ label: 'Snow shovel', topSpeedKmh: 14, speed: () => { const g = run.state?.game; return g ? Math.hypot(g.vx, g.vy) : 0; }, camera: false });
    cm.personDriver = () => shovel.place(run);
    cm.personPoser = (dt, p) => shovel.pose(run, dt, p);
    run.cleanups.push(() => {
      cm.personDriver = null; cm.personPoser = null;
      const p = cm.entities.person;
      p.speed = 0; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person');
    });
  },
  reset(run) {
    const w = run.work, g = run.state.game;
    // (the map of the new state shown by the same mesh)
    w.grid.h.set(g.grid.h); g.grid = w.grid;
    w.mesh.refresh();
    w.cam = null; w.key = w.btn = false; w.swing = w.wind = w.lie = w.happy = w.manT = 0;
    for (const m of w.danger) m.visible = false;
    run.workParticles?.clear();
    shovel.place(run);
    run.lastPos.copy(run.hooks.controllerManager.entities.person.position);
    run.hooks.cameraSystem.orbitYawOffset = 0;
    run.hooks.cameraSystem.resetForTeleport?.();
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    if ((e.code !== 'Space' && e.code !== 'KeyE') || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    run.work.key = true;
  },
  /** The heading in the world of a direction in the map */
  yaw(h) { const F = SHOVEL_GAME.frame, c = Math.cos(h), s = Math.sin(h); return Math.atan2(F.ux * c + F.vx * s, F.uz * c + F.vz * s); },
  place(run) {
    const g = run.state?.game, w = run.work, p = run.hooks.controllerManager.entities.person;
    if (!g) return;
    const q = w.at(g.x, g.y), S = SHOVEL_GAME, h = g.grid.h[Math.floor(g.y / S.cell) * g.grid.cols + Math.floor(g.x / S.cell)] || 0;
    // (in deep snow one sinks to the shins)
    w.sink = (w.sink ?? 0) + (Math.min(0.9, h) * 0.45 - (w.sink ?? 0)) * 0.2;
    p.position.set(q.x, q.y + w.sink, q.z);
    p.heading = shovel.yaw(g.h);
    p.speed = run.phase === 'ready' && (w.key || w.btn) ? 1 : Math.hypot(g.vx, g.vy);
    p.verticalVel = 0;
  },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, k = cm.keys;
    if (run.phase === 'ready') { // (the first step starts the clock)
      if (num(k.forward) || num(k.backward) || num(k.left) || num(k.right)) cm.entities.person.speed = 1;
    } else if (run.phase === 'running' && ctx.mode === 'person') {
      const f = num(k.forward) - num(k.backward), r = num(k.right) - num(k.left), L = Math.max(1, Math.hypot(f, r)), c = Math.cos(VIEW.a) / L, s = Math.sin(VIEW.a) / L;
      const inp = { x: f * c - r * s, y: f * s + r * c, throw: w.key || w.btn };
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepShovelGame(g, Math.min(left, 1 / 60), inp);
      for (const e of g.events) shovel.event(run, e);
      g.events.length = 0;
      shovel.place(run);
      run.lastPos.copy(cm.entities.person.position);
    }
    w.sound.set(clamp(g.scrape / 3, 0, 1) * (0.5 + 0.5 * (g.load / SHOVEL_GAME.capacity)), 0.85 + 0.12 * g.scrape);
    w.mesh.update(dt);
    const K = g.streak;
    w.hud.update(dt, { points: g.points, mult: multiplier(K), left: K.left / K.holdS, load: g.load / SHOVEL_GAME.capacity });
  },
  event(run, e) {
    const w = run.work, pb = particles(run), S = SHOVEL_GAME;
    if (e.kind === 'throw') {
      const a = w.at(e.from.u, e.from.v), b = w.at(e.u, e.v), n = Math.round((QUALITY.mobile ? 10 : 20) * 1);
      a.y += 0.75; w.swing = 1;
      for (let i = 0; i < n; i++) { const r = Math.random(), q = { x: b.x + (Math.random() - 0.5) * 1.1, y: b.y + 0.35, z: b.z + (Math.random() - 0.5) * 1.1 }; lump(pb, { x: a.x + (Math.random() - 0.5) * 0.5, y: a.y + Math.random() * 0.25, z: a.z + (Math.random() - 0.5) * 0.5 }, q, e.flight * (0.86 + 0.24 * r), { size: 0.16 + 0.3 * r, grow: 0.22, alpha: 0.95 }); }
      run.audio?.thump?.(0.07);
    } else if (e.kind === 'land') {
      shovel.puff(run, w.at(e.u, e.v), 8);
      if (e.full) w.hud.flash(msg('Full scoop +{n}', 'Volle Schaufel +{n}', { n: e.got }), e.mult >= 4 ? 'is-gold' : 'is-good', 0.9);
    } else if (e.kind === 'back') { shovel.puff(run, w.at(e.u, e.v), 8); w.hud.flash('Back on the path!', 'is-bad'); }
    else if (e.kind === 'man') { w.manT = 0.4; w.happy = 1.2; w.hud.flash('For the snowman!', 'is-gold', 1.1); }
    else if (e.kind === 'manDone') { w.happy = 6; w.manT = 0.5; w.hud.flash(msg('The snowman stands! +{n}', 'Der Schneemann steht! +{n}', { n: e.got }), 'is-gold', 2.6); }
    else if (e.kind === 'creak') { w.hud.flash('The roof creaks …', 'is-bad', SHOVEL_GAME.slideWarnS); w.danger[e.i].visible = true; run.audio?.rumble?.(20, { seconds: 1.4, severity: 0.25 }); }
    else if (e.kind === 'slide') {
      w.danger[e.i].visible = false;
      const b = S.slides[e.i].box, n = Math.round(90 * FX_SHARE);
      for (let i = 0; i < n; i++) { const p = w.at(b.u0 + Math.random() * (b.u1 - b.u0), b.v0 + 0.2 + Math.random() * (b.v1 - b.v0)); pb.spawn({ x: p.x, y: p.y + 0.3 + Math.random() * 0.8, z: p.z, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 5, gravity: 6, drag: 1.2, life: 0.8 + Math.random() * 0.8, size0: 0.4, size1: 2.2, alpha: 0.7, r: 0.94, g: 0.96, b: 1, kind: 'lump' }); }
      run.audio?.thump?.(0.8); run.audio?.rumble?.(30, { seconds: 1.6, severity: 0.5 });
      w.shake.kick(e.hit ? 0.05 : 0.02, { seconds: 0.7 });
      w.hud.flash(e.hit ? 'Under the snow from the roof!' : e.dodged ? msg('Got away! +{n}', 'Ausgewichen! +{n}', { n: e.got }) : 'The snow is off the roof', e.hit ? 'is-bad' : 'is-good', 1.8);
    }
  },
  puff(run, p, n) { const pb = particles(run); for (let i = 0; i < n * FX_SHARE; i++) { const a = Math.random() * 6.3, v = 0.6 + Math.random() * 1.4; pb.spawn({ x: p.x, y: p.y + 0.45, z: p.z, vx: Math.cos(a) * v, vy: 0.8 + Math.random() * 1.2, vz: Math.sin(a) * v, gravity: 4, drag: 1, life: 0.6, size0: 0.25, size1: 0.9, alpha: 0.5, r: 0.95, g: 0.97, b: 1, kind: 'lump' }); } },
  /** Walking as ever, both hands on the scoop: its blade on the ground ahead, lifted and swung in a throw */
  pose(run, dt, p) {
    const w = run.work, g = run.state?.game, S = SHOVEL_GAME, rig = p.rig, y = p.position.y;
    const gy = (_o, x, z) => surfaceHeight(x, z) + (w.sink || 0);
    rig.update(dt, p.position.x, p.position.z, p.heading, gy, null, 0);
    const on = run.hooks.controllerManager.activeMode === 'person';
    w.scoop.group.visible = on;
    if (!g || !on) return;
    w.swing = Math.max(0, w.swing - dt / 0.42);
    w.wind += ((g.charge >= 0 ? 0.35 + 0.65 * chargeOf(g) : 0) - w.wind) * Math.min(1, dt * 14);
    w.lie += ((g.stun > 0.25 ? 1 : 0) - w.lie) * Math.min(1, dt * 9);
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading), lx = fz, lz = -fx, t = 1 - w.swing, arc = w.swing > 0 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0, bob = Math.sin((w.clock = (w.clock || 0) + dt * (2 + 4 * Math.min(1, p.speed / 3))) * 2) * 0.012;
    // the blade: ahead on the ground; drawn back while the throw is wound up, up and out in it
    const ahead = 0.72 - 0.32 * w.wind + 0.45 * arc, high = 0.03 + 0.2 * w.wind + 1.05 * arc, B = _a.set(p.position.x + fx * ahead, y - (w.sink || 0) * 0.8 + high, p.position.z + fz * ahead);
    const T = _b.set(p.position.x + fx * (0.16 - 0.12 * w.wind + 0.2 * arc) + lx * -0.12, y + 1.02 + bob - 0.1 * w.wind + 0.12 * arc, p.position.z + fz * (0.16 - 0.12 * w.wind + 0.2 * arc) + lz * -0.12);
    const P = w.scoop;
    P.group.position.copy(B); P.group.rotation.set(0, p.heading, 0); P.group.updateMatrixWorld(true);
    P.group.worldToLocal(_p.copy(T));
    const foot = _e.set(0, 0.16, -0.16), len = _p.distanceTo(foot);
    P.shaft.position.copy(foot); P.shaft.scale.set(1, len, 1);
    P.shaft.quaternion.setFromUnitVectors(UP, _s.subVectors(_p, foot).normalize()); _s.set(1, 1, 1);
    P.grip.position.copy(_p);
    P.blade.rotation.x = -0.12 - 0.35 * w.wind - 0.9 * arc + 0.6 * (arc > 0 && t > 0.5 ? arc : 0);
    const f = w.swing > 0.55 ? 1 : g.load / S.capacity;
    P.heap.visible = f > 0.03;
    P.heap.scale.set(S.scoopHalfW * 0.92, 0.08 + 0.24 * f, 0.1 + 0.16 * f);
    // the right hand on the grip, the left a good way down the shaft
    const grip = _p.copy(T), low = _s.copy(B).addScaledVector(UP, 0.16).lerp(T, 0.48), pr = w.poser;
    pr.rig = rig;
    pr.reach(1, grip, _e.set(-lx, -0.5, -lz), 1);
    pr.reach(0, low, _e.set(lx, -0.6, lz), 1);
    _s.set(1, 1, 1);
  },
  after(run, ctx, dt) {
    if (run.disposed || run.phase === 'intro' || !run.state?.game) return;
    const w = run.work, g = run.state.game, S = SHOVEL_GAME, on = live(run) && g.stun <= 0, show = on && g.load > S.worth * 0.5;
    // the landing of the throw as it would go now
    w.ring.visible = w.dot.visible = show;
    if (show) {
      const l = throwLanding(g, chargeOf(g)), P = S.path, back = l.u >= P.u0 && l.u <= P.u1 && l.v >= P.v0 && l.v <= P.v1, man = !g.manDone && Math.hypot(l.u - S.snowman.u, l.v - S.snowman.v) <= S.snowman.r, q = w.at(l.u, l.v);
      const h = g.grid.h[Math.floor(l.v / S.cell) * g.grid.cols + Math.floor(l.u / S.cell)] || 0;
      for (const m of [w.ring, w.dot]) { m.position.set(q.x, q.y + h + 0.1, q.z); m.material.color.setHex(man ? GOLD : back ? BAD : OK); }
      w.ring.scale.setScalar(1 + 0.06 * Math.sin(performance.now() * 0.012)); w.ring.material.opacity = g.charge >= 0 ? 1 : 0.6;
    }
    // the snowman as far as he has come
    const f = clamp(g.man / S.snowman.loads, 0, 1) * 3;
    w.manT = Math.max(0, w.manT - dt);
    w.man.balls.forEach((b, i) => { const k = clamp(f - i, 0, 1); b.visible = k > 0.02; b.scale.setScalar(k * (1 + 0.12 * Math.sin(w.manT * 22) * (w.manT > 0 ? 1 : 0))); });
    w.man.bits.visible = g.manDone; w.mark.visible = live(run) && !g.manDone;
    w.man.group.rotation.y = shovel.yaw(Math.PI / 2 - 0.5);
    // the child: looks on, both arms up for a load
    w.happy = Math.max(0, w.happy - dt);
    const c = w.child, me = run.hooks.controllerManager.entities.person.position;
    c.shown = true;
    c.step(dt, w.childAt.x, w.childAt.z, w.childYaw, w.ground);
    c.look(dt, { x: me.x, y: me.y + 1.6, z: me.z });
    if (w.happy > 0) {
      const y = w.ground(null, c.x, c.z), k = Math.min(1, w.happy * 4), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), wave = Math.sin(performance.now() * 0.013) * 0.12;
      for (let i = 0; i < 2; i++) { const sd = i ? -1 : 1; c.reach(i, _a.set(c.x + cs * sd * (0.22 + wave) + sn * 0.05, y + 1.32, c.z - sn * sd * (0.22 + wave) + cs * 0.05), _b.set(cs * sd, 0, -sn * sd), k); }
    }
    w.cast.flush();
    // the roof: dust from the eave, the strip under it blinking
    S.slides.forEach((d, i) => {
      const s = g.slides[i];
      if (s.t < 0 || s.done) return;
      w.danger[i].material.opacity = 0.28 + 0.24 * Math.abs(Math.sin(s.t * 7));
      if ((w.acc += dt * 34 * FX_SHARE) > 1) { w.acc = 0; const p = w.at(d.box.u0 + Math.random() * (d.box.u1 - d.box.u0), d.box.v0 + 0.15); particles(run).spawn({ x: p.x, y: p.y + (i ? 5.9 : 4.4), z: p.z, vy: -0.5, gravity: 7, life: 0.95, size0: 0.14, size1: 0.45, alpha: 0.7, r: 0.94, g: 0.96, b: 1, kind: 'lump' }); }
    });
    // the camera over the garden, always the same way round: the keys mean the same all the time
    const cam = ctx.camera, V = VIEW, C = w.cam || (w.cam = { x: g.x, y: g.y }), k = 1 - Math.exp(-6 * dt);
    C.x += (clamp(g.x, 2.6, 13) - C.x) * k; C.y += (clamp(g.y, 1.6, 6) - C.y) * k;
    const cu = Math.cos(V.a), cv = Math.sin(V.a), eye = w.at(C.x - cu * V.back, C.y - cv * V.back), to = w.at(C.x + cu * V.ahead, C.y + cv * V.ahead), base = w.at(C.x, C.y).y;
    cam.position.set(eye.x, Math.max(base, eye.y) + V.up, eye.z);
    cam.lookAt(to.x, base + 0.5, to.z);
    cam.updateMatrixWorld();
    w.shake.apply(cam, dt);
    run.workParticles?.update(dt, cam);
  }
};

// =====================================================================================================================
// 2. The rotary snow blower
const BESIDE = BLOWER_ZONES.filter((z) => z.kind === 'car').map((z, i) => ({ s: (z.s0 + z.s1) / 2, d: z.side * 6.9, colour: [[0.1, 0.22, 0.14], [0.62, 0.5, 0.16]][i % 2] }));
function buildParkedCars(run, route) {
  const spec = BODY_SPECS.sedan, geo = buildCarGeometry(spec, true), list = [...BLOWER_CARS, ...BESIDE], n = list.length;
  const paint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  geo.setAttribute('paintColor', paint);
  geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : LAMPS_OUT)), 4));
  const material = createLoftedCarMaterial(spec);
  material.userData.shared = true; // (the traffic's cached material: not the run's to dispose)
  const cars = new THREE.InstancedMesh(geo, material, n);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.22, 0.16, 2.1).translate(0, 0.08, -0.85), mat(0xeef2f8, { roughness: 0.95 }), n);
  list.forEach((c, i) => {
    const p = routePoint(route, c.s, c.d), y = run.hooks.controllerManager.getGroundHeight(p.x, p.z, 'car');
    _q.setFromAxisAngle(UP, p.heading);
    cars.setMatrixAt(i, _m.compose(_p.set(p.x, y, p.z), _q, _s.set(1, 1, 1)));
    caps.setMatrixAt(i, _m.compose(_p.set(p.x, y + (spec.roofY ?? 1.42), p.z), _q, _s.set(1, 1, 1)));
    paint.array.set(c.colour, i * 3);
  });
  for (const m of [cars, caps]) { m.castShadow = true; m.frustumCulled = false; run.group.add(run.storage(m)); }
}

const snowBlower = {
  setup(run) {
    const route = createBlowerRoute(), grid = createBlowerField(route), cm = run.hooks.controllerManager, pt = {};
    const ground = (x, z) => cm.getGroundHeight(x, z, 'car');
    const mesh = new GridMesh(grid, {
      toWorld: (u, v) => routePoint(route, u, v - BLOWER.half, pt), base: ground, name: 'RoadSnow', height: (h) => Math.max(0, h),
      colour: (h, k, out) => (h < 0.08 ? out.copy(ASPHALT).lerp(SNOW, clamp(h / 0.08, 0, 1)) : out.copy(SNOW)).multiplyScalar(0.93 + 0.07 * hash(k))
    });
    run.group.add(mesh.mesh);
    buildParkedCars(run, route);
    const w = run.work = { route, grid, mesh, ground, prev: new THREE.Vector3(), touched: null, proj: {}, projPrev: {}, acc: 0, shake: new CameraShake(), sound: new SlideSound(run.audio?.audio, 'auger'), turn: 0, landing: null, hurt: 0 };
    // what must stay clean: a red band beside the road, green once it was passed clean
    w.bands = BLOWER_ZONES.map((z) => {
      const rows = [];
      for (let s = z.s0; s <= z.s1 + 0.01; s += 1) rows.push([3.5, 4.1].map((d) => { const p = routePoint(route, s, z.side * d), x = p.x, zz = p.z; return { x, y: ground(x, zz) + 0.34, z: zz }; }));
      const m = flat(ribbon(rows), BAD, 0.6); m.visible = false; run.group.add(m); return m;
    });
    w.ring = ring(1.15, 1.45, OK, 0.85); run.group.add(w.ring);
    // two people on the pavement, at the stretch of theirs that is nearest
    w.cast = new Cast(run, 2);
    w.people = ['m02', 'f01'].map((m, i) => w.cast.add({ model: QUALITY.mobile ? null : m, seed: 0.3 + 0.4 * i, female: i === 1 }));
    w.spots = BLOWER_ZONES.filter((z) => z.kind === 'people').map((z) => [-1.1, 1.2].map((o) => { const p = routePoint(route, (z.s0 + z.s1) / 2 + o, z.side * 6.6); return { x: p.x, z: p.z, yaw: p.heading + (z.side > 0 ? -1 : 1) * Math.PI / 2, s: (z.s0 + z.s1) / 2 }; }));
    w.peopleGround = (_o, x, z) => groundHeight(x, z) + 0.12;
    // (a higher view than the machine's own: over the cab onto the road, where the drifts lie; workVehicle gives it back)
    Object.assign(cm.entities.car, { chaseDistance: 10.5, chaseHeight: 5.2 });
    w.hud = snowHud(run, { gauge: { label: 'Auger', green: [BLOWER_GAME.green, 1.08], max: 1.7 }, road: true, drift: 'Snow drift: slow down' });
    run.actions([{ id: 'chute', primary: true, label: 'Turn the chute', touchLabel: 'Chute', icon: 'i-chute', keys: ['KeyV', 'Space'], kbd: ['V'], keyboard: false, pad: 'right', run: () => snowBlower.turnChute(run) }]);
  },
  reset(run) {
    const w = run.work, g = run.state.game;
    w.grid.h.set(g.grid.h); w.grid.mask.set(g.grid.mask); g.grid = w.grid;
    w.mesh.refresh();
    w.prev.copy(run.hooks.controllerManager.entities.car.position);
    w.touched = null; w.at = null; w.landing = null; w.hurt = 0;
    w.bands.forEach((b) => { b.material.color.setHex(BAD); b.userData.done = false; });
    run.workParticles?.clear();
  },
  key(run, e) {
    if ((e.code !== 'KeyV' && e.code !== 'Space') || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) snowBlower.turnChute(run);
  },
  turnChute(run) { const g = run.state?.game; if (g) { g.side = -g.side; run.audio?.thump?.(0.06); } },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, car = cm.entities.car, v = run.vehicle;
    const proj = projectRoute(w.route, car.position.x, car.position.z, w.proj), a = wrapPi(car.heading - Math.atan2(proj.tx, proj.tz)), p = { s: proj.s, d: proj.d }, up = Math.cos(a) >= 0;
    if (live(run) && ctx.mode === 'car') {
      // the cars on the road: hit, the machine is set back; backing off from one is free
      for (const c of BLOWER_CARS) {
        if (!blowerHitsCar(p, a, c)) continue;
        const pp = projectRoute(w.route, w.prev.x, w.prev.z, w.projPrev);
        if (Math.hypot(p.s - c.s, p.d - c.d) > Math.hypot(pp.s - c.s, pp.d - c.d) + 1e-4) continue;
        // (stopped, and eased over towards the middle of the road: one scrapes past it instead of being wedged)
        const free = Math.sign(-c.d) * 1.5 * dt, x = proj.tz * free, z = -proj.tx * free;
        car.position.x = w.prev.x + x; car.position.z = w.prev.z + z;
        car.speed = Math.min(0.6, car.speed); car.vx = car.vz = 0;
        if (w.touched !== c && run.phase === 'running') hitParkedCar(g);
        w.touched = c; // (once, until the machine is well clear of it)
      }
      if (w.touched && Math.hypot(p.s - w.touched.s, p.d - w.touched.d) > 7.5) w.touched = null;
      if (run.phase === 'running') {
        const was = car.speed || 0, on = Math.abs(p.d) < 6;
        const out = stepBlowerGame(g, p, a, on ? was : 0, dt);
        if (on && was > 0) car.speed = out;
      }
      for (const e of g.events) snowBlower.event(run, e, car);
      g.events.length = 0;
      snowBlower.stream(run, car, dt);
    }
    w.up = up;
    w.prev.copy(car.position);
    w.mesh.update(dt);
    w.sound.set(live(run) && g.jam <= 0 ? clamp(g.load, 0, 1.3) * 0.8 : 0, 1.25 - 0.45 * clamp(g.load, 0, 1.5));
    const K = g.streak;
    w.hud.update(dt, { points: g.points, mult: multiplier(K), left: K.level >= K.max - 1 ? 1 : K.level % 1, load: g.jam > 0 ? 1.7 : g.load, ahead: blowerAhead(g, up) });
    snowBlower.beside(run, dt, car);
    if (v) {
      // (the auger's top turns back into the housing, the impeller behind it ~3x as fast; under load slower, jammed not at all)
      const rpm = g.jam > 0 ? 0 : 11 - 4 * clamp(g.load, 0, 1.5);
      v.auger.rotation.x -= dt * rpm;
      if (v.impeller) v.impeller.rotation.z -= dt * rpm * 3;
      const target = g.side > 0 ? 0 : Math.PI; // (the tube bends out to the model's +x: its left)
      v.chute.rotation.y += (target - v.chute.rotation.y) * Math.min(1, dt * 9);
    }
  },
  event(run, e, car) {
    const w = run.work, H = w.hud;
    if (e.kind === 'jam') {
      H.flash('Jammed!', 'is-bad', 2); run.audio?.thump?.(0.9); w.shake.kick(0.025, { seconds: 0.6 }); car.speed *= 0.3;
      const pb = particles(run), fx = Math.sin(car.heading), fz = Math.cos(car.heading);
      for (let i = 0; i < 26 * FX_SHARE; i++) pb.spawn({ x: car.position.x + fx * 2 + (Math.random() - 0.5) * 2.4, y: car.position.y + 0.5 + Math.random(), z: car.position.z + fz * 2 + (Math.random() - 0.5) * 2.4, vx: (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, gravity: 5, drag: 1, life: 0.9, size0: 0.3, size1: 1.3, alpha: 0.6, r: 0.94, g: 0.96, b: 1, kind: 'lump' });
    } else if (e.kind === 'free') { H.flash('Clear again', 'is-good', 1.2); run.audio?.thump?.(0.3); }
    else if (e.kind === 'mult') H.flash(e.mult >= 5 ? 'Full load!' : msg('Full load ×{m}', 'Volllast ×{m}', { m: e.mult }), e.mult >= 4 ? 'is-gold' : 'is-good', 1);
    else if (e.kind === 'clean') { H.flash(msg('Kept clean +{n}', 'Sauber vorbei +{n}', { n: e.got }), 'is-good', 1.2); const i = BLOWER_ZONES.indexOf(e.zone); w.bands[i].material.color.setHex(OK); }
    else if (e.kind === 'spoilt') { H.flash({ house: 'Snow on the windows!', people: 'Snow on the people!', car: 'You buried the parked car!' }[e.zone.kind], 'is-bad', 2); run.audio?.thump?.(0.5); if (e.zone.kind === 'people') w.hurt = 2.5; }
    else if (e.kind === 'car') { H.flash('Parked car hit!', 'is-bad', 2); run.audio?.thump?.(); w.shake.kick(0.03, { seconds: 0.5 }); }
    else if (e.kind === 'turn') H.flash('End of the road: turn round', '', 2.4);
  },
  /** The stream out of the chute's mouth, in an arc to where it lands */
  stream(run, car, dt) {
    const w = run.work, g = run.state.game;
    w.ring.visible = !!g.landing && live(run);
    if (!g.landing) return;
    const tgt = routePoint(w.route, clamp(g.landing.s, 0, w.route.length), g.landing.d), gy = groundHeight(tgt.x, tgt.z);
    const L = w.landing || (w.landing = new THREE.Vector3(tgt.x, gy, tgt.z));
    L.lerp(_p.set(tgt.x, gy, tgt.z), 1 - Math.exp(-12 * dt)); // (the chute takes a moment to come round)
    w.ring.position.set(L.x, L.y + 0.5, L.z); w.ring.material.color.setHex(g.bad ? BAD : OK);
    if (g.load < 0.05 || g.jam > 0) return;
    const pb = particles(run), h = car.heading, fx = Math.sin(h), fz = Math.cos(h), out = CHUTE.out * g.side, o = { x: car.position.x + fx * (BLOWER.ahead - CHUTE.back) + fz * out, y: car.position.y + CHUTE.y, z: car.position.z + fz * (BLOWER.ahead - CHUTE.back) - fx * out };
    w.acc += (30 + 95 * Math.min(1.2, g.load)) * dt * FX_SHARE;
    const vx = car.vx || fx * car.speed, vz = car.vz || fz * car.speed;
    while (w.acc >= 1) {
      w.acc--;
      const r = Math.random(), T = 0.72 + 0.2 * r, sp = 0.5 + 0.8 * r;
      lump(pb, { x: o.x + vx * dt * r, y: o.y, z: o.z + vz * dt * r }, { x: L.x + (Math.random() - 0.5) * 2.4 * sp, y: L.y + 0.4, z: L.z + (Math.random() - 0.5) * 2.4 * sp }, T, { size: 0.2 + 0.2 * r, grow: 0.55 + 0.5 * r, alpha: 0.5 + 0.35 * Math.min(1, g.load) });
    }
  },
  /** The bands beside the road as they come near, the people on the pavement */
  beside(run, dt, car) {
    const w = run.work, g = run.state.game;
    BLOWER_ZONES.forEach((z, i) => { const d = Math.max(z.s0 - g.s, g.s - z.s1, 0); w.bands[i].visible = live(run) && d < 70; if (g.zone === z && g.zoneT < 0.2 && !g.zoneBad) w.bands[i].material.color.setHex(BAD); });
    let best = 0, near = 1e9;
    w.spots.forEach((s, i) => { const d = Math.abs(s[0].s - g.s); if (d < near) { near = d; best = i; } });
    const moved = w.at !== best;
    w.at = best; w.hurt = Math.max(0, w.hurt - dt);
    w.people.forEach((f, i) => {
      const q = w.spots[best][i];
      f.shown = near < 90;
      if (moved) f.place(q.x, q.z, q.yaw, w.peopleGround);
      if (!f.shown) return;
      f.step(dt, q.x, q.z, q.yaw, w.peopleGround);
      f.look(dt, { x: car.position.x, y: car.position.y + 1.8, z: car.position.z });
      if (w.hurt <= 0) return;
      // (arms up before the face)
      const y = w.peopleGround(null, f.x, f.z), sn = Math.sin(f.yaw), cs = Math.cos(f.yaw), k = Math.min(1, w.hurt * 3);
      for (let n = 0; n < 2; n++) { const sd = n ? -1 : 1; f.reach(n, _a.set(f.x + cs * sd * 0.1 + sn * 0.34, y + 1.62, f.z - sn * sd * 0.1 + cs * 0.34), _b.set(cs * sd, -0.4, -sn * sd), k); }
    });
    w.cast.flush();
  },
  after(run, ctx, dt) {
    if (run.disposed || !run.state?.game) return;
    run.work.shake.apply(ctx.camera, dt);
    run.workParticles?.update(dt, ctx.camera);
  }
};

export const SNOWWORK_FEATURES = { shovel, snowBlower };
