import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { lotBays } from './parking.js';
import { BODY_SPECS, buildCarGeometry, createLoftedCarMaterial } from './actor-models.js';
import { Cast, POSES, bakeFigure } from './mission-people.js';
import { QUALITY } from './quality.js';
import { chosenFigure } from './player-figure.js';
import { t } from './i18n.js';
import {
  WAX, WAXES, createWaxBench, waxPick, waxStep, ironHeat, ironBand, waxFor, skiMelted,
  MARSHAL, ZONES, marshalZones, zoneFree, createMarshal, marshalStep, marshalGesture, marshalActive, marshalCarPose,
  waxCardText, waxPairText, waxWrongText, marshalHandText
} from './missions-data-resort.js';
import { el } from './dom.js';
import { msg } from './messages.js';
import { styleOnce } from './missions-blaulicht.js';
import { choiceCards, missionPanel, setText } from './hud-kit.js';

// js/missions-resort.js
// The runtime of the two resort jobs (js/missions-data-resort.js has their definitions and the games' pure logic):
// js/missions.js merges RESORT_FEATURES into its features, a mission asks for one by def.features.
//  - waxBench: the waxing bench on a canvas over the view, the walker waiting at the door.
//  - parkingMarshal: the traffic's car models (js/actor-models.js, as js/parking.js parks them) rolling up the real aisle
//    into the bays js/parking.js left free, green arrows over the free bays.
// Everything is built on demand and disposed with the run; the games run on the mission's frame time (dt).
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'running' || run.phase === 'ready';
const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };

// (the bench is a room of its own over the picture; the marshal's four signals, each with its zone's colour)
const STYLE = `
.rs-game { position: fixed; inset: 0; z-index: var(--z-room); display: flex; align-items: center; justify-content: center; padding: 70px 8px 8px; box-sizing: border-box; background: rgba(14, 11, 8, 0.8); } .rs-game[hidden] { display: none; }
.rs-game-box { display: flex; flex-direction: column; gap: 8px; align-items: center; max-width: 100%; } .rs-game canvas { border-radius: var(--r-panel); touch-action: none; max-width: 100%; } .rs-info { text-align: center; } .rs-info > strong { font-size: var(--t-4); font-weight: 700; }
.is-compact .rs-game { padding-top: 140px; align-items: flex-start; } .is-compact.is-short .rs-game { padding: 4px; z-index: calc(var(--z-dialog) + 1); } .is-short .rs-game-box { gap: 3px; } .is-short .rs-info { padding: 2px 10px; } .is-short .rs-info > strong { font-size: var(--t-3); }
.rs-signs .hud-choice-row { grid-template-columns: repeat(4, 1fr); } .rs-signs .hud-pick { min-height: 56px; padding: 6px 4px; text-align: center; border-bottom: 3px solid var(--zone, var(--bad)); } .is-compact .rs-signs strong { font-size: var(--t-1); white-space: nowrap; } .rs-signs .hud-pick:nth-child(1) { --zone: #39d0ff; } .rs-signs .hud-pick:nth-child(2) { --zone: #7dff7d; } .rs-signs .hud-pick:nth-child(3) { --zone: #ffb347; } .rs-signs .hud-pick:nth-child(4) { color: var(--bad); } .rs-signs .hud-pick[data-state='on'] { color: #2c0a06; background: var(--bad); }
body.rs-busy .gta-prompt, body.rs-busy .touch-use, body.rs-busy .mission-prompt, body.rs-busy:not(.rs-touch) #touch-controls { display: none !important; }
`;
/** (js/missions-tbar.js too: the walker who waits, holdPlayer) */
export const addStyle = () => styleOnce('resort-css', STYLE);

// --- Geometry helpers ---------------------------------------------------------------------------------------------------
function paint(g, col) {
  g = g.index ? g.toNonIndexed() : g;
  const count = g.attributes.position.count, c = new THREE.Color(col), out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
export const box = (w, h, d, x, y, z, col, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return paint(g, col); };
export const litMat = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
export const meshOf = (parts, mat) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); for (const p of parts) p.dispose(); m.castShadow = true; m.receiveShadow = false; return m; };

/** Words on a board: an unlit plane */
export function textPlane(text, w, h, fg, bg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.max(32, Math.round(512 * (h / w)));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '800 72px Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fg;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width * 0.94);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ map: tex }));
}

/** The player's figure on the job: one of the game's people in working clothes (js/mission-people.js), whose hands
 *  gesture; the walker is hidden meanwhile */
