import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { createToast, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound } from './missions-fx.js';
import { Cast, OUTFITS, beanie, ease, fewer, neckRing, ramp, waveElbow, waveTarget } from './mission-people.js';
import { SEATED } from './ambulance-interior.js';
import { stepKnock } from './missions-data-feuerwehr.js';
import { projectRoute, trailAt, trailLength } from './missions-data-wef.js';
import { CarPool } from './mission-cars.js';
import { createDog } from './police-dog.js';
import { Badges, Dressed, blueAction, blueKey, boxAt, chime, handBar, kitStyle, live, makeRoom, patrolCockpit, placeHud, releaseRoom, tone, vertexMat, wrapPi } from './police-kit.js';
import { snowHud } from './missions-snowhud.js';
import { chosenFigure } from './player-figure.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { CHASE, FORKS, LEGS, LOOP, PRINT_NAMES, TONI, TRACK, answerText, loopAt, onLoop, stepChase, stepTrack } from './missions-data-polizei.js';

// js/missions-polizei.js
// The runtime of the police's two calls (js/missions-data-polizei.js has the rules):
//   pursuit       the patrol car on the player's car; the one that flees, the colleagues behind and the car by the spikes are
//                 js/mission-cars.js, he drives by the rules round the traffic, which pulls over; spikes, sparks, the stop
//   trackingDog   the player as the handler on foot by the game's own walking, Ayla (js/police-dog.js) on the leash, the
//                 footprints in the snow, who to ask, what distracts her, Toni on his log
// Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1);
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const stepId = (run) => run.def.objectives[Math.min(run.index, run.def.objectives.length - 1)].id;

