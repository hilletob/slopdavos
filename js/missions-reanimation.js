import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { CameraShake } from './missions-fx.js';
import { Cast, OUTFITS, POSES, between, ease, fewer, neckRing, waveElbow, waveTarget } from './mission-people.js';
import { BlueDrive, closeRoad, coneRows, getOut, live, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { BEAT, CLOSED, CPR, PATIENT, POINTS, arrive, clearOf, heartPoints, stepHeart } from './missions-data-reanimation.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-reanimation.js
// The runtime of the heart alarm in the Sertig (js/missions-data-reanimation.js has the rules): the drive with blue light
// (js/missions-blaulicht.js), then the player on his knees by the patient: the track on which the beats run into the heart, the
// chest going down under his hands, the partner at the head with the bag and the defibrillator, the onlookers coming
// closer on either side and stepping back. The device beeps the beat, a bass goes along with it. Everything is built for the
// run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const box = (w, h, l, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, l), hex).translate(x, y, z);

OUTFITS.redJacket = { top: 0xc4262b, hem: 0.88, puff: 0.014, legs: 0x3f4650, shoes: 0x4a3a2c, gear: (h) => [neckRing(h, 0xa81d22)] };
OUTFITS.hikerBlue = { top: 0x2f6fae, hem: 0.88, puff: 0.01, legs: 0x5b5547, shoes: 0x4a3a2c };
OUTFITS.hikerSand = { top: 0xb59a6b, hem: 0.88, puff: 0.01, legs: 0x3d443a, shoes: 0x3a2f26, gear: (h) => [neckRing(h, 0x9c8357)] };

// (pressing: on both knees, the arms straight down, the weight over the hands)
const PRESS = { hip: [0, 0.56, -0.24], hipR: [0.62, 0, 0], spine: [0.34, 0, 0], head: [-0.05, 0, 0], hands: [[0.02, 0.26, 0.42], [-0.02, 0.27, 0.42]], elbows: [[1, 0, -0.2], [-1, 0, -0.2]], feet: [[0.13, 0.1, -0.52], [-0.13, 0.1, -0.52]], feetR: [[1.35, 0.1, 0], [1.35, -0.1, 0]], knees: [[0.3, -0.4, 1], [-0.3, -0.4, 1]] };
const LEAN = { ...PRESS, hip: [0, 0.5, -0.3], hipR: [0.3, 0, 0], spine: [0.2, 0, 0] };
/** On his back, the arms out, the shirt open; `down`: how far the chest is pressed in */
const LYING = { ...POSES.lie, hands: [[0.55, 0.05, -0.12], [-0.5, 0.05, -0.02]], elbows: [[1, 0.1, 0], [-1, 0.1, 0]], feet: [[0.16, 0.085, 0.86], [-0.17, 0.085, 0.86]], feetR: [[-1.2, 0, -0.4], [-1.2, 0, 0.4]], knees: [[0.2, 1, 0], [-0.2, 1, 0]], head: [-0.06, 0, 0] };

/** The patient's frame: x to his left, z to his feet */
const S0 = Math.sin(PATIENT.yaw), C0 = Math.cos(PATIENT.yaw);
const at = (x, z) => ({ x: PATIENT.x + C0 * x + S0 * z, z: PATIENT.z - S0 * x + C0 * z });
const ground = (_o, x, z) => groundHeight(x, z) + 0.02;
// (the onlookers: on which side of the picture they stand, where, how close they come)
const CROWD = [
  { side: 'l', from: [0.9, 4.5], to: [0.75, 2.3], who: { model: 'f01', outfit: 'own', seed: 0.21, female: true } },
  { side: 'l', from: [-1.2, 4.7], to: [-0.6, 2.4], who: { model: 'm04', outfit: 'redJacket', seed: 0.62 }, helper: true },
  { side: 'l', from: [-3.0, 3.7], to: [-2.0, 1.9], who: { model: 'f02', outfit: 'hikerBlue', seed: 0.83, female: true } },
  { side: 'r', from: [0.8, -4.9], to: [0.6, -2.9], who: { model: 'm02', outfit: 'hikerSand', seed: 0.35 } },
  { side: 'r', from: [-1.1, -4.8], to: [-0.9, -2.6], who: { model: 'f04', outfit: 'own', seed: 0.55, female: true } },
  { side: 'r', from: [-2.9, -3.7], to: [-2.0, -2.0], who: { model: 'm04', outfit: 'hikerBlue', seed: 0.94 } }
];

function buildDevice() {
  const m = new THREE.Mesh(mergeGeometries([box(0.3, 0.09, 0.26, 0xf0b81c, 0, 0.045, 0), box(0.26, 0.02, 0.22, 0x23272c, 0, 0.1, 0), box(0.12, 0.012, 0.07, 0x7fd6a4, -0.05, 0.112, -0.05), painted(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14), 0xe8501a).translate(0.07, 0.115, 0.04), box(0.3, 0.24, 0.03, 0xf0b81c, 0, 0.14, -0.15)]), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }));
  m.castShadow = true;
  return m;
}
function buildBag() {
  const list = [painted(new THREE.CapsuleGeometry(0.17, 0.24, 4, 10).scale(1, 1, 0.65).rotateX(Math.PI / 2).rotateY(0.4), 0xc4161c).translate(0, 0.11, 0), box(0.13, 0.012, 0.04, 0xf2f2ee, 0, 0.215, 0), box(0.04, 0.012, 0.13, 0xf2f2ee, 0, 0.215, 0)];
  const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 }));
  m.scale.setScalar(0.85); m.castShadow = true;
  return m;
}
/** The breathing bag with its mask */
function buildMask() {
  const m = new THREE.Mesh(mergeGeometries([painted(new THREE.SphereGeometry(0.085, 14, 10), 0x3f8fd0).scale(1, 1, 1.5).translate(0, 0.16, -0.06), painted(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), 0xd9dde1).translate(0, 0.08, 0.04), painted(new THREE.CylinderGeometry(0.03, 0.062, 0.06, 14), 0xd5e6ee).translate(0, 0.02, 0.05)]), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5 }));
  m.castShadow = true;
  return m;
}

