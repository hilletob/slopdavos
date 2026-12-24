import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted, createScriptedRega, drapeRing } from './missions-props.js';
import { createToast } from './missions-kit.js';
import { CameraShake, FX_SHARE, ParticleBatch } from './missions-fx.js';
import { BONES as B, Cast, POSES, between, ease, fewer, ramp, waveElbow, waveTarget } from './mission-people.js';
import { buildStretcher } from './missions-ambulance.js';
import { stepKnock } from './missions-data-feuerwehr.js';
import { CarPool, PAINTS } from './mission-cars.js';
import { createHelmet, createTourer } from './motorbike.js';
import { Badges, Dressed, blueAction, blueKey, boxAt, chime, closeRoad, coneParts, handBar, honk, live, makeRoom, num, patrolCockpit, placeHud, releaseRoom, tone, triangleParts, vertexMat, whistle, wrapPi } from './police-kit.js';
import { snowHud } from './missions-snowhud.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { SPITAL_PAD as PAD } from './missions-data.js';
import { CARE, CARE_TASKS, CRASH, KAPO, LANE, REGA, SPITAL_PAD, SPOTS, STOPS, onRoad, pullBand, queueOf, stepCare, stepCarry, stepKapo, stepPlace } from './missions-data-toeff.js';

// js/missions-toeff.js
// The runtime of the motorbike crash (js/missions-data-toeff.js has both missions and their rules).
//   the scene    the touring bike on its side with what it lost, the skid, the gravel; the rider, the friend, those who had
//                to stop and look on; the smoke that shows the wind
//   regaCrash    the player's own helicopter with a little wind, the rotor's wind over the grass; then on foot as one of the
//                crew, the care with the hands, the stretcher, the calls on the way back
//   kapoCrash    the patrol car (js/police-kit.js); the officer on foot with triangles and cones; the one lane seen from the
//                slope above, the cars (js/mission-cars.js), the emergency doctor, the Rega flown by script, the stretcher
// Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const P = CRASH.patient, DIR = { x: Math.sin(P.yaw), z: Math.cos(P.yaw) }; // (the feet lie along DIR)
/** A point beside the patient: `x` to their left, `z` towards the feet */
const by = (x, z) => ({ x: P.x + DIR.z * x + DIR.x * z, z: P.z - DIR.x * x + DIR.z * z });
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const stepId = (run) => run.def.objectives[Math.min(run.index, run.def.objectives.length - 1)].id;

// =====================================================================================================================
// The scene
function buildScene(run) {
  const cm = run.hooks.controllerManager, ground = (_o, x, z) => cm.getGroundHeight(x, z, 'person'), root = new THREE.Group();
  root.name = 'CrashScene';
  const bike = createTourer({ paint: 0xc8281e, steer: 0.5, broken: true });
  bike.rotation.set(0, CRASH.bike.yaw, -1.25, 'YXZ'); // (on its left side, on what is left of the cylinder and the grip)
  bike.position.set(CRASH.bike.x, ground(null, CRASH.bike.x, CRASH.bike.z) + 0.16, CRASH.bike.z);
  const second = createTourer({ paint: 0x24598f, dark: 0x1d2126 }), F = CRASH.friendBike;
  second.rotation.set(0, F.yaw, 0.14, 'YXZ'); second.position.set(F.x, ground(null, F.x, F.z) + 0.01, F.z);
  const helmet2 = createHelmet(0x24598f);
  helmet2.position.set(F.x, ground(null, F.x, F.z) + 1.03, F.z); helmet2.rotation.y = F.yaw + 0.5;
  root.add(bike, second, helmet2);
  // what lies about: the pannier, the mirror, splinters, the gravel the bend had collected
  const bits = [], put = (g, u, lat, y, ry = 0, rx = 0, rz = 0) => { const p = onRoad(u, lat); bits.push(g.rotateX(rx).rotateZ(rz).rotateY(ry + p.yaw).translate(p.x, ground(null, p.x, p.z) + y, p.z)); };
  put(boxAt(0.2, 0.33, 0.42, 0xc6cbd0, 0, 0, 0), 5.2, -3.4, 0.11, 0.7, 0, 1.5); put(boxAt(0.215, 0.05, 0.435, 0x2b2e33, 0, 0, 0), 5.6, -2.9, 0.03, 0.2);
  put(painted(new THREE.SphereGeometry(0.07, 10, 8).scale(1, 0.7, 0.4), 0x1b1d20), 8.4, -2.4, 0.04, 1); put(painted(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 8), 0x1b1d20), 2.4, -3.1, 0.02, 0.4, Math.PI / 2);
  for (let i = 0; i < 26; i++) { const u = 1.2 + hash(i) * 9; put(boxAt(0.03 + hash(i + 9) * 0.09, 0.012, 0.02 + hash(i + 19) * 0.06, [0xc8281e, 0x15171a, 0xe8b23a, 0xdfe6ea][i % 4], 0, 0, 0), u, -2.6 + (hash(i + 31) - 0.5) * 2.4, 0.015, hash(i + 5) * 6); }
  const stone = new THREE.DodecahedronGeometry(0.03, 0);
  for (let i = 0; i < (QUALITY.mobile ? 70 : 170); i++) { const u = 27 + (hash(i + 70) + hash(i + 170)) * 9 - 4; put(painted(stone.clone().scale(0.5 + hash(i) * 1.2, 0.5, 0.6 + hash(i + 3)), [0x8b8478, 0x9b9488, 0x77716a][i % 3]), u, -2.9 + (hash(i + 270) + hash(i + 90) - 1) * 1.7, 0.012, hash(i + 40) * 6); }
  const litter = new THREE.Mesh(mergeGeometries(bits), vertexMat({ roughness: 0.75 }));
  litter.castShadow = !QUALITY.mobile; litter.receiveShadow = true;
  // the skid: the tyre's dark mark, then the scratches of metal
  const strip = (from, to, l0, l1, w, hex, seed) => {
    const pos = [], idx = [], n = 22;
    for (let i = 0; i <= n; i++) { const k = i / n, u = from + (to - from) * k, l = l0 + (l1 - l0) * k + Math.sin(k * 5 + seed) * 0.07; for (const s of [-1, 1]) { const p = onRoad(u, l + s * w); pos.push(p.x, ground(null, p.x, p.z) + 0.035, p.z); } if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return painted(g, hex);
  };
  const S = CRASH.skid;
  const marks = new THREE.Mesh(mergeGeometries([strip(S.from, 12, S.lat0, -2.55, 0.07, 0x0a0a0b, 0), ...[0, 1, 2].map((i) => strip(13 - i, S.to, -2.5 + i * 0.16, S.lat1 - 0.3 + i * 0.3, 0.012, 0xb9b6ae, i))]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }));
  marks.renderOrder = 2;
  root.add(litter, marks);
  // the warm blanket
  const helmet = createHelmet(0xc8281e);
  root.add(helmet);
  run.group.add(root);
  return { root, ground, bike, helmet, helmetOff: () => { const h = CRASH.helmet; helmet.position.set(h.x, ground(null, h.x, h.z) + 0.13, h.z); helmet.rotation.set(0.3, 1.2, 0.9); } };
}

/** The rider on the ground (`k` 0) or on the stretcher (`k` 1), the friend beside them */
function posePatient(w, dt, { k = 0, bed = null, roll = 0, look = null }) {
  const f = w.patient;
  _a.set(P.x, w.scene.ground(null, P.x, P.z), P.z); _q.setFromAxisAngle(UP, P.yaw);
  if (bed && k > 0) { _b.set(0, 0.86, -0.06).applyQuaternion(bed.quaternion).add(bed.position); const e = ease(k); _a.lerp(_b, e); _a.y += 0.12 * Math.sin(Math.PI * e); _q.slerp(bed.quaternion, e); }
  f.strike(between(POSES.lie, POSES.bedRaised, ease(k)), _a.x, _a.y, _a.z, _q);
  const head = headAt(f, _c);
  const side = roll * 1.5; // (the head rolls in the hands)
  f.look(dt, look || _v.set(head.x + DIR.z * side, head.y + 1.4, head.z - DIR.x * side), look ? 0.7 : 0.9);
  return head;
}
/** A point of the head (in the bind pose) in the world */
function ofHead(f, out, x, y, z) { const a = f.rig.pose, o = B.HEAD * 8; return out.set(x, y, z).multiplyScalar(f.rig.s).applyQuaternion(_q2.set(a[o], a[o + 1], a[o + 2], a[o + 3])).add(_v.set(a[o + 4], a[o + 5], a[o + 6])); }
const headAt = (f, out) => ofHead(f, out, 0, 1.68, 0);
/** The helmet on somebody's head */
function wearHelmet(mesh, f) {
  ofHead(f, mesh.position, 0, 1.7, 0.0);
  mesh.quaternion.copy(_q2);
}
/** Kneeling at `at`, facing the patient's `z`, the hands on two points */
function kneelAt(f, dt, w, at, h1, h2, k = 1, pose = POSES.kneel) {
  const y = w.scene.ground(null, at.x, at.z), yaw = at.yaw ?? facing(at, P);
  f.step(dt, at.x, at.z, yaw, w.scene.ground);
  f.strike(pose, at.x, y, at.z, _q2.setFromAxisAngle(UP, yaw), { k, hold: h1 ? [h1, h2] : null });
}
/** A phone held up to film */
function filming(f, dt, w, at) {
  f.step(dt, f.x, f.z, facing(f, at), w.scene.ground);
  const y = w.scene.ground(null, f.x, f.z), s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  f.reach(1, _a.set(f.x + s * 0.34 - c * 0.08, y + 1.52 * f.rig.s, f.z + c * 0.34 + s * 0.08), _b.set(-c, -0.8, s), 1);
}
/** Arms crossed low, looking on */
function watching(f, dt, w, at) { f.step(dt, f.x, f.z, facing(f, at), w.scene.ground); f.look(dt, _v.set(at.x, w.scene.ground(null, at.x, at.z) + 0.6, at.z), 0.8); }

