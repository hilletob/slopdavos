import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted, createShell } from './missions-props.js';
import { CameraShake, FX_SHARE, ParticleBatch } from './missions-fx.js';
import { Cast, OUTFITS, boxOf, neckRing, beanie, part, BONES as B } from './mission-people.js';
import { live, num, onScreen, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { AVA, AVA_TEXT, POST, blockedSlope, createBlasting, elevationFor, fire, flight, stepBlasting } from './missions-data-avalancheur.js';

// js/missions-avalancheur.js
// The runtime of js/missions-data-avalancheur.js (one feature, `avalancheur`): the launcher on its platform with the player
// at its wheel and an observer beside, the sight (a cross on the slope where the arrow would land in still air, with marks
// ten metres apart to hold off against the wind), the telescope, the dashed crowns with their numbers, the windsock and
// the drifting snow that show the wind, the arrow with its trail, the avalanches (js/missions-fx.js) and what stays of
// them on the slope: the crown wall, the bare bed, the lumps of the run-out. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0), RAD = Math.PI / 180;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const FOV = { wide: 46, scope: 11 };
const VIEW = { back: 6.6, side: 1.7, up: 2.6 }; // m: the camera behind the launcher, over the right shoulder

const mat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15, ...o });
const box = (w, h, l, hex, x, y, z) => painted(new THREE.BoxGeometry(w, h, l), hex).translate(x, y, z);
const pipe = (r, l, hex, z, r2 = r, seg = 16) => painted(new THREE.CylinderGeometry(r2, r, l, seg), hex).rotateX(Math.PI / 2).translate(0, 0, z); // (along +z)
const mesh = (parts, m) => { const o = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), m); for (const g of parts) g.dispose(); o.castShadow = o.receiveShadow = true; return o; };

OUTFITS.blaster = {
  top: 0xe8621a, top2: 0x22262d, split: 1.12, hem: 0.88, puff: 0.02, legs: 0x22262d, hands: 0x1b1d22, shoes: 0x1d2025, band: 0xe3e8ec, bands: [1.2, 1.235, 0.95, 0.985],
  gear: (h) => [neckRing(h, 0x22262d), ...beanie(h, 0x22262d, 0xe8621a), part(boxOf(0.055, 0.1, 0.03, 0.1, 1.31, 0.15, -0.12), 0x17181b, B.CHEST)]
};

const CSS = `
.ava-sight { position: fixed; left: 0; top: 0; z-index: 11; pointer-events: none; } .ava-sight[hidden] { display: none; }
.ava-tag { position: fixed; left: 0; top: 0; z-index: 10; pointer-events: none; display: flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 9px; font: 800 13px/1.1 system-ui, sans-serif; color: #201600; background: #ffc83d; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45); white-space: nowrap; }
.ava-tag[hidden] { display: none; } .ava-tag small { font-size: 9px; letter-spacing: 1px; opacity: 0.75; }
.ava-tag[data-s='part'] { background: #ffe39a; } .ava-tag[data-s='blocked'] { background: #ef4b3c; color: #fff; }
.ava-wind { display: flex; align-items: center; gap: 9px; margin-top: 7px; font-size: 11px; font-weight: 600; } .ava-wind > b { width: 86px; font-weight: 600; opacity: 0.78; }
.ava-wind svg { width: 26px; height: 26px; flex: none; } .ava-wind strong { font: 800 15px/1 system-ui, sans-serif; } .ava-wind em { margin-left: auto; font-style: normal; opacity: 0.8; }
.ava-tube { position: fixed; inset: 0; z-index: 9; pointer-events: none; background: radial-gradient(circle at 50% 50%, transparent 0 41vh, rgba(4, 6, 10, 0.92) 42.5vh); } .ava-tube[hidden] { display: none; }
@media (max-width: 820px), (max-height: 520px) { .ava-tag { font-size: 11px; padding: 2px 6px; } .ava-wind { margin-top: 4px; font-size: 10px; gap: 6px; } .ava-wind strong { font-size: 12px; white-space: nowrap; } .ava-wind > b { width: 44px; } .ava-wind svg { width: 20px; height: 20px; } }
`;