const CSS = `
.hrt { position: fixed; left: 50%; bottom: calc(86px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 13; width: min(560px, 78vw); height: 92px; pointer-events: none; }
.hrt[hidden] { display: none; }
.hrt-lane { position: absolute; left: 0; right: 0; top: 50%; height: 34px; margin-top: -17px; border-radius: 17px; background: linear-gradient(90deg, rgba(10, 14, 20, 0) 0%, rgba(10, 14, 20, 0.62) 22%, rgba(10, 14, 20, 0.62) 78%, rgba(10, 14, 20, 0) 100%); }
.hrt-dot { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: #fff; box-shadow: 0 0 10px rgba(255, 255, 255, 0.6); will-change: transform; }
.hrt-dot.is-hit { background: #8df0b4; } .hrt-dot.is-gold { background: #ffd45e; } .hrt-dot[hidden] { display: none; }
.hrt-heart { position: absolute; left: 50%; top: 50%; width: 74px; height: 68px; margin: -34px 0 0 -37px; } .hrt-heart path { fill: rgba(214, 40, 75, 0.35); stroke: #ff5b7d; stroke-width: 3; transition: fill 0.1s; } .hrt-heart.is-gold path { fill: #ffd45e; stroke: #ffe9a8; } .hrt-heart.is-good path { fill: #4ade80; stroke: #c4f5d6; } .hrt-heart.is-off path { fill: #6b2230; stroke: #ff9484; }
.hrt-word { position: absolute; left: 50%; top: -20px; transform: translateX(-50%); font: 800 17px/1 system-ui, sans-serif; color: #fff; text-shadow: 0 1px 5px rgba(0, 0, 0, 0.9); white-space: nowrap; }
.hrt-word.is-gold { color: #ffd45e; } .hrt-word.is-good { color: #8df0b4; } .hrt-word.is-off { color: #ff9484; }
.hrt-lung { position: absolute; left: 50%; top: 50%; width: 260px; height: 30px; margin: -15px 0 0 -130px; border-radius: 15px; background: rgba(10, 14, 20, 0.7); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.25); overflow: hidden; } .hrt-lung > i { position: absolute; top: 0; bottom: 0; background: rgba(74, 222, 128, 0.55); } .hrt-lung > span { position: absolute; inset: 0; transform-origin: left; background: #9fd4ff; opacity: 0.85; }
.hrt.is-breath .hrt-lane, .hrt.is-breath .hrt-dot, .hrt.is-breath .hrt-heart, .hrt:not(.is-breath) .hrt-lung, .hrt.is-wait .hrt-lane, .hrt.is-wait .hrt-dot { display: none; }
.hrt-side { position: fixed; top: 24%; bottom: 24%; width: 15vw; z-index: 11; pointer-events: none; opacity: 0; display: flex; align-items: center; } .hrt-side.is-l { left: 0; background: linear-gradient(90deg, rgba(255, 150, 40, 0.75), rgba(255, 150, 40, 0)); justify-content: flex-start; } .hrt-side.is-r { right: 0; background: linear-gradient(270deg, rgba(255, 150, 40, 0.75), rgba(255, 150, 40, 0)); justify-content: flex-end; }
.hrt-side > b { margin: 0 20px; padding: 8px 13px; border-radius: 10px; background: rgba(12, 14, 18, 0.8); color: #fff; font: 800 22px/1 system-ui, sans-serif; }
@media (max-width: 820px), (max-height: 520px) { .hrt { width: 44vw; height: 70px; bottom: calc(14px + env(safe-area-inset-bottom)); } .hrt-heart { width: 54px; height: 50px; margin: -25px 0 0 -27px; } .hrt-dot { width: 13px; height: 13px; margin: -6.5px; } .hrt-lane { height: 24px; margin-top: -12px; } .hrt-word { font-size: 13px; top: -14px; } .hrt-lung { width: 180px; margin-left: -90px; height: 22px; margin-top: -11px; } .hrt-side > b { font-size: 16px; padding: 6px 9px; margin: 0 10px; } }
@media (max-width: 820px) and (min-height: 521px) { .hrt { width: 88vw; bottom: calc(230px + env(safe-area-inset-bottom)); } }
`;
const HEART = '<svg viewBox="0 0 74 68" width="100%" height="100%"><path d="M37 64 C14 46 4 34 4 20 C4 9 12 3 20 3 C28 3 34 8 37 15 C40 8 46 3 54 3 C62 3 70 9 70 20 C70 34 60 46 37 64 Z"/></svg>';
const DOTS = 5;

