import * as THREE from 'three/webgpu';
import { painted, createPoliceCar } from './missions-props.js';
import { VEHICLES } from './missions-kit.js';
import { BONES as B, OUTFITS, belt, boxOf, headBand, neckRing, part, rod, shell, tourPack } from './mission-people.js';
import { BODY_SPECS, setLightbar } from './actor-models.js';
import { carCockpit, seatOf } from './cockpit-specs.js';
import { driveFor, releaseVehicle } from './hijack.js';
import { AMBULANCE, givesWay, makeWay, midBlock, pullRoom, pullSide } from './missions-data-ambulance.js';
import { AMBULANCE_FEATURES } from './missions-ambulance.js';
import { DOUBLE_BARK } from './audio-effects.js';
import { hornVoice } from './audio-horns.js';
import { hudTag, timingBar } from './hud-kit.js';

// js/police-kit.js
// (hud-kit)
// What the missions of the Kantonspolizei share (js/missions-toeff.js, js/missions-polizei.js):
//   patrol      the estate in the force's livery on the player's car, with its cockpit, the blue light and the glare
//   OUTFITS     the officer in blue, in the high-visibility jacket; the biker, the Rega's crew
//   Dressed     the player walks by the game's own rules, drawn as one of the cast
//   blueLight   K as an action, the siren, the traffic making way for one or two emergency vehicles
//   closeRoad   the town's traffic kept off a stretch
//   Badges      small signs of the page over points of the world
//   tone, whistle, honk   small sounds

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const live = (run) => run.phase === 'ready' || run.phase === 'running';
export const num = (v) => (v === true ? 1 : +v || 0);
export const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const _v = new THREE.Vector3();

