import * as THREE from 'three/webgpu';
import { painted, createPoliceCar } from './missions-props.js';
import { VEHICLES } from './missions-kit.js';
import { BONES as B, OUTFITS, boxOf, neckRing, part, shell } from './mission-people.js';
import { BODY_SPECS, setLightbar } from './actor-models.js';
import { carCockpit, seatOf } from './cockpit-specs.js';
import { driveFor, releaseVehicle } from './hijack.js';
import { AMBULANCE, givesWay, makeWay, midBlock, pullRoom, pullSide } from './missions-data-ambulance.js';
import { AMBULANCE_FEATURES } from './missions-ambulance.js';
import { hornVoice } from './audio-horns.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/police-kit.js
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
const belt = () => [part(boxOf(0.35, 0.045, 0.27, 0, 0.99, 0.0), DARK, B.PELVIS), part(boxOf(0.05, 0.13, 0.05, -0.2, 0.93, 0.02), DARK, B.PELVIS), part(boxOf(0.06, 0.08, 0.05, 0.19, 0.96, 0.05), DARK, B.PELVIS), part(boxOf(0.05, 0.1, 0.03, 0.1, 1.32, 0.15, -0.12), DARK, B.CHEST)];
OUTFITS.kapo = { top: NAVY, hem: 0.95, puff: 0.012, legs: 0x20283a, shoes: 0x121317, print: 'polizei', gear: (h) => [neckRing(h, NAVY), ...cap(h, NAVY), ...belt()] };
OUTFITS.kapoVis = { top: 0xe9ee2c, hem: 0.9, puff: 0.018, legs: 0x20283a, shoes: 0x121317, glow: 0.07, print: 'polizeiVis', band: SILVER, bands: [1.0, 1.05, 9, 9], braces: true, gear: (h) => [neckRing(h, NAVY), ...cap(h, NAVY), ...belt().slice(1)] };
OUTFITS.kapoWinter = { top: 0xe9ee2c, top2: NAVY, split: 1.03, glow: 0.08, hem: 0.88, puff: 0.022, legs: 0x20283a, hands: 0x15161a, shoes: 0x121317, print: 'polizeiVis', band: SILVER, bands: [1.03, 1.075, 9, 9], braces: true, gear: (h) => [neckRing(h, 0x141b2b), ...cap(h, 0x141b2b), ...belt().slice(1)] };
// the riders: dark leather with a coloured yoke, the armour at the shoulders
const leather = (hex, extra = () => []) => ({ top: hex, top2: 0x17181c, split: 1.3, hem: 0.92, puff: 0.014, legs: 0x1b1c20, hands: 0x141519, shoes: 0x111215, gear: (h) => [neckRing(h, 0x17181c), ...extra(h)] });
const splint = () => [part(new THREE.CylinderGeometry(0.1, 0.086, 0.5, 12, 1, true).translate(-0.097, 0.36, -0.012), 0xe06a1c, B.SHIN_R, 4), ...[0.17, 0.34, 0.52].map((y) => part(new THREE.CylinderGeometry(0.104, 0.104, 0.03, 12, 1, true).translate(-0.097, y, -0.012), 0x17181b, B.SHIN_R, 4))];
OUTFITS.biker = leather(0xb3271f, splint);
OUTFITS.biker2 = leather(0x2f5f9a);
OUTFITS.regaCrew = {
  top: 0xd2231c, top2: 0xb81d17, split: 1.2, hem: 0.88, puff: 0.014, legs: 0xc4201a, hands: 0x2e6fd6, shoes: 0x17181b, print: 'medic', glow: 0.05, band: SILVER, bands: [1.145, 1.195, 0.985, 1.03], legBands: true,
  gear: (h) => [neckRing(h, 0xb81d17), part(shell(h, 0.028, (a) => 1.6 - 0.3 * Math.max(0, Math.sin(a)) + 0.35 * Math.max(0, -Math.sin(a) + 0.3)), 0xf2f3f1, B.HEAD), part(boxOf(0.19, 0.075, 0.02, 0, h.y + 0.045, h.z + 0.122, -0.4), DARK, B.HEAD), part(boxOf(0.055, 0.1, 0.03, -0.1, 1.31, 0.15, -0.12), DARK, B.CHEST),
    part(new THREE.CapsuleGeometry(0.15, 0.22, 4, 10).scale(0.95, 1, 0.55).translate(0, 1.23, -0.215), 0xe8e02a, B.CHEST, 5), part(boxOf(0.2, 0.13, 0.05, 0, 1.13, -0.3), 0xd2231c, B.CHEST, 5)]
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
const CSS = `
.pk-badge { position: fixed; left: 0; top: 0; z-index: 9; pointer-events: none; transform: translate(-50%, -100%); display: flex; align-items: center; gap: 7px; padding: 5px 10px 6px; border-radius: 10px; background: rgba(14, 18, 25, 0.82); color: #fff; font: 700 13px/1.1 system-ui, sans-serif; white-space: nowrap; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35); }
.pk-badge[hidden], .pk-badge [hidden] { display: none !important; } .pk-badge b { font: 800 18px/1 system-ui, sans-serif; } .pk-badge kbd { font: 700 11px/1 ui-monospace, monospace; background: rgba(255, 255, 255, 0.2); border-radius: 4px; padding: 3px 5px; }
.pk-badge[data-tone='go'] { background: #17814f; } .pk-badge[data-tone='stop'] { background: #b3261e; } .pk-badge[data-tone='warn'] { background: #e39a12; color: #201600; } .pk-badge[data-tone='blue'] { background: #2457c5; }
.pk-badge.is-tap { pointer-events: auto; cursor: pointer; } .pk-badge i { display: block; width: 34px; height: 4px; border-radius: 3px; background: rgba(255, 255, 255, 0.25); overflow: hidden; } .pk-badge i > u { display: block; height: 100%; background: #fff; transform-origin: left; }
.pk-badge.is-pulse { animation: pk-pulse 0.7s infinite alternate; } @keyframes pk-pulse { to { box-shadow: 0 0 0 6px rgba(255, 200, 60, 0.35); } }
.pk-bar { position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 13; width: 320px; padding: 9px 14px 12px; pointer-events: none; text-align: center; font: 700 14px/1.2 system-ui, sans-serif; }
.pk-bar[hidden] { display: none; } .pk-track { position: relative; height: 16px; margin-top: 8px; border-radius: 8px; background: rgba(255, 255, 255, 0.14); overflow: hidden; } .pk-track > i { position: absolute; top: 0; bottom: 0; background: rgba(74, 222, 128, 0.5); } .pk-track > b { position: absolute; top: -1px; bottom: -1px; width: 5px; margin-left: -2px; border-radius: 3px; background: #fff; box-shadow: 0 0 6px rgba(0, 0, 0, 0.6); }
.pk-done { height: 5px; margin-top: 7px; border-radius: 3px; background: rgba(255, 255, 255, 0.14); overflow: hidden; } .pk-done > u { display: block; height: 100%; background: #ffc83d; transform-origin: left; }
.pk-beats { display: flex; justify-content: center; gap: 14px; margin-top: 8px; } .pk-beats > span { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, 0.14); font: 800 17px/1 system-ui, sans-serif; } .pk-beats > span.is-on { background: #ffc83d; color: #201600; } .pk-beats > span:last-child.is-on { background: #4ade80; }
@media (max-width: 820px), (max-height: 520px) { .pk-badge { font-size: 11px; padding: 4px 7px; gap: 5px; } .pk-badge b { font-size: 14px; } .pk-bar { width: 230px; font-size: 12px; bottom: calc(74px + env(safe-area-inset-bottom, 0px)); padding: 6px 10px 9px; } .pk-track { height: 12px; margin-top: 5px; } }
@media (max-width: 820px) and (max-height: 480px) { .snw.pk-hud { left: max(12px, env(safe-area-inset-left)); top: max(10px, env(safe-area-inset-top)); transform: none; width: 214px; } .snw.pk-hud .snw-flash { left: 4px; transform: none; } }
@media (max-height: 520px) { .pk-bar { bottom: 12px; } .pk-beats > span { width: 26px; height: 26px; font-size: 13px; } }
`;
export function kitStyle() { if (!document.getElementById('pk-css')) { const s = el('style', null, CSS); s.id = 'pk-css'; document.head.append(s); } }
/** js/missions-snowhud.js's points on a small phone: in the free corner at the top left, not over the mission's own strip */
export function placeHud() { kitStyle(); const all = document.querySelectorAll('.snw'); all[all.length - 1]?.classList.add('pk-hud'); }
export class Badges {
  constructor(run) { kitStyle(); this.run = run; this.list = new Map(); run.cleanups.push(() => { for (const b of this.list.values()) b.node.remove(); }); }
  /** `tap`: what a click or a tap on it does */
  get(id, tap = null) {
    let b = this.list.get(id);
    if (!b) {
      const node = el('div', `pk-badge${tap ? ' is-tap' : ''}`), key = el('kbd'), big = el('b'), text = el('span'), bar = el('i'), fill = el('u');
      bar.append(fill); node.append(key, big, text, bar); node.hidden = true;
      if (tap) node.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(); });
      document.body.append(node);
      this.list.set(id, b = { node, key, big, text, bar, fill, seen: {} });
    }
    return b;
  }
  /** Over { x, y, z }: { text, big, key, tone, share (0..1 or null), pulse, edge }; null hides it. `edge`: m to it: out of the
   *  picture it stands at the picture's side with an arrow and how far it is (`row`: below another one there); `left`: the share of a small screen's width the panels take */
  show(id, cam, at, o, tap = null) {
    const b = this.get(id, tap), s = b.seen;
    if (!at || !o) { if (!b.node.hidden) b.node.hidden = true; return; }
    let side = 0;
    if (o.edge != null) { // (where it lies from the camera: also for what is behind it)
      _v.set(at.x, at.y, at.z).applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
      const a = Math.atan2(_v.x, -_v.z), half = Math.atan(1 / cam.projectionMatrix.elements[0]);
      if (Math.abs(a) > half * 0.86) side = Math.sign(a) || 1;
      if (side) o = { ...o, big: side < 0 ? `◀ ${Math.round(o.edge)} m` : `${Math.round(o.edge)} m ▶` };
    }
    _v.set(at.x, at.y, at.z).project(cam);
    const off = !side && (_v.z > 1 || Math.abs(_v.x) > 1.25 || Math.abs(_v.y) > 1.25);
    if (b.node.hidden !== off) b.node.hidden = off;
    if (off) return;
    const w = b.node.offsetWidth / 2 + 10, px = side ? (side < 0 ? w : innerWidth - w) : clamp(((_v.x + 1) / 2) * innerWidth, w, innerWidth - w), py = side ? innerHeight * 0.5 + (o.row || 0) * (b.node.offsetHeight + 8) : clamp(((1 - _v.y) / 2) * innerHeight, 60, innerHeight - 40);
    const from = o.left && innerWidth < 1000 ? innerWidth * o.left + w - 10 : 0; // (`left`: on a small screen not under the panels there)
    b.node.style.left = `${Math.max(px, from).toFixed(1)}px`; b.node.style.top = `${(from > px ? py - 34 : py).toFixed(1)}px`;
    const set = (k, v, f) => { if (s[k] !== v) { s[k] = v; f(v); } };
    set('text', o.text ? t(o.text) : '', (v) => { b.text.textContent = v; b.text.hidden = !v; });
    set('big', o.big ?? '', (v) => { b.big.textContent = v; b.big.hidden = v === ''; });
    set('key', o.key ?? '', (v) => { b.key.textContent = v; b.key.hidden = !v || document.body.classList.contains('touch-enabled'); });
    set('tone', o.tone ?? '', (v) => { b.node.dataset.tone = v; });
    set('pulse', !!o.pulse, (v) => b.node.classList.toggle('is-pulse', v));
    set('bar', o.share != null, (v) => { b.bar.hidden = !v; });
    if (o.share != null) b.fill.style.transform = `scaleX(${clamp(o.share, 0, 1).toFixed(2)})`;
  }
  hide() { for (const b of this.list.values()) b.node.hidden = true; }
}
/** A bar with a green band and a needle, or three beats: { show({ label, band: [a, b], at, done }), beats(label, n), hide() } */
export function handBar(run) {
  kitStyle();
  const root = el('div', 'panel pk-bar'), label = el('div'), track = el('div', 'pk-track'), band = el('i'), at = el('b'), done = el('div', 'pk-done'), fill = el('u'), beats = el('div', 'pk-beats');
  track.append(band, at); done.append(fill);
  const dots = ['1', '2', '3'].map((n) => { const d = el('span', null, n); beats.append(d); return d; });
  root.append(label, track, beats, done); root.hidden = true;
  document.body.append(root); run.cleanups.push(() => root.remove());
  const say = (text) => { const v = t(text); if (label.textContent !== v) label.textContent = v; };
  return {
    show(o) { root.hidden = false; say(o.label); track.hidden = false; beats.style.display = 'none'; band.style.left = `${o.band[0] * 100}%`; band.style.width = `${(o.band[1] - o.band[0]) * 100}%`; at.style.left = `${clamp(o.at, 0, 1) * 100}%`; at.style.background = o.at >= o.band[0] && o.at <= o.band[1] ? '#4ade80' : '#ffb4a8'; fill.style.transform = `scaleX(${clamp(o.done, 0, 1)})`; },
    beats(text, n) { root.hidden = false; say(text); track.hidden = true; beats.style.display = 'flex'; dots.forEach((d, i) => d.classList.toggle('is-on', n > i)); fill.style.transform = 'scaleX(1)'; },
    hide() { root.hidden = true; }
  };
}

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
