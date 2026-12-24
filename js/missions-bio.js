import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight } from './terrain.js';
import { multiplier } from './missions-data-snowwork.js';
import { BIO2, KITCHENS, PIECES, createBio, grip, stepBio, wayOf } from './missions-data-bio.js';
import { BIO_BARREL, BIO_BED_SLOTS, BIO_FLARE, BIO_HOPPER, BIO_ROUTE, bioGuide, byHopper } from './missions-data-rural.js';
import { addRouteOverlay, barrelGeometry, buildPlant } from './missions-rural.js';
import { Cast, OUTFITS } from './mission-people.js';
import { rescueHud } from './missions-blaulicht.js';
import { boxAt, chime, handBar, live, tone, vertexMat } from './police-kit.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { msg } from './messages.js';
import { t } from './i18n.js';

// js/missions-bio.js
// The runtime of the kitchen waste round (js/missions-data-bio.js has the rules, js/missions-rural.js the open transporter and the
// plant): the barrels at the kitchens and on the bed, the grate at the tail with what slides down it, the man of the crew, the
// digester's pressure with its flare.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k);
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), ONE = new THREE.Vector3(1, 1, 1);
// the grate in the truck's frame: from under the barrel's mouth down to over the bed's end
const TOP = new THREE.Vector3(0, 2.52, -0.55), END = new THREE.Vector3(0, 1.82, -2.45), HALF = 0.42, BIG = 2.5;
OUTFITS.bioCrew = { top: 0x5f9a35, hem: 0.86, puff: 0.016, legs: 0x2e3a33, hands: 0xe8d44a, shoes: 0x1d1a18, glow: 0.05, band: 0xe3e8ec, bands: [1.16, 1.21, 0.98, 1.03] };

const ball = (r, hex, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, d = 9) => painted(new THREE.SphereGeometry(r, d, 7).scale(sx, sy, sz).translate(x, y, z), hex);
const crumple = (g, k) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + k * Math.sin(x * 61 + 1) * Math.sin(y * 53 + 2) * Math.sin(z * 67); P.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; };
/** What comes over the grate, about life size */
const SHAPES = {
  peel: () => [0, 1, 2].map((i) => painted(new THREE.TorusGeometry(0.035 - i * 0.004, 0.009, 5, 12, 4.4).scale(1, 1, 0.8).rotateX(0.5 + i).rotateY(i * 2).translate(i * 0.03 - 0.03, 0.03, 0.01 * i), i % 2 ? 0xc98a45 : 0xb5702c)),
  lettuce: () => [ball(0.05, 0x8fc04a, 0, 0.03, 0, 1.3, 0.55, 1), ball(0.042, 0xb6d873, 0.03, 0.045, 0.02, 1.1, 0.5, 1.2), ball(0.036, 0x6fa336, -0.045, 0.035, -0.015, 1, 0.6, 1.2)].map((g) => crumple(g, 0.45)),
  bread: () => [ball(0.055, 0xa56a2c, 0, 0.035, 0, 1.15, 0.62, 0.85), boxAt(0.1, 0.012, 0.075, 0xeed9ae, 0, 0.012, 0)],
  banana: () => [painted(new THREE.TorusGeometry(0.06, 0.017, 7, 14, 2.1).rotateX(Math.PI / 2).translate(0, 0.018, -0.03), 0xe3bd2f), painted(new THREE.TorusGeometry(0.052, 0.014, 6, 12, 1.7).rotateX(Math.PI / 2 + 0.5).translate(0.02, 0.03, -0.01), 0xc9992a), ball(0.012, 0x3a2a18, 0.058, 0.018, -0.03)],
  egg: () => [painted(new THREE.SphereGeometry(0.028, 12, 8, 0, 6.283, 0, 1.6).rotateX(2.6).translate(-0.025, 0.026, 0), 0xe9cfae), painted(new THREE.SphereGeometry(0.027, 12, 8, 0, 6.283, 0, 1.5).rotateX(-0.6).translate(0.03, 0.012, 0.012), 0xe3c49e)],
  teabag: () => [boxAt(0.055, 0.016, 0.045, 0xc7a878, 0, 0.012, 0), boxAt(0.016, 0.002, 0.016, 0xf2efe6, 0.07, 0.012, 0.02), boxAt(0.045, 0.0016, 0.0016, 0xffffff, 0.045, 0.014, 0.01, 0, 0.4)],
  bag: () => [crumple(ball(0.062, 0xf4f8fb, 0, 0.045, 0, 1.25, 0.8, 1, 14), 0.8), crumple(ball(0.03, 0x2a7fd6, 0.035, 0.07, 0.02, 1.4, 0.4, 1, 10), 0.6)],
  fork: () => [boxAt(0.012, 0.004, 0.11, 0xd3d8dc, 0, 0.008, -0.02), boxAt(0.03, 0.004, 0.03, 0xd3d8dc, 0, 0.009, 0.045), ...[-1.5, -0.5, 0.5, 1.5].map((k) => boxAt(0.004, 0.004, 0.045, 0xd3d8dc, k * 0.0085, 0.01, 0.078))],
  foil: () => [crumple(ball(0.04, 0xcfd6dc, 0, 0.034, 0, 1, 0.9, 1.1, 14), 0.9)],
  capsule: () => [0, 1].map((i) => painted(new THREE.CylinderGeometry(0.013, 0.02, 0.028, 12).rotateX(i ? 1.4 : 0).translate(i * 0.05 - 0.02, 0.016, i * 0.012), i ? 0xb9862e : 0x7a2f8a)),
  cork: () => [painted(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 14).translate(0, 0.006, 0), 0xd23a2e), painted(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 14).rotateX(0.7).translate(0.045, 0.012, 0.01), 0x2c8f4e), painted(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 14).rotateX(-0.5).translate(0.01, 0.012, -0.04), 0xe8b92c)],
  jar: () => [painted(new THREE.CylinderGeometry(0.03, 0.03, 0.075, 14).rotateZ(Math.PI / 2).translate(0, 0.03, 0), 0xbfe3dc), painted(new THREE.CylinderGeometry(0.031, 0.031, 0.015, 14).rotateZ(Math.PI / 2).translate(0.043, 0.03, 0), 0xc33a2a)]
};
const merged = (parts) => { const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); for (const p of parts) p.dispose(); return g; };