export function buildWorker(run, outfit, model) {
  const cast = new Cast(run, 1), figure = cast.add({ model, outfit, seed: 0.4, female: model[0] === 'f', me: true });
  figure.shown = false;
  return { cast, figure, gest: null, gestT: 0, at: { x: 0, z: 0, yaw: 0 }, eye: null, arms: [0, 1].map(() => ({ hand: new THREE.Vector3(), w: 0 })) };
}
/** The worker at (x, z), facing yaw; not `on`: out of sight */
export function placeWorker(w, on, x = 0, z = 0, yaw = 0) {
  w.figure.shown = on;
  if (on) { Object.assign(w.at, { x, z, yaw }); w.figure.place(x, z, yaw, workerGround); }
  w.cast.flush();
}
const workerGround = (_owner, x, z) => groundHeight(x, z);
/** Where the hands go in each gesture ([left, right], in the figure's frame: x to its left, y up, z ahead); null: the arm hangs */
const WORKER_POSES = {
  idle: [null, null],
  hand: [[0.17, 1.18, 0.5], [-0.17, 1.18, 0.5]],
  left: [[0.76, 1.44, 0.12], null],
  right: [null, [-0.76, 1.44, 0.12]],
  straight: [[0.3, 1.9, 0.16], [-0.3, 1.9, 0.16]],
  stop: [[0.2, 1.42, 0.55], [-0.3, 1.92, 0.12]]
};
const _hand = new THREE.Vector3(), _elbow = new THREE.Vector3();
export function poseWorker(w, dt) {
  w.gestT = Math.max(0, w.gestT - dt);
  const { figure, at } = w, gest = w.gestT > 0 && w.gest ? w.gest : 'idle', pose = WORKER_POSES[gest], k = Math.min(1, dt * 14);
  const wave = gest === 'left' || gest === 'right' || gest === 'straight' ? Math.sin(w.gestT * 16) * 0.12 : 0;
  figure.step(dt, at.x, at.z, at.yaw, workerGround);
  const y = groundHeight(at.x, at.z), s = figure.rig.s, sn = Math.sin(at.yaw), cs = Math.cos(at.yaw);
  w.arms.forEach((a, i) => {
    const to = pose[i], side = i ? -1 : 1;
    if (to) { _hand.set(to[0], to[1] + wave, to[2]); if (a.w < 0.02) a.hand.copy(_hand); else a.hand.lerp(_hand, k); }
    a.w += ((to ? 1 : 0) - a.w) * k;
    if (a.w < 0.02) return;
    const h = a.hand;
    _hand.set(at.x + (h.x * cs + h.z * sn) * s, y + h.y * s, at.z + (h.z * cs - h.x * sn) * s);
    figure.reach(i, _hand, _elbow.set(side * cs * 0.5, -1, -side * sn * 0.5), a.w);
  });
  figure.look(dt, w.eye);
  w.cast.flush();
}

/** The walker waits (the mission's own controls, camera and figure): frozen and out of sight. `touch`: its actions have buttons on a touch screen */
export function holdPlayer(run, on, { touch = false } = {}) {
  const cm = run.hooks.controllerManager;
  if (on) {
    if (run._rsHeld) return;
    run._rsHeld = { had: 'personDriver' in cm, prev: cm.personDriver };
    cm.personDriver = (dt, m) => { m.entities.person.speed = 0; };
    document.body.classList.add('rs-busy'); document.body.classList.toggle('rs-touch', touch);
    cm.setEntityHidden?.('person', true);
  } else if (run._rsHeld) {
    const h = run._rsHeld;
    run._rsHeld = null;
    document.body.classList.remove('rs-busy', 'rs-touch');
    cm.setEntityHidden?.('person', false);
    if (h.had) cm.personDriver = h.prev ?? null; else delete cm.personDriver;
    run.hooks.cameraSystem?.resetForTeleport?.();
  }
}

/** A small sound on the city's mix (silent when off) */
export function blip(run, kind = 'pock') {
  const a = run.hooks.audio;
  if (!a || !a.enabled || !a.context || a.context.state !== 'running' || !a.mix) return;
  const ctx = a.context, t = ctx.currentTime, g = ctx.createGain();
  g.connect(a.mix);
  if (kind === 'scrape' || kind === 'thud' || kind === 'hiss') {
    const n = Math.floor(ctx.sampleRate * (kind === 'hiss' ? 0.5 : 0.22)), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = kind === 'thud' ? 'lowpass' : 'highpass'; f.frequency.value = kind === 'thud' ? 500 : 3000;
    g.gain.value = kind === 'thud' ? 0.8 : 0.25;
    src.connect(f).connect(g); src.start(t);
    return;
  }
  if (kind === 'honk') {
    for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.28); }
    g.gain.setValueAtTime(0.09, t); g.gain.setValueAtTime(0.0001, t + 0.28);
    return;
  }
  const o = ctx.createOscillator(); o.type = kind === 'good' ? 'triangle' : 'sine';
  o.frequency.setValueAtTime(kind === 'good' ? 880 : kind === 'bad' ? 180 : 520, t);
  if (kind === 'good') o.frequency.setValueAtTime(1320, t + 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'good' ? 0.22 : 0.09));
  o.connect(g); o.start(t); o.stop(t + 0.25);
}

export const SUITS = ['#d6322a', '#1c76e0', '#f0a020', '#2aa66a', '#8a3fc7', '#f2f2f2', '#14213d', '#e86aa6', '#00a3a3', '#b4531f'];
const _col = new THREE.Color();

// The guests on skis: the figure of the pistes (js/mission-people.js bakeFigure, as js/winter-sports.js has it), frozen
// upright on its skis with the poles in its hands. Two geometries, so that one colour an instance is enough: the suit
// (white, dyed by the instance: the jacket, the trousers in a darker tone of it) and everything that keeps its colour.
const GUEST_POSE = { ...POSES.ski, hip: [0, 0.89, -0.05], hipR: [0.2, 0, 0], spine: [0.12, 0, 0], head: [-0.16, 0, 0] };
const GUEST_ROLES = [0xffffff, 0x5c5c5c, 0xe9e6df, 0xd9a583, 0x1b1c20, 0x9a9da3, 0xf08a22]; // (jacket, trousers, helmet and skis, skin, dark, metal, lens)
const guests = new Map();
export function skierGeometries(pose = GUEST_POSE) {
  if (!guests.has(pose)) {
    const f = bakeFigure('rider', pose, { kinds: ['skis', 'poles'], detail: QUALITY.mobile ? 0 : 1, low: true }), c = new THREE.Color();
    guests.set(pose, [[0, 1], [2, 3, 4, 5, 6]].map((roles) => {
      const position = [], normal = [], color = [];
      for (let i = 0; i < f.count; i++) {
        if (!roles.includes(f.role[i])) continue;
        position.push(f.position[i * 3], f.position[i * 3 + 1], f.position[i * 3 + 2]);
        normal.push(f.normal[i * 3], f.normal[i * 3 + 1], f.normal[i * 3 + 2]);
        c.setHex(GUEST_ROLES[f.role[i]]);
        color.push(c.r, c.g, c.b);
      }
      return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color) };
    }));
  }
  const [suit, gear] = guests.get(pose).map((part) => {
    const g = new THREE.BufferGeometry();
    for (const [name, data] of Object.entries(part)) g.setAttribute(name, new THREE.BufferAttribute(data, 3));
    return g;
  });
  return { suit, gear };
}
// (the helmet's shell and the boots' cuffs are open surfaces)
export const guestMat = () => Object.assign(litMat(), { side: THREE.DoubleSide });

