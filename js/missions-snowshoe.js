import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { routePoint } from './missions-data-work.js';
import { multiplier } from './missions-data-snowwork.js';
import {
  BEYOND, DEER, FALSE_END, FLIGHT, GAITS, GROUSE, HARE, INSIDE, LANDING, TO_SEAT, TRAILS,
  answerCard, marksAlong, moveCard, openCard, printHere, shutter, speciesName, stepTracking, stepWalker
} from './missions-data-snowshoe.js';
import { createDeer, createGrouse, createHare } from './wild-animals.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { BONES as B, POSES, Poser } from './mission-people.js';
import { onScreen, rescueHud, styleOnce } from './missions-blaulicht.js';
import { Badges, chime, live, num, tone } from './police-kit.js';
import { painted } from './missions-props.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-snowshoe.js
// The runtime of the hare's track on the Junkerboden (js/missions-data-snowshoe.js has the rules): the prints of five animals in the
// snow and one's own behind one, the snowshoes under the player's feet; crouching at a print with the field card; the
// animals (js/wild-animals.js); the camera's lens with its sway; the Wildruhezone with its cord and signs.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();
const OVER = 0.075; // m the prints lie over the ground: on the snow
const LENS = { fov: 15, small: 11, rate: 0.52 }; // degrees up and down; rad/s the keys turn it

