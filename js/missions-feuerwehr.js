import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { VEHICLES, createToast, lump, particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, ParticleBatch, SlideSound } from './missions-fx.js';
import { BONES as B, Cast, OUTFITS, boxOf, fewer, neckRing, part, shell, waveElbow, waveTarget } from './mission-people.js';
import { AMBULANCE_FEATURES } from './missions-ambulance.js';
import { buildFireEngine } from './fire-engine.js';
import { chosenFigure } from './player-figure.js';
import { Hose, closeRoad, coneRows } from './missions-blaulicht.js';
import { BARN, CLOSED, DOOR, FACES, FIRE, HYDRANT, SAFE, arrive, doorHeat, doorOpen, fireCells, heatSum, jetReach, keepOut, onFace, parkEngine, rayHit, stepKnock, stepScene } from './missions-data-feuerwehr.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-feuerwehr.js
// The runtime of the fire brigade's call (js/missions-data-feuerwehr.js has the rules). Two halves under one feature:
//   the drive   the engine (js/fire-engine.js) on the player's car, K its blue lamps and siren; the traffic makes way as it
//               does for the ambulance (js/missions-ambulance.js, whose rules are used here)
//   the scene   the player in his own figure in turnout gear, both hands on the nozzle, walked by the game's own rules; the
//               pointer (a drag of the finger, the right stick) moves the aim over the barn, a little help draws it to the
//               flames. The flames are one instanced draw of additive billboards out of a small atlas, the smoke and the
//               splashes the missions' particles, the jet a ribbon along its arc; scorch marks and glow lie on the walls.
//               No light of its own: the glow is painted on.
// Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v) => (v === true ? 1 : +v || 0);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3();
const CELLS = fireCells(), LIT = 0.6; // (the particles are not lit: by dusk they are this bright)

VEHICLES.fireEngine = buildFireEngine;

// --- The people -------------------------------------------------------------------------------------------------------------
const rim = (a) => 1.72 - 0.3 * Math.max(0, Math.sin(a)) ** 1.5 + 0.45 * Math.max(0, -Math.sin(a) + 0.35) ** 0.8;
const turnout = (shellHex) => ({
  top: 0x20242e, hem: 0.8, puff: 0.03, legs: 0x20242e, hands: 0x2b2d31, shoes: 0x14151a, glow: 0.05, band: 0xe6f03a, bands: [1.19, 1.25, 0.88, 0.94], legBands: true,
  gear: (h) => [neckRing(h, 0x20242e, { y0: 1.45, y1: 1.56, wide: 0.02 }), part(shell(h, 0.045, rim), shellHex, B.HEAD), part(boxOf(0.03, 0.05, 0.25, 0, h.y + 0.13, h.z), 0xc8ccd0, B.HEAD), part(boxOf(0.2, 0.09, 0.02, 0, h.y + 0.06, h.z + 0.135, -0.35), 0x15181c, B.HEAD),
    part(boxOf(0.07, 0.12, 0.04, -0.12, 1.3, 0.16, -0.1), 0x15171b, B.CHEST), part(boxOf(0.34, 0.05, 0.3, 0, 0.99, 0), 0x15171b, B.PELVIS)]
});
OUTFITS.firefighter = turnout(0xe9ee3a);
OUTFITS.fireOfficer = turnout(0xf2f3f1);
OUTFITS.farmer = { top: 0x3f5f86, hem: 0.84, puff: 0.012, legs: 0x3f5f86, shoes: 0x2c3a2a, band: 0x8a2b2b, bands: [9, 9, 9, 9], gear: (h) => [neckRing(h, 0xa8362f, { y0: 1.44, y1: 1.52, wide: 0.012 })] };

function buildCalf() {
  const g = new THREE.Group(), fur = 0x8a5a34, dark = 0x4a2f1c, mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95 });
  const mesh = (list, parent = g) => { const m = new THREE.Mesh(mergeGeometries(list), mat); for (const q of list) q.dispose(); m.castShadow = true; parent.add(m); return m; };
  const cap = (r, l, hex, x, y, z, rx = 0, sx = 1) => painted(new THREE.CapsuleGeometry(r, l, 5, 12), hex).scale(sx, 1, 1).rotateX(rx).translate(x, y, z);
  mesh([cap(0.19, 0.5, fur, 0, 0.74, 0, Math.PI / 2, 0.86), cap(0.1, 0.24, fur, 0, 0.9, 0.42, -0.75), cap(0.095, 0.17, fur, 0, 1.07, 0.6, Math.PI / 2 + 0.35), painted(new THREE.SphereGeometry(0.075, 10, 8), 0xd9c3ad).translate(0, 1.0, 0.75),
    ...[-1, 1].flatMap((s) => [painted(new THREE.SphereGeometry(0.075, 8, 6), fur).scale(1.5, 0.35, 0.7).translate(s * 0.16, 1.1, 0.5), painted(new THREE.SphereGeometry(0.017, 6, 5), 0x111111).translate(s * 0.078, 1.1, 0.64)]), cap(0.018, 0.34, dark, 0, 0.62, -0.42, 0.12)]);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x * 0.1, 0.66, z * 0.27); mesh([cap(0.045, 0.5, fur, 0, -0.3, 0), painted(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 8), dark).translate(0, -0.62, 0)], l); g.add(l); return l; });
  g.name = 'Calf';
  return { group: g, legs, x: 0, z: 0, yaw: 0, phase: 0 };
}

// --- The flames ----------------------------------------------------------------------------------------------------------------
const FRAMES = 4;
/** Four flames side by side: tongues of overlapping glows, white-yellow at the foot, orange, red at the tips */
function flameTexture() {
  const W = 128, H = 192, c = document.createElement('canvas');
  c.width = W * FRAMES; c.height = H;
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  let seed = 3;
  const rnd = () => hash(seed++);
  for (let f = 0; f < FRAMES; f++) {
    g.save(); g.beginPath(); g.rect(f * W, 0, W, H); g.clip();
    const lean = (rnd() - 0.5) * 26;
    for (let i = 0; i < 74; i++) {
      const k = rnd() ** 0.8, y = H - 14 - k * (H - 46), wide = (1 - k) ** 0.75 * 34 + 4, x = f * W + W / 2 + lean * k * k + Math.sin(k * 6 + f * 1.9) * 9 * k + (rnd() - 0.5) * wide * 1.5, r = (1 - k * 0.72) * (13 + rnd() * 13);
      const a = 0.2 * (1 - k * 0.55), col = k < 0.3 ? `255,${200 + rnd() * 40},${110 + rnd() * 50}` : k < 0.62 ? `255,${125 + rnd() * 45},${28 + rnd() * 24}` : `232,${58 + rnd() * 32},12`;
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.5, `rgba(${col},${a * 0.5})`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, 1.5); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
class Flames {
  constructor(run, max) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.44, 0);
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); // (the frame, brightness, how orange, opacity)
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), a = attribute('aTint', 'vec4');
    this.map = flameTexture();
    const px = texture(this.map, vec2(uv().x.mul(0.96).add(0.02).add(a.x).div(FRAMES), uv().y));
    m.colorNode = vec4(px.rgb.mul(a.y), px.a.mul(a.w));
    this.mesh = new THREE.InstancedMesh(geo, m, max);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 980; this.mesh.count = 0; this.mesh.name = 'Flames';
    run.group.add(run.storage(this.mesh));
    run.cleanups.push(() => this.map.dispose());
  }
  begin(camera) { this.n = 0; this.yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]); }
  add(x, y, z, w, h, frame, bright, alpha, tilt = 0) {
    if (this.n >= this.max) return;
    _q.setFromAxisAngle(UP, this.yaw);
    if (tilt) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(0, 0, 1), tilt));
    this.mesh.setMatrixAt(this.n, _m.compose(_p.set(x, y, z), _q, _s.set(w, h, 1)));
    this.mesh.geometry.attributes.aTint.setXYZW(this.n++, frame, bright, 0, alpha);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.geometry.attributes.aTint.needsUpdate = true; }
}
/** Soft round spots lying on the barn's faces: the scorch (black), the glow (additive), one draw each */
function spots(run, colour, additive) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  for (const [k, a] of (additive ? [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.7, 0.09], [1, 0]] : [[0, 1], [0.45, 0.8], [0.75, 0.3], [1, 0]])) q.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(1, 1), n = CELLS.length + 6;
  geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2 }), col = new THREE.Color(colour);
  m.colorNode = vec4(col.r, col.g, col.b, texture(map, uv()).a.mul(attribute('aAlpha', 'float')));
  const mesh = new THREE.InstancedMesh(geo, m, n);
  mesh.frustumCulled = false; mesh.renderOrder = additive ? 970 : 960;
  run.group.add(run.storage(mesh)); run.cleanups.push(() => map.dispose());
  return { mesh, set(i, x, y, z, quat, w, h, a) { mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), quat, _s.set(w, h, 1))); geo.attributes.aAlpha.setX(i, a); }, done() { mesh.instanceMatrix.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true; } };
}
/** How a quad lies on each face (its normal outwards) */
const LIES = (() => {
  const out = {};
  for (const f of ['W', 'S']) out[f] = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(FACES[f].n.x, FACES[f].n.z));
  const a = onFace('R', 5, 1), b = onFace('R', 5, 3), up = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize(), side = new THREE.Vector3(FACES.S.ux, 0, FACES.S.uz);
  out.R = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, new THREE.Vector3().crossVectors(side, up)));
  return out;
})();

