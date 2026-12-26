import * as THREE from 'three/webgpu';
import { groundHeight, trodHeight } from './terrain.js';
import { isWinter } from './season.js';
import { MissionAudio, ParticleBatch } from './missions-fx.js';
import { EARTH, SNOW, buildLips, surfacePieces } from './flow-line-view.js';
import { along, createRide, headingOf, locate, placeOn, surfaceHeightAt, trailSurface } from './flow-line.js';
import { flowCourse } from './missions-data-bike.js';
import { followTrail, rideTrail, seatBike } from './missions-bike.js';
import { hornLine } from './missions-data-rinerhorn.js';
import { buildStakes, followHorn, poseHorn, rideHorn } from './missions-rinerhorn.js';
import { buildSledge } from './missions-sledge.js';
import { msg } from './messages.js';

// js/flow-trail-world.js
// The two built lines as their races have them, there in the open world: the Chüggelibahn and the Bolgen Trail all summer
// (js/missions-data-bike.js), the sled run at the Rinerhorn all winter (js/missions-data-rinerhorn.js): walls, waves, the jumps with
// their planks and flags, a piece at a time as one comes near. One walks and drives on them (controllerManager.trailGround).
// Whoever rolls onto the trail downhill on a bike rides it as in the race: the walls carry, the jumps throw, Space presses. Holding the
// bars over the edge leads off it again, and so do the brakes to a standstill. At the top of the sled run stands a sledge to sit on.

const BUILD = 700, SHOW = 900, MIN_V = 2.2, ALONG = 0.8, OFF_S = 0.45; // (m, m, m/s, rad off the trail's way, s at the edge with the bars held outwards)
const SEAT = 4, GET_OFF = 1.5; // (m from the sledge, m/s)
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A line's ground and what stands on it, built when one comes near: { group, S, near, open(), at(x, z), update(dt, camera) } */
function createStretch({ scene, cm, name, line: c, look, inSeason, busy, extra = null }) {
  const group = new THREE.Group(); group.name = name; group.visible = false;
  const box = { x0: Math.min(...c.x), x1: Math.max(...c.x), z0: Math.min(...c.z), z1: Math.max(...c.z) };
  const away = (x, z) => Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.z0 - z, 0, z - box.z1));
  let pieces = null, todo = null, check = 0;
  const T = {
    c, group, S: null, near: false,
    open: () => !!T.S && inSeason() && !busy(),
    /** The surface at (x, z), its banks down into the slope too; NaN beside it */
    at: (x, z) => (T.near ? T.over(x, z) : NaN),
    /** The same with the player far off (the skiers of a piste that crosses it) */
    over: (x, z) => (x > box.x0 - 6 && x < box.x1 + 6 && z > box.z0 - 6 && z < box.z1 + 6 && T.open() ? surfaceHeightAt(T.S, x, z, groundHeight) : NaN),
    update(dt, camera) {
      if ((check -= dt) <= 0) {
        check = 0.3;
        const e = cm.getActiveEntity().position;
        T.near = away(e.x, e.z) < 30;
        if (!T.S && inSeason() && (away(camera.position.x, camera.position.z) < BUILD || T.near)) {
          T.S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, c);
          todo = surfacePieces(T.S, look); pieces = [];
          scene.add(group);
          const part = { group, storage: (m) => m };
          buildLips(part, T.S); extra?.(part, T.S);
          group.updateMatrixWorld(true);
        }
        group.visible = T.open();
        if (pieces && group.visible) for (const m of pieces) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - camera.position.x, s.center.z - camera.position.z) < SHOW; }
      }
      // (a piece a frame)
      if (todo) { const next = todo.next(); if (next.done) todo = null; else { pieces.push(next.value); group.add(next.value); next.value.updateMatrixWorld(true); } }
    }
  };
  return T;
}

