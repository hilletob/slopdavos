import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { surfaceHeight } from './terrain.js';
import { logoIndex, logoFor, logoImage, drawLogo } from './logos.js';
import { t as tr } from './i18n.js'; // (tr: the games below keep their `t` for times and the tennis state)
import {
  BREWERY, BEER, BEERS, BEER_STOPS, BEER_CRATES, beerStep, beerCareStep, cratesGone,
  COURT, TENNIS, createTennis, stepTennis, swingQuality, nextBounce,
  KIRCHNER, KIRCHNER_PALETTE, kirchnerIndex, nearestPalette, gridMode, templateEdges, scorePainting
} from './missions-data-local.js';
import { Cast, Poser, ease, fewer, turnTowards, waveElbow, waveTarget } from './mission-people.js';
import { CRATE, GATE_FACING, GATE_MIDDLE, atGate, breweryMaterial, brewhouse, crateGeometry, setBreweryGate } from './craft-beer-brewery.js';
import { particles } from './missions-kit.js';
import { el } from './dom.js';
import { sponsorBoards } from './sponsor-boards.js';
import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';

// js/missions-local.js
// The runtime of the eight missions at real places of Davos (js/missions-data-local.js has their definitions and the
// games' pure logic): js/missions.js merges LOCAL_FEATURES into its features, a mission asks for one by def.features.
//  - beerVan: the brewery's gate rolling up on the brewhouse (js/craft-beer-brewery.js), the crates (a roof rack on the VW
//    T3, a stack in the gate, those in the player's arms, its hands on the handles), the brewer and the landlords, the
//    bottles breaking; the logic in js/missions-data-local.js beerStep and beerCareStep.
//  - kirchner: a mini game on a canvas over the view (the walker waits meanwhile); the Kirchner
//    easel takes the view from the renderer for its template.
//  - tennis / waterslide: a small stage of their own high above the door (the court in the Färbi hall; the slide's
//    tube), unlit materials with the shading baked into vertex colours, built when entered and disposed with the run.
// Everything is built on demand and disposed with the run (the phone keeps nothing it does not need). The games run on
// the mission's frame time (dt), never on a clock of their own.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LIFT = 420; // m: the stages float this high above their door
const workGround = (_owner, x, z) => surfaceHeight(x, z);
const live = (run) => run.phase === 'running' || run.phase === 'ready';
const isTouch = () => document.body.classList.contains('touch-enabled') || matchMedia('(pointer: coarse)').matches;

// --- Styles -------------------------------------------------------------------------------------------------------------
const STYLE = `
.lm-hud{position:fixed;left:50%;bottom:var(--keybar-clear,54px);transform:translateX(-50%);z-index:40;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#fff;width:min(620px,calc(100vw - 20px))}
.lm-hud[hidden],.lm-game[hidden],.lm-pad[hidden]{display:none!important}
.lm-card{background:rgba(10,12,20,.78);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:8px 12px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:13px;font-variant-numeric:tabular-nums;text-align:center}
.lm-card b{font-size:18px}
.lm-pop{font:900 26px Inter,system-ui,sans-serif;color:#ffe14f;text-shadow:0 2px 14px rgba(0,0,0,.6);min-height:32px;transition:transform .1s}
.lm-pop.bad{color:#ff6b6b}
.lm-game{position:fixed;inset:0;z-index:38;display:flex;align-items:flex-start;justify-content:center;padding-top:196px;box-sizing:border-box;background:rgba(6,8,14,.35);font-family:Inter,system-ui,sans-serif;color:#fff}
.lm-game-box{display:flex;flex-direction:column;gap:8px;align-items:center;max-width:calc(100vw - 16px)}
.lm-game canvas{border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5);touch-action:none;max-width:calc(100vw - 16px);background:#222}
.lm-row{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap}
.lm-btn{pointer-events:auto;border:0;border-radius:999px;padding:12px 22px;font:800 16px Inter,system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#ffb84f,#e0761c);box-shadow:0 6px 18px rgba(224,118,28,.4);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.lm-btn.sec{background:rgba(255,255,255,.14);box-shadow:none;border:1px solid rgba(255,255,255,.25)}
.lm-btn.on,.lm-btn:active{filter:brightness(1.25);transform:scale(.97)}
.lm-pad{position:fixed;right:16px;bottom:120px;z-index:45;display:flex;flex-direction:column;gap:10px;align-items:flex-end;pointer-events:none}
.lm-pad .lm-btn{min-width:84px;min-height:52px}
.lm-swatch{width:38px;height:38px;border-radius:50%;border:3px solid rgba(255,255,255,.3);pointer-events:auto;touch-action:manipulation}
.lm-swatch.on{border-color:#fff;transform:scale(1.12)}
.lm-wind{display:inline-block;transition:transform .2s}
.lm-paint{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;justify-content:center}
.lm-paint-tools{display:flex;flex-direction:column;gap:8px;align-items:center;background:rgba(10,12,20,.8);border-radius:14px;padding:8px}
.lm-paint-wrap{position:relative}
.lm-motif{width:150px;border-radius:8px;display:block;border:2px solid rgba(255,255,255,.3)}
.lm-motif[hidden]{display:none}
.lm-paint-wrap img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.38;image-rendering:pixelated;border-radius:16px}
.lm-paint-wrap img[hidden]{display:none}
.lm-result img{max-width:100%;max-height:30vh;border-radius:10px;display:block;margin:6px auto}
.lm-gallery{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.lm-gallery img{width:72px;height:48px;object-fit:cover;border-radius:6px;opacity:.9}
body.lm-indoor .gta-prompt,body.lm-indoor .touch-use,body.lm-indoor .mission-prompt{display:none!important}
body.lm-nojoy #touch-controls{display:none!important}
body.lm-court .hud-bottom-left,body.lm-court .hud-bottom-right{display:none!important}
body.touch-enabled .lm-hud{bottom:calc(max(12px,env(safe-area-inset-bottom)) + var(--touch-clear,180px))}
body.touch-enabled.lm-nojoy .lm-hud{bottom:8px}
@media (max-width:640px){.lm-paint-tools{flex-direction:row;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 16px);padding:6px}.lm-motif{width:96px}.lm-paint-tools .lm-btn{padding:6px 10px!important;font-size:13px}.lm-swatch{width:30px;height:30px}.lm-pad{right:10px;bottom:150px}.lm-hud{bottom:8px}.lm-game{padding-top:calc(env(safe-area-inset-top,0px) + 168px)}}
@media (max-height:500px){.lm-game{padding-top:calc(env(safe-area-inset-top,0px) + 4px);z-index:46}.lm-game-box{gap:4px}.lm-game .lm-card{padding:3px 10px;font-size:11px}.lm-game .lm-card b{font-size:13px}.lm-game .lm-btn{padding:7px 18px;font-size:14px}.lm-paint{flex-wrap:nowrap}.lm-paint-tools{gap:4px;padding:5px}.lm-motif{width:96px}.lm-swatch{width:28px;height:28px}.lm-paint-tools .lm-btn{padding:4px 9px!important;font-size:12px}}
`;
function addStyle(run) {
  const s = el('style');
  s.textContent = STYLE;
  document.head.append(s);
  run.cleanups.push(() => s.remove());
}

// --- Geometry helpers ---------------------------------------------------------------------------------------------------
/** Paints a geometry in one colour (vertex colours), shaded from above when `bake` (the unlit stages) */
function paint(g, col, bake = false) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.normal, count = g.attributes.position.count, c = new THREE.Color(col), out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = bake ? 0.62 + 0.38 * Math.max(0, n.getY(i)) + 0.12 * Math.max(0, n.getZ(i)) - 0.2 * Math.max(0, -n.getY(i)) : 1;
    out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const merged = (parts) => mergeGeometries(parts);
const litMat = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
const unlitMat = (opts = {}) => new THREE.MeshBasicNodeMaterial({ vertexColors: true, ...opts });
const box = (w, h, d, x, y, z, col, bake = false, rotY = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rotY) g.rotateY(rotY); g.translate(x, y, z); return paint(g, col, bake); };
function meshOf(geometry, material) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = false; return m; }
function disposeTree(root) {
  const materials = new Set(), geometries = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of [].concat(o.material || [])) materials.add(m);
    if (o.isInstancedMesh) o.dispose();
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
}
/** CSS px of the pointer on a canvas laid out at (w × h) CSS px, whatever its displayed size */
function canvasPoint(canvas, e, w, h) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
}

// --- The walker waits (a mini game, a stage): the pedestrian frozen at the door -----------------------------------------
function holdWalker(run, on, { joystick = false } = {}) {
  const cm = run.hooks.controllerManager;
  if (on) {
    if (run._lmHeld) return;
    run._lmHeld = { had: 'personDriver' in cm, prev: cm.personDriver };
    if (!joystick) document.body.classList.add('lm-nojoy'); // (the game's own controls instead)
    cm.personDriver = (dt, m) => { m.entities.person.speed = 0; };
    run.cleanups.push(() => holdWalker(run, false));
  } else if (run._lmHeld) {
    const h = run._lmHeld;
    run._lmHeld = null;
    document.body.classList.remove('lm-nojoy');
    if (h.had) cm.personDriver = h.prev ?? null; else delete cm.personDriver;
  }
}
/** Keys go to the game only (the walker would jump or step on them) */
const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };

// --- A stage high above the door ---------------------------------------------------------------------------------------
class Stage {
  constructor(run, door, build, { joystick = false } = {}) {
    this.run = run;
    this.origin = new THREE.Vector3(door.x, surfaceHeight(door.x, door.z) + LIFT, door.z);
    this.group = new THREE.Group();
    this.group.name = 'MissionStage';
    this.group.position.copy(this.origin);
    run.group.add(this.group);
    build(this.group);
    this.group.updateMatrixWorld(true);
    this.fade = el('div');
    this.fade.style.cssText = 'position:fixed;inset:0;background:#000;z-index:39;pointer-events:none;opacity:1;transition:opacity .5s';
    document.body.append(this.fade);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (this.fade) this.fade.style.opacity = '0'; }));
    document.body.classList.add('lm-indoor');
    holdWalker(run, true, { joystick });
    this.snow = run.scene.getObjectByName('snowfall');
  }
  camera(cam, pos, look, up = null) {
    const o = this.origin;
    cam.position.set(o.x + pos.x, o.y + pos.y, o.z + pos.z);
    if (up) cam.up.copy(up); else cam.up.set(0, 1, 0);
    cam.lookAt(o.x + look.x, o.y + look.y, o.z + look.z);
    cam.updateMatrixWorld();
    if (this.snow) this.snow.visible = false;
  }
  dispose() {
    if (!this.group) return;
    this.group.removeFromParent();
    disposeTree(this.group);
    this.group = null;
    this.fade?.remove(); this.fade = null;
    document.body.classList.remove('lm-indoor', 'lm-nojoy');
    holdWalker(this.run, false);
    const cam = this.run.hooks.cameraSystem?.camera;
    if (cam) cam.up.set(0, 1, 0);
    if (this.snow) this.snow.visible = true;
    this.run.hooks.cameraSystem.resetForTeleport?.();
  }
}

/** A small sound: a click / pock / splash from noise and an oscillator on the city's mix (silent when off) */
function blip(run, kind = 'pock') {
  const a = run.hooks.audio;
  if (!a || !a.enabled || !a.context || a.context.state !== 'running' || !a.mix) return;
  const ctx = a.context, t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(a.mix);
  if (kind === 'splash' || kind === 'scrape' || kind === 'shot') {
    const n = Math.floor(ctx.sampleRate * (kind === 'splash' ? 0.9 : kind === 'shot' ? 0.5 : 0.25));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kind === 'shot' ? 4 : 1.5);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = kind === 'scrape' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'splash' ? 1200 : kind === 'shot' ? 2400 : 2500;
    g.gain.value = kind === 'shot' ? 0.9 : 0.4;
    src.connect(f).connect(g); src.start(t);
    return;
  }
  const o = ctx.createOscillator(); o.type = kind === 'good' ? 'triangle' : 'sine';
  o.frequency.setValueAtTime(kind === 'good' ? 880 : kind === 'bad' ? 180 : 520, t);
  if (kind === 'good') o.frequency.setValueAtTime(1320, t + 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'good' ? 0.22 : 0.09));
  o.connect(g); o.start(t); o.stop(t + 0.25);
}

/** The bottom HUD card with a line and a pop for "+100" */
function bottomHud(run) {
  const hud = el('div', 'lm-hud');
  hud.hidden = true;
  const pop = el('div', 'lm-pop', '');
  const card = el('div', 'lm-card');
  hud.append(pop, card);
  document.body.append(hud);
  run.cleanups.push(() => hud.remove());
  let popT = null;
  return {
    hud, card, pop,
    show(on) { hud.hidden = !on; },
    set(html) { if (card.innerHTML !== html) card.innerHTML = html; },
    flash(text, bad = false) {
      pop.textContent = text; pop.className = `lm-pop${bad ? ' bad' : ''}`; pop.style.transform = 'scale(1.25)';
      clearTimeout(popT); popT = setTimeout(() => { pop.style.transform = ''; }, 120);
      clearTimeout(pop._t); pop._t = setTimeout(() => { pop.textContent = ''; }, 1500);
    }
  };
}
/** Touch buttons at the bottom right: [{ label, down(), up?() }] */
/** A game's lines in the key bar (js/actions.js, kind 'hint'): [[['Space'], 'scrape'], ...], shown while `when()`;
 *  `replace()` puts them in place of the game's walking hints (a mini game's own controls do that by themselves) */
function keyHints(run, list, when, replace) {
  run.actions(list.map(([kbd, label]) => ({ kind: 'hint', kbd, label, when })), replace ? { replace } : undefined);
}

// =====================================================================================================================
// 1. The beer van
// =====================================================================================================================
const NAVY = '#14295c', GOLD = '#f2cf2b';
const HOLD = { out: 0.36, up: 0.9, half: 0.2, grip: 0.17 }; // m: a crate in one's arms: before the body, its floor over the feet, the handles
const G_STACK = GATE_MIDDLE + 0.95; // (where the crates stand in the gate, along its wall)
const VAN_SLOTS = Array.from({ length: 6 }, (_, k) => [k % 2 ? 0.27 : -0.27, 2.045, 0.5 - Math.floor(k / 2) * 0.62]);
/** What the landlords say, taking the crate over: a word of their own each, another when bottles are missing */
const LANDLORDS = {
  rotliechtli: msg('Red Ale for the Rot Liechtli: who else!', 'Red Ale fürs Rot Liechtli, passt!'),
  exbar: msg('Just in time, the last IPA went out an hour ago.', 'Gerade rechtzeitig, das letzte IPA ging vor einer Stunde raus.'),
  laonda: msg('Lovely and cold, straight into the fridge.', 'Schön kalt, die kommt gleich in den Kühlschrank.'),
  dorfkeller: msg('The porter! The regulars have been asking.', 'Das Porter! Die Stammgäste fragen schon danach.'),
  box: msg('Two crates, perfect. Tonight it gets loud.', 'Zwei Kisten, perfekt. Heute wird es laut.')
};
const SHARDS = msg('Hm, something is clinking in there … never mind, cheers!', 'Hm, da scherbelt etwas … egal, merci!');

/** A clink of bottles, or glass breaking */
function glassSound(run, broken) {
  const a = run.hooks.audio;
  if (!a || !a.enabled || !a.context || a.context.state !== 'running' || !a.mix) return;
  const ctx = a.context, t = ctx.currentTime, tones = broken ? 7 : 3;
  for (let i = 0; i < tones; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * (broken ? 0.028 : 0.045) * (0.6 + Math.random());
    o.frequency.value = 2300 + Math.random() * (broken ? 4200 : 1500);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(broken ? 0.13 : 0.07, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + (broken ? 0.22 : 0.14));
    o.connect(g).connect(a.mix); o.start(at); o.stop(at + 0.3);
  }
  if (broken) blip(run, 'scrape');
}

const _at = new THREE.Vector3(), _to = new THREE.Vector3(), _hand = new THREE.Vector3(), _pole = new THREE.Vector3();
/** Where a crate is in the arms of someone standing at (x, y, z) facing `yaw`, their body `bob` m up in the stride */
const heldAt = (out, x, y, z, yaw, bob = 0) => out.set(x + Math.sin(yaw) * HOLD.out, y + HOLD.up + bob, z + Math.cos(yaw) * HOLD.out);
/** Both hands of a figure (js/mission-people.js Poser) on the handles of a crate at `c`, turned by `yaw` */
function handsOn(poser, c, yaw, k = 1) {
  const lx = Math.cos(yaw), lz = -Math.sin(yaw);
  for (const [i, s] of [[0, 1], [1, -1]]) {
    _hand.set(c.x + lx * s * HOLD.half, c.y + HOLD.grip, c.z + lz * s * HOLD.half);
    poser.reach(i, _hand, _pole.set(lx * s * 0.7 - Math.sin(yaw) * 0.5, -1, lz * s * 0.7 - Math.cos(yaw) * 0.5), k);
  }
}