// =====================================================================================================================
// 1. The waxing bench
// =====================================================================================================================
const WW = 640, WH = 430;
const SKI_X0 = 48, SKI_X1 = 592, SKI_Y = [190, 262], SKI_H = 34, SWATCH_Y = 356;
const canvasPoint = (canvas, e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * WW, y: ((e.clientY - r.top) / r.height) * WH }; };
// (a phone shows the bench at 0.6 of its size: its letters are drawn as much larger, the waxes tall enough for a thumb)
let big = 1;
const font = (weight, px) => `${weight} ${Math.round(px * big)}px Inter, sans-serif`;
const swatchRect = (i) => ({ x: 34 + i * 118 - (big > 1.3 ? 6 : 0), y: SWATCH_Y - (big > 1.3 ? 6 : 0), w: big > 1.3 ? 112 : 102, h: big > 1.3 ? 76 : 56 });

const WAX_FEATURE = {
  // (js/missions.js hides the game's own controls while this is true: at the wax bench; the walk to the shop keeps them)
  ownControls: (run) => !!run.wx?.open,
  setup(run) {
    addStyle();
    const game = el('div', 'rs-game');
    game.hidden = true;
    const box_ = el('div', 'rs-game-box');
    const canvas = el('canvas');
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    canvas.width = Math.round(WW * dpr); canvas.height = Math.round(WH * dpr);
    const roomH = (globalThis.innerHeight || WH) - ((globalThis.innerHeight || WH) <= 500 ? 48 : 200); // (a phone on its side: the bench takes the whole height)
    const wide = Math.max(240, Math.min(WW, (globalThis.innerWidth || WW) - 20, roomH * (WW / WH)));
    big = wide < 0.7 * WW ? 1.55 : wide < 0.95 * WW ? 1.2 : 1;
    canvas.style.width = `${wide}px`;
    canvas.style.aspectRatio = `${WW} / ${WH}`;
    const c = canvas.getContext('2d');
    c.scale(dpr, dpr);
    const info = el('div', 'panel hud-panel rs-info'), score = el('strong'), says = el('span');
    info.append(score, says);
    box_.append(info, canvas);
    game.append(box_);
    document.body.append(game);
    run.cleanups.push(() => game.remove());
    run.wx = { game, canvas, c, score, says, open: false, finger: null, keys: { left: false, right: false }, pop: null, sel: null };
    run.listen(canvas, 'pointerdown', (e) => {
      e.preventDefault();
      const p = canvasPoint(canvas, e), b = run.state.bench;
      if (!b || run.phase !== 'running') return;
      if (b.pair.stage === 'wax') {
        WAXES.forEach((w, i) => { const r = swatchRect(i); if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) WAX_FEATURE.pick(run, w.id); });
        return;
      }
      canvas.setPointerCapture?.(e.pointerId);
      run.wx.finger = clamp((p.x - SKI_X0) / (SKI_X1 - SKI_X0), 0, 1);
    });
    run.listen(canvas, 'pointermove', (e) => { if (run.wx.finger != null) { const p = canvasPoint(canvas, e); run.wx.finger = clamp((p.x - SKI_X0) / (SKI_X1 - SKI_X0), 0, 1); } });
    for (const ev of ['pointerup', 'pointercancel']) run.listen(canvas, ev, () => { run.wx.finger = null; });
    run.listen(window, 'keyup', (e) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') run.wx.keys.right = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') run.wx.keys.left = false;
    }, { capture: true });
    // the bench in the register (js/actions.js), for the gamepad: at the board the d-pad walks along the waxes (a ring
    // round the one in hand) and A takes it; at the skis the d-pad moves the tool. The keys themselves are key() below's
    const stage = () => (run.wx?.open && run.phase === 'running' ? run.state.bench?.pair.stage : null);
    const atBoard = () => stage() === 'wax', atSkis = () => !!stage() && stage() !== 'wax';
    const along = (step) => { run.wx.sel = clamp((run.wx.sel ?? (step > 0 ? -1 : WAXES.length)) + step, 0, WAXES.length - 1); };
    run.actions([
      { kind: 'hint', kbd: ['1-5'], label: 'pick the wax', when: atBoard },
      { id: 'wax-prev', label: 'Previous wax', keys: ['ArrowLeft'], keyboard: false, pad: 'left', touch: false, hint: false, when: atBoard, run: () => along(-1) },
      { id: 'wax-next', label: 'Next wax', keys: ['ArrowRight'], keyboard: false, pad: 'right', touch: false, hint: false, when: atBoard, run: () => along(1) },
      { id: 'wax-take', label: 'Take this wax', keys: ['Enter'], keyboard: false, pad: 'a', touch: false, hint: false, when: () => atBoard() && run.wx.sel != null, run: () => WAX_FEATURE.pick(run, WAXES[run.wx.sel].id) },
      { kind: 'hint', kbd: ['←', '→'], label: 'move the tool', when: atSkis },
      { id: 'wax-back', kind: 'hold', label: 'Tool back', keys: ['ArrowLeft'], keyboard: false, pad: 'left', touch: false, hint: false, when: atSkis, run: (on) => { run.wx.keys.left = on; } },
      { id: 'wax-on', kind: 'hold', label: 'Tool on', keys: ['ArrowRight'], keyboard: false, pad: 'right', touch: false, hint: false, when: atSkis, run: (on) => { run.wx.keys.right = on; } }
    ]);
  },
  reset(run) {
    const wx = run.wx;
    wx.open = false; wx.game.hidden = true; wx.finger = null; wx.keys.left = wx.keys.right = false; wx.pop = null; wx.sel = null;
    run.state.bench = null;
    holdPlayer(run, false);
  },
  teardown(run) { run.wx.game.hidden = true; holdPlayer(run, false); },
  pick(run, id) {
    const b = run.state.bench;
    if (b && waxPick(b, id)) blip(run, 'pock');
  },
  key(run, e) {
    const wx = run.wx;
    if (!wx.open || run.phase === 'intro') return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[e.code];
    if (n !== undefined) { swallow(e); if (!e.repeat && run.phase === 'running') WAX_FEATURE.pick(run, WAXES[n].id); return; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { swallow(e); wx.keys.right = true; }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { swallow(e); wx.keys.left = true; }
  },
  update(run, ctx, dt) {
    const wx = run.wx;
    if (!wx.open && run.def.objectives[run.index]?.id === 'bench' && live(run)) {
      wx.open = true; wx.game.hidden = false; run.state.bench = createWaxBench(5);
      holdPlayer(run, true);
    }
    const b = run.state.bench;
    if (!wx.open || !b || run.phase !== 'running') return;
    const push = (wx.keys.right ? 1 : 0) - (wx.keys.left ? 1 : 0);
    waxStep(b, { u: wx.finger, push }, Math.min(dt, 0.05));
    for (const e of b.events) {
      if (e.kind === 'burn') blip(run, 'hiss');
      else if (e.kind === 'scrape' || e.kind === 'brush') blip(run, 'scrape');
      else if (e.kind === 'pair') { wx.pop = { text: waxPairText(b.last), good: e.points >= 70, t: 1.8 }; blip(run, e.points >= 70 ? 'good' : 'bad'); } else if (e.kind === 'wax-wrong') wx.pop = { text: waxWrongText(e.off, waxFor(b.pair.temp).name), good: false, t: 1.6 };
    }
    b.events.length = 0;
    if (wx.pop) { wx.pop.t -= dt; if (wx.pop.t <= 0) wx.pop = null; }
  },
  after(run) {
    const wx = run.wx, b = run.state.bench;
    if (run.phase === 'done' && wx.open) { wx.open = false; wx.game.hidden = true; holdPlayer(run, false); }
    if (!wx.open || !b) return;
    drawBench(wx.c, wx, b);
    const left = Math.max(0, Math.ceil(WAX.length - b.t));
    const stage = (document.body.classList.contains('touch-enabled') ? STAGE_TOUCH : STAGE)[b.pair.stage] || '';
    setText(wx.score, String(b.score)); setText(wx.says, ` ${t(waxCardText(b, left, stage))}`);
  }
};

