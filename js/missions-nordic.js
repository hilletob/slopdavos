import { holding } from './character/hands.js';
import { nordicBinding } from './character/nordic.js';
import * as THREE from 'three/webgpu';
import { trailHeight } from './drawn-ground.js';
import { drapeTrail, groundHeight } from './terrain.js';
import { poseSkierRig, skierCadence, SKIER_TECH } from './cross-country.js';
import { createLoipeMaterial } from './loipen.js';
import { setCleared } from './course-clear.js';
import { Blips, litMat, makeCrowd, mesh, poseFan, shadedBoxes, textPlane } from './missions-sport.js';
import { rinkSound } from './missions-ice.js';
import { strideSound } from './missions-fx.js';
import { live, num } from './missions-blaulicht.js';
import { choiceCards, missionPanel } from './hud-kit.js';
import { sponsorBoards } from './sponsor-boards.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { BENDS, LAP_S, LINE_S, NORDIC_TEXT, ROUNDS, STADIUM, START_S, WAY, XC, bestAt, createCup, gradeAt, halfAt, nextBend, outside, placeNow, pointsNow, stepCup, toGo, wayPoint } from './missions-data-nordic.js';

// js/missions-nordic.js
// (hud-kit)
// The runtime of the skating sprint at Davos Nordic (js/missions-data-nordic.js has the course and the race): one feature,
// `skiSprint`. The player is moved along the course by the race (js/controllers.js personDriver) and posed as a skater with
// the skiers' own techniques (personPoser); the five others are the trail's skiers (js/cross-country.js api.race). The
// stadium after the organisers' plan: the groomed course with its fences, start lanes, grandstand with the jury's boxes behind
// it, finish gantry, the camera bridge over the course, the video wall. In the bends the best line as at the Tour de
// Suisse, green, yellow or red by the speed. All of it goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (r, dt) => 1 - Math.exp(-r * dt);
const LIFT = 0.15; // (js/cross-country.js LIFT: the skis on the groomed snow)
const snowY = (x, z) => trailHeight(x, z) + LIFT;
const _p = {}, _q = {}, _c = new THREE.Color();
const C = (run) => run.state?.game;