const BEER_FEATURE = {
  setup(run) {
    const cm = run.hooks.controllerManager, mat = breweryMaterial();
    const bv = run.bv = { mat, rack: new THREE.Group(), slots: [], stack: [], full: {}, gate: 0, room: null, shake: 0, held: null, give: 0, waveT: 0, says: null, foam: [], ownPose: false };
    for (const [id, b] of Object.entries(BEERS)) bv.full[id] = crateGeometry(b.colour);
    bv.empty = crateGeometry(GOLD, true);
    const crate = (parent) => { const m = meshOf(bv.full.red, mat); m.visible = false; m.castShadow = true; m.userData.dynamic = true; parent.add(m); return m; };
    // the van: a roof rack for six crates with two straps over them, the brewery's logo on both flanks
    bv.rack.name = 'BeerRack';
    const frame = [];
    for (const z of [1.0, 0.2, -0.75, -1.6]) frame.push(box(1.5, 0.035, 0.05, 0, 2.02, z, '#2a2d31'));
    for (const x of [-0.74, 0.74]) frame.push(box(0.04, 0.09, 2.65, x, 2.06, -0.3, '#3a3e43'), ...[0.95, -0.3, -1.55].map((z) => box(0.05, 0.14, 0.05, x, 1.97, z, '#3a3e43')));
    bv.rackMat = litMat();
    bv.rack.add(meshOf(merged(frame), bv.rackMat));
    bv.straps = meshOf(merged([0.5, -0.12, -0.74].flatMap((z) => [box(1.12, 0.008, 0.035, 0, 2.33, z, '#e2662a'), ...[-0.56, 0.56].map((x) => box(0.008, 0.29, 0.035, x, 2.19, z, '#e2662a'))])), bv.rackMat);
    bv.rack.add(bv.straps);
    for (const at of VAN_SLOTS) { const m = crate(bv.rack); m.position.set(...at); bv.slots.push(m); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const g = c.getContext('2d');
    g.fillStyle = NAVY; g.beginPath(); g.roundRect(4, 4, 504, 152, 26); g.fill();
    logoIndex().then((index) => { const e = logoFor(index, BREWERY.name); return e && logoImage(e).then((img) => { if (!run.disposed) { drawLogo(g, img, e.aspect, 16, 10, 480, 140); tex.needsUpdate = true; } }); }).catch(() => {});
    const flank = new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.6 });
    for (const side of [-1, 1]) {
      const d = meshOf(new THREE.PlaneGeometry(1.7, 0.53), flank);
      d.position.set(side * 0.938, 0.95, -0.55); d.rotation.y = side * Math.PI / 2;
      bv.rack.add(d);
    }
    const car = cm.entities.car;
    (car.chassisPivot || car.mesh).add(bv.rack);
    run.cleanups.push(() => {
      bv.rack.removeFromParent();
      for (const x of [bv.rackMat, flank, tex, bv.empty, ...Object.values(bv.full)]) x.dispose();
      bv.rack.traverse((o) => { if (o.isMesh && !bv.slots.includes(o)) o.geometry.dispose(); });
    });
    // the stack in the gate (on a pallet), the crate in the arms, the one a landlord has taken over
    const [px, pz] = atGate(G_STACK, 0.55), y0 = surfaceHeight(px, pz) + 0.02;
    const pallet = meshOf(merged([...[-0.32, 0, 0.32].map((z) => box(1.0, 0.09, 0.09, 0, 0.045, z, '#8a6a45')), ...[-0.36, -0.18, 0, 0.18, 0.36].map((z) => box(1.0, 0.022, 0.12, 0, 0.1, z, '#a98455'))]), bv.rackMat);
    pallet.position.set(px, y0, pz); pallet.rotation.y = GATE_FACING;
    run.group.add(pallet);
    for (let k = 0; k < 6; k++) {
      const m = crate(run.group), [x, z] = atGate(G_STACK + (k % 2 ? 0.23 : -0.23), 0.55 + (k % 3) * 0.012);
      m.position.set(x, y0 + 0.112 + Math.floor(k / 2) * CRATE.h, z); m.rotation.y = GATE_FACING;
      bv.stack.push(m);
    }
    bv.carry = [crate(run.group), crate(run.group), crate(run.group)];
    bv.taken = crate(run.group);
    // the people: the brewer at the gate, the landlords at their doors (one of them on the small screen)
    const cast = bv.cast = new Cast(run, fewer() ? 2 : 3);
    bv.brewer = cast.add({ model: 'm02', outfit: 'brewer', seed: 0.37, tall: 1.03 });
    bv.hosts = fewer() ? [cast.add({ model: 'f02', outfit: 'landlord', seed: 0.62, female: true })]
      : [cast.add({ model: 'm04', outfit: 'landlord', seed: 0.18 }), cast.add({ model: 'f02', outfit: 'landlord', seed: 0.62, female: true })];
    // the player's own arms: the walk as ever, then the hands on the crate
    const rig = cm.entities.person.rig;
    bv.arms = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    bv.pose = (dt, p) => BEER_FEATURE.carryPose(run, dt, p, cm);
    run.cleanups.push(() => { if (cm.personPoser === bv.pose) cm.personPoser = null; bv.room?.removeFromParent(); bv.room?.geometry.dispose(); bv.room?.material.dispose(); setBreweryGate(0); });
    bv.hud = bottomHud(run);
    bv.particles = particles(run);
    addStyle(run);
  },
  reset(run) {
    const bv = run.bv, [bx, bz] = atGate(GATE_MIDDLE - 0.55, 0.45);
    Object.assign(bv, { gate: 0, shake: 0, held: null, give: 0, waveT: 0, says: null, takenAt: -1 });
    bv.brewer.place(bx, bz, GATE_FACING, workGround);
    bv.brewer.shown = true;
    for (const h of bv.hosts) { h.shown = false; h.stop = -1; h.has = null; }
    bv.taken.visible = false;
    bv.hud.key = '';
  },
  teardown() {},
  update(run, ctx, dt, cm) {
    const bv = run.bv, st = run.state.beer, care = run.state.care, car = cm.entities.car;
    const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) };
    st.van = { x: car.position.x - f.x * 2.6, z: car.position.z - f.z * 2.6 };
    if (!live(run)) return;
    const stop = run.index >= 1 ? BEER_STOPS[run.index - 1] : null;
    // the empties of the last bar go on the van first: at its back, or as one gets in
    if (care.carryEmpty && (ctx.mode === 'car' || Math.hypot(ctx.x - st.van.x, ctx.z - st.van.z) < BEER.vanR)) { care.carryEmpty = false; care.empties++; glassSound(run, false); }
    const what = care.carryEmpty ? null : beerStep(st, ctx, st.van, stop);
    if (what) {
      if (what === 'deliver') {
        care.carryEmpty = run.index < BEER_STOPS.length;
        blip(run, 'good');
        bv.hud.flash(tr(msg('Delivered: {what}', 'Abgegeben: {what|t}', { what: stop.name })));
        bv.says = { text: tr(care.broken - (care.told || 0) > 2 ? SHARDS : LANDLORDS[stop.id]), t: 5 };
        care.told = care.broken;
      } else glassSound(run, false);
      if (what === 'stow' && st.phase === 'deliver') { bv.waveT = 9; bv.says = { text: tr(msg('All aboard. And gently: they are full!', 'Alles drauf. Und fahr sanft: Die sind voll!')), t: 5 }; }
    }
    const n = beerCareStep(care, st, ctx, { vx: f.x * car.speed + (car.vx || 0), vz: f.z * car.speed + (car.vz || 0), heading: car.heading }, dt);
    if (n > 0) {
      glassSound(run, true);
      bv.shake = 1;
      bv.hud.flash(tr(msg('Broken: −{n}', 'Zerbrochen: −{n}', { n })), true);
      const at = ctx.mode === 'car' ? { x: car.position.x - f.x * 0.2, y: car.position.y + 2.3, z: car.position.z - f.z * 0.2 } : { x: ctx.x + f.x * 0.3, y: ctx.y + 1.1, z: ctx.z };
      for (let k = 0; k < Math.min(24, 8 + n * 3); k++) { // (foam and brown splinters)
        const glass = k % 3 === 0;
        bv.particles.spawn({ ...at, vx: (Math.random() - 0.5) * 3 + (car.vx || 0), vy: 1 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 3, gravity: 9, drag: 0.8, life: 0.9, size0: glass ? 0.05 : 0.09, size1: glass ? 0.05 : 0.24, alpha: glass ? 1 : 0.75, r: glass ? 0.28 : 1, g: glass ? 0.14 : 0.95, b: glass ? 0.05 : 0.82 });
      }
    }
    // (the walker's hands are the mission's while there is a crate in them)
    const hold = ctx.mode === 'person' && (st.carrying || care.carryEmpty);
    if (hold && !cm.personPoser) cm.personPoser = bv.pose;
    else if (!hold && cm.personPoser === bv.pose) cm.personPoser = null;
  },
  /** The controllers' personPoser with a crate in the arms: the walk as ever, the hands on the handles */
  carryPose(run, dt, p, cm) {
    const bv = run.bv, air = p.position.y - cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
    p.rig.update(dt, p.position.x, p.position.z, p.heading, (c, x, z, near) => c.getGroundHeight(x, z, 'person', near), cm, air > 0.02 ? air : 0);
    heldAt(_at, p.position.x, p.position.y, p.position.z, p.heading, (p.rig.pose[5] - p.position.y) * 0.8);
    bv.held ??= new THREE.Vector3();
    bv.held.copy(_at);
    // (handing over: the arms go with the crate as far as they reach)
    if (bv.give > 0 && bv.giveTo) bv.held.lerp(bv.giveTo, Math.min(0.45, bv.give));
    handsOn(bv.arms, bv.held, p.heading);
  },
  after(run, ctx, dt, cm) {
    const bv = run.bv, st = run.state.beer, care = run.state.care, p = cm.entities.person, on = live(run);
    const loading = st.phase === 'load', gone = cratesGone(st), next = run.index >= 1 ? BEER_STOPS[run.index - 1] : null;
    // --- the crates: what stands in the gate, on the roof, in the arms. The order of the round is BEER_CRATES'
    const [perTrip, inHand] = [3, st.carrying ? (loading ? 3 : 1) : 0];
    const waiting = loading ? BEER_CRATES.length - st.loaded * perTrip - inHand : 0;
    bv.stack.forEach((m, k) => { m.visible = k < waiting; if (m.visible) m.geometry = bv.full[BEER_CRATES[BEER_CRATES.length - 1 - k]]; });
    bv.shake = Math.max(0, bv.shake - dt * 1.4);
    const rough = ctx.mode === 'car' && care.rough > 0 ? 0.35 : 0, w = Math.max(bv.shake, rough);
    const aboard = loading ? st.loaded * perTrip : BEER_CRATES.length;
    let any = false;
    bv.slots.forEach((m, k) => {
      // (a slot holds its full crate until its bar has it, then the empties brought back)
      const full = k < aboard && k >= gone + (loading ? 0 : inHand), empty = !full && !loading && k < care.empties;
      m.visible = full || empty; any ||= m.visible;
      if (!m.visible) return;
      m.geometry = full ? bv.full[BEER_CRATES[k]] : bv.empty;
      const [x, y, z] = VAN_SLOTS[k], s = Math.sin(ctx.t / 31 + k * 2.1) * w;
      m.position.set(x + s * 0.02, y + Math.abs(s) * 0.03, z); m.rotation.set(s * 0.05, s * 0.06, s * 0.05);
    });
    bv.straps.visible = any;
    // --- the arms
    const walking = ctx.mode === 'person', holding = walking && on && (st.carrying || care.carryEmpty) && bv.held;
    bv.carry.forEach((m, k) => {
      m.visible = !!holding && k < (care.carryEmpty ? 1 : inHand);
      if (!m.visible) return;
      m.geometry = care.carryEmpty ? bv.empty : bv.full[BEER_CRATES[loading ? st.loaded * perTrip + k : gone]];
      m.position.copy(bv.held); m.position.y += k * CRATE.h; m.rotation.set(0, p.heading, 0);
    });
    if (!st.carrying && !care.carryEmpty) bv.held = null;
    BEER_FEATURE.people(run, ctx, dt, cm, next);
    bv.particles.update(dt, ctx.camera);
    // --- the HUD: the crates in their beers' colours, the bottles, what the next bar has ordered
    bv.hud.show(on);
    bv.hud.hud.style.marginBottom = ctx.mode === 'car' ? '52px' : ''; // (clear of the prompt to get out)
    if (bv.says && (bv.says.t -= dt) <= 0) bv.says = null;
    const key = `${gone}/${inHand}/${loading}/${st.loaded}/${care.broken}/${care.carryEmpty}/${run.index}/${bv.says?.text}`;
    if (key !== bv.hud.key) {
      bv.hud.key = key;
      const chips = BEER_CRATES.map((b, k) => {
        const state = k < gone ? 'opacity:.22' : loading && k >= st.loaded * perTrip ? 'opacity:.5' : '';
        return `<i style="display:inline-block;width:13px;height:10px;margin:0 2px;border-radius:2px;border:1.5px solid ${BEERS[b].colour};background:${k < gone ? 'transparent' : BEERS[b].colour};${state}"></i>`;
      }).join('');
      const total = BEER.bottles * BEER_CRATES.length;
      const line = bv.says ? `«${bv.says.text}»` : care.carryEmpty ? tr('Take the empties back to the van') : next ? `${next.name}: ${next.crates > 1 ? `${next.crates} × ` : ''}${BEERS[next.beer].name}` : tr('Six crates for five bars');
      bv.hud.set(`${chips} &nbsp;<b${care.broken ? ' style="color:#ff9d7a"' : ''}>${total - care.broken}</b>/${total} ${tr('bottles')}<br>${line}`);
    }
  },
  /** The brewer and the landlords, the gate and the brewhouse behind it */
  people(run, ctx, dt, cm, next) {
    const bv = run.bv, st = run.state.beer, car = cm.entities.car, loading = st.phase === 'load';
    const eye = _to.set(ctx.x, ctx.y + (ctx.mode === 'person' ? 1.6 : 1.2), ctx.z);
    const away = Math.hypot(ctx.x - BREWERY.door.x, ctx.z - BREWERY.door.z), near = away < 90;
    // the gate: up while the crates come out, down again once the van has left the yard
    const wants = loading || away < 25 ? 1 : 0;
    if (near && wants && !bv.room) { bv.room = brewhouse(); run.group.add(bv.room); }
    bv.gate += Math.max(-dt * 0.45, Math.min(dt * 0.45, wants - bv.gate));
    setBreweryGate(ease(bv.gate));
    if (bv.room) bv.room.visible = bv.gate > 0.01 && near;
    const b = bv.brewer;
    b.shown = near;
    if (near) {
      const toYou = Math.atan2(ctx.x - b.x, ctx.z - b.z), turn = away < 14 ? toYou : GATE_FACING;
      b.step(dt, b.x, b.z, turnTowards(b.yaw, turn, dt * 2.2), workGround);
      bv.waveT = Math.max(0, bv.waveT - dt);
      const k = !loading && bv.waveT > 0 && ctx.mode === 'car' ? 1 : 0;
      b.waveK = (b.waveK || 0) + (k - (b.waveK || 0)) * Math.min(1, dt * 6);
      if (b.waveK > 0.02) b.reach(1, waveTarget(_hand, b, workGround(null, b.x, b.z), ctx.t / 1000), waveElbow(_pole, b), b.waveK);
      b.look(dt, eye);
    }
    // the landlords: the next stop's comes out as the van draws near, waves it in, takes the crate over
    if (next) {
      const i = run.index - 1, h = bv.hosts[i % bv.hosts.length];
      if (h.stop !== i && Math.hypot(ctx.x - next.door.x, ctx.z - next.door.z) < 80) {
        const yaw = Math.atan2(next.road.x - next.door.x, next.road.z - next.door.z);
        h.stop = i; h.has = null; h.shown = true; h.home = { x: next.door.x, z: next.door.z, yaw };
        h.place(next.door.x, next.door.z, yaw, workGround);
      }
    }
    bv.give = 0; bv.taken.visible = false;
    for (const h of bv.hosts) {
      if (h.stop < 0) continue;
      const stop = BEER_STOPS[h.stop], serving = next === stop, d = Math.hypot(ctx.x - h.x, ctx.z - h.z);
      h.shown = d < 90;
      if (!h.shown) { if (!serving) h.stop = -1; continue; }
      const meet = serving && st.carrying && ctx.mode === 'person' && d < 7, toYou = Math.atan2(ctx.x - h.x, ctx.z - h.z);
      if (meet && d > 0.95) h.walk(dt, ctx.x - Math.sin(toYou) * 0.85, ctx.z - Math.cos(toYou) * 0.85, 1.5, toYou, workGround);
      else if (!meet && Math.hypot(h.x - h.home.x, h.z - h.home.z) > 0.25) h.walk(dt, h.home.x, h.home.z, 1.2, h.home.yaw, workGround);
      else h.step(dt, h.x, h.z, turnTowards(h.yaw, d < 16 ? toYou : h.home.yaw, dt * 3), workGround);
      const y = workGround(null, h.x, h.z), k = meet ? st.doorT / BEER.handover : 0;
      const wave = serving && ctx.mode === 'car' && d < 45 && Math.abs(car.speed) > 0.6 ? 1 : 0;
      h.waveK = (h.waveK || 0) + (wave - (h.waveK || 0)) * Math.min(1, dt * 6);
      if (h.waveK > 0.02) h.reach(1, waveTarget(_hand, h, y, ctx.t / 1000), waveElbow(_pole, h), h.waveK);
      // (the crate: between the two while it is handed over, then in the landlord's arms)
      heldAt(_at, h.x, y, h.z, h.yaw);
      if (k > 0) { bv.give = ease(k) * 0.9; bv.giveTo = (bv.giveTo || new THREE.Vector3()).copy(_at); handsOn(h, bv.held || _at, h.yaw, ease(k * 2)); }
      const mine = h.stop < st.delivered ? stop.crates : serving ? st.part || 0 : 0;
      if (mine && !k) {
        handsOn(h, _at, h.yaw);
        bv.taken.visible = true; bv.taken.geometry = bv.full[stop.beer]; bv.taken.position.copy(_at); bv.taken.rotation.set(0, h.yaw, 0);
      }
      h.look(dt, eye);
    }
    bv.cast.flush();
  }
};

