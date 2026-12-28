import * as THREE from 'three/webgpu';
import { addLevelArea } from './terrain.js';
import { FULL, lakeLevel } from './davos-lake.js';
import { isWinter } from './season.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { EventSet, container } from './event-kit.js';
import { boarderPose } from './winter-sports.js';
import { onBar } from './character/hands.js';
import { plank } from './ski-theft.js';
import { FX_SHARE, MissionAudio, SlideSound } from './missions-fx.js';
import { particles } from './missions-kit.js';
import { hudSay, missionPanel } from './hud-kit.js';
import { BALANCE } from './snow-park.js';
import { FoamTrail, foamLight, swimmerPose } from './sail-craft.js';
import { CABLE, DOCK, FLOATS, LOUNGE, OBSTACLES, WATER_Y, cableAt, stormWarning } from './lake-sport-data.js';
import { BOARD_LOOKS, SprayFan, buildBoard, buildCable, carrierGeometry, dressRider, ropeTop as top } from './wake-gear.js';
import { chosenFigure } from './player-figure.js';
import { WAKE, chainWorth, createWakeRider, stepWake, thinkWake, wakeBot, wakeHeading } from './wake-ride.js';

// js/wake-world.js
// The wakeboard cable in the Salezerbucht, there all summer as in reality (js/lake-sport-data.js: measured on the aerial picture; the
// looks after photographs of the Wake Weeks): two masts and the cable between them, the four white obstacles, the green start dock
// on the rocks, the line of yellow floats, the two containers clad in timber with the terrace on top. At the dock F takes a board:
// the player rides (js/wake-ride.js), F lets go of the handle. When nobody else does, somebody from the club has a turn now and then.
// The board, the rope, the spray and the rider's figure (createWakeView) are the mission's too (js/missions-wake.js).
// (hud-kit)