// --- The jet ---------------------------------------------------------------------------------------------------------------------
const SEG = 30;
class Jet {
  constructor(run) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 150; i++) { const x = 16 + (hash(i) - 0.5) * 22, y = hash(i + 400) * 128, l = 10 + hash(i + 800) * 34; g.fillStyle = `rgba(255,255,255,${0.1 + 0.3 * hash(i + 90) * (1 - Math.abs(x - 16) / 14)})`; g.fillRect(x, y, 1 + hash(i + 7) * 2.2, l); g.fillRect(x, y - 128, 1.6, l); }
    this.map = new THREE.CanvasTexture(c);
    this.map.wrapT = THREE.RepeatWrapping;
    const n = (SEG + 1) * 2, geo = new THREE.BufferGeometry(), idx = [];
    for (const [name, size] of [['position', 3], ['uv', 2], ['aAlpha', 1]]) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < SEG; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    geo.setIndex(idx);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    m.colorNode = vec4(0.68, 0.76, 0.86, texture(this.map, uv()).a.mul(0.9).add(0.2).mul(attribute('aAlpha', 'float')));
    this.mesh = new THREE.Mesh(geo, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 985; this.mesh.visible = false;
    run.group.add(this.mesh); run.cleanups.push(() => this.map.dispose());
    this.shift = 0; this.on = 0;
  }
  /** The point of the arc at the share k of the way */
  at(k, a, b, out) { const d = Math.hypot(b.x - a.x, b.z - a.z); return out.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + 4 * k * (1 - k) * d * 0.075, a.z + (b.z - a.z) * k); }
  draw(dt, on, a, b, eye, wide) {
    this.on = clamp(this.on + (on ? dt * 5 : -dt * 7), 0, 1);
    this.mesh.visible = this.on > 0.01;
    if (!this.mesh.visible) return;
    this.shift -= dt * 7;
    const g = this.mesh.geometry.attributes;
    for (let i = 0; i <= SEG; i++) {
      const k = i / SEG;
      this.at(k, a, b, _a); this.at(Math.min(1, k + 0.02), a, b, _b); if (i === SEG) { _b.copy(_a); this.at(k - 0.02, a, b, _a); _c.subVectors(_b, _a); _a.copy(_b); } else _c.subVectors(_b, _a);
      _c.cross(_v.subVectors(eye, _a)).normalize().multiplyScalar((0.045 + 0.34 * k ** 1.5) * wide);
      g.position.setXYZ(i * 2, _a.x + _c.x, _a.y + _c.y, _a.z + _c.z); g.position.setXYZ(i * 2 + 1, _a.x - _c.x, _a.y - _c.y, _a.z - _c.z);
      g.uv.setXY(i * 2, 0.08, k * 5 + this.shift); g.uv.setXY(i * 2 + 1, 0.92, k * 5 + this.shift);
      const al = (0.95 - 0.45 * k) * (k < this.on * 1.02 ? 1 : 0) * Math.min(1, this.on * 3);
      g.aAlpha.setX(i * 2, al); g.aAlpha.setX(i * 2 + 1, al);
    }
    for (const n of ['position', 'uv', 'aAlpha']) g[n].needsUpdate = true;
  }
}

const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, ...o });
function buildHydrant() {
  const red = 0xb9151a, m = new THREE.Mesh(mergeGeometries([
    painted(new THREE.CylinderGeometry(0.1, 0.12, 0.78, 14), red).translate(0, 0.39, 0), painted(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14), red).translate(0, 0.04, 0), painted(new THREE.CylinderGeometry(0.125, 0.125, 0.1, 14), red).translate(0, 0.79, 0),
    painted(new THREE.SphereGeometry(0.125, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xc9ced3).translate(0, 0.84, 0),
    ...[-1, 1].flatMap((s) => [painted(new THREE.CylinderGeometry(0.052, 0.052, 0.13, 12), 0xc9ced3).rotateZ(Math.PI / 2).translate(s * 0.15, 0.6, 0), painted(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 12), 0x8d949b).rotateZ(Math.PI / 2).translate(s * 0.225, 0.6, 0)])
  ]), vertexMat());
  m.castShadow = true; m.name = 'Hydrant';
  return m;
}
function buildNozzle() {
  const m = new THREE.Mesh(mergeGeometries([
    painted(new THREE.CylinderGeometry(0.03, 0.036, 0.3, 10), 0x1a1c1f).rotateX(Math.PI / 2).translate(0, 0, 0.02), painted(new THREE.CylinderGeometry(0.055, 0.04, 0.11, 12), 0xd22a1c).rotateX(Math.PI / 2).translate(0, 0, 0.21),
    painted(new THREE.BoxGeometry(0.035, 0.13, 0.045), 0x1a1c1f).rotateX(0.25).translate(0, -0.09, -0.06), painted(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), 0xd22a1c).rotateY(Math.PI / 2).translate(0, 0.03, 0.03)
  ]), vertexMat());
  m.castShadow = true; m.name = 'Nozzle';
  return m;
}