// =====================================================================================================================
// 6. Tennis in the Färbi hall
// =====================================================================================================================
// The hall: 20 × 40 m, 10 m to the glulam beams; one court (the doubles lines 10.97 × 23.77 m), its run-off in green,
// dark green curtains round it to 4 m, light wall panels and a band of skylights above; all self-lit (the stage floats
// high above the town, the sun doesn't reach in), the light baked into the textures
const HALL = { W: 20, L: 40, H: 10, curtain: 4 };
function speckle(g, w, h, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${alpha * Math.random()})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}
function courtTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const g = c.getContext('2d');
  const sx = 1024 / HALL.W, sz = 2048 / HALL.L;
  const X = (x) => 512 + x * sx, Z = (z) => 1024 + z * sz;
  g.fillStyle = '#2f7552'; g.fillRect(0, 0, 1024, 2048);
  g.fillStyle = '#2d5f9c'; g.fillRect(X(-5.485), Z(-COURT.halfL), 10.97 * sx, 23.77 * sz);
  speckle(g, 1024, 2048, 26000, 0.08); speckle(g, 1024, 2048, 26000, 0.1, false);
  // the lights' pools on the floor and the dark along the walls
  const pool = g.createRadialGradient(512, 1024, 120, 512, 1024, 1150);
  pool.addColorStop(0, 'rgba(255,255,240,.10)'); pool.addColorStop(0.65, 'rgba(0,0,0,0)'); pool.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = pool; g.fillRect(0, 0, 1024, 2048);
  for (const [x0, x1] of [[0, 40], [1024, 984]]) { const e = g.createLinearGradient(x0, 0, x1, 0); e.addColorStop(0, 'rgba(0,0,0,.35)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(Math.min(x0, x1), 0, 40, 2048); }
  // the lines, 5 cm (the baselines 10 cm)
  g.fillStyle = '#f4f6f2';
  const lineX = (x, z0, z1, w = 0.05) => g.fillRect(X(x - w / 2), Z(z0), w * sx, (z1 - z0) * sz);
  const lineZ = (z, x0, x1, w = 0.05) => g.fillRect(X(x0), Z(z - w / 2), (x1 - x0) * sx, w * sz);
  for (const x of [-5.485, 5.485, -COURT.halfW, COURT.halfW]) lineX(x, -COURT.halfL, COURT.halfL);
  for (const z of [-COURT.halfL, COURT.halfL]) lineZ(z, -5.485, 5.485, 0.1);
  for (const z of [-COURT.service, COURT.service]) lineZ(z, -COURT.halfW, COURT.halfW);
  lineX(0, -COURT.service, COURT.service);
  lineX(0, -COURT.halfL, -COURT.halfL + 0.15); lineX(0, COURT.halfL - 0.15, COURT.halfL);
  // the club's name in the run-off behind the coach's baseline
  g.save(); g.translate(512, Z(-COURT.halfL - 3.2)); g.font = '800 64px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillText('TC DAVOS', 0, 0); g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
/** A wall: curtain folds below, panels and the skylight band above; `w` m wide, `banner` across the curtain */
function wallTexture(w, banner = null) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 40); c.height = HALL.H * 40;
  const g = c.getContext('2d'), W = c.width, Hc = c.height, cy = Hc - HALL.curtain * 40;
  // panels: light, with seams every 2.5 m, darker towards the floor (the light comes from the roof)
  const up = g.createLinearGradient(0, 0, 0, cy);
  up.addColorStop(0, '#e9e6df'); up.addColorStop(1, '#bdbab2');
  g.fillStyle = up; g.fillRect(0, 0, W, cy);
  g.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < W; x += 100) g.fillRect(x, 0, 2, cy);
  // the skylight band
  g.fillStyle = '#d5e6f2'; g.fillRect(0, 0.9 * 40, W, 1.4 * 40);
  g.fillStyle = 'rgba(255,255,255,.7)'; for (let x = 0; x < W; x += 60) g.fillRect(x + 4, 0.95 * 40, 52, 1.3 * 40);
  g.fillStyle = '#8e8a80'; g.fillRect(0, 2.3 * 40, W, 6);
  // the curtain: dark green, folds every 40 cm
  for (let x = 0; x < W; x++) {
    const f = 0.5 + 0.5 * Math.sin((x / 16) * Math.PI);
    g.fillStyle = `rgb(${18 + f * 14},${58 + f * 22},${40 + f * 16})`;
    g.fillRect(x, cy, 1, Hc - cy);
  }
  const shade = g.createLinearGradient(0, cy, 0, Hc); shade.addColorStop(0, 'rgba(0,0,0,.25)'); shade.addColorStop(0.15, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = shade; g.fillRect(0, cy, W, Hc - cy);
  g.fillStyle = '#163826'; g.fillRect(0, cy - 4, W, 8); // (its rail)
  if (banner) {
    const bw = Math.min(W * 0.6, 520), bh = 70, bx = (W - bw) / 2, by = cy + 40;
    g.fillStyle = '#14304f'; g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#ffe14f'; g.fillRect(bx, by + bh - 6, bw, 6);
    g.font = '800 40px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.fillText(banner, W / 2, by + bh / 2 - 2, bw - 30);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function netTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 96);
  g.strokeStyle = 'rgba(12,14,16,.85)'; g.lineWidth = 1.4;
  for (let x = 0; x < 1024; x += 7) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 96); g.stroke(); }
  for (let y = 12; y < 96; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 1024, 9); // the white band
  g.fillStyle = '#1b1d20'; g.fillRect(0, 90, 1024, 6);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
