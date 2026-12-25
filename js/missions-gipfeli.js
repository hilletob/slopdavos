import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight } from './terrain.js';
import { painted } from './missions-props.js';
import './mission-counter.js';
import { Cast, ease, fewer, waveElbow, waveTarget } from './mission-people.js';
import { rescueHud } from './missions-blaulicht.js';
import { chime, live, tone } from './police-kit.js';
import { GIPFELI, GIPFELI_ROUTE, gipfeliPoints, landing, nextSide, stepGipfeli, swingAt, throwEnd, throwStart, warmth } from './missions-data-gipfeli.js';
import { routePoint } from './missions-data-work.js';
import { msg } from './messages.js';

// js/missions-gipfeli.js
// The runtime of the Gipfeli round (js/missions-data-gipfeli.js has the rules): the basket on the bike's bars with the bags in
// it, the ring that shows where a bag comes down, the bags in the air, and those who wait before their doors: they wave,
// watch the bag come, step towards it and catch it with both hands. Everything goes with the run.
// (hud-kit)

// (who waits on a summer afternoon; the town's clothes are js/mission-counter.js's)
const FOLK = [{ model: 'f01', outfit: 'own', female: true, seed: 0.21 }, { model: 'm02', outfit: 'townBlue', seed: 0.62 }, { model: 'f04', outfit: 'townSand', female: true, seed: 0.44 }, { model: 'm04', outfit: 'own', seed: 0.81 }, { model: 'f02', outfit: 'townBlue', female: true, seed: 0.33 }, { model: 'm02', outfit: 'own', seed: 0.12 }];
const POOL = 6, FLYING = 9, DOTS = 9;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const lerp = (a, b, k) => a + (b - a) * k;
const ground = (_o, x, z) => surfaceHeight(x, z) + 0.01;
const vertex = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
const join = (parts) => { const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); for (const p of parts) p.dispose(); return g; };

/** A Gipfeli lying on its back: a crescent, thick in the middle */
function croissant(x, y, z, k = 1, ry = 0) {
  const parts = [];
  for (let i = -3; i <= 3; i++) { const a = i * 0.36, r = 0.022 - Math.abs(i) * 0.0042; parts.push(painted(new THREE.SphereGeometry(r * k, 7, 5), i % 2 ? 0xc9822f : 0xdb9a42).translate(Math.sin(a) * 0.05 * k, 0, (Math.cos(a) - 1) * 0.05 * k)); }
  return join(parts).rotateY(ry).translate(x, y, z);
}
/** The baker's paper bag, its edge rolled, two tips looking out */
function bagGeometry() {
  return join([painted(new THREE.BoxGeometry(0.17, 0.19, 0.085), 0xf0e4cc), painted(new THREE.BoxGeometry(0.174, 0.028, 0.089).translate(0, 0.08, 0), 0xd8c49c), painted(new THREE.BoxGeometry(0.09, 0.05, 0.088).translate(0, -0.01, 0), 0xb5422e), croissant(-0.035, 0.112, 0, 1.25, 0.4), croissant(0.04, 0.108, 0.005, 1.15, -0.5)]);
}
function basketGeometry() {
  const parts = [], wood = 0xa9793f, dark = 0x7d5427;
  for (let i = 0; i < 4; i++) { const y = i * 0.055, w = 0.19 + i * 0.008; parts.push(painted(new THREE.BoxGeometry(w * 2, 0.026, 0.014).translate(0, y, w * 0.72), i % 2 ? wood : dark), painted(new THREE.BoxGeometry(w * 2, 0.026, 0.014).translate(0, y, -w * 0.72), i % 2 ? dark : wood), painted(new THREE.BoxGeometry(0.014, 0.026, w * 1.44).translate(w, y, 0), i % 2 ? wood : dark), painted(new THREE.BoxGeometry(0.014, 0.026, w * 1.44).translate(-w, y, 0), i % 2 ? dark : wood)); }
  for (const x of [-0.19, 0, 0.19]) for (const z of [-0.14, 0.14]) parts.push(painted(new THREE.BoxGeometry(0.016, 0.22, 0.016).translate(x, 0.08, z), dark));
  parts.push(painted(new THREE.BoxGeometry(0.37, 0.012, 0.27).translate(0, -0.015, 0), dark));
  return join(parts);
}

