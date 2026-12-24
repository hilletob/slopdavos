import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceHeight } from './terrain.js';
import { painted, drapeRing } from './missions-props.js';
import { CameraShake, FX_SHARE, ParticleBatch } from './missions-fx.js';
import { Cast, POSES, fewer, groundFrame, waveElbow, waveTarget } from './mission-people.js';
import { Badges, Dressed, boxAt, chime, handBar, live, num, tone, vertexMat, wrapPi } from './police-kit.js';
import { createDog } from './police-dog.js';
import { snowHud } from './missions-snowhud.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { SPITAL_PAD } from './missions-data.js';
import {
  AVA, CARES, FIELD, LOADED, PAD, PICKUPS, RESCUE, ROUGH, SPOTS, WINCH, choose, createHold, createWinch, edgeOf, fieldAt, fieldHalf, gust, holdAt, hookOf, onField, roughAt, setOut, spotOf, stepHold, stepSearch, stepWinch, swingOf, windBite
} from './missions-data-rega.js';

// js/missions-rega.js
// The runtime of the Rega's two winter missions (js/missions-data-rega.js has their places and rules).
//   regaLawine   the slab's track with its crown, the debris as a field of its own over the terrain, the glove and the ski,
//                the slope that has not gone; the rotor's snow cloud over the picture; the dog, the transceiver, the probe,
//                the pits; the four on their pads; the cable with its hook and the load under the helicopter.
//   regaRescue   the four parties and their signs, the skid on the slope flown with the game's own keys, the doctor in and
//                out, the patient aboard; the whirling snow that shows the rough air.
// The helicopter is the game's own (js/controllers.js updateHelicopter); while it hovers by the mission's rules its place is
// set here every frame, after the controllers. Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, k) => a + (b - a) * k;
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const stepId = (run) => run.def.objectives[Math.min(run.index, run.def.objectives.length - 1)].id;
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const plain = (color, o = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.8, ...o });
const smooth = (cam, C, pos, look, dt, rate = 3) => { const k = 1 - Math.exp(-dt * rate); C.p.lerp(pos, k); C.l.lerp(look, k); cam.position.copy(C.p); cam.lookAt(C.l); cam.updateMatrixWorld(); };

// =====================================================================================================================
// Shared: what the page shows, the snow in the air, the helicopter held by the mission
const CSS = `
.rg-sight { position: fixed; right: calc(20px + env(safe-area-inset-right, 0px)); top: calc(50% - 172px); z-index: 13; width: 132px; height: 132px; border-radius: 50%; background: rgba(12, 17, 25, 0.62); border: 2px solid rgba(255, 255, 255, 0.28); pointer-events: none; }
.pk-bar.rg-side { left: auto; right: calc(20px + env(safe-area-inset-right, 0px)); bottom: auto; top: calc(50% - 20px); transform: none; width: 264px; }
.rg-sight[hidden], .rg-find[hidden], .rg-cards[hidden] { display: none !important; }
.rg-sight > * { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); } .rg-sight .rg-goal { width: 34px; height: 34px; border-radius: 50%; border: 3px solid #ffb02e; } .rg-sight.is-on .rg-goal { border-color: #4ade80; background: rgba(74, 222, 128, 0.25); }
.rg-sight .rg-dot { width: 13px; height: 13px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.35); } .rg-sight .rg-heli { width: 26px; height: 26px; opacity: 0.75; } .rg-sight .rg-word { color: #7fd1ff; font: 700 12px/1 system-ui, sans-serif; } .rg-sight.is-wind { width: 74px; height: 74px; } .rg-sight.is-wind .rg-goal, .rg-sight.is-wind .rg-dot, .rg-sight:not(.is-wind) .rg-word { display: none; } .rg-sight .rg-wind { inset: -13px; left: -13px; top: -13px; transform: none; } .rg-sight .rg-wind::after { content: '▼'; position: absolute; left: 50%; top: -5px; transform: translateX(-50%); color: #7fd1ff; font-size: 17px; }
.rg-find { position: fixed; left: 50%; bottom: calc(92px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 13; display: flex; align-items: stretch; gap: 14px; padding: 10px 16px; pointer-events: none; font: 700 13px/1.25 system-ui, sans-serif; }
.rg-lvs { display: grid; grid-template-columns: 46px auto; column-gap: 10px; align-items: center; min-width: 142px; } .rg-lvs i { grid-row: 1 / 3; width: 46px; height: 46px; border-radius: 12px; background: #0f161f; border: 2px solid #ff7a1a; color: #ffb27a; display: grid; place-items: center; font: 800 25px/1 system-ui, sans-serif; font-style: normal; } .rg-lvs i > span { display: block; } .rg-lvs b { font: 800 23px/1 ui-monospace, Menlo, monospace; color: #9ff0b0; } .rg-lvs small, .rg-dog small { opacity: 0.72; font-weight: 600; font-size: 11px; }
.rg-dog { display: grid; align-content: center; gap: 3px; min-width: 128px; padding-left: 14px; border-left: 1px solid rgba(255, 255, 255, 0.18); } .rg-dog[data-m='scent'] b, .rg-dog[data-m='dig'] b { color: #ffd45e; }
.rg-cards { position: fixed; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 14; display: grid; grid-template-columns: repeat(4, 178px); gap: 10px; }
.rg-cards button { all: unset; box-sizing: border-box; cursor: pointer; padding: 11px 13px 13px; border-radius: 14px; background: rgba(14, 19, 28, 0.94); color: #fff; font: 600 13.5px/1.3 system-ui, sans-serif; border: 2px solid rgba(255, 255, 255, 0.16); min-height: 92px; } .rg-cards button:hover, .rg-cards button:focus-visible { border-color: #ffc83d; } .rg-cards button b { display: block; font: 800 20px/1.1 system-ui, sans-serif; color: #ffc83d; margin-bottom: 5px; } .rg-cards button[data-k] { border-color: #4ade80; background: rgba(23, 74, 48, 0.9); pointer-events: none; }
.rg-white { position: fixed; inset: 0; z-index: 5; pointer-events: none; opacity: 0; }
.rg-sign { width: 26px; height: 30px; flex: none; }
@media (max-width: 1100px), (max-height: 520px) {
  .rg-sight { width: 92px; height: 92px; top: calc(max(12px, env(safe-area-inset-top)) + 64px); right: calc(14px + env(safe-area-inset-right, 0px)); } .rg-sight .rg-goal { width: 25px; height: 25px; } .rg-sight .rg-dot { width: 10px; height: 10px; }
  .rg-find { bottom: calc(12px + env(safe-area-inset-bottom, 0px)); padding: 7px 10px; gap: 9px; font-size: 11px; } .rg-lvs { grid-template-columns: 34px auto; min-width: 96px; column-gap: 7px; } .rg-lvs i { width: 34px; height: 34px; font-size: 19px; } .rg-lvs b { font-size: 17px; } .rg-dog { min-width: 84px; padding-left: 9px; }
  .rg-sight.is-wind { width: 62px; height: 62px; right: calc(166px + env(safe-area-inset-right, 0px)); }
  .pk-bar.rg-side { width: 226px; top: calc(max(12px, env(safe-area-inset-top)) + 168px); }
  .rg-cards { grid-template-columns: repeat(4, minmax(0, 1fr)); width: min(96vw, 760px); gap: 6px; bottom: 10px; } .rg-cards button { padding: 7px 9px; font-size: 11.5px; min-height: 66px; } .rg-cards button b { font-size: 15px; margin-bottom: 2px; }
}
@media (max-width: 560px) { .rg-cards { grid-template-columns: 1fr 1fr; } .rg-find { bottom: calc(210px + env(safe-area-inset-bottom, 0px)); } .rg-sight { top: calc(max(12px, env(safe-area-inset-top)) + 230px); } }
`;
function style() { if (!document.getElementById('rg-css')) { const s = el('style', null, CSS); s.id = 'rg-css'; document.head.append(s); } }
const put = (run, node) => { document.body.append(node); run.cleanups.push(() => node.remove()); return node; };
const say = (n, text) => { const v = t(text); if (n.textContent !== v) n.textContent = v; };
const svg = (cls, view, html) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', view); s.setAttribute('class', cls); s.innerHTML = html; return s; };

/** Seen from above: the mark in the middle, where the hook or the skid is, where the wind comes from */
function sight(run) {
  style();
  const root = put(run, el('div', 'rg-sight')), wind = el('div', 'rg-wind'), goal = el('div', 'rg-goal'), dot = el('div', 'rg-dot'), word = el('div', 'rg-word');
  const heli = svg('rg-heli', '0 0 24 24', '<path d="M12 3v18M3 12h18" stroke="#ff6a5a" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="3.4" fill="#ff6a5a"/>');
  root.append(wind, goal, heli, dot, word); say(word, 'Wind'); root.hidden = true;
  const at = (n, x, y, R) => { const l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1; n.style.left = `${50 + x * k * R}%`; n.style.top = `${50 - y * k * R}%`; };
  return {
    /** right and ahead of the mark, 1 at the rim: the dot [x, y], the helicopter or null; `wind`: rad, from where, clockwise from ahead */
    show(o) { root.hidden = false; root.classList.toggle('is-wind', !o.dot); if (o.dot) at(dot, o.dot[0], o.dot[1], 44); heli.style.display = o.heli ? '' : 'none'; if (o.heli) at(heli, o.heli[0], o.heli[1], 44); root.classList.toggle('is-on', !!o.on); wind.style.rotate = `${(o.wind * 180) / Math.PI}deg`; },
    hide() { root.hidden = true; }
  };
}

/** The bar of js/police-kit.js beside the action instead of over it */
function sideBar(run) { const b = handBar(run), all = document.querySelectorAll('.pk-bar'); all[all.length - 1].classList.add('rg-side'); return b; }