const ring = (r0, r1, col, opacity) => {
  const m = meshOf(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(col), transparent: true, opacity, depthWrite: false }));
  m.renderOrder = 2;
  return m;
};
function buildHall(group, tn) {
  const { W, L, H } = HALL;
  group.add(meshOf(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ map: courtTexture() })));
  // the walls (textured planes facing in) and the roof
  const wall = (w, x, z, ry, banner) => {
    const m = meshOf(new THREE.PlaneGeometry(w, H), new THREE.MeshBasicNodeMaterial({ map: wallTexture(w, banner) }));
    m.position.set(x, H / 2, z); m.rotation.y = ry; group.add(m);
  };
  wall(W, 0, -L / 2, 0, 'TC DAVOS · SPORTHALLE FÄRBI'); wall(W, 0, L / 2, Math.PI, 'TC DAVOS');
  wall(L, -W / 2, 0, Math.PI / 2, null); wall(L, W / 2, 0, -Math.PI / 2, null);
  group.add(sponsorBoards([-6, -2, 2, 6].map((x, i) => ({ x, y: 0.1, z: -L / 2 + 0.25, yaw: 0, w: 3.7, h: 0.92, who: i % 2 })), { glow: 'flat' }));
  const parts = [box(W, 0.2, L, 0, H + 0.6, 0, '#b9b2a4')];
  // glulam beams across every 5 m, purlins along, the lights in rows between the beams
  for (let z = -L / 2 + 2.5; z < L / 2; z += 5) parts.push(box(W, 0.9, 0.28, 0, H + 0.05, z, '#b88452', true));
  for (const x of [-7, -3.5, 0, 3.5, 7]) parts.push(box(0.14, 0.22, L, x, H + 0.4, 0, '#9a6e44', true));
  const lights = [];
  for (let z = -L / 2 + 5; z < L / 2; z += 5) for (const x of [-5.2, -1.8, 1.8, 5.2]) lights.push(box(1.4, 0.06, 0.4, x, H - 0.45, z - 0.3, '#fffdf2'), box(1.5, 0.14, 0.5, x, H - 0.36, z - 0.3, '#5d5f62'));
  // the net posts, the centre strap, the umpire's chair, two benches with their bottles, a ball cart
  const NP = 6.4;
  for (const x of [-NP, NP]) parts.push(paint(new THREE.CylinderGeometry(0.04, 0.045, 1.07, 10).translate(x, 0.535, 0), '#1d4a33', true), box(0.1, 0.06, 0.1, x, 1.08, 0, '#1d4a33', true));
  parts.push(box(0.05, COURT.net, 0.012, 0, COURT.net / 2, 0, '#f6f6f2'), box(0.05, 0.04, 0.05, 0, 0.02, 0, '#333'));
  const chairX = NP + 1.0;
  for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) parts.push(box(0.05, 1.6, 0.05, chairX + dx, 0.8, dz, '#1d4a33', true));
  parts.push(box(0.75, 0.06, 0.75, chairX, 1.62, 0, '#1d4a33', true), box(0.55, 0.06, 0.5, chairX, 1.9, 0, '#2a5c40', true), box(0.06, 0.5, 0.5, chairX + 0.3, 2.16, 0, '#2a5c40', true));
  for (let k = 0; k < 4; k++) parts.push(box(0.4, 0.03, 0.05, chairX - 0.42, 0.3 + k * 0.4, 0.2, '#1d4a33', true));
  for (const z of [-2.2, 2.2]) {
    const bx = -NP - 1.3;
    parts.push(box(0.45, 0.06, 1.8, bx, 0.45, z, '#c99a62', true), box(0.06, 0.45, 1.8, bx - 0.22, 0.75, z, '#c99a62', true));
    for (const dz of [-0.8, 0.8]) parts.push(box(0.4, 0.45, 0.05, bx, 0.22, z + dz, '#3a3d42', true));
    parts.push(paint(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8).translate(bx + 0.05, 0.6, z - 0.45), '#2f8fd8'), paint(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8).translate(bx + 0.05, 0.6, z - 0.3), '#e04848'));
    parts.push(box(0.3, 0.04, 0.5, bx + 0.02, 0.5, z + 0.35, '#f2f2f2'));
  }
  // the ball cart behind the player's baseline, left
  const cx = -4.6, cz = COURT.halfL + 3.2;
  for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) parts.push(box(0.03, 0.75, 0.03, cx + dx, 0.38, cz + dz, '#9aa0a6'));
  parts.push(box(0.56, 0.35, 0.56, cx, 0.85, cz, '#6b7076'), box(0.5, 0.05, 0.5, cx, 1.03, cz, '#d8f03a'));
  group.add(meshOf(merged(parts), unlitMat()));
  group.add(meshOf(merged(lights), unlitMat()));
  // the net: sagging from 1.07 m at the posts to 0.914 m in the middle
  const ng = new THREE.PlaneGeometry(NP * 2, 1, 48, 1);
  const pos = ng.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), top = COURT.net + (1.07 - COURT.net) * (x / NP) ** 2;
    pos.setY(i, pos.getY(i) > 0 ? top : 0.02);
  }
  const netMesh = meshOf(ng, new THREE.MeshBasicNodeMaterial({ map: netTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 }));
  group.add(netMesh);
  // the ball (a little larger than life to be seen from behind the baseline), its trail and shadow; the bounce marker
  tn.ball = meshOf(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicNodeMaterial({ color: 0xe8ff3c }));
  tn.trail = [];
  const trailGeo = new THREE.SphereGeometry(0.06, 8, 6);
  for (let k = 0; k < 7; k++) {
    const m = meshOf(trailGeo, new THREE.MeshBasicNodeMaterial({ color: 0xe8ff3c, transparent: true, opacity: 0.32 * (1 - k / 7), depthWrite: false }));
    m.scale.setScalar(1 - k * 0.1); tn.trail.push(m); group.add(m);
  }
  tn.trailPts = [];
  tn.shadow = meshOf(new THREE.CircleGeometry(0.09, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
  tn.shadow.position.y = 0.012; tn.shadow.renderOrder = 1;
  tn.marker = ring(0.16, 0.24, '#ffe14f', 0.85); tn.marker.position.y = 0.015;
  // where the ball wants to be met: beside the player's right hand; it lights when a swing would meet it
  tn.spot = ring(0.22, 0.3, '#ffffff', 0.35); tn.spot.position.y = 0.016;
  group.add(tn.ball, tn.shadow, tn.marker, tn.spot);
  const racket = () => {
    const rim = new THREE.TorusGeometry(0.13, 0.013, 6, 24); rim.scale(0.82, 1.08, 1); rim.translate(0, 0.43, 0);
    const throat = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6); throat.translate(0, 0.25, 0);
    const grip = new THREE.CylinderGeometry(0.017, 0.019, 0.2, 8); grip.translate(0, 0.08, 0);
    const strings = new THREE.CircleGeometry(0.128, 20); strings.scale(0.82, 1.08, 1); strings.translate(0, 0.43, 0);
    const r = new THREE.Group();
    r.add(meshOf(merged([paint(rim, '#1c1f24', true), paint(throat, '#c8102e', true), paint(grip, '#f1f1f1', true)]), unlitMat()));
    r.add(meshOf(strings, new THREE.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })));
    return r;
  };
  tn.rP = racket(); tn.rA = racket();
  group.add(tn.rP, tn.rA);
  // the two players in tennis whites: the city's figures, self-lit
  tn.crowd = new PersonCrowd(2, { farDistance: 1e9, castShadow: false, dress: {
    coat: [0xe4e6e2, 0xdfe5ec, 0x1d3f6e], coatF: [0xe4e6e2, 0xdfe5ec], shirt: [0xe4e6e2], legs: [0xdedfdb, 0x1c2230], legsF: [0xdedfdb], casual: true } });
  tn.tint = uniform(new THREE.Color(0.48, 0.48, 0.5)); // (whites self-lit at 1 bloom into a blur)
  for (const m of tn.crowd.meshes) { m.receiveShadow = false; m.material.emissiveNode = m.material.colorNode.mul(tn.tint); group.add(m); }
  tn.rigP = new PersonRig({ seed: 0.23, female: false, hair: 0.3, girth: 1 });
  tn.rigA = new PersonRig({ seed: 0.71, female: false, hair: 0.1, girth: 1.08 });
}
const TN_TMP = { hand: new THREE.Vector3(), pole: new THREE.Vector3(), dir: new THREE.Vector3(), basis: new THREE.Matrix4(), shaft: new THREE.Vector3(), face: new THREE.Vector3(), side: new THREE.Vector3() };
const TENNIS_FEATURE = {
  setup(run) {
    addStyle(run);
    run.tn = { stage: null, swing: false, hud: bottomHud(run), lastPts: 0 };
    // on the court: the stick (or WASD) runs, Space / J / a click swings (key() takes them), the big touch button and the
    // gamepad's A too (js/actions.js); the jump button goes
    const onCourt = () => !!run.tn.stage;
    run.button('up', null);
    // (one layer: a second one replacing the game's would hide the swing under it)
    run.actions([
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'run to the ball', when: onCourt }, // (the legs run on their own while the stick is left alone)
      { id: 'tennis-swing', primary: true, label: 'Hit the ball', touchLabel: 'Hit', icon: 'i-hand', keys: ['Space', 'KeyJ'], kbd: ['Space', 'Click'], keyboard: false, pad: 'a', when: onCourt, run: () => { run.tn.swing = true; } },
      { kind: 'hint', kbd: ['A', 'D'], label: 'held at the swing: aim left / right', when: onCourt }
    ], { replace: onCourt });
    const canvas = document.getElementById('canvas-container');
    run.listen(canvas, 'pointerdown', (e) => { if (run.tn.stage && e.pointerType !== 'touch' && e.button === 0) run.tn.swing = true; });
  },
  reset(run) { const tn = run.tn; tn.stage?.dispose(); tn.stage = null; run.state.game = null; tn.swing = false; document.body.classList.remove('lm-court'); },
  teardown(run) { run.tn.stage?.dispose(); run.tn.stage = null; document.body.classList.remove('lm-court'); },
  key(run, e) {
    if (!run.tn.stage) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ') { swallow(e); if (!e.repeat && run.phase !== 'intro') run.tn.swing = true; }
  },
  enter(run) {
    const tn = run.tn;
    tn.stage = new Stage(run, run.def.objectives[0] ? { x: run.def.start.x, z: run.def.start.z } : run.def.start, (g) => buildHall(g, tn), { joystick: true });
    run.state.game = createTennis(5);
    document.body.classList.add('lm-court');
    const t = run.state.game;
    tn.rigP.reset(t.p.x, t.p.z, Math.PI, () => 0);
    tn.rigA.reset(t.a.x, t.a.z, 0, () => 0);
    tn.lastPts = 0;
    run.hooks.actions?.notify(); // (the key bar and the touch buttons: the court's)
  },
  update(run, ctx, dt, cm) {
    const tn = run.tn;
    if (!tn.stage && run.index >= 1 && live(run)) TENNIS_FEATURE.enter(run);
    const t = run.state.game;
    if (!t || run.phase !== 'running') { tn.swing = false; return; }
    const k = cm.keys;
    const steer = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    const input = { x: steer, z: (k.backward ? 1 : 0) - (k.forward ? 1 : 0), swing: tn.swing, steer: steer || null };
    const before = t.ball.lastHit, pts = t.score.p + t.score.a;
    stepTennis(t, input, Math.min(dt, 1 / 30));
    tn.swing = false;
    if (t.ball.lastHit !== before && t.ball.lastHit) blip(run, 'pock');
    if (t.score.p + t.score.a !== pts) {
      const l = t.last;
      blip(run, l.who === 'p' ? 'good' : 'bad');
      tn.hud.flash(`${tr(l.who === 'p' ? 'Your point' : 'Coach\'s point')}: ${tr(l.why)}`, l.who !== 'p');
    } else if (t.last?.why === 'fault' && t.last.at === t.t) tn.hud.flash(tr('Fault'), true);
  },
  after(run, ctx, dt) {
    const tn = run.tn, t = run.state.game;
    tn.hud.show(!!tn.stage && run.phase === 'running');
    if (!tn.stage || !t) return;
    const b = t.ball;
    const showBall = t.phase !== 'between' || b.live;
    tn.ball.position.set(b.x, b.y, b.z);
    tn.shadow.position.set(b.x, 0.012, b.z);
    tn.shadow.scale.setScalar(1 + Math.min(1.5, b.y * 0.35));
    tn.ball.visible = tn.shadow.visible = showBall;
    // the trail: the last positions while it flies
    if (b.live && t.phase === 'rally') { tn.trailPts.unshift(b.x, b.y, b.z); tn.trailPts.length = Math.min(tn.trailPts.length, 21); } else tn.trailPts.length = 0;
    tn.trail.forEach((m, k) => { const i = (k + 1) * 3; m.visible = showBall && tn.trailPts.length > i + 2; if (m.visible) m.position.set(tn.trailPts[i], tn.trailPts[i + 1], tn.trailPts[i + 2]); });
    // where the coach's ball comes down, and the spot to meet it (lit: a swing now meets it)
    const incoming = t.phase === 'rally' && b.live && b.lastHit === 'a' && b.bounces === 0;
    const land = incoming ? nextBounce(b) : null;
    tn.marker.visible = !!land;
    if (land) { tn.marker.position.x = land.x; tn.marker.position.z = land.z; tn.marker.scale.setScalar(0.8 + 0.4 * Math.min(1, land.t)); }
    const q = t.phase === 'rally' ? swingQuality(t, 'p') : 0;
    tn.spot.visible = t.phase === 'rally' && b.lastHit === 'a';
    tn.spot.position.set(t.p.x + TENNIS.ideal, 0.016, t.p.z - 0.45);
    tn.spot.material.color.set(q >= 0.6 ? '#7dff6a' : q > 0 ? '#ffe14f' : '#ffffff');
    tn.spot.material.opacity = q > 0 ? 0.9 : t.p.armed > 0 ? 0.6 : 0.3;
    const ground = () => 0;
    tn.rigP.update(dt, t.p.x, t.p.z, Math.PI, ground, null, 0);
    tn.rigA.update(dt, t.a.x, t.a.z, 0, ground, null, 0);
    // the racket arms: ready in front, taken back while a swing waits (or the ball comes), swung through across the body;
    // the server's racket up behind the head under the toss
    const { hand, pole, dir, basis, shaft, face, side } = TN_TMP;
    const swingArm = (rig, r, s, f, serving, waiting) => {
      // f: +1 faces +z (the coach), −1 faces −z (the player); right = (−f, 0, 0) in x
      const right = -f, sw = s.swing > 0 ? 1 - s.swing / 0.35 : -1;
      let phi, y, reach = 0.55;
      if (sw >= 0) { phi = -1.0 + sw * 3.6; y = 0.95 + 0.45 * Math.max(0, sw - 0.5); }
      else if (serving) { phi = -0.5; y = 1.75; reach = 0.3; }
      else if (waiting) { phi = -1.0; y = 1.0; }
      else { phi = 0.7; y = 0.95; reach = 0.45; }
      // dir(φ): to the right at 0, forward at π/2, to the left at π
      dir.set(right * Math.cos(phi), 0, f * Math.sin(phi));
      hand.set(s.x + dir.x * reach, y, s.z + dir.z * reach);
      pole.set(right * 0.3 - dir.x * 0.4, -1, -f * 0.5 - dir.z * 0.4);
      rig.reachArm(1, hand, pole, hand);
      // the racket from the hand: its shaft out from the body and up, its face turned along the swing
      shaft.set(dir.x, serving && sw < 0 ? 1.4 : 0.55, dir.z).normalize();
      face.set(-right * Math.sin(phi), 0, f * Math.cos(phi));
      side.crossVectors(shaft, face).normalize();
      face.crossVectors(side, shaft);
      basis.makeBasis(side, shaft, face);
      r.position.copy(hand); r.quaternion.setFromRotationMatrix(basis);
    };
    const serveP = t.phase === 'serve' && t.server === 'p', serveA = t.phase === 'serve' && t.server === 'a';
    swingArm(tn.rigP, tn.rP, t.p, -1, serveP && !!t.toss, t.p.armed > 0 || (t.phase === 'rally' && b.lastHit === 'a' && b.vz > 0 && b.z > -1));
    swingArm(tn.rigA, tn.rA, t.a, 1, serveA && t.wait < 0.6, t.phase === 'rally' && b.lastHit === 'p' && b.vz < 0 && b.z < 1);
    tn.crowd.begin(); tn.crowd.add(tn.rigP, 0); tn.crowd.add(tn.rigA, 0); tn.crowd.end();
    // the camera: high behind the player, the whole court ahead (the player fully in view)
    tn.stage.camera(ctx.camera, { x: t.p.x * 0.45, y: 5.6, z: clamp(t.p.z + 6.4, 11, HALL.L / 2 - 0.6) }, { x: t.p.x * 0.2, y: 0, z: 2.5 });
    const serve = t.phase === 'serve' ? ` · ${tr(t.server === 'p' ? (t.toss ? 'Space at the top!' : 'your serve: Space') : 'coach serves')}` : '';
    tn.hud.set(`${tr('You')} <b>${t.score.p}</b> : <b>${t.score.a}</b> ${tr('Coach')}${serve}${t.fault && t.phase === 'serve' ? ` · ${tr('second serve')}` : ''}`);
  }
};