// --- The prints ---------------------------------------------------------------------------------------------------------------------
const KINDS = ['hare', 'fox', 'roe', 'squirrel', 'grouse'];
/** The marks of an animal's foot (or of one bound) as blobs in the unit square, the way it goes upwards: [x, y, half width, half length, turn] */
const BLOBS = {
  hare: [[0.3, 0.76, 0.105, 0.19, 0.08], [0.7, 0.74, 0.105, 0.19, -0.08], [0.46, 0.36, 0.075, 0.095, 0], [0.55, 0.12, 0.075, 0.095, 0]],
  fox: [[0.5, 0.3, 0.15, 0.13, 0], [0.24, 0.52, 0.085, 0.13, 0.16], [0.76, 0.52, 0.085, 0.13, -0.16], [0.39, 0.77, 0.085, 0.14, 0.04], [0.61, 0.77, 0.085, 0.14, -0.04], [0.37, 0.965, 0.02, 0.035, 0], [0.63, 0.965, 0.02, 0.035, 0]],
  roe: [[0.36, 0.54, 0.115, 0.36, -0.1], [0.64, 0.54, 0.115, 0.36, 0.1], [0.3, 0.07, 0.045, 0.06, 0], [0.7, 0.07, 0.045, 0.06, 0]],
  squirrel: [[0.17, 0.68, 0.1, 0.23, 0.22], [0.83, 0.68, 0.1, 0.23, -0.22], [0.4, 0.24, 0.075, 0.11, 0], [0.6, 0.24, 0.075, 0.11, 0]],
  grouse: [[0.5, 0.64, 0.05, 0.32, 0], [0.27, 0.55, 0.045, 0.27, 0.62], [0.73, 0.55, 0.045, 0.27, -0.62], [0.5, 0.17, 0.04, 0.14, 0], [0.5, 0.36, 0.09, 0.08, 0]]
};
function drawPrint(x, kind, w, h, { soft = false, card = false } = {}) {
  for (const [bx, by, rx, ry, turn] of BLOBS[kind]) {
    x.save(); x.translate(bx * w, (1 - by) * h); x.rotate(-turn);
    if (card) { x.fillStyle = '#233a5a'; x.beginPath(); x.ellipse(0, 0, rx * w, ry * h, 0, 0, 7); x.fill(); } else {
      // (pressed into the snow: light on the rim away from the sun, the hollow blue)
      const s = soft ? 0.7 : 1, g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      x.save(); x.translate(w * 0.014, h * 0.014); x.scale(rx * w * 1.1, ry * h * 1.07); x.fillStyle = `rgba(250,252,255,${soft ? 0.15 : 0.5})`; x.beginPath(); x.ellipse(0, 0, 1, 1, 0, 0, 7); x.fill(); x.restore();
      g.addColorStop(0, `rgba(38,58,96,${0.86 * s})`); g.addColorStop(soft ? 0.4 : 0.78, `rgba(52,76,118,${0.78 * s})`); g.addColorStop(1, `rgba(78,104,146,${soft ? 0 : 0.5})`);
      x.scale(rx * w, ry * h); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 1, 1, 0, 0, 7); x.fill();
    }
    x.restore();
  }
}
/** 5 x 2: the kinds, fresh above, old below */
function printAtlas() {
  const S = 160, c = document.createElement('canvas'); c.width = S * 5; c.height = S * 2;
  const x = c.getContext('2d');
  for (let r = 0; r < 2; r++) KINDS.forEach((k, i) => { x.save(); x.translate(i * S + 8, r * S + 8); drawPrint(x, k, S - 16, S - 16, { soft: r === 1 }); x.restore(); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
/** Marks as one mesh: [{ x, z, yaw, kind, old }] */
function printsMesh(marks, mat) {
  const n = marks.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  marks.forEach((o, i) => {
    const [w, l] = GAITS[o.kind].size, hw = w * 0.68, hl = l * 0.68, s = Math.sin(o.yaw), c = Math.cos(o.yaw), k = KINDS.indexOf(o.kind), u0 = k / 5, v0 = o.old ? 0 : 0.5;
    // (left of the way is on the picture's left: x to the side is (cos, -sin))
    [[1, -1, 0, 0], [-1, -1, 1, 0], [-1, 1, 1, 1], [1, 1, 0, 1]].forEach(([a, b, u, v], j) => { const px = o.x + c * a * hw + s * b * hl, pz = o.z - s * a * hw + c * b * hl; pos.set([px, groundHeight(px, pz) + OVER + 0.004 * (i % 3), pz], i * 12 + j * 3); uv.set([u0 + u / 5, v0 + v * 0.5], i * 8 + j * 2); });
    const q = i * 4; idx.set([q, q + 1, q + 2, q, q + 2, q + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 12).map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 3; m.name = 'Prints';
  return m;
}
/** One's own way: a ring of prints */
const OWN = 700, STEP = 0.6;
function ownPrints() {
  const c = document.createElement('canvas'); c.width = 48; c.height = 96;
  const x = c.getContext('2d'); x.fillStyle = 'rgba(66,92,132,.6)'; x.beginPath(); x.ellipse(24, 48, 21, 45, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(38,56,92,.7)'; x.lineWidth = 2.5; for (let y = 16; y < 86; y += 12) { x.beginPath(); x.moveTo(8, y); x.lineTo(40, y); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const pos = new Float32Array(OWN * 12), uv = new Float32Array(OWN * 8), idx = new Uint16Array(OWN * 6), g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < OWN; i++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); const v = i * 4; idx.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6); }
  g.setAttribute('position', at); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 4;
  let next = 0;
  return {
    mesh,
    stamp(px, pz, yaw) { const s = Math.sin(yaw), k = Math.cos(yaw); [[-0.15, -0.31], [0.15, -0.31], [0.15, 0.31], [-0.15, 0.31]].forEach(([a, b], j) => { const qx = px + k * a + s * b, qz = pz - s * a + k * b; pos.set([qx, groundHeight(qx, qz) + OVER + 0.014, qz], next * 12 + j * 3); }); next = (next + 1) % OWN; at.needsUpdate = true; },
    clear() { pos.fill(0); next = 0; at.needsUpdate = true; }
  };
}
function shoeGeometry() {
  const parts = [painted(new THREE.CylinderGeometry(1, 1, 0.02, 24).scale(0.125, 1, 0.32), 0x1e6a92), painted(new THREE.TorusGeometry(1, 0.055, 6, 32).rotateX(Math.PI / 2).scale(0.135, 0.3, 0.335), 0x12171d), painted(new THREE.BoxGeometry(0.17, 0.03, 0.05).translate(0, 0.03, 0.05), 0x12171d), painted(new THREE.BoxGeometry(0.16, 0.03, 0.04).translate(0, 0.03, -0.07), 0x12171d), painted(new THREE.BoxGeometry(0.09, 0.012, 0.26).translate(0, 0.016, 0), 0x2b3138)];
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); for (const p of parts) p.dispose();
  return g;
}

/** The zone: posts, a cord with small flags, signs that face outwards */
function buildZone(group) {
  const Z = HARE.zone, N = 40, parts = [], at = (i) => { const a = (i / N) * Math.PI * 2, x = Z.x + Math.cos(a) * Z.r, z = Z.z + Math.sin(a) * Z.r; return new THREE.Vector3(x, groundHeight(x, z), z); };
  for (let i = 0; i < N; i++) {
    const p = at(i), q = at(i + 1);
    parts.push(painted(new THREE.CylinderGeometry(0.03, 0.036, 1.35, 7).translate(p.x, p.y + 0.62, p.z), 0x7a5a38), painted(new THREE.CylinderGeometry(0.033, 0.033, 0.13, 7).translate(p.x, p.y + 1.22, p.z), 0xe2571e));
    const L = p.distanceTo(q), mid = p.clone().lerp(q, 0.5), cord = new THREE.BoxGeometry(0.014, 0.014, L); cord.applyQuaternion(_q.setFromUnitVectors(_v.set(0, 0, 1), _a.copy(q).sub(p).normalize())); parts.push(painted(cord.translate(mid.x, mid.y + 1.06, mid.z), 0xd9b13a));
    for (let k = 0.2; k < 1; k += 0.3) { const f = p.clone().lerp(q, k); parts.push(painted(new THREE.PlaneGeometry(0.12, 0.17).rotateY(Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2).translate(f.x, f.y + 0.96, f.z), Math.round(k * 10) % 2 ? 0xe2571e : 0xf4d23a)); }
  }
  const posts = new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); for (const p of parts) p.dispose(); posts.castShadow = true; group.add(posts);
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f7f5ea'; g.fillRect(0, 0, 384, 256); g.strokeStyle = '#d5481d'; g.lineWidth = 14; g.strokeRect(7, 7, 370, 242); g.fillStyle = '#1b1d1f'; g.textAlign = 'center'; g.font = '800 50px system-ui, sans-serif'; g.fillText('Wildruhezone', 192, 88, 340); g.font = '600 27px system-ui, sans-serif'; g.fillText(t('No entry in winter'), 192, 140, 340); g.font = '500 23px system-ui, sans-serif'; g.fillText(t('Winter home of the grouse'), 192, 184, 340);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sign = new THREE.PlaneGeometry(0.72, 0.48), mat = new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < N; i += 5) { const p = at(i), m = new THREE.Mesh(sign, mat), a = (i / N) * Math.PI * 2; m.position.set(p.x + Math.cos(a) * 0.05, p.y + 1.55, p.z + Math.sin(a) * 0.05); m.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); m.castShadow = true; group.add(m); }
}
/** A folding rule of thirty centimetres beside the print */
function buildRule() {
  const c = document.createElement('canvas'); c.width = 300; c.height = 28; const x = c.getContext('2d'); x.fillStyle = '#f1c62d'; x.fillRect(0, 0, 300, 28); x.fillStyle = '#1a1a1a'; x.font = '700 13px system-ui'; for (let i = 0; i <= 30; i++) { x.fillRect(i * 10, 0, 1.4, i % 5 ? 7 : 13); if (i % 10 === 0 && i) x.fillText(String(i), i * 10 - 17, 25); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.004, 0.028), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.6 })); m.visible = false; return m;
}

const CSS = `
.hz-card { position: fixed; left: 50%; bottom: calc(86px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 40; padding: 10px 14px 13px; text-align: center; font: 700 14px/1.2 system-ui, sans-serif; } .hz-card[hidden], .hz-lens[hidden] { display: none; }
.hz-row { display: flex; gap: 10px; margin-top: 9px; } .hz-pick { width: 108px; padding: 6px 6px 8px; border-radius: 10px; border: 2px solid transparent; background: #eef2f6; color: #1c2733; cursor: pointer; font: 700 12.5px/1.15 system-ui, sans-serif; touch-action: none; } .hz-pick canvas { display: block; width: 92px; height: 104px; margin: 0 auto 4px; }
.hz-pick.is-sel { border-color: #ffc83d; box-shadow: 0 0 0 3px rgba(255, 200, 61, 0.35); } .hz-pick.is-right { background: #c9f2d6; border-color: #22a55e; } .hz-pick.is-wrong { background: #f7cfc8; border-color: #d2402c; }
.hz-lens { position: fixed; inset: 0; z-index: 8; pointer-events: none; background: radial-gradient(ellipse 62% 70% at 50% 50%, rgba(0, 0, 0, 0) 62%, rgba(0, 0, 0, 0.72) 100%); }
.hz-lens i { position: absolute; width: 34px; height: 34px; border: 2.5px solid rgba(255, 255, 255, 0.85); } .hz-lens i:nth-child(1) { left: 14%; top: 14%; border-right: 0; border-bottom: 0; } .hz-lens i:nth-child(2) { right: 14%; top: 14%; border-left: 0; border-bottom: 0; } .hz-lens i:nth-child(3) { left: 14%; bottom: 14%; border-right: 0; border-top: 0; } .hz-lens i:nth-child(4) { right: 14%; bottom: 14%; border-left: 0; border-top: 0; }
.hz-lens b { position: absolute; left: 50%; top: 50%; width: 74px; height: 74px; margin: -37px 0 0 -37px; border: 2px solid rgba(255, 255, 255, 0.75); border-radius: 50%; } .hz-lens.is-calm b { border-color: #8df0b4; } .hz-lens u { position: absolute; inset: 0; background: #fff; opacity: 0; }
@media (max-width: 820px), (max-height: 520px) { .hz-card { bottom: 10px; padding: 6px 8px 8px; font-size: 12px; } .hz-row { gap: 6px; margin-top: 5px; } .hz-pick { width: 78px; padding: 4px; font-size: 11px; } .hz-pick canvas { width: 60px; height: 68px; } .hz-lens b { width: 52px; height: 52px; margin: -26px 0 0 -26px; } }
`;
/** What the card shows of a gait: three or four marks one after the other */
function cardPicture(kind) {
  const c = document.createElement('canvas'); c.width = 184; c.height = 208; const x = c.getContext('2d'), many = { hare: 2, fox: 4, roe: 3, squirrel: 2, grouse: 4 }[kind], [w, h] = { hare: [66, 92], fox: [40, 44], roe: [44, 58], squirrel: [80, 74], grouse: [44, 46] }[kind], side = { hare: 0, fox: 4, roe: 20, squirrel: 0, grouse: 13 }[kind];
  for (let i = 0; i < many; i++) { x.save(); x.translate(92 - w / 2 + (i % 2 ? side : -side), 208 - (i + 1) * (208 / many) + (208 / many - h) / 2); drawPrint(x, kind, w, h, { card: true }); x.restore(); }
  return c;
}
function buildCard(run, pick) {
  const root = el('div', 'panel hz-card'), title = el('div'), row = el('div', 'hz-row'); root.append(title, row); root.hidden = true; document.body.append(root); run.cleanups.push(() => root.remove());
  let shown = null, picks = [];
  return {
    update(c) {
      root.hidden = !c; if (!c) { shown = null; return; }
      if (shown !== c) { shown = c; row.replaceChildren(); picks = c.choices.map((id, i) => { const b = el('div', 'hz-pick'); b.append(cardPicture(id), el('span', null, t(speciesName(id)))); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pick(i); }); row.append(b); return b; }); }
      const text = t(c.answer ? (c.answer.right ? 'Rightly read' : 'No: look at how the feet fall') : 'Whose track is this?'); if (title.textContent !== text) title.textContent = text;
      picks.forEach((b, i) => { b.classList.toggle('is-sel', i === c.sel && !c.answer); b.classList.toggle('is-right', !!c.answer && c.choices[i] === c.answer.what); b.classList.toggle('is-wrong', !!c.answer && !c.answer.right && i === c.sel); });
    }
  };
}

