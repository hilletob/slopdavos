import * as THREE from 'three/webgpu';
import { attribute, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parkTreeSites } from './city-grid.js';
import { sunVector } from './solar.js';
import { surfaceHeight as survey } from './terrain.js';
import { TLM_TREES } from './tlm-trees-data.js';
import { inFlatRing as inRing } from './ring.js';
import { multiplier } from './missions-data-snowwork.js';
import { SHROOM, createShrooms, examine, kindName, kneelAt, layOut, leave, nearShroom, sightings, stepShrooms, take } from './missions-data-mushrooms.js';
import { MUSHROOM_KINDS, mushroomGeometry } from './mushroom-models.js';
import { Cast, OUTFITS } from './mission-people.js';
import { onScreen, rescueHud, styleOnce } from './missions-blaulicht.js';
import { Badges, boxAt, chime, live, tone, vertexMat } from './police-kit.js';
import { painted } from './missions-props.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-mushrooms.js
// The runtime of the mushrooms in the Dischma forest (js/missions-data-mushrooms.js has the rules, js/mushroom-models.js the
// mushrooms): what grows between the trees; on one's knees the camera close to the moss, the mushroom turned over and cut open in
// front of it, and the card with what one sees; the control's table, where the basket is laid out one by one.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k), hash = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
// (the ground as it is drawn and walked on: a hand's breadth over the survey, js/controllers.js getGroundHeight)
const surfaceHeight = (x, z) => survey(x, z) + 0.09;
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const BIGGER = 1.55; // (than life: one has to find them on a screen)
const FELT = 0.8; // m: the moss one kneels in
const CSS = `
.mu-card { position: fixed; left: 50%; bottom: calc(84px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 40; width: min(620px, calc(100vw - 20px)); padding: 11px 15px 13px; font: 600 14px/1.35 system-ui, sans-serif; } .mu-card[hidden] { display: none; }
.mu-lines { min-height: 58px; } .mu-lines > div::before { content: '·'; margin-right: 7px; opacity: 0.6; } .mu-lines > div:last-child { color: #ffe0a3; }
.mu-acts { display: flex; gap: 8px; margin-top: 9px; } .mu-act { flex: 1; padding: 9px 6px 10px; border-radius: 10px; background: rgba(255, 255, 255, 0.13); text-align: center; cursor: pointer; font: 700 13px/1.15 system-ui, sans-serif; touch-action: none; user-select: none; } .mu-act kbd { font: 700 11px/1 ui-monospace, monospace; background: rgba(255, 255, 255, 0.2); border-radius: 4px; padding: 2px 5px; margin-right: 6px; } .touch-enabled .mu-act kbd { display: none; }
.mu-act.is-off { opacity: 0.35; pointer-events: none; } .mu-act.is-take { background: #17814f; } .mu-act.is-leave { background: #7b4a2b; }
@media (max-width: 820px), (max-height: 520px) { .mu-card { bottom: 8px; padding: 7px 10px 9px; font-size: 12px; } .mu-lines { min-height: 0; } .mu-act { font-size: 11.5px; padding: 8px 4px; } .mu-acts { gap: 6px; margin-top: 6px; } }
`;
OUTFITS.shroomLady = { top: 0x4d6b45, hem: 0.86, puff: 0.014, legs: 0x4a4038, shoes: 0x2e2620, hair: 0xb9bcc0 };

let _forest = null;
function forest() {
  if (_forest) return _forest;
  const F = SHROOM.field, near = (v, i, r) => (i % 2 === 0 ? v > F.x0 - 600 && v < F.x1 + 600 && r[i + 1] > F.z0 - 600 && r[i + 1] < F.z1 + 600 : false);
  const areas = (TLM_TREES?.areas || []).filter((a) => a.kind === 'forest' && a.rings[0].some(near));
  return (_forest = (x, z) => areas.some((a) => { let c = false; for (const r of a.rings) if (inRing(r, x, z)) c = !c; return c; }));
}