const AIR = { mobile: 120, desk: 270 };
/** The batch for the snow in the air; by night it is as dark as the snow */
function snowAir(run, haze = false) {
  const pb = new ParticleBatch(run.scene, { max: QUALITY.mobile ? AIR.mobile : AIR.desk });
  // (`haze`: close over the ground: tested against it, the big soft puffs were cut off along the slope in hard stripes)
  if (haze) pb.mesh.material.depthTest = false;
  run.storage(pb.mesh); run.cleanups.push(() => pb.dispose());
  pb.lit = run.night ? 0.2 : 1;
  return pb;
}
const puff = (pb, o) => { const l = pb.lit * (o.tone ?? 1); pb.spawn({ r: 0.95 * l, g: 0.97 * l, b: l, kind: 'smoke', ...o }); };
/** The powder under the rotor, `agl` m up */
function rotorSnow(w, dt, x, z, agl, most = 16) {
  if (agl > most) return;
  w.washT = (w.washT || 0) + dt * 140 * FX_SHARE * (1 - agl / most);
  while (w.washT >= 1) { w.washT--; const a = Math.random() * 6.283, r = 3 + Math.random() * 5, v = 8 + Math.random() * 8, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; puff(w.haze, { x: px, y: surfaceHeight(px, pz) + 0.4, z: pz, vx: Math.cos(a) * v, vy: 1.4 + Math.random() * 2.4, vz: Math.sin(a) * v, drag: 1.1, life: 1.1 + Math.random() * 1.3, size0: 2.4, size1: 12, alpha: 0.15 }); }
}
/** Drifting snow along the ground round (c), so that the wind is seen */
function driftSnow(w, dt, c, wind, reach = 26, rate = 14) {
  w.driftT = (w.driftT || 0) + dt * rate * FX_SHARE;
  while (w.driftT >= 1) { w.driftT--; const x = c.x + (Math.random() - 0.5) * 2 * reach, z = c.z + (Math.random() - 0.5) * 2 * reach, v = 5 + Math.random() * 3; puff(w.haze, { x, y: surfaceHeight(x, z) + 0.35, z, vx: wind.x * v, vy: 0.1, vz: wind.z * v, drag: 0.05, life: 1.6 + Math.random(), size0: 0.6, size1: 3.4, alpha: 0.2 }); }
}
/** The game's helicopter where the mission wants it, this very frame */
function holdHeli(run, x, y, z, heading, pitch, roll) {
  const h = run.hooks.controllerManager.entities.helicopter;
  h.position.set(x, y, z); h.heading = heading; h.speed = h.verticalSpeed = 0; h.pitchAngle = pitch; h.rollAngle = roll;
  h.mesh.position.copy(h.position); h.mesh.rotation.y = heading; h.tiltPivot.rotation.x = pitch; h.tiltPivot.rotation.z = roll; h.tiltPivot.position.y = 0;
  h.mesh.updateMatrixWorld(true);
  run.lastPos.copy(h.position);
  return h;
}
/** Back into the helicopter, in the air at (x, y, z) */
function intoHeli(run, x, y, z, heading) {
  const cm = run.hooks.controllerManager, h = cm.entities.helicopter;
  run.hooks.selectMode('helicopter'); cm.teleportActiveTo(x, z, heading);
  h.heading = heading; h.position.set(x, y, z); h.speed = h.verticalSpeed = 0; h.mesh.position.copy(h.position); run.lastPos.copy(h.position);
  return h;
}
const slopeUnder = (x, z, d = 3.2) => Math.atan(Math.hypot(surfaceHeight(x + d, z) - surfaceHeight(x - d, z), surfaceHeight(x, z + d) - surfaceHeight(x, z - d)) / (2 * d)) * 57.3;
const bark = (run, n = 2) => tone(run, Array.from({ length: n }, (_, i) => [520, i * 0.24, 0.1, 250]), { type: 'sawtooth', level: 0.09 });
/** Lying on the ground at `at` */
const lay = (f, dt, at, yaw, y, ground, tilt = 1, pose = POSES.lie) => { f.strike(pose, at.x, y, at.z, groundFrame(at.x, at.z, yaw, ground, tilt, _q)); };
/** Kneeling at `at`, both hands low before them */
function tendAt(f, dt, at, yaw, ground, pose = POSES.tend) { f.step(dt, at.x, at.z, yaw, ground); f.strike(pose, at.x, ground(null, at.x, at.z), at.z, _q2.setFromAxisAngle(UP, yaw)); }

// =====================================================================================================================
// 1. The avalanche
/** How high the debris lies over the slope at (u, v): tongues with blocks on them, thin at the rim */
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), r = b * b * (3 - 2 * b), h = (p, q) => hash(p * 57 + q * 113 + 7); return lerp(lerp(h(i, j), h(i + 1, j), s), lerp(h(i, j + 1), h(i + 1, j + 1), s), r); };
function heap(u, v) {
  const h = fieldHalf(u) + (noise(u * 0.13 + 40, v > 0 ? 3 : 9) - 0.5) * 9, rim = Math.min((h - Math.abs(v)) / 4, (u - FIELD.u0 + 6) / 14, (FIELD.u1 + (noise(v * 0.16, 77) - 0.5) * 12 - u) / 3.5);
  if (rim <= 0) return -0.4 + Math.max(-0.4, rim * 0.6);
  const k = Math.min(1, rim), toe = clamp((u - FIELD.u1 + 45) / 45, 0, 1);
  return k * (0.42 + 0.5 * toe + 0.75 * (noise(u * 0.16, v * 0.22) - 0.35) + 0.42 * Math.abs(noise(u * 0.55 + 9, v * 0.6) - 0.5) * 2 + 0.22 * noise(u * 1.4, v * 1.4));
}
const heapAt = (x, z) => { const p = fieldAt(x, z); return p.u < FIELD.u0 - 8 || p.u > FIELD.u1 + 8 || Math.abs(p.v) > FIELD.half + 8 ? 0 : Math.max(0, heap(p.u, p.v)); };
/** What one stands on: the slope and the debris on it */
const snowTop = (_o, x, z) => surfaceHeight(x, z) + heapAt(x, z);