// --- The clothes ------------------------------------------------------------------------------------------------------------
const NAVY = 0x1b2438, DARK = 0x15171c, SILVER = 0xe3e8ec;
const capRim = (a) => 1.42 - 0.12 * Math.max(0, Math.sin(a));
const cap = (h, hex, badge = 0xe9ecef) => [
  part(shell({ ...h, ry: h.ry + 0.016 }, 0.016, capRim), hex, B.HEAD),
  part(new THREE.CylinderGeometry(0.088, 0.094, 0.012, 20, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.05).rotateX(0.16).translate(0, h.y + 0.022, h.z + 0.062), DARK, B.HEAD),
  part(boxOf(0.034, 0.03, 0.008, 0, h.y + 0.06, h.z + h.rz + 0.012, -0.3), badge, B.HEAD)
];
const dutyBelt = () => [...belt(DARK, { buckle: null }), part(boxOf(0.05, 0.13, 0.05, -0.2, 0.93, 0.02), DARK, B.PELVIS), part(boxOf(0.06, 0.08, 0.05, 0.19, 0.96, 0.05), DARK, B.PELVIS), part(boxOf(0.05, 0.1, 0.03, 0.1, 1.32, 0.15, -0.12), DARK, B.CHEST)];
OUTFITS.kapo = { top: NAVY, hem: 0.95, puff: 0.012, legs: 0x20283a, shoes: 0x121317, print: 'polizei', gear: (h) => [neckRing(h, NAVY), ...cap(h, NAVY), ...dutyBelt()] };
OUTFITS.kapoVis = { top: 0xe9ee2c, hem: 0.9, puff: 0.018, legs: 0x20283a, shoes: 0x121317, glow: 0.07, print: 'polizeiVis', band: SILVER, bands: [1.0, 1.05, 9, 9], braces: true, gear: (h) => [neckRing(h, NAVY), ...cap(h, NAVY), ...dutyBelt().slice(1)] };
OUTFITS.kapoWinter = { top: 0xe9ee2c, top2: NAVY, split: 1.03, glow: 0.08, hem: 0.88, puff: 0.022, legs: 0x20283a, hands: 0x15161a, shoes: 0x121317, print: 'polizeiVis', band: SILVER, bands: [1.03, 1.075, 9, 9], braces: true, gear: (h) => [neckRing(h, 0x141b2b), ...cap(h, 0x141b2b), ...dutyBelt().slice(1)] };
// the riders: dark leather with a coloured yoke, the armour at the shoulders
const leather = (hex, extra = () => []) => ({ top: hex, top2: 0x17181c, split: 1.3, hem: 0.92, puff: 0.014, legs: 0x1b1c20, hands: 0x141519, shoes: 0x111215, gear: (h) => [neckRing(h, 0x17181c), ...extra(h)] });
const splint = () => [part(new THREE.CylinderGeometry(0.1, 0.086, 0.5, 12, 1, true).translate(-0.097, 0.36, -0.012), 0xe06a1c, B.SHIN_R, 4), ...[0.17, 0.34, 0.52].map((y) => part(new THREE.CylinderGeometry(0.104, 0.104, 0.03, 12, 1, true).translate(-0.097, y, -0.012), 0x17181b, B.SHIN_R, 4))];
OUTFITS.biker = leather(0xb3271f, splint);
OUTFITS.biker2 = leather(0x2f5f9a);
// (a flight helmet's smoked visor pushed up on the brow, its cover, the cups over the ears and the microphone)
const flightVisor = (h) => {
  const F = Math.PI / 2, n = h.low ? 6 : 14, x = h.rx + 0.03;
  return [part(headBand(h, 0.04, 0.6, 1.2, F - 1.02, F + 1.02, n), 0x20242a, B.HEAD), part(headBand(h, 0.045, 0.5, 0.78, F - 1.1, F + 1.1, n), 0xf2f3f1, B.HEAD), part(headBand(h, 0.0425, 1.17, 1.22, F - 1.0, F + 1.0, n), 0x0f1114, B.HEAD),
    ...[1, -1].map((s) => part(new THREE.CylinderGeometry(0.04, 0.044, 0.03, h.low ? 8 : 16).rotateZ(-s * F).translate(s * x, h.y - 0.028, h.z - 0.012), 0xd9dcdd, B.HEAD)),
    part(rod([x, h.y - 0.05, h.z + 0.01], [0.045, h.y - 0.098, h.z + h.rz + 0.022], 0.0035, 5), 0x17181b, B.HEAD), part(boxOf(0.026, 0.014, 0.014, 0.034, h.y - 0.099, h.z + h.rz + 0.024), 0x17181b, B.HEAD)];
};
OUTFITS.regaCrew = {
  top: 0xd2231c, top2: 0xb81d17, split: 1.2, hem: 0.88, puff: 0.014, legs: 0xc4201a, hands: 0x2e6fd6, shoes: 0x17181b, print: 'medic', glow: 0.05, band: SILVER, bands: [1.145, 1.195, 0.985, 1.03], legBands: true,
  gear: (h) => [neckRing(h, 0xb81d17), part(shell(h, 0.028, (a) => 1.6 - 0.3 * Math.max(0, Math.sin(a)) + 0.35 * Math.max(0, -Math.sin(a) + 0.3)), 0xf2f3f1, B.HEAD), ...flightVisor(h), part(boxOf(0.055, 0.1, 0.03, -0.1, 1.31, 0.15, -0.12), DARK, B.CHEST), ...tourPack(0xe8e02a, 0xc4201a)]
};