/** Does the noon sun reach the ground at x, z? A ray up to it past the crowns: cones from a metre over the ground to the tree's top */
let _trees = null;
function lit(x, z) {
  const F = SHROOM.field, S = lit.sun ||= sunVector(14 * 60, 0, {});
  _trees ||= (parkTreeSites || []).filter((q) => q.scale > 0.4 && q.x > F.x0 - 25 && q.x < F.x1 + 25 && q.z > F.z0 - 25 && q.z < F.z1 + 25).map((q) => ({ x: q.x, z: q.z, y: survey(q.x, q.z), h: 15 * q.scale, r: 3.2 * q.scale }));
  const y0 = survey(x, z);
  return !_trees.some((q) => {
    if (Math.hypot(q.x - x, q.z - z) > 22) return false;
    for (let s = 0.5; s < 20; s += 0.7) { const f = (y0 + S.y * s - q.y) / q.h; if (f > 0.06 && f < 1 && Math.hypot(x + S.x * s - q.x, z + S.z * s - q.z) < q.r * (1.05 - f)) return true; }
    return false;
  });
}
// (the wood's floor is dark, the game's shade darker: the mushrooms keep some light of their own, so that the caps are what one finds)
const glow = (m, k) => { m.emissiveNode = vertexColor().rgb.mul(k); return m; };