// --- The launcher ------------------------------------------------------------------------------------------------------
/** The Avalancheur: a turntable on a timber platform, the long barrel between two cheeks, the gas bottles, the arrows' box */
function buildLauncher() {
  const root = new THREE.Group(), turn = new THREE.Group(), tube = new THREE.Group();
  root.name = 'Avalancheur';
  const deck = [];
  for (let i = -5; i <= 5; i++) deck.push(box(0.27, 0.07, 3.3, i % 2 ? 0x8b6a47 : 0x7d5e3e, i * 0.29, 0.1, 0));
  for (const z of [-1.3, 0, 1.3]) deck.push(box(3.3, 0.16, 0.16, 0x5e4630, 0, 0, z));
  for (const [x, z] of [[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]]) deck.push(painted(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 8), 0x4d3a28).translate(x, -0.75, z));
  // the box with the arrows, two of them standing in it
  deck.push(box(0.5, 0.42, 1.5, 0xc23a22, -1.28, 0.35, -0.55), box(0.54, 0.05, 1.54, 0x9e2c18, -1.28, 0.58, -0.55));
  for (const z of [-0.95, -0.7, -0.45]) deck.push(painted(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8), 0xf1c21b).rotateX(0.05).translate(-1.28, 1.0, z));
  root.add(mesh(deck, mat({ roughness: 0.85, metalness: 0 })));
  const base = [painted(new THREE.CylinderGeometry(0.52, 0.58, 0.14, 24), 0x3a4149).translate(0, 0.2, 0), painted(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 16), 0x4a525b).translate(0, 0.62, 0), box(0.62, 0.12, 0.5, 0x3a4149, 0, 1.02, 0)];
  for (const s of [-1, 1]) base.push(box(0.06, 0.62, 0.34, 0xd9dde1, s * 0.27, 1.35, 0));
  // the gas bottles on the turntable's back, their hose
  for (const s of [-1, 1]) base.push(painted(new THREE.CapsuleGeometry(0.13, 0.8, 4, 14), s < 0 ? 0x2d3a4a : 0x34465a).translate(s * 0.17, 0.75, -0.55), painted(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), 0xb9bec3).translate(s * 0.17, 1.33, -0.55));
  base.push(box(0.6, 0.05, 0.08, 0x24292f, 0, 0.95, -0.55), box(0.26, 0.2, 0.16, 0x1d2126, 0.42, 1.15, -0.1), box(0.2, 0.14, 0.01, 0x7fd3a8, 0.42, 1.17, -0.185));
  // the wheel the barrel is laid with, on the left cheek
  base.push(painted(new THREE.TorusGeometry(0.17, 0.018, 8, 20), 0x15171b).rotateY(Math.PI / 2).translate(0.38, 1.36, -0.12), painted(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), 0x15171b).rotateZ(Math.PI / 2).translate(0.33, 1.36, -0.12));
  turn.add(mesh(base, mat({ roughness: 0.45, metalness: 0.35 })));
  tube.position.y = 1.5;
  tube.add(mesh([pipe(0.1, 3.1, 0xe8ebee, 0.75, 0.1, 20), pipe(0.125, 0.34, 0xd2401f, 2.2, 0.125, 20), pipe(0.135, 0.5, 0x3a4149, -0.6, 0.12, 20), pipe(0.15, 0.09, 0x24292f, -0.88, 0.15, 20), box(0.05, 0.13, 0.42, 0x1d2126, 0, 0.17, 0.1), pipe(0.035, 0.36, 0x1d2126, 0.05).translate(0, 0.25, 0)], mat({ roughness: 0.35, metalness: 0.45 })));
  turn.add(tube); root.add(turn);
  return { root, turn, tube };
}
/** The finned arrow, nose along +z */
function buildArrow() {
  const parts = [pipe(0.045, 1.05, 0xf1c21b, 0, 0.045, 10), pipe(0.05, 0.3, 0xc4241a, 0.62, 0.012, 10)];
  for (const r of [0, Math.PI / 2]) parts.push(painted(new THREE.BoxGeometry(0.3, 0.008, 0.22), 0x20242b).translate(0, 0, -0.46).rotateZ(r));
  const o = mesh(parts, mat({ roughness: 0.5 }));
  o.name = 'AvalancheurArrow';
  return o;
}
function buildSock() {
  const g = new THREE.Group(), arm = new THREE.Group(), parts = [];
  for (let i = 0; i < 5; i++) parts.push(painted(new THREE.CylinderGeometry(0.2 - i * 0.026, 0.226 - i * 0.026, 0.34, 14, 1, true), i % 2 ? 0xf4f5f3 : 0xf0641a).rotateX(Math.PI / 2).translate(0, 0, 0.17 + i * 0.34));
  arm.add(mesh(parts, mat({ side: THREE.DoubleSide, roughness: 0.9, metalness: 0 })));
  arm.position.y = 4.1;
  g.add(mesh([painted(new THREE.CylinderGeometry(0.03, 0.045, 4.4, 8), 0xd9dde1).translate(0, 2, 0)], mat()), arm);
  return { group: g, arm };
}