// --- The patrol car -----------------------------------------------------------------------------------------------------------
let glareTex = null;
function glare() {
  if (glareTex) return glareTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  glareTex = new THREE.CanvasTexture(c); glareTex.colorSpace = THREE.SRGBColorSpace;
  return glareTex;
}
function buildPatrol() {
  const g = createPoliceCar(), spec = BODY_SPECS.sedan, { wheels, lightbar } = g.userData;
  const mats = [0, 1].map(() => { const m = new THREE.SpriteNodeMaterial({ map: glare(), color: 0x3d7dff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); return m; });
  const top = Math.max(...spec.cabin.roofY.map((p) => (Array.isArray(p) ? p[1] : 0)), 1.5) + 0.12;
  const flares = [1, -1].map((s, i) => { const sp = new THREE.Sprite(mats[i]); sp.position.set(s * 0.42, top, 0.1); sp.scale.set(1.7, 1.7, 1); sp.renderOrder = 999; sp.visible = false; g.add(sp); return sp; });
  let clock = 0;
  return {
    group: g, wheels: wheels.map((mesh) => ({ mesh, r: spec.wheelRadius, front: mesh.position.z > 0 })), blue: false,
    lightSpec: BODY_SPECS.sedan.headlight ? BODY_SPECS.sedan : null,
    drive: driveFor('sedan', { wheelbase: spec.wheelZ * 2, police: true }), dims: { halfW: 0.95, halfL: 2.4, top: 1.75, mass: 1900 }, chase: [6.6, 2.3], label: 'Patrol car',
    pose(group, car, dt = 0) {
      clock += dt;
      if (lightbar.userData.lit !== this.blue) setLightbar(lightbar, this.blue);
      const p = (clock * 1.6) % 1;
      flares.forEach((sp, i) => { sp.visible = this.blue; const q = (p - i * 0.5 + 1) % 1; mats[i].opacity = q < 0.12 || (q > 0.2 && q < 0.32) ? 0.8 : 0; });
    }
  };
}
VEHICLES.patrol = buildPatrol;
/** After js/missions-work.js workVehicle's setup: the driver's seat of the estate instead of the camera on its roof */
export function patrolCockpit(run) {
  const car = run.hooks.controllerManager.entities.car, cockpit = { ...carCockpit('sedan', BODY_SPECS.sedan, { police: true, paint: [0.92, 0.93, 0.94] }), anchor: run.vehicle.group, beacon: () => !!run.vehicle.blue };
  Object.assign(car, { pov: seatOf(cockpit), cockpit, povHide: () => [run.vehicle.group.children.find((o) => o.isInstancedMesh), ...run.vehicle.wheels.map((w) => w.mesh)] });
}

// --- K, the siren, the traffic making way -----------------------------------------------------------------------------------------
export function blueKey(run, e, on = true) {
  if (e.code !== 'KeyK' || e.repeat || run.phase === 'intro' || !on) return false;
  run.blueLight = !run.blueLight;
  run.hooks.actions?.notify();
  return true;
}
export const blueAction = (run, when = () => true) => ({ id: 'blue', kind: 'toggle', label: 'Blue light', icon: 'i-beacon', keys: ['KeyK'], keyboard: false, pad: 'right', when, state: () => !!run.blueLight, run: () => blueKey(run, { code: 'KeyK', repeat: false }) });
/** As js/missions-ambulance.js traffic(), for several at once ({ x, z, heading }): the one that flees has them pull over as well */
export function makeRoom(run, who, dt) {
  const tr = run.hooks.traffic, Y = AMBULANCE.yield;
  if (!tr) return;
  for (const list of [tr.cars, tr.buses, tr.bikes, tr.quads]) for (const veh of list || []) {
    if (!veh.edge || veh.parked || veh.held) { if (veh._ambT !== undefined) AMBULANCE_FEATURES.ambulance.release(veh); continue; }
    const amb = who.find((a) => Math.abs(veh.x - a.x) < 90 && Math.abs(veh.z - a.z) < 90 && givesWay(a, veh));
    if (amb) veh._ambT = Y.hold + 0.8; else if (veh._ambT > 0) veh._ambT -= dt;
    if (!(veh._ambT > 0)) { if (veh._ambT !== undefined) AMBULANCE_FEATURES.ambulance.release(veh); continue; }
    veh.slow = veh.conn ? Infinity : makeWay(midBlock(veh.s, veh.edge.len));
    if (veh.bus) { veh.aside = 0; continue; }
    if (veh.conn) { if (veh.move?.turn !== 'S') veh.aside = 0; continue; }
    veh._ambDir ||= pullSide(amb || who[0], veh, veh.edge.lanes, veh.lane);
    const e = veh.edge;
    veh.aside = veh._ambDir * pullRoom(e.half, e.lanes[veh.lane], veh.halfWidth, veh._ambDir, e.opposite ? 0 : -e.half);
  }
}
export function releaseRoom(run) { AMBULANCE_FEATURES.ambulance.releaseTraffic(run); for (const v of run.hooks.traffic?.quads || []) if (v._ambT !== undefined) AMBULANCE_FEATURES.ambulance.release(v); }

/** The town's traffic off a stretch: what is nearer than `near` comes back out of sight, what comes up to `far` waits */
export function closeRoad(run, on, c, near = 230, far = 300) {
  const tr = run.hooks.traffic;
  if (!tr) return;
  for (const list of [tr.cars, tr.buses, tr.bikes, tr.quads]) for (const v of list || []) {
    if (!v.edge || v.held || v.parked) continue;
    const d = Math.hypot(v.x - c.x, v.z - c.z);
    if (on && d < near) { v.conn = v.trail = v.commit = v.move = null; v.speed = 0; v._shut = false; v.slow = Infinity; releaseVehicle(v); continue; }
    if (on && d < far) { v._shut = true; v.slow = 0; } else if (v._shut) { v._shut = false; v.slow = Infinity; }
  }
}

// --- The player on foot, dressed --------------------------------------------------------------------------------------------------
/** The player walks by the game's own rules (its camera, touch, gamepad); drawn is `me`, one of the run's cast */
export class Dressed {
  constructor(run, me, ground) { this.run = run; this.me = me; this.ground = ground; this.on = false; run.cleanups.push(() => this.off()); }
  start(x, z, yaw) { this.on = true; this.me.place(x, z, yaw, this.ground); this.run.hooks.controllerManager.setEntityHidden?.('person', true); }
  off() { const cm = this.run.hooks.controllerManager; if (this.on) cm.setEntityHidden?.('person', cm.activeMode !== 'person'); this.on = false; this.me.shown = false; }
  step(dt) {
    const p = this.run.hooks.controllerManager.entities.person, me = this.me;
    if (Math.hypot(me.x - p.position.x, me.z - p.position.z) > 6) me.place(p.position.x, p.position.z, p.heading, this.ground);
    me.shown = this.on;
    p.mesh.visible = false;
    me.step(dt, p.position.x, p.position.z, p.heading, this.ground);
    return me;
  }
}

// --- Signs of the page over points of the world -----------------------------------------------------------------------------------------
const TONES = { go: 'ok', stop: 'bad', warn: 'gold', blue: 'info' };
export class Badges {
  constructor(run) { this.run = run; this.list = new Map(); }
  /** `tap`: what a click or a tap on it does */
  get(id, tap = null) {
    let b = this.list.get(id);
    if (!b) this.list.set(id, b = hudTag(this.run, { tap }));
    return b;
  }
  /** Over { x, y, z }: { text, big, key, tone, share (0..1 or null), pulse, edge }; null hides it. `edge`: m to it: out of the
   *  picture it stands at the picture's side with an arrow and how far it is (`row`: below another one there); `left`: the share of a small screen's width the panels take */
  show(id, cam, at, o, tap = null) {
    const b = this.get(id, tap);
    if (!at || !o) { b.hide(); return; }
    let side = 0;
    if (o.edge != null) { // (where it lies from the camera: also for what is behind it)
      _v.set(at.x, at.y, at.z).applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
      const a = Math.atan2(_v.x, -_v.z), half = Math.atan(1 / cam.projectionMatrix.elements[0]);
      if (Math.abs(a) > half * 0.86) side = Math.sign(a) || 1;
      if (side) o = { ...o, big: side < 0 ? `◀ ${Math.round(o.edge)} m` : `${Math.round(o.edge)} m ▶` };
    }
    _v.set(at.x, at.y, at.z).project(cam);
    if (!side && (_v.z > 1 || Math.abs(_v.x) > 1.25 || Math.abs(_v.y) > 1.25)) { b.hide(); return; }
    b.set({ ...o, tone: TONES[o.tone] ?? o.tone });
    if (b.node.hidden) b.at(-999, -999); // (its size is known once it stands in the page)
    const w = b.node.offsetWidth / 2 + 10, px = side ? (side < 0 ? w : innerWidth - w) : clamp(((_v.x + 1) / 2) * innerWidth, w, innerWidth - w), py = side ? innerHeight * 0.5 + (o.row || 0) * (b.node.offsetHeight + 8) : clamp(((1 - _v.y) / 2) * innerHeight, 60, innerHeight - 40);
    const from = o.left && innerWidth < 1000 ? innerWidth * o.left + w - 10 : 0; // (`left`: on a small screen not under the panels there)
    b.at(Math.max(px, from), from > px ? py - 34 : py);
  }
  hide() { for (const b of this.list.values()) b.hide(); }
}
/** A bar with a green band and a needle, or three beats (js/hud-kit.js): { show({ label, band: [a, b], at, done }), beats(label, n), hide() } */
export const handBar = (run) => timingBar(run);

// --- Small sounds ----------------------------------------------------------------------------------------------------------------------
/** Tones on the city's mix: [[Hz, from s, for s], ...] */
export function tone(run, notes, { type = 'triangle', level = 0.12 } = {}) {
  const a = run.audio?.audio;
  if (!run.audio?.live) return;
  const ctx = a.context, now = ctx.currentTime;
  for (const [hz, at, len, to = hz] of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, now + at); if (to !== hz) o.frequency.linearRampToValueAtTime(to, now + at + len);
    g.gain.setValueAtTime(0.0001, now + at); g.gain.linearRampToValueAtTime(level, now + at + 0.015); g.gain.setValueAtTime(level, now + at + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0005, now + at + len);
    o.connect(g).connect(a.mix); o.start(now + at); o.stop(now + at + len + 0.02);
  }
}
export const whistle = (run) => { tone(run, [[2350, 0, 0.42, 2420], [2480, 0, 0.42, 2390]], { type: 'square', level: 0.035 }); };
/** Somebody loses patience: two blasts of a car's horn */
export function honk(run) {
  const a = run.audio?.audio;
  if (!run.audio?.live) return;
  for (const [at, len] of [[0, 330], [470, 220]]) setTimeout(() => {
    if (!run.audio?.live) return;
    const v = hornVoice(a.context, a.resources.horns, 'car-1', a.mix, { level: 0.25, seconds: len / 1000 });
    if (v) setTimeout(() => v.dispose(), len + 900);
  }, at);
}
/** A dog's bark at `at` { x, y, z }: `n` 1 a single one, 2 two in a row, 3 and once more. False while the recording is not there */
export function barkAt(run, at, n = 1) {
  const a = run.audio?.audio, fx = a?.effects, place = { x: at.x, y: at.y + 0.6, z: at.z }, far = { level: 0.4, ref: 5, range: 120 };
  if (!fx?.get('dog-bark')) return false;
  const heard = a.placed('dog-bark', place, { ...far, cue: n > 1 ? DOUBLE_BARK : fx.take('dog-bark') });
  if (heard && n > 2) a.placed('dog-bark', place, { ...far, cue: fx.take('dog-bark'), after: 1 });
  return heard;
}
export const chime = (run, up = true) => tone(run, up ? [[660, 0, 0.09], [990, 0.08, 0.16]] : [[330, 0, 0.12], [247, 0.1, 0.2]], { level: 0.08 });