// --- The stadium --------------------------------------------------------------------------------------------------------------------------
const WIDE = 16; // m: the groomed snow's texture runs over this much
/** The snow of the course from s0 to s1, as wide as the plan has it */
function snowStrip(s0, s1) {
  const pos = [], uv = [], n = Math.ceil((s1 - s0) / 3), at = (i, side) => { const s = s0 + (s1 - s0) * i / n, h = halfAt(s) + 0.8, p = wayPoint(s, -side * h, _p); return [p.x, p.z, 0.5 + side * h / WIDE, s]; };
  const put = (v) => { pos.push(v[0], 0, v[1]); uv.push(v[2], v[3]); };
  for (let i = 0; i < n; i++) { const a = at(i, -1), b = at(i, 1), c = at(i + 1, -1), d = at(i + 1, 1); for (const v of [a, d, c, a, b, d]) put(v); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const out = drapeTrail(g, { lift: LIFT + 0.02 });
  g.dispose();
  return out;
}
/** Flat paint on the snow: bands [s0, s1, off0, off1 (m to the left)] */
function paint(bands, colour, opacity = 0.75, lift = 0.03) {
  const pos = [], v = (s, off) => { const p = wayPoint(s, off, _p); pos.push(p.x, snowY(p.x, p.z) + lift, p.z); };
  for (const [s0, s1, a, b] of bands) { const n = Math.max(1, Math.ceil((s1 - s0) / 3)); for (let i = 0; i < n; i++) { const p = s0 + (s1 - s0) * i / n, q = s0 + (s1 - s0) * (i + 1) / n; v(p, a); v(p, b); v(q, b); v(p, a); v(q, b); v(q, a); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  m.renderOrder = 3;
  return m;
}
/** A gantry over the course at s: posts, a banner to both sides */
function gantry(s, lines, { h = 5, bg = '#e3262f' } = {}) {
  const g = new THREE.Group(), p = wayPoint(s, 0, {}), w = halfAt(s) * 2 + 2.6;
  g.position.set(p.x, groundHeight(p.x, p.z), p.z); g.rotation.y = p.yaw;
  g.add(mesh(shadedBoxes([[0.4, h, 0.4, -w / 2, h / 2, 0, 0x2b2d33], [0.4, h, 0.4, w / 2, h / 2, 0, 0x2b2d33], [w + 0.4, 0.35, 0.5, 0, h, 0, 0x2b2d33]]), litMat(), true));
  const front = textPlane(lines, w - 0.4, 1.3, { bg }), back = front.clone();
  front.position.set(0, h - 0.85, 0.26); back.position.set(0, h - 0.85, -0.26); back.rotation.y = Math.PI;
  g.add(front, back);
  return g;
}
/** The grandstand along the finishing straight: rows of yellow seats, behind them the boxes of the jury and the speaker */
function grandstand(spots) {
  const [x0, z0, x1, z1] = STADIUM.stand, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, g = new THREE.Group(), ROWS = 6;
  // (its own frame: x along it, z to the course)
  const mid = [(x0 + x1) / 2, (z0 + z1) / 2], f = wayPoint(LINE_S - 25, 0, {}), side = Math.sign((f.x - mid[0]) * -uz + (f.z - mid[1]) * ux) || 1, nx = -uz * side, nz = ux * side, yaw = Math.atan2(nx, nz);
  let base = -Infinity;
  for (let k = 0; k <= 10; k++) for (const d of [-3, 3]) base = Math.max(base, groundHeight(x0 + ux * L * k / 10 + nx * d, z0 + uz * L * k / 10 + nz * d));
  const boxes = [], len = L - 3;
  for (let r = 0; r < ROWS; r++) {
    const y = 0.45 + r * 0.42, z = 2.6 - r * 0.85;
    boxes.push([len, 0.1, 0.85, 0, y, z, 0xa9adb3], [len, 0.07, 0.34, 0, y + 0.42, z - 0.22, 0xf2b81c], [len, 0.36, 0.05, 0, y + 0.2, z - 0.4, 0x8d9197]);
    for (let x = -len / 2; x <= len / 2; x += 6.5) boxes.push([0.1, y + 1.5, 0.1, x, (y - 1.5) / 2, z - 0.3, 0x6b7078]);
  }
  for (const x of [-len / 2, len / 2]) boxes.push([0.06, 1, 5.2, x, 3.2, 0.2, 0x6b7078]);
  boxes.push([len, 0.06, 0.06, 0, 1.45, 3.2, 0x6b7078], [len, 2.4, 0.1, 0, 0.6, -2.1, 0x1c5a34]);
  // the boxes: the jury, the timing, the speaker, commentators
  for (let k = 0; k < 8; k++) { const x = -len / 2 + 3.6 + k * 6.3, c = k < 3 ? 0x43678f : 0x1f6a3c; boxes.push([5.9, 2.5, 2.5, x, 4.25, -3.6, c], [5.3, 1.1, 0.06, x, 4.5, -2.32, 0x1b2530], [5.9, 0.12, 2.8, x, 5.56, -3.6, 0xe9edf2]); for (const a of [-2.8, 2.8]) for (const b of [-4.7, -2.5]) boxes.push([0.12, 4.6, 0.12, x + a, 0.7, b, 0x6b7078]); }
  g.add(mesh(shadedBoxes(boxes), litMat(), true));
  g.position.set(mid[0], base, mid[1]); g.rotation.y = yaw;
  const cs = Math.cos(yaw), sn = Math.sin(yaw), n = QUALITY.mobile ? 16 : 62;
  for (let i = 0; i < n; i++) {
    const r = (i * 5) % ROWS, x = ((i * 0.6180339) % 1 - 0.5) * (len - 1.5), z = 2.75 - r * 0.85, y = 0.5 + r * 0.42;
    spots.push({ x: mid[0] + x * cs + z * sn, z: mid[1] - x * sn + z * cs, yaw, y: base + y });
  }
  // (its front carries the sponsors)
  const ads = [];
  for (let x = -len / 2 + 2; x < len / 2 - 1; x += 3.4) ads.push({ x: mid[0] + x * cs + 3.35 * sn, z: mid[1] - x * sn + 3.35 * cs, y: base + 0.25, yaw, w: 3.2, h: 0.8 });
  g.userData.ads = ads;
  return g;
}
/** The camera's bridge over the course (the plan has it by the start) */
function bridge() {
  const s = LAP_S.last + 17, p = wayPoint(s, 0, {}), w = halfAt(s) * 2 + 3, g = new THREE.Group(), y = 4.6, b = [[w, 0.18, 1.5, 0, y, 0, 0x8a6a42]];
  for (const z of [-0.72, 0.72]) b.push([w, 0.06, 0.06, 0, y + 1.05, z, 0xf2b81c], [w, 0.5, 0.05, 0, y + 0.3, z, 0xf2b81c]);
  for (const x of [-w / 2, w / 2]) for (const z of [-0.65, 0.65]) b.push([0.16, y + 1.05, 0.16, x, (y + 1.05) / 2 - 0.2, z, 0x6b7078]);
  g.add(mesh(shadedBoxes(b), litMat(), true));
  g.position.set(p.x, groundHeight(p.x, p.z), p.z); g.rotation.y = p.yaw;
  return g;
}
function videoWall() {
  const [x, z] = STADIUM.wall, g = new THREE.Group(), f = wayPoint(LINE_S - 30, 0, {});
  g.add(mesh(shadedBoxes([[7.4, 4.4, 0.6, 0, 4.4, -0.32, 0x15171c], [0.3, 4.4, 0.3, -3, 1.1, -0.4, 0x3a3d44], [0.3, 4.4, 0.3, 3, 1.1, -0.4, 0x3a3d44]]), litMat(), true));
  const screen = textPlane(['DAVOS NORDIC', 'SPRINT · SKATING'], 7, 4, { bg: '#12366b', font: '900 210px Inter, Arial, sans-serif' });
  screen.position.set(0, 4.4, 0); g.add(screen);
  g.position.set(x, groundHeight(x, z), z); g.rotation.y = Math.atan2(f.x - x, f.z - z);
  return g;
}
/** The fences on both edges, open where two parts of the course meet; every third board a sponsor's */
function fences(ads, spots) {
  const red = [], seen = [], from = [[START_S - 10, LAP_S.first], [LAP_S.first, LAP_S.last], [LAP_S.last - 3, WAY.length - 4]];
  let k = 0;
  for (const [a, b] of from) for (const side of [-1, 1]) for (let s = a; s < b; s += 2.5) {
    const h = halfAt(s) + 1.25, p = wayPoint(s, side * h, _p);
    if (outside(p.x, p.z) < 0.25 || seen.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 1.7)) continue;
    seen.push([p.x, p.z]); k++;
    const q0 = wayPoint(s - 1.2, side * (halfAt(s - 1.2) + 1.25), _q), ax = q0.x, az = q0.z, q1 = wayPoint(s + 1.2, side * (halfAt(s + 1.2) + 1.25), _q), yaw = Math.atan2(q1.x - ax, q1.z - az) - side * Math.PI / 2, y = groundHeight(p.x, p.z), w = Math.min(2.5, Math.hypot(q1.x - ax, q1.z - az));
    if (k % 3) red.push([w, 0.85, 0.07, p.x, y + 0.5, p.z, k % 3 === 1 ? 0xe3262f : 0xf4f6f8, yaw]); else ads.push({ x: p.x, y: y + 0.08, z: p.z, yaw, w, h: 0.85, both: true });
    // people behind it, thicker towards the stadium
    const e = wayPoint(s, side * (h + 1.1 + (k % 4) * 0.45), _q);
    if (k % (Math.hypot(e.x - 1160, e.z + 1440) < 75 ? 3 : 9) === 0 && outside(e.x, e.z) > 1.5) spots.push({ x: e.x, z: e.z, yaw });
  }
  return red;
}
function buildStadium(run) {
  const g = new THREE.Group(), ads = [], fans = [], seats = [];
  g.name = 'DavosNordic';
  const snow = createLoipeMaterial({ width: WIDE, skate: [-WIDE / 2, WIDE / 2], tracks: [] });
  for (const [a, b] of [[0, LAP_S.first + 6], [LAP_S.first, LAP_S.last], [LAP_S.last - 3, WAY.length]]) { const m = new THREE.Mesh(snowStrip(a, b), snow); m.receiveShadow = true; m.renderOrder = 2.5; g.add(m); } // (over the City-Trail's own tracks)
  const stand = grandstand(seats);
  g.add(mesh(shadedBoxes(fences(ads, fans)), litMat(), false), stand, sponsorBoards([...ads, ...stand.userData.ads], { stand: false }), bridge(), videoWall());
  g.add(gantry(LINE_S, ['ZIEL · FINISH', 'DAVOS NORDIC']), gantry(START_S - 6, ['START', 'DAVOS NORDIC'], { h: 4.2, bg: '#1d5bc4' }));
  // the paint: the start's line and lanes, the finish's line and lanes
  const lanes = (s0, s1, n, gap) => Array.from({ length: n + 1 }, (_, i) => { const off = (i - n / 2) * gap; return [s0, s1, off - 0.05, off + 0.05]; });
  g.add(paint([[START_S + 0.6, START_S + 0.8, -5.6, 5.6], ...lanes(START_S - 1, START_S + 14, 6, XC.lanes)], 0x1d5bc4), paint([[LINE_S - 0.2, LINE_S + 0.2, -halfAt(LINE_S), halfAt(LINE_S)], ...lanes(LINE_S - 50, LINE_S, 5, 2.5)], 0xd8202c));
  const people = [...seats, ...fans.filter((_, i) => !QUALITY.mobile || i % 3 === 0)].slice(0, QUALITY.mobile ? 34 : 120);
  const crowd = makeCrowd(people);
  // (nobody walks: a seat's height holds for the feet too)
  for (const p of crowd.people) { const y = p.y; p.ground = y === undefined ? groundHeight : () => y; p.rig.reset(p.x, p.z, p.yaw, p.ground); }
  for (const m of crowd.crowd.meshes) g.add(m);
  run.group.add(g);
  g.updateMatrixWorld(true);
  return { crowd };
}
/** The ribbon of the best line through a bend, from where one has to begin to brake */
function ribbon(b) {
  const w = 0.16, m = [], s0 = b.s0 - 32, s1 = b.s1 + 10, n = Math.ceil((s1 - s0) / 2);
  for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, z = s0 + (s1 - s0) * (i + 1) / n; m.push([a, z, 0, 0]); }
  const pos = [], v = (s, k) => { const p = wayPoint(s, bestAt(s) + k * w, _p); pos.push(p.x, snowY(p.x, p.z) + 0.05, p.z); };
  for (const [a, z] of m) { v(a, 1); v(a, -1); v(z, -1); v(a, 1); v(z, -1); v(z, 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const out = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  out.visible = false; out.renderOrder = 4;
  return out;
}

// --- The player's skis and poles --------------------------------------------------------------------------------------------------------------
function skiGear() {
  const g = new THREE.Group(), ski = new THREE.BoxGeometry(0.045, 0.025, 1).translate(0, 0.0125, -0.04), binding = nordicBinding(), pole = new THREE.CylinderGeometry(0.009, 0.006, 1, 6).translate(0, -0.5, 0);
  const skiMat = new THREE.MeshStandardMaterial({ color: 0xd3202a, roughness: 0.45 }), poleMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5, metalness: 0.4 });
  const make = (geo, mat, fixed) => [0, 1].map(() => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = !fixed; m.castShadow = true; g.add(m); return m; });
  const skis = make(ski, skiMat, true); for (const s of skis) s.add(new THREE.Mesh(binding, poleMat));
  return { group: g, skis, poles: make(pole, poleMat, false) };
}
const _fwd = new THREE.Vector3(), _tip = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