const gipfeli = {
  setup(run) {
    const w = run.gip = { btn: 0, key: {}, T: 0, land: {} };
    w.hud = rescueHud(run, [{ id: 'warm', label: 'Warm', colour: '#ffb547' }, { id: 'bags', label: 'Bags', colour: '#e9d6ae' }]);
    const mat = w.mat = vertex(), geo = w.geo = bagGeometry();
    w.fly = Array.from({ length: FLYING }, () => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.visible = false; run.group.add(m); return m; });
    // the basket before the bars, its bags
    w.basket = new THREE.Group(); w.basket.name = 'GipfeliBasket';
    const box = new THREE.Mesh(basketGeometry(), vertex()); box.castShadow = true;
    w.load = new THREE.InstancedMesh(geo, mat, 8); w.load.frustumCulled = false;
    for (let i = 0; i < 8; i++) w.load.setMatrixAt(i, _m.compose(_a.set(-0.12 + (i % 4) * 0.08, 0.1 + (i > 3 ? 0.012 : 0), i > 3 ? 0.065 : -0.065), _q.setFromEuler(new THREE.Euler(0.08, (i % 3 - 1) * 0.2, (i % 2 ? 1 : -1) * 0.07)), _s.set(0.8, 0.9, 1)));
    w.basket.add(box, w.load);
    const bike = run.hooks.controllerManager.entities.cyclist;
    w.basket.position.set(0, 1.02, 0.62);
    (bike.leanPivot || bike.mesh)?.add(w.basket);
    // where the bag will come down: the ring, the way there; who waits next: rings at their feet
    const flat = (hex, o) => new THREE.MeshBasicNodeMaterial({ color: hex, transparent: true, opacity: o, depthWrite: false, depthTest: false });
    w.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.85, 34).rotateX(-Math.PI / 2), flat(0xffe14f, 0.95));
    w.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), flat(0xffe14f, 0.85), DOTS); w.dots.frustumCulled = false;
    w.feet = [0, 1, 2].map(() => new THREE.Mesh(new THREE.RingGeometry(0.72, 0.92, 34).rotateX(-Math.PI / 2), flat(0xffffff, 0.8)));
    for (const m of [w.ring, w.dots, ...w.feet]) { m.visible = false; m.renderOrder = 8; run.group.add(m); }
    // over the head of whom the next bag is for
    w.sign = new THREE.Mesh(geo, mat); w.sign.scale.setScalar(1.7); w.sign.visible = false; run.group.add(w.sign);
    // those who wait
    const n = fewer() ? 4 : POOL;
    w.cast = new Cast(run, n);
    w.pool = Array.from({ length: n }, (_, i) => { const o = FOLK[i % FOLK.length]; const bag = new THREE.Mesh(geo, mat); bag.visible = false; run.group.add(bag); return { f: w.cast.add(fewer() ? { ...o, model: o.female ? 'f04' : 'm02' } : o), q: null, bag, got: 0 }; });
    run.button('up', null);
    const hold = (side) => (on) => { w.btn = on ? side : 0; if (on) gipfeli.arm(run, side); else gipfeli.letGo(run); };
    // (the touch buttons stand from the right to the left)
    run.actions([
      { id: 'g-right', kind: 'hold', primary: true, label: 'Throw right', touchLabel: 'Right', glyph: '↷', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'b', run: hold(-1) },
      { id: 'g-left', kind: 'hold', primary: true, label: 'Throw left', touchLabel: 'Left', glyph: '↶', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'x', run: hold(1) },
      { id: 'g-next', kind: 'hold', label: 'To the next one', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', touch: false, run: hold(0) }
    ], { replace: false });
    run.vehiclePanel({ label: 'Baker\'s bike' });
    run.listen(window, 'keyup', (e) => { if (w.key[e.code]) { w.key = {}; gipfeli.letGo(run); } }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn = 0; });
    run.cleanups.push(() => {
      w.basket.removeFromParent(); box.geometry.dispose(); box.material.dispose(); w.load.dispose(); geo.dispose(); mat.dispose();
    });
  },
  reset(run) {
    const w = run.gip;
    w.key = {}; w.btn = 0; w.hud.root.hidden = true; w.hud.clear(); w.farT = 0;
    for (const m of [...w.fly, w.ring, w.dots, w.sign, ...w.feet]) m.visible = false;
    for (const p of w.pool) { p.q = null; p.bag.visible = false; p.f.shown = false; }
  },
  teardown(run) { const w = run.gip; if (w) w.basket.removeFromParent(); if (run.hooks.cameraSystem) run.hooks.cameraSystem.lookShare = 0; },
  key(run, e) {
    const w = run.gip, side = { KeyQ: 1, KeyE: -1, Space: 0 }[e.code];
    if (side === undefined || run.phase === 'intro' || !live(run)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || w.key[e.code]) return;
    w.key = { [e.code]: true };
    gipfeli.arm(run, side);
  },
  arm(run, side) { const g = run.state?.gipfeli; if (g && run.phase === 'running') throwStart(g, side || nextSide(g)); },
  letGo(run) { const g = run.state?.gipfeli, b = run.gip.bike; if (g && b && run.phase === 'running') throwEnd(g, b); else if (g) g.arm = null; },
  update(run, ctx, dt, cm) {
    const w = run.gip, g = run.state?.gipfeli, e = cm.entities.cyclist;
    if (!g) return;
    w.hud.root.hidden = !live(run);
    w.bike = { x: e.position.x, z: e.position.z, heading: e.heading, speed: Math.max(0, e.speed || 0) };
    if (run.phase !== 'running') return;
    w.T += dt;
    stepGipfeli(g, w.bike, Math.min(dt, 0.1));
    for (const o of g.events) gipfeli.event(run, o);
    g.events.length = 0;
    w.farT = g.back ? (w.farT || 0) + dt : 1.6;
    if (w.farT > 3) { w.farT = -3; w.hud.flash('Back to the road: they are waiting', '', 2); }
  },
  event(run, e) {
    const w = run.gip, H = w.hud, g = run.state.gipfeli;
    if (e.kind === 'throw') tone(run, [[520, 0, 0.14, 300]], { type: 'triangle', level: 0.05 });
    else if (e.kind === 'catch') {
      const word = e.how === 'caught' ? msg(e.quick ? 'Into the hands, at full speed +{n}' : 'Into the hands +{n}', (p) => `${p.q ? 'In voller Fahrt in die Hände' : 'Direkt in die Hände'} +${p.n}`, { n: e.got, q: e.quick }) : e.how === 'step' ? msg('Got it +{n}', 'Gefangen +{n}', { n: e.got }) : msg('Before the door +{n}', 'Vor die Tür +{n}', { n: e.got });
      H.flash(word, e.how === 'caught' ? 'is-gold' : e.how === 'step' ? 'is-good' : '', 1.2);
      tone(run, e.how === 'caught' ? [[784, 0, 0.08], [1175, 0.07, 0.16]] : [[660, 0, 0.12]], { level: 0.08 });
      const p = w.pool.find((o) => o.q?.i === e.stop); if (p) p.got = e.how === 'door' ? 0 : 0.001;
    } else if (e.kind === 'lost') { H.flash('In the road', 'is-bad', 1.1); tone(run, [[262, 0, 0.16]], { level: 0.06 }); }
    else if (e.kind === 'missed') { H.flash('Somebody went without', 'is-bad', 1.4); chime(run, false); }
    else if (e.kind === 'crash') { H.flash(msg('Careful! −{n}', 'Vorsicht! −{n}', { n: e.n }), 'is-bad', 1.4); run.audio?.thump?.(0.4); }
    else if (e.kind === 'empty') H.flash('The basket is empty', 'is-bad', 1.4);
    else if (e.kind === 'done') { H.flash(e.n ? msg('Done! Quick round +{n}', 'Geschafft! Schnelle Runde +{n}', { n: e.n }) : 'Done!', 'is-gold', 3); void g; }
  },
  after(run, ctx, dt, cm) {
    const w = run.gip, g = run.state?.gipfeli, b = w.bike;
    if (!g || !b || run.disposed) return;
    dt = Math.min(dt, 0.05);
    // (seven bags lie on top: what one sees of the two dozen)
    w.load.count = Math.min(8, Math.ceil(g.bags / 3));
    // the ring and the way there, while the arm swings
    const a = g.arm;
    w.ring.visible = w.dots.visible = !!a;
    const y0 = (cm?.entities.cyclist.position.y ?? surfaceHeight(b.x, b.z)) + 1.25;
    if (a) {
      const to = landing(b, a.side, swingAt(a.t), GIPFELI, w.land), y = surfaceHeight(to.x, to.z), on = g.stops.some((q) => q.state === 'wait' && Math.hypot(q.px - to.x, q.pz - to.z) < GIPFELI.step);
      w.ring.position.set(to.x, y + 0.07, to.z); w.ring.material.color.set(on ? 0x5dff9a : 0xffe14f); w.dots.material.color.copy(w.ring.material.color);
      for (let i = 0; i < DOTS; i++) { const k = (i + 1) / (DOTS + 1); w.dots.setMatrixAt(i, _m.makeTranslation(lerp(b.x, to.x, k), gipfeli.arc(y0, y + 0.3, to.T, k), lerp(b.z, to.z, k))); }
      w.dots.instanceMatrix.needsUpdate = true;
    }
    // the bags in the air, and those that lie about
    const list = g.air.filter((o) => o.state !== 'hands').slice(-FLYING);
    w.fly.forEach((m, i) => {
      const o = list[i]; m.visible = !!o; if (!o) return;
      const k = Math.min(1, o.t / o.T), hands = o.stop >= 0, y = surfaceHeight(o.x, o.z), end = o.state === 'air' && hands ? y + 1.12 : y + 0.09;
      o.y0 ??= y0;
      m.position.set(lerp(o.x0, o.x, k), gipfeli.arc(o.y0, end, o.T, k), lerp(o.z0, o.z, k));
      m.rotation.set(o.state === 'air' ? k * 7 : 1.45, o.id * 1.3, 0);
    });
    gipfeli.people(run, dt, b);
    // (a glance to the side of the throw: one wants to see it caught)
    const cs = run.hooks.cameraSystem, fly = g.air.find((o) => o.state === 'air' || o.t < o.T + 0.55), side = a?.side ?? fly?.side ?? 0;
    // (after the throw it follows the one who catches, who falls behind quickly: up to 75 degrees round)
    const turn = fly ? Math.atan2(fly.x - b.x, fly.z - b.z) - b.heading : 0, want = fly && !a ? side * Math.min(1.3, Math.max(0.6, Math.abs(turn - Math.round(turn / 6.28319) * 6.28319) * 0.95)) : side * 0.45;
    if (live(run) && !cs.isDragging) { w.glance = (w.glance || 0) + (want - (w.glance || 0)) * (1 - Math.exp(-dt * (fly && !a ? 6 : side ? 3.6 : 2))); if (side || Math.abs(w.glance) > 0.004) cs.orbitYawOffset = w.glance; }
    cs.lookShare = live(run) && !cs.isDragging ? 1 : 0;
    w.hud.update(dt, { points: gipfeliPoints(g), mult: Math.min(5, 1 + Math.floor(g.streak.level)), rows: { warm: { f: warmth(g), text: '' }, bags: { f: g.bags / GIPFELI.bags, text: String(g.bags) } } });
  },
  /** The height of a throw from y0 to y1 at the share k of its time */
  arc: (y0, y1, T, k) => { const t = k * T; return y0 + ((y1 - y0) / T + 4.905 * T) * t - 4.905 * t * t; },
  people(run, dt, b) {
    const w = run.gip, g = run.state.gipfeli;
    for (const p of w.pool) if (p.q && (g.s > p.q.at + 45 || g.stops[p.q.i] !== p.q)) { p.q = null; p.bag.visible = false; }
    for (const q of g.stops) {
      if (q.at < g.s - 12 || q.at > g.s + 150 || w.pool.some((p) => p.q === q)) continue;
      const p = w.pool.filter((o) => !o.q).sort((x, y) => ((x.i ?? 0) - (y.i ?? 0)))[q.i % Math.max(1, w.pool.filter((o) => !o.q).length)];
      if (!p) break;
      p.q = q; p.got = 0; p.bag.visible = false; p.x = q.px; p.z = q.pz;
      const at = routePoint(GIPFELI_ROUTE, q.at);
      p.yaw = Math.atan2(at.x - q.px, at.z - q.pz);
      p.f.place(q.px, q.pz, p.yaw, ground);
    }
    let ring = 0;
    for (const m of w.feet) m.visible = false;
    const next = g.stops.find((q) => q.state === 'wait' && q.at > g.s - 3);
    w.sign.visible = false;
    for (const p of w.pool) {
      const { q, f } = p;
      f.shown = !!q;
      if (!q) continue;
      const far = Math.hypot(b.x - f.x, b.z - f.z), come = g.air.find((o) => o.state === 'air' && o.stop === q.i), waits = q.state === 'wait';
      if (waits && ring < w.feet.length && far < 110) { const m = w.feet[ring++]; m.visible = true; m.position.set(q.px, surfaceHeight(q.px, q.pz) + 0.05, q.pz); m.material.color.set(q === next ? 0xffd45e : 0xffffff); }
      if (q === next && far < 120) { const k = 1 + Math.min(1.6, far / 40); w.sign.visible = true; w.sign.scale.setScalar(1.3 * k); w.sign.position.set(f.x, surfaceHeight(f.x, f.z) + 2.15 + 0.17 * k + 0.07 * Math.sin(w.T * 4), f.z); w.sign.rotation.y = w.T * 1.8; }
      // where they stand: at their place, running along, a step towards the bag that comes
      let tx = q.px, tz = q.pz, most = q.run ? 3.4 : 1.8, yaw = q.run && !come && far > 9 ? routePoint(GIPFELI_ROUTE, q.at).heading : Math.atan2(b.x - f.x, b.z - f.z);
      if (!waits && !p.stay) p.stay = { x: f.x, z: f.z };
      if (waits) p.stay = null; else { tx = p.stay.x; tz = p.stay.z; }
      if (come) { const d = Math.hypot(come.x - q.px, come.z - q.pz), k = Math.min(1, 1.7 / Math.max(0.01, d)); if (d > 0.25) { tx = lerp(q.px, come.x, k * 0.85); tz = lerp(q.pz, come.z, k * 0.85); most = 3.6; } yaw = Math.atan2(come.x0 - f.x, come.z0 - f.z); }
      f.walk(dt, tx, tz, most, yaw, ground);
      const y = ground(null, f.x, f.z), s = Math.sin(f.yaw), c = Math.cos(f.yaw);
      if (p.got > 0) p.got += dt;
      const hands = (x, yy, z, k) => { f.reach(0, _a.set(x + c * 0.09, yy, z - s * 0.09), _b.set(c, -0.8, -s), k); f.reach(1, _a.set(x - c * 0.09, yy, z + s * 0.09), _b.set(-c, -0.8, s), k); };
      if (come) {
        // both hands up to the bag, out to it as it comes in
        const left = come.T - come.t, k = ease(1 - left / 0.55), hx = f.x + s * 0.42, hz = f.z + c * 0.42;
        hands(hx, y + lerp(1.0, 1.3, k), hz, Math.max(0.2, k));
      } else if (p.got > 0) {
        const k = Math.min(1, p.got * 3), hx = f.x + s * 0.3, hz = f.z + c * 0.3, hy = y + lerp(1.22, 1.1, k);
        p.bag.visible = true; p.bag.position.set(hx, hy + 0.05, hz); p.bag.rotation.set(0, f.yaw, 0);
        if (p.got > 0.9 && p.got < 2.6 && q.left <= 0) { f.reach(0, _a.set(hx, hy, hz), _b.set(c, -0.8, -s), 1); f.reach(1, waveTarget(_a, f, y, w.T), waveElbow(_b, f), 1); } else hands(hx, hy, hz, 1);
      } else if (waits && far < 60 && !q.run) f.reach(1, waveTarget(_a, f, y, w.T + q.i), waveElbow(_b, f), Math.min(1, (60 - far) / 8));
      const lit = f.mesh.material.userData.lit; if (lit) lit.value = waits ? 0.3 : 0.12; // (they stand out from the shade of the houses)
      f.look(dt, come ? _a.set(lerp(come.x0, come.x, come.t / come.T), y + 1.7, lerp(come.z0, come.z, come.t / come.T)) : _a.set(b.x, y + 1.4, b.z), q.run && far > 14 ? 0 : 0.9);
    }
    w.cast.flush();
  }
};
export const GIPFELI_FEATURES = { gipfeli };