/** Moss round every mushroom: dark and matt, thinning out into the ground at an uneven edge */
function buildCushions(run, items) {
  const R = 7, S = 22, N = R * S + 1, pos = new Float32Array(items.length * N * 3), col = new Float32Array(items.length * N * 3), fade = new Float32Array(items.length * N), idx = [], deep = new THREE.Color(0x27331a), pale = new THREE.Color(0x4b5a30), _k = new THREE.Color();
  items.forEach((m, n) => {
    const o = n * N, big = 0.42 + 0.3 * hash(n + 0.3);
    const put = (i, px, pz, r) => { const h = hash(i * 1.7 + n * 3.1); pos.set([px, surfaceHeight(px, pz) + 0.012 + 0.028 * h * (1 - r), pz], (o + i) * 3); _k.copy(deep).lerp(pale, h); col.set([_k.r, _k.g, _k.b], (o + i) * 3); fade[o + i] = r >= 1 ? 0 : clamp(1.25 - r * r * 1.25 - 0.55 * r * hash(i * 2.3 + n), 0, 0.95); };
    put(0, m.x, m.z, 0);
    for (let k = 0; k < S; k++) {
      // (lobes: no two of them round)
      const a = (k / S) * Math.PI * 2, l = big * (1 + 0.24 * Math.sin(a * 2 + n) + 0.16 * Math.sin(a * 5 + n * 2.7) + 0.2 * (hash(k * 5.3 + n) - 0.5)); idx.push(o, o + 1 + ((k + 1) % S), o + 1 + k);
      for (let i = 0; i < R; i++) { const r = (i + 1) / R; put(1 + i * S + k, m.x + Math.cos(a) * r * l, m.z + Math.sin(a) * r * l, r); if (i) { const p = o + 1 + (i - 1) * S + k, q = o + 1 + (i - 1) * S + ((k + 1) % S); idx.push(p, q, p + S, q, q + S, p + S); } }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('fade', new THREE.BufferAttribute(fade, 1)); g.setIndex(idx); g.computeVertexNormals();
  const mat = vertexMat({ roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mat.opacityNode = attribute('fade', 'float');
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'MossCushions'; run.group.add(mesh);
  // (the one under the knees gives way to the fine moss)
  const at = { n: -1, was: null };
  return { mesh, free(n) { if (n === at.n) return; const p = g.attributes.position; if (at.was) p.array.set(at.was, at.n * N * 3); at.n = n; at.was = n < 0 ? null : p.array.slice(n * N * 3, (n + 1) * N * 3); if (n >= 0) for (let i = 0; i < N; i++) p.array[(n * N + i) * 3 + 1] -= 3; p.needsUpdate = true; } };
}

/** The control: a table with a cloth, a tray for the good ones and one for the rest, the scales, the sign on a post */
function buildTable(run) {
  const T = SHROOM.table, x = T.x + 2.3, z = T.z - 0.4, y = surfaceHeight(x, z), parts = [], P = (g) => parts.push(g.index ? g.toNonIndexed() : g);
  for (const s of [-1, 1]) for (const k of [-1, 1]) P(boxAt(0.05, 0.76, 0.06, 0x7a5a38, k * 0.32, 0.38, s * 0.85, 0, 0, k * 0.16));
  P(boxAt(0.86, 0.035, 2.15, 0x9a7448, 0, 0.765, 0)); P(boxAt(0.9, 0.012, 2.2, 0xe9e4d6, 0, 0.79, 0)); for (const s of [-1, 1]) P(boxAt(0.012, 0.2, 2.2, 0xd9d3c2, s * 0.45, 0.69, 0));
  for (let i = 0; i < 5; i++) P(boxAt(0.905, 0.0135, 0.05, 0xb4453a, 0, 0.7905, -0.9 + i * 0.45));
  // the trays: wood with a rim; the scales at the end
  const tray = (at, hex, l) => { P(boxAt(0.5, 0.012, l, hex, -0.08, 0.803, at)); for (const s of [-1, 1]) { P(boxAt(0.012, 0.04, l, 0x7a5a38, -0.08 + s * 0.25, 0.817, at)); P(boxAt(0.5, 0.04, 0.012, 0x7a5a38, -0.08, 0.817, at + s * l / 2)); } };
  tray(-0.36, 0xc9b184, 1.02); tray(0.52, 0x8f8a84, 0.56);
  P(boxAt(0.22, 0.06, 0.2, 0x2f3b44, 0.1, 0.827, 0.95)); P(boxAt(0.24, 0.012, 0.18, 0xd7dbdd, 0.1, 0.865, 0.95));
  // the sign
  P(painted(new THREE.CylinderGeometry(0.035, 0.04, 2.3, 9).translate(0.3, 1.15, 1.45), 0x6b4d30));
  const mesh = new THREE.Mesh(mergeGeometries(parts), vertexMat({ roughness: 0.85 })); for (const g of parts) g.dispose();
  mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'MushroomControl';
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f5efdf'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#6b4d30'; g.lineWidth = 16; g.strokeRect(8, 8, 496, 240); g.fillStyle = '#2a2118'; g.textAlign = 'center'; g.font = '800 60px system-ui, sans-serif'; g.fillText(t('Mushroom control'), 256, 110, 460); g.font = '600 34px system-ui, sans-serif'; g.fillText(t('Free of charge · 2 kg per person'), 256, 180, 460);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })); sign.position.set(0.255, 2.0, 1.45); sign.rotation.y = -Math.PI / 2; sign.castShadow = true;
  const root = new THREE.Group(); root.add(mesh, sign); root.position.set(x, y, z); run.group.add(root);
  return { root, x, y, z };
}
/** Where one kneels: moss with tufts and needles, laid onto the ground under it */
function buildMoss(run) {
  const R = 14, S = 26, pos = new Float32Array((R * S + 1) * 3), col = new Float32Array((R * S + 1) * 3), idx = [];
  for (let k = 0; k < S; k++) { idx.push(0, 1 + ((k + 1) % S), 1 + k); for (let i = 0; i < R - 1; i++) { const a = 1 + i * S + k, b = 1 + i * S + ((k + 1) % S); idx.push(a, b, a + S, b, b + S, a + S); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const ground = new THREE.Mesh(g, vertexMat({ roughness: 1 })); ground.receiveShadow = true; ground.frustumCulled = false;
  // (a tuft: a star of fine points)
  const spikes = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, lean = i ? 0.35 + 0.5 * hash(i) : 0; return new THREE.ConeGeometry(0.2, 1.5 + 0.5 * hash(i + 4), 4, 1, true).translate(0, 0.72, 0).rotateX(lean).rotateY(a); }), tuft = mergeGeometries(spikes); for (const q of spikes) q.dispose();
  const tufts = run.storage(new THREE.InstancedMesh(tuft, new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), 260)), needle = run.storage(new THREE.InstancedMesh(new THREE.BoxGeometry(0.0016, 0.0012, 0.026), new THREE.MeshStandardNodeMaterial({ color: 0x8a6238, roughness: 1 }), 170));
  for (const m of [tufts, needle]) { m.receiveShadow = true; m.frustumCulled = false; }
  tufts.setColorAt(0, _c.setHex(0xffffff));
  const root = new THREE.Group(); root.add(ground, tufts, needle); root.visible = false; run.group.add(root);
  return {
    root,
    lay(x, z, seed) {
      root.position.set(0, 0, 0); root.visible = true;
      const put = (i, px, pz, r) => { const n = hash(i * 1.7 + seed), y = surfaceHeight(px, pz) + 0.012 + 0.03 * n * (1 - r) - 0.05 * r ** 4; pos.set([px, y, pz], i * 3); _c.setHex(0x55702a).lerp(new THREE.Color(0x7d8a3a), n).lerp(new THREE.Color(0x5a4630), clamp((r - 0.55) * 1.6 + 0.4 * (hash(i + 3) - 0.5), 0, 1)); col.set([_c.r, _c.g, _c.b], i * 3); };
      put(0, x, z, 0); for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const r = (i + 1) / R, a = (k / S) * Math.PI * 2; put(1 + i * S + k, x + Math.cos(a) * r * FELT, z + Math.sin(a) * r * FELT, r); }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
      for (let i = 0; i < tufts.count; i++) { const a = hash(i + seed) * 6.283, r = (0.075 + 0.6 * hash(i * 3 + seed)) * FELT, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = 0.009 + 0.012 * hash(i * 7 + seed); tufts.setMatrixAt(i, _m.compose(_p.set(px, surfaceHeight(px, pz) + 0.022, pz), _q.setFromAxisAngle(UP, a), _s.set(s * 1.3, s, s * 1.3))); tufts.setColorAt(i, _c.setHex(0x5d7a2c).lerp(new THREE.Color(0x93a548), hash(i * 5 + seed))); }
      for (let i = 0; i < needle.count; i++) { const a = hash(i * 2 + seed) * 6.283, r = (0.05 + 0.66 * hash(i * 11 + seed)) * FELT, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; needle.setMatrixAt(i, _m.compose(_p.set(px, surfaceHeight(px, pz) + 0.044, pz), _q.setFromEuler(new THREE.Euler(0.4 * (hash(i) - 0.5), hash(i + 9) * 6.28, 0)), _s.set(1, 1, 1))); }
      tufts.instanceMatrix.needsUpdate = tufts.instanceColor.needsUpdate = needle.instanceMatrix.needsUpdate = true;
    }
  };
}
function buildCard(run, act) {
  const root = el('div', 'panel mu-card'), lines = el('div', 'mu-lines'), acts = el('div', 'mu-acts'), B = {};
  for (const [id, key, label, cls] of [['under', '1', 'Turn it over', ''], ['cut', '2', 'Cut it open', ''], ['take', 'Space', 'Into the basket', ' is-take'], ['leave', 'S', 'Leave it', ' is-leave']]) {
    const b = B[id] = el('div', `mu-act${cls}`); b.append(el('kbd', null, key), el('span', null, t(label)));
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); act(id); }); acts.append(b);
  }
  root.append(lines, acts); root.hidden = true; document.body.append(root); run.cleanups.push(() => root.remove());
  let shown = '';
  return {
    update(g) {
      const m = g.at; root.hidden = !m; if (!m) { shown = ''; return; }
      const key = `${m.i}${m.under}${m.cut}`;
      if (shown !== key) { shown = key; lines.replaceChildren(...sightings(m).map((s) => el('div', null, t(s)))); }
      for (const id of ['under', 'cut']) B[id].classList.toggle('is-off', !!g.act || m[id]);
      for (const id of ['take', 'leave']) B[id].classList.toggle('is-off', !!g.act);
    }
  };
}