const WAKE_FEET = [[0.26, 0.13, 0], [-0.26, 0.13, 0]]; // (on the wakeboard's own boots)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v) => (v === true ? 1 : Number(v) || 0), wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const WHITE = 0xf3f5f4, GREY = 0xb9c0c4, YELLOW = 0xf2c81e, ORANGE = 0xe8641e, LARCH = 0xb07a45, LARCH2 = 0xa36e3c, DARK = 0x23272b, GREEN = 0x3f8f58, BLUE = 0x1d5fae;
const OPEN = [10 * 60, 19 * 60], REACH = 4.2, BUILD = QUALITY.mobile ? 1000 : 2000, JUMP = 30;
const TITLE = { key: 'wakeweeks', ppm: 80, draw(g, W, H) { g.fillStyle = '#14181c'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2c81e'; g.font = `900 ${H * 0.62}px Helvetica, Arial, sans-serif`; g.fillText('WAKE WEEKS', W / 2, H * 0.4, W * 0.92); g.fillStyle = '#fff'; g.font = `700 ${H * 0.2}px Helvetica, Arial, sans-serif`; g.fillText('DAVOSERSEE', W / 2, H * 0.82); } };
const PRICES = { key: 'wake-prices', ppm: 90, draw(g, W, H) { g.fillStyle = '#20302a'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `800 ${H * 0.13}px Helvetica, Arial, sans-serif`; g.fillText('BISTRO', W / 2, H * 0.14); g.font = `600 ${H * 0.085}px Helvetica, Arial, sans-serif`; ['Pizza', 'Glacé', 'Kaffee', 'Kalte Getränke'].forEach((t, i) => g.fillText(t, W / 2, H * (0.34 + i * 0.14))); } };

/** All that stands there, as an EventSet's part ({ group, colliders, update }) */
export function buildInstallation() {
  const set = new EventSet('Wake cable', { winter: false, seed: 31 }), W = WATER_Y, L = set.at(CABLE.x, CABLE.z, CABLE.heading, W);
  // the line's frame L: z along the cable to the south, x to the east, y over the water
  const cable = buildCable(L, set);
  // the obstacles: white, their edges and numbers in colour, on floats
  const prism = (o, z0, z1, y0, y1, hex, w = o.half * 2) => { // (a slab from (z0, y0) to (z1, y1), down to the water)
    const a = w / 2, x = o.u, V = (e, y, z) => [x + e * a, y, z], q = (p, r, s2, t) => [...p, ...r, ...s2, ...p, ...s2, ...t], under = -0.25;
    const pos = [...q(V(-1, y0, z0), V(-1, y1, z1), V(1, y1, z1), V(1, y0, z0)), ...q(V(1, y0, z0), V(1, y1, z1), V(1, under, z1), V(1, under, z0)), ...q(V(-1, y1, z1), V(-1, y0, z0), V(-1, under, z0), V(-1, under, z1)), ...q(V(1, y1, z1), V(-1, y1, z1), V(-1, under, z1), V(1, under, z1)), ...q(V(-1, y0, z0), V(1, y0, z0), V(1, under, z0), V(-1, under, z0))];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); L.put(g, hex, 0, 0, 0);
  };
  for (const o of OBSTACLES) {
    const a = o.s - o.length / 2, b = o.s + o.length / 2;
    if (o.kind === 'kicker') {
      for (let i = 0; i < 6; i++) { const f = (k) => o.h * k * (0.55 + 0.45 * k); prism(o, a + o.length * i / 6, a + o.length * (i + 1) / 6, f(i / 6), f((i + 1) / 6), i % 2 ? WHITE : 0xeceff0); }
      for (const e of [-1, 1]) L.rod([o.u + e * o.half, 0.02, a], [o.u + e * o.half, o.h, b], 0.05, ORANGE);
      L.rod([o.u - o.half, o.h, b], [o.u + o.half, o.h, b], 0.06, ORANGE);
    } else if (o.kind === 'tube') {
      const r = 0.42, y = o.h - r;
      L.put(new THREE.CylinderGeometry(r, r, o.length - o.ramp * 2, 18).rotateX(Math.PI / 2), WHITE, o.u, y, o.s);
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const f = (k) => o.h * Math.sqrt(1 - (1 - k) ** 2), k = i / 6, z = (v) => (e > 0 ? b - o.ramp * v : a + o.ramp * v); if (e > 0) prism(o, z((i + 1) / 6), z(k), f((i + 1) / 6), f(k), i % 2 ? WHITE : 0xe6eaec, 0.8); else prism(o, z(k), z((i + 1) / 6), f(k), f((i + 1) / 6), i % 2 ? WHITE : 0xe6eaec, 0.8); }
      for (let i = 0; i < 4; i++) L.put(new THREE.CylinderGeometry(r + 0.015, r + 0.015, 0.25, 18).rotateX(Math.PI / 2), YELLOW, o.u, y, a + o.ramp + 1 + i * 2.6);
      L.box(o.half * 2 + 0.5, 0.3, o.length - 1, o.u, -0.12, o.s, GREY);
    } else {
      prism(o, a, a + o.ramp, 0.02, o.h, 0xe9edee); prism(o, a + o.ramp, b - o.ramp, o.h, o.h, WHITE); prism(o, b - o.ramp, b, o.h, 0.02, 0xe9edee);
      const hex = o.kind === 'box' ? BLUE : ORANGE;
      for (const e of [-1, 1]) { L.rod([o.u + e * o.half, o.h, a + o.ramp], [o.u + e * o.half, o.h, b - o.ramp], 0.045, hex); L.rod([o.u + e * o.half, 0.02, a], [o.u + e * o.half, o.h, a + o.ramp], 0.045, hex); L.rod([o.u + e * o.half, o.h, b - o.ramp], [o.u + e * o.half, 0.02, b], 0.045, hex); }
      if (o.kind === 'rooftop') for (const e of [-1, 1]) for (let i = 0; i < 4; i++) L.box(0.05, 0.5, 1.5, o.u + e * (o.half + 0.01), 0.35, a + o.ramp + 1.4 + i * 2.7, i % 2 ? 0x2b3036 : YELLOW);
    }
  }
  // the round orange buoys where one turns, the line of yellow floats
  for (const [s, u] of [[10, 9], [10, -9], [188, 8], [188, -8]]) L.ball(0.45, u, 0.15, s, ORANGE, { seg: 12, rings: 8 });
  { const { a, b } = FLOATS, n = 46; for (let i = 0; i <= n; i++) { const f = set.at(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 0, W); f.ball(0.1, 0, 0.02, 0, i % 2 ? WHITE : YELLOW, { seg: 6, rings: 4 }); }
    for (const [x, z] of FLOATS.at) set.at(x, z, 1.9, W).put(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 12).rotateZ(Math.PI / 2), YELLOW, 0, 0.1, 0); }

  // the start dock on the rocks, with a gangway up the bank and the boards leaning by it
  const D = set.at(DOCK.x, DOCK.z, DOCK.yaw, 0);
  for (let i = 0; i < 9; i++) D.box(DOCK.w / 9 - 0.03, 0.07, DOCK.d, -DOCK.w / 2 + (i + 0.5) * DOCK.w / 9, DOCK.y - 0.07, 0, i % 2 ? GREEN : 0x3a8651);
  for (const x of [-2.3, 0, 2.3]) for (const z of [-1.2, 1.3]) D.box(0.14, 1.1, 0.14, x, DOCK.y - 1.15, z, DARK);
  D.box(1.4, 0.07, 3, 1.2, DOCK.y + 0.05, -2.8, LARCH, { pitch: 0.12 });

  // the containers clad in timber, the terrace on them, stairs, deck chairs
  const C = set.at(LOUNGE.x, LOUNGE.z, LOUNGE.yaw), H = LOUNGE.h;
  for (const x of [-3.05, 3.05]) container(C.at(x, 1.1, 0, { level: true }), { l: 6.04, w: 2.44, h: H, hex: 0x3b4248 });
  C.box(12.2, 0.16, 5.1, 0, H, -0.1, LARCH2).box(12.2, H, 0.12, 0, 0, -0.18, LARCH);
  for (let i = 0; i < 30; i++) for (const z of [2.36]) C.box(0.36, H - 0.1, 0.05, -5.9 + i * 0.407, 0.05, z, i % 3 ? LARCH : LARCH2);
  for (const x of [-4.4, 0.2, 4.2]) { C.box(2.4, 1.25, 0.06, x, 1, 2.42, 0x15181b); C.box(2.7, 0.07, 0.5, x, 0.95, 2.6, LARCH2); C.box(2.1, 0.05, 0.03, x, 2.1, 2.46, 0xffe2b0, { glow: 1 }); }
  for (const x of [-6, -3, 0, 3, 6]) C.box(0.1, H, 0.1, x, 0, -2.5, LARCH2);
  for (const [x0, z0, x1, z1] of [[-6.05, 2.4, 6.05, 2.4], [6.05, 2.4, 6.05, -2.6], [-6.05, 2.4, -6.05, -2.6], [-6.05, -2.6, 4.4, -2.6]]) { for (const h of [0.55, 1.05]) C.rod([x0, H + 0.16 + h, z0], [x1, H + 0.16 + h, z1], 0.025, DARK); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2); for (let i = 0; i <= n; i++) C.box(0.05, 1.08, 0.05, x0 + (x1 - x0) * i / n, H + 0.16, z0 + (z1 - z0) * i / n, DARK); }
  for (let i = 0; i < 13; i++) C.box(0.28, 0.05, 1, 9.3 - i * 0.26, 0.2 + i * 0.215, -3.2, LARCH);
  C.rod([9.4, 0.15, -2.7], [6, H, -2.7], 0.05, DARK).rod([9.4, 0.15, -3.7], [6, H, -3.7], 0.05, DARK).box(1.7, 0.14, 1.3, 5.3, H, -3.2, LARCH2).solid(3.6, 1.6, 1.1, 7.7, -3.2);
  C.sign(5.6, 1.1, 0, H + 0.75, 2.5, TITLE, { glow: 0.5, both: true }).sign(1.3, 1.5, 6.18, 1.4, 1.1, PRICES, { yaw: Math.PI / 2, glow: 0.4 });
  const chair = (f, hex) => { f.face([[-0.3, 0.32, 0.5], [0.3, 0.32, 0.5], [0.3, 0.26, -0.1], [-0.3, 0.26, -0.1]], hex); f.face([[-0.3, 0.26, -0.1], [0.3, 0.26, -0.1], [0.3, 1, -0.62], [-0.3, 1, -0.62]], hex); for (const e of [-0.32, 0.32]) f.rod([e, 0, 0.55], [e, 1.02, -0.63], 0.02, LARCH).rod([e, 0.02, -0.6], [e, 0.45, 0.45], 0.02, LARCH); };
  for (let i = 0; i < 5; i++) chair(C.at(-5 + i * 2.1, 4.9 + (i % 2) * 0.7, (i - 2) * 0.12), i % 3 === 1 ? 0xe9e4d2 : YELLOW);
  for (const x of [-4.6, -2.2, 0.4, 2.6]) chair(C.at(x, 0.6, 0.2, { level: true, y: H + 0.16 }), YELLOW);
  // the rack: vests and helmets in yellow, black and purple, the boards beside it
  const R = C.at(-8.2, 1.2, 0.3);
  R.rod([-1.3, 0, 0], [-1.3, 1.9, 0], 0.03, DARK).rod([1.3, 0, 0], [1.3, 1.9, 0], 0.03, DARK).rod([-1.3, 1.85, 0], [1.3, 1.85, 0], 0.03, DARK);
  for (let i = 0; i < 6; i++) R.box(0.34, 0.6, 0.16, -1.05 + i * 0.42, 1.18, 0, [0x1b1d21, 0x22405f, 0x1b1d21, 0x5d2a2a, 0x1b1d21, 0x2d4a3a][i]);
  for (let i = 0; i < 6; i++) R.ball(0.14, -1.05 + i * 0.42, 2.02, 0, [YELLOW, DARK, 0x6b3fa0][i % 3], { seg: 8, rings: 6 });
  for (let i = 0; i < 4; i++) R.put(plank(1.4, 0.43, 0.02, 0.07, 0.07), [0x2f77b8, 0xe0672a, 0x1b1d21, 0x46a08c][i], 2 + i * 0.5, 0.72, 0, { pitch: -Math.PI / 2 + 0.18 });
  R.solid(4.6, 1.8, 0.5, 0.9, 0);
  const part = set.part(); cable.ropes(part.group);
  return part;
}

