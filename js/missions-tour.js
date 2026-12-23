import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PERSON_BONES as B } from './pedestrians.js';
import { painted } from './missions-props.js';
import { POSES, STANCE, between } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { el } from './dom.js';
import { QUALITY } from './quality.js';

// js/missions-tour.js
// What the two tours on foot share at run time (js/missions-hike.js, js/missions-splitboard.js): the figures' bodies at
// work, over the poses of js/mission-people.js, and the few things on the screen.
//   PoleSet   everyone's poles in one instanced mesh: a pole stands where its tip was planted while the body goes by, then
//             swings forward to the next plant.
//   poleArms  the arms of someone walking with poles, over the rig's own gait
//   skinPose  on touring skins: the skis slide along the snow in turn, the heels come up off them, a kick turn step by step
//   ridePose  across a snowboard: down into the turn on the toes' side, back on the heels' side, the tuck, the landing
//   BreathBar the breath (js/missions-data-tour.js) with, on a hike against the sun, how far the light and the walker are
//   Speech    what the partner says, a line on the screen

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const SIDES = [1, -1];
const TOES = [B.TOE_L, B.TOE_R];
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** The player's own figure (js/player-figure.js) in the working clothes, and someone else for the partner */
export function playerModel() {
  const c = chosenFigure();
  return { f02: 'f04', 'police-m01': 'm02' }[c] || (['f01', 'f04', 'm02', 'm04'].includes(c) ? c : 'm02');
}

// --- The poles ---------------------------------------------------------------------------------------------------------
const POLE = 1.18; // m from the hand to the tip
function poleGeometry(shaft) {
  const parts = [
    painted(new THREE.CylinderGeometry(0.0085, 0.0075, 1, 6).translate(0, -0.5, 0), shaft),
    painted(new THREE.CylinderGeometry(0.0165, 0.014, 0.12, 7).translate(0, 0.0, 0), 0x17181b), painted(new THREE.SphereGeometry(0.02, 7, 5).translate(0, 0.062, 0), 0x17181b),
    painted(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6).translate(0, -0.42, 0), 0xd8431f), // the clamp
    painted(new THREE.CylinderGeometry(0.02, 0.042, 0.014, 9).translate(0, -0.95, 0), 0x17181b)
  ];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}