export function buildFlowTrail({ scene, controllerManager: cm, cameraSystem, missions, gta = null, actions, audio = null, setVehiclePanel = null }) {
  const sounds = new MissionAudio(audio), bike = () => cm.entities.cyclist, person = () => cm.entities.person;
  let sledge = null, sledgeAt = null; // (the one at the top)
  const trail = createStretch({ scene, cm, name: 'FlowTrail', line: flowCourse(), look: EARTH, inSeason: () => !isWinter(), busy: () => !!missions?.run?.mtb });
  const run = createStretch({
    scene, cm, name: 'SledRun', line: hornLine(), look: SNOW, inSeason: isWinter, busy: () => !!missions?.run?.horn,
    extra(part, S) {
      buildStakes(part, S);
      sledge = buildSledge(); sledge.matrixAutoUpdate = false;
      const s = 9, d = 0.9, p = placeOn(S.c, s, d, {}), slope = S.at(s + 0.9, d) - S.at(s - 0.9, d);
      sledgeAt = { x: p.x, z: p.z, s, d };
      sledge.matrix.makeRotationFromEuler(new THREE.Euler(-Math.atan(slope / 1.8), p.h, 0, 'YXZ')).setPosition(p.x, S.at(s, d) + 0.02, p.z);
      part.group.add(sledge);
    }
  });
  const lines = [trail, run];
  cm.trailGround = (x, z) => { for (const T of lines) if (T.near) { const y = T.at(x, z); if (Number.isFinite(y)) return y; } return NaN; };

  let ride = null, rest = 0; // { kind: 'bike' | 'sledge', run, driver, … }
  const chasing = () => cameraSystem?.activePresetId === 'chase' && !cameraSystem.isDragging && !(cameraSystem.userOrbitTimer > 0);
  /** What js/missions-bike.js and js/missions-rinerhorn.js take for a run */
  const freeRun = (T, r, more) => ({
    free: true, phase: 'running', group: T.group, scene, audio: sounds, state: { ride: r }, hooks: { controllerManager: cm, cameraSystem, audio }, workParticles: new ParticleBatch(scene), ...more
  });
  const view = (T, more) => ({ S: T.S, press: false, crouch: 0, tip: 0, eye: new THREE.Vector3(), look: new THREE.Vector3(), camOn: false, ...more });
  const press = (w) => ({ id: 'trail-press', kind: 'hold', role: 'act', label: 'press down · let go on a lip', touchLabel: 'Press', icon: 'i-press', when: () => !!ride, run: (on) => { w.press = !!on; } });
  const drop = (layer) => { if (typeof layer === 'function') layer(); };

  // --- The bike: onto the trail and off it ----------------------------------------------------------------------------------------
  function mount(b, at) {
    const r = Object.assign(createRide(trail.S, at.s), { d: at.d, v: b.speed, y: trail.S.at(at.s, at.d) });
    const w = view(trail, { bank: b.leanAngle || 0, tip: Math.tan(-(b.slopePitch || 0)), dustT: 0, lean0: b.bikeFrame?.lean }), q = freeRun(trail, r, { mtb: w });
    const driver = (dt, m) => rideTrail(q, b, dt, m), layer = actions?.layer('flow trail', [press(w)]);
    b.driver = driver;
    ride = { kind: 'bike', run: q, driver, layer, edge: 0, x: b.position.x, z: b.position.z };
    actions?.notify();
  }
  function dismount(b) {
    const { run: q, driver, layer } = ride, v = q.state.ride.v, slope = q.mtb.tip;
    ride = null; rest = 1.5;
    drop(layer);
    q.workParticles.dispose();
    if (b.driver === driver) { b.driver = null; seatBike(b, q.mtb.lean0); b.speed = v; b.slopePitch = -Math.atan(slope); }
    actions?.notify();
  }
  function stepBike(dt, camera) {
    const b = bike(), { run: q } = ride, r = q.state.ride, { S } = trail;
    // (somebody else has the bike now, or nobody: got off, a mission, a jump over the map, the winter)
    if (cm.activeMode !== 'cyclist' || missions?.active || b.driver !== ride.driver || !trail.open() || Math.hypot(b.position.x - ride.x, b.position.z - ride.z) > 25) { dismount(b); return; }
    // (over the edge: on the level trail where it ends, on a wall only at its rim)
    const side = Math.sign(r.d), wing = side < 0 ? along(S.c, S.c.right, r.s) : along(S.c, S.c.left, r.s), wall = wing > S.c.T.half + 0.3;
    const outwards = !r.air && !r.crashT && Math.sign(cm.keys.left ? 1 : cm.keys.right ? -1 : 0) === side && (r.off || (!wall && Math.abs(r.d) > wing - 0.45));
    ride.edge = outwards ? ride.edge + dt : 0;
    if (ride.edge > OFF_S || (r.v < 0.4 && !r.air && !r.crashT && cm.keys.backward) || r.s >= S.c.length - 0.5) {
      if (ride.edge) { b.position.x += Math.cos(b.heading) * side * 0.9; b.position.z -= Math.sin(b.heading) * side * 0.9; b.heading += side * 0.5; }
      dismount(b);
      return;
    }
    q.workParticles.update(dt, camera);
    if (chasing()) followTrail(q, camera, dt); else q.mtb.camOn = false;
    ride.x = b.position.x; ride.z = b.position.z;
  }
  function look(b) {
    if (cm.activeMode !== 'cyclist' || b.driver || missions?.active || b.speed < MIN_V) return;
    const { c } = trail, at = locate(c, b.position.x, b.position.z);
    if (!at || Math.abs(at.d) > c.T.half || at.s > c.length - 12 || Math.abs(turn(b.heading - headingOf(c, at.s))) > ALONG) return;
    mount(b, at);
  }

  // --- The sledge at the top of the run -----------------------------------------------------------------------------------------------
  const onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding && !cm.snowGear && !cm.personDriver;
  function sit() {
    const e = person(), r = Object.assign(createRide(run.S, sledgeAt.s), { d: sledgeAt.d, y: run.S.at(sledgeAt.s, sledgeAt.d) });
    const w = view(run, { sledge, person: e, partner: null, duck: 0, roll: 0, into: 0, sprayT: 0 }), q = freeRun(run, r, { horn: w });
    const driver = (dt) => rideHorn(q, dt, cm), poser = (dt, who) => poseHorn(q, who), stopped = () => r.v < GET_OFF && !r.air && !r.crashT;
    ride = { kind: 'sledge', run: q, driver, poser, saved: { chaseDistance: e.chaseDistance, chaseHeight: e.chaseHeight } };
    cm.personDriver = driver; cm.personPoser = poser;
    // (js/gta.js: no vehicles, no doors, no lifts meanwhile, F gets off)
    cm.snowGear = { kind: 'sledge', calm: false, action: () => ({ kind: 'exit', ok: stopped(), reason: 'Brake to a stop first (S)', label: 'Get off the sledge', tap: msg('Get off', 'Absteigen'), run: () => getOff() }) };
    setVehiclePanel?.({ mode: 'person', label: 'Horn sledge', topSpeedKmh: 100 });
    const riding = () => ride?.run === q, hint = (kbd, label) => ({ kind: 'hint', kbd, label, when: riding });
    ride.layer = actions?.layer('sled run', [
      press(w), hint(['W'], 'duck · push off'), hint(['S'], 'brake'), hint(['A', 'D'], 'higher or lower on the wall'),
      { id: 'sledge-off', keys: ['KeyF', 'KeyG'], kbd: ['F'], pad: 'x', primary: true, leave: true, glyph: '↙', touchLabel: msg('Get off', 'Absteigen'), label: 'Get off the sledge', when: riding, run: () => gta?.use() }
    ], { replace: riding, rank: 5 });
    driver(0);
    actions?.notify();
  }
  function getOff() {
    if (ride?.kind !== 'sledge') return;
    const { run: q, driver, poser, layer, saved } = ride, e = person(), mine = cm.personDriver === driver;
    ride = null;
    drop(layer);
    q.workParticles.dispose();
    if (mine) cm.personDriver = null;
    if (cm.personPoser === poser) cm.personPoser = null;
    cm.snowGear = null;
    Object.assign(e, saved, { slopePitch: 0, speed: 0, verticalVel: 0 });
    e.rig.placed = false;
    setVehiclePanel?.(null);
    // (a step to the side; the sledge stands at the top again)
    if (mine) { e.position.x += Math.cos(e.heading) * 0.9; e.position.z -= Math.sin(e.heading) * 0.9; e.position.y = cm.getGroundHeight(e.position.x, e.position.z, 'person', e.position.y); }
    const { S } = run, slope = S.at(sledgeAt.s + 0.9, sledgeAt.d) - S.at(sledgeAt.s - 0.9, sledgeAt.d);
    sledge.matrix.makeRotationFromEuler(new THREE.Euler(-Math.atan(slope / 1.8), headingOf(S.c, sledgeAt.s), 0, 'YXZ')).setPosition(sledgeAt.x, S.at(sledgeAt.s, sledgeAt.d) + 0.02, sledgeAt.z);
    sledge.matrixWorldNeedsUpdate = true; sledge.updateMatrixWorld(true);
    actions?.notify();
  }
  function stepSledge(dt, camera) {
    const { run: q } = ride, r = q.state.ride;
    if (cm.activeMode !== 'person' || cm.personDriver !== ride.driver || !run.open() || (r.s >= run.S.c.length - 0.5 && r.v < 1)) { getOff(); return; }
    q.workParticles.update(dt, camera);
    if (chasing()) followHorn(q, camera, dt); else q.horn.camOn = false;
  }
  gta?.offers?.push((p) => {
    if (!sledgeAt || ride || !run.near || !run.open() || !onFoot()) return null;
    const distance = Math.hypot(sledgeAt.x - p.x, sledgeAt.z - p.z);
    return distance > SEAT ? null : { distance, label: 'Sit on the sledge', sub: 'Down the sled run to Glaris', tap: 'Sit down', run: sit };
  });
  missions?.beforeStart?.add(() => getOff());

  function update(dt, camera) {
    for (const T of lines) T.update(dt, camera);
    if (ride) (ride.kind === 'bike' ? stepBike : stepSledge)(dt, camera);
    else if ((rest -= dt) <= 0 && trail.near && trail.open()) look(bike());
  }
  const api = {
    update, sit, getOff, trail, run,
    get riding() { return ride?.run.state.ride || null; }, get sledging() { return ride?.kind === 'sledge'; }, get surface() { return trail.S; }, group: trail.group
  };
  if (typeof window !== 'undefined') window.__flowTrail = api; // (probe hook)
  return api;
}