// =====================================================================================================================
// 7. The waterslide
// =====================================================================================================================
// (js/missions-slide.js has it)

// =====================================================================================================================
// 8. Paint a Kirchner
// =====================================================================================================================
const PW = 720, PH = 480, TPL_W = 192, TPL_H = 128;
const GALLERY_KEY = KEYS.gallery;
const readGallery = () => { try { return JSON.parse(localStorage.getItem(GALLERY_KEY) || '[]') || []; } catch { return []; } };
const BG = [244, 239, 228];

const KIRCHNER_FEATURE = {
  // (js/missions.js hides the game's own controls while this is true: at the easel; the walk there keeps them)
  ownControls: (run) => !!run.kp?.open,
  setup(run) {
    addStyle(run);
    const game = el('div', 'lm-game');
    game.hidden = true;
    const boxEl = el('div', 'lm-game-box');
    const info = el('div', 'lm-card', '');
    const row = el('div', 'lm-paint');
    const wrap = el('div', 'lm-paint-wrap');
    const canvas = el('canvas');
    canvas.width = PW; canvas.height = PH;
    const ih = globalThis.innerHeight || PH; // (a phone on its side: the canvas the whole height, the tools beside it)
    const dispW = Math.max(240, Math.min(PW, (globalThis.innerWidth || PW) - (isTouch() ? (ih <= 500 ? 230 : 20) : 140), (ih <= 500 ? ih - 44 : ih - 300) * 1.5));
    canvas.style.width = `${dispW}px`; canvas.style.aspectRatio = `${PW} / ${PH}`; canvas.style.background = `rgb(${BG.join(',')})`;
    const tplImg = el('img'); tplImg.hidden = true; tplImg.alt = '';
    wrap.append(canvas, tplImg);
    const tools = el('div', 'lm-paint-tools');
    const motif = el('img', 'lm-motif'); motif.alt = 'The view'; motif.title = 'The view (your motif)'; motif.hidden = true;
    const kp = run.kp = { motif, game, canvas, ctx: canvas.getContext('2d', { willReadFrequently: false }), info, tplImg, colour: 0, size: 18, open: false, drawing: null, template: null, captureN: 0, shown: false, png: null };
    const swatches = KIRCHNER_PALETTE.map((p, i) => {
      const s = el('button', `lm-swatch${i === 0 ? ' on' : ''}`); s.type = 'button'; s.style.background = p.hex; s.title = p.name;
      run.listen(s, 'pointerdown', (e) => { e.preventDefault(); kp.colour = i; swatches.forEach((x, k) => x.classList.toggle('on', k === i)); });
      return s;
    });
    const sizes = [['S', 6], ['M', 18], ['L', 42]].map(([label, px]) => {
      const b = el('button', `lm-btn sec${px === 18 ? ' on' : ''}`, label); b.type = 'button'; b.style.padding = '6px 12px';
      run.listen(b, 'pointerdown', (e) => { e.preventDefault(); kp.size = px; sizes.forEach((x) => x.classList.toggle('on', x === b)); });
      return b;
    });
    const contour = el('button', 'lm-btn sec', 'Contour'); contour.type = 'button'; contour.style.padding = '6px 12px';
    run.listen(contour, 'pointerdown', (e) => { e.preventDefault(); kp.colour = 7; kp.size = 5; swatches.forEach((x, k) => x.classList.toggle('on', k === 7)); sizes.forEach((x) => x.classList.toggle('on', x.textContent === 'S')); });
    const tpl = el('button', 'lm-btn sec', 'Template'); tpl.type = 'button'; tpl.style.padding = '6px 12px';
    run.listen(tpl, 'pointerdown', (e) => { e.preventDefault(); tplImg.hidden = !tplImg.hidden; tpl.classList.toggle('on', !tplImg.hidden); });
    const clear = el('button', 'lm-btn sec', 'Clear'); clear.type = 'button'; clear.style.padding = '6px 12px';
    run.listen(clear, 'pointerdown', (e) => { e.preventDefault(); kp.ctx.clearRect(0, 0, PW, PH); });
    const done = el('button', 'lm-btn', 'Done'); done.type = 'button';
    run.listen(done, 'pointerdown', (e) => { e.preventDefault(); KIRCHNER_FEATURE.finish(run); });
    // (the tools in rows of their own: one column of them ran off a 720 px window)
    const swRow = el('div', 'lm-row'); swRow.style.maxWidth = '184px'; swRow.append(...swatches);
    const rowOf = (...items) => { const r = el('div', 'lm-row'); r.append(...items); return r; };
    tools.append(motif, swRow, rowOf(...sizes), rowOf(contour, tpl), rowOf(clear, done));
    row.append(wrap, tools);
    boxEl.append(info, row);
    game.append(boxEl);
    document.body.append(game);
    run.cleanups.push(() => game.remove());
    // painting: round strokes in the colour, joined
    const at = (e) => canvasPoint(canvas, e, PW, PH);
    run.listen(canvas, 'pointerdown', (e) => {
      if (run.phase !== 'running' || !kp.template) return;
      e.preventDefault(); canvas.setPointerCapture?.(e.pointerId);
      kp.drawing = at(e);
      KIRCHNER_FEATURE.stroke(run, kp.drawing, kp.drawing);
    });
    run.listen(canvas, 'pointermove', (e) => { if (!kp.drawing) return; const p = at(e); KIRCHNER_FEATURE.stroke(run, kp.drawing, p); kp.drawing = p; });
    for (const ev of ['pointerup', 'pointercancel']) run.listen(canvas, ev, () => { kp.drawing = null; });
    keyHints(run, [[['Drag'], 'paint on the canvas'], [['Click'], 'colour, brush, Template, Done']], () => kp.open);
  },
  stroke(run, a, b) {
    const kp = run.kp, c = kp.ctx;
    c.strokeStyle = KIRCHNER_PALETTE[kp.colour].hex; c.lineWidth = kp.size; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + 0.01, b.y); c.stroke();
  },
  reset(run) {
    const kp = run.kp;
    kp.open = false; kp.game.hidden = true; kp.template = null; kp.captureN = 0; kp.shown = false; kp.png = null;
    kp.ctx.clearRect(0, 0, PW, PH);
    run.state.paint = null;
    holdWalker(run, false);
  },
  teardown(run) { run.kp.game.hidden = true; },
  key(run, e) { if (run.kp.open && (e.code === 'Space' || e.code === 'Enter')) swallow(e); },
  /** The view as Kirchner's palette: the renderer's picture, posterised; a synthetic valley when it cannot be read */
  capture(run) {
    const kp = run.kp;
    const src = globalThis.__slopdavosBuild?.renderer?.domElement || document.querySelector('#canvas-container canvas');
    const small = document.createElement('canvas'); small.width = TPL_W; small.height = TPL_H;
    const g = small.getContext('2d', { willReadFrequently: true });
    let ok = false;
    try {
      const sw = src.width, sh = src.height, k = Math.min(sw / TPL_W, sh / TPL_H);
      g.drawImage(src, (sw - TPL_W * k) / 2, (sh - TPL_H * k) / 2, TPL_W * k, TPL_H * k, 0, 0, TPL_W, TPL_H);
      const d = g.getImageData(0, 0, TPL_W, TPL_H).data;
      let sum = 0; for (let i = 0; i < d.length; i += 16) sum += d[i] + d[i + 1] + d[i + 2];
      ok = sum / (d.length / 16) > 30;
    } catch { ok = false; }
    if (!ok) {
      // (a valley: sky, mountains, the slopes, the village)
      const sky = g.createLinearGradient(0, 0, 0, TPL_H * 0.45); sky.addColorStop(0, '#3a6fd8'); sky.addColorStop(1, '#9cc4f0');
      g.fillStyle = sky; g.fillRect(0, 0, TPL_W, TPL_H);
      g.fillStyle = '#6b6f8a'; g.beginPath(); g.moveTo(0, 70); g.lineTo(40, 30); g.lineTo(80, 55); g.lineTo(120, 22); g.lineTo(160, 48); g.lineTo(192, 35); g.lineTo(192, 128); g.lineTo(0, 128); g.fill();
      g.fillStyle = '#f0f0f5'; g.beginPath(); g.moveTo(108, 34); g.lineTo(120, 22); g.lineTo(132, 34); g.fill();
      g.fillStyle = '#3f8f4a'; g.beginPath(); g.moveTo(0, 85); g.quadraticCurveTo(96, 60, 192, 80); g.lineTo(192, 128); g.lineTo(0, 128); g.fill();
      g.fillStyle = '#c9542f'; for (let k = 0; k < 7; k++) g.fillRect(20 + k * 24, 98 + (k % 2) * 6, 14, 10);
    }
    kp.motif.src = small.toDataURL('image/jpeg', 0.85); kp.motif.hidden = false;
    const d = g.getImageData(0, 0, TPL_W, TPL_H).data;
    const idx = new Int8Array(TPL_W * TPL_H);
    for (let i = 0; i < idx.length; i++) idx[i] = kirchnerIndex(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    // the template: a mode filter (flat areas), the palette, black where the family changes
    const out = g.createImageData(TPL_W, TPL_H);
    const fam = (v) => KIRCHNER_PALETTE[v].family;
    const flat = new Int8Array(idx.length);
    const cnt = new Uint8Array(8);
    for (let y = 0; y < TPL_H; y++) for (let x = 0; x < TPL_W; x++) {
      cnt.fill(0);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = clamp(x + i, 0, TPL_W - 1), yy = clamp(y + j, 0, TPL_H - 1); cnt[idx[yy * TPL_W + xx]]++; }
      let b = 0; for (let v = 1; v < 8; v++) if (cnt[v] > cnt[b]) b = v;
      flat[y * TPL_W + x] = b;
    }
    const PAL = KIRCHNER_PALETTE.map((p) => [parseInt(p.hex.slice(1, 3), 16), parseInt(p.hex.slice(3, 5), 16), parseInt(p.hex.slice(5, 7), 16)]);
    for (let y = 0; y < TPL_H; y++) for (let x = 0; x < TPL_W; x++) {
      const i = y * TPL_W + x, v = flat[i];
      const edge = (x + 1 < TPL_W && fam(flat[i + 1]) !== fam(v)) || (y + 1 < TPL_H && fam(flat[i + TPL_W]) !== fam(v));
      const c = edge ? PAL[7] : PAL[v];
      out.data[i * 4] = c[0]; out.data[i * 4 + 1] = c[1]; out.data[i * 4 + 2] = c[2]; out.data[i * 4 + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    kp.tplImg.src = small.toDataURL('image/png');
    const [cols, rows] = KIRCHNER.grid;
    const cells = gridMode(flat, TPL_W, TPL_H, cols, rows, { ignore: 0 });
    kp.template = { cells, edges: templateEdges(cells, cols, rows), fromView: ok };
    run.state.paint = { t: 0, result: null };
  },
  /** The painting on the grid: its colours (the background is empty), black contours */
  analyse(run) {
    const kp = run.kp;
    const w = 96, h = 64;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(kp.canvas, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const img = new Int8Array(w * h);
    for (let i = 0; i < img.length; i++) img[i] = d[i * 4 + 3] < 60 ? -1 : nearestPalette(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const [cols, rows] = KIRCHNER.grid;
    const cells = gridMode(img, w, h, cols, rows);
    const edges = new Uint8Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      let black = 0, n = 0;
      for (let y = Math.floor(cy * h / rows); y < Math.floor((cy + 1) * h / rows); y++) for (let x = Math.floor(cx * w / cols); x < Math.floor((cx + 1) * w / cols); x++) { n++; if (img[y * w + x] === 7) black++; }
      edges[cy * cols + cx] = black / Math.max(1, n) > 0.06 ? 1 : 0;
    }
    return { cells, edges };
  },
  finish(run) {
    const kp = run.kp, p = run.state.paint;
    if (!p || p.result || run.phase !== 'running') return;
    p.result = scorePainting(kp.template, KIRCHNER_FEATURE.analyse(run));
    // the picture on its primed canvas, saved; a thumbnail in the gallery (six at most)
    const out = document.createElement('canvas'); out.width = PW; out.height = PH;
    const g = out.getContext('2d');
    g.fillStyle = `rgb(${BG.join(',')})`; g.fillRect(0, 0, PW, PH); g.drawImage(kp.canvas, 0, 0);
    g.font = 'italic 600 16px Georgia, serif'; g.fillStyle = 'rgba(20,16,20,.7)'; g.textAlign = 'right';
    g.fillText(`Davos, ${new Date().toLocaleDateString('de-CH')}`, PW - 14, PH - 12);
    kp.png = out.toDataURL('image/png');
    try {
      const th = document.createElement('canvas'); th.width = 240; th.height = 160;
      th.getContext('2d').drawImage(out, 0, 0, 240, 160);
      const gal = readGallery();
      gal.unshift({ at: Date.now(), points: p.result.points, img: th.toDataURL('image/jpeg', 0.7) });
      localStorage.setItem(GALLERY_KEY, JSON.stringify(gal.slice(0, 6)));
    } catch { /* (storage full or off: no gallery) */ }
    kp.open = false; kp.game.hidden = true; holdWalker(run, false);
  },
  update(run, ctx, dt) {
    const kp = run.kp;
    const painting = run.def.objectives[run.index]?.id === 'paint';
    if (painting && !kp.open && live(run) && !run.state.paint?.result) { kp.open = true; kp.captureN = 0; holdWalker(run, true); }
    if (!kp.open) return;
    const p = run.state.paint;
    if (p && !p.result && run.phase === 'running') { p.t += dt; if (p.t >= KIRCHNER.length) KIRCHNER_FEATURE.finish(run); }
  },
  after(run, ctx, dt, cm) {
    const kp = run.kp;
    // the easel's view (the template is taken from it): from the forecourt, a little raised, over the valley
    if (kp.open) {
      const e = KIRCHNER.easel, h = KIRCHNER.view.heading;
      const y = surfaceHeight(e.x, e.z) + (KIRCHNER.view.height ?? 7);
      ctx.camera.position.set(e.x, y, e.z);
      ctx.camera.up.set(0, 1, 0);
      ctx.camera.lookAt(e.x + Math.sin(h) * 100, y + Math.tan(KIRCHNER.view.pitch) * 100, e.z + Math.cos(h) * 100);
      ctx.camera.updateMatrixWorld();
      if (!kp.template) {
        kp.captureN++;
        // (a few frames for the view to settle, then the picture right after this frame is drawn)
        if (kp.captureN === 6) queueMicrotask(() => { if (!run.disposed && kp.open) { KIRCHNER_FEATURE.capture(run); kp.game.hidden = false; } });
      }
      const p = run.state.paint;
      if (p) kp.info.innerHTML = `<b>${Math.max(0, Math.ceil(KIRCHNER.length - p.t))} s</b> · ${tr('paint the view in Kirchner\'s colours')} · ${tr('"Template" shows the posterised view')}${kp.template && !kp.template.fromView ? ` ${tr('(a sketch: the view could not be read)')}` : ''}`;
    }
    // the finish dialog: the picture, its download, the gallery
    if (run.phase === 'done' && kp.png && !kp.shown && run.ui.overlay && !run.ui.overlay.hidden) {
      const panel = run.ui.overlay.querySelector('.mission-dialog');
      const buttons = panel?.querySelector('.mission-dialog-buttons');
      if (panel && buttons) {
        kp.shown = true;
        const fig = el('div', 'lm-result');
        const img = el('img'); img.src = kp.png; img.alt = 'Your painting';
        const a = el('a', 'mission-btn mission-btn-secondary', 'Download PNG');
        a.href = kp.png; a.download = `kirchner-davos-${new Date().toISOString().slice(0, 10)}.png`;
        const gal = el('div', 'lm-gallery');
        for (const it of readGallery().slice(1)) { const t = el('img'); t.src = it.img; t.title = `${it.points} ${tr('pts')}`; gal.append(t); }
        fig.append(img, a);
        if (gal.childElementCount) fig.append(el('p', 'mission-dialog-note', 'Your earlier pictures'), gal);
        panel.insertBefore(fig, buttons);
      }
    }
  }
};


export const LOCAL_FEATURES = {
  beerVan: BEER_FEATURE,
  tennis: TENNIS_FEATURE,
  kirchner: KIRCHNER_FEATURE
};
// (what a stage and its display are made of, for js/missions-slide.js)
export { Stage, addStyle, blip, bottomHud, box, keyHints, merged, meshOf, paint };