export class PoleSet {
  /** `people`: how many carry a pair */
  constructor(run, people, shaft = 0xc3c9cf) {
    this.mesh = new THREE.InstancedMesh(poleGeometry(shaft), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 }), people * 2);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.castShadow = !QUALITY.mobile;
    this.mesh.name = 'TourPoles';
    this.poles = Array.from({ length: people * 2 }, () => ({ planted: false, tip: new THREE.Vector3(), dir: new THREE.Vector3(0, -1, 0) }));
    for (let i = 0; i < people * 2; i++) this.mesh.setMatrixAt(i, ZERO);
    run.group.add(run.storage(this.mesh));
  }

  hide(person) { for (const i of [0, 1]) { this.mesh.setMatrixAt(person * 2 + i, ZERO); this.poles[person * 2 + i].planted = false; } this.mesh.instanceMatrix.needsUpdate = true; }

  /** The pole of `person`'s hand i (0 left) from the palm `hand`; `plant`: its turn on the ground now, the tip at `at`
   *  when it comes down; `rest` (world, a direction): where it points while it swings */
  aim(person, i, hand, plant, at, rest, ground, dt) {
    const p = this.poles[person * 2 + i];
    if (plant && !p.planted && !p.done) { p.planted = true; p.done = true; p.tip.copy(at); }
    if (!plant) { p.done = false; p.planted = false; }
    if (p.planted && (_a.subVectors(p.tip, hand).length() > POLE * 1.13 || _a.y > -0.25)) p.planted = false; // (the body has gone by: it comes off the ground)
    if (p.planted) p.dir.subVectors(p.tip, hand);
    else {
      const k = 1 - Math.exp(-dt * 11);
      p.dir.normalize().lerp(rest, k).normalize().multiplyScalar(POLE);
      // (not through the ground)
      const low = ground(null, hand.x + p.dir.x, hand.z + p.dir.z) + 0.03 - (hand.y + p.dir.y);
      if (low > 0) p.dir.y = Math.min(-0.15, p.dir.y + low);
    }
    const len = p.dir.length();
    _q.setFromUnitVectors(UP, _b.copy(p.dir).multiplyScalar(-1 / len));
    this.mesh.setMatrixAt(person * 2 + i, _m.compose(hand, _q, _c.set(1, len, 1)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The arms and the poles of someone the rig walks (fig.step() done): each pole goes with the other side's foot */
export function poleArms(fig, poles, person, ground, dt, { k = 1 } = {}) {
  const { rig } = fig, s = rig.s, sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw), g = clamp(rig.speed / 1.2, 0, 1), y = ground(null, fig.x, fig.z), slope = clamp(rig.slope, -0.7, 0.8);
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i], q = (rig.phase + (i === 0 ? 0.5 : 0)) % 1, c = Math.cos(q * Math.PI * 2);
    const ahead = (0.24 + (0.05 + 0.19 * c) * g) * s, up = (1.0 + 0.05 * g + 0.05 * c * g) * s + slope * ahead * 0.55, wide = 0.27 * s * side;
    _d.set(fig.x + sy * ahead + cy * wide, Math.max(y, rig.pelvisY - 0.98 * s) + up, fig.z + cy * ahead - sy * wide);
    fig.reach(i, _d, _e.set(cy * side * 0.6 - sy * 0.7, -0.7, -sy * side * 0.6 - cy * 0.7), k);
    fig.palm(i, _w);
    const front = (0.3 + 0.12 * g) * s, tx = fig.x + sy * front + cy * wide * 1.1, tz = fig.z + cy * front - sy * wide * 1.1;
    const plant = g < 0.25 || q < 0.62;
    poles.aim(person, i, _w, plant, _a.set(tx, ground(null, tx, tz), tz).clone(), _b.set(-sy * 0.45 + cy * side * 0.06, -0.9, -cy * 0.45 - sy * side * 0.06).normalize().clone(), ground, dt);
  }
}

// --- On skins ------------------------------------------------------------------------------------------------------------
/** The slope's frame for something standing at (x, z) towards `yaw`: up along the ground, `tilt` of the way from upright */
export function slopeFrame(height, x, z, yaw, tilt = 1, out = new THREE.Quaternion(), e = 0.7) {
  const gx = (height(x + e, z) - height(x - e, z)) / (2 * e) * tilt, gz = (height(x, z + e) - height(x, z - e)) / (2 * e) * tilt;
  _b.set(-gx, 1, -gz).normalize();
  _c.set(Math.sin(yaw), gx * Math.sin(yaw) + gz * Math.cos(yaw), Math.cos(yaw)).normalize();
  _a.crossVectors(_b, _c).normalize();
  _c.crossVectors(_a, _b);
  return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c));
}
export const createSkinGait = () => ({ phase: 0, amp: 0, skis: SIDES.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, heel: 0 })) });
const SKI = { wide: 0.115, foot: 0.045, toe: 0.135, ankle: 0.08 }; // m: a ski's distance from the middle, the binding under the sole, the toe joint before the ankle, the ankle over the sole
/**
 * Someone on touring skins at (x, y, z) towards `yaw`, `v` m/s; `kick`: 0-1 through a kick turn from `from` to `to` (the
 * lower ski lifted round first, the body and the other ski after it), or null. The skis' places (g.skis, in the slope's
 * frame: x to the left, z ahead, the heel's rise) are for whoever draws them. `glide`: running downhill, the feet still.
 */