const STAGE = { wax: 'read the board, pick the wax (1-5 or tap)', iron: 'drag the iron, or hold → and keep it in the band', scrape: 'scrape, tip to tail: drag, or hold →', brush: 'brush, tip to tail: drag, or hold →' };
const STAGE_TOUCH = { wax: msg('read the board, tap the wax', 'Tafel lesen, Wachs antippen'), iron: msg('drag the iron and keep it in the band', 'zieh das Eisen und bleib im Band'), scrape: msg('scrape: drag from tip to tail', 'abziehen: von der Spitze zum Ende ziehen'), brush: msg('brush: drag from tip to tail', 'bürsten: von der Spitze zum Ende ziehen') };

function drawSki(c, y, cells, p, active, wax) {
  const w = SKI_X1 - SKI_X0, cw = w / cells.length, waxCol = wax ? WAXES.find((v) => v.id === wax)?.colour : null;
  // the base: black P-tex, a tip that bends up
  c.fillStyle = '#17191d';
  c.beginPath();
  c.moveTo(SKI_X0, y + SKI_H / 2); c.quadraticCurveTo(SKI_X0 + 4, y, SKI_X0 + 30, y); c.lineTo(SKI_X1, y); c.lineTo(SKI_X1, y + SKI_H); c.lineTo(SKI_X0 + 30, y + SKI_H); c.quadraticCurveTo(SKI_X0 + 4, y + SKI_H, SKI_X0, y + SKI_H / 2);
  c.fill();
  cells.forEach((cell, i) => {
    const x = SKI_X0 + i * cw;
    if (cell.burnt) { c.fillStyle = '#5a2c0e'; c.fillRect(x, y + 2, cw + 0.5, SKI_H - 4); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + 4, y + 6, cw - 8, SKI_H - 12); }
    else if (cell.melted && waxCol) {
      c.fillStyle = waxCol; c.globalAlpha = p.stage === 'iron' ? 0.95 : p.stage === 'scrape' ? 0.25 + 0.7 * p.excess : 0.25;
      c.fillRect(x, y + 3, cw + 0.5, SKI_H - 6); c.globalAlpha = 1;
    } else if (waxCol && cell.heat > 0.3) { c.fillStyle = waxCol; c.globalAlpha = 0.25 + clamp(cell.heat, 0, 1) * 0.4; c.fillRect(x, y + 6, cw + 0.5, SKI_H - 12); c.globalAlpha = 1; }
  });
  if (p.stage === 'brush' && p.shine > 0) { c.fillStyle = `rgba(255,255,255,${p.shine * 0.25})`; c.fillRect(SKI_X0 + 12, y + 3, w - 12, SKI_H - 6); }
  c.fillStyle = active ? '#ffc21a' : 'rgba(255,255,255,.4)'; c.font = font(700, 11); c.textAlign = 'left';
  c.fillText(t('tip'), big > 1 ? 4 : SKI_X0 - 28, big > 1 ? y - 4 : y + SKI_H / 2 + 4);
}