// --- A rider on the rope --------------------------------------------------------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _T = new THREE.Vector3(), _P = new THREE.Vector3(), _H = new THREE.Vector3(), _G = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _at = {}, _K = new THREE.Vector3(), _B = new THREE.Vector3();
const STAND = { phase: 0 };
/** The board, the handle and its rope, the carrier on the cable, the white water: { group, place(r, t), frame, wash(run, r, dt), dispose } */
export function createWakeView(parent, { look = BOARD_LOOKS.night } = {}) {
  const group = new THREE.Group(); group.name = 'Wake rider'; parent.add(group);
  const own = [];
  const add = (g, material) => { const m = new THREE.Mesh(g, material); m.castShadow = true; m.frustumCulled = false; group.add(m); own.push(m); return m; };
  const plain = (hex) => new THREE.MeshStandardNodeMaterial({ color: hex, roughness: 0.5 });
  const made = buildBoard(look), board = made.root; group.add(board);
  const rope = add(new THREE.CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0), plain(YELLOW)), bar = add(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8).rotateX(Math.PI / 2), plain(DARK)), carrier = add(carrierGeometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55 }));
  // (the bridle: from the rope's end to both ends of the bar)
  const bridle = [0, 1].map(() => add(new THREE.CylinderGeometry(0.009, 0.009, 1, 5).translate(0, 0.5, 0), plain(YELLOW))), between = (m, a, b) => { const L = a.distanceTo(b) || 1; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, _v.copy(b).sub(a).divideScalar(L)); m.scale.set(1, L, 1); };
  const foam = new FoamTrail(group, { points: QUALITY.mobile ? 60 : 110, step: 0.55, life: 5, spread: 0.5 });
  const spray = new SprayFan(group, { layers: QUALITY.mobile ? 2 : 3 });
  const w = { group, board, foam, spray, tilt: 0, reach: 0, handle: new THREE.Vector3(), pos: new THREE.Vector3(), quat: new THREE.Quaternion(), body: new THREE.Quaternion(), acc: 0, carS: null };
  /** Puts the board where the rider `r` (js/wake-ride.js) has it; the figure's frame in w.pos / w.body */
  w.place = (r, t, dt) => {
    const p = cableAt(r.s, r.u, _at), a = r.air, h = wakeHeading(r);
    // (the board on its edge against the pull, the body leaning away from the cable)
    const want = r.mode === 'ride' ? clamp(-r.vu * r.dir * -0.05 + (r.load + 0.2 * Math.abs(r.vu) / 4) * r.side * r.dir * 0.66, -0.78, 0.78) : r.mode === 'turn' ? r.side * r.dir * 0.3 : r.mode === 'rail' ? r.rail.bal * 0.5 : 0;
    w.tilt += (want - w.tilt) * Math.min(1, dt * 8);
    _T.set(Math.sin(h), 0, Math.cos(h)); // the way
    const yaw = h + r.yaw * (a ? 0 : 1) + (a ? a.spin : 0);
    _Z.set(Math.sin(yaw), 0, Math.cos(yaw)); _X.crossVectors(UP, _Z).normalize(); _Y.copy(UP);
    if (r.mode !== 'swim') { _q.setFromAxisAngle(_T, -w.tilt); _X.applyQuaternion(_q); _Y.applyQuaternion(_q); _Z.applyQuaternion(_q); }
    _P.set(p.x, WATER_Y + r.y + (r.mode === 'ride' ? 0.02 + 0.015 * Math.sin(t * 11) : 0.02), p.z);
    if (r.mode === 'ride' || r.mode === 'turn' || r.mode === 'start') { _q.setFromAxisAngle(_X, -(r.mode === 'ride' ? 0.13 : 0.34)); _Y.applyQuaternion(_q); _Z.applyQuaternion(_q); }
    if (a?.flip) { _q.setFromAxisAngle(_T, a.flip * (r.side * r.dir || 1)); _P.addScaledVector(UP, 0.95).sub(_v.copy(UP).multiplyScalar(0.95).applyQuaternion(_q)); _X.applyQuaternion(_q); _Y.applyQuaternion(_q); _Z.applyQuaternion(_q); }
    w.quat.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z)); w.body.setFromRotationMatrix(_m.makeBasis(_Z, _Y, _v.copy(_X).negate())); w.pos.copy(_P);
    board.position.copy(_P); board.quaternion.copy(w.quat);
    if (r.mode === 'swim') { board.position.addScaledVector(_T, 0.75); board.position.y = WATER_Y + 0.02; }
    // the handle before the hips, on the rope's side; the carrier a few metres ahead on the cable
    const ahead = r.mode === 'turn' ? Math.cos(Math.PI * clamp(r.T / WAKE.round, 0, 1)) : r.mode === 'dock' ? 0.7 : 1, cs = clamp(r.s + r.dir * 7.5 * ahead, CABLE.north + 1, CABLE.south - 1);
    w.carS = w.carS === null ? cs : w.carS + clamp(cs - w.carS, -14 * dt, 14 * dt);
    const c = cableAt(w.carS, 0, _at); _G.set(c.x, WATER_Y + top(w.carS) - 1.06, c.z); carrier.position.set(c.x, WATER_Y + top(w.carS) - 1.02, c.z); carrier.rotation.y = CABLE.heading;
    _H.copy(_P).addScaledVector(_Y, r.mode === 'swim' ? 0.1 : 0.98 - 0.22 * r.crouch); _v.copy(_G).sub(_H).normalize();
    // (the arms nearly straight towards the pull, but never up over the chest: a rope from high above only lifts them a little)
    if (r.mode !== 'swim') { const flat = Math.hypot(_v.x, _v.z) || 1, k = 1 / flat; _v.set(_v.x * k, Math.min(0.5, _v.y * 0.35), _v.z * k); }
    _H.addScaledVector(_v, r.mode === 'swim' ? 0.8 : 0.44 + 0.12 * Math.abs(w.tilt)); w.handle.copy(_H);
    bar.position.copy(_H); bar.rotation.y = h;
    _K.copy(_G).sub(_H).normalize(); _K.multiplyScalar(0.75).add(_H); between(rope, _K, _G);
    bridle.forEach((m, i) => { _B.set(0, 0, i ? 0.19 : -0.19).applyQuaternion(bar.quaternion).add(_H); between(m, _B, _K); });
    group.updateMatrixWorld(true);
  };
  /** The player's or anybody's rig on it (js/mission-people.js Poser) */
  w.pose = (poser, r, t, dt) => {
    const rig = poser.rig, grab = clamp((w.reach += (r.air?.holding ? 7 : -7) * dt), 0, 1); w.reach = grab;
    Object.assign(rig, { x: w.pos.x, z: w.pos.z, yaw: wakeHeading(r), speed: 0, gait: 0, run: 0, placed: true });
    rig.extra = null;
    if (r.mode === 'swim') { _r.setFromAxisAngle(UP, wakeHeading(r)); poser.strike(swimmerPose(), w.pos.x, WATER_Y - 1.2 + 0.05 * Math.sin(t * 2.4), w.pos.z, _r, { hold: null }); return; }
    STAND.phase = t; const deep = clamp(r.crouch * 0.85 + (r.mode === 'start' || r.mode === 'turn' ? 0.5 : 0) + (r.mode === 'rail' ? 0.25 : 0) + grab * 0.7, 0, 1), base = boarderPose(STAND, w.tilt * -0.4, 1);
    const low = Math.max(0.42, 1 - 0.42 * deep), shape = { ...base, feet: WAKE_FEET, hip: [base.hip[0] - 0.1, (base.hip[1] + 0.07) * low, base.hip[2] - 0.1 * deep], hipR: [base.hipR[0] + 0.5 * deep, base.hipR[1], base.hipR[2]] };
    // (both hands on the handle, one down to the board for a grab)
    _X.copy(w.handle); _Y.set(-0.05, 0.12, 0.2).applyQuaternion(w.body).add(w.pos); _Z.copy(w.handle).lerp(_Y, grab); _T.set(0, 0, 1).applyQuaternion(w.quat).multiplyScalar(0.09); _X.add(_T); _Z.addScaledVector(_T, -1);
    // (the fists round the handle; the one that reaches for the board is open)
    const own = onBar(w.fists ??= {}, _X, _K.copy(_X).addScaledVector(_T, -2)); own.curl = [0.9, 0.9 - 0.55 * grab]; own.thumb = [0.8, 0.8 - 0.4 * grab]; rig.extra = own;
    poser.strike(shape, w.pos.x, w.pos.y + 0.02, w.pos.z, w.body, { hold: [_X, _Z] });
  };
  /** The trail, the spray off the edge; `run` for the particles (null: none) */
  w.wash = (run, r, dt) => {
    const wet = (r.mode === 'ride' && !r.onKicker) || r.mode === 'turn' || r.mode === 'start';
    if (wet && Math.abs(r.v) > 1.5) foam.add(w.pos.x, w.pos.z, 0.22 + 0.2 * r.load, clamp(Math.abs(r.v) / 9, 0.2, 1)); else foam.lift();
    foam.update(dt);
    if (wet) { // (to the side the edge bites on, away from the cable's pull)
      const h = wakeHeading(r), side = Math.sign(w.tilt) || 1, power = clamp((r.mode === 'turn' ? 0.45 : r.mode === 'start' ? 0.35 : 0.08 + 1.05 * r.load) * Math.abs(r.v) / 8.5, 0, 1);
      if (power > 0.1) spray.add(dt, w.pos.x - Math.sin(h) * 0.35, w.pos.z - Math.cos(h) * 0.35, -Math.cos(h) * side, Math.sin(h) * side, power, Math.sin(h) * r.v * 0.25, Math.cos(h) * r.v * 0.25);
    }
    spray.update(dt);
    if (!run || !wet) return;
    w.acc += dt * FX_SHARE * Math.abs(r.v) * (2 + 26 * r.load);
    while (w.acc > 1) {
      w.acc--; const h = wakeHeading(r), e = -(r.side * r.dir) * (Math.random() < 0.85 ? 1 : -1), side = (0.8 + Math.random() * 2.6) * (0.4 + r.load), k = foamLight.value;
      particles(run).spawn({ x: w.pos.x - Math.sin(h) * 0.4, y: WATER_Y + 0.05, z: w.pos.z - Math.cos(h) * 0.4, vx: Math.sin(h) * r.v * 0.35 - Math.cos(h) * e * -side, vy: 0.8 + Math.random() * (1 + 2.4 * r.load), vz: Math.cos(h) * r.v * 0.35 + Math.sin(h) * e * -side, gravity: 9, life: 0.4 + Math.random() * 0.4, size0: 0.035, size1: 0.12, r: 0.86 * k, g: 0.94 * k, b: k, alpha: 0.65 });
    }
  };
  w.splash = (run, n, big = 1) => { const k = foamLight.value; for (let i = 0; i < n * FX_SHARE; i++) { const a = Math.random() * 6.283, v = (0.6 + Math.random() * 2.6) * big; particles(run).spawn({ x: w.pos.x + Math.cos(a) * 0.4, y: WATER_Y + 0.05, z: w.pos.z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: (1.5 + Math.random() * 3.4) * big, vz: Math.sin(a) * v, gravity: 9, life: 0.5 + Math.random() * 0.5, size0: 0.1, size1: 0.36, r: 0.86 * k, g: 0.94 * k, b: k, alpha: 0.75 }); } };
  w.dispose = () => { foam.dispose(); spray.dispose(); made.dispose(); group.removeFromParent(); for (const m of own) { m.geometry.dispose(); m.material.dispose(); } };
  return w;
}