// --- The display -------------------------------------------------------------------------------------------------------------------
const CSS = `
.fwh { position: fixed; left: 50%; top: calc(max(12px, env(safe-area-inset-top)) + 66px); transform: translateX(-50%); z-index: 13; width: 340px; padding: 9px 14px 11px; pointer-events: none; font-variant-numeric: tabular-nums; }
.fwh-row { display: flex; align-items: center; gap: 9px; margin-top: 6px; font-size: 11px; font-weight: 600; } .fwh-row:first-child { margin-top: 0; } .fwh-row[hidden] { display: none; }
.fwh-row > b { width: 74px; font-weight: 600; opacity: 0.78; } .fwh-row > small { width: 34px; text-align: right; font-size: 11px; }
.fwh-bar { position: relative; flex: 1; height: 9px; border-radius: 5px; background: rgba(255, 255, 255, 0.13); overflow: hidden; } .fwh-bar > span { position: absolute; inset: 0; transform-origin: left; border-radius: inherit; background: var(--c, #fff); }
.fwh-bar.is-low > span { animation: fwh-blink 0.6s ease-in-out infinite alternate; } @keyframes fwh-blink { to { opacity: 0.35; } }
.fwh-flash { position: absolute; left: 50%; top: calc(100% + 14px); transform: translateX(-50%); white-space: nowrap; font: 800 21px/1.1 system-ui, sans-serif; color: #fff; text-shadow: 0 2px 7px rgba(0, 0, 0, 0.85); opacity: 0; transition: opacity 0.2s; }
.fwh-flash.is-on { opacity: 1; } .fwh-flash.is-good { color: #8df0b4; } .fwh-flash.is-gold { color: #ffd45e; } .fwh-flash.is-bad { color: #ff9484; }
.fwh-aim { position: fixed; left: 0; top: 0; z-index: 12; width: 34px; height: 34px; margin: -17px 0 0 -17px; pointer-events: none; border: 2.5px solid #bfe3ff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(0, 0, 0, 0.35); }
.fwh-aim::after { content: ''; position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: currentColor; color: #bfe3ff; }
.fwh-aim.is-far { border-color: #ff7a6b; } .fwh-aim.is-far::after { color: #ff7a6b; } .fwh-aim.is-on { border-color: #ffd45e; } .fwh-aim[hidden] { display: none; }
.fwh-hot { position: fixed; inset: 0; z-index: 11; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, transparent 45%, rgba(255, 86, 20, 0.55) 100%); }
@media (max-width: 820px), (max-height: 520px) { .fwh { width: 236px; padding: 6px 10px 8px; } .fwh-row { margin-top: 4px; font-size: 10px; } .fwh-row > b { width: 58px; } .fwh-bar { height: 7px; } .fwh-flash { top: calc(100% + 8px); font-size: 16px; } }
@media (max-height: 480px) { .fwh { left: 52%; width: 214px; top: calc(max(20px, env(safe-area-inset-top)) + 46px); } }
@media (max-width: 820px) and (min-height: 481px) { .fwh { top: calc(max(12px, env(safe-area-inset-top)) + 150px); } }
`;
function buildHud(run) {
  if (!document.getElementById('fwh-css')) { const s = el('style', null, CSS); s.id = 'fwh-css'; document.head.append(s); }
  const root = el('div', 'panel fwh'), aim = el('div', 'fwh-aim'), hot = el('div', 'fwh-hot'), flash = el('div', 'fwh-flash');
  const row = (label, colour) => { const r = el('div', 'fwh-row'), b = el('b', null, t(label)), bar = el('div', 'fwh-bar'), fill = el('span'), n = el('small'); bar.style.setProperty('--c', colour); bar.append(fill); r.append(b, bar, n); root.append(r); return { r, b, bar, fill, n, label, shown: '' }; };
  const water = row('Tank', '#5fb4ff'), barn = row('Barn', '#4ade80'), air = row('Air in the stable', '#ffc83d');
  root.append(flash); document.body.append(root, aim, hot);
  root.hidden = aim.hidden = true;
  run.cleanups.push(() => { root.remove(); aim.remove(); hot.remove(); });
  let left = 0;
  const set = (o, f, low, text = `${Math.round(f * 100)}`) => { o.fill.style.transform = `scaleX(${clamp(f, 0, 1).toFixed(3)})`; o.bar.classList.toggle('is-low', low); if (o.shown !== text) { o.shown = text; o.n.textContent = text; } };
  return {
    root, aim, hot,
    flash(text, kind = '', s = 1.7) { flash.textContent = t(text); flash.className = `fwh-flash is-on ${kind}`; left = s; },
    update(dt, g) {
      const label = g.hydrant ? 'Hydrant' : 'Tank';
      if (water.label !== label) { water.label = label; water.b.textContent = t(label); }
      set(water, g.hydrant ? 1 : g.tank, !g.hydrant && g.tank < 0.3, g.hydrant ? '∞' : undefined); set(barn, g.barn / 100, g.barn < 35); set(air, g.air / 100, g.air < 40);
      air.r.hidden = g.person !== 'inside';
      hot.style.opacity = clamp((g.hot - 0.45) * 1.3, 0, 1).toFixed(2);
      if (left > 0 && (left -= dt) <= 0) flash.classList.remove('is-on');
    }
  };
}