function drawBench(c, wx, b) {
  const p = b.pair;
  // the workshop: pegboard behind, the bench
  c.fillStyle = '#3c3a38'; c.fillRect(0, 0, WW, WH);
  c.fillStyle = '#4a4744'; for (let x = 12; x < WW; x += 24) for (let y = 12; y < 164; y += 24) { c.beginPath(); c.arc(x, y, 1.6, 0, 6.3); c.fill(); }
  const wood = c.createLinearGradient(0, 168, 0, WH); wood.addColorStop(0, '#8d6238'); wood.addColorStop(1, '#5e3f22');
  c.fillStyle = wood; c.fillRect(0, 168, WW, WH - 168);
  // the board: the snow's temperature
  c.fillStyle = '#10261b'; c.beginPath(); c.roundRect(20, 14, 208, 136, 10); c.fill();
  c.strokeStyle = '#7a5a34'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#d9efe2'; c.textAlign = 'center'; c.font = font(700, 13); c.fillText(`Loipe ${p.loipe}`, 124, 40);
  c.fillText(t('snow temperature'), 124, 60);
  c.font = '750 56px Inter, sans-serif'; c.fillStyle = '#fff'; c.fillText(`${p.temp > 0 ? '+' : p.temp < 0 ? '−' : ''}${Math.abs(p.temp)}°`, 124, 120);
  // the wax chart on the wall
  WAXES.forEach((w, i) => {
    const y = 18 + i * 27;
    c.fillStyle = w.colour; c.beginPath(); c.roundRect(244, y, 36, 22, 5); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = font(700, 13);
    c.fillText(`${t(w.name)}  ${i === 0 ? `${t('above')} ${w.to}°` : i === WAXES.length - 1 ? `${t('below')} ${w.from}°` : `${w.from}° ${t('to')} ${w.to}°`}`, 288, y + 16);
  });
  // the customer
  c.fillStyle = '#ffe9b0'; c.textAlign = 'right'; c.font = font(750, 15); c.fillText(p.customer, WW - 20, 40);
  c.font = font(600, 12); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText(`${t('pair no.')} ${p.id}`, WW - 20, 58);
  const stage = ['wax', 'iron', 'scrape', 'brush'];
  stage.forEach((s, i) => {
    const on = s === p.stage, done = stage.indexOf(p.stage) > i;
    c.fillStyle = on ? '#ffc21a' : done ? '#5ee08f' : 'rgba(255,255,255,.35)';
    c.fillText(t(s[0].toUpperCase() + s.slice(1)), WW - 20, 84 + i * (big > 1 ? 21 : 18));
  });
  // the skis
  p.skis.forEach((cells, i) => drawSki(c, SKI_Y[i], cells, p, p.stage === 'iron' ? p.ski === i : true, p.wax));
  const toolX = SKI_X0 + p.u * (SKI_X1 - SKI_X0);
  if (p.stage === 'iron') {
    // the iron on the ski in hand
    const y = SKI_Y[p.ski] + SKI_H / 2;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(toolX - 36, y - 18, 78, 42, 12); c.fill();
    const heat = ironHeat(b.t);
    c.fillStyle = heat > 1.1 ? '#d84a2a' : '#c9ccd1'; c.beginPath(); c.roundRect(toolX - 40, y - 22, 80, 44, 10); c.fill();
    c.fillStyle = '#26282c'; c.beginPath(); c.roundRect(toolX - 26, y - 8, 52, 16, 6); c.fill();
    // the pace: the band that melts and does not burn, the iron's speed on it
    const [lo, hi] = ironBand(heat), S = (v) => 150 + clamp(v / 0.9, 0, 1) * 340;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(140, 366, 360, 26, 8); c.fill();
    c.fillStyle = 'rgba(255,90,60,.8)'; c.fillRect(150, 372, S(lo) - 150, 14);
    c.fillStyle = 'rgba(120,235,120,.9)'; c.fillRect(S(lo), 372, S(hi) - S(lo), 14);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(S(hi), 372, 490 - S(hi), 14);
    c.fillStyle = '#fff'; c.fillRect(S(Math.abs(p.v)) - 2, 368, 4, 22);
    c.font = font(700, 12); c.textAlign = 'center';
    c.fillText(t('too slow: burns'), big > 1 ? 190 : 212, 408 + 6 * (big - 1)); if (big === 1) c.fillText(t('even'), (S(lo) + S(hi)) / 2, 408); c.fillText(t('too fast: no melt'), big > 1 ? 470 : 440, 408 + 6 * (big - 1));
    c.textAlign = 'left'; c.fillText(`${t('iron')} ${Math.round(110 + (heat - 0.85) * 120)}°`, 20, big > 1.3 ? 350 : 384);
    const pct = Math.round((skiMelted(p.skis[p.ski])) * 100);
    c.fillText(`${t('ski')} ${p.ski + 1}/2 · ${pct}%`, big > 1.3 ? 490 : 512, big > 1.3 ? 350 : 384);
  } else if (p.stage === 'scrape' || p.stage === 'brush') {
    const yTop = SKI_Y[0] - 16, yBot = SKI_Y[1] + SKI_H + 16;
    if (p.stage === 'scrape') { c.fillStyle = 'rgba(180,220,255,.85)'; c.beginPath(); c.roundRect(toolX - 9, yTop, 18, yBot - yTop, 4); c.fill(); }
    else {
      c.fillStyle = '#7a4c28'; c.beginPath(); c.roundRect(toolX - 16, yTop, 32, yBot - yTop, 6); c.fill();
      c.fillStyle = 'rgba(240,220,180,.9)'; for (let y = yTop + 4; y < yBot - 4; y += 7) c.fillRect(toolX - 12, y, 24, 2);
    }
    c.fillStyle = '#fff'; c.font = font(700, 14); c.textAlign = 'center';
    const n = p.stage === 'scrape' ? `${Math.round((1 - p.excess) * 100)}% ${t('of the wax off')}` : `${Math.round(p.shine * 100)}% ${t('brushed')}`;
    c.fillText(`${t(p.stage === 'scrape' ? 'Scrape' : 'Brush')} ${t('tip → tail')} · ${n}`, WW / 2, 390);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(SKI_X0, 402, SKI_X1 - SKI_X0, 6);
    c.fillStyle = '#5ee08f'; c.fillRect(SKI_X0, 402, (SKI_X1 - SKI_X0) * clamp(p.pass, 0, 1), 6);
  } else {
    // the waxes: five bars to pick from
    WAXES.forEach((w, i) => {
      const r = swatchRect(i);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(r.x + 3, r.y + 4, r.w, r.h, 9); c.fill();
      c.fillStyle = w.colour; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 9); c.fill();
      c.fillStyle = i === 0 ? '#222' : '#fff'; c.font = font(750, 15); c.textAlign = 'center';
      c.fillText(big > 1.3 ? t(w.name) : `${i + 1} ${t(w.name)}`, r.x + r.w / 2, r.y + r.h / 2 + 6);
      if (wx.sel === i) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12); c.stroke(); } // (the gamepad's wax in hand)
    });
    c.fillStyle = '#fff'; c.font = font(700, 14); c.textAlign = 'center';
    c.fillText(t('Which wax for this snow?'), WW / 2, big > 1.3 ? 335 : 342);
  }
  if (wx.pop) {
    const text = t(wx.pop.text); // (the outline too: it was the English under the German)
    c.font = font(750, 24); c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(text, WW / 2, 178);
    c.fillStyle = wx.pop.good ? '#ffc21a' : '#ff7a6b'; c.fillText(text, WW / 2, 178);
  }
}