/** The player's figure in a wetsuit, vest and helmet: { pose(view, r, t, dt), dispose }; their own clothes stay on the dock meanwhile */
export function dressPlayer(group, entity) {
  const d = dressRider(group, { model: chosenFigure(), me: true }), was = !!entity.hidden;
  entity.hidden = true;
  return {
    pose(view, r, t, dt) { entity.hidden = true; view.pose(d.figure, r, t, dt); Object.assign(entity.rig, { x: view.pos.x, z: view.pos.z, yaw: d.figure.rig.yaw, speed: 0, placed: true }); d.flush(); },
    show(on) { d.figure.shown = on; entity.hidden = on || was; d.flush(); }, dispose() { entity.hidden = was; d.dispose(); }
  };
}
/** The keys as js/wake-ride.js takes them */
export function wakeInput(cm, dt, out = {}) { const k = cm.keys; out.steer = clamp(cm.turnInput ? cm.turnInput(dt) : num(k.left) - num(k.right), -1, 1); out.y = clamp(num(k.forward) - num(k.backward), -1, 1); out.act = num(k.up) > 0.5; return out; }
/** The key bar's hints for it; `when`: while one rides */
export const wakeHints = (when) => [
  { kind: 'hint', kbd: ['A', 'D'], label: msg('cut out · in the air: spin', 'zur Seite kanten · in der Luft: drehen'), when }, { kind: 'hint', kbd: ['W', 'S'], label: msg('faster, slower · in the air: roll', 'schneller, langsamer · in der Luft: Rolle'), when },
  { kind: 'hint', kbd: ['Space'], label: msg('hold and let go: jump · in the air: grab', 'halten und loslassen: springen · in der Luft: Grab'), when }
];
const HOW = { landing: () => msg('Landed across!', 'Quer gelandet!'), balance: () => msg('Lost the balance', 'Balance verloren'), side: () => msg('Into the obstacle!', 'Ins Hindernis!'), behind: () => msg('That kicker is only for the way south', 'Der Kicker geht nur Richtung Süden'), rail: () => msg('Missed it!', 'Verfehlt!') };
/** Into the water, `k` 0..1 how hard: a small, a middling, a big splash */
export function plunge(sound, k) { if (!sound.take?.('water-splash', 0.25 + 0.35 * k, { among: [k < 0.35 ? 0 : k < 0.75 ? 1 : 2] })) sound.thump?.(0.6 * k); }
/** What just happened, in words and sound: shared by the free ride and the mission */
export function wakeEvent(run, view, sound, e) {
  if (e.kind === 'trick') hudSay(`${e.name}  +${e.points}${e.repeat ? ' ↻' : ''}`, e.quality === 'clean' ? 'ok' : 'gold', 1.8);
  else if (e.kind === 'crash') { view.splash(run, 44, 1.2); plunge(sound, 1); hudSay(e.lost ? `${HOW[e.how]()}  −${e.lost}` : HOW[e.how](), 'bad', 2.4); }
  else if (e.kind === 'land') { view.splash(run, 6 + e.v * 3, 0.6); if (e.v > 3) plunge(sound, clamp(e.v / 14, 0.15, 0.6)); else sound.thump?.(0.08); }
  else if (e.kind === 'lip') { view.splash(run, 5, 0.5); if (e.k > 0.75) hudSay(msg('Perfect pop!', 'Perfekter Absprung!'), 'gold', 0.9); }
  else if (e.kind === 'on') sound.thump?.(0.18);
  else if (e.kind === 'bank' && e.points) hudSay(msg('Chain banked: +{p}  (×{m})', 'Kette gesichert: +{p}  (×{m})', { p: e.points, m: e.mult }), 'gold', 2.2);
}
export const WAKE_ROWS = [{ id: 'load', label: 'Rope', tone: 'info' }, BALANCE];
export const wakeRows = (r) => ({ load: { hidden: !!r.rail || r.mode === 'swim', label: msg('Rope', 'Seilzug'), f: Math.max(r.load, 0), tone: r.load > 0.75 ? 'gold' : 'info' }, balance: r.rail ? { hidden: false, f: 0.5 - clamp(r.rail.bal, -1, 1) / 2, tone: Math.abs(r.rail.bal) > 0.6 ? 'bad' : 'ok' } : { hidden: true } });
/** The water under the board, the grinding over an obstacle */
export function wakeSound(run, r) {
  run.audio?.prepare?.('water-splash');
  (run.wakeWater ??= new SlideSound(run.audio?.audio, 'edge', { name: 'wake-water', level: 0.32 })).set(r.mode === 'ride' || r.mode === 'turn' ? clamp(0.12 + Math.abs(r.v) / 18 + r.load * 0.4, 0, 0.9) : 0, 0.4 + 0.25 * r.load);
  (run.wakeRail ??= new SlideSound(run.audio?.audio, 'metal')).set(r.rail ? 0.3 : 0, 0.6 + 0.2 * (r.rail?.across || 0));
}