/** A patch in the debris' frame as a mesh: height(u, v) over the slope, colour(u, v, out) */
function patch(u0, u1, v0, v1, cell, height, colour, material) {
  const nu = Math.round((u1 - u0) / cell), nv = Math.round((v1 - v0) / cell), pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = u0 + (i / nu) * (u1 - u0), v = v0 + (j / nv) * (v1 - v0), p = onField(u, v);
    pos.push(p.x, surfaceHeight(p.x, p.z) + height(u, v), p.z); colour(u, v, c); col.push(c.r, c.g, c.b);
    if (i && j) { const a = (i - 1) * (nv + 1) + j - 1, b = a + 1, d = a + nv + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
/** The slab's outline from the crown down: half its width at u */
const SLAB = { top: -208, crown: 27, foot: -70 };
const slabHalf = (u) => lerp(SLAB.crown + 3, 24, clamp((u - SLAB.top) / (SLAB.foot - SLAB.top), 0, 1)) + (noise(u * 0.07, 5) - 0.5) * 9;
const crownAt = (v) => SLAB.top + (noise(v * 0.12 + 20, 1) - 0.5) * 16 + (v / SLAB.crown) ** 2 * 11;
function buildAvalanche(run) {
  const root = new THREE.Group(), fine = !QUALITY.mobile;
  root.name = 'AvalancheScene';
  const snow = vertexMat({ roughness: 0.96, metalness: 0 });
  const debris = patch(FIELD.u0 - 8, FIELD.u1 + 8, -FIELD.half - 8, FIELD.half + 8, fine ? 0.9 : 1.6, heap, (u, v, c) => { const k = 0.7 + 0.22 * noise(u * 0.7 + 3, v * 0.7) - 0.1 * noise(u * 0.12, v * 0.12); c.setRGB(k * 0.95, k * 0.98, k * 1.04); }, snow);
  debris.name = 'AvalancheDebris'; debris.castShadow = fine;
  // the bed the slab slid on: harder, bluer, with the furrows it drew
  const bed = patch(SLAB.top - 10, FIELD.u0 + 14, -36, 36, fine ? 2 : 3.2, (u, v) => (Math.abs(v) < slabHalf(u) && u > crownAt(v) ? 0.16 : -1.2), (u, v, c) => { const k = 0.6 + 0.16 * noise(u * 0.05, v * 1.1) + 0.07 * noise(u * 0.4, v * 0.5); c.setRGB(k * 0.93, k * 0.99, k * 1.1); }, vertexMat({ roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  bed.name = 'AvalancheBed';
  // the crown and the flanks: the wall where the slab broke off
  const rim = [], N = 26;
  for (let i = N; i >= 0; i--) { const u = lerp(crownAt(-SLAB.crown), SLAB.foot, i / N); rim.push([u, -slabHalf(u) - 0.2, i / N]); }
  for (let i = 1; i < 20; i++) { const v = lerp(-slabHalf(SLAB.top), slabHalf(SLAB.top), i / 20); rim.push([crownAt(v), v, 0]); }
  for (let i = 0; i <= N; i++) { const u = lerp(crownAt(SLAB.crown), SLAB.foot, i / N); rim.push([u, slabHalf(u) + 0.2, i / N]); }
  const pos = [], idx = [], cols = [];
  rim.forEach(([u, v, k], i) => {
    const p = onField(u, v), y = surfaceHeight(p.x, p.z), h = 1.15 * (1 - 0.75 * k) + 0.18 * hash(i), out = onField(u + (k ? 0 : -1.6), v + (k ? Math.sign(v) * 1.6 : 0)), yo = surfaceHeight(out.x, out.z);
    pos.push(p.x, y - 0.25, p.z, p.x, y + h, p.z, out.x, yo + h * 0.55, out.z); cols.push(0.5, 0.56, 0.68, 0.72, 0.77, 0.86, 0.92, 0.94, 0.98);
    if (i) { const a = (i - 1) * 3, b = i * 3; for (const s of [0, 1]) idx.push(a + s, b + s, a + s + 1, b + s, b + s + 1, a + s + 1); }
  });
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); wg.setIndex(idx); wg.computeVertexNormals();
  const wall = new THREE.Mesh(wg, vertexMat({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
  wall.frustumCulled = false; wall.name = 'AvalancheCrown';
  // the blocks: slabs of snow with edges, more of them towards the toe and the rims
  const n = fine ? 420 : 170, blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.62, 0.8).toNonIndexed(), plain(0xdfe6ef, { roughness: 1 }), n);
  for (let i = 0; i < n; i++) {
    const u = lerp(FIELD.u0, FIELD.u1 + 3, Math.sqrt(hash(i + 900))), edge = hash(i + 300) < 0.4, v = (edge ? (hash(i) < 0.5 ? -1 : 1) * (0.84 + 0.2 * hash(i + 50)) : (hash(i) - 0.5) * 1.9) * fieldHalf(u), p = onField(u, v), s = 0.25 + 1.15 * hash(i + 70) ** 2.4;
    _m.compose(_a.set(p.x, snowTop(null, p.x, p.z) + s * 0.12, p.z), _q.setFromEuler(_e.set((hash(i + 11) - 0.5) * 1.3, hash(i + 21) * 6.3, (hash(i + 31) - 0.5) * 1.3)), _b.set(s, s, s));
    blocks.setMatrixAt(i, _m);
  }
  // (none lies on somebody's pit: `clear(p)` takes away those over it, `clear()` puts them all back)
  const laid = blocks.instanceMatrix.array.slice();
  const clear = (p = null) => {
    const a = blocks.instanceMatrix.array;
    if (!p) a.set(laid); else for (let i = 0; i < n; i++) if (Math.hypot(laid[i * 16 + 12] - p.x, laid[i * 16 + 14] - p.z) < 1.5 + 0.6 * Math.hypot(laid[i * 16], laid[i * 16 + 1], laid[i * 16 + 2])) a.fill(0, i * 16, i * 16 + 12);
    blocks.instanceMatrix.needsUpdate = true;
  };
  blocks.castShadow = fine; blocks.receiveShadow = true; blocks.frustumCulled = false; blocks.name = 'AvalancheBlocks';
  // the way they came up: two tracks from the Tirmetboda to where the slope broke
  const track = [];
  for (const side of [-0.22, 0.22]) for (let i = 0; i < 90; i++) { const k = i / 90, u = lerp(120, 60, k), v = -30 - 30 * k + Math.sin(k * 9) * 4 + side, p = onField(u, v), q = onField(lerp(120, 60, k + 0.012), -30 - 30 * (k + 0.012) + Math.sin((k + 0.012) * 9) * 4 + side); track.push(boxAt(0.12, 0.02, Math.hypot(q.x - p.x, q.z - p.z) + 0.05, 0xb3c2d8, 0, 0, 0).rotateY(facing(p, q)).translate(p.x, surfaceHeight(p.x, p.z) + 0.05, p.z)); }
  const tracks = new THREE.Mesh(mergeGeometries(track), snow);
  root.add(debris, bed, wall, run.storage(blocks), tracks);
  // the slope that has not gone, red over the snow until the team is out
  const hz = patch(LOADED.u - LOADED.ru, LOADED.u + LOADED.ru, LOADED.v - LOADED.rv, LOADED.v + LOADED.rv, 5, (u, v) => (((u - LOADED.u) / LOADED.ru) ** 2 + ((v - LOADED.v) / LOADED.rv) ** 2 < 1 ? 0.9 : -3), (u, v, c) => c.setRGB(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  hz.renderOrder = 3; hz.name = 'LoadedSlope';
  root.add(hz);
  run.group.add(root);
  return { root, hz, clear };
}
/** A pole with a flag: somebody is here */
const flagParts = (hex) => [painted(new THREE.CylinderGeometry(0.014, 0.014, 2.1, 6).translate(0, 1.05, 0), 0xd9dee3), boxAt(0.46, 0.28, 0.012, hex, 0.24, 1.92, 0)];
/** The bag somebody lies in under the hook, the feet at +z */
const rescueBag = () => {
  const g = new THREE.Mesh(mergeGeometries([painted(new THREE.CapsuleGeometry(0.31, 1.3, 6, 14).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.14, 0.02), 0xd9311f), ...[-0.55, -0.1, 0.4].map((z) => painted(new THREE.CylinderGeometry(0.325, 0.325, 0.07, 18, 1, true).rotateX(Math.PI / 2).scale(1, 0.64, 1).translate(0, 0.14, z), 0x1b1d22)), painted(new THREE.SphereGeometry(0.115, 14, 10).translate(0, 0.27, -0.66), 0xd9a98a), painted(new THREE.SphereGeometry(0.135, 14, 8, 0, 6.3, 0, 1.6).rotateX(-1.1).translate(0, 0.27, -0.69), 0xf2a21a)]), vertexMat({ side: THREE.DoubleSide }));
  g.castShadow = true; g.name = 'RescueBag'; return g;
};
const LINE = { u: 62, v: 0 }; // (where the four are laid side by side, and the winch works)
const lineAt = (k) => onField(LINE.u, LINE.v + (1.5 - k) * 2.7); // (from the left, seen from their feet)

const regaLawine = {
  // (the four on their pads are chosen, nobody walks)
  ownControls: (run) => stepId(run) === 'choose',
  setup(run) {
    style();
    Object.assign(PAD, { x: SPITAL_PAD.x, z: SPITAL_PAD.z, r: SPITAL_PAD.r });
    const few = fewer(), cast = new Cast(run, 7), w = run.rg = {
      few, cast, t: 0, shake: new CameraShake(), scene: buildAvalanche(run), air: snowAir(run), haze: snowAir(run, true), dog: createDog(), key: { send: false, work: false }, btn: { send: false, work: false }, holes: 0, cam: null,
      me: cast.add({ model: chosenFigure(), outfit: 'regaCrew', seed: 0.3 }), medic: cast.add({ model: few ? 'm02' : 'f04', outfit: 'regaCrew', seed: 0.7, female: !few }), friend: cast.add({ model: 'm02', outfit: 'skitourer', seed: 0.45 }),
      lost: ['skitourerF', 'tourer', 'skier2', 'hikerDay'].map((outfit, i) => cast.add({ model: few ? 'm04' : ['f02', 'm04', 'f01', 'm02'][i], outfit, seed: 0.2 + i * 0.2, female: !few && i % 2 === 0 }))
    };
    for (const f of [w.friend, ...w.lost]) f.wear({ skis: false, poles: false });
    w.dressed = new Dressed(run, w.me, snowTop);
    run.group.add(w.dog.group);
    // what is seen of the one with the glove: the ski's front half, the hand
    w.sign = new THREE.Mesh(mergeGeometries([boxAt(0.1, 1.15, 0.022, 0xd8261c, 0.3, 0.45, 0, 0.25, 0, 0.34), boxAt(0.1, 0.16, 0.02, 0xf2f3f1, 0.09, 1.08, 0.18, 0.7, 0, 0.34), painted(new THREE.CapsuleGeometry(0.055, 0.1, 4, 8), 0x18191d).rotateZ(-0.5).translate(-0.35, 0.16, 0.1), painted(new THREE.SphereGeometry(0.055, 8, 6), 0x18191d).translate(-0.43, 0.2, 0.13), painted(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 10), 0x18a2a6).translate(-0.31, 0.04, 0.09)]), vertexMat());
    w.sign.castShadow = true;
    w.flags = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(mergeGeometries(flagParts(0xff7a1a)), w.flagMat ??= vertexMat({ side: THREE.DoubleSide })); m.castShadow = true; m.name = `Flag${i}`; run.group.add(m); return m; });
    // the pits: the hole and the snow thrown out of it
    const pit = mergeGeometries([painted(new THREE.CircleGeometry(1.05, 20).rotateX(-Math.PI / 2).scale(0.75, 1, 1.15).translate(0, 0.03, 0), 0x8394ad), ...Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283, r = 1.12 + hash(i) * 0.5, s = 0.2 + hash(i + 40) * 0.3; return painted(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.75, 1), hash(i + 9) < 0.5 ? 0xe9eef5 : 0xd3dce8).translate(Math.cos(a) * r * 0.85, s * 0.35, Math.sin(a) * r * 1.2); })]);
    w.pits = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(pit, w.pitMat ??= vertexMat({ roughness: 0.95 })); m.receiveShadow = true; run.group.add(m); return m; });
    // the holes of the probe, the probe itself, a shovel for each of us
    w.holeMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.05, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x24364f }), 120); w.holeMesh.count = 0; w.holeMesh.frustumCulled = false; run.group.add(run.storage(w.holeMesh));
    w.probe = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 2.4, 6).translate(0, 1.2, 0), plain(0xffc21a, { roughness: 0.4 }));
    const shovel = mergeGeometries([painted(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 7).translate(0, 0.42, 0), 0xb9c0c8), boxAt(0.24, 0.28, 0.02, 0xe2553a, 0, -0.1, 0), boxAt(0.14, 0.03, 0.03, 0x1b1d22, 0, 0.86, 0)]);
    w.shovels = [0, 1, 2].map(() => { const m = new THREE.Mesh(shovel, w.shovelMat ??= vertexMat()); m.castShadow = true; m.visible = false; run.group.add(m); return m; });
    // the orange marker the flight assistant throws out for the pilot's eyes
    w.mark = new THREE.Mesh(painted(new THREE.CapsuleGeometry(0.22, 0.5, 5, 12).rotateZ(Math.PI / 2).translate(0, 0.2, 0), 0xff6a00), new THREE.MeshStandardNodeMaterial({ color: 0xff7a1a, roughness: 0.6, emissive: new THREE.Color(0x642200) }));
    w.white = put(run, el('div', 'rg-white'));
    // the cable
    w.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).translate(0, -0.5, 0), plain(0x20242a, { roughness: 0.5, metalness: 0.5 }));
    w.hook = new THREE.Mesh(mergeGeometries([painted(new THREE.SphereGeometry(0.13, 12, 8), 0xe8501a), painted(new THREE.TorusGeometry(0.1, 0.025, 6, 14, 4.6), 0xb9c0c8).translate(0, -0.22, 0)]), vertexMat({ metalness: 0.2 }));
    w.bags = [rescueBag(), rescueBag()];
    w.ring = new THREE.Mesh(new THREE.RingGeometry(WINCH.clipR - 0.18, WINCH.clipR, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 })); w.ring.renderOrder = 3;
    run.group.add(w.sign, w.probe, w.mark, w.cable, w.hook, w.ring, ...w.bags);
    w.hud = snowHud(run, { gauge: { label: 'Chances', green: [60, 100], max: 100 } });
    document.querySelector('.snw .snw-mult')?.remove();
    w.bar = sideBar(run); w.badges = new Badges(run); w.sight = sight(run);
    // the transceiver and the dog
    const find = w.find = put(run, el('div', 'panel rg-find')), lvs = el('div', 'rg-lvs'), i = el('i'), arrow = el('span', null, '▲'), d = el('b', null, '– –'), what = el('small'), dog = el('div', 'rg-dog'), name = el('small'), doing = el('b');
    i.append(arrow); lvs.append(i, d, what); dog.append(name, doing); find.append(lvs, dog); find.hidden = true; Object.assign(w, { arrow, dist: d, what, dogBox: dog, dogName: name, dogDoing: doing });
    // the four to choose from
    w.cards = put(run, el('div', 'rg-cards')); w.cards.hidden = true;
    w.card = [0, 1, 2, 3].map((k) => { const b = el('button'), n = el('b', null, String(k + 1)), s = el('span'); b.type = 'button'; b.append(n, s); b.addEventListener('click', () => regaLawine.choose(run, k)); w.cards.append(b); return { b, n, s }; });
    const up = (e) => { if (e.code === 'Space') w.key.send = false; if (e.code === 'KeyE') w.key.work = false; };
    run.listen(window, 'keyup', up, { capture: true });
    run.listen(window, 'blur', () => { w.key.send = w.key.work = w.btn.send = w.btn.work = false; });
    const searching = () => live(run) && stepId(run) === 'search' && !!run.state?.game.put;
    run.actions([
      { id: 'rg-dog', kind: 'hold', primary: true, label: 'Send the dog', icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: searching, run: (on) => { w.btn.send = on; } },
      { id: 'rg-work', kind: 'hold', primary: true, label: () => (run.state?.game.near !== null && run.state?.game.near !== undefined ? 'Shovel' : 'Probe'), icon: 'i-shovel', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'x', when: searching, run: (on) => { w.btn.work = on; } },
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'walk', when: searching },
      { kind: 'hint', kbd: ['1', '2', '3', '4'], label: 'choose', when: () => live(run) && stepId(run) === 'choose' },
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'fly', when: () => stepId(run) === 'winch' }, { kind: 'hint', kbd: ['Space'], label: 'Cable in', when: () => stepId(run) === 'winch' }, { kind: 'hint', kbd: ['Q'], label: 'Cable out', when: () => stepId(run) === 'winch' }
    ], { replace: () => live(run) && ['search', 'choose', 'winch'].includes(stepId(run)) });
    run.cleanups.push(() => { const cm = run.hooks.controllerManager; cm.personDriver = null; cm.setEntityHidden?.('helicopter', false); });
  },
  reset(run) {
    const w = run.rg, cm = run.hooks.controllerManager;
    cm.personDriver = null; cm.setEntityHidden?.('helicopter', false); w.dressed.off(); w.key.send = w.key.work = w.btn.send = w.btn.work = false; w.cam = null; w.placed = false; w.out = false; w.lined = false; w.air.clear(); w.haze.clear(); w.scene.clear(); w.holes = 0; w.holeMesh.count = 0;
    w.bar.hide(); w.badges.hide(); w.sight.hide(); w.find.hidden = true; w.cards.hidden = true; w.white.style.opacity = '0'; w.thrown = null; w.beepT = 0; w.prev = null; w.boarded = false; w.near = null;
    w.relabel?.forEach((f) => f()); w.relabel = null; w.scoopT = 0; w.last = 0;
    for (const m of [w.probe, w.mark, w.cable, w.hook, w.ring, ...w.bags, ...w.flags, ...w.pits, ...w.shovels]) m.visible = false;
    w.dog.group.visible = false;
    for (const c of w.card) delete c.b.dataset.k;
  },
  key(run, e) {
    const w = run.rg, id = stepId(run);
    if (run.phase === 'intro' || !live(run)) return;
    if (id === 'choose') { const k = '1234'.indexOf(e.key); if (k >= 0 && !e.repeat) regaLawine.choose(run, k); if (k >= 0 || e.code === 'Space') { e.preventDefault?.(); e.stopImmediatePropagation?.(); } return; }
    if (id !== 'search' || !w.out) return;
    if (e.code !== 'Space' && e.code !== 'KeyE' && e.code !== 'KeyF') return;
    if (e.code === 'Space') w.key.send = true; else if (e.code === 'KeyE') w.key.work = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  choose(run, i) { if (live(run) && stepId(run) === 'choose') choose(run.state.game, i); },
  update(run, ctx, dt, cm) {
    const w = run.rg, g = run.state.game, id = stepId(run), h = cm.entities.helicopter, on = live(run);
    if (ctx.mode === 'helicopter') ctx.slope = Math.hypot(ctx.x - FIELD.x, ctx.z - FIELD.z) < 300 ? slopeUnder(ctx.x, ctx.z) : 0;
    if (!on) return;
    if (id === 'fly' || id === 'drop') {
      // (a little wind near the slope: it drifts)
      if (ctx.agl > 0.5 && ctx.agl < 60 && Math.hypot(ctx.x - FIELD.x, ctx.z - FIELD.z) < 260) { const k = 1.1 * gust(w.t, 2) * dt; h.position.x += g.wind.x * k; h.position.z += g.wind.z * k; }
      if (id === 'drop' && !w.thrown && ctx.agl < 15 && edgeOf(ctx.x, ctx.z) > 3) { const f = ctx.heading, x = ctx.x + Math.sin(f) * 9 - Math.cos(f) * 3.5, z = ctx.z + Math.cos(f) * 9 + Math.sin(f) * 3.5; w.thrown = { x, z }; w.mark.position.set(x, surfaceHeight(x, z), z); w.mark.rotation.y = f + 0.6; w.mark.visible = true; }
      else if (w.thrown && (ctx.agl > 24 || Math.hypot(ctx.x - w.thrown.x, ctx.z - w.thrown.z) > 30)) { w.thrown = null; w.mark.visible = false; }
    }
    if (id === 'search') {
      if (!w.out) regaLawine.getOut(run, ctx, cm);
      if (ctx.mode === 'person') {
        // over blocks of snow: slower than the game walks
        const p = cm.entities.person, q = w.prev;
        if (q && Math.hypot(p.position.x - q.x, p.position.z - q.z) < 3) { p.position.x = q.x + (p.position.x - q.x) * AVA.walk; p.position.z = q.z + (p.position.z - q.z) * AVA.walk; }
        if (Math.hypot(p.position.x - FIELD.x, p.position.z - FIELD.z) > 170 && q) { p.position.x = q.x; p.position.z = q.z; }
        w.prev = { x: p.position.x, z: p.position.z }; run.lastPos.copy(p.position);
        if (run.phase === 'running') for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepSearch(g, Math.min(left, 1 / 60), { x: p.position.x, z: p.position.z, heading: p.heading }, { send: w.key.send || w.btn.send, work: w.key.work || w.btn.work });
        if (w.near !== g.near) { w.near = g.near; run.hooks.actions?.notify(); }
      }
    }
    if (id === 'choose' && !w.lined) regaLawine.lineUp(run, cm);
    if (id === 'winch') {
      if (!w.boarded) regaLawine.board(run, cm);
      const k = cm.keys, s = w.steer, f = num(k.forward) - num(k.backward), r = num(k.right) - num(k.left), sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      if (run.phase === 'running') for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepWinch(g.winch, Math.min(left, 1 / 60), { x: sn * f - cs * r, z: cs * f + sn * r, reel: num(k.up) - num(k.down) }, g.wind);
      const q = g.winch, fwd = q.vx * sn + q.vz * cs, side = -q.vx * cs + q.vz * sn;
      holdHeli(run, w.pick.x + q.x, w.pick.y + WINCH.h + 0.12 * Math.sin(w.t * 1.9), w.pick.z + q.z, s.yaw, clamp(fwd * 0.035 + f * 0.05, -0.14, 0.14), clamp(side * 0.04 + r * 0.05, -0.14, 0.14));
      for (const e of q.events) regaLawine.event(run, e);
      q.events.length = 0;
    }
    if (id === 'return' && w.boarded === true) { w.boarded = 'home'; run.vehiclePanel(null); w.sight.hide(); w.bar.hide(); run.lastPos.copy(h.position); w.relabel?.forEach((x) => x()); w.relabel = null; w.hud.flash('Both aboard: to the Spital!', 'is-gold', 2.4); chime(run); }
    for (const e of g.events) regaLawine.event(run, e);
    g.events.length = 0;
  },
  /** The team jumps out: on foot with the dog, the helicopter takes off again and waits */
  getOut(run, ctx, cm) {
    const w = run.rg, g = run.state.game, c = onField(0, 0), yaw = facing(ctx, c), x = ctx.x + Math.sin(yaw) * 3.4, z = ctx.z + Math.cos(yaw) * 3.4;
    w.out = true; w.white.style.opacity = '0';
    setOut(g, x, z);
    run.hooks.selectMode('person'); cm.teleportActiveTo(x, z, yaw);
    w.dressed.start(x, z, yaw); w.prev = null;
    const m = g.helpers[0]; w.medic.place(m.x, m.z, yaw, snowTop); w.dog.group.visible = true;
    run.vehiclePanel({ mode: 'person', label: 'Avalanche dog team', speed: false });
    run.button('up', null); run.button('use', null);
    run.hooks.actions?.notify();
  },
  /** All four are out: laid side by side on the level snow, and seen from their feet */
  lineUp(run, cm) {
    const w = run.rg, g = run.state.game;
    w.lined = true; w.dressed.off(); w.find.hidden = true; w.bar.hide(); w.sight.hide(); w.badges.hide(); w.cam = null;
    cm.setEntityHidden?.('helicopter', true); // (in the air again, to come back with the winch)
    const at = onField(LINE.u + 4.6, LINE.v - 8), yaw = facing(at, onField(LINE.u, LINE.v));
    cm.personDriver = (_dt, c) => { const p = c.entities.person; p.position.set(at.x, surfaceHeight(at.x, at.z), at.z); p.heading = yaw; p.speed = 0; p.verticalVel = 0; p.mesh.visible = false; run.lastPos.copy(p.position); };
    cm.personDriver(0, cm);
    w.me.place(at.x, at.z, yaw, snowTop);
    const c = onField(LINE.u - 3, LINE.v - 7); w.friend.place(c.x, c.z, facing(c, onField(LINE.u, LINE.v)), snowTop);
    g.people.forEach((p, i) => { const q = w.card[i]; delete q.b.dataset.k; say(q.s, CARES[p.care].text); q.n.textContent = `${i + 1}`; });
    w.cards.hidden = false;
    run.hooks.actions?.notify();
  },
  /** Over the four with the cable in */
  board(run, cm) {
    const w = run.rg, g = run.state.game;
    w.boarded = true; w.cards.hidden = true; w.badges.hide(); cm.personDriver = null; w.dressed.off(); cm.setEntityHidden?.('helicopter', false);
    g.winch = createWinch();
    const c = onField(LINE.u + 9, LINE.v); w.pick = { x: c.x, y: surfaceHeight(c.x, c.z), z: c.z };
    w.steer = { yaw: FIELD.yaw + Math.PI };
    intoHeli(run, w.pick.x + g.winch.x, w.pick.y + WINCH.h, w.pick.z + g.winch.z, w.steer.yaw);
    run.vehiclePanel({ mode: 'helicopter', label: 'Rega', speed: false, camera: false });
    w.relabel = [run.button('up', 'Cable in'), run.button('down', 'Cable out')];
    w.cam = null; w.hud.flash('Out with the cable: the hook over the ring', '', 2.6);
    run.hooks.actions?.notify();
  },
  event(run, e) {
    const w = run.rg, g = run.state.game, H = w.hud;
    if (e.kind === 'wash') H.flash('Too low over the debris: it blurs the scent', 'is-bad', 2.4);
    else if (e.kind === 'put') { H.flash(msg('Team is out +{n}', 'Team ist draussen +{n}', { n: e.pts }), e.pts > 230 ? 'is-gold' : 'is-good', 2.4); chime(run); }
    else if (e.kind === 'send') tone(run, [[1900, 0, 0.09, 2300]], { type: 'square', level: 0.03 });
    else if (e.kind === 'scent') { H.flash('She has something!', 'is-gold', 1.6); bark(run, 1); }
    else if (e.kind === 'seen') { H.flash('«That is where I last saw one of us!»', 'is-gold', 2.6); chime(run); }
    else if (e.kind === 'lether') H.flash('Let her work!', '', 1);
    else if (e.kind === 'stroke') { const y = snowTop(null, e.x, e.z), n = w.holes++ % 120; w.holeMesh.setMatrixAt(n, _m.makeTranslation(e.x, y + 0.03, e.z)); w.holeMesh.count = Math.min(120, w.holes); w.holeMesh.instanceMatrix.needsUpdate = true; w.stroke = { x: e.x, z: e.z, t: 0 }; tone(run, e.hit ? [[300, 0, 0.12]] : [[150, 0, 0.05]], { level: 0.07 }); }
    else if (e.kind === 'found') { const P = g.people[e.i]; w.scene.clear(P); H.flash(e.by === 'probe' ? msg('Hit after {n} {strokes}! {d} m deep', (q) => `Treffer nach ${q.n} ${q.n === 1 ? 'Stich' : 'Stichen'}! ${q.d} m tief`, { strokes: e.strokes === 1 ? 'stroke' : 'strokes', n: e.strokes, d: e.depth.toFixed(1) }) : e.by === 'dog' ? msg('She digs: here! {d} m deep', 'Sie scharrt: hier! {d} m tief', { d: e.depth.toFixed(1) }) : 'A ski, a glove: here!', 'is-gold', 2.2); chime(run); if (e.by === 'dog') bark(run, 3); const f = w.flags[e.i]; f.visible = true; f.position.set(P.x + Math.cos(P.yaw) * 1.5, snowTop(null, P.x, P.z) - 0.1, P.z - Math.sin(P.yaw) * 1.5); }
    else if (e.kind === 'scoop') { w.scoopT = 0.35; tone(run, [[e.full ? 220 : 160, 0, 0.09, 90]], { type: 'sawtooth', level: 0.05 }); const P = g.people[g.near]; if (P) for (let i = 0; i < 9 * FX_SHARE; i++) puff(w.air, { x: P.x, y: snowTop(null, P.x, P.z) + 0.4, z: P.z, vx: (Math.random() - 0.5) * 4, vy: 2.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 4, gravity: 9, life: 0.7, size0: 0.25, size1: 0.6, alpha: 0.85 }); }
    else if (e.kind === 'out') { H.flash(msg('Out, breathing! +{n}', 'Draussen, atmet! +{n}', { n: e.pts }), e.state > 0.7 ? 'is-gold' : 'is-good', 2.2); chime(run); }
    else if (e.kind === 'pick') { w.card[e.i].b.dataset.k = e.k + 1; w.card[e.i].n.textContent = `${e.i + 1} · ${t(e.k ? 'second' : 'first')}`; H.flash(e.right ? msg('Right +{n}', 'Richtig +{n}', { n: e.pts }) : e.pts ? msg('Good, but not the most urgent +{n}', 'Gut, aber nicht am dringendsten +{n}', { n: e.pts }) : 'Somebody else is worse off', e.right ? 'is-gold' : e.pts ? 'is-good' : 'is-bad', 2); chime(run, e.pts > 0); }
    else if (e.kind === 'clip') { H.flash('Hooked on: cable in!', 'is-good', 1.8); chime(run); }
    else if (e.kind === 'bump') { H.flash('They swing too far!  −40', 'is-bad', 1.8); w.shake.kick(0.012, { seconds: 0.5 }); chime(run, false); }
    else if (e.kind === 'aboard') { H.flash(msg('Aboard +{n}', 'An Bord +{n}', { n: e.pts }), e.pts > 130 ? 'is-gold' : 'is-good', 2); chime(run); }
  },
  after(run, ctx, dt, cm) {
    const w = run.rg, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera, id = stepId(run), near = Math.hypot(cam.position.x - FIELD.x, cam.position.z - FIELD.z) < 1500, close = Math.hypot(cam.position.x - FIELD.x, cam.position.z - FIELD.z) < 480, on = live(run);
    w.scene.root.visible = near; w.scene.hz.visible = near && on && (id === 'fly' || id === 'drop'); if (w.scene.hz.visible) w.scene.hz.material.opacity = 0.24 + 0.1 * Math.sin(w.t * 2.6);
    if (close) { driftSnow(w, dt, id === 'search' ? ctx : FIELD, g.wind, id === 'search' ? 22 : 60, id === 'search' ? 16 : 10); }
    if (ctx.mode === 'helicopter' && id !== 'winch') rotorSnow(w, dt, ctx.x, ctx.z, ctx.agl);
    if (id === 'winch' && w.pick) rotorSnow(w, dt * 0.5, w.pick.x + g.winch.x, w.pick.z + g.winch.z, 9);
    regaLawine.people(run, dt, close, id, ctx);
    regaLawine.things(run, dt, near, id, cam);
    if (on) {
      if (id === 'drop') regaLawine.whiteout(run, cam, g);
      else w.white.style.opacity = '0';
      if (id === 'search' && w.out) regaLawine.searchHud(run, dt, cam, g, ctx);
      if (id === 'choose' && w.lined) {
        const C = onField(LINE.u + 7.5, LINE.v + 1.5), L = onField(LINE.u - 1, LINE.v), y = surfaceHeight(L.x, L.z);
        w.cam ??= { p: cam.position.clone(), l: new THREE.Vector3(L.x, y + 1, L.z) };
        smooth(cam, w.cam, _a.set(C.x, y + 4.6, C.z), _b.set(L.x, y + 0.1, L.z), dt, 2.4);
        g.people.forEach((_p, i) => { const q = lineAt(i); w.badges.show(`n${i}`, cam, { x: q.x, y: surfaceHeight(q.x, q.z) + 1.35, z: q.z }, { big: `${i + 1}`, tone: g.picks.includes(i) ? 'go' : '' }); });
      }
      if (id === 'winch' && w.pick) regaLawine.winchView(run, dt, cam, g.winch);
    } else { w.find.hidden = true; w.cards.hidden = true; w.sight.hide(); w.bar.hide(); w.badges.hide(); w.white.style.opacity = '0'; }
    const open = g.people.filter((p) => !p.out), min = AVA.minute + g.t * AVA.perS;
    w.hud.update(dt, { points: run.state.points, mult: 1, left: 0, load: open.length ? 100 * regaLawine.chance(min) : 25 * g.people.reduce((n, p) => n + p.state, 0) });
    w.air.update(dt, cam); w.haze.update(dt, cam);
    w.shake.apply(cam, dt);
  },
  chance: (min) => clamp(min < 10 ? 0.98 - min * 0.006 : min < 35 ? 0.92 - (min - 10) * 0.0244 : 0.3, 0, 1),
  /** Its own snow cloud: white but for the hole round the marker */
  whiteout(run, cam, g) {
    const w = run.rg, k = g.white;
    let x = 50, y = 58, hole = 0;
    if (w.thrown) { _a.set(w.thrown.x, w.mark.position.y + 0.4, w.thrown.z).project(cam); if (_a.z < 1 && Math.abs(_a.x) < 1.1 && Math.abs(_a.y) < 1.1) { x = (_a.x + 1) * 50; y = (1 - _a.y) * 50; hole = 1; } }
    const l = Math.round(238 * (run.night ? 0.4 : 1));
    w.white.style.background = `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(${l},${l + 3},${l + 8},${hole ? 0.12 : 0.8}) 0, rgba(${l},${l + 3},${l + 8},${hole ? 0.4 : 0.95}) 13%, rgba(${l},${l + 3},${l + 8},1) 30%)`;
    w.white.style.opacity = (Math.max(0, k * 1.15 - 0.15) * 0.93).toFixed(3);
  },
  searchHud(run, dt, cam, g, ctx) {
    const w = run.rg, s = g.signal, d = g.dog;
    const dig = g.near !== null ? g.people[g.near] : null;
    w.find.hidden = !!dig;
    if (dig) w.bar.show({ label: 'Shovel: press [E] in the green', band: [0.5 - AVA.dig.band, 0.5 + AVA.dig.band], at: g.dig.c, done: dig.dug / dig.work }); else w.bar.hide();
    // the transceiver: the arrow until it is close, then the number alone; it beeps faster the nearer
    const txt = s ? (s.d < 10 ? s.d.toFixed(1) : String(Math.round(s.d))) : '– –';
    if (w.dist.textContent !== txt) w.dist.textContent = txt;
    say(w.arrow, !s ? '·' : s.fine ? '✛' : '▲'); w.arrow.style.transform = s && !s.fine ? `rotate(${((-s.rel * 180) / Math.PI).toFixed(0)}deg)` : '';
    say(w.what, !s ? 'No signal' : s.fine ? 'Fine search' : 'Transceiver, m');
    if (s && (w.beepT -= dt) <= 0) { w.beepT = clamp(s.d / 16, 0.12, 1.4); tone(run, [[s.fine ? 2600 : 2100, 0, 0.05]], { type: 'square', level: 0.018 }); }
    w.dogBox.dataset.m = d.mode; say(w.dogName, 'Dog'); say(w.dogDoing, d.mode === 'scent' ? 'Has a scent' : d.mode === 'dig' ? 'Digs!' : d.mode === 'run' ? 'Searching' : 'At your side');
    // the dog where she is, and where the wind comes from
    w.badges.show('dog', cam, d.mode === 'heel' ? null : { x: d.x, y: snowTop(null, d.x, d.z) + 1.15, z: d.z }, { text: d.mode === 'run' ? '' : d.mode === 'dig' ? 'Here!' : 'Scent', big: '●', tone: d.mode === 'run' ? '' : 'warn', edge: Math.hypot(d.x - ctx.x, d.z - ctx.z), pulse: d.mode === 'dig' });
    for (const p of g.people) w.badges.show(`p${p.i}`, cam, p.found && !p.out ? { x: p.x, y: snowTop(null, p.x, p.z) + 2.5, z: p.z } : null, { text: 'Dig here', share: clamp(p.dug / p.work, 0, 1), tone: 'stop', edge: Math.hypot(p.x - ctx.x, p.z - ctx.z), row: 1 + p.order });
    const yaw = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]) + Math.PI; // (where the camera looks)
    w.sight.show({ wind: -(Math.atan2(-g.wind.x, -g.wind.z) - yaw) });
  },
  winchView(run, dt, cam, q) {
    const w = run.rg, P = w.pick, s = w.steer.yaw, sn = Math.sin(s), cs = Math.cos(s), k = hookOf(q), T = PICKUPS[Math.min(q.n, PICKUPS.length - 1)];
    const right = (x, z) => -cs * x + sn * z, ahead = (x, z) => sn * x + cs * z;
    w.cam ??= { p: cam.position.clone(), l: _c.set(P.x, P.y + 9, P.z).clone() };
    const mx = P.x + q.x * 0.6, mz = P.z + q.z * 0.6, back = innerWidth / innerHeight < 1.2 ? 42 : 31;
    smooth(cam, w.cam, _a.set(mx - sn * back - cs * -7, P.y + 16.5, mz - cs * back + sn * -7), _b.set(mx, P.y + 12, mz), dt, 2.4);
    const goal = q.stage === 'down' ? T : { x: q.x, z: q.z }, R = q.stage === 'down' ? 12 : 7, dx = k.x - goal.x, dz = k.z - goal.z;
    w.sight.show({ dot: [right(dx, dz) / R, ahead(dx, dz) / R], heli: [right(q.x - goal.x, q.z - goal.z) / R, ahead(q.x - goal.x, q.z - goal.z) / R], on: q.stage === 'down' ? Math.hypot(dx, dz) < WINCH.clipR : swingOf(q) < WINCH.inAt, wind: -(Math.atan2(-run.state.game.wind.x, -run.state.game.wind.z) - s) });
    if (q.stage === 'down') w.bar.show({ label: q.clip > 0 ? 'Hold it: they clip in' : 'Cable: out [Q], in [Space]', band: [clamp((WINCH.h - 1.7) / WINCH.h, 0, 1), 1], at: q.L / WINCH.h, done: q.clip / WINCH.clipS });
    else w.bar.show({ label: 'Swing: keep it in the green', band: [0, WINCH.inAt / 0.6], at: swingOf(q) / 0.6, done: 1 - (q.L - WINCH.short) / (WINCH.h - WINCH.short) });
  },
  /** The dog, the flags, the pits, the probe, the cable */
  things(run, dt, near, id, cam) {
    const w = run.rg, g = run.state.game, d = g.dog, part = g.people.find((p) => p.kind === 'part');
    w.sign.visible = near && !!part && !part.out && part.dug < part.work * 0.6;
    if (w.sign.visible) { w.sign.position.set(part.x, snowTop(null, part.x, part.z) - 0.05, part.z); w.sign.rotation.y = part.yaw; }
    if (d && w.out && near) {
      let at = d, v = d.v, mode = d.mode;
      if (id !== 'search') { const q = onField(LINE.u + 3.4, LINE.v - 7.2); at = { x: q.x, z: q.z, yaw: facing(q, onField(LINE.u, LINE.v)) }; v = 0; mode = 'sit'; }
      const s = Math.sin(at.yaw), c = Math.cos(at.yaw), y = snowTop(null, at.x, at.z), pitch = -Math.atan2(snowTop(null, at.x + s * 0.5, at.z + c * 0.5) - snowTop(null, at.x - s * 0.5, at.z - c * 0.5), 1), dig = mode === 'dig';
      w.dog.group.visible = true;
      w.dog.pose(dt, { x: at.x, y, z: at.z, yaw: at.yaw, pitch: clamp(pitch, -0.5, 0.5) + (dig ? 0.18 + 0.08 * Math.sin(w.t * 22) : 0), v: dig ? 1.6 : v, nose: mode === 'scent' ? 1 : dig ? 1 : mode === 'run' ? 0.55 : 0.1, tail: mode === 'scent' || dig ? 1 : mode === 'run' ? 0.55 : 0.4, pull: 0, ears: mode === 'heel' ? 1 : 0.4, down: mode === 'sit' });
      if (dig || mode === 'scent') { w.digT = (w.digT || 0) + dt * (dig ? 40 : 6) * FX_SHARE; while (w.digT >= 1) { w.digT--; puff(w.air, { x: at.x + s * 0.3, y: y + 0.15, z: at.z + c * 0.3, vx: -s * (2 + Math.random() * 2) + (Math.random() - 0.5), vy: 1.6 + Math.random() * 1.6, vz: -c * (2 + Math.random() * 2) + (Math.random() - 0.5), gravity: 8, life: 0.6, size0: 0.14, size1: 0.45, alpha: 0.85 }); } }
    } else w.dog.group.visible = false;
    g.people.forEach((p, i) => { const m = w.pits[i], k = clamp(p.dug / p.work, 0, 1); m.visible = near && k > 0.03; if (m.visible) { m.position.set(p.x, snowTop(null, p.x, p.z) - 0.02, p.z); m.rotation.y = p.yaw; m.scale.setScalar(0.35 + 0.65 * k); } });
    // the probe where it goes in: up and down once a stroke
    const st = w.stroke, probing = id === 'search' && st && (st.t += dt) < 0.5 && g.near === null;
    w.probe.visible = !!probing;
    if (probing) { const y = snowTop(null, st.x, st.z); w.probe.position.set(st.x, y - 1.15 * Math.max(0, 1 - st.t * 3.4), st.z); w.me.reach(0, _a.set(st.x, w.probe.position.y + 1.75, st.z), _b.set(1, -0.4, 0), 1); w.me.reach(1, _a.set(st.x, w.probe.position.y + 1.45, st.z), _b.set(-1, -0.4, 0), 1); }
    // the cable from the winch's drum over the right door, the hook, who hangs on it
    const q = g.winch, over = id === 'winch' && !!q && !!w.pick;
    w.cable.visible = w.hook.visible = w.ring.visible = over;
    if (over) {
      const h = run.hooks.controllerManager.entities.helicopter, H = hookOf(q), P = w.pick, T = PICKUPS[Math.min(q.n, 1)];
      _a.set(-1.44, 1.9, -0.55).applyMatrix4(h.tiltPivot.matrixWorld);
      _b.set(P.x + H.x, P.y + H.y + 1.4, P.z + H.z); _c.subVectors(_b, _a);
      w.cable.position.copy(_a); w.cable.quaternion.setFromUnitVectors(_e2.set(0, -1, 0), _d2.copy(_c).normalize()); w.cable.scale.set(1, _c.length(), 1);
      w.hook.position.copy(_b); w.hookAt = _b.clone();
      w.ring.visible = q.stage === 'down'; const rx = P.x + T.x, rz = P.z + T.z, ry = surfaceHeight(rx, rz);
      if (w.ringN !== q.n) { w.ringN = q.n; w.ring.position.set(rx, ry, rz); drapeRing(w.ring, rx, ry, rz, 1, 0.12); }
      w.ring.material.color.set(q.clip > 0 ? 0x4ade80 : 0xffb02e);
    }
    w.bags.forEach((b, i) => {
      b.visible = near && over && i >= q.n;
      if (!b.visible) return;
      const up = q.stage === 'up' && i === q.n;
      if (up) { b.position.copy(w.hookAt); b.position.y -= 1.25; b.rotation.set(0, FIELD.yaw + 0.9 + Math.sin(w.t * 0.5) * 0.5, swingOf(q) * 0.5, 'YXZ'); } else { const x = w.pick.x + PICKUPS[i].x, z = w.pick.z + PICKUPS[i].z; b.position.set(x, surfaceHeight(x, z) + 0.02, z); b.rotation.set(0, FIELD.yaw + 0.9, 0); }
    });
  },
  people(run, dt, close, id, ctx) {
    const w = run.rg, g = run.state.game, { me, medic, friend, lost } = w, search = id === 'search' && w.out, choosing = id === 'choose' && w.lined, winch = id === 'winch' && !!w.pick;
    if (!w.placed) { w.placed = true; const f = onField(FIELD.u1 + 5, 12); friend.place(f.x, f.z, FIELD.yaw + Math.PI, snowTop); }
    friend.shown = close && id !== 'return'; medic.shown = close && (search || choosing || winch); w.shovels.forEach((s) => { s.visible = false; });
    if (id === 'fly' || id === 'drop') { friend.step(dt, friend.x, friend.z, facing(friend, ctx), snowTop); friend.reach(1, waveTarget(_a, friend, snowTop(null, friend.x, friend.z), w.t), waveElbow(_b, friend), 1); friend.reach(0, waveTarget(_a, friend, snowTop(null, friend.x, friend.z), w.t + 0.4, 0), waveElbow(_b, friend, 0), 1); me.shown = false; }
    if (search) {
      const p = w.dressed.step(dt); w.scoopT = Math.max(0, (w.scoopT || 0) - dt);
      if (g.near !== null) { const P = g.people[g.near], k = 1 - w.scoopT / 0.35; regaLawine.dig(w, p, 2, P, w.scoopT > 0 ? k : 0, dt, snowTop); }
      [medic, friend].forEach((f, i) => { const h = g.helpers[i]; f.step(dt, h.x, h.z, h.at === null && !h.v ? facing(h, ctx) : h.yaw, snowTop); if (h.at !== null) regaLawine.dig(w, f, i, g.people[h.at], (w.t * 0.8 + i * 0.5) % 1, dt, snowTop); });
    } else if (choosing) {
      me.shown = close; me.step(dt, me.x, me.z, me.yaw, snowTop);
      friend.step(dt, friend.x, friend.z, friend.yaw, snowTop);
      const q = lineAt(g.best[0] ?? 0), a = onField(LINE.u - 1.3, LINE.v + (1.5 - (g.best[0] ?? 0)) * 2.7); tendAt(medic, dt, a, facing(a, q), snowTop);
    } else if (winch) {
      me.shown = close; const q = g.winch, T = PICKUPS[Math.min(q.n, 1)], a = { x: w.pick.x + T.x - 1.1, z: w.pick.z + T.z - 0.5 };
      if (q.stage === 'up') { _q.setFromAxisAngle(UP, FIELD.yaw + 2.4); medic.strike(POSES.sit, w.hookAt.x - 0.35, w.hookAt.y - 1.0, w.hookAt.z + 0.2, _q, { hold: [w.hookAt, _a.copy(w.hookAt).setY(w.hookAt.y - 0.25)] }); } // (hanging beside the bag, both hands on the cable)
      else { medic.step(dt, a.x, a.z, facing(a, { x: w.pick.x + T.x, z: w.pick.z + T.z }), snowTop); if (q.d < 7 && hookOf(q).y < 6) medic.reach(1, _a.copy(w.hookAt || _b.set(a.x, medic.rig.pose[5] + 2, a.z)), _b.set(1, 0, 0), 0.9); else medic.reach(1, waveTarget(_a, medic, surfaceHeight(a.x, a.z), 0.2), waveElbow(_b, medic), 1); }
      const b = { x: w.pick.x - 6, z: w.pick.z + 7 }; me.step(dt, b.x, b.z, facing(b, w.pick), snowTop); friend.step(dt, b.x - 1.6, b.z + 0.6, facing(b, w.pick), snowTop);
    } else if (id === 'return') { me.shown = false; }
    // the four: under the snow, in the pit, on the pad
    lost.forEach((f, i) => {
      const p = g.people[i], k = clamp(p.dug / p.work, 0, 1);
      f.shown = close && id !== 'return' && k > 0.55 && !(winch && g.picks.includes(i));
      if (!f.shown) return;
      if (w.lined) {
        const q = lineAt(i), yaw = FIELD.yaw, y = surfaceHeight(q.x, q.z), c = CARES[p.care];
        if (c.pose === 'sit') { f.strike(POSES.sit, q.x, y + 0.02, q.z, _q.setFromAxisAngle(UP, yaw)); if (c.id === 'cold') { const s = Math.sin(w.t * 38) * 0.012; f.reach(0, _a.set(q.x + Math.cos(yaw) * -0.06 + s + Math.sin(yaw) * 0.24, y + 0.62, q.z + Math.sin(yaw) * 0.06 + Math.cos(yaw) * 0.24), _b.set(Math.cos(yaw), -0.6, -Math.sin(yaw)), 1); f.reach(1, _a.set(q.x + Math.cos(yaw) * 0.08 - s + Math.sin(yaw) * 0.26, y + 0.56, q.z - Math.sin(yaw) * 0.08 + Math.cos(yaw) * 0.26), _b.set(-Math.cos(yaw), -0.6, Math.sin(yaw)), 1); } f.look(dt, ctx.camera ? _c.copy(ctx.camera.position) : null, 0.6); }
        else lay(f, dt, q, yaw, y + 0.02, snowTop, 0.6, c.id === 'breath' ? POSES.bed : POSES.lie);
      } else lay(f, dt, p, p.yaw, snowTop(null, p.x, p.z) - 0.42 * (1 - clamp((k - 0.55) / 0.45, 0, 1)) - 0.02, snowTop, 1, POSES.lie);
    });
    w.cast.flush();
  },
  /** Shovelling at the pit of `P`: `k` 0..1 through a stroke */
  dig(w, f, n, P, k, dt, ground) {
    const yaw = facing(f, P), s = Math.sin(yaw), c = Math.cos(yaw), y = ground(null, f.x, f.z), a = Math.sin(k * Math.PI), S = w.shovels[n], d = Math.min(0.95, Math.hypot(P.x - f.x, P.z - f.z));
    // the blade in the pit, the grip before the body; the hands where the shaft is
    const bx = f.x + s * (d - 0.2 * a), bz = f.z + c * (d - 0.2 * a), by = Math.min(ground(null, bx, bz), y + 0.25) + 0.12 + 0.42 * a;
    _e2.set(f.x + s * 0.34 - c * 0.1, y + 0.92 + 0.12 * a, f.z + c * 0.34 + s * 0.1).sub(_d2.set(bx, by, bz)).normalize();
    S.visible = true; S.position.copy(_d2); S.quaternion.setFromUnitVectors(UP, _e2);
    f.strike(POSES.stoop, f.x, y, f.z, _q2.setFromAxisAngle(UP, yaw + a * 0.2), { k: 1, hold: [_a.copy(_d2).addScaledVector(_e2, 0.4), _b.copy(_d2).addScaledVector(_e2, 0.8)] });
  }
};
const _e2 = new THREE.Vector3(), _d2 = new THREE.Vector3();