/** The grate: bars in a frame on two posts of the bed, the stretch within reach in green, the bin for what does not rot */
function buildGrate() {
  const L = TOP.distanceTo(END), a = Math.atan2(TOP.y - END.y, TOP.z - END.z), root = new THREE.Group(), parts = [], steel = 0x9aa2a8;
  for (let i = -6; i <= 6; i++) parts.push(boxAt(0.012, 0.014, L, steel, (i / 6) * HALF, -0.01, 0));
  for (const s of [-1, 1]) parts.push(boxAt(0.03, 0.12, L + 0.06, 0x3f7a2e, s * (HALF + 0.02), 0.03, 0)); for (const s of [-1, 0, 1]) parts.push(boxAt(HALF * 2, 0.02, 0.03, steel, 0, -0.025, (s * L) / 2));
  const frame = new THREE.Mesh(merged(parts), vertexMat({ roughness: 0.42, metalness: 0.35 })); frame.castShadow = true;
  const [k0, k1] = BIO2.belt.window, zone = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, L * (k1 - k0)).rotateX(-Math.PI / 2).translate(0, 0.004, L / 2 - (L * (k0 + k1)) / 2), new THREE.MeshBasicNodeMaterial({ color: 0x5fe08a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
  const slope = new THREE.Group(); slope.add(frame, zone); slope.position.copy(TOP).lerp(END, 0.5); slope.rotation.x = -a; root.add(slope);
  const legs = new THREE.Mesh(merged([...[-1, 1].flatMap((s) => [boxAt(0.05, 0.86, 0.05, 0x3f7a2e, s * (HALF + 0.02), 1.4, -2.3), boxAt(0.05, 1.5, 0.05, 0x3f7a2e, s * (HALF + 0.02), 1.75, -0.6)]), boxAt(0.42, 0.4, 0.5, 0x6b7076, 0.92, 1.75, -1.75), boxAt(0.36, 0.02, 0.44, 0x24282c, 0.92, 1.95, -1.75)]), vertexMat({ roughness: 0.6 })); legs.castShadow = true; root.add(legs);
  root.name = 'Grate'; root.visible = false;
  return { root, zone, bin: new THREE.Vector3(0.92, 1.98, -1.75) };
}

const bioRound = {
  setup(run) {
    buildPlant(run);
    addRouteOverlay(run, BIO_ROUTE, () => { const g = run.state.game, n = g.stops.findIndex((s) => !s.done); return [...g.stops.map((s, i) => ({ x: s.x, z: s.z, label: s.street, done: s.done, next: i === n })), { x: BIO_HOPPER.x, z: BIO_HOPPER.z, label: t('Biogas plant'), square: true, next: n < 0 }]; }, '#8fd14f');
    const mat = vertexMat({ roughness: 0.6, side: THREE.DoubleSide }), w = run.work = { t: 0, view: 0, fov0: 0, feed: false, eye: new THREE.Vector3(), aim: new THREE.Vector3(), pieces: [], mat, flies: 0, stink: 0, flare: 0, from: null, crewAt: null, shapes: Object.fromEntries(Object.keys(PIECES).map((k) => [k, merged(SHAPES[k]())])) };
    w.full = run.storage(new THREE.InstancedMesh(barrelGeometry(0x5c6b28), mat, 7)); w.empty = run.storage(new THREE.InstancedMesh(barrelGeometry(0x14170f), mat, 13));
    for (const m of [w.full, w.empty]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; run.group.add(m); }
    w.grate = buildGrate(); run.vehicle.group.add(w.grate.root);
    run.cleanups.push(() => { w.grate.root.removeFromParent(); w.grate.root.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); for (const g of Object.values(w.shapes)) g.dispose(); if (w.fov0) { const c = run.hooks.cameraSystem.camera; c.fov = w.fov0; c.updateProjectionMatrix(); } });
    w.cast = new Cast(run, 1); w.man = w.cast.add({ model: 'm04', outfit: 'bioCrew', seed: 0.55 }); w.man.shown = false;
    w.rest = KITCHENS.map((s) => ({ x: s.x, y: surfaceHeight(s.x, s.z) + 0.12, z: s.z, yaw: s.heading }));
    w.hud = rescueHud(run, [{ id: 'load', label: 'Barrels', colour: '#8fd14f' }, { id: 'tilt', label: 'They tip', colour: '#4ade80', band: [0, 0.55] }]);
    w.bar = handBar(run);
    run.button('up', null);
    const busy = () => live(run) && (!!run.state?.game.belt || !!run.state?.game.dose);
    run.actions([{ id: 'bio-hand', kind: 'hold', primary: true, label: () => (run.state?.game.dose ? 'Feed the digester' : 'Grip it'), touchLabel: () => (run.state?.game.dose ? 'Feed' : 'Grip'), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: busy, run: (on) => bioRound.hand(run, on) }]);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.feed = false; }, { capture: true });
  },
  reset(run) { const w = run.work; bioRound.clear(run); w.feed = false; w.view = 0; w.bar.hide(); w.hud.clear(); w.hud.root.hidden = false; w.man.shown = false; w.grate.root.visible = false; run.state.game = createBio(run.state.game.seed); run.workParticles?.clear?.(); },
  clear(run) { for (const p of run.work.pieces) p.m.removeFromParent(); run.work.pieces = []; },
  key(run, e) {
    const g = run.state?.game; if (e.code !== 'Space' || run.phase === 'intro' || !g || !(g.belt || g.dose) || !live(run)) return; // (elsewhere Space is the handbrake)
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) bioRound.hand(run, true);
  },
  hand(run, on) { const g = run.state?.game; if (!g || !live(run)) return; if (g.belt) { if (on) grip(g); } else run.work.feed = !!on && !!g.dose; },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, car = cm.entities.car;
    w.t += dt;
    if (w.phase !== run.phase) { w.phase = run.phase; run.hooks.actions?.notify(); } // (the key bar: which keys count now)
    if (run.phase === 'running' && ctx.mode === 'car') {
      const truck = { x: car.position.x, z: car.position.z, heading: car.heading, speed: car.speed || 0, spin: car.angularVel || 0, hand: !!cm.handbrakeOn, feed: w.feed };
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepBio(g, truck, Math.min(left, 1 / 60));
      if (g.belt || (g.dose && !g.done)) { car.speed = 0; car.vx = car.vz = 0; car.angularVel = 0; }
      if (!g.stops.some((s) => !s.done)) { const p = bioGuide(car.position.x, car.position.z, g.guide); g.guide = p.s; g.guidePoint = p; }
      for (const e of g.events) bioRound.event(run, e);
      g.events.length = 0;
    }
    const up = g.barrels.filter((b) => !b.down).length, D = g.dose;
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: { load: { f: up / 6, text: `${up}/6` }, tilt: { f: g.barrels.length ? Math.max(g.ride.tip, Math.min(0.5, (g.ride.load || 0) * 0.5)) : 0, low: g.ride.tip > 0.4, colour: g.ride.tip > 0.4 ? '#f87171' : (g.ride.load || 0) > 0.95 ? '#ffc83d' : '#4ade80', hidden: !g.barrels.length || !!g.belt || !!D } } });
    if (D && !g.done) w.bar.show({ label: D.flare ? 'Too much gas: let go' : 'Gas pressure: hold Space, keep it in the green', band: BIO2.dose.band, at: D.p, done: D.fed / (BIO2.dose.need + 3) }); else w.bar.hide();
    bioRound.smell(run, dt, car, up);
  },
  event(run, e) {
    const w = run.work, H = w.hud, g = run.state.game;
    if (e.kind === 'stop') { H.flash(msg(['Rather far from the barrel +{n}', 'Well placed +{n}', 'Right beside it +{n}'][e.q], ['Etwas weit vom Fass +{n}', 'Gut gestellt +{n}', 'Genau daneben +{n}'][e.q], { n: e.got }), e.q === 2 ? 'is-gold' : e.q ? 'is-good' : '', 1.6); if (e.q) chime(run); w.from = e.s; bioRound.clear(run); w.pieces = g.belt.list.map((p) => { const m = new THREE.Mesh(w.shapes[p.what], w.mat); m.castShadow = true; m.visible = false; m.scale.setScalar(BIG); run.vehicle.group.add(m); return { p, m }; }); run.hooks.actions?.notify(); } else if (e.kind === 'grip') { H.flash(`+${e.got}`, 'is-good', 0.5); tone(run, [[640 + 30 * Math.min(12, g.grips), 0, 0.07], [880, 0.05, 0.06]], { level: 0.06 }); } else if (e.kind === 'wrong') { H.flash(msg('That rots: leave it in −{n}', 'Das verrottet: drinlassen −{n}', { n: e.cost }), 'is-bad', 1.1); chime(run, false); } else if (e.kind === 'missed') { H.flash(msg('Through the grate −{n}', 'Durchgerutscht −{n}', { n: e.cost }), 'is-bad', 1.1); tone(run, [[220, 0, 0.14, 150]], { type: 'square', level: 0.05 }); } else if (e.kind === 'empty') tone(run, [[190, 0, 0.04]], { level: 0.04 });
    else if (e.kind === 'loaded') { H.flash(e.all ? 'All on board: out to the Duchli Ranch, gently' : msg('Barrel {n} of 6 stands on the bed', 'Fass {n} von 6 steht auf der Ladefläche', { n: e.n }), 'is-gold', 2); bioRound.clear(run); run.audio?.thump?.(0.3); run.hooks.actions?.notify(); } else if (e.kind === 'spill') { H.flash(msg('A barrel is over! −{n}', 'Ein Fass ist umgekippt! −{n}', { n: e.cost }), 'is-bad', 2.2); run.audio?.thump?.(0.8); chime(run, false); w.splash = { b: e.b, n: 26 }; } else if (e.kind === 'plant') { H.flash(msg('{n} barrels upright +{p}', '{n} Fässer heil +{p}', { n: e.whole, p: e.got }), 'is-good', 2); chime(run); run.hooks.actions?.notify(); } else if (e.kind === 'done') { H.flash(msg('The digester is fed +{n}', 'Der Fermenter ist satt +{n}', { n: e.got }), 'is-gold', 2.4); chime(run); }
  },
  smell(run, dt, car, up) {
    const w = run.work, pb = particles(run), fx = Math.sin(car.heading), fz = Math.cos(car.heading), v = car.speed || 0;
    w.flies = up ? w.flies + dt * (4 + up * 3) * FX_SHARE : 0;
    while (w.flies >= 1) { w.flies--; const a = Math.random() * 6.28, r = 0.5 + Math.random(), z = -2.4 + Math.random() * 2.6; pb.spawn({ x: car.position.x + fx * z + Math.cos(a) * r, y: car.position.y + 1.6 + Math.random() * 1.1, z: car.position.z + fz * z + Math.sin(a) * r, vx: fx * v + (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 2, vz: fz * v + (Math.random() - 0.5) * 3, gravity: 0, life: 0.5, size0: 0.035, size1: 0.035, alpha: 1, r: 0.05, g: 0.05, b: 0.04 }); }
    if (w.splash && w.splash.n > 0) { const s = BIO_BED_SLOTS[w.splash.b.i], side = w.splash.b.side; for (let i = 0; i < 6 * FX_SHARE + 1 && w.splash.n > 0; i++, w.splash.n--) { _p.set(s[0] - side * 0.5, s[1] + 0.5, s[2]).applyMatrix4(run.vehicle.group.matrixWorld); pb.spawn({ x: _p.x, y: _p.y, z: _p.z, vx: fx * v * 0.7 - side * fz * 1.8 + (Math.random() - 0.5), vy: 1 + Math.random(), vz: fz * v * 0.7 + side * fx * 1.8 + (Math.random() - 0.5), gravity: 8, life: 0.9, size0: 0.12, size1: 0.3, alpha: 1, r: 0.34, g: 0.4, b: 0.13 }); } }
    const D = run.state.game.dose; if (!D) return;
    // too much gas: a flame over the plant's chimney
    const { x, y, z } = BIO_FLARE; w.flare += dt * (D.flare && !run.state.game.done ? 55 * FX_SHARE : 0);
    while (w.flare >= 1) { w.flare--; const k = Math.random(); pb.spawn({ x: x + (k - 0.5) * 0.3, y: y + 0.1, z: z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 0.6, vy: 3.5 + 2.5 * k, vz: (Math.random() - 0.5) * 0.6, gravity: -1, life: 0.55, size0: 0.55, size1: 0.15, alpha: 0.9, r: 1, g: 0.55 + 0.3 * k, b: 0.12 }); }
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera, car = cm.entities.car, V = run.vehicle.group;
    if (run.disposed || !g || run.phase === 'intro') { if (g) bioRound.barrels(run, car); return; }
    dt = Math.min(dt, 0.05); V.updateMatrixWorld(true);
    const b = g.belt, sorting = !!b; w.grate.root.visible = sorting; w.grate.zone.material.opacity = 0.34 + 0.1 * Math.sin(w.t * 5);
    // what slides down the grate, what is taken out into the bin
    for (const { p, m } of w.pieces) {
      const k = b ? wayOf(b, p) : null; m.visible = !!b && (p.out ? p.outT < 0.5 : k !== null);
      if (!m.visible) continue;
      const at = p.out ? p.outK : k, wob = Math.sin(at * 22 + p.spin); m.position.copy(TOP).lerp(END, at); m.position.x = p.side * (HALF - 0.12); m.position.y += 0.02 + 0.03 * Math.abs(wob); m.rotation.set(-0.35 + 0.25 * wob, p.spin + at * 1.4, 0.2 * wob);
      if (k !== null && !p.out && k > 0.96) m.position.y -= (k - 0.96) * 6;
      if (p.out) { const f = ease(clamp(p.outT / 0.45, 0, 1)); m.position.lerp(w.grate.bin, f); m.position.y += Math.sin(f * Math.PI) * 0.55; m.rotation.x += f * 5; }
    }
    bioRound.barrels(run, car); bioRound.crew(run, dt, car); w.cast.flush();
    // the camera at the grate, and at the plant (the hopper before, the tank and the flare behind)
    const D = g.dose, near = sorting || !!D; if (near && !w.fov0) w.fov0 = cam.fov;
    w.view = clamp(w.view + (near ? dt / 0.7 : -dt / 0.5), 0, 1);
    const small = innerHeight < 520;
    if (sorting) { w.eye.set(-0.75, 3.5, -4.55 - (small ? 0.4 : 0)).applyMatrix4(V.matrixWorld); w.aim.set(0.12, 2.2 - (small ? 0.2 : 0), -1.2).applyMatrix4(V.matrixWorld); } else if (D) { const y = surfaceHeight(BIO_HOPPER.x, BIO_HOPPER.z), [ex, ez] = byHopper(13.4, 6.4), [ax, az] = byHopper(-7.6, -4.7); w.eye.set(ex, Math.max(y + 6, surfaceHeight(ex, ez) + 3), ez); w.aim.set(ax, y + 2.2, az); }
    if (w.view > 0) { const k = ease(w.view); _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.fov = w.fov0 + ((D ? 52 : 46) - w.fov0) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } else if (w.fov0) { cam.fov = w.fov0; cam.updateProjectionMatrix(); w.fov0 = 0; }
    run.workParticles?.update(dt, cam);
  },
  /** Standing at the kitchens, going up, on the bed, over, tipped into the hopper */
  barrels(run, car) {
    const w = run.work, g = run.state.game, V = run.vehicle.group, b = g.belt, D = g.dose; let nf = 0, ne = 0;
    const put = (mesh, i, x, y, z, yaw, tilt = 0, roll = 0) => mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(tilt, yaw, roll, 'YXZ')), ONE)), bed = (x, y, z) => _a.set(x, y, z).applyMatrix4(V.matrixWorld);
    g.stops.forEach((s, i) => {
      const r = w.rest[i], on = g.barrels.find((q) => q.i === i);
      if (on) {
        const [x, y, z] = BIO_BED_SLOTS[i]; put(w.empty, ne++, r.x, r.y, r.z, r.yaw);
        const order = g.barrels.length - 1 - i, k = D ? clamp((D.fed / (BIO2.dose.need + 3)) * g.barrels.length - order, 0, 1) : 0;
        if (on.down) { bed(x - on.side * 0.2, y + BIO_BARREL.r, z); put(w.empty, ne++, _a.x, _a.y, _a.z, car.heading, 0, on.side * Math.PI * 0.5); return; }
        if (k > 0 && k < 1) { const e = Math.sin(Math.PI * k); bed(x, y, z); put(w.full, nf++, _a.x + (BIO_HOPPER.x - _a.x) * e * 0.7, _a.y + e, _a.z + (BIO_HOPPER.z - _a.z) * e * 0.7, car.heading, e * 2.3); return; }
        const last = g.barrels.filter((q) => !q.down).at(-1) === on, lean = clamp(-g.ride.side * 0.02, -0.08, 0.08) + (last ? -Math.sign(g.ride.side || 1) * g.ride.tip * 0.5 : 0), nod = clamp(g.ride.along * 0.012, -0.06, 0.06); bed(x, y, z); put(k >= 1 ? w.empty : w.full, k >= 1 ? ne++ : nf++, _a.x, _a.y, _a.z, car.heading, nod, lean); return;
      }
      if (b?.stop.i === i) {
        // up to the top of the grate, tipped over it, then down onto its place
        const end = b.list.at(-1).at + BIO2.belt.ride, up = ease(clamp(1 + b.t / BIO2.liftS, 0, 1)), down = ease(clamp((b.t - end + 0.7) / 0.9, 0, 1)), T = bed(TOP.x, TOP.y + 0.38, TOP.z + 0.62), S = BIO_BED_SLOTS[i];
        let x = r.x + (T.x - r.x) * up, y = r.y + (T.y - r.y) * up + 0.6 * Math.sin(Math.PI * up), z = r.z + (T.z - r.z) * up; const yaw = r.yaw + (car.heading - r.yaw) * up; if (down > 0) { const q = bed(...S); x += (q.x - x) * down; y += (q.y - y) * down + 0.4 * Math.sin(Math.PI * down); z += (q.z - z) * down; }
        put(w.full, nf++, x, y, z, yaw, -1.95 * ease(clamp((b.t + 0.5) / 0.6, 0, 1)) * (1 - down)); return;
      }
      put(w.full, nf++, r.x, r.y, r.z, r.yaw);
    });
    while (nf < 7) w.full.setMatrixAt(nf++, ZERO); while (ne < 13) w.empty.setMatrixAt(ne++, ZERO);
    w.full.instanceMatrix.needsUpdate = w.empty.instanceMatrix.needsUpdate = true;
  },
  crew(run, dt, car) {
    const w = run.work, g = run.state.game, f = w.man, s = g.belt?.stop, gr = (_o, x, z) => surfaceHeight(x, z);
    if (!s && !g.dose) { f.shown = false; w.crewAt = null; return; }
    const [hx, hz] = byHopper(0.5, -3.7), V = run.vehicle.group, at = s ? _a.set((s.side > 0 ? 1 : -1) * 1.75, 0, -1.75).applyMatrix4(V.matrixWorld) : _a.set(hx, 0, hz), x = at.x, z = at.z, yaw = Math.atan2(car.position.x - x, car.position.z - z);
    f.shown = true; if (w.crewAt !== (s || 'plant')) { w.crewAt = s || 'plant'; f.place(x, z, yaw, gr); } f.step(dt, x, z, yaw, gr);
    if (s) { const last = w.pieces.find(({ p }) => p.out && p.outT < 0.35), y = surfaceHeight(x, z); for (const i of [0, 1]) { _p.set(x + Math.sin(yaw) * 0.42 + (i ? -1 : 1) * Math.cos(yaw) * 0.2, y + 1.5 + (last && i ? 0.3 : 0.05 * Math.sin(w.t * 3 + i)), z + Math.cos(yaw) * 0.42 - (i ? -1 : 1) * Math.sin(yaw) * 0.2); f.reach(i, _p, new THREE.Vector3(0, -1, 0), 0.9); } f.look(dt, _p.copy(END).applyMatrix4(V.matrixWorld)); }
  }
};
export const BIO_FEATURES = { bioRound };