const snowGround = (_o, x, z) => groundHeight(x, z);
const hareTrack = {
  setup(run) {
    styleOnce('hare-track-css', CSS);
    const cm = run.hooks.controllerManager, root = new THREE.Group(); root.name = 'HareTrack'; run.group.add(root);
    const w = run.work = { root, t: 0, poser: new Poser(), low: 0, view: 0, lens: null, key: false, sneakKey: false, sneakBtn: false, walked: 0, side: 1, stick: false, eye: new THREE.Vector3(), aim: new THREE.Vector3(), stood: { x: 0, z: 0 } };
    // the prints: those there from the start, those the hare makes in its flight
    const mat = new THREE.MeshStandardNodeMaterial({ map: printAtlas(), transparent: true, depthWrite: false, roughness: 0.95, side: THREE.DoubleSide }), of = (route, what, seed, old, s0, s1) => marksAlong(route, what, seed, s0, s1).map((m) => ({ ...m, kind: what, old: !!old }));
    const marks = TRAILS.flatMap((tr, i) => of(tr.route, tr.what, i + 1, tr.old));
    // (back in its own track to where it leapt aside; the landing; on to its seat)
    marks.push(...of(FALSE_END, 'hare', 31, false, FALSE_END.length - 13.2).map((m) => ({ ...m, yaw: m.yaw + Math.PI, x: m.x + 0.07, z: m.z + 0.05 })), { x: LANDING.x, z: LANDING.z, yaw: routePoint(TO_SEAT, 0, 0).heading, kind: 'hare', old: false }, ...of(TO_SEAT, 'hare', 32, false, 1.6, TO_SEAT.length - 1));
    w.prints = printsMesh(marks, mat); w.fresh = printsMesh([...of(FLIGHT, 'hare', 33), ...of(INSIDE, 'hare', 34), ...of(BEYOND, 'hare', 35, false, 0, BEYOND.length - 1)], mat); root.add(w.prints, w.fresh);
    w.own = ownPrints(); root.add(w.own.mesh);
    buildZone(root);
    w.rule = buildRule(); root.add(w.rule);
    // the animals
    w.hare = createHare(); w.deer = DEER.map(() => createDeer()); w.birds = GROUSE.map(() => createGrouse());
    for (const a of [w.hare, ...w.deer, ...w.birds]) root.add(a.group);
    const shoeGeo = shoeGeometry(), shoeMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }); w.shoes = [0, 1].map(() => { const m = new THREE.Mesh(shoeGeo, shoeMat); m.castShadow = true; root.add(m); return m; });
    // the page
    w.card = buildCard(run, (i) => { const g = run.state?.game; if (g?.card && live(run)) answerCard(g, i); });
    w.glass = el('div', 'hz-lens'); for (let i = 0; i < 4; i++) w.glass.append(el('i')); w.glass.append(el('b')); w.white = el('u'); w.glass.append(w.white); w.glass.hidden = true; document.body.append(w.glass); run.cleanups.push(() => w.glass.remove());
    w.hud = rescueHud(run, [{ id: 'breath', label: 'Breath', colour: '#9fd0ff', band: [0, 0.5] }, { id: 'noise', label: 'Your steps', colour: '#cfe3ff' }, { id: 'ears', label: 'Its attention', colour: '#ffc83d' }]);
    w.badges = new Badges(run);
    run.vehiclePanel({ label: 'Snowshoes', topSpeedKmh: 16 });
    run.button('up', null); run.button('down', null);
    const S = () => run.state?.game, walking = () => live(run) && !S()?.card;
    run.actions([
      { id: 'hare-use', primary: true, label: 'Read / shutter', touchLabel: 'Read', icon: 'i-eye', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: () => hareTrack.use(run) },
      { id: 'hare-lens', kind: 'toggle', label: 'Camera', icon: 'i-camera', keys: ['KeyC'], kbd: ['C'], keyboard: false, pad: 'x', when: walking, state: () => !!w.lens, run: () => hareTrack.toggle(run) },
      { id: 'hare-sneak', kind: 'hold', label: 'Sneak', icon: 'i-walk', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'b', when: walking, run: (on) => { w.sneakBtn = on; } }
    ], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'KeyQ') w.sneakKey = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.sneakKey = w.sneakBtn = false; });
    cm.personDriver = (dt) => hareTrack.drive(run, dt, cm);
    cm.personPoser = (dt, p) => hareTrack.pose(run, dt, p, cm);
    run.cleanups.push(() => { hareTrack.toggle(run, false); cm.personDriver = null; cm.personPoser = null; const p = cm.entities.person; p.rig.placed = false; p.speed = 0; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person'); });
  },
  reset(run) {
    const w = run.work, g = run.state.game, p = run.hooks.controllerManager.entities.person;
    hareTrack.toggle(run, false);
    g.walker.heading = p.heading; w.own.clear(); w.low = w.view = 0; w.sneakKey = w.sneakBtn = false; w.fresh.visible = false; w.rule.visible = false; w.card.update(null);
    w.birds.forEach((b, i) => { const o = GROUSE[i]; b.group.visible = true; b.group.position.set(o.x, groundHeight(o.x, o.z) + 0.05, o.z); b.group.rotation.y = i * 2.1; b.fly = null; });
    w.hareAt = { x: g.hare.x, z: g.hare.z, yaw: g.hare.yaw }; w.deerAt = g.deer.map((d) => ({ x: d.x, z: d.z, yaw: d.yaw }));
    w.hud.clear(); w.hud.root.hidden = false; w.badges.hide(); run.workParticles?.clear?.(); run.hooks.cameraSystem.orbitYawOffset = 0;
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    const w = run.work, g = run.state?.game;
    if (run.phase === 'intro' || !g || !['Space', 'KeyC', 'KeyQ'].includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'KeyQ') { w.sneakKey = true; return; }
    if (e.repeat) return;
    if (e.code === 'Space') hareTrack.use(run); else hareTrack.toggle(run);
  },
  use(run) {
    const w = run.work, g = run.state?.game, p = run.hooks.controllerManager.entities.person.position;
    if (!g || !live(run)) return;
    if (g.card) answerCard(g);
    else if (w.lens) hareTrack.shoot(run);
    else { const here = printHere(g, p.x, p.z); if (here) openCard(g, here); }
  },
  /** The camera up to the eye, or down */
  toggle(run, on = !run.work.lens) {
    const w = run.work, g = run.state?.game, cs = run.hooks.cameraSystem, p = run.hooks.controllerManager.entities.person;
    if (on === !!w.lens || (on && (!g || g.card || !live(run)))) return;
    if (on) {
      const s = Math.sin(p.heading), c = Math.cos(p.heading), y = p.position.y + 1.55;
      w.lens = { yaw: p.heading, pitch: Math.atan2(groundHeight(p.position.x + s * 18, p.position.z + c * 18) + 0.5 - y, 18), fov: innerWidth < 1000 ? LENS.small : LENS.fov, fov0: cs.camera.fov, flash: 0, t: 0 };
      cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    } else { cs.camera.fov = w.lens.fov0; cs.camera.updateProjectionMatrix(); cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0; w.lens = null; }
    w.glass.hidden = !on; run.hooks.actions?.notify();
  },
  /** What stands in the picture nearest its middle: { what, off (rad), far, at } */
  inLens(run) {
    const w = run.work, g = run.state.game, L = w.lens, eye = L?.eye, list = [];
    if (!eye) return null; // (the lens's own look, as last drawn: the game's camera is elsewhere between two frames)
    if (g.hare.state !== 'gone') list.push(['hare', w.hare.group, 0.2]);
    w.deer.forEach((d, i) => { if (g.deer[i].state !== 'gone') list.push(['deer', d.group, 0.65]); });
    let best = null; _b.copy(L.dir);
    for (const [what, o, up] of list) {
      if (!o.visible) continue;
      _a.copy(o.position); _a.y += up; const far = _a.distanceTo(eye), off = _v.copy(_a).sub(eye).normalize().angleTo(_b);
      let free = true; for (let k = 0.15; k < 0.95 && free; k += 0.08) { _p.lerpVectors(eye, _a, k); if (groundHeight(_p.x, _p.z) > _p.y) free = false; }
      if (free && far < 75 && (!best || off < best.off)) best = { what, off, far };
    }
    return best;
  },
  shoot(run) {
    const w = run.work, g = run.state.game, L = w.lens; if (L.flash > 0) return;
    const hit = hareTrack.inLens(run), half = (L.fov * Math.PI) / 360;
    L.flash = 0.35; tone(run, [[2100, 0, 0.02], [1300, 0.05, 0.03], [900, 0.11, 0.03]], { type: 'square', level: 0.045 });
    shutter(g, { what: hit && hit.off < half * 1.05 ? hit.what : null, centre: hit ? clamp(1.1 - hit.off / half, 0, 1) : 0, far: hit?.far ?? 99, still: clamp(1.15 - g.walker.breath * 1.3, 0, 1) });
  },
  drive(run, dt, cm) {
    const w = run.work, p = cm.entities.person, g = run.state?.game, k = cm.keys;
    if (!g) { p.speed = 0; return; }
    const W = g.walker, hold = !!g.card || !!w.lens || !live(run), s = Math.sin(p.heading), c = Math.cos(p.heading), dir = W.speed < 0 ? -1 : 1, x = p.position.x, z = p.position.z;
    const grade = (groundHeight(x + s * dir * 1.5, z + c * dir * 1.5) - groundHeight(x, z)) / 1.5;
    W.heading = p.heading;
    // (the steer eased in like the game's own walk: cm.turnInput, once a frame from this driver)
    const steer = cm.turnInput(dt);
    stepWalker(W, hold ? {} : { forward: num(k.forward), back: num(k.backward), steer, sneak: w.sneakKey || w.sneakBtn }, dt, { grade });
    p.heading = W.heading; p.speed = W.speed;
    if (g.card) { // (beside the print, not in it)
      const C = g.card, q = 1 - Math.exp(-dt * 6), tx = C.x + Math.cos(C.heading) * 0.72 - Math.sin(C.heading) * 0.1, tz = C.z - Math.sin(C.heading) * 0.72 - Math.cos(C.heading) * 0.1;
      p.position.x += (tx - x) * q; p.position.z += (tz - z) * q; p.heading += wrap(Math.atan2(C.x - tx, C.z - tz) - p.heading) * q; W.heading = p.heading;
    } else { p.position.x += Math.sin(W.heading) * W.speed * dt; p.position.z += Math.cos(W.heading) * W.speed * dt; cm.resolveHorizontalCollision(p.position, 0.48, null, p); }
    p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y); p.verticalVel = 0;
    w.walked += Math.abs(W.speed) * dt;
    if (w.walked < STEP) return;
    w.walked -= STEP; w.side = -w.side;
    const rx = Math.cos(W.heading) * 0.17 * w.side, rz = -Math.sin(W.heading) * 0.17 * w.side, px = p.position.x + rx, pz = p.position.z + rz, loud = clamp(W.noise, 0.05, 1);
    w.own.stamp(px, pz, W.heading); hareTrack.crunch(run, loud);
    if (loud > 0.3) { const pb = particles(run); for (let i = 0; i < 3 * FX_SHARE; i++) pb.spawn({ x: px, y: p.position.y + 0.1, z: pz, vx: rx * 3 + (Math.random() - 0.5) * 0.6, vy: 0.7 + 0.5 * Math.random(), vz: rz * 3 + (Math.random() - 0.5) * 0.6, gravity: 3.4, life: 0.5, size0: 0.1, size1: 0.34, alpha: 0.6, r: 1, g: 1, b: 1 }); }
  },
  crunch(run, loud) {
    if (!run.audio?.live) return;
    const a = run.audio.audio, ctx = a.context, now = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.13), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 1.6 * (0.55 + 0.45 * Math.sin(i / 60));
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1500 + 900 * loud; f.Q.value = 0.6; g.gain.value = 0.03 + 0.17 * loud; src.connect(f).connect(g).connect(a.mix); src.start(now);
  },
  pose(run, dt, p, cm) {
    const w = run.work, g = run.state?.game, rig = p.rig, P = w.poser, x = p.position.x, z = p.position.z, y = p.position.y;
    rig.update(dt, x, z, p.heading, snowGround, cm, 0); P.rig = rig;
    const on = cm.activeMode === 'person'; w.shoes.forEach((m) => { m.visible = on; });
    if (!g || !on) return;
    w.low = clamp(w.low + (g.card ? dt / 0.4 : -dt / 0.35), 0, 1);
    const k = ease(w.low), sneak = (w.sneakKey || w.sneakBtn) && Math.abs(p.speed) > 0.1 ? 1 : 0; void sneak;
    if (k > 0) P.strike(POSES.stoop, x, y, z, _q.setFromAxisAngle(UP, p.heading), { k });
    // (the snowshoes under the feet, however these stand)
    const a = rig.pose;
    [B.FOOT_L, B.FOOT_R].forEach((b, i) => { const o = b * 8, m = w.shoes[i]; m.quaternion.set(a[o], a[o + 1], a[o + 2], a[o + 3]); m.position.set(0, -0.092, 0.035).applyQuaternion(m.quaternion); m.position.x += a[o + 4]; m.position.y += a[o + 5]; m.position.z += a[o + 6]; });
  },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, p = cm.entities.person, k = cm.keys;
    w.t += dt;
    const x = num(k.right) - num(k.left), y = num(k.forward) - num(k.backward);
    if (run.phase === 'running') {
      if (g.card) { if (Math.abs(x) > 0.5 && !w.stick) moveCard(g, Math.sign(x)); w.stick = Math.abs(x) > 0.3; }
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepTracking(g, { x: p.position.x, z: p.position.z, lens: !!w.lens }, Math.min(left, 1 / 60));
      for (const e of g.events) hareTrack.event(run, e, p);
      g.events.length = 0;
    }
    const L = w.lens;
    if (L) {
      const cs = run.hooks.cameraSystem, slow = L.fov / 56;
      L.t += dt; L.yaw += (-x * LENS.rate * (1 + Math.min(1, L.hold || 0)) + 0) * dt + (cs.orbitYawOffset || 0) * slow; L.pitch = clamp(L.pitch + y * LENS.rate * 0.7 * dt - (cs.orbitPitchOffset || 0) * slow, -0.7, 0.8); L.hold = x || y ? (L.hold || 0) + dt : 0;
      cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0; p.heading += wrap(L.yaw - p.heading) * Math.min(1, dt * 6); if (L.flash > 0) L.flash -= dt;
      if (!live(run)) hareTrack.toggle(run, false);
    }
    const near = [g.hare, ...g.deer].filter((a) => a.state === 'rest' && Math.hypot(a.x - p.position.x, a.z - p.position.z) < 48 && (a !== g.hare || g.leg === 2 || g.leg === 5)).sort((a, b) => b.alert - a.alert)[0], W = g.walker;
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: {
      breath: { f: W.breath, colour: W.breath < 0.5 ? '#4ade80' : W.breath < 0.8 ? '#ffc83d' : '#f87171', low: W.blown },
      noise: { f: W.noise, colour: W.noise < 0.35 ? '#4ade80' : W.noise < 0.7 ? '#ffc83d' : '#f87171' },
      ears: { f: near?.alert ?? 0, hidden: !near, text: near?.up ? '!' : '', low: !!near && near.alert > 0.6, colour: (near?.alert ?? 0) < 0.35 ? '#4ade80' : near.alert < 0.7 ? '#ffc83d' : '#f87171' } } });
    w.card.update(g.card);
  },
  event(run, e, p) {
    const w = run.work, H = w.hud, g = run.state.game;
    if (e.kind === 'card') { w.lens && hareTrack.toggle(run, false); run.hooks.actions?.notify(); } else if (e.kind === 'cardShut') run.hooks.actions?.notify();
    else if (e.kind === 'move') tone(run, [[700, 0, 0.03]], { level: 0.03 });
    else if (e.kind === 'read') { H.flash(e.old ? msg('A hare, but snow lies in the prints: old +{n}', 'Ein Hase, aber es liegt Schnee in den Abdrücken: alt +{n}', { n: e.got }) : msg('{who|t} +{n}', '{who|t} +{n}', { who: speciesName(e.what), n: e.got }), 'is-good', 2); chime(run); } else if (e.kind === 'misread') { H.flash(msg('That was: {who|t}', 'Das war: {who|t}', { who: speciesName(e.what) }), 'is-bad', 2.2); chime(run, false); } else if (e.kind === 'spoor') { H.flash(msg('On the track +{n}', 'Auf der Fährte +{n}', { n: e.got }), 'is-good', 0.9); tone(run, [[820, 0, 0.05]], { level: 0.035 }); } else if (e.kind === 'ends') H.flash('The track ends in the snow!', 'is-gold', 2.4);
    else if (e.kind === 'leap') { H.flash(msg('There it landed! +{n}', 'Hier ist er gelandet! +{n}', { n: e.got }), 'is-gold', 2.4); chime(run); } else if (e.kind === 'zoneAhead') H.flash('It ran through the Wildruhezone: you go round', 'is-gold', 2.8);
    else if (e.kind === 'again') { H.flash(msg('The track again! +{n}', 'Da ist die Fährte wieder! +{n}', { n: e.got }), 'is-gold', 2.2); chime(run); } else if (e.kind === 'zone') { H.flash(msg('Wildruhezone! −{n}', 'Wildruhezone! −{n}', { n: e.cost }), 'is-bad', 2.4); chime(run, false); } else if (e.kind === 'grouse') {
      const i = g.birds.indexOf(e.bird), b = w.birds[i], dx = e.bird.x - p.position.x, dz = e.bird.z - p.position.z, d = Math.hypot(dx, dz) || 1; b.fly = { vx: (dx / d) * 9, vz: (dz / d) * 9, vy: 3.6, t: 0 }; b.group.rotation.y = Math.atan2(dx, dz); hareTrack.crunch(run, 1); hareTrack.spray(run, b.group.position, 14); H.flash(msg('A black grouse is up: it needs that strength −{n}', 'Ein Birkhuhn fliegt auf: Die Kraft fehlt ihm −{n}', { n: e.cost }), 'is-bad', 2.4);
    } else if (e.kind === 'up') { if (w.lens && e.a === g.hare) { const hit = hareTrack.inLens(run); if (hit?.what === 'hare' && hit.off < 0.16) H.flash('Something moved there!', 'is-gold', 1.1); } } else if (e.kind === 'fled') { H.flash('It heard you and is away', 'is-bad', 2.4); hareTrack.spray(run, w.hare.group.position, 16); chime(run, false); } else if (e.kind === 'off') hareTrack.spray(run, w.hare.group.position, 16);
    else if (e.kind === 'deerFled') H.flash('The roe deer flee up through the deep snow', 'is-bad', 2.2);
    else if (e.kind === 'blank') { H.flash(e.seen ? 'Not in the picture, and it heard the click' : 'Nothing in the picture but snow', 'is-bad', 1.7); w.lens && (w.lens.flash = 0.3); } else if (e.kind === 'photo') { const q = Math.round(e.q * 100); H.flash(msg('{q} %: {word|t} +{n}', '{q} %: {word|t} +{n}', { q, n: e.got, word: q > 84 ? 'A picture for the wall!' : q > 60 ? 'A good picture' : 'One can make it out' }), q > 84 ? 'is-gold' : 'is-good', 2.6); chime(run); } else if (e.kind === 'homeward') { H.flash('That was it: down to the road, quick strides', 'is-gold', 2.6); if (w.lens) hareTrack.toggle(run, false); } else if (e.kind === 'home') chime(run);
    if (e.kind === 'flight') { if (w.lens) hareTrack.toggle(run, false); }
  },
  spray(run, at, n) { const pb = particles(run); for (let i = 0; i < n * FX_SHARE; i++) { const a = Math.random() * 6.28, v = 0.5 + Math.random() * 1.5; pb.spawn({ x: at.x, y: at.y + 0.1, z: at.z, vx: Math.cos(a) * v, vy: 1 + Math.random() * 1.4, vz: Math.sin(a) * v, gravity: 4, drag: 1, life: 0.7, size0: 0.16, size1: 0.6, alpha: 0.75, r: 1, g: 1, b: 1 }); } },
  animals(run, dt, me) {
    const w = run.work, g = run.state.game, h = g.hare, G = w.hare.group, put = (o, x, z, yaw) => { o.position.set(x, groundHeight(x, z) + 0.06, z); o.rotation.set(0, yaw, 0); };
    if (h.state === 'run') {
      w.fresh.visible = true;
      const s = h.run * 9.5; let q;
      if (g.seat === 0) { q = s < FLIGHT.length ? routePoint(FLIGHT, s, 0) : routePoint(INSIDE, s - FLIGHT.length, 0); w.away = null; } else { w.away ||= Math.atan2(h.x - me.x, h.z - me.z); const a = w.away + 0.5 * Math.sin(s * 0.35); q = { x: h.x + Math.sin(w.away) * s, z: h.z + Math.cos(w.away) * s, heading: a }; }
      w.hareAt.yaw += wrap(q.heading - w.hareAt.yaw) * Math.min(1, dt * 14); put(G, q.x, q.z, w.hareAt.yaw); w.hare.pose(dt, { run: 9 });
      if (Math.random() < dt * 14) hareTrack.spray(run, G.position, 2);
    } else { w.hareAt.yaw = h.yaw; put(G, h.x, h.z, h.yaw); w.hare.pose(dt, { up: h.up, run: 0 }); }
    G.visible = h.state !== 'gone' && (g.leg === 2 || g.leg === 3 || g.leg === 5 || h.state === 'run' || g.leg < 2);
    if (g.leg === 3 || g.leg === 4) G.visible = h.state === 'run';
    g.deer.forEach((d, i) => {
      const o = w.deer[i], at = w.deerAt[i];
      if (d.state === 'run') { d.run += dt; const s = d.run * 7.5, away = Math.atan2(d.x - me.x, d.z - me.z) * 0.35; at.yaw += wrap(away + 0.25 * i - at.yaw) * Math.min(1, dt * 5); at.x += Math.sin(at.yaw) * 7.5 * dt * Math.min(1, d.run * 2); at.z += Math.cos(at.yaw) * 7.5 * dt * Math.min(1, d.run * 2); if (s > 62) d.state = 'gone'; }
      o.group.visible = d.state !== 'gone'; put(o.group, at.x, at.z, at.yaw); o.pose(dt, { up: d.up, run: d.state === 'run' ? 7 : 0 });
    });
    for (const b of w.birds) { const f = b.fly; if (f) { f.t += dt; b.group.position.x += f.vx * dt; b.group.position.z += f.vz * dt; b.group.position.y += f.vy * dt; f.vy = Math.max(0.6, f.vy - dt * 0.9); if (f.t > 6) { b.fly = null; b.group.visible = false; } } if (b.group.visible) b.pose(dt, { fly: !!f }); }
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera;
    if (run.disposed || !g || run.phase === 'intro') return;
    dt = Math.min(dt, 0.05);
    const p = cm.entities.person.position;
    hareTrack.animals(run, dt, p);
    // at a print: from above, the rule beside it
    const C = g.card; w.view = clamp(w.view + (C ? dt / 0.55 : -dt / 0.4), 0, 1); w.rule.visible = !!C;
    if (C) {
      const s = Math.sin(C.heading), c = Math.cos(C.heading), y = groundHeight(C.x, C.z), small = innerHeight < 520 ? 0.25 : 0;
      w.eye.set(C.x - s * (0.95 + small), y + 1.6 + small, C.z - c * (0.95 + small)); w.aim.set(C.x + s * (0.12 - small * 0.8), y, C.z + c * (0.12 - small * 0.8));
      const rx = C.x - c * 0.34, rz = C.z + s * 0.34; w.rule.position.set(rx, groundHeight(rx, rz) + OVER + 0.015, rz); w.rule.rotation.set(0, C.heading + Math.PI / 2, 0);
    }
    if (w.view > 0) { const k = ease(w.view); _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.updateMatrixWorld(); }
    const L = w.lens;
    if (L) {
      // (the breath moves the picture, the heart a little on top)
      const b = 0.0016 + 0.017 * g.walker.breath ** 1.4, yaw = L.yaw + b * 0.8 * Math.sin(w.t * 1.7), pitch = L.pitch + b * Math.sin(w.t * (2.1 + 2.4 * g.walker.breath)) + b * 0.16 * Math.sin(w.t * 9);
      L.fov = innerWidth < 1000 ? LENS.small : LENS.fov;
      cam.position.set(p.x + Math.sin(L.yaw) * 0.25, p.y + 1.56, p.z + Math.cos(L.yaw) * 0.25); _a.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      (L.dir ||= new THREE.Vector3()).copy(_a); (L.eye ||= new THREE.Vector3()).copy(cam.position); cam.lookAt(_a.add(cam.position));
      if (cam.fov !== L.fov) { cam.fov = L.fov; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld(); w.white.style.opacity = L.flash > 0.24 ? String((L.flash - 0.24) * 7) : '0'; w.glass.classList.toggle('is-calm', g.walker.breath < 0.35);
    }
    cm.entities.person.mesh.visible = !L; w.shoes.forEach((m) => { m.visible = m.visible && !L; });
    const here = live(run) && !C && !L ? printHere(g, p.x, p.z) : null, q = here && routePoint(here.trail.route, here.s, 0), at = q && { x: q.x, y: groundHeight(q.x, q.z) + 0.35, z: q.z };
    w.badges.show('print', cam, at && onScreen(_a.set(at.x, at.y, at.z), cam) ? at : null, { text: 'Read the track', key: 'Space', tone: 'blue' }, () => hareTrack.use(run));
    const d = g.deer.find((o) => o.state === 'rest' && !o.shot), dp = d && w.deerAt[g.deer.indexOf(d)], far = dp ? Math.hypot(dp.x - p.x, dp.z - p.z) : 99;
    w.badges.show('deer', cam, g.leg >= 3 && live(run) && far < 60 && !L ? { x: dp.x, y: groundHeight(dp.x, dp.z) + 1.35, z: dp.z } : null, { text: msg('Roe deer · {d} m', 'Rehe · {d} m', { d: Math.round(far) }), tone: d?.up ? 'warn' : 'blue', share: d?.alert ?? 0 });
    run.workParticles?.update(dt, cam);
  }
};
export const SNOWSHOE_FEATURES = { hareTrack };