// --- On the slope -----------------------------------------------------------------------------------------------------------
/** The crown as a dashed line across the slope, laid on the snow */
function crownLine(s) {
  const pos = [], idx = [], dash = 5, gap = 3.2, w = 1 + Math.hypot(s.x - POST.x, s.z - POST.z) / 420;
  for (let a = -s.halfW; a < s.halfW; a += dash + gap) for (let k = 0; k < 2; k++) {
    const a0 = a + (k * dash) / 2, a1 = Math.min(s.halfW, a0 + dash / 2), n = pos.length / 3;
    for (const [u, v] of [[a0, -w], [a1, -w], [a1, w], [a0, w]]) { const x = s.x - s.down.z * u + s.down.x * v, z = s.z + s.down.x * u + s.down.z * v; pos.push(x, groundHeight(x, z) + 2, z); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc21a, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  m.renderOrder = 3; m.name = 'CrownLine';
  return m;
}
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
/** What a slab leaves: the wall at its crown, the bed it ran on, narrowing to the run-out with its lumps. `share`: of the
 *  slab gone; the parts show as the avalanche passes them (setDrawRange, js/missions-avalancheur.js scars) */
function buildScar(s, share) {
  const path = s.path, n = path.length / 2, W = 7, pos = [], col = [], idx = [], from = share < 0.9 ? 2 : 0; // (a hit too low: it breaks further down)
  const rows = [];
  for (let i = from; i < n; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), dx = path[i1 * 2] - path[i0 * 2], dz = path[i1 * 2 + 1] - path[i0 * 2 + 1], l = Math.hypot(dx, dz) || 1;
    rows.push({ x: path[i * 2], z: path[i * 2 + 1], dx: dx / l, dz: dz / l, k: (i - from) / Math.max(1, n - 1 - from) });
  }
  rows.forEach((r, i) => {
    const open = Math.min(1, 0.86 + i * 0.05), half = s.halfW * (share < 0.9 ? 0.62 : 0.96) * open * (1 - 0.42 * r.k);
    for (let j = 0; j < W; j++) {
      const u = (j / (W - 1)) * 2 - 1, rag = (hash(i, j) - 0.5) * (Math.abs(u) > 0.9 ? 5 : 2), a = u * half + rag, back = i === 0 ? -Math.abs(Math.sin(u * 5)) * 2.4 - u * u * -3 : 0;
      const x = r.x - r.dz * a + r.dx * back, z = r.z + r.dx * a + r.dz * back;
      pos.push(x, groundHeight(x, z) + 0.55, z);
      // (the bed: old hard snow, streaked along the fall line; the run-out: dirty lumps)
      const streak = hash(j * 3 + 1, 7) * 0.12, d = 0.74 - streak - (r.k > 0.62 ? 0.07 * hash(i, j + 40) : 0);
      _c.setRGB(d * 0.86, d * 0.93, d * 1.05); col.push(_c.r, _c.g, _c.b);
    }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  // the crown wall: a step of a metre and a half, in its own shade
  const wall = pos.length / 3, high = 1.2 + 0.35 * s.size;
  for (let j = 0; j < W; j++) for (const up of [0, 1]) { pos.push(pos[j * 3], pos[j * 3 + 1] - 0.4 + up * high, pos[j * 3 + 2]); const d = up ? 0.6 : 0.36; col.push(d * 0.8, d * 0.9, d * 1.1); }
  const wi = [];
  for (let j = 0; j < W - 1; j++) { const a = wall + j * 2; wi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex([...wi, ...idx]);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.name = 'AvalancheScar'; m.receiveShadow = true;
  // the lumps of the run-out
  const count = Math.round((QUALITY.mobile ? 24 : 60) * (0.5 + s.size * 0.35) * (share < 0.9 ? 0.6 : 1)), lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardNodeMaterial({ color: 0xc9d4e0, roughness: 0.95, flatShading: true }), count);
  for (let i = 0; i < count; i++) {
    const r = rows[Math.min(rows.length - 1, Math.floor(rows.length * (0.62 + 0.38 * hash(i, 3))))], a = (hash(i, 9) - 0.5) * s.halfW * 1.1, size = 0.5 + hash(i, 5) ** 3 * 2.6, x = r.x - r.dz * a + (hash(i, 6) - 0.5) * 9, z = r.z + r.dx * a + (hash(i, 8) - 0.5) * 9;
    lumps.setMatrixAt(i, _m.compose(_p.set(x, groundHeight(x, z) + size * 0.25, z), _q.setFromEuler(_e.set(hash(i, 1) * 6, hash(i, 2) * 6, 0)), _s.set(size, size * 0.7, size * 1.1)));
  }
  _s.set(1, 1, 1);
  lumps.count = 0; lumps.castShadow = !QUALITY.mobile; lumps.frustumCulled = false;
  return { mesh: m, lumps, count, wall: wi.length, rows: rows.length - 1, row: (W - 1) * 6, t: 0 };
}

/** Where the two on skis cross the way of a slope: as far below its crown as they can be seen from the launcher all along */
function tourWay(s) {
  const eye = groundHeight(POST.x, POST.z) + VIEW.up, seen = (x, z) => { const D = Math.hypot(x - POST.x, z - POST.z), y = groundHeight(x, z) + 1.2; for (let d = 12; d < D - 10; d += 6) { const k = d / D; if (groundHeight(POST.x + (x - POST.x) * k, POST.z + (z - POST.z) * k) > eye + (y - eye) * k) return false; } return true; };
  let best = null;
  for (let i = 8; i < Math.min(s.path.length - 3, 44); i += 2) {
    const x = s.path[i], z = s.path[i + 1], dx = s.path[i + 2] - x, dz = s.path[i + 3] - z, l = Math.hypot(dx, dz) || 1, way = { x, z, ux: -dz / l, uz: dx / l };
    if (!best || [-30, -15, 0, 15, 30].every((u) => seen(x + way.ux * u, z + way.uz * u))) best = way;
  }
  return best;
}

const G = (run) => run.state?.game;

const avalancheur = {
  ownControls: () => true,
  setup(run) {
    styleOnce('avalancheur-css', CSS);
    const cm = run.hooks.controllerManager, w = run.ava = {
      yaw: POST.heading, elev: 0.42, seen: null, look: null, scope: false, zoom: 0, key: {}, tags: [], crowns: [], scars: [], drift: 0, loadK: 0, flag: 0, held: false, t: 0, shots: 0
    };
    w.batch = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 450 : 1100 });
    run.storage(w.batch.mesh); run.cleanups.push(() => w.batch.dispose());
    w.shake = new CameraShake();
    w.y = groundHeight(POST.x, POST.z);
    w.gun = buildLauncher(); w.gun.root.position.set(POST.x, w.y, POST.z); w.gun.root.rotation.y = POST.heading;
    w.arrow = buildArrow(); w.arrow.visible = false; w.glow = createShell();
    w.next = buildArrow(); w.next.visible = false;
    w.sock = buildSock();
    { const a = POST.heading - 0.55, x = POST.x + Math.sin(a) * 7.5, z = POST.z + Math.cos(a) * 7.5; w.sock.group.position.set(x, groundHeight(x, z), z); }
    run.group.add(w.gun.root, w.arrow, w.glow, w.next, w.sock.group);
    // the people: the player at the wheel, the observer, the two on skis under slope 3
    const cast = w.cast = new Cast(run, 4);
    w.me = cast.add({ model: chosenFigure(), outfit: 'blaster', seed: 0.3 });
    w.mate = cast.add({ model: 'm02', outfit: 'blaster', seed: 0.7, tall: 1.02 });
    w.tour = [cast.add({ model: 'm04', outfit: 'skitourer', seed: 0.5 }), cast.add({ model: 'f04', outfit: 'skitourerF', seed: 0.2, female: true })];
    // the display
    w.hud = rescueHud(run, [{ id: 'load', label: 'Launcher', colour: '#4ade80' }, { id: 'time', label: 'Time left', colour: '#7db7ff' }]);
    const wind = el('div', 'ava-wind'), ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '-13 -13 26 26'); path.setAttribute('d', 'M0,-11 L6,2 L2,2 L2,11 L-2,11 L-2,2 L-6,2 Z'); path.setAttribute('fill', '#7fd0ff'); svg.append(path);
    w.wind = { path, speed: el('strong', null, ''), side: el('em', null, '') };
    wind.append(el('b', null, t('Wind')), svg, w.wind.speed, w.wind.side);
    w.hud.root.append(wind);
    w.sight = el('canvas', 'ava-sight'); w.sight.width = 520; w.sight.height = 130; w.sight.hidden = true;
    w.tube = el('div', 'ava-tube'); w.tube.hidden = true;
    document.body.append(w.tube, w.sight);
    run.cleanups.push(() => { w.sight.remove(); w.tube.remove(); for (const o of w.tags) o.node.remove(); });
    run.button('up', null);
    run.actions([
      { id: 'ava-fire', primary: true, label: 'Fire', icon: 'i-fire', keys: ['Space'], keyboard: false, pad: 'a', run: () => avalancheur.fire(run) },
      { id: 'ava-scope', kind: 'toggle', label: 'Telescope', icon: 'i-search', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'x', state: () => w.scope, run: () => avalancheur.look(run) },
      { kind: 'hint', kbd: ['A', 'D', 'W', 'S'], label: 'aim' }, { kind: 'hint', kbd: ['Drag'], label: 'aim' }
    ]);
    // (a click that is no drag fires as well)
    let down = null;
    const canvas = document.getElementById('canvas-container');
    run.listen(canvas, 'pointerdown', (e) => { down = e.pointerType !== 'touch' && e.button === 0 ? { x: e.clientX, y: e.clientY, at: performance.now() } : null; });
    run.listen(canvas, 'pointerup', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.at < 300) avalancheur.fire(run); down = null; });
    run.vehiclePanel({ mode: 'person', label: 'Avalancheur', speed: false, at: () => cm.entities.person.position, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  reset(run) {
    const w = run.ava, cm = run.hooks.controllerManager, cs = run.hooks.cameraSystem;
    run.state.game = createBlasting(groundHeight, 1 + Math.floor(Math.random() * 1e6));
    const g = G(run);
    for (const s of w.scars) { for (const o of [s.mesh, s.lumps]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } s.lumps.dispose(); }
    for (const c of w.crowns) { c.removeFromParent(); c.geometry.dispose(); c.material.dispose(); }
    for (const o of w.tags) o.node.remove();
    w.scars = []; w.batch.clear(); w.shake.clear();
    w.crowns = g.slopes.map((s) => { const c = crownLine(s); run.group.add(c); return c; });
    w.tags = g.slopes.map((s) => { const node = el('div', 'ava-tag'); node.append(document.createTextNode(String(s.id)), el('small', null, '●'.repeat(s.size))); node.hidden = true; document.body.append(node); return { node, at: new THREE.Vector3(s.x, groundHeight(s.x, s.z) + 16, s.z), state: '' }; });
    // (laid on the middle of the slopes to start with, still on none of them)
    const first = { x: -1290, z: -1890 };
    Object.assign(w, { yaw: Math.atan2(first.x - POST.x, first.z - POST.z), elev: elevationFor(groundHeight, first) ?? 0.5, look: null, scope: false, zoom: 0, held: true, loadK: 1, flag: 0 });
    w.way = tourWay(g.slopes[AVA.tourers.zone]);
    w.arrow.visible = w.glow.visible = w.next.visible = false;
    w.hud.root.hidden = false; w.hud.clear();
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => { const p = cm.entities.person; p.position.set(POST.x, w.y, POST.z); p.speed = 0; p.verticalVel = 0; };
    cm.personPoser = (_dt, p) => { p.rig.placed = true; };
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    w.seen = null;
  },
  key(run, e) {
    if (run.phase === 'intro' || !['Space', 'KeyF', 'KeyQ'].includes(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    if (e.repeat) return;
    if (e.code === 'KeyQ') avalancheur.look(run); else avalancheur.fire(run);
  },
  look(run) { if (!live(run)) return; run.ava.scope = !run.ava.scope; run.hooks.actions?.notify(); },
  fire(run) {
    const g = G(run), w = run.ava;
    if (!live(run) || !g) return;
    if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
    fire(g, w.yaw, w.elev);
    avalancheur.events(run, g);
  },
  /** The barrel laid by dragging, the stick or the keys: finer in the telescope */
  aim(run, dt, cm) {
    const w = run.ava, cs = run.hooks.cameraSystem, k = cm.keys, fine = w.scope ? 0.34 : 1;
    const dy = cs.orbitYawOffset || 0, dp = cs.orbitPitchOffset || 0;
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    const x = num(k.left) - num(k.right), y = num(k.forward) - num(k.backward);
    w.push = x || y ? Math.min(1, (w.push || 0.18) + dt * 0.9) : 0; // (a tap is a small correction, held it gathers pace)
    w.yaw += (dy * 0.42 + x * 0.4 * w.push * dt) * fine;
    w.elev = clamp(w.elev - dp * 0.42 * fine + y * 0.34 * w.push * fine * dt, AVA.elev[0] * RAD, AVA.elev[1] * RAD);
    let a = w.yaw - POST.heading; a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2;
    w.yaw = POST.heading + clamp(a, -0.95, 0.95);
  },
  update(run, ctx, dt, cm) {
    const w = run.ava, g = G(run);
    if (!g || !live(run)) return;
    avalancheur.aim(run, dt, cm);
    w.at = flight(groundHeight, w.yaw, w.elev);
    if (run.phase !== 'running') return;
    stepBlasting(g, Math.min(dt, 0.1));
    avalancheur.events(run, g);
  },
  events(run, g) {
    const w = run.ava, H = w.hud, d = (x, z) => Math.hypot(x - POST.x, z - POST.z);
    for (const e of g.events.splice(0)) {
      if (e.kind === 'fire') { run.audio?.thump?.(0.8); w.kick = 1; w.loadK = 0; avalancheur.puff(run); }
      else if (e.kind === 'refused') { if (e.why === 'reload' || e.why === 'flying') H.flash('Not loaded yet', '', 0.9); }
      else if (e.kind === 'halt') { H.flash(AVA_TEXT.halt(e), 'is-bad', 2.4); }
      else if (e.kind === 'impact') {
        const D = d(e.x, e.z);
        w.batch.blast(e.x, e.y, e.z, { scale: 1.1 }); run.audio?.boom?.(D, 1);
        w.shake.kick(CameraShake.strengthAt(D), { delay: D / 340, seconds: 0.9 });
      } else if (e.kind === 'miss') H.flash(AVA_TEXT.miss(e), 'is-bad', 3);
      else if (e.kind === 'release' || e.kind === 'chain') {
        const s = e.slope, D = d(s.x, s.z), big = e.share >= 0.9 || s.left <= 0;
        const send = () => {
          w.batch.avalanche(s.x, s.z, { count: Math.round((190 + 90 * s.size) * FX_SHARE * (big ? 1 : 0.5)), seconds: 6.5, spread: s.halfW * 0.8, run: AVA.pathLength, width: s.halfW * (big ? 2 : 1.2), crack: true });
          run.audio?.rumble?.(D, { seconds: 6 + s.size, delay: 0.4 });
          w.shake.kick(CameraShake.strengthAt(D, 0.3), { delay: D / 340 + 0.8, seconds: 4 + s.size });
          const scar = buildScar(s, big ? 1 : e.share);
          scar.mesh.geometry.setDrawRange(0, 0); run.group.add(scar.mesh, run.storage(scar.lumps)); w.scars.push(scar);
        };
        if (e.kind === 'chain') w.later = { in: 3.2, send }; else send();
        H.flash(e.kind === 'chain' ? AVA_TEXT.chain(e) : AVA_TEXT.release(e), e.hit === 'part' ? '' : e.hit === 'bull' || e.kind === 'chain' ? 'is-gold' : 'is-good', 2.6);
      } else if (e.kind === 'wind') { if (live(run)) H.flash('The wind is turning', '', 1.6); }
      else if (e.kind === 'tourers') H.flash(AVA_TEXT.tourers(e.slope), 'is-bad', 3.4);
      else if (e.kind === 'clear') H.flash(AVA_TEXT.clear(e.slope), 'is-good', 2);
      else if (e.kind === 'over') { w.scope = false; H.flash(e.why === 'clear' ? 'All seven slopes are down!' : e.why === 'time' ? 'Time is up' : 'That was the last arrow', e.why === 'clear' ? 'is-gold' : '', 3); }
    }
  },
  /** The gas out of the muzzle: a white breath of frost */
  puff(run) {
    const w = run.ava, c = Math.cos(w.elev), dx = Math.sin(w.yaw) * c, dy = Math.sin(w.elev), dz = Math.cos(w.yaw) * c;
    for (let i = 0; i < 16 * FX_SHARE; i++) { const v = 4 + Math.random() * 12; w.batch.spawn({ x: POST.x + dx * 2.6, y: w.y + 1.7 + dy * 2.6, z: POST.z + dz * 2.6, vx: dx * v + (Math.random() - 0.5) * 2, vy: dy * v + (Math.random() - 0.5) * 2, vz: dz * v + (Math.random() - 0.5) * 2, drag: 3.2, life: 0.7 + Math.random() * 0.8, size0: 0.25, size1: 1.7, alpha: 0.55, r: 0.95, g: 0.97, b: 1, kind: 'smoke' }); }
  },
  after(run, ctx, dt) {
    const w = run.ava, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    if (w.later && (w.later.in -= dt) <= 0) { const s = w.later.send; w.later = null; s(); }
    const cam = ctx.camera;
    w.at ??= flight(groundHeight, w.yaw, w.elev);
    if (run.phase !== 'intro') avalancheur.camera(run, cam, dt);
    avalancheur.gun(run, g, dt);
    avalancheur.people(run, g, dt);
    for (const s of w.scars) {
      // (it runs at some 30 m/s: the bed shows behind the front, the lumps once it stands)
      s.t += dt;
      const n = clamp(Math.floor((s.t * 30) / 10), 0, s.rows);
      s.mesh.geometry.setDrawRange(0, s.t < 0.15 ? 0 : s.wall + n * s.row);
      s.lumps.count = Math.round(s.count * clamp((s.t - 9) / 5, 0, 1));
    }
    w.batch.update(dt, cam);
    avalancheur.overlay(run, g, cam, dt);
  },
  camera(run, cam, dt) {
    const w = run.ava, tgt = w.at;
    const L = w.look || (w.look = { x: tgt.x, y: tgt.y, z: tgt.z }), k = 1 - Math.exp(-dt * 9);
    L.x += (tgt.x - L.x) * k; L.y += (tgt.y - L.y) * k; L.z += (tgt.z - L.z) * k;
    w.zoom += ((w.scope ? 1 : 0) - w.zoom) * (1 - Math.exp(-dt * 12));
    const a = Math.atan2(L.x - POST.x, L.z - POST.z), s = Math.sin(a), c = Math.cos(a), z = w.zoom, back = VIEW.back * (1 - z) + 0.4 * z, side = VIEW.side; // (the telescope: beside the barrel)
    cam.position.set(POST.x - s * back - c * side, w.y + VIEW.up + 0.1 * z, POST.z - c * back + s * side);
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 1.7);
    // (wide: the slope in the upper half, the launcher below it)
    cam.lookAt(L.x, L.y - (1 - z) * Math.hypot(L.x - POST.x, L.z - POST.z) * 0.18, L.z);
    const fov = FOV.wide + (FOV.scope - FOV.wide) * z;
    if (w.fov0 === undefined) { w.fov0 = cam.fov; run.cleanups.push(() => { cam.fov = w.fov0; cam.updateProjectionMatrix(); }); }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    w.shake.apply(cam, dt);
  },
  gun(run, g, dt) {
    const w = run.ava, { turn, tube } = w.gun;
    turn.rotation.y = w.yaw - POST.heading;
    w.kick = Math.max(0, (w.kick || 0) - dt * 3.5);
    tube.rotation.x = -w.elev; tube.position.z = -0.12 * w.kick;
    // the arrow in flight
    const s = g.shell;
    w.arrow.visible = w.glow.visible = !!s;
    if (s) {
      w.arrow.position.set(s.x, s.y, s.z); w.arrow.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz); w.arrow.scale.setScalar(2.2);
      w.glow.position.set(s.x, s.y, s.z); w.glow.scale.setScalar(clamp(Math.hypot(s.x - POST.x, s.z - POST.z) / 160, 0.12, 2.2));
      w.trail = (w.trail || 0) + dt * 70 * FX_SHARE;
      while (w.trail >= 1) { w.trail--; w.batch.trail(s.x, s.y, s.z); }
    }
    // the wind: the sock, the snow drifting over the shoulder
    const v = Math.hypot(g.wind.x, g.wind.z), a = Math.atan2(g.wind.x, g.wind.z);
    w.sock.arm.rotation.set(clamp(1.25 - v * 0.15, 0.05, 1.25) + 0.05 * Math.sin(w.t * 5), a + 0.09 * Math.sin(w.t * 3.1) + 0.05 * Math.sin(w.t * 7.7), 0, 'YXZ');
    w.sock.group.visible = w.zoom < 0.5;
    w.drift += dt * v * 3.2 * FX_SHARE;
    while (w.drift >= 1) {
      w.drift--;
      const x = POST.x + Math.sin(w.yaw) * (14 + Math.random() * 34) + (Math.random() - 0.5) * 26 - g.wind.x, z = POST.z + Math.cos(w.yaw) * (14 + Math.random() * 34) + (Math.random() - 0.5) * 26 - g.wind.z;
      w.batch.spawn({ x, y: groundHeight(x, z) + 0.25 + Math.random() * 0.8, z, vx: g.wind.x * 1.1, vy: 0.1, vz: g.wind.z * 1.1, life: 1.3 + Math.random(), size0: 0.25, size1: 1.1, alpha: 0.16, r: 0.95, g: 0.97, b: 1, kind: 'dust' });
    }
  },
  /** The player at the wheel; the observer with the arrows: he lays the next one into the barrel, then looks out */
  people(run, g, dt) {
    const w = run.ava, { me, mate } = w, a = w.yaw, s = Math.sin(a), c = Math.cos(a), at = (r, f) => ({ x: POST.x + c * r + s * f, z: POST.z - s * r + c * f }), deck = () => w.y + 0.14;
    const p = at(0.72, -0.42), first = !me.shown;
    me.shown = mate.shown = true;
    if (first) { me.place(p.x, p.z, a, deck); const q = at(-1.0, -1.2); mate.place(q.x, q.z, a, deck); }
    me.step(dt, p.x, p.z, a - 0.35, deck);
    const wheel = at(0.4, -0.12 + 0.12), wy = w.y + 1.36;
    me.reach(1, _a.set(wheel.x - s * 0.05, wy + 0.12, wheel.z - c * 0.05), _b.set(-s, -1, -c)); me.reach(0, _a.set(wheel.x + s * 0.12, wy - 0.08, wheel.z + c * 0.12), _b.set(-s, -1, -c));
    me.look(dt, g.shell || w.at);
    // loading: from the box to the breech and back
    const L = AVA.reloadS, k = g.reload > 0 ? 1 - g.reload / L : 1, loading = g.shells > 0 && k < 0.97, toBreech = loading && k > 0.42 && k < 0.92;
    const q = toBreech ? at(-0.62, -1.15) : at(-1.05, -1.25);
    mate.walk(dt, q.x, q.z, 1.2, toBreech ? a + 0.5 : a + (loading ? -0.4 : 0.1), deck);
    w.next.visible = loading && k > 0.2;
    if (w.next.visible) {
      // the arrow in both hands, then pushed into the barrel's end
      const e = clamp((k - 0.62) / 0.3, 0, 1), ce = Math.cos(w.elev), se = Math.sin(w.elev);
      const mx = mate.x, mz = mate.z, hold = _p.set(mx + s * 0.34 + c * 0.1, w.y + 1.18, mz + c * 0.34 - s * 0.1), back = _a.set(POST.x - s * ce * (1.55 - e * 1.1), w.y + 1.5 - se * (1.55 - e * 1.1), POST.z - c * ce * (1.55 - e * 1.1));
      const f = clamp((k - 0.5) / 0.12, 0, 1);
      w.next.position.copy(hold).lerp(back, f * f * (3 - 2 * f));
      w.next.rotation.set(-w.elev * f, a, 0, 'YXZ');
      const n = w.next.position, h = 0.22;
      mate.reach(0, _b.set(n.x + s * h, n.y, n.z + c * h), UP.clone().negate(), 1); mate.reach(1, _b.set(n.x - s * h, n.y, n.z - c * h), UP.clone().negate(), 1);
      mate.look(dt, n);
    } else mate.look(dt, g.shell || w.at);
    // the two on skis
    const on = g.tourers.on, W = w.way;
    w.tour.forEach((f, i) => {
      const u = -30 + g.tourers.k * 60 - i * 3.4, x = W.x + W.ux * u, z = W.z + W.uz * u;
      if (on && !f.shown) f.place(x, z, Math.atan2(W.ux, W.uz), (_o, X, Z) => groundHeight(X, Z));
      f.shown = on;
      if (on) f.step(dt, x, z, Math.atan2(W.ux, W.uz), (_o, X, Z) => groundHeight(X, Z));
    });
    w.cast.flush();
  },
  /** The sight, the slopes' numbers, the panel */
  overlay(run, g, cam, dt) {
    const w = run.ava, on = live(run), blocked = blockedSlope(g), W = globalThis.innerWidth || 1280, H = globalThis.innerHeight || 720;
    g.slopes.forEach((s, i) => {
      const o = w.tags[i], state = s.left <= 0 ? 'gone' : s === blocked ? 'blocked' : s.left < 1 ? 'part' : 'open', c = w.crowns[i];
      c.visible = on && state !== 'gone';
      c.material.color.setHex(state === 'blocked' ? 0xff4a3a : 0xffc21a);
      const seen = on && state !== 'gone' && onScreen(_a.copy(o.at), cam);
      if (o.node.hidden === seen) o.node.hidden = !seen;
      if (o.state !== state) { o.state = state; o.node.dataset.s = state; }
      if (seen) o.node.style.transform = `translate(${((_a.x + 1) / 2 * W).toFixed(1)}px, ${((1 - _a.y) / 2 * H).toFixed(1)}px) translate(-50%, -100%)`;
    });
    const D = Math.hypot(w.at.x - cam.position.x, w.at.y - cam.position.y, w.at.z - cam.position.z), px = H / 2 / Math.tan((cam.fov * RAD) / 2) / D, show = on && !g.over && onScreen(_a.set(w.at.x, w.at.y, w.at.z), cam);
    if (w.sight.hidden === show) w.sight.hidden = !show;
    if (show) {
      w.sight.style.transform = `translate(${((_a.x + 1) / 2 * W).toFixed(1)}px, ${((1 - _a.y) / 2 * H).toFixed(1)}px) translate(-50%, -50%)`;
      const ready = g.reload <= 0 && !g.shell && g.shells > 0, key = `${px.toFixed(1)}|${Math.round(D)}|${ready}`;
      if (key !== w.drawn) { w.drawn = key; avalancheur.draw(w.sight, px, D, ready); }
    }
    const tube = w.zoom > 0.6;
    if (w.tube.hidden === tube) w.tube.hidden = !tube;
    if (run.phase === 'intro') return;
    // the wind as the shooter feels it: up is away from him
    const v = Math.hypot(g.wind.x, g.wind.z), rel = Math.atan2(g.wind.x, g.wind.z) - w.yaw, cross = -Math.sin(rel) * v;
    w.wind.path.setAttribute('transform', `rotate(${(-rel / RAD).toFixed(0)}) scale(${(0.7 + v * 0.035).toFixed(2)})`);
    const sp = `${Math.round(v)} m/s`, side = Math.abs(cross) < 1 ? '' : t(cross > 0 ? 'pushes to the right' : 'pushes to the left');
    if (w.wind.speed.textContent !== sp) w.wind.speed.textContent = sp;
    if (w.wind.side.textContent !== side) w.wind.side.textContent = side;
    const left = Math.max(0, AVA.limitS - g.t);
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: {
      load: { f: g.reload > 0 ? 1 - g.reload / AVA.reloadS : 1, text: `${g.shells}`, colour: g.reload > 0 ? '#ffc83d' : '#4ade80', low: g.shells <= 2 },
      time: { f: left / AVA.limitS, text: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, low: left < 30 }
    } });
  },
  /** The cross and the marks: one every ten metres at that distance, up to fifty either side, and the distance */
  draw(canvas, px, D, ready) {
    const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, ink = ready ? '#ffffff' : 'rgba(255,255,255,0.55)';
    x.clearRect(0, 0, W, H);
    x.lineCap = 'round'; x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 4; x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = 2;
    const line = (a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
    x.beginPath(); x.arc(cx, cy, 11, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, 2, 0, Math.PI * 2); x.fill();
    line(cx, cy - 26, cx, cy - 11); line(cx, cy + 11, cx, cy + 20);
    const end = Math.min(5, Math.floor((W / 2 - 14) / (px * 10)));
    if (end > 0) for (const s of [-1, 1]) {
      line(cx + s * 11, cy, cx + s * end * px * 10, cy);
      for (let i = 1; i <= end; i++) { const X = cx + s * i * px * 10, h = i % 2 ? 5 : 8; if (Math.abs(X - cx) > 14) line(X, cy - h, X, cy + h); }
    }
    x.font = '700 12px system-ui, sans-serif'; x.textAlign = 'center';
    if (px * 20 > 30) for (const s of [-1, 1]) for (let i = 2; i <= end; i += 2) x.fillText(String(i * 10), cx + s * i * px * 10, cy + 24);
    x.fillText(`${Math.round(D / 10) * 10} m`, cx, cy + 40);
  },
  teardown(run) {
    const cs = run.hooks.cameraSystem;
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0.09; // (js/cameras.js: the chase camera's own)
  }
};

export const AVALANCHEUR_FEATURES = { avalancheur };