const mushrooms = {
  setup(run) {
    styleOnce('mushroom-css', CSS);
    const cm = run.hooks.controllerManager, w = run.work = { t: 0, view: 0, fov0: 0, hand: null, laid: [], held: false, eye: new THREE.Vector3(), aim: new THREE.Vector3(), turn: 0, open: 0, mat: vertexMat({ roughness: 0.62, side: THREE.DoubleSide }) };
    const own = glow(vertexMat({ roughness: 0.62, side: THREE.DoubleSide }), 0.42);
    w.fields = Object.fromEntries(MUSHROOM_KINDS.map((k) => { const m = run.storage(new THREE.InstancedMesh(mushroomGeometry(k, { low: true }), own, 14)); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; run.group.add(m); return [k, m]; }));
    w.moss = buildMoss(run); w.table = buildTable(run);
    w.cast = new Cast(run, 1); w.lady = w.cast.add({ model: 'f02', outfit: 'shroomLady', seed: 0.7, female: true }); w.lady.shown = true;
    w.lady.place(w.table.x + 0.95, w.table.z - 0.1, -Math.PI / 2, (_o, x, z) => surfaceHeight(x, z));
    w.card = buildCard(run, (id) => mushrooms.act(run, id));
    w.hud = rescueHud(run, [{ id: 'weight', label: 'Basket', colour: '#e0a860' }, { id: 'time', label: 'Control open', colour: '#9fd0ff' }]);
    w.badges = new Badges(run);
    run.button('up', null); run.button('down', null);
    const S = () => run.state?.game, knees = () => live(run) && !!S()?.at;
    run.actions([
      { id: 'mu-use', primary: true, label: () => (S()?.at ? 'Into the basket' : 'Kneel down'), touchLabel: () => (S()?.at ? 'Take' : 'Kneel'), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: () => live(run) && !S()?.laying, run: () => mushrooms.use(run) },
      { id: 'mu-under', label: 'Turn it over', keys: ['Digit1'], kbd: ['1'], keyboard: false, touch: false, pad: 'x', when: knees, run: () => mushrooms.act(run, 'under') },
      { id: 'mu-cut', label: 'Cut it open', keys: ['Digit2'], kbd: ['2'], keyboard: false, touch: false, pad: 'y', when: knees, run: () => mushrooms.act(run, 'cut') },
      { id: 'mu-leave', label: 'Leave it', keys: ['KeyS'], kbd: ['S'], keyboard: false, touch: false, pad: 'b', when: knees, run: () => mushrooms.act(run, 'leave') }
    ], { replace: false });
    run.cleanups.push(() => { mushrooms.hold(run, false); if (w.fov0) { const c = run.hooks.cameraSystem.camera; c.fov = w.fov0; c.updateProjectionMatrix(); } cm.entities.person.mesh.visible = true; });
  },
  reset(run) {
    const w = run.work, g = run.state.game = createShrooms(run.state.game.seed, forest(), lit);
    if (w.cushions) { w.cushions.mesh.removeFromParent(); w.cushions.mesh.geometry.dispose(); w.cushions.mesh.material.dispose(); } w.cushions = buildCushions(run, g.items);
    mushrooms.hold(run, false); mushrooms.drop(run); w.moss.root.visible = false; w.view = 0; w.card.update(g); w.badges.hide(); w.hud.clear(); w.hud.root.hidden = false;
    for (const m of w.laid) m.removeFromParent(); w.laid = [];
    mushrooms.plant(run);
  },
  /** What still stands between the trees; from further off a little bigger than it is, more so on a small screen */
  plant(run) {
    const { fields } = run.work, n = {}, p = run.hooks.controllerManager.entities.person.position, far = innerHeight < 520 || innerWidth < 820 ? 1.7 : 1;
    run.work.cushions?.free(run.state.game.at ? run.state.game.items.indexOf(run.state.game.at) : -1);
    for (const k of MUSHROOM_KINDS) n[k] = 0;
    for (const m of run.state.game.items) {
      if (m.gone || m === run.state.game.at) continue;
      const s = m.size * BIGGER * (1 + far * clamp((Math.hypot(m.x - p.x, m.z - p.z) - 3) / 22, 0, 1)); fields[m.kind].setMatrixAt(n[m.kind]++, _m.compose(_p.set(m.x, surfaceHeight(m.x, m.z) - 0.006, m.z), _q.setFromAxisAngle(UP, m.yaw), _s.set(s, s, s)));
    }
    for (const k of MUSHROOM_KINDS) { fields[k].count = n[k]; fields[k].instanceMatrix.needsUpdate = true; }
  },
  hold(run, on) {
    const w = run.work, cm = run.hooks.controllerManager;
    if (w.held === on) return;
    w.held = on; cm.personDriver = on ? (_dt, c) => { const p = c.entities.person; p.speed = 0; p.verticalVel = 0; } : null;
  },
  key(run, e) {
    const g = run.state?.game;
    if (run.phase === 'intro' || !g || !live(run)) return;
    const id = g.at ? { Digit1: 'under', Digit2: 'cut', KeyS: 'leave', ArrowDown: 'leave', Escape: 'leave', Space: 'take' }[e.code] : e.code === 'Space' ? 'use' : null;
    if (!id) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (id === 'use') mushrooms.use(run); else mushrooms.act(run, id);
  },
  use(run) {
    const g = run.state?.game, p = run.hooks.controllerManager.entities.person;
    if (!g || !live(run) || g.laying) return;
    if (g.at) { mushrooms.act(run, 'take'); return; }
    if (Math.hypot(p.position.x - SHROOM.table.x, p.position.z - SHROOM.table.z) < SHROOM.table.r && g.basket.length) { layOut(g); return; }
    kneelAt(g, nearShroom(g, p.position.x, p.position.z));
  },
  act(run, id) {
    const g = run.state?.game;
    if (!g?.at || !live(run)) return;
    if (id === 'take') take(g); else if (id === 'leave') leave(g); else examine(g, id);
  },
  drop(run) { const w = run.work; if (!w.hand) return; w.hand.root.removeFromParent(); w.hand.root.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); w.hand = null; },
  update(run, ctx, dt) {
    const w = run.work, g = run.state.game;
    w.t += dt;
    if (w.phase !== run.phase) { w.phase = run.phase; run.hooks.actions?.notify(); } // (the key bar: which keys count now)
    if (run.phase === 'running') {
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepShrooms(g, Math.min(left, 1 / 60));
      for (const e of g.events) mushrooms.event(run, e, ctx);
      g.events.length = 0;
    }
    if ((w.grow = (w.grow || 0) + dt) > 0.12 && !g.at && !g.laying) { w.grow = 0; mushrooms.plant(run); }
    mushrooms.hold(run, !!(g.at || g.laying) && live(run));
    const left = Math.max(0, SHROOM.shutS - g.t);
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: {
      weight: { f: g.grams / SHROOM.limitG, text: `${(g.grams / 1000).toFixed(2)} kg` },
      time: { f: left / SHROOM.shutS, low: left < 60, colour: left > 90 ? '#9fd0ff' : left > 45 ? '#ffc83d' : '#f87171', text: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, hidden: !!g.laying }
    } });
    { const hide = !!g.at; if (w.hud.root.hidden !== hide) w.hud.root.hidden = hide; } // (the mushroom has the picture)
    w.card.update(g);
  },
  event(run, e, ctx) {
    const w = run.work, H = w.hud;
    if (e.kind === 'kneel') {
      const m = e.m, yaw = Math.atan2(ctx.x - m.x, ctx.z - m.z), root = new THREE.Group(), whole = new THREE.Mesh(mushroomGeometry(m.kind, { old: m.old, size: m.size * BIGGER }), w.mat), halves = [1, -1].map((h) => new THREE.Mesh(mushroomGeometry(m.kind, { old: m.old, worms: m.worms, half: h, size: m.size * BIGGER }), w.mat));
      mushrooms.drop(run);
      for (const q of [whole, ...halves]) { q.castShadow = q.receiveShadow = true; root.add(q); }
      root.position.set(m.x, surfaceHeight(m.x, m.z) - 0.006, m.z); root.rotation.y = yaw; run.group.add(root); whole.rotation.y = m.yaw - yaw;
      whole.geometry.computeBoundingSphere(); w.hand = { root, whole, halves, m, yaw, r: whole.geometry.boundingSphere.radius }; w.turn = w.open = 0; w.moss.lay(m.x, m.z, m.i);
      mushrooms.plant(run); run.hooks.actions?.notify(); tone(run, [[240, 0, 0.05]], { level: 0.05 });
    } else if (e.kind === 'under') tone(run, [[380, 0, 0.05], [460, 0.12, 0.05]], { level: 0.035 });
    else if (e.kind === 'cut') tone(run, [[1700, 0, 0.03], [1500, 0.16, 0.03], [1350, 0.32, 0.03]], { type: 'sawtooth', level: 0.02 });
    else if (e.kind === 'taken' || e.kind === 'swapped') { H.flash(e.out ? msg('In the basket, {n} poorer out', 'In den Korb, {n} schlechtere raus', { n: e.out }) : msg('In the basket: {g} g', 'In den Korb: {g} g', { g: e.m.grams }), '', 1.4); tone(run, [[520, 0, 0.06], [660, 0.07, 0.08]], { level: 0.06 }); } else if (e.kind === 'full') { H.flash('Two kilos are full: no room for this one', 'is-bad', 1.8); chime(run, false); } else if (e.kind === 'left') H.flash('Left standing', '', 1.1);
    else if (e.kind === 'shut') chime(run, false);
    else if (e.kind === 'control') { H.flash(e.n ? 'Let us see what you have there …' : 'An empty basket', 'is-gold', 1.6); run.hooks.actions?.notify(); } else if (e.kind === 'verdict') {
      const m = new THREE.Mesh(mushroomGeometry(e.m.kind, { old: e.m.old, size: e.m.size * 0.85, low: true }), w.mat), good = e.got > 0, n = w.laid.filter((q) => q.userData.good === good).length; m.userData.good = good; m.castShadow = true;
      m.position.set(w.table.x - 0.08 + (good ? (n % 4) - 1.5 : (n % 4) - 1.5) * 0.115, w.table.y + 0.81, w.table.z + (good ? -0.76 + 0.16 * (Math.floor(n / 4) % 6) : 0.33 + 0.15 * (Math.floor(n / 4) % 3))); m.rotation.y = hash(e.m.i) * 6; run.group.add(m); w.laid.push(m);
      if (good) { H.flash(msg('{what|t}{old|t} +{n}{x}', '{what|t}{old|t} +{n}{x}', { what: kindName(e.m.kind), old: e.m.old ? ' (old)' : '', n: e.got, x: e.mult > 1 ? ` (×${e.mult})` : '' }), e.mult > 2 ? 'is-gold' : 'is-good', 0.6); tone(run, [[560 + 60 * Math.min(8, n), 0, 0.09]], { level: 0.07 }); } else { H.flash(msg('{what|t}: {why|t} −{n}', '{what|t}: {why|t} −{n}', { what: kindName(e.m.kind), why: { worms: 'full of worms', inedible: 'not for eating', poison: 'poisonous', deadly: 'deadly poisonous!' }[e.harm], n: -e.got }), 'is-bad', 1.2); chime(run, false); }
    } else if (e.kind === 'wellLeft') { H.flash(msg('{n} doubles well left alone +{p}', '{n} Doppelgänger zu Recht stehen gelassen +{p}', { n: e.n, p: e.got }), 'is-good', 1.3); chime(run); } else if (e.kind === 'done') chime(run);
    if (['taken', 'swapped', 'left', 'shut'].includes(e.kind)) { mushrooms.drop(run); mushrooms.plant(run); run.hooks.actions?.notify(); }
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera, p = cm.entities.person;
    if (run.disposed || !g || run.phase === 'intro') return;
    dt = Math.min(dt, 0.05);
    // the lady at her table: at the basket, else looking up at whoever comes
    const L = w.lady, ground = (_o, x, z) => surfaceHeight(x, z); L.step(dt, L.x, L.z, -Math.PI / 2, ground);
    if (g.laying && !g.done) { const k = 0.5 + 0.5 * Math.sin(w.t * 5.2); for (const i of [0, 1]) L.reach(i, _p.set(w.table.x + 0.02 + 0.1 * (i ? k : 1 - k), w.table.y + 0.88 + 0.05 * (i ? k : 1 - k), w.table.z - 0.3 + (i ? 0.45 : -0.05)), _s.set(0.4, -1, i ? 0.4 : -0.4)); L.look(dt, _p.set(w.table.x - 0.1, w.table.y + 0.8, w.table.z - 0.1)); } else L.look(dt, Math.hypot(p.position.x - L.x, p.position.z - L.z) < 14 ? _p.set(p.position.x, p.position.y + 1.6, p.position.z) : null);
    w.cast.flush();
    // the mushroom in one's hand: lifted and turned over, or opened like a book
    const near = !!(g.at || g.laying), H = w.hand;
    if (H) {
      const last = g.act?.what || (H.m.cut ? 'cut' : H.m.under ? 'under' : null);
      w.turn = clamp(w.turn + (last === 'under' ? dt / 0.6 : -dt / 0.4), 0, 1); w.open = clamp(w.open + (last === 'cut' ? dt / 0.7 : -dt / 0.4), 0, 1);
      const a = ease(w.turn), o = ease(w.open);
      H.whole.visible = o <= 0; H.whole.position.set(-a * 0.02, a * 0.115, a * 0.1); H.whole.quaternion.setFromAxisAngle(UP, 0.62 * a).multiply(_q2.setFromAxisAngle(_s.set(1, 0, 0), -1.22 * a)).multiply(_q.setFromAxisAngle(UP, H.m.yaw - H.yaw));
      H.halves.forEach((q, i) => { const h = i ? -1 : 1; q.visible = o > 0; q.position.set(-h * Math.max(0.05, H.r * 0.98) * o, 0.05 * o, 0.05 * o); q.quaternion.copy(_q2.setFromAxisAngle(_s.set(1, 0, 0), -0.42 * o)).multiply(_q.setFromAxisAngle(UP, (h > 0 ? Math.PI : 0) + h * (1 - o) * Math.PI / 2)); });
    }
    if (near) { if (!w.fov0) w.fov0 = cam.fov; }
    w.view = clamp(w.view + (near ? dt / 0.55 : -dt / 0.4), 0, 1);
    if (g.at && H) {
      const s = Math.sin(H.yaw), c = Math.cos(H.yaw), y = surfaceHeight(H.m.x, H.m.z), small = innerHeight < 520 ? 1 : 0;
      const far = 0.34 + 1.95 * H.r; // (a big one from further off)
      w.eye.set(H.m.x + s * far, Math.max(y + 0.2 + far * 0.28, surfaceHeight(H.m.x + s * far, H.m.z + c * far) + 0.18), H.m.z + c * far); w.aim.set(H.m.x, y + 0.075 - 0.05 * small - 0.035, H.m.z);
    } else if (g.laying) { w.eye.set(w.table.x - 1.35, w.table.y + 1.95, w.table.z + 0.15); w.aim.set(w.table.x + 0.12, w.table.y + 0.86, w.table.z - 0.08); }
    if (w.view > 0) {
      const k = ease(w.view), fov = g.laying ? 50 : 40; _m.lookAt(w.eye, w.aim, UP); _q.setFromRotationMatrix(_m); cam.position.lerp(w.eye, k); cam.quaternion.slerp(_q, k); cam.fov = w.fov0 + (fov - w.fov0) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    } else if (w.fov0) { cam.fov = w.fov0; cam.updateProjectionMatrix(); w.fov0 = 0; w.moss.root.visible = !!g.at; }
    p.mesh.visible = w.view < 0.35;
    const m = live(run) && !g.at && !g.laying ? nearShroom(g, p.position.x, p.position.z, SHROOM.notice * (innerHeight < 520 || innerWidth < 820 ? 1.6 : 1)) : null, d = m ? Math.hypot(m.x - p.position.x, m.z - p.position.z) : 99, at = m && { x: m.x, y: surfaceHeight(m.x, m.z) + 0.34, z: m.z };
    w.badges.show('mu', cam, at && onScreen(_p.set(at.x, at.y, at.z), cam) ? at : null, d < SHROOM.reach ? { text: 'Kneel down', key: 'Space', tone: 'go' } : { text: 'Something in the moss' }, () => mushrooms.use(run));
    const T = SHROOM.table, home = Math.hypot(p.position.x - T.x, p.position.z - T.z);
    w.badges.show('control', cam, live(run) && !g.at && !g.laying && g.basket.length ? { x: w.table.x, y: w.table.y + 2.5, z: w.table.z } : null, home < T.r ? { text: 'Lay out the basket', key: 'Space', tone: 'go', pulse: true } : { text: 'Mushroom control', edge: home, tone: 'blue' }, () => mushrooms.use(run));
  }
};
export const MUSHROOM_FEATURES = { mushrooms };