// =====================================================================================================================
const fireBrigade = {
  setup(run) {
    const cm = run.hooks.controllerManager, ground = (_o, x, z) => groundHeight(x, z) + (roadside(x) ? 0.06 : 0);
    const w = run.fw = {
      ground, on: false, mouse: false, btn: { spray: false, hold: false }, key: { spray: false, hold: false }, ndc: { x: 0, y: 0.2 }, pointer: false, hit: new THREE.Vector3(...Object.values(onFace('S', 7.7, 3))), want: new THREE.Vector3(), cam: null, view: new THREE.PerspectiveCamera(), shake: new CameraShake(),
      water: new SlideSound(run.audio?.audio, 'edge'), roar: new SlideSound(run.audio?.audio, 'auger'), trail: [], smokeT: 0, splash: 0, flick: 0, t: 0, warn: 0, exit: null
    };
    run.blueLight = true;
    w.flames = new Flames(run, QUALITY.mobile ? 76 : 150);
    w.scorch = spots(run, 0x050404, false); w.glow = spots(run, 0xff5a12, true);
    w.jet = new Jet(run);
    w.smoke = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 130 : 300 }); w.smoke.mesh.renderOrder = 975;
    run.cleanups.push(() => w.smoke.dispose());
    w.hose = new Hose(run, 90, 0xc8a83a, 0.034); w.supply = new Hose(run, 60, 0x9b2a24, 0.05);
    w.hydrant = buildHydrant(); w.hydrant.position.set(HYDRANT.x, groundHeight(HYDRANT.x, HYDRANT.z), HYDRANT.z);
    w.nozzle = buildNozzle();
    // the stable's door, standing open: dark inside, the glow of the fire in it
    const door = onFace('S', 7.69, 1.3, 0.24);
    w.door = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.6), new THREE.MeshBasicMaterial({ color: 0x0b0604 }));
    w.door.position.set(door.x, door.y, door.z); w.door.quaternion.copy(LIES.S);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5fb4ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    w.ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.2, 40).rotateX(-Math.PI / 2), ringMat); w.ring.position.set(HYDRANT.x, groundHeight(HYDRANT.x, HYDRANT.z) + 0.12, HYDRANT.z); w.ring.renderOrder = 3;
    w.doorRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 40).rotateX(-Math.PI / 2), ringMat.clone()); w.doorRing.position.set(DOOR.x, groundHeight(DOOR.x, DOOR.z) + 0.12, DOOR.z); w.doorRing.renderOrder = 3;
    w.cones = coneRows(run, CLOSED.cones);
    w.calf = buildCalf();
    run.group.add(w.doorRing, w.hydrant, w.nozzle, w.door, w.ring, w.calf.group);
    // the crew: the player, the man at the pump, the one with the farmer
    const few = fewer(), cast = w.cast = new Cast(run, 4);
    w.me = cast.add({ model: chosenFigure(), outfit: 'firefighter', seed: 0.3 });
    w.pump = cast.add({ model: 'm02', outfit: 'fireOfficer', seed: 0.7, tall: 1.02 });
    w.mate = cast.add({ model: few ? 'm02' : 'm04', outfit: 'firefighter', seed: 0.45 });
    w.farmer = cast.add({ model: few ? 'm02' : 'f04', outfit: 'farmer', seed: 0.2, female: !few });
    w.hud = buildHud(run);
    w.toast = createToast(run);
    // the pointer: a mouse where it is, a drag of the finger and the pad's right stick by the camera's own turning
    const canvas = document.getElementById('canvas-container'), rect = () => canvas.getBoundingClientRect();
    run.listen(canvas, 'pointermove', (e) => { if (e.pointerType !== 'mouse' || !w.on) return; const r = rect(); w.ndc.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -0.95, 0.95); w.ndc.y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -0.7, 0.92); w.pointer = true; });
    run.listen(canvas, 'pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0 && w.on) w.mouse = true; });
    const up = () => { w.mouse = false; };
    run.listen(window, 'pointerup', up); run.listen(window, 'blur', () => { up(); w.key.spray = w.key.hold = w.btn.spray = w.btn.hold = false; });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.key.spray = false; if (e.code === 'KeyE') w.key.hold = false; }, { capture: true });
    run.actions([
      { id: 'blue', kind: 'toggle', label: 'Blue light', icon: 'i-beacon', keys: ['KeyK'], keyboard: false, pad: 'right', when: () => !w.on, state: () => !!run.blueLight, run: () => fireBrigade.key(run, { code: 'KeyK', repeat: false }) }
    ], { replace: false });
    run.cleanups.push(() => {
      cm.personDriver = null; cm.personPoser = null; parkEngine(null);
      cm.setEntityHidden?.('person', cm.activeMode !== 'person');
      const p = cm.entities.person;
      p.rig.placed = false; p.speed = 0; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person');
    });
  },
  reset(run) {
    const w = run.fw, cm = run.hooks.controllerManager;
    closeRoad(run, CLOSED, false); w.cones.visible = false;
    w.on = false; w.cam = null; w.exit = null; w.trail.length = 0; w.warn = 0; w.mouse = false; w.swapped = false;
    w.key.spray = w.key.hold = w.btn.spray = w.btn.hold = false;
    fireBrigade.release(run);
    run.blueLight = true;
    cm.personDriver = null; cm.personPoser = null; parkEngine(null);
    w.smoke.clear(); run.workParticles?.clear();
    w.hose.lay([]); w.supply.lay([]);
    w.hud.root.hidden = w.hud.aim.hidden = true; w.hud.hot.style.opacity = 0;
    const d = onFace('S', 7.3, 0, 0.55), c = onFace('S', 8.7, 0, 0.75), yaw = Math.atan2(FACES.S.n.x, FACES.S.n.z);
    w.farmer.place(d.x, d.z, yaw, w.ground); Object.assign(w.calf, { x: c.x, z: c.z, yaw });
    w.placed = false;
    run.hooks.actions?.notify();
  },
  teardown(run) { closeRoad(run, CLOSED, false); run.audio.siren(false); AMBULANCE_FEATURES.ambulance.releaseTraffic(run); run.hooks.cameraSystem.orbitYawOffset = 0; if (run.vehicle) run.vehicle.blue = false; },
  /** On foot: the walk, the water, what E does here; the game's own keys step aside */
  controls(run) {
    const w = run.fw;
    fireBrigade.release(run);
    w.offs = [run.hints([[['W', 'A', 'S', 'D'], 'walk'], [['Drag'], 'aim']]), run.actions([
      { id: 'fw-hold', kind: 'hold', primary: true, label: () => (nearDoor(run) ? 'Bring out' : 'Connect'), icon: 'i-hand', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'b', when: () => nearDoor(run) || nearHydrant(run), run: (on) => { w.btn.hold = on; } },
      { id: 'fw-spray', kind: 'hold', primary: true, label: 'Water', icon: 'i-fire', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { w.btn.spray = on; } }
    ], { replace: false })];
  },
  release(run) { for (const off of run.fw.offs || []) off?.(); run.fw.offs = null; },
  key(run, e) {
    const w = run.fw;
    if (run.phase === 'intro') return;
    if (e.code === 'KeyK' && !e.repeat && !w.on) { run.blueLight = !run.blueLight; return; }
    if (!w.on) return;
    if (e.code === 'Space') w.key.spray = true; else if (e.code === 'KeyE') w.key.hold = true; else if (e.code !== 'KeyF') return;
    e.preventDefault?.(); e.stopImmediatePropagation?.(); // (no jumping, no getting back into the engine)
  },
  update(run, ctx, dt, cm) {
    const w = run.fw, st = run.state, g = st.game, v = run.vehicle, car = cm.entities.car;
    const driving = live(run) && ctx.mode === 'car' && run.index === 0;
    st.blue = !!run.blueLight; v.blue = st.blue; v.work = !driving;
    run.audio.siren(driving && st.blue);
    if (driving) {
      const h = car.heading, sp = car.speed || 0;
      if (run.phase === 'running' && stepKnock(st, Math.sin(h) * sp + (car.vx || 0), Math.cos(h) * sp + (car.vz || 0), dt)) { w.toast.show(msg('Collision! −{n}', 'Kollision! −{n}', { n: 30 }), '#ff8f80', 1.8); run.audio?.thump?.(0.6); }
      else if (run.phase !== 'running') st.ride.has = false;
    }
    AMBULANCE_FEATURES.ambulance.traffic(run, car, dt, driving && st.blue);
    if (run.index > 0 && !w.on && live(run)) fireBrigade.getOut(run, cm, car);
    if (w.on) closeRoad(run, CLOSED, live(run) || run.phase === 'done');
    if (!w.on || run.phase !== 'running') return;
    if (cm.activeMode !== 'person') return;
    const inp = fireBrigade.read(run, cm, dt);
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepScene(g, Math.min(left, 1 / 60), inp);
    for (const e of g.events) fireBrigade.event(run, e);
    g.events.length = 0;
    fireBrigade.place(run);
    run.lastPos.copy(cm.entities.person.position);
    const near = nearDoor(run) ? 1 : nearHydrant(run) ? 2 : 0;
    if (near !== w.near) { w.near = near; run.hooks.actions?.notify(); }
  },
  /** Out of the engine: from here on the player is on foot with the nozzle */
  getOut(run, cm, car) {
    const w = run.fw, g = run.state.game;
    if (!w.swapped) { // (the mode first; the game sets the walker down beside the door in the next frame)
      w.swapped = true; car.speed = 0; car.vx = car.vz = 0;
      run.hooks.selectMode('person');
      return;
    }
    w.on = true; w.cones.visible = true;
    run.button('use', null); run.button('up', null);
    fireBrigade.controls(run);
    run.vehiclePanel({ mode: 'person', label: 'On the nozzle', speed: false, camera: false });
    const e = { x: car.position.x, z: car.position.z, heading: car.heading, halfW: 1.24, halfL: 3.8 };
    w.engine = e; parkEngine(e);
    arrive(g, run.state.driveS);
    const from = keepOut(DOOR.x - 4.6, DOOR.z + 10);
    g.x = from.x; g.z = from.z;
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => fireBrigade.place(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading; };
    // the pump behind, the crew
    const P = run.vehicle.pump, s = Math.sin(e.heading), c = Math.cos(e.heading), at = (x, z) => ({ x: e.x + c * x + s * z, z: e.z - s * x + c * z });
    const q = at(P.x, P.z), stand = at(-0.45, P.z - 0.75), wait = at(2.2, 2.4);
    w.pumpAt = { x: q.x, y: groundHeight(q.x, q.z) + P.y, z: q.z };
    w.pump.place(stand.x, stand.z, e.heading, w.ground); w.mate.place(wait.x, wait.z, Math.atan2(DOOR.x - wait.x, DOOR.z - wait.z), w.ground);
    w.me.place(g.x, g.z, 0, w.ground); w.mateHome = wait;
    w.trail = [w.pumpAt, { ...at(P.x + 0.5, P.z - 1.1) }, { ...at(P.x + 2.4, P.z - 0.6) }, { ...at(2.6, 0.5) }].map((o) => ({ x: o.x, y: o.y ?? groundHeight(o.x, o.z) + 0.05, z: o.z }));
    // the way of the supply hose from the hydrant to the pump, in loose bends
    const a = HYDRANT, n = 34; w.supplyWay = [];
    for (let i = 0; i <= n; i++) { const k = i / n, dx = q.x - a.x, dz = q.z - a.z, L = Math.hypot(dx, dz), b = Math.sin(k * 9.5) * 0.7 * Math.sin(k * Math.PI), x = a.x + dx * k - (dz / L) * b, z = a.z + dz * k + (dx / L) * b; w.supplyWay.push({ x, y: i === n ? w.pumpAt.y : i === 0 ? groundHeight(x, z) + 0.6 : groundHeight(x, z) + 0.06, z }); }
    w.hud.root.hidden = w.hud.aim.hidden = false;
    w.placed = true;
    run.hooks.cameraSystem.orbitYawOffset = 0; run.hooks.cameraSystem.orbitPitchOffset = 0;
    fireBrigade.place(run);
    run.lastPos.copy(cm.entities.person.position);
    w.hud.flash('Water on!', 'is-good', 1.6);
    run.hooks.actions?.notify();
  },
  place(run) {
    const g = run.state?.game, w = run.fw, p = run.hooks.controllerManager.entities.person;
    if (!g || !w.on) return;
    p.position.set(g.x, w.ground(null, g.x, g.z), g.z);
    p.heading = Math.atan2(w.hit.x - g.x, w.hit.z - g.z);
    p.speed = Math.hypot(g.vx, g.vz); p.verticalVel = 0;
  },
  /** The keys by the camera, the aim: the pointer's ray onto the barn, drawn to the flames near it */
  read(run, cm, dt) {
    // (the picture as it was last drawn: the game's own camera has been set again since)
    const w = run.fw, g = run.state.game, k = cm.keys, cam = w.view, cs = run.hooks.cameraSystem;
    const f = num(k.forward) - num(k.backward), r = num(k.right) - num(k.left), L = Math.max(1, Math.hypot(f, r)), a = w.cam ? w.cam.a : 0, sn = Math.sin(a) / L, c = Math.cos(a) / L;
    const inp = { x: f * sn - r * c, z: f * c + r * sn, spray: w.key.spray || w.btn.spray || w.mouse, hold: w.key.hold || w.btn.hold, hit: w.hit };
    // (a drag, the right stick: they turn the camera's offsets, which here move the aim)
    const yaw = cs.orbitYawOffset || 0, pitch = cs.orbitPitchOffset || 0;
    if (!w.mouse && Math.abs(yaw) + Math.abs(pitch) > 1e-4) { w.ndc.x = clamp(w.ndc.x - yaw * 1.5, -0.9, 0.9); w.ndc.y = clamp(w.ndc.y - pitch * 2.2, -0.6, 0.9); w.dragT = 1.2; }
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    w.dragT = Math.max(0, (w.dragT || 0) - dt);
    _a.set(w.ndc.x, w.ndc.y, 0.5).unproject(cam); _b.copy(cam.position); _d.subVectors(_a, _b).normalize();
    const h = rayHit(_b, _d);
    if (h) w.want.set(h.x, h.y, h.z); else w.want.copy(_b).addScaledVector(_d, 22);
    // the help: with a mouse a small pull, with nothing to aim by it picks the flames by itself
    const free = !w.pointer && w.dragT <= 0, reach = w.pointer ? 0.13 : free ? 1.3 : 0.3;
    let best = null, at = reach;
    const see = (x, y, z, gain) => { _c.set(x, y, z).project(cam); if (_c.z > 1 || Math.abs(_c.x) > 1 || Math.abs(_c.y) > 1) return; const d = Math.hypot((_c.x - w.ndc.x) * cam.aspect * 0.6, _c.y - w.ndc.y) - gain; if (d < at) { at = d; best = _v.set(x, y, z).clone(); } };
    for (const q of CELLS) { if (!facing(q, cam.position)) continue; const wave = g.waveT >= 0 && FIRE.waves[g.wave]?.cells.includes(q.i) && g.wet[q.i] < FIRE.holds; if (g.heat[q.i] > 0 || wave) see(q.x, q.y, q.z, free ? 0.25 * g.heat[q.i] + (q.door && g.person === 'inside' ? 0.35 : 0) + (w.locked === q.i ? 0.12 : 0) : 0); }
    if (g.nests) for (const n of g.nests) if (n.left > 0 && facing({ face: n.face || CELLS[n.i].face }, cam.position)) see(n.x, n.y, n.z, free ? 0.3 : 0);
    if (best) w.want.lerp(best, free ? 1 : 0.75);
    if (free && best) { _c.copy(best).project(cam); w.ndc.x += (_c.x - w.ndc.x) * Math.min(1, dt * 3); w.ndc.y += (_c.y - w.ndc.y) * Math.min(1, dt * 3); }
    w.hit.lerp(w.want, 1 - Math.exp(-9 * dt));
    return inp;
  },
  event(run, e) {
    const w = run.fw, H = w.hud, g = run.state.game;
    if (e.kind === 'hydrant') { H.flash('Hydrant connected: water without end', 'is-good', 2.2); run.audio?.thump?.(0.3); }
    else if (e.kind === 'empty') { if (!g.hydrant && !w.toldEmpty) { w.toldEmpty = true; H.flash('The tank is empty!', 'is-bad', 2); } }
    else if (e.kind === 'saved') { H.flash(msg('The farmer and the calf are out! +{n}', 'Bäuerin und Kalb sind draussen! +{n}', { n: Math.round(500 + e.air * 3) }), 'is-gold', 2.6); fireBrigade.lead(run, false); }
    else if (e.kind === 'crew') { H.flash('The crew with breathing apparatus fetches the farmer', 'is-bad', 2.8); fireBrigade.lead(run, true); }
    else if (e.kind === 'crackle') { w.warn = FIRE.warnS; H.flash(e.cells.includes(1) ? 'It crackles in the gable!' : 'It crackles under the roof!', 'is-bad', 2.2); run.audio?.rumble?.(30, { seconds: 2, severity: 0.25 }); }
    else if (e.kind === 'flare') { w.warn = 0; const held = e.held === e.cells.length; H.flash(held ? 'The wet boards hold!' : 'It breaks out!', held ? 'is-gold' : 'is-bad', 1.8); if (!held) { run.audio?.thump?.(0.9); w.shake.kick(0.02, { seconds: 0.6 }); for (const i of e.cells) if (g.heat[i] > 0) fireBrigade.burst(run, CELLS[i]); } }
    else if (e.kind === 'hot') H.flash('Too hot! Step back', 'is-bad', 1);
    else if (e.kind === 'flamesOut') H.flash('Flames out! Now the embers', 'is-gold', 2.4);
    else if (e.kind === 'nest') H.flash(e.left ? 'Embers out' : 'All embers out!', 'is-good', 1.2);
    else if (e.kind === 'again') H.flash('The embers have caught again!', 'is-bad', 2);
    else if (e.kind === 'done') { H.flash('Fire out!', 'is-gold', 3); w.party = true; }
    else if (e.kind === 'lost') { run.audio?.rumble?.(20, { seconds: 3, severity: 1 }); w.shake.kick(0.05, { seconds: 1.2 }); for (const c of CELLS) fireBrigade.burst(run, c); }
  },
  /** A place breaking out: a ball of fire and sparks */
  burst(run, c) {
    const pb = particles(run);
    for (let i = 0; i < 9 * FX_SHARE; i++) { const a = Math.random() * 6.3, n = c.face === 'R' ? { x: 0, z: 1 } : FACES[c.face].n; pb.spawn({ x: c.x, y: c.y, z: c.z, vx: n.x * 3 + Math.cos(a) * 1.6, vy: 1.5 + Math.random() * 3.5, vz: n.z * 3 + Math.sin(a) * 1.6, gravity: 3, drag: 1.2, life: 0.8 + Math.random() * 0.9, size0: 0.12, size1: 0.04, alpha: 1, r: 2.6, g: 1.2, b: 0.35, kind: 'lump' }); }
  },
  /** The farmer and her calf to safety, by themselves or fetched by the crew */
  lead(run, fetched) { const w = run.fw; w.exit = { fetched, step: fetched ? 0 : 1, way: [DOOR, { x: DOOR.x - 1.5, z: DOOR.z + 4.5 }, { x: SAFE.x, z: SAFE.z }], i: 0 }; },

  after(run, ctx, dt) {
    const w = run.fw, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    w.toast.update(dt);
    const cam = ctx.camera, on = w.on;
    if (on) fireBrigade.camera(run, cam, dt);
    fireBrigade.fire(run, cam, dt);
    fireBrigade.people(run, dt, cam);
    if (on) { w.hud.update(dt, g); fireBrigade.cursor(run, cam); }
    w.shake.apply(cam, dt);
    w.smoke.update(dt, cam); run.workParticles?.update(dt, cam);
  },
  camera(run, cam, dt) {
    const w = run.fw, g = run.state.game, mid = { x: -1102.5, z: 1750.5 };
    // (looking at the wall one stands before: past the barn's middle along it)
    const south = clamp((g.z - 1754.5) / 5, 0, 1), fx = mid.x + (g.x - mid.x) * 0.62 * south, fz = mid.z + (g.z - mid.z) * 0.45 * (1 - south);
    const want = Math.atan2(fx - g.x, fz - g.z), first = !w.cam, C = w.cam || (w.cam = { a: want, x: g.x, z: g.z });
    let da = want - C.a; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    const k = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
    C.a += da * k(2.2); C.x += (g.x - C.x) * k(8); C.z += (g.z - C.z) * k(8);
    const s = Math.sin(C.a), c = Math.cos(C.a), y = w.ground(null, C.x, C.z), side = 0.75;
    cam.position.set(C.x - s * 4.6 - c * side, y + 2.55, C.z - c * 4.6 + s * side);
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 1.4);
    // (the engine behind him: over its roof)
    let over = 0;
    for (const q of [0.35, 0.6, 0.85, 1, 1.15]) { const x = C.x + (cam.position.x - C.x) * q - w.engine.x, z = C.z + (cam.position.z - C.z) * q - w.engine.z, h = w.engine.heading; if (Math.abs(x * Math.sin(h) + z * Math.cos(h)) < 4.3 && Math.abs(x * Math.cos(h) - z * Math.sin(h)) < 1.75) over = 1; }
    C.over = (C.over || 0) + (over - (C.over || 0)) * k(5);
    cam.position.y += 1.9 * C.over;
    cam.lookAt(C.x + s * 8 - c * side, y + 4.1 - 2.6 * C.over, C.z + c * 8 + s * side);
    cam.updateMatrixWorld();
    w.view.position.copy(cam.position); w.view.quaternion.copy(cam.quaternion); w.view.aspect = cam.aspect;
    w.view.updateMatrixWorld(); w.view.matrixWorldInverse.copy(w.view.matrixWorld).invert(); w.view.projectionMatrix.copy(cam.projectionMatrix); w.view.projectionMatrixInverse.copy(cam.projectionMatrixInverse); w.view.coordinateSystem = cam.coordinateSystem;
  },
  cursor(run, cam) {
    const w = run.fw, g = run.state.game, a = w.hud.aim, show = live(run);
    a.hidden = !show;
    if (!show) return;
    _c.copy(w.hit).project(cam);
    a.style.transform = `translate(${(((_c.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - _c.y) / 2) * innerHeight).toFixed(1)}px)`;
    const far = Math.hypot(w.hit.x - g.x, w.hit.z - g.z) > jetReach(g);
    a.classList.toggle('is-far', far); a.classList.toggle('is-on', !far && CELLS.some((c) => g.heat[c.i] > 0 && Math.hypot(c.x - w.hit.x, c.y - w.hit.y, c.z - w.hit.z) < 1.3));
  },
  /** The flames, the glow and the scorch on the walls, the smoke, the jet with its splash and steam */
  fire(run, cam, dt) {
    const w = run.fw, g = run.state.game, F = w.flames, far = cam.position.distanceTo(_a.set(BARN.sw[0], BARN.ground, BARN.sw[1])), per = QUALITY.mobile ? 4 : 8;
    // (on the way there: what burns when one arrives, seen from afar)
    const heat = g.started ? g.heat : CELLS.map((c) => (far < 420 ? FIRE.first[c.i] || 0 : 0));
    F.begin(cam);
    const still = run.phase === 'done' || run.phase === 'failed', wave = g.waveT >= 0 ? FIRE.waves[g.wave]?.cells : null;
    let total = 0;
    CELLS.forEach((c, n) => {
      const h = heat[c.i], burnt = g.started ? g.burnt[c.i] : 0.25 * (h > 0), flick = 0.75 + 0.25 * Math.sin(w.t * 11 + n * 2.3) * Math.sin(w.t * 7.1 + n), roof = c.face === 'R', N = roof ? null : FACES[c.face].n;
      total += h;
      const warn = wave?.includes(c.i) && g.wet[c.i] < FIRE.holds ? 0.35 + 0.3 * Math.sin(w.t * 14) : 0;
      const o = roof ? onFace('R', c.u, c.v, 0.1) : onFace(c.face, c.u, c.v, 0.16);
      w.scorch.set(n, o.x, o.y, o.z, LIES[c.face], 1.6 + 3.2 * burnt, 1.8 + 3.8 * burnt, clamp(burnt * 1.5, 0, 0.92));
      w.glow.set(n, o.x + (N ? N.x * 0.03 : 0), o.y + (roof ? 0.03 : 0), o.z + (N ? N.z * 0.03 : 0), LIES[c.face], 3.8 + 3.2 * h, 4.2 + 3.4 * h, clamp(h * 0.34 * flick + warn, 0, 0.8));
      if (h <= 0.01 || !facing(c, cam.position)) return;
      // (a billboard stands in the wall where one looks along it: narrower there, and drawn a little towards the eye)
      const ex = cam.position.x - c.x, ez = cam.position.z - c.z, el2 = Math.hypot(ex, ez) || 1, face = roof ? 1 : clamp(Math.abs(ex * N.x + ez * N.z) / el2, 0, 1), slim = 0.42 + 0.58 * face, out = 0.35 + 0.75 * (1 - face);
      for (let i = 0; i < per; i++) {
        const id = n * 7 + i, sp = 0.5 + 0.5 * hash(id), ph = (w.t * (0.75 + 0.5 * hash(id + 50)) + hash(id + 9)) % 1, sway = Math.sin(w.t * 3.1 + id) * 0.12, big = 0.35 + 0.85 * h;
        const u = (hash(id + 20) - 0.5) * 2.9 * (0.45 + 0.55 * h), up = (hash(id + 33) - 0.4) * 1.9 * h, q = roof ? onFace('R', c.u + u, clamp(c.v + up, 0.3, 5), 0.05) : onFace(c.face, c.u + u, c.v + up - 0.4, 0.28 + 0.25 * hash(id + 4));
        F.add(q.x + (ex / el2) * out, q.y + ph * 0.5 * big, q.z + (ez / el2) * out, (1.5 + 1.3 * sp) * big * slim * (hash(id + 71 + Math.floor(w.t * 3 + id)) > 0.5 ? 1 : -1), (2.0 + 2.2 * sp) * big * (0.85 + 0.3 * flick), Math.floor(hash(id + Math.floor(w.t * (5 + 3 * sp) + id * 0.37)) * FRAMES), 0.95, clamp(Math.sin(ph * Math.PI) * 1.4, 0, 1) * (0.4 + 0.4 * h), sway);
      }
    });
    // the embers behind the boards
    for (let i = 0; i < 6; i++) { const n = g.nests?.[i], k = n && n.left > 0 ? n.left / FIRE.nestS : 0, f = n ? CELLS[n.i].face : 'S'; if (n) w.glow.set(CELLS.length + i, n.x + (FACES[f]?.n.x || 0) * 0.12, n.y + 0.06, n.z + (FACES[f]?.n.z || 0) * 0.12, LIES[f], 1.5, 1.5, k ? (0.65 + 0.35 * Math.sin(w.t * 5 + i * 2)) * (0.4 + 0.6 * k) : 0); else w.glow.set(CELLS.length + i, 0, -500, 0, LIES.S, 0.01, 0.01, 0); w.scorch.set(CELLS.length + i, 0, -500, 0, LIES.S, 0.01, 0.01, 0); }
    F.end(); w.scorch.done(); w.glow.done();
    w.door.material.color.setRGB(0.012 + 0.16 * doorHeat(g) * (0.8 + 0.2 * Math.sin(w.t * 9)), 0.008 + 0.035 * doorHeat(g), 0.006);
    // smoke: thick and dark off the flames, light where the water has been, a wisp off each ember
    if ((g.started || far < 420) && !(still && run.phase === 'done')) {
      w.smokeT += (2.5 + 2.6 * total) * FX_SHARE * dt;
      while (w.smokeT >= 1) {
        w.smokeT--;
        const lit = CELLS.filter((c) => heat[c.i] > 0.05), wet = CELLS.filter((c) => g.burnt[c.i] > 0.15 && heat[c.i] <= 0), hot = lit.length && Math.random() < 0.8, c = hot ? lit[Math.floor(Math.random() * lit.length)] : (wave ? CELLS[wave[Math.floor(Math.random() * wave.length)]] : g.nests?.find((n) => n.left > 0 && Math.random() < 0.6) || wet[Math.floor(Math.random() * wet.length)]);
        if (!c) break;
        const k = hot ? 0.05 + 0.06 * Math.random() : 0.3 + 0.12 * Math.random(), sz = hot ? 1 : 0.5;
        w.smoke.spawn({ x: c.x + (Math.random() - 0.5) * 1.6, y: c.y + (hot ? 1.2 : 0.2), z: c.z + (Math.random() - 0.5) * 0.8 + 0.3, vx: 0.9 + Math.random() * 0.7, vy: (hot ? 2.6 : 1.1) + Math.random() * 1.2, vz: -0.3 + Math.random() * 0.5, drag: 0.12, life: (hot ? 5 : 3) + Math.random() * 2.5, size0: 1.1 * sz, size1: (6 + 4 * Math.random()) * sz, alpha: hot ? 0.5 : 0.3, r: k * 1.1, g: k, b: k, kind: 'smoke' });
      }
      if (total > 1 && Math.random() < dt * 9 * FX_SHARE) { const l = CELLS.filter((c) => heat[c.i] > 0.3), c = l[Math.floor(Math.random() * l.length)]; if (c) particles(run).spawn({ x: c.x, y: c.y + 1, z: c.z, vx: 0.8 + Math.random(), vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.4) * 1.5, gravity: 0.4, drag: 0.3, life: 1.4 + Math.random() * 1.4, size0: 0.07, size1: 0.03, alpha: 1, r: 2.8, g: 1.3, b: 0.4, kind: 'flash' }); }
    }
    w.roar.set(g.started && live(run) ? clamp(heatSum(g) / 9, 0, 0.55) : 0, 0.7 + 0.1 * Math.sin(w.t * 3));
    // the jet
    const spray = g.spraying && live(run);
    if (w.on) {
      const N = _d.copy(w.nozzle.position), end = _p.copy(w.hit), R = jetReach(g), dx = end.x - g.x, dz = end.z - g.z, D = Math.hypot(dx, dz);
      if (D > R) end.set(g.x + (dx / D) * R, BARN.ground + 0.2, g.z + (dz / D) * R);
      const E = (w.end ||= new THREE.Vector3()).copy(end), M = (w.mouth ||= new THREE.Vector3()).copy(N);
      w.jet.draw(dt, spray, M, E, cam.position, g.hydrant ? 1.35 : 1);
      w.water.set(spray ? 0.75 : 0, 0.62);
      if (spray) {
        const pb = particles(run), hot = CELLS.some((c) => g.heat[c.i] > 0 && Math.hypot(c.x - E.x, c.y - E.y, c.z - E.z) < 1.8);
        w.splash += (g.hydrant ? 62 : 44) * FX_SHARE * dt;
        while (w.splash >= 1) {
          w.splash--;
          const a = Math.random() * 6.3, sp = 0.8 + Math.random() * 2.4, back = Math.atan2(M.x - E.x, M.z - E.z);
          if (hot && Math.random() < 0.45) w.smoke.spawn({ x: E.x, y: E.y, z: E.z, vx: Math.sin(back) * 1.2 + 0.6, vy: 2 + Math.random() * 1.6, vz: Math.cos(back) * 1.2, drag: 0.4, life: 1.6 + Math.random(), size0: 0.7, size1: 3.4, alpha: 0.4, r: 0.62, g: 0.64, b: 0.68, kind: 'smoke' });
          else pb.spawn({ x: E.x, y: E.y, z: E.z, vx: Math.sin(back) * 1.6 + Math.cos(a) * sp, vy: 0.4 + Math.random() * 2.4, vz: Math.cos(back) * 1.6 + Math.sin(a) * sp, gravity: 9, drag: 0.6, life: 0.55 + Math.random() * 0.3, size0: 0.14, size1: 0.6, alpha: 0.5, r: 0.8 * LIT + 0.2, g: 0.9 * LIT + 0.22, b: LIT + 0.3, kind: 'lump' });
          if (Math.random() < 0.3) { w.jet.at(0.3 + 0.6 * Math.random(), M, E, _a); lump(pb, _a, { x: _a.x + (E.x - M.x) * 0.12, y: BARN.ground + 0.2, z: _a.z + (E.z - M.z) * 0.12 }, 0.7, { size: 0.08, grow: 0.2, alpha: 0.35, r: 0.7, g: 0.8, bl: 0.95 }); }
        }
      }
    }
  },
  /** The nozzleman, the pump, the farmer and the calf; the hoses */
  people(run, dt, cam) {
    const w = run.fw, g = run.state.game, { me, pump, mate, farmer, calf } = w, on = w.on, seen = on || cam.position.distanceTo(_a.set(DOOR.x, BARN.ground, DOOR.z)) < 160;
    me.shown = pump.shown = mate.shown = on; w.nozzle.visible = on;
    farmer.shown = seen; calf.group.visible = seen;
    w.ring.visible = on && !g.hydrant && live(run); if (w.ring.visible) { w.ring.scale.setScalar(1 + 0.08 * Math.sin(w.t * 4)); w.ring.material.opacity = 0.5 + 0.4 * (g.hydrantT / FIRE.hydrantS) + 0.15 * Math.sin(w.t * 4); }
    w.doorRing.visible = on && g.person === 'inside' && live(run); if (w.doorRing.visible) { w.doorRing.material.color.setHex(doorOpen(g) ? 0x4ade80 : 0xff5a3a); w.doorRing.material.opacity = 0.55 + 0.25 * Math.sin(w.t * 4) + 0.2 * (g.fetchT / FIRE.fetchS); }
    if (on) {
      const yaw = Math.atan2(w.hit.x - g.x, w.hit.z - g.z), y = w.ground(null, g.x, g.z), s = me.rig.s, busy = (nearHydrant(run) || nearDoor(run)) && (w.key.hold || w.btn.hold);
      w.face = w.face === undefined ? yaw : w.face + (((yaw - w.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 9);
      me.step(dt, g.x, g.z, w.face, w.ground);
      const fx = Math.sin(w.face), fz = Math.cos(w.face), lx = fz, lz = -fx, rise = clamp((w.hit.y - y - 1.2) / Math.max(4, Math.hypot(w.hit.x - g.x, w.hit.z - g.z)), -0.3, 0.9), kick = g.spraying ? Math.sin(w.t * 43) * 0.006 : 0;
      // the nozzle at the right hip, pointing up along the jet's start; one hand on its grip, the other ahead under it
      const N = w.nozzle.position.set(g.x + fx * (0.44 + kick) - lx * 0.12, y + (1.13 + rise * 0.12) * s + kick, g.z + fz * (0.44 + kick) - lz * 0.12);
      if (busy) N.y = y + 0.85 * s;
      _a.set(fx, 0.18 + rise * 1.15, fz).normalize();
      w.nozzle.quaternion.setFromUnitVectors(_v.set(0, 0, 1), _a);
      me.reach(1, _b.copy(N).addScaledVector(_a, -0.1), _c.set(-lx, -0.6, -lz), 1);
      me.reach(0, _b.copy(N).addScaledVector(_a, 0.1), _c.set(lx, -0.7, lz), 1);
      me.look(dt, w.hit, 0.8);
      pump.step(dt, pump.x, pump.z, w.engine.heading, w.ground);
      pump.reach(1, _b.set(w.pumpAt.x, w.pumpAt.y + 0.35, w.pumpAt.z), _c.set(0, -1, 0), 1);
      pump.look(dt, { x: g.x, y: y + 1.5, z: g.z }, 0.7);
      fireBrigade.hoses(run, N, _a);
    }
    // the way out
    const X = w.exit, gy = (x, z) => w.ground(null, x, z);
    if (X) {
      if (X.step === 0) { // (first the crew's man runs in for them)
        const c = { x: DOOR.x - 3, z: DOOR.z + 6 }, to = X.at ? DOOR : c;
        if (mate.walk(dt, to.x, to.z, 4.2, Math.atan2(DOOR.x - mate.x, DOOR.z - mate.z), w.ground) < 0.6) { if (X.at) X.step = 1; X.at = true; }
      } else {
        const to = X.way[X.i], end = X.i === X.way.length - 1;
        if (farmer.walk(dt, to.x, to.z, 1.9, end ? Math.atan2(BARN.sw[0] - farmer.x, BARN.sw[1] - farmer.z) : Math.atan2(to.x - farmer.x, to.z - farmer.z), w.ground) < (end ? 0.05 : 0.7) && !end) X.i++;
        if (X.fetched) mate.walk(dt, farmer.x + 0.9, farmer.z + 0.5, 2.4, farmer.yaw, w.ground);
      }
    } else {
      farmer.step(dt, farmer.x, farmer.z, farmer.yaw, w.ground);
      // she waves with one arm, the other before her mouth
      const y = gy(farmer.x, farmer.z), sn = Math.sin(farmer.yaw), cs = Math.cos(farmer.yaw);
      farmer.reach(1, waveTarget(_a, farmer, y, w.t), waveElbow(_b, farmer), 1);
      farmer.reach(0, _a.set(farmer.x + sn * 0.17 + cs * 0.03, y + 1.53 * farmer.rig.s, farmer.z + cs * 0.17 - sn * 0.03), _b.set(cs, -0.5, -sn), 1);
    }
    if (on && !(X?.fetched && X.step >= 0)) mate.step(dt, mate.x, mate.z, mate.yaw, w.ground);
    if (w.party && X && X.i === X.way.length - 1) { const y = gy(farmer.x, farmer.z); farmer.reach(1, waveTarget(_a, farmer, y, w.t), waveElbow(_b, farmer), 1); }
    farmer.look(dt, { x: g.x || cam.position.x, y: BARN.ground + 1.6, z: g.z || cam.position.z }, 0.6);
    // the calf at her side, on a halter
    const fx = Math.sin(farmer.yaw), fz = Math.cos(farmer.yaw), cx = farmer.x + fz * 0.85 - fx * 0.25, cz = farmer.z - fx * 0.85 - fz * 0.25, q = Math.min(1, dt * 4), px = calf.x, pz = calf.z;
    if (X && X.step > 0) { calf.x += (cx - calf.x) * q; calf.z += (cz - calf.z) * q; const v = Math.hypot(calf.x - px, calf.z - pz) / Math.max(dt, 1e-3); calf.phase += v * dt * 5.2; calf.v = v; if (v > 0.2) { let d = Math.atan2(calf.x - px, calf.z - pz) - calf.yaw; d -= Math.round(d / 6.2832) * 6.2832; calf.yaw += d * Math.min(1, dt * 6); } } else calf.v = 0;
    calf.group.position.set(calf.x, gy(calf.x, calf.z), calf.z); calf.group.rotation.y = calf.yaw;
    calf.legs.forEach((l, i) => { l.rotation.x = Math.sin(calf.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5 * Math.min(1, calf.v); });
    w.cast.flush();
  },
  hoses(run, N, dir) {
    const w = run.fw, g = run.state.game, T = w.trail;
    // the hose trails where he has walked, taken up where he comes back over it
    const fx = Math.sin(w.face), fz = Math.cos(w.face), at = { x: g.x - fx * 0.5 - fz * 0.25, z: g.z - fz * 0.5 + fx * 0.25 }, l = T[T.length - 1];
    if (Math.hypot(at.x - l.x, at.z - l.z) > 0.7) T.push({ x: at.x, y: groundHeight(at.x, at.z) + 0.05, z: at.z });
    for (let i = 4; i < T.length - 3; i++) if (Math.hypot(at.x - T[i].x, at.z - T[i].z) < 0.6) { T.length = i + 1; break; }
    if (T.length > 78) T.splice(4, 1);
    const y = w.ground(null, g.x, g.z), end = [{ x: at.x, y: y + 0.06, z: at.z }, { x: g.x - fx * 0.32 - fz * 0.24, y: y + 0.42, z: g.z - fz * 0.32 + fx * 0.24 }, { x: g.x - fx * 0.02 - fz * 0.2, y: y + 0.86, z: g.z - fz * 0.02 + fx * 0.2 }, { x: N.x - dir.x * 0.16, y: N.y - dir.y * 0.16, z: N.z - dir.z * 0.16 }];
    w.hose.lay([...T, ...end]);
    const k = g.hydrant ? 1 : g.hydrantT / FIRE.hydrantS;
    w.supply.lay(w.supplyWay, k > 0.02 ? Math.max(2, Math.round(k * w.supplyWay.length)) : 0);
  }
};
const roadside = (x) => x < -1110.5 && x > -1123;
const nearHydrant = (run) => { const g = run.state?.game; return !!g && !g.hydrant && Math.hypot(g.x - HYDRANT.x, g.z - HYDRANT.z) < FIRE.hydrantR; };
const nearDoor = (run) => { const g = run.state?.game; return !!g && g.person === 'inside' && doorOpen(g) && Math.hypot(g.x - DOOR.x, g.z - DOOR.z) < FIRE.fetchR; };
/** Does one see the face a place lies on? */
const facing = (c, eye) => { if (c.face === 'R') return eye.z > BARN.sw[1] - 1; const F = FACES[c.face]; return (eye.x - F.o[0]) * F.n.x + (eye.z - F.o[1]) * F.n.z > 0.3; };

export const FEUERWEHR_FEATURES = { fireBrigade };