// =====================================================================================================================
// 2. The rescue: one skid on the slope
const ARMS = { // (the signs as small figures: the arms' ends)
  yes: '<path d="M13 15 5 4M13 15l8-11" />', no: '<path d="M13 15 5 4M13 15l8 9" />', hello: '<path d="M13 15 7 23M13 15l7-8" /><path d="M21 3c2 1 3 3 3 5" stroke-width="1.6" />', photo: '<path d="M13 15 6 12M13 15l7-3" /><rect x="8" y="9" width="10" height="6" rx="1" fill="currentColor" stroke="none" />'
};
const signSvg = (kind) => svg('rg-sign', '0 0 26 34', `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="13" cy="8" r="3" fill="currentColor" stroke="none"/><path d="M13 14v11M13 25l-4 8M13 25l4 8"/>${ARMS[kind]}</g>`);
const SAYS = { yes: 'Yes: that is them!', no: 'One arm up, one down: no, they need nothing', hello: 'They only wave hello', photo: 'They film the helicopter' };

const regaRescue = {
  setup(run) {
    style();
    Object.assign(PAD, { x: SPITAL_PAD.x, z: SPITAL_PAD.z, r: SPITAL_PAD.r });
    const few = fewer(), cast = new Cast(run, 8), w = run.rr = {
      few, cast, t: 0, shake: new CameraShake(), air: snowAir(run), haze: snowAir(run, true), cam: null, wait: 0, blend: 0,
      doctor: cast.add({ model: few ? 'm02' : 'f04', outfit: 'regaCrew', seed: 0.7, female: !few }), hurt: cast.add({ model: 'm04', outfit: 'tourer', seed: 0.4 }), friend: cast.add({ model: few ? 'm04' : 'f02', outfit: 'skitourerF', seed: 0.5, female: !few }),
      others: ['skier2', 'skitourer', 'hikerDay', 'tourer', 'skier2'].map((outfit, i) => cast.add({ model: few ? 'm02' : ['m02', 'f01', 'm04', 'm02', 'f02'][i], outfit, seed: 0.15 + i * 0.17, female: !few && (i === 1 || i === 4) }))
    };
    // what stands and lies about: boards in the snow, the orange bag on the mark
    const board = (hex) => mergeGeometries([boxAt(0.27, 1.5, 0.02, hex, 0, 0.6, 0, -0.12, 0.3), boxAt(0.2, 0.05, 0.08, 0x1b1d22, 0, 0.85, 0.05, -0.12, 0.3), boxAt(0.2, 0.05, 0.08, 0x1b1d22, 0, 0.35, 0.09, -0.12, 0.3)]);
    w.boards = [0xf2c014, 0x1f5fd1, 0xd8261c, 0x24a06b].map((hex) => { const m = new THREE.Mesh(board(hex), w.boardMat ??= vertexMat()); m.castShadow = true; run.group.add(m); return m; });
    w.bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.4, 5, 12).rotateZ(Math.PI / 2).translate(0, 0.16, 0), new THREE.MeshStandardNodeMaterial({ color: 0xff7a1a, roughness: 0.6, emissive: new THREE.Color(0x5a2000) }));
    w.ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 })); w.ring.renderOrder = 3;
    run.group.add(w.bag, w.ring);
    w.hud = snowHud(run, { gauge: { label: 'Patient', green: [60, 100], max: 100 } });
    w.bar = sideBar(run); w.badges = new Badges(run); w.sight = sight(run);
    run.actions([{ kind: 'hint', kbd: ['W', 'S'], label: 'ahead, back', when: () => !!run.state?.game.hold }, { kind: 'hint', kbd: ['A', 'D'], label: 'to the slope, away', when: () => !!run.state?.game.hold }, { kind: 'hint', kbd: ['Q'], label: 'more weight', when: () => !!run.state?.game.hold }, { kind: 'hint', kbd: ['Space'], label: 'less weight', when: () => !!run.state?.game.hold }], { replace: () => live(run) && !!run.state?.game.hold });
  },
  reset(run) {
    const w = run.rr, g = run.state?.game;
    w.cam = null; w.wait = 0; w.blend = 0; w.stage = 0; w.held = null; w.air.clear(); w.haze.clear(); w.bar.hide(); w.sight.hide(); w.badges.hide(); w.leave = 0;
    if (!g) return;
    // who stands where: the party that needs help at its spot, the others at the others
    const gr = (_o, x, z) => surfaceHeight(x, z);
    w.gr = gr; let n = 0; w.parties = SPOTS.map((s, i) => {
      const up = s.fall + Math.PI, along = s.fall + Math.PI / 2, at = (a, b) => ({ x: s.x + Math.sin(along) * a + Math.sin(up) * b, z: s.z + Math.cos(along) * a + Math.cos(up) * b }), sign = g.signs[i];
      const who = sign === 'yes' ? [w.friend] : w.others.slice(n, (n += sign === 'hello' ? 2 : sign === 'photo' ? 2 : 1));
      const p = sign === 'yes' ? at(4.4, -7.4) : at(0, 0), kit = w.boards[i], b = at(sign === 'yes' ? 6 : 1.6, sign === 'yes' ? -6.4 : -0.8);
      kit.position.set(b.x, surfaceHeight(b.x, b.z), b.z); kit.rotation.y = hash(i) * 6;
      who.forEach((f, k) => f.place(p.x + Math.sin(along) * k * 1.3, p.z + Math.cos(along) * k * 1.3, s.fall, gr));
      const old = w.badges.get(`s${i}`).node; old.querySelector('.rg-sign')?.remove(); old.prepend(signSvg(sign));
      return { s, sign, who, at, y: surfaceHeight(s.x, s.z) };
    });
    w.others.slice(n).forEach((f) => { f.shown = false; }); w.idle = w.others.slice(n);
    w.home = w.parties[g.who];
    const H = w.home, m = H.s; w.lies = [H.at(-2.9, 0.95), H.at(-0.4, 1.15)]; w.lieYaw = m.fall - Math.PI / 2; // (ahead of the nose at first; then the doctor has him ready at the mark)
    w.bag.position.set(m.x, H.y, m.z); w.bag.rotation.y = m.fall; w.ring.position.set(m.x, H.y, m.z); drapeRing(w.ring, m.x, H.y, m.z, 1, 0.14);
    w.doctor.place(m.x, m.z, m.fall, gr);
  },
  update(run, ctx, dt, cm) {
    const w = run.rr, g = run.state.game, h = cm.entities.helicopter, on = live(run) && ctx.mode === 'helicopter';
    if (!on) return;
    const S = spotOf(g), up = S.fall + Math.PI;
    w.wait = Math.max(0, w.wait - dt);
    if (g.hold) {
      const k = cm.keys, H = g.hold;
      if (run.phase === 'running') for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepHold(H, Math.min(left, 1 / 60), { fwd: num(k.forward) - num(k.backward), right: num(k.right) - num(k.left), up: num(k.up) - num(k.down) });
      regaRescue.placeHold(run, H, S, up);
      for (const e of H.events) regaRescue.event(run, e);
      H.events.length = 0;
      if (H.left && !H.over) { g.hold = null; w.wait = 1.6; w.blend = 0.7; w.sight.hide(); w.bar.hide(); run.vehiclePanel(null); run.hooks.actions?.notify(); w.hud.flash('Round again: no harm done', '', 1.8); }
    } else if ((g.stage === 1 || g.stage === 3) && !w.wait) {
      const d = Math.hypot(ctx.x - S.x, ctx.z - S.z), over = ctx.y - w.home.y;
      if (d < RESCUE.engage && over > -8 && over < RESCUE.engageH && Math.abs(ctx.speed) < 8) {
        const cx = ctx.x + Math.sin(up) * 1.25, cz = ctx.z + Math.cos(up) * 1.25;
        g.hold = createHold(S, h.heading, { x: cx, z: cz, h: clamp(ctx.y - surfaceHeight(cx, cz), 1.2, 7) }, g.stage === 3 ? 1 : 0);
        const a = clamp(g.hold.a, -7.5, 7.5), b = clamp(g.hold.b, -7.5, 5); Object.assign(g.hold, { a, b, va: 0, vb: 0 });
        w.turn = wrapPi(h.heading - g.hold.heading); w.from = 1; w.start = h.position.clone(); w.cam = null;
        run.vehiclePanel({ mode: 'helicopter', label: 'Rega', speed: false, camera: false });
        run.hooks.actions?.notify();
        w.hud.flash(g.hold.bite < 0.95 ? 'Nose in the wind: good' : g.hold.bite > 1.05 ? 'Wind from behind: it will shake' : 'Over the orange mark, then down', g.hold.bite > 1.05 ? 'is-bad' : 'is-good', 2);
      }
    } else if (ctx.agl < 60 && ctx.agl > 0.5) { const k = gust(w.t, 3) * 1.4 * dt, f = RESCUE.wind[g.stage >= 2 ? 1 : 0].from; h.position.x -= Math.sin(f) * k; h.position.z -= Math.cos(f) * k; }
    // the rough air shakes it
    const r = g.hold ? 0 : roughAt(ctx.x, ctx.y, ctx.z);
    if (r > 0.05) {
      const k = r * (0.4 + Math.abs(ctx.speed) / 90);
      h.position.y += Math.sin(w.t * 7.3) * k * 5 * dt + gust(w.t * 2, 4) * k * 7 * dt; h.heading += gust(w.t * 2.4, 6) * k * 0.35 * dt;
      h.tiltPivot.rotation.z += Math.sin(w.t * 9.1) * 0.05 * k; h.tiltPivot.rotation.x += Math.sin(w.t * 11.7) * 0.03 * k;
      if ((w.kickT = (w.kickT || 0) - dt) <= 0) { w.kickT = 0.35; w.shake.kick(0.008 * k, { seconds: 0.5 }); if (k > 0.5) run.audio?.thump?.(0.12 * k); }
    }
    for (const e of g.events) regaRescue.event(run, e);
    g.events.length = 0;
  },
  placeHold(run, H, S, up) {
    const w = run.rr, p = holdAt(S, H), y = surfaceHeight(p.x, p.z) + 0.2 + H.y - 0.14 * H.p, x = p.x - Math.sin(up) * 1.25, z = p.z - Math.cos(up) * 1.25;
    w.from = Math.max(0, w.from - 0.02); // (from where it came, eased onto the way along the slope)
    const k = w.from * w.from, roll = (H.on ? 0.05 * (H.p - 0.4) * H.side : 0) - H.vb * H.side * 0.035;
    w.turnNow = w.turn * k;
    holdHeli(run, lerp(x, w.start.x, k * k), lerp(y, w.start.y, k * k), lerp(z, w.start.z, k * k), H.heading + w.turnNow, clamp(H.va * 0.04, -0.09, 0.09), clamp(roll, -0.12, 0.12));
  },
  event(run, e) {
    const w = run.rr, H = w.hud;
    if (e.kind === 'yes') { H.flash(msg('Both arms up: that is them! +{n}', 'Beide Arme oben: das sind sie! +{n}', { n: e.pts }), 'is-gold', 2.6); chime(run); }
    else if (e.kind === 'wrong') { H.flash(SAYS[e.sign], 'is-bad', 2.6); chime(run, false); }
    else if (e.kind === 'touch') run.audio?.thump?.(0.25);
    else if (e.kind === 'slip') { H.flash('The skid slides away!  −50', 'is-bad', 2); w.shake.kick(0.022, { seconds: 0.8 }); run.audio?.thump?.(0.6); chime(run, false); }
    else if (e.kind === 'held') { H.flash(msg('{what|t} +{n}', '{what|t} +{n}', { what: run.state.game.hold?.stage ? 'Patient aboard: off!' : 'The doctor is out: off!', n: e.pts }), e.q > 0.8 ? 'is-gold' : 'is-good', 2.4); chime(run); }
    else if (e.kind === 'clear') H.flash(msg('Clear +{n}: the wind turns', 'Frei +{n}: der Wind dreht', { n: e.pts }), 'is-good', 2.2);
    else if (e.kind === 'wash') { H.flash('Your wind freezes them: get away!', 'is-bad', 2); chime(run, false); }
    else if (e.kind === 'bump') { H.flash(e.rough ? 'Rough air! That hurts' : 'Too jerky! That hurts', 'is-bad', 1.4); w.shake.kick(0.012, { seconds: 0.5 }); }
    else if (e.kind === 'calm') { H.flash(msg('Calm air ×{m}', 'Ruhige Luft ×{m}', { m: e.m }), 'is-gold', 1.3); tone(run, [[520 + e.m * 130, 0, 0.12]], { level: 0.06 }); }
  },
  after(run, ctx, dt, cm) {
    const w = run.rr, g = run.state?.game;
    if (run.disposed || !g || !w.home) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera, on = live(run), S = spotOf(g), H = g.hold, h = cm.entities.helicopter, id = stepId(run);
    // (the step is done: up and away, the chase camera again)
    if (w.stage !== g.stage) {
      const was = w.stage; w.stage = g.stage;
      if (g.stage === 2 || g.stage === 4) { w.blend = 0.8; w.wait = 2; h.verticalSpeed = 4.5; run.lastPos.copy(h.position); run.vehiclePanel(null); w.bar.hide(); w.sight.hide(); run.hooks.actions?.notify(); }
      if (was === 0) w.badges.hide();
    }
    const near = Math.hypot(cam.position.x - RESCUE.area.x, cam.position.z - RESCUE.area.z) < 900;
    regaRescue.people(run, dt, near, ctx);
    w.bag.visible = w.ring.visible = near && g.stage >= 1 && g.stage < 4; for (const b of w.boards) b.visible = near;
    w.ring.material.color.set(H?.steady ? 0x4ade80 : 0xffb02e);
    if (H && on) regaRescue.holdView(run, dt, cam, H, S);
    else if (w.cam && w.blend > 0) { w.blend -= dt; const k = clamp(w.blend / 0.8, 0, 1) ** 2; w.cam.p.lerp(cam.position, 1 - k); cam.position.copy(w.cam.p); cam.updateMatrixWorld(); if (w.blend <= 0) w.cam = null; }
    if (on && g.stage === 0) w.parties.forEach((p, i) => { const d = Math.hypot(ctx.x - p.s.x, ctx.z - p.s.z), gone = g.seen[i] < 0; w.badges.show(`s${i}`, cam, d < 520 ? { x: p.who[0].x, y: surfaceHeight(p.who[0].x, p.who[0].z) + 3 + d * 0.012, z: p.who[0].z } : null, { text: gone ? 'No help needed' : '', tone: gone ? 'stop' : 'blue', share: !gone && g.seen[i] > 0 ? g.seen[i] / RESCUE.seeS : null }); });
    if (ctx.mode === 'helicopter') rotorSnow(w, dt * (H ? 0.55 : 1), ctx.x, ctx.z, H ? 5 : ctx.agl);
    if (near && (g.stage === 1 || g.stage === 2 || g.stage === 3)) { const f = RESCUE.wind[g.stage >= 2 ? 1 : 0].from; driftSnow(w, dt, S, { x: -Math.sin(f) * 1.5, z: -Math.cos(f) * 1.5 }, 26, 12); }
    regaRescue.rough(run, dt, cam, g);
    if (on && !H && (g.stage === 1 || g.stage === 3) && Math.hypot(ctx.x - S.x, ctx.z - S.z) < 160) { const f = RESCUE.wind[g.stage === 3 ? 1 : 0].from; w.sight.show({ heli: [0, 0], on: windBite(ctx.heading, f) < 0.9, wind: -(f - ctx.heading) }); } else if (!H) w.sight.hide();
    if (!on) { w.bar.hide(); w.badges.hide(); w.sight.hide(); }
    w.hud.update(dt, { points: run.state.points, mult: g.stage >= 4 && id === 'return' ? g.mult : 1, left: g.stage >= 4 ? (g.mult >= 4 ? 1 : (g.flow % 4.5) / 4.5) : 0, load: g.patient });
    w.air.update(dt, cam); w.haze.update(dt, cam);
    w.shake.apply(cam, dt);
  },
  /** From behind and below the slope: the skid, the mark, the blades over the snow */
  holdView(run, dt, cam, H, S) {
    const w = run.rr, h = run.hooks.controllerManager.entities.helicopter, up = S.fall + Math.PI, fx = Math.sin(H.heading), fz = Math.cos(H.heading), ux = Math.sin(up), uz = Math.cos(up), tall = innerWidth / innerHeight < 1.1 ? 1.5 : 1;
    w.cam ??= { p: cam.position.clone(), l: h.position.clone() };
    _a.set(h.position.x - fx * 11.5 * tall - ux * 1.6, h.position.y + 4.4, h.position.z - fz * 11.5 * tall - uz * 1.6);
    _a.y = Math.max(_a.y, surfaceHeight(_a.x, _a.z) + 1.2);
    _b.set(S.x + (h.position.x - S.x) * 0.5 + fx * 1.6 + ux * 0.6, w.home.y + 0.9 + (h.position.y - w.home.y) * 0.5, S.z + (h.position.z - S.z) * 0.5 + fz * 1.6 + uz * 0.6);
    smooth(cam, w.cam, _a, _b, dt, 3.4);
    const R = 5, right = -H.side * -1 * H.b; // (the slope on its right: up the slope is right)
    w.sight.show({ dot: [right / R, H.a / R], heli: null, on: Math.abs(H.a) < RESCUE.a && Math.abs(H.b) < RESCUE.b, wind: -(RESCUE.wind[H.stage].from - H.heading) });
    w.bar.show({ label: H.on ? 'Weight on the skid: [Q] more, [Space] less' : H.y > 0.05 ? msg('Skid {n} m over the snow', 'Kufe {n} m über dem Schnee', { n: H.y.toFixed(1) }) : 'Down until the skid stands', band: RESCUE.band, at: H.on ? H.p : 0, done: H.done / H.need });
  },
  people(run, dt, near, ctx) {
    const w = run.rr, g = run.state.game, H = g.hold, { doctor, hurt } = w, gr = w.gr, S = spotOf(g), home = w.home, h = run.hooks.controllerManager.entities.helicopter;
    for (const p of w.parties) p.who.forEach((f, k) => {
      f.shown = near;
      if (!f.shown) return;
      const yaw = facing(f, ctx), y = gr(null, f.x, f.z), c = Math.cos(yaw), s = Math.sin(yaw), q = f.rig.s;
      f.step(dt, f.x, f.z, yaw, gr);
      if (p.sign === 'yes' && g.stage < 2) for (const i of [0, 1]) { const m = i ? -1 : 1; f.reach(i, _a.set(f.x + c * 0.5 * m * q, y + 2.02 * q + 0.02 * Math.sin(w.t * 3), f.z - s * 0.5 * m * q), _b.set(c * m, -0.2, -s * m), 1); }
      else if (p.sign === 'no') { f.reach(0, _a.set(f.x + c * 0.5 * q, y + 2.0 * q, f.z - s * 0.5 * q), _b.set(c, -0.2, -s), 1); f.reach(1, _a.set(f.x - c * 0.56 * q, y + 0.82 * q, f.z + s * 0.56 * q), _b.set(-c, -0.2, s), 1); }
      else if (p.sign === 'hello') f.reach(1, waveTarget(_a, f, y, w.t + k * 0.7), waveElbow(_b, f), 1);
      else if (p.sign === 'photo') { f.reach(1, _a.set(f.x + s * 0.34 - c * 0.08, y + 1.52 * q, f.z + c * 0.34 + s * 0.08), _b.set(-c, -0.8, s), 1); if (!k) f.reach(0, _a.set(f.x + s * 0.34 + c * 0.1, y + 1.5 * q, f.z + c * 0.34 - s * 0.1), _b.set(c, -0.8, -s), 1); }
      f.look(dt, _c.set(ctx.x, ctx.y + 1, ctx.z), 0.8);
    });
    for (const f of w.idle) f.shown = false;
    // the doctor: out of the door over the skid, up to the patient; and back again with the patient ahead
    const k = H ? clamp(H.done / H.need, 0, 1) : 0, up = S.fall + Math.PI, lie = w.lies[g.stage >= 3 ? 1 : 0], beside = g.stage >= 3 ? home.at(-1.1, 1.95) : home.at(-2.6, 1.75), door = (out, y = 0.72) => out.set(H?.side < 0 ? 0.75 : -0.75, y, 0.25).applyMatrix4(h.tiltPivot.matrixWorld);
    hurt.shown = near && g.stage < 4; doctor.shown = near && (g.stage === 2 || g.stage === 3 || (!!H && k > 0.02));
    if (hurt.shown) {
      const y = surfaceHeight(lie.x, lie.z), m = H?.stage === 1 ? clamp((k - 0.12) / 0.5, 0, 1) : 0;
      if (m > 0) { door(_c, 0.75); const e = m * m * (3 - 2 * m); _q.slerpQuaternions(groundFrame(lie.x, lie.z, w.lieYaw, gr, 0.9, _q2).clone(), _q.setFromAxisAngle(UP, H.heading + (H.side < 0 ? -1 : 1) * Math.PI / 2), e); hurt.strike(POSES.bed, lerp(lie.x, _c.x, e), lerp(y + 0.05, _c.y, e) + Math.sin(e * Math.PI) * 0.35, lerp(lie.z, _c.z, e), _q); hurt.shown = m < 0.99; }
      else lay(hurt, dt, lie, w.lieYaw, y + 0.03, gr, 0.95, g.stage >= 3 ? POSES.bed : POSES.lie);
    }
    if (doctor.shown) {
      const tend = () => tendAt(doctor, dt, beside, facing(beside, lie), gr);
      if (!H) tend();
      else if (H.stage === 0) { // out: down from the door, then a few steps along
        door(_c, 0.5); const e = clamp(k / 0.55, 0, 1), mark = home.at(0.2, 0.6);
        if (e < 1) { const y = surfaceHeight(mark.x, mark.z), s = e * e * (3 - 2 * e); doctor.strike(POSES.kneel, lerp(_c.x, mark.x, s), lerp(_c.y - 0.1, y, s), lerp(_c.z, mark.z, s), _q2.setFromAxisAngle(UP, up)); doctor.x = mark.x; doctor.z = mark.z; w.fresh = true; }
        else { if (w.fresh) { w.fresh = false; doctor.place(mark.x, mark.z, facing(mark, beside), gr); } doctor.walk(dt, beside.x, beside.z, 1.4, facing(beside, lie), gr); }
      } else if (k < 0.62) { // she guides the bag from its head
        const a = home.at(-1.15, 1.5), m = clamp((k - 0.05) / 0.3, 0, 1), x = lerp(beside.x, a.x, m), z = lerp(beside.z, a.z, m); doctor.step(dt, x, z, up + Math.PI, gr); doctor.strike(POSES.stoop, x, gr(null, x, z), z, _q2.setFromAxisAngle(UP, up + Math.PI));
      } else { door(_c, 0.5); const a = home.at(-1.15, 1.5), e = clamp((k - 0.62) / 0.34, 0, 1), y = surfaceHeight(a.x, a.z); doctor.shown = e < 0.98; doctor.strike(POSES.kneel, lerp(a.x, _c.x, e), lerp(y, _c.y, e) + 0.25 * Math.sin(e * Math.PI), lerp(a.z, _c.z, e), _q2.setFromAxisAngle(UP, up + Math.PI)); }
    }
    w.cast.flush();
  },
  /** Snow whirling where the air is rough: behind the crest, and in the columns over the town's side */
  rough(run, dt, cam, g) {
    const w = run.rr;
    w.roughT = (w.roughT || 0) + dt * 105 * FX_SHARE;
    const y0 = clamp(cam.position.y, 0, 1100);
    const list = ROUGH.filter((c) => { const d = Math.hypot(cam.position.x - c.x, cam.position.z - c.z); return d < 1300 && y0 < c.top - 1558 + 160; }).sort((a, b) => Math.hypot(cam.position.x - a.x, cam.position.z - a.z) - Math.hypot(cam.position.x - b.x, cam.position.z - b.z)).slice(0, 3);
    // (and a sign on the nearest ahead, while the patient is aboard)
    const warn = live(run) && g.stage >= 4 ? list.filter((c) => { _a.set(c.x, cam.position.y, c.z).project(cam); return _a.z < 1 && Math.abs(_a.x) < 1; }) : [];
    for (const i of [0, 1]) { const c = warn[i]; w.badges.show(`r${i}`, cam, c ? { x: c.x, y: Math.min(c.top - 1558, cam.position.y + 30), z: c.z } : null, { text: 'Rough air', tone: 'warn' }); }
    if (!list.length) { w.roughT = 0; return; }
    while (w.roughT >= 1) {
      w.roughT--;
      const c = list[Math.floor(Math.random() * list.length)], a = Math.random() * 6.283, r = c.r * (0.25 + 0.6 * Math.sqrt(Math.random())), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, floor = surfaceHeight(x, z), top = Math.min(c.top - 1558, Math.max(floor + 60, y0 + 70)), y = lerp(Math.max(floor + 5, y0 - 90), top, Math.random()), v = 13 + Math.random() * 10;
      puff(w.air, { x, y, z, vx: -Math.sin(a) * v, vy: (Math.random() - 0.35) * 6, vz: Math.cos(a) * v, drag: 0.1, life: 2.8 + Math.random() * 2, size0: 26, size1: 82, alpha: 0.24, tone: g.stage >= 4 ? 1 : 0.97 });
    }
  }
};

export const REGA_FEATURES = { regaLawine, regaRescue };