// --- Things of the road -------------------------------------------------------------------------------------------------------------------
export const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, ...o });
export const boxAt = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
/** The cone's and the folding warning triangle's parts, for merging */
export const coneParts = () => [painted(new THREE.CylinderGeometry(0.03, 0.15, 0.62, 14), 0xe8501a).translate(0, 0.34, 0), painted(new THREE.CylinderGeometry(0.081, 0.111, 0.13, 14), 0xf1f3f3).translate(0, 0.37, 0), painted(new THREE.CylinderGeometry(0.046, 0.062, 0.07, 14), 0xf1f3f3).translate(0, 0.54, 0), boxAt(0.4, 0.04, 0.4, 0x1b1d20, 0, 0.02, 0)];
export function triangleParts() {
  const out = [], R = 0.42, y = 0.42;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3, b = a + (Math.PI * 2) / 3, ax = Math.cos(a) * R, ay = Math.sin(a) * R, bx = Math.cos(b) * R, by = Math.sin(b) * R, L = Math.hypot(bx - ax, by - ay);
    out.push(boxAt(L + 0.05, 0.085, 0.02, 0xe0231b, 0, 0, 0).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2 + y, 0));
    out.push(boxAt(L - 0.14, 0.03, 0.022, 0xf6b9ae, 0, 0, 0).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2 + y, 0));
  }
  out.push(painted(new THREE.CircleGeometry(R * 0.72, 3, Math.PI / 2), 0xf4f5f4).translate(0, y, -0.002), painted(new THREE.CircleGeometry(R * 0.72, 3, Math.PI / 2).rotateY(Math.PI), 0xf4f5f4).translate(0, y, -0.004));
  out.push(boxAt(0.035, 0.2, 0.012, 0x15161a, 0, y + 0.06, 0.006), boxAt(0.035, 0.035, 0.012, 0x15161a, 0, y - 0.1, 0.006));
  out.push(boxAt(0.6, 0.025, 0.03, 0x2a2d31, 0, 0.12, 0), boxAt(0.03, 0.025, 0.5, 0x2a2d31, -0.2, 0.02, 0), boxAt(0.03, 0.025, 0.5, 0x2a2d31, 0.2, 0.02, 0), boxAt(0.02, 0.14, 0.02, 0x2a2d31, 0, 0.08, 0));
  return out;
}
