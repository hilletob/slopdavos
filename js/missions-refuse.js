import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { routePoint } from './missions-data-work.js';
import { multiplier } from './missions-data-snowwork.js';
import { NORTH, PARKED, REFUSE, ROUND, STOPS, createRound, nextStop, onTruck, pressNow, stepRound } from './missions-data-refuse.js';
import { VEHICLES, lump, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound } from './missions-fx.js';
import { BONES as B, Cast, OUTFITS, boxOf, neckRing, part, shell, waveElbow, waveTarget } from './mission-people.js';
import { rescueHud } from './missions-blaulicht.js';
import { chime, closeRoad, honk, live, tone, wrapPi } from './police-kit.js';
import { CarPool, PAINTS } from './mission-cars.js';
import { painted } from './missions-props.js';
import { HOLD, TRUCK_JOINTS, buildRefuseTruck } from './refuse-truck.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';

// js/missions-refuse.js
// The runtime of the refuse round (js/missions-data-refuse.js has the rules): the truck (js/refuse-truck.js) with its press plate,
// its lift and its tailgate moving; two loaders in orange, on the step with both hands on its handles, then on foot with the bags in
// their hands and the containers before them; the neighbour in the dressing gown with a last one; the marks on the road where the
// tail should stand; the parked cars and those that queue up behind; the gate of the KMA. While they load, the camera looks at the tail.

VEHICLES.garbage = buildRefuseTruck;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const GOOD = 0x4ade80, NEAR = 0xffc83d, FAR = 0x9fc7ff;
const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, ...o });

const cap = (h, hex) => [part(shell({ ...h, ry: h.ry + 0.01 }, 0.012, (a) => 1.6 - 0.06 * Math.max(0, Math.sin(a))), hex, B.HEAD), part(boxOf(0.15, 0.012, 0.11, 0, h.y + 0.055, h.z + h.rz + 0.03, 0.18), hex, B.HEAD)];
OUTFITS.loader = { top: 0xf26a1b, hem: 0.86, puff: 0.018, legs: 0xf26a1b, hands: 0x2c3036, shoes: 0x1d1a18, glow: 0.07, band: 0xe3e8ec, bands: [1.16, 1.21, 0.98, 1.03], legBands: true, gear: (h) => [neckRing(h, 0x23262c), ...cap(h, 0x23262c)] };
OUTFITS.loader2 = { ...OUTFITS.loader, gear: (h) => [neckRing(h, 0xf26a1b)] };
OUTFITS.robe = { top: 0x7fa6c9, hem: 0.52, puff: 0.03, legs: 0xe6e2d4, shoes: 0xb4524a, gear: (h) => [neckRing(h, 0x6b92b5, { y0: 1.42, y1: 1.53, wide: 0.014, drop: 0.04 }), part(boxOf(0.36, 0.045, 0.3, 0, 1.02, 0), 0x5f86a9, B.PELVIS), part(boxOf(0.03, 0.26, 0.02, 0.05, 0.9, 0.17), 0x5f86a9, B.PELVIS)] };

// --- What is collected -----------------------------------------------------------------------------------------------------------
/** A full refuse bag hanging from its tied neck (the origin) */
function bagGeometry() {
  const prof = [[0.012, 0], [0.05, -0.02], [0.022, -0.06], [0.05, -0.1], [0.14, -0.17], [0.215, -0.3], [0.235, -0.43], [0.2, -0.56], [0.1, -0.62], [0.001, -0.63]], g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 14), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), a = Math.atan2(pos.getZ(i), pos.getX(i)), k = y < -0.12 ? 1 + 0.09 * Math.sin(a * 3 + y * 11) + 0.05 * Math.sin(a * 7 - y * 17) : 1; pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
}
/** The 800-litre container on its four castors: { body, lid } , the lid about its hinge at the back edge (z -0.36, y 1.2) */
function containerGeometry() {
  const body = [], hex = 0x2f7d43, W = 1.25, D = 0.76, tub = new THREE.BoxGeometry(W, 0.92, D, 1, 1, 1), p = tub.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 0.86); p.setZ(i, p.getZ(i) * 0.8); }
  tub.computeVertexNormals();
  body.push(painted(tub.translate(0, 0.68, 0), hex), painted(new THREE.BoxGeometry(W + 0.07, 0.055, D + 0.07).translate(0, 1.13, 0), 0x276b39));
  for (const x of [-0.42, 0, 0.42]) body.push(painted(new THREE.BoxGeometry(0.05, 0.8, 0.03).translate(x, 0.7, D / 2 - 0.02), 0x276b39), painted(new THREE.BoxGeometry(0.05, 0.8, 0.03).translate(x, 0.7, -D / 2 + 0.02), 0x276b39));
  for (const s of [1, -1]) { body.push(painted(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8).rotateZ(Math.PI / 2).translate(s * (W / 2 + 0.06), 1.02, 0), 0x9aa1a8)); for (const z of [0.24, -0.24]) body.push(painted(new THREE.CylinderGeometry(0.085, 0.085, 0.045, 14).rotateZ(Math.PI / 2).translate(s * 0.42, 0.085, z), 0x17191b), painted(new THREE.BoxGeometry(0.07, 0.1, 0.07).translate(s * 0.42, 0.18, z), 0x8d949b)); }
  body.push(painted(new THREE.BoxGeometry(0.3, 0.2, 0.012).translate(0, 0.86, D / 2 + 0.005), 0xf1f1ec));
  const lid = new THREE.CylinderGeometry(0.44, 0.44, W + 0.05, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.42, 0.9), box = painted(lid.translate(0, 0, D / 2), 0x34894a);
  const flat = (l) => mergeGeometries(l.map((q) => (q.index ? q.toNonIndexed() : q)));
  return { body: flat(body), lid: flat([box, painted(new THREE.CylinderGeometry(0.018, 0.018, W, 8).rotateZ(Math.PI / 2).translate(0, 0.03, D + 0.03), 0x1b1d20)]) };
}
const LID = [0, 1.16, -0.38];

