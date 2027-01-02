// js/ski-theft.js
// Taking somebody's skis, snowboard or cross-country skis (part of the GTA mode, js/gta.js: the same key, prompt and touch
// button through its `offers`). On foot in winter: a skier coming along is stopped (F), one within reach is robbed of
// what they stand on (F); they stay behind on foot (js/ski-victim.js). The player's own figure then rides it anywhere:
// skis and board on the slalom's and the big air's physics (js/missions-data-snow.js stepRider), here with the houses, the
// trees and the posts in the way; cross-country skis simply go while W is held (glideXc; no rhythm to keep as in the
// Davos Nordic race), following the Loipe they are on. Standing still F takes them off: they lie in the snow there and can be put on again.
// A mission, a teleport, getting anywhere else than on foot and the thaw end it; on a lift (js/lift-rides.js) one keeps them:
// suspend() hands the figure over and the gear to js/lift-figure.js, resume() takes both back where one gets off.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight, surfaceHeight } from './terrain.js';
import { isWinter } from './season.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { onPoles } from './character/hands.js';
import { eitherBoarder, polesOf, skierPose, wayOn } from './winter-sports.js';
import { MIDDLE, backwards, boarderAloft, ducked, flying, skierAloft, tucking, turnToCome } from './character/freeride.js';
import { nordicBinding } from './character/nordic.js';
import { poseSkierRig, skierCadence, SKIER_TECH } from './cross-country.js';
import { trailPoint } from './cross-country-routes.js';
import { pathFrame } from './ski-avoid.js';
import { BONES, between, carvingBoard, carvingSki, Poser, skiHelmetGeometry } from './mission-people.js';
import { addTrack, buildTrack, comeRound, flushTrack, followHeading, viewHeading } from './snow-track.js';
import { FIGURES, chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { FREE_BOARD_PARAMS, FREE_SKI_PARAMS, createRider, deepSnowAt, riderSpeed, scoreJump } from './missions-data-snow.js';
import { parkSnow } from './snow-park-data.js';
import { layOnSnow } from './snow-surface.js';
import { drawnLift, snowOver } from './drawn-ground.js';
import { parkTrick, stepParkRider } from './snow-park-ride.js';
import { BALANCE, balanceRow, parkGround, railSound } from './snow-park.js';
import { dockPanel, hudSay } from './hud-kit.js';
import { createXcSkier } from './missions-data-sport.js';
import { edgeSound, MissionAudio, snowPuff, snowSpray, strideSound } from './missions-fx.js';
import { particles } from './missions-kit.js';
import { holding } from './character/hands.js';

/** The snow one rides on: the terrain or a bridge, and what is built up in the snow parks (js/snow-park-data.js) */
const snowHeight = (x, z, y) => surfaceHeight(x, z, y) + parkSnow(x, z);

/** The same as it is drawn, the prepared snow, the cleared streets and all: what the skis lie on to the eye */
const SEAT = 0.012; // m: (the ribbons of the runs are drawn a little towards the camera)
const liftAt = (x, z, y) => snowOver(x, z, surfaceHeight(x, z, y)) || drawnLift(x, z);
export const drawnSnow = (x, z, y) => snowHeight(x, z, y) + liftAt(x, z, y) + SEAT;

export const REACH = 3.2; // m: near enough to take them
export const STOP_REACH = 20; // m: a skier coming this way hears the shout
const LEFT_REACH = 2.4; // m from skis lying in the snow
const MAX_LEFT = 3, LEFT_FAR = 500; // so many lie about at once, no farther off than this
const OFF_SPEED = 2.5; // m/s: slow enough to step out of them
const JUMP = 30; // m between two frames: a teleport
const CRASH = 6.5; // m/s into a tree or a wall: down
const SUBSTEP = 1 / 120;

const TEXT = {
  ski: { name: () => msg('Skis', 'Ski'), stop: () => msg('Stop the skier', 'Skifahrer anhalten'), take: () => msg('Steal the skis', 'Ski klauen'), on: () => msg('Put on the skis', 'Ski anschnallen'), off: () => msg('Take off the skis', 'Ski abschnallen'), top: 100 },
  board: { name: () => msg('Snowboard', 'Snowboard'), stop: () => msg('Stop the snowboarder', 'Snowboarder anhalten'), take: () => msg('Steal the snowboard', 'Snowboard klauen'), on: () => msg('Strap on the snowboard', 'Snowboard anschnallen'), off: () => msg('Take off the snowboard', 'Snowboard abschnallen'), top: 90 },
  xc: { name: () => msg('Cross-country skis', 'Langlaufski'), stop: () => msg('Stop the cross-country skier', 'Langläufer anhalten'), take: () => msg('Steal the cross-country skis', 'Langlaufski klauen'), on: () => msg('Put on the cross-country skis', 'Langlaufski anschnallen'), off: () => msg('Take off the cross-country skis', 'Langlaufski abschnallen'), top: 54 }
};
const JUMPS = () => msg('hold and let go: jump · in the air A D spin, W S flip, Space grab', 'halten und loslassen: springen · in der Luft A D drehen, W S Salto, Space Grab');
const TAP = { stop: () => msg('Stop!', 'Halt!'), take: () => msg('Steal', 'Klauen'), on: () => msg('Put on', 'Anschnallen'), off: () => msg('Take off', 'Abschnallen') };

/**
 * Whom the player at (x, y, z) could rob or stop: the nearest within REACH (however fast: a quick grab), else the
 * nearest coming this way within STOP_REACH. `people`: { x, y, z, hx, hz (their heading), v, halted }.
 * { who, act: 'take' | 'stop', distance } or null
 */
export function pickVictim(people, x, y, z) {
  let near = null, coming = null;
  for (const who of people) {
    const dx = x - who.x, dz = z - who.z, distance = Math.hypot(dx, dz);
    if (distance > STOP_REACH || Math.abs(who.y - y) > 2.5 + distance * 0.5) continue;
    if (distance <= REACH) { if (!near || distance < near.distance) near = { who, act: 'take', distance }; continue; }
    if (who.halted || who.v < 1 || (dx * who.hx + dz * who.hz) / distance < 0.35) continue;
    if (!coming || distance < coming.distance) coming = { who, act: 'stop', distance };
  }
  return near || coming;
}

/** After a push out of a wall or a tree by (dx, dz): the rider's speed into it is gone, a hard one throws them down.
 *  Returns the speed it was hit with (m/s) */
export function bumpRider(r, dx, dz) {
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return 0;
  const nx = dx / d, nz = dz / d, into = -(r.vx * nx + r.vz * nz);
  if (into <= 0) return 0;
  r.vx += nx * into * 1.15; r.vz += nz * into * 1.15;
  if (into > CRASH && !(r.crashT > 0)) { r.crashT = 1.8; r.vx *= 0.3; r.vz *= 0.3; }
  return into;
}

/**
 * Cross-country skis in the open world: W alone (or the stick ahead) strides up to a brisk pace, slower uphill and in the deep
 * snow but never stuck; let go they glide on, downhill they run by themselves; S brakes. `sk` createXcSkier(), `input`
 * { forward 0..1, back 0..1, steer -1..1 (+ left) }, `grade` the rise per metre ahead.
 */
export const XC_FREE = { classic: 6.8, skate: 7.8, climb: 2.6, accel: 3, brake: 6, top: 16 };
export function glideXc(sk, input, dt, style, { grade = 0, offTrack = false } = {}) {
  const F = XC_FREE, fwd = input.forward || 0, cruise = F[style] || F.skate;
  const wants = fwd > 0.1 ? Math.max(F.climb, cruise * (1 - 2.2 * clamp(grade, -0.2, 0.3)) * (offTrack ? 0.7 : 1)) * Math.min(1, 0.35 + 0.65 * fwd) : 0;
  sk.tuck = fwd < 0.1 && grade < -0.02 && sk.speed > 3;
  const coast = -9.81 * grade - (sk.speed > 0.05 ? 0.25 + (offTrack ? 0.6 : 0) : 0) - (sk.tuck ? 0.003 : 0.005) * sk.speed * sk.speed;
  const stride = wants > sk.speed ? F.accel * Math.min(1, (wants - sk.speed) / 1.2) : -Infinity;
  sk.speed = clamp(sk.speed + (Math.max(coast, stride) - (input.back || 0) * F.brake) * dt, 0, F.top);
  sk.poling = fwd > 0.1 && grade < -0.015 && sk.speed > 5; // (fast enough: both poles at once)
  sk.omega = clamp(input.steer || 0, -1, 1) * Math.min(1.9, 7 / Math.max(sk.speed, 0.1));
  sk.heading = wrapPi(sk.heading + sk.omega * dt);
}

// --- What one stands on -------------------------------------------------------------------------------------------------------
/** A ski or a board along z, its origin at the binding: `width` waisted, the ends turned up by `tip` and `tail` (m) */
export function plank(length, width, thick, tip, tail, back = 0.5) {
  const N = 20, pos = [], index = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, z = (u - back) * length, end = Math.min(u, 1 - u) * length;
    const round = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - end / (width * 0.75)) ** 2)), waist = 0.86 + 0.14 * (2 * u - 1) ** 2;
    const w = Math.max(0.004, (width / 2) * round * waist), up = u > 0.86 ? tip * ((u - 0.86) / 0.14) ** 2 : u < 0.1 ? tail * ((0.1 - u) / 0.1) ** 2 : 0;
    pos.push(-w, up, z, w, up, z, w, up + thick, z, -w, up + thick, z);
    if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, b = (i - 1) * 4 + ((k + 1) % 4); index.push(a, a + 4, b, b, a + 4, b + 4); }
  }
  index.push(0, 1, 2, 0, 2, 3, N * 4, N * 4 + 2, N * 4 + 1, N * 4, N * 4 + 3, N * 4 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

/** The gear as meshes placed one by one: { group, feet: [the skis, or the board], poles: [2] | [] } (js/missions-snow.js has it too) */
export function buildGear(kind, style, colour) {
  const group = new THREE.Group();
  group.name = `Taken ${kind}`;
  const paint = new THREE.MeshStandardNodeMaterial({ color: colour, roughness: 0.4, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardNodeMaterial({ color: 0x17191d, roughness: 0.6 });
  const add = (geometry, material, parent = group) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    if (parent === group) m.matrixAutoUpdate = false;
    parent.add(m);
    return m;
  };
  const feet = [], poles = [];
  if (kind === 'board') {
    const c = carvingBoard({ fine: true }), light = new THREE.MeshStandardNodeMaterial({ color: 0xdfe3e8, roughness: 0.45, side: THREE.DoubleSide }), b = add(c.top, paint);
    add(mergeGeometries([c.side, c.binding, c.straps]), dark, b); add(c.graphic, light, b);
    feet.push(b);
  } else {
    // (cross-country: narrow, a metre long, stretched by the pose's own matrix)
    const xc = kind === 'xc', c = xc ? null : carvingSki({ fine: true });
    const g = xc ? plank(1, 0.046, 0.022, 0.07, 0.01, 0.54) : mergeGeometries([c.top, c.shovel]);
    const binding = xc ? nordicBinding() : mergeGeometries([c.side, c.binding, c.stripe]);
    for (let i = 0; i < 2; i++) { const s = add(g, paint); add(binding, dark, s); feet.push(s); }
    const shaft = new THREE.CylinderGeometry(0.009, 0.007, 1, 6).translate(0, -0.5, 0);
    const basket = new THREE.CylinderGeometry(0.035, 0.035, 0.008, 8).translate(0, -0.94, 0);
    for (let i = 0; i < 2; i++) { const p = add(shaft, dark); add(basket, dark, p); poles.push(p); }
  }
  return { kind, style, colour, group, feet, poles, length: style === 'classic' ? 1.45 : kind === 'xc' ? 1.58 : 1.18 };
}
export function disposeGear(g) {
  g.group.removeFromParent();
  const done = new Set();
  g.group.traverse((o) => { for (const d of [o.geometry, o.material]) if (d && !done.has(d)) { done.add(d); d.dispose(); } });
}

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _P = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _s = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
/** Down to the edge with one hand, the other out for the balance */
export const GRAB = {
  board: { hip: [0, 0.52, -0.2], hipR: [0.75, 0.2, 0], spine: [0.45, 0.1, 0], head: [-0.7, 0.5, 0], hands: [[0.62, 0.95, -0.12], [0, 0.17, 0.19]] },
  ski: { hip: [0, 0.5, -0.24], hipR: [0.8, 0, 0], spine: [0.45, -0.15, 0], head: [-0.95, 0, 0], hands: [[0.25, 0.2, -0.04], [-0.66, 0.95, 0.1]] }
};
const grabbing = (shape, to, k) => (k > 0.02 ? between(shape, { ...shape, ...to }, k) : shape);
const num = (v) => (v === true ? 1 : Number(v) || 0);

export function setMatrix(mesh, position, quaternion, scale = _one) {
  mesh.matrix.compose(position, quaternion, scale);
  mesh.matrixWorldNeedsUpdate = true;
}
/** A pole from the hand at `hand` along `dir` (unit, world) */
export function setPole(mesh, hand, dir, length) {
  setMatrix(mesh, _v.copy(hand).addScaledVector(dir, -0.06), _qp.setFromUnitVectors(DOWN, dir), _d.set(1, length, 1));
}

export function buildSkiTheft({ scene, controllerManager: cm, actions = null, missions = null, gta = null, audio = null, winterSports = null, crossCountry = null, setVehiclePanel = null }) {
  let ride = null; // what the player stands on
  const left = []; // what lies in the snow: gears with { x, y, z }
  const person = () => cm.entities.person;
  const onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding;

  // --- Whom to rob ------------------------------------------------------------------------------------------------------------
  const people = [];
  function around(p) {
    people.length = 0;
    for (const from of [winterSports, crossCountry]) for (const who of from?.victims?.(p.x, p.z, STOP_REACH) || []) people.push(who);
    return people;
  }
  gta?.offers?.push((p) => {
    if (ride || !isWinter() || !onFoot()) return null;
    let lying = null;
    for (const g of left) {
      const distance = Math.hypot(g.x - p.x, g.z - p.z);
      if (distance < LEFT_REACH && Math.abs(g.y - p.y) < 2 && (!lying || distance < lying.distance)) lying = { g, distance };
    }
    const found = pickVictim(around(p), p.x, p.y, p.z);
    if (lying && !(found?.act === 'take' && found.distance < lying.distance)) {
      return { distance: lying.distance, label: TEXT[lying.g.kind].on(), tap: TAP.on(), run: () => { left.splice(left.indexOf(lying.g), 1); start(lying.g, lying.g.heading); } };
    }
    if (!found) return null;
    const { who, act, distance } = found;
    return { distance, passing: true, label: TEXT[who.kind][act](), tap: TAP[act](), run: () => (act === 'stop' ? who.halt() : steal(who)) };
  });

  function steal(who) {
    const p = person().position, got = who.rob({ x: p.x, z: p.z });
    if (!got) return;
    p.x = got.x; p.z = got.z;
    sound.thump?.(0.25);
    const g = buildGear(got.kind, got.style || null, got.colour);
    scene.add(g.group);
    start(g, got.heading);
  }

  // --- On and off -------------------------------------------------------------------------------------------------------------
  const sound = new MissionAudio(audio);
  function start(gear, heading) {
    const e = person(), p = e.position, xc = gear.kind === 'xc', cleanups = [];
    ride = {
      gear, xc, cleanups, scene, group: scene, storage: (m) => m, audio: sound, // (what js/missions-fx.js and js/missions-kit.js take for a run)
      P: xc ? null : gear.kind === 'board' ? FREE_BOARD_PARAMS : FREE_SKI_PARAMS,
      rider: null, skier: null, lift: liftAt(p.x, p.z, p.y) + SEAT, held: true, side: 1, spray: { acc: 0 }, t: 0, phase: 0, grade: 0, trail: null, trailT: 0,
      poser: { rig: null }, lastX: p.x, lastZ: p.z, saved: { chaseDistance: e.chaseDistance, chaseHeight: e.chaseHeight }
    };
    const y = snowHeight(p.x, p.z, p.y) + ride.lift;
    if (xc) ride.skier = createXcSkier(heading); else ride.rider = createRider(p.x, y, p.z, heading);
    e.heading = heading; e.speed = 0; e.verticalVel = 0;
    p.y = y;
    if (!xc) { e.chaseDistance = gear.kind === 'board' ? 7.6 : 7.2; e.chaseHeight = 2.7; }
    const r = ride;
    if (!xc) {
      r.track = buildTrack(ride, QUALITY.mobile ? 500 : 1400);
      cleanups.push(() => { r.track.mesh.removeFromParent(); r.track.mesh.geometry.dispose(); r.track.mesh.material.dispose(); });
    }
    r.driver = (dt) => (xc ? driveXc(r, dt) : drive(r, dt));
    r.pose = (dt, who) => (xc ? poseXc(r, dt, who) : pose(r, dt, who));
    cm.personDriver = r.driver;
    cm.personPoser = r.gear.kind === 'board' ? r.pose : holding(r.pose);
    // (js/gta.js: no vehicles, no doors meanwhile, F takes them off; js/paraglide-free.js: no wing)
    cm.snowGear = {
      kind: gear.kind,
      get rider() { return r.rider; }, // (js/missions-data-snow.js; null on cross-country skis)
      /** Slow enough to get on a lift */
      get calm() { return e.speed < OFF_SPEED && !r.rider?.airborne && !(r.rider?.crashT > 0); },
      suspend: () => suspend(r), resume: () => resume(r), carry: (how, feet, hands, q) => carry(r.gear, how, feet, hands, q),
      action: () => ({ kind: 'exit', ok: e.speed < OFF_SPEED && !r.rider?.airborne, reason: 'Brake to a stop first (S)', label: TEXT[gear.kind].off(), tap: TAP.off(), run: () => stop() })
    };
    setVehiclePanel?.({ mode: 'person', label: TEXT[gear.kind].name(), topSpeedKmh: TEXT[gear.kind].top });
    const riding = () => ride === r && !r.suspended, hint = (kbd, label) => ({ kind: 'hint', kbd, label, when: riding });
    const off = actions?.layer('ski gear', [
      ...(xc ? [hint(['W'], 'hold: stride · let go downhill: tuck'), hint(['A', 'D'], 'steer'), hint(['S'], 'brake')]
        : gear.kind === 'board' ? [hint(['A', 'D'], msg('carve', 'carven')), hint(['W', 'S'], msg('tuck, brake', 'ducken, bremsen')), hint(['Space'], JUMPS())]
          : [hint(['A', 'D'], 'steer'), hint(['W', 'S'], msg('tuck, brake', 'ducken, bremsen')), hint(['Space'], JUMPS())]),
      ...(xc ? [] : [{ id: 'up', kind: 'hold', input: 'up', label: 'Jump', keys: ['Space'], keyboard: false, hint: false, when: riding }]),
      { id: 'ski-off', keys: ['KeyF', 'KeyG'], kbd: ['F'], pad: 'x', primary: true, leave: true, glyph: '↙', touchLabel: () => (gta?.action?.kind === 'lift' ? gta.action.tap || 'Get in' : TAP.off()), label: () => (gta?.action?.kind === 'lift' ? gta.action.tap || 'Get in' : TEXT[gear.kind].off()), // (at a lift's station F gets on)
        when: riding, run: () => gta?.use() }
    ], { replace: riding, rank: 5 });
    if (off) cleanups.push(off);
  }

  /** Onto a lift: the figure is somebody else's until resume(); the gear stays the player's */
  function suspend(r) {
    if (ride !== r || r.suspended) return;
    r.suspended = true;
    r.edgeVoice?.set?.(0, 1);
    if (cm.personDriver === r.driver) cm.personDriver = null;
    if (cm.personPoser === r.pose) cm.personPoser = null;
    actions?.notify();
  }
  /** Off the lift, where the person stands now, the skis pointing its way; standing until the player sets off */
  function resume(r) {
    if (ride !== r || !r.suspended) return;
    const e = person(), p = e.position;
    r.suspended = false;
    r.gear.group.visible = true;
    r.gear.feet.forEach((f) => { f.visible = true; });
    p.y = snowHeight(p.x, p.z, p.y) + r.lift;
    if (r.xc) { r.skier = createXcSkier(e.heading); r.trail = null; } else r.rider = createRider(p.x, p.y, p.z, e.heading);
    r.held = true;
    r.lastX = p.x; r.lastZ = p.z;
    e.speed = 0; e.verticalVel = 0;
    cm.personDriver = r.driver;
    cm.personPoser = r.gear.kind === 'board' ? r.pose : holding(r.pose);
    actions?.notify();
  }
  /** The gear while the figure rides a lift: 'lap' on the feet, the poles over the knees; 'stand' on the feet, waiting; 'tow' too, behind a
   *  T-bar, the poles both in the outer hand, the board under both feet;
   *  'stowed' upright beside it in a cabin; null: out of sight */
  function carry(g, how, feet, hands, q) {
    g.group.visible = !!how;
    if (!how) return;
    const long = g.kind === 'xc' ? (g.style === 'classic' ? 2.0 : 1.8) : 1;
    _X.set(1, 0, 0).applyQuaternion(q); _Z.set(0, 0, 1).applyQuaternion(q);
    if (how === 'stowed') {
      _qf.setFromAxisAngle(_d.set(1, 0, 0), -Math.PI / 2).premultiply(q);
      const half = (g.kind === 'xc' ? 0.46 * long : g.kind === 'board' ? 0.775 : 0.83) + 0.02;
      g.feet.forEach((f, i) => setMatrix(f, _P.copy(feet[0]).addScaledVector(_X, 0.42 + i * 0.05).addScaledVector(_Z, 0.12).addScaledVector(UP, half), _qf, _s.set(1, 1, long)));
      g.poles.forEach((p, i) => setMatrix(p, _P.copy(feet[0]).addScaledVector(_X, 0.52 + i * 0.05).addScaledVector(_Z, 0.12).addScaledVector(UP, g.length), _qp.identity(), _s.set(1, g.length, 1)));
    } else {
      // (a board hangs from the front foot, turned a little out)
      if (g.kind === 'board' && how === 'tow') setMatrix(g.feet[0], _P.copy(feet[0]).lerp(feet[1], 0.5), q);
      else if (g.kind === 'board') setMatrix(g.feet[0], _P.copy(feet[0]).addScaledVector(_Z, -0.2), _qf.setFromAxisAngle(UP, 0.35).premultiply(q));
      else g.feet.forEach((f, i) => setMatrix(f, feet[i], q, _s.set(1, 1, long)));
      g.poles.forEach((p, i) => {
        if (how === 'lap') setPole(p, _P.copy(hands[1]).addScaledVector(_X, -0.25).addScaledVector(_Z, 0.04 * i), _Y.copy(_X), g.length);
        else if (how === 'tow') setPole(p, _P.copy(hands[0]).addScaledVector(_X, 0.03 * i), _Y.copy(_Z).multiplyScalar(-0.75).addScaledVector(UP, -0.85).addScaledVector(_X, 0.12).normalize(), g.length);
        else setPole(p, hands[i], _Y.copy(_Z).multiplyScalar(0.15).addScaledVector(UP, -1).normalize(), g.length);
      });
    }
      }

  /** Off they come. `keep`: they stay lying in the snow beside the player (else gone: a teleport, a mission) */
  function stop(keep = true) {
    const r = ride;
    if (!r) return;
    ride = null;
    wearHelmet(false);
    const e = person(), p = e.position;
    r.edgeVoice?.set?.(0, 1);
    for (const fn of r.cleanups.splice(0).reverse()) fn();
    if (cm.personDriver === r.driver) cm.personDriver = null;
    if (cm.personPoser === r.pose) cm.personPoser = null;
    cm.snowGear = null;
    Object.assign(e, r.saved, { slopePitch: 0, speed: 0, verticalVel: 0 });
    e.rig.placed = false;
    setVehiclePanel?.(null);
    if (!keep) { disposeGear(r.gear); return; }
    lay(r.gear, r.lastX, r.lastZ, e.heading);
    left.push(r.gear);
    while (left.length > MAX_LEFT) disposeGear(left.shift());
    // (a step to the left, out of the bindings)
    const x = p.x + Math.cos(e.heading) * 0.7, z = p.z - Math.sin(e.heading) * 0.7;
    if (cm.isSpotClear?.('person', x, z, e.heading) !== false) { p.x = x; p.z = z; }
    p.y = cm.getGroundHeight(p.x, p.z, 'person', p.y);
  }
  missions?.beforeStart?.add(() => stop(false));

  /** Lying side by side on the snow, across the slope if it can be (they would slide off) */
  function lay(g, x, z, heading) {
    const y = snowHeight(x, z, person().position.y) + liftAt(x, z, person().position.y) + SEAT;
    const gx = (groundHeight(x + 0.8, z) - groundHeight(x - 0.8, z)) / 1.6, gz = (groundHeight(x, z + 0.8) - groundHeight(x, z - 0.8)) / 1.6;
    if (Math.hypot(gx, gz) > 0.08) heading = Math.atan2(gz, -gx);
    _Y.set(-gx, 1, -gz).normalize();
    _Z.set(Math.sin(heading), 0, Math.cos(heading)).addScaledVector(_Y, -(Math.sin(heading) * _Y.x + Math.cos(heading) * _Y.z)).normalize();
    _X.crossVectors(_Y, _Z);
    _q.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
    const len = g.kind === 'xc' ? (g.style === 'classic' ? 2.0 : 1.8) : 1;
    g.feet.forEach((f, i) => setMatrix(f, _P.set(x, y, z).addScaledVector(_X, g.feet.length > 1 ? (i ? -0.08 : 0.08) : 0), _q, _d.set(1, 1, len)));
    g.poles.forEach((p, i) => { _v.set(x, y + 0.03, z).addScaledVector(_X, i ? -0.24 : 0.24).addScaledVector(_Z, g.length / 2); setMatrix(p, _v, _qp.setFromUnitVectors(DOWN, _d.copy(_Z).negate()), _d.set(1, g.length, 1)); });
    g.group.updateMatrixWorld(true);
    Object.assign(g, { x, y, z, heading });
  }
  /** The frame (_X left, _Y up, _Z ahead) of skis pointing along `yaw` on the slope, leant to the left by `lean` (rad) */
  function frame(yaw, lean, height, x, z, flat = false) {
    _Z.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (!flat) { _Z.y = (height(x + _Z.x * 0.6, z + _Z.z * 0.6) - height(x - _Z.x * 0.6, z - _Z.z * 0.6)) / 1.2; _Z.normalize(); }
    _X.crossVectors(UP, _Z).normalize();
    _Y.crossVectors(_Z, _X).normalize();
    _Y.addScaledVector(_X, Math.tan(lean)).normalize();
    _X.crossVectors(_Y, _Z).normalize();
    _Z.crossVectors(_X, _Y).normalize();
  }

  /** Out of the walls, the trees, the posts: how far (dx, dz) it pushed */
  const _pos = new THREE.Vector3();
  function pushOut(e, x, y, z) {
    _pos.set(x, y, z);
    cm.resolveHorizontalCollision(_pos, 0.45, null, e);
    cm.keepOutOfBuildings?.(_pos, 0.45);
    return _pos;
  }

  /** A trick called out, in a snow park (js/snow-park-ride.js) and anywhere else: for the fun of it, nothing to win */
  function showOff(landing) {
    const jump = !landing.rail && landing.time > 0.35 ? scoreJump(landing) : null;
    const trick = parkTrick(landing) || (jump && (jump.spinDeg || jump.flips || jump.grabbed) ? jump : null);
    if (!trick) return;
    hudSay(trick.points > 0 ? `${trick.name} · ${trick.points}` : t(trick.fell ? 'Off the rail' : 'Crash!'), trick.points > 0 ? (trick.quality === 'clean' ? 'ok' : 'gold') : 'bad', 2);
  }

  // --- Skis and board ---------------------------------------------------------------------------------------------------------
  function drive(r, dt) {
    const e = person(), p = e.position, s = r.rider, k = cm.keys;
    if (Math.hypot(p.x - r.lastX, p.z - r.lastZ) > JUMP) { r.jumped = true; return; }
    const turn = num(k.left) - num(k.right), fwd = num(k.forward), back = num(k.backward);
    const input = { steer: cm.turnInput ? cm.turnInput(dt) : turn, tuck: fwd, brake: back, spin: turn, flip: fwd - back, grab: !!k.up };
    if (input.steer) r.side = Math.sign(input.steer);
    // standing: the skis across the slope until the player sets off
    const speed = riderSpeed(s);
    if (!s.airborne && speed < 0.5 && back) r.held = true;
    if (r.held && (fwd || (k.up && !back))) r.held = false;
    // (the snow of a run lies over the terrain, js/snow-surface.js: up onto it and off it within a ski's length, the rider with it)
    const step = Math.max(0.6, speed * 0.3) * dt, by = s.airborne || s.rail ? 0 : clamp(liftAt(s.x, s.z, s.y) + SEAT - r.lift, -step, step);
    r.lift += by; s.y += by;
    const lift = r.lift, height = r.height = (x, z) => snowHeight(x, z, s.y) + lift;
    const lit = 1 - 0.8 * Math.min(1, cm.beamScale || 0);
    if (r.held) {
      s.vx = s.vy = s.vz = 0; s.y = height(s.x, s.z); s.lean *= Math.exp(-dt * 8); s.brake = s.tuck = 0;
      s.deep = deepSnowAt(s.x, s.z);
      s.heading += input.steer * 1.4 * dt; // (stepping round)
    } else {
      let time = Math.min(dt, 0.1), since = 0;
      while (time > 1e-6) {
        const h = Math.min(SUBSTEP, time), landing = stepParkRider(s, input, h, height, r.P, parkGround);
        time -= h;
        if (landing) showOff(landing);
        if (landing?.time > 0.25) snowPuff(particles(r), s.x, s.y, s.z, landing.quality === 'crash' ? 26 : 3 + landing.impact, s.vx, s.vz, lit);
        since += riderSpeed(s) * h;
        if (since < 0.4 && time > 1e-6) continue;
        since = 0;
        if (s.rail) continue;
        const to = pushOut(e, s.x, s.y, s.z), dx = to.x - s.x, dz = to.z - s.z;
        if (Math.abs(dx) + Math.abs(dz) < 1e-4) continue;
        const hit = bumpRider(s, dx, dz);
        s.x = to.x; s.z = to.z;
        if (!s.airborne) s.y = height(s.x, s.z);
        if (hit > 2.5) { sound.thump?.(clamp(hit / 14, 0.2, 1)); snowPuff(particles(r), s.x, s.y, s.z, hit, 0, 0, lit); }
      }
      if (!s.rail) snowSpray(particles(r), s, dt, r.spray, r.side, lit);
    }
    edgeSound(r, s);
    railSound(r, s);
    if (s.rail || r.balance) {
      r.balance ??= dockPanel(r, { rows: [BALANCE], hidden: true });
      r.balance.show(!!s.rail);
      if (s.rail) r.balance.update({ rows: { balance: balanceRow(s) } });
    }
    p.set(s.x, s.y, s.z);
    r.lastX = s.x; r.lastZ = s.z;
    // (the camera follows softly the way the rider goes: through a spin it stays behind, down the slope one sees where it goes)
    const slid = !r.held && comeRound(s, dt);
    e.heading = r.held ? s.heading : followHeading(e.heading, viewHeading(s, slid), dt);
    const board = r.gear.kind === 'board';
    if (s.airborne || s.rail || r.held) r.track.me.last = null; else addTrack(r.track, r.track.me, s.x, s.z, height, board ? 0.3 : 0.12, board ? [0] : [0.12, -0.12], true);
    flushTrack(r.track);
    s.heading = e.heading + wrapPi(s.heading - e.heading);
    e.speed = riderSpeed(s);
    e.verticalVel = s.vy;
    slope(e, s.x, s.z, dt);
  }
  /** The chase camera keeps the framing of level ground down the slope (js/cameras.js slopePitch) */
  function slope(e, x, z, dt) {
    const fx = Math.sin(e.heading), fz = Math.cos(e.heading);
    const pitch = Math.atan2(groundHeight(x - fx * 2, z - fz * 2) - groundHeight(x + fx * 2, z + fz * 2), 4);
    e.slopePitch = (e.slopePitch ?? pitch) + (pitch - (e.slopePitch ?? pitch)) * Math.min(1, dt * 4);
  }

  /** The player's own rig, posed as js/mission-people.js poses anybody */
  function poserOf(r, rig) {
    if (r.poser.rig !== rig) r.poser = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    return r.poser;
  }
  /** The skis (or the board) of the frame _qf on the snow as it is drawn, each by itself: neither its tip nor its tail in it, on a slope across
   *  tilted with it and with the rider's lean. `foot` its place in the frame (m); into g.feet[i]; returns how far it moved up (m) */
  const _lay = {}, _fx = new THREE.Vector3(), _fy = new THREE.Vector3(), _fz = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fp = new THREE.Vector3();
  function layFoot(r, i, foot, half, width, bite) {
    const s = r.rider, snow = (x, z) => drawnSnow(x, z, s.y);
    _fp.copy(foot).applyQuaternion(_qf).add(_P);
    const was = _fp.y;
    _fz.set(0, 0, 1).applyQuaternion(_qf); _fy.set(0, 1, 0).applyQuaternion(_qf);
    const flat = Math.hypot(_fz.x, _fz.z) || 1, sx = _fz.x / flat, cx = _fz.z / flat;
    layOnSnow(snow, _fp.x, _fp.z, sx, cx, half * flat, _lay);
    // (cx, -sx): to its left. The slope across, the edge: how far over it stands on it
    const across = (snow(_fp.x + cx * 0.15, _fp.z - sx * 0.15) - snow(_fp.x - cx * 0.15, _fp.z + sx * 0.15)) / 0.3;
    const leant = Math.atan2(_fy.x * cx - _fy.z * sx, _fy.y), lie = -Math.atan(across), edge = clamp((leant - lie) * bite, -0.7, 0.7);
    _fz.set(sx, _lay.pitch, cx).normalize();
    _fx.crossVectors(UP, _fz).normalize(); _fy.crossVectors(_fz, _fx).normalize();
    _fy.addScaledVector(_fx, Math.tan(lie + edge)).normalize();
    _fx.crossVectors(_fy, _fz).normalize(); _fz.crossVectors(_fx, _fy).normalize();
    _fp.y = _lay.y + Math.sin(Math.abs(edge)) * width * 0.4; // (most of the edge in the snow)
    setMatrix(r.gear.feet[i], _fp, _fq.setFromRotationMatrix(_m.makeBasis(_fx, _fy, _fz)));
    return _fp.y - was;
  }
  const _foot = new THREE.Vector3();

  const stance = { style: 'carve', skill: 1, lean: 0, plant: 0, turn: 0, t: 0, phase: 0 }, ways = [new THREE.Vector3(), new THREE.Vector3()], fists = {};
  function pose(r, dt, who) {
    const s = r.rider, rig = who.rig, g = r.gear, height = r.height || ((x, z) => snowHeight(x, z, s.y) + r.lift);
    r.t += dt;
    const across = r.held ? 0 : s.airborne ? 0 : s.brake * 1.15 * r.side;
    const lean = s.crashT > 0 ? 1.3 * r.side : s.airborne ? 0 : clamp(s.lean * 0.8, -0.85, 0.85);
    frame(s.heading + across, lean, height, s.x, s.z, s.airborne || !!s.rail);
    if (s.air?.flip) { _q.setFromAxisAngle(_X, -s.air.flip); _Y.applyQuaternion(_q); _Z.applyQuaternion(_q); }
    _P.set(s.x, s.y, s.z); if (s.air?.flip) { _P.y += MIDDLE; _P.addScaledVector(_Y, -MIDDLE); }
    _qf.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z)); // the skis' frame
    stance.lean = Math.tan(clamp(lean, -0.8, 0.8));
    stance.phase = r.t * 1.5; stance.t += dt * clamp(Math.hypot(s.vx, s.vz) / 12, 0, 1);
    r.back = backwards(r.back || 0, s, dt); const on = s.heading + (r.back > 0.5 ? Math.PI : 0);
    r.course = wayOn(r.course ?? on, on, dt); stance.turn += ((s.airborne || r.held ? 0 : clamp(on - r.course - Math.round((on - r.course) / (2 * Math.PI)) * 2 * Math.PI, -0.9, 0.9)) - stance.turn) * (1 - Math.exp(-dt / 0.09)); // (the shoulders stay with the way down)
    stance.plant = s.airborne || r.held ? 0 : clamp(s.omega * 0.6, -1, 1) * (Math.abs(s.lean) < 0.25 ? 1 : 0);
    r.grab = clamp((r.grab || 0) + (s.airborne && num(cm.keys.up) ? 7 : -7) * dt, 0, 1);
    const onSnow = !s.airborne && !s.rail && !(s.crashT > 0);
    const poser = poserOf(r, rig), k = rig.s, tuck = s.airborne ? 0 : clamp(Math.max(s.tuck * 0.9, s.spring || 0), 0, 1);
    const sky = flying(r.sky ??= {}, { airborne: s.airborne, air: s.air, vy: s.vy, crashed: s.crashT > 0 }, s.airborne ? s.y - height(s.x, s.z) : 0, dt);
    Object.assign(rig, { x: s.x, z: s.z, yaw: s.heading, speed: 0, gait: 0, run: 0, placed: true, gaze: 'riding', toTurn: turnToCome(s, height) });
    if (g.kind === 'board') {
      _q.setFromRotationMatrix(_m.makeBasis(_Z, _Y, _d.copy(_X).negate()));
      const up = onSnow ? layFoot(r, 0, _foot.set(0, 0, 0), 0.6, 0.145, 0.75) : 0;
      poser.strike(grabbing(boarderAloft(ducked(eitherBoarder(stance, -stance.lean, r.back), tuck), sky, 1 - 2 * r.back), GRAB.board, r.grab), _P.x, _P.y + up, _P.z, _q);
      if (!onSnow) setMatrix(g.feet[0], _P, _qf);
      return;
    }
    let shape = skierPose(stance);
    if (tuck > 0.03) shape = between(shape, tucking(stance.lean, stance.t), tuck);
    shape = grabbing(skierAloft(shape, sky), GRAB.ski, r.grab);
    // (each ski where the snow is under it, and the boot in its binding with it; the body between the two)
    if (onSnow) {
      const upright = Math.max(0.5, _Y.y), lay = (i, y) => layFoot(r, i, _foot.set(shape.feet[i][0] * k, y, shape.feet[i][2] * k), 0.7, 0.045, 0.8);
      const rise = [lay(0, 0), lay(1, 0)], up = (rise[0] + rise[1]) / 2;
      _P.y += up;
      // (down to the snow a leg goes along the leaning body, so outwards too: the ski is laid again where the boot gets to, else it stays behind, narrower than the feet)
      for (let i = 0; i < 2; i++) { rise[i] = clamp((rise[i] - up) / upright, -0.28 * k, 0.28 * k); rise[i] += clamp(lay(i, rise[i]) / upright, -0.08, 0.08); }
      shape = { ...shape, feet: shape.feet.map((f, i) => [f[0], f[1] + rise[i] / k, f[2]]) };
    }
    poser.strike(shape, _P.x, _P.y, _P.z, _qf);
    rig.extra = onPoles(fists, polesOf(shape, _qf, ways));
    for (let i = 0; i < 2; i++) {
      if (!onSnow) setMatrix(g.feet[i], _v.set(shape.feet[i][0] * k, 0, shape.feet[i][2] * k).applyQuaternion(_qf).add(_P), _qf);
      const hand = _X.set(shape.hands[i][0], shape.hands[i][1], shape.hands[i][2]).multiplyScalar(k).applyQuaternion(_qf).add(_P);
      setPole(g.poles[i], hand, ways[i], g.length * k);
    }
  }

  // --- Cross-country skis -------------------------------------------------------------------------------------------------------
  const nets = crossCountry?.net?.trails || [];
  const at = {}, ahead = {};
  /** The Loipe under the skis, looked for a few times a second: { trail, s, off (m from its middle) } */
  function findTrail(r, x, z) {
    let best = null;
    for (const t of nets) {
      const near = r.trail?.trail === t;
      if (!near) {
        t.box ??= t.pts.reduce((b, v, i) => { const o = i % 2; b[o] = Math.min(b[o], v); b[o + 2] = Math.max(b[o + 2], v); return b; }, [Infinity, Infinity, -Infinity, -Infinity]);
        if (x < t.box[0] - 8 || z < t.box[1] - 8 || x > t.box[2] + 8 || z > t.box[3] + 8) continue;
      }
      const f = pathFrame(t.pts, t.cum, near ? r.trail.s : t.length / 2, x, z, near ? 60 : t.length, at);
      // (the one they are on holds them a little, where two cross)
      if (f && f.s > -1 && f.s < t.length + 1 && Math.abs(f.lat) - (near ? 1 : 0) < (best?.score ?? 8)) best = { trail: t, s: f.s, lat: f.lat, off: Math.abs(f.lat), tx: f.tx, tz: f.tz, score: Math.abs(f.lat) - (near ? 1 : 0) };
    }
    r.trail = best;
  }
  const snowUnder = (r) => { const y = person().position.y, lift = r.lift; return (x, z) => snowHeight(x, z, y) + lift; };
  const snowSeen = () => { const y = person().position.y; return (x, z) => drawnSnow(x, z, y) - SEAT; }; // (just in the tracks)
  function driveXc(r, dt) {
    const e = person(), p = e.position, sk = r.skier, k = cm.keys;
    if (Math.hypot(p.x - r.lastX, p.z - r.lastZ) > JUMP) { r.jumped = true; return; }
    if ((r.trailT -= dt) <= 0) { r.trailT = 0.15; findTrail(r, p.x, p.z); }
    const on = r.trail && r.trail.off < r.trail.trail.half + 0.3, fwd = num(k.forward), back = num(k.backward);
    let steer = cm.turnInput?.(dt) ?? num(k.left) - num(k.right);
    // (with no steering the skis follow the Loipe, keeping to where they are across it)
    if (on && !steer && sk.speed > 0.6) {
      const dir = Math.sin(sk.heading) * r.trail.tx + Math.cos(sk.heading) * r.trail.tz;
      if (Math.abs(dir) > 0.8) { // (whoever turns off it, leaves it)
        const w = Math.sign(dir), a = trailPoint(r.trail.trail, clamp(r.trail.s + w * (5 + sk.speed), 0, r.trail.trail.length), ahead), lat = clamp(r.trail.lat, -2.6, 2.6);
        const x = a.x - a.dz * lat, z = a.z + a.dx * lat;
        if (Math.hypot(x - p.x, z - p.z) > 3) steer = clamp(wrapPi(Math.atan2(x - p.x, z - p.z) - sk.heading) * 2.2, -0.8, 0.8);
      }
    }
    const fx = Math.sin(sk.heading), fz = Math.cos(sk.heading), under = snowUnder(r);
    const grade = clamp((under(p.x + fx * 1.5, p.z + fz * 1.5) - under(p.x - fx * 1.5, p.z - fz * 1.5)) / 3, -0.4, 0.4);
    r.grade += (grade - r.grade) * Math.min(1, dt * 6);
    // standing on a slope: the skis across until the player sets off
    if (sk.speed < 0.3 && back) r.held = true;
    if (r.held && fwd) r.held = false;
    glideXc(sk, { forward: fwd, back: r.held ? 1 : back, steer }, dt, r.gear.style, { grade: r.held ? 0 : r.grade, offTrack: !on });
    if (r.held) sk.speed = Math.max(0, sk.speed - 4 * dt);
    const over = Math.max(0.5, sk.speed * 0.3) * dt;
    r.lift += clamp(liftAt(p.x, p.z, p.y) - r.lift, -over, over);
    const x = p.x + Math.sin(sk.heading) * sk.speed * dt, z = p.z + Math.cos(sk.heading) * sk.speed * dt, to = pushOut(e, x, p.y, z);
    const shoved = Math.hypot(to.x - x, to.z - z);
    if (shoved > 0.01) { if (sk.speed > 3) sound.thump?.(clamp(sk.speed / 14, 0.2, 1)); sk.speed *= Math.max(0, 1 - 0.5 * Math.min(1, shoved / 0.1)); }
    p.x = to.x; p.z = to.z;
    p.y = under(p.x, p.z);
    r.lastX = p.x; r.lastZ = p.z;
    e.heading = sk.heading; e.speed = sk.speed; e.verticalVel = 0;
    slope(e, p.x, p.z, dt);
  }
  function poseXc(r, dt, who) {
    const sk = r.skier, rig = who.rig, g = r.gear, p = who.position, T = SKIER_TECH, classic = g.style === 'classic';
    const still = sk.speed < 0.3;
    const tech = still ? T.STAND : sk.tuck ? T.TUCK : sk.poling ? T.DOUBLE_POLE : classic ? T.DIAGONAL : T.V2_ALT;
    const hz = skierCadence(tech, Math.max(sk.speed, 0.8), r.grade) * (still ? 1 : Math.min(1, sk.speed / 1.5));
    if (r.phase + hz * dt >= 1 && !still && tech !== T.TUCK) strideSound(r, hz);
    r.phase = (r.phase + hz * dt) % 1;
    Object.assign(rig, { x: p.x, z: p.z, yaw: who.heading, speed: 0, gait: 0, run: 0, placed: true });
    const { poles } = poseSkierRig(rig, tech, r.phase % 1, sk.speed, r.grade, classic ? 'classic' : 'skate', p.x, p.z, snowSeen(), dt);
    for (let i = 0; i < 2; i++) { g.feet[i].matrix.copy(rig.skis[i]); g.feet[i].matrixWorldNeedsUpdate = true; setPole(g.poles[i], rig.hands[i], poles[i].dir, poles[i].length); }
  }

  // --- Every frame (js/main.js, after the controllers) ---------------------------------------------------------------------------
  // The helmet, on skis and a snowboard (whoever wears a cap of their own keeps it, js/player-figure.js FIGURES): it goes
  // where the head's bone is, whoever posed it (here, js/lift-figure.js)
  let helmet = null, fitted = false; // (fitted: the player's figure wears the gear's boots, js/character/in-game.js)
  const hairOut = () => { if (helmet && helmet.on.geometry === helmet.body) helmet.on.geometry = helmet.was; };
  function wearHelmet(on) {
    const e = person(), crowd = e.crowd, body = crowd?.meshes?.[0];
    if (crowd?.character) { // (js/character/in-game.js: the helmet and the boots are the figure's own)
      const kind = ride?.gear.kind;
      if (helmet) { helmet.mesh.removeFromParent(); helmet.mesh.geometry.dispose(); helmet.mesh.material.dispose(); helmet.body.dispose(); helmet = null; } // (put on before the new people came)
      fitted = !!kind;
      crowd.wear(on ? 'skiHelmet' : null, kind ? { ski: 'skiBoots', board: 'snowboardBoots', xc: 'nordicBoots' }[kind] : null);
      return;
    }
    if (on && helmet?.crowd !== crowd && body) {
      if (helmet) { hairOut(); helmet.mesh.removeFromParent(); helmet.mesh.geometry.dispose(); helmet.body.dispose(); }
      const worn = skiHelmetGeometry(body.geometry, !crowd.model);
      const mesh = new THREE.Mesh(worn.helmet, helmet?.mesh.material || new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05, side: THREE.DoubleSide }));
      mesh.name = 'Player ski helmet'; mesh.castShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      helmet = { mesh, crowd, on: body, was: body.geometry, body: worn.body };
    }
    if (!helmet) return;
    helmet.mesh.visible = on && !e.hidden && !(e.cameraInside && cm.activeMode === 'person') && FIGURES.find((f) => f.id === chosenFigure())?.helmet !== false;
    if (!on || !helmet.mesh.visible) { hairOut(); return; }
    if (body.geometry === helmet.was) body.geometry = helmet.body; // (the hair under it)
    const a = e.rig.pose, o = BONES.HEAD * 8;
    helmet.mesh.quaternion.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
    helmet.mesh.position.set(a[o + 4], a[o + 5], a[o + 6]);
    helmet.mesh.scale.setScalar(a[o + 7]);
    helmet.mesh.updateMatrixWorld(true);
  }

  let check = 0;
  function update(dt, camera) {
    const r = ride;
    if (r || helmet || fitted) wearHelmet(!!r && !r.xc);
    if (r) {
      r.workParticles?.update(dt, camera);
      r.gear.group.updateMatrixWorld(true); // (the scene's matrices are not kept by themselves)
      // (somebody else moves the figure now: a lift, a dialog)
      const lost = r.suspended ? cm.activeMode !== 'lift' : r.jumped || !onFoot() || cm.personDriver !== r.driver;
      if (lost || missions?.active || !isWinter()) stop(false);
    }
    if ((check -= dt) > 0 || !left.length) return;
    check = 1;
    const p = cm.getActiveEntity().position;
    for (let i = left.length - 1; i >= 0; i--) if (!isWinter() || Math.hypot(left[i].x - p.x, left[i].z - p.z) > LEFT_FAR) disposeGear(left.splice(i, 1)[0]);
  }

  /** A pair of skis, a board ('ski' | 'board' | 'xc') under the player's feet where they stand (the probes') */
  const give = (kind, style = null) => { stop(false); const g = buildGear(kind, style, 0xd7261e); scene.add(g.group); start(g, person().heading); };
  const api = { update, stop, give, get ride() { return ride; }, get kind() { return ride?.gear.kind || null; }, left };
  if (typeof window !== 'undefined') window.__skiTheft = api; // (probe hook)
  return api;
}
