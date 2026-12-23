import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { surfaceHeight, groundHeight } from './terrain.js';
import { TLM_TREES } from './tlm-trees-data.js';
import { logoIndex, logoFor, logoImage, drawLogo } from './logos.js';
import { QUALITY } from './quality.js';
import { t as tr } from './i18n.js'; // (tr: the games below keep their `t` for times and the tennis state)
import {
  BREWERY, BEER, BEERS, BEER_STOPS, BEER_CRATES, beerStep, beerCareStep, cratesGone,
  GIPFELI, rollStep, rollPoints, rollVerdict, gipfeliNext, gipfeliScore,
  RACLETTE, createRaclette, racletteStep, racletteScrape, meltGrade,
  IBEX, legalIbex, ibexLabel, ibexScale, ibexRayHit, ballistics, ibexAlarm, herdCentre, stepHerd, huntShoot,
  SEEPROMENADE, SQUIRREL, squirrelSpots, stepSquirrels,
  COURT, TENNIS, createTennis, stepTennis, swingQuality, nextBounce,
  SLIDE, slideLength, slideCenterline, createRider, stepRider, slideAt, thetaEq,
  KIRCHNER, KIRCHNER_PALETTE, kirchnerIndex, nearestPalette, gridMode, templateEdges, scorePainting
} from './missions-data-local.js';
import { Cast, Poser, ease, fewer, turnTowards, waveElbow, waveTarget } from './mission-people.js';
import { CRATE, GATE_FACING, GATE_MIDDLE, atGate, breweryMaterial, brewhouse, crateGeometry, setBreweryGate } from './craft-beer-brewery.js';
import { particles } from './missions-kit.js';
import { el } from './dom.js';
import { msg } from './messages.js';
import { KEYS } from './storage-keys.js';

