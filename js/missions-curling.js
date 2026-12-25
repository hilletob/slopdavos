import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { poseSkater, rinkSound } from './missions-ice.js';
import { SlideSound } from './missions-fx.js';
import { Cast, OUTFITS, beanie, neckRing } from './mission-people.js';
import { live, num, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { sponsorBoards } from './sponsor-boards.js';
import { CURL, CURL_TEXT, FOE, ME, SHEET, call, createMatch, inHouse, lineNow, rest, sheetHeading, sheetWorld, stepCurling, throwFor, turnOf } from './missions-data-curling.js';

// js/missions-curling.js
// The runtime of the curling match (js/missions-data-curling.js has the rules, the stones and the visitors' skip): one feature,
// `curling`. Three sheets of clean ice on the Eisbahn's hard court behind low boards, the stones in two colours, both pairs as
// the game's figures in their clubs' jackets: the player slides out of the hack in the lunge, then sweeps beside his stone, his
// partner holds the broom where the stone is to go. The display: the house from above with the stones, the broom and the way the
// stone will take, the weight's bar with its mark, the arms. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const COLOURS = [0xd6241c, 0xf2c21a]; // (ours, the visitors')
const LANES = [0, -5.4, -10.8], EDGE = { left: -14.2, right: 3.4, end: 25.2 }; // m: the sheets' middles, the ice's edges

OUTFITS.curlHome = { top: 0xc9201b, top2: 0x23262d, split: 1.14, hem: 0.88, puff: 0.012, legs: 0x1a1c21, hands: 0x1b1d22, shoes: 0x15171b, band: 0xf2f3f4, bands: [1.13, 1.15, 9, 9], gear: (h) => [neckRing(h, 0x23262d), ...beanie(h, 0xc9201b, 0xf2f3f4)] };
OUTFITS.curlAway = { top: 0xe9b412, top2: 0x20304d, split: 1.14, hem: 0.88, puff: 0.012, legs: 0x20242e, hands: 0x1b1d22, shoes: 0x15171b, band: 0xf2f3f4, bands: [1.13, 1.15, 9, 9], gear: (h) => [neckRing(h, 0x20304d), ...beanie(h, 0x20304d, 0xe9b412)] };

const CSS = `
.crl-house { position: fixed; right: 24px; top: 96px; z-index: 11; padding: 8px; pointer-events: none; } .crl-house[hidden] { display: none; } .crl-house canvas { display: block; width: 190px; height: 247px; border-radius: 8px; }
.crl { position: fixed; left: 50%; bottom: max(56px, env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 12; width: 380px; padding: 9px 14px 11px; pointer-events: none; font: 600 12px/1.2 system-ui, sans-serif; }
.crl[hidden] { display: none; } .crl-row { display: flex; align-items: center; gap: 10px; } .crl-row + .crl-row { margin-top: 7px; } .crl-row[hidden] { display: none; } .crl-row > b { width: 58px; font-weight: 600; opacity: 0.75; }
.crl-row > strong { font: 800 14px/1.2 system-ui, sans-serif; } .crl-row > span:last-child { margin-left: auto; opacity: 0.85; }
.crl-bar { position: relative; flex: 1; height: 16px; border-radius: 8px; overflow: hidden; background: rgba(255, 255, 255, 0.13); } .crl-bar > i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #3fd6ff, #fff); }
.crl-bar > u { position: absolute; top: 0; bottom: 0; width: 5.2%; margin-left: -2.6%; background: rgba(74, 222, 128, 0.85); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35); }
.crl-arms { height: 9px; } .crl-arms > i { background: #ffc83d; }
body.touch-enabled .crl { bottom: auto; top: calc(max(12px, env(safe-area-inset-top)) + 150px); width: 280px; padding: 6px 10px 8px; } body.touch-enabled .crl-house { top: calc(max(12px, env(safe-area-inset-top)) + 60px); right: 12px; padding: 5px; } body.touch-enabled .crl-house canvas { width: 118px; height: 153px; }
@media (max-height: 480px) { body.touch-enabled .crl { top: calc(max(20px, env(safe-area-inset-top)) + 104px); left: 53%; width: 236px; } body.touch-enabled .crl-house { right: calc(max(12px, env(safe-area-inset-right)) + 64px); } }
`;

function sheetTexture() {
  const W = 256, H = Math.round((W * SHEET.halfL) / SHEET.halfW), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), M = W / (2 * SHEET.halfW), Y = (s) => H / 2 - s * M, X = (u) => W / 2 + u * M;
  g.fillStyle = '#eaf2f7'; g.fillRect(0, 0, W, H);
  // (pebbled: fine drops of water frozen on)
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 2600; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12543.123; g.fillRect((a - Math.floor(a)) * W, (b - Math.floor(b)) * H, 1.6, 1.6); }
  for (const end of [-1, 1]) {
    const y = Y(end * SHEET.tee);
    for (const [r, col] of [[1.83, '#1f5fd0'], [1.22, '#eef4f8'], [0.61, '#d0202a'], [0.15, '#eef4f8']]) { g.fillStyle = col; g.beginPath(); g.arc(X(0), y, r * M, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#26324a'; g.fillRect(0, y - 1, W, 2); g.fillRect(0, Y(end * SHEET.back) - 1, W, 2);
    g.fillStyle = '#c4252c'; g.fillRect(0, Y(end * SHEET.hog) - 3, W, 6);
    g.fillStyle = '#15171b'; g.fillRect(X(-0.25), Y(end * SHEET.hack) - 4, 0.18 * M, 8); g.fillRect(X(0.07), Y(end * SHEET.hack) - 4, 0.18 * M, 8);
  }
  g.fillStyle = 'rgba(38,50,74,0.75)'; g.fillRect(X(0) - 0.8, Y(SHEET.hack), 1.6, 2 * SHEET.hack * M);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
/** A stone: the granite turned on a lathe with its rough band round the middle; the handle apart, in the pair's colour */
function stoneGeometries() {
  const R = CURL.stoneR, prof = [[0, 0], [0.068, 0], [0.078, 0.006], [R * 0.93, 0.026], [R, 0.045], [R, 0.072], [R * 0.95, 0.092], [0.09, 0.11], [0.045, 0.114], [0, 0.114]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(prof, 26), n = body.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const y = body.attributes.position.getY(i), band = y > 0.04 && y < 0.076, k = band ? 0.62 : 0.36; col.set([k, k * 1.02, k * 1.05], i * 3); }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const grip = mergeGeometries([new THREE.CylinderGeometry(0.075, 0.08, 0.012, 18).translate(0, 0.119, 0), new THREE.BoxGeometry(0.034, 0.03, 0.17).translate(0, 0.165, 0.012), new THREE.CylinderGeometry(0.014, 0.018, 0.05, 8).rotateX(0.35).translate(0, 0.143, -0.058)]);
  return { body, grip };
}
function buildBroom(hex) {
  const g = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 1.24, 8).translate(0, -0.6, 0), new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.5 }));
  const head = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(0.21, 0.035, 0.075), new THREE.BoxGeometry(0.06, 0.05, 0.05).translate(0, 0.035, 0)]), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }));
  shaft.castShadow = head.castShadow = true;
  g.add(shaft, head);
  return { group: g, shaft, head };
}
/** The broom from the top hand down to `to` on the ice; its head flat, turned by `yaw` */
function layBroom(b, hand, to, yaw) {
  _a.set(to.x - hand.x, to.y - hand.y, to.z - hand.z);
  const L = _a.length() || 1;
  b.group.position.copy(hand);
  b.shaft.quaternion.setFromUnitVectors(_b.set(0, -1, 0), _a.divideScalar(L)); b.shaft.scale.set(1, L / 1.22, 1);
  b.head.position.set(to.x - hand.x, to.y - hand.y + 0.02, to.z - hand.z); b.head.quaternion.setFromEuler(_e.set(0, yaw, 0));
}

