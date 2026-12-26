import * as THREE from 'three/webgpu';
import { groundHeight, trodHeight } from './terrain.js';
import { isWinter } from './season.js';
import { MissionAudio, ParticleBatch } from './missions-fx.js';
import { buildLips, surfacePieces } from './flow-line-view.js';
import { along, createRide, headingOf, locate, surfaceHeightAt, trailSurface } from './flow-line.js';
import { flowCourse } from './missions-data-bike.js';
import { followTrail, rideTrail, seatBike } from './missions-bike.js';

// js/flow-trail-world.js
// The Chüggelibahn and the Bolgen Trail as the race has them (js/missions-data-bike.js), there in the open world all summer: the
// walls, the rollers, the jumps with their planks and flags, a piece of the trail at a time as one comes near. One walks and drives on
// them (controllerManager.trailGround), and whoever rolls onto it downhill on a bike rides it as in the race: the walls carry,
// the jumps throw, Space presses. Holding the bars over the edge leads off it again, and so do the brakes to a standstill.

const BUILD = 700, SHOW = 900, MIN_V = 2.2, ALONG = 0.8, OFF_S = 0.45; // (m, m, m/s, rad off the trail's way, s at the edge with the bars held outwards)
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildFlowTrail({ scene, controllerManager: cm, cameraSystem, missions, actions, audio = null }) {
  const group = new THREE.Group(); group.name = 'FlowTrail'; group.visible = false;
  let S = null, pieces = null, todo = null, check = 0, ride = null, rest = 0, near = false;
  const bike = () => cm.entities.cyclist, sounds = new MissionAudio(audio);
  const open = () => !!S && !isWinter() && !missions?.run?.mtb;

  /** The surface at (x, z), its banks down into the slope too; NaN beside it */
  const ground = (x, z) => (near && open() ? surfaceHeightAt(S, x, z, groundHeight) : NaN);
  cm.trailGround = ground;

  // --- Onto it and off it ---------------------------------------------------------------------------------------------------------
  function mount(b, at) {
    const run = {
      free: true, phase: 'running', group, scene, audio: sounds, state: { ride: createRide(S, at.s) }, hooks: { controllerManager: cm, cameraSystem, audio }, workParticles: new ParticleBatch(scene),
      mtb: { S, press: false, crouch: 0, bank: b.leanAngle || 0, tip: 0, dustT: 0, eye: new THREE.Vector3(), look: new THREE.Vector3(), camOn: false, lean0: b.bikeFrame?.lean }
    };
    const r = run.state.ride;
    Object.assign(r, { d: at.d, v: b.speed, y: S.at(at.s, at.d) });
    run.mtb.tip = Math.tan(-(b.slopePitch || 0));
    const driver = (dt, m) => rideTrail(run, b, dt, m), layer = actions?.layer('flow trail', [
      { id: 'trail-press', kind: 'hold', role: 'act', label: 'press down · let go on a lip', touchLabel: 'Press', icon: 'i-press', when: () => !!ride, run: (on) => { run.mtb.press = !!on; } }
    ]);
    b.driver = driver;
    ride = { run, driver, layer, edge: 0 };
    actions?.notify();
  }
  function dismount(b) {
    const { run, driver, layer } = ride, v = run.state.ride.v, slope = run.mtb.tip;
    ride = null; rest = 1.5;
    if (typeof layer === 'function') layer();
    run.workParticles.dispose();
    if (b.driver === driver) { b.driver = null; seatBike(b, run.mtb.lean0); b.speed = v; b.slopePitch = -Math.atan(slope); }
    actions?.notify();
  }
  function step(dt, camera) {
    const b = bike(), { run } = ride, r = run.state.ride;
    // (somebody else has the bike now, or nobody: got off, a mission, a jump over the map, the winter)
    if (cm.activeMode !== 'cyclist' || missions?.active || b.driver !== ride.driver || !open() || Math.hypot(b.position.x - ride.x, b.position.z - ride.z) > 25) { dismount(b); return; }
    // (over the edge: on the level trail where it ends, on a wall only at its rim)
    const side = Math.sign(r.d), wing = side < 0 ? along(S.c, S.c.right, r.s) : along(S.c, S.c.left, r.s), wall = wing > S.c.T.half + 0.3;
    const outwards = !r.air && !r.crashT && Math.sign(cm.keys.left ? 1 : cm.keys.right ? -1 : 0) === side && (r.off || (!wall && Math.abs(r.d) > wing - 0.45));
    ride.edge = outwards ? ride.edge + dt : 0;
    if (ride.edge > OFF_S || (r.v < 0.4 && !r.air && !r.crashT && cm.keys.backward) || r.s >= S.c.length - 0.5) {
      if (ride.edge) { b.position.x += Math.cos(b.heading) * side * 0.9; b.position.z -= Math.sin(b.heading) * side * 0.9; b.heading += side * 0.5; }
      dismount(b);
      return;
    }
    run.workParticles.update(dt, camera);
    if (cameraSystem?.activePresetId === 'chase' && !cameraSystem.isDragging && !(cameraSystem.userOrbitTimer > 0)) followTrail(run, camera, dt); else run.mtb.camOn = false;
  }
  function look(b) {
    if (cm.activeMode !== 'cyclist' || b.driver || missions?.active || b.speed < MIN_V) return;
    const at = locate(S.c, b.position.x, b.position.z);
    if (!at || Math.abs(at.d) > S.c.T.half || at.s > S.c.length - 12 || Math.abs(turn(b.heading - headingOf(S.c, at.s))) > ALONG) return;
    mount(b, at);
    Object.assign(ride, { x: b.position.x, z: b.position.z });
  }

  // --- There when one comes near --------------------------------------------------------------------------------------------------
  const c = flowCourse(), box = { x0: Math.min(...c.x), x1: Math.max(...c.x), z0: Math.min(...c.z), z1: Math.max(...c.z) };
  const away = (x, z) => Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.z0 - z, 0, z - box.z1));
  function update(dt, camera) {
    if ((check -= dt) <= 0) {
      check = 0.3;
      const e = cm.getActiveEntity().position;
      near = away(e.x, e.z) < 30;
      if (!S && !isWinter() && (away(camera.position.x, camera.position.z) < BUILD || near)) {
        S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, c);
        todo = surfacePieces(S); pieces = [];
        scene.add(group);
        buildLips({ group, storage: (m) => m }, S);
        group.updateMatrixWorld(true);
      }
      group.visible = open();
      if (pieces && group.visible) for (const m of pieces) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - camera.position.x, s.center.z - camera.position.z) < SHOW; }
    }
    // (a piece a frame)
    if (todo) { const next = todo.next(); if (next.done) todo = null; else { pieces.push(next.value); group.add(next.value); next.value.updateMatrixWorld(true); } }
    if (ride) { step(dt, camera); if (ride) { const p = bike().position; ride.x = p.x; ride.z = p.z; } } else if ((rest -= dt) <= 0 && near && open()) look(bike());
  }
  const api = { update, get riding() { return ride?.run.state.ride || null; }, get surface() { return S; }, group };
  if (typeof window !== 'undefined') window.__flowTrail = api; // (probe hook)
  return api;
}