// --- The smoke in the wind
const SMOKE = onRoad(44, 11.5);
function smokeOn(w, dt, cam) {
  w.smokeT = (w.smokeT || 0) + dt * 16 * FX_SHARE;
  const y = w.scene.ground(null, SMOKE.x, SMOKE.z), W = REGA.wind, wx = -Math.sin(W.from) * W.speed, wz = -Math.cos(W.from) * W.speed;
  while (w.smokeT >= 1) { w.smokeT--; w.smoke.spawn({ x: SMOKE.x, y: y + 0.3, z: SMOKE.z, vx: wx * (0.8 + Math.random() * 0.4), vy: 0.9 + Math.random() * 0.8, vz: wz * (0.8 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.6, drag: 0.02, life: 5.5 + Math.random() * 3, size0: 0.5, size1: 4.6, alpha: 0.62, r: 0.95, g: 0.36, b: 0.08, kind: 'smoke' }); }
  w.smoke.update(dt, cam);
}
/** The rotor's wind over the ground, `agl` m up */
function downwash(w, dt, x, z, agl) {
  if (agl > 20) return;
  w.washT = (w.washT || 0) + dt * 60 * FX_SHARE * (1 - agl / 20);
  while (w.washT >= 1) { w.washT--; const a = Math.random() * 6.283, r = 4 + Math.random() * 4, v = 7 + Math.random() * 6, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, c = 0.36 + Math.random() * 0.16; w.smoke.spawn({ x: px, y: w.scene.ground(null, px, pz) + 0.25, z: pz, vx: Math.cos(a) * v, vy: 0.5 + Math.random(), vz: Math.sin(a) * v, drag: 1.4, life: 0.8 + Math.random() * 0.8, size0: 0.5, size1: 2.6, alpha: 0.24, r: c, g: c * 0.95, b: c * 0.75, kind: 'smoke' }); }
}
/** Cars standing in a line behind a place on the road; `n` of them */
function standing(dir, u, n, seed) {
  const s = dir === 'up' ? -1 : 1, kinds = ['sedan', 'suv', 'hatch', 'pv5camper', 'hatch', 'sedan'];
  let at = u; const out = [];
  for (let i = 0; i < n; i++) { const body = kinds[(i + seed) % kinds.length]; const p = onRoad(at + s * 2.4, dir === 'up' ? LANE : -LANE); out.push({ body, paint: PAINTS[(i * 5 + seed * 3) % PAINTS.length], x: p.x, z: p.z, yaw: p.yaw + (dir === 'up' ? 0 : Math.PI), blink: i === n - 1 ? 2 : 0, brake: i === 0 }); at += s * (6.6 + hash(i + seed) * 1.6); }
  return out;
}
function onGround(cm, c) { const s = Math.sin(c.yaw) * 1.9, k = Math.cos(c.yaw) * 1.9, y = cm.getGroundHeight(c.x, c.z, 'car'), f = cm.getGroundHeight(c.x + s, c.z + k, 'car'), b = cm.getGroundHeight(c.x - s, c.z - k, 'car'); c.y = Math.max(y, (f + b) / 2); c.pitch = -Math.atan2(f - b, 3.8); return c; }

// =====================================================================================================================
// The Rega
const regaCrash = {
  // (no ownControls: on a touch screen the stick holds the head and steers the stretcher)
  setup(run) {
    Object.assign(SPITAL_PAD, { x: PAD.x, z: PAD.z, r: PAD.r }); // (the pad as built, js/missions.js)
    const cm = run.hooks.controllerManager, few = fewer(), scene = buildScene(run), cast = new Cast(run, 9);
    const w = run.tf = {
      scene, cast, few, key: { hold: false }, btn: { hold: false }, t: 0, shake: new CameraShake(), blow: 0,
      me: cast.add({ model: chosenFigure(), outfit: 'regaCrew', seed: 0.3 }), doctor: cast.add({ model: few ? 'm02' : 'f04', outfit: 'regaCrew', seed: 0.7, female: !few }),
      patient: cast.add({ model: 'm04', outfit: 'biker', seed: 0.4 }), friend: cast.add({ model: few ? 'm04' : 'f02', outfit: 'biker2', seed: 0.55, female: !few }),
      officer: cast.add({ model: 'm02', outfit: 'kapoVis', seed: 0.62, tall: 1.02 }), looker: cast.add({ model: few ? 'm04' : 'f01', outfit: 'own', seed: 0.9, female: !few }), looker2: cast.add({ model: 'm02', outfit: 'own', seed: 0.15 }),
      nurse: cast.add({ model: few ? 'm02' : 'f01', outfit: 'nurse', seed: 0.11, female: !few }),
      stretcher: buildStretcher()
    };
    w.dressed = new Dressed(run, w.me, scene.ground);
    w.stretcher.group.visible = false; run.group.add(w.stretcher.group);
    w.smoke = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 150 : 330 }); w.smoke.mesh.renderOrder = 975; run.cleanups.push(() => w.smoke.dispose());
    w.pool = new CarPool(run, { kinds: { police: 1, sedan: 4, suv: 3, hatch: 4, pv5camper: 2 }, bodies: 12 });
    w.cars = [...standing('up', -40, few ? 3 : 5, 1), ...standing('down', 98, few ? 3 : 5, 2)];
    const shield = onRoad(-17, -1.6); w.cars.push({ body: 'police', x: shield.x, z: shield.z, yaw: shield.yaw - 0.75, blue: true });
    // the ring the rotor must stay out of
    w.ring = new THREE.Mesh(new THREE.RingGeometry(CRASH.wash - 0.7, CRASH.wash, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 }));
    w.ring.position.set(P.x, scene.ground(null, P.x, P.z), P.z); w.ring.renderOrder = 3; run.group.add(w.ring);
    drapeRing(w.ring, P.x, w.ring.position.y, P.z, 1, 0.35);
    w.hud = snowHud(run, { gauge: { label: 'Patient', green: [60, 100], max: 100 } });
    placeHud(); document.querySelector('.snw.pk-hud .snw-mult')?.remove();
    w.bar = handBar(run); w.toast = createToast(run); w.badges = new Badges(run);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space' || e.code === 'KeyE') w.key.hold = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key.hold = w.btn.hold = false; });
    run.actions([{ id: 'tf-hold', kind: 'hold', primary: true, label: () => (run.state?.game.care.task === 2 ? 'Lift!' : 'Pull steadily'), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => stepId(run) === 'care' && (run.state?.game.care.task ?? 0) > 0, run: (on) => { w.btn.hold = on; } },
      { kind: 'hint', kbd: ['A', 'D'], label: 'Hold still', when: () => stepId(run) === 'care' && run.state?.game.care.task === 0 },
      { kind: 'hint', kbd: ['W', 'A', 'D'], label: 'walk', when: () => stepId(run) === 'carry' }], { replace: () => live(run) && ['care', 'carry'].includes(stepId(run)) });
    run.cleanups.push(() => { cm.personDriver = null; });
  },
  reset(run) {
    const w = run.tf, cm = run.hooks.controllerManager;
    cm.personDriver = null; w.on = false; w.dressed.off(); w.key.hold = w.btn.hold = false; w.cam = null; w.placed = false; w.inside = false; w.blow = 0;
    w.stretcher.group.visible = false; w.smoke.clear(); w.bar.hide(); w.toast.hide(); w.badges.hide(); w.swapped = 0; w.left = false; w.splint = false;
    w.patient.wear({ splint: false }); w.doctor.wear({ pack: true }); w.me.wear({ pack: true });
    closeRoad(run, false, P);
  },
  teardown(run) { closeRoad(run, false, P); },
  key(run, e) {
    if (run.phase === 'intro' || !['care', 'carry'].includes(stepId(run))) return;
    if (e.code !== 'Space' && e.code !== 'KeyE' && e.code !== 'KeyF') return;
    if (e.code !== 'KeyF') run.tf.key.hold = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  update(run, ctx, dt, cm) {
    const w = run.tf, g = run.state.game, id = stepId(run), h = cm.entities.helicopter, on = live(run);
    if (ctx.mode === 'helicopter') {
      const gh = (x, z) => cm.getGroundHeight(x, z, 'person'), d = 3.2, near = Math.hypot(ctx.x - P.x, ctx.z - P.z) < 200;
      ctx.slope = near ? Math.atan(Math.hypot(gh(ctx.x + d, ctx.z) - gh(ctx.x - d, ctx.z), gh(ctx.x, ctx.z + d) - gh(ctx.x, ctx.z - d)) / (2 * d)) * 57.3 : 0;
      // a little wind near the ground of the valley: it drifts
      if (near && on && ctx.agl > 0.4 && ctx.agl < 60) { const k = REGA.wind.speed * 0.34 * dt * (0.7 + 0.5 * Math.sin(w.t * 0.8) * Math.sin(w.t * 0.37)); h.position.x -= Math.sin(REGA.wind.from) * k; h.position.z -= Math.cos(REGA.wind.from) * k; }
    }
    if (!on) return;
    closeRoad(run, Math.hypot(ctx.x - P.x, ctx.z - P.z) < 1500 && !w.left, P, 190, 260);
    if (id === 'reach' && ctx.mode === 'helicopter') { // out of the helicopter: on foot, the rucksack on the back
      if (!w.swapped) {
        w.swapped = 1; h.speed = h.verticalSpeed = 0;
        const yaw = facing(h.position, P), side = wrapPi(yaw - h.heading) > 0 ? 1 : -1, x = h.position.x + Math.cos(h.heading) * 2.6 * side, z = h.position.z - Math.sin(h.heading) * 2.6 * side;
        run.hooks.selectMode('person'); cm.teleportActiveTo(x, z, facing({ x, z }, P));
        w.dressed.start(x, z, facing({ x, z }, P)); w.doctor.place(x + Math.cos(yaw) * 1.3, z - Math.sin(yaw) * 1.3, yaw, w.scene.ground);
        run.vehiclePanel({ mode: 'person', label: 'Rega crew', speed: false });
        run.button('up', null); run.button('use', null);
        w.hud.flash('Run!', 'is-good', 1.4);
      }
    }
    if (id === 'care') {
      if (!w.on) { w.on = true; cm.personDriver = () => regaCrash.hold(run); run.hooks.actions?.notify(); }
      const c = g.care, k = cm.keys, was = c.task;
      if (run.phase === 'running') for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepCare(c, Math.min(left, 1 / 60), { x: num(k.right) - num(k.left), hold: w.key.hold || w.btn.hold });
      for (const e of c.events) regaCrash.careEvent(run, e);
      c.events.length = 0;
      if (was !== c.task) { w.key.hold = w.btn.hold = false; run.hooks.actions?.notify(); }
    }
    if (id === 'carry' && ctx.mode === 'person') regaCrash.carry(run, dt, cm);
    if (id === 'return' && ctx.mode === 'person') { // aboard, and off
      cm.personDriver = null; w.dressed.off(); w.on = false; w.left = true;
      const l = g.landed;
      run.hooks.selectMode('helicopter'); cm.teleportActiveTo(l.x, l.z, l.heading); h.heading = l.heading; h.position.y = Math.max(h.position.y, cm.getGroundHeight(l.x, l.z, 'person') + 0.25); h.speed = h.verticalSpeed = 0;
      run.lastPos.copy(h.position); run.vehiclePanel(null); closeRoad(run, false, P);
      w.hud.flash('Patient aboard: to the Spital, and gently!', 'is-gold', 2.6); chime(run);
    }
    for (const e of g.events) regaCrash.event(run, e);
    g.events.length = 0;
  },
  hold(run) { const p = run.hooks.controllerManager.entities.person, at = run.tf.stand; if (!at) return; p.position.set(at.x, run.tf.scene.ground(null, at.x, at.z), at.z); p.heading = at.yaw; p.speed = 0; p.verticalVel = 0; run.lastPos.copy(p.position); },
  carry(run, dt, cm) {
    const w = run.tf, g = run.state.game, p = cm.entities.person, k = cm.keys;
    if (!g.carry) {
      const from = { x: P.x + DIR.x * 1.3, z: P.z + DIR.z * 1.3 }; // (both hands on its head end, the feet ahead)
      g.carry = { v: 0, h: facing(from, g.landed), rough: 0, sway: 0, x: from.x, z: from.z };
      cm.personDriver = () => {}; w.k = 1; run.hooks.cameraSystem.orbitYawOffset = 0; run.hooks.actions?.notify();
      w.hud.flash('Off to the helicopter: brisk, but smooth', '', 2.4);
    }
    const c = g.carry;
    if (run.phase === 'running') stepCarry(c, dt, { go: num(k.forward) - 0.5 * num(k.backward), turn: num(k.left) - num(k.right) });
    c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
    p.position.set(c.x, w.scene.ground(null, c.x, c.z), c.z);
    cm.resolveHorizontalCollision?.(p.position, 0.48, null, p);
    c.x = p.position.x; c.z = p.position.z;
    p.heading = c.h; p.speed = c.v; p.verticalVel = 0;
    run.lastPos.copy(p.position);
    if (c.sway > 0.5) { g.patient = Math.max(0, g.patient - REGA.roughRate * 0.3 * c.sway * dt); if ((w.swayT = (w.swayT || 0) - dt) <= 0) { w.swayT = 2.2; w.hud.flash('It sways: slower!', 'is-bad', 1.1); } }
  },
  event(run, e) {
    const w = run.tf;
    if (e.kind === 'wash') { w.blow = 2.4; w.shake.kick(0.02, { seconds: 0.8 }); w.hud.flash('Too close! The rotor wind blows through the site  −100', 'is-bad', 2.4); run.audio?.thump?.(0.5); }
    else if (e.kind === 'landed') { const n = e.soft + e.wind + e.near; w.hud.flash(msg('Down! Touch {a} · wind {b} · distance {c}', 'Gelandet! Aufsetzen {a} · Wind {b} · Nähe {c}', { a: e.soft, b: e.wind, c: e.near }), n > 420 ? 'is-gold' : 'is-good', 3); chime(run); }
    else if (e.kind === 'call') { w.hud.flash('The doctor: get steady, please!', '', 2.2); tone(run, [[880, 0, 0.1], [880, 0.18, 0.1]], { level: 0.07 }); run.hooks.actions?.notify(); }
    else if (e.kind === 'now') tone(run, [[1175, 0, 0.16]], { level: 0.07 });
    else if (e.kind === 'called') { const good = e.q > 0.8; w.hud.flash(good ? msg('Calm as a church +{n}', 'Ruhig wie in der Kirche +{n}', { n: e.pts }) : msg('Too rough for the needle +{n}', 'Zu unruhig für die Nadel +{n}', { n: e.pts }), good ? 'is-gold' : 'is-bad', 1.8); chime(run, good); }
  },
  careEvent(run, e) {
    const w = run.tf;
    if (e.kind === 'slip') { w.hud.flash(e.task === 'helmet' ? 'The head slipped: hold against it!  −40' : e.task === 'splint' ? 'Too hard! That hurts  −40' : e.early ? 'Too early: on THREE  −40' : 'Too late: on THREE  −40', 'is-bad', 1.4); chime(run, false); }
    else if (e.kind === 'count') tone(run, [[e.n === 3 ? 990 : 660, 0, 0.12]], { level: 0.09 });
    else if (e.kind === 'task') { w.hud.flash(msg('{what|t} +{n}', '{what|t} +{n}', { what: e.task === 'helmet' ? 'The helmet is off' : e.task === 'splint' ? 'The splint sits' : 'And up!', n: e.pts }), e.pts >= 170 ? 'is-gold' : 'is-good', 1.7); chime(run); if (e.task === 'splint') w.splint = true; if (e.task === 'lift') w.liftT = 0; }
  },
  after(run, ctx, dt, cm) {
    const w = run.tf, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.toast.update(dt);
    const cam = ctx.camera, id = stepId(run), h = cm.entities.helicopter, near = cam.position.distanceTo(_a.set(P.x, w.scene.ground(null, P.x, P.z), P.z)) < 420;
    w.scene.root.visible = near; w.ring.visible = near && live(run) && (id === 'fly' || id === 'land');
    if (w.ring.visible) w.ring.material.opacity = 0.5 + 0.3 * Math.sin(w.t * 3);
    w.pool.draw(near ? w.cars.map((c) => (c.y === undefined ? onGround(cm, c) : c)) : [], dt);
    if (near && !w.left) smokeOn(w, dt, cam); else w.smoke.update(dt, cam);
    if (near && ctx.mode === 'helicopter') downwash(w, dt, ctx.x, ctx.z, ctx.agl);
    regaCrash.people(run, dt, cam, near, id, h);
    if (id === 'care' && live(run)) regaCrash.camera(run, cam, dt);
    if (g.call && ctx.mode === 'helicopter') { const c = g.call, r = clamp(g.unrest || 0, 0, 2) / 2; if (c.warn > 0) w.bar.show({ label: 'Get steady …', band: [0, 0.5], at: r, done: 1 - c.warn / REGA.warnS }); else w.bar.show({ label: 'Hold still!', band: [0, 0.5], at: r, done: c.calm / REGA.callS }); }
    else if (id !== 'care' || !live(run)) w.bar.hide();
    // where the wind comes from, over the smoke
    const S = id === 'land' && live(run) ? SMOKE : null;
    w.badges.show('wind', cam, S && { x: S.x, y: w.scene.ground(null, S.x, S.z) + 7, z: S.z }, { text: 'Wind: land against it', tone: 'warn', edge: Math.hypot(SMOKE.x - ctx.x, SMOKE.z - ctx.z), row: 1 });
    w.badges.show('patient', cam, id === 'land' && live(run) ? { x: P.x, y: w.scene.ground(null, P.x, P.z) + 3.4, z: P.z } : null, { text: 'Patient: 26 m clear', tone: 'stop', edge: Math.hypot(P.x - ctx.x, P.z - ctx.z) });
    w.hud.update(dt, { points: run.state.points, mult: 1, left: 0, load: g.patient });
    w.shake.apply(cam, dt);
  },
  camera(run, cam, dt) {
    const w = run.tf, c = run.state.game.care, foot = c.task === 1, C = w.cam || (w.cam = { p: cam.position.clone(), l: _c.set(P.x, w.scene.ground(null, P.x, P.z) + 0.8, P.z).clone() });
    const at = c.task === 0 ? by(2.35, 0.55) : foot ? by(2.5, -0.35) : by(-3.5, 0.4), look = c.task === 0 ? by(0, -0.62) : foot ? by(0.1, 0.55) : by(0.3, 0), y = w.scene.ground(null, P.x, P.z), k = 1 - Math.exp(-dt * 3.2);
    C.p.lerp(_a.set(at.x, y + (c.task === 2 ? 2.0 : 1.55), at.z), k); C.l.lerp(_b.set(look.x, y + (c.task === 2 ? 0.75 : 0.45), look.z), k);
    cam.position.copy(C.p); cam.lookAt(C.l);
    if (innerWidth < 1000 && cam.aspect > 1.2) { cam.rotateY(0.15); cam.rotateX(0.07); } // (a small screen: out from under the panels)
    cam.updateMatrixWorld();
    if (c.over) return w.bar.hide();
    const task = CARE_TASKS[c.task];
    if (task === 'helmet') w.bar.show({ label: 'Hold the head in the middle (A/D)', band: [0.5 - CARE.helmet.band / 2, 0.5 + CARE.helmet.band / 2], at: 0.5 - c.a / 2, done: c.done });
    else if (task === 'splint') { const b = pullBand(c.t); w.bar.show({ label: 'Pull: hold Space, let go to ease', band: [b - CARE.splint.half, b + CARE.splint.half], at: c.f, done: c.done }); }
    else w.bar.beats('Everyone lifts on THREE [Space]', c.wait > 0 ? 0 : clamp(Math.floor(c.t / CARE.lift.beat), 0, 3));
  },
  people(run, dt, cam, near, id, h) {
    const w = run.tf, g = run.state.game, { me, doctor, patient, friend, officer, looker, looker2, nurse } = w, gr = w.scene.ground, care = id === 'care' && live(run), carry = id === 'carry' && g.carry, c = g.care, gone = g.loaded;
    if (!w.placed) {
      w.placed = true; w.scene.helmetOff();
      const f = CRASH.friend, o = by(-1.9, 3.4), a = onRoad(-32, -5.6), b = onRoad(-33.4, -5.9);
      friend.place(f.x, f.z, facing(f, P), gr); officer.place(o.x, o.z, facing(o, SMOKE), gr); looker.place(a.x, a.z, facing(a, P), gr); looker2.place(b.x, b.z, facing(b, P), gr);
    }
    w.blow = Math.max(0, w.blow - dt);
    patient.shown = near && !gone; friend.shown = officer.shown = near; looker.shown = near; looker2.shown = near && !w.few;
    doctor.shown = near && !gone && !!w.swapped; nurse.shown = false;
    const S = w.stretcher.group; let k = 0, bed = null;
    // --- the crew
    if (id === 'reach' && w.swapped) {
      const p = w.dressed.step(dt), to = by(-0.72, -0.35);
      doctor.walk(dt, to.x, to.z, 6.6, facing(to, P), gr);
      if (Math.hypot(p.x - doctor.x, p.z - doctor.z) < 0.4) doctor.x += 0.02;
    } else if (care) {
      const T = c.task, head = headAt(patient, _c).clone(), y = gr(null, P.x, P.z);
      const spot = T === 0 ? { ...by(0, -1.32), yaw: P.yaw } : T === 1 ? { ...by(-0.12, 1.42), yaw: P.yaw + Math.PI } : { ...by(0, 1.42), yaw: P.yaw + Math.PI };
      const d = Math.hypot(spot.x - me.x, spot.z - me.z), arrived = d < 0.3;
      w.stand = { x: me.x, z: me.z, yaw: me.yaw }; me.shown = true;
      run.hooks.controllerManager.entities.person.mesh.visible = false;
      if (!arrived && (T !== 0 || c.t === 0)) me.walk(dt, spot.x, spot.z, 3.4, spot.yaw, gr);
      else if (T === 0) { const s = c.a * 0.09, h1 = by(0.13 - s, -0.74), h2 = by(-0.13 - s, -0.74); kneelAt(me, dt, w, spot, _a.set(h1.x, head.y - 0.02, h1.z), _b.set(h2.x, head.y - 0.02, h2.z), 1, POSES.tend); }
      else if (T === 1) { const pull = c.f * 0.12, h1 = by(-0.02, 0.92 + pull), h2 = by(-0.2, 0.9 + pull); kneelAt(me, dt, w, spot, _a.set(h1.x, y + 0.2, h1.z), _b.set(h2.x, y + 0.2, h2.z), 1, POSES.tend); }
      else { const h1 = by(0.2, 0.8), h2 = by(-0.2, 0.8); me.step(dt, spot.x, spot.z, spot.yaw, gr); me.strike(POSES.stoop, spot.x, y, spot.z, _q2.setFromAxisAngle(UP, spot.yaw), { hold: [_a.set(h2.x, y + 0.12, h2.z), _b.set(h1.x, y + 0.12, h1.z)] }); }
      me.look(dt, _v.set(P.x, y + 0.3, P.z), 0.6);
      // the doctor: the helmet, then the straps of the splint, then at the head
      const D = T === 0 ? by(-0.72, -0.55) : T === 1 ? by(-0.78, 0.45) : by(0, -1.35), dd = Math.hypot(D.x - doctor.x, D.z - doctor.z);
      if (dd > 0.3) doctor.walk(dt, D.x, D.z, 3, facing(D, P), gr);
      else if (T === 0) { const off = ease(c.done) * 0.24, h1 = by(0.08, -0.72 - off), h2 = by(-0.17, -0.7 - off); kneelAt(doctor, dt, w, { ...D, yaw: facing(D, by(0, -0.6)) }, _a.set(h1.x, head.y + 0.1, h1.z), _b.set(h2.x, head.y + 0.05, h2.z), 1); }
      else if (T === 1) { const j = Math.sin(w.t * 5) * 0.03, h1 = by(-0.05, 0.42 + j), h2 = by(-0.22, 0.62 - j); kneelAt(doctor, dt, w, { ...D, yaw: facing(D, by(-0.1, 0.5)) }, _a.set(h1.x, y + 0.24, h1.z), _b.set(h2.x, y + 0.24, h2.z), 1); }
      else { const yaw = P.yaw, h1 = by(0.2, -0.55), h2 = by(-0.2, -0.55); doctor.step(dt, D.x, D.z, yaw, gr); doctor.strike(POSES.stoop, D.x, y, D.z, _q2.setFromAxisAngle(UP, yaw), { hold: [_a.set(h1.x, y + 0.14, h1.z), _b.set(h2.x, y + 0.14, h2.z)] }); }
      doctor.look(dt, _v.set(P.x - DIR.x * 0.5, y + 0.3, P.z - DIR.z * 0.5), 0.8);
      S.visible = false;
      if (T === 2) { const q = by(0.95, 0.05); S.visible = true; S.position.set(q.x, gr(null, q.x, q.z), q.z); S.quaternion.setFromAxisAngle(UP, P.yaw); w.stretcher.set(9, 0, 0); S.updateMatrixWorld(true); }
    } else if (carry) {
      // the stretcher between us: the feet ahead, the doctor leads
      const C = g.carry, sx = Math.sin(C.h), cz = Math.cos(C.h), L = 1.56, sway = C.sway * 0.05 * Math.sin(w.t * 9);
      w.liftT = Math.min(1, (w.liftT || 0) + dt / 0.9); k = w.liftT;
      const x = C.x + sx * L, z = C.z + cz * L;
      S.visible = true; S.position.set(x, gr(null, x, z) + 0.01, z);
      const front = gr(null, x + sx, z + cz), back = gr(null, x - sx, z - cz);
      S.quaternion.setFromEuler(_e.set(-Math.atan2(front - back, 2), C.h, sway)); w.stretcher.set(9, 0, ramp(k, 0.75, 1)); S.updateMatrixWorld(true); bed = S;
      const p = w.dressed.on ? w.dressed.step(dt) : me, dx = x + sx * 1.5, dz = z + cz * 1.5;
      doctor.step(dt, doctor.x + (dx - doctor.x) * Math.min(1, dt * 8), doctor.z + (dz - doctor.z) * Math.min(1, dt * 8), C.h, gr);
      const grip = (e, s, out) => out.set(0.21 * s, 0.95, 1.1 * e).applyQuaternion(S.quaternion).add(S.position);
      p.reach(0, grip(-1, 1, _a), _b.set(-sx, -0.5, -cz), 1); p.reach(1, grip(-1, -1, _a), _b.set(-sx, -0.5, -cz), 1);
      doctor.reach(0, grip(1, 1, _a), _b.set(-sx, -0.5, -cz), 1); doctor.reach(1, grip(1, -1, _a), _b.set(-sx, -0.5, -cz), 1);
      p.look(dt, _v.copy(S.position).setY(S.position.y + 1), 0.5);
    } else if (!carry) S.visible = false;
    if (id === 'land' || id === 'fly') me.shown = false;
    if (id !== 'care' && !carry && !(id === 'reach' && w.swapped)) { me.shown = false; }
    // --- the patient and the helmet
    if (patient.shown) {
      patient.wear({ splint: w.splint || (care && c.task === 1 && c.done > 0.35) });
      posePatient(w, dt, { k, bed, roll: care && c.task === 0 ? c.a : 0, look: care && c.task > 0 ? _v.set(doctor.x, w.scene.ground(null, P.x, P.z) + 1.1, doctor.z).clone() : null });
      if (c.task === 0) { wearHelmet(w.scene.helmet, patient); if (care) { const off = ease(clamp(c.done * 1.15 - 0.15, 0, 1)) * 0.2; w.scene.helmet.position.x -= DIR.x * off; w.scene.helmet.position.z -= DIR.z * off; } } else { const q = by(-1.25, -1.0); w.scene.helmet.position.set(q.x, gr(null, q.x, q.z) + 0.13, q.z); w.scene.helmet.rotation.set(0, 1.4, 0); }
    } else if (gone) { const q = by(-1.25, -1.0); w.scene.helmet.position.set(q.x, gr(null, q.x, q.z) + 0.13, q.z); w.scene.helmet.rotation.set(0, 1.4, 0); }
    // --- the friend: a hand on the shoulder until the crew comes; the officer guides the helicopter in with both arms up (Y: yes, we need help)
    if (friend.shown) {
      const wait = ['fly', 'land', 'reach'].includes(id), F = by(0.72, -0.35);
      if (wait) { const y = gr(null, P.x, P.z), h1 = by(0.2, -0.42), h2 = by(0.16, -0.1); kneelAt(friend, dt, w, { ...F, yaw: facing(F, by(0, -0.3)) }, _a.set(h1.x, y + 0.26, h1.z), _b.set(h2.x, y + 0.24, h2.z), 1); friend.look(dt, ctxLook(h, w), 0.6); }
      else { const to = by(1.7, -2.3); friend.walk(dt, to.x, to.z, 1.6, facing(to, gone ? h.position : P), gr); friend.look(dt, gone ? _v.copy(h.position) : _v.set(P.x, gr(null, P.x, P.z) + 0.5, P.z), 0.8); if (gone && w.t % 12 < 6) { const y = gr(null, friend.x, friend.z); friend.reach(1, waveTarget(_a, friend, y, w.t), waveElbow(_b, friend), 1); } }
      const up = id === 'fly' || id === 'land', oy = gr(null, officer.x, officer.z), yaw = facing(officer, h.position);
      officer.step(dt, officer.x, officer.z, up ? yaw : facing(officer, P), gr);
      if (up) { const s = Math.sin(officer.yaw), cc = Math.cos(officer.yaw); for (const i of [0, 1]) { const sd = i ? -1 : 1; officer.reach(i, _a.set(officer.x + cc * sd * 0.42, oy + 1.98 + 0.03 * Math.sin(w.t * 2), officer.z - s * sd * 0.42), _b.set(cc * sd, -0.2, -s * sd), 1); } }
      officer.look(dt, _v.copy(h.position), up ? 0.9 : 0);
      filming(looker, dt, w, up ? h.position : P); if (looker2.shown) watching(looker2, dt, w, P);
      if (w.blow > 0) for (const f of [friend, looker]) f.reach(0, _a.set(f.x + Math.sin(f.yaw) * 0.25, gr(null, f.x, f.z) + (f === friend ? 1.05 : 1.62), f.z + Math.cos(f.yaw) * 0.25), _b.set(Math.cos(f.yaw), -0.3, -Math.sin(f.yaw)), 1);
    }
    // --- on the roof of the Spital: somebody waits at the edge of the pad
    if (gone && cam.position.distanceTo(_a.set(SPITAL_PAD.x, cam.position.y, SPITAL_PAD.z)) < 260) {
      const at = { x: SPITAL_PAD.x + 8.2, z: SPITAL_PAD.z + 2.5 }, y = run.hooks.controllerManager.getGroundHeight(at.x, at.z, 'helicopter'), roof = () => Math.max(y, run.padY ?? y);
      if (!w.waits) { w.waits = true; nurse.place(at.x, at.z, facing(at, SPITAL_PAD), roof); }
      nurse.shown = Number.isFinite(y); nurse.step(dt, at.x, at.z, facing(at, h.position), roof); nurse.look(dt, _v.copy(h.position), 0.8);
    }
    w.cast.flush();
  }
};
const _look = new THREE.Vector3();
const ctxLook = (h, w) => (_look.copy(h.position), w.t % 7 < 3 ? _look : _look.set(P.x, w.scene.ground(null, P.x, P.z) + 0.4, P.z));