let _y = null;
const iceY = () => { if (_y === null) { _y = -Infinity; for (let s = -EDGE.end; s <= EDGE.end; s += 3) for (let u = EDGE.left; u <= EDGE.right; u += 2.2) { const w = sheetWorld(s, u); _y = Math.max(_y, groundHeight(w.x, w.z)); } _y += 0.14; } return _y; };
const G = (run) => run.state?.game;

const curling = {
  // (js/missions.js hides the game's own controls while this is true; a touch screen keeps its stick: it moves the broom)
  ownControls: () => !document.body.classList.contains('touch-enabled'),
  setup(run) {
    styleOnce('curling-css', CSS);
    const y = iceY(), w = run.curl = { y, key: {}, hold: false, press: {}, cam: null, t: 0, sweepT: 0, called: null, callT: 0, shown: '' };
    // the ice with its boards, three sheets
    const root = new THREE.Group(), tex = sheetTexture(), mid = (EDGE.left + EDGE.right) / 2, wide = EDGE.right - EDGE.left;
    root.name = 'CurlingIce'; root.position.set(SHEET.x, y, SHEET.z); root.rotation.y = sheetHeading(); // (+z along +s; +x is the thrower's left)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(wide, 1.2, 2 * EDGE.end).translate(-mid, -0.612, 0), new THREE.MeshStandardMaterial({ color: 0xdfeaf1, roughness: 0.22 }));
    const paint = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.16 });
    slab.receiveShadow = true; root.add(slab);
    for (const u of LANES) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * SHEET.halfW, 2 * SHEET.halfL).rotateX(-Math.PI / 2).rotateY(Math.PI), paint); m.position.set(-u, 0, 0); m.receiveShadow = true; root.add(m); }
    const parts = [], bar = (l, h, d, hex, x, yy, z) => parts.push(painted(new THREE.BoxGeometry(l, h, d), hex).translate(x, yy, z));
    for (const x of [-EDGE.right, -EDGE.left]) { bar(0.09, 0.42, 2 * EDGE.end, 0xeef1f3, x, 0.2, 0); bar(0.12, 0.05, 2 * EDGE.end, 0x1f4fb5, x, 0.43, 0); }
    for (const z of [-EDGE.end, EDGE.end]) { bar(wide, 0.42, 0.09, 0xeef1f3, -mid, 0.2, z); bar(wide, 0.05, 0.12, 0x1f4fb5, -mid, 0.43, z); }
    for (const u of [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2]) bar(0.09, 0.07, 2 * SHEET.halfL, 0x2a3a55, -u, 0.03, 0);
    bar(0.06, 0.07, 2 * SHEET.halfL, 0x2a3a55, -(SHEET.halfW + 0.2), 0.03, 0);
    const boards = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }));
    boards.castShadow = boards.receiveShadow = true; root.add(boards);
    root.add(sponsorBoards([-1, 1].flatMap((e) => [-6, -2, 2, 6].map((x, i) => ({ x: x - mid, y: -0.02, z: e * (EDGE.end + 0.35), yaw: e > 0 ? Math.PI : 0, w: 3.4, h: 0.95, who: i % 2 }))).concat(
      // (and beside the ice, turned towards the thrower)
      [-9, 1, 11].flatMap((z, i) => [[-EDGE.right - 1.5, 0.62], [-EDGE.left + 1.5, -0.62]].map(([x, turn], k) => ({ x, y: -0.02, z, yaw: Math.PI - turn, w: 3, h: 0.95, who: (i + k) % 2 }))))));
    run.group.add(root);
    // the stones: ten in play, and those waiting behind the hack
    const { body, grip } = stoneGeometries(), N = 24;
    w.body = run.storage(new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), N));
    w.grip = run.storage(new THREE.InstancedMesh(grip, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), N));
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) w.grip.setColorAt(i, c.set(COLOURS[0]));
    for (const m of [w.body, w.grip]) { m.frustumCulled = false; m.castShadow = true; run.group.add(m); }
    // the way of the stone, the mark where the broom stands
    w.way = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffb21a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    w.way.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(80 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    { const idx = []; for (let i = 0; i < 79; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); w.way.geometry.setIndex(idx); }
    w.way.frustumCulled = false; w.way.renderOrder = 2;
    w.mark = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.225, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb21a, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    w.mark.renderOrder = 3;
    run.group.add(w.way, w.mark);
    // the people: the player, his partner in the house; the visitors' thrower and their skip
    const cast = w.cast = new Cast(run, 4);
    w.me = cast.add({ model: chosenFigure(), outfit: 'curlHome', seed: 0.3 });
    w.mate = cast.add({ model: 'f04', outfit: 'curlHome', seed: 0.6, female: true });
    w.foe = cast.add({ model: 'm04', outfit: 'curlAway', seed: 0.2 });
    w.foeSkip = cast.add({ model: 'f01', outfit: 'curlAway', seed: 0.9, female: true });
    w.brooms = [COLOURS[0], COLOURS[0], COLOURS[1], COLOURS[1]].map((hex) => { const b = buildBroom(hex); run.group.add(b.group); return b; });
    w.slide = new SlideSound(run.audio?.audio, 'scoop');
    run.cleanups.push(() => w.slide.stop?.());
    curling.display(run);
    run.button('up', null);
    const aiming = () => G(run)?.phase === 'aim';
    run.actions([
      { id: 'crl-throw', kind: 'hold', primary: true, label: () => (G(run)?.phase === 'slide' ? 'hold: sweep' : 'hold: weight, let go: throw'), touchLabel: () => (G(run)?.phase === 'slide' ? 'Sweep' : 'Throw'), icon: 'i-press', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { w.btn = !!on; } },
      { id: 'crl-turn', primary: true, label: 'the other turn', touchLabel: 'Turn', icon: 'i-swap', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'x', when: aiming, run: () => { w.press.turn = true; } },
      { id: 'crl-hit', primary: true, label: 'draw or take-out', touchLabel: 'Take-out', icon: 'i-fire', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'y', when: aiming, run: () => { w.press.hit = true; } },
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'move the broom' }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { w.key[e.code] = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn = false; });
    run.vehiclePanel({ mode: 'person', label: 'Curling', speed: false, camera: false });
    run.cleanups.push(() => walkerBack(run));
  },
  display(run) {
    const w = run.curl;
    w.hud = rescueHud(run, []);
    const box = el('div', 'panel crl-house'), cv = el('canvas');
    cv.width = 380; cv.height = 494; box.append(cv); box.hidden = true;
    const hud = el('div', 'panel crl'), row = (...n) => { const r = el('div', 'crl-row'); r.append(...n); hud.append(r); return r; };
    const kind = el('strong', null, ''), turn = el('span', null, ''), bar = el('div', 'crl-bar'), fill = el('i'), mark = el('u'), armBar = el('div', 'crl-bar crl-arms'), arm = el('i');
    bar.append(fill, mark); armBar.append(arm);
    row(kind, turn);
    const weight = row(el('b', null, t('Weight')), bar), arms = row(el('b', null, t('Arms')), armBar);
    hud.hidden = true;
    document.body.append(box, hud);
    w.ui = { box, cv, hud, kind, turn, fill, mark, arm, weight, arms };
    run.cleanups.push(() => { box.remove(); hud.remove(); });
  },
  reset(run) {
    const w = run.curl, cm = run.hooks.controllerManager;
    run.state.game = createMatch(1 + Math.floor(Math.random() * 1e6));
    if (QUALITY.mobile) G(run).brain = 1;
    Object.assign(w, { key: {}, btn: false, press: {}, cam: null, called: null, way0: '', shown: '', last: null });
    w.hud.root.hidden = false; w.hud.clear();
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => curling.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; };
    curling.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    run.hooks.actions?.notify();
  },
  /** The game's walker stays at the hack, unseen */
  hold(run) { const p = run.hooks.controllerManager.entities.person, at = sheetWorld(-SHEET.hack, 0); p.position.set(at.x, run.curl.y, at.z); p.heading = sheetHeading(); p.speed = 0; p.verticalVel = 0; },
  key(run, e) {
    const w = run.curl;
    if (run.phase === 'intro' || !['Space', 'KeyQ', 'KeyE'].includes(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    w.key[e.code] = true;
    if (!e.repeat) { if (e.code === 'KeyQ') w.press.turn = true; if (e.code === 'KeyE') w.press.hit = true; }
    if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
  },
  update(run, _ctx, dt, cm) {
    const w = run.curl, g = G(run), k = cm.keys;
    if (!g || !live(run)) return;
    // (the skip's first word comes while the clock still waits)
    const input = { s: num(k.forward) - num(k.backward), t: num(k.right) - num(k.left), hold: !!(w.key.Space || w.btn), turn: !!w.press.turn, hit: !!w.press.hit };
    w.press = {};
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60); stepCurling(g, input, s); input.turn = input.hit = false; left -= s; }
    for (const e of g.events.splice(0)) curling.event(run, g, e);
    const sig = g.phase;
    if (sig !== w.sig) { w.sig = sig; run.hooks.actions?.notify(); }
  },
  event(run, g, e) {
    const w = run.curl, H = w.hud, S = (x, c = '', s = 1.8) => H.flash(x, c, s);
    if (e.kind === 'turn') { w.called = null; if (e.team === ME) S(CURL_TEXT.stone(e.n), '', 1.6); }
    else if (e.kind === 'throw') rinkSound(run, 'boards', 0.3);
    else if (e.kind === 'knock') rinkSound(run, e.v > 1 ? 'post' : 'pass', clamp(e.v / 3, 0.25, 1));
    else if (e.kind === 'out') rinkSound(run, 'boards', 0.5);
    else if (e.kind === 'putBack') S(CURL_TEXT.putBack(e), 'is-bad', 3);
    else if (e.kind === 'hog') { if (e.team === ME) S('Hogged: short of the hog line, removed', 'is-bad', 2.4); }
    else if (e.kind === 'lost') S('Out of play', 'is-bad', 1.8);
    else if (e.kind === 'shot') { if (e.what) { S(CURL_TEXT.shot(e), e.what === 'button' || e.what === 'knock' ? 'is-gold' : 'is-good', 2.2); if (e.what === 'button') rinkSound(run, 'cheer'); } else S('Beside the house', '', 1.6); }
    else if (e.kind === 'end') { S(CURL_TEXT.end(e), e.team === ME ? 'is-gold' : e.team === FOE ? 'is-bad' : '', 3.4); if (e.team === ME) rinkSound(run, 'cheer'); }
    else if (e.kind === 'over') { const [a, b] = g.score; S(a > b ? 'Won! Davos takes the match' : a === b ? 'The match is tied' : 'The visitors take the match', a > b ? 'is-gold' : '', 5); rinkSound(run, 'horn'); }
  },
  after(run, ctx, dt) {
    const w = run.curl, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    curling.stones(run, g, dt);
    curling.people(run, g, dt);
    curling.line(run, g);
    if (run.phase !== 'intro') curling.camera(run, g, ctx.camera, dt);
    // the skip's calls
    const c = live(run) ? call(g) : null;
    w.callT -= dt;
    if (c !== w.called && w.callT <= 0) { if (c === 'sweep') w.hud.flash('Sweep! Sweep!', 'is-gold', 1.2); else if (c === 'off' && w.called === 'sweep') w.hud.flash('Leave it!', '', 0.9); w.called = c; w.callT = 0.5; }
    const v = g.phase === 'slide' && g.cur.moving ? Math.hypot(g.cur.vs, g.cur.vt) : 0;
    w.slide.set(v > 0.05 && live(run) ? 0.05 + 0.03 * v + (g.sweeping ? 0.12 : 0) : 0, 0.45 + 0.09 * v);
    curling.draw(run, g, dt);
  },
  stones(run, g, dt) {
    const w = run.curl, yaw = sheetHeading(), c = new THREE.Color();
    let n = 0;
    const put = (s, u, team, rot, up = 0) => { const at = sheetWorld(s, u); _m.compose(_p.set(at.x, w.y + up, at.z), _q.setFromEuler(_e.set(0, yaw + rot, 0)), _s); w.body.setMatrixAt(n, _m); w.grip.setMatrixAt(n, _m); w.grip.setColorAt(n, c.setHex(COLOURS[team])); n++; };
    for (const st of g.stones) { if (st.moving) st.rot = (st.rot || 0) - st.spin * dt * 1.15 * (st === g.cur ? 1 : 0.5); if (st.inPlay) put(st.s, st.t, st.team, st.rot || 0); }
    // (thrown out: it slides on into the boards and lies there)
    for (const [team, side] of [[ME, 1], [FOE, -1]]) { const used = Math.ceil((g.thrown + (g.phase === 'slide' ? 1 : 0) + (g.first === team ? 0 : -1)) / 2), left = Math.max(0, CURL.each - Math.max(0, used)); for (let i = 0; i < left; i++) if (!(i === 0 && turnOf(g) === team && (g.phase === 'aim' || g.phase === 'think'))) put(-SHEET.hack - 0.55 - Math.floor(i / 2) * 0.34, side * (1.15 + (i % 2) * 0.34), team, 0.4 * i); }
    if ((g.phase === 'aim' || g.phase === 'think') && n < 24) { const team = turnOf(g), back = g.charging ? 0.25 : 0; put(-SHEET.hack + 0.85 - back, 0.12, team, g.turn * 0.6 * (team === ME ? 1 : 0.4)); }
    // (two finished games beside: a few stones left in their houses)
    for (const [u, ds, dt2, team] of [[LANES[1], 0.3, 0.4, 0], [LANES[1], -0.9, -0.5, 1], [LANES[2], 0.7, -0.3, 1]]) if (n < 24) put(SHEET.tee + ds, u + dt2, team, ds * 3);
    w.body.count = w.grip.count = n;
    w.body.instanceMatrix.needsUpdate = w.grip.instanceMatrix.needsUpdate = true;
    if (w.grip.instanceColor) w.grip.instanceColor.needsUpdate = true;
  },
  /** One pair's thrower: in the hack, sliding out, sweeping beside the stone, waiting at the side */
  thrower(run, g, f, broom, team, dt) {
    const w = run.curl, yaw = sheetHeading(), mine = turnOf(g) === team, O = (f.crl ??= { s: -SHEET.hack, t: 0, lunge: 0, crouch: 0.1, k: 0 }), st = g.cur && g.cur.team === team ? g.cur : null, e = (r) => 1 - Math.exp(-r * dt);
    let s, u, lunge = 0, crouch = 0.1, arms = 'broom', phase = 0, push = 0, turn = 0, tip = null;
    const slow = 1.9; // (m the body slides on after the hand has let go)
    if (g.phase === 'slide' && st && mine) {
      const near = st.s - CURL.release;
      if (near < 1.4 || (team === FOE && near < 6)) { s = Math.min(st.s, CURL.release + slow) - 0.72; u = 0; lunge = 1; arms = 'swing'; crouch = 0.55; O.up = 0; } else if (team === ME) {
        // (up and after it: beside the stone, the broom before it)
        O.up = Math.min(1, (O.up || 0) + dt * 2.4);
        const side = st.t > 1.1 ? -1 : 1, stop = !st.moving;
        s = Math.min(st.s + 0.15, SHEET.back + 1.2); u = st.t + side * 0.78; turn = side * 0.55; crouch = g.sweeping ? 0.6 : 0.3; push = stop ? 0 : 0.35; phase = w.t * 9;
        if (g.sweeping) w.sweepT += dt * 17;
        tip = sheetWorld(st.s + 0.42, st.t + (g.sweeping ? Math.sin(w.sweepT) * 0.16 : side * 0.3)); tip.y = w.y + (g.sweeping ? 0 : 0.12);
      } else { s = CURL.release + 0.9; u = 0; }
    } else if (mine && (g.phase === 'aim' || g.phase === 'think')) { s = -SHEET.hack + 0.1; u = 0; lunge = g.phase === 'aim' ? (g.charging ? 0.62 : 0.45) : 0; crouch = g.phase === 'aim' ? 0.85 : 0.35; arms = 'swing'; } else { s = -SHEET.hack - 0.2; u = team === ME ? 1.9 : -1.9; }
    const jump = Math.abs(s - O.s) > 14;
    O.s = jump ? s : O.s + (s - O.s) * e(st && st.moving ? 16 : 3.5); O.t = jump ? u : O.t + (u - O.t) * e(5);
    O.lunge += (lunge - O.lunge) * e(6); O.crouch += (crouch - O.crouch) * e(6); O.turn = (O.turn || 0) + (turn - (O.turn || 0)) * e(6);
    const at = sheetWorld(O.s, O.t);
    f.shown = true;
    poseSkater(f.rig, at.x, w.y - 0.08, at.z, yaw + O.turn, { crouch: O.crouch, lunge: O.lunge, arms, push, phase });
    // the hands: on the handle in the delivery, else on the broom
    const fx = Math.sin(yaw), fz = Math.cos(yaw), low = O.lunge > 0.4 || (mine && g.phase === 'aim');
    if (low) {
      const q = st ? sheetWorld(Math.min(st.s, O.s + 1.05), st.t) : sheetWorld(-SHEET.hack + 0.85 - (g.charging ? 0.25 : 0), 0.12);
      f.reach(1, _a.set(q.x, w.y + 0.2, q.z), _b.set(-fz * -0.4, -0.4, fx * -0.4), st && st.s > O.s + 1.2 ? 0.4 : 1);
      const b0 = sheetWorld(O.s + 0.35, O.t - 0.55); f.reach(0, _a.set(b0.x, w.y + 0.42, b0.z), _b.set(0, -1, 0), 1);
      layBroom(broom, _p.set(b0.x, w.y + 0.42, b0.z), { x: b0.x + fx * 0.75, y: w.y, z: b0.z + fz * 0.75 }, yaw);
    } else {
      const to = tip || (() => { const q = sheetWorld(O.s + 0.35, O.t + (team === ME ? 0.25 : -0.25)); return { x: q.x, y: w.y, z: q.z }; })(), dx = to.x - at.x, dz = to.z - at.z;
      _a.set(at.x + dx * 0.32, w.y + (tip ? 0.98 : 1.06), at.z + dz * 0.32);
      f.reach(0, _a, _b.set(fz, -0.6, -fx), 1); const upper = _p.copy(_a);
      _a.set(at.x + dx * 0.55, w.y + (tip ? 0.7 : 0.78), at.z + dz * 0.55); f.reach(1, _a, _b.set(-fz, -0.6, fx), 1);
      layBroom(broom, _p.set(upper.x - dx * 0.06, upper.y + 0.08, upper.z - dz * 0.06), to, yaw + O.turn);
    }
    broom.group.visible = true;
  },
  /** The partner behind the house: his broom on the spot while the player aims */
  skip(run, g, f, broom, team, dt) {
    const w = run.curl, yaw = sheetHeading() + Math.PI, mine = turnOf(g) === team, O = (f.crl ??= { s: SHEET.back + 1.1, t: team === ME ? 0.8 : -0.8 });
    let s = SHEET.back + 1.15, u = team === ME ? 1.35 : -1.35, spot = null;
    if (mine && g.phase === 'aim' && team === ME) { spot = g.spot; s = Math.min(SHEET.back + 1.4, spot.s + 0.95); u = spot.t; } else if (mine && g.phase === 'slide' && team === ME) { s = SHEET.back + 1.0; u = 1.0; }
    const at0 = sheetWorld(O.s, O.t), to = sheetWorld(s, u), d = Math.hypot(to.x - at0.x, to.z - at0.z), go = Math.min(d, dt * 1.7);
    O.s += ((s - O.s) * go) / (d || 1); O.t += ((u - O.t) * go) / (d || 1);
    const at = sheetWorld(O.s, O.t), ground = () => w.y;
    if (!f.shown) { f.place(at.x, at.z, yaw, ground); f.shown = true; }
    f.step(dt, at.x, at.z, yaw, ground);
    const q = spot && d < 0.3 ? sheetWorld(spot.s, spot.t) : sheetWorld(O.s - 0.4, O.t + 0.22), dx = q.x - at.x, dz = q.z - at.z, L = Math.hypot(dx, dz) || 1;
    _p.set(at.x + (dx / L) * 0.34, w.y + 1.04, at.z + (dz / L) * 0.34);
    f.reach(0, _p, _b.set(Math.cos(yaw), -0.7, -Math.sin(yaw)), 1); f.reach(1, _a.set(at.x + (dx / L) * 0.42, w.y + 0.86, at.z + (dz / L) * 0.42), _b.set(-Math.cos(yaw), -0.7, Math.sin(yaw)), 1);
    const eye = g.cur && g.phase === 'slide' ? sheetWorld(g.cur.s, g.cur.t) : sheetWorld(-SHEET.hack, 0);
    f.look(dt, { x: eye.x, y: w.y + 0.6, z: eye.z });
    layBroom(broom, _p.set(at.x + (dx / L) * 0.32, w.y + 1.1, at.z + (dz / L) * 0.32), { x: q.x, y: w.y, z: q.z }, yaw);
  },
  people(run, g, dt) {
    const w = run.curl;
    curling.thrower(run, g, w.me, w.brooms[0], ME, dt); curling.thrower(run, g, w.foe, w.brooms[2], FOE, dt);
    curling.skip(run, g, w.mate, w.brooms[1], ME, dt); curling.skip(run, g, w.foeSkip, w.brooms[3], FOE, dt);
    w.cast.flush();
  },
  /** The way the stone takes when it is thrown right, drawn on the ice and into the house from above */
  path(g) {
    const th = throwFor(g.spot, g.turn, g.hit), list = [[CURL.release, 0]];
    rest(th.power, th.aim, g.turn, list);
    return g.hit ? list.filter(([s]) => s <= SHEET.back) : list;
  },
  line(run, g) {
    const w = run.curl, on = g.phase === 'aim' && live(run);
    w.way.visible = w.mark.visible = on;
    if (!on) return;
    const key = `${g.spot.s.toFixed(3)}|${g.spot.t.toFixed(3)}|${g.turn}|${g.hit}`;
    if (key !== w.way0) { w.way0 = key; w.route = curling.path(g); }
    const P = w.way.geometry.attributes.position, L = w.route, off = g.charging ? g.sway : 0;
    for (let i = 0; i < 80; i++) {
      const f = (i / 79) * (L.length - 1), j = Math.min(L.length - 2, Math.floor(f)), k = f - j, s = L[j][0] + (L[j + 1][0] - L[j][0]) * k, u = L[j][1] + (L[j + 1][1] - L[j][1]) * k + off * (s - CURL.release);
      const a = sheetWorld(s, u - 0.035), b = sheetWorld(s, u + 0.035);
      P.setXYZ(i * 2, a.x, w.y + 0.012, a.z); P.setXYZ(i * 2 + 1, b.x, w.y + 0.012, b.z);
    }
    P.needsUpdate = true;
    const at = sheetWorld(g.spot.s, g.spot.t);
    w.mark.position.set(at.x, w.y + 0.015, at.z); w.mark.material.color.setHex(g.hit ? 0xff5a3c : 0xffb21a);
  },
  camera(run, g, cam, dt) {
    const w = run.curl;
    let e, l, k = 3;
    const st = g.cur, over = g.phase === 'tally' || g.phase === 'done';
    if (g.phase === 'slide' && st) {
      const near = SHEET.tee - st.s < 9.5 || !st.moving || !st.inPlay;
      if (near) { e = [SHEET.tee - 6.6, 1.5, 4.6]; l = [SHEET.tee + 0.2, 0, 0]; k = 2.6; } else { e = [st.s - 5.2, 1.35, 2.3]; l = [st.s + 5.5, st.t * 0.6, 0.2]; k = 5; }
    } else if (over) { e = [SHEET.tee - 4.6, 1.2, 4.9]; l = [SHEET.tee + 0.3, 0, 0]; k = 2; } else if (turnOf(g) === FOE) { e = [SHEET.tee - 7.4, -1.2, 4.2]; l = [SHEET.tee - 0.6, 0, 0]; k = 2; } else { e = [-SHEET.hack - 3.1, 0.62, 2.15]; l = [SHEET.tee - 8, -0.1, 0]; }
    const E = sheetWorld(e[0], e[1]), T = sheetWorld(l[0], l[1]), C = w.cam || (w.cam = { x: E.x, y: w.y + e[2], z: E.z, lx: T.x, ly: w.y + l[2], lz: T.z }), f = 1 - Math.exp(-k * dt), jump = Math.hypot(E.x - C.x, E.z - C.z) > 26 && !(g.phase === 'slide');
    const m = jump ? 1 : f;
    C.x += (E.x - C.x) * m; C.y += (w.y + e[2] - C.y) * m; C.z += (E.z - C.z) * m; C.lx += (T.x - C.lx) * m; C.ly += (w.y + l[2] - C.ly) * m; C.lz += (T.z - C.lz) * m;
    cam.position.set(C.x, C.y, C.z); cam.lookAt(C.lx, C.ly, C.lz); cam.updateMatrixWorld();
  },
  /** A phone: the weight's panel and the house beside the mission's card (on its side) or under it (upright), whatever its height */
  clear(run) {
    const { hud, box } = run.curl.ui, W = globalThis.innerWidth, H = globalThis.innerHeight, card = run.ui?.panel?.getBoundingClientRect?.();
    if (!document.body.classList.contains('touch-enabled') || !card?.width || Math.min(W, H) > 520) { hud.style.left = hud.style.top = box.style.top = ''; return; }
    if (H > W) {
      const top = Math.max(card.bottom, run.curl.hud.root.getBoundingClientRect().bottom) + 8;
      hud.style.left = ''; hud.style.top = `${top}px`; box.style.top = `${top + (hud.hidden ? 0 : hud.offsetHeight + 8)}px`;
    } else { hud.style.top = box.style.top = ''; hud.style.left = `${Math.max(W * 0.48, card.right + 10 + hud.offsetWidth / 2)}px`; }
  },
  draw(run, g, dt) {
    const w = run.curl, U = w.ui, on = run.phase !== 'intro';
    if (on) { w.hud.update(dt, { points: g.points, mult: g.mult }); if ((w.placeT = (w.placeT ?? 0) - dt) <= 0) { w.placeT = 0.25; curling.clear(run); } }
    U.box.hidden = !on;
    const aim = g.phase === 'aim' && live(run), slide = g.phase === 'slide' && g.cur.team === ME && live(run);
    U.hud.hidden = !(aim || slide);
    U.weight.hidden = !aim; U.arms.hidden = !slide;
    if (aim) {
      const pct = `${(g.charge * 100).toFixed(1)}%`, mk = `${(lineNow(g).power * 100).toFixed(1)}%`;
      if (U.fill.style.width !== pct) U.fill.style.width = pct;
      if (U.mark.style.left !== mk) U.mark.style.left = mk;
    }
    if (slide) U.arm.style.width = `${(g.arms * 100).toFixed(1)}%`;
    const kind = t(g.hit ? 'Take-out: knock it away' : 'Draw: stop on the spot'), turn = t(g.turn > 0 ? 'Curl ↻ right' : 'Curl ↺ left');
    if (U.kind.textContent !== kind) U.kind.textContent = kind;
    if (U.turn.textContent !== turn) U.turn.textContent = turn;
    if (on) curling.house(run, g);
  },
  /** The house from above, the way we throw going up: the stones, the broom, the way */
  house(run, g) {
    const w = run.curl, cv = w.ui.cv, x = cv.getContext('2d'), W = cv.width, H = cv.height, M = W / (2 * SHEET.halfW), top = SHEET.back + 0.5, X = (u) => W / 2 + u * M, Y = (s) => (top - s) * M;
    const key = `${g.stones.map((s) => (s.inPlay ? `${s.s.toFixed(2)},${s.t.toFixed(2)}` : '')).join('|')}|${g.phase}|${w.way0}|${g.charging}|${g.sway.toFixed(3)}`;
    if (key === w.shown) return;
    w.shown = key;
    x.fillStyle = '#e8f0f5'; x.fillRect(0, 0, W, H);
    for (const [r, col] of [[1.83, '#4a82e0'], [1.22, '#f3f8fb'], [0.61, '#e0525a'], [0.15, '#f3f8fb']]) { x.fillStyle = col; x.beginPath(); x.arc(X(0), Y(SHEET.tee), r * M, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(30,42,66,0.55)'; x.lineWidth = 1.5;
    for (const s of [SHEET.tee, SHEET.back]) { x.beginPath(); x.moveTo(0, Y(s)); x.lineTo(W, Y(s)); x.stroke(); }
    x.beginPath(); x.moveTo(X(0), 0); x.lineTo(X(0), H); x.stroke();
    if (g.phase === 'aim' && w.route) {
      x.strokeStyle = '#ff9d00'; x.lineWidth = 5; x.setLineDash([14, 9]); x.beginPath();
      w.route.forEach(([s, u], i) => { const q = u + (g.charging ? g.sway : 0) * (s - CURL.release); if (i) x.lineTo(X(q), Y(s)); else x.moveTo(X(q), Y(s)); });
      x.stroke(); x.setLineDash([]);
    }
    for (const st of g.stones) {
      if (!st.inPlay) continue;
      x.fillStyle = '#5b6068'; x.beginPath(); x.arc(X(st.t), Y(st.s), CURL.stoneR * M, 0, 7); x.fill();
      x.fillStyle = st.team === ME ? '#e0261d' : '#f6c51c'; x.beginPath(); x.arc(X(st.t), Y(st.s), CURL.stoneR * M * 0.68, 0, 7); x.fill();
      if (inHouse(st) && !st.moving) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(st.t), Y(st.s), CURL.stoneR * M, 0, 7); x.stroke(); }
    }
    if (g.phase === 'aim') { const a = X(g.spot.t), b = Y(g.spot.s), r = CURL.stoneR * M; x.strokeStyle = g.hit ? '#ff3b1f' : '#ff9d00'; x.lineWidth = 5; x.beginPath(); if (g.hit) { x.moveTo(a - r, b - r); x.lineTo(a + r, b + r); x.moveTo(a + r, b - r); x.lineTo(a - r, b + r); } else x.arc(a, b, r, 0, 7); x.stroke(); }
  }
};
export const CURLING_FEATURES = { curling };