// =====================================================================================================================
// The pursuit
/** On the loop as a car lies on it: its axles on the line, the corners of the centreline cut */
function carOn(cm, s, lat, drift = 0) {
  const a = onLoop(s - 2.3, lat), b = onLoop(s + 2.3, lat), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, yaw = Math.atan2(b.x - a.x, b.z - a.z) + drift, y = cm.getGroundHeight(x, z, 'car'), f = cm.getGroundHeight(b.x, b.z, 'car'), k = cm.getGroundHeight(a.x, a.z, 'car');
  return { x, y: Math.max(y, (f + k) / 2), z, yaw, pitch: -Math.atan2(f - k, 4.6) };
}
const pursuit = {
  ownControls: (run) => live(run) && stepId(run) === 'arrest',
  setup(run) {
    patrolCockpit(run);
    const cm = run.hooks.controllerManager, few = fewer(), ground = (_o, x, z) => cm.getGroundHeight(x, z, 'person'), cast = new Cast(run, 4);
    const w = run.pu = {
      ground, cast, t: 0, few, shake: new CameraShake(), sound: new SlideSound(run.audio?.audio, 'tyre'), metal: new SlideSound(run.audio?.audio, 'metal'), draw: { yaw: 0, roll: 0, x: 0, z: 0 }, helper: null, cam: null,
      me: cast.add({ model: chosenFigure(), outfit: 'kapo', seed: 0.3 }), mate: cast.add({ model: 'm02', outfit: 'kapo', seed: 0.62, tall: 1.02 }), driver: cast.add({ model: 'm04', outfit: 'own', seed: 0.45 }), guard: cast.add({ model: few ? 'm02' : 'f04', outfit: 'kapoVis', seed: 0.7, female: !few })
    };
    w.pool = new CarPool(run, { kinds: { hatch: 1, police: 2 }, bodies: 3 });
    // the spikes: a folding lattice of steel with its points, half a carriageway wide, and its bag
    const parts = [], W = CHASE.half + CHASE.stripWide + 0.5;
    for (let i = 0; i < 9; i++) { const x = ((i + 0.5) / 9) * W; parts.push(boxAt(0.42, 0.02, 0.035, 0x2a2d31, x, 0.02, 0, 0, 0.85), boxAt(0.42, 0.02, 0.035, 0x2a2d31, x, 0.028, 0, 0, -0.85)); for (const z of [-0.12, 0, 0.12]) parts.push(painted(new THREE.ConeGeometry(0.012, 0.06, 5), 0xd9dde1).translate(x + z * 0.6, 0.06, z)); parts.push(boxAt(0.09, 0.012, 0.09, i % 2 ? 0xe8501a : 0xf1f3f3, x, 0.036, 0)); }
    w.spikes = new THREE.Mesh(mergeGeometries(parts), vertexMat({ metalness: 0.4, roughness: 0.4 })); w.spikes.castShadow = true; w.spikes.visible = false;
    w.stripe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 })); w.stripe.renderOrder = 3; w.stripe.visible = false;
    run.group.add(w.spikes, w.stripe);
    w.hud = snowHud(run, { gauge: { label: 'His nerves', green: [45, 100], max: 100 } }); placeHud(); w.toast = createToast(run); w.badges = new Badges(run); w.bar = handBar(run);
    run.blueLight = true;
    run.actions([blueAction(run, () => run.index < 2)], { replace: false });
  },
  reset(run) {
    const w = run.pu;
    run.blueLight = true; run.vehicle.blue = true; run.vehicle.work = false;
    w.cam = null; w.ended = 0; w.placed = false; w.spikes.visible = w.stripe.visible = false; w.badges.hide(); w.bar.hide(); w.toast.hide(); w.draw.yaw = onLoop(CHASE.start + CHASE.lead).yaw; w.guardAt = null;
    for (const f of w.cast.people) f.shown = false;
    releaseRoom(run);
  },
  teardown(run) { run.audio.siren(false); releaseRoom(run); run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) { if (run.index < 2) blueKey(run, e); },
  update(run, ctx, dt, cm) {
    const w = run.pu, st = run.state, g = st.game, car = cm.entities.car, driving = live(run) && ctx.mode === 'car' && run.index < 2;
    st.blue = !!run.blueLight; run.vehicle.blue = st.blue;
    run.audio.siren(driving && st.blue && run.phase === 'running');
    const h = car.heading, sp = car.speed || 0, me = loopAt(car.position.x, car.position.z, g.me.s), him = w.draw;
    if (!driving) { if (w.room) { w.room = false; releaseRoom(run); } if (g.caught) { car.speed *= Math.exp(-dt * 6); car.vx = car.vz = 0; for (const k of ['forward', 'backward', 'left', 'right']) cm.keys[k] = 0; } return; }
    // the traffic: it pulls over for the siren, for both of them; to him it is what lies in his way
    const who = [{ x: car.position.x, z: car.position.z, heading: h }, { x: him.x, z: him.z, heading: him.yaw }];
    if (st.blue) { makeRoom(run, who, dt); w.room = true; }
    if (run.phase !== 'running') { st.ride.has = false; return; }
    g.on = true;
    const others = [], tr = run.hooks.traffic;
    for (const list of [tr?.cars, tr?.buses, tr?.bikes, tr?.quads]) for (const v of list || []) {
      if (!v.edge && !v.parked || v.held) continue;
      const dx = v.x - him.x, dz = v.z - him.z; if (dx * dx + dz * dz > 8100) continue;
      const p = projectRoute(LOOP, v.x, v.z, g.s, 20, 100, _pr); if (p.d > 6.5) continue;
      const q = loopAt(v.x, v.z, g.s); others.push({ s: q.s, lat: q.lat, v: (v.speed || 0) * Math.max(0, Math.cos((v.yaw || 0) - onLoop(q.s).yaw)), half: v.halfWidth || 0.95 });
    }
    const knock = stepKnock(st, Math.sin(h) * sp + (car.vx || 0), Math.cos(h) * sp + (car.vz || 0), dt), his = Math.abs(g.gap) < 7.5 && Math.abs(me.lat - g.lat) < 3.2;
    const inp = { me: { s: me.s, lat: me.lat, v: sp, ok: me.off < 9 }, others, blue: st.blue, crash: knock && !his };
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { stepChase(g, Math.min(left, 1 / 60), inp); inp.crash = false; }
    for (const e of g.events) pursuit.event(run, e);
    g.events.length = 0;
  },
  event(run, e) {
    const w = run.pu, H = w.hud, g = run.state.game;
    if (e.kind === 'press') { H.flash(msg('He keeps looking in the mirror  x{n}', 'Er schaut dauernd in den Spiegel  x{n}', { n: e.mult }), 'is-good', 1.4); chime(run); }
    else if (e.kind === 'loose') H.flash('He draws away: close up again', 'is-bad', 1.4);
    else if (e.kind === 'strip') { H.flash(e.side > 0 ? 'Spikes ahead on the RIGHT half: hold the left!' : 'Spikes ahead on the LEFT half: hold the right!', 'is-gold', 3); tone(run, [[880, 0, 0.1], [880, 0.18, 0.1]], { level: 0.07 }); }
    else if (e.kind === 'flat') { H.flash(msg('Onto the spikes! Tyre {n} flat +{p}', 'In die Nägel! Reifen {n} platt +{p}', { n: e.n, p: e.pts }), 'is-gold', 2.4); run.audio?.thump?.(0.9); tone(run, [[210, 0, 0.5, 90]], { type: 'sawtooth', level: 0.05 }); w.shake.kick(0.015, { seconds: 0.4 }); }
    else if (e.kind === 'missed') H.flash('He slips past the spikes on the free half', 'is-bad', 2);
    else if (e.kind === 'slip') { H.flash('He slides: now!', 'is-good', 1); w.slide = 1.2; }
    else if (e.kind === 'ram') { H.flash('No ramming!  −80', 'is-bad', 1.8); run.audio?.thump?.(0.8); w.shake.kick(0.03, { seconds: 0.5 }); }
    else if (e.kind === 'crash') { w.toast.show(msg('Collision! −{n}', 'Kollision! −{n}', { n: 50 }), '#ff8f80', 1.6); run.audio?.thump?.(0.7); w.shake.kick(0.02, { seconds: 0.4 }); }
    else if (e.kind === 'helper') H.flash('Your colleagues close up behind: he cannot turn back', '', 2.4);
    else if (e.kind === 'caught') { H.flash(e.clean ? 'Stopped, without a scratch!' : 'Stopped!', 'is-gold', 3); chime(run); g.v = 0; }
    run.hooks.actions?.notify();
  },
  after(run, ctx, dt, cm) {
    const w = run.pu, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.toast.update(dt);
    const cam = ctx.camera, D = w.draw, car = cm.entities.car;
    // --- he
    w.slide = Math.max(0, (w.slide || 0) - dt);
    const drift = (g.v > 0.5 ? Math.atan2(-g.vlat, Math.max(4, g.v)) * 0.9 : 0) + Math.sin(w.t * 9) * 0.05 * Math.min(1, w.slide) + (g.flats ? Math.sin(w.t * 13) * 0.012 * g.flats * Math.min(1, g.v / 6) : 0), q = carOn(cm, g.s, g.lat, drift);
    D.yaw += wrapPi(q.yaw - D.yaw) * Math.min(1, dt * 12); D.x = q.x; D.z = q.z; D.y = q.y;
    const acc = (g.v - (w.pv ?? g.v)) / Math.max(dt, 1e-3); w.pv = g.v; D.dip = (D.dip || 0) + (clamp(-acc * 0.006, -0.03, 0.05) - (D.dip || 0)) * Math.min(1, dt * 7);
    D.roll += (clamp(g.vlat * 0.014, -0.05, 0.05) + (g.flats ? 0.018 * g.flats * (g.strips.find((s) => s.state === 'hit')?.side || 1) : 0) - D.roll) * Math.min(1, dt * 6);
    run.state.at = { x: q.x, z: q.z };
    const list = [{ body: 'hatch', paint: 0x7a1f2b, x: q.x, y: q.y - 0.025 * g.flats, z: q.z, yaw: D.yaw, pitch: q.pitch + D.dip, roll: D.roll, speed: g.v, brake: acc < -1.5 || g.v < 0.4, blink: g.caught ? 2 : 0 }];
    // --- the colleagues
    const H = g.helper;
    if (H.on) { const p = carOn(cm, H.s, H.lat); w.helperYaw = w.helperYaw === undefined ? p.yaw : w.helperYaw + wrapPi(p.yaw - w.helperYaw) * Math.min(1, dt * 10); list.push({ body: 'police', x: p.x, y: p.y, z: p.z, yaw: w.helperYaw, pitch: p.pitch, speed: H.v, brake: H.v < 1, blue: true, solid: Math.abs(H.s - g.me.s) > 8 || g.caught }); }
    const S = g.strips[g.strip], laid = S && S.state === 'laid' ? S : null, last = laid || (g.strip > 0 && g.s - g.strips[g.strip - 1].s < 40 ? g.strips[g.strip - 1] : null);
    w.spikes.visible = w.stripe.visible = false; w.guard.shown = false;
    if (last) {
      const at = onLoop(last.s, 0), y = cm.getGroundHeight(at.x, at.z, 'car');
      if (last === laid || g.s - last.s < 9) { w.spikes.visible = true; w.spikes.position.set(at.x, y + 0.012, at.z); w.spikes.rotation.y = at.yaw + (last.side > 0 ? Math.PI : 0); const c = onLoop(last.s, -last.side * CHASE.stripWide); w.spikes.position.x = c.x; w.spikes.position.z = c.z; }
      if (laid) { const p = onLoop(last.s - 9, -last.side * 1.35), k = 0.5 + 0.5 * Math.sin(w.t * 6); w.stripe.visible = run.index < 2; w.stripe.position.set(p.x, cm.getGroundHeight(p.x, p.z, 'car') + 0.05, p.z); w.stripe.rotation.y = p.yaw; w.stripe.scale.set(2.3, 1, 16); w.stripe.material.opacity = 0.14 + 0.2 * k; }
      const G = onLoop(last.s + 1.5, last.side * 4.5); // (who has laid them, at the kerb)
      if (w.guardAt !== last) { w.guardAt = last; w.guard.place(G.x, G.z, G.yaw + Math.PI, w.ground); }
      w.guard.shown = true; w.guard.step(dt, G.x, G.z, facing(G, D), w.ground); w.guard.look(dt, _v.set(D.x, D.y + 1, D.z), 0.8);
      const gy = w.ground(null, G.x, G.z); w.guard.reach(1, waveTarget(_a, w.guard, gy, w.t), waveElbow(_b, w.guard), last === laid ? 1 : 0);
      if (list.filter((c) => c.body === 'police').length < 2) { const P = onLoop(last.s + 17, last.side * 4.6); list.push({ body: 'police', x: P.x, y: cm.getGroundHeight(P.x, P.z, 'car'), z: P.z, yaw: P.yaw, speed: 0, blue: true, solid: false }); }
    }
    w.pool.draw(list, dt);
    // sparks off the rims, dust in a slide
    if (g.flats && g.v > 3 && live(run)) { const pb = particles(run), n = 26 * g.flats * FX_SHARE * dt; w.spark = (w.spark || 0) + n; while (w.spark >= 1) { w.spark--; const s = hash(w.t * 91 + w.spark) > 0.5 ? 1 : -1, c = Math.cos(D.yaw), sn = Math.sin(D.yaw); pb.spawn({ x: D.x + c * 0.8 * s - sn * 1.3, y: D.y + 0.06, z: D.z - sn * 0.8 * s - c * 1.3, vx: -sn * (2 + Math.random() * 4) + (Math.random() - 0.5) * 2, vy: 0.6 + Math.random() * 1.8, vz: -c * (2 + Math.random() * 4) + (Math.random() - 0.5) * 2, gravity: 7, drag: 0.6, life: 0.3 + Math.random() * 0.35, size0: 0.05, size1: 0.02, alpha: 1, r: 3, g: 1.6, b: 0.5, kind: 'lump' }); } }
    const far = Math.hypot(cam.position.x - D.x, cam.position.z - D.z), loud = clamp(1 - far / 60, 0, 1);
    w.sound.set(live(run) && w.slide > 0 ? loud * 0.6 : 0, 1); w.metal.set(live(run) && g.flats ? loud * 0.4 * Math.min(1, g.v / 8) : 0, 0.8);
    // --- the signs over it all
    const run2 = live(run) && run.index < 2 && run.phase === 'running';
    w.badges.show('him', cam, run2 ? { x: D.x, y: D.y + 2.5, z: D.z } : null, { big: `${Math.max(0, Math.round(g.gap))} m`, tone: g.gap < CHASE.close ? 'go' : 'stop', pulse: g.farT > 0, edge: Math.abs(g.gap) });
    // (once he is behind: which side he goes for, and what the patrol car covers)
    const behind = run2 && g.gap < -2 && g.gap > -32;
    if (behind) { const k = (lat) => 0.5 + lat / 7; w.bar.show({ label: 'Behind you: cover the side he picks, and brake', band: [k(g.me.lat - 1.1), k(g.me.lat + 1.1)], at: k(g.lat), done: g.holdT / CHASE.holdS }); } else w.bar.hide();
    const F = laid && onLoop(laid.s, -laid.side * 1.35), R = laid && onLoop(laid.s, laid.side * 1.5);
    w.badges.show('free', cam, F && run2 && laid.s > g.me.s ? { x: F.x, y: cm.getGroundHeight(F.x, F.z, 'car') + 3.4, z: F.z } : null, { text: 'Hold this half', tone: 'go', pulse: true });
    w.badges.show('spikes', cam, R && run2 && laid.s > g.me.s ? { x: R.x, y: cm.getGroundHeight(R.x, R.z, 'car') + 1.6, z: R.z } : null, { text: 'Spikes', tone: 'warn' });
    w.hud.update(dt, { points: Math.max(0, g.points), mult: g.mult, left: (g.chain % CHASE.chainS) / CHASE.chainS, load: g.nerve });
    pursuit.arrest(run, dt, cam, car);
    w.cast.flush(); run.workParticles?.update(dt, cam); w.shake.apply(cam, dt);
  },
  /** Stopped: out he comes with his hands up, one officer to either side */
  arrest(run, dt, cam, car) {
    const w = run.pu, g = run.state.game, D = w.draw, { me, mate, driver } = w;
    if (!g.caught) { me.shown = mate.shown = driver.shown = false; return; }
    w.ended += dt;
    const s = Math.sin(D.yaw), c = Math.cos(D.yaw), at = (x, z) => ({ x: D.x + c * x + s * z, z: D.z - s * x + c * z }), out = at(1.35, 0.35), stand = at(2.5, 0.1), hs = Math.sin(car.heading), hc = Math.cos(car.heading), my = { x: car.position.x + hc * 1.3, z: car.position.z - hs * 1.3 }, m1 = at(3.6, 2.4), m2 = at(3.4, -2.2), H = carOn(run.hooks.controllerManager, g.helper.s, g.helper.lat);
    if (!w.placed) { w.placed = true; driver.place(out.x, out.z, D.yaw + Math.PI / 2, w.ground); me.place(my.x, my.z, facing(my, stand), w.ground); const h = { x: H.x + Math.cos(H.yaw) * 1.3, z: H.z - Math.sin(H.yaw) * 1.3 }; mate.place(g.helper.on ? h.x : m2.x, g.helper.on ? h.z : m2.z, facing(h, stand), w.ground); }
    me.shown = w.ended > 0.8; mate.shown = w.ended > 0.5; driver.shown = w.ended > 1.5;
    if (me.shown) { me.walk(dt, m1.x, m1.z, 3.2, facing(m1, stand), w.ground); me.look(dt, _v.set(driver.x, D.y + 1.5, driver.z), 0.9); if (me.speed < 0.4) { const f = me.yaw; me.reach(0, _a.set(me.x + Math.sin(f) * 0.42 + Math.cos(f) * 0.12, D.y + 1.32, me.z + Math.cos(f) * 0.42 - Math.sin(f) * 0.12), _b.set(Math.cos(f), -0.8, -Math.sin(f)), 1); } }
    if (mate.shown) { mate.walk(dt, m2.x, m2.z, 3.4, facing(m2, stand), w.ground); mate.look(dt, _v.set(driver.x, D.y + 1.5, driver.z), 0.9); }
    if (driver.shown) { driver.walk(dt, stand.x, stand.z, 1.1, D.yaw + Math.PI / 2, w.ground); const k = ease(ramp(w.ended, 1.6, 2.4)), y = w.ground(null, driver.x, driver.z), f = driver.yaw; for (const i of [0, 1]) { const q = i ? -1 : 1; driver.reach(i, _a.set(driver.x + Math.cos(f) * 0.36 * q + Math.sin(f) * 0.12, y + 1.74, driver.z - Math.sin(f) * 0.36 * q + Math.cos(f) * 0.12), _b.set(Math.cos(f) * q, -0.3, -Math.sin(f) * q), k); } }
    // (round the two cars, from the kerb side)
    if (live(run) || run.phase === 'done') {
      const p = at(7.4, 5.2 - Math.min(3, w.ended * 0.4)), C = w.cam || (w.cam = { p: cam.position.clone(), l: _c.set(D.x, D.y + 1, D.z).clone() }), k = 1 - Math.exp(-dt * 2);
      C.p.lerp(_a.set(p.x, D.y + 2.5, p.z), k); C.l.lerp(_b.set((D.x + stand.x) / 2, D.y + 1.05, (D.z + stand.z) / 2), k); C.p.y = Math.max(C.p.y, w.ground(null, C.p.x, C.p.z) + 0.8);
      cam.position.copy(C.p); cam.lookAt(C.l); cam.updateMatrixWorld();
    }
  }
};
const _pr = { s: 0, d: 0 };