// =====================================================================================================================
// 3. The parking marshal
// =====================================================================================================================
const MAX_CARS = 34, MAX_ARROWS = 40;
const CAR_COLOURS = [0x16191e, 0xf0f3f7, 0xbec6cf, 0x52575e, 0x1d3b6c, 0x6e1f24, 0x28382e, 0x8a8f96, 0xb5121b, 0x0f5d8c];
const ZONE_COLOUR = { left: '#39d0ff', straight: '#7dff7d', right: '#ffb347' };

function carMesh(kind, run) {
  const geo = buildCarGeometry(BODY_SPECS[kind], true);
  geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARS * 3), 3));
  geo.setAttribute('carState', new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARS * 4), 4));
  const mesh = new THREE.InstancedMesh(geo, createLoftedCarMaterial(BODY_SPECS[kind]), MAX_CARS);
  mesh.count = 0;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  run.group.add(run.storage(mesh));
  return mesh;
}

const MARSHAL_FEATURE = {
  // (js/missions.js hides the game's own controls while this is true: directing the cars (the arrows are the signals); the walk there keeps them)
  ownControls: (run) => !!run.pm?.open,
  setup(run) {
    addStyle();
    const hud = missionPanel(run, { mult: false, stats: [{ id: 'left', label: 'Time', unit: 's' }, { id: 'good', label: msg('good', 'gut') }, { id: 'crooked', label: msg('crooked', 'schräg') }], road: 1, hidden: true });
    const signs = choiceCards(run, { onPick: (what) => MARSHAL_FEATURE.gesture(run, what) });
    signs.root.classList.add('rs-signs');
    // the four signals in the register (js/actions.js): the gamepad's d-pad, A for the stop; the keys themselves are
    // key() below's, the touch screens tap the pad
    const open = () => !!run.pm?.open;
    run.actions([['left', 'Wave left', 'ArrowLeft', 'left'], ['straight', 'Wave straight on', 'ArrowUp', 'up'], ['right', 'Wave right', 'ArrowRight', 'right'], ['stop', 'Stop the car', 'ArrowDown', 'a']]
      .map(([what, label, key, slot]) => ({ id: `marshal-${what}`, label, keys: [key], keyboard: false, pad: slot, touch: false, when: open, run: () => MARSHAL_FEATURE.gesture(run, what) })));
    // the green arrows over the free bays
    const arrowGeo = paint(new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI), '#ffffff');
    const arrows = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicNodeMaterial({ vertexColors: true }), MAX_ARROWS);
    arrows.count = 0; arrows.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < MAX_ARROWS; i++) arrows.setColorAt(i, c.set('#ffffff'));
    run.group.add(run.storage(arrows));
    // the pointer over the car in hand
    const tag = new THREE.Mesh(paint(new THREE.ConeGeometry(0.5, 1.0, 4).rotateX(Math.PI), '#ffe14f'), new THREE.MeshBasicNodeMaterial({ vertexColors: true }));
    tag.visible = false;
    run.group.add(tag);
    // the skiers crossing at the marshal's feet: two instanced meshes as at the lift
    const { suit, gear } = skierGeometries();
    const suitMesh = new THREE.InstancedMesh(suit, guestMat(), 6), gearMesh = new THREE.InstancedMesh(gear, guestMat(), 6);
    for (let i = 0; i < 6; i++) suitMesh.setColorAt(i, c.set(SUITS[(i * 3 + 1) % SUITS.length]));
    for (const m of [suitMesh, gearMesh]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; run.group.add(run.storage(m)); }
    const worker = buildWorker(run, 'marshal', QUALITY.newFigures ? chosenFigure() : 'f02');
    run.pm = { hud, signs, arrows, tag, suitMesh, gearMesh, worker, open: false, zones: null, sedan: null, suv: null, colours: new Map(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), pose: {} };
  },
  reset(run) {
    const pm = run.pm;
    pm.open = false; pm.hud.root.hidden = true; pm.signs.hide(); placeWorker(pm.worker, false); pm.tag.visible = false;
    pm.arrows.count = pm.suitMesh.count = pm.gearMesh.count = 0;
    if (pm.sedan) pm.sedan.count = pm.suv.count = 0;
    pm.colours.clear();
    run.state.game = null;
    holdPlayer(run, false);
  },
  teardown(run) { holdPlayer(run, false); },
  open(run) {
    const pm = run.pm;
    pm.open = true;
    pm.sedan ||= carMesh('sedan', run);
    pm.suv ||= carMesh('suv', run);
    const zones = marshalZones(lotBays(MARSHAL.lot));
    run.state.game = createMarshal(zones, 9);
    holdPlayer(run, true);
    const F = MARSHAL.frame;
    const wx = F.x - F.dz * MARSHAL.marshalLat, wz = F.z + F.dx * MARSHAL.marshalLat;
    placeWorker(pm.worker, true, wx, wz, MARSHAL.heading + Math.PI); // (facing the cars)
    pm.hud.root.hidden = false;
  },
  gesture(run, what) {
    const g = run.state.game;
    if (!g || run.phase !== 'running' || g.done) return;
    marshalGesture(g, what);
    const w = run.pm.worker;
    // (the figure faces the cars: the car's left is the figure's right)
    w.gest = what === 'left' ? 'right' : what === 'right' ? 'left' : what; w.gestT = what === 'stop' ? 1.4 : 0.9;
  },
  key(run, e) {
    if (!run.pm.open || run.phase === 'intro') return;
    const what = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'straight', KeyW: 'straight', ArrowDown: 'stop', KeyS: 'stop', Space: 'stop' }[e.code];
    if (what) { swallow(e); if (!e.repeat) MARSHAL_FEATURE.gesture(run, what); }
  },
  events(run, g) {
    const H = run.pm.hud;
    for (const e of g.events) {
      if (e.kind === 'good') { H.flash('Parked +100', 'ok'); blip(run, 'good'); }
      else if (e.kind === 'crooked') { H.flash('Crooked +40', 'bad'); blip(run, 'pock'); }
      else if (e.kind === 'blocker') { H.flash('Blocking the aisle! −80', 'bad'); blip(run, 'honk'); }
      else if (e.kind === 'close') { H.flash('Mind the skiers! −40', 'bad'); blip(run, 'honk'); }
      else if (e.kind === 'late') { H.flash('Too late: he\'ll park crooked', 'bad'); }
      else if (e.kind === 'full') { H.flash('Nothing free there!', 'bad'); blip(run, 'bad'); }
      else if (e.kind === 'guess') { H.flash('No sign from you: he does as he likes', 'bad'); }
      else if (e.kind === 'cross-warn') { H.flash('Skiers about to cross!', 'gold'); }
      else if (e.kind === 'sent') blip(run, 'pock');
    }
    g.events.length = 0;
  },
  update(run, ctx, dt) {
    const pm = run.pm;
    if (!pm.open && run.def.objectives[run.index]?.id === 'marshal' && live(run)) MARSHAL_FEATURE.open(run);
    const g = run.state.game;
    if (!g || run.phase !== 'running') return;
    marshalStep(g, Math.min(dt, 0.1));
    MARSHAL_FEATURE.events(run, g);
  },
  after(run, ctx, dt) {
    const pm = run.pm, g = run.state.game;
    if (run.phase === 'done') { pm.hud.root.hidden = true; pm.signs.hide(); }
    pm.worker.eye = pm.tag.visible ? pm.tag.position : null; // (the car whose turn it is)
    poseWorker(pm.worker, dt);
    if (!pm.open || !g) return;
    const { m, q, e, p, s, pose } = pm;
    const F = MARSHAL.frame, D = { x: F.dx, z: F.dz }, R = { x: -F.dz, z: F.dx };
    // --- the cars ---
    const counts = { sedan: 0, suv: 0 };
    for (const c of g.cars) {
      const kind = c.suv ? 'suv' : 'sedan', mesh = pm[kind], i = counts[kind]++;
      if (i >= MAX_CARS) continue;
      marshalCarPose(c, F, pose);
      const spec = BODY_SPECS[kind], half = (spec.zFront - spec.zRear) / 2;
      const ux = Math.sin(pose.yaw), uz = Math.cos(pose.yaw), sx = -uz, sz = ux;
      const yf = groundHeight(pose.x + ux * half, pose.z + uz * half), yb = groundHeight(pose.x - ux * half, pose.z - uz * half);
      const yl = groundHeight(pose.x - sx * 0.85, pose.z - sz * 0.85), yr = groundHeight(pose.x + sx * 0.85, pose.z + sz * 0.85);
      e.set(-Math.atan2(yf - yb, 2 * half), pose.yaw, Math.atan2(yr - yl, 1.7));
      q.setFromEuler(e); s.set(1, 1, 1);
      m.compose(p.set(pose.x, (yf + yb) / 2 + 0.08, pose.z), q, s);
      mesh.setMatrixAt(i, m);
      const col = _col.setHex(CAR_COLOURS[c.paint % CAR_COLOURS.length]);
      const paintAttr = mesh.geometry.attributes.paintColor, state = mesh.geometry.attributes.carState;
      paintAttr.setXYZ(i, col.r, col.g, col.b);
      // the brake lamps while it stands in the way
      const braking = c.phase !== 'parked' && c.v < 1 ? 1 : 0;
      const turn = c.phase === 'aisle' && c.bay ? Math.sign(c.bay.lat) : 0;
      state.setXYZW(i, braking, turn < 0 ? 1 : 0, turn > 0 ? 1 : 0, 0);
    }
    for (const kind of ['sedan', 'suv']) {
      const mesh = pm[kind];
      mesh.count = Math.min(MAX_CARS, counts[kind]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.paintColor.needsUpdate = true;
      mesh.geometry.attributes.carState.needsUpdate = true;
    }
    // --- the arrows over the free bays ---
    let n = 0;
    const bob = Math.sin(g.t * 3) * 0.12;
    for (const z of ZONES) {
      for (const b of g.zones[z]) {
        if (b.taken || n >= MAX_ARROWS) continue;
        s.set(1, 1, 1);
        m.compose(p.set(b.x, groundHeight(b.x, b.z) + 2.3 + bob, b.z), q.identity(), s);
        pm.arrows.setMatrixAt(n, m);
        pm.arrows.setColorAt(n, _col.set(ZONE_COLOUR[z]));
        n++;
      }
    }
    pm.arrows.count = n;
    pm.arrows.instanceMatrix.needsUpdate = true;
    if (pm.arrows.instanceColor) pm.arrows.instanceColor.needsUpdate = true;
    // --- the car in hand ---
    const active = marshalActive(g);
    pm.tag.visible = !!active;
    if (active) {
      marshalCarPose(active, F, pose);
      pm.tag.position.set(pose.x, groundHeight(pose.x, pose.z) + 2.5 + bob, pose.z);
    }
    // --- the skiers crossing ---
    const X = g.cross;
    let k = 0;
    if (X.state === 'on') {
      const f = 1 - X.t / MARSHAL.cross.time;
      for (let i = 0; i < 4; i++) {
        const lat = -9 + 18 * f + (i - 1.5) * 1.3, a = MARSHAL.cross.at + (i % 2) * 0.9;
        const x = F.x + D.x * a + R.x * lat, z = F.z + D.z * a + R.z * lat;
        e.set(0, MARSHAL.heading - Math.PI / 2, Math.sin(g.t * 7 + i) * 0.05);
        q.setFromEuler(e); s.set(1, 1, 1);
        m.compose(p.set(x, groundHeight(x, z) + 0.04, z), q, s);
        pm.suitMesh.setMatrixAt(k, m); pm.gearMesh.setMatrixAt(k, m);
        k++;
      }
    }
    pm.suitMesh.count = pm.gearMesh.count = k;
    pm.suitMesh.instanceMatrix.needsUpdate = pm.gearMesh.instanceMatrix.needsUpdate = true;
    // --- the view: high behind the line, looking the way the cars go ---
    const cam = ctx.camera, gy = groundHeight(F.x, F.z);
    cam.position.set(F.x - D.x * 19, gy + 12.5, F.z - D.z * 19);
    cam.up.set(0, 1, 0);
    cam.lookAt(F.x + D.x * 14, gy + 0.5, F.z + D.z * 14);
    cam.updateMatrixWorld();
    // --- the HUD ---
    if (!live(run)) return;
    const free = (z) => msg('{n} free', '{n} frei', { n: zoneFree(g.zones[z]) }), busy = X.state !== 'idle';
    const hand = marshalHandText(active?.held ? Math.ceil(MARSHAL.patience - active.waited) : null, active && !active.held ? Math.max(0, Math.round(-active.a)) : null);
    pm.hud.update(dt, { points: Math.max(0, g.score), stats: { left: String(Math.max(0, Math.ceil(MARSHAL.length - g.t))), good: String(g.good), crooked: { text: String(g.crooked), tone: g.blockers ? 'bad' : '' } }, road: [{ sign: active ? '▲' : '–', tone: active?.held ? 'bad' : active ? 'gold' : 'info', text: hand }] });
    pm.signs.show({ items: [['left', '← Left'], ['straight', '↑ Straight'], ['right', 'Right →']].map(([id, label]) => ({ id, label, sub: free(id) })).concat({ id: 'stop', label: 'Stop', state: busy ? 'on' : '' }) });
  }
};

export const RESORT_FEATURES = { waxBench: WAX_FEATURE, parkingMarshal: MARSHAL_FEATURE };