const heartAlarm = {
  setup(run) {
    const w = run.hrt = { on: false, t: 0, key: {}, btn: {}, cam: null, shake: new CameraShake(), at: at(0, 0), flash: 0 };
    w.blue = new BlueDrive(run, { crash: POINTS.crash, driving: () => !w.on && run.index === 0 });
    w.cones = coneRows(run, CLOSED.cones);
    w.device = buildDevice(); w.bag = buildBag(); w.mask = buildMask();
    run.group.add(w.device, w.bag, w.mask);
    const cast = w.cast = new Cast(run, CROWD.length + 3), few = fewer(), model = (o) => ({ ...o, model: few && o.model === 'f02' ? 'f04' : few && o.model === 'f01' ? 'f04' : few && o.model === 'm04' ? 'm02' : o.model });
    w.me = cast.add({ model: chosenFigure(), outfit: 'medic', seed: 0.3 });
    w.partner = cast.add({ model: 'f04', outfit: 'medic', seed: 0.67, female: true });
    w.patient = cast.add({ model: 'm02', outfit: 'hikerBlue', seed: 0.4 });
    w.crowd = CROWD.map((o) => ({ ...o, f: cast.add(model(o.who)), k: 0 }));
    w.hud = rescueHud(run, [{ id: 'flow', label: 'Blood flow', colour: '#ff5b7d', band: [0.62, 1] }, { id: 'left', label: 'Strength', colour: '#8df0b4' }, { id: 'aed', label: 'Defibrillator', colour: '#ffc83d' }]);
    styleOnce('heart-css', CSS);
    const H = w.track = { root: el('div', 'hrt'), lane: el('div', 'hrt-lane'), heart: el('div', 'hrt-heart'), word: el('div', 'hrt-word'), lung: el('div', 'hrt-lung'), air: el('span'), green: el('i'), dots: [], l: el('div', 'hrt-side is-l'), r: el('div', 'hrt-side is-r') };
    H.heart.innerHTML = HEART;
    H.green.style.left = `${CPR.green[0] * 100}%`; H.green.style.width = `${(CPR.green[1] - CPR.green[0]) * 100}%`;
    H.lung.append(H.green, H.air); H.root.append(H.lane, H.heart, H.lung, H.word);
    for (let i = 0; i < DOTS * 2; i++) { const d = el('div', 'hrt-dot'); H.root.append(d); H.dots.push(d); }
    H.lKey = el('b', null, 'A'); H.rKey = el('b', null, 'D'); H.l.append(H.lKey); H.r.append(H.rKey);
    H.root.hidden = true;
    document.body.append(H.root, H.l, H.r);
    run.cleanups.push(() => { H.root.remove(); H.l.remove(); H.r.remove(); walkerBack(run); });
    run.listen(window, 'keyup', (e) => { w.key[e.code] = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn = {}; });
    // (a click or a tap on the picture presses too)
    run.listen(document.getElementById('canvas-container'), 'pointerdown', (e) => { if (!w.on || e.button) return; w.press = true; w.btn.hold = true; });
    run.listen(window, 'pointerup', () => { w.btn.hold = false; });
  },
  reset(run) {
    const w = run.hrt, cm = run.hooks.controllerManager;
    closeRoad(run, CLOSED, false);
    Object.assign(w, { on: false, swapped: false, cam: null, key: {}, btn: {}, press: false, left: false, right: false, act: false, lastBeat: -1, flash: 0, jolt: 0, clap: 0, face: 0, word: 0 });
    w.cones.visible = false; w.hud.root.hidden = true; w.hud.clear(); w.track.root.hidden = true; w.track.l.style.opacity = w.track.r.style.opacity = 0;
    for (const off of w.offs || []) off?.();
    w.offs = null;
    cm.personDriver = null; cm.personPoser = null;
    w.blue.reset();
    for (const o of w.crowd) { const p = at(...o.from); o.k = 0; o.f.place(p.x, p.z, Math.atan2(PATIENT.x - p.x, PATIENT.z - p.z), ground); }
    const p = at(-0.75, -0.1);
    w.me.place(p.x, p.z, PATIENT.yaw + Math.PI / 2, ground);
    const q = at(0.1, -1.35);
    w.partner.place(q.x, q.z, PATIENT.yaw, ground);
    run.hooks.actions?.notify();
  },
  teardown(run) { closeRoad(run, CLOSED, false); run.hrt.blue.teardown(); run.hooks.cameraSystem.orbitYawOffset = 0; },
  /** No walking here: the stick, the arrows and A, D are the onlookers' */
  ownControls: (run) => !!run.hrt?.on,
  key(run, e) {
    const w = run.hrt;
    if (run.phase === 'intro' || w.blue.key(e) || !w.on) return;
    if (!['Space', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyF', 'KeyW', 'KeyS'].includes(e.code)) return;
    if (!e.repeat) { if (e.code === 'Space') w.press = true; else if (e.code === 'KeyA' || e.code === 'ArrowLeft') w.left = true; else if (e.code === 'KeyD' || e.code === 'ArrowRight') w.right = true; else if (e.code === 'KeyE') w.act = true; }
    w.key[e.code] = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  update(run, ctx, dt, cm) {
    const w = run.hrt, g = run.state.game;
    w.blue.update(ctx, dt, cm);
    if (run.index > 0 && !w.on && live(run) && getOut(run, w)) heartAlarm.kneel(run, cm);
    if (!w.on) return;
    closeRoad(run, CLOSED, live(run) || run.phase === 'done');
    if (run.phase !== 'running' || cm.activeMode !== 'person') return;
    // (the stick of a touch screen or a pad to a side)
    const stick = (typeof cm.keys.left === 'number' ? cm.keys.left : 0) - (typeof cm.keys.right === 'number' ? cm.keys.right : 0);
    if (Math.abs(stick) > 0.6 && !w.stuck) { w.stuck = true; w[stick > 0 ? 'left' : 'right'] = true; } else if (Math.abs(stick) < 0.3) w.stuck = false;
    const inp = { press: w.press, hold: !!(w.key.Space || w.btn.hold || w.btn.pump), left: w.left, right: w.right, act: w.act };
    w.press = w.left = w.right = w.act = false;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { stepHeart(g, Math.min(left, 1 / 60), inp); inp.press = inp.left = inp.right = inp.act = false; }
    for (const e of g.events) heartAlarm.event(run, e);
    g.events.length = 0;
    heartAlarm.music(run);
    heartAlarm.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    const sig = `${g.phase}${g.crowd.asked && !g.crowd.helper}`;
    if (sig !== w.sig) { w.sig = sig; run.hooks.actions?.notify(); }
  },
  /** Out of the ambulance and down beside him */
  kneel(run, cm) {
    const w = run.hrt, g = run.state.game;
    w.on = true; w.cones.visible = true;
    run.button('use', null); run.button('up', null);
    w.offs = [run.actions([
      { id: 'h-press', kind: 'hold', primary: true, label: () => (g.phase === 'breath' ? 'Breathe' : 'Press'), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => g.phase === 'set' || g.phase === 'breath', run: (on) => { if (on) w.press = true; w.btn.pump = on; } },
      { id: 'h-act', primary: true, label: () => (g.phase === 'clear' ? 'Shock' : 'Ask for help'), icon: 'i-beam', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'b', when: () => g.phase === 'clear' || (g.crowd.asked && !g.crowd.helper), run: () => { w.act = true; } },
      // (the touch buttons stand from the right to the left: the left one last)
      { id: 'h-right', primary: true, label: 'Back, right', touchLabel: 'Right side', glyph: '▶', keys: ['KeyD'], kbd: ['D'], keyboard: false, pad: 'right', run: () => { w.right = true; } },
      { id: 'h-left', primary: true, label: 'Back, left', touchLabel: 'Left side', glyph: '◀', keys: ['KeyA'], kbd: ['A'], keyboard: false, pad: 'left', run: () => { w.left = true; } }
    ], { replace: true })];
    run.vehiclePanel({ mode: 'person', label: 'By the patient', speed: false, camera: false });
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => heartAlarm.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading; };
    const cs = run.hooks.cameraSystem;
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    arrive(g, run.state.driveS);
    w.hud.root.hidden = false; w.track.root.hidden = false;
    if (document.body.classList.contains('touch-enabled')) { w.track.lKey.textContent = '◀'; w.track.rKey.textContent = '▶'; }
    w.track.wide = 0;
    heartAlarm.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    w.hud.flash('He does not breathe: press, in the beat!', 'is-bad', 1.8);
    run.hooks.actions?.notify();
  },
  hold(run) {
    const p = run.hooks.controllerManager.entities.person, q = at(-0.75, -0.1);
    if (!run.hrt.on) return;
    p.position.set(q.x, ground(null, q.x, q.z), q.z); p.heading = PATIENT.yaw + Math.PI / 2; p.speed = 0; p.verticalVel = 0;
  },
  event(run, e) {
    const w = run.hrt, H = w.hud, g = run.state.game;
    if (e.kind === 'press') { w.how = e.how; w.flash = 0.22; w.word = 0.5; if (e.how !== 'off') run.audio?.thump?.(e.how === 'perfect' ? 0.2 : 0.12); }
    else if (e.kind === 'miss') { w.how = 'off'; w.flash = 0.15; }
    else if (e.kind === 'mult') H.flash(msg('In the beat: ×{m}', 'Im Takt: ×{m}', { m: e.m }), 'is-gold', 1.1);
    else if (e.kind === 'breath') H.flash('Two breaths', '', 1);
    else if (e.kind === 'air') H.flash(e.good ? msg('The chest rises +{n}', 'Der Brustkorb hebt sich +{n}', { n: POINTS.breath }) : e.over ? 'Too much air' : 'Too little air', e.good ? 'is-good' : 'is-bad', 0.9);
    else if (e.kind === 'press again') H.flash('And on: press!', '', 0.9);
    else if (e.kind === 'aed') H.flash('The defibrillator is ready', 'is-good', 1.8);
    else if (e.kind === 'look') { H.flash('Analysis: hands off!', 'is-bad', 2); heartAlarm.beep(run, 740, 0.5, 0.08); }
    else if (e.kind === 'touched') { H.flash('Do not touch him! It starts again', 'is-bad', 1.4); }
    else if (e.kind === 'advise') { H.flash('Shock advised: everybody clear!', 'is-gold', 2); heartAlarm.beep(run, 990, 0.7, 0.09); }
    else if (e.kind === 'notClear') H.flash('Somebody stands too close!', 'is-bad', 1.2);
    else if (e.kind === 'shock') { w.jolt = 1; w.shake.kick(0.02, { seconds: 0.4 }); run.audio?.thump?.(0.9); if (!g.alive) H.flash('Shock given: press on at once!', 'is-good', 1.6); }
    else if (e.kind === 'back') { if (e.close) H.flash('Please step back!', '', 0.8); w.call = 0.7; w.callLeft = e.left; }
    else if (e.kind === 'crowd') { H.flash(msg('They stand in your partner\'s way −{n}', 'Sie stehen deiner Kollegin im Weg −{n}', { n: POINTS.crowd }), 'is-bad', 1.4); }
    else if (e.kind === 'ask') H.flash('Ask one of them directly (E)', '', 1.8);
    else if (e.kind === 'helper') { H.flash('“You in the red jacket: keep them back!”', 'is-gold', 2.2); w.call = 1.2; w.callLeft = true; }
    else if (e.kind === 'alive') { H.flash('His heart beats!', 'is-gold', 4); w.clap = 0.01; w.track.root.hidden = true; }
  },
  beep(run, f, s = 0.09, level = 0.05, type = 'square', delay = 0) {
    const A = run.audio;
    if (!A?.live) return;
    const ctx = A.audio.context, now = ctx.currentTime + delay, o = ctx.createOscillator(), v = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = type === 'square' ? 2400 : 620;
    v.gain.setValueAtTime(0.0001, now); v.gain.exponentialRampToValueAtTime(level, now + 0.008); v.gain.exponentialRampToValueAtTime(0.0004, now + s);
    o.connect(lp).connect(v).connect(A.audio.mix); o.start(now); o.stop(now + s + 0.02);
  },
  /** The beat to press to: the device's beep, a bass line under it, fuller with the multiplier */
  music(run) {
    const w = run.hrt, g = run.state.game;
    if (g.phase !== 'set') { w.lastBeat = -99; return; }
    const lead = Math.floor(g.clock / BEAT + 1e-6);
    if (lead === w.lastBeat) return;
    w.lastBeat = lead;
    if (lead < -3 || lead >= CPR.set) return;
    heartAlarm.beep(run, lead < 0 ? 660 : 880, 0.05, 0.03);
    if (lead < 0) return;
    const line = [55, 55, 65.4, 55, 73.4, 73.4, 65.4, 49], f = line[lead % 8];
    heartAlarm.beep(run, f * 2, 0.3, 0.16, 'sawtooth');
    if (g.mult > 1) heartAlarm.beep(run, f * 2, 0.16, 0.1, 'sawtooth', BEAT * 0.5);
    if (g.mult > 2) heartAlarm.beep(run, f * (lead % 2 ? 6 : 4), 0.12, 0.05, 'square', BEAT * 0.75);
    if (g.mult > 3) heartAlarm.beep(run, f * 8, 0.1, 0.035, 'square', BEAT * 0.25);
  },

  after(run, ctx, dt) {
    const w = run.hrt, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera;
    if (w.on) { heartAlarm.camera(run, cam, dt); heartAlarm.trackOn(run, dt); }
    heartAlarm.people(run, dt, cam);
    if (w.on) w.hud.update(dt, { points: Math.max(0, heartPoints(g)), mult: g.mult, rows: { flow: { f: g.flow, text: '', colour: g.flow > 0.62 ? '#4ade80' : g.flow > 0.35 ? '#ffc83d' : '#ff5b7d', low: g.flow < 0.25 && g.phase !== 'clear' }, left: { f: g.reserve / 100, text: `${Math.ceil(g.reserve)} %`, low: g.reserve < 25 }, aed: { f: g.aed, text: g.aed >= 1 ? t('ready') : '' } } });
    w.shake.apply(cam, dt);
  },
  /** Low, across the patient: the player with the mountains behind him, the onlookers at both edges */
  camera(run, cam, dt) {
    const w = run.hrt, g = run.state.game, cs = run.hooks.cameraSystem, first = !w.cam, C = w.cam || (w.cam = { k: 0, far: 4.3, y: 1.75 }), k = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
    const wide = g.phase === 'clear' || g.phase === 'look' || g.done ? 1 : 0;
    C.k += (wide - C.k) * k(1.8);
    const a = PATIENT.yaw + Math.PI / 2 + 0.32 + (cs.orbitYawOffset || 0) + 0.05 * Math.sin(w.t * 0.23), far = 3.9 + 1.5 * C.k, y = groundHeight(PATIENT.x, PATIENT.z);
    cs.orbitYawOffset *= Math.exp(-dt * 1.2); cs.orbitPitchOffset *= Math.exp(-dt * 1.2);
    const m = at(-0.25, -0.2), beat = g.depth * 0.012;
    cam.position.set(m.x + Math.sin(a) * far, y + 1.75 + 0.5 * C.k - beat, m.z + Math.cos(a) * far);
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 0.9);
    cam.lookAt(m.x, y + 0.62 + 0.15 * C.k, m.z);
    cam.updateMatrixWorld();
  },
  /** The beats running into the heart from both sides, the breath's gauge, the sides glowing where they crowd in */
  trackOn(run, dt) {
    const w = run.hrt, g = run.state.game, H = w.track, on = live(run) && !g.done;
    H.root.classList.toggle('is-breath', g.phase === 'breath'); H.root.classList.toggle('is-wait', g.phase === 'look' || g.phase === 'clear');
    const lane = (H.wide ||= H.root.clientWidth || 500) / 2, now = g.clock / BEAT, next = Math.max(g.beatDone + 1, 0);
    for (let i = 0; i < DOTS; i++) {
      const b = next + i, off = b - now, show = on && g.phase === 'set' && b < CPR.set && off < DOTS - 0.6;
      for (const s of [0, 1]) { const d = H.dots[i * 2 + s]; d.hidden = !show; if (show) { d.style.transform = `translateX(${((s ? 1 : -1) * Math.max(0, off) * (lane / (DOTS - 0.6))).toFixed(1)}px) scale(${(off < 1 ? 1 + (1 - off) * 0.25 : 1).toFixed(2)})`; d.style.opacity = clamp((DOTS - 0.6 - off) * 1.4, 0, 1).toFixed(2); d.className = `hrt-dot${g.mult > 2 ? ' is-gold' : g.mult > 1 ? ' is-hit' : ''}`; } }
    }
    w.flash = Math.max(0, w.flash - dt); w.word = Math.max(0, w.word - dt);
    const pulse = 1 + 0.12 * Math.max(0, 1 - Math.abs(now - Math.round(now)) * 5) + g.depth * 0.1, kind = w.how === 'perfect' ? 'is-gold' : w.how === 'good' ? 'is-good' : 'is-off';
    H.heart.style.transform = `scale(${pulse.toFixed(3)})`;
    H.heart.className = `hrt-heart ${w.flash > 0 ? kind : ''}`;
    let word = '';
    if (g.phase === 'clear') word = t(clearOf(g) ? 'All clear: shock!' : 'Everybody clear!'); else if (g.phase === 'look') word = t('Hands off …'); else if (g.phase === 'breath') word = t('Hold, let go in the green'); else if (w.word > 0) word = t(w.how === 'perfect' ? 'Perfect' : w.how === 'good' ? 'Good' : 'Off the beat');
    if (H.word.textContent !== word) H.word.textContent = word;
    H.word.className = `hrt-word ${g.phase === 'set' ? kind : g.phase === 'clear' ? (clearOf(g) ? 'is-good' : 'is-off') : ''}`;
    H.air.style.transform = `scaleX(${clamp(g.phase === 'breath' ? g.breath : 0, 0, 1).toFixed(3)})`;
    H.l.style.opacity = on ? clamp((g.crowd.l - 0.5) * 2.1, 0, 1).toFixed(2) : 0; H.r.style.opacity = on ? clamp((g.crowd.r - 0.5) * 2.1, 0, 1).toFixed(2) : 0;
  },
  people(run, dt, cam) {
    const w = run.hrt, g = run.state.game, on = w.on, seen = on || Math.hypot(cam.position.x - PATIENT.x, cam.position.z - PATIENT.z) < 230, y = ground(null, PATIENT.x, PATIENT.z), done = g.done;
    w.me.shown = w.partner.shown = on; w.patient.shown = seen; w.device.visible = w.bag.visible = on; w.mask.visible = on && !done;
    if (done) w.clap += dt;
    w.jolt = Math.max(0, w.jolt - dt * 2.6);
    const P = (x, z, up, out) => { const p = at(x, z); return out.set(p.x, y + up, p.z); };
    if (seen) {
      // the patient: the chest gives under the hands, rises with the air; once his heart beats he turns his head
      _q.setFromAxisAngle(UP, PATIENT.yaw);
      const dip = g.depth * 0.035 - g.chest * 0.025 - w.jolt * 0.05, awake = done ? ease((w.clap - 0.8) / 1.6) : 0;
      w.patient.strike({ ...LYING, hip: [0, 0.125 - dip * 0.3, 0], spine: [0.04 - dip * 1.6, 0, 0], head: [-0.06 + g.depth * 0.04 + awake * 0.25, awake * -0.5, 0], hands: [[0.55 - awake * 0.4, 0.05 + awake * 0.2 + w.jolt * 0.05, -0.12 - awake * 0.18], [-0.5, 0.05, -0.02]] }, PATIENT.x, y, PATIENT.z, _q);
    }
    if (on) {
      const faceP = PATIENT.yaw + Math.PI / 2, mine = at(-0.6, -0.36), clear = g.phase === 'look' || g.phase === 'clear' || g.phase === 'breath' || done;
      // the player: over the chest with straight arms; hands up and back while the device looks
      w.lean = (w.lean || 0) + ((clear ? 1 : 0) - (w.lean || 0)) * (1 - Math.exp(-dt * 9));
      _q.setFromAxisAngle(UP, faceP);
      const press = g.depth * 0.055, off = w.lean;
      const h1 = P(0.0, -0.36, 0.285 - press, _a).lerp(P(-0.38, -0.22, 0.52, _d), off), h2 = P(-0.03, -0.355, 0.305 - press, _b).lerp(P(-0.36, -0.52, 0.52, _c), off);
      const pose = between(PRESS, LEAN, off);
      w.me.strike({ ...pose, hip: [pose.hip[0], pose.hip[1] - press * 0.7, pose.hip[2] + press * 0.4], spine: [pose.spine[0] + press * 0.8, 0, 0] }, mine.x, ground(null, mine.x, mine.z), mine.z, _q, { hold: [h1, h2] });
      w.me.wear({ pack: false });
      if (w.call > 0) { w.call -= dt; const i = w.callLeft ? 0 : 1, s = w.callLeft ? 1 : -1; w.me.reach(i, P(0.25, 0.95 * s - 0.36, 1.12, _a), _d.set(0, -1, 0), ease(Math.min(1, w.call * 5))); w.me.look(dt, P(3, 3 * s, 1.4, _b), 1); } else w.me.look(dt, clear ? P(0.4, 0.4, 0.9, _a) : P(0, -0.5, 0.15, _a), 0.6);
      // the partner: at his head with the bag; until the device is ready she works on the pads
      const her = at(0.02, -1.28), busy = g.aed < 1 && g.phase === 'set', hy = ground(null, her.x, her.z);
      _q.setFromAxisAngle(UP, PATIENT.yaw);
      const squeeze = g.phase === 'breath' && g.blowing ? g.breath : 0, reach = 0.5 + 0.5 * Math.sin(w.t * 1.3);
      w.partner.strike(POSES.tend, her.x, hy, her.z, _q, { hold: busy ? [P(0.42, -0.52, 0.2 + 0.08 * reach, _a), P(-0.02 + 0.2 * reach, -0.45, 0.3 + 0.1 * (1 - reach), _b)] : clear && g.phase !== 'breath' ? [P(0.32, -1.0, 0.55, _a), P(-0.28, -1.0, 0.55, _b)] : [P(0.09 - squeeze * 0.03, -0.74, 0.3 + 0.02 * squeeze, _a), P(-0.09 + squeeze * 0.03, -0.72, 0.3, _b)] });
      w.partner.wear({ pack: false });
      w.partner.look(dt, busy ? P(0.45, -0.55, 0.1, _a) : done ? P(-0.6, -0.36, 1.1, _a) : P(0, -0.7, 0.2, _a), 0.8);
      const m = busy || clear && g.phase !== 'breath' ? at(0.42, -1.18) : at(0, -0.72);
      w.mask.position.set(m.x, y + (busy || (clear && g.phase !== 'breath') ? 0.02 : 0.17), m.z); w.mask.rotation.y = PATIENT.yaw; w.mask.scale.set(1 - squeeze * 0.3, 1, 1);
      const d = at(0.52, -0.5), b = at(-0.35, -2.05);
      w.device.position.set(d.x, ground(null, d.x, d.z), d.z); w.device.rotation.y = PATIENT.yaw + Math.PI * 0.75; w.bag.position.set(b.x, ground(null, b.x, b.z), b.z);
    }
    // the onlookers: closer the less one minds them, back at a word; the asked one turns round and holds his arms out
    for (const [i, o] of w.crowd.entries()) {
      o.f.shown = seen;
      if (!seen) continue;
      const helper = o.helper && g.crowd.helper, close = helper ? 0.25 : on ? clamp(g.crowd[o.side] - 0.1 * (i % 3), 0, 1) : 0.15;
      o.k += (close - o.k) * (1 - Math.exp(-dt * (close < o.k ? 2.6 : 0.9)));
      const p = at(o.from[0] + (o.to[0] - o.from[0]) * o.k, o.from[1] + (o.to[1] - o.from[1]) * o.k), face = Math.atan2(PATIENT.x - p.x, PATIENT.z - p.z);
      if (helper && !done) { const h = at(-0.1, 3.1); o.f.walk(dt, h.x, h.z, 1.6, face + Math.PI, ground); if (o.f.speed < 0.3) { const f = o.f.yaw, s = Math.sin(f), c = Math.cos(f), fy = ground(null, o.f.x, o.f.z); o.f.reach(0, _a.set(o.f.x + c * 0.62 + s * 0.16, fy + 1.18, o.f.z - s * 0.62 + c * 0.16), _b.set(0, -1, 0), 1); o.f.reach(1, _a.set(o.f.x - c * 0.62 + s * 0.16, fy + 1.18, o.f.z + s * 0.62 + c * 0.16), _b.set(0, -1, 0), 1); } continue; }
      o.f.walk(dt, p.x, p.z, close < o.k ? 1.9 : 0.8, face, ground);
      const f = o.f, fy = ground(null, f.x, f.z), s = Math.sin(f.yaw), c = Math.cos(f.yaw);
      if (done && w.clap > 1 + i * 0.12) { const k = 0.04 + 0.09 * Math.abs(Math.sin(w.t * 9 + i * 1.7)); f.reach(0, _a.set(f.x + s * 0.34 + c * k, fy + 1.28 * f.rig.s, f.z + c * 0.34 - s * k), _b.set(c, -0.6, -s), 1); f.reach(1, _a.set(f.x + s * 0.34 - c * k, fy + 1.28 * f.rig.s, f.z + c * 0.34 + s * k), _b.set(-c, -0.6, s), 1); }
      else if (!on && i === 1) f.reach(1, waveTarget(_a, f, fy, w.t), waveElbow(_b, f), 1);
      else if (hash(i * 3 + 1) > 0.55) f.reach(0, _a.set(f.x + s * 0.13 + c * 0.03, fy + 1.5 * f.rig.s, f.z + c * 0.13 - s * 0.03), _b.set(c, -0.6, -s), 0.95); // (a hand before the mouth)
      f.look(dt, P(0, -0.2, 0.4, _a), 0.9);
    }
    w.cast.flush();
  }
};
export const REANIMATION_FEATURES = { heartAlarm };