/** The hall's gate on the KMA's yard wall, lines and bumpers before it, the heap inside */
function buildGateProp(ground) {
  const G = REFUSE.gate, g = new THREE.Group(), list = [], W = 4.4, H = 4.6;
  list.push(painted(new THREE.BoxGeometry(W, H, 0.12).translate(0, H / 2, 0.02), 0x121416), painted(new THREE.BoxGeometry(W + 0.5, 0.3, 0.26).translate(0, H + 0.12, 0.06), 0x8b9197), painted(new THREE.BoxGeometry(W + 0.2, 0.5, 0.3).translate(0, H - 0.15, 0.12), 0xb9bec2));
  for (const s of [1, -1]) {
    list.push(painted(new THREE.BoxGeometry(0.25, H, 0.26).translate(s * (W / 2 + 0.12), H / 2, 0.06), 0x8b9197));
    for (let i = 0; i < 8; i++) list.push(painted(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 14).translate(s * (W / 2 + 0.12), 0.085 + i * 0.17, 1.72), i % 2 ? 0x17191b : 0xf2c40d));
    list.push(painted(new THREE.BoxGeometry(0.13, 0.012, 8.5).translate(s * 1.62, 0.03, 6.2), 0xf2f2ee));
  }
  // (the steel chute the load slides down, its cheeks, the kerb before it that stops the wheels)
  list.push(painted(new THREE.BoxGeometry(3.7, 0.08, 1.75).rotateX(0.32).translate(0, 0.42, 0.9), 0x6d747a), painted(new THREE.BoxGeometry(3.8, 0.72, 0.16).translate(0, 0.36, 1.72), 0x9aa1a6));
  for (const s of [1, -1]) list.push(painted(new THREE.BoxGeometry(0.1, 0.95, 1.75).translate(s * 1.88, 0.47, 0.92), 0x8b9197));
  for (let i = 0; i < 12; i++) list.push(painted(new THREE.BoxGeometry(0.317, 0.14, 0.02).translate(-1.74 + i * 0.317, 0.62, 1.81), i % 2 ? 0x17191b : 0xf2c40d));
  for (let i = 0; i < 5; i++) list.push(painted(new THREE.BoxGeometry(W - 0.1, 0.02, 0.03).translate(0, H - 0.85 - i * 0.09, 0.1), 0x3a3f44));
  const m = new THREE.Mesh(mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))), vertexMat()); for (const q of list) q.dispose();
  m.castShadow = m.receiveShadow = true; g.add(m);
  g.position.set(G.x + G.nx * 0.12, ground(G.x + G.nx * 2, G.z + G.nz * 2), G.z + G.nz * 0.12); g.rotation.y = Math.atan2(G.nx, G.nz); g.name = 'KmaGate';
  return g;
}