const skiSprint = {
  ownControls: () => !document.body.classList.contains('touch-enabled'), // (a touch screen keeps its stick)
  setup(run) {
    const cm = run.hooks.controllerManager, person = cm.entities.person;
    const w = run.xcs = { attack: false, tuck: false, back: false, brake: false, push: false, fwd: false, next: false, phase: 0, bank: 0, cheer: 0, t: 0, gear: skiGear(), blips: new Blips(run.hooks.audio), at: null };
    Object.assign(w, buildStadium(run));
    run.group.add(w.gear.group);
    w.lines = BENDS.map((b) => { const m = ribbon(b); run.group.add(m); return m; });
    // --- the five others: the trail's own skiers, on the race's way
    w.cc = run.scene.getObjectByName('CrossCountrySkiers')?.userData?.crossCountry || null;
    w.trail = { pts: WAY.line.pts, cum: WAY.line.cum, length: WAY.length, lanes: [], ends: [[], []] };
    run.cleanups.push(() => { if (w.cc) w.cc.race = null; });
    // --- no snow walls of the Loipe, no traffic on the course
    setCleared((x, z) => outside(x, z) < 2.5);
    run.cleanups.push(() => setCleared(null));
    const { traffic, eventWorld } = run.hooks, others = Array.isArray(eventWorld?.closures) ? eventWorld.closures : [], pts = [];
    for (let s = 0; s <= WAY.length; s += 10) { const p = wayPoint(s, 0, {}); pts.push({ x: p.x, z: p.z }); }
    traffic?.setClosures?.([...others, { street: 'the sprint', pts }]);
    run.cleanups.push(() => traffic?.setClosures?.(others));
    // (the pistes of the Bünda end before the fences)
    const ring = [];
    for (let s = LAP_S.first; s < LAP_S.last; s += 6) { const p = wayPoint(s, halfAt(s) + 5, {}); ring.push([p.x, p.z]); }
    run.slopes = [ring];
    // --- the skier
    cm.personDriver = () => skiSprint.drive(run, person);
    cm.personPoser = holding((dt, p) => skiSprint.pose(run, dt, p));
    run.cleanups.push(() => {
      cm.personDriver = null; cm.personPoser = null;
      person.crowd?.wear?.(null, null);
      person.rig.placed = false; person.speed = 0;
      person.position.y = cm.getGroundHeight(person.position.x, person.position.z, 'person');
      const cam = run.hooks.cameraSystem; if (cam) { cam.lookShare = 0; cam.orbitYawOffset = 0; }
    });
    // --- the display and the controls
    w.hud = missionPanel(run, { mult: false, hidden: true, stats: [{ id: 'place', label: msg('Place', 'Rang') }, { id: 'far', label: msg('To go', 'Noch') }, { id: 'clock', label: 'Time' }], rows: [{ id: 'legs', label: 'Strength', tone: 'ok' }, { id: 'wind', label: 'Shelter', tone: 'info' }] });
    w.list = choiceCards(run, { onPick: () => { w.next = true; }, columns: document.body.classList.contains('touch-enabled') ? 2 : 3 });
    run.button('up', null); run.button('down', null);
    run.actions([
      { id: 'xcs-attack', role: 'act', kind: 'hold', label: 'Push off, sprint', touchLabel: 'Sprint', icon: 'i-press', glyph: '»', keyboard: false, run: (on) => { if (on && !w.attack) w.push = true; w.attack = !!on; } },
      { id: 'xcs-low', role: 'low', kind: 'hold', label: 'Tuck', touchLabel: () => msg('Tuck', 'Hocke'), icon: 'i-chevron-down', keyboard: false, run: (on) => { w.tuck = !!on; } },
      // (a thumb steers and nothing else: on a touch screen one skates by oneself, and the brake is a button)
      { id: 'xcs-brake', role: 'second', primary: true, kind: 'hold', label: 'brake', touchLabel: () => msg('Brake', 'Bremsen'), icon: 'i-brake', hint: false, keyboard: false, when: () => document.body.classList.contains('touch-enabled'), run: (on) => { w.brake = !!on; } },
      { id: 'xcs-back', role: 'look', kind: 'hold', label: 'Look back', touchLabel: 'Back', icon: 'i-eye', keyboard: false, run: (on) => { w.back = !!on; } },
      { kind: 'hint', kbd: ['W'], label: 'skate' }, { kind: 'hint', kbd: ['S'], label: 'brake' }, { kind: 'hint', kbd: ['A', 'D'], label: msg('steer the skis', 'Ski lenken') }
    ], { replace: true });
    const keys = { Space: 'attack', KeyQ: 'tuck', ShiftLeft: 'tuck', ShiftRight: 'tuck', KeyC: 'back' };
    const on = (e) => {
      const k = keys[e.code];
      if (!k || run.phase === 'intro' || e.target?.closest?.('input, textarea')) return;
      if (e.type === 'keyup') { w[k] = false; return; }
      if (!live(run)) return;
      e.preventDefault();
      if (k === 'attack' && !e.repeat) w.push = true;
      w[k] = true;
    };
    const off = () => { w.attack = w.tuck = w.back = w.brake = false; };
    addEventListener('keydown', on); addEventListener('keyup', on); addEventListener('blur', off);
    run.cleanups.push(() => { removeEventListener('keydown', on); removeEventListener('keyup', on); removeEventListener('blur', off); });
    run.vehiclePanel({ label: 'Cross-country skis', speed: () => C(run)?.heat.me.v || 0, topSpeedKmh: 60 });
  },
  reset(run) {
    run.audio.prepareApplause();
    const w = run.xcs;
    run.state.game = createCup(1 + Math.floor(Math.random() * 1e6));
    Object.assign(w, { attack: false, tuck: false, back: false, brake: false, push: false, next: false, cheer: 0, fall: 0, at: null, heat: null });
    w.hud.clear(); w.list.hide();
    if (w.cc) w.cc.race = null;
    skiSprint.drive(run, run.hooks.controllerManager.entities.person);
  },
  key(run, e) { // (these are the race's)
    if (run.phase === 'intro' || !['Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) return;
    e.preventDefault?.();
    if (e.code.startsWith('Digit')) e.stopImmediatePropagation?.(); // (they would change the vehicle)
  },
  update(run, _ctx, dt, cm) {
    const w = run.xcs, c = C(run), k = cm.keys;
    if (!c || !live(run)) return;
    if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
    const touch = document.body.classList.contains('touch-enabled'), fwd = num(k.forward), go = touch ? (w.brake ? 0 : 1) : fwd, heat = c.heat, steer = clamp(cm.turnInput(dt), -1, 1);
    // (skating off counts as pushing off, once the gun has gone)
    if (!touch && fwd > 0.3 && !w.fwd && heat.clock >= 0) w.push = true;
    w.fwd = fwd > 0.3;
    if (w.heat !== heat) { w.heat = heat; w.marks = false; w.list.hide(); }
    if (c.stage === 'heat' && !w.marks) { w.marks = true; w.hud.flash(msg('{round|t}: on your marks!', '{round|t}: Auf die Plätze!', { round: NORDIC_TEXT.round(ROUNDS[c.round]) }), '', 1.9); w.blips.beep(false); }
    const input = { go, brake: w.brake ? 1 : touch ? 0 : num(k.backward), attack: w.attack, tuck: w.tuck, steer, push: w.push, next: w.next || c.stage === 'result' && w.push };
    w.push = w.next = false;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60), stage = c.stage; stepCup(c, input, s); input.push = input.next = false; left -= s; if (stage !== c.stage && c.stage === 'result') skiSprint.result(run, c); }
    for (const e of heat.events.splice(0)) skiSprint.event(run, c, e);
    if (w.cc) skiSprint.others(w, c);
  },
  /** The five others to where the race has them */
  others(w, c) {
    if (!w.cc.race) w.cc.race = { trail: w.trail, racers: c.heat.others.map(() => ({ s: 0, v: 0, style: 'skate', offset: 0, grade: 0 })) };
    c.heat.others.forEach((r, i) => Object.assign(w.cc.race.racers[i], { s: r.s, v: r.v, offset: -r.off, grade: gradeAt(r.s) }));
  },
  result(run, c) {
    const w = run.xcs, r = c.result, best = r.list[0].t;
    w.list.show({ title: NORDIC_TEXT.verdict(r), items: r.list.map((q, i) => ({ id: String(i), key: String(i + 1), label: q.me ? 'You' : `${q.name} ${q.nation}`, sub: i ? `+${(q.t - best).toFixed(1)} s` : NORDIC_TEXT.clock(q.t), state: q.me ? (r.through || r.round === 'final' && i < 3 ? 'right' : 'wrong') : i < 2 && r.round !== 'final' ? 'on' : '' })) });
    rinkSound(run, r.through || r.place <= 3 ? 'clap' : 'whistle', r.through || r.place <= 3 ? 1 : 0.6);
  },
  event(run, c, e) {
    const w = run.xcs, S = (x, tone = '', s = 1.6) => w.hud.flash(x, tone, s), boom = (v) => run.audio?.thump?.(v);
    if (e.kind === 'gun') { S('Go!', 'is-good', 0.8); w.blips.beep(true); rinkSound(run, 'shot', 1); }
    else if (e.kind === 'false') { S(e.n === 1 ? 'False start! Everybody back' : 'Second false start: you are held', 'is-bad', 2.2); rinkSound(run, 'whistle', 0.6); }
    else if (e.kind === 'react') S(NORDIC_TEXT.react(e), e.quick ? 'is-gold' : e.t < 0.5 ? 'is-good' : '', 1.4);
    else if (e.kind === 'bend') S(NORDIC_TEXT.bend(e), 'is-good', 1.2);
    else if (e.kind === 'sprint') { if (!c.heat.called) { c.heat.called = true; S(NORDIC_TEXT.sprint(e, c), 'is-bad', 1.8); w.cheer = 4; rinkSound(run, 'cheer'); } }
    else if (e.kind === 'edge') S('Into the soft snow!', 'is-bad', 0.9);
    else if (e.kind === 'touch') { S('Onto the skis ahead', 'is-bad', 0.9); boom(0.2); }
    else if (e.kind === 'crash') { S('Down!', 'is-bad', 2.2); boom(0.8); }
    else if (e.kind === 'finish') { S(NORDIC_TEXT.finish(e), e.place === 1 ? 'is-gold' : e.place <= 2 ? 'is-good' : '', 3.5); w.cheer = 5; rinkSound(run, 'applause'); rinkSound(run, 'horn'); }
  },
  /** The player to where the race has them (js/controllers.js calls it in place of its own walking) */
  drive(run, p) {
    const w = run.xcs, c = C(run);
    if (!c || w.at && Math.hypot(p.position.x - w.at.x, p.position.z - w.at.z) > 30 && w.heat === c.heat) return; // (teleported away: the run is over)
    const r = c.heat.me, q = wayPoint(r.s, r.off, _p);
    p.position.x = q.x; p.position.z = q.z; p.position.y = snowY(q.x, q.z);
    (w.at ||= { x: 0, z: 0 }).x = q.x; w.at.z = q.z; run.lastPos?.copy(p.position);
    p.heading = q.yaw + r.yaw;
    p.speed = r.v; p.verticalVel = 0;
  },
  pose(run, dt, p) {
    const w = run.xcs, r = C(run)?.heat.me, rig = p.rig, T = SKIER_TECH;
    if (!r) return;
    const grade = gradeAt(r.s), down = r.down > 0, low = r.tuck || down || r.brake > 0.3 || r.P < 30 && r.v > 5, tech = r.v < 0.3 && !down ? T.STAND ?? T.V2_ALT : low ? T.TUCK : r.up ? T.V2 : T.V2_ALT;
    if (!low) {
      const hz = skierCadence(tech, Math.max(r.v, 2.5), grade) * (r.up ? 1.25 : 1) * Math.min(1, r.v / 1.5), next = w.phase + hz * dt;
      if (next >= 1 && r.v > 0.5) strideSound(run, hz);
      w.phase = next % 1;
    }
    p.crowd?.wear?.(null, 'nordicBoots'); // (js/character/in-game.js: in the race suit)
    rig.yaw = p.heading; rig.x = p.position.x; rig.z = p.position.z; rig.placed = true; rig.speed = 0; rig.gait = 0; rig.run = 0;
    const { poles } = poseSkierRig(rig, tech, w.phase, r.v, grade, 'skate', p.position.x, p.position.z, snowY, dt);
    // the lean into the bend, or flat on the side: the whole body round the point where the skis are
    w.bank += ((down ? 1.25 * (Math.sign(r.off) || 1) : clamp(-Math.atan(r.v * r.turn / 9.81) * 0.9, -0.45, 0.45)) - w.bank) * ease(down ? 9 : 7, dt);
    skiSprint.lean(rig, p, w.bank);
    for (let i = 0; i < 2; i++) { w.gear.skis[i].matrix.copy(rig.skis[i]); w.gear.skis[i].matrixWorldNeedsUpdate = true; }
    LQ.setFromAxisAngle(_fwd.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)), w.bank);
    for (let i = 0; i < 2; i++) { w.gear.poles[i].position.copy(rig.hands[i]); w.gear.poles[i].quaternion.setFromUnitVectors(DOWN, _tip.copy(poles[i].dir).applyQuaternion(LQ)); w.gear.poles[i].scale.set(1, poles[i].length, 1); }
  },
  /** The posed body (js/pedestrians.js: a quaternion and a translation a bone), the skis and hands tilted by `a` about the way */
  lean(rig, p, a) {
    if (Math.abs(a) < 0.004) return;
    const q = LQ.setFromAxisAngle(_fwd.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)), a), o = p.position, P = rig.pose, turn = (v) => v.sub(o).applyQuaternion(q).add(o);
    for (let b = 0; b + 7 < P.length; b += 8) {
      LB.set(P[b], P[b + 1], P[b + 2], P[b + 3]).premultiply(q); turn(LV.set(P[b + 4], P[b + 5], P[b + 6]));
      P[b] = LB.x; P[b + 1] = LB.y; P[b + 2] = LB.z; P[b + 3] = LB.w; P[b + 4] = LV.x; P[b + 5] = LV.y; P[b + 6] = LV.z;
    }
    LM.makeTranslation(o.x, o.y, o.z).multiply(LN.makeRotationFromQuaternion(q)).multiply(LN2.makeTranslation(-o.x, -o.y, -o.z));
    for (let i = 0; i < 2; i++) { rig.skis[i].premultiply(LM); turn(rig.hands[i]); }
  },
  after(run, ctx, dt) {
    const w = run.xcs, c = C(run);
    if (run.disposed || !c) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.cheer = Math.max(0, w.cheer - dt);
    const h = c.heat, r = h.me, cam = ctx.camera.position, racing = live(run) && c.stage === 'heat';
    // the people: arms up when the race comes by
    const K = w.crowd.crowd, cheer = racing && h.clock > 0;
    K.begin();
    let by = 0; // (how many the skier has round them)
    for (const p of w.crowd.people) { const d = Math.hypot(p.x - cam.x, p.z - cam.z); if (d > 130) continue; const near = Math.hypot(p.x - ctx.x, p.z - ctx.z); if (near < 40) by += 1 - near / 40; poseFan(K, p, dt, p.ground, w.cheer > 0 || cheer && near < 26 ? 1 : 0, d); }
    K.end();
    if (live(run)) run.audio.roadside(w.cheer > 0 ? 1 : 0, cheer ? clamp(by / 6, 0, 1) : 0);
    // the line through the next bend, by the speed
    const b = nextBend(h, 48), show = racing && b && r.fin === null ? BENDS.findIndex((q) => q.s1 > r.s) : -1;
    w.lines.forEach((m, i) => { m.visible = i === show; });
    if (show >= 0) { const v = Math.sqrt(Math.max(0, r.v ** 2 - 2 * XC.brake * 0.6 * b.d)); w.lines[show].material.color.copy(_c.set(v > b.v * 1.02 ? 0xff3b2b : r.v > b.v ? 0xffb020 : 0x22c55e)); }
    const S = run.hooks.cameraSystem;
    if (S) { S.lookShare = w.back ? 1 : 0; if (w.back && live(run)) S.orbitYawOffset = Math.PI; else if (w.wasBack) S.orbitYawOffset = 0; w.wasBack = w.back; }
    if (!live(run)) w.list.hide();
    w.hud.root.hidden = !live(run);
    w.hud.update(dt, {
      points: pointsNow(c),
      stats: { place: h.clock > 0 ? `${placeNow(h)}.` : null, far: r.fin === null ? NORDIC_TEXT.far(toGo(h)) : t('finish'), clock: NORDIC_TEXT.clock(r.fin ?? h.t) },
      rows: { legs: { f: r.w, tone: r.blown || r.w < 0.2 ? 'bad' : 'ok', low: r.blown || r.w < 0.2, text: r.blown ? t('empty') : `${Math.round(r.w * 100)} %` }, wind: { f: r.shelter, text: r.shelter > 0.5 ? t(msg('full', 'voll')) : r.shelter > 0.1 ? t('some') : t('none') } }
    });
  }
};
const LQ = new THREE.Quaternion(), LB = new THREE.Quaternion(), LV = new THREE.Vector3(), LM = new THREE.Matrix4(), LN = new THREE.Matrix4(), LN2 = new THREE.Matrix4();

export const NORDIC_FEATURES = { skiSprint };