// =====================================================================================================================
// The tracking dog
OUTFITS.toni = { top: 0x4a4f57, top2: 0x3d4149, split: 1.12, hem: 0.72, puff: 0.02, legs: 0x3a332c, hands: 0x2c2520, shoes: 0x2a211b, hair: 0xb9b5ad, gear: (h) => [...beanie(h, 0xa3262a, 0x841d21), neckRing(h, 0x8a6a3a, { y0: 1.44, y1: 1.54, wide: 0.016 })] };
const CARD = `
.pd-card { position: fixed; right: max(18px, env(safe-area-inset-right)); top: 34%; z-index: 13; width: 236px; padding: 10px 12px 12px; pointer-events: none; opacity: 0; transform: translateX(14px); transition: opacity 0.2s, transform 0.2s; } .pd-card.is-on { opacity: 1; transform: none; }
.pd-card h4 { margin: 0 0 7px; font: 700 13px/1.2 system-ui, sans-serif; } .pd-two { display: flex; gap: 8px; } .pd-two figure { margin: 0; flex: 1; } .pd-two canvas { display: block; width: 100%; border-radius: 8px; } .pd-two figcaption { margin-top: 4px; font: 600 10.5px/1.25 system-ui, sans-serif; opacity: 0.8; }
.pd-say { position: fixed; left: 50%; bottom: calc(128px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 13; max-width: min(560px, 88vw); padding: 10px 16px; pointer-events: none; text-align: center; font: 600 15px/1.35 system-ui, sans-serif; } .pd-say[hidden] { display: none; }
@media (max-width: 820px), (max-height: 520px) { .pd-card { width: 168px; top: 24%; padding: 7px 8px 8px; } .pd-card h4 { font-size: 11px; margin-bottom: 4px; } .pd-two figcaption { font-size: 9px; } .pd-say { font-size: 12px; bottom: 84px; padding: 7px 11px; } }
`;
// The prints, a pair of steps to a tile of 0.8 x 1.5 m (the way they go is up): soles pressed into the snow, dots of sticks
const INK = 'rgba(38, 52, 78, A)';
function drawPrints(x, kind, w, h, ink = 0.62) {
  const c = (a) => INK.replace('A', a), sole = (cx, cy, k, tread) => {
    x.save(); x.translate(cx, cy); x.scale(k, 1); x.fillStyle = c(ink * 0.55); x.beginPath(); x.ellipse(0, -h * 0.045, w * 0.062, h * 0.062, 0, 0, 7); x.ellipse(-w * 0.004, h * 0.045, w * 0.046, h * 0.035, 0, 0, 7); x.fill();
    x.fillStyle = c(ink); x.strokeStyle = c(ink); x.lineWidth = Math.max(1, h * 0.0065);
    if (tread === 'zigzag') for (let i = 0; i < 7; i++) { const y = -h * 0.095 + i * h * 0.0265, r = w * (i < 4 ? 0.05 : 0.036); x.beginPath(); for (let j = 0; j <= 6; j++) x.lineTo(-r + (2 * r * j) / 6, y + (j % 2 ? h * 0.01 : 0)); x.stroke(); }
    else for (let i = 0; i < 6; i++) for (let j = -1; j <= 1; j++) { x.beginPath(); x.arc(j * w * 0.03, -h * 0.09 + i * h * 0.032, w * 0.0105, 0, 7); x.fill(); }
    x.restore();
  }, dot = (cx, cy, r) => { x.fillStyle = c(ink * 1.25); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  if (kind === 'none') { for (const [cx, cy] of [[0.42, 0.72], [0.56, 0.36]]) for (const s of [-1, 1]) { x.fillStyle = c(ink); x.beginPath(); x.ellipse(cx * w + s * w * 0.02, cy * h, w * 0.015, h * 0.03, s * 0.15, 0, 7); x.fill(); } return; }
  const tread = kind === 'round' ? 'studs' : 'zigzag';
  sole(w * 0.38, h * 0.72, 1, tread); sole(w * 0.6, h * 0.27, -1, tread);
  if (kind === 'toni' || kind === 'round') dot(w * 0.82, h * 0.3, w * 0.022);
  if (kind === 'poles') { dot(w * 0.86, h * 0.68, w * 0.014); dot(w * 0.13, h * 0.24, w * 0.014); }
}
function printTexture(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 240;
  const x = c.getContext('2d'); drawPrints(x, kind, 128, 240, 0.7);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function printCanvas() { const c = document.createElement('canvas'); c.width = 128; c.height = 240; return c; }
function showPrint(c, kind) { const x = c.getContext('2d'); x.fillStyle = '#e9eff6'; x.fillRect(0, 0, 128, 240); drawPrints(x, kind, 128, 240, 0.85); }

const KINDS = ['toni', 'boots', 'poles', 'round', 'none'];
/** What catches her nose: small shapes, seen for a moment */
function lureMeshes() {
  const m = vertexMat({ roughness: 0.9 }), one = (parts) => { const q = new THREE.Mesh(mergeGeometries(parts), m); q.castShadow = true; q.visible = false; return q; };
  const cap = (r, l, hex, x, y, z, rx = 0, rz = 0) => painted(new THREE.CapsuleGeometry(r, l, 4, 9), hex).rotateX(rx).rotateZ(rz).translate(x, y, z), ball = (r, hex, x, y, z) => painted(new THREE.SphereGeometry(r, 10, 8), hex).translate(x, y, z);
  const four = (hex, y, x, z, r, h) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => painted(new THREE.CylinderGeometry(r, r * 0.7, h, 6), hex).translate(a * x, y, b * z));
  return {
    cat: one([cap(0.075, 0.22, 0x3b3835, 0, 0.23, 0, Math.PI / 2), ball(0.068, 0x3b3835, 0, 0.33, 0.21), ...[-1, 1].map((s) => painted(new THREE.ConeGeometry(0.024, 0.05, 5), 0x3b3835).translate(s * 0.036, 0.4, 0.2)), ...four(0x3b3835, 0.1, 0.045, 0.12, 0.02, 0.2), cap(0.018, 0.24, 0x3b3835, 0, 0.36, -0.22, -0.4)]),
    squirrel: one([cap(0.045, 0.09, 0x7a3b1c, 0, 0.11, 0, 0.5), ball(0.038, 0x7a3b1c, 0, 0.2, 0.06), cap(0.04, 0.15, 0x8f4a24, 0, 0.17, -0.08, -0.35), ...four(0x7a3b1c, 0.03, 0.03, 0.04, 0.012, 0.06)]),
    deer: one([cap(0.16, 0.5, 0x7b5a3c, 0, 0.78, 0, Math.PI / 2), cap(0.07, 0.3, 0x7b5a3c, 0, 1.02, 0.36, 0.6), cap(0.055, 0.12, 0x6a4c32, 0, 1.23, 0.52, 1.3), ...four(0x5f4530, 0.34, 0.09, 0.26, 0.024, 0.68), ...[-1, 1].map((s) => painted(new THREE.ConeGeometry(0.03, 0.13, 6), 0x7b5a3c).rotateZ(-s * 0.8).translate(s * 0.08, 1.33, 0.46)), ball(0.06, 0xf1ede4, 0, 0.83, -0.42)]),
    sausage: one([painted(new THREE.CylinderGeometry(0.11, 0.09, 0.012, 16), 0xf4f2ec).translate(0, 0.02, 0), cap(0.018, 0.1, 0x8c3f22, 0, 0.045, 0, Math.PI / 2), painted(new THREE.BoxGeometry(0.07, 0.03, 0.05), 0xd9b06a).translate(0.05, 0.04, 0.04)])
  };
}

const trackingDog = {
  setup(run) {
    kitStyle();
    if (!document.getElementById('pd-css')) { const s = el('style', null, CARD); s.id = 'pd-css'; document.head.append(s); }
    const cm = run.hooks.controllerManager, few = fewer(), ground = (_o, x, z) => cm.getGroundHeight(x, z, 'person'), cast = new Cast(run, 4);
    const w = run.td = {
      ground, cast, few, t: 0, press: false, btn: false, key: false, say: 0, shake: new CameraShake(), dog: createDog(),
      me: cast.add({ model: chosenFigure(), outfit: 'kapoWinter', seed: 0.3 }), toni: cast.add({ model: 'm02', outfit: 'toni', seed: 0.8, tall: 0.97 }), a: cast.add({ model: few ? 'm02' : 'f01', outfit: 'greenJacket', seed: 0.4, female: !few }), b: cast.add({ model: few ? 'm02' : 'f04', outfit: 'fanScarf', seed: 0.9, female: !few })
    };
    w.dressed = new Dressed(run, w.me, ground);
    run.group.add(w.dog.group);
    // the leash: a ribbon that hangs by itself
    // (without an index: js/gpu-memory.js flattenDraws would write an indexed one out flat on a phone, and what is written here every frame would go astray)
    const N = 14, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 18), 3)); w.leashAt = new Float32Array((N + 1) * 3);
    w.leash = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd98a1f, side: THREE.DoubleSide })); w.leash.frustumCulled = false; w.leashN = N; run.group.add(w.leash);
    // the handler's headlamp: its glow on the snow about the dog, and by their own materials on whoever stands in it (no light of its own)
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gx = gc.getContext('2d'), gg = gx.createRadialGradient(64, 64, 4, 64, 64, 64); gg.addColorStop(0, 'rgba(255,246,224,1)'); gg.addColorStop(0.45, 'rgba(255,240,210,0.45)'); gg.addColorStop(1, 'rgba(255,236,200,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 128, 128);
    const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace;
    w.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 6, 6).toNonIndexed().rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); w.beam.renderOrder = 1; w.beam.frustumCulled = false; w.beamXZ = Float32Array.from(w.beam.geometry.attributes.position.array); run.group.add(w.beam);
    w.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); run.group.add(w.lamp);
    // the footprints
    const plane = new THREE.PlaneGeometry(0.8, 1.5).rotateX(-Math.PI / 2).rotateY(Math.PI), sets = Object.fromEntries(KINDS.map((k) => [k, []]));
    const lay = (kind, way, from, to, off = 0, fade = 0) => { for (let s = from + 0.75; s < to; s += 1.5) { const p = trailAt(way, s, { x: 0, z: 0, dx: 0, dz: 1 }), j = off + (hash(s * 3.1 + from) - 0.5) * 0.25; sets[kind].push({ x: p.x - p.dz * j, z: p.z + p.dx * j, dx: p.dx, dz: p.dz, fade }); } };
    LEGS.forEach((L, i) => { const len = trailLength(L); lay('toni', L, i ? 1.2 : 2, len - (i === LEGS.length - 1 ? 0 : 1.4), 0.12); });
    for (const f of FORKS) for (const a of f.arms) if (!a.right) lay(a.prints, a.way, 1.6, Math.min(a.len, 24), -0.08);
    w.prints = KINDS.map((k) => {
      const L = sets[k], mesh = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ map: printTexture(k), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }), Math.max(1, L.length));
      mesh.frustumCulled = false; mesh.renderOrder = 2; run.group.add(run.storage(mesh)); mesh.visible = false;
      return { mesh, list: L, kind: k };
    });
    w.lures = lureMeshes(); for (const m of Object.values(w.lures)) run.group.add(m);
    // the log he sits on
    const y = ground(null, TONI.x, TONI.z), log = new THREE.Mesh(mergeGeometries([painted(new THREE.CylinderGeometry(0.21, 0.23, 1.9, 14).rotateZ(Math.PI / 2), 0x5b4330), painted(new THREE.CylinderGeometry(0.212, 0.232, 1.86, 14, 1, false, -0.9, 1.8).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), 0xf0f4f8).translate(0, 0.02, 0)]), vertexMat({ roughness: 0.95 }));
    log.position.set(TONI.x - Math.sin(TONI.yaw) * 0.12, y + 0.2, TONI.z - Math.cos(TONI.yaw) * 0.12); log.rotation.y = TONI.yaw; log.castShadow = true; run.group.add(log);
    w.stick = new THREE.Mesh(mergeGeometries([painted(new THREE.CylinderGeometry(0.012, 0.01, 0.84, 7).translate(0, 0.42, 0), 0x4a2f1b), painted(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI).translate(-0.045, 0.84, 0), 0x4a2f1b)]), vertexMat()); run.group.add(w.stick);
    w.hud = snowHud(run, { gauge: { label: 'Leash', green: [TRACK.good[0], TRACK.good[1]], max: 10 } }); placeHud(); w.badges = new Badges(run); w.toast = createToast(run);
    const card = el('div', 'panel pd-card'), title = el('h4', null, t('Compare the footprints')), two = el('div', 'pd-two'), mk = (cap) => { const f = el('figure'), c = printCanvas(), k = el('figcaption', null, cap); f.append(c, k); two.append(f); return { c, k }; };
    w.his = mk(t('Toni')); w.this = mk(''); card.append(title, two); document.body.append(card); showPrint(w.his.c, 'toni'); w.card = card; w.cardKind = '';
    w.sayBox = el('div', 'panel pd-say'); w.sayBox.hidden = true; document.body.append(w.sayBox);
    run.cleanups.push(() => { card.remove(); w.sayBox.remove(); cm.personDriver = null; });
    run.listen(window, 'keyup', (e) => { if (e.code === 'KeyE') w.key = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = w.btn = false; });
    run.button('up', null);
    run.actions([
      { id: 'td-go', primary: true, label: '"Such!"', icon: 'i-sound', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => !run.state?.game.found, run: () => { w.press = true; } },
      { id: 'td-hold', kind: 'hold', primary: true, label: () => (run.state?.game.found ? 'Blanket' : 'Ask'), icon: 'i-hand', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'b', when: () => !!run.state?.game.found || (run.state?.game.askAt ?? -1) >= 0, run: (on) => { w.btn = on; } }
    ], { replace: false });
  },
  reset(run) {
    const w = run.td;
    run.hooks.controllerManager.personDriver = null;
    w.press = w.key = w.btn = false; w.sayBox.hidden = true; w.say = 0; w.card.classList.remove('is-on'); w.badges.hide(); w.toast.hide(); w.placed = false; w.askWas = -1; w.gold = false; w.cam = null; w.laid = false;
    w.toni.mesh.material.userData.dye?.top.value.setHex(OUTFITS.toni.top); w.toni.mesh.material.userData.dye?.top2.value.setHex(OUTFITS.toni.top2);
    for (const m of Object.values(w.lures)) m.visible = false;
    const s = run.def.start; w.dressed.start(s.x, s.z, s.heading);
  },
  key(run, e) {
    if (run.phase === 'intro' || !live(run)) return;
    const w = run.td;
    if (e.code === 'Space') { if (!e.repeat) w.press = true; } else if (e.code === 'KeyE') w.key = true; else return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  update(run, ctx, dt) {
    const w = run.td, g = run.state.game;
    if (run.phase !== 'running' || ctx.mode !== 'person') return;
    g.on = true;
    const inp = { x: ctx.x, z: ctx.z, go: w.press, hold: w.key || w.btn }; w.press = false;
    if (inp.go && !g.found) tone(run, [[520, 0, 0.09, 700], [640, 0.09, 0.12, 460]], { level: 0.07 });
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { stepTrack(g, Math.min(left, 1 / 60), inp); inp.go = false; }
    for (const e of g.events) trackingDog.event(run, e);
    g.events.length = 0;
    if (g.askAt !== w.askWas) { w.askWas = g.askAt; run.hooks.actions?.notify(); }
  },
  event(run, e) {
    const w = run.td, H = w.hud, bark = (n = 1) => { for (let i = 0; i < n; i++) tone(run, [[330 + 60 * hash(i), i * 0.24, 0.09, 190]], { type: 'sawtooth', level: 0.09 }); };
    if (e.kind === 'lead') { H.flash(msg('A fine leash x{n}', 'Schön an der Leine x{n}', { n: e.mult }), 'is-good', 1.2); chime(run); }
    else if (e.kind === 'chain') H.flash('The leash: neither taut nor slack', 'is-bad', 1.2);
    else if (e.kind === 'fork') H.flash('A fork: she casts about', '', 1.8);
    else if (e.kind === 'right') { H.flash(e.first ? msg('Right! She has him +{n}', 'Richtig! Sie hat ihn +{n}', { n: e.pts }) : msg('Back on the trail +{n}', 'Wieder auf der Spur +{n}', { n: e.pts }), e.first ? 'is-gold' : 'is-good', 1.8); chime(run); w.press = false; }
    else if (e.kind === 'nothing') { H.flash('Nothing here: back to the fork  −40', 'is-bad', 2); chime(run, false); }
    else if (e.kind === 'lure') { H.flash('Her head goes up!', 'is-bad', 1.4); if (e.what !== 'sausage') bark(1); }
    else if (e.kind === 'focus') { H.flash(msg('"Such!" She is back at work +{n}', '„Such!“ Sie arbeitet weiter +{n}', { n: e.pts }), 'is-gold', 1.4); chime(run); }
    else if (e.kind === 'off') { H.flash(run.state.game.lure?.what === 'sausage' ? 'She has eaten the sausage first' : 'Off she goes, after it …', 'is-bad', 2); bark(3); }
    else if (e.kind === 'false') H.flash('She was working: do not disturb  −15', 'is-bad', 1.4);
    else if (e.kind === 'answer') { w.sayBox.textContent = t(answerText(e.who)); w.sayBox.hidden = false; w.say = 7; H.flash('+30', 'is-good', 1); }
    else if (e.kind === 'found') { H.flash('She lies down: found!', 'is-gold', 2.6); bark(2); chime(run); run.hooks.actions?.notify(); }
    else if (e.kind === 'done') { run.hooks.controllerManager.personDriver = (_dt, m) => { m.entities.person.speed = 0; }; H.flash(msg('Toni is warm again +{n}', 'Toni hat wieder warm +{n}', { n: 700 }), 'is-gold', 3); chime(run); }
  },
  after(run, ctx, dt) {
    const w = run.td, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.toast.update(dt);
    const cam = ctx.camera, gr = w.ground;
    if (!w.laid) { // (once the ground stands: the winter's snow lies on it)
      w.laid = true;
      for (const P of w.prints) { P.list.forEach((o, i) => { const e = 0.6, n = _v.set(gr(null, o.x - e, o.z) - gr(null, o.x + e, o.z), 2 * e, gr(null, o.x, o.z - e) - gr(null, o.x, o.z + e)).normalize(); _q.setFromUnitVectors(UP, n).multiply(_q2.setFromAxisAngle(UP, Math.atan2(o.dx, o.dz))); P.mesh.setMatrixAt(i, _m.compose(_a.set(o.x, gr(null, o.x, o.z) + 0.03, o.z), _q, _s.set(1, 1, 1))); }); P.mesh.instanceMatrix.needsUpdate = true; P.mesh.visible = P.list.length > 0; }
    }
    // (the snow fills them)
    for (const P of w.prints) P.mesh.material.opacity = clamp(0.92 - g.t * 0.0016, 0.34, 0.92);
    const me = ctx.mode === 'person' ? w.dressed.step(dt) : w.me, my = gr(null, me.x, me.z);
    // --- the dog
    const dy = gr(null, g.x, g.z), fx = Math.sin(g.yaw) * 0.35, fz = Math.cos(g.yaw) * 0.35, pitch = -Math.atan2(gr(null, g.x + fx, g.z + fz) - gr(null, g.x - fx, g.z - fz), 0.7), v = Math.hypot(g.x - (w.dx ?? g.x), g.z - (w.dz ?? g.z)) / Math.max(dt, 1e-3); w.dx = g.x; w.dz = g.z; w.dv = (w.dv || 0) + (Math.min(6, v) - (w.dv || 0)) * Math.min(1, dt * 7);
    const toMe = wrapPi(facing(g, me) - g.yaw), sit = g.mode === 'false' && g.shut?.[g.arm];
    w.dog.pose(dt, { x: g.x, y: dy, z: g.z, yaw: g.yaw, pitch, v: w.dv, nose: g.nose, tail: g.tail, pull: g.pull, ears: g.ears, down: !!g.down, look: g.lure || sit || g.found ? clamp(toMe, -1.1, 1.1) * (g.lure ? 0 : 1) : 0 });
    // --- the leash: from the right hand to the harness, hanging the more the nearer she is
    const f = me.yaw, dx = g.x - me.x, dz = g.z - me.z, L = Math.max(0.5, Math.hypot(dx, dz)), rx = -Math.cos(f), rz = Math.sin(f);
    _a.set(me.x + (dx / L) * 0.42 + rx * 0.14, my + 1.02 + 0.06 * g.pull, me.z + (dz / L) * 0.42 + rz * 0.14); me.reach(1, _a, _b.set(rx, -0.8, rz), 1);
    _c.copy(_a).addScaledVector(_v.set(dx / L, 0, dz / L), -0.24); _c.y -= 0.06; me.reach(0, _c.add(_v.set(-rx * 0.2, -0.02, -rz * 0.2)), _b.set(-rx, -0.8, -rz), 0.85);
    me.look(dt, g.found ? _v.set(TONI.x, gr(null, TONI.x, TONI.z) + 1, TONI.z) : _v.set(g.x, dy + 0.4, g.z), 0.5);
    const E = w.dog.ring(_b), pos = w.leash.geometry.attributes.position, N = w.leashN, sag = Math.sqrt(Math.max(0, 1 - clamp(L / TRACK.taut, 0, 1) ** 2)) * 0.9;
    for (let i = 0; i <= N; i++) { const k = i / N, x = _a.x + (E.x - _a.x) * k, z = _a.z + (E.z - _a.z) * k, y = Math.max(gr(null, x, z) + 0.05, _a.y + (E.y - _a.y) * k - 4 * sag * k * (1 - k) * 0.75); w.leashAt.set([x, y, z], i * 3); }
    const Q = w.leashAt, half = 0.016; for (let i = 0, o = 0; i < N; i++) for (const [j, u] of [[0, 1], [0, -1], [1, 1], [0, -1], [1, -1], [1, 1]]) { const q = (i + j) * 3; pos.setXYZ(o++, Q[q], Q[q + 1] + u * half, Q[q + 2]); }
    pos.needsUpdate = true;
    // --- the headlamp follows her: a pool of light laid over the snow, brighter on whoever is near it
    const B = w.beam.geometry.attributes.position, span = 6.4, bx = g.x + (me.x - g.x) * 0.18, bz = g.z + (me.z - g.z) * 0.18, by = gr(null, bx, bz);
    for (let i = 0; i < B.count; i++) { const x = w.beamXZ[i * 3] * span, z = w.beamXZ[i * 3 + 2] * span; B.setXYZ(i, x, gr(null, bx + x, bz + z) - by + 0.05, z); }
    B.needsUpdate = true; w.beam.position.set(bx, by, bz);
    const hp = me.rig.pose, ho = 2 * 8; w.lamp.position.set(0, 1.735, 0.115).multiplyScalar(me.rig.s).applyQuaternion(_q.set(hp[ho], hp[ho + 1], hp[ho + 2], hp[ho + 3])).add(_v.set(hp[ho + 4], hp[ho + 5], hp[ho + 6]));
    w.dog.glow.value = 0.62; for (const f of w.cast.people) { const d = Math.hypot(f.x - bx, f.z - bz); f.mesh.material.userData.lit.value = f === me ? 0.2 : 0.5 * clamp(1.6 - d / 4.5, 0, 1); }
    trackingDog.others(run, dt, me);
    if (ctx.mode === 'person' && run.phase !== 'intro') trackingDog.camera(run, cam, dt, me);
    // --- the card: whose prints are these?
    let near = null;
    if (g.mode === 'fork' || g.mode === 'false') for (const a of FORKS[g.leg].arms) { const q = trailAt(a.way, 4.2, { x: 0, z: 0, dx: 0, dz: 1 }), d = Math.hypot(q.x - me.x, q.z - me.z); if (d < 3.1 && (!near || d < near.d)) near = { d, a }; }
    const kind = near?.a.prints || '';
    if (kind !== w.cardKind) { w.cardKind = kind; w.card.classList.toggle('is-on', !!kind && live(run)); if (kind) { showPrint(w.this.c, kind); w.this.k.textContent = t(PRINT_NAMES[kind]); w.his.k.textContent = t(PRINT_NAMES.toni); } }
    // --- the ways of a fork, the ones shut again
    const F = g.mode === 'fork' || (g.mode === 'false' && g.shut?.[g.arm]) ? FORKS[g.leg] : null;
    for (let i = 0; i < 3; i++) { const a = F?.arms[i], q = a && trailAt(a.way, TRACK.commit + 1.4, { x: 0, z: 0, dx: 0, dz: 1 }); w.badges.show(`arm${i}`, cam, a && live(run) ? { x: q.x, y: gr(null, q.x, q.z) + 1.9, z: q.z } : null, { text: g.shut?.[i] ? 'Nothing there' : g.cast === i && !g.home && g.mode === 'fork' ? 'Ayla sniffs' : 'This way?', tone: g.shut?.[i] ? 'stop' : g.cast === i && !g.home ? 'blue' : '' }); }
    if (w.say > 0 && (w.say -= dt) <= 0) w.sayBox.hidden = true;
    w.hud.update(dt, { points: Math.max(0, g.points), mult: g.mult, left: (g.chain % TRACK.chainS) / TRACK.chainS, load: Math.min(10, g.leash) });
    w.cast.flush();
  },
  /** Over the handler's shoulder, so that both are in the picture: the dog is what one looks at; at a fork from higher up */
  camera(run, cam, dt, me) {
    const w = run.td, g = run.state.game, cs = run.hooks.cameraSystem;
    if (cs.activePresetId && cs.activePresetId !== 'chase') { w.cam = null; return; }
    const fork = g.mode === 'fork' || g.mode === 'false', f = fork ? FORKS[g.leg] : null, turn = fork && Math.hypot(g.x - me.x, g.z - me.z) > 1.5 ? clamp(wrapPi(facing(me, g) - me.yaw), -1.25, 1.25) : 0, want = me.yaw + (cs.orbitYawOffset || 0) + turn, C = w.cam || (w.cam = { a: want, k: 0, p: new THREE.Vector3(), l: new THREE.Vector3(), first: true });
    C.a += wrapPi(want - C.a) * (C.first ? 1 : 1 - Math.exp(-dt * (fork ? 1.9 : 3.4))); C.k += ((fork ? 1 : 0) - C.k) * Math.min(1, dt * 1.6);
    const s = Math.sin(C.a), c = Math.cos(C.a), far = 3.9 + 2.3 * C.k, side = 1.25 - 0.5 * C.k, y = w.ground(null, me.x, me.z), tilt = clamp((cs.orbitPitchOffset ?? 0.09) - 0.09, -0.3, 0.8);
    _a.set(me.x - s * far - c * side, y + 2.35 + 1.5 * C.k + tilt * 3, me.z - c * far + s * side);
    _b.set(me.x + (g.x - me.x) * 0.62, y + 0.75, me.z + (g.z - me.z) * 0.62); _b.y += (w.ground(null, g.x, g.z) - y) * 0.6;
    if (f) { _b.x += (f.x + s * 3 - _b.x) * 0.45 * C.k; _b.z += (f.z + c * 3 - _b.z) * 0.45 * C.k; }
    const there = g.found && (g.done || Math.hypot(me.x - TONI.x, me.z - TONI.z) < 3.4); // (with Toni: round to where one sees all three)
    if (there) { const ts = Math.sin(TONI.yaw + 0.55), tc = Math.cos(TONI.yaw + 0.55), ty = w.ground(null, TONI.x, TONI.z); _a.set(TONI.x + ts * 4.1, ty + 1.75, TONI.z + tc * 4.1); _b.set(TONI.x + ts * 0.5, ty + 0.8, TONI.z + tc * 0.5); }
    const k = C.first ? 1 : 1 - Math.exp(-dt * (there ? 2.4 : 7)); C.first = false;
    C.p.lerp(_a, k); C.l.lerp(_b, k); C.p.y = Math.max(C.p.y, w.ground(null, C.p.x, C.p.z) + 0.9);
    cam.position.copy(C.p); cam.lookAt(C.l);
    if (innerHeight < 480) cam.rotateX(0.13); // (a phone on its side: down from under the mission's strip)
    cam.updateMatrixWorld();
  },
  others(run, dt, me) {
    const w = run.td, g = run.state.game, gr = w.ground, { toni, a, b } = w;
    if (!w.placed) { w.placed = true; TRACK.asks.forEach((q, i) => { const p = trailAt(LEGS[q.leg], q.s, { x: 0, z: 0, dx: 0, dz: 1 }), f = [a, b][i], x = p.x - p.dz * 1.15, z = p.z + p.dx * 1.15; f.place(x, z, Math.atan2(-p.dx, -p.dz), gr); f.home = { x, z }; }); }
    [a, b].forEach((f, i) => {
      const d = Math.hypot(f.x - me.x, f.z - me.z); f.shown = d < 90;
      if (!f.shown) return;
      f.step(dt, f.home.x, f.home.z, d < 12 ? facing(f, me) : f.yaw, gr); if (d < 12) f.look(dt, _v.set(me.x, gr(null, me.x, me.z) + 1.6, me.z), 0.9);
      f.mood(g.askAt === i ? 'talk' : 'idle'); f.wear({ poles: false });
      if (d < 14 && !g.asked[i]) f.reach(1, waveTarget(_a, f, gr(null, f.x, f.z), w.t), waveElbow(_b, f), ease(ramp(d, 4, 6)));
      if (g.asked[i] && w.say > 3) { const p = FORKS[i ? 4 : 1], A = p.arms.find((q) => q.right), q = trailAt(A.way, 8, { x: 0, z: 0, dx: 0, dz: 1 }), h = facing(f, q); f.reach(1, _a.set(f.x + Math.sin(h) * 0.62, gr(null, f.x, f.z) + 1.42, f.z + Math.cos(h) * 0.62), _b.set(0, -1, 0), 1); }
    });
    w.badges.show('ask', run.hooks.cameraSystem.camera, g.askAt >= 0 && live(run) ? { x: [a, b][g.askAt].x, y: gr(null, [a, b][g.askAt].x, [a, b][g.askAt].z) + 2.15, z: [a, b][g.askAt].z } : null, { key: 'E', text: 'Have you seen this man?', tone: 'warn', share: g.askT / TRACK.askS });
    w.badges.show('toni', run.hooks.cameraSystem.camera, g.found && !g.done && live(run) ? { x: TONI.x, y: gr(null, TONI.x, TONI.z) + 2, z: TONI.z } : null, { key: 'E', text: 'Toni', tone: 'go', share: g.blanket / TRACK.blanketS });
    // --- Toni on his log, the stick beside him; he looks up when they come
    const T = TONI, y = gr(null, T.x, T.z), d = Math.hypot(me.x - T.x, me.z - T.z); toni.shown = d < 120;
    if (toni.shown) {
      _q.setFromAxisAngle(UP, T.yaw); const s = Math.sin(T.yaw), c = Math.cos(T.yaw), warm = g.done ? 1 : 0;
      toni.place(T.x, T.z, T.yaw, gr);
      toni.strike(SEATED, T.x, y - 0.02, T.z, _q, warm ? {} : { hold: [_a.set(T.x + s * 0.34 + c * 0.07, y + 0.86, T.z + c * 0.34 - s * 0.07), _b.set(T.x + s * 0.34 - c * 0.07, y + 0.88 + 0.006 * Math.sin(w.t * 21), T.z + c * 0.34 + s * 0.07)] });
      toni.look(dt, d < 25 ? (g.done && w.t % 6 < 3 ? _v.set(g.x, y + 0.4, g.z) : _v.set(me.x, y + 1.6, me.z)) : null, 0.9);
      if (g.done && !w.gold) { w.gold = true; toni.mesh.material.userData.dye.top.value.setHex(0xd9a520); toni.mesh.material.userData.dye.top2.value.setHex(0xd9a520); }
      if (g.found && !g.done && d < 3 && (w.key || w.btn)) { const h = me.yaw, k = ease(g.blanket * 2); me.reach(1, _a.set(T.x + c * -0.2, y + 1.18, T.z - s * -0.2), _b.set(Math.cos(h), -0.6, -Math.sin(h)), k); me.reach(0, _a.set(T.x + c * 0.2, y + 1.18, T.z - s * 0.2), _b.set(-Math.cos(h), -0.6, Math.sin(h)), k); }
      w.stick.position.set(T.x + c * -0.42 + s * 0.1, y, T.z - s * -0.42 + c * 0.1); w.stick.rotation.set(-0.12, T.yaw, 0.1); w.stick.visible = true;
    } else w.stick.visible = false;
    // --- what distracts her
    for (const [k, m] of Object.entries(w.lures)) {
      const u = g.lure?.what === k ? g.lure : null;
      if (u) { m.userData.at = { x: u.x, z: u.z }; m.userData.t = 0; m.visible = true; } else if (m.visible) m.userData.t += dt;
      if (!m.visible) continue;
      const at = m.userData.at, tt = m.userData.t, flee = k === 'sausage' ? 0 : u?.gone > 0 ? (TRACK.lureLost - u.gone) * 5 : tt * 5, h = Math.atan2(at.x - me.x, at.z - me.z) + 0.5, x = at.x + Math.sin(h) * flee, z = at.z + Math.cos(h) * flee;
      m.position.set(x, gr(null, x, z) + (flee ? Math.abs(Math.sin(w.t * 9)) * 0.16 : 0), z); m.rotation.y = flee ? h : facing({ x, z }, me);
      if (tt > 3 || flee > 26 || (k === 'sausage' && u?.gone > 0 && u.gone < 2.4)) m.visible = false;
    }
  }
};

export const POLIZEI_FEATURES = { pursuit, trackingDog };