// --- The mission ---------------------------------------------------------------------------------------------------------------------
const refuse = {
  setup(run) {
    const cm = run.hooks.controllerManager, phone = QUALITY.mobile, first = createRound();
    const w = run.work = { t: 0, shake: new CameraShake(), squeeze: new SlideSound(run.audio?.audio, 'auger'), view: 0, beep: 0, lean: [0, 0], lost: [], spill: 0 };
    w.ground = (_o, x, z) => groundHeight(x, z) + 0.02;
    w.road = (x, z) => cm.getGroundHeight(x, z, 'car');
    // the bags, the containers
    const bags = first.items.filter((o) => o.kind === 'bags').length, bins = first.items.length - bags, C = containerGeometry();
    w.bags = new THREE.InstancedMesh(bagGeometry(), new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.34 }), bags + 1);
    for (let i = 0; i <= bags; i++) w.bags.setColorAt(i, new THREE.Color([0x7fc4dd, 0x6fb7d4, 0x8accdf][i % 3]));
    w.bins = new THREE.InstancedMesh(C.body, vertexMat({ roughness: 0.55 }), bins); w.lids = new THREE.InstancedMesh(C.lid, vertexMat({ roughness: 0.5, side: THREE.DoubleSide }), bins);
    for (const m of [w.bags, w.bins, w.lids]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; run.group.add(run.storage(m)); }
    let a = 0, b = 0; w.slot = first.items.map((o) => (o.kind === 'bags' ? a++ : b++));
    // the people
    w.cast = new Cast(run, 3);
    w.crew = [w.cast.add({ model: phone ? 'm02' : 'm04', outfit: 'loader', seed: 0.35, tall: 1.02 }), w.cast.add({ model: 'm02', outfit: 'loader2', seed: 0.7 })];
    w.neighbour = w.cast.add({ model: phone ? null : 'f04', outfit: 'robe', seed: 0.5, female: !phone });
    // the cars: parked, and those behind
    w.pool = new CarPool(run, { kinds: { hatch: 7, suv: 5, sedan: 5 }, bodies: PARKED.length + 3 });
    w.parked = PARKED.map((c, i) => {
      const q = routePoint(ROUND, c.s, c.d), yaw = q.heading + (c.d > 0 ? Math.PI : 0) + (hash(i) - 0.5) * 0.05, sn = Math.sin(yaw), cs = Math.cos(yaw), y0 = w.road(q.x - sn * 1.3, q.z - cs * 1.3), y1 = w.road(q.x + sn * 1.3, q.z + cs * 1.3);
      return { body: ['hatch', 'suv', 'sedan'][i % 3], paint: PAINTS[(i * 5 + 1) % PAINTS.length], x: q.x, z: q.z, y: (y0 + y1) / 2, yaw, pitch: Math.atan2(y0 - y1, 2.6) };
    });
    w.list = [];
    // where the tail should stand
    const strip = (len, wide, hex, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, len).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 3; return m; };
    w.mark = new THREE.Group(); w.markIn = strip(REFUSE.perfect * 2, 3, GOOD, 0.55); w.markOut = strip(REFUSE.good * 2, 3, NEAR, 0.28); w.mark.add(w.markOut, w.markIn); run.group.add(w.mark);
    w.tail = strip(0.16, 3.3, FAR, 0.9); run.group.add(w.tail);
    w.gate = buildGateProp(w.road); run.group.add(w.gate);
    w.hud = rescueHud(run, [{ id: 'step', label: 'On the step', colour: '#4ade80' }, { id: 'hopper', label: 'Hopper', colour: '#cfe3ff', band: [REFUSE.pressGood, 1] }, { id: 'queue', label: 'Patience behind', colour: '#ffc83d' }]);
    run.actions([{ id: 'press', primary: true, label: 'Compact', icon: 'i-press', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: () => refuse.press(run) }], { replace: false });
    run.button('up', null);
    run.cleanups.push(() => closeRoad(run, false, w.zone, 1, 1e6));
    w.zone = { x: -1040, z: 1400 };
  },
  reset(run) {
    const w = run.work;
    w.view = w.above = w.aside = 0; w.lean = [0, 0]; w.swept = 0; w.tipT = 0; w.wave = 0; w.nb = null; w.hop = [0, 0]; w.carried = [];
    w.crew.forEach((f) => { f.set = false; });
    w.hud.clear(); w.hud.root.hidden = false;
    run.workParticles?.clear?.();
    run.vehicle.gate.rotation.x = 0;
    closeRoad(run, true, w.zone, 232, 250);
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) refuse.press(run);
  },
  press(run) { const g = run.state?.game; if (g && run.phase === 'running') pressNow(g); },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, car = cm.entities.car, h = car.heading, v = car.speed || 0;
    w.t += dt;
    if (run.phase === 'running' && ctx.mode === 'car') {
      const truck = w.truck ||= {}; Object.assign(truck, { x: car.position.x, z: car.position.z, heading: h, speed: v, vx: Math.sin(h) * v + (car.vx || 0), vz: Math.cos(h) * v + (car.vz || 0) });
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepRound(g, truck, Math.min(left, 1 / 60));
      for (const e of g.events) refuse.event(run, e);
      g.events.length = 0;
      if (g.tip > 0) { car.speed *= Math.exp(-8 * dt); car.vx = car.vz = 0; }
      closeRoad(run, true, w.zone, 232, 250);
      // (the truck's warning beeps going backwards)
      if (v < -0.3 && (w.beep -= dt) <= 0) { w.beep = 1; tone(run, [[1180, 0, 0.42]], { type: 'square', level: 0.018 }); }
    }
    w.squeeze.set(g.press > 0 ? 0.55 : g.tip > 0 ? 0.35 : 0, g.press > 0 ? 0.55 + 0.25 * (g.press / REFUSE.pressS) : 0.5);
    const grip = 1 - g.grip, on = g.crew.filter((c) => c.mode === 'step').length, k = g.streak;
    w.hud.update(dt, { points: g.points, mult: multiplier(k), rows: {
      step: { f: on ? grip : 0, text: `${on}/2`, low: grip < 0.5 && on > 0, colour: grip > 0.6 ? '#4ade80' : grip > 0.35 ? '#ffc83d' : '#f87171' },
      hopper: { f: g.hopper / REFUSE.hopper, text: g.press > 0 ? '…' : `${Math.round((100 * g.hopper) / REFUSE.hopper)} %`, low: g.crew.some((c) => c.wait), colour: g.hopper >= REFUSE.hopper * REFUSE.pressGood ? '#4ade80' : '#cfe3ff' },
      queue: { f: k.left / k.holdS, text: g.waiting ? `${g.waiting}` : '', low: k.left < 4 && !g.dock, colour: k.left < 4 ? '#f87171' : '#ffc83d', hidden: !!g.dock } } });
  },
  event(run, e) {
    const w = run.work, H = w.hud;
    if (e.kind === 'stop') { H.flash(e.grade === 2 ? msg('To the hand\'s breadth! +{n}', 'Punktgenau! +{n}', { n: e.got }) : e.grade ? msg('Good stop +{n}', 'Guter Halt +{n}', { n: e.got }) : msg('A long way for the bags +{n}', 'Weiter Weg für die Säcke +{n}', { n: e.got }), e.grade === 2 ? 'is-gold' : e.grade ? 'is-good' : '', 1.6); if (e.grade === 2) chime(run); }
    else if (e.kind === 'emptied') H.flash(msg('Emptied +{n}', 'Geleert +{n}', { n: e.got }), 'is-good', 1.2);
    else if (e.kind === 'in') { run.audio?.thump?.(e.container ? 0.4 : 0.14); if (e.full >= 0.99) H.flash('Hopper full: press!', 'is-gold', 1.3); }
    else if (e.kind === 'press') { H.flash(e.good ? msg('Well pressed +{n}', 'Satt gepresst +{n}', { n: e.got }) : 'Pressed half empty', e.good ? 'is-good' : '', 1.1); run.audio?.thump?.(0.25); }
    else if (e.kind === 'hands') { H.flash('Hands clear first!', 'is-bad', 1); tone(run, [[300, 0, 0.12]], { type: 'square', level: 0.03 }); }
    else if (e.kind === 'empty') H.flash('The hopper is empty', '', 0.9);
    else if (e.kind === 'board' && e.all) { H.flash('Knock, knock: drive on!', 'is-good', 1.2); run.audio?.thump?.(0.22); w.knock = 0.2; }
    else if (e.kind === 'off') { H.flash(e.cause === 'fast' ? 'Too fast for the step: they jump down!' : e.cause === 'corner' ? 'Too sharp: they jump down!' : 'Too hard: they jump down!', 'is-bad', 2.4); run.audio?.thump?.(0.5); w.shake.kick(0.012, { seconds: 0.4 }); }
    else if (e.kind === 'reverse') H.flash('Nobody rides the step backwards', '', 1.8);
    else if (e.kind === 'chase') H.flash('Your loaders are running after you!', 'is-bad', 2.4);
    else if (e.kind === 'late') { H.flash('Wait! One more bag!', 'is-gold', 1.8); }
    else if (e.kind === 'lateIn') { H.flash(msg('Thank you! +{n}', 'Merci vielmal! +{n}', { n: e.got }), 'is-gold', 1.6); chime(run); run.audio?.thump?.(0.14); w.thanks = 3; }
    else if (e.kind === 'missed') H.flash('Too late for the last bag', '', 1.6);
    else if (e.kind === 'honk') { honk(run); H.flash('They are getting impatient behind', 'is-bad', 1.6); }
    else if (e.kind === 'impatient') { honk(run); H.flash('Their patience is out', 'is-bad', 1.8); }
    else if (e.kind === 'crash') { H.flash(msg('Collision! −{n}', 'Kollision! −{n}', { n: e.cost }), 'is-bad', 1.8); run.audio?.thump?.(0.8); w.shake.kick(0.025, { seconds: 0.5 }); }
    else if (e.kind === 'leftOut') H.flash('A collection point left out', 'is-bad', 1.8);
    else if (e.kind === 'dock') H.flash('Back up to the gate: they wave you in', 'is-gold', 2.4);
    else if (e.kind === 'docked') { H.flash(msg('At the gate +{n}', 'Am Tor +{n}', { n: e.got }), e.f > 0.8 ? 'is-gold' : 'is-good', 2); chime(run); }
  },
  /** The truck's moving parts */
  truck(run, dt) {
    const w = run.work, g = run.state.game, v = run.vehicle, T = v.group;
    // the press plate: down through the hopper and back
    const k = g.press > 0 ? 1 - g.press / REFUSE.pressS : 0;
    v.press.rotation.x = g.press > 0 ? 0.75 - 1.5 * Math.sin(Math.PI * clamp(k * 1.05, 0, 1)) : 0.75;
    const lifted = g.items.find((o) => o.state === 'lift'), q = lifted ? lifted.k : 0;
    w.tipA = 2.25 * (q < 0.42 ? ease(q / 0.42) : q < 0.58 ? 1 : ease((1 - q) / 0.42)) - (q > 0.42 && q < 0.58 ? 0.09 * Math.abs(Math.sin(w.t * 17)) : 0);
    v.lift.rotation.x = w.tipA;
    // unloading: the tailgate up, the load pushed out
    const t = g.done ? 1 : g.tip / REFUSE.dock.tipS, up = g.tip > 0 || g.done ? ease(clamp(t / 0.35, 0, 1)) : 0;
    w.up = (w.up || 0) + (up - (w.up || 0)) * Math.min(1, dt * 5); v.gate.rotation.x = 1.25 * w.up; v.work = !!g.at || !!g.dock;
    if (g.tip > 0 && t > 0.35 && t < 0.95) {
      const pb = particles(run); w.spill += dt * 60 * FX_SHARE;
      while (w.spill >= 1) { w.spill--; const r = Math.random(), a = _a.set((Math.random() - 0.5) * 2, 1.3 + r * 1.3, -2.6).applyMatrix4(T.matrixWorld), b = _b.set((Math.random() - 0.5) * 2.6, 0.2 + r * 0.7, -4.6 - r * 1.1).applyMatrix4(T.matrixWorld), blue = r < 0.35; lump(pb, { x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }, 0.6 + 0.2 * r, { size: 0.26 + 0.2 * r, grow: 0.06, r: blue ? 0.4 : 0.2 + 0.25 * r, g: blue ? 0.66 : 0.2 + 0.2 * r, bl: blue ? 0.75 : 0.18, alpha: 1 }); }
    }
    T.updateMatrixWorld(true);
  },
  /** The bags and containers where they are */
  things(run) {
    const w = run.work, g = run.state.game, T = run.vehicle.group;
    g.items.forEach((o, i) => {
      const n = w.slot[i];
      if (o.kind === 'bags') {
        if (o.state === 'in') { w.bags.setMatrixAt(n, ZERO); return; }
        if (o.state === 'lies') _m.compose(_p.set(o.x, groundHeight(o.x, o.z) + 0.6, o.z), _q.setFromEuler(_e.set(0.12 * Math.sin(i), o.yaw, 0.1 * Math.cos(i * 2))), _s.set(1, 1, 1));
        else {
          const f = w.crew[o.by] || w.crew[0], hand = f.palm(1, _a); // (from the right hand)
          if (o.state === 'flies') {
            const k = clamp((o.k - 0.35) / 0.65, 0, 1), to = _b.set((o.by ? -0.4 : 0.4), 1.5, -3.95).applyMatrix4(T.matrixWorld);
            hand.lerp(to, k); hand.y += Math.sin(Math.PI * k) * 0.55; _q.setFromEuler(_e.set(-1.8 * k, f.rig.yaw, 0.4 * k));
          } else _q.setFromEuler(_e.set(0.1 * Math.sin(w.t * 7 + i), f.rig.yaw, 0.06));
          _m.compose(_p.copy(hand), _q, _s.set(1, 1, 1));
        }
        w.bags.setMatrixAt(n, _m);
        return;
      }
      if (o.state === 'lift') {
        // (hung on the lift: standing behind the tail, then about the sill with it)
        const s = TRUCK_JOINTS.sill, x = REFUSE.lift.x * (o.by ? -1 : 1);
        _m.makeTranslation(s[0], s[1], s[2]).multiply(_n.makeRotationX(w.tipA)).multiply(_n.makeTranslation(x, -s[1], REFUSE.lift.z - s[2])).premultiply(T.matrixWorld);
        w.bins.setMatrixAt(n, _m);
        w.lids.setMatrixAt(n, _m.multiply(_n.makeTranslation(...LID)).multiply(_n.makeRotationX(w.tipA > 1 ? -Math.min(1.9, (w.tipA - 1) * 1.9) : 0)));
        return;
      }
      const y = groundHeight(o.x, o.z) + 0.02;
      _m.compose(_p.set(o.x, y, o.z), _q.setFromAxisAngle(UP, o.yaw), _s.set(1, 1, 1));
      w.bins.setMatrixAt(n, _m); w.lids.setMatrixAt(n, _m.multiply(_n.makeTranslation(...LID)));
    });
    // the neighbour's bag
    const last = w.bags.count - 1, st = g.stops.find((q) => q.neighbour && q.neighbour.state !== 'in');
    if (st && w.nb === st) _m.compose(w.neighbour.palm(1, _p), _q.setFromEuler(_e.set(0.12 * Math.sin(w.t * 9), w.neighbour.rig.yaw, 0.05)), _s.set(1, 1, 1));
    w.bags.setMatrixAt(last, st && w.nb === st ? _m : ZERO);
    for (const m of [w.bags, w.bins, w.lids]) m.instanceMatrix.needsUpdate = true;
  },
  people(run, dt, car) {
    const w = run.work, g = run.state.game, T = run.vehicle.group, fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    T.matrixWorld.decompose(_c, _q2, _s); _s.set(1, 1, 1);
    // (what the truck does to them: against its acceleration, out of the bend)
    w.lean[0] += (clamp(-(g.ax || 0) * 0.045, -0.24, 0.24) - w.lean[0]) * Math.min(1, dt * 7); w.lean[1] += (clamp((g.w || 0) * (car.speed || 0) * 0.05, -0.26, 0.26) - w.lean[1]) * Math.min(1, dt * 7);
    w.crew.forEach((f, i) => {
      const c = g.crew[i], s = c.side, it = c.item === null ? null : g.items[c.item], ride = c.mode === 'step' && !(c.off > 0);
      f.shown = true;
      if (!f.set || c.x === 0) { const p = onTruck({ x: car.position.x, z: car.position.z, heading: car.heading }, s * REFUSE.step.x, REFUSE.step.z); c.x = p.x; c.z = p.z; f.place(p.x, p.z, car.heading, w.ground); f.set = true; w.hop[i] = 1; }
      w.hop[i] = clamp(w.hop[i] + (ride ? dt / 0.38 : -dt / 0.3), 0, 1);
      if (ride) { const p = onTruck({ x: car.position.x, z: car.position.z, heading: car.heading }, s * REFUSE.step.x, REFUSE.step.z); c.x = p.x; c.z = p.z; c.yaw = car.heading; }
      f.speedNow = Math.hypot(c.x - f.x, c.z - f.z) / Math.max(dt, 1e-3);
      f.step(dt, c.x, c.z, ride || c.mode === 'throw' || c.mode === 'lift' ? car.heading : c.yaw ?? car.heading, w.ground);
      const k = ease(w.hop[i]);
      if (k > 0.01) {
        const sway = 0.02 * Math.sin(w.t * 5 + i * 2) * Math.min(1, (car.speed || 0) / 3), at = _p.set(s * REFUSE.step.x, HOLD.foot - 0.06, REFUSE.step.z).applyMatrix4(T.matrixWorld);
        _q.copy(_q2).multiply(_q3.setFromEuler(_e.set(w.lean[0] + 0.03, 0, w.lean[1] * -1 + sway))).normalize();
        const outer = _a.set(s * HOLD.outer[0], HOLD.outer[1], HOLD.outer[2]).applyMatrix4(T.matrixWorld), inner = _b.set(s * HOLD.inner[0], HOLD.inner[1], HOLD.inner[2]).applyMatrix4(T.matrixWorld);
        f.strike(STEP_POSE, at.x, at.y, at.z, _q2, { k, lean: _q, hold: s > 0 ? [outer, inner] : [inner, outer] });
      } else if (it && (c.mode === 'bring' || c.mode === 'throw' || c.mode === 'fetch' || c.mode === 'lift' || c.mode === 'return')) {
        const y = groundHeight(c.x, c.z), sn = Math.sin(f.rig.yaw), cs = Math.cos(f.rig.yaw);
        if (it.kind === 'container') {
          if (c.mode !== 'fetch') for (let n = 0; n < 2; n++) { const sd = n ? -1 : 1, d = c.mode === 'lift' ? 0.2 : 0.44; f.reach(n, _a.set(c.x + sn * d + cs * sd * (c.mode === 'lift' ? 0.3 : 0.34), y + (c.mode === 'lift' ? 1.25 : 1.1), c.z + cs * d - sn * sd * (c.mode === 'lift' ? 0.3 : 0.34)), _b.set(cs * sd * 0.7, -0.7, -sn * sd * 0.7), 1); }
          else if (c.t > 0) for (let n = 0; n < 2; n++) { const sd = n ? -1 : 1; f.reach(n, _a.set(c.x + sn * 0.44 + cs * sd * 0.34, y + 1.1, c.z + cs * 0.44 - sn * sd * 0.34), _b.set(cs * sd, -0.5, -sn * sd), clamp(c.t / REFUSE.pickS, 0, 1)); }
        } else if (c.mode === 'fetch' && c.t > 0) { const kk = Math.sin(Math.PI * clamp(c.t / REFUSE.pickS, 0, 1) * 0.5); f.reach(1, _a.set(it.x, groundHeight(it.x, it.z) + 0.62, it.z), _b.set(-cs, -0.2, sn), kk); }
        else if (c.mode === 'throw') { // (swung back, then over the sill)
          const q = it.k, a = q < 0.35 ? -0.5 * (q / 0.35) : -0.5 + 2.1 * ((q - 0.35) / 0.65), r = 0.62; f.reach(1, _a.set(c.x + sn * Math.sin(a) * r - cs * 0.24, y + 1.32 - Math.cos(a) * r, c.z + cs * Math.sin(a) * r + sn * 0.24), _b.set(-cs, -0.3, sn), 1);
        } else f.reach(1, _a.set(c.x - cs * 0.33 + sn * 0.02, y + 0.78 + 0.02 * Math.sin(w.t * 9), c.z + sn * 0.33 + cs * 0.02), _b.set(-cs, 0.1, sn), 1);
      } else if (g.dock && c.mode === 'board' && f.speedNow < 0.4) {
        // waving the truck in: both arms beckoning; the flat hand up when it stands right
        const y = groundHeight(c.x, c.z), stop = g.dock.ok || g.tip > 0, sn = Math.sin(f.rig.yaw), cs = Math.cos(f.rig.yaw), a = Math.sin(w.t * 4.4);
        for (let n = 0; n < (i ? 1 : 2); n++) { const sd = n ? -1 : 1; f.reach(n, stop ? _a.set(c.x + cs * sd * 0.26 + sn * 0.34, y + 1.72, c.z - sn * sd * 0.26 + cs * 0.34) : _a.set(c.x + cs * sd * (0.3 + 0.06 * a) + sn * (0.34 - 0.2 * a), y + 1.45 + 0.24 * a, c.z - sn * sd * (0.3 + 0.06 * a) + cs * (0.34 - 0.2 * a)), _b.set(cs * sd, -0.5, -sn * sd), 1); }
      }
      if (!ride) f.look(dt, g.dock ? { x: car.position.x + fx * 3, y: car.position.y + 2, z: car.position.z + fz * 3 } : null, 0.8); else f.look(dt, null);
    });
    // the neighbour
    const st = g.stops.find((q) => q.neighbour && (w.nb === q || !['in', 'missed'].includes(q.neighbour.state))) || null, N = w.neighbour;
    if (st && w.nb !== st) { w.nb = st; w.nbT = 0; N.place(st.neighbour.x, st.neighbour.z, 0, w.ground); }
    N.shown = !!w.nb;
    if (w.nb) {
      const q = w.nb.neighbour, away = q.state === 'in' || q.state === 'missed';
      N.step(dt, q.x, q.z, away ? Math.atan2(car.position.x - q.x, car.position.z - q.z) : q.yaw, w.ground);
      const y = groundHeight(q.x, q.z);
      if (q.state !== 'in') N.reach(1, _a.set(q.x - Math.cos(N.rig.yaw) * 0.3, y + 0.85, q.z + Math.sin(N.rig.yaw) * 0.3), _b.set(-1, 0, 0), 1);
      if (q.state === 'run' || (away && w.nbT < 3)) N.reach(0, waveTarget(_a, N, y, w.t, 0), waveElbow(_b, N, 0), 1);
      if (away && (w.nbT += dt) > 9 && Math.hypot(car.position.x - q.x, car.position.z - q.z) > 45) w.nb = null;
      N.look(dt, { x: car.position.x, y: y + 1.7, z: car.position.z }, 0.9);
    }
    w.cast.flush();
  },
  cars(run, dt) {
    const w = run.work, g = run.state.game;
    w.list.length = 0; w.list.push(...w.parked);
    g.cars.forEach((c) => {
      const q = c.off ? routePoint(NORTH, c.off, -1.2, {}) : routePoint(ROUND, Math.max(0, c.s), -1.25, {}), o = w.carPose ||= new Map(), was = o.get(c.id) || { yaw: q.heading, x: q.x, z: q.z };
      const f = Math.min(1, dt * 6); was.yaw = wrapPi(was.yaw + wrapPi(q.heading - was.yaw) * f); if (Math.hypot(q.x - was.x, q.z - was.z) > 9) { was.x = q.x; was.z = q.z; } was.x += (q.x - was.x) * f * 1.6; was.z += (q.z - was.z) * f * 1.6; o.set(c.id, was);
      const sn = Math.sin(was.yaw), cs = Math.cos(was.yaw), y0 = w.road(was.x - sn * 1.3, was.z - cs * 1.3), y1 = w.road(was.x + sn * 1.3, was.z + cs * 1.3);
      w.list.push({ body: ['suv', 'hatch', 'sedan'][c.id % 3], paint: PAINTS[(c.id * 7 + 3) % PAINTS.length], x: was.x, z: was.z, y: (y0 + y1) / 2, yaw: was.yaw, pitch: Math.atan2(y0 - y1, 2.6), speed: c.v, brake: c.brake });
    });
    w.pool.draw(w.list, dt);
  },
  after(run, ctx, dt, cm) {
    if (run.disposed || !run.state?.game) return;
    const w = run.work, g = run.state.game, car = cm.entities.car;
    refuse.truck(run, dt); refuse.people(run, dt, car); refuse.things(run); refuse.cars(run, dt);
    if (w.knock > 0 && (w.knock -= dt) <= 0) run.audio?.thump?.(0.22);
    // the marks on the road: where the tail should stand, and where it is
    const next = nextStop(g), show = live(run) && next && !next.rated && (next.far ?? 99) < 60, d = show ? Math.abs((next.off ?? 99)) : 99;
    w.mark.visible = !!show; w.tail.visible = !!show && d < 14;
    if (show) {
      const s = STOPS[next.i], q = routePoint(ROUND, s.s, s.side * 1.4), y = w.road(q.x, q.z);
      w.mark.position.set(q.x, y + 0.07, q.z); w.mark.rotation.set(0, q.heading, 0); w.markIn.position.y = 0.012;
      const t = _a.set(0, 0, REFUSE.tail).applyMatrix4(run.vehicle.group.matrixWorld); w.tail.position.set(t.x, w.road(t.x, t.z) + 0.1, t.z); w.tail.rotation.set(0, car.heading, 0);
      w.tail.material.color.setHex(d < REFUSE.perfect ? GOOD : d < REFUSE.good ? NEAR : FAR); w.markIn.material.opacity = 0.45 + 0.2 * Math.sin(w.t * 5);
    }
    // while they load: the tail, the two at work, who waits behind them
    const working = live(run) && !!g.at && g.crew.some((c) => c.mode !== 'step') && Math.abs(car.speed || 0) < 0.4 && !cm.keys.forward && !cm.keys.backward && !car.cockpitShown;
    w.view = clamp(w.view + (working ? dt / 0.9 : -dt / 0.55), 0, 1);
    if (w.view > 0 && ctx.camera) {
      const k = ease(w.view), cam = ctx.camera, side = g.at || w.lastAt ? -(g.at || w.lastAt).side : 1; if (g.at) w.lastAt = g.at;
      _a.set(side * 5.0, 3.5, -10.6).applyMatrix4(run.vehicle.group.matrixWorld); _a.y = Math.max(_a.y, groundHeight(_a.x, _a.z) + 1.6); _b.set(side * -0.9, QUALITY.mobile ? 2 : 1.25, -4.4).applyMatrix4(run.vehicle.group.matrixWorld);
      _m.lookAt(_a, _b, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(_a, k); cam.quaternion.slerp(_q, k); cam.updateMatrixWorld();
    }
    // backwards to the gate: from above, as a lorry's own cameras show it (left stays left); then the load going down
    const D = REFUSE.gate, docking = !!g.done || live(run) && !!g.dock && !car.cockpitShown && Math.hypot(car.position.x - D.x, car.position.z - D.z) < 21 && ((car.speed || 0) < 0.4 || w.above > 0.5);
    w.above = clamp((w.above || 0) + (docking ? dt / 1.1 : -dt / 0.7), 0, 1); w.aside = clamp((w.aside || 0) + (g.tip > 0 || g.done ? dt / 1.4 : -dt), 0, 1);
    if (w.above > 0 && ctx.camera) {
      const cam = ctx.camera, k = ease(w.above), T = run.vehicle.group.matrixWorld;
      _a.set(0, 19, -1.5).applyMatrix4(T); _b.set(0, 0, -2.8).applyMatrix4(T); _m.lookAt(_a, _b, _c.set(Math.sin(car.heading), 0, Math.cos(car.heading))); _q.setFromRotationMatrix(_m);
      if (w.aside > 0) { const s = ease(w.aside); _p.set(D.x + D.nx * 9.5 + D.nz * 8.5, car.position.y + 4.6, D.z + D.nz * 9.5 - D.nx * 8.5); _m.lookAt(_p, _b.set(D.x + D.nx * 3.2, car.position.y + 1.9, D.z + D.nz * 3.2), UP); _a.lerp(_p, s); _q.slerp(_q3.setFromRotationMatrix(_m), s); }
      cam.position.lerp(_a, k); cam.quaternion.slerp(_q, k); cam.updateMatrixWorld();
    }
    w.shake.apply(ctx.camera, dt);
    run.workParticles?.update(dt, ctx.camera);
  }
};
// Standing on the step, a hand on each handle, the knees a little bent
const STEP_POSE = { hip: [0, 0.92, -0.06], hipR: [0.1, 0, 0], spine: [0.04, 0, 0], head: [-0.05, 0, 0], hands: [[0.3, 1.2, 0.3], [-0.3, 1.2, 0.3]], elbows: [[0.7, -0.6, -0.4], [-0.7, -0.6, -0.4]], feet: [[0.13, 0.08, 0.02], [-0.13, 0.08, -0.03]], feetR: [[0, 0.15, 0], [0, -0.15, 0]], knees: [[0.15, 0, 1], [-0.15, 0, 1]] };

export const REFUSE_FEATURES = { refuse };