// js/missions-local.js
// The runtime of the eight missions at real places of Davos (js/missions-data-local.js has their definitions and the
// games' pure logic): js/missions.js merges LOCAL_FEATURES into its features, a mission asks for one by def.features.
//  - beerVan: the brewery's gate rolling up on the brewhouse (js/craft-beer-brewery.js), the crates (a roof rack on the VW
//    T3, a stack in the gate, those in the player's arms, its hands on the handles), the brewer and the landlords, the
//    bottles breaking; the logic in js/missions-data-local.js beerStep and beerCareStep.
//  - gipfeli / raclette / kirchner: a mini game on a canvas over the view (the walker waits meanwhile); the Kirchner
//    easel takes the view from the renderer for its template.
//  - ibexHunt: the herd on the steep flank (simple models: body, legs, curved horns), the rifle with its scope view
//    (zoom, breathing sway, wind), the herd's alarm.
//  - squirrels: larch trunks along the Seepromenade, the squirrels coming down them, the nut in the player's hand.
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
.lm-hud[hidden],.lm-game[hidden],.lm-pad[hidden],.lm-scope[hidden]{display:none!important}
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
.lm-scope{position:fixed;inset:0;z-index:44;pointer-events:auto;touch-action:none;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) 37vmin,rgba(0,0,0,.96) 38vmin)}
.lm-scope::before,.lm-scope::after{content:'';position:absolute;left:50%;top:50%;background:#000}
.lm-scope::before{width:76vmin;height:2px;margin:-1px 0 0 -38vmin;background:linear-gradient(90deg,#000 0,#000 40%,transparent 40%,transparent 60%,#000 60%)}
.lm-scope::after{height:76vmin;width:2px;margin:-38vmin 0 0 -1px;background:linear-gradient(180deg,#000 0,#000 40%,transparent 40%,transparent 60%,#000 60%)}
.lm-scope-dot{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#e33}
.lm-scope-info{position:absolute;left:50%;top:calc(50% + 40vmin);transform:translateX(-50%);font:600 14px Inter,system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 4px #000;white-space:nowrap}
.lm-scope-info.ok{color:#9dff8a}.lm-scope-info.no{color:#ff8a8a}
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
const ball = (r, sx, sy, sz, x, y, z, col, seg = 10) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6 | 0)); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g, col); };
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
/** A canvas sized for the device's pixels, drawn in CSS px */
function hiCanvas(w, h) {
  const c = el('canvas');
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = `${w}px`;
  c.style.aspectRatio = `${w} / ${h}`;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  return { canvas: c, ctx, w, h };
}
/** CSS px of the pointer on a canvas laid out at (w × h) CSS px, whatever its displayed size */
function canvasPoint(canvas, e, w, h) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
}
// (on a desk wide enough for the key bar, css/style.css's --keybar-clear: the game a little shorter, so its buttons stay above
// it; a phone on its side: the game from the top, the whole height but the card and the button)
const keyBarRoom = () => ((globalThis.innerWidth || 0) > 1240 && !isTouch() ? 20 : 0);
const gameRoomH = (h) => { const ih = globalThis.innerHeight || h; return ih <= 500 ? ih - 96 : ih - 330 - keyBarRoom(); };
const fitWidth = (w, h) => Math.max(240, Math.min(w, (globalThis.innerWidth || w) - 20, gameRoomH(h) * (w / h)));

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
function touchPad(run, buttons) {
  const pad = el('div', 'lm-pad');
  pad.hidden = true;
  const out = {};
  for (const b of buttons) {
    const btn = el('button', 'lm-btn', b.label);
    btn.type = 'button';
    run.listen(btn, 'pointerdown', (e) => { e.preventDefault(); btn.classList.add('on'); b.down?.(e); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) run.listen(btn, ev, () => { if (btn.classList.contains('on')) { btn.classList.remove('on'); b.up?.(); } });
    pad.append(btn);
    out[b.id || b.label] = btn;
  }
  document.body.append(pad);
  run.cleanups.push(() => pad.remove());
  return { pad, buttons: out, show(on) { pad.hidden = !on; } };
}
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
// 2. The Gipfeli: rolling on a canvas, then the bike
// =====================================================================================================================
const GW = 600, GH = 400;
const GIPFELI_FEATURE = {
  // (js/missions.js hides the game's own controls while this is true: rolling the dough; the walk in and the ride out keep them)
  ownControls: (run) => !!run.gw?.open,
  setup(run) {
    addStyle(run);
    const game = el('div', 'lm-game');
    game.hidden = true;
    const boxEl = el('div', 'lm-game-box');
    const cv = hiCanvas(GW, GH);
    cv.canvas.style.width = `${fitWidth(GW, GH)}px`;
    const info = el('div', 'lm-card', '');
    const tap = el('button', 'lm-btn', 'Roll (tap steadily)');
    tap.type = 'button';
    boxEl.append(info, cv.canvas, tap);
    game.append(boxEl);
    document.body.append(game);
    run.cleanups.push(() => game.remove());
    const gw = run.gw = { game, cv, info, tap, open: false, drag: null, dp: 0, pushes: 0, verdictT: 0, verdict: '', t: 0, flour: Array.from({ length: 60 }, () => [Math.random() * GW, Math.random() * GH, Math.random() * 2 + 0.5]) };
    run.listen(cv.canvas, 'pointerdown', (e) => { e.preventDefault(); cv.canvas.setPointerCapture?.(e.pointerId); gw.drag = canvasPoint(cv.canvas, e, GW, GH); });
    run.listen(cv.canvas, 'pointermove', (e) => {
      if (!gw.drag) return;
      const p = canvasPoint(cv.canvas, e, GW, GH);
      gw.dp += Math.max(0, p.y - gw.drag.y) / 250; // (250 px: the dough's length)
      gw.drag = p;
    });
    for (const ev of ['pointerup', 'pointercancel']) run.listen(cv.canvas, ev, () => { gw.drag = null; });
    run.listen(tap, 'pointerdown', (e) => { e.preventDefault(); gw.pushes++; });
    gw.hud = bottomHud(run);
    keyHints(run, [[['Drag'], 'roll the dough down'], [['S', 'Space'], 'or tap steadily']], () => gw.open);
  },
  reset(run) { const gw = run.gw; gw.open = false; gw.game.hidden = true; gw.dp = 0; gw.pushes = 0; gw.verdictT = 0; holdWalker(run, false); },
  teardown(run) { run.gw.game.hidden = true; },
  key(run, e) {
    if (!run.gw.open) return;
    if (['KeyS', 'ArrowDown', 'Space', 'Enter'].includes(e.code) && run.phase !== 'intro') { swallow(e); if (!e.repeat) run.gw.pushes++; }
  },
  update(run, ctx, dt) {
    const gw = run.gw, g = run.state.gipfeli;
    const forming = run.def.objectives[run.index]?.id === 'form';
    if (forming && !gw.open && live(run)) { gw.open = true; gw.game.hidden = false; holdWalker(run, true); }
    if (!forming && gw.open) { gw.open = false; gw.game.hidden = true; holdWalker(run, false); }
    if (!gw.open || run.phase !== 'running') { gw.dp = 0; gw.pushes = 0; return; }
    gw.t += dt;
    if (gw.verdictT > 0) { gw.verdictT -= dt; if (gw.verdictT <= 0) gipfeliNext(g); gw.dp = 0; gw.pushes = 0; return; }
    const r = g.current;
    if (!r) return;
    const dragging = !!gw.drag;
    rollStep(r, dragging ? { dp: gw.dp } : { push: gw.pushes }, dt);
    gw.dp = 0; gw.pushes = 0;
    if (r.done) { gw.verdict = `${tr(rollVerdict(r))} +${rollPoints(r)}`; gw.verdictT = 0.9; blip(run, r.quality > 0.6 ? 'good' : 'bad'); }
  },
  after(run, ctx) {
    const gw = run.gw, g = run.state.gipfeli;
    gw.hud.show(!gw.open && run.index >= 2 && run.phase === 'running');
    if (!gw.open) return;
    const { ctx: c } = gw.cv;
    const r = g.current || g.rolls[g.rolls.length - 1];
    drawGipfeliBoard(c, gw, r, g);
    const n = g.rolls.length + (g.current ? 1 : 0);
    gw.info.innerHTML = `Gipfeli <b>${Math.min(GIPFELI.count, n)}/${GIPFELI.count}</b> · ${gipfeliScore(g)} ${tr('pts')} · ${tr('drag down over the dough at an even pace')}`;
  }
};

function drawGipfeliBoard(c, gw, r, g) {
  // the board
  const grd = c.createLinearGradient(0, 0, 0, GH);
  grd.addColorStop(0, '#b98552'); grd.addColorStop(1, '#8f6136');
  c.fillStyle = grd; c.fillRect(0, 0, GW, GH);
  c.strokeStyle = 'rgba(70,40,15,.18)'; c.lineWidth = 2;
  for (let y = 18; y < GH; y += 26) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(GW * 0.3, y + 6, GW * 0.6, y - 6, GW, y + 3); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (const [x, y, s] of gw.flour) { c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill(); }
  // the finished ones in a row at the left
  g.rolls.forEach((done, i) => drawCroissant(c, 52, 60 + i * 64, 0.55, done.quality));
  if (!r) return;
  const cx = GW * 0.47, top = 70, len = 260, base = 300;
  const p = r.p;
  // the dough triangle below the roll
  const yr = top + p * len, wr = base * (1 - p);
  c.fillStyle = '#f1dcb0';
  c.beginPath(); c.moveTo(cx - wr / 2, yr); c.lineTo(cx + wr / 2, yr); c.lineTo(cx, top + len + 28); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,120,60,.35)'; c.stroke();
  // the roll
  const th = 12 + 30 * p, rw = Math.max(40, base * (1 - p * 0.75));
  const rg = c.createLinearGradient(0, yr - th, 0, yr + th * 0.4);
  rg.addColorStop(0, '#f7e6c2'); rg.addColorStop(1, '#d8b47c');
  c.fillStyle = rg; c.beginPath(); c.roundRect(cx - rw / 2, yr - th, rw, th + 6, th / 2); c.fill();
  c.strokeStyle = 'rgba(150,100,40,.5)'; c.lineWidth = 1.5;
  for (let k = 1; k < 2 + p * 5; k++) { const x = cx - rw / 2 + (rw * k) / (2 + p * 5); c.beginPath(); c.moveTo(x, yr - th + 2); c.quadraticCurveTo(x + 8, yr - th / 2, x, yr + 4); c.stroke(); }
  // the hand's arrow
  if (!r.done) { c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '700 15px Inter, sans-serif'; c.textAlign = 'center'; c.fillText(`↓ ${tr('roll down')} ↓`, cx, top + len + 58); }
  // the pace meter
  const mx = GW - 70, my = 50, mh = GH - 100;
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(mx, my, 26, mh, 13); c.fill();
  const toY = (v) => my + mh - clamp(v / GIPFELI.tear, 0, 1) * mh;
  c.fillStyle = 'rgba(80,220,120,.75)'; c.fillRect(mx + 3, toY(GIPFELI.band[1]), 20, toY(GIPFELI.band[0]) - toY(GIPFELI.band[1]));
  c.fillStyle = r.v > GIPFELI.band[1] ? '#ff6b6b' : r.v >= GIPFELI.band[0] ? '#7dffb0' : '#ffe14f';
  c.beginPath(); c.arc(mx + 13, toY(r.v), 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.font = '600 12px Inter, sans-serif'; c.textAlign = 'center';
  c.fillText(tr('fast'), mx + 13, my - 10); c.fillText(tr('slow'), mx + 13, my + mh + 18);
  if (gw.verdictT > 0) {
    drawCroissant(c, cx, GH / 2, 1.5, r.quality);
    c.font = '900 30px Inter, sans-serif'; c.fillStyle = '#ffe14f'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5;
    c.strokeText(gw.verdict, cx, GH - 40); c.fillText(gw.verdict, cx, GH - 40);
  }
}
function drawCroissant(c, x, y, s, q) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const col = q > 0.8 ? '#d9922e' : q > 0.5 ? '#e0a64a' : '#e8c27a';
  c.fillStyle = col; c.strokeStyle = 'rgba(110,60,10,.55)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-44, 10); c.quadraticCurveTo(-30, -26, 0, -24); c.quadraticCurveTo(30, -26, 44, 10); c.quadraticCurveTo(28, -6, 0, -4); c.quadraticCurveTo(-28, -6, -44, 10); c.fill(); c.stroke();
  for (const k of [-20, -7, 7, 20]) { c.beginPath(); c.moveTo(k, -22); c.quadraticCurveTo(k + 4, -12, k, -5); c.stroke(); }
  c.restore();
}

// =====================================================================================================================
// 3. Raclette at Käch: the grill, the half wheel, the queue
// =====================================================================================================================
const RW = 640, RH = 420;
const meltColour = (m) => {
  const stops = [[0, [250, 236, 180]], [0.5, [252, 220, 120]], [0.66, [245, 190, 60]], [0.8, [205, 130, 40]], [0.92, [150, 80, 25]], [1.0, [40, 25, 15]]];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 1; i < stops.length; i++) if (m <= stops[i][0]) { a = stops[i - 1]; b = stops[i]; break; }
  const t = clamp((m - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
  return `rgb(${a[1].map((v, k) => Math.round(v + (b[1][k] - v) * t)).join(',')})`;
};
const RACLETTE_FEATURE = {
  // (js/missions.js hides the game's own controls while this is true: scraping the cheese; the walk to the stove keeps them)
  ownControls: (run) => !!run.rc?.open,
  setup(run) {
    addStyle(run);
    const game = el('div', 'lm-game');
    game.hidden = true;
    const boxEl = el('div', 'lm-game-box');
    const cv = hiCanvas(RW, RH);
    cv.canvas.style.width = `${fitWidth(RW, RH)}px`;
    const info = el('div', 'lm-card', '');
    const btn = el('button', 'lm-btn', 'Scrape!');
    btn.type = 'button';
    boxEl.append(info, cv.canvas, btn);
    game.append(boxEl);
    document.body.append(game);
    run.cleanups.push(() => game.remove());
    const rc = run.rc = { game, cv, info, open: false, swipe: null, knife: 0, plate: null, bubbles: Array.from({ length: 26 }, () => [Math.random(), Math.random(), Math.random()]) };
    run.listen(cv.canvas, 'pointerdown', (e) => { e.preventDefault(); cv.canvas.setPointerCapture?.(e.pointerId); rc.swipe = { ...canvasPoint(cv.canvas, e, RW, RH), t: performance.now() }; });
    run.listen(cv.canvas, 'pointermove', (e) => {
      if (!rc.swipe) return;
      const p = canvasPoint(cv.canvas, e, RW, RH);
      if (Math.abs(p.x - rc.swipe.x) > 120 && performance.now() - rc.swipe.t < 900) { rc.swipe = null; RACLETTE_FEATURE.scrape(run); }
    });
    for (const ev of ['pointerup', 'pointercancel']) run.listen(cv.canvas, ev, () => { rc.swipe = null; });
    run.listen(btn, 'pointerdown', (e) => { e.preventDefault(); RACLETTE_FEATURE.scrape(run); });
    keyHints(run, [[['Space', 'S'], 'scrape a plate'], [['Swipe'], 'or across the cheese']], () => rc.open);
  },
  reset(run) { const rc = run.rc; rc.open = false; rc.game.hidden = true; rc.plate = null; rc.knife = 0; run.state.game = null; holdWalker(run, false); },
  teardown(run) { run.rc.game.hidden = true; },
  scrape(run) {
    const g = run.state.game;
    if (!g || run.phase !== 'running') return;
    const melt = g.melt;
    const r = racletteScrape(g);
    if (!r) return;
    run.rc.knife = 0.35;
    run.rc.plate = { melt, r, t: 1.6 };
    blip(run, 'scrape');
    setTimeout(() => { if (!run.disposed) blip(run, r.points >= 100 ? 'good' : r.points < 20 ? 'bad' : 'pock'); }, 120);
  },
  key(run, e) {
    if (!run.rc.open) return;
    if (['Space', 'Enter', 'KeyS', 'ArrowDown'].includes(e.code) && run.phase !== 'intro') { swallow(e); if (!e.repeat) RACLETTE_FEATURE.scrape(run); }
  },
  update(run, ctx, dt) {
    const rc = run.rc;
    const serving = run.def.objectives[run.index]?.id === 'serve';
    if (serving && !rc.open && live(run)) { rc.open = true; rc.game.hidden = false; run.state.game = createRaclette(7); holdWalker(run, true); }
    if (!serving && rc.open && run.phase !== 'running') { rc.open = false; rc.game.hidden = true; holdWalker(run, false); }
    if (!rc.open || run.phase !== 'running') return;
    racletteStep(run.state.game, dt);
    rc.knife = Math.max(0, rc.knife - dt);
    if (rc.plate) rc.plate.t -= dt;
  },
  after(run) {
    const rc = run.rc, g = run.state.game;
    if (run.phase === 'done' && rc.open) { rc.open = false; rc.game.hidden = true; holdWalker(run, false); }
    if (!rc.open || !g) return;
    drawRaclette(rc.cv.ctx, rc, g);
    rc.info.innerHTML = `<b>${Math.max(0, g.score)}</b> ${tr('pts')} · ${g.served} ${tr('plates')} · ${Math.max(0, Math.ceil(RACLETTE.length - g.t))} s · ${tr('scrape when the cheese matches the order: swipe across it, or Space')}`;
  }
};

function drawRaclette(c, rc, g) {
  const now = g.t;
  c.fillStyle = '#2b1d14'; c.fillRect(0, 0, RW, RH);
  const wood = c.createLinearGradient(0, 230, 0, RH);
  wood.addColorStop(0, '#6b4429'); wood.addColorStop(1, '#4a2e1b');
  c.fillStyle = wood; c.fillRect(0, 250, RW, RH - 250);
  // the grill: a hood with glowing rods
  const gx = 60, gw = 300;
  c.fillStyle = '#3a3a3e'; c.beginPath(); c.roundRect(gx - 10, 60, gw + 20, 34, 10); c.fill();
  for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(255,${80 + 40 * Math.sin(now * 6 + k)},40,.9)`; c.fillRect(gx + 14 + k * 58, 92, 40, 5); }
  const glow = c.createRadialGradient(gx + gw / 2, 100, 10, gx + gw / 2, 120, 160);
  glow.addColorStop(0, 'rgba(255,120,40,.35)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  c.fillStyle = glow; c.fillRect(gx - 40, 90, gw + 80, 150);
  // the half wheel: the rind and the cut face, tilted up to the grill
  const cx = gx + gw / 2, cy = 190;
  c.fillStyle = '#c98a2e'; c.beginPath(); c.ellipse(cx, cy + 22, 140, 40, 0, 0, Math.PI); c.fill();
  c.fillRect(cx - 140, cy - 2, 280, 24);
  c.fillStyle = meltColour(g.melt); c.beginPath(); c.ellipse(cx, cy, 140, 38, 0, 0, Math.PI * 2); c.fill();
  // bubbles and brown spots
  for (const [u, v, s] of rc.bubbles) {
    const a = u * Math.PI * 2, rr = Math.sqrt(v);
    const bx = cx + Math.cos(a) * 128 * rr, by = cy + Math.sin(a) * 32 * rr;
    if (g.melt > 0.5) { c.fillStyle = `rgba(255,255,230,${0.25 + 0.3 * Math.sin(now * 5 + s * 9) ** 2})`; c.beginPath(); c.arc(bx, by, 2 + s * 4 * (g.melt - 0.4), 0, Math.PI * 2); c.fill(); }
    if (g.melt > 0.76) { c.fillStyle = `rgba(120,60,15,${Math.min(0.7, (g.melt - 0.76) * 3)})`; c.beginPath(); c.arc(bx + 5, by + 2, 3 + s * 5, 0, Math.PI * 2); c.fill(); }
  }
  if (g.melt > 0.95) { c.fillStyle = 'rgba(200,200,200,.25)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(cx - 60 + k * 40, cy - 40 - ((now * 30 + k * 17) % 50), 14, 0, Math.PI * 2); c.fill(); } }
  // the knife's sweep
  if (rc.knife > 0) {
    const t = 1 - rc.knife / 0.35, kx = cx - 150 + t * 300;
    c.fillStyle = '#d9dde3'; c.beginPath(); c.moveTo(kx, cy - 30); c.lineTo(kx + 14, cy - 30); c.lineTo(kx + 8, cy + 50); c.lineTo(kx - 4, cy + 50); c.fill();
    c.fillStyle = '#5a3a22'; c.fillRect(kx - 2, cy - 70, 16, 40);
  }
  // the melt gauge
  const mx = 40, my = 290, mw = 340;
  const z = RACLETTE.zones, X = (m) => mx + (m / 1.05) * mw;
  c.fillStyle = '#f4ebc6'; c.fillRect(mx, my, mw, 20);
  c.fillStyle = '#f7c948'; c.fillRect(X(z.normal[0]), my, X(z.normal[1]) - X(z.normal[0]), 20);
  c.fillStyle = '#b8671f'; c.fillRect(X(z.crispy[0]), my, X(z.crispy[1]) - X(z.crispy[0]), 20);
  c.fillStyle = '#1a1210'; c.fillRect(X(z.burnt), my, X(1.05) - X(z.burnt), 20);
  c.font = '700 12px Inter, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff';
  c.fillText(tr('raw'), X(0.25), my + 38); c.fillText(tr('normal'), X((z.normal[0] + z.normal[1]) / 2), my + 38); c.fillText(tr('crispy'), X((z.crispy[0] + z.crispy[1]) / 2), my + 38); c.fillText(tr('burnt'), X(1.0), my + 38);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(X(g.melt), my - 4); c.lineTo(X(g.melt) - 7, my - 14); c.lineTo(X(g.melt) + 7, my - 14); c.fill();
  c.fillRect(X(g.melt) - 1.5, my - 4, 3, 28);
  // the plate just served
  if (rc.plate && rc.plate.t > 0) {
    const px = 210, py = 370;
    c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(px, py, 70, 22, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = meltColour(rc.plate.melt); c.beginPath(); c.ellipse(px, py - 3, 46, 12, 0, 0, Math.PI * 2); c.fill();
    const r = rc.plate.r;
    c.font = '900 24px Inter, sans-serif'; c.fillStyle = r.points >= 100 ? '#ffe14f' : r.points < 20 ? '#ff6b6b' : '#fff';
    const label = !r.order ? tr('Nobody waiting') : r.grade === 'burnt' ? `${tr('Burnt!')} ${r.points}` : r.grade === r.order ? `${tr('Just right!')} +${r.points}` : r.grade === 'raw' || r.grade === 'soft' ? `${tr('Too runny')} +${r.points}` : `${tr(r.order === 'crispy' ? 'Wanted extra crispy' : 'Wanted normal')} +${r.points}`;
    c.fillText(label, px, py - 34);
  }
  // the queue
  c.textAlign = 'left';
  c.font = '800 15px Inter, sans-serif'; c.fillStyle = '#fff'; c.fillText(tr('Orders'), 430, 40);
  g.queue.forEach((q, i) => {
    const y = 56 + i * 82;
    c.fillStyle = i === 0 ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)'; c.beginPath(); c.roundRect(420, y, 200, 72, 12); c.fill();
    c.fillStyle = ['#e07a5f', '#81b29a', '#f2cc8f', '#3d85c6', '#c06c84'][q.id % 5];
    c.beginPath(); c.arc(450, y + 28, 16, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe0c4'; c.beginPath(); c.arc(450, y + 24, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = '700 15px Inter, sans-serif';
    c.fillText(tr(q.kind === 'crispy' ? 'Extra crispy' : 'Normal'), 474, y + 26);
    c.fillStyle = q.kind === 'crispy' ? '#b8671f' : '#f7c948'; c.beginPath(); c.arc(600, y + 22, 8, 0, Math.PI * 2); c.fill();
    const left = 1 - q.wait / RACLETTE.patience;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(474, y + 44, 130, 8);
    c.fillStyle = left > 0.5 ? '#7dffb0' : left > 0.25 ? '#ffe14f' : '#ff6b6b'; c.fillRect(474, y + 44, 130 * clamp(left, 0, 1), 8);
  });
  if (!g.queue.length) { c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '600 14px Inter, sans-serif'; c.fillText(tr('Waiting for guests …'), 430, 70); }
  c.textAlign = 'center'; c.fillStyle = '#ffe9b0'; c.font = '800 18px Georgia, serif';
  c.fillText('Gourmet Käch · Raclette', 210, 30);
  c.font = '600 12px Inter, sans-serif'; c.fillStyle = 'rgba(255,255,255,.8)';
  c.fillText(`${tr('melt')}: ${tr(meltGrade(g.melt))}`, X(g.melt), my - 20);
}

// =====================================================================================================================
// 4. The ibex hunt
// =====================================================================================================================
export function ibexGeometry(a) {
  const male = a.sex === 'm';
  const fur = male ? (a.age === 'old' ? '#5f4b38' : '#6e5a44') : '#8a7458', dark = '#3c3026', horn = '#4a3d30', belly = '#c9b79c';
  const parts = [
    ball(1, 0.27, 0.32, 0.62, 0, 0.8, 0, fur, 12), // the body
    ball(1, 0.2, 0.22, 0.3, 0, 0.66, 0.05, belly, 8),
    ball(1, 0.25, 0.3, 0.28, 0, 0.88, 0.38, fur, 10) // the shoulder
  ];
  const neck = new THREE.CylinderGeometry(0.1, 0.14, 0.45, 8); neck.rotateX(-0.75); neck.translate(0, 1.05, 0.62); parts.push(paint(neck, fur));
  parts.push(ball(1, 0.1, 0.12, 0.2, 0, 1.2, 0.86, fur, 10)); // the head
  parts.push(ball(1, 0.06, 0.06, 0.08, 0, 1.13, 1.02, dark, 6)); // the muzzle
  if (male && a.age !== 'kid') { const beard = new THREE.ConeGeometry(0.035, 0.14, 6); beard.rotateX(Math.PI); beard.translate(0, 1.02, 0.94); parts.push(paint(beard, dark)); }
  for (const [x, z] of [[-0.13, 0.42], [0.13, 0.42], [-0.13, -0.42], [0.13, -0.42]]) {
    const leg = new THREE.CylinderGeometry(0.045, 0.035, 0.62, 6); leg.translate(x, 0.31, z); parts.push(paint(leg, x < 0 ? fur : dark));
  }
  // the horns: arcs sweeping back over the neck, ridged (a ring of beads) on a buck
  for (const s of [-1, 1]) {
    const R = Math.max(0.05, a.horn * 0.62), pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, ang = t * 2.0; pts.push(new THREE.Vector3(s * (0.05 + t * 0.08 * a.horn), 1.3 + Math.sin(ang) * R, 0.82 - (1 - Math.cos(ang)) * R)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, male ? 0.032 + a.horn * 0.02 : 0.018, 6, false);
    parts.push(paint(tube, horn));
  }
  const ear = new THREE.ConeGeometry(0.03, 0.09, 4);
  for (const s of [-1, 1]) { const e = ear.clone(); e.rotateZ(s * 1.0); e.translate(s * 0.09, 1.27, 0.78); parts.push(paint(e, fur)); }
  return merged(parts);
}

// The scope's power as the camera's field of view (°): opened at the widest, to find the animal in, then zoomed in
const SCOPE_FOV = { min: 2.2, max: 18 };
const AIM_RANGE = 600; // m: an ibex this far off still gets its mark in the open view
// the coarse aim before the scope (a crosshair at the view's centre, a mark over each ibex in sight) and the scope's
// arrow to the next old buck; in a style of their own (the shared block above belongs to all the games)
const IBEX_STYLE = `
.lm-aim{position:fixed;inset:0;z-index:36;pointer-events:none;font:700 11px Inter,system-ui,sans-serif;color:#fff}
.lm-aim[hidden]{display:none!important}
.lm-aim-cross{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-13px 0 0 -13px;border:2px solid rgba(255,255,255,.85);border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.45)}
.lm-aim-cross::after{content:'';position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#ff4b4b;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.lm-aim-mark{position:absolute;left:0;top:0;width:0;height:0;will-change:transform;color:#ff8a8a;opacity:.75}
.lm-aim-mark[hidden]{display:none}
.lm-aim-mark.ok{color:#9dff8a;opacity:1}
.lm-aim-mark i{position:absolute;left:-5px;top:-6px;width:7px;height:7px;border:2px solid currentColor;transform:rotate(45deg);box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.lm-aim-mark span{position:absolute;left:50%;bottom:9px;transform:translateX(-50%);white-space:nowrap;text-shadow:0 1px 3px #000,0 0 2px #000}
.lm-scope-arrow{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;font:900 26px/30px Inter,system-ui,sans-serif;text-align:center;color:#ffe14f;text-shadow:0 1px 4px #000;pointer-events:none}
.lm-scope-arrow[hidden]{display:none}
`;

const IBEX_FEATURE = {
  setup(run) {
    addStyle(run);
    const css = el('style'); css.textContent = IBEX_STYLE; document.head.append(css); run.cleanups.push(() => css.remove());
    const ih = run.ih = { meshes: [], mat: litMat(), scoped: false, fov0: null, yaw: 0, pitch: 0, sway: 0, breath: 4, holding: false, recover: 0, fov: SCOPE_FOV.max, kick: 0, rifle: null, info: null, last: null,
      zoomKey: 0, zoomIn: false, zoomOut: false, panT: 0, aim: null, marks: [], markT: 0, arrow: null };
    // the rifle at the shoulder (a stock, the barrel, the scope)
    const rifle = new THREE.Group();
    rifle.add(meshOf(merged([box(0.06, 0.1, 0.42, 0, 0, -0.1, '#5a3b22'), box(0.03, 0.03, 0.62, 0, 0.03, 0.42, '#222'), box(0.05, 0.05, 0.3, 0, 0.1, 0.2, '#111')]), litMat()));
    run.group.add(rifle);
    ih.rifle = rifle;
    // the scope's view: a black ring, the crosshair, the range and the animal under it
    const scope = el('div', 'lm-scope');
    scope.hidden = true;
    scope.append(el('div', 'lm-scope-dot'));
    const info = el('div', 'lm-scope-info', '');
    scope.append(info);
    // (no ibex in the ring: an arrow at its edge to the next old buck)
    const arrow = el('div', 'lm-scope-arrow', '➤');
    arrow.hidden = true;
    scope.append(arrow);
    document.body.append(scope);
    run.cleanups.push(() => scope.remove());
    ih.scope = scope; ih.info = info; ih.arrow = arrow;
    // the coarse aim in the open view: a crosshair at the centre (where the scope opens) and the herd's marks
    const aim = el('div', 'lm-aim');
    aim.hidden = true;
    aim.append(el('div', 'lm-aim-cross'));
    document.body.append(aim);
    run.cleanups.push(() => aim.remove());
    ih.aim = aim;
    let drag = null;
    run.listen(scope, 'pointerdown', (e) => { e.preventDefault(); scope.setPointerCapture?.(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, button: e.button }; });
    run.listen(scope, 'pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      const k = (ih.fov * Math.PI / 180) / (globalThis.innerHeight || 800);
      ih.yaw -= dx * k * 0.9; ih.pitch = clamp(ih.pitch - dy * k * 0.9, -0.6, 0.6);
    });
    run.listen(scope, 'pointerup', (e) => { if (drag && drag.moved < 8 && performance.now() - drag.t < 350 && drag.button === 0) IBEX_FEATURE.fire(run); drag = null; });
    run.listen(scope, 'contextmenu', (e) => { e.preventDefault(); IBEX_FEATURE.toggleScope(run, false); });
    run.listen(scope, 'wheel', (e) => { e.preventDefault(); ih.fov = clamp(ih.fov * (e.deltaY > 0 ? 1.15 : 0.87), SCOPE_FOV.min, SCOPE_FOV.max); }, { passive: false });
    // right click on the view: the scope
    const canvas = document.getElementById('canvas-container');
    run.listen(canvas, 'contextmenu', (e) => { if (run.def.objectives[run.index]?.id === 'hunt') { e.preventDefault(); IBEX_FEATURE.toggleScope(run, true); } });
    ih.pad = touchPad(run, [
      { id: 'scope', label: 'Scope', down: () => IBEX_FEATURE.toggleScope(run) },
      { id: 'breath', label: 'Breath', down: () => { ih.holding = true; }, up: () => { ih.holding = false; } },
      { id: 'fire', label: 'Fire', down: () => IBEX_FEATURE.fire(run) },
      { id: 'zoomIn', label: 'Zoom +', down: () => { ih.zoomIn = true; }, up: () => { ih.zoomIn = false; } },
      { id: 'zoomOut', label: 'Zoom −', down: () => { ih.zoomOut = true; }, up: () => { ih.zoomOut = false; } }
    ]);
    ih.hud = bottomHud(run);
    // the key bar: the scope on the stand; through it, its keys alone (the walker waits)
    const hunting = () => run.def.objectives[run.index]?.id === 'hunt';
    keyHints(run, [[['Z', 'Right click'], 'scope']], () => hunting() && !ih.scoped);
    keyHints(run, [[['Drag', 'W', 'A', 'S', 'D'], 'aim'], [['Wheel', 'Q', 'E'], 'zoom'], [['Shift'], 'hold: hold your breath'], [['Space', 'Click'], 'fire'], [['Z', 'Esc'], 'lower the scope']], () => ih.scoped, () => ih.scoped);
    // the zoom held: E in, Q out (key() takes the keys, the bar lists them above), the d-pad up / down on a gamepad
    // (the touch screens: the pad's Zoom + / −); above the scope's hints, which hide the layers under them
    run.actions([
      { id: 'ibex-zoom-in', kind: 'hold', label: 'Zoom in', keys: ['KeyE'], kbd: ['E'], keyboard: false, hint: false, touch: false, pad: 'up', when: () => ih.scoped, run: (on) => { ih.zoomIn = on; } },
      { id: 'ibex-zoom-out', kind: 'hold', label: 'Zoom out', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, hint: false, touch: false, pad: 'down', when: () => ih.scoped, run: (on) => { ih.zoomOut = on; } }
    ]);
    bindKeyUps(run, (e) => { if (e.code === 'KeyE' && ih.zoomKey > 0 || e.code === 'KeyQ' && ih.zoomKey < 0) ih.zoomKey = 0; });
  },
  reset(run) {
    const ih = run.ih;
    IBEX_FEATURE.toggleScope(run, false);
    for (const m of ih.meshes) { m.removeFromParent(); m.geometry.dispose(); }
    ih.meshes = [];
    for (const a of run.state.hunt.herd) {
      const m = meshOf(ibexGeometry(a), ih.mat);
      m.castShadow = true;
      m.scale.setScalar(ibexScale(a));
      m.rotation.order = 'YXZ';
      run.group.add(m);
      ih.meshes.push(m);
    }
    ih.breath = 4; ih.recover = 0; ih.kick = 0; ih.last = null;
  },
  teardown(run) { IBEX_FEATURE.toggleScope(run, false); },
  toggleScope(run, on = null) {
    const ih = run.ih, cam = run.hooks.cameraSystem?.camera;
    const want = on === null ? !ih.scoped : on;
    if (want && (run.def.objectives[run.index]?.id !== 'hunt' || run.phase !== 'running' && run.phase !== 'ready')) return;
    if (want === ih.scoped || !cam) return;
    ih.scoped = want;
    ih.scope.hidden = !want;
    if (want) {
      ih.fov0 = cam.fov;
      ih.fov = SCOPE_FOV.max; // (at the lowest power: the animal under the crosshair is still in the ring)
      ih.zoomIn = ih.zoomOut = false; ih.zoomKey = 0;
      cam.updateMatrixWorld();
      const herd = run.state.hunt.herd, p = run.hooks.controllerManager.entities.person.position;
      const eye = new THREE.Vector3(p.x, p.y + 1.62, p.z);
      if (IBEX_FEATURE.herdInView(run, cam)) {
        // the scope opens where the view's crosshair points: on the animal it meets or the slope behind, seen from the
        // eye (the camera hangs a few metres behind the shoulder)
        const d = new THREE.Vector3(); cam.getWorldDirection(d);
        const hit = ibexRayHit(herd, cam.position, d);
        let target = hit ? cam.position.clone().addScaledVector(d, hit.t) : null;
        for (let s = 6; !target && s < 900; s += 3) { const q = cam.position.clone().addScaledVector(d, s); if (q.y < groundHeight(q.x, q.z)) target = q; }
        const to = target ? target.sub(eye).normalize() : d;
        ih.yaw = Math.atan2(to.x, to.z); ih.pitch = clamp(Math.asin(clamp(to.y, -1, 1)), -0.6, 0.6);
        // (the chase camera looks down on the walker, the herd stands high on the flank: when the crosshair is turned onto
        // an animal but sits under or over it, the scope takes that animal's height; the turn stays the player's)
        const ring = Math.atan(0.74 * Math.tan(ih.fov * Math.PI / 360));
        const sight = (a) => ({ yaw: Math.atan2(a.x - eye.x, a.z - eye.z), pitch: Math.atan2(a.y + 0.8 - eye.y, Math.hypot(a.x - eye.x, a.z - eye.z)) });
        const off = (s) => Math.abs(((s.yaw - ih.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const standing = herd.filter((a) => a.state !== 'down' && a.state !== 'gone').map(sight);
        if (!standing.some((s) => Math.hypot(off(s), s.pitch - ih.pitch) < ring)) {
          const near = standing.sort((s, q) => off(s) - off(q))[0];
          if (near && off(near) < ring) ih.pitch = near.pitch;
        }
      } else {
        // (no ibex in the view at all: the scope swings to the herd)
        const c = herdCentre(herd);
        ih.yaw = Math.atan2(c.x - p.x, c.z - p.z);
        ih.pitch = Math.atan2(groundHeight(c.x, c.z) + 0.8 - eye.y, Math.hypot(c.x - p.x, c.z - p.z));
      }
      holdWalker(run, true);
    } else {
      if (ih.fov0) { cam.fov = ih.fov0; cam.updateProjectionMatrix(); }
      holdWalker(run, false);
    }
    ih.pad.buttons.scope?.classList.toggle('on', want);
    run.hooks.actions?.notify(); // (the key bar: the scope's keys)
  },
  key(run, e) {
    const ih = run.ih;
    if (run.phase === 'intro') return;
    const hunting = run.def.objectives[run.index]?.id === 'hunt';
    if (e.code === 'KeyZ' && hunting) { swallow(e); if (!e.repeat) IBEX_FEATURE.toggleScope(run); return; }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && ih.scoped) { ih.holding = true; return; }
    if ((e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter') && ih.scoped) { swallow(e); if (!e.repeat) IBEX_FEATURE.fire(run); return; }
    if (e.code === 'Escape' && ih.scoped) { swallow(e); IBEX_FEATURE.toggleScope(run, false); }
    if ((e.code === 'KeyE' || e.code === 'KeyQ') && ih.scoped) { swallow(e); ih.zoomKey = e.code === 'KeyE' ? 1 : -1; }
  },
  /** Whether a standing ibex is in the open view (in front, on the screen, within AIM_RANGE) */
  herdInView(run, cam) {
    const v = new THREE.Vector3();
    return run.state.hunt.herd.some((a) => {
      if (a.state === 'down' || a.state === 'gone' || Math.hypot(a.x - cam.position.x, a.z - cam.position.z) > AIM_RANGE) return false;
      v.set(a.x, a.y + 0.8, a.z).project(cam);
      return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
    });
  },
  /** The marks over the herd in the open view: placed every frame, their range and colour ten times a second */
  marks(run, cam) {
    const ih = run.ih, h = run.state.hunt, w = globalThis.innerWidth || 1, hh = globalThis.innerHeight || 1;
    const now = performance.now(), fresh = now - ih.markT > 100;
    cam.updateMatrixWorld();
    if (fresh) ih.markT = now;
    const v = ih.v || (ih.v = new THREE.Vector3());
    h.herd.forEach((a, i) => {
      let m = ih.marks[i];
      if (!m) { m = ih.marks[i] = el('div', 'lm-aim-mark'); m.append(el('i'), el('span')); ih.aim.append(m); }
      const r = Math.hypot(a.x - ih.eye.x, a.z - ih.eye.z);
      v.set(a.x, a.y + 1.45 * ibexScale(a), a.z).project(cam); // (over the back)
      const on = a.state !== 'down' && a.state !== 'gone' && r < AIM_RANGE && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      if (m.hidden === on) m.hidden = !on;
      if (!on) return;
      m.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * hh).toFixed(1)}px)`;
      if (fresh) {
        const legal = legalIbex(a), text = `${Math.round(r)} m`;
        m.className = `lm-aim-mark ${legal ? 'ok' : 'no'}`;
        if (m.lastChild.textContent !== text) m.lastChild.textContent = text;
        m.title = tr(legal ? 'may be taken' : 'protected');
      }
    });
  },
  /** The scope's arrow: hidden while an ibex stands in the ring; else at the ring's edge towards the old buck nearest
   *  the line of sight (none left standing: the herd's centre) */
  scopeArrow(run, cam) {
    const ih = run.ih, herd = run.state.hunt.herd, w = globalThis.innerWidth || 1, hh = globalThis.innerHeight || 1;
    const ring = 0.37 * Math.min(w, hh), v = ih.v || (ih.v = new THREE.Vector3());
    const standing = herd.filter((a) => a.state !== 'down' && a.state !== 'gone');
    const inRing = standing.some((a) => { v.set(a.x, a.y + 0.8, a.z).project(cam); return v.z < 1 && Math.hypot(v.x * w / 2, v.y * hh / 2) < ring; });
    if (ih.arrow.hidden !== inRing) ih.arrow.hidden = inRing;
    if (inRing) return;
    const d = IBEX_FEATURE.aimDir(run, false);
    let best = null, bestDot = -2;
    for (const a of standing) {
      if (!legalIbex(a)) continue;
      const dx = a.x - ih.eye.x, dy = a.y + 0.8 - ih.eye.y, dz = a.z - ih.eye.z, l = Math.hypot(dx, dy, dz) || 1;
      const dot = (dx * d.x + dy * d.y + dz * d.z) / l;
      if (dot > bestDot) { bestDot = dot; best = a; }
    }
    const c = best || herdCentre(herd);
    v.set(c.x, best ? c.y + 0.8 : groundHeight(c.x, c.z) + 0.8, c.z).applyMatrix4(cam.matrixWorldInverse);
    const ang = Math.atan2(-v.y, v.x); // (on the screen: y down)
    ih.arrow.style.transform = `rotate(${ang.toFixed(3)}rad) translateX(${(ring - 22).toFixed(0)}px)`;
  },
  fire(run) {
    const ih = run.ih, h = run.state.hunt;
    if (!ih.scoped || run.phase !== 'running' && run.phase !== 'ready' || h.done || h.ammo <= 0) return;
    if (ih.kick > 0.3) return; // (working the bolt)
    const o = ih.eye.clone();
    const d = IBEX_FEATURE.aimDir(run, true);
    // the bullet's path: the wind and the drop at the range of what the line meets
    const first = ibexRayHit(h.herd, o, d);
    let range = first ? first.t : 200;
    const dev = ballistics(range, h.wind, ih.yaw);
    const right = new THREE.Vector3(-Math.cos(ih.yaw), 0, Math.sin(ih.yaw));
    const shot = d.clone().multiplyScalar(range).addScaledVector(right, dev.side).add(new THREE.Vector3(0, -dev.drop, 0)).normalize();
    // the terrain in the way
    const hit = ibexRayHit(h.herd, o, shot);
    range = hit ? hit.t : 600;
    let blocked = false;
    for (let s = 4; s < range; s += 3) { const x = o.x + shot.x * s, y = o.y + shot.y * s, z = o.z + shot.z * s; if (y < groundHeight(x, z) - 0.2) { blocked = true; break; } }
    const before = hit && !blocked ? hit.animal : null;
    const res = huntShoot(h, o, blocked ? new THREE.Vector3(0, -1, 0) : shot);
    blip(run, 'shot');
    run.audio?.boom?.(250, 0.35);
    ih.kick = 0.9;
    ih.pitch += 0.012;
    if (res) { ih.hud.flash(`${tr(res.text)} (${res.points >= 0 ? '+' : ''}${res.points})`, res.points < 0); ih.info.textContent = tr(res.text); if (before && res.kind === 'clean') blip(run, 'good'); }
  },
  /** The line of sight: the yaw and pitch with the breathing sway */
  aimDir(run, withSway = true) {
    const ih = run.ih;
    const sx = withSway ? ih.swayX : 0, sy = withSway ? ih.swayY : 0;
    const yaw = ih.yaw + sx, pitch = ih.pitch + sy;
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).normalize();
  },
  update(run, ctx, dt, cm) {
    const ih = run.ih, h = run.state.hunt;
    // the herd lives on
    const rand = h.rand;
    if (live(run)) {
      const alarm = ibexAlarm(h.herd, { x: ctx.x, z: ctx.z, speed: Math.abs(ctx.speed) }, h.wind);
      h.alarm = clamp(h.alarm + alarm.add * dt, 0, 1.2);
      h.alarmWhy = h.alarm > 0.15 ? alarm.why : null;
      if (h.alarm >= 1) { stepHerd(h.herd, 0, rand, { flee: { x: ctx.x, z: ctx.z } }); h.alarm = 0.4; h.flees++; ih.hud.flash(tr('The herd bolts!'), true); }
    }
    stepHerd(h.herd, dt, rand);
    h.herd.forEach((a, i) => {
      const m = ih.meshes[i];
      if (!m) return;
      a.y = groundHeight(a.x, a.z);
      m.visible = a.state !== 'gone' || a.down < 7;
      m.position.set(a.x, a.y - (a.state === 'gone' ? Math.min(1.5, (a.down - 4) * 0.5) : 0), a.z);
      m.rotation.y = a.heading;
      // lying down (no blood: it lies on its side, then fades into the slope)
      m.rotation.z = a.state === 'down' || a.state === 'gone' ? -Math.min(1, a.down) * 1.45 : 0;
      if (a.state === 'gone') a.down += dt;
    });
    // the sway: breathing, steadied while the breath is held (4 s, then it comes back worse)
    ih.sway += dt;
    if (ih.holding && ih.breath > 0 && ih.recover <= 0) ih.breath -= dt;
    else { ih.breath = Math.min(4, ih.breath + dt * 0.8); if (ih.breath <= 0) ih.recover = 2.5; }
    if (ih.breath <= 0 && ih.recover <= 0) ih.recover = 2.5;
    ih.recover = Math.max(0, ih.recover - dt);
    const steady = ih.holding && ih.breath > 0 && ih.recover <= 0;
    const amp = steady ? 0.00018 : ih.recover > 0 ? 0.0028 : 0.0011;
    ih.swayX = Math.sin(ih.sway * 0.9) * amp + Math.sin(ih.sway * 2.3) * amp * 0.4;
    ih.swayY = Math.sin(ih.sway * 1.3 + 1) * amp * 0.8 + Math.cos(ih.sway * 0.4) * amp * 0.5;
    ih.kick = Math.max(0, ih.kick - dt);
    // the keys pan the scope slowly: a third of the view a second (a tap a fine correction), up to twice that while held
    // a second; the zoom held: E / Q, the d-pad, the touch buttons (×3 a second)
    if (ih.scoped) {
      const k = cm.keys;
      ih.panT = k.left || k.right || k.forward || k.backward ? ih.panT + dt : 0;
      const rate = (ih.fov * Math.PI / 180) * 0.35 * (1 + Math.min(1, ih.panT));
      if (k.left) ih.yaw += rate * dt; if (k.right) ih.yaw -= rate * dt;
      if (k.forward) ih.pitch += rate * dt; if (k.backward) ih.pitch -= rate * dt;
      ih.pitch = clamp(ih.pitch, -0.6, 0.6);
      const zoom = (ih.zoomKey || 0) + (ih.zoomIn ? 1 : 0) - (ih.zoomOut ? 1 : 0);
      if (zoom) ih.fov = clamp(ih.fov * Math.exp(-Math.sign(zoom) * 1.1 * dt), SCOPE_FOV.min, SCOPE_FOV.max);
    }
  },
  after(run, ctx, dt, cm) {
    const ih = run.ih, h = run.state.hunt;
    const p = cm.entities.person;
    ih.eye = new THREE.Vector3(p.position.x, p.position.y + 1.62, p.position.z);
    const hunting = run.def.objectives[run.index]?.id === 'hunt' && (run.phase === 'running' || run.phase === 'ready');
    if (!hunting && ih.scoped) IBEX_FEATURE.toggleScope(run, false);
    ih.pad.show(hunting && isTouch());
    for (const id of ['zoomIn', 'zoomOut']) { const b = ih.pad.buttons[id], show = ih.scoped ? '' : 'none'; if (b && b.style.display !== show) b.style.display = show; }
    // the rifle: on the shoulder, along the view
    const cam = ctx.camera;
    // the coarse aim on the stand: the crosshair and the herd's marks in the open view; the arrow in the scope
    const coarse = hunting && !ih.scoped && ctx.mode === 'person';
    if (ih.aim.hidden === coarse) ih.aim.hidden = !coarse;
    if (coarse) IBEX_FEATURE.marks(run, cam);
    const yaw = ih.scoped ? ih.yaw : p.heading;
    ih.rifle.visible = ctx.mode === 'person' && !ih.scoped;
    ih.rifle.position.set(p.position.x + Math.cos(yaw) * -0.22 + Math.sin(yaw) * 0.2, p.position.y + 1.32, p.position.z - Math.sin(yaw) * -0.22 + Math.cos(yaw) * 0.2);
    ih.rifle.rotation.set(-0.15, yaw, 0, 'YXZ');
    if (ih.scoped) {
      const d = IBEX_FEATURE.aimDir(run);
      d.y += ih.kick > 0.6 ? (ih.kick - 0.6) * 0.04 : 0;
      cam.position.copy(ih.eye);
      cam.up.set(0, 1, 0);
      cam.lookAt(ih.eye.x + d.x * 100, ih.eye.y + d.y * 100, ih.eye.z + d.z * 100);
      if (cam.fov !== ih.fov) { cam.fov = ih.fov; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
      IBEX_FEATURE.scopeArrow(run, cam);
      // the rangefinder and the animal on the line
      const hit = ibexRayHit(h.herd, ih.eye, IBEX_FEATURE.aimDir(run, false));
      let text, cls = '';
      if (hit) {
        const a = hit.animal, legal = legalIbex(a);
        text = `${tr(ibexLabel(a))} · ${tr('horns')} ${Math.round(a.horn * 100)} cm · ${Math.round(hit.t)} m · ${tr(legal ? 'may be taken' : 'protected')}${hit.zone === 'vitals' ? ` · ✚ ${tr('vitals')}` : ''}`;
        cls = legal ? 'ok' : 'no';
      } else {
        let range = null;
        const d0 = IBEX_FEATURE.aimDir(run, false);
        for (let s = 5; s < 900; s += 4) { if (ih.eye.y + d0.y * s < groundHeight(ih.eye.x + d0.x * s, ih.eye.z + d0.z * s)) { range = s; break; } }
        text = range ? `${range} m` : '— m';
      }
      const windRel = (h.wind.dir - ih.yaw) * 180 / Math.PI;
      text += ` · ${tr('wind')} ${h.wind.speed.toFixed(1)} m/s ${Math.sin(h.wind.dir - ih.yaw) > 0.3 ? '←' : Math.sin(h.wind.dir - ih.yaw) < -0.3 ? '→' : Math.cos(windRel * Math.PI / 180) > 0 ? '↑' : '↓'} · ${h.ammo} ${tr(h.ammo === 1 ? 'round' : 'rounds')}${ih.holding && ih.breath > 0 && ih.recover <= 0 ? ` · ${tr('holding breath')}` : ih.recover > 0 ? ` · ${tr('out of breath')}` : ''}`;
      if (!ih.last || performance.now() - ih.last > 120) { ih.info.textContent = text; ih.info.className = `lm-scope-info ${cls}`; ih.last = performance.now(); }
    }
    // the HUD: the wind and the herd
    const c = herdCentre(h.herd);
    const toHerd = Math.atan2(c.x - p.position.x, c.z - p.position.z);
    const windDeg = ((h.wind.dir - (ih.scoped ? ih.yaw : toHerd)) * 180) / Math.PI;
    ih.hud.show(run.phase === 'running' || run.phase === 'ready');
    ih.hud.set(`${tr('Wind')} <span class="lm-wind" style="transform:rotate(${windDeg}deg)">↑</span> ${h.wind.speed.toFixed(1)} m/s · ${tr('herd')} ${Math.round(Math.hypot(c.x - p.position.x, c.z - p.position.z))} m · ${tr('unease')} ${'●'.repeat(Math.round(h.alarm * 5))}${'○'.repeat(Math.max(0, 5 - Math.round(h.alarm * 5)))} · ${h.ammo} ${tr(h.ammo === 1 ? 'round' : 'rounds')} · ${tr('legal: old bucks')} ≥ ${Math.round(IBEX.legalHorn * 100)} cm`);
  }
};
// (Shift released: the breath goes)
function bindKeyUps(run, fn) { run.listen(window, 'keyup', fn, { capture: true }); }

// =====================================================================================================================
// 5. The squirrels on the Seepromenade
// =====================================================================================================================
function squirrelGeometry() {
  const fur = '#a8481c', belly = '#f1e2c8';
  const parts = [ball(1, 0.06, 0.07, 0.11, 0, 0.1, 0, fur), ball(1, 0.04, 0.05, 0.05, 0, 0.09, 0.06, belly, 8), ball(0.05, 1, 1, 1.1, 0, 0.17, 0.1, fur, 8)];
  for (const s of [-1, 1]) { const e = new THREE.ConeGeometry(0.015, 0.045, 4); e.translate(s * 0.025, 0.225, 0.09); parts.push(paint(e, fur)); }
  parts.push(ball(0.012, 1, 1, 1, 0.03, 0.185, 0.145, '#111', 5), ball(0.012, 1, 1, 1, -0.03, 0.185, 0.145, '#111', 5));
  // the bushy tail, curling up behind
  for (let i = 0; i < 7; i++) { const t = i / 6, a = t * 2.4; parts.push(ball(0.045 + 0.02 * Math.sin(t * Math.PI), 1, 1, 1, 0, 0.1 + Math.sin(a) * 0.17, -0.1 - Math.cos(a) * 0.1 + 0.1 * t, fur, 8)); }
  for (const [x, z] of [[-0.04, 0.06], [0.04, 0.06], [-0.05, -0.05], [0.05, -0.05]]) { const l = new THREE.CylinderGeometry(0.012, 0.012, 0.07, 4); l.translate(x, 0.035, z); parts.push(paint(l, fur)); }
  return merged(parts);
}
const SQUIRREL_FEATURE = {
  setup(run) {
    addStyle(run);
    const sq = run.sq = { offering: false, meshes: [], mat: litMat(), geo: squirrelGeometry(), nut: null, trunks: null };
    for (let i = 0; i < SQUIRREL.maxActive + 1; i++) { const m = meshOf(sq.geo, sq.mat); m.visible = false; m.rotation.order = 'YXZ'; m.castShadow = true; run.group.add(m); sq.meshes.push(m); }
    const nut = new THREE.SphereGeometry(0.025, 8, 6); nut.scale(1, 1.25, 1);
    sq.nut = meshOf(paint(nut, '#7a4a20'), litMat());
    sq.nut.visible = false;
    run.group.add(sq.nut);
    // the trees along the trail: the single trees of swissTLM3D near it, a larch trunk at every other spot
    const trees = [];
    for (const t of TLM_TREES.trees) if (t[0] > 1640 && t[0] < 2320 && t[1] > -3060 && t[1] < -2230) trees.push({ x: t[0], z: t[1] });
    sq.trees = trees;
    sq.hud = bottomHud(run);
    // the nut: held out with E or Space (key() takes them before the walker would jump), the big touch button, the
    // gamepad's A (js/actions.js); the jump button goes
    run.button('up', null);
    run.actions([{ id: 'squirrel-nut', kind: 'hold', primary: true, label: 'Hold out a nut', touchLabel: 'Nut', icon: 'i-hand', keys: ['KeyE', 'Space'], kbd: ['E'], keyboard: false, pad: 'a',
      when: () => run.def.objectives[run.index]?.id === 'feed', run: (on) => { sq.touchHold = on; } }]);
    bindKeyUps(run, (e) => { if (e.code === 'KeyE' || e.code === 'Space') sq.keyHold = false; });
  },
  reset(run) {
    const sq = run.sq;
    const g = run.state.game;
    g.spots = squirrelSpots(SEEPROMENADE, 14, sq.trees);
    // the trunks (an instanced larch stem where no tree of the survey stands)
    if (sq.trunks) { sq.trunks.removeFromParent(); sq.trunks.geometry.dispose(); sq.trunks.material.dispose(); sq.trunks.dispose(); }
    const spots = g.spots.filter((s) => !sq.trees.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 0.3));
    const stem = new THREE.CylinderGeometry(0.09, 0.2, 9, 7); stem.translate(0, 4.5, 0);
    const trunks = new THREE.InstancedMesh(paint(stem, '#5b4030'), litMat(), Math.max(1, spots.length));
    const mx = new THREE.Matrix4();
    spots.forEach((s, i) => trunks.setMatrixAt(i, mx.makeTranslation(s.x, groundHeight(s.x, s.z) - 0.1, s.z)));
    trunks.count = spots.length;
    trunks.castShadow = true;
    run.storage(trunks);
    run.group.add(trunks);
    sq.trunks = trunks;
    sq.keyHold = sq.touchHold = false;
  },
  key(run, e) {
    if ((e.code === 'KeyE' || e.code === 'Space') && run.phase !== 'intro') { swallow(e); run.sq.keyHold = true; }
  },
  update(run, ctx, dt) {
    const sq = run.sq, g = run.state.game;
    sq.offering = (sq.keyHold || sq.touchHold) && ctx.mode === 'person';
    if (run.def.objectives[run.index]?.id !== 'feed' || run.phase !== 'running') return;
    const before = g.fed, fled = g.fled;
    stepSquirrels(g, { x: ctx.x, z: ctx.z, speed: Math.abs(ctx.speed), offering: sq.offering }, dt, Math.random);
    if (g.fed > before) { blip(run, 'good'); sq.hud.flash(`+${g.last.points}${g.streak > 1 ? ` · ${tr('streak')} ${g.streak}` : ''}`); }
    if (g.fled > fled) { blip(run, 'bad'); sq.hud.flash(tr('Scared it away!'), true); }
  },
  after(run, ctx, dt, cm) {
    const sq = run.sq, g = run.state.game;
    const p = cm.entities.person;
    sq.meshes.forEach((m, i) => {
      const s = g.squirrels[i];
      m.visible = !!s;
      if (!s) return;
      const onTrunk = s.y > 0.02;
      const toP = Math.atan2(p.position.x - s.spot.x, p.position.z - s.spot.z);
      const gx = onTrunk ? s.spot.x + Math.sin(toP) * 0.2 : s.x, gz = onTrunk ? s.spot.z + Math.cos(toP) * 0.2 : s.z;
      m.position.set(gx, groundHeight(gx, gz) + s.y + (s.hop || 0), gz);
      m.rotation.y = onTrunk ? toP + Math.PI : s.heading;
      m.rotation.x = onTrunk ? (s.state === 'down' ? Math.PI / 2 : -Math.PI / 2) : (s.state === 'eat' ? -0.5 : 0);
      m.scale.setScalar(2.2); // (a little larger than life: seen from the path)
    });
    sq.nut.visible = sq.offering;
    if (sq.offering) { const fx = Math.sin(p.heading), fz = Math.cos(p.heading); sq.nut.position.set(p.position.x + fx * 0.42, p.position.y + 0.35, p.position.z + fz * 0.42); }
    const feeding = run.def.objectives[run.index]?.id === 'feed' && run.phase === 'running';
    sq.hud.show(feeding);
    sq.hud.set(`<b>${g.fed}</b> ${tr('fed')} · ${g.score} ${tr('pts')} · ${Math.max(0, Math.ceil(SQUIRREL.length - g.t))} s · ${tr(sq.offering ? 'holding out a nut: stand still' : 'hold E to hold out a nut')}`);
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
function slideTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, '#0d1b4a'); grd.addColorStop(0.5, '#132a6b'); grd.addColorStop(1, '#0d1b4a');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 64);
  // the LED rings and a few stars
  g.fillStyle = '#35f0ff'; g.fillRect(0, 0, 10, 64);
  g.fillStyle = '#ff4fd8'; g.fillRect(128, 0, 6, 64);
  g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 18; k++) g.fillRect(Math.random() * 256, Math.random() * 64, 2, 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
function buildSlide(group, ws) {
  const pts = slideCenterline(1);
  ws.line = pts;
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
  const L = slideLength();
  const tex = slideTexture();
  tex.repeat.set(L / 3, 1);
  const tube = new THREE.TubeGeometry(curve, Math.round(L * 2), SLIDE.tube + 0.04, QUALITY.mobile ? 12 : 18, false);
  group.add(meshOf(tube, new THREE.MeshBasicNodeMaterial({ map: tex, side: THREE.DoubleSide })));
  // the water film: a thin bright strip along the bottom
  const strip = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of pts) strip.push(new THREE.Vector3(p.x, p.y - SLIDE.tube + 0.06, p.z));
  const end = pts[pts.length - 1];
  // the pool at the end
  const pool = new THREE.Group();
  pool.position.set(end.x + Math.sin(end.heading) * 4, end.y - 1.6, end.z + Math.cos(end.heading) * 4);
  pool.rotation.y = end.heading;
  pool.add(meshOf(merged([box(9, 0.4, 12, 0, -0.3, 2, '#bfe6f0', true), box(0.4, 1.4, 12, -4.5, 0.3, 2, '#e9f4f7', true), box(0.4, 1.4, 12, 4.5, 0.3, 2, '#e9f4f7', true), box(9, 1.4, 0.4, 0, 0.3, 8, '#e9f4f7', true), box(40, 0.3, 40, 0, -0.6, 2, '#3b3f45', true)]), unlitMat()));
  const water = meshOf(new THREE.PlaneGeometry(8.6, 11.6).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0x29b6d6, transparent: true, opacity: 0.8 }));
  water.position.set(0, 0.5, 2);
  pool.add(water);
  group.add(pool);
  ws.pool = pool;
  // the splash: droplets thrown up at the finish
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicNodeMaterial({ color: 0xe8fbff }), 60);
  drops.count = 0;
  drops.frustumCulled = false;
  group.add(drops);
  ws.drops = drops;
  ws.dropState = Array.from({ length: 60 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  void up; void strip;
}
const WATERSLIDE_FEATURE = {
  setup(run) {
    addStyle(run);
    run.ws = { stage: null, countdown: 0, hud: bottomHud(run), splashT: 0 };
    // in the tube: A / D, the stick or the gamepad lean (the game's steering, eased: cm.turnInput); the jump button goes
    const inTube = () => !!run.ws.stage;
    run.button('up', null);
    keyHints(run, [[['A', 'D'], 'lean into the bends'], [['←', '→'], 'or the arrows']], inTube, inTube);
  },
  reset(run) { const ws = run.ws; ws.stage?.dispose(); ws.stage = null; run.state.rider = null; ws.countdown = 0; ws.splashT = 0; },
  teardown(run) { run.ws.stage?.dispose(); run.ws.stage = null; },
  update(run, ctx, dt, cm) {
    const ws = run.ws;
    if (!ws.stage && run.index >= 1 && live(run)) {
      ws.stage = new Stage(run, { x: run.def.start.x, z: run.def.start.z }, (g) => { buildSlide(g, ws); run.storage(g); }, { joystick: true });
      run.state.rider = null;
      ws.countdown = 2.4;
      run.hooks.actions?.notify(); // (the key bar: the tube's)
    }
    if (!ws.stage || run.phase !== 'running') return;
    if (ws.countdown > 0) { ws.countdown -= dt; if (ws.countdown <= 0) run.state.rider = createRider(); return; }
    const r = run.state.rider;
    if (!r) return;
    // (the walker waits: this is the frame's one driver, and the lean eases in like the game's steering, + left)
    const steer = cm.turnInput(dt);
    const was = r.done;
    // (small steps: the bends are tight)
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.01)); i < n; i++) stepRider(r, steer, dt / n);
    if (r.done && !was) { ws.splashT = 0.001; blip(run, 'splash'); WATERSLIDE_FEATURE.splash(run); }
  },
  splash(run) {
    const ws = run.ws, end = ws.line[ws.line.length - 1];
    ws.dropState.forEach((d) => {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      Object.assign(d, { x: end.x + Math.sin(end.heading) * 2.5, y: end.y - 1.1, z: end.z + Math.cos(end.heading) * 2.5, vx: Math.cos(a) * s, vy: 3 + Math.random() * 4, vz: Math.sin(a) * s });
    });
  },
  after(run, ctx, dt) {
    const ws = run.ws;
    const sliding = !!ws.stage && (run.phase === 'running' || run.phase === 'done');
    ws.hud.show(sliding);
    if (!ws.stage) return;
    const r = run.state.rider || createRider();
    const L = ws.line, s = clamp(r.s, 0, slideLength() - 0.01);
    const at = (q) => { const i = clamp(Math.floor(q), 0, L.length - 2), f = clamp(q - i, 0, 1); const a = L[i], b = L[i + 1]; return new THREE.Vector3(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f); };
    const P = at(s), Q = at(s + 1.5);
    const T = Q.clone().sub(P).normalize();
    const R = new THREE.Vector3().crossVectors(T, new THREE.Vector3(0, 1, 0)).normalize();
    const U = new THREE.Vector3().crossVectors(R, T).normalize();
    const th = r.theta, rr = SLIDE.tube - 0.32;
    const off = R.clone().multiplyScalar(Math.sin(th) * rr).addScaledVector(U, -Math.cos(th) * rr);
    const eye = P.clone().add(off).addScaledVector(U, 0.3);
    const ahead = at(s + 5).add(off.clone().multiplyScalar(0.6));
    const up = off.clone().negate().normalize().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
    if (r.done) {
      ws.splashT += dt;
      const end = L[L.length - 1];
      const c = { x: end.x - Math.sin(end.heading) * 3, y: end.y + 1.8, z: end.z - Math.cos(end.heading) * 3 };
      ws.stage.camera(ctx.camera, c, { x: end.x + Math.sin(end.heading) * 4, y: end.y - 1.2, z: end.z + Math.cos(end.heading) * 4 });
    } else ws.stage.camera(ctx.camera, eye, ahead, up);
    // the droplets
    if (ws.splashT > 0) {
      const m = new THREE.Matrix4();
      ws.drops.count = ws.dropState.length;
      ws.dropState.forEach((d, i) => { d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; ws.drops.setMatrixAt(i, m.makeTranslation(d.x, d.y, d.z)); });
      ws.drops.instanceMatrix.needsUpdate = true;
    }
    const seg = slideAt(r.s);
    const eq = thetaEq(r.v, seg.curve), dev = (r.theta - eq) * Math.sign(seg.curve || 1);
    const line = seg.curve === 0 ? 'straight' : dev > SLIDE.rubFree ? 'too high: braking!' : dev < -SLIDE.joltFree ? 'too low: bumpy' : 'ideal line';
    ws.hud.set(ws.countdown > 0 ? `<b>${Math.ceil(ws.countdown)}</b> … ${tr('get ready: A / D lean into the bends')}` : r.done ? `<b>${tr('Splash!')}</b> ${(r.t).toFixed(1)} s ${tr('on the slide')}` : `<b>${(r.v * 3.6).toFixed(0)}</b> km/h · ${tr(line)} · ${tr(msg('{n} m to go', 'noch {n} m', { n: Math.round(slideLength() - r.s) }))}`);
  }
};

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

// (the ibex hunt: Shift up — the held breath goes)
const IBEX_SETUP = IBEX_FEATURE.setup;
IBEX_FEATURE.setup = (run) => { IBEX_SETUP(run); bindKeyUps(run, (e) => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') run.ih.holding = false; }); };

export const LOCAL_FEATURES = {
  beerVan: BEER_FEATURE,
  gipfeli: GIPFELI_FEATURE,
  raclette: RACLETTE_FEATURE,
  ibexHunt: IBEX_FEATURE,
  squirrels: SQUIRREL_FEATURE,
  tennis: TENNIS_FEATURE,
  waterslide: WATERSLIDE_FEATURE,
  kirchner: KIRCHNER_FEATURE
};