export function skinPose(fig, g, poles, person, { x, y, z, yaw, v, glide = false, tired = 0, kick = null, from = 0, to = 0 }, height, ground, dt) {
  const { rig } = fig, s = rig.s, step = 0.8 + 0.2 * Math.max(0, v); // (m a step: longer the quicker)
  if (!glide && kick === null) g.phase = (g.phase + (Math.max(0, v) * dt) / (2 * step)) % 1;
  g.amp += ((glide || kick !== null ? 0 : clamp(v / 1.4, 0, 1)) - g.amp) * (1 - Math.exp(-dt / 0.18));
  g.glide = (g.glide || 0) + ((glide ? 1 : 0) - (g.glide || 0)) * (1 - Math.exp(-dt / 0.3));
  const A = Math.min(0.36, step * 0.27) * g.amp, turn = kick !== null, feet = [], feetR = [], knees = [];
  const e = (a, b) => { const t = clamp((kick - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dTurn = turn ? Math.atan2(Math.sin(to - from), Math.cos(to - from)) : 0, lead = dTurn > 0 ? 0 : 1; // (turning left: the left ski first)
  const body = turn ? from + dTurn * e(0.25, 0.8) : yaw;
  slopeFrame(height, x, z, body, 1, _q2);
  const frame = _q2.clone(), lean = slopeFrame(height, x, z, body, 0.28, new THREE.Quaternion());
  for (let i = 0; i < 2; i++) {
    const side = SIDES[i], ski = g.skis[i], p = (g.phase + (i ? 0.5 : 0)) % 1;
    // forward quickly and light, then back under the body with the weight on it
    const slide = p < 0.45 ? -1 + 2 * (1 - Math.cos((p / 0.45) * Math.PI)) / 2 : 1 - 2 * (p - 0.45) / 0.55;
    ski.x = side * (SKI.wide + 0.03 * g.glide); ski.z = A * slide + (g.glide ? side * 0.07 * g.glide : 0); ski.y = 0; ski.yaw = 0;
    ski.heel = 0.62 * g.amp * clamp(0.35 - slide, 0, 1.35) ** 1.3 * (p < 0.45 ? 1 - p / 0.45 : 1);
    if (turn) {
      const k = i === lead ? e(0, 0.42) : e(0.5, 0.95), up = Math.sin(Math.PI * k);
      ski.yaw = from + dTurn * k - body; ski.y = 0.34 * up; ski.heel = 0.25 * up; ski.z += 0.1 * up;
      ski.x = side * (SKI.wide + 0.09 * up + 0.05 * Math.sin(Math.PI * kick));
    }
    // the ankle: the foot turned about the toe joint on the ski
    const c = Math.cos(ski.heel), n = Math.sin(ski.heel), back = -SKI.toe * c + SKI.ankle * n, high = SKI.ankle * c + SKI.toe * n + SKI.foot;
    const cy = Math.cos(ski.yaw), sy = Math.sin(ski.yaw), along = back + SKI.toe * 0.62;
    feet.push([ski.x + sy * along, high + ski.y, ski.z + cy * along]);
    feetR.push([ski.heel, ski.yaw + side * 0.02, 0]);
    knees.push([side * 0.08 + sy, 0.1, 1]);
  }
  const bob = 0.018 * g.amp * Math.cos(g.phase * Math.PI * 4), slope = clamp(rig.skinSlope = (rig.skinSlope || 0) + ((height(x + Math.sin(body), z + Math.cos(body)) - height(x - Math.sin(body), z - Math.cos(body))) / 2 - (rig.skinSlope || 0)) * (1 - Math.exp(-dt * 6)), -0.6, 0.7);
  const low = 0.055 * g.amp + 0.09 * g.glide + 0.05 * tired, twist = 0.13 * g.amp * Math.sin(g.phase * Math.PI * 2 - 0.6);
  const hands = [], elbows = [], swing = [];
  for (let i = 0; i < 2; i++) {
    const q = (g.phase + (i ? 0.5 : 0) + 0.5) % 1, c = q < 0.45 ? -Math.cos((q / 0.45) * Math.PI) : 1 - 2 * (q - 0.45) / 0.55; // (with the other side's ski)
    swing.push(q);
    hands.push([SIDES[i] * (0.29 + 0.05 * g.glide), 0.98 + 0.06 * c * g.amp + slope * 0.14 - low * 0.5, 0.29 + 0.17 * c * g.amp - 0.02 * g.glide]);
    elbows.push([SIDES[i] * 0.55, -0.7, -0.7]);
  }
  const tip = 0.1 + 0.16 * Math.max(0, slope) + 0.1 * g.glide + 0.16 * tired;
  fig.strike({
    hip: [0, 0.965 - low + bob, -0.02 + 0.05 * Math.max(0, slope) - 0.05 * g.glide], hipR: [tip * 0.6, twist, 0], spine: [tip * 0.9 + 0.05, -1.7 * twist, 0], head: [-tip * 0.9 + 0.1 * tired, 0.7 * twist, 0],
    hands, elbows, feet, feetR, knees
  }, x, y, z, frame, { lean });
  fig.x = x; fig.z = z; fig.yaw = body; rig.yaw = body;
  // the toes stay flat on the skis
  const a = rig.pose, j = rig.bind;
  for (let i = 0; i < 2; i++) {
    const o = TOES[i] * 8;
    _d.copy(j[TOES[i]]).applyQuaternion(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(s).add(_e.set(a[o + 4], a[o + 5], a[o + 6]));
    rig.writeBone(TOES[i], _q.setFromAxisAngle(UP, g.skis[i].yaw).premultiply(frame), _d);
    // the poles
    fig.palm(i, _w);
    const sn = Math.sin(body), cs = Math.cos(body), side = SIDES[i] * 0.33, ahead = 0.34 + 0.05 * v * g.amp;
    const tx = x + sn * ahead + cs * side, tz = z + cs * ahead - sn * side;
    const plant = !g.glide || g.glide < 0.3 ? (g.amp < 0.3 ? true : swing[i] > 0.42 || swing[i] < 0.05) : false;
    if (poles) poles.aim(person, i, _w, plant, _a.set(tx, ground(null, tx, tz), tz).clone(), _b.set(-sn * (0.4 + 0.5 * g.glide) + cs * SIDES[i] * 0.1, -0.85, -cs * (0.4 + 0.5 * g.glide) - sn * SIDES[i] * 0.1).normalize().clone(), ground, dt);
  }
  return frame;
}

// --- On the board ----------------------------------------------------------------------------------------------------------
const SOLE = 0.144; // m: the ankles over the snow, on the splitboard's bindings
const ride = (o) => ({ ...POSES.board, feet: [[STANCE - 0.01, SOLE, 0], [-STANCE + 0.01, SOLE, 0]], feetR: [[0, 0.26, 0], [0, -0.26, 0]], ...o });
// (the figure's frame: +x the way they go, +z the toes' side; regular, the left foot ahead)
const RIDE = {
  flat: ride({ hip: [0.02, 0.8, -0.04], hipR: [0.22, 0.35, 0], spine: [0.2, 0.3, 0], head: [-0.15, 0.75, 0], hands: [[0.5, 1.0, 0.2], [-0.46, 0.96, 0.24]] }),
  toes: ride({ hip: [0.03, 0.72, 0.13], hipR: [0.02, 0.45, 0], spine: [0.1, 0.35, 0], head: [-0.02, 0.7, 0], hands: [[0.55, 0.92, 0.34], [-0.42, 0.98, 0.05]], knees: [[0.2, 0, 1], [-0.2, 0, 1]] }),
  heels: ride({ hip: [0, 0.6, -0.27], hipR: [0.5, 0.3, 0], spine: [0.3, 0.35, 0], head: [-0.45, 0.75, 0], hands: [[0.5, 0.84, 0.4], [-0.4, 0.98, 0.4]], knees: [[0.3, 0, 1], [-0.3, 0, 1]] }),
  tuck: ride({ hip: [-0.02, 0.56, -0.16], hipR: [0.62, 0.35, 0], spine: [0.5, 0.3, 0], head: [-0.75, 0.75, 0], hands: [[0.42, 0.66, 0.3], [-0.34, 0.68, 0.32]] }),
  grab: ride({ hip: [0, 0.58, -0.12], hipR: [0.6, 0.2, 0], spine: [0.6, 0.1, 0], head: [-0.6, 0.6, 0], hands: [[0.5, 0.95, -0.1], [-0.1, 0.16, 0.14]], elbows: [[0.4, 0.6, -0.5], [-0.3, -0.4, 0.6]] })
};
export const createRideGait = () => ({ lean: 0, tuck: 0, air: 0, hit: 0, grab: 0, wasAir: false });
/** Riding: `X`, `Y`, `Z` the board's axes (Z to the nose, leaning as it does), `lean`: + to the left (the heels' side) */
export function ridePose(fig, g, { x, y, z, X, Y, Z, lean = 0, tuck = 0, air = false, grab = false, brake = 0, fallen = false }, dt) {
  const to = (k, v, rate) => { g[k] += (v - g[k]) * (1 - Math.exp(-dt * rate)); };
  to('lean', clamp(lean, -1, 1), 9); to('tuck', air ? 0.6 : tuck, 7); to('grab', air && grab ? 1 : 0, 10);
  if (g.wasAir && !air) g.hit = 1;
  g.wasAir = air; g.hit *= Math.exp(-dt * 5);
  // (across the board: ahead is the board's right)
  _a.copy(Z); _b.copy(Y); _c.crossVectors(_a, _b);
  const q = _q2.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)).clone();
  let pose = between(RIDE.flat, g.lean > 0 ? RIDE.heels : RIDE.toes, Math.min(1, Math.abs(g.lean) * 1.15 + brake * 0.5));
  pose = between(pose, RIDE.tuck, clamp(g.tuck * 0.9 + g.hit * 0.5, 0, 1));
  if (g.grab > 0.02) pose = between(pose, RIDE.grab, g.grab);
  // (the trunk over the board, a third of the way back upright: the board tips further than the shoulders)
  const upright = _q.setFromUnitVectors(_b, UP).multiply(q);
  const trunk = q.clone().slerp(upright, fallen ? 0 : air ? 0.15 : 0.35);
  fig.strike(pose, x, y, z, q, { lean: trunk });
  fig.x = x; fig.z = z; fig.yaw = fig.rig.yaw = Math.atan2(_c.x, _c.z);
}

// --- On the screen -----------------------------------------------------------------------------------------------------------
const touchScreen = () => !!globalThis.document?.body?.classList.contains('touch-enabled');
const lowScreen = () => !!globalThis.matchMedia?.('(max-height: 520px)').matches;
/** `box` on a touch screen: under the mission's strip at the top (the walker stands between the stick and the
 *  buttons), held upright or across; kept there when it is turned */
function underStrip(run, box) {
  const place = () => { box.style.top = `calc(${lowScreen() ? 84 : 208}px + env(safe-area-inset-top, 0px))`; };
  Object.assign(box.style, { left: '50%', transform: 'translateX(-50%)' });
  place();
  run.listen(globalThis, 'resize', place);
}

/** The breath as a bar; `race`: a second line under it, how far the walker and the light are on the way to the sunrise */
export class BreathBar {
  constructor(run, { race = false } = {}) {
    const box = this.box = el('div', 'panel tour-breath');
    Object.assign(box.style, {
      position: 'fixed', zIndex: 14,
      pointerEvents: 'none', display: 'none', padding: '7px 12px 8px', borderRadius: '12px',
      width: touchScreen() ? '232px' : '272px', boxSizing: 'border-box', font: '700 12px/1.2 system-ui, sans-serif', color: '#fff', background: 'rgba(12,14,20,0.66)', border: '1px solid rgba(255,255,255,0.12)'
    });
    if (touchScreen()) underStrip(run, box); else Object.assign(box.style, { right: '20px', bottom: '182px' }); // (over the speed)
    const row = (label) => {
      const r = el('div'), name = el('span', null, label), track = el('span');
      Object.assign(r.style, { display: 'flex', alignItems: 'center', gap: '8px' });
      Object.assign(name.style, { minWidth: '44px', opacity: '0.85' });
      Object.assign(track.style, { position: 'relative', flex: '1', height: '7px', borderRadius: '4px', background: 'rgba(255,255,255,0.16)' });
      r.append(name, track);
      return { r, name, track };
    };
    const b = this.breath = row('Breath');
    this.fill = el('span');
    Object.assign(this.fill.style, { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%', borderRadius: '4px', background: '#7fd3f0' });
    b.track.append(this.fill);
    box.append(b.r);
    if (race) {
      const s = row('Sun up');
      s.r.style.marginTop = '7px';
      s.track.style.background = 'linear-gradient(90deg, #1a2747 0%, #35518c 45%, #c9708a 82%, #ffc46b 100%)';
      const dot = (fill, size) => { const d = el('span'); Object.assign(d.style, { position: 'absolute', top: '50%', width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px 0 0 ${-size / 2}px`, borderRadius: '50%', background: fill, boxShadow: '0 0 0 2px rgba(12,14,20,0.8)' }); s.track.append(d); return d; };
      this.sun = dot('#ffd34d', 13); this.me = dot('#ffffff', 9);
      box.append(s.r);
    }
    document.body.append(box);
    run.cleanups.push(() => box.remove());
    this.shown = false; this.at = [-1, -1, -1, ''];
  }

  show(on) { if (on !== this.shown) { this.shown = on; this.box.style.display = on ? 'block' : 'none'; } }

  /** `b`: a breath (createBreath); `me`, `sun`: shares of the way */
  set(b, me = 0, sun = 0) {
    const colour = b.winded ? '#ff8f6b' : b.pushing ? '#ffd34d' : '#7fd3f0', p = Math.round(b.left * 200) / 2, at = this.at;
    if (p !== at[0]) { at[0] = p; this.fill.style.width = `${p}%`; }
    if (colour !== at[3]) { at[3] = colour; this.fill.style.background = colour; }
    if (!this.sun) return;
    const m = Math.round(clamp(me, 0, 1) * 500) / 5, s = Math.round(clamp(sun, 0, 1) * 500) / 5;
    if (m !== at[1]) { at[1] = m; this.me.style.left = `${m}%`; }
    if (s !== at[2]) { at[2] = s; this.sun.style.left = `${s}%`; }
  }
}

/** What someone says: their name and a line, for as long as it takes to read, the next one after it (under the bar at the top: the two of them walk at the foot of the picture) */
export class Speech {
  constructor(run, who, colour = '#ffd34d') {
    const box = this.box = el('div', 'panel tour-speech');
    Object.assign(box.style, {
      position: 'fixed', left: '50%', top: '88px', transform: 'translateX(-50%)', zIndex: 14, pointerEvents: 'none', maxWidth: 'min(520px, 86vw)', width: 'max-content', padding: '8px 14px', borderRadius: '14px',
      font: '500 16px/1.35 system-ui, sans-serif', color: '#fff', background: 'rgba(12,14,20,0.74)', textAlign: 'center', opacity: '0', transition: 'opacity 0.25s'
    });
    if (touchScreen()) { // (clear of the toasts at 36 %: under them; held across, at the foot between the stick and the buttons)
      const place = () => Object.assign(box.style, lowScreen() ? { top: 'auto', bottom: '10px' } : { top: '44%', bottom: 'auto' });
      place();
      run.listen(globalThis, 'resize', place);
    }
    const name = el('strong', null, who);
    Object.assign(name.style, { color: colour, marginRight: '8px' });
    this.text = el('span');
    box.append(name, this.text);
    box.setAttribute('role', 'status');
    document.body.append(box);
    run.cleanups.push(() => box.remove());
    this.queue = []; this.left = 0; this.gap = 0;
  }

  get busy() { return this.left > 0 || this.queue.length > 0; }
  get talking() { return this.left > 0; }

  say(text, seconds = 1.6 + text.length * 0.052) { if (this.queue.length < 3) this.queue.push([text, seconds]); }

  /** Said now, whatever was being said; what was waiting comes after it */
  now(text, seconds = 1.6 + text.length * 0.052) { this.left = this.gap = 0; this.queue.unshift([text, seconds]); this.queue.length = Math.min(this.queue.length, 3); }

  clear() { this.queue.length = 0; this.left = 0; this.gap = 0; this.box.style.opacity = '0'; }

  update(dt) {
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) { this.box.style.opacity = '0'; this.gap = 0.5; } return; }
    if (this.gap > 0) { this.gap -= dt; return; }
    const next = this.queue.shift();
    if (!next) return;
    this.text.textContent = next[0]; this.left = next[1]; this.box.style.opacity = '1';
  }
}