// =====================================================================================================================
// The patrol
const LZ = onRoad(56, 18); // (the meadow south of the road where the Rega comes down)
const STAND = onRoad(3.5, 0.5);
const kapoCrash = {
  ownControls: (run) => live(run) && stepId(run) === 'traffic',
  setup(run) {
    const cm = run.hooks.controllerManager, few = fewer(), scene = buildScene(run), cast = new Cast(run, 8);
    patrolCockpit(run);
    const w = run.kc = {
      scene, cast, few, t: 0, press: { up: false, down: false, whistle: false }, cam: null, shake: new CameraShake(),
      me: cast.add({ model: chosenFigure(), outfit: 'kapoVis', seed: 0.3 }), patient: cast.add({ model: 'm04', outfit: 'biker', seed: 0.4 }), friend: cast.add({ model: few ? 'm04' : 'f02', outfit: 'biker2', seed: 0.55, female: !few }),
      doctor: cast.add({ model: few ? 'm02' : 'f04', outfit: 'medic', seed: 0.7, female: !few }), medic: cast.add({ model: 'm02', outfit: 'medic', seed: 0.21, tall: 1.02 }),
      looker: cast.add({ model: few ? 'm04' : 'f01', outfit: 'own', seed: 0.9, female: !few }), stretcher: buildStretcher()
    };
    w.dressed = new Dressed(run, w.me, scene.ground);
    w.stretcher.group.visible = false; run.group.add(w.stretcher.group);
    w.smoke = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 90 : 200 }); w.smoke.mesh.renderOrder = 975; run.cleanups.push(() => w.smoke.dispose());
    w.pool = new CarPool(run, { kinds: { sedan: 7, hatch: 7, suv: 6, pv5: 4, pv5camper: 4, doctor: 1 }, bodies: 22 });
    // triangles and cones: the ones that stand, the ghosts of those to come, the one in the hand
    const tri = mergeGeometries(triangleParts()), cone = mergeGeometries(coneParts()), ghost = new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.4, depthWrite: false });
    w.spots = SPOTS.map((s) => {
      const geo = s.kind === 'cone' ? cone : tri, y = scene.ground(null, s.x, s.z), yaw = onRoad(s.u).yaw + (s.side === 'up' ? Math.PI : 0);
      const real = new THREE.Mesh(geo, w.spotMat ??= vertexMat({ side: THREE.DoubleSide })), soft = new THREE.Mesh(geo, ghost), ring = new THREE.Mesh(w.ringGeo ??= new THREE.RingGeometry(0.75, 0.9, 36).rotateX(-Math.PI / 2), ghost);
      for (const m of [real, soft, ring]) { m.position.set(s.x, y + (m === ring ? 0.05 : 0.01), s.z); m.rotation.y = yaw; run.group.add(m); }
      real.castShadow = true;
      return { real, soft, ring };
    });
    w.held = { cone: new THREE.Mesh(cone, w.spotMat), triangle: new THREE.Mesh(tri, w.spotMat) };
    for (const m of Object.values(w.held)) { m.visible = false; m.castShadow = true; run.group.add(m); }
    w.ghost = ghost;
    w.rega = createScriptedRega(); run.group.add(run.storage(w.rega));
    w.hud = snowHud(run); placeHud(); w.toast = createToast(run); w.badges = new Badges(run);
    run.blueLight = true;
    run.actions([
      blueAction(run, () => run.index < 2),
      { id: 'kc-up', primary: true, label: () => (run.state?.game.go.up ? 'Stop Davos' : 'Davos: go'), icon: 'i-hand', keys: ['KeyA'], kbd: ['A'], keyboard: false, pad: 'x', when: () => stepId(run) === 'traffic', state: () => !!run.state?.game.go.up, run: () => { w.press.up = true; } },
      { id: 'kc-whistle', primary: true, label: 'Whistle', icon: 'i-sound', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => stepId(run) === 'traffic', run: () => { w.press.whistle = true; } },
      { id: 'kc-down', primary: true, label: () => (run.state?.game.go.down ? 'Stop the pass' : 'Pass: go'), icon: 'i-hand', keys: ['KeyD'], kbd: ['D'], keyboard: false, pad: 'b', when: () => stepId(run) === 'traffic', state: () => !!run.state?.game.go.down, run: () => { w.press.down = true; } }
    ], { replace: false });
    run.cleanups.push(() => { cm.personDriver = null; });
  },
  reset(run) {
    const w = run.kc, cm = run.hooks.controllerManager;
    cm.personDriver = null; w.dressed.off(); w.cam = null; w.placed = false; w.swapped = false; w.shut = false; w.regaT = 0; w.rega.visible = false; w.stretcher.group.visible = false; w.patient.wear({ splint: false }); w.outT = 0;
    w.press.up = w.press.down = w.press.whistle = false; w.smoke.clear(); w.badges.hide(); w.toast.hide(); w.honkT = 0; w.arm = { up: 0, down: 0 };
    run.blueLight = true; closeRoad(run, false, P); releaseRoom(run);
    run.vehicle.blue = true; run.vehicle.work = false;
  },
  teardown(run) { run.audio.siren(false); closeRoad(run, false, P); releaseRoom(run); },
  key(run, e) {
    const w = run.kc;
    if (run.phase === 'intro' || !live(run)) return;
    if (run.index < 2 && blueKey(run, e)) return;
    if (stepId(run) !== 'traffic') { if (e.code === 'KeyF' && run.index >= 2) { e.preventDefault?.(); e.stopImmediatePropagation?.(); } return; }
    const k = { KeyA: 'up', ArrowLeft: 'up', KeyD: 'down', ArrowRight: 'down', Space: 'whistle' }[e.code];
    if (!k && e.code !== 'KeyF') return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (k && !e.repeat) w.press[k] = true;
  },
  update(run, ctx, dt, cm) {
    const w = run.kc, st = run.state, g = st.game, v = run.vehicle, car = cm.entities.car, id = stepId(run), driving = live(run) && ctx.mode === 'car';
    st.blue = !!run.blueLight; v.blue = st.blue;
    run.audio.siren(driving && st.blue && id === 'drive');
    if (driving && run.phase === 'running') {
      const h = car.heading, sp = car.speed || 0;
      if (stepKnock(st, Math.sin(h) * sp + (car.vx || 0), Math.cos(h) * sp + (car.vz || 0), dt)) { w.toast.show(msg('Collision! −{n}', 'Kollision! −{n}', { n: 40 }), '#ff8f80', 1.8); run.audio?.thump?.(0.6); }
    } else if (run.phase !== 'running') st.ride.has = false;
    if (driving && st.blue) { makeRoom(run, [{ x: car.position.x, z: car.position.z, heading: car.heading }], dt); w.room = true; } else if (w.room) { w.room = false; releaseRoom(run); }
    if (!live(run)) return;
    const near = Math.hypot(ctx.x - P.x, ctx.z - P.z);
    if (near < 520) { w.shut = true; closeRoad(run, true, P, 260, 330); }
    if (id === 'signs' && !w.swapped) { // out of the car
      w.swapped = true; g.on = true; car.speed = 0; car.vx = car.vz = 0; w.parked = { x: car.position.x, z: car.position.z, heading: car.heading };
      run.hooks.selectMode('person'); w.getOut = 2;
      cm.teleportActiveTo(car.position.x + Math.cos(car.heading) * 2.4, car.position.z - Math.sin(car.heading) * 2.4, car.heading);
      { const p = cm.entities.person; w.dressed.start(p.position.x, p.position.z, p.heading); }
      run.vehiclePanel({ mode: 'person', label: 'Kantonspolizei', speed: false }); run.button('use', null); run.button('up', null);
      w.hud.flash('Out, and secure the site!', '', 1.8);
      return;
    }
    if (w.getOut > 0 && ctx.mode === 'person') { if (--w.getOut === 0) { const p = cm.entities.person; w.dressed.start(p.position.x, p.position.z, p.heading); run.hooks.cameraSystem.resetForTeleport?.(); } }
    const dts = Math.min(dt, 0.1);
    if (run.phase !== 'running') return;
    const inp = { ...w.press }; w.press.up = w.press.down = w.press.whistle = false;
    if (inp.whistle) whistle(run);
    if (id === 'traffic' && !g.work) { g.work = true; run.hooks.actions?.notify(); cm.personDriver = () => { const p = cm.entities.person; p.speed = 0; }; w.hud.flash('One lane for two directions: you decide who drives', '', 2.6); }
    for (let left = dts; left > 1e-6; left -= 1 / 60) { stepKapo(g, Math.min(left, 1 / 60), inp); inp.up = inp.down = inp.whistle = false; }
    if (id === 'signs' && ctx.mode === 'person') stepPlace(g, dts, ctx);
    for (const e of g.events) kapoCrash.event(run, e);
    g.events.length = 0;
  },
  event(run, e) {
    const w = run.kc, H = w.hud, n = (v) => ({ n: v });
    if (e.kind === 'shield') { H.flash(msg('Well placed: the car is the shield +{n}', 'Gut gestellt: Der Wagen ist der Schild +{n}', n(e.pts)), e.pts > 150 ? 'is-gold' : 'is-good', 2); chime(run); }
    else if (e.kind === 'placed') { H.flash(e.what === 'triangle' ? msg('The triangle stands +{n}', 'Das Dreieck steht +{n}', n(20)) : '+20', 'is-good', 0.9); tone(run, [[520, 0, 0.06], [390, 0.05, 0.08]], { level: 0.08 }); }
    else if (e.kind === 'set') { H.flash(msg('Site secured +{n}', 'Unfallstelle gesichert +{n}', n(e.pts)), 'is-gold', 2.2); chime(run); }
    else if (e.kind === 'screech') { H.flash(e.dir === 'up' ? 'Emergency stop at the blind bend!  −50' : 'Emergency stop from the pass!  −50', 'is-bad', 1.7); tone(run, [[1250, 0, 0.7, 900], [1190, 0.03, 0.7, 860]], { type: 'sawtooth', level: 0.03 }); w.shake.kick(0.012, { seconds: 0.4 }); }
    else if (e.kind === 'pass') { if (e.up) { H.flash(msg('It flows! x{n}', 'Es fliesst! x{n}', n(run.state.game.mult)), 'is-gold', 1.1); chime(run); } }
    else if (e.kind === 'honk') { honk(run); H.flash(e.dir === 'up' ? 'Davos has waited too long  −15' : 'The pass has waited too long  −15', 'is-bad', 1.3); }
    else if (e.kind === 'standoff') { honk(run); H.flash('Nose to nose! One side backs out  −90', 'is-bad', 2.2); run.audio?.thump?.(0.4); }
    else if (e.kind === 'long') H.flash('The queue stands in the blind bend  −60', 'is-bad', 2);
    else if (e.kind === 'doctor') { H.flash('The emergency doctor is coming up from Davos', '', 2.4); tone(run, [[466, 0, 0.3], [622, 0.3, 0.3], [466, 0.6, 0.3], [622, 0.9, 0.3]], { type: 'sawtooth', level: 0.03 }); }
    else if (e.kind === 'doctorThere') { H.flash(msg('The emergency doctor is there +{n}', 'Die Notärztin ist da +{n}', n(e.pts)), e.pts > 140 ? 'is-gold' : 'is-good', 2); chime(run); w.outT = 0.01; }
    else if (e.kind === 'film') tone(run, [[740, 0, 0.08], [740, 0.14, 0.08]], { level: 0.06 });
    else if (e.kind === 'whistled') H.flash(msg('Drive on, please! +{n}', 'Weiterfahren, bitte! +{n}', n(e.pts)), 'is-good', 1.2);
    else if (e.kind === 'regaWarn') { H.flash('Rega in 14 seconds: prepare to shut both sides', '', 3); tone(run, [[880, 0, 0.1], [880, 0.18, 0.1]], { level: 0.07 }); }
    else if (e.kind === 'regaDown') H.flash('The Rega is down', '', 1.4);
    else if (e.kind === 'regaCross') H.flash('The stretcher crosses: everybody waits', '', 2);
    else if (e.kind === 'regaOver') { H.flash(msg('Across safely +{n}', 'Sicher drüben +{n}', n(e.pts)), e.pts > 200 ? 'is-gold' : 'is-good', 2); chime(run); }
    else if (e.kind === 'danger') { H.flash('A car in the stretcher\'s way!  −150', 'is-bad', 2.4); honk(run); w.shake.kick(0.02, { seconds: 0.5 }); }
    else if (e.kind === 'done') { H.flash('The road is open again!', 'is-gold', 3); chime(run); }
  },
  after(run, ctx, dt, cm) {
    const w = run.kc, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.toast.update(dt);
    const cam = ctx.camera, id = stepId(run), near = cam.position.distanceTo(_a.set(P.x, w.scene.ground(null, P.x, P.z), P.z)) < 420, traffic = id === 'traffic';
    w.scene.root.visible = near;
    if (traffic && ctx.mode === 'person') kapoCrash.camera(run, cam, dt);
    kapoCrash.cars(run, dt, cm, near);
    kapoCrash.regaFlight(run, dt);
    kapoCrash.people(run, dt, cam, near, id);
    // what is still to be set out
    w.ghost.opacity = 0.32 + 0.16 * Math.sin(w.t * 5);
    w.spots.forEach((m, i) => { m.real.visible = near && g.placed[i]; m.soft.visible = m.ring.visible = near && id === 'signs' && !g.placed[i] && live(run); });
    if (id === 'signs' && live(run)) for (const side of ['up', 'down']) { const s = SPOTS.find((q) => q.kind === 'triangle' && q.side === side), i = SPOTS.indexOf(s); w.badges.show(`tri-${side}`, cam, g.placed[i] ? null : { x: s.x, y: w.scene.ground(null, s.x, s.z) + 1.7, z: s.z }, { text: side === 'up' ? 'Triangle: Davos side' : 'Triangle: pass side', tone: 'warn', edge: Math.hypot(s.x - ctx.x, s.z - ctx.z), row: side === 'up' ? 0 : 1 }); }
    else { w.badges.show('tri-up', cam, null); w.badges.show('tri-down', cam, null); }
    // both sides: go or stop, how many wait, how long still
    for (const side of ['up', 'down']) {
      const at = onRoad(STOPS[side] + (side === 'up' ? -1 : 1), side === 'up' ? 5.2 : -5.2), go = g.go[side], n = queueOf(g, side), first = g.cars.filter((c) => c.dir === side && c.wait > 0 && !c.counted).reduce((m, c) => Math.max(m, c.wait), 0);
      w.badges.show(side, cam, traffic && live(run) ? { x: at.x, y: w.scene.ground(null, at.x, at.z) + 3.4, z: at.z } : null, { key: side === 'up' ? 'A' : 'D', big: String(n), text: side === 'up' ? (go ? 'Davos: go' : 'Davos: stop') : go ? 'Pass: go' : 'Pass: stop', tone: go ? 'go' : 'stop', share: n && !go ? 1 - first / KAPO.patience : null, pulse: !go && first > KAPO.patience * 0.7, left: 0.36 }, () => { w.press[side] = true; });
    }
    const F = g.film, fp = F && onRoad(F.u, F.lat);
    w.badges.show('film', cam, fp && live(run) ? { x: fp.x, y: w.scene.ground(null, fp.x, fp.z) + 2.4, z: fp.z } : null, { key: 'Space', text: 'films instead of driving on', tone: 'warn', pulse: true }, () => { w.press.whistle = true; });
    const D = g.doctor, dp = D && !D.there && onRoad(D.u, -LANE);
    w.badges.show('doctor', cam, dp && traffic && live(run) ? { x: dp.x, y: w.scene.ground(null, dp.x, dp.z) + 2.9, z: dp.z } : null, { text: 'Emergency doctor', tone: 'blue', pulse: D && D.held > 0 });
    w.hud.update(dt, { points: Math.max(0, run.def.score(run.state)), mult: g.mult, left: (g.streak % KAPO.streakStep) / KAPO.streakStep });
    w.smoke.update(dt, cam); w.shake.apply(cam, dt);
  },
  /** From the slope of the valley over the whole site, the car park behind: the officer stays in the middle, a drag swings it a little */
  camera(run, cam, dt) {
    const w = run.kc, g = run.state.game, cs = run.hooks.cameraSystem, wide = cam.aspect, small = innerWidth < 1000 && wide > 1.2, rega = g.rega !== 'none' && (g.rega !== 'inbound' || g.t > KAPO.rega.lands - 9) && !(g.rega === 'gone' && g.t > (g.leaveT || 0) + 7);
    w.pan = (w.pan || 0) + ((rega ? 1 : 0) - (w.pan || 0)) * (1 - Math.exp(-dt * 0.9)); // (it swings over to the meadow while the helicopter is there)
    const far = clamp(62 / Math.max(1, wide * 0.92), 34, 60) * (1 + 0.55 * w.pan) * (small ? 1.12 : 1), mid = 4 + 23 * w.pan - (small ? 13 : 0), // (on a small screen the panels lie over the left: the site stands to the right of them)
      yaw = clamp(cs.orbitYawOffset || 0, -0.7, 0.7), at = onRoad(mid - Math.sin(yaw) * 30, far * Math.cos(yaw) * 0.86), look = onRoad(mid, -7), y = w.scene.ground(null, P.x, P.z);
    const C = w.cam || (w.cam = { p: cam.position.clone(), l: _c.set(P.x, y + 1.5, P.z).clone() }), k = 1 - Math.exp(-dt * 1.7);
    C.p.lerp(_a.set(at.x, y + far * 0.4, at.z), k); C.l.lerp(_b.set(look.x, y - 1, look.z), k);
    C.p.y = Math.max(C.p.y, w.scene.ground(null, C.p.x, C.p.z) + 2);
    cam.position.copy(C.p); cam.lookAt(C.l); cam.updateMatrixWorld();
  },
  cars(run, dt, cm, near) {
    const w = run.kc, g = run.state.game, list = [];
    if (near) {
      for (const c of g.cars) {
        const p = onRoad(c.u, c.lat), s = c.dir === 'up' ? 1 : -1, drift = (c.lat - (c.px ?? c.lat)) / Math.max(1e-3, Math.abs(c.u - (c.pu ?? c.u - s)));
        c.px = c.lat; c.pu = c.u; c.tilt = (c.tilt || 0) + (clamp(drift, -0.35, 0.35) - (c.tilt || 0)) * Math.min(1, dt * 6);
        c.dip = (c.dip || 0) + (clamp(((c.pv ?? c.v) - c.v) / Math.max(dt, 1e-3) * 0.006, -0.03, 0.05) - (c.dip || 0)) * Math.min(1, dt * 7); c.pv = c.v;
        const o = onGround(cm, { body: c.body, paint: PAINTS[c.paint], x: p.x, z: p.z, yaw: p.yaw + (s > 0 ? 0 : Math.PI) - c.tilt * 0.9, speed: c.back ? 0 : c.v, brake: c.v < 0.4 || c.dip > 0.01, blink: c.hard && c.v < 2 ? 2 : c.dir === 'down' && c.u < 34 && c.u > 18 ? -1 : c.dir === 'down' && c.u < -14 && c.u > -26 ? 1 : 0 });
        o.pitch += c.dip; list.push(o);
      }
      if (g.doctor) { const D = g.doctor, stop = D.there, pull = ramp(D.u, -30, -14), p = onRoad(D.u, -LANE * 1.1 * pull + -LANE * (1 - pull) * (D.u < STOPS.up - 2 ? 1 : 0) ), o = onGround(cm, { body: 'doctor', paint: 0xf2d500, x: p.x, z: p.z, yaw: p.yaw, speed: D.v, brake: D.v < 1, blue: true }); void stop; list.push(o); w.docCar = o; }
    }
    w.pool.draw(list, dt);
  },
  regaFlight(run, dt) {
    const w = run.kc, g = run.state.game, m = w.rega, R = KAPO.rega, y0 = w.scene.ground(null, LZ.x, LZ.z) + 1.2;
    const show = g.rega !== 'none' && !(g.rega === 'gone' && g.t > (g.leaveT || 0) + 14);
    m.visible = show; if (!show) return;
    m.userData.rotor.rotation.y += dt * 28; m.userData.tail.rotation.x += dt * 60;
    if (g.rega === 'inbound') {
      const k = clamp((g.t - R.warn) / (R.lands - R.warn), 0, 1), left = (1 - k) ** 1.6, x = LZ.x - Math.sin(1.35) * left * 620, z = LZ.z - Math.cos(1.35) * left * 620 + left * 60, y = y0 + Math.min(70, 5.5 * (1 - k) * 14) * ease(left * 3);
      m.rotation.set(0.12 * Math.min(1, left * 6) - 0.13 * ease(ramp(k, 0.55, 0.8)) * (1 - ease(ramp(k, 0.86, 0.98))), Math.atan2(LZ.x - x || 0.9, LZ.z - z || 0.2), 0, 'YXZ'); if (left < 0.02) m.rotation.y = 1.35; m.position.set(x, y, z);
      if (y - y0 < 18) downwash(w, dt, x, z, y - y0);
    } else if (g.rega === 'gone') {
      const k = g.t - g.leaveT + (g.done ? (w.regaT += dt) : 0), up = k * 5.5 + k * k * 0.5, go = Math.max(0, k - 2) ** 2 * 3.4; m.position.set(LZ.x - Math.sin(1.05) * go, y0 + up, LZ.z - Math.cos(1.05) * go); m.rotation.set(0.16 * ramp(k, 2, 4), 1.35 + (1.05 + Math.PI - 1.35) * ease(ramp(k, 0.8, 3.2)), 0, 'YXZ'); if (up < 16) downwash(w, dt, LZ.x, LZ.z, up);
    } else { // (as the meadow lies)
      const s = Math.sin(1.35), c = Math.cos(1.35), G = (f, r) => w.scene.ground(null, LZ.x + s * f + c * r, LZ.z + c * f - s * r);
      m.position.set(LZ.x, y0 + 0.1, LZ.z); m.rotation.set(-Math.atan2(G(1.6, 0) - G(-1.6, 0), 3.2), 1.35, Math.atan2(G(0, 1.1) - G(0, -1.1), 2.2), 'YXZ');
    }
    m.updateMatrixWorld(true);
  },
  people(run, dt, cam, near, id) {
    const w = run.kc, g = run.state.game, { me, patient, friend, doctor, medic, looker } = w, gr = w.scene.ground, S = w.stretcher.group, y = gr(null, P.x, P.z);
    if (!w.placed) { w.placed = true; w.scene.helmetOff(); const f = by(0.72, -0.35), l = onRoad(-13, -5.7); friend.place(f.x, f.z, facing(f, P), gr); looker.place(l.x, l.z, facing(l, P), gr); }
    const loaded = g.rega === 'loaded' && w.away, gone = g.rega === 'gone';
    patient.shown = near && !gone && !loaded; friend.shown = looker.shown = near; doctor.shown = medic.shown = near && w.outT > 0 && !gone;
    let k = 0, bed = null; S.visible = false;
    // --- the emergency doctor and her colleague: out of the car, to the patient, the stretcher, across the road, along the verge to the helicopter
    if (w.outT > 0) {
      w.outT += dt;
      const T = g.t, R = KAPO.rega, dc = onRoad(KAPO.doctor.stop, -LANE), Dp = by(-0.72, -0.4), Mp = by(-0.62, 0.55);
      if (w.outT < 0.1) { doctor.place(dc.x + 1.4, dc.z - 1.2, 0, gr); medic.place(dc.x - 1.2, dc.z - 1.4, 0, gr); doctor.wear({ pack: true }); medic.wear({ pack: false }); }
      const lift = ramp(T, R.warn + 3, R.warn + 5.5), out = T > R.warn + 1;
      const walkS = clamp((T - (R.warn + 6)) / 6, 0, 1), over = g.rega === 'cross' || g.rega === 'loaded' || gone ? g.crossK : 0, run2 = g.rega === 'loaded' ? clamp((T - (g.leaveT - (R.leaves - R.over))) / (R.leaves - R.over - 1.5), 0, 1) : gone ? 1 : 0;
      // (its way: beside the patient, to the kerb by the bike, over the road, along the south verge)
      const side = by(0.95, 0.05), kerb = onRoad(3.4, -4.9), far = onRoad(3.4, 6.4), end = { x: LZ.x - 3.2, z: LZ.z - 1.5 };
      const mix = (a, b, q) => ({ x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q });
      let at = mix(side, kerb, ease(walkS)), yaw = walkS > 0 && walkS < 1 ? facing(side, kerb) : walkS >= 1 ? facing(kerb, far) : P.yaw;
      if (over > 0) { at = mix(kerb, far, ease(over)); yaw = facing(kerb, far); }
      if (run2 > 0) { at = mix(far, end, run2); yaw = facing(far, end); }
      w.away = run2 >= 1;
      if (out && !gone && !w.away) {
        w.sYaw = w.sYaw === undefined || walkS === 0 ? yaw : w.sYaw + wrapPi(yaw - w.sYaw) * Math.min(1, dt * 3.5);
        S.visible = true; S.position.set(at.x, gr(null, at.x, at.z) + 0.01, at.z); S.quaternion.setFromAxisAngle(UP, w.sYaw); w.stretcher.set(9, 0, ramp(lift, 0.9, 1)); S.updateMatrixWorld(true); bed = S; k = lift;
      } else if (!out) w.sYaw = undefined;
      const sx = Math.sin(w.sYaw || 0), cz = Math.cos(w.sYaw || 0), grip = (e, s, o) => o.set(0.21 * s, 0.95, 1.1 * e).applyQuaternion(S.quaternion).add(S.position);
      if (lift >= 1 && !w.away && !gone) {
        medic.step(dt, medic.x + (at.x - sx * 1.55 - medic.x) * Math.min(1, dt * 7), medic.z + (at.z - cz * 1.55 - medic.z) * Math.min(1, dt * 7), w.sYaw, gr); doctor.step(dt, doctor.x + (at.x + sx * 1.5 - doctor.x) * Math.min(1, dt * 7), doctor.z + (at.z + cz * 1.5 - doctor.z) * Math.min(1, dt * 7), w.sYaw, gr);
        medic.reach(0, grip(-1, 1, _a), _b.set(-sx, -0.5, -cz), 1); medic.reach(1, grip(-1, -1, _a), _b.set(-sx, -0.5, -cz), 1); doctor.reach(0, grip(1, 1, _a), _b.set(-sx, -0.5, -cz), 1); doctor.reach(1, grip(1, -1, _a), _b.set(-sx, -0.5, -cz), 1);
      } else if (w.away || gone) { const d1 = { x: LZ.x - 6, z: LZ.z - 5.5 }, d2 = { x: LZ.x - 7.4, z: LZ.z - 5 }; doctor.walk(dt, d1.x, d1.z, 2.4, facing(d1, LZ), gr); medic.walk(dt, d2.x, d2.z, 2.4, facing(d2, LZ), gr); }
      else {
        const h1 = by(-0.1, -0.35), h2 = by(-0.2, -0.05), h3 = by(-0.05, 0.4), h4 = by(-0.2, 0.62), j = Math.sin(w.t * 4) * 0.025;
        if (doctor.walk(dt, Dp.x, Dp.z, 4.2, facing(Dp, P), gr) < 0.25) kneelAt(doctor, dt, w, { ...Dp }, _a.set(h1.x, y + 0.28 + j, h1.z), _b.set(h2.x, y + 0.24, h2.z), 1);
        if (medic.walk(dt, Mp.x, Mp.z, 4.2, facing(Mp, by(0, 0.5)), gr) < 0.25) kneelAt(medic, dt, w, { ...Mp, yaw: facing(Mp, by(0, 0.5)) }, _a.set(h3.x + j, y + 0.22, h3.z), _b.set(h4.x, y + 0.22, h4.z), 1);
        patient.wear({ splint: w.outT > 9 });
      }
      doctor.wear({ pack: lift < 0.1 ? w.outT < 5 : false });
    }
    if (patient.shown) {
      posePatient(w, dt, { k, bed, look: w.outT > 4 ? _v.set(doctor.x, y + 1, doctor.z).clone() : null });
      if (w.outT < 6) wearHelmet(w.scene.helmet, patient); else { const q = by(-1.25, -1.0); w.scene.helmet.position.set(q.x, gr(null, q.x, q.z) + 0.13, q.z); w.scene.helmet.rotation.set(0, 1.4, 0); }
    }
    if (friend.shown) {
      if (k < 0.2) { const F = by(0.72, -0.35), h1 = by(0.2, -0.42), h2 = by(0.16, -0.1); kneelAt(friend, dt, w, { ...F, yaw: facing(F, by(0, -0.3)) }, _a.set(h1.x, y + 0.26, h1.z), _b.set(h2.x, y + 0.24, h2.z), 1); friend.look(dt, _v.set(P.x - DIR.x * 0.7, y + 0.2, P.z - DIR.z * 0.7), 0.7); }
      else { const to = by(1.9, -2.6); friend.walk(dt, to.x, to.z, 1.4, facing(to, gone ? w.rega.position : S.position), gr); friend.look(dt, _v.copy(gone ? w.rega.position : S.position), 0.8); if (gone) friend.reach(1, waveTarget(_a, friend, gr(null, friend.x, friend.z), w.t), waveElbow(_b, friend), 1); }
      filming(looker, dt, w, P);
    }
    // --- the officer: with what is to be set out in the hand; then in the middle of the road, an arm for either side
    const p = run.hooks.controllerManager.entities.person;
    w.held.cone.visible = w.held.triangle.visible = false;
    if (w.dressed.on && id === 'signs') {
      w.dressed.step(dt);
      const left = SPOTS.map((s, i) => ({ s, i, d: Math.hypot(s.x - p.position.x, s.z - p.position.z) })).filter((q) => !g.placed[q.i]).sort((a, b) => a.d - b.d)[0];
      if (left) {
        const m = w.held[left.s.kind], s = Math.sin(me.yaw), c = Math.cos(me.yaw), my = p.position.y, low = left.d < 1.9 ? ease(g.hold / KAPO.placeS) : 0;
        _a.set(me.x - c * 0.3 + s * (0.14 + 0.3 * low), my + 0.86 - 0.45 * low, me.z + s * 0.3 + c * (0.14 + 0.3 * low));
        me.reach(1, _a, _b.set(-c, -0.4, s), 1);
        m.visible = true; m.position.copy(_a); m.position.y -= left.s.kind === 'cone' ? 0.62 : 0.82; m.rotation.set(0, me.yaw + 0.3, 0.05);
      }
    } else if (w.dressed.on && id === 'traffic') {
      const d = Math.hypot(STAND.x - me.x, STAND.z - me.z), yaw = STAND.yaw - Math.PI / 2; me.shown = true; p.mesh.visible = false;
      const face = yaw + (g.go.up ? 0.35 : 0) + (g.go.down ? -0.35 : 0);
      if (d > 0.25) me.walk(dt, STAND.x, STAND.z, 3.6, yaw, gr); else {
        w.face = w.face === undefined ? yaw : w.face + wrapPi(face - w.face) * Math.min(1, dt * 5);
        me.step(dt, STAND.x, STAND.z, w.face, gr);
        // (east is the pass, west is Davos: a flat hand up to those who wait, the forearm sweeping for those who drive)
        const my = gr(null, me.x, me.z), r = onRoad(3.5).yaw, ax = Math.sin(r), az = Math.cos(r), east = Math.cos(me.yaw) * ax - Math.sin(me.yaw) * az > 0 ? 0 : 1;
        for (const side of ['down', 'up']) {
          const sgn = side === 'down' ? 1 : -1, i = side === 'down' ? east : 1 - east; w.arm[side] += ((g.go[side] ? 1 : 0) - w.arm[side]) * Math.min(1, dt * 7);
          const q = w.arm[side], sw = Math.sin(w.t * 6.5) * 0.5 + 0.5, busy = g.go[side] || queueOf(g, side) > 0 ? 1 : 0.0;
          _a.set(me.x + ax * sgn * 0.6, my + 1.46, me.z + az * sgn * 0.6); // (stop)
          _b.set(me.x + ax * sgn * (0.62 - 0.5 * sw), my + 1.35 + 0.22 * Math.sin(sw * Math.PI), me.z + az * sgn * (0.62 - 0.5 * sw)); _b.x += Math.sin(me.yaw) * 0.28 * sw; _b.z += Math.cos(me.yaw) * 0.28 * sw;
          _a.lerp(_b, q); me.reach(i, _a, _c.set(ax * sgn * 0.3, -1, az * sgn * 0.3), 0.25 + 0.75 * busy);
        }
      }
      p.position.set(me.x, gr(null, me.x, me.z), me.z); p.heading = me.yaw; run.lastPos.copy(p.position);
      if (g.film) { const f = onRoad(g.film.u, g.film.lat); me.look(dt, _v.set(f.x, y + 1.2, f.z), 0.9); } else me.look(dt, null);
    } else if (!w.dressed.on) me.shown = false;
    w.cast.flush();
  }
};

export const TOEFF_FEATURES = { regaCrash, kapoCrash };