// --- In the open world ---------------------------------------------------------------------------------------------------------------------------
export function buildWakeWorld({ scene, controllerManager: cm, actions = null, missions = null, gta = null, audio = null, setVehiclePanel = null, weather = () => null, clock }) {
  let part = null, on = false, t = 0, ride = null, bot = null, near = false, pause = 5;
  const sound = new MissionAudio(audio), person = () => cm.entities.person, ctx = { camera: null, minute: 0 };
  const summer = () => !isWinter() && lakeLevel() > FULL - 0.15, open = () => summer() && clock.minute > OPEN[0] && clock.minute < OPEN[1] && !stormWarning(weather());
  const onFoot = () => cm.activeMode === 'person' && !cm.rhbPassenger && !cm.paragliding && !cm.snowGear && !cm.personDriver;
  const stand = { x: DOCK.x - Math.sin(DOCK.yaw) * 1.2, z: DOCK.z - Math.cos(DOCK.yaw) * 1.2 };
  // (the dock carries whoever stands on it, while it is there)
  addLevelArea([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => { const x = a * DOCK.w / 2, z = b * DOCK.d / 2, cs = Math.cos(DOCK.yaw), sn = Math.sin(DOCK.yaw); return [DOCK.x + x * cs + z * sn, DOCK.z - x * sn + z * cs]; }), () => (on ? DOCK.y : NaN));
  gta?.offers?.push((p) => {
    if (ride || !near || !summer() || !onFoot() || missions?.active) return null;
    const distance = Math.hypot(DOCK.x - p.x, DOCK.z - p.z);
    if (distance > REACH) return null;
    const label = msg('Ride the wakeboard cable', 'Am Wakeboard-Seil fahren');
    if (!open()) return { distance, label, sub: msg('Closed: open from 10 to 19, not in a storm', 'Geschlossen: offen von 10 bis 19 Uhr, nicht bei Gewitter'), run() { hudSay(msg('Closed: open from 10 to 19, not in a storm', 'Geschlossen: offen von 10 bis 19 Uhr, nicht bei Gewitter'), 'bad', 2.4); } };
    return { distance, label, sub: msg('System 2.0, 180 m, four obstacles', 'System 2.0, 180 m, vier Hindernisse'), tap: msg('Ride', 'Fahren'), run: start };
  });

  /** For js/spot-markers.js */
  const spots = [{ id: 'wake', icon: 'wake', x: DOCK.x, z: DOCK.z, r: REACH, y: DOCK.y + 0.03, name: () => msg('Wakeboard cable', 'Wakeboard-Seil'), state: () => (ride || !summer() ? null : open() ? 'open' : 'closed'), active: (d) => d < REACH && onFoot() }];

  function start() {
    const e = person(), cleanups = [], rider = createWakeRider();
    endBot();
    const r = ride = { rider, cleanups, scene, group: scene, storage: (m) => m, audio: sound, input: {}, poser: null, saved: { chaseDistance: e.chaseDistance, chaseHeight: e.chaseHeight }, view: createWakeView(scene), dress: dressPlayer(scene, e) };
    cleanups.push(() => r.view.dispose(), () => r.dress.dispose(), () => { r.wakeWater?.set(0); r.wakeRail?.set(0); });
    const p = cableAt(rider.s, rider.u); e.position.set(p.x, WATER_Y + rider.y, p.z); e.heading = CABLE.heading; e.speed = 0; e.verticalVel = 0; e.chaseDistance = 6.6; e.chaseHeight = 2.5; r.x = p.x; r.z = p.z;
    r.driver = (dt) => drive(r, dt); r.pose = (dt) => r.dress.pose(r.view, rider, t, dt);
    cm.personDriver = r.driver; cm.personPoser = r.pose;
    cm.snowGear = { kind: 'wakeboard', calm: false, get ashore() { return { x: stand.x, y: DOCK.y, z: stand.z }; }, action: () => ({ kind: 'exit', ok: true, quiet: rider.mode !== 'dock', label: msg('Let go of the handle', 'Handle loslassen'), tap: msg('Let go', 'Loslassen'), run: () => stop() }) };
    setVehiclePanel?.({ mode: 'person', label: msg('Wakeboard', 'Wakeboard'), topSpeedKmh: 40 });
    const riding = () => ride === r, layer = actions?.layer('wakeboard', [...wakeHints(riding),
      { id: 'up', kind: 'hold', input: 'up', label: () => (rider.mode === 'dock' ? msg('Go', 'Los') : rider.mode === 'air' ? 'Grab' : msg('Jump', 'Springen')), keys: ['Space'], keyboard: false, hint: false, when: riding },
      { id: 'wake-off', keys: ['KeyF', 'KeyG'], kbd: ['F'], pad: 'x', primary: true, leave: true, glyph: '↙', touchLabel: msg('Let go', 'Loslassen'), label: msg('Let go of the handle', 'Handle loslassen'), when: riding, run: () => gta?.use() }], { replace: riding, rank: 5 });
    if (typeof layer === 'function') cleanups.push(layer);
    r.hud = missionPanel(r, { rows: WAKE_ROWS });
    hudSay(msg('The operator is ready: start when you are', 'Der Operator ist bereit: starte, wann du willst'), 'ok', 2.6);
    actions?.notify();
  }
  /** Back on the dock: whoever lets go swims in */
  function stop() {
    const r = ride;
    if (!r) return;
    ride = null; pause = 12;
    const e = person(), p = e.position, mine = cm.personDriver === r.driver, moved = Math.hypot(p.x - r.x, p.z - r.z) > JUMP;
    for (const fn of r.cleanups.splice(0).reverse()) fn();
    if (mine) cm.personDriver = null;
    if (cm.personPoser === r.pose) cm.personPoser = null;
    cm.snowGear = null; Object.assign(e, r.saved, { slopePitch: 0, speed: 0, verticalVel: 0 }); e.rig.placed = false; setVehiclePanel?.(null);
    if (!moved) { p.set(stand.x, 0, stand.z); p.y = cm.getGroundHeight(p.x, p.z, 'person', DOCK.y + 0.3); }
    if (r.rider.total) hudSay(msg('{p} points, best chain {c}', '{p} Punkte, beste Kette {c}', { p: r.rider.total, c: r.rider.bestChain }), 'gold', 3);
    actions?.notify();
  }
  missions?.beforeStart?.add(() => { stop(); endBot(); });
  function drive(r, dt) {
    const e = person(), p = e.position, k = r.rider;
    if (Math.hypot(p.x - r.x, p.z - r.z) > JUMP) { r.jumped = true; return; }
    wakeInput(cm, dt, r.input);
    let left = Math.min(dt, 0.1); while (left > 1e-6) { const h = Math.min(1 / 90, left); left -= h; stepWake(k, r.input, h); }
    r.view.place(k, t, dt);
    for (const ev of k.events.splice(0)) wakeEvent(r, r.view, sound, ev);
    followWake(e, k, dt); r.x = p.x; r.z = p.z;
    wakeSound(r, k);
    if (r.was !== k.mode) { r.was = k.mode; actions?.notify(); }
  }

  // --- Somebody from the club ----------------------------------------------------------------------------------------------------------------------
  function startBot() {
    const view = createWakeView(scene, { look: BOARD_LOOKS.lake });
    bot = { view, dress: dressRider(scene, { model: 'm02', outfit: 'wakeClub', seed: 0.6 }), rider: createWakeRider(), brain: wakeBot({ skill: 0.8 }) }; bot.rider.of = 6;
  }
  function endBot() { if (!bot) return; bot.dress.dispose(); bot.view.dispose(); bot = null; pause = 14 + Math.random() * 20; }
  function stepBot(dt) {
    const b = bot, r = b.rider;
    stepWake(r, thinkWake(b.brain, r), Math.min(dt, 0.04)); r.events.length = 0;
    b.view.place(r, t, dt); b.view.wash(null, r, dt);
    b.view.pose(b.dress.figure, r, t, dt); b.dress.flush();
    if (r.mode === 'done' && r.T > 3) endBot();
  }

  function update(dt, camera) {
    t += dt;
    const c = camera.position, warm = summer(), away = Math.hypot(c.x - 1244, c.z + 2272);
    near = away < BUILD;
    const show = warm && (near || !!ride || (on && away < BUILD + 200));
    if (show && !part) { part = buildInstallation(); scene.add(part.group); part.group.updateMatrixWorld(true); }
    if (part && show !== on) { on = show; part.group.visible = on; if (on) cm.addColliders?.(part.colliders); else cm.removeColliders?.(part.colliders); }
    if (!on) { if (bot) endBot(); if (ride) stop(); return; }
    ctx.camera = c; ctx.minute = clock.minute; part.update(dt, ctx); for (const m of part.group.children) m.visible = true; // (the masts as far as their ropes: seen from across the lake)
    if (!missions?.active && !ride && open()) { if (!bot && (pause -= dt) < 0 && away < 700) startBot(); } else if (bot) endBot();
    if (bot) stepBot(dt);
    if (!ride) return;
    const r = ride;
    if (cm.personDriver !== r.driver || cm.activeMode !== 'person' || missions?.active || r.jumped) { stop(); return; }
    r.view.wash(r, r.rider, dt); r.workParticles?.update(dt, camera);
    r.hud.update(dt, { points: r.rider.total + chainWorth(r.rider), mult: r.rider.chain?.mult || 1, rows: wakeRows(r.rider) });
  }
  const api = { update, start, stop, spots, get riding() { return ride?.rider || null; }, get kind() { return ride ? 'wakeboard' : null; }, get bot() { return bot; }, get part() { return part; } };
  if (typeof window !== 'undefined') window.__wakeWorld = api; // (probe hook)
  return api;
}
/** The player's place and the way the camera looks: along the line, round with the turn */
export function followWake(e, r, dt) {
  const p = cableAt(r.s, r.u, _at), h = r.mode === 'turn' ? wakeHeading(r) : CABLE.heading + (r.dir > 0 ? 0 : Math.PI) + clamp(r.vu * r.dir * 0.04, -0.2, 0.2);
  e.position.set(p.x, WATER_Y + Math.max(r.y, -0.3), p.z);
  e.heading += wrapPi(h - e.heading) * Math.min(1, dt * 5); e.speed = Math.abs(r.v); e.verticalVel = 0; e.slopePitch = 0;
}
