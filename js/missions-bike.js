import * as THREE from 'three/webgpu';
import { groundHeight, trodHeight } from './terrain.js';
import { particles } from './missions-kit.js';
import { poseCrowd, blip } from './missions-gastro.js';
import { dockPanel, hudSay } from './hud-kit.js';
import { msg } from './messages.js';
import { RIDE, along, createRide, placeOn, stepRide, trailSurface } from './flow-line.js';
import { ARCH, buildArches, buildCrowds, buildLips, buildSurface, dust, followLine, rasp } from './flow-line-view.js';
import { MTB_CRASH_MS, flowCourse } from './missions-data-bike.js';

// js/missions-bike.js
// (hud-kit)
// The bike race's runtime (js/missions-data-bike.js has the trail and the race, js/flow-line.js the riding, js/flow-line-view.js what the
// trail looks like and the camera): the bike itself, which is the player's own (js/controllers.js `driver`), so that the cockpit view,
// the cluster and the touch controls go with it. Everything goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (rate, dt) => 1 - Math.exp(-rate * dt), num = (k) => (k === true ? 1 : Number(k) || 0);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const _c = new THREE.Color(), _p = {};

// --- The feature --------------------------------------------------------------------------------------------------------------
const PRESS_KEYS = ['Space'];
const mtb = {
  setup(run) {
    const cm = run.hooks.controllerManager, bike = cm.entities.cyclist, S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, flowCourse()), cps = run.def.createState().cps;
    buildSurface(run, S); buildLips(run, S);
    particles(run);
    const w = run.mtb = {
      S, arches: buildArches(run, S, cps), crowds: buildCrowds(run, S), shown: -1, press: false, crouch: 0, bank: 0, tip: 0, dustT: 0, eye: new THREE.Vector3(), look: new THREE.Vector3(), camOn: false, lean0: bike.bikeFrame?.lean,
      hud: dockPanel(run, { rows: [{ id: 'flow', label: 'Flow' }], hidden: true })
    };
    cm.setBikeKind?.('mtb'); // (js/bicycles.js)
    w.lean0 = bike.bikeFrame?.lean;
    bike.driver = (dt, m) => mtb.drive(run, bike, dt, m);
    // (the ground under the wheels is the trail's: a plane through the bike along its way, in the air too)
    const plane = (x, z) => {
      const r = run.state?.ride, b = bike.position, dx = x - b.x, dz = z - b.z;
      return r && cm.activeMode === 'cyclist' && dx * dx + dz * dz < 6 ? b.y + (dx * Math.sin(bike.heading) + dz * Math.cos(bike.heading)) * w.tip : NaN;
    };
    cm.groundPatch = plane;
    run.cleanups.push(() => {
      if (cm.groundPatch === plane) cm.groundPatch = null;
      Object.assign(bike, { driver: null, speed: 0 });
      seatBike(bike, w.lean0);
      bike.position.y = groundHeight(bike.position.x, bike.position.z);
      cm.setBikeKind?.('ebike'); // (back on one's own)
    });
    run.vehiclePanel({ label: 'Mountain bike' }); // (the cluster at the bottom right, js/main.js: the cyclist's speed)
    run.actions([
      { id: 'mtb-press', role: 'act', kind: 'hold', label: 'press down · let go on a lip', touchLabel: 'Press', icon: 'i-press', keyboard: false, run: (on) => { w.press = !!on; } },
      { kind: 'hint', kbd: ['W'], label: 'pedal' }, { kind: 'hint', kbd: ['S'], label: 'brake' }, { kind: 'hint', kbd: ['A', 'D'], label: 'higher or lower on the wall' }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { if (PRESS_KEYS.includes(e.code)) w.press = false; });
    run.listen(window, 'blur', () => { w.press = false; });
  },
  key(run, e) {
    if (run.phase === 'intro' || !PRESS_KEYS.includes(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    run.mtb.press = true;
  },
  reset(run) {
    const w = run.mtb, bike = run.hooks.controllerManager.entities.cyclist;
    run.state.ride = createRide(w.S);
    Object.assign(w, { shown: -1, press: false, crouch: 0, bank: 0, tip: 0, camOn: false });
    mtb.drive(run, bike, 0, run.hooks.controllerManager);
  },
  /** The bike to where the ride has it; js/controllers.js calls it in place of the bike's own driving, once a frame */
  drive(run, b, dt, cm) {
    const w = run.mtb, st = run.state, r = st?.ride, c = w.S.c;
    if (!r) return;
    const going = run.phase === 'running' || run.phase === 'done', pedal = num(cm.keys.forward), brake = run.phase === 'done' ? 0.6 : num(cm.keys.backward);
    if (going && dt > 0) {
      const input = { pedal: run.phase === 'done' ? 0 : pedal, brake, steer: clamp(cm.turnInput(dt), -1, 1), press: w.press };
      let left = Math.min(dt, 0.1);
      while (left > 1e-6) { const q = Math.min(left, 1 / 120); stepRide(r, input, q, w.S); left -= q; }
      st.crashes = r.crashes; st.penaltyMs = r.crashes * MTB_CRASH_MS;
      for (const e of r.events.splice(0)) if (run.phase === 'running') mtb.event(run, r, e);
    }
    placeOn(c, r.s, r.d, _p);
    const v = going ? r.v : 0, k = along(c, c.k, r.s), fallen = r.crashT > 0;
    b.position.set(_p.x, r.y, _p.z);
    run.lastPos?.copy(b.position);
    b.heading = _p.h + (v > 1 ? Math.atan2(r.dv, Math.max(4, v)) * 0.8 : 0);
    b.speed = v;
    const slope = r.air ? clamp(r.vy / Math.max(4, v), -0.55, 0.5) : (w.S.at(r.s + 0.5, r.d) - w.S.at(r.s - 0.5, r.d));
    w.tip += (slope - w.tip) * (dt > 0 ? ease(r.air ? 5 : 22, dt) : 1);
    // into the bend with the wall; laid over in the air for a style; on its side on the ground
    const styled = r.air && w.press ? 0.75 * (r.d >= 0 ? 1 : -1) : 0;
    const lean = fallen ? -1.3 * Math.sign(r.side || 1) : (r.air ? 0 : clamp(-Math.atan((v * v * k) / 9.81), -0.85, 0.85)) - clamp(r.dv * 0.07, -0.25, 0.25) + styled;
    w.bank += (lean - w.bank) * ease(fallen ? 9 : 7, dt);
    w.crouch += ((w.press && !r.air ? 1 : r.air ? 0.35 : 0) - w.crouch) * ease(12, dt);
    b.leanAngle = w.bank;
    b.footDown = (b.footDown || 0) + ((v < 0.35 && !fallen ? 1 : 0) - (b.footDown || 0)) * ease(5, dt);
    b.leanPivot.rotation.z = w.bank - b.footDown * 0.14;
    if (b.bikeFrame && w.lean0 !== undefined) b.bikeFrame.lean = w.lean0 + 0.24 * w.crouch;
    const turn = (v * dt) / (b.rearWheelRadius || 0.35), legs = pedal > 0 && !r.air && !w.press && v < RIDE.legs + 1 && Math.abs(k) < 1 / 12;
    b.coasting = !legs;
    b.frontWheel.rotation.x += turn; b.rearWheel.rotation.x += turn;
    if (legs) b.pedalPhase += Math.min(turn / 3.2 * 1.6, 11 * dt);
    b.crankPivot.rotation.x = b.pedalPhase;
    for (const q of b.pedals) q.rotation.x = -b.pedalPhase;
    const steer = clamp(k * 1.1 + r.dv * 0.05 + (styled ? 0.5 : 0), -0.5, 0.5);
    if (b.frontSteerPivot) b.frontSteerPivot.rotation.y = steer;
    if (b.handlebarPivot) b.handlebarPivot.rotation.y = steer;
    if (b.bikeFrame?.steerPivot) b.bikeFrame.steerAngle = steer;
    // (the soft shadow under the wheels lies on the ground, as the wall does; in the air there is none: the sun's is down on the trail)
    if (b.contactShadow) { b.contactShadow.visible = !r.air && !fallen; b.contactShadow.rotation.z = Math.atan((w.S.at(r.s, r.d + 0.3) - w.S.at(r.s, r.d - 0.3)) / 0.6); }
    b.gaze = clamp(along(c, c.k, r.s + 6) * 3, -0.6, 0.6);
    // (the earth off the walls and behind hard braking)
    if (going && !r.air && v > 5 && (r.latG > 0.9 || brake > 0.3) && (w.dustT -= dt) <= 0) { w.dustT = 0.05; dust(run, flowCourse(), r, 2, -Math.sign(k) * 1.2); }
  },
  event(run, r, e) {
    if (e.kind === 'pump') { blip(run, 'pock'); }
    else if (e.kind === 'air') { if (e.pop) blip(run, 'good'); }
    else if (e.kind === 'land') {
      const text = { t: e.time.toFixed(1) };
      run.audio?.thump?.(e.quality === 'soft' ? 0.18 : e.quality === 'ok' ? 0.3 : 0.6);
      dust(run, flowCourse(), r, e.quality === 'soft' ? 6 : 14);
      if (e.styled) { hudSay(msg('Style! {t} s in the air', 'Style! {t} s in der Luft', text), 'gold', 1.3); blip(run, 'good'); }
      else if (e.quality === 'loose') hudSay('Let go of Space before the landing', 'warn', 1.6);
      else if (e.quality === 'hard') hudSay('Hard landing', 'warn', 1.1);
      else if (e.time > 0.7) hudSay(msg('{t} s in the air', '{t} s in der Luft', text), 'ok', 1);
    } else if (e.kind === 'grass') { hudSay('Over the edge!', 'warn', 1); rasp(run); dust(run, flowCourse(), r, 8); }
    else if (e.kind === 'crash') { hudSay(run.free ? 'Crash!' : msg('Crash! +{s} s', 'Sturz! +{s} s', { s: MTB_CRASH_MS / 1000 }), 'bad', 2); run.audio?.thump?.(0.8); rasp(run, 0.6); dust(run, flowCourse(), r, 26); }
    else if (e.kind === 'rail' && e.g > 1.2 && r.flow > 0.4) blip(run, 'good');
  },
  update(run, ctx, dt) {
    const w = run.mtb, st = run.state, r = st?.ride;
    run.workParticles?.update(dt, ctx.camera);
    if (!st || w.shown === st.next) return;
    // the arches' colours: the next one orange, the passed ones green
    for (let i = 0; i < st.cps.length; i++) w.arches.setColorAt(i, _c.set(i < st.next ? ARCH.done : i === st.next ? ARCH.next : ARCH.ahead));
    w.arches.instanceColor.needsUpdate = true;
    if (w.shown >= 0 && r && st.next > 0) blip(run, 'good');
    w.shown = st.next;
  },
  after(run, ctx, dt) {
    const w = run.mtb, r = run.state?.ride, cs = run.hooks.cameraSystem;
    for (const q of w.crowds) { const near = Math.hypot(ctx.x - q.x, ctx.z - q.z) < 130; q.group.visible = near; if (near) for (const p of q.people) poseCrowd(p, dt); }
    w.hud.show(live(run) && !!r);
    if (!r) return;
    w.hud.update({ rows: { flow: { f: r.flow, tone: r.flow > 0.75 ? 'gold' : r.flow > 0.35 ? 'ok' : 'info' } } });
    if (run.disposed || run.phase === 'intro' || cs?.activePresetId !== 'chase' || cs.isDragging || cs.userOrbitTimer > 0) { w.camOn = false; return; }
    followLine(w, r, ctx.camera, dt);
  }
};
export const BIKE_FEATURES = { mtb };

// --- The same trail in the open world (js/flow-trail-world.js) --------------------------------------------------------------------
export const rideTrail = mtb.drive;
export const followTrail = (run, camera, dt) => followLine(run.mtb, run.state.ride, camera, dt);
/** The bike as it was before the trail had it */
export function seatBike(bike, lean) {
  Object.assign(bike, { coasting: false, leanAngle: 0, gaze: 0 });
  bike.leanPivot.rotation.z = 0;
  if (bike.contactShadow) { bike.contactShadow.visible = true; bike.contactShadow.rotation.z = 0; }
  if (bike.bikeFrame && lean !== undefined) bike.bikeFrame.lean = lean;
}
